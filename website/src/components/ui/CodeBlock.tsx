import { useCallback, useState } from 'react'
import { Check, Copy } from 'lucide-react'

export interface CodeBlockProps {
  code: string
  language?: string
  filename?: string
  showLineNumbers?: boolean
  className?: string
  compact?: boolean
}

function renderHighlightedLine(line: string, language?: string) {
  const lang = (language ?? '').toLowerCase()
  const trimmed = line.trimStart()

  // Comments
  if (
    (lang === 'bash' || lang === 'sh' || lang === 'yaml' || lang === 'yml' || lang === 'python') &&
    trimmed.startsWith('#')
  ) {
    return <span className="text-[#6C7670] italic">{line}</span>
  }

  // YAML key: value
  if (lang === 'yaml' || lang === 'yml') {
    const match = line.match(/^(\s*-?\s*)([A-Za-z0-9_.-]+)(:)(.*)$/)
    if (match) {
      const [, indent, key, colon, rest] = match
      return (
        <>
          <span className="text-[#9EA7A2]">{indent}</span>
          <span className="text-emerald-300">{key}</span>
          <span className="text-[#6C7670]">{colon}</span>
          <span className="text-[#E6E8E4]">{rest}</span>
        </>
      )
    }
  }

  // JSON key: value
  if (lang === 'json') {
    const match = line.match(/^(\s*)("[^"]+")(:)(.*)$/)
    if (match) {
      const [, indent, key, colon, rest] = match
      return (
        <>
          <span>{indent}</span>
          <span className="text-emerald-300">{key}</span>
          <span className="text-[#6C7670]">{colon}</span>
          <span className="text-[#E6E8E4]">{rest}</span>
        </>
      )
    }
  }

  // Shell prompt / commands
  if (lang === 'bash' || lang === 'sh') {
    if (trimmed.startsWith('$ ')) {
      const idx = line.indexOf('$ ')
      return (
        <>
          <span className="text-emerald-400 select-none">{line.slice(0, idx + 2)}</span>
          <span className="text-[#F4F3EE]">{line.slice(idx + 2)}</span>
        </>
      )
    }
  }

  return <span className="text-[#E6E8E4]">{line || ' '}</span>
}

export function CodeBlock({
  code,
  language = 'bash',
  filename,
  showLineNumbers = false,
  className = '',
  compact = false,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code.trim())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Fallback for restricted clipboard environments
      const textarea = document.createElement('textarea')
      textarea.value = code.trim()
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }, [code])

  const lines = code.replace(/\n$/, '').split('\n')

  return (
    <div
      className={[
        'group relative overflow-hidden rounded-xl bg-[#0B0F0D] shadow-[0_0_0_1px_rgba(244,243,238,0.09)]',
        className,
      ].join(' ')}
    >
      {(filename || language) && (
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#0F1412] px-4 py-2">
          <div className="flex items-center gap-2 min-w-0">
            {filename ? (
              <span className="truncate font-mono text-xs text-[#D7DCD8]">{filename}</span>
            ) : (
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#6C7670]">
                {language}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? 'Copied to clipboard' : 'Copy code'}
            className="pressable relative inline-flex h-8 min-w-[74px] items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#9EA7A2] hover:bg-white/[0.06] hover:text-[#F4F3EE] cursor-pointer"
          >
            <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
              <Copy
                className={[
                  'absolute h-3.5 w-3.5 transition-[opacity,transform,filter] duration-200',
                  copied ? 'opacity-0 scale-50 blur-[2px]' : 'opacity-100 scale-100 blur-0',
                ].join(' ')}
              />
              <Check
                className={[
                  'absolute h-3.5 w-3.5 text-emerald-400 transition-[opacity,transform,filter] duration-200',
                  copied ? 'opacity-100 scale-100 blur-0' : 'opacity-0 scale-50 blur-[2px]',
                ].join(' ')}
              />
            </span>
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      )}

      <div className={['overflow-x-auto thin-scrollbar', compact ? 'p-3.5' : 'p-4'].join(' ')}>
        <pre className="font-mono text-[13px] leading-6 tabular-nums">
          <code>
            {lines.map((line, idx) => (
              <div key={idx} className="table-row">
                {showLineNumbers && (
                  <span className="table-cell select-none pr-4 text-right text-xs text-[#4C5650]">
                    {idx + 1}
                  </span>
                )}
                <span className="table-cell whitespace-pre">
                  {renderHighlightedLine(line, language)}
                </span>
              </div>
            ))}
          </code>
        </pre>
      </div>
    </div>
  )
}
