import type { ReactNode } from 'react'

/**
 * Highlights unambiguous technical tokens (file paths, env vars, slash commands,
 * CLI flags, and inline backtick spans) as crisp monospace spans while leaving
 * regular prose untouched.
 */
const TOKEN_REGEX =
  /(`[^`]+`|CODETURTLE_[A-Z0-9_{},]+|GITHUB_TOKEN|CLAUDE_CONFIG_DIR|CODEX_HOME|GROK_HOME|AGY_[A-Z0-9_]+|ANTIGRAVITY_[A-Z0-9_]+|\.github\/[A-Za-z0-9_./-]+|examples\/[A-Za-z0-9_./-]+|codeturtle\/[A-Za-z0-9_./-]+|~\/\.codeturtle(?:\/[A-Za-z0-9_./-]+)?|\/review(?:\s+(?:fast|normal|full|fresh(?:\s+full)?|only:[a-z0-9,-]+|grok|codex|claude|antigravity))?|only:[a-z0-9,-]+|step_providers|default-providers|codeturtle:skip|review:<tier>|result\.json|limits\.json|auth\.json|action\.yml|AGENTS\.md|CLAUDE\.md|LiquidatorCoder\/codeturtle@v\d+|(?:antigravity|codex|grok|claude)\*|--[a-z][a-z0-9-]*)/g

export function InlineText({ text }: { text: string }): ReactNode {
  const parts = text.split(TOKEN_REGEX)
  if (parts.length === 1) return text

  return parts.map((part, idx) => {
    if (!part) return null
    const isMatch = idx % 2 === 1
    if (!isMatch) {
      return <span key={idx}>{part}</span>
    }
    const display = part.startsWith('`') && part.endsWith('`') ? part.slice(1, -1) : part
    return (
      <code
        key={idx}
        className="rounded-[5px] bg-[#141A17] px-1.5 py-0.5 font-mono text-[0.86em] text-[#E6ECE8] shadow-[0_0_0_1px_rgba(244,243,238,0.09)] break-words"
      >
        {display}
      </code>
    )
  })
}
