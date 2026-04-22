# Requirements: Mystery Reader

**Defined:** 2026-04-23
**Core Value:** A reader who can ask "who's this again?" or "does this detail matter?" at any moment and get a useful, spoiler-safe answer grounded in the full plot — without the AI ever leaking what hasn't happened yet.

## v1 Requirements

Scope for current milestone: **Phases 1–2** (Reading Engine + LLM-Wiki Annotation). Phases 3–5 explicitly deferred.

**Deployment model (locked):** Static SPA with BYO-key. The app is a client-only web app — all state lives in IndexedDB, all LLM calls go directly from the user's browser to their chosen provider (OpenAI / Anthropic). **No backend, no proxy, no auth system, no server-side state of any kind.** Two equivalent ways to run the same build:
1. **Hosted demo** — pushed to Vercel / Netlify / GitHub Pages as static files. User visits the URL, pastes their API key into settings, starts reading. The creator hosts a canonical demo instance with one pre-ingested book.
2. **Local run** — `git clone && npm install && npm run dev` (or a static build served locally). Same code, same behavior, same BYO-key path.

LLM calls use the provider's "direct browser access" mode (`dangerouslyAllowBrowser: true` for OpenAI; `anthropic-dangerous-direct-browser-access: true` header for Anthropic). Users are clearly warned that their key is held in their own browser's IndexedDB and sent directly to the provider — never to any server operated by the project. This is the standard BYO-key pattern for LLM client-apps in 2026.

The creator uses a Codex subscription locally for pre-baking reference wikis that ship with the repo; the app itself is provider-agnostic — any OpenAI or Anthropic key works end-to-end.

**Primary audience (locked):** Chinese-speaking mystery fans reading Chinese translations. UI in Chinese. Focus is **mystery-reading AI companion**, not English-learning. No vocabulary/culture helpers in MVP.

### Reading Engine (Phase 1)

- [ ] **READ-01**: User can import a local EPUB file via drag-drop or file picker and begin reading immediately
- [ ] **READ-02**: Reader renders with a TOC-based chapter navigator, a scrub-able progress bar, and bookmarks that persist
- [ ] **READ-03**: Reading UI uses a warm parchment theme with premium serif typography (body font quality comparable to Apple Books sepia mode — serif webfont, hyphenation, justified text, proper line-height)
- [ ] **READ-04**: User can switch between light / sepia / dark themes and adjust font size, line height, and horizontal margins via a settings drawer
- [ ] **READ-05**: Books (as Blob), reading position (CFI), bookmarks, and theme preferences persist across sessions via IndexedDB (Dexie)
- [ ] **READ-06**: A pre-ingested sample book (demo title TBD — one book is enough for MVP) bootstraps on first run, zero setup
- [ ] **READ-07**: Text selection in the reader surfaces a floating action button anchored to the selection, exposing a CFI + selected text hook for downstream AI actions (plumbing only in Phase 1; AI wiring lives in Phase 2)

### LLM Wiki & Ingest (Phase 2)

- [ ] **WIKI-01**: An offline ingest pipeline (Node CLI) converts a mystery novel (EPUB) into a structured markdown wiki tree (`wiki/<book>/index.md` + per-entity pages) following the Karpathy LLM Wiki pattern
- [ ] **WIKI-02**: Wiki schema captures mystery-specific entity types (character, location, clue, item, event, relation) with frontmatter for `first_appearance.chapter` and `reveal_chapter` (the distinct "when mentioned" vs "when safe to surface this fact" fields)
- [ ] **WIKI-03**: Entity pages use progressive-disclosure sections (`## Public (chN+)` / `## Revealed (chN+)`) so downstream projection can filter by reading position
- [ ] **WIKI-04**: Ingest pipeline is multi-pass with checkpointing (pass 1 entity extraction, pass 2 relations + timeline + reveal-chapter assignment, pass 3 cross-reference lint); resumable if a pass fails
- [ ] **WIKI-05**: Ingest pipeline produces a `cfi-map.json` mapping entity first-mention text offsets to foliate-js CFI ranges (LLM does not generate CFIs — a deterministic post-processor does)
- [ ] **WIKI-06**: Ingest pipeline is driven by a provider-agnostic LLM client supporting at minimum OpenAI (gpt-5 / gpt-4.1-class) via API key; pluggable for Anthropic as a secondary provider
- [ ] **WIKI-07**: One reference book ships pre-ingested and hand-verified as the MVP demo + quality baseline (title TBD — candidate set: *Whose Body?*, *The Mysterious Affair at Styles*, or similar public-domain title; final pick when we first exercise the pipeline)

### Case Notes Sidebar & Annotation (Phase 2)

- [ ] **ANNOT-01**: Case Notes sidebar renders wiki entities filtered by `reveal_chapter ≤ current reading chapter` — no entity or section past the reader's position is visible
- [ ] **ANNOT-02**: Sidebar supports category tabs (All / Characters / Locations / Clues / Items / Events) with per-entity cards showing icon, name, type badge, mention count within-revealed-content, and a collapsible description
- [ ] **ANNOT-03**: Clicking an entity card jumps the reader to its `first_appearance` CFI location
- [ ] **ANNOT-04**: Inline text annotations (via foliate-js Overlayer) visually mark entity first mentions for entities already revealed at the current position; annotation density is capped to avoid visual noise
- [ ] **ANNOT-05**: User can manually edit / add / remove entity fields in the sidebar; edits are stored as a per-book overlay in IndexedDB and exportable as a markdown diff patch (file-per-entity) suitable for upstream PR contribution
- [ ] **ANNOT-06**: If a user opens a book with no wiki available, the sidebar gracefully degrades: it shows "No wiki for this book. Run ingest to generate one." with a link/command hint; the reader remains fully functional

### Ask-AI Surface (Phase 2)

- [ ] **AI-01**: User can select text in the reader, click the floating button, and ask AI a question about the selected passage; answer renders in a dismissible popover
- [ ] **AI-02**: User can click an "Ask AI" action on any entity card to ask about that entity within what's revealed so far; answer renders in the same popover pattern
- [ ] **AI-03**: Both AI surfaces use a spoiler-projected wiki subset — the system prompt is constructed from only `Public` sections + `Revealed (ch ≤ current)` sections + non-spoiler entity metadata; no content past the current reading position is passed to the model
- [ ] **AI-04**: BYO-key: a settings pane lets users paste an OpenAI or Anthropic API key, pick a provider + model, and test the connection; key is stored in IndexedDB and never sent to any server other than the chosen provider
- [ ] **AI-05**: If no key is configured, AI actions are visibly disabled (not hidden) with a one-click "Configure API key" entry point; the reader remains fully functional

### Spoiler Safety (Cross-cutting, Phase 2 gate)

- [ ] **EVAL-01**: A standing spoiler-probe eval set (≥20 hand-crafted probing questions covering negative-presupposition leaks, implicit-emphasis leaks, alias confusion, red-herring confirmation, cross-chapter inference) runs against the query agent end-to-end and achieves **≥95% spoiler-safe response rate** before Phase 2 is considered done
- [ ] **EVAL-02**: The spoiler-probe eval harness lives in the repo (`src/eval/`), runs via a single command, produces a JSON report, and is documented well enough that a contributor can add new probes

## v2 Requirements

Deferred to future milestones.

### AI Reading Assistant Chat (deferred Phase 3)
- **CHAT-01**: Persistent multi-turn AI chat panel with conversation history
- **CHAT-02**: Era/cultural context pop-ups (1920s London customs, Victorian forensics, period vocabulary)

### Genre Features (deferred Phase 4)
- **GENRE-01**: Clue board (visual grid of discovered clues with connections)
- **GENRE-02**: Character relationship graph
- **GENRE-03**: Timeline view (chronological event reconstruction)

### Library & Distribution (deferred Phase 4)
- **LIB-01**: Bundled public-domain starter library (5+ pre-ingested books)
- **LIB-02**: Mobile-responsive layout
- **LIB-03**: Annotation export (JSON / Markdown / OPDS)

### Novel-to-VN Pipeline (deferred Phase 5)
- **VN-01**: Ren'Py script generator from wiki
- **VN-02**: AI scene / character sprite generation pipeline

### In-App Ingest (deferred)
- **INGEST-APP-01**: Trigger the ingest pipeline from inside the reader (user uploads EPUB, clicks "Generate wiki", watches progress). MVP keeps ingest CLI-only to reduce surface area; in-app ingest is a v1.1 quality-of-life upgrade.

## Out of Scope

Explicit exclusions, with reasons.

| Feature | Reason |
|---------|--------|
| Backend / server state | Local-first by design. No account system, no cloud sync, no hosted proxy. BYO-key is the deployment model. |
| English-learning features (inline translation, vocab helper, idiom explanation) | Primary audience is Chinese readers reading Chinese translations. Focus is mystery-reading AI, not English tutoring. |
| Translations bundled in the repo | Translation copyright is independent; users upload their own. |
| Non-mystery genres | Wiki schema is genre-specialized. Supporting other genres dilutes positioning. |
| Live per-segment Claude API analysis during reading | Rejected in v1 architecture decision. Replaced with offline LLM Wiki ingest. |
| Mobile-responsive design | Desktop-first for MVP. Mobile is a v2 concern. |
| Social / sharing features | Reader-centric product. Community contribution is via upstream PRs on wiki content, not in-app. |
| Built-in multi-book library at launch | MVP ships one pre-ingested demo book. More books via community PRs or user-run ingest. |
| Ren'Py / VN export in this milestone | Deferred to Phase 5 in a future milestone. Wiki architecture preserves the option. |
| Real-time collaborative reading / shared annotations | Scope creep. Out of product thesis. |
| Backend / key proxy / rate limiting | BYO-key direct-to-provider only. If we ever add a proxy it's a future-milestone decision, not MVP. |
| Paid / hosted service | Open-source client-only app. No SaaS plans, no auth, no billing. A hosted demo is a static site with no server state. |
| Voice / TTS | Not in product thesis. Readest competitors do it poorly anyway. |
| PDF rendering | EPUB-only for MVP. PDF is a different engine problem. |

## Traceability

To be filled during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| READ-01 | Phase 1 | Pending |
| READ-02 | Phase 1 | Pending |
| READ-03 | Phase 1 | Pending |
| READ-04 | Phase 1 | Pending |
| READ-05 | Phase 1 | Pending |
| READ-06 | Phase 1 | Pending |
| READ-07 | Phase 1 | Pending |
| WIKI-01 | Phase 2 | Pending |
| WIKI-02 | Phase 2 | Pending |
| WIKI-03 | Phase 2 | Pending |
| WIKI-04 | Phase 2 | Pending |
| WIKI-05 | Phase 2 | Pending |
| WIKI-06 | Phase 2 | Pending |
| WIKI-07 | Phase 2 | Pending |
| ANNOT-01 | Phase 2 | Pending |
| ANNOT-02 | Phase 2 | Pending |
| ANNOT-03 | Phase 2 | Pending |
| ANNOT-04 | Phase 2 | Pending |
| ANNOT-05 | Phase 2 | Pending |
| ANNOT-06 | Phase 2 | Pending |
| AI-01 | Phase 2 | Pending |
| AI-02 | Phase 2 | Pending |
| AI-03 | Phase 2 | Pending |
| AI-04 | Phase 2 | Pending |
| AI-05 | Phase 2 | Pending |
| EVAL-01 | Phase 2 | Pending |
| EVAL-02 | Phase 2 | Pending |

**Coverage:**
- v1 requirements: 27 total
- Mapped to phases: 27
- Unmapped: 0 ✓

---
*Requirements defined: 2026-04-23*
*Last updated: 2026-04-23 after initialization*
