import type { TocItem } from '../engine/foliate'
import { useReader, useT } from '../state/reader'

interface Props {
  toc: TocItem[]
  onNavigate: (href: string) => void
}

export function TocDrawer({ toc, onNavigate }: Props) {
  const open = useReader((s) => s.tocOpen)
  const t = useT()
  const close = () => useReader.getState().toggleToc()
  if (!open) return null
  return (
    <div className="ui absolute inset-0 z-20 flex">
      <aside className="flex w-80 max-w-[80vw] flex-col border-r border-[var(--color-rule)] bg-[var(--color-parchment-deep)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--color-rule)] px-4 py-3">
          <h2 className="text-sm tracking-wide opacity-70">{t.toc.heading}</h2>
          <button
            onClick={close}
            className="rounded px-2 py-1 text-sm hover:bg-black/5"
            aria-label={t.toc.close}
          >
            ×
          </button>
        </div>
        <nav className="grow overflow-y-auto px-2 py-2 text-sm">
          <TocList items={toc} onNavigate={(h) => { onNavigate(h); close() }} />
        </nav>
      </aside>
      <button
        className="grow bg-black/30 backdrop-blur-[1px]"
        aria-label="close"
        onClick={close}
      />
    </div>
  )
}

function TocList({
  items,
  onNavigate,
  depth = 0,
}: {
  items: TocItem[]
  onNavigate: (href: string) => void
  depth?: number
}) {
  return (
    <ul className="flex flex-col">
      {items.map((item, i) => (
        <li key={`${depth}-${i}-${item.href}`}>
          <button
            className="w-full truncate rounded px-2 py-1 text-left hover:bg-black/5"
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
            onClick={() => onNavigate(item.href)}
            title={item.label}
          >
            {item.label}
          </button>
          {item.subitems && item.subitems.length > 0 && (
            <TocList
              items={item.subitems}
              onNavigate={onNavigate}
              depth={depth + 1}
            />
          )}
        </li>
      ))}
    </ul>
  )
}
