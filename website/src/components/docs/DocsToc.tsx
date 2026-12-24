import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronDown, List } from 'lucide-react'
import { SITE_META } from '../../data/content'
import type { DocGuide } from '../../data/docs'

export interface TocItem {
  id: string
  heading: string
}

export interface DocsTocProps {
  guide: DocGuide
  items: readonly TocItem[]
  onNavigate: (to: string) => void
}

function useActiveSectionId(items: readonly TocItem[]): string {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '')

  useEffect(() => {
    setActiveId(items[0]?.id ?? '')
  }, [items])

  useEffect(() => {
    if (items.length === 0) return

    const ids = items.map((i) => i.id)
    const getElements = () =>
      ids
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null)

    const updateFromScroll = () => {
      const elements = getElements()
      if (elements.length === 0) return

      // If near the bottom of the document, highlight the last section
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 40
      ) {
        setActiveId(elements[elements.length - 1].id)
        return
      }

      const threshold = 132
      let current = elements[0].id
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= threshold) {
          current = el.id
        } else {
          break
        }
      }
      setActiveId(current)
    }

    const observer = new IntersectionObserver(
      () => {
        updateFromScroll()
      },
      {
        rootMargin: '-96px 0px -65% 0px',
        threshold: [0, 1],
      },
    )

    const elements = getElements()
    for (const el of elements) {
      observer.observe(el)
    }

    window.addEventListener('scroll', updateFromScroll, { passive: true })
    updateFromScroll()

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', updateFromScroll)
    }
  }, [items])

  return activeId
}

export function DocsToc({ guide, items, onNavigate }: DocsTocProps) {
  const activeId = useActiveSectionId(items)

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onNavigate(`/docs/${guide.slug}#${id}`)
  }

  return (
    <aside
      aria-label="On this page"
      className="hidden xl:block xl:w-[224px] shrink-0"
    >
      <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto thin-scrollbar pl-2">
        <p className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6C7670]">
          On this page
        </p>

        <nav aria-label="Table of contents">
          <ul className="space-y-0.5 border-l border-white/[0.08] list-none pl-0">
            {items.map((item) => {
              const isActive = item.id === activeId
              return (
                <li key={item.id}>
                  <a
                    href={`/docs/${guide.slug}#${item.id}`}
                    onClick={(e) => handleClick(e, item.id)}
                    aria-current={isActive ? 'location' : undefined}
                    className={[
                      'block -ml-px border-l py-1.5 pl-3.5 text-[13px] leading-snug transition-colors duration-150',
                      isActive
                        ? 'border-emerald-400 font-medium text-[#F4F3EE]'
                        : 'border-transparent text-[#8B9590] hover:border-white/25 hover:text-[#D7DCD8]',
                    ].join(' ')}
                  >
                    {item.heading}
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="mt-6 border-t border-white/[0.07] pt-4 space-y-2">
          <a
            href={`${SITE_META.repoUrl}/blob/main/docs/${guide.slug}.md`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-[#8B9590] hover:text-[#F4F3EE] transition-colors duration-150"
          >
            <span>View markdown on GitHub</span>
            <ArrowUpRight className="h-3 w-3 opacity-70" aria-hidden="true" />
          </a>
          <p className="font-mono text-[11px] text-[#5B645F] tabular-nums">
            CodeTurtle v{SITE_META.version}
          </p>
        </div>
      </div>
    </aside>
  )
}

export function MobileDocsToc({
  guide,
  items,
  onNavigate,
}: DocsTocProps) {
  const [open, setOpen] = useState(false)

  if (items.length === 0) return null

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    setOpen(false)
    onNavigate(`/docs/${guide.slug}#${id}`)
  }

  return (
    <div className="xl:hidden mb-6 rounded-xl bg-[#0E1210] shadow-[0_0_0_1px_rgba(244,243,238,0.08)]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex h-11 w-full items-center justify-between px-4 text-left text-xs font-medium text-[#C6CEC9] hover:text-[#F4F3EE] cursor-pointer transition-colors duration-150"
      >
        <span className="inline-flex items-center gap-2">
          <List className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span>On this page</span>
          <span className="font-mono text-[11px] text-[#6C7670] tabular-nums">
            ({items.length})
          </span>
        </span>
        <ChevronDown
          className={[
            'h-4 w-4 text-[#6C7670] transition-transform duration-200',
            open ? 'rotate-180' : 'rotate-0',
          ].join(' ')}
          aria-hidden="true"
        />
      </button>

      <div
        className={[
          'grid transition-[grid-template-rows] duration-200',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        ].join(' ')}
      >
        <div className="overflow-hidden">
          <ul className="border-t border-white/[0.07] px-4 py-3 space-y-1 list-none">
            {items.map((item) => (
              <li key={item.id}>
                <a
                  href={`/docs/${guide.slug}#${item.id}`}
                  onClick={(e) => handleClick(e, item.id)}
                  className="block rounded-md py-1.5 text-sm text-[#9EA7A2] hover:text-[#F4F3EE] transition-colors duration-150"
                >
                  {item.heading}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
