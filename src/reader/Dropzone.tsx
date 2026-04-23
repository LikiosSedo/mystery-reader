import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useT } from '../state/reader'

interface Props {
  onFiles: (files: FileList | File[]) => void
  children: ReactNode
}

/**
 * Page-wide drag-drop catcher. Shows a translucent overlay while the user
 * drags a file over the window; forwards the drop to `onFiles`. Ignored
 * drags (text, URLs) never show the overlay.
 */
export function Dropzone({ onFiles, children }: Props) {
  const [active, setActive] = useState(false)
  const dragDepth = useRef(0)
  const t = useT()

  useEffect(() => {
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepth.current += 1
      setActive(true)
    }
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
    }
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setActive(false)
    }
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepth.current = 0
      setActive(false)
      const files = e.dataTransfer?.files
      if (files && files.length) onFiles(files)
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [onFiles])

  return (
    <div className="relative h-full w-full">
      {children}
      {active && (
        <div className="ui pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-[var(--color-amber)]/10 backdrop-blur-[1px]">
          <div className="rounded-xl border-2 border-dashed border-[var(--color-amber)] bg-[var(--color-parchment-deep)] px-8 py-6 text-lg shadow-xl">
            {t.dropzone.overlay}
          </div>
        </div>
      )}
    </div>
  )
}

function hasFiles(e: DragEvent): boolean {
  const types = e.dataTransfer?.types
  if (!types) return false
  for (let i = 0; i < types.length; i++) {
    if (types[i] === 'Files') return true
  }
  return false
}
