# Result artifact and callers

[← Back to the README](../README.md)

codeturtle is built to be driven by other tools (CI bots, agent harnesses) as well as by people. Every
run leaves a machine-readable result, and callers can ask for a minimum depth and tag the run.

## The `result.json` artifact

Every run uploads one artifact, `codeturtle-result-attempt-<run_attempt>`, holding `result.json`
(`schema: "codeturtle.result"`, `schema_version: 1`, see [`codeturtle/result.py`](../codeturtle/result.py)
and [`schemas/`](../schemas)). It is uploaded even when the review failed, so a caller can tell a failed
review from a missing one.

| Field | What it holds |
|---|---|
| repository, PR, base/head refs | including the **reviewed head SHA** |
| run | id, attempt, event, and the caller's `request_id` |
| `status` | `completed`, `failed`, `usage_limited` or `skipped` |
| tier | the tier and why it was chosen |
| `reviewers` | which providers ran, how many model calls, `limits`, `unavailable`, and each provider's health check |
| summary, `findings` | every finding with a stable id (`ct-` + 12 hex of path, line, severity, title) and where it was posted; `findings_total` and per-severity `counts` |
| review | the posted review's id and URL |
| `retry_at` | for `usage_limited`: the earliest reset a provider reported |
| `verification` | what verification did to the blockers and majors |
| `followup` | the fixed, still-open and obsolete ids of a follow-up; a still-open earlier finding has `placement: "earlier"` |
| `security` | the security check's counts, whether it was verified, and its `needs_validation` leads (never in `findings`) |

New fields are additive, so `schema_version` stays 1. The artifact is redacted like the PR review and
never holds a token, an environment variable, a prompt or model reasoning. The PR review and inline
comments are unchanged; the artifact is for tools.

### Trusting the artifact

A tool that consumes it must first check through the GitHub API that the artifact belongs to a
**successful** run of `.github/workflows/codeturtle.yml` whose workflow file is identical to the
default branch's (a `pull_request` run uses the PR's copy of the workflow, and a `workflow_dispatch`
can name any ref), and that its repository, PR, head SHA and run match what it asked for. The Claude
Code harness does exactly this before it signs a review.

## Callers: minimum tier and request ids

- `workflow_dispatch` inputs `min_tier` and `request_id`, or the action inputs `min-tier` /
  `request-id`. `min_tier` **raises** the rule floor (a triage model may raise it further); it never
  lowers it, and a `/review fast` override is lifted to it too. `request_id` (1-128 of
  `A-Za-z0-9._:-`) is echoed in the result and in the dispatched run's title
  (`codeturtle PR <n> <request_id>`), so a caller can find the run it started.
- `workflow_dispatch` input `providers` (or the action input `review-providers`): providers for this
  review, tried before the rest of the chain (`grok`, `claude,codex`), or `only:grok` for nothing else.
  An unknown name fails the run. See [Provider order](configuration.md#provider-order).
- A PR description containing `<!-- codeturtle:min-tier=full -->` raises an automatic PR-open review
  the same way (it can only make the review deeper); the template has none, so this applies only to a
  customized workflow with a `pull_request` trigger.
- The workflow template declares `# codeturtle-protocol: 2`; tools check it before dispatching.

```bash
gh workflow run codeturtle.yml -R owner/app -f pr=58 -f min_tier=normal -f request_id=deploy-check-42
```
