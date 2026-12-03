"""Pinned model CLIs: downloaded once per host, checked against their pinned SHA-256."""

import hashlib
import io
import os
import re
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from codeturtle import providers, tools


def tarball(member: str, content: bytes) -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        info = tarfile.TarInfo(member)
        info.size = len(content)
        tar.addfile(info, io.BytesIO(content))
    return buf.getvalue()


class ToolTests(unittest.TestCase):

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        patcher = mock.patch.dict(os.environ, {"CODETURTLE_TOOLS": tmp.name, "CODETURTLE_CLIS": ""})
        patcher.start()
        self.addCleanup(patcher.stop)
        for name in ("CODEX", "GROK", "CLAUDE"):
            os.environ.pop(f"CODETURTLE_{name}_BIN", None)

    def serve(self, payload: bytes):
        """Patch the download to write `payload`; return the list of URLs fetched."""
        fetched = []

        def download(url, dest):
            fetched.append(url)
            Path(dest).write_bytes(payload)
            return hashlib.sha256(payload).hexdigest()

        patcher = mock.patch.object(tools, "_download", download)
        patcher.start()
        self.addCleanup(patcher.stop)
        return fetched

    def pin(self, cli, payload, member=""):
        version, assets = tools.PINS[cli]
        asset = tools.Asset("https://example.test/" + cli, hashlib.sha256(payload).hexdigest(), member)
        patcher = mock.patch.dict(tools.PINS, {cli: (version, {tools.host_platform(): asset})})
        patcher.start()
        self.addCleanup(patcher.stop)
        self.extras(cli)

    def extras(self, cli, *files):
        """Pin the files `cli` needs beside it on this host to `files` ((path, payload), ...)."""
        extra = [(rel, tools.Asset(f"https://example.test/{rel}", hashlib.sha256(payload).hexdigest()))
                 for rel, payload in files]
        patcher = mock.patch.dict(tools.EXTRAS, {cli: {tools.host_platform(): extra}})
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_every_pin_is_complete(self):
        for cli, (version, assets) in tools.PINS.items():
            self.assertTrue(version)
            for plat in ("darwin-arm64", "linux-x64", "linux-arm64"):
                self.assertIn(plat, assets, f"{cli} {plat}")
            for asset in assets.values():
                self.assertRegex(asset.sha256, r"\A[0-9a-f]{64}\Z")
                self.assertTrue(asset.url.startswith("https://"))
                self.assertIn(version, asset.url)

    def test_every_extra_is_pinned_to_the_cli_version(self):
        for cli, platforms in tools.EXTRAS.items():
            version, assets = tools.PINS[cli]
            for plat, extras in platforms.items():
                self.assertIn(plat, assets, f"{cli} has no {plat} build for its extras")
                for rel, asset in extras:
                    self.assertFalse(rel.startswith("/") or ".." in rel)
                    self.assertRegex(asset.sha256, r"\A[0-9a-f]{64}\Z")
                    self.assertTrue(asset.url.startswith("https://"))
                    self.assertIn(version, asset.url)
        self.assertEqual([rel for rel, _ in tools.extras_for("codex", "linux-x64")], ["codex-resources/bwrap"])
        self.assertEqual(tools.extras_for("codex", "darwin-arm64"), [])

    def test_installs_the_files_a_cli_needs_beside_it(self):
        self.pin("codex", b"codex")
        self.extras("codex", ("codex-resources/bwrap", b"bwrap"))
        payloads = {"https://example.test/codex": b"codex", "https://example.test/codex-resources/bwrap": b"bwrap"}
        fetched = []

        def download(url, dest):
            fetched.append(url)
            Path(dest).write_bytes(payloads[url])
            return hashlib.sha256(payloads[url]).hexdigest()

        with mock.patch.object(tools, "_download", download):
            path = Path(tools.ensure("codex", log=lambda m: None))
            self.assertEqual((path.parent / "codex-resources" / "bwrap").read_bytes(), b"bwrap")
            self.assertTrue(os.access(path.parent / "codex-resources" / "bwrap", os.X_OK))
            self.assertEqual(len(fetched), 2)
            # A host that installed Codex before it needed bwrap gets only bwrap.
            (path.parent / "codex-resources" / "bwrap").unlink()
            tools.ensure("codex", log=lambda m: None)
            self.assertEqual(fetched[2:], ["https://example.test/codex-resources/bwrap"])
            tools.ensure("codex", log=lambda m: None)
            self.assertEqual(len(fetched), 3)

    def test_cache_key_follows_the_pins(self):
        key = tools.cache_key("linux-x64")
        self.assertTrue(key.startswith("codeturtle-tools-linux-x64-"))
        self.assertEqual(key, tools.cache_key("linux-x64"))
        self.assertNotEqual(key, tools.cache_key("darwin-arm64"))
        version, assets = tools.PINS["grok"]
        with mock.patch.dict(tools.PINS, {"grok": ("9.9.9", assets)}):
            self.assertNotEqual(key, tools.cache_key("linux-x64"))
        bumped = [("codex-resources/bwrap", tools.Asset("https://example.test/b", "0" * 64))]
        with mock.patch.dict(tools.EXTRAS, {"codex": {"linux-x64": bumped}}):
            self.assertNotEqual(key, tools.cache_key("linux-x64"))

    def test_installs_once_and_reuses_it(self):
        payload = tarball("codex-test-triple", b"#!/bin/sh\necho codex\n")
        self.pin("codex", payload, member="codex-test-triple")
        fetched = self.serve(payload)
        path = tools.ensure("codex", log=lambda m: None)
        self.assertEqual(Path(path).read_bytes(), b"#!/bin/sh\necho codex\n")
        self.assertTrue(os.access(path, os.X_OK))
        self.assertEqual(tools.ensure("codex", log=lambda m: None), path)
        self.assertEqual(len(fetched), 1)
        self.assertIn(f"/codex/{tools.PINS['codex'][0]}/codex", path)

    def test_a_download_that_does_not_match_its_pin_is_never_installed(self):
        self.pin("grok", b"the real one")
        self.serve(b"something else")
        with self.assertRaises(tools.ToolError) as ctx:
            tools.ensure("grok", log=lambda m: None)
        self.assertIn("SHA-256", str(ctx.exception))
        self.assertFalse(tools.installed_path("grok").exists())

    def test_download_hashes_exactly_what_it_writes(self):
        payload = b"x" * (3 * tools.CHUNK + 7)

        class Resp(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *a):
                self.close()

        dest = self.dir / "dl"
        with mock.patch("urllib.request.urlopen", return_value=Resp(payload)) as urlopen:
            digest = tools._download("https://example.test/cli", dest)
        self.assertEqual(digest, hashlib.sha256(payload).hexdigest())
        self.assertEqual(dest.read_bytes(), payload)
        self.assertIn("codeturtle/", urlopen.call_args.args[0].get_header("User-agent"))

    def test_a_disk_problem_is_a_tool_error(self):
        self.pin("grok", b"x")
        self.serve(b"x")
        with mock.patch("os.replace", side_effect=OSError(28, "No space left on device")):
            with self.assertRaises(tools.ToolError) as ctx:
                tools.ensure("grok", log=lambda m: None)
        self.assertIn("No space left", str(ctx.exception))
        with mock.patch("os.replace", side_effect=PermissionError(13, "Permission denied")):
            with self.assertRaises(providers.MissingCLI):
                providers.find_bin("grok")

    def test_unsupported_host(self):
        with self.assertRaises(tools.ToolError):
            tools.asset_for("claude", "freebsd-x64")
        with mock.patch("platform.system", return_value="Windows"):
            self.assertEqual(tools.host_platform(), "")

    def test_find_bin_uses_the_pin_unless_told_otherwise(self):
        self.pin("claude", b"bin")
        self.serve(b"bin")
        self.assertEqual(providers.find_bin("claude"), str(tools.installed_path("claude")))
        with mock.patch.dict(os.environ, {"CODETURTLE_CLIS": "path"}), \
                mock.patch("shutil.which", return_value=None) as which:
            with self.assertRaises(providers.MissingCLI):
                providers.find_bin("claude")  # looked up on PATH, not installed
            which.assert_called_once()

    def test_install_failure_is_a_missing_cli(self):
        self.pin("grok", b"x")
        self.serve(b"y")
        with self.assertRaises(providers.MissingCLI) as ctx:
            providers.find_bin("grok")
        self.assertTrue(re.search(r"Grok: .*SHA-256", str(ctx.exception)))


if __name__ == "__main__":
    unittest.main()
