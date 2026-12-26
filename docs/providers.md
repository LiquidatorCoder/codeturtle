# Providers and logins

[← Back to the README](../README.md)

codeturtle reviews with the AI subscriptions you already pay for: **Codex**, **Grok** and **Claude**
(one or more accounts). This page covers how it keeps them healthy, how logins reach the runners, and
what a runner needs.

## Provider health

- **Checked before every review.** Each CLI's own status command (`codex login status`,
  `claude auth status`, `grok models`: no model call, no quota) runs in the review's environment.
  A provider that isn't installed or logged in, or a Codex whose read-only sandbox can't start
  ([Runners](#runners)), is tried last, and the progress comment, the review
  and `result.json` name it with the fix. A broken backup shows up on the next PR, not on the day
  the main reviewer runs out.
- **Usage limits are remembered.** The reset time in a limit message ("try again at 7:39 PM",
  "try again in 20 seconds") is saved in `~/.codeturtle/limits.json`, and until then later reviews
  try that provider last instead of hitting the limit again (30 minutes when no time is given,
  never more than 12 hours). On GitHub-hosted runners the file is kept in the repository's Actions
  cache between reviews. The review footer shows `usage limit: Codex (until 7:39 PM IST)`.
- **Short limits are waited out.** When every provider is out and one resets within
  `limit_wait_minutes` (default 30), the review waits for it instead of failing. Otherwise the
  failure comment and `result.json` (`retry_at`) say when to try again.
- **GitHub blips are retried** (after 5 s, 15 s and 45 s): reads and idempotent writes on network
  or 5xx errors, other writes only when the request never left the host.
- `python3 -m codeturtle doctor` runs the same check from a terminal and exits 1 when a provider
  can't review. Like a review, it uses only the logins in `CODETURTLE_CREDENTIALS` (never this
  machine's own), so in a terminal every provider reports that the secret is not set; the check inside
  each review shows what the job sees.

## Provider logins

A review can land on any runner, so codeturtle never uses a host's own `codex login`, `grok login`
or saved Claude token: the shared logins below are its only logins. You sign in once; every runner and
every repository then works.

```mermaid
flowchart LR
    You["You, once:<br/><code>credentials seed</code>"] --> S["Secrets of the codeturtle repo<br/>CODEX_LOGIN · GROK_LOGIN · CLAUDE_TOKENS"]
    S --> W["<code>credentials</code> workflow<br/>every 2 hours, one run at a time"]
    W -- "rotated logins saved back" --> S
    W -- "access tokens only" --> R1["Repo A<br/>CODETURTLE_CREDENTIALS"]
    W -- "access tokens only" --> R2["Repo B<br/>CODETURTLE_CREDENTIALS"]
    R1 --> J["Review job writes each CLI's login<br/>to a private folder, deletes it after"]
    R2 --> J
    J -. "a login expired: start a run" .-> W
```

- **Where the logins live.** As Actions secrets of this repository: `CODETURTLE_CODEX_LOGIN` (Codex's
  `auth.json`), `CODETURTLE_GROK_LOGIN` (Grok's `auth.json`) and `CODETURTLE_CLAUDE_TOKENS`
  (`claude setup-token` tokens, one per account). Nothing is kept on a runner host.
- **Who refreshes them.** Codex and Grok rotate their refresh tokens: two machines refreshing one login
  log each other out ("refresh token already used"). So only the
  [`credentials`](../.github/workflows/credentials.yml) workflow ever refreshes them, every two hours,
  one run at a time: Codex when its access token (10 days) has less than 7 days left, Grok when its
  token (6 hours) has less than 5 hours left. A rotated login is saved back to its secret at once.
  Claude's `setup-token` tokens last a year and never rotate; neither does Antigravity's refresh token
  ([Antigravity](#antigravity)).
- **What a review gets.** Each run of that workflow writes `CODETURTLE_CREDENTIALS` to every repository
  that has the codeturtle workflow (found like the [fleet sync](fleet-and-releases.md) finds them, so a
  new repository is picked up within two hours). For Codex and Grok it holds **access tokens only**,
  never a refresh token, so a review can't rotate (and break) anything. The workflow template passes it to the action,
  which writes each CLI's login into a private folder for that job and deletes it after.
- **The CLIs are pinned.** codeturtle downloads its own Codex, Grok, Claude and Antigravity CLIs once per host
  (checked against SHA-256 pins in [`codeturtle/tools.py`](../codeturtle/tools.py)) into
  `~/.codeturtle/tools`, so every host runs the same versions with nothing installed beforehand.
- **When something breaks.** A refresh that fails leaves days (Codex) or hours (Grok) before reviews
  notice; the workflow run fails, so GitHub emails you. An expired or missing login fails that
  provider's health check: the review falls back to the next provider and names the fix on the PR.
- **When the schedule slips.** GitHub runs schedules on a best-effort basis and sometimes skips them
  for hours, which is longer than Grok's token lasts. So a review that finds a Codex or Grok login
  expired, or with less than 2 hours left, starts the `credentials` workflow itself (unless a run is
  already queued or started in the last 15 minutes) and says so on the PR: that review goes ahead
  without the expired provider, and the next one (`/review` once the run has finished) has it again.
  The review only *starts* the workflow; refreshing stays the workflow's job. This needs the optional
  `CODETURTLE_DISPATCH_TOKEN` secret (step 3 below), which goes out with the logins.
- **Without the secret** (a workflow that doesn't pass `credentials`, a repository the `credentials`
  workflow hasn't reached yet, or a terminal run) there are no logins: every provider fails its health
  check, and the review fails naming the fix. A host's own logins are never used, and a CLI is never
  started without its login from the secret.

### Setting it up (once)

1. Give `CODETURTLE_FLEET_TOKEN` the **Secrets: read and write** permission (fine-grained token) on
   all your repositories, this one included. The `credentials` workflow uses it to save rotated logins
   here and to write `CODETURTLE_CREDENTIALS` everywhere.
2. On a machine where you can sign in (and `gh` is logged in as you), run
   `python3 -m codeturtle credentials seed`. It signs in to Codex and Grok in **throwaway folders**
   (each sign-in gets its own refresh token, so this machine's own logins are untouched), asks for each
   Claude account's `claude setup-token` token (or reuses the ones in `~/.codeturtle`), saves them as
   the secrets above without printing them, and starts the `credentials` workflow.
   `--device-auth` signs in with a code instead of a local browser; `--only codex` redoes one provider.
3. Optional, recommended: create a fine-grained token with access to **this repository only** and
   the single permission **Actions: read and write**, and save it here as the
   `CODETURTLE_DISPATCH_TOKEN` secret. The `credentials` workflow hands it out with the logins, so a
   review can start the workflow when the schedule slips (above). It can start, cancel and disable
   this repository's workflows and do nothing else; every repository with the codeturtle workflow
   receives it, so give it a short expiry and renew it.

Signing in again later (a revoked login, a new account) is the same command with `--only`.

```bash
python3 -m codeturtle credentials refresh --check   # how long each shared login has left
```

## More accounts

Any provider can have more than one account, so a review moves on to the next subscription when one
hits its usage limit. Account 2 of Claude is `claude-2`, of Codex `codex-2`, of Grok `grok-2`, and so
on.

- **Claude.** Give `credentials seed` that account's `claude setup-token` token as account 2. To create
  the token without touching your main login, `CLAUDE_CONFIG_DIR=<folder> claude setup-token` signs in
  to that account in its own folder. All Claude tokens share the `CODETURTLE_CLAUDE_TOKENS` secret.
- **Codex and Grok.** `python3 -m codeturtle credentials seed --only codex-2` (or `grok-2`) signs in to
  that account in a throwaway folder and saves it as its own secret, `CODETURTLE_CODEX_LOGIN_2`
  (`CODETURTLE_GROK_LOGIN_2`). Their refresh tokens rotate, so each account is refreshed on its own by
  the `credentials` workflow, which passes accounts 2 to 5 of each. `credentials refresh --force codex-2`
  refreshes one account; `--force codex` every Codex account.

How reviews use them:

- The default order (`codex, antigravity, grok, claude, claude-2`) uses the second Claude account
  only. To use further accounts, name them in your `providers` list: `codex*` means every Codex
  account and a plain `codex` only the first ([Provider order](configuration.md#provider-order)).
- Each account runs only with its own login, never with another account's. Without one nothing
  changes. (Token files in `~/.codeturtle` are only something `credentials seed` can offer to share;
  reviews never read them.)
- Each account keeps its own remembered usage limit in `limits.json`, so the first account is tried
  again once its limit resets.
- Verification treats every account of a provider as one provider: a finding written by Claude is
  re-checked by another provider first.
- To place an account elsewhere in the order, or give it its own model, name it in `providers` and
  `models` (`["claude", "codex", "claude-2"]`, `"models": {"codex-2": "gpt-6.3-astra"}`).

## Antigravity

Google's Antigravity CLI (`agy`, which replaced Gemini CLI for Google AI plans) reviews on your Google
AI subscription. It goes second in the default order, after Codex; until its login is seeded (below) the health check
flags it and the review moves on to the next provider. `"antigravity*"` in `providers` uses every
account, and `/review antigravity` asks for it on one review.

- **Sign in once.** `python3 -m codeturtle credentials seed --only antigravity` runs `agy` in a
  throwaway home with file token storage, so it shows a Google sign-in link, saves the login there
  (not in this machine's keychain) and stores it as the `CODETURTLE_ANTIGRAVITY_LOGIN` secret.
  More accounts: `--only antigravity-2` → `CODETURTLE_ANTIGRAVITY_LOGIN_2` (up to 5).
- **What a review gets.** Google's refresh token for this client never rotates and an access token
  lasts an hour, so the `credentials` workflow hands the whole login out, like a Claude token, and
  each review refreshes its own access token inside its private folder. Revoke it in your Google
  account's third-party access settings to cut it off.
- **Model.** `models.antigravity` is a slug from `agy models`. Without an effort suffix the step's
  effort is added: the default `gemini-4-neon` runs as `gemini-4-neon-high` in a full review. A slug
  with one (`gemini-4-carbon-low`, `claude-opus-5-5-high`) is used as it is.
- **Read-only.** `agy` has no read-only switch, so each call runs in its sandbox (`--sandbox`) with
  permission rules: read the review's folder (nothing for a diff-only step), and never its own home,
  writes, commands, URLs or MCP servers. Headless, a refused tool ends the call without an answer,
  which counts as unusable output and moves to the next provider after a retry.
- **Health and limits.** The health check runs `agy usage` (no model call), and the PR shows the quota
  left. A usage-limit error moves the review on to the next provider like any other.

## Runners

The workflow runs on GitHub's `ubuntu-latest` unless the `CODETURTLE_RUNS_ON` repository (or
organization) variable names other runners: one label (`macos-latest`, `ci-pool`) or a JSON list
(`["self-hosted", "ci-pool"]`). Nothing in codeturtle is tied to one kind of runner. The logins come
with the job and the model CLIs are downloaded, pinned, on first use, so no runner needs a sign-in or
a model CLI.

**GitHub-hosted** (`ubuntu-latest`, `ubuntu-24.04`, `ubuntu-24.04-arm`, `macos-latest`, …). Nothing
to set up. A fresh machine starts every job, so the action keeps the pinned CLIs (downloaded once per
pinned version) and `limits.json` in the repository's Actions cache. Reviews use your Actions minutes
like any other job.

**Your own** (a Mac, WSL2 Ubuntu, a VPS). The runner user needs `python3` 3.10+ and `gh` 2.48+. Each
host keeps its CLIs, review slots and `limits.json` in `~/.codeturtle`, so `CODETURTLE_MAX_PARALLEL`
and remembered usage limits are per host.

**Codex's sandbox on Linux.** Codex runs every command it makes in a read-only sandbox: Seatbelt on
macOS, bubblewrap on Linux. codeturtle installs the bubblewrap build OpenAI publishes with Codex next
to the pinned CLI (a `bwrap` on PATH is used instead when there is one). bubblewrap needs unprivileged
user namespaces, which Ubuntu 24.04 and later restrict with AppArmor. Before Codex reviews, the health
check starts its sandbox once:

- On a GitHub-hosted runner that fails because of the restriction, codeturtle lifts it for that job's
  machine (`sysctl kernel.apparmor_restrict_unprivileged_userns=0`; the machine is discarded after the
  job).
- On your own runner it changes nothing: Codex is skipped (the next provider reviews) and the PR says
  how to fix it. Allow user namespaces for bubblewrap with an AppArmor profile, or set
  `kernel.apparmor_restrict_unprivileged_userns=0` in `/etc/sysctl.d/`.

Without its sandbox Codex would still answer, but every file it tried to read would fail, so it is
never used that way.

The [security model](security.md#security-model-of-codeturtle-itself) applies to every runner.
