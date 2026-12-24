import { useEffect, useMemo, useRef } from 'react'
import { FileText, Search, X } from 'lucide-react'
import { DOC_CATEGORIES, DOC_GUIDES } from '../../data/docs'
import type { DocBlock, DocGuide, DocSection } from '../../data/docs'

export interface DocsSidebarProps {
  activeSlug: DocGuide['slug']
  searchQuery: string
  onSearchChange: (value: string) => void
  onNavigate: (to: string) => void
  mobileOpen: boolean
  onMobileClose: () => void
}

function blockMatchesQuery(block: DocBlock, q: string): boolean {
  switch (block.type) {
    case 'paragraph':
      return block.text.toLowerCase().includes(q)
    case 'list':
      return block.items.some((item) => item.toLowerCase().includes(q))
    case 'code':
      return (
        block.code.toLowerCase().includes(q) ||
        (block.filename?.toLowerCase().includes(q) ?? false)
      )
    case 'callout':
      return (
        block.text.toLowerCase().includes(q) ||
        (block.title?.toLowerCase().includes(q) ?? false)
      )
    case 'steps':
      return block.items.some(
        (item) =>
          item.title.toLowerCase().includes(q) || item.detail.toLowerCase().includes(q),
      )
    case 'table':
      return (
        block.headers.some((h) => h.toLowerCase().includes(q)) ||
        block.rows.some((row) => row.some((cell) => cell.toLowerCase().includes(q)))
      )
  }
}

interface SearchMatch {
  guide: DocGuide
  matchedSections: DocSection[]
}

function SidebarContent({
  activeSlug,
  searchQuery,
  onSearchChange,
  onNavigate,
  onAfterNavigate,
  searchInputRef,
}: {
  activeSlug: DocGuide['slug']
  searchQuery: string
  onSearchChange: (value: string) => void
  onNavigate: (to: string) => void
  onAfterNavigate?: () => void
  searchInputRef?: React.RefObject<HTMLInputElement | null>
}) {
  const normalizedQuery = searchQuery.trim().toLowerCase()

  const searchMatches = useMemo<SearchMatch[] | null>(() => {
    if (!normalizedQuery) return null
    const results: SearchMatch[] = []

    for (const guide of DOC_GUIDES) {
      const guideMetaHit =
        guide.title.toLowerCase().includes(normalizedQuery) ||
        guide.summary.toLowerCase().includes(normalizedQuery) ||
        guide.category.toLowerCase().includes(normalizedQuery)

      const matchedSections = guide.sections.filter(
        (section) =>
          section.heading.toLowerCase().includes(normalizedQuery) ||
          section.blocks.some((b) => blockMatchesQuery(b, normalizedQuery)),
      )

      if (guideMetaHit || matchedSections.length > 0) {
        results.push({ guide, matchedSections })
      }
    }
    return results
  }, [normalizedQuery])

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onNavigate(to)
    onAfterNavigate?.()
  }

  return (
    <div className="flex h-full flex-col">
      {/* Search box */}
      <div className="pb-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6C7670]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                e.stopPropagation()
                onSearchChange('')
              }
            }}
            placeholder="Filter docs..."
            aria-label="Filter documentation guides and sections"
            className="h-10 w-full rounded-xl bg-[#0E1210] pl-9 pr-9 text-sm text-[#F4F3EE] placeholder:text-[#6C7670] shadow-[0_0_0_1px_rgba(244,243,238,0.09)] focus:shadow-[0_0_0_1px_rgba(16,185,129,0.45)] focus:outline-none transition-shadow duration-150 [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#9EA7A2] hover:bg-white/[0.06] hover:text-[#F4F3EE] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-white/[0.1] bg-[#141A17] px-1.5 py-0.5 font-mono text-[10px] text-[#6C7670]"
            >
              /
            </kbd>
          )}
        </div>
      </div>

      {/* Navigation list */}
      <nav
        aria-label="Documentation guides"
        className="flex-1 overflow-y-auto thin-scrollbar pr-1 pb-6 space-y-6"
      >
        {searchMatches ? (
          searchMatches.length === 0 ? (
            <div className="rounded-xl bg-[#0E1210] p-4 shadow-[0_0_0_1px_rgba(244,243,238,0.07)] space-y-2">
              <p className="text-sm font-medium text-[#F4F3EE]">No matching guides</p>
              <p className="text-xs leading-relaxed text-[#9EA7A2]">
                Try searching for a command (<code className="font-mono text-[#D7DCD8]">doctor</code>,{' '}
                <code className="font-mono text-[#D7DCD8]">/review</code>), config key, or provider name.
              </p>
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="pressable mt-1 inline-flex h-8 items-center rounded-lg bg-[#141A17] px-2.5 text-xs font-medium text-emerald-400 hover:bg-[#1B231F] cursor-pointer"
              >
                Reset filter
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="px-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#6C7670] tabular-nums">
                {searchMatches.length} {searchMatches.length === 1 ? 'guide' : 'guides'} matched
              </p>
              {searchMatches.map(({ guide, matchedSections }) => {
                const isActive = guide.slug === activeSlug
                return (
                  <div key={guide.slug} className="space-y-1">
                    <a
                      href={`/docs/${guide.slug}`}
                      onClick={(e) => handleNav(e, `/docs/${guide.slug}`)}
                      className={[
                        'flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150',
                        isActive
                          ? 'bg-emerald-500/12 text-emerald-300 shadow-[inset_2px_0_0_0_#10B981]'
                          : 'text-[#E6ECE8] hover:bg-white/[0.04]',
                      ].join(' ')}
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                      <span className="truncate">{guide.shortTitle}</span>
                    </a>
                    {matchedSections.length > 0 && (
                      <ul className="ml-4 border-l border-white/[0.08] pl-2.5 space-y-0.5 list-none">
                        {matchedSections.slice(0, 4).map((sec) => (
                          <li key={sec.id}>
                            <a
                              href={`/docs/${guide.slug}#${sec.id}`}
                              onClick={(e) =>
                                handleNav(e, `/docs/${guide.slug}#${sec.id}`)
                              }
                              className="block truncate rounded-md px-2 py-1.5 text-xs text-[#9EA7A2] hover:bg-white/[0.04] hover:text-[#F4F3EE] transition-colors duration-150"
                            >
                              {sec.heading}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          )
        ) : (
          DOC_CATEGORIES.map((category) => {
            const guides = DOC_GUIDES.filter((g) => g.category === category)
            if (guides.length === 0) return null
            return (
              <div key={category} className="space-y-1.5">
                <p className="px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6C7670]">
                  {category}
                </p>
                <ul className="space-y-0.5 list-none pl-0">
                  {guides.map((guide) => {
                    const isActive = guide.slug === activeSlug
                    return (
                      <li key={guide.slug}>
                        <a
                          href={`/docs/${guide.slug}`}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={(e) => handleNav(e, `/docs/${guide.slug}`)}
                          className={[
                            'flex min-h-[36px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors duration-150',
                            isActive
                              ? 'bg-emerald-500/[0.11] font-medium text-[#F4F3EE] shadow-[inset_2px_0_0_0_#10B981]'
                              : 'text-[#9EA7A2] hover:bg-white/[0.04] hover:text-[#F4F3EE]',
                          ].join(' ')}
                        >
                          <span className="truncate">{guide.shortTitle}</span>
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })
        )}
      </nav>
    </div>
  )
}

export function DocsSidebar({
  activeSlug,
  searchQuery,
  onSearchChange,
  onNavigate,
  mobileOpen,
  onMobileClose,
}: DocsSidebarProps) {
  const desktopSearchRef = useRef<HTMLInputElement | null>(null)

  // Press "/" to focus docs search (only when not already typing in an input/textarea)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileOpen) {
        onMobileClose()
        return
      }
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      if (desktopSearchRef.current && desktopSearchRef.current.offsetParent !== null) {
        e.preventDefault()
        desktopSearchRef.current.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen, onMobileClose])

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [mobileOpen])

  return (
    <>
      {/* Desktop sticky sidebar */}
      <aside
        aria-label="Documentation sidebar"
        className="hidden lg:block lg:w-[256px] xl:w-[264px] shrink-0 border-r border-white/[0.07]"
      >
        <div className="sticky top-16 h-[calc(100dvh-4rem)] pt-6 pr-5">
          <SidebarContent
            activeSlug={activeSlug}
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onNavigate={onNavigate}
            searchInputRef={desktopSearchRef}
          />
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      <div
        aria-hidden={!mobileOpen}
        className={[
          'fixed inset-0 z-50 lg:hidden transition-opacity duration-200',
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
        ].join(' ')}
      >
        {/* Backdrop */}
        <div
          onClick={onMobileClose}
          className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
        />

        {/* Drawer panel */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Documentation navigation"
          style={{
            transitionTimingFunction: 'var(--ease-drawer)',
          }}
          className={[
            'absolute inset-y-0 left-0 flex w-[min(320px,86vw)] flex-col border-r border-white/[0.09] bg-[#080A09] px-4 pt-4 pb-6 shadow-2xl transition-transform duration-250',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
          ].join(' ')}
        >
          <div className="mb-4 flex items-center justify-between border-b border-white/[0.07] pb-3">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-[#9EA7A2]">
              Documentation
            </span>
            <button
              type="button"
              onClick={onMobileClose}
              aria-label="Close documentation navigation"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#C6CEC9] hover:bg-white/[0.06] hover:text-[#F4F3EE] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="min-h-0 flex-1">
            <SidebarContent
              activeSlug={activeSlug}
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
              onNavigate={onNavigate}
              onAfterNavigate={onMobileClose}
            />
          </div>
        </div>
      </div>
    </>
  )
}
