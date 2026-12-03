"""Provider health check: is each model CLI installed and logged in on this runner?

It runs each CLI's own status command (no model call, no quota) in the same minimal environment
the reviews use, so it sees what a review would see. Every review runs it first: a provider that
fails is tried last and named on the PR with the fix, instead of failing a review the first time
it is needed. `python3 -m codeturtle doctor` prints the same check.
"""

from __future__ import annotations

import os
import re
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from . import credentials, limits, sandbox, tools
from .providers import (
    SETUP_RE, MissingCLI, NoSandbox, ProviderError, find_bin, kind, label, model_for, parse_json,
    require_sandbox, run_process,
)

STATUS_COMMAND = {
    "codex": ["login", "status"],
    "claude": ["auth", "status", "--json"],
    "grok": ["models"],  # prints "You are logged in with ..." before the model list
    "antigravity": ["usage"],  # the quota left: "Gemini Models  Weekly Limit Remaining  98%  ..."
}
QUOTA_RE = re.compile(r"limit remaining", re.IGNORECASE)
TIMEOUT_S = 20
# The logins come only with the job (CODETURTLE_CREDENTIALS), never from the host.
SHARED_FIX = {
    "unset": f"pass `credentials: ${{{{ secrets.{credentials.BUNDLE_SECRET} }}}}` to the codeturtle action "
             f"(`python3 -m codeturtle fleet` brings the workflow up to date) and check that the "
             f"`credentials` workflow in {credentials.ACTION_REPO} has run",
    "missing": f"{credentials.SEED_HELP} (README, \"Provider logins\")",
    "expired": f"the `credentials` workflow in {credentials.ACTION_REPO} has not refreshed it: check its "
               f"last run (Actions → credentials), or {credentials.SEED_HELP}",
    "logged_out": f"its saved login was refused; {credentials.SEED_HELP}",
}
# When the review itself started (or found) a refresh, the fix is to wait for it, not to go looking.
REQUESTED_FIX = {
    "started": f"this review started the `credentials` workflow in {credentials.ACTION_REPO} to refresh it: "
               f"comment `/review` again once that run has finished (a few minutes)",
    "running": f"the `credentials` workflow in {credentials.ACTION_REPO} is already refreshing it: "
               f"comment `/review` again once that run has finished (a few minutes)",
    "recent": f"the `credentials` workflow in {credentials.ACTION_REPO} ran a few minutes ago: "
              f"comment `/review` again; if this note comes back, check that run (Actions → credentials)",
}
LOGGED_IN_RE = re.compile(r"\blogged in\b", re.IGNORECASE)


@dataclass
class Health:
    provider: str
    status: str  # ok | missing | no_sandbox | logged_out | unknown (the check itself could not tell)
    detail: str = ""

    @property
    def broken(self) -> bool:
        return self.status in ("missing", "no_sandbox", "logged_out")

    def fix(self) -> str:
        name = kind(self.provider)
        if self.status == "no_sandbox":
            return sandbox.FIX
        if self.status == "missing":
            override = f"CODETURTLE_{name.upper()}_BIN"
            if os.environ.get(override):
                return f"fix or remove `{override}`: it does not point at an executable {name} CLI"
            if tools.use_pinned() and name in tools.PINS:
                return (f"the pinned {name} CLI could not be installed on this runner ({self.detail}); "
                        f"set `CODETURTLE_{name.upper()}_BIN` to use another one")
            return f"install the {name} CLI on the runner host or set `CODETURTLE_{name.upper()}_BIN`"
        why, _ = credentials.active().problem(self.provider)
        if why == "expired":
            asked = credentials.refresh_request()
            if self.provider in asked.get("providers", []) and asked.get("state") in REQUESTED_FIX:
                return REQUESTED_FIX[asked["state"]]
        return SHARED_FIX[why or "logged_out"]

    def warning(self) -> str:
        """The note shown on the PR for a broken provider."""
        problem = {"missing": "its CLI is not installed",
                   "no_sandbox": "its read-only sandbox can't start"}.get(self.status, "it is not logged in")
        return f"⚠️ {label(self.provider)} can't review on this runner: {problem}. To fix it, {self.fix()}."


def _first_line(text: str) -> str:
    return next((line.strip() for line in text.splitlines() if line.strip()), "")[:200]


def check(provider: str) -> Health:
    cli = kind(provider)
    if cli not in STATUS_COMMAND:
        return Health(provider, "unknown", "no health check for this provider")
    # The login first: no point downloading a CLI that has no login to run with.
    why, detail = credentials.active().problem(provider)
    if why:
        return Health(provider, "logged_out", detail)
    try:
        binary = find_bin(cli)
    except MissingCLI as e:
        return Health(provider, "missing", str(e))
    if cli == "codex":
        try:
            require_sandbox(binary)
        except NoSandbox as e:
            return Health(provider, "no_sandbox", str(e))
    with tempfile.TemporaryDirectory(prefix="codeturtle-health-") as tmp:
        try:
            code, out, err = run_process([binary, *STATUS_COMMAND[cli]], "", tmp, TIMEOUT_S, provider=provider)
        except ProviderError:
            return Health(provider, "unknown", f"status check timed out after {TIMEOUT_S}s")
        except OSError as e:
            return Health(provider, "unknown", f"status check could not start: {e}")
    if cli == "claude":
        data = parse_json(out) or {}
        if data.get("loggedIn") is True:
            return Health(provider, "ok", f"logged in ({data.get('authMethod') or 'unknown method'})")
        if data.get("loggedIn") is False:
            return Health(provider, "logged_out", "claude auth status: not logged in")
    text = f"{out}\n{err}"
    if cli == "antigravity" and code == 0 and QUOTA_RE.search(out):
        row = next(line for line in out.splitlines() if QUOTA_RE.search(line))
        cells = [c.strip() for c in row.split("\t") if c.strip()]
        quota = f"{cells[0]}: {cells[1].lower()} {cells[2]}" if len(cells) >= 3 else row.strip()
        return Health(provider, "ok", f"signed in ({quota[:120]})")
    m = SETUP_RE.search(text)
    if m:
        return Health(provider, "logged_out", _first_line(text[m.start():]))
    m = LOGGED_IN_RE.search(text)
    if code == 0 and m:
        return Health(provider, "ok", _first_line(text[m.start():]))
    return Health(provider, "unknown", f"status check exited {code}: {_first_line(text)}")


def check_all(providers: list[str]) -> dict[str, Health]:
    """Check every provider at once (each check takes a second or two)."""
    names = list(dict.fromkeys(providers))
    if not names:
        return {}
    with ThreadPoolExecutor(max_workers=len(names)) as pool:
        return dict(zip(names, pool.map(check, names)))


def doctor(providers: list[str], models: dict, out=print) -> int:
    """Print each provider's state; exit status 1 when any provider can't run here."""
    results = check_all(providers)
    remembered = limits.active()
    width = max((len(label(p)) for p in providers), default=0)
    state = {"ok": "ok", "missing": "NOT INSTALLED", "no_sandbox": "NO SANDBOX", "logged_out": "NOT LOGGED IN",
             "unknown": "unknown"}
    for name in providers:
        h = results[name]
        line = f"{label(name):<{width}}  {model_for(models, name):<18} {state[h.status]}"
        if h.detail:
            line += f" — {h.detail}"
        out(line)
        if h.broken:
            out(f"{'':<{width}}  fix: {h.fix()}")
        if name in remembered:
            out(f"{'':<{width}}  usage limit until {limits.fmt_time(remembered[name])} (seen by an earlier review)")
    broken = [label(n) for n, h in results.items() if h.broken]
    names = " and ".join([", ".join(broken[:-1]), broken[-1]] if len(broken) > 1 else broken)
    out(f"\n{names} can't review on this runner." if broken else "\nEvery provider can review.")
    return 1 if broken else 0
