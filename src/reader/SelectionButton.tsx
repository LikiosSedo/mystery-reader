import { useEffect, useState } from 'react'
import { useReader, useT } from '../state/reader'

interface Props {
  onAsk: (sel: { text: string; cfi: string }) => void
}

/**
 * A floating "Ask AI" button that appears whenever the user has a non-empty
 * selection in the reader. In Phase 1 the button is present but its click
 * merely invokes the stub onAsk; Phase 2 will wire it to the query agent.
 */
export function SelectionButton({ onAsk }: Props) {
  const selection = useReader((s) => s.selection)
  const t = useT()
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    setVisible(Boolean(selection?.text))
  }, [selection])

  if (!visible || !selection) return null

  return (
    <div className="ui pointer-events-none absolute inset-x-0 top-16 z-30 flex justify-center">
      <button
        onClick={() => onAsk(selection)}
        className="pointer-events-auto rounded-full border border-[var(--color-rule)] bg-[var(--color-parchment-deep)] px-4 py-2 text-sm shadow-md transition hover:bg-[var(--color-amber)]/20"
      >
        {t.selection.askAi} · "{selection.text.slice(0, 24)}{selection.text.length > 24 ? '…' : ''}"
      </button>
    </div>
  )
}
