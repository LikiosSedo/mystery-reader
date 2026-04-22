import { useReader } from '../state/reader'

interface Props {
  onSeek: (fraction: number) => void
}

export function ProgressBar({ onSeek }: Props) {
  const fraction = useReader((s) => s.fraction)
  const label = useReader((s) => s.tocLabel)
  return (
    <div className="ui flex items-center gap-3 border-t border-[var(--color-rule)] px-4 py-2 text-xs opacity-80">
      <span className="w-10 tabular-nums">{Math.round(fraction * 100)}%</span>
      <input
        type="range"
        min={0}
        max={1000}
        value={Math.round(fraction * 1000)}
        onChange={(e) => onSeek(Number(e.target.value) / 1000)}
        className="grow accent-[var(--color-amber)]"
      />
      <span className="truncate max-w-[40%] text-right opacity-70">{label ?? ''}</span>
    </div>
  )
}
