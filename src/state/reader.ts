import { create } from 'zustand'
import type { ThemeMode } from '../storage/db'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../storage/db'

interface ReaderUIState {
  /** Loaded? (db settings fetched) */
  ready: boolean
  theme: ThemeMode
  fontSize: number
  lineHeight: number
  margin: number
  justify: boolean
  hyphenate: boolean
  tocOpen: boolean
  settingsOpen: boolean

  /** selection from engine */
  selection: { text: string; cfi: string } | null

  /** position */
  cfi: string | null
  fraction: number
  tocLabel: string | null

  /** actions */
  hydrate: () => Promise<void>
  setTheme: (t: ThemeMode) => void
  setFontSize: (n: number) => void
  setLineHeight: (n: number) => void
  setMargin: (n: number) => void
  setJustify: (b: boolean) => void
  setHyphenate: (b: boolean) => void
  toggleToc: () => void
  toggleSettings: () => void
  setSelection: (s: ReaderUIState['selection']) => void
  setPosition: (p: { cfi: string; fraction: number; tocLabel: string | null }) => void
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

  hydrate: async () => {
    const s = await loadSettings()
    set({
      ready: true,
      theme: s.theme,
      fontSize: s.fontSize,
      lineHeight: s.lineHeight,
      margin: s.margin,
      justify: s.justify,
      hyphenate: s.hyphenate,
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
  toggleToc: () => set({ tocOpen: !get().tocOpen }),
  toggleSettings: () => set({ settingsOpen: !get().settingsOpen }),
  setSelection: (s) => set({ selection: s }),
  setPosition: (p) =>
    set({ cfi: p.cfi, fraction: p.fraction, tocLabel: p.tocLabel }),
}))
