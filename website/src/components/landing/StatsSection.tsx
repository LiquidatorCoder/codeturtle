import { useState } from 'react'
import { BarChart3, Check, Clock, Copy, Filter, Info } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Badge, SectionHeader, TerminalWindow } from '../ui'
import {
  ILLUSTRATIVE_STATS_DISCLAIMER,
  REPO_LATENCY_SPECS,
  SAMPLE_BY_SEVERITY,
  SAMPLE_BY_TIER,
  SAMPLE_STATS_SUMMARY,
  SAMPLE_STATS_TERMINAL_OUTPUT,
  SAMPLE_VERIFICATION,
  STATS_COMMAND,
  STATS_JSON_COMMAND,
  STATS_METHODOLOGY,
} from '../../data/stats'

type BreakdownTab = 'severity' | 'tier'

const SEVERITY_BAR_COLORS: Record<string, string> = {
  blocker: 'bg-rose-400',
  major: 'bg-amber-400',
  minor: 'bg-yellow-300',
  nit: 'bg-slate-400',
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

export function StatsSection() {
  const [breakdown, setBreakdown] = useState<BreakdownTab>('severity')
  const [jsonMode, setJsonMode] = useState(false)
  const [copiedCmd, setCopiedCmd] = useState(false)
  const shouldReduceMotion = useReducedMotion()

  const activeCommand = jsonMode ? STATS_JSON_COMMAND : STATS_COMMAND

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(activeCommand)
      setCopiedCmd(true)
      window.setTimeout(() => setCopiedCmd(false), 1800)
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  const confirmedPct = Math.round(
    (SAMPLE_VERIFICATION.confirmed / SAMPLE_VERIFICATION.totalChecked) * 100,
  )
  const droppedPct = Math.round(
    (SAMPLE_VERIFICATION.dropped / SAMPLE_VERIFICATION.totalChecked) * 100,
  )
  const validationPct = Math.max(0, 100 - confirmedPct - droppedPct)

  return (
    <section id="stats" className="border-b border-white/[0.06] py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeader
            eyebrow="codeturtle stats"
            title="Measure whether reviews actually get fixed"
            description="Run codeturtle stats against your own repositories to inspect how often inline findings lead to code changes or resolved threads — by severity, tier, category, and version."
          />
          <div className="shrink-0">
            <Badge variant="subtle" mono>
              <Info className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              Sample output · Run on your repos
            </Badge>
          </div>
        </div>

        {/* Main 2-column telemetry layout */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Terminal output + command runner (6 cols) */}
          <div className="flex flex-col gap-4 lg:col-span-6">
            <TerminalWindow
              title="python3 -m codeturtle stats"
              rightSlot={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setJsonMode((prev) => !prev)}
                    className={[
                      'pressable rounded-md px-2 py-1 font-mono text-[11px] cursor-pointer',
                      jsonMode
                        ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/35'
                        : 'bg-white/[0.05] text-[#9EA7A2] hover:text-[#F4F3EE]',
                    ].join(' ')}
                  >
                    {jsonMode ? '--json on' : '--json'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCommand}
                    aria-label="Copy stats command"
                    className="pressable inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 font-mono text-[11px] text-[#9EA7A2] hover:text-[#F4F3EE] cursor-pointer"
                  >
                    {copiedCmd ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy cmd</span>
                      </>
                    )}
                  </button>
                </div>
              }
            >
              <div className="mb-3 border-b border-white/[0.07] pb-3 text-xs leading-relaxed">
                <span className="select-none text-emerald-400">$ </span>
                <span className="text-[#F4F3EE] break-words">{activeCommand}</span>
              </div>
              <pre className="overflow-x-auto thin-scrollbar whitespace-pre-wrap break-words text-[12px] leading-6 text-[#D7DCD8]">
                {SAMPLE_STATS_TERMINAL_OUTPUT}
              </pre>
            </TerminalWindow>

            <p className="text-xs leading-relaxed text-[#6C7670]">
              {ILLUSTRATIVE_STATS_DISCLAIMER}
            </p>
          </div>

          {/* Right: Interactive fix-rate bars + verification funnel + latency specs (6 cols) */}
          <div className="flex flex-col gap-5 lg:col-span-6">
            {/* Fix-rate breakdown card */}
            <div className="surface-card rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-[#F4F3EE]">
                    Addressed rate breakdown
                  </h3>
                </div>

                <div
                  role="tablist"
                  aria-label="Stats breakdown dimension"
                  className="inline-flex rounded-lg bg-[#080A09] p-1 ring-1 ring-white/[0.08]"
                >
                  {(
                    [
                      { id: 'severity', label: 'By severity' },
                      { id: 'tier', label: 'By tier' },
                    ] as const
                  ).map((tab) => {
                    const active = breakdown === tab.id
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setBreakdown(tab.id)}
                        className={[
                          'relative min-h-[32px] rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer',
                          active
                            ? 'bg-[#1B231F] text-[#F4F3EE] ring-1 ring-white/10'
                            : 'text-[#8C9690] hover:text-[#F4F3EE]',
                        ].join(' ')}
                      >
                        {tab.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Overall summary strip */}
              <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-[#0B0F0D] px-4 py-3 ring-1 ring-white/[0.07]">
                <span className="text-xs text-[#8C9690]">
                  Sample ({SAMPLE_STATS_SUMMARY.prsAnalyzed} PRs ·{' '}
                  {SAMPLE_STATS_SUMMARY.prsWithFindings} with findings)
                </span>
                <div className="flex items-baseline gap-2 font-mono tabular-nums">
                  <span className="text-lg font-semibold text-emerald-300">
                    {SAMPLE_STATS_SUMMARY.overallRatePct}%
                  </span>
                  <span className="text-xs text-[#6C7670]">
                    ({SAMPLE_STATS_SUMMARY.totalAddressed}/
                    {SAMPLE_STATS_SUMMARY.totalPosted} addressed)
                  </span>
                </div>
              </div>

              {/* Horizontal bars using GPU scaleX */}
              <div className="mt-5 space-y-3.5">
                {breakdown === 'severity'
                  ? SAMPLE_BY_SEVERITY.map((row) => (
                      <div key={row.severity}>
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="font-medium text-[#F4F3EE]">
                            {row.label}
                          </span>
                          <span className="font-mono text-[#9EA7A2] tabular-nums">
                            {row.addressed}/{row.posted} addressed ·{' '}
                            <strong className="text-[#F4F3EE]">{row.ratePct}%</strong>
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                          <motion.div
                            key={`sev-${row.severity}`}
                            initial={shouldReduceMotion ? false : { transform: 'scaleX(0)' }}
                            animate={{ transform: `scaleX(${row.ratePct / 100})` }}
                            transition={{ duration: 0.35, ease: EASE_OUT }}
                            style={{ transformOrigin: 'left center' }}
                            className={[
                              'h-full w-full rounded-full',
                              SEVERITY_BAR_COLORS[row.severity] ?? 'bg-emerald-400',
                            ].join(' ')}
                          />
                        </div>
                      </div>
                    ))
                  : SAMPLE_BY_TIER.map((row) => (
                      <div key={row.tier}>
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="font-medium text-[#F4F3EE]">
                            {row.label} tier
                          </span>
                          <span className="font-mono text-[#9EA7A2] tabular-nums">
                            {row.addressed}/{row.posted} addressed ·{' '}
                            <strong className="text-[#F4F3EE]">{row.ratePct}%</strong>
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                          <motion.div
                            key={`tier-${row.tier}`}
                            initial={shouldReduceMotion ? false : { transform: 'scaleX(0)' }}
                            animate={{ transform: `scaleX(${row.ratePct / 100})` }}
                            transition={{ duration: 0.35, ease: EASE_OUT }}
                            style={{ transformOrigin: 'left center' }}
                            className="h-full w-full rounded-full bg-emerald-400"
                          />
                        </div>
                      </div>
                    ))}
              </div>
            </div>

            {/* Cross-model verification funnel */}
            <div className="surface-card rounded-2xl p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-[#F4F3EE]">
                    Cross-model verification funnel
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#6C7670] tabular-nums">
                  {SAMPLE_VERIFICATION.totalChecked} checked
                </span>
              </div>

              {/* Segmented proportional bar */}
              <div
                className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]"
                aria-label="Verification outcome distribution"
              >
                <div
                  style={{ width: `${confirmedPct}%` }}
                  className="bg-emerald-400"
                  title={`Confirmed: ${SAMPLE_VERIFICATION.confirmed}`}
                />
                <div
                  style={{ width: `${droppedPct}%` }}
                  className="bg-rose-400/80"
                  title={`Refuted & dropped: ${SAMPLE_VERIFICATION.dropped}`}
                />
                <div
                  style={{ width: `${validationPct}%` }}
                  className="bg-amber-400/80"
                  title={`Needs validation: ${SAMPLE_VERIFICATION.needsValidation}`}
                />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 font-mono tabular-nums">
                <div className="rounded-lg bg-[#0B0F0D] p-3 ring-1 ring-white/[0.06]">
                  <div className="text-[11px] text-[#8C9690]">Confirmed</div>
                  <div className="mt-1 text-base font-semibold text-emerald-300">
                    {SAMPLE_VERIFICATION.confirmed}{' '}
                    <span className="text-xs font-normal text-[#6C7670]">
                      ({confirmedPct}%)
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#0B0F0D] p-3 ring-1 ring-white/[0.06]">
                  <div className="text-[11px] text-[#8C9690]">Refuted / dropped</div>
                  <div className="mt-1 text-base font-semibold text-rose-300">
                    {SAMPLE_VERIFICATION.dropped}{' '}
                    <span className="text-xs font-normal text-[#6C7670]">
                      ({droppedPct}%)
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#0B0F0D] p-3 ring-1 ring-white/[0.06]">
                  <div className="text-[11px] text-[#8C9690]">Needs check</div>
                  <div className="mt-1 text-base font-semibold text-amber-300">
                    {SAMPLE_VERIFICATION.needsValidation}{' '}
                    <span className="text-xs font-normal text-[#6C7670]">
                      ({validationPct}%)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Verified latency specs */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0F0D] p-5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#9EA7A2]">
                <Clock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Typical review latency by tier</span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {REPO_LATENCY_SPECS.map((spec) => (
                  <div
                    key={spec.tier}
                    className="rounded-xl bg-[#0E1210] p-3.5 ring-1 ring-white/[0.06]"
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-semibold text-[#F4F3EE]">
                        {spec.tier}
                      </span>
                      <span className="font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                        {spec.duration}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-snug text-[#6C7670]">
                      {spec.passes}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Methodology strip */}
        <div className="mt-10 grid grid-cols-1 gap-6 border-t border-white/[0.07] pt-8 md:grid-cols-3">
          {STATS_METHODOLOGY.map((item) => (
            <div key={item.title}>
              <h4 className="text-sm font-semibold text-[#F4F3EE]">{item.title}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-[#8C9690]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
