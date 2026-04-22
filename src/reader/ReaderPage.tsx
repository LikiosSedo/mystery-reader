import { useEffect, useRef, useState } from 'react'
import { useReader } from '../state/reader'
import { FoliateView } from './FoliateView'
import { TocDrawer } from './TocDrawer'
import { SettingsDrawer } from './SettingsDrawer'
import { ProgressBar } from './ProgressBar'
import { SelectionButton } from './SelectionButton'
import type { FoliateViewElement, TocItem } from '../engine/foliate'
import {
  db,
  hashBlob,
  loadProgress,
  saveProgress,
  type BookRow,
} from '../storage/db'

const BUNDLED_BOOK_URL = '/books/whose-body.epub'

export function ReaderPage() {
  const hydrate = useReader((s) => s.hydrate)
  const theme = useReader((s) => s.theme)
  const [book, setBook] = useState<BookRow | null>(null)
  const [toc, setToc] = useState<TocItem[]>([])
  const [bookTitle, setBookTitle] = useState<string>('')
  const viewRef = useRef<FoliateViewElement | null>(null)

  /* hydrate UI settings and bootstrap a book on first render */
  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      // if user has any book stored, use the last-opened
      const anyBook = await db.books
        .orderBy('lastOpenedAt')
        .reverse()
        .first()
      if (anyBook) {
        if (!cancelled) setBook(anyBook)
        return
      }
      // otherwise, fetch bundled Whose Body? and persist
      const res = await fetch(BUNDLED_BOOK_URL)
      const blob = await res.blob()
      const editionId = (await hashBlob(blob)).slice(0, 16)
      const id = `bundled:whose-body`
      const row: BookRow = {
        id,
        editionId,
        title: 'Whose Body?',
        author: 'Dorothy L. Sayers',
        language: 'en',
        blob,
        addedAt: Date.now(),
        lastOpenedAt: Date.now(),
      }
      await db.books.put(row)
      if (!cancelled) setBook(row)
    }
    void bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  const handleReady = async (view: FoliateViewElement) => {
    viewRef.current = view
    const rawTitle = view.book?.metadata?.title
    const title =
      typeof rawTitle === 'string'
        ? rawTitle
        : rawTitle
        ? Object.values(rawTitle)[0]
        : ''
    setBookTitle(title || book?.title || '')
    setToc((view.book?.toc as TocItem[] | undefined) ?? [])
    // restore position
    if (book) {
      const p = await loadProgress(book.id, book.editionId)
      if (p?.cfi) {
        try {
          await view.goTo(p.cfi)
        } catch (e) {
          console.warn('[reader] could not restore position', e)
        }
      }
    }
  }

  const handleRelocate = (d: {
    cfi: string
    fraction: number
    tocItem?: { label: string } | null
  }) => {
    useReader.getState().setPosition({
      cfi: d.cfi,
      fraction: d.fraction,
      tocLabel: d.tocItem?.label ?? null,
    })
    if (book) {
      void saveProgress({
        bookId: book.id,
        editionId: book.editionId,
        cfi: d.cfi,
        fraction: d.fraction,
        updatedAt: Date.now(),
      })
    }
  }

  return (
    <div className="flex h-full w-full flex-col">
      <header className="ui flex items-center gap-3 border-b border-[var(--color-rule)] bg-transparent px-4 py-2 text-sm">
        <button
          className="rounded px-2 py-1 hover:bg-black/5"
          onClick={() => useReader.getState().toggleToc()}
          title="目录"
        >
          ☰
        </button>
        <div className="truncate opacity-70">{bookTitle || 'Mystery Reader'}</div>
        <div className="grow" />
        <button
          className="rounded px-2 py-1 hover:bg-black/5"
          onClick={() => viewRef.current?.prev()}
          title="上一页"
        >
          ‹
        </button>
        <button
          className="rounded px-2 py-1 hover:bg-black/5"
          onClick={() => viewRef.current?.next()}
          title="下一页"
        >
          ›
        </button>
        <button
          className="rounded px-2 py-1 hover:bg-black/5"
          onClick={() => useReader.getState().toggleSettings()}
          title="设置"
        >
          ⚙︎
        </button>
      </header>
      <main className="relative grow overflow-hidden">
        {book && (
          <FoliateView
            blob={book.blob}
            onReady={handleReady}
            onRelocate={handleRelocate}
          />
        )}
      </main>
      <ProgressBar onSeek={(f) => viewRef.current?.goToFraction(f)} />
      <TocDrawer
        toc={toc}
        onNavigate={(href) => viewRef.current?.goTo(href)}
      />
      <SettingsDrawer />
      <SelectionButton
        onAsk={(sel) => {
          // Phase 2 will wire AI. For now, just acknowledge.
          console.log('[ask-ai stub]', sel)
          alert(`Phase 2 会接上 AI\n\n已选中:\n"${sel.text.slice(0, 120)}"`)
        }}
      />
    </div>
  )
}
