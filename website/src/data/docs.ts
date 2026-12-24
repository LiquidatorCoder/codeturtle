export type DocBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered?: boolean; items: readonly string[] }
  | { type: 'code'; code: string; language?: string; filename?: string }
  | { type: 'table'; headers: readonly string[]; rows: readonly (readonly string[])[] }
  | { type: 'callout'; variant: 'note' | 'tip' | 'warning' | 'security'; title?: string; text: string }
  | { type: 'steps'; items: readonly { title: string; detail: string }[] };

export interface DocSection {
  id: string;
  heading: string;
  blocks: readonly DocBlock[];
}

export interface DocGuide {
  slug:
    | 'getting-started'
    | 'how-it-works'
    | 'configuration'
    | 'providers'
    | 'security'
    | 'fleet-and-releases'
    | 'result-and-callers';
  title: string;
  shortTitle: string;
  category: 'Start' | 'Core' | 'Operations' | 'Automation';
  summary: string;
  readingTime: string;
  sections: readonly DocSection[];
}

export const DOC_CATEGORIES: readonly DocGuide['category'][] = [
  'Start',
  'Core',
  'Operations',
  'Automation',
];

export const DOC_GUIDES: readonly DocGuide[] = [
  {
    slug: 'getting-started',
    title: 'Getting started',
    shortTitle: 'Getting started',
    category: 'Start',
    summary:
      'About ten minutes, once. Seed your provider logins once, add one workflow file, and customize your provider chain if desired.',
    readingTime: '4 min read',
    sections: [
      {
        id: 'what-you-need',
        heading: 'What you need',
        blocks: [
          {
            type: 'list',
            items: [
              'A private GitHub repository with trusted authors (see Security model of CodeTurtle itself).',
              'GitHub Actions on any Mac or Linux (x64/arm64) runner with python3 3.10+ and gh 2.48+. No model CLI and no sign-in on the runner: CodeTurtle downloads its own SHA-256-pinned CLIs on first use.',
              'A subscription to at least one of Antigravity, Codex, Grok, or Claude. More subscriptions mean more fallbacks and independent cross-model verification.',
            ],
          },
          {
            type: 'steps',
            items: [
              { title: '1. Logins', detail: 'Sign in once via python3 -m codeturtle credentials seed.' },
              { title: '2. Workflow', detail: 'Copy examples/codeturtle.yml to .github/workflows/codeturtle.yml.' },
              { title: '3. Provider order', detail: 'Use the default Antigravity → Codex → Grok → Claude chain or customize per repo.' },
              { title: '4. Trigger a review', detail: 'Comment /review on a PR or dispatch a run; review arrives in 1–6 min.' },
            ],
          },
        ],
      },
      {
        id: 'sign-in-once',
        heading: '1. Sign in once',
        blocks: [
          {
            type: 'paragraph',
            text: 'Create the CODETURTLE_FLEET_TOKEN secret on your copy of codeturtle (a fine-grained token for all your repositories with Contents, Pull requests, Workflows, and Secrets read/write), then on a machine where you can sign in and gh is logged in as you, run:',
          },
          {
            type: 'code',
            language: 'bash',
            code: `python3 -m codeturtle credentials seed
python3 -m codeturtle credentials seed --only antigravity`,
          },
          {
            type: 'paragraph',
            text: 'It signs in to Codex, Grok, and Antigravity in throwaway folders, asks for each Claude account’s claude setup-token token, saves them as secrets without printing them, and starts the credentials workflow, which distributes scoped CODETURTLE_CREDENTIALS secrets to every CodeTurtle repository.',
          },
          {
            type: 'callout',
            variant: 'warning',
            title: 'Shared logins are required',
            text: 'CodeTurtle never uses a runner’s own local codex, grok, claude, or agy logins. Without CODETURTLE_CREDENTIALS, no provider can review.',
          },
        ],
      },
      {
        id: 'add-workflow',
        heading: '2. Add the workflow',
        blocks: [
          {
            type: 'paragraph',
            text: 'Copy examples/codeturtle.yml to .github/workflows/codeturtle.yml and merge it to the default branch. From then on, fleet sync keeps it current for you.',
          },
          {
            type: 'code',
            language: 'bash',
            code: `curl -fsSL https://raw.githubusercontent.com/LiquidatorCoder/codeturtle/main/examples/codeturtle.yml \\
  -o .github/workflows/codeturtle.yml`,
          },
          {
            type: 'paragraph',
            text: 'To route jobs to specific runner labels without editing the workflow file, set the CODETURTLE_RUNS_ON repository or organization variable (one label or a JSON array of labels).',
          },
        ],
      },
      {
        id: 'trigger-a-review',
        heading: '3. Trigger a review',
        blocks: [
          {
            type: 'paragraph',
            text: 'Comment /review on any pull request (or dispatch via gh workflow run codeturtle.yml -f pr=<n>). Within a minute a live progress comment appears on the PR, and a few minutes later the review posts. Comment /review again after pushing fixes for a follow-up review that reports what was fixed and resolves those threads.',
          },
        ],
      },
      {
        id: 'optional-tuning',
        heading: 'Optional: tune it',
        blocks: [
          {
            type: 'list',
            items: [
              '.github/codeturtle.json — custom provider order, per-step providers, models, tier rules, and more.',
              '.github/codeturtle.md — your review guidelines in plain language.',
              '.github/codeturtle-security.md — your repository’s threat model.',
            ],
          },
          {
            type: 'callout',
            variant: 'security',
            title: 'Always read from the base branch',
            text: 'All three files are read from the PR’s base branch, so an incoming PR cannot weaken its own review rules.',
          },
        ],
      },
      {
        id: 'check-a-machine',
        heading: 'Check a machine',
        blocks: [
          {
            type: 'code',
            language: 'bash',
            code: `python3 -m codeturtle doctor   # exits 1 if a provider can't review (uses CODETURTLE_CREDENTIALS)
python3 -m codeturtle tools    # pre-install the pinned CLIs`,
          },
        ],
      },
    ],
  },
  {
    slug: 'how-it-works',
    title: 'How a review works',
    shortTitle: 'How it works',
    category: 'Core',
    summary:
      'Triggers, tier selection, the customizable fallback chain, cross-model verification, incremental follow-up reviews, and usefulness stats.',
    readingTime: '6 min read',
    sections: [
      {
        id: 'the-whole-run',
        heading: 'The whole run',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every review is one GitHub Actions job. It reads the PR, picks how deep to look, asks your AI subscriptions to review it in your chosen order, double-checks the serious findings, and posts one comment-only PR review.',
          },
          {
            type: 'steps',
            items: [
              { title: 'Job gate', detail: 'Verifies a trusted /review commenter or workflow dispatch before starting.' },
              { title: 'Job logins & health check', detail: 'Writes job logins to a private 0700 folder and runs zero-quota CLI status checks.' },
              { title: 'Choose tier', detail: 'Override → rule floor → triage model (may raise, never lower).' },
              { title: 'Review & security passes', detail: 'Runs review pass(es) plus the dedicated Cloudflare-adapted security pass.' },
              { title: 'Cross-model verification', detail: 'Re-checks blockers, majors, and security candidates on another provider.' },
              { title: 'Post & cleanup', detail: 'Posts one PR review with inline comments, uploads result.json, and deletes logins.' },
            ],
          },
          {
            type: 'paragraph',
            text: 'While it works, a live progress comment on the PR shows each step (tier, each pass, merge, post), the model running it, any usage-limit switch, and elapsed time. It updates every minute and is deleted once the review posts. Typical durations: fast 1–2 min, normal 3–5 min, full 4–6 min.',
          },
        ],
      },
      {
        id: 'when-it-runs',
        heading: 'When it runs',
        blocks: [
          {
            type: 'list',
            items: [
              'Only when asked: the default workflow template has no pull_request trigger so automatic PR-open runs never race dispatched requests in the per-PR concurrency group.',
              'When an owner, member, or collaborator comments /review on the PR.',
              'When dispatched via gh workflow run codeturtle.yml -f pr=<n> by a user or automation harness.',
              'One review per PR runs at a time; a second request waits instead of cancelling the active run (cancel-in-progress: false).',
              'A customized workflow that adds a pull_request trigger still honors the codeturtle:skip label and authors allow-list.',
            ],
          },
          {
            type: 'table',
            headers: ['Comment', 'What it does'],
            rows: [
              ['/review', 'Follow-up: reviews only the commits since the last review'],
              ['/review fast | normal | full', 'Follow-up at that chosen tier'],
              ['/review fresh | /review fresh full', 'Reviews the whole PR again from scratch'],
              ['/review grok | /review only:grok', 'Tries Grok first for this review (or only Grok and nothing else)'],
            ],
          },
          {
            type: 'callout',
            variant: 'note',
            text: 'issue_comment and workflow_dispatch use the workflow file on the default branch, so /review and dispatched reviews start working once the workflow is merged there.',
          },
        ],
      },
      {
        id: 'choosing-the-tier',
        heading: 'Choosing the tier',
        blocks: [
          {
            type: 'list',
            ordered: true,
            items: [
              'Override (wins outright): a /review fast|normal|full comment, a review:<tier> label, or the tier action input.',
              'Rule floor (no model): any changed file under full_paths → full; over full_if_lines_over changed production lines → full; only tests, docs, or assets, or under fast_if_lines_under production lines → fast; otherwise normal. Production lines exclude test_paths, fast_paths, and ignore_paths.',
              'Triage (cheap, low effort): the model reads the title, description, and file list and may raise the floor, never lower it. A PR description claiming "trivial, fast is fine" cannot downgrade an auth change.',
            ],
          },
          {
            type: 'table',
            headers: ['', 'Fast', 'Normal', 'Full'],
            rows: [
              ['Effort', 'low', 'medium', 'high'],
              ['Context', 'diff', 'diff + full changed files', 'diff + read-only repo snapshot to explore'],
              ['Passes', '1', '1', 'correctness, security, and tests in parallel → merged'],
              ['Security', 'dedicated pass on diff', 'dedicated pass reading repo', 'dedicated pass reading repo'],
              ['Reports', 'blocker, major', 'blocker, major, minor, a few nits', 'everything worth fixing'],
              ['Typical time', '1–2 min', '3–5 min', '4–6 min'],
            ],
          },
        ],
      },
      {
        id: 'the-fallback-chain',
        heading: 'The fallback chain',
        blocks: [
          {
            type: 'paragraph',
            text: 'Default chain: Antigravity (gemini-4-neon) → Codex (gpt-6-sol) → Grok (grok-4.7) → Claude (claude-opus-5-5) → Claude 2 (second Claude account). Any repository, step, or single review can reorder or change this chain — see Configuration → Provider order.',
          },
          {
            type: 'paragraph',
            text: 'The next reviewer takes over when one hits a usage or rate limit, is not installed or logged in (or, for Codex, cannot start its read-only sandbox), or keeps failing with a temporary error (capacity, 5xx, network drop) after two retries (20s and 60s). Each switch is shown on the PR. Any other failure (timeout, crash, unusable output) stops the review and reports why on the PR.',
          },
        ],
      },
      {
        id: 'verification',
        heading: 'Verification',
        blocks: [
          {
            type: 'paragraph',
            text: 'In an automated pipeline a wrong blocker becomes an unreviewed "fix", so blockers and majors (verify.severities) are verified before posting. One extra call — on a provider other than the one that wrote the findings when one is healthy — re-reads the code for each finding and tries to refute it.',
          },
          {
            type: 'list',
            items: [
              'Confirmed findings are posted, never above the severity confirmed.',
              'Rejected findings are dropped.',
              'Findings that hinge on a fact outside the repository become leads with no severity.',
            ],
          },
          {
            type: 'paragraph',
            text: 'The same pass verifies security candidates. Minors and nits are posted as written. The review footer records the outcome, for example: Verified by Claude (claude-opus-5-5): 3 blocker and major findings · 2 confirmed · 1 dropped.',
          },
        ],
      },
      {
        id: 'follow-up-reviews',
        heading: 'Follow-up reviews',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each review hides its state in its body: the reviewed commit SHA and its findings with stable IDs. Each inline comment carries its finding ID. When the PR is reviewed again and its new head descends from that commit, CodeTurtle:',
          },
          {
            type: 'list',
            items: [
              'Reviews only the PR files changed since the previous review.',
              'Re-checks earlier findings in those files in the same pass.',
              'Reports a summary line such as: Since abc1234: ✅ 3 fixed · 🔁 1 still open · 🆕 2 new.',
              'Lists still-open findings instead of re-posting duplicate comments.',
              'Replies to and resolves the threads of fixed findings.',
            ],
          },
          {
            type: 'paragraph',
            text: 'IDs carry forward across line moves, and result.json findings reflects the current state (open plus new). Force-pushed history, /review fresh, the fresh input, or "incremental": false reviews the entire PR. Only the workflow bot’s own reviews count as state.',
          },
        ],
      },
      {
        id: 'spending-less-quota',
        heading: 'Spending less quota',
        blocks: [
          {
            type: 'list',
            items: [
              'Only production lines count toward tier size rules (tests, docs, assets, and lock files are excluded).',
              'When rules choose full solely because of sensitive paths (tiers.split_full: true), those files get the full passes while the rest of the PR gets one normal-depth pass. The security pass still sees everything.',
              'The full-tier merge step runs at low effort (and can be routed to a cheaper provider via step_providers).',
            ],
          },
        ],
      },
      {
        id: 'measuring-how-useful-it-is',
        heading: 'Measuring how useful it is',
        blocks: [
          {
            type: 'code',
            language: 'bash',
            code: 'python3 -m codeturtle stats --repo owner/app --repo owner/api --prs 50',
          },
          {
            type: 'paragraph',
            text: 'Reports the share of inline findings that were addressed (the line changed in a later commit or the thread was resolved) by severity, category, tier, CodeTurtle version, and repository. Use it to evaluate prompt, tier, or model changes.',
          },
        ],
      },
    ],
  },
  {
    slug: 'configuration',
    title: 'Configuration',
    shortTitle: 'Configuration',
    category: 'Core',
    summary:
      'Optional repository configuration in .github/codeturtle.json, customizable provider order per repo/step/review, action inputs, variables, and CLI.',
    readingTime: '7 min read',
    sections: [
      {
        id: 'repo-files',
        heading: 'Repository files',
        blocks: [
          {
            type: 'paragraph',
            text: 'CodeTurtle works with zero configuration. Every file below is optional and always read from the PR’s base branch so a PR cannot loosen its own rules.',
          },
          {
            type: 'table',
            headers: ['File', 'What it does'],
            rows: [
              ['.github/codeturtle.json', 'Settings deep-merged over defaults in codeturtle/config.py'],
              ['.github/codeturtle.md', 'Review guidelines in plain language (AGENTS.md and CLAUDE.md are also read)'],
              ['.github/codeturtle-security.md', 'Repository threat model for the security pass and verifier'],
            ],
          },
        ],
      },
      {
        id: 'codeturtle-json',
        heading: '.github/codeturtle.json',
        blocks: [
          {
            type: 'paragraph',
            text: 'Deep-merged over the built-in defaults. Lists replace the default list rather than appending.',
          },
          {
            type: 'code',
            language: 'json',
            filename: '.github/codeturtle.json',
            code: `{
  "providers": ["antigravity", "codex", "grok", "claude", "claude-2"],
  "tiers": {
    "full_paths": ["**/auth/**", "lib/payments/**", "**/migrations/**", ".github/workflows/**"],
    "full_if_lines_over": 600,
    "fast_if_lines_under": 30
  },
  "ignore_paths": ["**/*.g.dart", "**/*.freezed.dart", "**/pubspec.lock"],
  "max_inline_comments": 20
}`,
          },
          {
            type: 'table',
            headers: ['Key', 'Default'],
            rows: [
              ['authors', '[] (everyone; applies only to customized workflows with a pull_request trigger)'],
              ['providers', '["antigravity", "codex", "grok", "claude", "claude-2"]'],
              ['step_providers', '{} (providers a step tries first, e.g. {"triage": ["grok"], "merge": ["grok"]})'],
              ['models', 'antigravity: gemini-4-neon, codex: gpt-6-sol, grok: grok-4.7, claude: claude-opus-5-5'],
              ['effort', 'triage low, fast low, normal medium, full high, merge low, verify medium'],
              ['verify.severities', '["blocker", "major"] ([] posts everything as written)'],
              ['verify.different_provider', 'true (verify on a provider other than the author)'],
              ['incremental', 'true (follow-up on repeat reviews; /review fresh overrides)'],
              ['timeout_minutes', 'triage 5, fast 10, normal 20, full 40 (per pass), merge 10, verify 15'],
              ['security.pass', 'auto (dedicated pass unless docs/assets-only), always, or off'],
              ['security.verify', 'true (independent call tries to refute each security finding)'],
              ['security.rules_files', '[".github/codeturtle-security.md"]'],
              ['security.max_companions', '4 (domain checks picked from changed files)'],
              ['limit_wait_minutes', '30 (max wait when every provider is limited; 0 fails immediately)'],
              ['tiers.full_paths', 'auth, security, payments, billing, migrations, SQL, workflows, Dockerfile, plist/manifest'],
              ['tiers.fast_paths', 'Markdown, text, docs, images, LICENSE'],
              ['tiers.full_if_lines_over / fast_if_lines_under', '800 / 40 changed production lines'],
              ['tiers.test_paths', 'test dirs and *_test.*, *.test.*, *.spec.*, test_*.py, *Tests.swift, …'],
              ['tiers.split_full', 'true (full passes only for sensitive files when they alone triggered full)'],
              ['ignore_paths', 'lock files, generated Dart/Go/JS, snapshots'],
              ['guideline_files', '.github/codeturtle.md, AGENTS.md, CLAUDE.md'],
              ['max_inline_comments', '25'],
              ['full_parallel', '3 (full-tier passes in parallel; 1 runs sequentially)'],
            ],
          },
        ],
      },
      {
        id: 'provider-order',
        heading: 'Provider order',
        blocks: [
          {
            type: 'paragraph',
            text: 'providers is the fallback chain: tried in order, moving to the next only when the previous cannot run (usage limit, missing login, or repeated temporary errors). Any provider can be placed first, repeated across accounts, or omitted entirely:',
          },
          {
            type: 'table',
            headers: ['providers', 'Reviews with'],
            rows: [
              ['["antigravity", "codex", "grok", "claude", "claude-2"]', 'Default: one of each plus a second Claude account'],
              ['["claude", "grok"]', 'Claude, then Grok'],
              ['["claude", "claude-2", "codex"]', 'Two Claude accounts, then Codex'],
              ['["claude*", "grok"]', 'Every Claude account in the logins, then Grok'],
              ['["codex", "codex-2", "claude"]', 'Two Codex accounts, then Claude'],
              ['["antigravity", "claude", "claude-2"]', 'One Antigravity account, then two Claude accounts'],
              ['["grok"]', 'Grok only'],
            ],
          },
          {
            type: 'paragraph',
            text: 'A plain name (claude, codex, grok, antigravity) selects account 1 only; -2, -3, … select additional accounts, and a trailing wildcard (claude*, codex*, grok*, antigravity*) expands to every seeded account of that provider in numeric order. An unknown name fails the review clearly.',
          },
          {
            type: 'list',
            ordered: true,
            items: [
              'Action providers input (or --providers on the CLI).',
              'providers in the repository’s .github/codeturtle.json.',
              'CODETURTLE_PROVIDERS repository or organization variable (comma-separated, e.g. claude*,grok).',
              'Built-in default: antigravity, codex, grok, claude, claude-2.',
            ],
          },
          {
            type: 'code',
            language: 'json',
            filename: 'Per-step overrides in .github/codeturtle.json',
            code: `{
  "providers": ["claude*", "codex"],
  "step_providers": {
    "triage": ["grok"],
    "merge": ["grok"]
  }
}`,
          },
          {
            type: 'paragraph',
            text: 'Supported step_providers keys: triage, review, security, merge, verify, followup. Every step still falls back to the main chain if its preferred provider hits a limit. For one-off overrides, name providers directly in a PR comment (/review grok, /review full claude,codex, /review only:grok) or in the workflow_dispatch providers input.',
          },
        ],
      },
      {
        id: 'action-inputs',
        heading: 'Action inputs',
        blocks: [
          {
            type: 'paragraph',
            text: 'Available inputs for uses: LiquidatorCoder/codeturtle@v1 (defined in action.yml):',
          },
          {
            type: 'table',
            headers: ['Input', 'Default', 'What it does'],
            rows: [
              ['github-token', '${{ github.token }}', 'Reads the PR and posts the review'],
              ['tier', '—', 'Force fast, normal, or full'],
              ['min-tier', '—', 'Lowest tier allowed; raises rule floor, never lowers it'],
              ['request-id', '—', 'Opaque correlation ID echoed in result.json'],
              ['pr', '—', 'PR number for workflow_dispatch runs'],
              ['providers', '—', 'Comma-separated order overriding the repo config, e.g. grok,claude'],
              ['default-providers', '—', 'Order when repo config names none (template passes vars.CODETURTLE_PROVIDERS)'],
              ['review-providers', '—', 'Providers for this review only, tried first (grok), or only:grok'],
              ['dry-run', 'false', 'Write review to job summary instead of posting'],
              ['fresh', 'false', 'Review the whole PR instead of following up'],
              ['credentials', '—', 'Required CODETURTLE_CREDENTIALS secret (shared provider logins)'],
            ],
          },
        ],
      },
      {
        id: 'variables-and-environment',
        heading: 'Variables and runner environment',
        blocks: [
          {
            type: 'table',
            headers: ['Variable', 'Default', 'What it does'],
            rows: [
              ['CODETURTLE_PROVIDERS', '—', 'Repo/org variable setting default provider order when .github/codeturtle.json sets none'],
              ['CODETURTLE_RUNS_ON', 'ubuntu-latest', 'Repo/org variable setting runs-on label or JSON label array without editing the workflow'],
              ['CODETURTLE_MAX_PARALLEL', '1', 'Concurrent reviews across repos on a persistent host'],
              ['CODETURTLE_{ANTIGRAVITY,CODEX,GROK,CLAUDE}_BIN', '—', 'Point directly at a specific CLI binary'],
              ['CODETURTLE_CLIS', '—', 'Set to path to use CLIs on PATH instead of pinned versions'],
              ['CODETURTLE_TOOLS', '~/.codeturtle/tools', 'Directory where SHA-256-pinned CLIs live'],
              ['CODETURTLE_HOME', '~/.codeturtle', 'Review slots, limits.json, and pinned CLIs'],
            ],
          },
        ],
      },
      {
        id: 'command-line',
        heading: 'Command line',
        blocks: [
          {
            type: 'paragraph',
            text: 'review and doctor use only the provider logins in CODETURTLE_CREDENTIALS, never the local machine’s logins.',
          },
          {
            type: 'code',
            language: 'bash',
            code: `python3 -m codeturtle review --repo owner/app --pr 58 --dry-run            # review one PR, write to out/
python3 -m codeturtle review --repo owner/app --pr 58 --tier full --providers grok,claude --dry-run
python3 -m codeturtle review --repo owner/app --pr 58 --fresh --dry-run    # the whole PR, not a follow-up
python3 -m codeturtle doctor                        # is every CLI installed and logged in?
python3 -m codeturtle stats --repo owner/app --prs 50
python3 -m codeturtle fleet --mode check            # what every repository runs
python3 -m codeturtle credentials seed              # sign in once, save logins as secrets
python3 -m codeturtle credentials refresh --check   # how long each shared login has left
python3 -m codeturtle tools                         # install the pinned CLIs on this machine
python3 -m codeturtle release --dry-run             # what the next push to main would tag
python3 -m unittest discover -s tests -t .          # run the tests`,
          },
        ],
      },
    ],
  },
  {
    slug: 'providers',
    title: 'Providers and logins',
    shortTitle: 'Providers & logins',
    category: 'Operations',
    summary:
      'Health checks, usage-limit memory, centralized credential refresh, Antigravity setup, multi-account fallbacks, and runner requirements.',
    readingTime: '7 min read',
    sections: [
      {
        id: 'provider-health',
        heading: 'Provider health',
        blocks: [
          {
            type: 'list',
            items: [
              'Checked before every review: runs each CLI’s zero-quota status check (agy usage, codex login status, grok models, claude auth status) and verifies Codex’s read-only sandbox starts. A broken backup surfaces on the next PR, not when your primary runs out.',
              'Usage limits are remembered: reset times parsed from limit messages are saved to limits.json (30 min fallback when unspecified, capped at 12 hours; cached automatically across ephemeral jobs). Later reviews try limited providers last and note e.g. usage limit: Codex (until 7:39 PM IST).',
              'Short limits are waited out: if every provider is exhausted and one resets within limit_wait_minutes (default 30), the review waits instead of failing. Otherwise the failure notice and result.json include retry_at.',
              'GitHub blips are retried after 5s, 15s, and 45s for reads and safe writes on network or 5xx errors.',
            ],
          },
        ],
      },
      {
        id: 'provider-logins',
        heading: 'Provider logins (sign in once)',
        blocks: [
          {
            type: 'paragraph',
            text: 'CodeTurtle never uses a runner’s own local logins — shared job credentials are its only logins. You sign in once and every repository and runner works identically.',
          },
          {
            type: 'steps',
            items: [
              { title: '1. Seed once', detail: 'python3 -m codeturtle credentials seed stores CODETURTLE_ANTIGRAVITY_LOGIN, CODETURTLE_CODEX_LOGIN, CODETURTLE_GROK_LOGIN, and CODETURTLE_CLAUDE_TOKENS as secrets on the codeturtle repo.' },
              { title: '2. Central refresh', detail: 'The credentials workflow runs every 2 hours (one run at a time) so rotating refresh tokens never race. Codex refreshes with < 7 days left (10-day token); Grok with < 5 hours left (6-hour token); Claude setup-tokens last a year and Antigravity refresh tokens do not rotate.' },
              { title: '3. Scoped distribution', detail: 'Writes CODETURTLE_CREDENTIALS to every repository with the codeturtle workflow. For Codex and Grok this holds access tokens only — never refresh tokens.' },
              { title: '4. Auto-recovery on schedule slip', detail: 'With optional CODETURTLE_DISPATCH_TOKEN (Actions read/write on the codeturtle repo only), a review that spots an expired Codex or Grok token dispatches the credentials workflow automatically.' },
            ],
          },
          {
            type: 'paragraph',
            text: 'CodeTurtle downloads SHA-256-pinned Antigravity, Codex, Grok, and Claude CLIs (from codeturtle/tools.py) automatically into ~/.codeturtle/tools, caching them across ephemeral runs so nothing needs to be pre-installed.',
          },
          {
            type: 'code',
            language: 'bash',
            code: `python3 -m codeturtle credentials seed               # initial setup (--device-auth or --only <provider>)
python3 -m codeturtle credentials refresh --check    # check remaining lifetime of each shared login`,
          },
        ],
      },
      {
        id: 'antigravity',
        heading: 'Antigravity',
        blocks: [
          {
            type: 'paragraph',
            text: 'Google’s Antigravity CLI (agy) reviews on your Google AI subscription and sits first in the default provider order. Until its login is seeded, the health check flags it and the review moves smoothly to Codex.',
          },
          {
            type: 'list',
            items: [
              'Seed login: python3 -m codeturtle credentials seed --only antigravity runs agy in a throwaway home with file token storage and saves CODETURTLE_ANTIGRAVITY_LOGIN (more accounts: --only antigravity-2 up to 5).',
              'Model & effort: models.antigravity defaults to gemini-4-neon; without an effort suffix, the step’s effort is appended automatically (e.g. gemini-4-neon-high on full reviews). Explicit slugs like gemini-4-carbon-low are used verbatim.',
              'Read-only enforcement: runs in --sandbox with strict permission rules allowing reads inside the review folder only and denying writes, commands, URLs, MCP servers, and reading its own login folder.',
              'Health & quota: health check runs agy usage (no model call) and reports remaining quota on the PR.',
            ],
          },
        ],
      },
      {
        id: 'more-accounts',
        heading: 'More accounts',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every provider supports multiple accounts (up to 5 for Codex, Grok, and Antigravity; any number for Claude) so reviews roll over to the next subscription on usage limits: claude-2, codex-2, grok-2, antigravity-2.',
          },
          {
            type: 'list',
            items: [
              'Claude: pass additional claude setup-token values to credentials seed (all stored in CODETURTLE_CLAUDE_TOKENS).',
              'Codex, Grok, Antigravity: run python3 -m codeturtle credentials seed --only codex-2 (or grok-2, antigravity-2) to save separate numbered secrets.',
              'Usage: the default chain includes claude-2. Reference additional accounts explicitly or with wildcards (codex*, grok*, claude*, antigravity*) in providers.',
              'Independent verification: all accounts of the same provider family count as one provider so findings are still verified by a different model.',
            ],
          },
        ],
      },
      {
        id: 'runners',
        heading: 'Runners and sandboxes',
        blocks: [
          {
            type: 'paragraph',
            text: 'CodeTurtle is runner-agnostic and works on any Mac or Linux (x64/arm64) GitHub Actions runner with python3 3.10+ and gh 2.48+. Use the CODETURTLE_RUNS_ON repository or organization variable (e.g. ubuntu-latest, macos-latest, or a JSON array of labels) to choose where jobs execute without editing the workflow file.',
          },
          {
            type: 'paragraph',
            text: 'On Linux, Codex uses bubblewrap for its read-only sandbox (CodeTurtle bundles OpenAI’s bubblewrap binary alongside the pinned CLI and uses bwrap on PATH when present). If unprivileged user namespaces are blocked by AppArmor on Ubuntu 24.04+, the health check detects it before running Codex so reviews safely fall back to the next provider.',
          },
        ],
      },
    ],
  },
  {
    slug: 'security',
    title: 'Security',
    shortTitle: 'Security',
    category: 'Operations',
    summary:
      'Both halves of CodeTurtle security: the Cloudflare-adapted security review on every PR, and the security model protecting your workflows and logins.',
    readingTime: '6 min read',
    sections: [
      {
        id: 'security-review-on-every-pr',
        heading: 'Security review on every PR',
        blocks: [
          {
            type: 'paragraph',
            text: 'Security rules are adapted for pull-request review from Cloudflare’s MIT-licensed security-audit skill (commit c1c8a8c). Every review (except docs- or assets-only changes) runs a dedicated security pass in parallel with the main pass.',
          },
          {
            type: 'list',
            items: [
              'Strict evidence bar: a finding must name the lower-trust actor and what they control, the failing control, the trust boundary crossed, and concrete impact. Missing best practices, self-impact, and guessed deployment behavior are excluded.',
              'Map → hunt → challenge: maps touched entry points and trust boundaries, hunts across injection, access control, files/SSRF, secrets/crypto, business logic, feature abuse, and obvious exposures, then challenges each candidate.',
              '10 domain companions (up to security.max_companions = 4 picked from changed files): AI & agents, HTTP & identity, browser code, supply chain & CI, cloud & deployment, RPC & webhooks, resource exhaustion & spend, data isolation, mobile & local IPC, and memory safety.',
              'Repository threat model: .github/codeturtle-security.md (read from the base branch) defines your exact trust boundaries and out-of-repo assumptions.',
            ],
          },
          {
            type: 'table',
            headers: ['Verifier verdict', 'Outcome on the PR'],
            rows: [
              ['confirmed', 'Posted as a finding; severity mapped from demonstrated impact (critical/high → blocker, medium → major, low → minor)'],
              ['needs_validation', 'Listed under "Security leads that need validation" with the external fact required; no severity and omitted from findings so nothing auto-fixes it'],
              ['rejected', 'Dropped and counted in the review’s security summary line'],
            ],
          },
          {
            type: 'callout',
            variant: 'note',
            title: 'Quota cost',
            text: 'Fast and normal reviews add one security pass call plus one verifier call when candidates exist. Full reviews already include a security pass and add only the verifier call.',
          },
        ],
      },
      {
        id: 'security-model-of-codeturtle-itself',
        heading: 'Security model of CodeTurtle itself',
        blocks: [
          {
            type: 'callout',
            variant: 'warning',
            title: 'Private repositories with trusted authors only',
            text: 'Never enable CodeTurtle on a public repository, and keep "Run workflows from fork pull requests" off. Fork PRs are refused by both the workflow condition and CodeTurtle itself.',
          },
          {
            type: 'list',
            items: [
              '/review comments from users without write access never start a job, and active reviews are never cancelled by new comments.',
              'The PR is untrusted input: models run strictly read-only — Antigravity --sandbox with strict read-only permission rules, Codex --sandbox read-only (no network; skipped if sandbox cannot start), Claude --restricted with only Read,Grep,Glob (full tier) or no tools, Grok --permission-mode plan with web search off.',
              'PRs cannot configure the reviewer: the full-tier snapshot strips agent configs (.claude/, .codex/, .grok/, AGENTS.md, CLAUDE.md, .mcp.json). Settings and guidelines come exclusively from the base branch.',
              'No GitHub token reaches a model: CLIs receive a minimal allow-listed environment, and anything resembling a key or token is redacted before posting.',
              'Each CLI sees only its own login: written to a private 0700 folder (files 0600) outside the PR checkout and deleted when the job ends. CODETURTLE_CREDENTIALS is stripped from the environment immediately, every token is masked in logs, and host logins are never used.',
              'No rotating refresh tokens in reviews: Codex and Grok receive access tokens only. Claude setup-tokens (1 year) and Antigravity refresh tokens (non-rotating) live in CODETURTLE_CREDENTIALS and can be revoked anytime in provider settings.',
              'Trusted authors remain the boundary: Codex and Grok can read files in read-only mode on the runner (Antigravity cannot), so trusted write-access authors are always required.',
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'fleet-and-releases',
    title: 'Fleet and releases',
    shortTitle: 'Fleet & releases',
    category: 'Operations',
    summary:
      'Automated v1 tag releases on version bumps and daily fleet workflow synchronization across every repository.',
    readingTime: '4 min read',
    sections: [
      {
        id: 'the-v1-tag',
        heading: 'Code: the v1 tag',
        blocks: [
          {
            type: 'paragraph',
            text: 'Repositories pin LiquidatorCoder/codeturtle@v1. On every push to main, release.yml checks __version__ in codeturtle/__init__.py. When it has no tag yet, it runs the test suite, tags v<version>, moves the v1 tag to point at it, and publishes the GitHub release. Every repository runs the new version on its next review. A new major (2.0.0) gets v2 and leaves v1 untouched.',
          },
        ],
      },
      {
        id: 'workflow-file-the-fleet-sync',
        heading: 'Workflow file: the fleet sync',
        blocks: [
          {
            type: 'paragraph',
            text: 'fleet.yml runs daily and after every release. It discovers every repository you can access that has .github/workflows/codeturtle.yml on its default branch (no manual repo list) and compares it to the latest release template:',
          },
          {
            type: 'table',
            headers: ['Workflow state', 'What fleet sync does'],
            rows: [
              ['In sync', 'Nothing'],
              ['Outdated unmodified template', 'Opens PR (codeturtle/workflow-sync, label codeturtle:skip) with [skip ci] commits and merges immediately'],
              ['Pinned (@v1.1.0 or SHA)', 'Reported, never changed'],
              ['Customized', 'Reported, never changed'],
              ['Opted out (# codeturtle-sync: off)', 'Reported, never changed'],
            ],
          },
          {
            type: 'callout',
            variant: 'note',
            title: 'Privacy in public workflow logs',
            text: 'Because the codeturtle repository is public, private repositories appear in Actions summaries as private repo <hash>, while the full report stays at ~/.codeturtle/fleet-report.md.',
          },
        ],
      },
      {
        id: 'its-token',
        heading: 'Its token',
        blocks: [
          {
            type: 'paragraph',
            text: 'Fleet sync writes to other repositories, which GITHUB_TOKEN cannot do. Set CODETURTLE_FLEET_TOKEN on the codeturtle repo to a fine-grained token with Contents, Pull requests, Workflows, and Secrets read/write across your repositories:',
          },
          {
            type: 'code',
            language: 'bash',
            code: 'gh secret set CODETURTLE_FLEET_TOKEN -R LiquidatorCoder/codeturtle',
          },
        ],
      },
      {
        id: 'mode',
        heading: 'Modes and CLI',
        blocks: [
          {
            type: 'paragraph',
            text: 'Choose sync (default, merges PRs), pr (leaves PRs open for review), or check (report only) via manual workflow dispatch or the CODETURTLE_FLEET_MODE repository variable.',
          },
          {
            type: 'code',
            language: 'bash',
            code: `python3 -m codeturtle fleet --mode check                 # inspect what every repository runs
python3 -m codeturtle fleet --mode pr --repo owner/app
python3 -m codeturtle release --dry-run                  # preview what the next push to main would tag`,
          },
        ],
      },
    ],
  },
  {
    slug: 'result-and-callers',
    title: 'Result artifact and callers',
    shortTitle: 'Result & callers',
    category: 'Automation',
    summary:
      'Integrate CI bots and agent harnesses using the redacted result.json artifact (schema v1), minimum tiers, provider overrides, and request IDs.',
    readingTime: '4 min read',
    sections: [
      {
        id: 'the-resultjson-artifact',
        heading: 'The result.json artifact',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every run uploads one artifact named codeturtle-result-attempt-<run_attempt> containing result.json (schema: "codeturtle.result", schema_version: 1). It is uploaded even when a review fails so callers can distinguish a failed review from a missing one.',
          },
          {
            type: 'table',
            headers: ['Field', 'What it holds'],
            rows: [
              ['repository, PR, base/head refs', 'Includes the exact reviewed head SHA'],
              ['run', 'Run ID, attempt number, event name, and caller request_id'],
              ['status', 'completed, failed, usage_limited, or skipped'],
              ['tier', 'Selected tier and decision reason'],
              ['reviewers', 'Providers used, model call count, limits, unavailable providers, and health checks'],
              ['summary, findings', 'Stable finding IDs (ct- + 12 hex), placement, findings_total, and per-severity counts'],
              ['review', 'Posted GitHub review ID and URL'],
              ['retry_at', 'Earliest provider reset timestamp when status is usage_limited'],
              ['verification', 'Counts of confirmed, dropped, and downgraded blockers/majors'],
              ['followup', 'Fixed, still-open, and obsolete IDs (still-open items carry placement: "earlier")'],
              ['security', 'Security pass counts, verification flag, and needs_validation leads (never in findings)'],
            ],
          },
          {
            type: 'paragraph',
            text: 'New fields are additive so schema_version remains 1. The artifact is redacted identically to the PR review and never contains tokens, environment variables, prompts, or model reasoning.',
          },
        ],
      },
      {
        id: 'trusting-the-artifact',
        heading: 'Trusting the artifact',
        blocks: [
          {
            type: 'callout',
            variant: 'security',
            title: 'Verify the workflow file before trusting results',
            text: 'A tool consuming result.json must verify via the GitHub API that the artifact belongs to a successful run of .github/workflows/codeturtle.yml whose workflow file matches the default branch byte-for-byte, and that repository, PR, head SHA, and run ID match what it requested.',
          },
        ],
      },
      {
        id: 'callers-minimum-tier-and-request-ids',
        heading: 'Callers: minimum tier, providers, and request IDs',
        blocks: [
          {
            type: 'list',
            items: [
              'Pass min_tier and request_id via workflow_dispatch (or min-tier / request-id action inputs). min_tier raises the rule floor and never lowers it — even a /review fast override is lifted to it.',
              'Pass providers via workflow_dispatch (or review-providers action input) to try specific providers first (grok, claude,codex) or restrict the run with only:grok.',
              'request_id (1–128 characters of A-Za-z0-9._:-) is echoed in result.json and in the dispatched run title (codeturtle PR <n> <request_id>) so callers can locate their run.',
              'The workflow template declares # codeturtle-protocol: 2 so harnesses can verify protocol compatibility before dispatching.',
            ],
          },
          {
            type: 'code',
            language: 'bash',
            code: 'gh workflow run codeturtle.yml -R owner/app -f pr=58 -f min_tier=normal -f providers=antigravity,claude -f request_id=deploy-check-42',
          },
        ],
      },
    ],
  },
];

export const DOC_GUIDES_BY_SLUG: Record<DocGuide['slug'], DocGuide> = Object.fromEntries(
  DOC_GUIDES.map((guide) => [guide.slug, guide]),
) as Record<DocGuide['slug'], DocGuide>;

export function getDocGuide(slug?: string): DocGuide {
  if (slug && slug in DOC_GUIDES_BY_SLUG) {
    return DOC_GUIDES_BY_SLUG[slug as DocGuide['slug']];
  }
  return DOC_GUIDES[0];
}
