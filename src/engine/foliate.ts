/**
 * foliate-js adapter.
 *
 * The ONLY file allowed to import from vendor/foliate-js. Everything else in
 * the app speaks through this module's typed surface, so when foliate-js API
 * churns (author: "API may change"), churn is contained to one place.
 */

// foliate-js ships untyped ESM; import is for its side-effect of registering
// the <foliate-view> custom element, not for any exports.
// @ts-ignore
import '../../vendor/foliate-js/view.js'

export type CFI = string

export interface TocItem {
  label: string
  href: string
  subitems?: TocItem[]
}

export interface RelocateDetail {
  cfi: CFI
  fraction: number
  index: number
  location?: { current: number; next: number; total: number }
  tocItem?: { label: string; href: string; id?: string } | null
  pageItem?: { label: string } | null
  range?: Range
}

export interface LoadDetail {
  doc: Document
  index: number
}

export interface SelectionDetail {
  text: string
  cfi: CFI
  index: number
  range: Range
}

export interface DrawAnnotation {
  value: string
  color?: string
  note?: string
}

export interface DrawAnnotationDetail {
  draw: (fn: unknown, opts?: unknown) => void
  annotation: DrawAnnotation
  doc: Document
  range: Range
}

export interface ShowAnnotationDetail {
  value: string
  index: number
  range: Range
}

type FoliateBook = {
  metadata?: {
    title?: string | { [k: string]: string }
    language?: string | string[]
    identifier?: string
  }
  toc?: TocItem[]
  sections?: Array<unknown>
}

export interface FoliateViewElement extends HTMLElement {
  book: FoliateBook
  open: (bookOrBlob: Blob | File | FoliateBook) => Promise<void>
  close: () => void
  goTo: (target: string | { fraction: number } | number) => Promise<void>
  goToFraction: (fraction: number) => Promise<void>
  prev: () => Promise<void>
  next: () => Promise<void>
  getCFI: (index: number, range: Range) => string
  addAnnotation: (a: DrawAnnotation, remove?: boolean) => Promise<unknown>
  deleteAnnotation: (a: DrawAnnotation) => Promise<unknown>
  history: {
    canGoBack: boolean
    canGoForward: boolean
    back: () => void
    forward: () => void
  }
  renderer: {
    setStyles: (css: string | [string, string]) => void
    getContents: () => Array<{ doc: Document; index: number; overlayer?: unknown }>
  }
  lastLocation?: RelocateDetail
}

/** Create a fresh foliate-view element, not yet opened. */
export function createFoliateView(): FoliateViewElement {
  return document.createElement('foliate-view') as FoliateViewElement
}

/**
 * Attach a selection listener to the iframe document once it loads.
 * Returns an unsubscribe function.
 */
export function observeSelection(
  view: FoliateViewElement,
  onSelect: (detail: SelectionDetail | null) => void,
): () => void {
  const cleanups: Array<() => void> = []

  const wire = (doc: Document, index: number) => {
    const handler = () => {
      const sel = doc.getSelection()
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        onSelect(null)
        return
      }
      const range = sel.getRangeAt(0)
      const text = sel.toString()
      if (!text.trim()) {
        onSelect(null)
        return
      }
      try {
        const cfi = view.getCFI(index, range)
        onSelect({ text, cfi, index, range })
      } catch {
        // range out of bounds of this section; ignore
      }
    }
    doc.addEventListener('selectionchange', handler)
    cleanups.push(() => doc.removeEventListener('selectionchange', handler))
  }

  const onLoad = (e: Event) => {
    const detail = (e as CustomEvent<LoadDetail>).detail
    wire(detail.doc, detail.index)
  }
  view.addEventListener('load', onLoad as EventListener)
  cleanups.push(() => view.removeEventListener('load', onLoad as EventListener))

  return () => {
    for (const fn of cleanups) fn()
  }
}

/**
 * Build the CSS string foliate-js injects into each section's document.
 * Keep this separate from our Tailwind/React styles — these rules only
 * affect the book's own (iframe) content.
 */
export interface BookTypography {
  fontSize: number // percent, e.g. 110 → 110%
  lineHeight: number // unitless, e.g. 1.55
  justify: boolean
  hyphenate: boolean
  fontFamilyEn: string
  fontFamilyCn: string
  theme: 'sepia' | 'light' | 'dark'
  margin: number // horizontal margin in rem
}

export function bookCSS(t: BookTypography): string {
  const palette =
    t.theme === 'dark'
      ? { bg: '#1a1714', fg: '#e8dfce', link: '#d4a93f' }
      : t.theme === 'light'
      ? { bg: '#ffffff', fg: '#1a1a1a', link: '#7a4a00' }
      : { bg: '#faf6ed', fg: '#3a3020', link: '#7a4a00' }
  return `
    @namespace epub "http://www.idpf.org/2007/ops";
    html {
      color-scheme: ${t.theme === 'dark' ? 'dark' : 'light'};
      background: ${palette.bg};
      color: ${palette.fg};
      font-family: ${t.fontFamilyCn}, ${t.fontFamilyEn}, serif;
      font-size: ${t.fontSize}%;
    }
    body {
      padding: 0 ${t.margin}rem !important;
      background: ${palette.bg};
      color: ${palette.fg};
    }
    p, li, blockquote, dd {
      line-height: ${t.lineHeight};
      text-align: ${t.justify ? 'justify' : 'start'};
      -webkit-hyphens: ${t.hyphenate ? 'auto' : 'manual'};
      hyphens: ${t.hyphenate ? 'auto' : 'manual'};
      -webkit-hyphenate-limit-before: 3;
      -webkit-hyphenate-limit-after: 2;
      -webkit-hyphenate-limit-lines: 2;
      hanging-punctuation: allow-end last;
      widows: 2;
    }
    [align="left"] { text-align: left; }
    [align="right"] { text-align: right; }
    [align="center"] { text-align: center; }
    [align="justify"] { text-align: justify; }
    a:any-link { color: ${palette.link}; text-decoration: none; border-bottom: 1px solid ${palette.link}55; }
    pre { white-space: pre-wrap !important; }
    aside[epub|type~="endnote"],
    aside[epub|type~="footnote"],
    aside[epub|type~="note"],
    aside[epub|type~="rearnote"] { display: none; }
  `
}
