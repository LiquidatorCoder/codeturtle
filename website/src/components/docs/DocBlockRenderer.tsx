import type { DocBlock } from '../../data/docs'
import { Callout, CodeBlock } from '../ui'
import { InlineText } from './InlineText'

export interface DocBlockRendererProps {
  block: DocBlock
}

export function DocBlockRenderer({ block }: DocBlockRendererProps) {
  switch (block.type) {
    case 'paragraph':
      return (
        <p className="text-base leading-[1.72] text-[#C6CEC9] text-pretty">
          <InlineText text={block.text} />
        </p>
      )

    case 'list':
      if (block.ordered) {
        return (
          <ol className="space-y-2.5 pl-0 list-none">
            {block.items.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 text-base leading-[1.68] text-[#C6CEC9]"
              >
                <span className="mt-[3px] inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-[#141A17] px-1.5 font-mono text-[11px] font-medium text-emerald-400 tabular-nums shadow-[0_0_0_1px_rgba(16,185,129,0.22)]">
                  {idx + 1}
                </span>
                <span className="min-w-0 flex-1 text-pretty">
                  <InlineText text={item} />
                </span>
              </li>
            ))}
          </ol>
        )
      }

      return (
        <ul className="space-y-2.5 pl-0 list-none">
          {block.items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 text-base leading-[1.68] text-[#C6CEC9]"
            >
              <span
                aria-hidden="true"
                className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80"
              />
              <span className="min-w-0 flex-1 text-pretty">
                <InlineText text={item} />
              </span>
            </li>
          ))}
        </ul>
      )

    case 'code':
      return (
        <CodeBlock
          code={block.code}
          language={block.language}
          filename={block.filename}
        />
      )

    case 'callout':
      return (
        <Callout variant={block.variant} title={block.title}>
          <InlineText text={block.text} />
        </Callout>
      )

    case 'steps':
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {block.items.map((item, idx) => (
            <div
              key={idx}
              className="surface-card rounded-xl p-4 flex flex-col gap-1.5"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/12 font-mono text-[11px] font-semibold text-emerald-400 tabular-nums">
                  {idx + 1}
                </span>
                <h4 className="text-sm font-semibold tracking-[-0.01em] text-[#F4F3EE]">
                  {item.title.replace(/^\d+\.\s*/, '')}
                </h4>
              </div>
              <p className="text-sm leading-relaxed text-[#9EA7A2] text-pretty">
                <InlineText text={item.detail} />
              </p>
            </div>
          ))}
        </div>
      )

    case 'table':
      return (
        <div className="surface-card overflow-hidden rounded-xl">
          <div className="overflow-x-auto thin-scrollbar">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#121815]">
                  {block.headers.map((header, idx) => (
                    <th
                      key={idx}
                      scope="col"
                      className="px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#9EA7A2] whitespace-nowrap"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {block.rows.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="transition-colors duration-150 hover:bg-white/[0.02]"
                  >
                    {row.map((cell, cellIdx) => (
                      <td
                        key={cellIdx}
                        className={[
                          'px-4 py-3 align-top leading-relaxed tabular-nums',
                          cellIdx === 0
                            ? 'font-medium text-[#F4F3EE] whitespace-nowrap'
                            : 'text-[#C6CEC9]',
                        ].join(' ')}
                      >
                        <InlineText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )
  }
}
