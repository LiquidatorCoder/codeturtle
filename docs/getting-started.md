# Getting started

[← Back to the README](../README.md)

About ten minutes, once. After that, adding a repository is copying one file.

```mermaid
flowchart LR
    A["1 · Runner<br/>GitHub-hosted, or yours"] --> B["2 · Logins<br/><code>credentials seed</code>"]
    B --> C["3 · Workflow<br/>copy <code>codeturtle.yml</code>"]
    C --> D["4 · Open a PR"]
```

## What you need

- A **private** GitHub repository with trusted authors (see [Security](security.md#security-model-of-codeturtle-itself)).
- **GitHub Actions.** Reviews run on GitHub's `ubuntu-latest` runners unless you choose your own: any
  Mac or Linux (x64/arm64) runner with `python3` 3.10+ and `gh` 2.48+. No model CLI and no sign-in on
  the runner: codeturtle downloads its own pinned CLIs on the first review.
- A subscription to at least one of **Codex**, **Grok** or **Claude**. More means more fallbacks.

## 1. Choose the runner

Nothing to do for GitHub's runners: the workflow uses `ubuntu-latest`. To review on your own runners,
set the `CODETURTLE_RUNS_ON` repository (or organization) variable to one label or a JSON list of
labels, and register the repository with those runners:

```bash
gh variable set CODETURTLE_RUNS_ON --body '["self-hosted", "ci-pool"]' -R owner/repo
```

The variable, not an edit to the workflow, keeps the file identical to the template, so it stays
[kept current](fleet-and-releases.md). What each kind of runner needs: [Runners](providers.md#runners).

## 2. Sign in once

Create the `CODETURTLE_FLEET_TOKEN` secret on your copy of codeturtle (a fine-grained token for all
your repositories with Contents, Pull requests, Workflows and Secrets read/write; see
[Fleet and releases](fleet-and-releases.md#its-token)), then, on a machine where you can sign in and
`gh` is logged in as you:

```bash
python3 -m codeturtle credentials seed
```

It signs in to Codex and Grok in throwaway folders, asks for each Claude account's
`claude setup-token` token, saves them as secrets without printing them, and starts the `credentials`
workflow, which hands every codeturtle repository short-lived access tokens from then on. Details in
[Providers and logins](providers.md#provider-logins).

> This step is required: codeturtle never uses a runner's own `codex`, `grok` or `claude` logins.

## 3. Add the workflow

Copy [`examples/codeturtle.yml`](../examples/codeturtle.yml) to `.github/workflows/codeturtle.yml` and
merge it to the default branch. From then on it is kept current for you
(see [Fleet and releases](fleet-and-releases.md)).

## 4. Open a pull request

That's it. Within a minute a progress comment appears on the PR, and a few minutes later the review.
Comment `/review` after pushing fixes for a follow-up review that says what was fixed.

## Optional: tune it

- `.github/codeturtle.json`: providers, models, tier rules, authors and more ([Configuration](configuration.md)).
- `.github/codeturtle.md`: your review guidelines in plain language.
- `.github/codeturtle-security.md`: your threat model ([Security](security.md)).

All three are read from the **base** branch, so a PR can't change its own rules.

## Check a machine

```bash
python3 -m codeturtle doctor   # exits 1 if a provider can't review
python3 -m codeturtle tools    # pre-install the pinned CLIs
```
