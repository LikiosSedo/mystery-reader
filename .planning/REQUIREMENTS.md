# Requirements: Mystery Reader

**Defined:** 2026-04-23
**Core Value:** A reader who can ask "who's this again?" or "does this detail matter?" at any moment and get a useful, spoiler-safe answer grounded in the full plot — without the AI ever leaking what hasn't happened yet.

## v1 Requirements

Scope for current milestone: **Phases 1–3** (Reading Engine + LLM-Wiki Annotation + Hosted Demo with proxy). Deferred: chat panel, era knowledge, clue board, relationship graph, timeline, mobile, multi-book library, VN export.

**Deployment model (locked):** Two modes, one codebase.

1. **Hosted demo** (primary user funnel) — same Vite build deployed to Vercel / Netlify / Cloudflare Pages as a static site, with a tiny edge function (`/api/query`) that proxies Ask-AI requests through the creator's rate-limited, spend-capped API key. Per-IP / per-day query throttle enforced at the edge. No auth, no accounts, no PII. The hosted build ships with one or more pre-compiled book wikis baked in; users can read + use AI with zero setup, but cannot ingest their own books.
2. **Self-hosted / local** (power-user path) — `git clone && npm install && npm run dev`. Users configure their own OpenAI or Anthropic API key in settings (stored in IndexedDB). Queries go directly from browser to provider using the provider's direct-browser-access flags (`dangerouslyAllowBrowser: true` for OpenAI; `anthropic-dangerous-direct-browser-access: true` header for Anthropic). Self-hosted users additionally get the ingest pipeline — they can compile wikis for their own EPUBs.

A single runtime flag (`VITE_MODE=hosted|local`, or a build-time env var) selects between calling `/api/query` and calling the provider directly. Same UI, same code paths, same wiki projection and spoiler-safety logic. The creator uses a local Codex subscription to pre-bake reference wikis that ship with the repo; the app itself is provider-agnostic.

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

### Hosted Demo (Phase 3 — conditional on Phase 2 gate)

Phase 3 does not start until Phase 2's EVAL-01 (spoiler-probe ≥95%) passes AND the Whose Body? reference wiki is judged subjectively "worth reading with" by the creator. If Phase 2 doesn't prove the core value loop, Phase 3 is skipped entirely — we're not hosting a product that doesn't work. The 6 HOST-* requirements below move to Out of Scope (with reason "Phase 2 did not pass gate") in that case.

- [ ] **HOST-01**: Edge function (`/api/query`) that accepts projected wiki context + question + reading position, proxies to provider using the creator's key, streams response back
- [ ] **HOST-02**: Per-IP + per-day rate limit at the edge (e.g. 10 queries/day/IP), plus a hard monthly spend cap on the provider dashboard
- [ ] **HOST-03**: `VITE_MODE=hosted|local` runtime flag switching between `/api/query` and direct-to-provider calls; one Vite build serves both
- [ ] **HOST-04**: Hosted build disables ingest UI + BYO-key settings; settings surface shows "Unlimited usage? Self-host — see GitHub" upsell
- [ ] **HOST-05**: CSP + SRI hardening for the static bundle (connect-src locked to same-origin + provider hostnames; no inline scripts; no external CDN deps)
- [ ] **HOST-06**: Public demo URL (e.g. `mystery-reader.app`) deploys the hosted build with at least the Phase-2 reference wiki baked in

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

### In-App Ingest (deferred to v1.1)
- **INGEST-APP-01**: Trigger the ingest pipeline from inside the reader (user uploads EPUB, clicks "Generate wiki", watches progress). MVP keeps ingest CLI-only to reduce surface area; in-app ingest is a v1.1 quality-of-life upgrade.

## Out of Scope

Explicit exclusions, with reasons.

| Feature | Reason |
|---------|--------|
| User accounts / auth | No accounts. Hosted demo rate-limits by IP; self-host has no limits. |
| User data on server | Hosted backend holds only rate-limit counters + creator's provider key. No query logs, no user-generated content, no PII. |
| English-learning features (inline translation, vocab helper, idiom explanation) | Primary audience is Chinese readers reading Chinese translations. Focus is mystery-reading AI, not English tutoring. |
| Translations bundled in the repo | Translation copyright is independent; users upload their own. |
| Non-mystery genres | Wiki schema is genre-specialized. Supporting other genres dilutes positioning. |
| Live per-segment Claude API analysis during reading | Rejected in v1 architecture decision. Replaced with offline LLM Wiki ingest. |
| Mobile-responsive design | Desktop-first for MVP. Mobile is a v2 concern. |
| Social / sharing features | Reader-centric product. Community contribution is via upstream PRs on wiki content, not in-app. |
| Built-in multi-book library at launch | MVP ships one pre-ingested demo book. More books via community PRs or user-run ingest. |
| Ren'Py / VN export in this milestone | Deferred to Phase 5 in a future milestone. Wiki architecture preserves the option. |
| Real-time collaborative reading / shared annotations | Scope creep. Out of product thesis. |
| Paid / hosted service | Open-source project. Hosted demo is a free rate-limited sampler, not a SaaS. No billing, no tiers, no accounts. |
| Voice / TTS | Not in product thesis. Readest competitors do it poorly anyway. |
| PDF rendering | EPUB-only for MVP. PDF is a different engine problem. |

## Traceability

Filled during roadmap creation (2026-04-23). Phase 3 rows are v1-scope-gated-by-Phase-2 — they ship only if Phase 2's EVAL-01 passes AND the creator affirms the reference wiki is "worth reading with."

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
| EVAL-01 | Phase 2 | Pending (HARD GATE) |
| EVAL-02 | Phase 2 | Pending |
| HOST-01 | Phase 3 (gated) | Pending |
| HOST-02 | Phase 3 (gated) | Pending |
| HOST-03 | Phase 3 (gated) | Pending |
| HOST-04 | Phase 3 (gated) | Pending |
| HOST-05 | Phase 3 (gated) | Pending |
| HOST-06 | Phase 3 (gated) | Pending |

**Coverage:**
- v1 requirements: 33 total (7 Phase 1 + 20 Phase 2 + 6 Phase 3-gated)
- Mapped to phases: 33
- Unmapped: 0 ✓
- Conditional on Phase 2 gate: 6 (the HOST-* rows)

---
*Requirements defined: 2026-04-23*
*Last updated: 2026-04-23 after roadmap creation (traceability filled, HOST-* moved from v2 to v1-Phase-3-gated per roadmap hard constraints)*
