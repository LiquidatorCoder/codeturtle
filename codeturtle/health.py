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

from . import credentials, limits, tools
from .providers import (
    SETUP_RE, MissingCLI, ProviderError, account_token, claude_token_file, find_bin, kind, label, model_for,
    parse_json, run_process,
)

STATUS_COMMAND = {
    "codex": ["login", "status"],
    "claude": ["auth", "status", "--json"],
    "grok": ["models"],  # prints "You are logged in with ..." before the model list
}
TIMEOUT_S = 20
FIX = {
    "codex": "run `codex login` on the runner host",
    "grok": "run `grok login` on the runner host",
    "claude": "run `claude setup-token` on the runner host and save the token to "
              "`~/.codeturtle/claude-oauth-token` (mode 600)",
}
# The same, for a job that brings its own logins (CODETURTLE_CREDENTIALS).
SHARED_FIX = {
    "missing": f"{credentials.SEED_HELP} (README, \"Provider logins\")",
    "expired": f"the `credentials` workflow in {credentials.ACTION_REPO} has not refreshed it: check its "
               f"last run (Actions → credentials), or {credentials.SEED_HELP}",
    "logged_out": f"its saved login was refused; {credentials.SEED_HELP}",
}
LOGGED_IN_RE = re.compile(r"\blogged in\b", re.IGNORECASE)


@dataclass
class Health:
    provider: str
    status: str  # ok | missing | logged_out | unknown (the check itself could not tell)
    detail: str = ""

    @property
    def broken(self) -> bool:
        return self.status in ("missing", "logged_out")

    def fix(self) -> str:
        name = kind(self.provider)
        if self.status == "missing":
            override = f"CODETURTLE_{name.upper()}_BIN"
            if os.environ.get(override):
                return f"fix or remove `{override}`: it does not point at an executable {name} CLI"
            if tools.use_pinned() and name in tools.PINS:
                return (f"the pinned {name} CLI could not be installed on this runner ({self.detail}); "
                        f"set `CODETURTLE_{name.upper()}_BIN` to use another one")
            return f"install the {name} CLI on the runner host or set `CODETURTLE_{name.upper()}_BIN`"
        job = credentials.active()
        if job:
            why, _ = job.problem(self.provider)
            return SHARED_FIX[why or "logged_out"]
        if name != self.provider and name == "claude":
            return ("run `claude setup-token` on the runner host while signed in to that account and save "
                    f"the token to `~/.codeturtle/{claude_token_file(self.provider).name}` (mode 600)")
        return FIX.get(name, f"log in to {self.provider} on the runner host")

    def warning(self) -> str:
        """The note shown on the PR for a broken provider."""
        problem = "its CLI is not installed" if self.status == "missing" else "it is not logged in"
        return f"⚠️ {label(self.provider)} can't review on this runner: {problem}. To fix it, {self.fix()}."


def _first_line(text: str) -> str:
    return next((line.strip() for line in text.splitlines() if line.strip()), "")[:200]


def check(provider: str) -> Health:
    cli = kind(provider)
    if cli not in STATUS_COMMAND:
        return Health(provider, "unknown", "no health check for this provider")
    # The login first: no point downloading a CLI that has no login to run with.
    job = credentials.active()
    if job:
        why, detail = job.problem(provider)
        if why:
            return Health(provider, "logged_out", detail)
    try:
        binary = find_bin(cli)
    except MissingCLI as e:
        return Health(provider, "missing", str(e))
    if not job and cli != provider and not account_token(provider):
        return Health(provider, "logged_out", f"no token saved in {claude_token_file(provider)}")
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
    state = {"ok": "ok", "missing": "NOT INSTALLED", "logged_out": "NOT LOGGED IN", "unknown": "unknown"}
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
