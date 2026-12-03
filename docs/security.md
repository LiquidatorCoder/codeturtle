# Security

[← Back to the README](../README.md)

Two separate things live here: the **security review** codeturtle runs on your PRs, and the
**security model** of codeturtle itself, which runs on your machines with your AI logins.

## Security review on every PR

The security rules are adapted for PR review from Cloudflare's MIT-licensed
[security-audit skill](https://github.com/cloudflare/security-audit-skill) (notice in
[`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md)). The skill audits a whole repository in six
phases (map, hunt, challenge, record, verify, report). A review has one diff and a few model calls, so
[`codeturtle/security.py`](../codeturtle/security.py) keeps what carries over.

```mermaid
flowchart LR
    D["Diff and changed files"] --> P["Dedicated security pass<br/>map → hunt → challenge"]
    D --> M["Main review passes"]
    P --> C["Security candidates"]
    M -- "security findings" --> C
    C --> V{"Independent verifier<br/>reads the repo snapshot"}
    V -- confirmed --> F["Posted as a finding<br/>(severity from impact)"]
    V -- needs_validation --> L["Listed as a lead<br/>(no severity, never auto-fixed)"]
    V -- rejected --> R["Dropped and counted"]
```

- **The evidence bar.** A security finding names the lower-trust actor and what they control, the
  control that fails, the boundary crossed and the concrete impact. Missing best practices,
  defense-in-depth gaps behind a working control, self-impact and guessed deployment behaviour are
  not findings. Every review prompt carries this bar.
- **A dedicated security pass on every review** (except docs- or assets-only changes), in parallel
  with the main pass. It maps the entry points and trust boundaries the change touches, hunts with the
  skill's attack classes (injection, access control, files and SSRF, secrets and crypto, business
  logic, feature abuse, obvious exposures), and challenges each candidate before reporting it. Fast
  reviews give it the diff; normal and full reviews let it read the repository snapshot.
- **Domain checks picked from the changed files:** AI and agents, HTTP and identity, browser code,
  supply chain and CI, cloud and deployment, RPC and webhooks, resource exhaustion and spend, data
  isolation, mobile and local IPC, memory safety (at most `max_companions`, default 4).
- **An independent verifier.** Each security candidate, including security findings from the other
  passes, goes to a fresh call that reads the snapshot and tries to refute it. Its verdicts:
  - `confirmed`: posted as a finding. Severity comes from the demonstrated impact (critical or high →
    blocker, medium → major, low → minor).
  - `needs_validation`: the path is real but one fact outside the repository decides it, such as a
    proxy, identity provider or cloud setting. It is listed under "Security leads that need
    validation" with that fact, has no severity, and is not in `findings`, so nothing auto-fixes it.
  - `rejected`: dropped, and counted in the review's security line.

  If the verifier can't run, the candidates are posted unverified and the review says so. If the
  security pass fails, the review is still posted, with a note.
- **The repo's threat model.** `.github/codeturtle-security.md` (from the base branch) tells the
  security pass and the verifier what the trust boundaries are, for example "tenants never share
  rows" or "only the billing service may call /internal". Start from
  [`examples/codeturtle-security.md`](../examples/codeturtle-security.md).

Each review body has a line such as
`Security: dedicated pass (HTTP, sessions and identity) · 1 confirmed · 1 need validation · 2 rejected by an independent check`,
and `result.json` has a `security` object with the same counts and the leads.

**Cost:** fast and normal reviews make one extra call (the security pass), plus one verifier call when
there are security candidates. Full reviews already had a security pass; they add the verifier call.
A fast review with security candidates also downloads the snapshot for the verifier.

## Security model of codeturtle itself

A review runs with your AI logins, on GitHub's runners or on your own machines, so:

- **Private repos with trusted authors only.** Fork PRs are refused by the job's `if` and again by
  codeturtle. Never enable this on a public repo, and keep "Run workflows from fork pull requests" off
  (the private-repo default): a fork PR may edit the workflow itself, so only that setting stops it.
- `/review` comments from users without write access never start a job, so they can't cancel a
  running review through `concurrency`.
- **The PR is untrusted input.** Prompts mark PR text and code as data. Models run read-only:
  Codex `--sandbox read-only` (no network; skipped when that sandbox can't start, see
  [Runners](providers.md#runners)), Claude `--restricted` with only `Read,Grep,Glob` (full tier)
  or no tools, Grok `--permission-mode plan` with web search off.
- **The PR can't configure the reviewer.** The full-tier snapshot is a tarball of the PR head with
  agent config removed (`.claude/`, `.codex/`, `.grok/`, `AGENTS.md`, `CLAUDE.md`, `.mcp.json`, …).
  Guidelines and config come from the base branch.
- **No GitHub token reaches a model.** The CLIs run with a minimal allow-listed environment; only the
  posting step uses `GITHUB_TOKEN`. Anything that looks like a key or token is redacted before posting.
- **Each CLI sees only its own login.** A job's logins are written to a private folder (mode 700,
  files 600) outside the PR checkout, deleted when the job ends; `CODETURTLE_CREDENTIALS` is removed
  from the environment before anything runs, and every token in it is masked in the log. Codex gets
  only `CODEX_HOME`, Grok only `GROK_HOME`, each Claude account only its own token and config folder.
  A host's own logins are never used: those variables are never taken from the runner's environment,
  and without the secret no CLI is started.
- **Reviews never hold a rotating refresh token.** For Codex and Grok the shared credentials hold
  access tokens only, so a review can't rotate (and break) a login. See
  [Providers and logins](providers.md#provider-logins). Two logins are long-lived on purpose: Claude's
  `setup-token` token (a year) and, when you add it, Antigravity's Google refresh token (it never
  rotates, and an access token lasts only an hour, so each review refreshes its own). Anyone who can
  read a repository's `CODETURTLE_CREDENTIALS` secret can use them until you revoke them.
- **Antigravity is held to read-only by permission rules.** It has no read-only switch, so every call
  passes rules that allow reading the review's folder only and deny reading its own login folder,
  writing, commands, URLs, MCP servers and leaving its sandbox. Headless, anything else is refused.
- `workflow_dispatch` and `issue_comment` always run the **default branch's** workflow; a
  `pull_request` run uses the PR's copy, and anyone with write access can dispatch from another ref.
  A consumer of the result artifact must therefore verify the run's workflow file (see
  [Result artifact](result-and-callers.md#trusting-the-artifact)).
- Codex and Grok can still read files elsewhere on the runner in read-only mode (Antigravity can't). A malicious PR could
  try to make one quote a local file into the review, which is visible only on that private PR. This
  is why trusted authors matter.
- **GitHub-hosted runners** give each review a fresh machine, discarded after the job: nothing else
  runs beside it, and nothing it leaves behind outlives it. The pinned CLIs it runs come from the
  repository's Actions cache: checked against their SHA-256 when downloaded, not again when restored.
  Only this repository's workflows write that cache, so it is as trusted as the people with write
  access, the same trust boundary as everything else here.
- **Your own runners**: other workflows on the same machines (your CI) execute PR code with your
  login session, and during a review a CI job running as the same user could read that job's login
  folder. The trust boundary for every runner on a host is "people with write access to the repo".
