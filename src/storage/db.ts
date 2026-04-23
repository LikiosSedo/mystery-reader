/**
 * Dexie schema v1 — books, reading state, and UI preferences.
 *
 * A book's identity is `dc:identifier` if the EPUB provides one, else a SHA-256
 * of the file Blob. Edition is a short hash of the blob — re-uploading the same
 * book yields the same bookId but a potentially different editionId; bookmarks
 * and position persist against bookId + editionId so corrupted restores don't
 * point into nowhere.
 */
import Dexie from 'dexie'
import type { Table } from 'dexie'

export interface BookRow {
  /** stable identifier — EPUB `dc:identifier` if available, else file hash */
  id: string
  editionId: string
  title: string
  author?: string
  language?: string
  /** full EPUB file as Blob */
  blob: Blob
  addedAt: number
  lastOpenedAt?: number
}

export interface ProgressRow {
  bookId: string
  editionId: string
  cfi?: string
  fraction?: number
  tocItemId?: string
  updatedAt: number
}

export interface BookmarkRow {
  id?: number
  bookId: string
  editionId: string
  cfi: string
  label: string
  createdAt: number
}

export type ThemeMode = 'sepia' | 'light' | 'dark'

export type UILang = 'zh' | 'en'

export interface SettingsRow {
  key: 'ui'
  theme: ThemeMode
  fontSize: number // percent
  lineHeight: number
  margin: number // rem
  justify: boolean
  hyphenate: boolean
  lang: UILang
}

export const DEFAULT_SETTINGS: SettingsRow = {
  key: 'ui',
  theme: 'sepia',
  fontSize: 110,
  lineHeight: 1.55,
  margin: 2,
  justify: true,
  hyphenate: true,
  lang: 'zh',
}

class MysteryReaderDB extends Dexie {
  books!: Table<BookRow, string>
  progress!: Table<ProgressRow, [string, string]>
  bookmarks!: Table<BookmarkRow, number>
  settings!: Table<SettingsRow, string>

  constructor() {
    super('mystery-reader')
    this.version(1).stores({
      books: '&id, addedAt, lastOpenedAt',
      progress: '[bookId+editionId], bookId, updatedAt',
      bookmarks: '++id, [bookId+editionId], createdAt',
      settings: '&key',
    })
  }
}

export const db = new MysteryReaderDB()

/** Simple SHA-256 over a Blob → hex. */
export async function hashBlob(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', buf)
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function loadSettings(): Promise<SettingsRow> {
  const row = await db.settings.get('ui')
  return row ?? DEFAULT_SETTINGS
}

export async function saveSettings(s: SettingsRow): Promise<void> {
  await db.settings.put(s)
}

export async function saveProgress(row: ProgressRow): Promise<void> {
  await db.progress.put(row)
}

export async function loadProgress(
  bookId: string,
  editionId: string,
): Promise<ProgressRow | undefined> {
  return db.progress.get([bookId, editionId])
}
