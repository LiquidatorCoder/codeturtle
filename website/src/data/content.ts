export const SITE_META = {
  name: 'CodeTurtle',
  version: '1.10.0',
  resultSchemaVersion: 1,
  repoUrl: 'https://github.com/LiquidatorCoder/codeturtle',
  actionRef: 'LiquidatorCoder/codeturtle@v1',
  releaseUrl: 'https://github.com/LiquidatorCoder/codeturtle/releases',
  examplePrUrl: 'https://github.com/LiquidatorCoder/codeturtle/pull/17',
  cloudflareSkillUrl: 'https://github.com/cloudflare/security-audit-skill',
  tagline: 'Senior-engineer PR reviews from the AI subscriptions you already pay for.',
} as const;

export interface HeroContent {
  badge: string;
  headline: string;
  subheadline: string;
  primaryCta: { label: string; to: string };
  secondaryCta: { label: string; to: string };
  proofItems: readonly string[];
  screenshot: {
    src: string;
    alt: string;
    caption: string;
    prLabel: string;
    prUrl: string;
  };
  inlineScreenshot: {
    src: string;
    alt: string;
    title: string;
    description: string;
  };
}

export const HERO_CONTENT: HeroContent = {
  badge: `v${SITE_META.version} · GitHub Actions PR Review`,
  headline: 'Senior-engineer PR reviews from the AI subscriptions you already pay for.',
  subheadline:
    'Antigravity, Codex, Grok, and Claude review every pull request in your GitHub Actions — in any order you choose per repository. Cross-model verified findings, follow-ups that resolve fixed threads, and a dedicated security pass on every PR. No per-seat SaaS. No API bill.',
  primaryCta: { label: 'Install in 10 minutes', to: '#install' },
  secondaryCta: { label: 'Read the docs', to: '/docs/getting-started' },
  proofItems: [
    '$0 per seat — uses existing subscriptions',
    'Default chain: Antigravity → Codex → Grok → Claude',
    'Customizable provider order per repo, step, or PR',
    'Cross-model verification before posting',
  ],
  screenshot: {
    src: '/assets/screenshots/review-summary.png',
    alt: 'A CodeTurtle full review on pull request #17 showing summary, tier decision, reviewers, findings by severity, security pass, and verification results',
    caption: 'A real CodeTurtle review from PR #17 of this repository.',
    prLabel: 'PR #17',
    prUrl: SITE_META.examplePrUrl,
  },
  inlineScreenshot: {
    src: '/assets/screenshots/inline-finding.png',
    alt: 'An inline CodeTurtle finding showing Minor severity, correctness category, explanation, and concrete fix',
    title: 'Inline findings where they matter',
    description:
      'Each finding sits on the exact line it references, tagged with severity, category, a stable ID, and a concrete fix — plus a live progress comment while it works.',
  },
};

export interface ValueProp {
  id: string;
  title: string;
  summary: string;
  detail: string;
  icon: 'wallet' | 'target' | 'repeat' | 'shield' | 'server' | 'handshake';
}

export const VALUE_PROPS: readonly ValueProp[] = [
  {
    id: 'existing-subscriptions',
    title: 'Uses what you already pay for',
    summary: 'Your Antigravity, Codex, Grok, and Claude subscriptions do the reviewing.',
    detail:
      'Reorder or pick any subset of providers per repository, per step, or per PR. When one hits a usage limit, the next takes over automatically with zero API billing.',
    icon: 'wallet',
  },
  {
    id: 'verified-findings',
    title: 'Fewer, truer findings',
    summary: 'Every blocker and major is challenged by a different model.',
    detail:
      'Before anything posts to your PR, an independent provider re-reads the code and tries to refute each serious finding. Unconfirmed claims are dropped or downgraded.',
    icon: 'target',
  },
  {
    id: 'follow-ups',
    title: 'Reviews that remember',
    summary: 'Follow-ups inspect only new commits and resolve fixed threads.',
    detail:
      'Comment /review after pushing fixes. CodeTurtle tracks finding IDs across commits, reports what is fixed, still open, and new, and resolves the threads you fixed.',
    icon: 'repeat',
  },
  {
    id: 'security-pass',
    title: 'Security on every PR',
    summary: 'A dedicated security pass with rules adapted from Cloudflare.',
    detail:
      'Maps entry points and trust boundaries, hunts across domain-specific attack classes, checks against your repo threat model, and verifies every security candidate.',
    icon: 'shield',
  },
  {
    id: 'runs-in-your-actions',
    title: 'Runs inside your GitHub Actions',
    summary: 'Works on any Linux or Mac Actions runner with read-only model sandboxes.',
    detail:
      'Your code never goes to a third-party review SaaS. No GitHub token ever reaches a model, and PRs cannot alter their own review configuration or guidelines.',
    icon: 'server',
  },
  {
    id: 'never-blocks',
    title: 'Never in the way',
    summary: 'Comment-only reviews that inform without gating merges.',
    detail:
      'Posts one structured PR review with inline comments, updates a live progress comment until done, and uploads a machine-readable result.json artifact for automation.',
    icon: 'handshake',
  },
];

export type TierId = 'fast' | 'normal' | 'full';

export interface ReviewTier {
  id: TierId;
  name: string;
  effort: 'low' | 'medium' | 'high';
  typicalTime: string;
  timeoutMinutes: string;
  triggerRule: string;
  context: string;
  passes: string;
  securityPass: string;
  reports: string;
  exampleChanges: readonly string[];
}

export const REVIEW_TIERS: readonly ReviewTier[] = [
  {
    id: 'fast',
    name: 'Fast',
    effort: 'low',
    typicalTime: '1–2 min',
    timeoutMinutes: '10 min',
    triggerRule: 'Docs, assets, tests, lock files only, or under 40 changed production lines',
    context: 'Annotated PR diff',
    passes: '1 review pass',
    securityPass: 'Dedicated pass on the diff (skipped for docs/assets-only PRs)',
    reports: 'Blockers and majors',
    exampleChanges: ['README or docs updates', 'Unit test additions', 'Small single-file bug fix (< 40 lines)'],
  },
  {
    id: 'normal',
    name: 'Normal',
    effort: 'medium',
    typicalTime: '3–5 min',
    timeoutMinutes: '20 min',
    triggerRule: 'Standard feature or refactor PRs (40–800 changed production lines)',
    context: 'Diff + full contents of changed files',
    passes: '1 review pass',
    securityPass: 'Dedicated pass with read-only repository snapshot access',
    reports: 'Blockers, majors, minors, and a few nits',
    exampleChanges: ['New API endpoint or UI flow', 'Service refactor across 5–15 files', 'State management changes'],
  },
  {
    id: 'full',
    name: 'Full',
    effort: 'high',
    typicalTime: '4–6 min',
    timeoutMinutes: '40 min / pass',
    triggerRule: 'Over 800 production lines or any sensitive path (auth, payments, migrations, CI, manifests)',
    context: 'Diff + full read-only repository snapshot to explore',
    passes: '3 parallel passes (correctness, security, tests) merged at low effort',
    securityPass: 'Dedicated security pass + independent cross-provider verifier',
    reports: 'Everything worth fixing',
    exampleChanges: ['Auth, billing, or SQL migration changes', 'GitHub Actions workflow edits', 'Large multi-module feature (> 800 lines)'],
  },
];

export const TIER_SELECTION_NOTES = {
  floorRule:
    'Deterministic rules compute a floor from changed paths and production line count (excluding tests, docs, assets, and lock files).',
  triageRule:
    'A low-effort triage model reads the PR title, description, and file list. It can raise the tier, never lower it — a PR claiming "trivial" cannot downgrade an auth change.',
  splitFullRule:
    'When sensitive paths alone trigger full (tiers.split_full: true), those files get the three full-depth passes while the rest of the diff gets a single normal pass.',
} as const;

export interface FallbackProvider {
  step: number;
  id: string;
  name: string;
  model: string;
  role: string;
  sandbox: string;
  fallbackTrigger: string;
  optional?: boolean;
}

export const FALLBACK_CHAIN: readonly FallbackProvider[] = [
  {
    step: 1,
    id: 'antigravity',
    name: 'Antigravity',
    model: 'gemini-4-neon',
    role: 'Default primary reviewer (Google AI)',
    sandbox: 'agy --sandbox with read-only permission rules (review folder only, no writes/commands/URLs/MCP)',
    fallbackTrigger: 'Usage/rate limit, missing login, or repeated transient 5xx/network errors (after 20s & 60s retries)',
  },
  {
    step: 2,
    id: 'codex',
    name: 'Codex',
    model: 'gpt-6-sol',
    role: 'First fallback & cross-model verifier',
    sandbox: '--sandbox read-only (no network; Seatbelt on macOS, bundled bubblewrap on Linux)',
    fallbackTrigger: 'Usage/rate limit, missing login, unavailable sandbox, or repeated transient errors',
  },
  {
    step: 3,
    id: 'grok',
    name: 'Grok',
    model: 'grok-4.7',
    role: 'Second fallback & cross-model verifier',
    sandbox: '--permission-mode plan with web search disabled',
    fallbackTrigger: 'Usage/rate limit, missing login, or repeated transient errors',
  },
  {
    step: 4,
    id: 'claude',
    name: 'Claude',
    model: 'claude-opus-5-5',
    role: 'Third fallback & cross-model verifier',
    sandbox: '--restricted with Read, Grep, Glob only (or no tools on fast/normal)',
    fallbackTrigger: 'Usage/rate limit (HTTP 429) or auth failure',
  },
  {
    step: 5,
    id: 'claude-2',
    name: 'Claude 2',
    model: 'claude-opus-5-5',
    role: 'Second Claude account (in default chain)',
    sandbox: 'Isolated token and config folder (additional accounts supported for every provider)',
    fallbackTrigger: 'If all providers are limited and one resets within 30 min, CodeTurtle waits instead of failing',
    optional: true,
  },
];

export const PROVIDER_CHAIN_CUSTOMIZATION = {
  title: 'Your chain, in any order — per repo, step, or PR',
  summary:
    'The default order is Antigravity → Codex → Grok → Claude → Claude 2, but every repository can reorder, drop, or repeat providers however you want. Add extra accounts for any provider (codex-2, grok-2, claude-2, antigravity-2) or use wildcards like claude* and codex*.',
  precedence: [
    'Per-review comment (/review grok, /review only:claude) or workflow_dispatch providers input',
    '.github/codeturtle.json providers array in the repository base branch',
    'CODETURTLE_PROVIDERS repository or organization variable (e.g. claude*,grok)',
    'Built-in default: ["antigravity", "codex", "grok", "claude", "claude-2"]',
  ],
  repoConfigExample: `{
  "providers": ["antigravity", "codex", "grok", "claude", "claude-2"],
  "step_providers": {
    "triage": ["grok"],
    "merge": ["grok"]
  }
}`,
} as const;

export interface PipelineStage {
  step: number;
  title: string;
  subtitle: string;
  detail: string;
}

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    step: 1,
    title: 'Gate & health check',
    subtitle: 'Trusted commenters and dispatches only',
    detail:
      'Refuses untrusted triggers, writes short-lived job logins to a private 0700 folder, and runs zero-quota CLI health checks (agy usage, codex login status, grok models, claude auth status).',
  },
  {
    step: 2,
    title: 'Choose the tier',
    subtitle: 'Override → Rule floor → Triage',
    detail:
      'Deterministic rules set the floor from sensitive paths and production lines. Triage may raise the tier but never lower it.',
  },
  {
    step: 3,
    title: 'Review + security pass',
    subtitle: 'Antigravity → Codex → Grok → Claude',
    detail:
      'Runs the main review pass(es) alongside a dedicated Cloudflare-adapted security pass with up to 4 domain companions and your repo threat model.',
  },
  {
    step: 4,
    title: 'Cross-model verification',
    subtitle: 'Independent refutation pass',
    detail:
      'Blockers, majors, and security candidates go to a different provider to confirm, downgrade, drop, or mark as a lead needing external validation.',
  },
  {
    step: 5,
    title: 'Post, resolve & archive',
    subtitle: 'One PR review + result.json',
    detail:
      'Posts one comment-only review with inline findings, resolves fixed threads on follow-ups, deletes the progress comment and temporary logins, and uploads result.json.',
  },
];

export interface PrCommand {
  command: string;
  kind: 'comment' | 'label';
  effect: string;
}

export const PR_COMMANDS: readonly PrCommand[] = [
  {
    command: '/review',
    kind: 'comment',
    effect: 'Follow-up review of only the commits pushed since the last review; resolves fixed threads.',
  },
  {
    command: '/review fast | normal | full',
    kind: 'comment',
    effect: 'Runs a follow-up review forced to the chosen tier.',
  },
  {
    command: '/review fresh',
    kind: 'comment',
    effect: 'Ignores previous review state and reviews the entire PR from scratch.',
  },
  {
    command: '/review grok | only:grok',
    kind: 'comment',
    effect: 'Tries Grok first for this review (or uses only:grok and nothing else). Works with any provider or list like claude,codex.',
  },
  {
    command: 'codeturtle:skip',
    kind: 'label',
    effect: 'Skips an automatic review (when using a customized workflow with a pull_request trigger).',
  },
  {
    command: 'review:fast | review:normal | review:full',
    kind: 'label',
    effect: 'Forces the PR review to the specified tier (highest label wins).',
  },
];

export interface CostComparisonRow {
  dimension: string;
  codeturtle: string;
  typicalSaas: string;
}

export interface CostComparisonContent {
  title: string;
  subtitle: string;
  defaultSeats: number;
  minSeats: number;
  maxSeats: number;
  saasPricePerSeatMonthly: readonly { label: string; price: number }[];
  codeturtlePerSeatMonthly: number;
  note: string;
  rows: readonly CostComparisonRow[];
}

export const COST_COMPARISON: CostComparisonContent = {
  title: 'Stop paying per seat for models you already subscribe to',
  subtitle:
    'Typical AI PR review SaaS tools charge $15–$30 per developer seat every month — on top of the Antigravity, Codex, Claude, or Grok subscriptions your team already pays for.',
  defaultSeats: 10,
  minSeats: 1,
  maxSeats: 100,
  saasPricePerSeatMonthly: [
    { label: '$15 / seat', price: 15 },
    { label: '$24 / seat', price: 24 },
    { label: '$30 / seat', price: 30 },
  ],
  codeturtlePerSeatMonthly: 0,
  note: 'CodeTurtle is open-source and charges $0/seat. You only pay for the AI subscriptions you already use.',
  rows: [
    {
      dimension: 'Per-seat SaaS fee',
      codeturtle: '$0 / seat',
      typicalSaas: '$15–$30 / seat / month',
    },
    {
      dimension: 'Model & API billing',
      codeturtle: 'Uses existing Antigravity, Codex, Grok & Claude subscriptions',
      typicalSaas: 'Markup baked into seat fees or BYO API metering',
    },
    {
      dimension: 'Where code runs',
      codeturtle: 'Directly inside your GitHub Actions workflow',
      typicalSaas: 'Third-party vendor SaaS servers',
    },
    {
      dimension: 'Usage limit handling',
      codeturtle: 'Customizable fallback chain + multi-account + reset memory',
      typicalSaas: 'Hard rate-limit errors or upgrade prompts',
    },
    {
      dimension: 'False-positive filtering',
      codeturtle: 'Cross-model verification pass before posting',
      typicalSaas: 'Single-pass comments, high nit volume',
    },
    {
      dimension: 'Security pass',
      codeturtle: 'Included on every PR with custom threat model',
      typicalSaas: 'Enterprise add-on or separate scanner',
    },
  ],
};

export interface FeatureItem {
  title: string;
  description: string;
  docSlug: string;
  docAnchor?: string;
}

export const FEATURE_GRID: readonly FeatureItem[] = [
  {
    title: 'Customizable fallback chain',
    description: 'Antigravity → Codex → Grok → Claude → Claude 2 by default, reorderable per repo, step, or single review.',
    docSlug: 'configuration',
    docAnchor: 'provider-order',
  },
  {
    title: 'Three review tiers',
    description: 'fast, normal, and full chosen by deterministic rules plus triage, or overridden by label, comment, or input.',
    docSlug: 'how-it-works',
    docAnchor: 'choosing-the-tier',
  },
  {
    title: 'Verified findings',
    description: 'Blockers and majors re-checked by a different provider; unconfirmed findings are dropped or downgraded.',
    docSlug: 'how-it-works',
    docAnchor: 'verification',
  },
  {
    title: 'Follow-up reviews',
    description: 'Reviews only new commits, tracks fixed / still open / new by stable ID, and resolves fixed threads.',
    docSlug: 'how-it-works',
    docAnchor: 'follow-up-reviews',
  },
  {
    title: 'Security review',
    description: 'Dedicated pass adapted from Cloudflare, 10 domain checks, independent verifier, and your repo threat model.',
    docSlug: 'security',
    docAnchor: 'security-review-on-every-pr',
  },
  {
    title: 'Provider health checks',
    description: 'Zero-quota CLI status check before every review flags a broken backup before you need it.',
    docSlug: 'providers',
    docAnchor: 'provider-health',
  },
  {
    title: 'Sign in once',
    description: 'One central workflow refreshes logins every 2 hours and distributes scoped CODETURTLE_CREDENTIALS secrets to every repo.',
    docSlug: 'providers',
    docAnchor: 'provider-logins',
  },
  {
    title: 'SHA-256-pinned CLIs',
    description: 'Downloads verified Antigravity, Codex, Grok, and Claude CLIs automatically — nothing to pre-install.',
    docSlug: 'providers',
    docAnchor: 'provider-logins',
  },
  {
    title: 'Multi-account fallbacks',
    description: 'Add extra accounts for any provider (claude-2, codex-2, grok-2, antigravity-2) or use wildcards like claude*.',
    docSlug: 'providers',
    docAnchor: 'more-accounts',
  },
  {
    title: 'Antigravity built in',
    description: 'Google AI subscription reviewer (agy) runs first by default, held strictly read-only by sandbox permission rules.',
    docSlug: 'providers',
    docAnchor: 'antigravity',
  },
  {
    title: 'Fleet auto-update',
    description: 'Releasing is a version bump. Repos on @v1 update automatically, and fleet sync keeps workflows current.',
    docSlug: 'fleet-and-releases',
    docAnchor: 'workflow-file-the-fleet-sync',
  },
  {
    title: 'Built for automation',
    description: 'Uploads a redacted result.json artifact (schema v1) with min-tier, providers, and request-id support for CI callers.',
    docSlug: 'result-and-callers',
    docAnchor: 'the-resultjson-artifact',
  },
];

export interface SecurityGuarantee {
  title: string;
  detail: string;
  enforcement: string;
}

export const SECURITY_GUARANTEES: readonly SecurityGuarantee[] = [
  {
    title: 'Private repos, trusted authors only',
    detail: 'Fork PRs are refused by both the workflow condition and CodeTurtle itself. Keep fork workflow runs disabled.',
    enforcement: 'Trusted OWNER / MEMBER / COLLABORATOR gate',
  },
  {
    title: 'Read-only model sandboxes',
    detail: 'Models cannot edit files, run arbitrary commands, or browse the web.',
    enforcement: 'Antigravity --sandbox rules · Codex --sandbox read-only · Claude --restricted · Grok plan mode',
  },
  {
    title: 'Zero GitHub tokens reach any model',
    detail: 'CLIs run with a strict environment allow-list. Only the final posting step uses GITHUB_TOKEN, with secret redaction applied.',
    enforcement: 'Minimal ENV_KEEP allow-list + output redaction',
  },
  {
    title: 'PRs cannot steer their own reviewer',
    detail: 'Configuration, guidelines, and threat models are always read from the base branch. Agent config directories are stripped from snapshots.',
    enforcement: 'Strips .claude/, .codex/, .grok/, AGENTS.md, CLAUDE.md, .mcp.json',
  },
  {
    title: 'Per-CLI login isolation',
    detail: 'Each CLI receives only its own credentials in a private 0700 folder (files 0600) outside the checkout, deleted immediately after the job.',
    enforcement: 'Shared CODETURTLE_CREDENTIALS only — host logins are never used',
  },
  {
    title: 'Trusted command gating',
    detail: '/review comments only trigger for OWNER, MEMBER, or COLLABORATOR accounts, and concurrency never cancels an active review.',
    enforcement: 'author_association check + cancel-in-progress: false',
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Do I need API keys for Google, OpenAI, xAI, or Anthropic?',
    answer:
      'No. CodeTurtle runs the official Antigravity (agy), Codex, Grok, and Claude CLIs using the developer subscriptions you already pay for. You only need at least one subscription; adding more gives you automatic fallbacks and cross-model verification.',
  },
  {
    question: 'Can I customize the provider order for each repository?',
    answer:
      'Yes. The default order is Antigravity → Codex → Grok → Claude → Claude 2, and you can reorder or pick any subset per repository in .github/codeturtle.json, across an org via CODETURTLE_PROVIDERS, per step via step_providers, or on a single PR with /review grok or /review only:claude.',
  },
  {
    question: 'Can I enable CodeTurtle on a public repository?',
    answer:
      'No. Because reviews run with your AI logins, CodeTurtle is designed strictly for private repositories with trusted authors. Keep "Run workflows from fork pull requests" disabled.',
  },
  {
    question: 'What happens if a provider hits its usage limit mid-review?',
    answer:
      'CodeTurtle immediately falls back to the next provider in your configured chain and remembers the reset window in limits.json so subsequent reviews skip the exhausted provider until it resets. If every provider is limited and one resets within 30 minutes, it waits instead of failing.',
  },
  {
    question: 'Will CodeTurtle block my team from merging PRs?',
    answer:
      'Never. Every review is posted as a comment-only PR review — never REQUEST_CHANGES. By default it starts on /review comments or workflow dispatches and never cancels an active review.',
  },
  {
    question: 'How do I know if the review findings are actually useful?',
    answer:
      'Run python3 -m codeturtle stats --repo owner/app --prs 50. It inspects inline review threads from recent PRs and reports how often findings were addressed (code changed or thread resolved) broken down by severity, category, tier, and CodeTurtle version.',
  },
];
