"""Provider logins that come with the job instead of living on the runner host.

A review can land on any pool host, so codeturtle never uses a host's own `codex login`, `grok login`
or saved Claude token: these are its only logins. They live in one place and reach each job as a
secret; a job without the secret has no logins, and every provider says so.

- **Where they live.** The long-lived parts are Actions secrets of LiquidatorCoder/codeturtle:
  `CODETURTLE_CODEX_LOGIN` (Codex's `auth.json`), `CODETURTLE_GROK_LOGIN` (Grok's `auth.json`) and
  `CODETURTLE_CLAUDE_TOKENS` (`claude setup-token` tokens, one per account).
  `python3 -m codeturtle credentials seed` signs in once, in throwaway folders, and saves them.
- **Who refreshes them.** Codex and Grok rotate their refresh tokens: two machines refreshing the same
  login log each other out. Only the `credentials` workflow ever refreshes (`credentials refresh`,
  every two hours, one run at a time); it saves each rotated login back straight away.
- **What a job gets.** The workflow then writes `CODETURTLE_CREDENTIALS` to every repository with the
  codeturtle workflow: access tokens only (Codex's lasts 10 days, Grok's 6 hours, Claude's a year),
  never a refresh token, so a job can't rotate anything. The action passes it in; `activate` writes
  each CLI's login into a private folder for this job (deleted at the end) and each CLI is pointed
  at its own folder only (`CODEX_HOME`, `GROK_HOME`, `CLAUDE_CONFIG_DIR`).
- **When the schedule slips.** GitHub's schedules are best effort, and Grok's token lasts only 6 hours.
  So the bundle can also carry `CODETURTLE_DISPATCH_TOKEN` (a token that can only start workflows here):
  a review that finds a login expired or close to it starts the `credentials` workflow itself
  (`request_refresh`). It never refreshes anything itself.
"""

from __future__ import annotations

import atexit
import base64
import contextlib
import datetime as dt
import getpass
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from . import __version__

BUNDLE_ENV = BUNDLE_SECRET = "CODETURTLE_CREDENTIALS"
SOURCES = {"codex": "CODETURTLE_CODEX_LOGIN", "grok": "CODETURTLE_GROK_LOGIN",
           "claude": "CODETURTLE_CLAUDE_TOKENS", "antigravity": "CODETURTLE_ANTIGRAVITY_LOGIN"}
# Where Antigravity's CLI keeps its login, under the HOME it runs with (with file token storage).
ANTIGRAVITY_TOKEN = Path(".gemini") / "antigravity-cli" / "antigravity-oauth-token"
# Antigravity reads no config-folder variable: it runs with HOME set to its own folder, keeps its login
# in a file there instead of the system keyring, and never updates itself.
ANTIGRAVITY_ENV = {"AGY_CLI_FORCE_FILE_TOKEN_STORAGE": "true", "AGY_CLI_DISABLE_AUTO_UPDATE": "true"}
ACTION_REPO = "LiquidatorCoder/codeturtle"
WORKFLOW = "credentials.yml"
WORKFLOW_REF = "main"  # the workflow refuses to run anywhere else
# A token that can start this repository's workflows (fine-grained: this repository only, Actions read
# and write). Handed out in the bundle so a review can start the `credentials` workflow itself.
DISPATCH_SECRET = "CODETURTLE_DISPATCH_TOKEN"
BUNDLE_VERSION = 1
# A further account of a provider: "codex-2", "grok-3", "claude-2", ... (the bare name is the first).
ACCOUNT_RE = re.compile(r"(codex|grok|claude|antigravity)-([2-9]|[1-9]\d+)")
# Codex, Grok and Antigravity accounts 2.. each have their own login secret
# (`CODETURTLE_CODEX_LOGIN_2`), which the `credentials` workflow passes by name, up to this account.
# Claude's tokens share one secret.
MAX_ACCOUNT = 5
# Providers whose accounts each have a login secret of their own.
SECRET_KINDS = ("codex", "grok", "antigravity")

# Codex's own refresh request (codex-rs/login/src/auth/manager.rs).
CODEX_TOKEN_URL = "https://auth.openai.com/oauth/token"
CODEX_CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann"
# Refresh while plenty is left, so a broken refresh workflow leaves days (Codex) or hours (Grok)
# to notice before reviews stop: Codex tokens last 10 days, Grok's 6 hours, the workflow runs every 2.
REFRESH_BELOW_S = {"codex": 7 * 86400, "grok": 5 * 3600}
# A review starts the workflow itself when a login it would use has less than this left (the workflow
# should have refreshed it hours ago: its schedule slipped or its last run failed).
REQUEST_BELOW_S = 2 * 3600
# ... unless the workflow is already on its way, or started this recently (its new logins reach only
# reviews that start after it finishes, so another run would change nothing for the reviews running now).
REQUEST_QUIET_S = 15 * 60
GITHUB_API = "https://api.github.com"
HTTP_TIMEOUT_S = 45
SEED_HELP = "run `python3 -m codeturtle credentials seed` where you can sign in"
NOT_SET = (f"{BUNDLE_ENV} is not set in this job: the workflow passes "
           f"`credentials: ${{{{ secrets.{BUNDLE_SECRET} }}}}` to the action, and the `credentials` "
           f"workflow of {ACTION_REPO} writes the secret to the repository")


class CredentialError(Exception):
    """A login could not be read, refreshed or saved. Never carries a token."""


def account_kind(name: str) -> str:
    """The provider an account belongs to: "codex" for "codex-2", else the name itself."""
    m = ACCOUNT_RE.fullmatch(name)
    return m.group(1) if m else name


def account_number(name: str) -> int:
    m = ACCOUNT_RE.fullmatch(name)
    return int(m.group(2)) if m else 1


def rotating(name: str) -> bool:
    """A Codex or Grok account the workflow can hold: its refresh token rotates, so only the
    `credentials` workflow refreshes it, from its own secret."""
    return account_kind(name) in ("codex", "grok") and account_number(name) <= MAX_ACCOUNT


def source_secret(name: str) -> str:
    """The secret here that holds an account's login: `CODETURTLE_CODEX_LOGIN`, `..._LOGIN_2`, ..."""
    n = account_number(name)
    return SOURCES[account_kind(name)] + (f"_{n}" if n > 1 and account_kind(name) != "claude" else "")


def rotating_accounts() -> list[str]:
    """Every Codex and Grok account the workflow can hold, first accounts first."""
    return [n for n in secret_accounts() if account_kind(n) in ("codex", "grok")]


def secret_accounts() -> list[str]:
    """Every account with a login secret of its own (Codex, Grok, Antigravity), first accounts first."""
    return [kind if n == 1 else f"{kind}-{n}" for kind in SECRET_KINDS for n in range(1, MAX_ACCOUNT + 1)]


def now() -> float:
    return time.time()


def iso(ts: float) -> str:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).isoformat().replace("+00:00", "Z")


def parse_iso(text: str) -> float | None:
    with contextlib.suppress(ValueError, TypeError, AttributeError):
        return dt.datetime.fromisoformat(str(text).replace("Z", "+00:00")).timestamp()
    return None


def jwt_exp(token: str) -> float | None:
    """A JWT's `exp` claim (no signature check: only used to decide when to refresh)."""
    try:
        part = token.split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
        return float(claims["exp"])
    except (IndexError, ValueError, KeyError, TypeError):
        return None


# ---- the logins as the CLIs store them -----------------------------------------------------------


def codex_tokens(login: dict) -> dict:
    tokens = (login or {}).get("tokens") or {}
    if not isinstance(tokens, dict) or not tokens.get("access_token"):
        raise CredentialError("the Codex login has no access token (sign in with ChatGPT, not an API key)")
    return tokens


def grok_entry(login: dict) -> tuple[str, dict]:
    """Grok's `auth.json` maps a scope (`https://auth.x.ai::<client>`) to one login: the one with a key."""
    for scope, entry in (login or {}).items():
        if isinstance(entry, dict) and entry.get("key"):
            return scope, entry
    raise CredentialError("the Grok login has no key")


def expiry(provider: str, login: dict) -> float | None:
    if account_kind(provider) == "codex":
        return jwt_exp(codex_tokens(login)["access_token"])
    _, entry = grok_entry(login)
    return jwt_exp(entry["key"]) or parse_iso(entry.get("expires_at"))


# ---- the bundle a job gets ------------------------------------------------------------------------


def antigravity_token(login: dict) -> dict:
    """Antigravity's saved login (`antigravity-oauth-token`): a Google OAuth token whose refresh token
    does not rotate, so a job can refresh its own access token (it lasts an hour)."""
    token = (login or {}).get("token") if isinstance(login, dict) else None
    if not isinstance(token, dict) or not isinstance(token.get("refresh_token"), str) or not token["refresh_token"]:
        raise CredentialError("the Antigravity login has no refresh token (sign in again)")
    return token


def _bundle_entry(name: str, login: dict) -> dict:
    """One Codex or Grok account as a job gets it: the access token, never the refresh token. An
    Antigravity account's Google refresh token never rotates and its access token lasts an hour, so
    it goes as a whole, like a Claude token."""
    if account_kind(name) == "antigravity":
        antigravity_token(login)
        return {"login": login}
    if account_kind(name) == "codex":
        t = codex_tokens(login)
        return {"id_token": t.get("id_token") or "", "access_token": t["access_token"],
                "account_id": t.get("account_id") or "", "expires_at": expiry("codex", login)}
    scope, entry = grok_entry(login)
    return {"scope": scope, "entry": {k: v for k, v in entry.items() if k != "refresh_token"},
            "expires_at": expiry("grok", login)}


def make_bundle(codex: dict | None, grok: dict | None, claude: dict | None, dispatch: str = "",
                accounts: dict | None = None) -> dict:
    """What every repository's CODETURTLE_CREDENTIALS holds: access tokens, never a refresh token,
    and (when set up) the token that lets a review start the `credentials` workflow. `accounts`:
    further Codex and Grok logins by name (`codex-2`, `grok-2`, ...), each a top-level entry."""
    bundle: dict = {"version": BUNDLE_VERSION, "issued_at": iso(now())}
    if dispatch.strip():
        bundle["dispatch_token"] = dispatch.strip()
    for name, login in {"codex": codex, "grok": grok, **(accounts or {})}.items():
        if login:
            bundle[name] = _bundle_entry(name, login)
    tokens = {k: v.strip() for k, v in (claude or {}).items() if isinstance(v, str) and v.strip()}
    if tokens:
        bundle["claude"] = tokens
    return bundle


def parse_bundle(text: str) -> dict:
    try:
        bundle = json.loads(text)
    except json.JSONDecodeError:
        raise CredentialError(f"{BUNDLE_SECRET} is not JSON") from None
    if not isinstance(bundle, dict) or bundle.get("version") != BUNDLE_VERSION:
        raise CredentialError(f"{BUNDLE_SECRET} is not a version {BUNDLE_VERSION} credentials bundle")
    claude = bundle.get("claude", {})
    for name in [k for k in bundle if k in SECRET_KINDS or (ACCOUNT_RE.fullmatch(k) and account_kind(k) != "claude")]:
        entry = bundle[name]
        if account_kind(name) == "antigravity":
            try:
                antigravity_token(entry.get("login") if isinstance(entry, dict) else None)
            except CredentialError:
                raise CredentialError(f"{BUNDLE_SECRET}: the {name} entry has no refresh token") from None
            continue
        if account_kind(name) == "codex" and not (isinstance(entry, dict) and isinstance(entry.get("access_token"), str)
                                                  and entry["access_token"]):
            raise CredentialError(f"{BUNDLE_SECRET}: the {name} entry has no access token")
        if account_kind(name) == "grok" and not (
                isinstance(entry, dict) and isinstance(entry.get("scope"), str) and isinstance(entry.get("entry"), dict)
                and isinstance(entry["entry"].get("key"), str) and entry["entry"]["key"]):
            raise CredentialError(f"{BUNDLE_SECRET}: the {name} entry has no key")
        if "expires_at" in entry and not isinstance(entry["expires_at"], (int, float, type(None))):
            raise CredentialError(f"{BUNDLE_SECRET}: the {name} expiry is not a number")
    if not isinstance(claude, dict) or not all(isinstance(k, str) and isinstance(v, str) for k, v in claude.items()):
        raise CredentialError(f"{BUNDLE_SECRET}: the Claude entry is not a map of accounts to tokens")
    token = bundle.get("dispatch_token")
    if token is not None and not (isinstance(token, str) and token.strip() and not any(c.isspace() for c in token.strip())):
        bundle.pop("dispatch_token")  # a broken extra never costs the logins; reviews just can't ask for a refresh
    return bundle


def secret_strings(obj) -> list[str]:
    """Every token-like string inside a login or bundle, for the runner to mask in logs."""
    found: list[str] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, str) and len(v) >= 16 and (
                    k in ("key", "id_token", "access_token", "refresh_token", "dispatch_token")
                    or k.startswith("claude")):
                found.append(v)
            elif isinstance(v, (dict, list)):
                found += secret_strings(v)
    elif isinstance(obj, list):
        for v in obj:
            found += secret_strings(v)
    return found


def mask(values: list[str]) -> None:
    """Ask the Actions runner to hide each value from the log (also when printed alone)."""
    if os.environ.get("GITHUB_ACTIONS") != "true":
        return
    for value in dict.fromkeys(values):
        for line in value.splitlines():
            if line.strip():
                print(f"::add-mask::{line.strip()}", flush=True)


# ---- a job's logins -------------------------------------------------------------------------------


class Job:
    """This job's logins, each written into its own private folder for one CLI."""

    def __init__(self, bundle: dict, root: Path, error: str = ""):
        self.bundle = bundle
        self.root = root
        self.error = error  # why the secret could not be used, if it couldn't

    @classmethod
    def create(cls, bundle: dict, parent: str | None = None, error: str = "") -> Job:
        root = Path(tempfile.mkdtemp(prefix="codeturtle-logins-", dir=parent))
        root.chmod(0o700)
        job = cls(bundle, root, error)
        try:
            job._write()
        except BaseException:
            job.cleanup()  # never leave a half-written folder of tokens behind
            raise
        return job

    def _file(self, path: Path, data: dict) -> None:
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as fh:
            json.dump(data, fh)

    def _write(self) -> None:
        for name in self.accounts("codex", include_first=True):
            codex = self.bundle.get(name)
            if codex:
                # No refresh token, and refreshed "now": Codex uses the access token as it is and never
                # tries to rotate the shared login (it can't: it has nothing to rotate with).
                self._file(self.home(name) / "auth.json", {
                    "auth_mode": "chatgpt", "OPENAI_API_KEY": None, "last_refresh": iso(now()),
                    "tokens": {"id_token": codex.get("id_token", ""), "access_token": codex["access_token"],
                               "refresh_token": "", "account_id": codex.get("account_id", "")},
                })
        for name in self.accounts("grok", include_first=True):
            grok = self.bundle.get(name)
            if grok:
                self._file(self.home(name) / "auth.json", {grok["scope"]: grok["entry"]})
        for name in self.accounts("antigravity", include_first=True):
            entry = self.bundle.get(name)
            if entry:
                self._file(self.home(name) / ANTIGRAVITY_TOKEN, entry["login"])
        for name in self.accounts("claude", include_first=True):
            self.home(name).mkdir(mode=0o700, parents=True, exist_ok=True)

    def home(self, provider: str) -> Path:
        return self.root / provider

    def accounts(self, kind: str, include_first: bool = False) -> list[str]:
        """The further accounts of `kind` in the bundle (`codex-2`, ...), in number order."""
        pool = (self.bundle.get("claude") or {}) if kind == "claude" else self.bundle
        names = [n for n in pool if ACCOUNT_RE.fullmatch(n) and account_kind(n) == kind]
        names.sort(key=account_number)
        return ([kind] if include_first else []) + names

    def claude_accounts(self, include_first: bool = False) -> list[str]:
        return self.accounts("claude", include_first)

    def claude_token(self, name: str) -> str:
        return (self.bundle.get("claude") or {}).get(name, "")

    def has(self, provider: str) -> bool:
        if account_kind(provider) in SECRET_KINDS:
            return bool(self.bundle.get(provider))
        return bool(self.claude_token(provider))

    def expires_at(self, provider: str) -> float | None:
        entry = self.bundle.get(provider) if account_kind(provider) in ("codex", "grok") else None
        return entry.get("expires_at") if isinstance(entry, dict) else None

    def dispatch_token(self) -> str:
        return (self.bundle.get("dispatch_token") or "").strip()

    def problem(self, provider: str) -> tuple[str, str]:
        """("", "") when the provider's login is here and current; else (unset|missing|expired, why)."""
        if self.error == NOT_SET:
            return "unset", self.error
        if self.error:
            return "missing", self.error
        if not self.has(provider):
            return "missing", f"no login for it in the {BUNDLE_SECRET} secret"
        exp = self.expires_at(provider)
        if exp and exp <= now():
            return "expired", f"its token in {BUNDLE_SECRET} expired at {iso(exp)}"
        return "", ""

    def env_for(self, provider: str) -> dict:
        """The login settings of one CLI: its own folder (and token), nothing of the others'."""
        if account_kind(provider) in ("codex", "grok"):
            return {f"{account_kind(provider).upper()}_HOME": str(self.home(provider))}
        if account_kind(provider) == "antigravity":
            return {"HOME": str(self.home(provider)), **ANTIGRAVITY_ENV}
        env = {"CLAUDE_CONFIG_DIR": str(self.home(provider))}
        token = self.claude_token(provider)
        if token:
            env["CLAUDE_CODE_OAUTH_TOKEN"] = token
        return env

    def cleanup(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)


_JOB: Job | None = None
# Setting up, replacing and removing the job's logins happen one at a time: the health checks and
# the review passes ask for them from several threads.
_LOCK = threading.RLock()


def active() -> Job:
    """This process's logins. There always are some: taken from the environment on first use, and
    without the secret an empty set that says why."""
    with _LOCK:
        return _JOB or from_environment()


def activate(text: str, parent: str | None = None, log=print) -> Job:
    """Use the logins in `text` (the secret) for this process. An unusable secret still activates,
    with no logins, so every provider reports why."""
    try:
        bundle, error = parse_bundle(text), ""
    except CredentialError as e:
        bundle, error = {}, str(e)
        log(f"Provider logins: {e}")
    return _use(bundle, parent, error)


def _use(bundle: dict, parent: str | None, error: str) -> Job:
    global _JOB
    with _LOCK:
        deactivate()
        mask(secret_strings(bundle))
        _JOB = Job.create(bundle, parent, error)
        atexit.register(deactivate)  # the folder goes even when the caller forgets
        return _JOB


def deactivate() -> None:
    global _JOB
    with _LOCK:
        if _JOB:
            _JOB.cleanup()
        _JOB = None
        _REQUEST.clear()  # a request belongs to the logins it was made for


def from_environment(log=print) -> Job:
    """Take CODETURTLE_CREDENTIALS out of this process's environment (so no child process inherits
    it) and use it. Without it there are no logins: the host's own are never used."""
    with _LOCK:
        text = os.environ.pop(BUNDLE_ENV, "").strip()
        parent = os.environ.get("RUNNER_TEMP") or None
        if not text:
            return _use({}, parent, NOT_SET)
        return activate(text, parent, log)


# ---- asking for a refresh (a review) -------------------------------------------------------------

_REQUEST: dict = {}  # this process's one request: {"state": started|running|recent|off|failed, "detail": ...}


def due_for_request(providers: list[str], job: Job | None = None) -> list[str]:
    """The rotating logins among `providers` (Codex, Grok) that are in the bundle and have expired or
    have less than REQUEST_BELOW_S left."""
    job = job or active()
    due = []
    for name in dict.fromkeys(providers):
        if account_kind(name) not in REFRESHERS or not job.has(name):
            continue
        exp = job.expires_at(name)
        if exp and exp - now() < REQUEST_BELOW_S:
            due.append(name)
    return due


def _github(method: str, path: str, token: str, data: dict | None = None) -> tuple[int, dict]:
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json",
               "X-GitHub-Api-Version": "2022-11-28", "User-Agent": f"codeturtle/{__version__}"}
    body = None
    if data is not None:
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(GITHUB_API + path, body, headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=HTTP_TIMEOUT_S) as resp:
            raw = resp.read()
            return resp.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        # Only the status: a body is never echoed.
        raise CredentialError(f"GitHub answered HTTP {e.code}") from None
    except (OSError, ValueError) as e:
        raise CredentialError(f"could not reach GitHub: {type(e).__name__}") from None


def request_refresh(providers: list[str], log=print) -> dict:
    """Start the `credentials` workflow when a login this review would use has expired or is close
    to it, unless a run is already on its way or just ran. Once per process; never raises. The
    review never refreshes anything itself: the workflow stays the only place that rotates logins."""
    with _LOCK:
        if _REQUEST:
            return _REQUEST
        job = active()
        due = due_for_request(providers, job)
        if not due:
            return _REQUEST
        token = job.dispatch_token()
        names = ", ".join(due)
        if not token:
            _REQUEST.update(state="off", providers=due,
                            detail=f"{BUNDLE_SECRET} has no dispatch token ({DISPATCH_SECRET} is not set up)")
            log(f"Provider logins: {names} expired or close to it; can't start the `credentials` workflow: "
                f"{_REQUEST['detail']}")
            return _REQUEST
        base = f"/repos/{ACTION_REPO}/actions/workflows/{WORKFLOW}"
        try:
            _, runs = _github("GET", f"{base}/runs?per_page=5", token)
            for run in runs.get("workflow_runs") or []:
                started = parse_iso(run.get("created_at")) or 0
                if run.get("status") != "completed":
                    _REQUEST.update(state="running", providers=due, detail="a run is already on its way")
                    break
                if now() - started < REQUEST_QUIET_S:
                    _REQUEST.update(state="recent", providers=due, detail=f"a run started at {iso(started)}")
                    break
            else:
                _github("POST", f"{base}/dispatches", token, {"ref": WORKFLOW_REF})
                _REQUEST.update(state="started", providers=due, detail="started")
        except CredentialError as e:
            _REQUEST.update(state="failed", providers=due, detail=str(e))
        log(f"Provider logins: {names} expired or close to it; `credentials` workflow: "
            f"{_REQUEST['state']} ({_REQUEST['detail']})")
        return _REQUEST


def refresh_request() -> dict:
    """What request_refresh did in this process ({} when it did nothing)."""
    with _LOCK:
        return dict(_REQUEST)


# ---- refreshing (the credentials workflow only) ---------------------------------------------------


def _post(url: str, data: dict, form: bool) -> dict:
    body = urllib.parse.urlencode(data).encode() if form else json.dumps(data).encode()
    headers = {"Content-Type": "application/x-www-form-urlencoded" if form else "application/json",
               "Accept": "application/json", "User-Agent": f"codeturtle/{__version__}"}
    host = urllib.parse.urlparse(url).netloc
    try:
        with urllib.request.urlopen(urllib.request.Request(url, body, headers), timeout=HTTP_TIMEOUT_S) as resp:
            return json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as e:
        # Only the error code: a body is never echoed, in case it carries a token.
        code = ""
        with contextlib.suppress(Exception):
            err = json.loads(e.read() or b"{}")
            code = err.get("error") if isinstance(err.get("error"), str) else (err.get("error") or {}).get("code", "")
        raise CredentialError(f"{host} refused the refresh: HTTP {e.code} {str(code)[:60]}".rstrip()) from None
    except (OSError, ValueError) as e:
        raise CredentialError(f"could not reach {host}: {type(e).__name__}") from None


def refresh_codex(login: dict) -> dict:
    """Codex's own refresh request. The answer's refresh token replaces the old one, which is now spent."""
    tokens = codex_tokens(login)
    if not tokens.get("refresh_token"):
        raise CredentialError(f"the Codex login has no refresh token; {SEED_HELP}")
    got = _post(CODEX_TOKEN_URL, {"client_id": CODEX_CLIENT_ID, "grant_type": "refresh_token",
                                  "refresh_token": tokens["refresh_token"]}, form=False)
    if not isinstance(got.get("access_token"), str) or not got["access_token"]:
        raise CredentialError("auth.openai.com answered without an access token")
    new = json.loads(json.dumps(login))
    for key in ("id_token", "access_token", "refresh_token"):
        if isinstance(got.get(key), str) and got[key]:
            new["tokens"][key] = got[key]
    new["last_refresh"] = iso(now())
    return new


def _token_endpoint(issuer: str) -> str:
    parsed = urllib.parse.urlparse(issuer)
    if parsed.scheme != "https" or not parsed.netloc:
        raise CredentialError("the Grok login's issuer is not an https URL")
    url = issuer.rstrip("/") + "/.well-known/openid-configuration"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": f"codeturtle/{__version__}"})
        with urllib.request.urlopen(req, timeout=HTTP_TIMEOUT_S) as resp:
            endpoint = json.loads(resp.read()).get("token_endpoint", "")
    except (OSError, ValueError) as e:
        raise CredentialError(f"could not read {parsed.netloc}'s OpenID configuration: {type(e).__name__}") from None
    if urllib.parse.urlparse(endpoint).scheme != "https" or urllib.parse.urlparse(endpoint).netloc != parsed.netloc:
        raise CredentialError(f"{parsed.netloc} names a token endpoint on another host")
    return endpoint


def refresh_grok(login: dict) -> dict:
    """A standard OpenID refresh against the issuer Grok signed in with."""
    scope, entry = grok_entry(login)
    if not entry.get("refresh_token"):
        raise CredentialError(f"the Grok login has no refresh token; {SEED_HELP}")
    if not entry.get("oidc_issuer") or not entry.get("oidc_client_id"):
        raise CredentialError("the Grok login does not name its issuer and client")
    got = _post(_token_endpoint(entry["oidc_issuer"]), {
        "grant_type": "refresh_token", "refresh_token": entry["refresh_token"],
        "client_id": entry["oidc_client_id"]}, form=True)
    if not isinstance(got.get("access_token"), str) or not got["access_token"]:
        raise CredentialError("the Grok issuer answered without an access token")
    fresh = dict(entry)
    fresh["key"] = got["access_token"]
    if isinstance(got.get("refresh_token"), str) and got["refresh_token"]:
        fresh["refresh_token"] = got["refresh_token"]
    t = now()
    exp = jwt_exp(got["access_token"]) or t + float(got.get("expires_in") or 3600)
    fresh["create_time"], fresh["expires_at"] = iso(t), iso(exp)
    new = dict(login)
    new[scope] = fresh
    return new


REFRESHERS = {"codex": refresh_codex, "grok": refresh_grok}


def set_secret(repo: str, name: str, value: str) -> None:
    from . import github
    github.gh(["secret", "set", name, "--repo", repo], stdin=value)


def _load_source(name: str) -> dict | None:
    secret = source_secret(name)
    text = os.environ.get(secret, "").strip()
    if not text:
        return None
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        raise CredentialError(f"the {secret} secret is not JSON; {SEED_HELP}") from None
    if not isinstance(data, dict):
        raise CredentialError(f"the {secret} secret is not a JSON object; {SEED_HELP}")
    return data


def _left(exp: float | None) -> str:
    if not exp:
        return "unknown expiry"
    s = exp - now()
    if s <= 0:
        return "EXPIRED"
    return f"{s / 86400:.1f} days left" if s >= 86400 else f"{s / 3600:.1f} hours left"


def refresh_main(force: list[str] | None = None, owners: list[str] | None = None,
                 repos: list[str] | None = None, check: bool = False, out=print) -> int:
    """Refresh what is due, save rotated logins back, and give every codeturtle repository the
    access tokens. Run by the `credentials` workflow, never by a review."""
    from . import fleet, github
    force = [f for f in (force or []) if f]
    unknown = [f for f in force if f not in REFRESHERS and f not in rotating_accounts()]
    if unknown:
        out(f"credentials: can't force {', '.join(unknown)}; only {', '.join(REFRESHERS)} refresh "
            f"(or one account, such as codex-2)")
        return 2
    problems: list[str] = []
    logins: dict[str, dict | None] = {}
    for name in [*secret_accounts(), "claude"]:
        try:
            logins[name] = _load_source(name)
        except CredentialError as e:
            logins[name] = None
            problems.append(str(e))
    dispatch = os.environ.get(DISPATCH_SECRET, "").strip()
    mask([s for login in logins.values() for s in secret_strings(login)] + ([dispatch] if dispatch else []))
    lines = []
    for name in rotating_accounts():
        refresh = REFRESHERS[account_kind(name)]
        login = logins[name]
        if not login:
            if name in REFRESHERS:  # further accounts are optional: only a missing first one is news
                lines.append(f"- {name}: not set up ({source_secret(name)} is empty; {SEED_HELP})")
            continue
        try:
            exp = expiry(name, login)
        except CredentialError as e:
            problems.append(f"{name}: {e}")
            logins[name] = None
            continue
        due = (name in force or account_kind(name) in force or not exp
               or exp - now() < REFRESH_BELOW_S[account_kind(name)])
        if not due or check:
            lines.append(f"- {name}: {_left(exp)}{' (refresh due)' if due else ''}")
            continue
        try:
            # Prove the login can be saved before spending its refresh token: rewrite it unchanged.
            set_secret(ACTION_REPO, source_secret(name), json.dumps(login))
        except github.GitHubError as e:
            problems.append(f"{name}: not refreshed, because {source_secret(name)} can't be saved "
                            f"({fleet._short(str(e))}); give CODETURTLE_FLEET_TOKEN Secrets read/write")
            lines.append(f"- {name}: refresh SKIPPED, {_left(exp)}")
            continue
        try:
            new = refresh(login)
        except CredentialError as e:
            problems.append(f"{name}: {e}")
            lines.append(f"- {name}: refresh FAILED, {_left(exp)}")
            continue
        mask(secret_strings(new))
        try:
            set_secret(ACTION_REPO, source_secret(name), json.dumps(new))
        except github.GitHubError as e:
            # The old refresh token is spent and the new one could not be kept: sign in again.
            problems.append(f"{name}: refreshed, but saving the new login to {source_secret(name)} failed "
                            f"({fleet._short(str(e))}); the login is lost, {SEED_HELP} --only {name}")
        logins[name] = new
        lines.append(f"- {name}: refreshed, {_left(expiry(name, new))}")
    for name in [n for n in secret_accounts() if account_kind(n) == "antigravity"]:
        login = logins.get(name)
        if not login:
            continue
        try:
            antigravity_token(login)
            lines.append(f"- {name}: set up (its refresh token never rotates; each review refreshes its own access token)")
        except CredentialError as e:
            problems.append(f"{name}: {e}; {SEED_HELP} --only {name}")
            logins[name] = None
    claude = logins.get("claude") or {}
    lines.append(f"- claude: {len(claude)} account(s)" if claude else
                 f"- claude: not set up ({SOURCES['claude']} is empty; {SEED_HELP})")
    lines.append("- reviews can start this workflow" if dispatch else
                 f"- reviews can't start this workflow ({DISPATCH_SECRET} is not set; README, \"Provider logins\")")
    out("Logins:\n" + "\n".join(lines))
    if check:
        return 1 if problems else 0
    further = {n: logins[n] for n in secret_accounts() if n not in REFRESHERS and logins.get(n)}
    bundle = make_bundle(logins.get("codex"), logins.get("grok"), claude, dispatch, further)
    if set(bundle) <= {"version", "issued_at", "dispatch_token"}:
        problems.append(f"no provider is set up; {SEED_HELP}")
    else:
        text = json.dumps(bundle, separators=(",", ":"))
        try:
            fleet.identity()
            targets = fleet.discover(owners or [], repos or [])
        except (fleet.FleetError, github.GitHubError) as e:
            targets = []
            problems.append(f"could not list the repositories: {e}")
        done = 0
        for repo in targets:
            name = fleet.label(repo.slug) if repo.private else repo.slug
            try:
                set_secret(repo.slug, BUNDLE_SECRET, text)
                done += 1
            except github.GitHubError as e:
                err = fleet._short(str(e)).replace(repo.slug, name)
                problems.append(f"{name}: could not set {BUNDLE_SECRET} ({err})")
        out(f"\n{BUNDLE_SECRET} written to {done} of {len(targets)} repositories.")
    for p in problems:
        out(f"::error::{p}" if os.environ.get("GITHUB_ACTIONS") == "true" else f"error: {p}")
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a") as fh:
            fh.write("Logins:\n" + "\n".join(lines) + "\n" + "".join(f"\n- ⚠️ {p}" for p in problems) + "\n")
    return 1 if problems else 0


# ---- seeding (once, on a machine where you can sign in) ------------------------------------------


@contextlib.contextmanager
def _scratch_home(prefix: str):
    path = Path(tempfile.mkdtemp(prefix=prefix))
    path.chmod(0o700)
    try:
        yield path
    finally:
        shutil.rmtree(path, ignore_errors=True)


def _sign_in(cmd: list[str], env: dict) -> None:
    code = subprocess.run(cmd, env=env).returncode
    if code != 0:
        raise CredentialError(f"`{Path(cmd[0]).name} {' '.join(cmd[1:])}` exited {code}")


def seed_codex(device: bool, binary: str) -> dict:
    """A new Codex sign-in of its own (its own refresh token), not a copy of this machine's login."""
    with _scratch_home("codeturtle-codex-seed-") as home:
        (home / "config.toml").write_text('cli_auth_credentials_store = "file"\n')
        _sign_in([binary, "login", *(["--device-auth"] if device else [])], {**os.environ, "CODEX_HOME": str(home)})
        try:
            login = json.loads((home / "auth.json").read_text())
        except (OSError, ValueError):
            raise CredentialError("Codex signed in but wrote no auth.json") from None
    if not codex_tokens(login).get("refresh_token"):
        raise CredentialError("the Codex login has no refresh token (sign in with ChatGPT)")
    return login


def seed_grok(device: bool, binary: str) -> dict:
    with _scratch_home("codeturtle-grok-seed-") as home:
        _sign_in([binary, "login", *(["--device-auth"] if device else [])], {**os.environ, "GROK_HOME": str(home)})
        try:
            login = json.loads((home / "auth.json").read_text())
        except (OSError, ValueError):
            raise CredentialError("Grok signed in but wrote no auth.json") from None
    scope, entry = grok_entry(login)
    if not entry.get("refresh_token"):
        raise CredentialError("the Grok login has no refresh token")
    return {scope: entry}


def seed_antigravity(binary: str, run=subprocess.run) -> dict:
    """A new Antigravity sign-in of its own, in a throwaway home: the CLI shows a Google sign-in link,
    and with file token storage it saves the login there instead of in this machine's keyring."""
    with _scratch_home("codeturtle-antigravity-seed-") as home:
        env = {**os.environ, "HOME": str(home), **ANTIGRAVITY_ENV}
        code = run([binary, "-p", "Reply with OK.", "--output-format", "json"], env=env, cwd=str(home)).returncode
        try:
            login = json.loads((home / ANTIGRAVITY_TOKEN).read_text())
        except (OSError, ValueError):
            raise CredentialError(f"Antigravity wrote no login (it exited {code})") from None
    antigravity_token(login)
    return login


def seed_claude(ask=getpass.getpass, say=print, confirm=input) -> dict:
    """`claude setup-token` tokens never rotate, so the ones saved on this machine can be shared."""
    from .providers import TOKEN_FILE_RE, claude_token_file
    from . import state_dir
    saved = {}
    if claude_token_file().is_file():
        saved["claude"] = claude_token_file().read_text().strip()
    with contextlib.suppress(OSError):
        for p in state_dir().iterdir():
            m = TOKEN_FILE_RE.fullmatch(p.name)
            if m and p.read_text().strip():
                saved[f"claude-{m.group(1)}"] = p.read_text().strip()
    if saved and confirm(f"Use the {len(saved)} Claude token(s) saved in {state_dir()}? [Y/n] ").strip().lower() in ("", "y", "yes"):
        return saved
    tokens, n = {}, 1
    say("Paste a `claude setup-token` token for each Claude account (empty to finish).")
    while True:
        name = "claude" if n == 1 else f"claude-{n}"
        token = ask(f"Claude account {n} token: ").strip()
        if not token:
            return tokens
        if any(c.isspace() for c in token):
            say("That does not look like a token; try again.")
            continue
        tokens[name] = token
        n += 1


def seed_main(only: list[str] | None = None, device: bool = False, repo: str = ACTION_REPO,
              out=print) -> int:
    from . import github
    from .providers import MissingCLI, find_bin
    # Antigravity is opt-in (`--only antigravity`): most setups don't use it.
    names = [n for n in (only or ["codex", "grok", "claude"]) if n]
    unknown = [n for n in names if n not in SOURCES and n not in secret_accounts()]
    if unknown:
        out(f"credentials seed: unknown provider(s) {', '.join(unknown)}; expected {', '.join(SOURCES)}, "
            f"or a further Codex, Grok or Antigravity account up to {MAX_ACCOUNT} (codex-2, antigravity-2, ...)")
        return 2
    failed = 0
    for name in names:
        out(f"\n== {name} ==")
        try:
            if account_kind(name) == "codex":
                value = seed_codex(device, find_bin("codex"))
            elif account_kind(name) == "grok":
                value = seed_grok(device, find_bin("grok"))
            elif account_kind(name) == "antigravity":
                value = seed_antigravity(find_bin("antigravity"))
            else:
                value = seed_claude()
                if not value:
                    out("No Claude token given; skipped.")
                    continue
            set_secret(repo, source_secret(name), json.dumps(value))
            out(f"Saved to the {source_secret(name)} secret of {repo}.")
        except (CredentialError, MissingCLI, github.GitHubError) as e:
            failed += 1
            out(f"{name}: {e}")
    try:
        github.gh(["workflow", "run", WORKFLOW, "--repo", repo])
        out(f"\nStarted the {WORKFLOW} workflow: every codeturtle repository gets the logins in a minute.")
    except github.GitHubError as e:
        out(f"\nCould not start the {WORKFLOW} workflow ({e}); it runs every two hours anyway.")
    return 1 if failed else 0
