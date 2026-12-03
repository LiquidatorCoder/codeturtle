"""Codex's read-only sandbox: checked before a review relies on it, fixed on GitHub-hosted runners."""

import os
import subprocess
import tempfile
import unittest
from unittest import mock

from codeturtle import health, providers, sandbox
from tests import logins


def done(code=0, err=""):
    return subprocess.CompletedProcess([], code, "", err)


class SandboxTests(unittest.TestCase):

    def setUp(self):
        sandbox._checked.clear()
        self.addCleanup(sandbox._checked.clear)
        for patcher in (mock.patch("platform.system", return_value="Linux"),
                        mock.patch.dict(os.environ, {"RUNNER_ENVIRONMENT": "github-hosted"})):
            patcher.start()
            self.addCleanup(patcher.stop)

    def restricted(self, value=True):
        return mock.patch.object(sandbox, "userns_restricted", return_value=value)

    def test_macos_has_nothing_to_check(self):
        with mock.patch("platform.system", return_value="Darwin"), mock.patch("subprocess.run") as run:
            self.assertEqual(sandbox.problem("/x/codex", {}), "")
        run.assert_not_called()

    def test_runs_true_in_codex_sandbox_without_any_codex_config(self):
        with mock.patch("subprocess.run", return_value=done()) as run:
            self.assertEqual(sandbox.problem("/x/codex", {"PATH": "/bin", "CODEX_HOME": "/host/.codex"}), "")
        cmd, kwargs = run.call_args.args[0], run.call_args.kwargs
        self.assertEqual(cmd, ["/x/codex", "sandbox", "--", "true"])
        self.assertNotEqual(kwargs["env"]["CODEX_HOME"], "/host/.codex")
        self.assertEqual(kwargs["env"]["PATH"], "/bin")

    def test_github_hosted_runner_lifts_the_restriction_and_checks_again(self):
        calls = [done(1, "bwrap: loopback: Failed RTM_NEWADDR: Operation not permitted"), done(), done()]
        logged = []
        with self.restricted(), mock.patch("subprocess.run", side_effect=calls) as run:
            self.assertEqual(sandbox.problem("/x/codex", {}, log=logged.append), "")
        self.assertEqual(run.call_args_list[1].args[0],
                         ["sudo", "-n", "sysctl", "-w", "kernel.apparmor_restrict_unprivileged_userns=0"])
        self.assertEqual(len(logged), 1)

    def test_other_hosts_are_never_changed(self):
        with mock.patch.dict(os.environ, {"RUNNER_ENVIRONMENT": "self-hosted"}), self.restricted(), \
                mock.patch("subprocess.run", return_value=done(1, "bwrap: setting up uid map: Permission denied")) as run:
            why = sandbox.problem("/x/codex", {})
        self.assertEqual(why, "bwrap: setting up uid map: Permission denied")
        self.assertEqual(run.call_count, 1)  # no sudo

    def test_an_unrestricted_host_is_not_changed_either(self):
        with self.restricted(False), mock.patch("subprocess.run", return_value=done(1, "boom")) as run:
            self.assertEqual(sandbox.problem("/x/codex", {}), "boom")
        self.assertEqual(run.call_count, 1)

    def test_checked_once_per_binary(self):
        with mock.patch("subprocess.run", return_value=done()) as run:
            sandbox.problem("/x/codex", {})
            sandbox.problem("/x/codex", {})
        self.assertEqual(run.call_count, 1)

    def test_a_codex_that_will_not_start_is_a_problem(self):
        with mock.patch("subprocess.run", side_effect=FileNotFoundError(2, "No such file")):
            self.assertIn("could not start", sandbox.problem("/x/codex", {}))


class ReviewTests(unittest.TestCase):
    """Without its sandbox Codex is skipped, named on the PR with the fix, and never run."""

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        logins.use(self, tmp.name)
        patcher = mock.patch.object(sandbox, "problem", return_value="bwrap: Operation not permitted")
        patcher.start()  # after use(), which counts every sandbox as starting
        self.addCleanup(patcher.stop)

    def test_health_check_names_the_fix(self):
        with mock.patch.object(health, "find_bin", return_value="/x/codex"), \
                mock.patch.object(health, "run_process") as status:
            h = health.check("codex")
        status.assert_not_called()
        self.assertEqual(h.status, "no_sandbox")
        self.assertTrue(h.broken)
        self.assertIn("read-only sandbox can't start", h.warning())
        self.assertIn("apparmor_restrict_unprivileged_userns", h.warning())

    def test_codex_is_skipped_and_the_next_provider_reviews(self):
        logged = []
        chain = providers.Chain(["codex", "grok"], {"codex": "c", "grok": "g"}, log=logged.append)
        call = providers.Call("fast", "p", "review", "/tmp", "low", 9)
        answer = {"summary": "ok", "findings": []}
        with mock.patch.object(providers, "find_bin", return_value="/x/codex"), \
                mock.patch.object(providers, "run_process") as run, \
                mock.patch.dict(providers.RUNNERS, {"grok": lambda c, m: answer}):
            result = chain.run(call)
        run.assert_not_called()
        self.assertEqual(result.provider, "grok")
        self.assertEqual(chain.down["codex"][0], "sandbox")
        self.assertTrue(any("can't start its read-only sandbox" in line for line in logged))


if __name__ == "__main__":
    unittest.main()
