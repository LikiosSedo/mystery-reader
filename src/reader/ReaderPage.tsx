import { useCallback, useEffect, useRef, useState } from 'react'
import { useReader, useT } from '../state/reader'
import { FoliateView } from './FoliateView'
import { TocDrawer } from './TocDrawer'
import { SettingsDrawer } from './SettingsDrawer'
import { ProgressBar } from './ProgressBar'
import { SelectionButton } from './SelectionButton'
import { Dropzone } from './Dropzone'
import type { FoliateViewElement, TocItem } from '../engine/foliate'
import {
  db,
  hashBlob,
  loadProgress,
  saveProgress,
  type BookRow,
} from '../storage/db'
import { importBook, isEpubFile } from './BookImport'

const BUNDLED_BOOK_URL = '/books/whose-body.epub'

export function ReaderPage() {
  const hydrate = useReader((s) => s.hydrate)
  const theme = useReader((s) => s.theme)
  const activeBookId = useReader((s) => s.activeBookId)
  const t = useT()
  const [book, setBook] = useState<BookRow | null>(null)
  const [toc, setToc] = useState<TocItem[]>([])
  const [bookTitle, setBookTitle] = useState<string>('')
  const [importError, setImportError] = useState<string | null>(null)
  const viewRef = useRef<FoliateViewElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // Bootstrap: pick the active book from Dexie or seed Whose Body? on first run.
  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      // if user explicitly switched, honour that
      if (activeBookId) {
        const row = await db.books.get(activeBookId)
        if (row && !cancelled) {
          setBook(row)
          return
        }
      }
      const anyBook = await db.books
        .orderBy('lastOpenedAt')
        .reverse()
        .first()
      if (anyBook) {
        if (!cancelled) setBook(anyBook)
        return
      }
      const res = await fetch(BUNDLED_BOOK_URL)
      const blob = await res.blob()
      const editionId = (await hashBlob(blob)).slice(0, 16)
      const row: BookRow = {
        id: 'bundled:whose-body',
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
  }, [activeBookId])

  const handleReady = useCallback(
    async (view: FoliateViewElement) => {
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
    },
    [book],
  )

  const handleRelocate = useCallback(
    (d: { cfi: string; fraction: number; tocItem?: { label: string } | null }) => {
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
    },
    [book],
  )

  // Shared import handler used by both drag-drop and file picker
  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const arr = Array.from(files)
      const epub = arr.find(isEpubFile)
      if (!epub) {
        setImportError(t.importError.notEpub)
        setTimeout(() => setImportError(null), 3000)
        return
      }
      try {
        const row = await importBook(epub, epub.name)
        useReader.getState().setActiveBookId(row.id)
      } catch (e) {
        console.error('[import] failed', e)
        setImportError(`${t.importError.generic}: ${String((e as Error).message ?? e)}`)
        setTimeout(() => setImportError(null), 5000)
      }
    },
    [t],
  )

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  return (
    <Dropzone onFiles={handleFiles}>
      <div className="flex h-full w-full flex-col">
        <header className="ui flex items-center gap-2 border-b border-[var(--color-rule)] bg-transparent px-4 py-2 text-sm">
          <button
            className="rounded px-2 py-1 hover:bg-black/5"
            onClick={() => useReader.getState().toggleToc()}
            title={t.topbar.toc}
            aria-label={t.topbar.toc}
          >
            ☰
          </button>
          <button
            className="rounded px-2 py-1 hover:bg-black/5"
            onClick={openFilePicker}
            title={t.topbar.openFile}
            aria-label={t.topbar.openFile}
          >
            📂
          </button>
          <div className="min-w-0 truncate opacity-70">
            {bookTitle || t.appTitle}
          </div>
          <div className="grow" />
          <button
            className="rounded px-2 py-1 hover:bg-black/5"
            onClick={() => viewRef.current?.prev()}
            title={t.topbar.prev}
            aria-label={t.topbar.prev}
          >
            ‹
          </button>
          <button
            className="rounded px-2 py-1 hover:bg-black/5"
            onClick={() => viewRef.current?.next()}
            title={t.topbar.next}
            aria-label={t.topbar.next}
          >
            ›
          </button>
          <button
            className="rounded px-2 py-1 hover:bg-black/5"
            onClick={() => useReader.getState().toggleSettings()}
            title={t.topbar.settings}
            aria-label={t.topbar.settings}
          >
            ⚙︎
          </button>
        </header>

        <input
          ref={fileInputRef}
          type="file"
          accept=".epub,application/epub+zip"
          hidden
          onChange={(e) => {
            if (e.target.files) void handleFiles(e.target.files)
            // reset so the same file can be re-picked later
            e.target.value = ''
          }}
        />

        <main className="relative grow overflow-hidden">
          {book && (
            <FoliateView
              key={book.id + ':' + book.editionId}
              blob={book.blob}
              onReady={handleReady}
              onRelocate={handleRelocate}
            />
          )}
          {importError && (
            <div className="absolute left-1/2 top-3 z-40 -translate-x-1/2 rounded bg-red-600/90 px-4 py-2 text-sm text-white shadow">
              {importError}
            </div>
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
            console.log('[ask-ai stub]', sel)
            alert(t.selection.phase2Stub + `"${sel.text.slice(0, 120)}"`)
          }}
        />
      </div>
    </Dropzone>
  )
}
