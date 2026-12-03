"""Provider logins that come with the job (CODETURTLE_CREDENTIALS) and the workflow that refreshes them."""

import io
import json
import os
import stat
import tempfile
import time
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from codeturtle import credentials, fleet, github, health, providers
from codeturtle.__main__ import action

from tests import logins
from tests.logins import CLAUDE, SCOPE, bundle_text, codex_login, grok_login, jwt


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        credentials.deactivate()  # never a job left over from another test
        logins.sandbox_starts(self)
        patcher = mock.patch.dict(os.environ, {"CODETURTLE_HOME": str(self.tmp / "state")})
        patcher.start()
        self.addCleanup(patcher.stop)
        self.addCleanup(credentials.deactivate)

    def activate(self, text=None):
        return credentials.activate(text if text is not None else bundle_text(), str(self.tmp), log=lambda m: None)


class BundleTests(Base):

    def test_bundle_never_holds_a_refresh_token(self):
        text = bundle_text()
        self.assertNotIn("rt-codex-old", text)
        self.assertNotIn("grok-refresh-old", text)
        b = credentials.parse_bundle(text)
        self.assertEqual(set(b["claude"]), {"claude", "claude-2"})
        self.assertGreater(b["codex"]["expires_at"], time.time() + 8 * 86400)

    def test_job_writes_each_login_privately_and_without_a_refresh_token(self):
        job = self.activate()
        self.assertEqual(stat.S_IMODE(job.root.stat().st_mode), 0o700)
        codex = job.home("codex") / "auth.json"
        self.assertEqual(stat.S_IMODE(codex.stat().st_mode), 0o600)
        auth = json.loads(codex.read_text())
        self.assertEqual(auth["tokens"]["refresh_token"], "")
        self.assertEqual(auth["auth_mode"], "chatgpt")
        # refreshed "now", so Codex never tries to rotate it
        self.assertLess(abs(credentials.parse_iso(auth["last_refresh"]) - time.time()), 60)
        grok = json.loads((job.home("grok") / "auth.json").read_text())
        self.assertNotIn("refresh_token", grok[SCOPE])
        self.assertTrue(grok[SCOPE]["key"])

    def test_each_cli_sees_only_its_own_login(self):
        (self.tmp / "state").mkdir()
        (self.tmp / "state" / "claude-oauth-token").write_text("host-token")
        host = {"CLAUDE_CODE_OAUTH_TOKEN": "host-env", "CODEX_HOME": "/host/codex", "GROK_HOME": "/host/grok",
                "CLAUDE_CONFIG_DIR": "/host/claude"}
        job = self.activate()
        with mock.patch.dict(os.environ, host):
            codex = providers.agent_env("codex")
            grok = providers.agent_env("grok")
            first = providers.agent_env("claude")
            second = providers.agent_env("claude-2")
            nothing = providers.agent_env()
        self.assertEqual(codex["CODEX_HOME"], str(job.home("codex")))
        self.assertEqual(grok["GROK_HOME"], str(job.home("grok")))
        for env in (codex, grok, nothing):
            self.assertFalse({"CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CONFIG_DIR"} & set(env))
        self.assertNotIn("GROK_HOME", codex)
        self.assertNotIn("CODEX_HOME", grok)
        self.assertEqual(first["CLAUDE_CODE_OAUTH_TOKEN"], CLAUDE["claude"])
        self.assertEqual(second["CLAUDE_CODE_OAUTH_TOKEN"], CLAUDE["claude-2"])
        self.assertNotEqual(first["CLAUDE_CONFIG_DIR"], second["CLAUDE_CONFIG_DIR"])
        self.assertTrue(first["CLAUDE_CONFIG_DIR"].startswith(str(job.root)))

    def test_accounts_come_from_the_bundle_not_the_host(self):
        (self.tmp / "state").mkdir()
        (self.tmp / "state" / "claude-oauth-token-5").write_text("host-5")
        self.activate()
        self.assertEqual(providers.expand(["codex", "claude*"]), ["codex", "claude", "claude-2"])
        self.assertEqual(providers.account_token("claude-5"), "")

    def test_secret_leaves_the_environment_and_the_folder_is_removed(self):
        with mock.patch.dict(os.environ, {credentials.BUNDLE_ENV: bundle_text(), "RUNNER_TEMP": str(self.tmp)}):
            job = credentials.from_environment(log=lambda m: None)
            self.assertNotIn(credentials.BUNDLE_ENV, os.environ)
            self.assertTrue(job.root.is_dir())
        credentials.deactivate()
        self.assertFalse(job.root.exists())
        self.assertIsNone(credentials._JOB)

    def test_malformed_entries_are_reported_not_crashed_on(self):
        for bad in ({"codex": "x"}, {"codex": []}, {"grok": "x"}, {"grok": {"scope": "s", "entry": "x"}},
                    {"claude": ["t"]}, {"claude": {"claude": 5}}, {"codex": {"access_token": "a", "expires_at": "x"}}):
            with self.assertRaises(credentials.CredentialError, msg=bad):
                credentials.parse_bundle(json.dumps({"version": 1, **bad}))
        job = self.activate(json.dumps({"version": 1, "codex": "x"}))
        self.assertEqual(job.problem("codex")[0], "missing")

    def test_a_failed_write_leaves_no_folder(self):
        made = []
        real = tempfile.mkdtemp

        def mkdtemp(**kw):
            made.append(Path(real(**kw)))
            return str(made[-1])

        with mock.patch("tempfile.mkdtemp", mkdtemp), \
                mock.patch.object(credentials.Job, "_file", side_effect=[None, OSError("disk full")]):
            with self.assertRaises(OSError):
                credentials.Job.create(credentials.parse_bundle(bundle_text()), str(self.tmp))
        self.assertFalse(made[0].exists())

    def test_no_secret_means_no_logins_never_the_hosts(self):
        (self.tmp / "state").mkdir()
        (self.tmp / "state" / "claude-oauth-token").write_text("host-token")
        (self.tmp / "state" / "claude-oauth-token-2").write_text("host-token-2")
        host = {credentials.BUNDLE_ENV: "  ", "CLAUDE_CODE_OAUTH_TOKEN": "host-env", "CODEX_HOME": "/host/codex",
                "GROK_HOME": "/host/grok", "CLAUDE_CONFIG_DIR": "/host/claude"}
        with mock.patch.dict(os.environ, host):
            job = credentials.from_environment()
            self.assertIs(credentials.active(), job)
            envs = [providers.agent_env(p) for p in (None, "codex", "grok", "claude", "claude-2")]
        for env in envs:
            self.assertFalse({"host-env", "/host/codex", "/host/grok", "/host/claude", "host-token"} & set(env.values()))
        self.assertEqual(providers.expand(["codex", "claude"]), ["codex", "claude"])
        for name in ("codex", "grok", "claude"):
            self.assertEqual(job.problem(name)[0], "unset")
            with mock.patch.object(providers, "find_bin", return_value="/bin/x"), \
                    mock.patch("subprocess.Popen") as popen:
                with self.assertRaises(providers.SetupError):
                    {"codex": providers.run_codex, "grok": providers.run_grok,
                     "claude": providers.run_claude}[name](providers.Call("fast", "p", "review", "/tmp", "low", 9), "m")
            popen.assert_not_called()
            h = health.check(name)
            self.assertEqual(h.status, "logged_out")
            self.assertIn("credentials: ${{ secrets.CODETURTLE_CREDENTIALS }}", h.warning())

    def test_the_logins_are_taken_on_first_use(self):
        self.assertIsNone(credentials._JOB)
        with mock.patch.dict(os.environ, {credentials.BUNDLE_ENV: bundle_text(), "RUNNER_TEMP": str(self.tmp)}):
            self.assertEqual(providers.account_token("claude-2"), CLAUDE["claude-2"])
            self.assertNotIn(credentials.BUNDLE_ENV, os.environ)

    def test_threads_asking_at_once_all_get_the_one_job(self):
        from concurrent.futures import ThreadPoolExecutor
        self.assertIsNone(credentials._JOB)
        with mock.patch.dict(os.environ, {credentials.BUNDLE_ENV: bundle_text(), "RUNNER_TEMP": str(self.tmp)}):
            with ThreadPoolExecutor(max_workers=16) as pool:
                jobs = list(pool.map(lambda _: credentials.active(), range(64)))
        self.assertEqual(len({id(j) for j in jobs}), 1)
        self.assertEqual(jobs[0].problem("codex"), ("", ""))
        self.assertTrue(jobs[0].root.is_dir())

    def test_masks_every_token_in_actions(self):
        out = io.StringIO()
        with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}), mock.patch("sys.stdout", out):
            self.activate()
        masked = out.getvalue()
        b = credentials.parse_bundle(bundle_text())
        for value in (b["codex"]["access_token"], b["grok"]["entry"]["key"], CLAUDE["claude"], CLAUDE["claude-2"]):
            self.assertIn(f"::add-mask::{value}", masked)


class HealthTests(Base):

    def test_missing_login_is_named_with_the_fix_and_runs_nothing(self):
        self.activate(bundle_text(grok=None, claude={"claude": CLAUDE["claude"]}))
        with mock.patch.object(health, "find_bin") as find, mock.patch.object(health, "run_process") as run:
            h = health.check("grok")
            find.assert_not_called()  # no download for a provider without a login
            run.assert_not_called()
        self.assertEqual(h.status, "logged_out")
        self.assertIn("credentials seed", h.warning())

    def test_expired_token_points_at_the_refresh_workflow(self):
        self.activate(bundle_text(codex=codex_login(exp_days=-1)))
        h = health.check("codex")
        self.assertEqual(h.status, "logged_out")
        self.assertIn("expired", h.detail)
        self.assertIn("credentials` workflow", h.fix())

    def test_unreadable_secret_never_falls_back_to_the_host(self):
        self.activate("{not json")
        for name in ("codex", "grok", "claude"):
            h = health.check(name)
            self.assertEqual(h.status, "logged_out")
            self.assertIn("not JSON", h.detail)
        self.assertNotIn("CODEX_HOME", {k for k in providers.agent_env("grok")})

    def test_a_bad_override_says_to_fix_the_override(self):
        self.activate()
        with mock.patch.dict(os.environ, {"CODETURTLE_CODEX_BIN": "/nope/codex", "CODETURTLE_CLIS": ""}):
            h = health.check("codex")
            self.assertEqual(h.status, "missing")
            self.assertIn("fix or remove `CODETURTLE_CODEX_BIN`", h.fix())

    def test_status_check_runs_with_the_job_login(self):
        job = self.activate()
        with mock.patch.object(health, "find_bin", return_value="/bin/codex"), \
                mock.patch.object(health, "run_process", return_value=(0, "Logged in using ChatGPT", "")) as run:
            self.assertEqual(health.check("codex").status, "ok")
        self.assertEqual(run.call_args.kwargs["provider"], "codex")
        self.assertEqual(providers.agent_env("codex")["CODEX_HOME"], str(job.home("codex")))


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()


class FakeAPI:
    """api.github.com for request_refresh: the workflow's recent runs, and the dispatches it gets."""

    def __init__(self, runs=(), fail=None):
        self.runs, self.fail, self.sent = list(runs), fail, []

    def __call__(self, req, timeout):
        self.sent.append(req)
        if self.fail:
            raise urllib.error.HTTPError(req.full_url, self.fail, "no", {}, io.BytesIO(b'{"message":"tok-in-body"}'))
        if req.get_method() == "POST":
            resp = FakeResponse(b"")
            resp.status = 204
            return resp
        resp = FakeResponse(json.dumps({"workflow_runs": self.runs}).encode())
        resp.status = 200
        return resp

    def dispatched(self):
        return [r for r in self.sent if r.get_method() == "POST"]


def run_at(seconds_ago, status="completed"):
    return {"status": status, "created_at": credentials.iso(time.time() - seconds_ago)}


DISPATCH = "github_pat_dispatch-aaaaaaaaaaaaaaaaaaaa"


class RequestRefreshTests(Base):

    def use(self, dispatch=DISPATCH, **logins):
        b = credentials.make_bundle(logins.get("codex", codex_login()), logins.get("grok", grok_login()), CLAUDE,
                                    dispatch)
        return self.activate(json.dumps(b))

    def request(self, api, providers=("codex", "grok", "claude")):
        with mock.patch("urllib.request.urlopen", api):
            return credentials.request_refresh(list(providers), log=lambda m: None)

    def test_an_expired_login_starts_the_workflow_on_main(self):
        self.use(grok=grok_login(exp_hours=-1))
        api = FakeAPI(runs=[run_at(8 * 3600)])
        got = self.request(api)
        self.assertEqual((got["state"], got["providers"]), ("started", ["grok"]))
        (post,) = api.dispatched()
        self.assertEqual(post.full_url, f"https://api.github.com/repos/{credentials.ACTION_REPO}"
                                        f"/actions/workflows/{credentials.WORKFLOW}/dispatches")
        self.assertEqual(json.loads(post.data), {"ref": "main"})
        self.assertEqual(post.get_header("Authorization"), f"Bearer {DISPATCH}")
        # Once per process: a second ask does nothing more.
        self.request(api)
        self.assertEqual(len(api.dispatched()), 1)

    def test_a_login_close_to_expiry_starts_it_too(self):
        self.use(grok=grok_login(exp_hours=1.5))
        self.assertEqual(self.request(FakeAPI())["state"], "started")

    def test_current_logins_ask_for_nothing(self):
        self.use(grok=grok_login(exp_hours=3))
        api = FakeAPI()
        self.assertEqual(self.request(api), {})
        self.assertEqual(api.sent, [])

    def test_only_providers_this_review_uses(self):
        self.use(grok=grok_login(exp_hours=-1))
        api = FakeAPI()
        self.assertEqual(self.request(api, providers=("codex", "claude")), {})
        self.assertEqual(api.sent, [])

    def test_a_run_on_its_way_or_just_finished_is_not_started_again(self):
        for runs, state in (([run_at(30, "queued")], "running"), ([run_at(60, "in_progress")], "running"),
                            ([run_at(5 * 60)], "recent")):
            with self.subTest(state=state):
                self.use(grok=grok_login(exp_hours=-1))
                api = FakeAPI(runs=runs)
                self.assertEqual(self.request(api)["state"], state)
                self.assertEqual(api.dispatched(), [])

    def test_without_a_dispatch_token_it_says_so_and_calls_nothing(self):
        self.use(dispatch="", grok=grok_login(exp_hours=-1))
        api = FakeAPI()
        got = self.request(api)
        self.assertEqual(got["state"], "off")
        self.assertIn(credentials.DISPATCH_SECRET, got["detail"])
        self.assertEqual(api.sent, [])

    def test_a_refusal_never_raises_or_echoes_the_body(self):
        self.use(grok=grok_login(exp_hours=-1))
        got = self.request(FakeAPI(fail=403))
        self.assertEqual(got["state"], "failed")
        self.assertIn("403", got["detail"])
        self.assertNotIn("tok-in-body", got["detail"])
        self.assertNotIn(DISPATCH, got["detail"])

    def test_the_pr_note_says_a_refresh_was_started(self):
        self.use(grok=grok_login(exp_hours=-1))
        self.request(FakeAPI())
        h = health.check("grok")
        self.assertEqual(h.status, "logged_out")
        self.assertIn("this review started the `credentials` workflow", h.warning())
        self.assertIn("/review", h.warning())

    def test_without_a_request_the_note_points_at_the_workflow(self):
        self.use(dispatch="", grok=grok_login(exp_hours=-1))
        self.request(FakeAPI())
        self.assertIn("has not refreshed it", health.check("grok").warning())

    def test_the_dispatch_token_is_masked_and_never_reaches_a_cli(self):
        out = io.StringIO()
        with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}), mock.patch("sys.stdout", out):
            job = self.use()
        self.assertIn(f"::add-mask::{DISPATCH}", out.getvalue())
        for name in ("codex", "grok", "claude"):
            self.assertNotIn(DISPATCH, json.dumps(providers.agent_env(name)))
        for f in job.root.rglob("*"):
            if f.is_file():
                self.assertNotIn(DISPATCH, f.read_text())

    def test_a_malformed_dispatch_token_drops_only_itself(self):
        b = json.loads(bundle_text())
        b["dispatch_token"] = ["not", "a", "token"]
        parsed = credentials.parse_bundle(json.dumps(b))
        self.assertNotIn("dispatch_token", parsed)
        self.assertIn("grok", parsed)


class RefreshTests(Base):

    def test_codex_refresh_keeps_the_rotated_token(self):
        new_access = jwt(time.time() + 10 * 86400)
        sent = []

        def urlopen(req, timeout):
            sent.append((req.full_url, json.loads(req.data)))
            return FakeResponse(json.dumps({"access_token": new_access, "refresh_token": "rt-new-bbbbbbbbbbbbbbbbbbbb",
                                            "id_token": jwt(time.time() + 3600)}).encode())

        with mock.patch("urllib.request.urlopen", urlopen):
            new = credentials.refresh_codex(codex_login())
        url, body = sent[0]
        self.assertEqual(url, credentials.CODEX_TOKEN_URL)
        self.assertEqual(body["grant_type"], "refresh_token")
        self.assertEqual(body["client_id"], credentials.CODEX_CLIENT_ID)
        self.assertEqual(new["tokens"]["refresh_token"], "rt-new-bbbbbbbbbbbbbbbbbbbb")
        self.assertEqual(new["tokens"]["access_token"], new_access)
        self.assertEqual(new["tokens"]["account_id"], "acct-1")

    def test_refusal_names_the_error_never_the_body(self):
        body = json.dumps({"error": {"code": "refresh_token_reused", "message": "rt-secret-in-body"}}).encode()

        def urlopen(req, timeout):
            raise urllib.error.HTTPError(req.full_url, 401, "Unauthorized", {}, io.BytesIO(body))

        with mock.patch("urllib.request.urlopen", urlopen):
            with self.assertRaises(credentials.CredentialError) as ctx:
                credentials.refresh_codex(codex_login())
        self.assertIn("refresh_token_reused", str(ctx.exception))
        self.assertNotIn("rt-secret", str(ctx.exception))
        self.assertNotIn("rt-codex-old", str(ctx.exception))

    def test_grok_refresh_uses_the_issuers_token_endpoint(self):
        new_key = jwt(time.time() + 6 * 3600)
        sent = []

        def urlopen(req, timeout):
            sent.append(req)
            if req.full_url.endswith("openid-configuration"):
                return FakeResponse(json.dumps({"token_endpoint": "https://auth.x.ai/oauth2/token"}).encode())
            return FakeResponse(json.dumps({"access_token": new_key, "refresh_token": "grok-new"}).encode())

        with mock.patch("urllib.request.urlopen", urlopen):
            new = credentials.refresh_grok(grok_login())
        self.assertIn(b"grant_type=refresh_token", sent[1].data)
        self.assertIn(b"client_id=client-1", sent[1].data)
        self.assertEqual(new[SCOPE]["key"], new_key)
        self.assertEqual(new[SCOPE]["refresh_token"], "grok-new")
        self.assertAlmostEqual(credentials.expiry("grok", new), time.time() + 6 * 3600, delta=5)

    def test_grok_refuses_a_token_endpoint_on_another_host(self):
        def urlopen(req, timeout):
            return FakeResponse(json.dumps({"token_endpoint": "https://evil.example/token"}).encode())

        with mock.patch("urllib.request.urlopen", urlopen):
            with self.assertRaises(credentials.CredentialError):
                credentials.refresh_grok(grok_login())


def repo(slug, private=False):
    return fleet.Repo(slug, "main", "h", "t", "b", "", private, True, ["merge"])


class RefreshMainTests(Base):

    def run_main(self, env, repos=(), fail=(), force=None, check=False, refreshed=None, fail_from=1):
        calls, lines = [], []

        def set_secret(slug, name, value):
            calls.append((slug, name, value))
            if (slug, name) in fail and sum(c[:2] == (slug, name) for c in calls) >= fail_from:
                raise github.GitHubError(f"gh secret set failed: HTTP 403 for {slug}")

        refreshed = refreshed or {}
        full = {"GITHUB_ACTIONS": "", **{credentials.SOURCES[k]: json.dumps(v) for k, v in env.items()}}
        with mock.patch.dict(os.environ, full), \
                mock.patch.object(credentials, "set_secret", set_secret), \
                mock.patch.object(fleet, "identity", return_value="me"), \
                mock.patch.object(fleet, "discover", return_value=list(repos)), \
                mock.patch.dict(credentials.REFRESHERS, {k: (lambda login, k=k: refreshed[k]) for k in refreshed}):
            code = credentials.refresh_main(force, check=check, out=lines.append)
        return code, calls, "\n".join(lines)

    def test_refreshes_what_is_due_saves_it_first_then_hands_out_access_tokens(self):
        new = codex_login(exp_days=10, refresh="rt-rotated-cccccccccccccccccccc")
        code, calls, out = self.run_main({"codex": codex_login(exp_days=2), "grok": grok_login(exp_hours=5.5),
                                          "claude": CLAUDE},
                                         repos=[repo("me/a"), repo("me/secret", private=True)],
                                         refreshed={"codex": new, "grok": None})
        self.assertEqual(code, 0, out)
        # First the unchanged login (proves it can be saved), then the rotated one.
        self.assertEqual([c[:2] for c in calls[:2]], [(credentials.ACTION_REPO, "CODETURTLE_CODEX_LOGIN")] * 2)
        self.assertIn("rt-codex-old", calls[0][2])
        self.assertIn("rt-rotated", calls[1][2])
        handed = [c for c in calls if c[1] == credentials.BUNDLE_SECRET]
        self.assertEqual([c[0] for c in handed], ["me/a", "me/secret"])
        for _, _, value in handed:
            self.assertNotIn("rt-rotated", value)
            self.assertNotIn("grok-refresh-old", value)
            self.assertEqual(credentials.parse_bundle(value)["codex"]["access_token"], new["tokens"]["access_token"])
        self.assertNotIn("grok: refreshed", out)  # 5.5 hours left: not due
        self.assertIn("written to 2 of 2", out)

    def test_hands_out_the_dispatch_token_with_the_logins(self):
        with mock.patch.dict(os.environ, {credentials.DISPATCH_SECRET: DISPATCH}):
            code, calls, out = self.run_main({"grok": grok_login()}, repos=[repo("me/a")])
        self.assertEqual(code, 0, out)
        (handed,) = [c for c in calls if c[1] == credentials.BUNDLE_SECRET]
        self.assertEqual(credentials.parse_bundle(handed[2])["dispatch_token"], DISPATCH)
        self.assertIn("reviews can start this workflow", out)

    def test_says_when_reviews_cannot_start_it(self):
        with mock.patch.dict(os.environ, {credentials.DISPATCH_SECRET: ""}):
            code, calls, out = self.run_main({"grok": grok_login()}, repos=[repo("me/a")])
        self.assertEqual(code, 0, out)
        self.assertIn("reviews can't start this workflow", out)
        handed = [c for c in calls if c[1] == credentials.BUNDLE_SECRET]
        self.assertNotIn("dispatch_token", credentials.parse_bundle(handed[0][2]))

    def test_forced_refresh(self):
        new = grok_login(exp_hours=6, refresh="grok-rotated")
        code, calls, out = self.run_main({"grok": grok_login()}, repos=[repo("me/a")], force=["grok"],
                                         refreshed={"grok": new})
        self.assertEqual(code, 0, out)
        self.assertEqual(calls[0][:2], (credentials.ACTION_REPO, "CODETURTLE_GROK_LOGIN"))

    def test_check_writes_nothing(self):
        code, calls, out = self.run_main({"codex": codex_login(exp_days=2)}, repos=[repo("me/a")], check=True)
        self.assertEqual(calls, [])
        self.assertIn("refresh due", out)

    def test_private_repo_names_stay_out_of_the_public_log(self):
        code, calls, out = self.run_main({"claude": CLAUDE}, repos=[repo("me/secret", private=True)],
                                         fail={("me/secret", credentials.BUNDLE_SECRET)})
        self.assertEqual(code, 1)
        self.assertNotIn("me/secret", out)
        self.assertIn(fleet.label("me/secret"), out)

    def test_a_lost_rotation_says_to_sign_in_again(self):
        new = codex_login(refresh="rt-rotated")
        code, calls, out = self.run_main({"codex": codex_login(exp_days=1)}, repos=[],
                                         fail={(credentials.ACTION_REPO, "CODETURTLE_CODEX_LOGIN")},
                                         refreshed={"codex": new}, fail_from=2)
        self.assertEqual(code, 1)
        self.assertIn("login is lost", out)
        self.assertIn("--only codex", out)

    def test_never_rotates_a_login_it_cannot_save(self):
        code, calls, out = self.run_main({"codex": codex_login(exp_days=1)}, repos=[],
                                         fail={(credentials.ACTION_REPO, "CODETURTLE_CODEX_LOGIN")},
                                         refreshed={"codex": codex_login()})
        self.assertEqual(code, 1)
        self.assertEqual(len(calls), 1)  # only the save check: a refresh would have saved a second time
        self.assertIn("not refreshed", out)
        self.assertIn("Secrets read/write", out)

    def test_nothing_set_up(self):
        code, calls, out = self.run_main({}, repos=[repo("me/a")])
        self.assertEqual((code, calls), (1, []))
        self.assertIn("credentials seed", out)

    def test_unknown_force(self):
        code, _, out = self.run_main({}, force=["claude"])
        self.assertEqual(code, 2)


class ActionTests(Base):

    def test_action_takes_the_secret_out_before_reviewing_and_cleans_up(self):
        seen = {}

        class FakeReviewer:
            def __init__(self, req, providers_, dry_run, **kw):
                pass

            def run(self):
                seen["env"] = credentials.BUNDLE_ENV in os.environ
                seen["job"] = credentials.active()
                seen["root_exists"] = seen["job"].root.is_dir()
                return 0

        event = self.tmp / "event.json"
        event.write_text(json.dumps({"action": "opened", "pull_request": {
            "number": 3, "head": {"repo": {"full_name": "o/r"}}, "user": {"login": "dev"}, "draft": False}}))
        env = {credentials.BUNDLE_ENV: bundle_text(), "RUNNER_TEMP": str(self.tmp), "GITHUB_EVENT_NAME": "pull_request",
               "GITHUB_EVENT_PATH": str(event), "GITHUB_REPOSITORY": "o/r"}
        with mock.patch.dict(os.environ, env), mock.patch("codeturtle.__main__.Reviewer", FakeReviewer):
            self.assertEqual(action(), 0)
        self.assertFalse(seen["env"])
        self.assertTrue(seen["root_exists"])
        self.assertFalse(seen["job"].root.exists())
        self.assertIsNone(credentials._JOB)


if __name__ == "__main__":
    unittest.main()
