import { create } from 'zustand'
import type { ThemeMode, UILang } from '../storage/db'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../storage/db'
import { detectLang, STRINGS, type StringsT } from '../i18n/strings'

interface ReaderUIState {
  /** Loaded? (db settings fetched) */
  ready: boolean
  theme: ThemeMode
  fontSize: number
  lineHeight: number
  margin: number
  justify: boolean
  hyphenate: boolean
  lang: UILang
  tocOpen: boolean
  settingsOpen: boolean

  /** selection from engine */
  selection: { text: string; cfi: string } | null

  /** position */
  cfi: string | null
  fraction: number
  tocLabel: string | null

  /** current active book id + triggerer for reloads */
  activeBookId: string | null
  activeBookTick: number

  /** actions */
  hydrate: () => Promise<void>
  setTheme: (t: ThemeMode) => void
  setFontSize: (n: number) => void
  setLineHeight: (n: number) => void
  setMargin: (n: number) => void
  setJustify: (b: boolean) => void
  setHyphenate: (b: boolean) => void
  setLang: (l: UILang) => void
  toggleToc: () => void
  toggleSettings: () => void
  openSettings: () => void
  setSelection: (s: ReaderUIState['selection']) => void
  setPosition: (p: { cfi: string; fraction: number; tocLabel: string | null }) => void
  setActiveBookId: (id: string) => void
}

const persistTimer: { id: number | undefined } = { id: undefined }
function persistSoon(state: ReaderUIState) {
  if (persistTimer.id !== undefined) window.clearTimeout(persistTimer.id)
  persistTimer.id = window.setTimeout(() => {
    void saveSettings({
      key: 'ui',
      theme: state.theme,
      fontSize: state.fontSize,
      lineHeight: state.lineHeight,
      margin: state.margin,
      justify: state.justify,
      hyphenate: state.hyphenate,
      lang: state.lang,
    })
  }, 250)
}

export const useReader = create<ReaderUIState>((set, get) => ({
  ready: false,
  ...DEFAULT_SETTINGS,
  tocOpen: false,
  settingsOpen: false,
  selection: null,
  cfi: null,
  fraction: 0,
  tocLabel: null,
  activeBookId: null,
  activeBookTick: 0,

  hydrate: async () => {
    const s = await loadSettings()
    // If the user has never set a language, auto-detect from browser once.
    const lang: UILang = s.lang ?? detectLang()
    set({
      ready: true,
      theme: s.theme,
      fontSize: s.fontSize,
      lineHeight: s.lineHeight,
      margin: s.margin,
      justify: s.justify,
      hyphenate: s.hyphenate,
      lang,
    })
  },

  setTheme: (t) => {
    set({ theme: t })
    persistSoon(get())
  },
  setFontSize: (n) => {
    set({ fontSize: n })
    persistSoon(get())
  },
  setLineHeight: (n) => {
    set({ lineHeight: n })
    persistSoon(get())
  },
  setMargin: (n) => {
    set({ margin: n })
    persistSoon(get())
  },
  setJustify: (b) => {
    set({ justify: b })
    persistSoon(get())
  },
  setHyphenate: (b) => {
    set({ hyphenate: b })
    persistSoon(get())
  },
  setLang: (l) => {
    set({ lang: l })
    persistSoon(get())
  },
  toggleToc: () => set({ tocOpen: !get().tocOpen }),
  toggleSettings: () => set({ settingsOpen: !get().settingsOpen }),
  openSettings: () => set({ settingsOpen: true }),
  setSelection: (s) => set({ selection: s }),
  setPosition: (p) =>
    set({ cfi: p.cfi, fraction: p.fraction, tocLabel: p.tocLabel }),
  setActiveBookId: (id) =>
    set({ activeBookId: id, activeBookTick: get().activeBookTick + 1 }),
}))

/** React hook sugar for translated strings. */
export function useT(): StringsT {
  const lang = useReader((s) => s.lang)
  return STRINGS[lang]
}
