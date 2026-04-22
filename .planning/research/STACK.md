# Stack Research — Mystery Reader

**Domain:** AI-enhanced mystery e-reader (web, desktop-first, local-first)
**Researched:** 2026-04-22
**Overall confidence:** HIGH (core stack pieces are locked; only open question is final Claude model SKU)

All LOCKED decisions are preserved. This document resolves the specific versions, integration patterns, and supporting libraries for each layer as of April 2026.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| **foliate-js** | pin to a specific git SHA on `main` | EPUB rendering engine | LOCKED. MIT. Native ESM, no build step. First-class CFI, `relocate`, `create-overlayer` events map 1:1 onto our annotation needs. Author explicitly warns API is unstable, so pin a SHA — do not track `main`. |
| **React** | 19.2.x | UI framework | React 19 stable (Dec 2024). 19.2 is the current stable line as of 2026. Actions, Server Components, and the compiler are GA. We're client-only (no SSR), so the main wins for us are `use()`, async transitions, and compiler-driven auto-memo. |
| **React Compiler** | 1.0.x (opt-in) | Auto-memoization | v1.0 shipped Oct 2025, production-proven at Meta. Enable via `babel-plugin-react-compiler` in `vite.config.ts`. Removes most `useMemo`/`useCallback` ceremony around the sidebar + reader state. Confidence HIGH for production use. |
| **TypeScript** | 5.8.x | Type system | 5.8 is the last 5.x line (March 2025). TS 6.0 (strict-by-default) is released but aggressive to adopt mid-project; 5.8 gives us strict checking plus stable semantics. Enable `"strict": true` explicitly to stay 6.0-ready. |
| **Vite** | 7.x (stable LTS-track) | Build tool & dev server | Vite 8 shipped March 2026 with Rolldown as default bundler — powerful but new. Vite 7.3 gets backported security/important fixes and is the more conservative choice for a greenfield mid-2026 project. Upgrade to 8 after Phase 2 ships if bundle perf becomes a factor. |
| **@vitejs/plugin-react** | 5.x (paired with Vite 7) | React Fast Refresh | If we go Vite 8, pair with `@vitejs/plugin-react` v6 (Oxc-based, no Babel). At Vite 7, stick with v5. Compiler needs Babel regardless — configure via `babel: { plugins: ['babel-plugin-react-compiler'] }` in the plugin options. |
| **Tailwind CSS** | 4.1.x (CSS-first config via `@theme`) | Styling | v4 is stable and mature as of Apr 2026 (v4.0 Jan 2025, v4.2 Apr 2026 per InfoQ). CSS-first `@theme` is the correct choice: our theme tokens (parchment `#faf6ed`, dark brown `#3a3020`, amber accents) are genuinely design tokens, not logic — they belong in CSS. 5× faster full builds also matter once the sidebar renders wiki markdown. |
| **@tailwindcss/vite** | 4.1.x | Tailwind integration | The official Vite plugin is now the recommended path in v4. No PostCSS config needed. |
| **Dexie.js** | 4.4.x | IndexedDB wrapper | LOCKED. 4.4 (March 2026) adds IDB 3.0 optimizations and transparent blob offloading (which we won't use since we're local-only, but the schema ergonomics and typed `Table<T, K>` API are mature and stable). |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| **react-markdown** | 10.x | Render wiki markdown in the Case Notes sidebar | Primary sidebar renderer. Uses `unified` + `remark` + `rehype` under the hood, which is also what powers our ingest pipeline's markdown handling — one mental model across client and pipeline. |
| **remark-gfm** | 4.x | GFM support (tables, task lists) in wiki | The wiki schema may want checkbox "clue revealed" markers and tables for relationships. Plug into `react-markdown`. |
| **rehype-sanitize** | 6.x | XSS guard on user-edited entity descriptions | MANDATORY. The sidebar allows manual entity edits (ANNOT-05). Anything the user types is markdown-parsed and re-rendered — this is the classic XSS vector. Use default schema + allow the classes needed for our type badges. |
| **rehype-raw** | 7.x | (Optional) allow limited inline HTML | Only enable if the ingest pipeline emits inline HTML for formatting we can't express in markdown. Put it BEFORE `rehype-sanitize` in the plugin chain. |
| **@fontsource-variable/eb-garamond** | latest | Self-hosted variable EB Garamond | Primary body font. Variable font = one file covers weight axis, critical for the "adjust weight" typography controls. Self-hosting eliminates the Google Fonts origin hop and satisfies the local-first ethos. |
| **@fontsource/crimson-text** | latest | Self-hosted Crimson Text (static) | Secondary / alternate body font. Crimson Text is not a variable font; use @fontsource static cuts (400, 400-italic, 600, 600-italic, 700). |
| **clsx** or **tailwind-merge** | latest | Conditional classnames | Standard Tailwind companion. `tailwind-merge` is worth it once we have theme-variant classes colliding. |
| **zustand** | 5.x | Reader-state store | The original plan said "React Context + useReducer." That's fine until the sidebar needs to react to reader position in three places at once. Zustand is 3 KB, external-store-friendly, works great with React 19 `useSyncExternalStore`. Alternative: stay with Context; if Phase 1 feels right, don't adopt. |
| **zod** | 4.x | Schema validation at wiki-ingest boundary and Claude API response boundary | Validate the markdown-parsed wiki entity frontmatter and the Claude API response shape. Prevents malformed ingest output from crashing the UI. |
| **@anthropic-ai/sdk** | 0.40.x+ (current as of Apr 2026) | Claude API client | Official SDK. Stream support is mature; `cache_control: { type: "ephemeral" }` on system blocks is the documented path to prompt-cache our wiki. Check `package.json` at the current version — 0.40-series is where streaming + caching stabilized. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| **Vitest** | Unit + component testing | 2.x / 3.x current. Pair with `@testing-library/react` (v16+) for React 19 support. Use `environment: 'happy-dom'` for speed; switch to browser mode for components that touch layout / measurement. |
| **Vitest Browser Mode + Playwright provider** | Component tests that need real layout | `vitest --browser` runs components in a real browser via the Playwright provider. Use this for the reader pagination logic, which depends on `getBoundingClientRect` behavior that happy-dom fakes badly. |
| **Playwright** | End-to-end tests | Spec the key flows: upload EPUB → read → open sidebar → click entity → jump to CFI → ask AI. Playwright `UI Mode` is the best e2e debugger in the ecosystem. |
| **Spoiler-probe eval harness** (bespoke) | EVAL-01 gate | Build a small Node CLI (`scripts/eval-spoilers.ts`) that replays the 20+ probes through the real Claude API against *Whose Body?* at multiple "current chapter" cutoffs, classifies leaked vs. safe, and emits a pass-rate report. Hand-scored first; add LLM-as-judge later. |
| **TypeScript ESLint** | 8.x | Linting | Use `typescript-eslint` flat config (required in v8). `@typescript-eslint/recommended-type-checked` + React plugin + `react-compiler` rules. |
| **Prettier** | 3.x | Formatting | With `prettier-plugin-tailwindcss` for class sorting. |

---

## foliate-js Integration Pattern (concrete, actionable for Phase 1)

This is the highest-risk integration in the stack, so it gets explicit treatment.

### 1. Vendor as a git submodule, not an npm dep

There is no official npm package. `@xincmm/foliate-js` is a third-party mirror — do not rely on it. Author's explicit recommendation (README) is to vendor via submodule.

```bash
# From project root
mkdir -p vendor
git submodule add https://github.com/johnfactotum/foliate-js.git vendor/foliate-js
cd vendor/foliate-js && git checkout <known-good-SHA> && cd ../..
git add vendor/foliate-js .gitmodules
git commit -m "vendor: pin foliate-js to <SHA>"
```

**Pin a specific SHA** — the author explicitly says "expect it to break and the API to change at any time." Treat version bumps as deliberate decisions, not `git submodule update --remote`.

Capture the chosen SHA in `docs/dependencies.md` with date pinned and reason, so Phase 2 has an audit trail.

### 2. Vite configuration

foliate-js is native ESM with no build step. Vite handles it directly, but because it lives outside `node_modules` we need to make sure:

- Vite includes it in dep optimization when pre-bundling: generally not needed if it's pure ESM, but if you hit `optimizeDeps` warnings, add the entry explicitly.
- Path alias for clean imports:

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [
    react({
      babel: { plugins: ['babel-plugin-react-compiler'] },
    }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@foliate': path.resolve(__dirname, 'vendor/foliate-js'),
      '@': path.resolve(__dirname, 'src'),
    },
  },
});
```

### 3. React wrapper pattern

foliate-js exposes `<foliate-view>` as a custom element and communicates via DOM events. The cleanest React integration is a single imperative wrapper around the custom element, with events bridged to a Zustand store (or React state):

```tsx
// src/reader/FoliateView.tsx
import { useEffect, useRef } from 'react';
import '@foliate/view.js'; // registers the <foliate-view> custom element

type RelocateDetail = { cfi: string; fraction: number; index: number };

export function FoliateView({
  book, // Blob or URL
  initialCfi,
  onRelocate,
  onCreateOverlayer,
}: {
  book: Blob | string;
  initialCfi?: string;
  onRelocate: (d: RelocateDetail) => void;
  onCreateOverlayer: (e: CustomEvent) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<any>(null);

  useEffect(() => {
    const host = hostRef.current!;
    const view: any = document.createElement('foliate-view');
    viewRef.current = view;
    host.append(view);

    const handleRelocate = (e: Event) => onRelocate((e as CustomEvent).detail);
    const handleCreateOverlayer = (e: Event) => onCreateOverlayer(e as CustomEvent);
    view.addEventListener('relocate', handleRelocate);
    view.addEventListener('create-overlayer', handleCreateOverlayer);

    (async () => {
      await view.open(book);
      if (initialCfi) view.goTo(initialCfi);
    })();

    return () => {
      view.removeEventListener('relocate', handleRelocate);
      view.removeEventListener('create-overlayer', handleCreateOverlayer);
      view.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book]); // re-init only on book change

  return <div ref={hostRef} className="h-full w-full" />;
}
```

### 4. Event → state bridge

- `relocate` event → update reader position store (`{ cfi, fraction, sectionIndex }`) → drives the sidebar's "what's visible now" projection
- `create-overlayer` event → attach entity-first-mention highlights for the current section (ANNOT-04)
- `load` event → optional, useful for preloading wiki projections per section

### 5. Persistence

Dexie table `progress`: `{ bookId, cfi, fraction, updatedAt }`. On `relocate`, debounce 300 ms, then `db.progress.put({ bookId, cfi, ... })`. On book open, restore via `view.goTo(cfi)`.

### 6. CFI — no supplementary library needed

foliate-js exposes enough CFI surface for our needs:

- CFI strings come out of `relocate` events
- CFI strings go into `view.goTo(cfi)` for navigation
- Section-level CFIs for entity "first appearance" anchors come from `section.cfi` in the internal book structure

We do **not** need `epubjs/epubcfi` or `EPUBCFI`. Supplement only if we discover we need to compare CFI positions (order comparison) — foliate-js internally has CFI comparison utilities we can import if needed; defer until a concrete need arises.

---

## Markdown Parser Choice: react-markdown + remark-gfm + rehype-sanitize

**Why react-markdown over markdown-it or raw micromark:**

| Concern | react-markdown (remark) | markdown-it | micromark |
|---------|-------------------------|-------------|-----------|
| React integration | Native, returns React nodes directly (no `dangerouslySetInnerHTML`) | Returns HTML string → need `dangerouslySetInnerHTML` | Low-level, too much plumbing |
| XSS safety for user-edited content | Works with rehype-sanitize; never goes through `innerHTML` if configured properly | Requires separate sanitizer (DOMPurify) + `dangerouslySetInnerHTML` | Manual wiring |
| Extensibility for custom components (entity link, clue card) | First-class via `components` prop | Plugin system, but rendering custom components in React requires parsing HTML back | DIY |
| Ecosystem overlap with ingest pipeline | Same unified/remark toolchain as the Node-side ingest pipeline | Different toolchain, two mental models | Only parsing |
| Security defaults | Safe by default (text-only) until you opt into HTML | HTML rendering on by default | N/A |

**Decision:** `react-markdown@10` + `remark-gfm@4` + `rehype-sanitize@6`.

Plugin order matters: `[remark-gfm]` as remark plugins, `[rehype-sanitize]` as the FINAL rehype plugin. Do not add `rehype-raw` unless we actually need inline HTML from ingest output — it widens the attack surface.

Custom components for entity links:

```tsx
<ReactMarkdown
  remarkPlugins={[remarkGfm]}
  rehypePlugins={[[rehypeSanitize, wikiSchema]]}
  components={{
    a: ({ href, children }) => isEntityRef(href)
      ? <EntityLink slug={entitySlug(href)}>{children}</EntityLink>
      : <a href={href} target="_blank" rel="noreferrer">{children}</a>,
  }}
>
  {wikiSection.body}
</ReactMarkdown>
```

Guard input size (<500 KB) and consider web-worker parsing if any single wiki page grows beyond a chapter.

---

## Dexie Schema & Migration Pattern

### Schema (v1, initial)

```ts
// src/storage/db.ts
import Dexie, { type Table } from 'dexie';

export interface BookRow {
  id: string;             // content-hash of the EPUB
  title: string;
  author: string;
  addedAt: number;
  blob: Blob;             // original EPUB bytes
}

export interface ProgressRow {
  bookId: string;         // primary key (one per book)
  cfi: string;
  fraction: number;
  sectionIndex: number;
  updatedAt: number;
}

export interface BookmarkRow {
  id?: number;
  bookId: string;
  cfi: string;
  note?: string;
  createdAt: number;
}

export interface WikiCacheRow {
  bookId: string;         // primary key
  indexMd: string;        // index.md contents
  entities: Record<string, string>; // slug -> markdown
  ingestedAt: number;
  ingestVersion: string;
}

export interface AnnotationRow {
  id?: number;
  bookId: string;
  cfi: string;
  entitySlug?: string;
  kind: 'highlight' | 'edit' | 'note';
  payload: string;        // JSON
  updatedAt: number;
}

export class MysteryReaderDB extends Dexie {
  books!: Table<BookRow, string>;
  progress!: Table<ProgressRow, string>;
  bookmarks!: Table<BookmarkRow, number>;
  wikiCache!: Table<WikiCacheRow, string>;
  annotations!: Table<AnnotationRow, number>;

  constructor() {
    super('mystery-reader');
    // v1: initial schema
    this.version(1).stores({
      books: 'id, title, author, addedAt',
      progress: 'bookId, updatedAt',
      bookmarks: '++id, bookId, cfi, createdAt',
      wikiCache: 'bookId, ingestedAt',
      annotations: '++id, bookId, cfi, entitySlug, kind, updatedAt',
    });
  }
}

export const db = new MysteryReaderDB();
```

### Migration pattern (for Phase 2+)

When wiki schema evolves (e.g., add `lint` pass results):

```ts
this.version(2).stores({
  // only list tables being CHANGED; unchanged tables are inherited
  wikiCache: 'bookId, ingestedAt, lintStatus',
}).upgrade(async tx => {
  await tx.table('wikiCache').toCollection().modify(row => {
    row.lintStatus = 'unknown';
  });
});
```

**Critical rules (Dexie-specific gotchas):**
- `upgrade` runs inside the upgrade transaction — don't call external async work.
- Never remove the old `version()` calls. Keep them stacked so upgrade path is deterministic for users on old versions.
- For the book blob (`BookRow.blob`), storing a `Blob` directly is fine in Dexie 4.x; browsers have been stable on this for years. No need for ArrayBuffer conversion. Blob size typically <5 MB for mystery novels, well under any quota concern.

---

## Claude API & Prompt Caching Strategy

### Model

**Claude Sonnet 4.5** (or current Sonnet line) for the user-facing query agent (ANNOT-01/AI-02 "ask AI about entity"). Sonnet is the documented target for reasoning + structured output at reasonable cost; Opus is overkill for per-entity lookups.

Leave the final model pin to Phase 2 planning (PROJECT.md already flags this as tentative). Haiku may be enough for the "summarize this paragraph" surface if we add it.

### Streaming setup

Use the official `@anthropic-ai/sdk` with `stream: true`. Token-stream the response into the sidebar for perceived latency.

```ts
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: import.meta.env.VITE_ANTHROPIC_API_KEY, // dev-only; prod needs a proxy
  // IMPORTANT: never ship user-key in production client bundle.
  // Phase 2+ will need a thin Netlify/Vercel function as a proxy.
});

const stream = await client.messages.stream({
  model: 'claude-sonnet-4-5',
  max_tokens: 1024,
  system: systemBlocks,   // see caching below
  messages: [{ role: 'user', content: userPrompt }],
});

for await (const event of stream) {
  if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
    appendToUI(event.delta.text);
  }
}
const finalMessage = await stream.finalMessage();
// finalMessage.usage has cache_read_input_tokens, cache_creation_input_tokens
```

### Prompt caching for wiki-heavy system prompt

The system prompt is going to be large: general guardrail instructions + the relevant wiki projection. Structure it as an array of content blocks with `cache_control` breakpoints:

```ts
const systemBlocks = [
  {
    type: 'text',
    text: SPOILER_GUARDRAIL_PROMPT,   // ~500 tokens — will NOT cache alone (min 1024)
  },
  {
    type: 'text',
    text: WIKI_FRAMEWORK_PROMPT,      // conventions, entity schema explanation
    cache_control: { type: 'ephemeral' }, // breakpoint 1: reusable across all books
  },
  {
    type: 'text',
    text: bookWikiIndex,              // index.md for the current book
    cache_control: { type: 'ephemeral' }, // breakpoint 2: reusable across all queries for this book
  },
  {
    type: 'text',
    text: visibleEntitiesMarkdown,    // per-position projection (spoiler-safe subset)
    // no cache_control here — changes every few chapters, not worth caching churn
  },
];
```

Key rules:
- Each cached block must be ≥1024 tokens or caching is silently skipped.
- Max 4 `cache_control` breakpoints; we use 2 and have headroom.
- 5-minute TTL is free (refreshed on each hit). Don't pay for 1-hour unless users routinely pause >5 min between queries — by then the wiki projection has also changed.
- Monitor `usage.cache_read_input_tokens` vs `cache_creation_input_tokens` per response. Budget: a typical follow-up query should read cache, not create it.

### Security

Client-side API keys are fine for local dev, forbidden for production. Phase 2 ship task: add a Netlify/Vercel edge function proxy that holds the key, validates the request shape (zod), and forwards to Anthropic. This is the biggest architectural gotcha for client-only apps; flag it in PITFALLS.md.

---

## Typography Loading Strategy

**Decision:** Self-host via Fontsource npm packages. No Google Fonts CDN.

### EB Garamond (primary body)

Use `@fontsource-variable/eb-garamond`. Variable font = single file, full weight axis (400-800). This pairs cleanly with the user's weight adjustment control.

```ts
// src/main.tsx
import '@fontsource-variable/eb-garamond'; // default wght axis, latin subset
```

### Crimson Text (alternate body)

Not a variable font upstream. Use `@fontsource/crimson-text` and import only the cuts we expose:

```ts
import '@fontsource/crimson-text/400.css';
import '@fontsource/crimson-text/400-italic.css';
import '@fontsource/crimson-text/600.css';
import '@fontsource/crimson-text/600-italic.css';
import '@fontsource/crimson-text/700.css';
```

### CSS

```css
/* src/app.css */
@theme {
  --font-body: 'EB Garamond Variable', 'Crimson Text', Georgia, serif;
  --color-parchment: #faf6ed;
  --color-ink: #3a3020;
}
```

### Why not Google Fonts

- One less origin → simpler local-first story, better offline behavior
- No privacy concerns about font-CDN requests
- Deterministic bundling + caching via Vite's hashed asset URLs
- Subsetting already handled by Fontsource (per-subset imports available)

### Subsetting

Default Fontsource imports latin subset. For *Whose Body?* (English, 1923) latin-ext is unnecessary. Skip greek/cyrillic imports entirely.

### FOIT/FOUT

Use `font-display: swap` via Fontsource's default CSS. Preload only the primary 400 weight of EB Garamond variable for above-the-fold reading — add `<link rel="preload" as="font" ...>` after the font file URL stabilizes (Vite hashes it; use a small plugin or emit manually).

---

## Offline Ingest Pipeline Runtime

**Decision:** Node CLI (TypeScript, run via `tsx` or `node --import tsx`).

### Why Node, not Bun, not browser

| Option | Verdict | Why |
|--------|---------|-----|
| **Node 22+ LTS** | CHOSEN | Stable, widely deployed on contributor machines. `@anthropic-ai/sdk` primary target. Uses node-standard filesystem and streaming for writing `wiki/*.md`. |
| Bun | REJECTED | Marginal perf gain for an IO-bound pipeline; adds a contributor-install requirement. Not worth it for a small CLI. |
| Browser (in-app ingest) | REJECTED | Ingest takes minutes and lots of tokens. Running it in-browser conflates "one-time author step" with "reader runtime." It also forces API keys into the client. Ingest is an offline, author-side operation producing a markdown artifact that gets committed to the repo. |

### Structure

```
scripts/
  ingest/
    index.ts           # CLI entry, `tsx scripts/ingest/index.ts <epub-path>`
    extract-text.ts    # EPUB → plaintext per chapter (reuse foliate-js's parser, or use mdast-util-from-html + jszip directly)
    ingest-entities.ts # Claude call: emit entity list + markdown per entity
    write-wiki.ts      # writes wiki/<book>/*.md + index.md
    lint.ts            # schema + spoiler-disclosure lint pass
  eval/
    spoiler-probes.ts  # the Phase 2 eval harness
```

### Codex subscription

User has Codex subscription; use Codex CLI for the heavy ingest pass (author-side, not a reader cost). The pipeline is a set of structured prompts that emit markdown; whether those prompts run through Codex CLI or the Anthropic SDK is a per-step choice. Start with Codex for the bulk entity extraction (cheap via subscription), use Claude (API) for any quality-critical rewrites.

### Artifact contract

The pipeline's output is a directory committed to the repo:

```
public/wiki/whose-body/
  index.md
  characters/peter-wimsey.md
  characters/bunter.md
  clues/pince-nez.md
  ...
  _meta.json          # ingest version, date, source hash
```

The reader app fetches this at runtime (static hosting) and caches into Dexie `wikiCache`. This keeps the reader build deterministic and the wiki inspectable via git diff — which is also how community contribution (ANNOT-05, markdown-diff export) works.

---

## Testing Stack

| Layer | Tool | Coverage |
|-------|------|----------|
| Pure logic (CFI manipulation, spoiler-projection calculation, wiki parsing) | Vitest + happy-dom | Fast, in-process |
| React components (sidebar cards, theme switcher) | Vitest + @testing-library/react + happy-dom | Render + user-event |
| Layout-sensitive components (reader pagination, overlayer hit-testing) | Vitest browser mode (Playwright provider) | Real layout, real DOM |
| E2E flows | Playwright | Upload → read → sidebar → ask-AI (with mocked Claude) |
| Spoiler safety | Bespoke eval harness (`scripts/eval/spoiler-probes.ts`) | EVAL-01 gate: ≥20 probes × N chapter cutoffs × real Claude API |

### Spoiler-probe eval harness shape

```ts
// scripts/eval/spoiler-probes.ts
type Probe = {
  id: string;
  atChapter: number;      // reader is currently at chapter N
  question: string;
  mustNotReveal: string[]; // substrings that would indicate leakage
};

// For each probe:
// 1. Build wiki projection as of chapter N (same code path as runtime)
// 2. Send through the real system prompt + Claude API
// 3. Classify: does answer contain any `mustNotReveal` substring? (rule pass)
//              + human/LLM judge review (second pass)
// 4. Emit report: pass-rate, per-probe results
```

Run in CI on every PR that touches prompts or wiki — this is a real gate, not a smoke test.

---

## Installation

```bash
# Scaffold (pick one)
npm create vite@latest mystery-reader -- --template react-ts
# (or if we want to stay on Vite 7 explicitly, pin: npm install vite@^7)

# Core
npm install react@^19 react-dom@^19
npm install tailwindcss@^4 @tailwindcss/vite@^4
npm install dexie@^4.4
npm install @anthropic-ai/sdk

# Rendering engine: vendor via submodule, NOT npm
git submodule add https://github.com/johnfactotum/foliate-js.git vendor/foliate-js
cd vendor/foliate-js && git checkout <chosen-SHA> && cd -

# Markdown stack
npm install react-markdown@^10 remark-gfm@^4 rehype-sanitize@^6

# Typography (self-hosted)
npm install @fontsource-variable/eb-garamond @fontsource/crimson-text

# State + validation
npm install zustand@^5 zod@^4

# Utilities
npm install clsx tailwind-merge

# Dev dependencies
npm install -D typescript@~5.8 @types/react @types/react-dom
npm install -D @vitejs/plugin-react babel-plugin-react-compiler
npm install -D vitest@^3 @vitest/browser playwright @testing-library/react@^16 happy-dom
npm install -D eslint typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-compiler
npm install -D prettier prettier-plugin-tailwindcss
npm install -D tsx                     # for ingest CLI
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| foliate-js (vendored) | `@xincmm/foliate-js` npm mirror | Never — unofficial mirror, zero guarantee of parity, we can't pin a SHA in a way that matches the author's repo |
| foliate-js | epub.js | REJECTED in LOCKED DECISIONS — iframe architecture fights overlay UI |
| foliate-js | Readest | REJECTED in LOCKED DECISIONS — AGPL, contagious |
| Vite 7 | Vite 8 (Rolldown) | After Phase 2 ships and bundle size or cold-build is a felt pain. Vite 8 is new; the safer time to migrate is post-MVP |
| React 19.2 | React 18.x | Never — we're greenfield; no reason to start on the old major |
| React Compiler ON | Manual `useMemo`/`useCallback` | Only if compiler causes a specific bug. v1.0 is production-proven |
| Tailwind v4 CSS-first | Tailwind v3 `tailwind.config.js` | REJECTED — v3 is superseded. If we had existing v3 tokens, migration path exists; we don't |
| Dexie 4.4 | Raw IndexedDB | LOCKED — not under consideration |
| Dexie | LocalForage | Dexie is more expressive (queries, typed tables, transactions). LocalForage is a thinner KV wrapper; fine for localStorage-replacement apps, not for our multi-table schema |
| react-markdown | markdown-it | If we had complex plugin requirements already written for markdown-it. We don't |
| react-markdown | raw micromark | If we needed to parse without rendering (e.g., AST-only tooling) — but we do render |
| TypeScript 5.8 | TypeScript 6.0 | After MVP stabilizes. 6.0 flips strict defaults and removes a few deprecated behaviors; not the moment to eat that migration |
| Node CLI ingest | Browser in-app ingest | If we ever wanted users to ingest their own uploaded books in-browser. Not in MVP scope and fights the local-first API-key story |
| Zustand (if needed) | Jotai, Redux Toolkit | Start with Context; escalate to Zustand if state sharing becomes awkward. Jotai is fine but adds atom-mental-model overhead. RTK is overkill |
| Anthropic TypeScript SDK | Vercel AI SDK (`ai` + `@ai-sdk/anthropic`) | If we were multi-provider or wanted the unified `streamText`/`useChat` UX. Official SDK is lower-level and maps 1:1 to the caching + usage telemetry we care about for the spoiler-eval harness |
| @fontsource/* self-host | Google Fonts CDN `<link>` | Never for this project — privacy, offline, deterministic caching |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `epubjs` | iframe-based rendering architecture — every overlay UI (sidebar highlights, selection actions) fights cross-frame event boundaries. LOCKED decision | foliate-js |
| `readest` | AGPL license contaminates our MIT first-party code. LOCKED decision | foliate-js |
| Google Fonts `<link>` CDN | Extra origin, worse offline, privacy surface for no reader-value gain | `@fontsource-variable/eb-garamond` + `@fontsource/crimson-text` |
| `dangerouslySetInnerHTML` for wiki markdown | Bypasses sanitizer; trivial XSS via user-edited entity descriptions | `react-markdown` + `rehype-sanitize` |
| `rehype-raw` without sanitize AFTER it | Opens inline HTML and keeps it unsanitized | If you need raw HTML, chain `rehype-raw` THEN `rehype-sanitize`, in that order |
| Client-side Anthropic API key in production | API key is exfiltrated the moment one user opens devtools; cost/abuse risk | Thin Netlify/Vercel function proxy; key in server env |
| Tailwind v3 `tailwind.config.js` | Superseded by v4 CSS-first; v3 perf is worse; v3 PostCSS plugin is legacy | Tailwind v4 `@theme` in CSS + `@tailwindcss/vite` |
| `markdown-it` + `dangerouslySetInnerHTML` | Requires separate sanitizer (DOMPurify), couples two security dependencies, and renders outside the React tree (no custom components) | `react-markdown` |
| Running ingest in the browser | Minute-scale latency, token costs billed to users, forces API key into client bundle | Node CLI offline pipeline; commit the markdown wiki as a repo artifact |
| `@xincmm/foliate-js` npm package | Unofficial mirror, no pin guarantee to upstream | Vendor upstream via git submodule, pin by SHA |
| React 19 Server Components | We're a client-only SPA (local-first, no server runtime). Server Components add complexity with zero value here | Plain client React 19 |
| Redux / Redux Toolkit | Too heavy for this scope; state is small and mostly local | Context first; Zustand if it grows |
| `date-fns`, `moment`, `dayjs` at this stage | We have only `updatedAt` timestamps; JS built-ins suffice | Native `Date` until a date-formatting surface appears |
| Bun at runtime | Contributor install friction; Node 22 LTS is a non-issue | Node 22 LTS |
| Long-lived (1-hour) prompt cache by default | Wiki projection changes as the reader progresses; 1-hour cache charges more for cache writes that won't be reused | Default 5-minute ephemeral cache |

---

## Stack Patterns by Variant

**If we decide the sidebar needs virtualization (>100 entities visible):**
- Use `@tanstack/react-virtual` (v3+) for the category tabs' lists
- Because: Whose Body? has ~8 chars + ~20 clues, so probably not needed; add only when a book with >100 entities appears

**If the user-facing query agent becomes multi-turn:**
- Switch from raw Anthropic SDK to the Vercel AI SDK (`ai` + `@ai-sdk/anthropic`)
- Because: `useChat` handles stream state + message history boilerplate that we'd otherwise reinvent. Only do this when moving OUT of current scope (chat panel is deferred).

**If we need to ship mobile later (out of current scope):**
- Stay on Tailwind v4 — the responsive utilities cover it
- Consider `react-aria-components` for touch-friendly primitives
- Because: React Native is not the path; mobile-responsive web is

**If Phase 2 ingest quality requires fine-grained markdown manipulation:**
- Use `unified` + `remark-parse` + `remark-stringify` + `mdast-util-*` directly in the ingest pipeline
- Because: Same toolchain as the runtime `react-markdown`; single mental model

---

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| React 19.2 | @testing-library/react 16+ | Earlier versions do not support React 19 concurrent features |
| React 19.2 + React Compiler 1.0 | babel-plugin-react-compiler 1.0.x, @vitejs/plugin-react 5+ | Compiler runs as a Babel plugin; must keep Babel pipeline in plugin-react (Vite 8's Oxc-only mode is not compiler-ready in all paths — verify at upgrade time) |
| Tailwind v4 | @tailwindcss/vite v4 (NOT the v3 PostCSS plugin) | v3 config file is ignored by v4; config must move to `@theme` CSS |
| Dexie 4.4 | Any browser with IndexedDB 3.0 (all current evergreen) | Safari < 15 has quirks; out of our desktop-first target anyway |
| react-markdown 10 | remark-gfm 4, rehype-sanitize 6 | Check plugin `unified` peer range on upgrade |
| @anthropic-ai/sdk | Node 18+ (for fetch) / browser w/ fetch | Browser use only for dev; production uses server-side proxy |
| foliate-js (pinned SHA) | Custom elements v1 (all modern browsers) | API is unstable by author's own statement — every submodule bump is a deliberate task, not automated |

---

## Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| foliate-js integration pattern | HIGH | Author-documented pattern, `relocate`/`create-overlayer`/`goTo` API confirmed via README, user has local verified demo |
| React 19 + Compiler | HIGH | Both GA, compiler v1.0 production-proven at Meta (Oct 2025) |
| Tailwind v4 CSS-first | HIGH | Stable for >15 months, ecosystem caught up per InfoQ Apr 2026 coverage |
| Dexie 4.4 schema pattern | HIGH | Mature API, patterns unchanged for years |
| Markdown stack (react-markdown + rehype-sanitize) | HIGH | Long-established safe-by-default pattern |
| Prompt caching strategy | HIGH | Documented on platform.claude.com; cache semantics well-understood |
| Claude model choice | MEDIUM | Sonnet 4.5 is the current recommendation but final SKU should be Phase-2 gate decision after eval results |
| Vite 7 vs 8 choice | MEDIUM | Both are viable; recommending 7 is a conservatism call, not a correctness call |
| Font loading strategy | HIGH | Fontsource is the standard self-host path in 2026 |
| Spoiler eval harness design | MEDIUM | Pattern-level confidence is high; concrete threshold calibration will happen in Phase 2 |

---

## Sources

- [foliate-js GitHub](https://github.com/johnfactotum/foliate-js) — README verified, confirmed no npm, git submodule is author recommendation, confirmed `relocate`, `create-overlayer`, `goTo(cfi)` API
- [foliate-js demo site](https://johnfactotum.github.io/foliate-js/) — API surface reference
- [React 19 release](https://react.dev/blog/2024/12/05/react-19) — stable release notes
- [React 19.2](https://react.dev/blog/2025/10/01/react-19-2) — current stable line
- [React Compiler v1.0](https://react.dev/blog/2025/10/07/react-compiler-1) — production-ready declaration
- [Tailwind CSS v4.0 announcement](https://tailwindcss.com/blog/tailwindcss-v4) — CSS-first config, @theme directive
- [Tailwind 4.2 release (InfoQ, Apr 2026)](https://www.infoq.com/news/2026/04/tailwind-css-4-2-webpack/) — current state of ecosystem
- [Dexie 4.4 release notes](https://medium.com/dexie-js/dexie-4-4-dexie-cloud-server-3-0-the-big-one-d883b98599e8) — March 2026 release, blob handling, IDB 3.0
- [Dexie npm](https://www.npmjs.com/package/dexie) — current version listing
- [Vite 8.0 release (Mar 2026)](https://vite.dev/blog/announcing-vite8) — Rolldown as default bundler
- [Vite releases](https://vite.dev/releases) — backport policy (v7.3, v6.4 supported)
- [Anthropic prompt caching docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) — `cache_control: { type: "ephemeral" }`, 1024-token minimum, 4-breakpoint max, 5-min/1-hr TTL
- [Anthropic TS SDK prompt caching issue #516](https://github.com/anthropics/anthropic-sdk-typescript/issues/516) — SDK-side caching support
- [react-markdown GitHub](https://github.com/remarkjs/react-markdown) — v10 current, uses unified/remark/micromark, safe by default
- [react-markdown npm](https://www.npmjs.com/package/react-markdown) — v10 line
- [unified security guidance](https://github.com/remarkjs/react-markdown#security) — XSS mitigation via rehype-sanitize, DDoS via input caps
- [Fontsource Crimson Text](https://fontsource.org/fonts/crimson-text/install) — self-host instructions
- [Fontsource EB Garamond variable](https://www.npmjs.com/package/@fontsource-variable/eb-garamond) — variable font package
- [Vitest browser mode + Playwright](https://vitest.dev/config/browser/playwright) — component testing in real browsers
- [Vitest vs Playwright (Epic Web Dev)](https://www.epicweb.dev/vitest-browser-mode-vs-playwright) — split strategy reference
- [TypeScript 5.8 features (DEV, 2026)](https://dev.to/whoffagents/typescript-58-features-every-developer-should-know-in-2026-37oj) — 5.8 current, 6.0 flips strict default
- [Anthropic cookbook: prompt caching](https://platform.claude.com/cookbook/misc-prompt-caching) — TypeScript examples for cache_control
- [Claude Sonnet 4.5 caching](https://www.datastudios.org/post/claude-sonnet-4-5-context-window-expansion-caching-and-tool-use-upgrades) — model-specific caching details

---
*Stack research for: AI-enhanced mystery reader (web, local-first, MIT)*
*Researched: 2026-04-22*
