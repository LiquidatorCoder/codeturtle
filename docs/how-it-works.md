# How a review works

[← Back to the README](../README.md)

Every review is one GitHub Actions job, on GitHub's runners or your own. It reads the PR, picks how
deep to look, asks your AI subscriptions to review it, double-checks the serious findings, and posts
one comment-only PR review.

## The whole run

```mermaid
flowchart TD
    A["A <code>/review</code> comment<br/>or a dispatched run"] --> B{"Job's <code>if</code>:<br/>trusted commenter<br/>or a dispatch?"}
    B -- no --> X["No job starts"]
    B -- yes --> C["Runner picks up the job<br/>(GitHub-hosted, or your Mac or Linux)"]
    C --> D["Write this job's provider logins<br/>to a private folder"]
    D --> E["Health check: is each CLI<br/>installed and logged in?"]
    E --> F["Choose the tier<br/>override → rule floor → triage"]
    F --> G["Review passes<br/>+ dedicated security pass"]
    G --> H["Verify blockers, majors and<br/>security findings on another provider"]
    H --> I["Post one PR review<br/>with inline comments"]
    I --> J["Upload result.json artifact<br/>and delete the logins"]
```

While it works, a **progress comment** on the PR shows each step (tier, each pass, merge, post), the
model running it, any usage-limit switch and the elapsed time. It is edited every minute and deleted
once the review is posted (a cancelled run's leftover comment is removed by the next run). The job
log prints an elapsed-time heartbeat every 30 seconds.

Typical durations: **fast 1–2 min, normal 3–5 min, full 4–6 min** (the full tier's three passes run in
parallel; set `full_parallel: 1` to run them in turn).

## When it runs

- Only when asked. The workflow template has no `pull_request` trigger: an automatic PR-open run
  shared the per-PR concurrency group with a dispatched request and cancelled it, so nothing starts
  on its own. A caller such as the harness dispatches the review it needs (see
  [callers](result-and-callers.md)).
- When someone comments **`/review`** (only owners, members and collaborators can trigger it):

  | Comment | What it does |
  |---|---|
  | `/review` | Follow-up: reviews only the commits since the last review |
  | `/review fast`, `/review normal`, `/review full` | Follow-up at that tier |
  | `/review fresh`, `/review fresh full` | Reviews the whole PR again |

- Dispatched: `gh workflow run codeturtle.yml -f pr=<n>` (anyone with write access, or a tool).
- One review per PR runs at a time; a second request waits for the running one instead of cancelling it.
- A customized workflow that keeps a `pull_request` trigger still gets automatic runs; there the
  **`codeturtle:skip`** label skips them and [`authors`](configuration.md#review-only-some-authors) limits them.

> `issue_comment` and `workflow_dispatch` use the workflow file on the default branch, so `/review`
> (and dispatched reviews) start working once the workflow is merged there.

## Choosing the tier

```mermaid
flowchart LR
    O{"Override?<br/><code>/review full</code>, a <code>review:&lt;tier&gt;</code><br/>label or the <code>tier</code> input"} -- yes --> T["That tier"]
    O -- no --> R["Rule floor<br/>(no model)"]
    R --> TR["Triage model<br/>may only raise it"]
    TR --> M["max(floor, triage, min-tier)"]
```

1. **Override** (wins outright): a `/review fast|normal|full` comment, a `review:<tier>` label, or the
   `tier` input.
2. **Rule floor** (no model): any changed file under `full_paths` → full; more than
   `full_if_lines_over` changed production lines → full; only tests, docs or assets, or under
   `fast_if_lines_under` production lines → fast; otherwise normal. Production lines leave out tests
   and fixtures (`test_paths`), docs and assets (`fast_paths`) and generated or lock files
   (`ignore_paths`).
3. **Triage** (cheap, low effort): the model sees the title, description and file list and may
   **raise** the floor, never lower it. A PR description saying "trivial, fast is fine" can't push
   an auth change down to a fast review.

| | Fast | Normal | Full |
|---|---|---|---|
| Effort | low | medium | high |
| Context | diff | diff + full changed files | diff + read-only repo snapshot the model can explore |
| Passes | 1 | 1 | correctness, security and tests in parallel → merged (large diffs: one pass per chunk) |
| Security | dedicated pass on the diff | dedicated pass that reads the repo | dedicated pass that reads the repo |
| Reports | blocker, major | blocker, major, minor, a few nits | everything worth fixing |

Every tier also sends its security findings to an independent verifier before posting them. Callers
can also set a minimum tier (see [Result artifact and callers](result-and-callers.md#callers-minimum-tier-and-request-ids)).

## The fallback chain

```mermaid
flowchart LR
    AG["Antigravity<br/><code>gemini-4-neon</code>"] -- "usage limit, not logged in,<br/>or temporary errors after 2 retries" --> CX
    CX["Codex<br/><code>gpt-6.3-astra</code>"] -- "usage limit, not logged in,<br/>or temporary errors after 2 retries" --> GK["Grok<br/><code>grok-4.7</code>"]
    GK -- same --> CL["Claude<br/><code>claude-opus-5-5</code>"]
    CL -- "usage limit" --> CL2["Claude 2<br/>(second account)"]
```

That is the default order (`antigravity, codex, grok, claude, claude-2`). A repository, a step or a
single review can choose its own; see
[Provider order](configuration.md#provider-order).

The next reviewer takes over when one hits a usage or rate limit, isn't installed or logged in on the
runner (or, for Codex, can't start its read-only sandbox there), or keeps failing with a temporary error (model at capacity, server error, network drop) after
two retries. Each switch is shown on the PR. Any other failure (timeout, crash, unusable output) stops
the review and says so on the PR. See [Providers and logins](providers.md) for health checks,
remembered limits and [more accounts](providers.md#more-accounts).

## Verification

In an automated pipeline a wrong blocker becomes an unreviewed "fix", so **blockers and majors are
verified before posting**. One extra call, on a provider other than the one that wrote the findings
when one is healthy, re-reads the code for each blocker and major (`verify.severities`) and tries to
refute it.

- **Confirmed** findings are posted, never above the severity it confirmed.
- **Rejected** findings are dropped.
- Findings that **hinge on a fact outside the repo** become leads with no severity.

The same call verifies the security candidates. Minors and nits are posted as written. The review
shows a line such as
`Verified by Claude (claude-opus-5-5): 3 blocker and major findings · 2 confirmed · 1 dropped`.

## Follow-up reviews

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant PR as Pull request
    participant CT as codeturtle
    CT->>PR: Review 1 at abc1234 (findings ct-1, ct-2, ct-3, hidden state in the body)
    Dev->>PR: Push fixes
    Dev->>PR: Comment /review
    CT->>CT: Read state, diff abc1234..head
    CT->>PR: "Since abc1234: ✅ 2 fixed · 🔁 1 still open · 🆕 1 new"
    CT->>PR: Reply to and resolve the threads of fixed findings
```

Each review hides its state in its body: the reviewed commit and its findings with ids. Each inline
comment carries its finding's id. When the PR is reviewed again and its new head descends from that
commit, codeturtle:

- reviews only the PR files changed since;
- re-checks the earlier findings in those files, at the same time;
- reports `Since abc1234: ✅ 3 fixed · 🔁 1 still open · 🆕 2 new`;
- lists still-open findings instead of re-posting them;
- replies to and resolves the threads of fixed ones.

Ids are carried forward, so they survive line moves, and `result.json` `findings` is the current state
(open plus new). A rewritten history (force push), `/review fresh`, the `fresh` input or
`"incremental": false` reviews the whole PR. Only the workflow bot's own reviews count as state.

## Spending less quota

- Only production lines count toward the size rules.
- When the rules choose `full` only because some files are sensitive (`tiers.split_full`), those
  files get the full passes and the rest one normal-depth pass. The security pass still sees
  everything.
- The merge step runs at low effort.

## Measuring how useful it is

```bash
python3 -m codeturtle stats --repo owner/app --repo owner/api --prs 50
```

It reports the share of inline findings that were addressed (the line changed in a later commit, or
the thread was resolved) by severity, category, tier, codeturtle version and repository. Use it to
measure prompt, tier or model changes.
