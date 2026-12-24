import { useState } from 'react'
import { ExternalLink, GitPullRequest, MessageSquare, Tag } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Badge, SectionHeader } from '../ui'
import { HERO_CONTENT, PR_COMMANDS } from '../../data/content'

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

const COMMAND_RESPONSES: Record<string, { badge: string; output: string }> = {
  '/review': {
    badge: 'Follow-up review',
    output: '✅ 3 fixed · 🔁 1 still open · 🆕 2 new — 3 resolved threads auto-closed.',
  },
  '/review fast | normal | full': {
    badge: 'Forced tier',
    output: 'Tier forced to Full (3 parallel passes: correctness, security, tests).',
  },
  '/review fresh': {
    badge: 'Fresh pass',
    output: 'Ignored prior review state; reviewing full PR diff from base commit.',
  },
  '/review grok | only:grok': {
    badge: 'Provider override',
    output: 'Trying Grok (grok-4.7) first for this review; only:grok disables fallback to other providers.',
  },
  'codeturtle:skip': {
    badge: 'Skipped',
    output: 'Automatic review bypassed for this PR. Comment /review anytime to run manually.',
  },
  'review:fast | review:normal | review:full': {
    badge: 'Label override',
    output: 'Highest review:* label applied as tier floor before triage runs.',
  },
}

export function PrShowcaseSection() {
  const [selectedCmd, setSelectedCmd] = useState(PR_COMMANDS[0]?.command ?? '/review')
  const shouldReduceMotion = useReducedMotion()

  const activeCommand =
    PR_COMMANDS.find((c) => c.command === selectedCmd) ?? PR_COMMANDS[0]
  const activeResponse = COMMAND_RESPONSES[activeCommand.command]

  return (
    <section className="border-b border-white/[0.06] py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          title="What lands on every pull request"
          description="One structured summary review, line-pinned findings with concrete fixes, a live progress comment while it runs, and simple PR commands when you push updates."
        />

        {/* Two-up asymmetric showcase of real screenshots */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Summary review card */}
          <div className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-7">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#F4F3EE]">
                  1. Structured summary review
                </h3>
                <a
                  href={HERO_CONTENT.screenshot.prUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-xs text-emerald-400 transition-colors duration-150 hover:text-emerald-300"
                >
                  <span>{HERO_CONTENT.screenshot.prLabel}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#9EA7A2]">
                Shows why the tier was chosen, which providers reviewed or hit usage
                limits, findings by severity, the dedicated security pass, and what
                cross-model verification confirmed, downgraded, or dropped.
              </p>
            </div>

            <div className="mt-5 overflow-hidden rounded-xl bg-[#0D1117] img-frame">
              <img
                src={HERO_CONTENT.screenshot.src}
                alt={HERO_CONTENT.screenshot.alt}
                loading="lazy"
                className="block h-auto w-full"
              />
            </div>
          </div>

          {/* Inline finding card */}
          <div className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-5">
            <div>
              <h3 className="text-base font-semibold text-[#F4F3EE]">
                2. {HERO_CONTENT.inlineScreenshot.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#9EA7A2]">
                {HERO_CONTENT.inlineScreenshot.description}
              </p>

              {/* Callout highlights */}
              <ul className="mt-4 space-y-2 text-xs text-[#9EA7A2]">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span>Pinned to the exact file & line in the PR diff</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span>Tracked by stable ID so fixed threads auto-resolve</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span>Comment-only — never posts REQUEST_CHANGES</span>
                </li>
              </ul>
            </div>

            <div className="mt-5 overflow-hidden rounded-xl bg-[#0D1117] img-frame">
              <img
                src={HERO_CONTENT.inlineScreenshot.src}
                alt={HERO_CONTENT.inlineScreenshot.alt}
                loading="lazy"
                className="block h-auto w-full"
              />
            </div>
          </div>
        </div>

        {/* Interactive PR Commands & Labels bar */}
        <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#0B0F0D] p-5 sm:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F3EE]">
                <GitPullRequest className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Talk to it right on the PR</span>
              </div>
              <p className="mt-1 text-sm text-[#8C9690]">
                Select a comment command or label to see how CodeTurtle responds.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {PR_COMMANDS.map((cmd) => {
                  const active = cmd.command === activeCommand.command
                  return (
                    <button
                      key={cmd.command}
                      type="button"
                      onClick={() => setSelectedCmd(cmd.command)}
                      className={[
                        'pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs cursor-pointer',
                        active
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                          : 'bg-[#121815] text-[#9EA7A2] ring-1 ring-white/[0.08] hover:text-[#F4F3EE]',
                      ].join(' ')}
                    >
                      {cmd.kind === 'comment' ? (
                        <MessageSquare className="h-3 w-3 opacity-75" aria-hidden="true" />
                      ) : (
                        <Tag className="h-3 w-3 opacity-75" aria-hidden="true" />
                      )}
                      <span>{cmd.command}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Live response preview */}
            <div className="w-full lg:max-w-md">
              <div className="rounded-xl bg-[#111714] p-4 ring-1 ring-white/[0.09]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeCommand.command}
                    initial={shouldReduceMotion ? false : { opacity: 0, transform: 'translateY(4px)' }}
                    animate={{ opacity: 1, transform: 'translateY(0px)' }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, transform: 'translateY(-4px)' }}
                    transition={{ duration: 0.15, ease: EASE_OUT }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-emerald-300">
                        {activeCommand.kind === 'comment' ? 'PR comment' : 'PR label'}:{' '}
                        <strong className="text-[#F4F3EE]">{activeCommand.command}</strong>
                      </span>
                      {activeResponse && (
                        <Badge variant="accent" mono>
                          {activeResponse.badge}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#D7DCD8]">
                      {activeCommand.effect}
                    </p>
                    {activeResponse && (
                      <div className="mt-3 rounded-lg bg-[#080A09] px-3 py-2 font-mono text-xs text-[#9EA7A2] ring-1 ring-white/[0.06]">
                        {activeResponse.output}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
