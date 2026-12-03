"""Pinned model CLIs, so a review runs the same Codex, Grok, Claude and Antigravity on every runner host.

Each CLI is downloaded once per host from its vendor's release, checked against the SHA-256 pinned
here, and kept in `<state dir>/tools/<cli>/<version>/` with the files it needs beside it (EXTRAS:
Codex's bubblewrap on Linux). A host needs nothing installed beforehand. A GitHub-hosted runner
starts empty, so the action keeps this folder in the Actions cache under `cache_key()`.
`CODETURTLE_<NAME>_BIN` still points a CLI at a binary of your choice, and `CODETURTLE_CLIS=path`
uses whatever is on PATH instead (the behaviour before 1.8).

To move to a newer CLI, change its version and every platform's checksum together (for Codex also
the bwrap checksums in EXTRAS), and run
`python3 -m codeturtle tools` on the Mac to check that the pins download.
"""

from __future__ import annotations

import contextlib
import fcntl
import hashlib
import os
import platform
import shutil
import tarfile
import tempfile
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from . import __version__, state_dir

DOWNLOAD_TIMEOUT_S = 300
CHUNK = 1 << 20


@dataclass(frozen=True)
class Asset:
    url: str
    sha256: str
    member: str = ""  # the binary's name inside a .tar.gz; empty for a bare binary


CODEX = "0.173.0"
CODEX_URL = f"https://github.com/openai/codex/releases/download/rust-v{CODEX}/codex-%s.tar.gz"
GROK = "1.0.97"
GROK_URL = f"https://x.ai/cli/grok-{GROK}-%s"
CLAUDE = "2.1.333"
CLAUDE_URL = f"https://downloads.claude.ai/claude-code-releases/{CLAUDE}/%s/claude"
# Google's Antigravity CLI (`agy`): the URLs and sha512 sums come from its updater's per-platform
# manifests (antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/<platform>.json).
ANTIGRAVITY = "1.5.23"
ANTIGRAVITY_URL = (f"https://storage.googleapis.com/antigravity-public/antigravity-cli/"
                   f"{ANTIGRAVITY}-4790387785728000/%s.tar.gz")

PINS: dict[str, tuple[str, dict[str, Asset]]] = {
    "codex": (CODEX, {
        "darwin-arm64": Asset(CODEX_URL % "aarch64-apple-darwin",
                              "b86f5558ea21fbbbbd17bab6144484ef22988cc9cefb3e58e2d438b463ad949e",
                              "codex-aarch64-apple-darwin"),
        "darwin-x64": Asset(CODEX_URL % "x86_64-apple-darwin",
                            "3e12f3da9e9fadfabaf1985b27dc7fd6f320a015f5f807670d71cdc4d033f3db",
                            "codex-x86_64-apple-darwin"),
        "linux-x64": Asset(CODEX_URL % "x86_64-unknown-linux-musl",
                           "9f2e6e3cc1979d74c262aab702db9c1140d3c7480594e7bc02955544ccd24619",
                           "codex-x86_64-unknown-linux-musl"),
        "linux-arm64": Asset(CODEX_URL % "aarch64-unknown-linux-musl",
                             "a85c2cbc13783d191e1828c2474e86099a6d9350dddff42aa5fd88b6d07c39cc",
                             "codex-aarch64-unknown-linux-musl"),
    }),
    "grok": (GROK, {
        "darwin-arm64": Asset(GROK_URL % "macos-aarch64",
                              "0b42371fb80db63b310a90cfef4ddcdab960dcaaae8ee6a7d23e7d18e190ecd1"),
        "darwin-x64": Asset(GROK_URL % "macos-x86_64",
                            "da7de5e7f1f1c6bace0b1f1f75b95f889ebd8c4069a1dff1ca7b86d755c6a22b"),
        "linux-x64": Asset(GROK_URL % "linux-x86_64",
                           "35a69ef3d4d480e5c4cae199fe07c39eaa9610cf7a6b5227d77a22f4a2b50270"),
        "linux-arm64": Asset(GROK_URL % "linux-aarch64",
                             "0185afc76a8e026bbb886ba031458e22053a836e22920b01ba81a87005e126dd"),
    }),
    "claude": (CLAUDE, {
        "darwin-arm64": Asset(CLAUDE_URL % "darwin-arm64",
                              "f6e6e83714cb7d73c65e2235e1df6a008f44e4668b3cfecc1dea9631c8159d12"),
        "darwin-x64": Asset(CLAUDE_URL % "darwin-x64",
                            "af29ea4396d01a149c6ac30353f7921a6768615c9193f0ece89cf43238334d0b"),
        "linux-x64": Asset(CLAUDE_URL % "linux-x64",
                           "d8b4eb85b7df544a72d690779048ec5eff60c1475f00cdd4f73d0c473634967b"),
        "linux-arm64": Asset(CLAUDE_URL % "linux-arm64",
                             "98fbb6645712107686cffc5813b1cf9048611ebf5b7dcc2fe843cebf95ff75b2"),
        "linux-x64-musl": Asset(CLAUDE_URL % "linux-x64-musl",
                                "2c3eba53fb2b0f875026dd952d9128e310239e299a9f6b6576c688f92b6048dd"),
        "linux-arm64-musl": Asset(CLAUDE_URL % "linux-arm64-musl",
                                  "149c8d38dae531bdbd50cc5a7c8c0f7a7e94a823ef49469e20c53e29b045d852"),
    }),
    "antigravity": (ANTIGRAVITY, {
        "darwin-arm64": Asset(ANTIGRAVITY_URL % "darwin-arm/cli_mac_arm64",
                              "98bd322ad95bb05f874082d401d6948ccc1cf653333b4c3e9e0235f4f51da407", "antigravity"),
        "darwin-x64": Asset(ANTIGRAVITY_URL % "darwin-x64/cli_mac_x64",
                            "c71caa59a73d76a3fe06062dfed8ed3772366f76716d70f3933aadc109a7650f", "antigravity"),
        "linux-x64": Asset(ANTIGRAVITY_URL % "linux-x64/cli_linux_x64",
                           "c393f8dbcfc97c1b240b7475500ae18779e84036169b388fabd13f19e29f955c", "antigravity"),
        "linux-arm64": Asset(ANTIGRAVITY_URL % "linux-arm/cli_linux_arm64",
                             "ddfafac9ff4370d5d47b62ce941c54489c2baa3d9dfce941807abe98102e9bd9", "antigravity"),
    }),
}

# Files a CLI needs next to its binary, per platform: (path beside the binary, download). Codex runs
# every command under bubblewrap on Linux: the host's `bwrap` if it has one on PATH, else the one
# next to the Codex binary. OpenAI publishes that build with each release, so a Linux host needs no
# bubblewrap package (see sandbox.py for the kernel setting it may still need).
BWRAP_URL = f"https://github.com/openai/codex/releases/download/rust-v{CODEX}/bwrap-%s.tar.gz"
EXTRAS: dict[str, dict[str, list[tuple[str, Asset]]]] = {
    "codex": {
        "linux-x64": [("codex-resources/bwrap", Asset(
            BWRAP_URL % "x86_64-unknown-linux-musl",
            "7fea0a2cca5be1448fb729457e26c96c2486ffb27ddea19fac0aebf0a959943e",
            "bwrap-x86_64-unknown-linux-musl"))],
        "linux-arm64": [("codex-resources/bwrap", Asset(
            BWRAP_URL % "aarch64-unknown-linux-musl",
            "030656aeb4d3677a26d38635f664e34ac23d0e3cb41fca50a851eb608b771a6b",
            "bwrap-aarch64-unknown-linux-musl"))],
    },
}


class ToolError(Exception):
    """A pinned CLI could not be installed on this host."""


def use_pinned() -> bool:
    return os.environ.get("CODETURTLE_CLIS", "").strip().lower() != "path"


def tools_dir() -> Path:
    return Path(os.environ.get("CODETURTLE_TOOLS") or state_dir() / "tools").expanduser()


def _musl() -> bool:
    libc, _ = platform.libc_ver()
    if libc == "glibc":
        return False
    return any(Path(p).exists() for p in ("/lib/ld-musl-x86_64.so.1", "/lib/ld-musl-aarch64.so.1"))


def host_platform() -> str:
    """`darwin-arm64`, `darwin-x64`, `linux-x64` or `linux-arm64` (empty when unsupported)."""
    system = platform.system().lower()
    machine = platform.machine().lower()
    arch = {"x86_64": "x64", "amd64": "x64", "arm64": "arm64", "aarch64": "arm64"}.get(machine, "")
    if system not in ("darwin", "linux") or not arch:
        return ""
    return f"{system}-{arch}"


def asset_for(cli: str, plat: str | None = None) -> tuple[str, Asset]:
    """The pinned version and download for `cli` on this host (or on `plat`)."""
    version, assets = PINS[cli]
    plat = plat if plat is not None else host_platform()
    if plat.startswith("linux-") and _musl() and f"{plat}-musl" in assets:
        plat = f"{plat}-musl"
    asset = assets.get(plat)
    if not asset:
        raise ToolError(f"no pinned {cli} build for this host ({plat or platform.platform()})")
    return version, asset


def installed_path(cli: str) -> Path:
    version, _ = PINS[cli]
    return tools_dir() / cli / version / cli


def extras_for(cli: str, plat: str | None = None) -> list[tuple[str, Asset]]:
    """The files `cli` needs beside its binary on this host (or on `plat`)."""
    return EXTRAS.get(cli, {}).get(plat if plat is not None else host_platform(), [])


def cache_key(plat: str | None = None) -> str:
    """The Actions cache key for this host's pinned CLIs: it changes with any pin."""
    plat = plat if plat is not None else host_platform()
    pins = []
    for cli, (version, assets) in sorted(PINS.items()):
        pins += [cli, version, *(a.sha256 for a in assets.values())]
        pins += [f"{rel}={a.sha256}" for rel, a in extras_for(cli, plat)]
    digest = hashlib.sha256("\n".join(pins).encode()).hexdigest()[:16]
    return f"codeturtle-tools-{plat or 'unknown'}-{digest}"


def _executable(path: Path) -> bool:
    return path.is_file() and os.access(path, os.X_OK)


def _complete(cli: str, target: Path) -> bool:
    return _executable(target) and all(_executable(target.parent / rel) for rel, _ in extras_for(cli))


def _download(url: str, dest: Path) -> str:
    """Stream `url` into `dest`; return its SHA-256."""
    digest = hashlib.sha256()
    req = urllib.request.Request(url, headers={"User-Agent": f"codeturtle/{__version__}"})
    with urllib.request.urlopen(req, timeout=DOWNLOAD_TIMEOUT_S) as resp, open(dest, "wb") as fh:
        while chunk := resp.read(CHUNK):
            digest.update(chunk)
            fh.write(chunk)
    return digest.hexdigest()


def _extract(archive: Path, member: str, dest: Path) -> None:
    with tarfile.open(archive, "r:gz") as tar:
        info = next((m for m in tar.getmembers() if m.isfile() and Path(m.name).name == member), None)
        if info is None:
            raise ToolError(f"{archive.name} does not contain {member}")
        src = tar.extractfile(info)
        with src, open(dest, "wb") as fh:
            shutil.copyfileobj(src, fh, CHUNK)


@contextlib.contextmanager
def _lock(path: Path):
    """One download per CLI and host at a time: parallel jobs on a host wait for the first."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w") as fh:
        fcntl.flock(fh, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(fh, fcntl.LOCK_UN)


def ensure(cli: str, log=print) -> str:
    """The path of the pinned `cli`, downloading and checking it first if this host lacks it."""
    if cli not in PINS:
        raise ToolError(f"no pinned version of {cli}")
    target = installed_path(cli)
    if _complete(cli, target):
        return str(target)
    version, asset = asset_for(cli)
    try:
        return _install(cli, version, asset, target, log)
    except (OSError, tarfile.TarError) as e:
        raise ToolError(f"could not install {cli} {version}: {e}") from e


def _install(cli: str, version: str, asset: Asset, target: Path, log) -> str:
    with _lock(target.parent.parent / f".{version}.lock"):
        if _complete(cli, target):
            return str(target)  # another job on this host installed it while we waited
        log(f"Installing {cli} {version} on this runner (once per host)")
        if not _executable(target):
            _fetch(asset, target, f"{cli} {version}")
        for rel, extra in extras_for(cli):  # also added to a CLI installed before it needed them
            if not _executable(target.parent / rel):
                _fetch(extra, target.parent / rel, f"{cli} {version} {Path(rel).name}")
    return str(target)


def _fetch(asset: Asset, dest: Path, what: str) -> None:
    """Download `asset`, check its pin and put the executable at `dest` in one step."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent, prefix=".download-") as tmp:
        raw = Path(tmp) / "download"
        try:
            got = _download(asset.url, raw)
        except OSError as e:
            raise ToolError(f"could not download {what}: {e}") from e  # not a disk problem
        if got != asset.sha256:
            raise ToolError(f"{what} download does not match its pinned SHA-256 "
                            f"(got {got[:12]}…, want {asset.sha256[:12]}…); not installed")
        binary = Path(tmp) / dest.name
        if asset.member:
            _extract(raw, asset.member, binary)
        else:
            raw.rename(binary)
        binary.chmod(0o755)
        os.replace(binary, dest)


def main(log=print) -> int:
    """Install every pinned CLI on this host and print where each one is."""
    failed = 0
    for cli in PINS:
        try:
            log(f"{cli:<7} {PINS[cli][0]:<9} {ensure(cli, log=lambda m: None)}")
        except ToolError as e:
            failed += 1
            log(f"{cli:<7} {PINS[cli][0]:<9} FAILED: {e}")
    return 1 if failed else 0
