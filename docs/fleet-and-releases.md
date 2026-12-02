# Keeping every repo current

[← Back to the README](../README.md)

Nothing here is done by hand: releasing is merging a version bump, and every repository follows.

```mermaid
flowchart LR
    B["Merge a bump of<br/><code>__version__</code> to main"] --> R["<code>release.yml</code><br/>tests → tag v1.x.y → move <code>v1</code>"]
    R --> N["Every repo using <code>@v1</code><br/>runs it on its next review"]
    R --> F["<code>fleet.yml</code><br/>daily and after every release"]
    F --> S{"Repo's workflow file?"}
    S -- in sync --> OK["Nothing"]
    S -- outdated template --> PR["PR with <code>[skip ci]</code>,<br/>merged at once"]
    S -- "pinned / customized / opted out" --> REP["Reported, never changed"]
```

## Code: the `v1` tag

Repositories use `LiquidatorCoder/codeturtle@v1`. [`release.yml`](../.github/workflows/release.yml)
runs on every push to main: when `__version__` in [`codeturtle/__init__.py`](../codeturtle/__init__.py)
has no tag yet, it runs the tests, tags `v<version>` (it must be newer than every release), points `v1`
at it and publishes the GitHub release. Every repository runs the new version on its next review. A
push without a bump does nothing; a `v1` left behind an existing release is moved on the next run. A
new major (2.0.0) gets `v2` and leaves `v1` alone.

## Workflow file: the fleet sync

Each repository's `.github/workflows/codeturtle.yml` is a copy of
[`examples/codeturtle.yml`](../examples/codeturtle.yml) and goes stale when the template changes.
[`fleet.yml`](../.github/workflows/fleet.yml) runs daily and after every release. It finds every
repository you can see that has the file (no list to keep: a new repo is picked up once the file is on
its default branch) and compares it with the latest release's template:

| Workflow | What happens |
|---|---|
| in sync | nothing |
| outdated: an unmodified older template | a PR (`codeturtle/workflow-sync`, labelled `codeturtle:skip`) updates it and is merged at once. Its commits carry `[skip ci]`, so neither the PR nor the merge starts the repository's GitHub Actions (CI, build or deploy workflows) or a review. A host that deploys through its own GitHub app, such as Vercel, ignores `[skip ci]` and redeploys the unchanged app |
| pinned: an older template on another ref (`@v1.1.0`, a SHA) | reported, never changed |
| customized: anything else | reported, never changed |
| opted out: the file has a `# codeturtle-sync: off` line | reported, never changed |

The job summary lists every repository with the version it runs, and the run fails when one needs you
(pinned, customized, public, no write access, an update or merge GitHub refused) or when `v1` is behind
the latest release (then nothing is written), so GitHub emails you. A template that fails the protocol
check (`# codeturtle-protocol: 2`, one `@v1` action, the harness's dispatch inputs) is never rolled
out. This repository is public, so its Actions logs and job summaries are too: there a private
repository is shown as `private repo <hash>` (the same label every run), and the runner that ran the
job keeps the full report in `~/.codeturtle/fleet-report.md`.

## Its token

The sync writes to other repositories, which a workflow's own `GITHUB_TOKEN` can't, so it needs the
`CODETURTLE_FLEET_TOKEN` secret: a fine-grained token for all your repositories with Contents, Pull
requests and Workflows read/write (plus Secrets read/write for [provider logins](providers.md#provider-logins)),
or a classic one with `repo` and `workflow`, which also reaches repositories you don't own. Jobs on the
runners can't use your `gh` login, so without the secret every run fails and says so. Set it with:

```bash
gh secret set CODETURTLE_FLEET_TOKEN -R LiquidatorCoder/codeturtle   # asks for the value
```

Both workflows run only main's code (no `pull_request` trigger).

## Mode

`sync` (default) merges, `pr` leaves the PRs for you, `check` only reports: pick one when running it by
hand (Actions → fleet → Run workflow), or set the repository variable `CODETURTLE_FLEET_MODE`.

```bash
python3 -m codeturtle fleet --mode check                 # what every repository runs
python3 -m codeturtle fleet --mode pr --repo owner/app
python3 -m codeturtle release --dry-run                  # what the next push to main would tag
```
