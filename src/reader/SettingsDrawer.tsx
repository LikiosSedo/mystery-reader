import { useLiveQuery } from 'dexie-react-hooks'
import { useReader, useT } from '../state/reader'
import { db, type BookRow, type ThemeMode, type UILang } from '../storage/db'

export function SettingsDrawer() {
  const open = useReader((s) => s.settingsOpen)
  const theme = useReader((s) => s.theme)
  const fontSize = useReader((s) => s.fontSize)
  const lineHeight = useReader((s) => s.lineHeight)
  const margin = useReader((s) => s.margin)
  const justify = useReader((s) => s.justify)
  const hyphenate = useReader((s) => s.hyphenate)
  const lang = useReader((s) => s.lang)
  const activeBookId = useReader((s) => s.activeBookId)
  const t = useT()

  const books = useLiveQuery<BookRow[], BookRow[]>(
    () =>
      db.books
        .orderBy('lastOpenedAt')
        .reverse()
        .toArray(),
    [],
    [],
  )

  if (!open) return null

  const close = () => useReader.getState().toggleSettings()
  const activeFromDexie =
    activeBookId ?? (books && books[0] ? books[0].id : null)

  return (
    <div className="ui absolute inset-0 z-20 flex justify-end">
      <button
        className="grow bg-black/30"
        aria-label={t.toc.close}
        onClick={close}
      />
      <aside className="flex w-96 max-w-[90vw] flex-col gap-4 overflow-y-auto border-l border-[var(--color-rule)] bg-[var(--color-parchment-deep)] p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-sm tracking-wide opacity-70">{t.settings.heading}</h2>
          <button
            onClick={close}
            className="rounded px-2 py-1 text-sm hover:bg-black/5"
            aria-label={t.toc.close}
          >
            ×
          </button>
        </div>

        <Row label={t.settings.language}>
          <LangSwitch value={lang} />
        </Row>

        <Row label={t.settings.theme}>
          <ThemeSwitch value={theme} />
        </Row>

        <Row label={`${t.settings.fontSize} · ${fontSize}%`}>
          <input
            type="range"
            min={80}
            max={180}
            step={5}
            value={fontSize}
            onChange={(e) =>
              useReader.getState().setFontSize(Number(e.target.value))
            }
            className="w-full accent-[var(--color-amber)]"
          />
        </Row>

        <Row label={`${t.settings.lineHeight} · ${lineHeight.toFixed(2)}`}>
          <input
            type="range"
            min={1.2}
            max={2.0}
            step={0.05}
            value={lineHeight}
            onChange={(e) =>
              useReader.getState().setLineHeight(Number(e.target.value))
            }
            className="w-full accent-[var(--color-amber)]"
          />
        </Row>

        <Row label={`${t.settings.margin} · ${margin.toFixed(1)}rem`}>
          <input
            type="range"
            min={0.5}
            max={6}
            step={0.25}
            value={margin}
            onChange={(e) =>
              useReader.getState().setMargin(Number(e.target.value))
            }
            className="w-full accent-[var(--color-amber)]"
          />
        </Row>

        <label className="flex items-center justify-between gap-2 text-sm opacity-90">
          <span className="opacity-70">{t.settings.justify}</span>
          <input
            type="checkbox"
            checked={justify}
            onChange={(e) => useReader.getState().setJustify(e.target.checked)}
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-sm opacity-90">
          <span className="opacity-70">{t.settings.hyphenate}</span>
          <input
            type="checkbox"
            checked={hyphenate}
            onChange={(e) => useReader.getState().setHyphenate(e.target.checked)}
          />
        </label>

        <div className="mt-2 border-t border-[var(--color-rule)] pt-3">
          <div className="mb-2 text-sm opacity-70">{t.settings.library}</div>
          {books && books.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {books.map((b) => {
                const active = activeFromDexie === b.id
                return (
                  <li
                    key={b.id}
                    className={
                      'flex items-center gap-2 rounded px-2 py-1.5 text-sm ' +
                      (active
                        ? 'bg-[var(--color-amber)]/15'
                        : 'hover:bg-black/5')
                    }
                  >
                    <button
                      className="min-w-0 grow text-left"
                      onClick={() => {
                        useReader.getState().setActiveBookId(b.id)
                        close()
                      }}
                      title={b.title}
                    >
                      <div className="truncate">{b.title}</div>
                      {b.author && (
                        <div className="truncate text-xs opacity-60">
                          {b.author}
                        </div>
                      )}
                    </button>
                    <button
                      className="shrink-0 rounded px-2 py-0.5 text-xs opacity-60 hover:bg-black/10 hover:opacity-100"
                      onClick={async () => {
                        await db.books.delete(b.id)
                        await db.progress
                          .where({ bookId: b.id })
                          .delete()
                        if (activeFromDexie === b.id) {
                          // clear active; ReaderPage will reseed
                          useReader.getState().setActiveBookId('')
                        }
                      }}
                      title={t.settings.removeBook}
                    >
                      {t.settings.removeBook}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="text-sm opacity-50">{t.library.empty}</div>
          )}
        </div>
      </aside>
    </div>
  )
}

function Row({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-2 text-sm opacity-90">
      <span className="opacity-70">{label}</span>
      {children}
    </label>
  )
}

function ThemeSwitch({ value }: { value: ThemeMode }) {
  const t = useT()
  const opts: Array<{ v: ThemeMode; label: string }> = [
    { v: 'light', label: t.settings.themeLight },
    { v: 'sepia', label: t.settings.themeSepia },
    { v: 'dark', label: t.settings.themeDark },
  ]
  return (
    <div className="flex gap-1 rounded border border-[var(--color-rule)] p-1">
      {opts.map((o) => (
        <button
          key={o.v}
          onClick={() => useReader.getState().setTheme(o.v)}
          className={
            'grow rounded px-3 py-1 text-sm transition ' +
            (value === o.v
              ? 'bg-[var(--color-amber)]/20 text-[var(--color-ink)]'
              : 'hover:bg-black/5')
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function LangSwitch({ value }: { value: UILang }) {
  const t = useT()
  const opts: Array<{ v: UILang; label: string }> = [
    { v: 'zh', label: t.settings.langZh },
    { v: 'en', label: t.settings.langEn },
  ]
  return (
    <div className="flex gap-1 rounded border border-[var(--color-rule)] p-1">
      {opts.map((o) => (
        <button
          key={o.v}
          onClick={() => useReader.getState().setLang(o.v)}
          className={
            'grow rounded px-3 py-1 text-sm transition ' +
            (value === o.v
              ? 'bg-[var(--color-amber)]/20 text-[var(--color-ink)]'
              : 'hover:bg-black/5')
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
