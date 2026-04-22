# Mystery Reader

## What This Is

An open-source, AI-enhanced web e-book reader purpose-built for mystery and detective fiction. It pairs an Apple Books–grade reading experience (warm parchment typography, clean chrome) with an AI annotation engine that auto-tracks characters, locations, clues, items, and scenes — all while staying strictly spoiler-safe.

**Two deployment modes, one codebase:**

1. **Hosted demo** (primary user funnel): a public website at e.g. `mystery-reader.app` ships with one or more pre-compiled book wikis baked in. Visitors can read + use the AI companion without configuring anything, because a lightweight edge-function backend proxies LLM calls using the project's own rate-limited API key. Abuse is bounded by per-IP / per-day query caps and a hard monthly spend cap on the provider dashboard. No auth, no accounts, no PII.
2. **Self-hosted / local** (power-user path): clone the repo, `npm install && npm run dev`, paste your own OpenAI / Anthropic key, and you get unlimited Ask-AI against bundled wikis AND the ability to run the ingest pipeline to compile wikis for your own books. No rate limits, no proxy — BYO-key direct to the provider.

The two modes are the same Vite build with a single runtime flag determining whether Ask-AI hits `/api/query` (hosted) or the provider directly (local). First launch content is one pre-ingested public-domain demo book (candidate: *Whose Body?* by Dorothy L. Sayers).

## Core Value

**A reader who can ask "who's this again?" or "does this detail matter?" at any moment and get a useful, spoiler-safe answer grounded in the full plot — without the AI ever leaking what hasn't happened yet.**

If everything else fails, this must work. The whole product is the trust that the AI is a knowledgeable companion, not a plot-dumper.

## Requirements

### Validated

(None yet — ship to validate)

### Active

Scope for current milestone: **Phases 1–2 only** (Reading Engine + LLM-Wiki Annotation). Phases 3–5 explicitly deferred.

- [ ] **READ-01**: User can upload a local EPUB file and read it in a clean, distraction-free reader
- [ ] **READ-02**: User can navigate by chapter (TOC), scrub progress, and bookmark positions
- [ ] **READ-03**: Reading UI uses warm parchment theme with premium serif typography (Crimson Text / EB Garamond) comparable to Apple Books sepia mode
- [ ] **READ-04**: User can toggle light / sepia / dark themes and adjust font size, line height, margins
- [ ] **READ-05**: Books, reading position, bookmarks persist across sessions (IndexedDB)
- [ ] **READ-06**: Pre-bundled sample book (*Whose Body?*) loads on first run with zero setup
- [ ] **WIKI-01**: Offline ingest pipeline converts a mystery novel into a structured markdown wiki (`index.md` + entity pages) following the Karpathy LLM Wiki pattern
- [ ] **WIKI-02**: Wiki schema captures mystery-specific entity types (character, location, clue, item, event, relation) with progressive-disclosure sections keyed to chapter position
- [ ] **WIKI-03**: *Whose Body?* ships with a fully-ingested, hand-verified reference wiki as MVP demo and quality baseline
- [ ] **ANNOT-01**: Case Notes sidebar renders wiki entities filtered to what is visible at the reader's current position (no spoilers)
- [ ] **ANNOT-02**: Sidebar supports category tabs (All / Characters / Locations / Clues / Items) with per-entity cards (icon, name, type badge, mention count, expandable description)
- [ ] **ANNOT-03**: Clicking an entity card jumps to its first-appearance CFI location in the text
- [ ] **ANNOT-04**: Inline text annotations (via foliate-js Overlayer) visually mark entity first mentions, scoped to current reading position
- [ ] **ANNOT-05**: User can manually edit / add / remove entity fields in the sidebar; edits persist locally and are exportable as a markdown diff patch (community PR contribution path)
- [ ] **AI-01**: User can select text and ask AI a question about the selected passage via a floating action
- [ ] **AI-02**: User can click an entity card to ask AI for more context about that entity (within what's revealed so far)
- [ ] **AI-03**: AI answers are constrained by a system prompt + wiki projection that cannot reveal content past the reader's current chapter
- [ ] **EVAL-01**: A spoiler-probe eval set (≥20 hand-crafted probing questions against *Whose Body?*) achieves ≥95% spoiler-safe response rate before Phase 2 is considered done

### Out of Scope

- **AI Reading Assistant chat panel (original Phase 3)** — Deferred. Current scope only covers per-entity / per-selection ask-AI, not a persistent multi-turn chat.
- **Era knowledge / cultural context pop-ups (original Phase 3)** — Deferred. Useful but not part of MVP value loop.
- **Clue board, character relationship graph, timeline view (original Phase 4)** — Deferred. Sidebar + CFI jumps are sufficient for MVP.
- **Built-in multi-book library (original Phase 4)** — Deferred. MVP ships with *Whose Body?* only; users upload others.
- **Mobile responsive design (original Phase 4)** — Deferred. Web desktop-first; mobile is a v2 concern.
- **Translations / bundled translated editions** — Out of scope permanently. Legal risk (translation copyright is independent). Users upload their own.
- **Non-mystery genres** — Out of scope permanently. Wiki schema is genre-specialized; supporting other genres would dilute positioning.
- **Ren'Py / visual novel export (original Phase 5)** — Deferred to future milestone. Current architecture preserves optionality (wiki is the VN source of truth).
- **Cloud sync, multi-device** — Deferred. Local-first (IndexedDB) for MVP.
- **Live per-segment Claude API analysis during reading (original Phase 2 approach)** — Rejected in v1 decision. Replaced by offline LLM Wiki ingest pipeline. Rationale: richer annotations (AI sees whole novel), lower reading-time latency, lower per-user cost, wiki becomes a reusable community artifact.

## Context

- **Source product doc**: `docs/Mystery_Reader_Product_Plan_v1.md` (full original v1.0 plan plus locked v1 decisions appended).
- **Genre focus**: Classic mystery/detective fiction in the public domain (Sayers, Leroux, Bentley, Green, Davis are candidate first-library authors). All bundled content must be confirmed PD in CN + US; translations never bundled.
- **Prior art**: Apple Books and Yomu set the typography and warmth bar. Readever is the closest feature comparable but lacks genre specialization and ships an AGPL chrome we cannot reuse. Kindle X-Ray is the baseline to beat for AI-assisted reading.
- **Architectural pivot from v1.0 doc**: The original plan called for segment-by-segment live Claude API analysis during reading. Replaced with the Karpathy LLM Wiki pattern (April 2026) — LLM-maintained markdown wiki with `index.md` navigation, three operations (ingest / query / lint), progressive-disclosure sections for spoiler safety.
- **Engine choice**: foliate-js (MIT, ES modules, no build step) is the rendering engine. Verified locally working with the sample book at `~/projects/_scratch/foliate-js/`. Chosen over Readest (AGPL — license-contagious) and epub.js (iframe architecture complicates custom overlay UI).
- **AI compute — dual path**: (a) Hosted demo proxies Ask-AI through an edge function (Vercel / Cloudflare Worker) that holds the creator's rate-limited, spend-capped API key. Per-IP / per-day throttle plus a provider-dashboard hard monthly cap bound the blast radius. (b) Self-hosted path uses BYO-key direct from browser to provider (`dangerouslyAllowBrowser` / `anthropic-dangerous-direct-browser-access`), no proxy, no limits. The ingest pipeline is **local-only** — it's compute-heavy and only makes sense where the user controls the key; the creator uses a local Codex subscription to pre-bake reference wikis that ship in the repo.
- **Primary audience**: Chinese-speaking mystery fans reading Chinese translations. UI in Chinese. Product focus is **mystery-reading AI companion**; English-learning / vocab / culture helpers are explicitly out of scope.
- **Dev setup so far**: Project dir `/Users/likioclaw/projects/mystery-reader/` with git init, product doc copied in `docs/`, foliate-js demo cloned and verified playable with Whose Body? EPUB.

## Constraints

- **License**: MIT for all first-party code. Hard requirement per product doc — rules out any AGPL/GPL dependency as a framework (e.g., Readest). Libraries must be MIT or permissive-equivalent.
- **Platform**: Web application, desktop-first. Vite + React + TypeScript + Tailwind. Deploy to Vercel/Netlify free tier. No native app in current scope.
- **Storage**: Browser-local only (IndexedDB via Dexie). No server state for user content. No account system. The hosted-demo backend holds only a provider API key and rate-limit counters — no user data, no chat logs, no PII.
- **Content sourcing**: Bundled books must be confirmed public domain in both CN and US. Primary source: Project Gutenberg. Translations never bundled (independent copyright).
- **Spoiler safety**: AI must not leak plot content beyond the reader's current chapter position — verified by a standing eval set, not just prompt intent.
- **Genre**: Mystery/detective fiction only. Wiki schema is genre-specialized; generalizing is explicitly out of scope.
- **Timeline**: Not hard-dated yet; original plan suggested ~4 weeks for Phases 1–2 combined.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Reading engine: foliate-js (MIT) | MIT aligns with product license; engine-not-chassis architecture lets us fully control the UI; first-class AI extension points (Overlayer, CFI, selection events). Readest is AGPL (contagious); epub.js iframe architecture is hostile to custom overlay UI. | — Pending |
| Annotation architecture: Karpathy LLM Wiki pattern | Richer annotations (AI sees whole novel during ingest); offline cost model (Codex subscription) beats per-user live API cost; wiki is a transparent, inspectable, community-contributable artifact; progressive-disclosure sections are a natural spoiler guardrail. Replaces the v1.0 doc's live per-segment analysis. | — Pending |
| Scope: Phases 1–3 (reader / wiki+BYO-key AI / hosted demo with proxy) | MVP = usable hosted demo + self-host path for power users. Deferred: chat panel, era knowledge, clue board, relationship graph, timeline, multi-book library, mobile, VN export. | — Pending |
| Deployment: hosted proxy for demo, BYO-key for self-host, one codebase | Public demo needs zero-config trial → creator-key proxy with rate limits. Self-host keeps unlimited usage + ingest for power users. Same Vite build; runtime flag selects `/api/query` vs direct-to-provider. | — Pending |
| Launch book: *Whose Body?* (Sayers, 1923) | Public domain in CN + US, ~60k words / 11 chapters (ideal for wiki), ~8 characters / ~10 scenes / ~20 clues (rich but tractable), strong dialogue, fair-play clues. | — Pending |
| Spoiler eval set as Phase 2 gate | Spoiler-safety cannot rely on prompt intent alone. A standing eval set (≥20 probing questions with pass rate ≥95%) is a hard gate before Phase 2 ships. | — Pending |
| Codex subscription for ingest, Claude API for query (tentative) | Ingest is compute-heavy, one-time per book; Codex sub makes it free. Query is user-facing, benefits from Claude's strength in structured reasoning + carefully-scoped context. Final choice can be locked in Phase 2 planning. | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-04-22 after initialization*
