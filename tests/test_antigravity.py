"""Antigravity (Google's `agy` CLI) as a provider: its login, its runner, its health check."""

import json
import os
import stat
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from codeturtle import credentials, fleet, health, providers, tools
from codeturtle.config import DEFAULTS
from tests import logins
from tests.logins import CLAUDE, codex_login, grok_login


def agy_login(refresh="1//0-agy-refresh-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"):
    return {"token": {"access_token": "ya29.agy-access-aaaaaaaaaaaaaaaaaaaaaaaa", "token_type": "Bearer",
                      "refresh_token": refresh, "expiry": "2026-12-03T16:33:42Z", "expires_in": 3599},
            "auth_method": "consumer", "id_token_email": "me@example.com"}


def bundle(**accounts):
    accounts = accounts or {"antigravity": agy_login()}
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

    def activate(self, text=None):
        return credentials.activate(text or bundle(), str(self.tmp), log=lambda m: None)


class LoginTests(Base):
    def test_names(self):
        self.assertEqual(providers.kind("antigravity-2"), "antigravity")
        self.assertEqual(providers.label("antigravity"), "Antigravity")
        self.assertEqual(providers.label("antigravity-2"), "Antigravity 2")
        self.assertTrue(providers.known("antigravity*"))
        self.assertEqual(credentials.source_secret("antigravity-3"), "CODETURTLE_ANTIGRAVITY_LOGIN_3")
        self.assertNotIn("antigravity", credentials.rotating_accounts())  # nothing to rotate
        self.assertEqual(DEFAULTS["providers"][1], "antigravity")  # second in the default order
        self.assertEqual(providers.model_for(DEFAULTS["models"], "antigravity-2"), "gemini-4-neon")

    def test_login_is_written_privately_where_agy_reads_it(self):
        job = self.activate(bundle(antigravity=agy_login(), **{"antigravity-2": agy_login("1//0-second-bbbbbbbbbbbbbbbbbbbbbbbb")}))
        self.assertEqual(job.accounts("antigravity"), ["antigravity-2"])
        token = job.home("antigravity") / credentials.ANTIGRAVITY_TOKEN
        self.assertEqual(stat.S_IMODE(token.stat().st_mode), 0o600)
        self.assertEqual(json.loads(token.read_text())["token"]["refresh_token"], agy_login()["token"]["refresh_token"])
        env = providers.agent_env("antigravity-2")
        self.assertEqual(env["HOME"], str(job.home("antigravity-2")))
        self.assertEqual(env["AGY_CLI_FORCE_FILE_TOKEN_STORAGE"], "true")
        self.assertEqual(env["AGY_CLI_DISABLE_AUTO_UPDATE"], "true")
        self.assertNotIn("CODEX_HOME", env)
        self.assertEqual(providers.agent_env("codex")["HOME"], os.environ["HOME"])  # others keep the real HOME
        self.assertEqual(job.problem("antigravity"), ("", ""))
        self.assertIsNone(job.expires_at("antigravity"))

    def test_a_login_without_a_refresh_token_is_refused(self):
        b = json.loads(bundle())
        del b["antigravity"]["login"]["token"]["refresh_token"]
        with self.assertRaisesRegex(credentials.CredentialError, "antigravity entry has no refresh token"):
            credentials.parse_bundle(json.dumps(b))
        with self.assertRaises(credentials.CredentialError):
            credentials.make_bundle(None, None, None, accounts={"antigravity": {"token": {}}})

    def test_refresh_hands_it_out_as_it_is(self):
        calls, lines = [], []
        env = {"GITHUB_ACTIONS": "", "CODETURTLE_ANTIGRAVITY_LOGIN": json.dumps(agy_login()),
               "CODETURTLE_ANTIGRAVITY_LOGIN_2": json.dumps({"token": {}}), "CODETURTLE_CLAUDE_TOKENS": json.dumps(CLAUDE)}
        with mock.patch.dict(os.environ, env), \
                mock.patch.object(credentials, "set_secret", lambda slug, name, value: calls.append((slug, name, value))), \
                mock.patch.object(fleet, "identity", return_value="me"), \
                mock.patch.object(fleet, "discover", return_value=[fleet.Repo("me/a", "main", "h", "t", "b", "", False, True, ["merge"])]):
            code = credentials.refresh_main(out=lines.append)
        out = "\n".join(lines)
        self.assertEqual(code, 1, out)  # account 2 is broken
        self.assertIn("antigravity-2: the Antigravity login has no refresh token", out)
        self.assertFalse([c for c in calls if c[0] == credentials.ACTION_REPO])  # never rewritten
        (handed,) = [c[2] for c in calls if c[1] == credentials.BUNDLE_SECRET]
        b = credentials.parse_bundle(handed)
        self.assertIn("antigravity", b)
        self.assertNotIn("antigravity-2", b)

    def test_seed_signs_in_in_a_throwaway_home(self):
        homes = []

        def run(cmd, env, cwd):
            home = Path(env["HOME"])
            homes.append(home)
            self.assertNotEqual(str(home), os.environ["HOME"])
            self.assertEqual(env["AGY_CLI_FORCE_FILE_TOKEN_STORAGE"], "true")
            path = home / credentials.ANTIGRAVITY_TOKEN
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps(agy_login()))
            return mock.Mock(returncode=0)

        login = credentials.seed_antigravity("/bin/agy", run=run)
        self.assertEqual(login["token"]["refresh_token"], agy_login()["token"]["refresh_token"])
        self.assertFalse(homes[0].exists())  # the throwaway home is gone
        with self.assertRaisesRegex(credentials.CredentialError, "wrote no login"):
            credentials.seed_antigravity("/bin/agy", run=lambda cmd, env, cwd: mock.Mock(returncode=1))

    def test_pinned_for_every_platform(self):
        version, assets = tools.PINS["antigravity"]
        self.assertEqual(set(assets), {"darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64"})
        for asset in assets.values():
            self.assertIn(version, asset.url)
            self.assertEqual(asset.member, "antigravity")
            self.assertEqual(len(asset.sha256), 64)

    def test_workflow_passes_every_antigravity_secret(self):
        text = (Path(__file__).parent.parent / ".github" / "workflows" / "credentials.yml").read_text()
        for n in ("", "_2", "_5"):
            self.assertIn(f"CODETURTLE_ANTIGRAVITY_LOGIN{n}: ${{{{ secrets.CODETURTLE_ANTIGRAVITY_LOGIN{n} }}}}", text)


def result_line(**result):
    return json.dumps({"event": "result", "result": {"conversation_id": "c", **result}})


class RunnerTests(Base):
    def run_agy(self, out="", err="", code=0, read_repo=True, model="gemini-4-neon"):
        self.activate()
        seen = {}

        def fake(cmd, stdin, cwd, timeout_s, provider=None):
            seen.update(cmd=cmd, stdin=stdin, provider=provider)
            return code, out, err

        call = providers.Call("normal", "Review this diff.", "review", str(self.tmp), "high", 60, read_repo=read_repo)
        with mock.patch.object(providers, "find_bin", return_value="/bin/agy"), \
                mock.patch.object(providers, "run_process", fake):
            data = providers.runner_for("antigravity")(call, model)
        return data, seen

    def test_prompt_on_stdin_and_the_structured_answer(self):
        answer = {"summary": "ok", "findings": []}
        data, seen = self.run_agy(out="\n".join([
            json.dumps({"event": "init", "init": {"model": "gemini-4-neon-high"}}),
            result_line(status="SUCCESS", response=json.dumps(answer), structured_output=answer)]))
        self.assertEqual(data, answer)
        cmd = seen["cmd"]
        self.assertEqual(cmd[cmd.index("--model") + 1], "gemini-4-neon-high")  # the step's effort
        self.assertIn("--sandbox", cmd)
        self.assertEqual(cmd[cmd.index("--input-format") + 1], "stream-json")
        self.assertEqual(json.loads(seen["stdin"]), {"event": "user", "message": {"content": "Review this diff."}})
        self.assertNotIn("Review this diff.", cmd)
        self.assertEqual(seen["provider"], "antigravity")
        rules = json.loads(cmd[cmd.index("--settings") + 1])["permissions"]
        self.assertEqual(rules["allow"], [f"read_file({os.path.realpath(self.tmp)}/**)"])
        home = os.path.realpath(credentials.active().home("antigravity"))
        for denied in (f"read_file({home}/**)", "write_file(*)", "command(*)", "read_url(*)", "mcp(*)"):
            self.assertIn(denied, rules["deny"])

    def test_no_reads_for_a_diff_only_call_and_an_explicit_effort_stays(self):
        _, seen = self.run_agy(out=result_line(status="SUCCESS", structured_output={}), read_repo=False,
                               model="gemini-4-carbon-low")
        cmd = seen["cmd"]
        self.assertEqual(cmd[cmd.index("--model") + 1], "gemini-4-carbon-low")
        rules = json.loads(cmd[cmd.index("--settings") + 1])["permissions"]
        self.assertEqual(rules["allow"], [])
        self.assertIn("read_file(*)", rules["deny"])

    def test_usage_limit_and_sign_in_errors(self):
        with self.assertRaises(providers.LimitHit):
            self.run_agy(out=result_line(status="ERROR", error="RESOURCE_EXHAUSTED: quota exceeded"), code=1)
        credentials.deactivate()
        with self.assertRaises(providers.SetupError):
            self.run_agy(err="Authentication required. Please visit the URL to log in:", code=1)

    def test_a_refused_tool_is_unusable_output_not_a_crash(self):
        data, _ = self.run_agy(err='jetski: no output produced — a tool required the "write_file" permission')
        self.assertIsNone(data)


class HealthTests(Base):
    def check(self, code, out, err=""):
        self.activate()
        with mock.patch.object(health, "find_bin", return_value="/bin/agy"), \
                mock.patch.object(health, "run_process", return_value=(code, out, err)) as run:
            h = health.check("antigravity")
        self.assertEqual(run.call_args.args[0], ["/bin/agy", "usage"])
        return h

    def test_quota_means_signed_in(self):
        h = self.check(0, "Gemini Models\tWeekly Limit Remaining\t98%\t2026-12-10T07:53:03Z\n")
        self.assertEqual(h.status, "ok")
        self.assertIn("weekly limit remaining 98%", h.detail)

    def test_sign_in_prompt_means_logged_out(self):
        self.assertEqual(self.check(1, "", "Error: Please sign in to view your usage.").status, "logged_out")


if __name__ == "__main__":
    unittest.main()
