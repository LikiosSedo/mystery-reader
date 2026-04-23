export type Lang = 'zh' | 'en'

// The dictionaries share the same nested shape; we infer the shape from
// the `zh` pack and then structurally type the overall object so both
// language packs have identical widened (string) types — otherwise TS's
// literal-narrowing across `STRINGS[lang]` would reject the union.
type DeepWiden<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepWiden<T[K]>
}

export const STRINGS = {
  zh: {
    appTitle: 'Mystery Reader',
    topbar: {
      toc: '目录',
      prev: '上一页',
      next: '下一页',
      settings: '设置',
      openFile: '打开文件',
    },
    toc: {
      heading: '目录',
      close: '关闭',
    },
    settings: {
      heading: '阅读设置',
      theme: '主题',
      themeLight: '亮',
      themeSepia: '羊皮纸',
      themeDark: '暗',
      fontSize: '字号',
      lineHeight: '行距',
      margin: '页边距',
      justify: '两端对齐',
      hyphenate: '英文连字符 (hyphenation)',
      language: '界面语言',
      langZh: '中文',
      langEn: 'English',
      library: '书库',
      removeBook: '移除',
    },
    progress: {
      percent: '进度',
    },
    selection: {
      askAi: '问 AI',
      phase2Stub: 'Phase 2 会接上 AI\n\n已选中：\n',
    },
    dropzone: {
      overlay: '松手导入 EPUB',
    },
    library: {
      empty: '（书库为空，Whose Body? 会在首次加载时写入）',
    },
    importError: {
      notEpub: '请选择一个 EPUB 文件',
      generic: '导入失败',
    },
  },
  en: {
    appTitle: 'Mystery Reader',
    topbar: {
      toc: 'Contents',
      prev: 'Previous',
      next: 'Next',
      settings: 'Settings',
      openFile: 'Open',
    },
    toc: {
      heading: 'Contents',
      close: 'Close',
    },
    settings: {
      heading: 'Reading settings',
      theme: 'Theme',
      themeLight: 'Light',
      themeSepia: 'Sepia',
      themeDark: 'Dark',
      fontSize: 'Font size',
      lineHeight: 'Line height',
      margin: 'Margin',
      justify: 'Justify',
      hyphenate: 'Hyphenation',
      language: 'Interface language',
      langZh: '中文',
      langEn: 'English',
      library: 'Library',
      removeBook: 'Remove',
    },
    progress: {
      percent: 'Progress',
    },
    selection: {
      askAi: 'Ask AI',
      phase2Stub: 'Phase 2 will wire the AI\n\nSelected:\n',
    },
    dropzone: {
      overlay: 'Drop to import EPUB',
    },
    library: {
      empty: '(Library is empty; Whose Body? will be seeded on first run.)',
    },
    importError: {
      notEpub: 'Please select an EPUB file.',
      generic: 'Import failed',
    },
  },
} as const

export type StringsT = DeepWiden<(typeof STRINGS)['zh']>

export function detectLang(): Lang {
  if (typeof navigator === 'undefined') return 'zh'
  const preferred = [navigator.language, ...(navigator.languages ?? [])].filter(Boolean)
  for (const l of preferred) {
    if (/^zh/i.test(l)) return 'zh'
    if (/^en/i.test(l)) return 'en'
  }
  return 'zh'
}
