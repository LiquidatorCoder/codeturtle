import { useState } from 'react'
import { ArrowRight, BookOpen, Check, Terminal } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Badge, Button, CodeBlock, SectionHeader } from '../ui'
import {
  INSTALL_PREREQUISITES,
  INSTALL_STEPS,
  QUICK_START_SNIPPET,
} from '../../data/install'

interface InstallSectionProps {
  onNavigate: (to: string) => void
}

type InstallMode = 'quick' | 'walkthrough'

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

export function InstallSection({ onNavigate }: InstallSectionProps) {
  const [mode, setMode] = useState<InstallMode>('quick')
  const [activeStep, setActiveStep] = useState(1)
  const [platform, setPlatform] = useState<'macos' | 'linux'>('linux')
  const shouldReduceMotion = useReducedMotion()

  const selectedStep =
    INSTALL_STEPS.find((s) => s.step === activeStep) ?? INSTALL_STEPS[0]
  const selectedPrereq =
    INSTALL_PREREQUISITES.find((p) => p.platform === platform) ??
    INSTALL_PREREQUISITES[0]

  return (
    <section
      id="install"
      className="border-b border-white/[0.06] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeader
            title="Up and running in minutes"
            description="Seed your provider logins once, drop in the GitHub Actions workflow, and optionally customize your per-repo provider order. SHA-256-pinned CLIs download automatically."
          />

          <div
            role="tablist"
            aria-label="Installation view"
            className="inline-flex self-start rounded-lg bg-[#0E1210] p-1 ring-1 ring-white/[0.09] lg:self-auto"
          >
            {(
              [
                { id: 'quick', label: '3-command quick start' },
                { id: 'walkthrough', label: 'Step-by-step + YAML' },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setMode(tab.id)}
                  className={[
                    'pressable min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer',
                    active
                      ? 'bg-[#1B231F] text-[#F4F3EE] ring-1 ring-emerald-500/35'
                      : 'text-[#9EA7A2] hover:text-[#F4F3EE]',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Main install panel (8 cols) */}
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait" initial={false}>
              {mode === 'quick' ? (
                <motion.div
                  key="quick"
                  initial={shouldReduceMotion ? false : { opacity: 0, transform: 'translateY(6px)' }}
                  animate={{ opacity: 1, transform: 'translateY(0px)' }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, transform: 'translateY(-4px)' }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  className="space-y-4"
                >
                  <CodeBlock
                    code={QUICK_START_SNIPPET}
                    language="bash"
                    filename="quick-start.sh"
                  />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {INSTALL_STEPS.slice(0, 3).map((step) => (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => {
                          setActiveStep(step.step)
                          setMode('walkthrough')
                        }}
                        className="pressable rounded-xl bg-[#0E1210] p-4 text-left ring-1 ring-white/[0.07] hover:ring-white/15 cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-emerald-400 tabular-nums">
                            Step 0{step.step}
                          </span>
                          <ArrowRight
                            className="h-3.5 w-3.5 text-[#6C7670]"
                            aria-hidden="true"
                          />
                        </div>
                        <div className="mt-2 text-sm font-semibold text-[#F4F3EE]">
                          {step.title}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#8C9690]">
                          {step.summary}
                        </p>
                      </button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="walkthrough"
                  initial={shouldReduceMotion ? false : { opacity: 0, transform: 'translateY(6px)' }}
                  animate={{ opacity: 1, transform: 'translateY(0px)' }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, transform: 'translateY(-4px)' }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  className="surface-card rounded-2xl p-5 sm:p-6"
                >
                  {/* Step tabs */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {INSTALL_STEPS.map((step) => {
                      const active = step.step === activeStep
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => setActiveStep(step.step)}
                          className={[
                            'pressable flex flex-col items-start rounded-lg px-3 py-2.5 text-left cursor-pointer',
                            active
                              ? 'bg-emerald-500/12 text-[#F4F3EE] ring-1 ring-emerald-500/40'
                              : 'bg-[#0B0F0D] text-[#8C9690] ring-1 ring-white/[0.07] hover:text-[#F4F3EE]',
                          ].join(' ')}
                        >
                          <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                            0{step.step}
                          </span>
                          <span className="mt-0.5 line-clamp-1 text-xs font-medium">
                            {step.title}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Active step details */}
                  <div className="mt-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="accent" mono>
                        Step {selectedStep.step} of {INSTALL_STEPS.length}
                      </Badge>
                      <h3 className="text-base font-semibold text-[#F4F3EE]">
                        {selectedStep.title}
                      </h3>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#9EA7A2]">
                      {selectedStep.detail}
                    </p>

                    {selectedStep.command && (
                      <div className="mt-4">
                        <CodeBlock
                          code={selectedStep.command}
                          language={selectedStep.language ?? 'bash'}
                          filename={selectedStep.filename}
                          compact={selectedStep.id === 'workflow'}
                        />
                      </div>
                    )}

                    {selectedStep.note && (
                      <p className="mt-3 text-xs leading-relaxed text-[#8C9690]">
                        {selectedStep.note}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Prerequisites sidebar (4 cols) */}
          <div className="surface-card rounded-2xl p-6 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F3EE]">
                <Terminal className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Prerequisites</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-lg bg-[#080A09] p-1 ring-1 ring-white/[0.08]">
              {INSTALL_PREREQUISITES.map((group) => {
                const active = group.platform === platform
                return (
                  <button
                    key={group.platform}
                    type="button"
                    onClick={() => setPlatform(group.platform)}
                    className={[
                      'min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer',
                      active
                        ? 'bg-[#1B231F] text-[#F4F3EE] ring-1 ring-white/10'
                        : 'text-[#8C9690] hover:text-[#F4F3EE]',
                    ].join(' ')}
                  >
                    {group.platform === 'macos' ? 'macOS' : 'Linux / WSL2'}
                  </button>
                )
              })}
            </div>

            <p className="mt-4 font-mono text-xs text-emerald-400">
              {selectedPrereq.label}
            </p>

            <ul className="mt-3 space-y-2.5 text-sm text-[#9EA7A2]">
              {selectedPrereq.requirements.map((req) => (
                <li key={req} className="flex items-start gap-2.5">
                  <Check
                    className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className="leading-snug">{req}</span>
                </li>
              ))}
            </ul>

            {selectedPrereq.installHint && (
              <div className="mt-4">
                <CodeBlock
                  code={selectedPrereq.installHint}
                  language="bash"
                  compact
                />
              </div>
            )}

            <div className="mt-6 border-t border-white/[0.07] pt-5">
              <Button
                variant="secondary"
                size="md"
                className="w-full"
                onClick={() => onNavigate('/docs/getting-started')}
              >
                <BookOpen className="h-4 w-4 text-[#9EA7A2]" aria-hidden="true" />
                <span>Full Getting Started guide</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
