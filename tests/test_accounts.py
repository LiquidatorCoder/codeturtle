"""More than one account of every provider: `codex-2`, `grok-2`, ... like `claude-2`."""

import json
import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from codeturtle import credentials, fleet, providers
from codeturtle.config import DEFAULTS
from tests import logins
from tests.logins import CLAUDE, SCOPE, codex_login, grok_login


def bundle(**accounts):
    return json.dumps(credentials.make_bundle(codex_login(), grok_login(), CLAUDE, accounts=accounts))


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        credentials.deactivate()
        logins.sandbox_starts(self)
        patcher = mock.patch.dict(os.environ, {"CODETURTLE_HOME": str(self.tmp / "state")})
        patcher.start()
        self.addCleanup(patcher.stop)
        self.addCleanup(credentials.deactivate)

    def activate(self, text):
        return credentials.activate(text, str(self.tmp), log=lambda m: None)


class NameTests(unittest.TestCase):
    def test_names(self):
        self.assertEqual(providers.kind("codex-2"), "codex")
        self.assertEqual(providers.kind("grok-10"), "grok")
        self.assertEqual(providers.kind("codex"), "codex")
        self.assertEqual(providers.label("codex-2"), "Codex 2")
        self.assertEqual(providers.label("grok-3"), "Grok 3")
        self.assertEqual(providers.label("claude-2"), "Claude 2")
        self.assertEqual(providers.model_for(DEFAULTS["models"], "grok-2"), DEFAULTS["models"]["grok"])
        self.assertEqual(credentials.source_secret("codex"), "CODETURTLE_CODEX_LOGIN")
        self.assertEqual(credentials.source_secret("grok-3"), "CODETURTLE_GROK_LOGIN_3")
        self.assertEqual(credentials.source_secret("claude-2"), "CODETURTLE_CLAUDE_TOKENS")
        self.assertIn("codex-5", credentials.rotating_accounts())
        self.assertNotIn("codex-6", credentials.rotating_accounts())

    def test_workflow_passes_every_account_secret(self):
        text = (Path(__file__).parent.parent / ".github" / "workflows" / "credentials.yml").read_text()
        for name in credentials.secret_accounts():
            secret = credentials.source_secret(name)
            self.assertIn(f"{secret}: ${{{{ secrets.{secret} }}}}", text)


class BundleTests(Base):
    def test_further_accounts_get_their_own_private_login(self):
        text = bundle(**{"codex-2": codex_login(refresh="rt-second-aaaaaaaaaaaaaaaaaa"),
                         "grok-2": grok_login(refresh="grok-second-refresh-aaaaaaa")})
        self.assertNotIn("rt-second", text)
        self.assertNotIn("grok-second-refresh", text)
        job = self.activate(text)
        self.assertEqual(job.accounts("codex"), ["codex-2"])
        self.assertEqual(job.accounts("grok", include_first=True), ["grok", "grok-2"])
        self.assertEqual(job.accounts("claude"), ["claude-2"])
        self.assertEqual(job.problem("codex-2"), ("", ""))
        self.assertEqual(job.problem("codex-3")[0], "missing")
        first, second = job.env_for("codex"), job.env_for("codex-2")
        self.assertNotEqual(first["CODEX_HOME"], second["CODEX_HOME"])
        auth = json.loads((Path(second["CODEX_HOME"]) / "auth.json").read_text())
        self.assertEqual(auth["tokens"]["refresh_token"], "")
        self.assertTrue(auth["tokens"]["access_token"])
        grok = json.loads((Path(job.env_for("grok-2")["GROK_HOME"]) / "auth.json").read_text())
        self.assertNotIn("refresh_token", grok[SCOPE])
        env = providers.agent_env("grok-2")
        self.assertEqual(env["GROK_HOME"], str(job.home("grok-2")))
        self.assertNotIn("CODEX_HOME", env)

    def test_a_broken_further_account_is_refused(self):
        b = json.loads(bundle())
        b["codex-2"] = {"access_token": ""}
        with self.assertRaisesRegex(credentials.CredentialError, "codex-2 entry has no access token"):
            credentials.parse_bundle(json.dumps(b))

    def test_star_adds_every_account(self):
        self.activate(bundle(**{"codex-2": codex_login(), "grok-2": grok_login()}))
        self.assertEqual(providers.expand(["codex*", "grok*", "claude*"]),
                         ["codex", "codex-2", "grok", "grok-2", "claude", "claude-2"])
        # The default names its accounts: a further Codex account stays out until a repo asks for it.
        self.assertEqual(providers.expand(DEFAULTS["providers"]), ["antigravity", "codex", "grok", "claude", "claude-2"])
        self.assertEqual(providers.expand(["grok", "codex-2"]), ["grok", "codex-2"])

    def test_an_expiring_further_account_asks_for_a_refresh(self):
        self.activate(bundle(**{"grok-2": grok_login(exp_hours=1)}))
        self.assertEqual(credentials.due_for_request(["grok", "grok-2", "claude"]), ["grok-2"])

    def test_runner_uses_the_accounts_login(self):
        self.activate(bundle(**{"codex-2": codex_login()}))
        seen = {}

        def fake(cmd, stdin, cwd, timeout_s, provider=None):
            seen["provider"] = provider
            return 0, "", ""

        with mock.patch.object(providers, "find_bin", return_value="/bin/codex"), \
                mock.patch.object(providers, "run_process", fake):
            providers.runner_for("codex-2")(providers.Call("normal", "p", "review", str(self.tmp), "low", 60), "m")
        self.assertEqual(seen["provider"], "codex-2")


class RefreshTests(Base):
    def run_main(self, sources, force=None, refreshed=None):
        calls, lines = [], []
        env = {"GITHUB_ACTIONS": "", **{credentials.source_secret(k): json.dumps(v) for k, v in sources.items()}}
        refreshed = refreshed or {}
        with mock.patch.dict(os.environ, env), \
                mock.patch.object(credentials, "set_secret", lambda slug, name, value: calls.append((slug, name, value))), \
                mock.patch.object(fleet, "identity", return_value="me"), \
                mock.patch.object(fleet, "discover", return_value=[fleet.Repo("me/a", "main", "h", "t", "b", "", False, True, ["merge"])]), \
                mock.patch.dict(credentials.REFRESHERS, {k: (lambda login, k=k: refreshed[k]) for k in refreshed}):
            code = credentials.refresh_main(force, out=lines.append)
        return code, calls, "\n".join(lines)

    def test_each_account_is_refreshed_and_saved_to_its_own_secret(self):
        new = codex_login(exp_days=10, refresh="rt-rotated-2-cccccccccccccccccc")
        code, calls, out = self.run_main({"codex": codex_login(exp_days=9), "codex-2": codex_login(exp_days=2),
                                          "grok-3": grok_login()}, refreshed={"codex": new})
        self.assertEqual(code, 0, out)
        saved = [c[1] for c in calls if c[0] == credentials.ACTION_REPO]
        self.assertEqual(saved, ["CODETURTLE_CODEX_LOGIN_2"] * 2)  # only the account that was due
        (handed,) = [c[2] for c in calls if c[1] == credentials.BUNDLE_SECRET]
        b = credentials.parse_bundle(handed)
        self.assertEqual(b["codex-2"]["access_token"], new["tokens"]["access_token"])
        self.assertIn("grok-3", b)
        self.assertNotIn("rt-rotated-2", handed)
        self.assertIn("codex-2: refreshed", out)
        self.assertNotIn("codex-4", out)  # accounts not set up are not listed

    def test_force_one_account_or_every_account_of_a_provider(self):
        new = grok_login(exp_hours=6, refresh="grok-rotated")
        code, calls, _ = self.run_main({"grok": grok_login(), "grok-2": grok_login()}, force=["grok-2"],
                                       refreshed={"grok": new})
        self.assertEqual({c[1] for c in calls if c[0] == credentials.ACTION_REPO}, {"CODETURTLE_GROK_LOGIN_2"})
        code, calls, _ = self.run_main({"grok": grok_login(), "grok-2": grok_login()}, force=["grok"],
                                       refreshed={"grok": new})
        self.assertEqual({c[1] for c in calls if c[0] == credentials.ACTION_REPO},
                         {"CODETURTLE_GROK_LOGIN", "CODETURTLE_GROK_LOGIN_2"})
        code, _, out = self.run_main({}, force=["grok-9"])
        self.assertEqual(code, 2)


class SeedTests(Base):
    def test_seed_a_further_account_into_its_own_secret(self):
        saved = []
        with mock.patch.object(credentials, "seed_codex", return_value=codex_login()), \
                mock.patch.object(providers, "find_bin", return_value="/bin/codex"), \
                mock.patch.object(credentials, "set_secret", lambda repo, name, value: saved.append(name)), \
                mock.patch("codeturtle.github.gh"):
            code = credentials.seed_main(["codex-2"], out=lambda m: None)
        self.assertEqual(code, 0)
        self.assertEqual(saved, ["CODETURTLE_CODEX_LOGIN_2"])
        self.assertEqual(credentials.seed_main(["codex-9"], out=lambda m: None), 2)


if __name__ == "__main__":
    unittest.main()
