import { useCallback, useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { Footer, Navbar } from './components/layout'
import { HomePage } from './pages/HomePage'
import { DocsPage } from './pages/DocsPage'

function parseRoute(pathname: string) {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/docs') {
    return { page: 'docs' as const, slug: 'getting-started' }
  }
  if (clean.startsWith('/docs/')) {
    const slug = clean.slice('/docs/'.length)
    return { page: 'docs' as const, slug: slug || 'getting-started' }
  }
  return { page: 'home' as const, slug: undefined }
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/')
  const [pendingHash, setPendingHash] = useState<string>(() => window.location.hash.replace(/^#/, ''))

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname || '/')
      setPendingHash(window.location.hash.replace(/^#/, ''))
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (!pendingHash) return
    const id = pendingHash
    const frame = window.requestAnimationFrame(() => {
      const el = document.getElementById(id)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      setPendingHash('')
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pathname, pendingHash])

  const onNavigate = useCallback((to: string) => {
    if (/^https?:\/\//.test(to)) {
      window.open(to, '_blank', 'noopener,noreferrer')
      return
    }

    const [rawPath, hash = ''] = to.split('#')
    const targetPath = rawPath === '' ? window.location.pathname || '/' : rawPath
    const nextUrl = hash ? `${targetPath}#${hash}` : targetPath

    if (window.location.pathname + window.location.hash !== nextUrl) {
      window.history.pushState(null, '', nextUrl)
    }

    const samePath = (window.location.pathname || '/') === targetPath && pathname === targetPath
    setPathname(targetPath)

    if (hash) {
      if (samePath) {
        const el = document.getElementById(hash)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
          return
        }
      }
      setPendingHash(hash)
    } else {
      setPendingHash('')
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
  }, [pathname])

  const route = parseRoute(pathname)

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-[100dvh] flex flex-col bg-[#080A09] text-[#F4F3EE]">
        <Navbar currentPath={pathname} onNavigate={onNavigate} />
        <main className="flex-1">
          {route.page === 'docs' ? (
            <DocsPage slug={route.slug} onNavigate={onNavigate} />
          ) : (
            <HomePage onNavigate={onNavigate} />
          )}
        </main>
        <Footer onNavigate={onNavigate} />
      </div>
    </MotionConfig>
  )
}
