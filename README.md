<div align="center">

<img src="assets/icon.png" alt="codeturtle logo: a turtle seen from above whose shell forms a code bracket" width="112">

# CodeTurtle

**Senior-engineer PR reviews from the AI subscriptions you already pay for.**

Codex, Grok and Claude review every pull request in your GitHub Actions: verified findings,
follow-ups that track what you fixed, and a security pass on every PR. No per-seat SaaS, no API bill.

[![Release](https://img.shields.io/github/v/release/LiquidatorCoder/codeturtle?label=release&color=2ea44f)](https://github.com/LiquidatorCoder/codeturtle/releases)
[![CI](https://github.com/LiquidatorCoder/codeturtle/actions/workflows/ci.yml/badge.svg)](https://github.com/LiquidatorCoder/codeturtle/actions/workflows/ci.yml)
![Runs on](https://img.shields.io/badge/runs%20on-GitHub--hosted%20%7C%20self--hosted-24292f)
![Python](https://img.shields.io/badge/python-3.10%2B-3776ab)

[Getting started](docs/getting-started.md) · [How it works](docs/how-it-works.md) ·
[Configuration](docs/configuration.md) · [Security](docs/security.md)

</div>

<br/>

<p align="center">
  <img src="assets/screenshots/review-summary.png" alt="A codeturtle full review on a pull request: summary, tier, reviewers, findings by severity, security pass and verification results" width="860">
</p>

<p align="center"><sub>A real codeturtle review, from <a href="https://github.com/LiquidatorCoder/codeturtle/pull/17">PR #17</a> of this repository.</sub></p>

## Why codeturtle

Most AI review bots charge per seat, send your code to someone else's servers, and post a wall of
low-confidence nits. codeturtle is the opposite:

- **💸 Uses what you already have.** Your Codex, Grok and Claude subscriptions do the reviewing. When
  one runs out, the next takes over, so a usage limit never stops a review.
- **🎯 Fewer, truer findings.** Every blocker and major is re-checked by a *different* model that tries
  to refute it. What it can't confirm is dropped or downgraded before you ever see it.
- **🔁 Reviews that remember.** The second review of a PR looks only at the new commits, says what was
  fixed, still open and new, and resolves the threads you fixed.
- **🛡️ Security on every PR.** A dedicated security pass with rules adapted from Cloudflare's
  security-audit skill, and an independent verifier, on every tier.
- **🏠 Runs on any runner.** GitHub's own runners with nothing to set up, or your Mac and Linux
  machines. Read-only models, no GitHub token ever reaches a model, and the PR can't configure its
  own reviewer.
- **🤝 Never in the way.** Comment-only: it posts one PR review and never blocks a merge.

## What you get on every PR

<table>
<tr>
<td width="50%" valign="top">

**A summary review**

What the PR does, the tier and why, which models reviewed it, findings by severity, the security
pass, and what verification confirmed or dropped.

</td>
<td width="50%" valign="top">

**Inline findings where they matter**

Each finding sits on the line it's about, with a severity, a category and a concrete fix.

</td>
</tr>
<tr>
<td colspan="2">
<img src="assets/screenshots/inline-finding.png" alt="An inline codeturtle finding: Minor, correctness, malformed bundle entries crash parsing, with an explanation and a suggested fix" width="100%">
</td>
</tr>
</table>

Plus a live **progress comment** while it works (each step, the model running it, elapsed time),
removed once the review is posted, and a machine-readable **`result.json`** for your tools.

## How it works

```mermaid
flowchart LR
    PR["<code>/review</code> comment<br/>or a dispatch"] --> T["Pick the tier<br/>fast · normal · full"]
    T --> R["Review<br/>Codex → Antigravity → Grok → Claude"]
    T --> S["Security pass"]
    R --> V["Verify<br/>on a different model"]
    S --> V
    V --> P["One PR review<br/>+ inline comments"]
```

1. **Pick the depth.** Rules look at what changed (auth, payments, migrations and big diffs go deep;
   docs and tests stay light), and a cheap triage model may raise the tier but never lower it.

   | | Fast | Normal | Full |
   |---|---|---|---|
   | Context | the diff | diff + changed files | diff + read-only repo snapshot to explore |
   | Passes | 1 | 1 | correctness, security and tests in parallel |
   | Reports | blockers, majors | + minors, a few nits | everything worth fixing |
   | Typical time | 1–2 min | 3–5 min | 4–6 min |

2. **Review with a fallback chain.** Codex (`gpt-6.3-astra`) → Antigravity (`gemini-4-neon`) →
   Grok (`grok-4.7`) → Claude (`claude-opus-5-6`) → an optional second Claude account. Usage limits are remembered and short
   ones are waited out; every switch is shown on the PR.
3. **Verify before posting.** Blockers, majors and security findings go to a different provider that
   tries to refute them.
4. **Post and follow up.** One comment-only review. `/review` later reports
   `✅ 3 fixed · 🔁 1 still open · 🆕 2 new` and resolves the fixed threads.

Full walkthrough with diagrams: **[How a review works](docs/how-it-works.md)**.

## Quick start

```bash
# 1. Sign in to Codex, Grok and Claude once; every runner and repo gets short-lived tokens
python3 -m codeturtle credentials seed

# 2. Add the workflow to the repo (it runs on GitHub's ubuntu-latest runners)
curl -fsSL https://raw.githubusercontent.com/LiquidatorCoder/codeturtle/main/examples/codeturtle.yml \
  -o .github/workflows/codeturtle.yml

# Optional: run it on your own runners instead (one label, or a JSON list of labels)
gh variable set CODETURTLE_RUNS_ON --body '["self-hosted", "ci-pool"]' -R owner/repo
```

Merge the workflow, open a PR, and the review arrives in a few minutes. Step-by-step guide:
**[Getting started](docs/getting-started.md)**.

### Talk to it on the PR

| You comment | It does |
|---|---|
| `/review` | Follow-up review of the commits since the last review |
| `/review full` | Follow-up at a chosen tier (`fast`, `normal`, `full`) |
| `/review fresh` | Reviews the whole PR again |
| `/review grok` | Grok goes first for this review (`only:grok` for nothing else). [More](docs/configuration.md#provider-order) |
| label `codeturtle:skip` | Skips an automatic review (only a customized workflow with a `pull_request` trigger has one) |
| label `review:full` | Forces a tier |

## Features

| | |
|---|---|
| **Fallback chain** | Codex → Antigravity → Grok → Claude by default, in any order you choose, per repo, step or review. Switches on usage limits, missing logins or repeated temporary errors. [More](docs/configuration.md#provider-order) |
| **Three tiers** | `fast`, `normal`, `full`, chosen by rules + triage, or forced by a label, comment or input. [More](docs/how-it-works.md#choosing-the-tier) |
| **Verified findings** | Blockers and majors re-checked by a different provider; unconfirmed ones dropped or downgraded. [More](docs/how-it-works.md#verification) |
| **Follow-up reviews** | Only the new commits; fixed / still open / new; resolves fixed threads. [More](docs/how-it-works.md#follow-up-reviews) |
| **Security review** | Dedicated pass, domain checks, independent verifier, your own threat model. [More](docs/security.md) |
| **Provider health** | Every review checks each CLI first and names a broken backup before you need it. [More](docs/providers.md#provider-health) |
| **Sign in once** | One workflow refreshes your logins and hands every repo access tokens only. [More](docs/providers.md#provider-logins) |
| **Pinned CLIs** | Downloads SHA-256-pinned Codex, Grok, Claude and Antigravity CLIs per host; nothing to install. [More](docs/providers.md#provider-logins) |
| **Antigravity** | Optional Google AI subscription reviewer (`agy`), held to read-only by permission rules. [More](docs/providers.md#antigravity) |
| **More accounts** | Falls back to another Claude, Codex or Grok subscription when one hits its limit. [More](docs/providers.md#more-accounts) |
| **Any runner** | GitHub-hosted by default; your own Mac or Linux runners (a Mac, WSL2 Ubuntu, a VPS) with one variable. [More](docs/providers.md#runners) |
| **Fleet auto-update** | Releases are a version bump; every repo's workflow is kept current for you. [More](docs/fleet-and-releases.md) |
| **Built for automation** | `result.json` artifact, minimum tier and request ids for callers. [More](docs/result-and-callers.md) |
| **Usefulness stats** | `codeturtle stats` measures how often findings get fixed, by severity, tier and version. [More](docs/how-it-works.md#measuring-how-useful-it-is) |

## Security at a glance

- **Private repos, trusted authors.** Fork PRs are refused twice; `/review` only works for people
  with write access.
- **Read-only models.** Codex in a read-only sandbox with no network, Claude restricted to
  `Read`/`Grep`/`Glob`, Grok in plan mode with web search off.
- **No GitHub token reaches a model**, and anything that looks like a secret is redacted before
  posting.
- **The PR can't steer the reviewer.** Config and guidelines come from the base branch; agent config
  files are stripped from the snapshot.
- **Each CLI sees only its own login**, written to a private folder for that job and deleted after.

Read the full **[security model](docs/security.md)** before enabling it.

## Documentation

| Guide | What's in it |
|---|---|
| [Getting started](docs/getting-started.md) | Runners, one-time sign-in, adding the workflow |
| [How a review works](docs/how-it-works.md) | Triggers, tiers, fallback chain, verification, follow-ups, stats |
| [Configuration](docs/configuration.md) | `.github/codeturtle.json`, action inputs, runner environment, CLI |
| [Providers and logins](docs/providers.md) | Health checks, usage limits, [Provider logins](docs/providers.md#provider-logins) (sign in once), more accounts, Linux hosts |
| [Security](docs/security.md) | The security review, and the security model of codeturtle itself |
| [Fleet and releases](docs/fleet-and-releases.md) | Keeping every repo current: the `v1` tag, automatic releases, the fleet workflow sync |
| [Result artifact and callers](docs/result-and-callers.md) | `result.json`, trusting it, minimum tier and request ids |

## Development

```bash
python3 -m unittest discover -s tests -t .                              # tests
python3 -m codeturtle review --repo owner/app --pr 58 --dry-run          # review a PR, write to out/
python3 -m codeturtle doctor                                             # check every provider
```

The landing page is plain HTML, CSS and JavaScript in [`site/`](site/index.html), with no build step: open
`site/index.html` in a browser. A push to `main` that changes it publishes it to GitHub Pages.

Releasing is merging a bump of `__version__` in [`codeturtle/__init__.py`](codeturtle/__init__.py);
see [Fleet and releases](docs/fleet-and-releases.md).

## Credits

Security rules adapted from Cloudflare's MIT-licensed
[security-audit skill](https://github.com/cloudflare/security-audit-skill); see
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
