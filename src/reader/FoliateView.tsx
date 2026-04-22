import { useEffect, useRef } from 'react'
import {
  createFoliateView,
  observeSelection,
  bookCSS,
  type FoliateViewElement,
  type RelocateDetail,
} from '../engine/foliate'
import { useReader } from '../state/reader'

interface Props {
  blob: Blob
  onReady: (view: FoliateViewElement) => void | Promise<void>
  onRelocate?: (detail: RelocateDetail) => void
}

export function FoliateView({ blob, onReady, onRelocate }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const viewRef = useRef<FoliateViewElement | null>(null)
  const readyFired = useRef(false)

  // Pull typography settings from store (individual selectors avoid object-identity re-render issue)
  const theme = useReader((s) => s.theme)
  const fontSize = useReader((s) => s.fontSize)
  const lineHeight = useReader((s) => s.lineHeight)
  const margin = useReader((s) => s.margin)
  const justify = useReader((s) => s.justify)
  const hyphenate = useReader((s) => s.hyphenate)

  // Mount / destroy: view instance lives as long as blob identity is stable.
  useEffect(() => {
    if (!hostRef.current) return
    const host = hostRef.current
    const view = createFoliateView()
    view.style.display = 'block'
    view.style.height = '100%'
    viewRef.current = view
    host.appendChild(view)

    let unsubSelection: (() => void) | null = null

    const onRelocateEv = (e: Event) => {
      const d = (e as CustomEvent<RelocateDetail>).detail
      onRelocate?.(d)
    }
    view.addEventListener('relocate', onRelocateEv)

    ;(async () => {
      try {
        await view.open(blob)
      } catch (err) {
        console.error('[FoliateView] failed to open book', err)
        return
      }
      if (!readyFired.current) {
        readyFired.current = true
        await onReady(view)
      }
      unsubSelection = observeSelection(view, (sel) => {
        useReader.getState().setSelection(sel)
      })
    })()

    return () => {
      view.removeEventListener('relocate', onRelocateEv)
      unsubSelection?.()
      try {
        view.close()
      } catch {
        /* noop */
      }
      host.removeChild(view)
      viewRef.current = null
      readyFired.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob])

  // Push typography into the book CSS whenever settings change.
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    try {
      view.renderer.setStyles(
        bookCSS({
          fontSize,
          lineHeight,
          margin,
          justify,
          hyphenate,
          theme,
          fontFamilyEn: "'EB Garamond Variable', 'Crimson Text', Georgia, serif",
          fontFamilyCn: "'Noto Serif SC', 'Songti SC', serif",
        }),
      )
    } catch (e) {
      // setStyles may be called before renderer exists on first render
      console.debug('[FoliateView] setStyles skipped', e)
    }
  }, [theme, fontSize, lineHeight, margin, justify, hyphenate])

  return <div ref={hostRef} className="h-full w-full" />
}
