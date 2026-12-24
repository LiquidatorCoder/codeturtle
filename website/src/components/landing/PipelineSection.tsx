import { useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Layers,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Badge, Button, SectionHeader } from '../ui'
import {
  FALLBACK_CHAIN,
  PIPELINE_STAGES,
  PROVIDER_CHAIN_CUSTOMIZATION,
  REVIEW_TIERS,
  TIER_SELECTION_NOTES,
} from '../../data/content'
import type { FallbackProvider, TierId } from '../../data/content'

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

export function PipelineSection() {
  const [activeStageIdx, setActiveStageIdx] = useState(2)
  const [selectedTierId, setSelectedTierId] = useState<TierId>('full')
  const [chain, setChain] = useState<FallbackProvider[]>(() => [...FALLBACK_CHAIN])
  const [limitedIds, setLimitedIds] = useState<string[]>([])
  const [copiedConfig, setCopiedConfig] = useState(false)
  const shouldReduceMotion = useReducedMotion()

  const activeStage = PIPELINE_STAGES[activeStageIdx] ?? PIPELINE_STAGES[0]
  const selectedTier =
    REVIEW_TIERS.find((t) => t.id === selectedTierId) ?? REVIEW_TIERS[2]

  const activeProvider =
    chain.find((p) => !limitedIds.includes(p.id)) ?? null

  const isCustomOrder = chain.some(
    (p, idx) => p.id !== FALLBACK_CHAIN[idx]?.id,
  )

  const toggleProviderLimit = (id: string) => {
    setLimitedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const moveProvider = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= chain.length) return
    setChain((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      if (!moved) return prev
      next.splice(target, 0, moved)
      return next
    })
  }

  const resetChain = () => {
    setChain([...FALLBACK_CHAIN])
    setLimitedIds([])
  }

  const generatedConfig = JSON.stringify(
    {
      providers: chain.map((p) => p.id),
      step_providers: {
        triage: ['grok'],
        merge: ['grok'],
      },
    },
    null,
    2,
  )

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(generatedConfig)
      setCopiedConfig(true)
      window.setTimeout(() => setCopiedConfig(false), 1800)
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  return (
    <section
      id="how-it-works"
      className="border-b border-white/[0.06] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="How it works"
          title="Five stages from PR review trigger to verified findings"
          description="Deterministic tier selection, parallel security and correctness passes, a fully customizable provider chain with automatic failover, and cross-model verification before a single comment lands."
        />

        {/* Part A: Interactive 5-stage pipeline */}
        <div className="mt-12">
          <div
            role="tablist"
            aria-label="Review pipeline stages"
            className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5"
          >
            {PIPELINE_STAGES.map((stage, idx) => {
              const isActive = idx === activeStageIdx
              return (
                <button
                  key={stage.step}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setActiveStageIdx(idx)}
                  className={[
                    'pressable relative flex flex-col items-start rounded-xl p-4 text-left cursor-pointer',
                    isActive
                      ? 'bg-[#141A17] text-[#F4F3EE] ring-1 ring-emerald-500/40'
                      : 'bg-[#0E1210] text-[#9EA7A2] ring-1 ring-white/[0.07] hover:bg-[#121815] hover:text-[#F4F3EE]',
                  ].join(' ')}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={[
                        'font-mono text-xs font-semibold tabular-nums',
                        isActive ? 'text-emerald-400' : 'text-[#6C7670]',
                      ].join(' ')}
                    >
                      0{stage.step}
                    </span>
                    {idx < PIPELINE_STAGES.length - 1 && (
                      <ArrowRight
                        className="hidden h-3.5 w-3.5 text-[#4C5650] lg:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span className="mt-2 text-sm font-semibold text-[#F4F3EE]">
                    {stage.title}
                  </span>
                  <span className="mt-1 text-xs leading-snug text-[#8C9690]">
                    {stage.subtitle}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-3 rounded-xl border border-white/[0.08] bg-[#0B0F0D] px-5 py-4">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeStage.step}
                initial={shouldReduceMotion ? false : { opacity: 0, transform: 'translateY(4px)' }}
                animate={{ opacity: 1, transform: 'translateY(0px)' }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, transform: 'translateY(-4px)' }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="max-w-3xl">
                  <span className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                    Stage 0{activeStage.step} · {activeStage.title}
                  </span>
                  <p className="mt-1 text-sm leading-relaxed text-[#D7DCD8]">
                    {activeStage.detail}
                  </p>
                </div>
                <div className="shrink-0 font-mono text-xs text-[#6C7670] tabular-nums">
                  {activeStage.step} / {PIPELINE_STAGES.length}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Part B & C: Interactive Tier Explorer + Reorderable Fallback Chain */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Interactive Tier Explorer (6 cols) */}
          <div className="surface-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-[#F4F3EE]">
                    Interactive Tier Explorer
                  </h3>
                  <p className="mt-0.5 text-sm text-[#8C9690]">
                    Depth scales automatically with diff size and path sensitivity.
                  </p>
                </div>

                {/* Tier segmented control */}
                <div
                  role="tablist"
                  aria-label="Review tiers"
                  className="inline-flex rounded-lg bg-[#080A09] p-1 ring-1 ring-white/[0.08]"
                >
                  {REVIEW_TIERS.map((tier) => {
                    const active = tier.id === selectedTierId
                    return (
                      <button
                        key={tier.id}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setSelectedTierId(tier.id)}
                        className={[
                          'relative min-h-[36px] rounded-md px-3.5 py-1.5 font-mono text-xs font-medium transition-colors duration-150 cursor-pointer',
                          active
                            ? 'text-[#F4F3EE]'
                            : 'text-[#8C9690] hover:text-[#F4F3EE]',
                        ].join(' ')}
                      >
                        {active && (
                          <motion.span
                            layoutId={shouldReduceMotion ? undefined : 'tier-tab-pill'}
                            transition={{ type: 'spring', duration: 0.26, bounce: 0 }}
                            className="absolute inset-0 rounded-md bg-[#1B231F] ring-1 ring-emerald-500/35"
                          />
                        )}
                        <span className="relative z-10">{tier.name}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selectedTier.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, transform: 'translateY(6px)' }}
                  animate={{ opacity: 1, transform: 'translateY(0px)' }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, transform: 'translateY(-4px)' }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  className="mt-6"
                >
                  {/* Top metrics row */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#0B0F0D] p-3.5 ring-1 ring-white/[0.07]">
                      <div className="flex items-center gap-1.5 text-xs text-[#6C7670]">
                        <Clock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Typical time</span>
                      </div>
                      <div className="mt-1.5 font-mono text-base font-semibold text-[#F4F3EE] tabular-nums">
                        {selectedTier.typicalTime}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#0B0F0D] p-3.5 ring-1 ring-white/[0.07]">
                      <div className="flex items-center gap-1.5 text-xs text-[#6C7670]">
                        <Zap className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Effort</span>
                      </div>
                      <div className="mt-1.5 font-mono text-base font-semibold capitalize text-[#F4F3EE]">
                        {selectedTier.effort}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#0B0F0D] p-3.5 ring-1 ring-white/[0.07]">
                      <div className="flex items-center gap-1.5 text-xs text-[#6C7670]">
                        <Layers className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Timeout</span>
                      </div>
                      <div className="mt-1.5 font-mono text-base font-semibold text-[#F4F3EE] tabular-nums">
                        {selectedTier.timeoutMinutes}
                      </div>
                    </div>
                  </div>

                  {/* Specs list */}
                  <dl className="mt-5 divide-y divide-white/[0.06] text-sm">
                    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                      <dt className="font-mono text-xs text-[#6C7670]">When chosen</dt>
                      <dd className="text-[#D7DCD8] sm:col-span-2">
                        {selectedTier.triggerRule}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                      <dt className="font-mono text-xs text-[#6C7670]">Context</dt>
                      <dd className="text-[#D7DCD8] sm:col-span-2">
                        {selectedTier.context}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                      <dt className="font-mono text-xs text-[#6C7670]">Passes</dt>
                      <dd className="text-[#D7DCD8] sm:col-span-2">
                        {selectedTier.passes}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                      <dt className="font-mono text-xs text-[#6C7670]">Security pass</dt>
                      <dd className="text-[#D7DCD8] sm:col-span-2">
                        {selectedTier.securityPass}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                      <dt className="font-mono text-xs text-[#6C7670]">Reports</dt>
                      <dd className="text-[#D7DCD8] sm:col-span-2">
                        {selectedTier.reports}
                      </dd>
                    </div>
                  </dl>

                  {/* Example PR chips */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#6C7670]">
                      Examples:
                    </span>
                    {selectedTier.exampleChanges.map((example) => (
                      <Badge key={example} variant="subtle">
                        {example}
                      </Badge>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mt-6 border-t border-white/[0.07] pt-4 text-xs leading-relaxed text-[#8C9690]">
              <strong className="text-[#D7DCD8]">Safety floor:</strong>{' '}
              {TIER_SELECTION_NOTES.triageRule}
            </div>
          </div>

          {/* Interactive Customizable Fallback Chain (6 cols) */}
          <div className="surface-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-6">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold text-[#F4F3EE]">
                      Customizable Fallback Chain
                    </h3>
                    <Badge variant={isCustomOrder ? 'info' : 'accent'} mono>
                      {isCustomOrder ? 'Custom order' : 'Default chain'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-[#8C9690]">
                    Reorder providers with arrows or click any row to simulate a rate limit.
                  </p>
                </div>
                {(limitedIds.length > 0 || isCustomOrder) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetChain}
                    className="shrink-0 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </Button>
                )}
              </div>

              <div className="mt-5 space-y-2">
                {chain.map((provider, idx) => {
                  const isLimited = limitedIds.includes(provider.id)
                  const isActive = activeProvider?.id === provider.id

                  return (
                    <motion.div
                      key={provider.id}
                      layout={!shouldReduceMotion}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={[
                        'flex items-stretch gap-2 rounded-xl p-3 transition-colors duration-150',
                        isActive
                          ? 'bg-emerald-500/[0.09] ring-1 ring-emerald-500/40'
                          : isLimited
                            ? 'bg-[#0B0F0D] opacity-70 ring-1 ring-amber-500/30'
                            : 'bg-[#0B0F0D] ring-1 ring-white/[0.07] hover:ring-white/15',
                      ].join(' ')}
                    >
                      {/* Reorder controls */}
                      <div className="flex flex-col justify-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveProvider(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Move ${provider.name} earlier in fallback chain`}
                          className="pressable inline-flex h-6 w-6 items-center justify-center rounded-md text-[#8C9690] hover:bg-white/[0.07] hover:text-[#F4F3EE] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveProvider(idx, 1)}
                          disabled={idx === chain.length - 1}
                          aria-label={`Move ${provider.name} later in fallback chain`}
                          className="pressable inline-flex h-6 w-6 items-center justify-center rounded-md text-[#8C9690] hover:bg-white/[0.07] hover:text-[#F4F3EE] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {/* Provider status toggle button */}
                      <button
                        type="button"
                        onClick={() => toggleProviderLimit(provider.id)}
                        aria-pressed={isLimited}
                        className="flex flex-1 flex-col text-left min-w-0 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-xs text-[#6C7670] tabular-nums">
                              0{idx + 1}
                            </span>
                            <span className="text-sm font-semibold text-[#F4F3EE]">
                              {provider.name}
                            </span>
                            <span className="truncate font-mono text-xs text-[#8C9690]">
                              {provider.model}
                            </span>
                          </div>

                          {isActive ? (
                            <Badge variant="accent" mono>
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Active
                            </Badge>
                          ) : isLimited ? (
                            <Badge variant="major" mono>
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Rate limited
                            </Badge>
                          ) : (
                            <Badge variant="subtle" mono>
                              {provider.optional ? 'Backup' : 'Standby'}
                            </Badge>
                          )}
                        </div>

                        <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#8C9690]">
                          {provider.sandbox}
                        </p>
                      </button>
                    </motion.div>
                  )
                })}
              </div>
            </div>

            {/* Live failover + generated .github/codeturtle.json readout */}
            <div className="mt-5 space-y-3">
              <div className="rounded-xl bg-[#0B0F0D] p-3.5 ring-1 ring-white/[0.07]">
                <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                  <ShieldCheck
                    className={[
                      'mt-0.5 h-4 w-4 shrink-0',
                      activeProvider ? 'text-emerald-400' : 'text-amber-400',
                    ].join(' ')}
                    aria-hidden="true"
                  />
                  <div className="text-[#9EA7A2]">
                    {activeProvider ? (
                      <>
                        <strong className="text-[#F4F3EE]">
                          {activeProvider.name} ({activeProvider.model})
                        </strong>{' '}
                        handles this review
                        {limitedIds.length > 0
                          ? ` after skipping ${limitedIds.length} rate-limited ${
                              limitedIds.length === 1 ? 'provider' : 'providers'
                            }. Reset windows are remembered so future runs skip straight to healthy logins.`
                          : '. Every provider switch is recorded on the PR summary.'}
                      </>
                    ) : (
                      <>
                        <strong className="text-amber-300">
                          All {chain.length} providers limited:
                        </strong>{' '}
                        if any provider resets within 30 minutes, CodeTurtle waits
                        out the window instead of failing the run.
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Live .github/codeturtle.json snippet */}
              <div className="overflow-hidden rounded-xl bg-[#080A09] ring-1 ring-white/[0.08]">
                <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#0F1412] px-3.5 py-2">
                  <span className="font-mono text-[11px] text-[#9EA7A2]">
                    .github/codeturtle.json
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyConfig}
                    className="pressable inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-[#9EA7A2] hover:bg-white/[0.06] hover:text-[#F4F3EE] cursor-pointer"
                  >
                    {copiedConfig ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto thin-scrollbar p-3.5 font-mono text-[11px] leading-5 text-[#D7DCD8]">
                  <code>{generatedConfig}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>

        {/* Per-repo / per-step / per-PR provider customization strip */}
        <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#0B0F0D] p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F3EE]">
                <SlidersHorizontal
                  className="h-4 w-4 text-emerald-400"
                  aria-hidden="true"
                />
                <span>{PROVIDER_CHAIN_CUSTOMIZATION.title}</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#8C9690]">
                {PROVIDER_CHAIN_CUSTOMIZATION.summary}
              </p>
            </div>

            <ol className="grid grid-cols-1 gap-2 text-xs text-[#9EA7A2] sm:grid-cols-2 lg:max-w-xl">
              {PROVIDER_CHAIN_CUSTOMIZATION.precedence.map((rule, idx) => (
                <li
                  key={rule}
                  className="flex items-start gap-2 rounded-lg bg-[#0E1210] px-3 py-2.5 ring-1 ring-white/[0.06]"
                >
                  <span className="font-mono text-emerald-400 tabular-nums">
                    {idx + 1}.
                  </span>
                  <span className="leading-snug">{rule}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
