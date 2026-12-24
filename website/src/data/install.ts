export interface PrerequisiteGroup {
  platform: 'macos' | 'linux';
  label: string;
  requirements: readonly string[];
  installHint?: string;
}

export interface InstallStep {
  step: number;
  id: string;
  title: string;
  summary: string;
  detail: string;
  command?: string;
  filename?: string;
  language?: string;
  note?: string;
}

export interface OptionalConfigFile {
  path: string;
  purpose: string;
  snippet: string;
  language: string;
}

export const INSTALL_PREREQUISITES: readonly PrerequisiteGroup[] = [
  {
    platform: 'linux',
    label: 'Linux (x64 / arm64)',
    requirements: [
      'A private GitHub repository with trusted authors',
      'GitHub Actions enabled with python3 3.10+ and gh 2.48+',
      'At least one Antigravity, Codex, Grok, or Claude subscription (more = more fallbacks)',
      'No model CLI or host sign-in required — SHA-256-pinned CLIs and Codex bubblewrap download automatically',
    ],
  },
  {
    platform: 'macos',
    label: 'macOS (Apple Silicon / Intel)',
    requirements: [
      'A private GitHub repository with trusted authors',
      'GitHub Actions enabled with python3 3.10+ and gh 2.48+',
      'At least one Antigravity, Codex, Grok, or Claude subscription (more = more fallbacks)',
      'No model CLI or host sign-in required — SHA-256-pinned CLIs download automatically (Codex uses Seatbelt)',
    ],
  },
];

export const WORKFLOW_YAML = `# Copy to .github/workflows/codeturtle.yml in any repository.
# Set the CODETURTLE_RUNS_ON repo/org variable to target specific runner labels without editing this file.
# codeturtle-protocol: 2
name: codeturtle
# Dispatched runs carry the caller's request id in their title so a caller can find the run it started.
run-name: \${{ github.event_name == 'workflow_dispatch' && format('codeturtle PR {0} {1}', inputs.pr, inputs.request_id) || 'codeturtle' }}

on:
  issue_comment:
    types: [created]
  workflow_dispatch:
    inputs:
      pr:
        description: PR number
        required: true
      tier:
        description: fast, normal or full (empty = choose automatically)
        required: false
      min_tier:
        description: lowest tier allowed (raises the automatic choice, never lowers it)
        required: false
      request_id:
        description: caller's correlation id, echoed in the result artifact
        required: false
      fresh:
        description: review the whole PR instead of following up on the last review (true/false)
        required: false
      providers:
        description: providers for this review, tried first (grok, claude,codex), or only:grok for nothing else
        required: false

permissions:
  contents: read
  pull-requests: write
  issues: write # 👀 reaction on /review comments and failure notices

jobs:
  review:
    if: >-
      (github.event_name == 'issue_comment' && github.event.issue.pull_request &&
        startsWith(github.event.comment.body, '/review') &&
        contains(fromJSON('["OWNER","MEMBER","COLLABORATOR"]'), github.event.comment.author_association)) ||
      github.event_name == 'workflow_dispatch'
    runs-on: \${{ startsWith(vars.CODETURTLE_RUNS_ON, '[') && fromJSON(vars.CODETURTLE_RUNS_ON) || vars.CODETURTLE_RUNS_ON || 'ubuntu-latest' }}
    timeout-minutes: 120
    concurrency:
      group: codeturtle-\${{ github.event.issue.number || github.event.inputs.pr }}
      cancel-in-progress: false
    steps:
      - uses: LiquidatorCoder/codeturtle@v1
        with:
          credentials: \${{ secrets.CODETURTLE_CREDENTIALS }}
          default-providers: \${{ vars.CODETURTLE_PROVIDERS }}`;

export const QUICK_START_SNIPPET = `# 1. Sign in to Antigravity, Codex, Grok and Claude once; every repo gets scoped tokens
python3 -m codeturtle credentials seed

# 2. Add the workflow to the repo
curl -fsSL https://raw.githubusercontent.com/LiquidatorCoder/codeturtle/main/examples/codeturtle.yml \\
  -o .github/workflows/codeturtle.yml

# 3. Optional: set a custom default provider order for a repo or org
gh variable set CODETURTLE_PROVIDERS --body 'antigravity,codex,grok,claude,claude-2' -R owner/repo`;

export const INSTALL_STEPS: readonly InstallStep[] = [
  {
    step: 1,
    id: 'credentials',
    title: 'Seed provider logins once',
    summary: 'Authenticate your AI subscriptions once; distribute scoped tokens to every repository.',
    detail:
      'Create CODETURTLE_FLEET_TOKEN (fine-grained token with Contents, Pull requests, Workflows, and Secrets read/write) on your copy of codeturtle, then run credentials seed on a machine where gh is logged in.',
    command: `gh secret set CODETURTLE_FLEET_TOKEN -R LiquidatorCoder/codeturtle
python3 -m codeturtle credentials seed
python3 -m codeturtle credentials seed --only antigravity`,
    language: 'bash',
    note: 'Required: CodeTurtle never uses a runner’s own local logins. Add --device-auth for headless sign-in, or --only codex-2 / --only grok-2 to add backup accounts.',
  },
  {
    step: 2,
    id: 'workflow',
    title: 'Add the GitHub Actions workflow',
    summary: 'Copy examples/codeturtle.yml to .github/workflows/codeturtle.yml and merge to default branch.',
    detail:
      'Once merged to the default branch, /review comments and workflow_dispatch runs activate immediately — and fleet sync keeps the template up to date automatically.',
    command: WORKFLOW_YAML,
    filename: '.github/workflows/codeturtle.yml',
    language: 'yaml',
  },
  {
    step: 3,
    id: 'provider-order',
    title: 'Customize your provider chain (optional)',
    summary: 'Default order is Antigravity → Codex → Grok → Claude → Claude 2. Reorder per repo, org, or step.',
    detail:
      'Leave it as the default, set CODETURTLE_PROVIDERS for an entire org/repo, or commit .github/codeturtle.json to customize the exact chain and per-step overrides.',
    command: `gh variable set CODETURTLE_PROVIDERS --body 'antigravity,codex,grok,claude,claude-2' -R owner/repo`,
    language: 'bash',
    note: 'Use wildcards like claude*, codex*, grok*, or antigravity* to automatically include every seeded account of a provider.',
  },
  {
    step: 4,
    id: 'verify',
    title: 'Trigger a review or run a local check',
    summary: 'Comment /review on any PR, dispatch a run, or verify your setup from the CLI.',
    detail:
      'Comment /review (or /review grok, /review full) on a pull request. A live progress comment appears within a minute, followed by the full review in 1–6 minutes depending on tier.',
    command: `python3 -m codeturtle credentials refresh --check
python3 -m codeturtle tools
gh workflow run codeturtle.yml -R owner/app -f pr=58`,
    language: 'bash',
    note: 'Use python3 -m codeturtle review --repo owner/app --pr 58 --dry-run (with CODETURTLE_CREDENTIALS set) to preview a review in out/ without posting.',
  },
];

export const OPTIONAL_CONFIG_FILES: readonly OptionalConfigFile[] = [
  {
    path: '.github/codeturtle.json',
    purpose: 'Customize provider order, per-step providers, models, tier thresholds, or ignored paths (read from base branch).',
    language: 'json',
    snippet: `{
  "providers": ["antigravity", "codex", "grok", "claude", "claude-2"],
  "step_providers": {
    "triage": ["grok"],
    "merge": ["grok"]
  },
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
    path: '.github/codeturtle-security.md',
    purpose: 'Define your repository’s trust boundaries and external assumptions for the security pass and verifier.',
    language: 'markdown',
    snippet: `## Who can do what
- Signed-in users: their own projects. A project belongs to one workspace.
- Internal services: only the billing worker may call /internal/*.

## Boundaries that must hold
- Every query on projects, files, and invites filters by session workspace_id.
- Stripe webhooks are verified with the raw body in src/webhooks/stripe.ts.`,
  },
  {
    path: '.github/codeturtle.md',
    purpose: 'Plain-language repository review guidelines (AGENTS.md and CLAUDE.md from the base branch are also read automatically).',
    language: 'markdown',
    snippet: `- Prefer explicit error returns over silent fallbacks in payment code.
- Database migrations must be backward-compatible with the previous release.`,
  },
];
