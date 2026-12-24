import { useState } from 'react'
import { ArrowRight, BookOpen, Check, ExternalLink, Github, Terminal } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Badge, Button, ButtonLink } from '../ui'
import { HERO_CONTENT, SITE_META } from '../../data/content'

interface HeroSectionProps {
  onNavigate: (to: string) => void
}

type ShowcaseTab = 'summary' | 'inline'

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

export function HeroSection({ onNavigate }: HeroSectionProps) {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('summary')
  const shouldReduceMotion = useReducedMotion()

  const enterProps = (delay: number) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, transform: 'translateY(12px)' },
          animate: { opacity: 1, transform: 'translateY(0px)' },
          transition: { duration: 0.42, delay, ease: EASE_OUT },
        }

  return (
    <section className="relative overflow-x-clip border-b border-white/[0.06] bg-grid-subtle">
      {/* Subtle architectural emerald atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_70%_55%_at_50%_-10%,rgba(16,185,129,0.14),transparent_70%)]"
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8">
        <div className="max-w-3xl">
          <motion.div {...enterProps(0)} className="flex flex-wrap items-center gap-2.5">
            <Badge variant="accent" mono>
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                aria-hidden="true"
              />
              {HERO_CONTENT.badge}
            </Badge>
            <a
              href={SITE_META.releaseUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs text-[#9EA7A2] transition-colors duration-150 hover:text-[#F4F3EE]"
            >
              <span>Releases</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </motion.div>

          <motion.h1
            {...enterProps(0.05)}
            className="mt-6 text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F4F3EE] sm:text-5xl lg:text-[3.75rem]"
          >
            {HERO_CONTENT.headline}
          </motion.h1>

          <motion.p
            {...enterProps(0.1)}
            className="mt-5 max-w-[60ch] text-base leading-relaxed text-[#9EA7A2] sm:text-lg"
          >
            {HERO_CONTENT.subheadline}
          </motion.p>

          <motion.div
            {...enterProps(0.15)}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <Button
              variant="primary"
              size="lg"
              onClick={() => onNavigate(HERO_CONTENT.primaryCta.to)}
            >
              <Terminal className="h-4 w-4" aria-hidden="true" />
              <span>{HERO_CONTENT.primaryCta.label}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            <Button
              variant="secondary"
              size="lg"
              onClick={() => onNavigate(HERO_CONTENT.secondaryCta.to)}
            >
              <BookOpen className="h-4 w-4 text-[#9EA7A2]" aria-hidden="true" />
              <span>{HERO_CONTENT.secondaryCta.label}</span>
            </Button>

            <ButtonLink
              variant="ghost"
              size="lg"
              href={SITE_META.repoUrl}
              target="_blank"
              rel="noreferrer"
            >
              <Github className="h-4 w-4" aria-hidden="true" />
              <span>View on GitHub</span>
            </ButtonLink>
          </motion.div>

          {/* Trust & constraint strip */}
          <motion.ul
            {...enterProps(0.2)}
            className="mt-8 grid grid-cols-1 gap-x-6 gap-y-2.5 border-t border-white/[0.07] pt-6 text-sm text-[#9EA7A2] sm:grid-cols-2"
          >
            {HERO_CONTENT.proofItems.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400"
                  aria-hidden="true"
                >
                  <Check className="h-2.5 w-2.5 stroke-[2.75]" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </motion.ul>
        </div>

        {/* Real PR Review Showcase */}
        <motion.div {...enterProps(0.24)} className="mt-12 sm:mt-14">
          <div className="surface-elevated overflow-hidden rounded-2xl p-2 sm:p-2.5">
            {/* Browser / PR chrome bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-2.5 pb-2.5 pt-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/icon.png"
                  alt=""
                  className="h-5 w-5 rounded-[5px] img-frame shrink-0"
                />
                <span className="truncate font-mono text-xs text-[#D7DCD8]">
                  LiquidatorCoder/codeturtle · {HERO_CONTENT.screenshot.prLabel}
                </span>
                <a
                  href={HERO_CONTENT.screenshot.prUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hidden items-center gap-1 font-mono text-xs text-emerald-400 transition-colors duration-150 hover:text-emerald-300 sm:inline-flex"
                >
                  <span>Inspect PR</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>

              {/* Segmented view toggle */}
              <div
                role="tablist"
                aria-label="PR review screenshot view"
                className="inline-flex items-center rounded-lg bg-[#080A09] p-1 ring-1 ring-white/[0.08]"
              >
                {(
                  [
                    { id: 'summary', label: 'Review summary' },
                    { id: 'inline', label: 'Inline finding' },
                  ] as const
                ).map((tab) => {
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={[
                        'relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer min-h-[32px]',
                        isActive ? 'text-[#F4F3EE]' : 'text-[#9EA7A2] hover:text-[#F4F3EE]',
                      ].join(' ')}
                    >
                      {isActive && (
                        <motion.span
                          layoutId={shouldReduceMotion ? undefined : 'hero-showcase-pill'}
                          transition={{ type: 'spring', duration: 0.28, bounce: 0 }}
                          className="absolute inset-0 rounded-md bg-[#1B231F] ring-1 ring-white/10"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Screenshot viewport with concentric inner radius (rounded-2xl - p-2 => rounded-lg) */}
            <div className="relative overflow-hidden rounded-lg bg-[#0D1117] img-frame">
              <AnimatePresence mode="wait" initial={false}>
                {activeTab === 'summary' ? (
                  <motion.div
                    key="summary"
                    initial={shouldReduceMotion ? false : { opacity: 0, transform: 'scale(0.99)' }}
                    animate={{ opacity: 1, transform: 'scale(1)' }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, transform: 'scale(0.99)' }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                  >
                    <img
                      src={HERO_CONTENT.screenshot.src}
                      alt={HERO_CONTENT.screenshot.alt}
                      className="block h-auto w-full object-cover"
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="inline"
                    initial={shouldReduceMotion ? false : { opacity: 0, transform: 'scale(0.99)' }}
                    animate={{ opacity: 1, transform: 'scale(1)' }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, transform: 'scale(0.99)' }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                  >
                    <img
                      src={HERO_CONTENT.inlineScreenshot.src}
                      alt={HERO_CONTENT.inlineScreenshot.alt}
                      className="block h-auto w-full object-cover"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Caption footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 pb-1 pt-2.5 text-xs text-[#6C7670]">
              <span>
                {activeTab === 'summary'
                  ? HERO_CONTENT.screenshot.caption
                  : 'Line-pinned finding with severity, category, explanation, and concrete fix.'}
              </span>
              <span className="font-mono text-[#9EA7A2]">
                Antigravity · Codex · Grok · Claude · Verified before posting
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
