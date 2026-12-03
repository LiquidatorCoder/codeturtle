"""Fake provider logins for tests: the only logins codeturtle uses come with the job."""

import base64
import json
import time
from unittest import mock

from codeturtle import credentials, sandbox


def jwt(exp: float, **claims) -> str:
    def part(d):
        return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
    return f"{part({'alg': 'none'})}.{part({'exp': int(exp), **claims})}.c2lnbmF0dXJlLXBhcnQ"


def codex_login(exp_days: float = 9, refresh="rt-codex-old-aaaaaaaaaaaaaaaaaaaa") -> dict:
    return {"auth_mode": "chatgpt", "OPENAI_API_KEY": None, "last_refresh": "2026-11-26T11:02:53Z",
            "tokens": {"id_token": jwt(time.time() + 3600, email="x"), "account_id": "acct-1",
                       "access_token": jwt(time.time() + exp_days * 86400), "refresh_token": refresh}}


SCOPE = "https://auth.x.ai::client-1"


def grok_login(exp_hours: float = 5.5, refresh="grok-refresh-old-aaaaaaaaaaaaaaa") -> dict:
    return {SCOPE: {"key": jwt(time.time() + exp_hours * 3600), "auth_mode": "oidc", "user_id": "u1",
                    "refresh_token": refresh, "oidc_issuer": "https://auth.x.ai", "oidc_client_id": "client-1",
                    "create_time": "2026-12-02T09:00:00Z", "expires_at": "2026-12-02T15:00:00Z"}}


CLAUDE = {"claude": "sk-ant-oat01-first-aaaaaaaaaaaaaaaa", "claude-2": "sk-ant-oat01-second-bbbbbbbbbbbbbb"}


def bundle_text(**over) -> str:
    b = credentials.make_bundle(over.get("codex", codex_login()), over.get("grok", grok_login()),
                                over.get("claude", CLAUDE))
    return json.dumps(b)


def sandbox_starts(test):
    """Codex's sandbox counts as starting during `test`: on a Linux host the real check would run
    the fake CLIs a test uses (sandbox.py has its own tests)."""
    patcher = mock.patch.object(sandbox, "problem", return_value="")
    patcher.start()
    test.addCleanup(patcher.stop)


def use(test, parent: str, **over):
    """Give `test` a job with these logins (every provider by default), removed when it ends."""
    sandbox_starts(test)
    test.addCleanup(credentials.deactivate)  # also takes away a job set up on first use
    return credentials.activate(bundle_text(**over), parent, log=lambda m: None)


class WithLogins:
    """Mixin for a TestCase: a job with a login for every provider during each test."""

    def setUp(self):
        super().setUp()
        import tempfile
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        use(self, tmp.name)
