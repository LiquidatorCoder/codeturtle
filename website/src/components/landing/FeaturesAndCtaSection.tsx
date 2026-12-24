import { useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, ChevronDown, Github, Terminal } from 'lucide-react'
import { Button, ButtonLink, SectionHeader } from '../ui'
import { FAQ_ITEMS, FEATURE_GRID, SITE_META } from '../../data/content'

interface FeaturesAndCtaSectionProps {
  onNavigate: (to: string) => void
}

export function FeaturesAndCtaSection({
  onNavigate,
}: FeaturesAndCtaSectionProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0)

  return (
    <>
      {/* Complete Feature Index */}
      <section className="border-b border-white/[0.06] py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            title="Everything built for real engineering fleets"
            description="Every capability below is documented and configurable per repository. Click any feature to jump straight to its documentation."
          />

          <div className="mt-12 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0F0D]">
            <div className="grid grid-cols-1 divide-y divide-white/[0.07] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
              {FEATURE_GRID.map((feature, idx) => {
                const target = feature.docAnchor
                  ? `/docs/${feature.docSlug}#${feature.docAnchor}`
                  : `/docs/${feature.docSlug}`

                return (
                  <button
                    key={feature.title}
                    type="button"
                    onClick={() => onNavigate(target)}
                    className={[
                      'group flex flex-col justify-between p-6 text-left transition-colors duration-150 hover:bg-[#111714] cursor-pointer',
                      idx % 3 !== 2 ? 'lg:border-r lg:border-white/[0.07]' : '',
                      idx < 9 ? 'lg:border-b lg:border-white/[0.07]' : '',
                      idx % 2 === 0
                        ? 'sm:border-r sm:border-white/[0.07] lg:border-r'
                        : '',
                      idx < 10 ? 'sm:border-b sm:border-white/[0.07]' : '',
                    ].join(' ')}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[15px] font-semibold text-[#F4F3EE] transition-colors duration-150 group-hover:text-emerald-300">
                          {feature.title}
                        </h3>
                        <ArrowUpRight
                          className="h-4 w-4 shrink-0 text-[#4C5650] transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-400"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#8C9690]">
                        {feature.description}
                      </p>
                    </div>
                    <span className="mt-4 font-mono text-[11px] text-[#6C7670] transition-colors duration-150 group-hover:text-[#9EA7A2]">
                      /docs/{feature.docSlug}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Engineering FAQ */}
      <section className="border-b border-white/[0.06] py-20 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            title="Common engineering questions"
            description="Straight answers on subscriptions, private repo security, rate limits, and measuring usefulness."
          />

          <div className="mt-10 divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 py-4 text-left text-[15px] font-medium text-[#F4F3EE] transition-colors duration-150 hover:text-emerald-300 cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={[
                        'h-4 w-4 shrink-0 text-[#6C7670] transition-transform duration-200',
                        isOpen ? 'rotate-180 text-emerald-400' : 'rotate-0',
                      ].join(' ')}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    className={[
                      'grid transition-[grid-template-rows,opacity] duration-200',
                      isOpen
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'grid-rows-[0fr] opacity-0',
                    ].join(' ')}
                    style={{ transitionTimingFunction: 'var(--ease-out)' }}
                  >
                    <div className="overflow-hidden">
                      <p className="pb-5 pr-8 text-sm leading-relaxed text-[#9EA7A2]">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Final Closing CTA */}
      <section className="relative overflow-x-clip py-20 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[360px] bg-[radial-gradient(ellipse_60%_60%_at_50%_100%,rgba(16,185,129,0.12),transparent_70%)]"
        />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <img
            src="/assets/icon.png"
            alt="CodeTurtle icon"
            className="mx-auto h-14 w-14 rounded-2xl img-frame"
          />
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.03em] text-[#F4F3EE] sm:text-4xl">
            Put your existing AI subscriptions to work on every PR.
          </h2>
          <p className="mx-auto mt-4 max-w-[56ch] text-base leading-relaxed text-[#9EA7A2]">
            Open-source, runs in GitHub Actions with your customizable provider
            chain, cross-model verified, and $0 per seat. Merge one workflow
            file and get your first review in minutes.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="primary"
              size="lg"
              onClick={() => onNavigate('#install')}
            >
              <Terminal className="h-4 w-4" aria-hidden="true" />
              <span>Install CodeTurtle</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            <Button
              variant="secondary"
              size="lg"
              onClick={() => onNavigate('/docs/getting-started')}
            >
              <BookOpen className="h-4 w-4 text-[#9EA7A2]" aria-hidden="true" />
              <span>Explore the Docs</span>
            </Button>

            <ButtonLink
              variant="ghost"
              size="lg"
              href={SITE_META.repoUrl}
              target="_blank"
              rel="noreferrer"
            >
              <Github className="h-4 w-4" aria-hidden="true" />
              <span>GitHub</span>
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  )
}
