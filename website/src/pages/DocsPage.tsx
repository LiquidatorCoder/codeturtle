import { useCallback, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock, Link2, PanelLeft } from 'lucide-react'
import { DOC_GUIDES, getDocGuide } from '../data/docs'
import { Badge } from '../components/ui'
import {
  DocBlockRenderer,
  DocsSidebar,
  DocsToc,
  InstallWalkthrough,
  MobileDocsToc,
} from '../components/docs'
import type { TocItem } from '../components/docs'

export interface DocsPageProps {
  slug: string
  onNavigate: (to: string) => void
}

export function DocsPage({ slug, onNavigate }: DocsPageProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [copiedAnchor, setCopiedAnchor] = useState<string | null>(null)

  const guide = getDocGuide(slug)
  const guideIndex = DOC_GUIDES.findIndex((g) => g.slug === guide.slug)
  const prevGuide = guideIndex > 0 ? DOC_GUIDES[guideIndex - 1] : null
  const nextGuide =
    guideIndex >= 0 && guideIndex < DOC_GUIDES.length - 1
      ? DOC_GUIDES[guideIndex + 1]
      : null

  const tocItems = useMemo<readonly TocItem[]>(() => {
    const base = guide.sections.map((s) => ({ id: s.id, heading: s.heading }))
    if (guide.slug === 'getting-started') {
      return [{ id: 'interactive-setup', heading: 'Interactive setup' }, ...base]
    }
    return base
  }, [guide])

  const handleCopyAnchor = useCallback(
    async (sectionId: string) => {
      const targetPath = `/docs/${guide.slug}#${sectionId}`
      onNavigate(targetPath)
      const fullUrl = `${window.location.origin}${targetPath}`
      try {
        await navigator.clipboard.writeText(fullUrl)
      } catch {
        // Ignore clipboard errors in restricted contexts
      }
      setCopiedAnchor(sectionId)
      window.setTimeout(() => {
        setCopiedAnchor((prev) => (prev === sectionId ? null : prev))
      }, 1600)
    },
    [guide.slug, onNavigate],
  )

  const handleGuideLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onNavigate(to)
  }

  return (
    <div className="relative min-h-[calc(100dvh-4rem)] bg-[#080A09]">
      {/* Mobile sticky docs bar */}
      <div className="sticky top-16 z-30 flex h-12 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#080A09]/92 px-4 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="pressable -ml-2 inline-flex h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-[#E6ECE8] hover:bg-white/[0.05] cursor-pointer"
        >
          <PanelLeft className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>Guides</span>
        </button>

        <div className="flex items-center gap-1.5 min-w-0 text-xs text-[#9EA7A2]">
          <span className="font-mono uppercase tracking-wider text-[#6C7670] shrink-0">
            {guide.category}
          </span>
          <span className="text-[#4C5650]" aria-hidden="true">
            /
          </span>
          <span className="truncate font-medium text-[#D7DCD8]">{guide.shortTitle}</span>
        </div>
      </div>

      {/* 3-column desktop container */}
      <div className="mx-auto flex w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <DocsSidebar
          activeSlug={guide.slug}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNavigate={onNavigate}
          mobileOpen={mobileSidebarOpen}
          onMobileClose={() => setMobileSidebarOpen(false)}
        />

        {/* Center prose column */}
        <article className="min-w-0 flex-1 py-8 sm:py-10 lg:px-10 xl:px-12">
          <div className="mx-auto w-full max-w-[70ch]">
            {/* Breadcrumb & metadata */}
            <header className="mb-8 border-b border-white/[0.08] pb-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="accent" mono>
                  {guide.category}
                </Badge>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#8B9590] tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[#6C7670]" aria-hidden="true" />
                  {guide.readingTime}
                </span>
              </div>

              <h1 className="text-[clamp(1.85rem,3vw,2.5rem)] font-bold leading-[1.12] tracking-[-0.03em] text-[#F4F3EE]">
                {guide.title}
              </h1>

              <p className="text-[17px] leading-[1.6] text-[#A9B2AD] text-pretty">
                {guide.summary}
              </p>
            </header>

            {/* Mobile / tablet collapsible TOC */}
            <MobileDocsToc guide={guide} items={tocItems} onNavigate={onNavigate} />

            {/* Interactive installation walkthrough on Getting Started */}
            {guide.slug === 'getting-started' && (
              <div className="mb-12">
                <InstallWalkthrough />
              </div>
            )}

            {/* Guide sections */}
            <div className="space-y-12">
              {guide.sections.map((section) => {
                const isCopied = copiedAnchor === section.id
                return (
                  <section
                    key={section.id}
                    id={section.id}
                    aria-labelledby={`heading-${section.id}`}
                    className="scroll-mt-24 space-y-4"
                  >
                    <div className="group flex items-center gap-2">
                      <h2
                        id={`heading-${section.id}`}
                        className="text-[1.35rem] sm:text-[1.5rem] font-semibold leading-[1.22] tracking-[-0.02em] text-[#F4F3EE]"
                      >
                        {section.heading}
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleCopyAnchor(section.id)}
                        aria-label={`Copy link to ${section.heading}`}
                        title={isCopied ? 'Link copied' : 'Copy section link'}
                        className={[
                          'pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6C7670] hover:bg-white/[0.06] hover:text-emerald-400 cursor-pointer transition-opacity duration-150',
                          isCopied
                            ? 'opacity-100 text-emerald-400'
                            : 'opacity-45 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100',
                        ].join(' ')}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <div className="space-y-4">
                      {section.blocks.map((block, blockIdx) => (
                        <DocBlockRenderer key={blockIdx} block={block} />
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>

            {/* Previous / Next guide footer navigation */}
            <nav
              aria-label="Guide pagination"
              className="mt-14 grid gap-3 border-t border-white/[0.08] pt-8 sm:grid-cols-2"
            >
              {prevGuide ? (
                <a
                  href={`/docs/${prevGuide.slug}`}
                  onClick={(e) => handleGuideLink(e, `/docs/${prevGuide.slug}`)}
                  className="surface-card group flex flex-col items-start gap-1.5 rounded-xl p-4 transition-colors duration-150 hover:bg-[#131916]"
                >
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#8B9590]">
                    <ArrowLeft
                      className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
                      aria-hidden="true"
                    />
                    <span>Previous</span>
                  </span>
                  <span className="text-[15px] font-semibold text-[#F4F3EE] group-hover:text-emerald-300 transition-colors duration-150">
                    {prevGuide.title}
                  </span>
                </a>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextGuide ? (
                <a
                  href={`/docs/${nextGuide.slug}`}
                  onClick={(e) => handleGuideLink(e, `/docs/${nextGuide.slug}`)}
                  className="surface-card group flex flex-col items-end gap-1.5 rounded-xl p-4 text-right transition-colors duration-150 hover:bg-[#131916]"
                >
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#8B9590]">
                    <span>Next</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="text-[15px] font-semibold text-[#F4F3EE] group-hover:text-emerald-300 transition-colors duration-150">
                    {nextGuide.title}
                  </span>
                </a>
              ) : (
                <div className="hidden sm:block" />
              )}
            </nav>
          </div>
        </article>

        {/* Right sticky Table of Contents */}
        <DocsToc guide={guide} items={tocItems} onNavigate={onNavigate} />
      </div>
    </div>
  )
}
