"""Can Codex's read-only sandbox start on this host?

Codex runs every command a review makes (reading files, grepping the code) inside its sandbox:
Seatbelt on macOS, always there; bubblewrap (`bwrap`) on Linux, the host's own on PATH or the build
codeturtle installs beside the pinned CLI (tools.EXTRAS). bwrap needs unprivileged user namespaces,
which Ubuntu 24.04 and later restrict with AppArmor (`kernel.apparmor_restrict_unprivileged_userns`)
for every program without a profile that allows them. When the sandbox can't start, Codex still
answers, but every command it tries fails, so its review would quietly miss the code it meant to
read. The health check runs this first, and a review skips Codex when its sandbox can't start.

On a GitHub-hosted runner (a throwaway VM with passwordless sudo) codeturtle lifts that restriction
for the rest of the job. On any other host it changes nothing and says how to fix it.
"""

from __future__ import annotations

import os
import platform
import subprocess
import tempfile
from pathlib import Path

USERNS_KNOB = Path("/proc/sys/kernel/apparmor_restrict_unprivileged_userns")
TIMEOUT_S = 20
FIX = ("allow unprivileged user namespaces for bubblewrap on this host: an AppArmor profile for it, "
       "or `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0` "
       "(add it to /etc/sysctl.d/ to keep it after a reboot)")

_checked: dict[str, str] = {}  # codex binary -> problem ("" when its sandbox starts)


def github_hosted() -> bool:
    return os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"


def userns_restricted() -> bool:
    try:
        return USERNS_KNOB.read_text().strip() == "1"
    except OSError:
        return False


def _first_line(text: str) -> str:
    return next((line.strip() for line in text.splitlines() if line.strip()), "")[:200]


def _try(codex: str, env: dict) -> str:
    """Run `true` in Codex's sandbox; the problem, or "" when it started."""
    with tempfile.TemporaryDirectory(prefix="codeturtle-sandbox-") as home:
        run_env = {**env, "CODEX_HOME": home}  # no host or job config: only the sandbox is tested
        try:
            proc = subprocess.run([codex, "sandbox", "--", "true"], cwd=home, env=run_env,
                                  stdin=subprocess.DEVNULL, capture_output=True, text=True,
                                  timeout=TIMEOUT_S)
        except subprocess.TimeoutExpired:
            return f"`codex sandbox` did not finish in {TIMEOUT_S}s"
        except OSError as e:
            return f"`codex sandbox` could not start: {e}"
    if proc.returncode == 0:
        return ""
    return _first_line(proc.stderr) or _first_line(proc.stdout) or f"`codex sandbox` exited {proc.returncode}"


def _lift_restriction(log) -> bool:
    """On a GitHub-hosted runner, allow user namespaces for this job's VM. True when it did."""
    try:
        proc = subprocess.run(["sudo", "-n", "sysctl", "-w", "kernel.apparmor_restrict_unprivileged_userns=0"],
                              stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=TIMEOUT_S)
    except (OSError, subprocess.TimeoutExpired):
        return False
    if proc.returncode == 0:
        log("Allowed user namespaces on this GitHub-hosted runner, so Codex's sandbox can start")
        return True
    return False


def problem(codex: str, env: dict, log=print) -> str:
    """Why Codex's sandbox can't start on this host ("" when it can). Checked once per process."""
    if platform.system() != "Linux":
        return ""
    if codex not in _checked:
        why = _try(codex, env)
        if why and userns_restricted() and github_hosted() and _lift_restriction(log):
            why = _try(codex, env)
        _checked[codex] = why
    return _checked[codex]
