import { db, hashBlob, type BookRow } from '../storage/db'

/**
 * Read a basic title/author/identifier out of an EPUB's package.opf file,
 * without a full EPUB parser. Falls back to filename-based title on failure.
 */
async function sniffEpubMetadata(
  blob: Blob,
  fallbackFileName: string,
): Promise<{ title: string; author?: string; language?: string; dcIdentifier?: string }> {
  const fallbackTitle = fallbackFileName.replace(/\.epub$/i, '')
  try {
    // Dynamic import keeps fflate out of the primary bundle path.
    const { unzipSync, strFromU8 } = await import('fflate')
    const buf = new Uint8Array(await blob.arrayBuffer())
    const entries = unzipSync(buf, {
      filter: (f) =>
        f.name === 'META-INF/container.xml' ||
        f.name.endsWith('.opf'),
    })
    const containerXml = entries['META-INF/container.xml']
    if (!containerXml) return { title: fallbackTitle }
    const container = strFromU8(containerXml)
    const opfPath = container.match(/full-path="([^"]+)"/)?.[1]
    if (!opfPath) return { title: fallbackTitle }
    // Some opf files are nested under OEBPS/; they will only match entries[]
    // if filter picked them, so re-parse if needed.
    let opfU8 = entries[opfPath]
    if (!opfU8) {
      const all = unzipSync(buf)
      opfU8 = all[opfPath]
    }
    if (!opfU8) return { title: fallbackTitle }
    const opf = strFromU8(opfU8)
    const pick = (tag: string) =>
      opf.match(new RegExp(`<dc:${tag}[^>]*>([^<]+)</dc:${tag}>`, 'i'))?.[1]?.trim()
    return {
      title: pick('title') ?? fallbackTitle,
      author: pick('creator'),
      language: pick('language'),
      dcIdentifier: pick('identifier'),
    }
  } catch (e) {
    console.warn('[import] epub metadata sniff failed', e)
    return { title: fallbackTitle }
  }
}

/** Import an EPUB Blob into Dexie. Returns the stored row. */
export async function importBook(file: File | Blob, fileName: string): Promise<BookRow> {
  const blob = file instanceof Blob ? file : new Blob([file])
  const meta = await sniffEpubMetadata(blob, fileName)
  const editionId = (await hashBlob(blob)).slice(0, 16)
  const id = meta.dcIdentifier
    ? `epub:${meta.dcIdentifier}`
    : `hash:${editionId}`
  const existing = await db.books.get(id)
  const row: BookRow = {
    id,
    editionId,
    title: meta.title,
    author: meta.author,
    language: meta.language,
    blob,
    addedAt: existing?.addedAt ?? Date.now(),
    lastOpenedAt: Date.now(),
  }
  await db.books.put(row)
  return row
}

const EPUB_EXT = /\.epub$/i

export function isEpubFile(f: File): boolean {
  return EPUB_EXT.test(f.name) || f.type === 'application/epub+zip'
}
