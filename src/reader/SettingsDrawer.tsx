import { useReader } from '../state/reader'
import type { ThemeMode } from '../storage/db'

export function SettingsDrawer() {
  const open = useReader((s) => s.settingsOpen)
  const theme = useReader((s) => s.theme)
  const fontSize = useReader((s) => s.fontSize)
  const lineHeight = useReader((s) => s.lineHeight)
  const margin = useReader((s) => s.margin)
  const justify = useReader((s) => s.justify)
  const hyphenate = useReader((s) => s.hyphenate)

  if (!open) return null

  const close = () => useReader.getState().toggleSettings()

  return (
    <div className="ui absolute inset-0 z-20 flex justify-end">
      <button
        className="grow bg-black/30"
        aria-label="close"
        onClick={close}
      />
      <aside className="flex w-96 max-w-[90vw] flex-col gap-4 border-l border-[var(--color-rule)] bg-[var(--color-parchment-deep)] p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-sm tracking-wide opacity-70">阅读设置</h2>
          <button
            onClick={close}
            className="rounded px-2 py-1 text-sm hover:bg-black/5"
          >
            ×
          </button>
        </div>

        <Row label="主题">
          <ThemeSwitch value={theme} />
        </Row>

        <Row label={`字号 · ${fontSize}%`}>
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

        <Row label={`行距 · ${lineHeight.toFixed(2)}`}>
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

        <Row label={`页边距 · ${margin.toFixed(1)}rem`}>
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

        <Row label="两端对齐">
          <input
            type="checkbox"
            checked={justify}
            onChange={(e) => useReader.getState().setJustify(e.target.checked)}
          />
        </Row>

        <Row label="英文连字符 (hyphenation)">
          <input
            type="checkbox"
            checked={hyphenate}
            onChange={(e) =>
              useReader.getState().setHyphenate(e.target.checked)
            }
          />
        </Row>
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
  const opts: Array<{ v: ThemeMode; label: string }> = [
    { v: 'light', label: '亮' },
    { v: 'sepia', label: '羊皮纸' },
    { v: 'dark', label: '暗' },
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
