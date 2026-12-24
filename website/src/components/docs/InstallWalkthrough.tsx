import { useState } from 'react'
import { Check, CheckCircle2, Circle, Terminal } from 'lucide-react'
import {
  INSTALL_PREREQUISITES,
  INSTALL_STEPS,
  OPTIONAL_CONFIG_FILES,
} from '../../data/install'
import { Badge, Callout, CodeBlock } from '../ui'
import { InlineText } from './InlineText'

export function InstallWalkthrough() {
  const [platform, setPlatform] = useState<'macos' | 'linux'>('linux')
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0)
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({})
  const [activeConfigIndex, setActiveConfigIndex] = useState<number>(0)

  const currentPrereq =
    INSTALL_PREREQUISITES.find((p) => p.platform === platform) ?? INSTALL_PREREQUISITES[0]
  const currentStep = INSTALL_STEPS[activeStepIndex] ?? INSTALL_STEPS[0]
  const currentConfig = OPTIONAL_CONFIG_FILES[activeConfigIndex] ?? OPTIONAL_CONFIG_FILES[0]
  const completedCount = INSTALL_STEPS.filter((s) => completedSteps[s.id]).length

  const toggleCompleted = (stepId: string) => {
    setCompletedSteps((prev) => ({ ...prev, [stepId]: !prev[stepId] }))
  }

  return (
    <section
      id="interactive-setup"
      aria-labelledby="interactive-setup-heading"
      className="scroll-mt-24 surface-card rounded-2xl p-4 sm:p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <h2
              id="interactive-setup-heading"
              className="text-lg font-semibold tracking-[-0.02em] text-[#F4F3EE]"
            >
              Interactive installation walkthrough
            </h2>
          </div>
          <p className="text-sm text-[#9EA7A2]">
            Check prerequisites for your OS, then walk through the one-time setup steps.
          </p>
        </div>

        <Badge variant="accent" mono className="tabular-nums">
          {completedCount}/{INSTALL_STEPS.length} done
        </Badge>
      </div>

      {/* Platform prerequisites */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#9EA7A2]">
            Prerequisites by OS
          </span>

          {/* Concentric segmented control: outer rounded-xl (12px) with p-1 (4px) -> inner rounded-lg (8px) */}
          <div
            role="tablist"
            aria-label="Operating system"
            className="inline-flex rounded-xl bg-[#080A09] p-1 shadow-[0_0_0_1px_rgba(244,243,238,0.09)]"
          >
            {INSTALL_PREREQUISITES.map((item) => {
              const selected = item.platform === platform
              return (
                <button
                  key={item.platform}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setPlatform(item.platform)}
                  className={[
                    'pressable h-8 rounded-lg px-3 text-xs font-medium cursor-pointer transition-colors duration-150',
                    selected
                      ? 'bg-[#18211C] text-[#F4F3EE] shadow-[0_0_0_1px_rgba(16,185,129,0.28)]'
                      : 'text-[#9EA7A2] hover:text-[#F4F3EE]',
                  ].join(' ')}
                >
                  {item.platform === 'macos' ? 'macOS' : 'Linux'}
                </button>
              )
            })}
          </div>
        </div>

        <div className="rounded-xl bg-[#0B0F0D] p-4 shadow-[0_0_0_1px_rgba(244,243,238,0.07)] space-y-3">
          <p className="text-xs font-medium text-[#D7DCD8]">{currentPrereq.label}</p>
          <ul className="space-y-2 pl-0 list-none">
            {currentPrereq.requirements.map((req, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-[#C6CEC9]">
                <Check
                  className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <InlineText text={req} />
                </span>
              </li>
            ))}
          </ul>

          {currentPrereq.installHint && (
            <div className="pt-1">
              <CodeBlock
                code={currentPrereq.installHint}
                language="bash"
                filename="Ubuntu / Debian host dependencies"
                compact
              />
            </div>
          )}
        </div>
      </div>

      {/* Step selector */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Installation steps"
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {INSTALL_STEPS.map((step, idx) => {
            const isActive = idx === activeStepIndex
            const isDone = Boolean(completedSteps[step.id])
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveStepIndex(idx)}
                className={[
                  'pressable flex min-h-[56px] flex-col items-start justify-center gap-1 rounded-xl px-3 py-2.5 text-left cursor-pointer transition-colors duration-150',
                  isActive
                    ? 'bg-[#141D18] text-[#F4F3EE] shadow-[0_0_0_1px_rgba(16,185,129,0.38)]'
                    : 'bg-[#0B0F0D] text-[#9EA7A2] shadow-[0_0_0_1px_rgba(244,243,238,0.07)] hover:bg-[#101613] hover:text-[#F4F3EE]',
                ].join(' ')}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                    Step {step.step}
                  </span>
                  {isDone && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-emerald-400 shrink-0"
                      aria-label="Completed"
                    />
                  )}
                </div>
                <span className="text-xs font-semibold leading-snug line-clamp-1">
                  {step.id === 'credentials'
                    ? 'Seed logins'
                    : step.id === 'workflow'
                      ? 'Add workflow'
                      : step.id === 'provider-order'
                        ? 'Provider chain'
                        : 'Trigger & verify'}
                </span>
              </button>
            )
          })}
        </div>

        {/* Active step detail panel */}
        <div
          role="tabpanel"
          aria-label={`Step ${currentStep.step}: ${currentStep.title}`}
          className="rounded-xl bg-[#0B0F0D] p-4 sm:p-5 shadow-[0_0_0_1px_rgba(244,243,238,0.08)] space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/15 font-mono text-[11px] font-semibold text-emerald-400 tabular-nums">
                  {currentStep.step}
                </span>
                <h3 className="text-base font-semibold tracking-[-0.01em] text-[#F4F3EE]">
                  {currentStep.title}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-[#C6CEC9] text-pretty">
                <InlineText text={currentStep.detail} />
              </p>
            </div>

            <button
              type="button"
              onClick={() => toggleCompleted(currentStep.id)}
              className={[
                'pressable inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-medium cursor-pointer transition-colors duration-150 shrink-0',
                completedSteps[currentStep.id]
                  ? 'bg-emerald-500/15 text-emerald-300 shadow-[0_0_0_1px_rgba(16,185,129,0.35)]'
                  : 'bg-[#141A17] text-[#C6CEC9] shadow-[0_0_0_1px_rgba(244,243,238,0.1)] hover:text-[#F4F3EE]',
              ].join(' ')}
            >
              {completedSteps[currentStep.id] ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-[#6C7670]" aria-hidden="true" />
              )}
              <span>{completedSteps[currentStep.id] ? 'Completed' : 'Mark done'}</span>
            </button>
          </div>

          {currentStep.command && (
            <CodeBlock
              code={currentStep.command}
              language={currentStep.language ?? 'bash'}
              filename={currentStep.filename}
              showLineNumbers={currentStep.id === 'workflow'}
              compact={currentStep.id !== 'workflow'}
            />
          )}

          {currentStep.note && (
            <Callout variant="tip" title="Good to know">
              <InlineText text={currentStep.note} />
            </Callout>
          )}

          {/* Step footer navigation */}
          <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
            <button
              type="button"
              disabled={activeStepIndex === 0}
              onClick={() => setActiveStepIndex((i) => Math.max(0, i - 1))}
              className="pressable inline-flex h-9 items-center rounded-lg px-3 text-xs font-medium text-[#9EA7A2] hover:bg-white/[0.05] hover:text-[#F4F3EE] disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors duration-150"
            >
              ← Previous step
            </button>
            <button
              type="button"
              disabled={activeStepIndex === INSTALL_STEPS.length - 1}
              onClick={() =>
                setActiveStepIndex((i) => Math.min(INSTALL_STEPS.length - 1, i + 1))
              }
              className="pressable inline-flex h-9 items-center rounded-lg bg-[#141A17] px-3 text-xs font-medium text-[#F4F3EE] shadow-[0_0_0_1px_rgba(244,243,238,0.1)] hover:bg-[#1B231F] disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors duration-150"
            >
              Next step →
            </button>
          </div>
        </div>
      </div>

      {/* Optional base-branch config starter files */}
      <div className="space-y-3 border-t border-white/[0.07] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#9EA7A2]">
            Optional starter files (read from base branch)
          </span>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Optional config files">
            {OPTIONAL_CONFIG_FILES.map((file, idx) => {
              const selected = idx === activeConfigIndex
              return (
                <button
                  key={file.path}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveConfigIndex(idx)}
                  className={[
                    'pressable h-8 rounded-lg px-2.5 font-mono text-[11px] cursor-pointer transition-colors duration-150',
                    selected
                      ? 'bg-emerald-500/12 text-emerald-300 shadow-[0_0_0_1px_rgba(16,185,129,0.3)]'
                      : 'bg-[#0B0F0D] text-[#9EA7A2] shadow-[0_0_0_1px_rgba(244,243,238,0.08)] hover:text-[#F4F3EE]',
                  ].join(' ')}
                >
                  {file.path.replace('.github/', '')}
                </button>
              )
            })}
          </div>
        </div>

        <p className="text-sm text-[#9EA7A2]">{currentConfig.purpose}</p>
        <CodeBlock
          code={currentConfig.snippet}
          language={currentConfig.language}
          filename={currentConfig.path}
          compact
        />
      </div>
    </section>
  )
}
