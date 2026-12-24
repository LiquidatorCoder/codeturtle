export interface RepoLatencySpec {
  tier: 'Fast' | 'Normal' | 'Full';
  duration: string;
  minMinutes: number;
  maxMinutes: number;
  passes: string;
  effort: string;
}

export interface StatsMethodologyItem {
  title: string;
  detail: string;
}

export interface SampleSeverityRow {
  severity: 'blocker' | 'major' | 'minor' | 'nit';
  label: string;
  posted: number;
  addressed: number;
  ratePct: number;
}

export interface SampleTierRow {
  tier: 'fast' | 'normal' | 'full';
  label: string;
  posted: number;
  addressed: number;
  ratePct: number;
}

export interface SampleVerificationBreakdown {
  totalChecked: number;
  confirmed: number;
  dropped: number;
  needsValidation: number;
}

export const STATS_COMMAND = 'python3 -m codeturtle stats --repo owner/app --repo owner/api --prs 50';
export const STATS_JSON_COMMAND = 'python3 -m codeturtle stats --repo owner/app --prs 50 --json';

/**
 * Verified repository specifications from README.md, docs/how-it-works.md, and codeturtle/config.py.
 */
export const REPO_LATENCY_SPECS: readonly RepoLatencySpec[] = [
  {
    tier: 'Fast',
    duration: '1–2 min',
    minMinutes: 1,
    maxMinutes: 2,
    passes: '1 pass + diff security pass',
    effort: 'low',
  },
  {
    tier: 'Normal',
    duration: '3–5 min',
    minMinutes: 3,
    maxMinutes: 5,
    passes: '1 pass + repo security pass',
    effort: 'medium',
  },
  {
    tier: 'Full',
    duration: '4–6 min',
    minMinutes: 4,
    maxMinutes: 6,
    passes: '3 parallel passes (correctness, security, tests)',
    effort: 'high',
  },
];

/**
 * Exact mechanics of `codeturtle stats` from codeturtle/stats.py.
 */
export const STATS_METHODOLOGY: readonly StatsMethodologyItem[] = [
  {
    title: 'How a finding counts as addressed',
    detail:
      'codeturtle stats queries GitHub GraphQL for inline review threads posted by github-actions / github-actions[bot]. A finding counts as addressed when its line changed in a later commit (isOutdated) or its thread was resolved (isResolved).',
  },
  {
    title: 'Five built-in breakdowns',
    detail:
      'Every run aggregates posted vs. addressed counts by severity (blocker, major, minor, nit), category, tier (fast, normal, full), codeturtle version, and repository.',
  },
  {
    title: 'Honest proxy, zero guesswork',
    detail:
      'A changed line is usually — not always — a fix, and body-only findings have no thread and are excluded. Use --json to pipe results into dashboards or compare prompt, tier, and model upgrades.',
  },
];

/**
 * Illustrative sample output matching the exact format rendered by `codeturtle/stats.py::render()`.
 * Clearly labeled as illustrative sample output (not production telemetry from third-party repos).
 */
export const ILLUSTRATIVE_STATS_DISCLAIMER =
  'Illustrative sample output matching the exact format of `python3 -m codeturtle stats`. Run the command against your own repositories to measure real fix rates across prompt, tier, and version changes.';

export const SAMPLE_STATS_SUMMARY = {
  isIllustrative: true,
  prsAnalyzed: 50,
  prsWithFindings: 42,
  totalPosted: 148,
  totalAddressed: 117,
  overallRatePct: 79,
  repos: ['owner/app', 'owner/api'],
} as const;

export const SAMPLE_BY_SEVERITY: readonly SampleSeverityRow[] = [
  { severity: 'blocker', label: 'Blocker', posted: 11, addressed: 10, ratePct: 91 },
  { severity: 'major', label: 'Major', posted: 44, addressed: 38, ratePct: 86 },
  { severity: 'minor', label: 'Minor', posted: 68, addressed: 53, ratePct: 78 },
  { severity: 'nit', label: 'Nit', posted: 25, addressed: 16, ratePct: 64 },
];

export const SAMPLE_BY_TIER: readonly SampleTierRow[] = [
  { tier: 'fast', label: 'Fast', posted: 18, addressed: 15, ratePct: 83 },
  { tier: 'normal', label: 'Normal', posted: 76, addressed: 59, ratePct: 78 },
  { tier: 'full', label: 'Full', posted: 54, addressed: 43, ratePct: 80 },
];

export const SAMPLE_VERIFICATION: SampleVerificationBreakdown = {
  totalChecked: 74,
  confirmed: 55,
  dropped: 15,
  needsValidation: 4,
};

export const SAMPLE_STATS_TERMINAL_OUTPUT = `codeturtle findings on the last 50 PRs of owner/app, owner/api
Inline findings: 148 on 42 PRs · addressed 117 (79%)
Addressed = the line changed in a later commit or the thread was resolved (a proxy for fixed).

By severity:
  blocker     11 posted     10 addressed (91%)
  major       44 posted     38 addressed (86%)
  minor       68 posted     53 addressed (78%)
  nit         25 posted     16 addressed (64%)

By tier:
  fast        18 posted     15 addressed (83%)
  full        54 posted     43 addressed (80%)
  normal      76 posted     59 addressed (78%)

By codeturtle version:
  1.9.0       62 posted     46 addressed (74%)
  1.10.0      86 posted     71 addressed (83%)

By repository:
  owner/api   64 posted     52 addressed (81%)
  owner/app   84 posted     65 addressed (77%)`;
