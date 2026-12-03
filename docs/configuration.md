# Configuration

[← Back to the README](../README.md)

codeturtle works with no configuration. Everything below is optional and is read from the PR's
**base** branch, so a PR can't change its own rules.

| File | What it does |
|---|---|
| `.github/codeturtle.json` | Settings (this page). Start from [`examples/codeturtle.json`](../examples/codeturtle.json) |
| `.github/codeturtle.md` | Review guidelines in plain language (`AGENTS.md` and `CLAUDE.md` are read too) |
| `.github/codeturtle-security.md` | The repo's threat model. Start from [`examples/codeturtle-security.md`](../examples/codeturtle-security.md) |

## `.github/codeturtle.json`

Deep-merged over the defaults in [`codeturtle/config.py`](../codeturtle/config.py). Lists replace the
default list (they are not appended).

```json
{
  "providers": ["codex", "grok", "claude"],
  "tiers": {
    "full_paths": ["**/auth/**", "lib/payments/**", "**/migrations/**", ".github/workflows/**"],
    "full_if_lines_over": 600,
    "fast_if_lines_under": 30
  },
  "ignore_paths": ["**/*.g.dart", "**/*.freezed.dart", "**/pubspec.lock"],
  "max_inline_comments": 20
}
```

| Key | Default |
|---|---|
| `authors` | `[]` (everyone; otherwise only these GitHub logins' PRs get the automatic review of a customized workflow with a `pull_request` trigger — `/review` and dispatched runs still review any PR) |
| `providers` | `["codex", "grok", "claude"]` |
| `models` | `codex: gpt-6-sol`, `grok: grok-4.7`, `claude: claude-opus-5-5` |
| `effort` | triage `low`, fast `low`, normal `medium`, full `high`, merge `low`, verify `medium` |
| `verify.severities` | `["blocker", "major"]` (re-checked before posting; `[]` posts everything as written) |
| `verify.different_provider` | `true` (verify on a provider other than the one that wrote the findings) |
| `incremental` | `true` (a repeat review follows up on the last one; `/review fresh` overrides) |
| `timeout_minutes` | triage 5, fast 10, normal 20, full 40 (per pass), merge 10, verify 15 |
| `security.pass` | `auto` (dedicated pass unless only docs or assets changed), `always` or `off` |
| `security.verify` | `true` (an independent call tries to refute each security finding before it is posted) |
| `security.rules_files` | `[".github/codeturtle-security.md"]` (the repo's threat model, from the base branch) |
| `security.max_companions` | 4 (domain checks picked from the changed files) |
| `limit_wait_minutes` | 30 (when every reviewer is out, wait this long at most for a usage limit to reset; 0 fails at once) |
| `tiers.full_paths` | auth, security, payments, billing, migrations, SQL, workflows, Dockerfile, plist/manifest |
| `tiers.fast_paths` | Markdown, text, docs, images, LICENSE |
| `tiers.full_if_lines_over` / `fast_if_lines_under` | 800 / 40 changed production lines |
| `tiers.test_paths` | test dirs and `*_test.*`, `*.test.*`, `*.spec.*`, `test_*.py`, `*Tests.swift`, … (don't count toward size) |
| `tiers.split_full` | `true` (full passes only for the sensitive files when they alone made it full) |
| `ignore_paths` | lock files, generated Dart/Go/JS, snapshots |
| `guideline_files` | `.github/codeturtle.md`, `AGENTS.md`, `CLAUDE.md` |
| `max_inline_comments` | 25 |
| `full_parallel` | 3 (full-tier passes at once; 1 = one after another) |

## Review only some authors

The template has no automatic review (no `pull_request` trigger), so this matters only for a
customized workflow that adds one back.

List GitHub logins in `authors` (for example `{"authors": ["your-login"]}`); anyone else's PR is
skipped unless someone comments `/review` on it. That check runs inside the job, so the skipped review
still waits for a runner first. To keep other PRs from queueing at all, also set the repository
variable `CODETURTLE_AUTHORS` to the same list as JSON and read it in that workflow's `if` (the
1.8.0 template shows how):

```bash
gh variable set CODETURTLE_AUTHORS --repo owner/name --body '["your-login"]'
```

Leave it unset for every author (an empty `[]` matches nobody). Invalid JSON fails the run.

## Action inputs

For use in your own workflow (`uses: LiquidatorCoder/codeturtle@v1`). See [`action.yml`](../action.yml).

| Input | Default | What it does |
|---|---|---|
| `github-token` | `${{ github.token }}` | Reads the PR and posts the review |
| `tier` | — | Force `fast`, `normal` or `full` |
| `min-tier` | — | Lowest tier allowed; raises the rule floor, never lowers it |
| `request-id` | — | Opaque correlation id echoed in the result artifact |
| `pr` | — | PR number, for `workflow_dispatch` runs |
| `providers` | — | Comma-separated order overriding the repo config, e.g. `grok,claude` |
| `dry-run` | `false` | Write the review to the job summary instead of posting it |
| `fresh` | `false` | Review the whole PR instead of following up on the last review |
| `credentials` | — | The `CODETURTLE_CREDENTIALS` secret (see [Provider logins](providers.md#provider-logins)) |

## Runner

| Repository variable | Default | What it does |
|---|---|---|
| `CODETURTLE_RUNS_ON` | `ubuntu-latest` | Where reviews run: one label (`macos-latest`, `ci-pool`) or a JSON list (`["self-hosted", "ci-pool"]`). Set it instead of editing `runs-on`, so the workflow stays [in sync](fleet-and-releases.md). See [Runners](providers.md#runners) |

## Runner environment

On your own runners, these environment variables tune a host (a GitHub-hosted runner needs none).

| Variable | Default | What it does |
|---|---|---|
| `CODETURTLE_MAX_PARALLEL` | 1 | Reviews at once across all repos on this host |
| `CODETURTLE_{CODEX,GROK,CLAUDE}_BIN` | — | Point at a specific CLI |
| `CODETURTLE_CLIS` | — | `path` uses the CLIs on `PATH` instead of the pinned ones |
| `CODETURTLE_TOOLS` | `~/.codeturtle/tools` | Where the pinned CLIs live |
| `CODETURTLE_HOME` | `~/.codeturtle` | Review slots, `limits.json`, the pinned CLIs (and Claude token files `credentials seed` can share) |

## Command line

`review` and `doctor` use only the provider logins in `CODETURTLE_CREDENTIALS`, never this machine's
own, like a review on a runner.

```bash
python3 -m codeturtle review --repo owner/app --pr 58 --dry-run            # review one PR, write to out/
python3 -m codeturtle review --repo owner/app --pr 58 --tier full --providers grok,claude --dry-run
python3 -m codeturtle review --repo owner/app --pr 58 --fresh --dry-run    # the whole PR, not a follow-up
python3 -m codeturtle doctor                        # is every CLI installed and logged in?
python3 -m codeturtle stats --repo owner/app --prs 50
python3 -m codeturtle fleet --mode check            # what every repository runs
python3 -m codeturtle credentials seed              # sign in once, save logins as secrets
python3 -m codeturtle credentials refresh --check   # how long each shared login has left
python3 -m codeturtle tools                         # install the pinned CLIs on this machine
python3 -m codeturtle release --dry-run             # what the next push to main would tag
python3 -m unittest discover -s tests -t .          # run the tests
```

`--dry-run` writes the review payload to `out/` instead of posting it.
