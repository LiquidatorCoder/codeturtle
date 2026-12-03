"""A configurable provider chain: the order, one chain for every repo, per-step order, and a
review's own providers (`/review grok`, the dispatch `providers` input)."""

import json
import unittest

from codeturtle.config import CONFIG_PATH, DEFAULTS
from codeturtle.events import BadRequest, Request, from_event
from codeturtle.providers import Chain, check_names, known, parse_request, prefer, ProviderError, step_of
from codeturtle.tiers import command, parse_command, wants_fresh
from tests.fakes import FakeRun, api_file


def comment(body):
    return {"action": "created", "issue": {"number": 4, "pull_request": {}},
            "comment": {"id": 9, "body": body, "author_association": "OWNER"}}


def with_config(cfg):
    """github.file_at_ref answering the repo config from the base branch, nothing else."""
    return {"file_at_ref": lambda repo, path, ref: json.dumps(cfg) if path == CONFIG_PATH else None}


def answer(call, provider):
    if call.schema == "triage":
        return {"tier": "fast", "reason": "small"}
    if call.schema == "security":
        return {"summary": "s", "candidates": []}
    if call.schema == "verify":
        return {"verdicts": []}
    return {"summary": "Fine.", "findings": []}


class NameTests(unittest.TestCase):
    def test_known_names(self):
        for name in ("codex", "grok", "claude", "claude-2", "claude-10", "claude*", "codex-2", "grok*"):
            self.assertTrue(known(name), name)
        for name in ("gemini", "claude-1", "claude-2*", "gemini-2", "", "Claude", "claude**"):
            self.assertFalse(known(name), name)

    def test_check_names(self):
        self.assertEqual(check_names([" Claude ", "grok"], "x"), ["claude", "grok"])
        with self.assertRaisesRegex(ProviderError, "unknown provider.*'gemini'"):
            check_names(["claude", "gemini"], "`providers`")
        with self.assertRaisesRegex(ProviderError, "must be a list"):
            check_names("claude,grok", "`providers`")

    def test_parse_request(self):
        self.assertEqual(parse_request(""), ([], False))
        self.assertEqual(parse_request("grok"), (["grok"], False))
        self.assertEqual(parse_request("Claude,codex,claude"), (["claude", "codex"], False))
        self.assertEqual(parse_request("only:grok"), (["grok"], True))
        for bad in ("only:", "grok,", "gemini", "only:grok,nope", "codex-1"):
            self.assertIsNone(parse_request(bad), bad)

    def test_prefer_puts_the_request_first(self):
        self.assertEqual(prefer(["codex*", "grok*", "claude*"], ["grok"]), ["grok", "codex*", "grok*", "claude*"])
        self.assertEqual(prefer(["codex"], ["claude", "grok"]), ["claude", "grok", "codex"])

    def test_steps(self):
        self.assertEqual(step_of("triage"), "triage")
        for kind in ("fast", "normal", "full", "full:correctness", "full:part2", "full:rest"):
            self.assertEqual(step_of(kind), "review", kind)
        self.assertEqual(step_of("security"), "security")
        self.assertEqual(step_of("full:security"), "security")
        self.assertEqual(step_of("verify"), "verify")


class CommandTests(unittest.TestCase):
    def test_providers_after_review_in_any_order(self):
        cmd = command("/review grok")
        self.assertEqual((cmd.tier, cmd.fresh, cmd.providers, cmd.only), (None, False, ("grok",), False))
        cmd = command("/review full claude,codex fresh")
        self.assertEqual((cmd.tier, cmd.fresh, cmd.providers, cmd.only), ("full", True, ("claude", "codex"), False))
        cmd = command("/review only:grok\nthanks")
        self.assertEqual((cmd.providers, cmd.only), (("grok",), True))

    def test_anything_else_is_not_a_command(self):
        for body in ("/review gemini", "/review full full", "/review grok claude", "/review please look",
                     "/review fresh fresh", "/reviewer grok"):
            self.assertIsNone(command(body), body)
            self.assertEqual(parse_command(body), (False, None))

    def test_tier_and_fresh_still_work(self):
        self.assertEqual(parse_command("/review fresh FULL"), (True, "full"))
        self.assertEqual(parse_command("/review full fresh"), (True, "full"))
        self.assertTrue(wants_fresh("/review grok fresh"))

    def test_comment_carries_the_providers(self):
        req, _ = from_event("issue_comment", comment("/review normal only:claude"), "o/r")
        self.assertEqual((req.override, req.providers, req.only), ("normal", ("claude",), True))
        req, _ = from_event("issue_comment", comment("/review"), "o/r", providers_input="grok")
        self.assertEqual(req.providers, ("grok",))  # the action's review-providers input
        req, why = from_event("issue_comment", comment("/review gemini"), "o/r")
        self.assertIsNone(req)
        self.assertIn("not a /review command", why)

    def test_dispatch_carries_the_providers(self):
        req, _ = from_event("workflow_dispatch", {"inputs": {"pr": "3", "providers": "grok,claude"}}, "o/r")
        self.assertEqual((req.providers, req.only), (("grok", "claude"), False))
        req, _ = from_event("workflow_dispatch", {"inputs": {"pr": "3", "providers": " "}}, "o/r")
        self.assertEqual(req.providers, ())
        with self.assertRaisesRegex(BadRequest, "unknown providers"):
            from_event("workflow_dispatch", {"inputs": {"pr": "3", "providers": "gemini"}}, "o/r")


class ChainStepTests(unittest.TestCase):
    def test_a_step_tries_its_own_providers_first(self):
        chain = Chain(["claude", "codex"], DEFAULTS["models"], log=lambda m: None, steps={"triage": ["grok"]})
        self.assertEqual(chain.order(step="triage"), ["grok", "claude", "codex"])
        self.assertEqual(chain.order(step="review"), ["claude", "codex"])  # grok only for triage
        self.assertEqual(chain.all, ["claude", "codex", "grok"])
        self.assertIn("grok", chain.models)

    def test_reports_cover_step_only_providers(self):
        chain = Chain(["claude"], DEFAULTS["models"], log=lambda m: None, steps={"merge": ["grok"]})
        chain.used = ["grok"]
        chain.limited = {"claude": None}
        self.assertEqual(chain.at_limit(), [("claude", None)])
        chain.down = {"grok": ("setup", "x")}
        self.assertIn("Grok could not authenticate on this runner", chain.describe())


class ReviewChainTests(unittest.TestCase):
    FILES = [api_file("api/search.py", "q = 1\nr = 2")]

    def run_review(self, request=None, cfg=None, **kw):
        run = FakeRun(self)
        code, payload, result = run.run(self.FILES, answer, request=request or Request("o/r", 1, "dispatch", "normal"),
                                        gh=with_config(cfg) if cfg is not None else None, **kw)
        return run, code, result

    def test_default_order_starts_with_antigravity(self):
        run, code, _ = self.run_review(providers_ok=("antigravity", "codex", "grok", "claude", "claude-2"))
        self.assertEqual(code, 0)
        self.assertEqual(run.call("normal")["provider"], "antigravity")
        # Not signed in yet: flagged by the health check and tried last, so Codex reviews.
        run, _, _ = self.run_review()
        self.assertEqual(run.call("normal")["provider"], "codex")

    def test_repo_order(self):
        run, code, _ = self.run_review(cfg={"providers": ["claude", "grok"]})
        self.assertEqual(code, 0)
        self.assertEqual(run.call("normal")["provider"], "claude")
        self.assertNotIn("codex", {c["provider"] for c in run.calls})

    def test_fleet_default_applies_only_without_a_repo_order(self):
        run, _, _ = self.run_review(default_providers=["grok", "codex"])
        self.assertEqual(run.call("normal")["provider"], "grok")
        run, _, _ = self.run_review(cfg={"providers": ["claude"]}, default_providers=["grok"])
        self.assertEqual(run.call("normal")["provider"], "claude")

    def test_providers_input_beats_the_repo_order(self):
        run, _, _ = self.run_review(cfg={"providers": ["claude"]}, providers=["codex"])
        self.assertEqual(run.call("normal")["provider"], "codex")

    def test_review_request_goes_first_with_the_rest_as_backup(self):
        request = Request("o/r", 1, "comment", "normal", providers=("grok",))
        run, code, result = self.run_review(request=request, providers_ok=("codex", "claude"))
        self.assertEqual(code, 0)
        self.assertEqual(run.call("normal")["provider"], "codex")  # grok is logged out: the chain takes over
        run, _, _ = self.run_review(request=request)
        self.assertEqual(run.call("normal")["provider"], "grok")

    def test_only_uses_nothing_else(self):
        request = Request("o/r", 1, "comment", "normal", providers=("grok",), only=True)
        run, code, _ = self.run_review(request=request, cfg={"step_providers": {"security": ["codex"]}})
        self.assertEqual(code, 0)
        self.assertEqual({c["provider"] for c in run.calls}, {"grok"})
        # Even with Grok flagged by the health check, a healthy Codex is not used instead.
        run, _, _ = self.run_review(request=request, providers_ok=("codex",))
        self.assertEqual({c["provider"] for c in run.calls}, {"grok"})

    def test_step_providers(self):
        cfg = {"providers": ["claude", "codex"], "step_providers": {"triage": ["grok"], "security": ["codex"]}}
        run, code, _ = self.run_review(request=Request("o/r", 1, "dispatch"), cfg=cfg)
        self.assertEqual(code, 0)
        self.assertEqual(run.call("triage")["provider"], "grok")
        self.assertEqual(run.call("security")["provider"], "codex")
        self.assertEqual(run.call("fast")["provider"], "claude")

    def test_bad_config_fails_the_review_with_the_reason(self):
        for cfg in ({"providers": ["gemini"]}, {"providers": []}, {"step_providers": {"triag": ["grok"]}}):
            run, code, result = self.run_review(cfg=cfg)
            self.assertNotEqual(code, 0, cfg)
            self.assertEqual(run.calls, [], cfg)


if __name__ == "__main__":
    unittest.main()
