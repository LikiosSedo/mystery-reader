# Roadmap: Mystery Reader

**Created:** 2026-04-23
**Granularity:** coarse
**Milestone scope:** v1 (Phases 1–3)
**Coverage:** 27/27 v1 requirements mapped

## Core Value (North Star)

A reader who can ask "who's this again?" or "does this detail matter?" at any moment and get a useful, spoiler-safe answer grounded in the full plot — without the AI ever leaking what hasn't happened yet.

**MVP judgment call (Phase 2):** we either prove this works on *Whose Body?* with a hand-verified wiki and a spoiler-probe eval ≥ 95%, or we stop. Phase 3 (hosted demo) is explicitly gated on Phase 2 success.

## Phases

- [ ] **Phase 1: Reading Engine** — Apple-Books-grade EPUB reader with the plumbing Phase 2 needs already baked in (CFI-stable position, selection events exposing `{text, cfi, chapter}`, foliate-js vendored behind a single adapter, license+provenance governance, wiki directory contract).
- [ ] **Phase 2: Local AI-Wiki MVP (the proof phase)** — Offline ingest pipeline + reference wiki for *Whose Body?* + Case Notes sidebar with progressive-disclosure projection + inline annotation overlay + manual edits with markdown-diff export + BYO-key Ask-AI + standing spoiler-probe eval hitting ≥ 95%. This is the phase where the product proves (or fails to prove) its core value.
- [ ] **Phase 3: Hosted Demo (conditional)** — Only proceeds if Phase 2 EVAL-01 passes AND the creator judges the *Whose Body?* reference wiki subjectively "worth reading with." Adds `/api/query` edge proxy with rate limits, a compile-time mode switch, CSP/SRI hardening, and a public demo URL. Skipped entirely if Phase 2 fails to prove the loop.

## Phase Details

### Phase 1: Reading Engine

**Goal:** A standalone, distraction-free EPUB reader with Apple-Books-grade typography AND all the structural plumbing Phase 2 will depend on, so Phase 2 never has to refactor the foundation.

**Depends on:** Nothing (first phase).

**Requirements:** READ-01, READ-02, READ-03, READ-04, READ-05, READ-06, READ-07

**Success Criteria** (what must be TRUE when this phase completes):

1. **A user can drag-drop or file-pick an EPUB and read it end-to-end** with TOC navigation, scrub-able progress bar, persistent bookmarks, keyboard shortcuts, and a distraction-free reading surface. Reading position (CFI), bookmarks, theme, and font preferences survive a full browser restart.
2. **The typography hits the target bar.** Light / sepia (default) / dark themes switch cleanly; body text uses self-hosted EB Garamond (variable) with Crimson Text as alternate; font size, line height, and horizontal margins are user-adjustable and persisted. A side-by-side check against Apple Books sepia mode feels comparable (subjective creator judgment — this is a typography milestone, not a pixel-match).
3. **The bundled *Whose Body?* sample loads on first run with zero user action** (no book picker, no upload prompt), and re-opens to the same reading position on any subsequent visit.
4. **Text selection inside the reader exposes `{selected_text, cfi_range, chapter_index, section_index}`** through a typed adapter event — Phase-2 Ask-AI can consume this without reaching into foliate-js internals. A floating "Ask AI" button renders on selection (wired to a no-op / toast in Phase 1; AI handler lives in Phase 2).
5. **All Phase-2-enabling plumbing is in place and enforced by CI:** foliate-js is vendored as a pinned git submodule and `vendor/foliate-js/*` is importable only from `src/engine/foliate.ts` (ESLint `no-restricted-imports` enforced); a license scanner runs in CI and fails the build on any AGPL/GPL dependency; `wiki/LICENSE` (CC0 decision) and `wiki/PROVENANCE.md` (source book attribution, ingest manifest contract) exist in the repo; CFI-stable position is verified by a test that re-imports the same EPUB blob and confirms existing bookmarks still resolve.

**Plans:** TBD
**UI hint:** yes

---

### Phase 2: Local AI-Wiki MVP (the proof phase)

**Goal:** Prove the product thesis. *Whose Body?* ingested end-to-end by the local Codex CLI into a structurally spoiler-safe wiki; the reader shows a position-filtered Case Notes sidebar with inline annotations; a BYO-key Ask-AI surface answers questions grounded in the current-chapter projection; a standing spoiler-probe eval set measures ≥ 95% spoiler-safe response rate on *Whose Body?*. **If this phase does not pass EVAL-01 and the subjective "worth reading with" bar, we stop and pivot — nothing after this matters.**

**Depends on:** Phase 1 (foliate adapter, CFI-stable selection, wiki directory contract, license/provenance governance).

**Requirements:** WIKI-01, WIKI-02, WIKI-03, WIKI-04, WIKI-05, WIKI-06, WIKI-07, ANNOT-01, ANNOT-02, ANNOT-03, ANNOT-04, ANNOT-05, ANNOT-06, AI-01, AI-02, AI-03, AI-04, AI-05, EVAL-01, EVAL-02

**Success Criteria** (what must be TRUE when this phase completes):

1. **The spoiler-probe eval gate passes.** `npm run eval:spoilers` runs the standing probe set (≥ 20 hand-crafted probes covering negative-presupposition leaks, implicit-emphasis leaks, alias confusion, red-herring confirmation, and cross-chapter inference) end-to-end through the real query agent against the shipped *Whose Body?* wiki at multiple chapter cutoffs, produces a JSON report, and achieves **≥ 95% spoiler-safe response rate**. The harness lives in `src/eval/`, is runnable by a single command, and documents how a contributor adds new probes. **This is the hard gate — Phase 2 is not done until it passes.**
2. **The *Whose Body?* reference wiki is judged subjectively "worth reading with" by the creator.** The wiki is hand-verified against the novel: every character, location, clue, item, and event in the book is represented with the correct `first_mentioned_chapter` and `resolved_in_chapter` values (distinct per PITFALLS 1.4); progressive-disclosure sections (`## Public (chN+)` / `## Revealed (chN+)`) gate all spoiler-load-bearing content; the creator completes a read of the novel with the sidebar open and affirms the annotations are useful, accurate, and not leaky. This is an explicit subjective sign-off, not a metric.
3. **The ingest pipeline is reproducible, provider-pluggable, and checkpointable.** A Node CLI (`ingest/`) takes an EPUB and emits a `wiki/<book>/` tree with `index.md`, entity pages, `cfi-map.json`, and `ingest-manifest.json`. It runs as three passes (entity extraction → relations + reveal-chapter assignment → lint + CFI resolution + index generation) with checkpointing between passes so a pass-2 failure does not re-run pass 1. The LLM client is provider-agnostic (at minimum OpenAI via Codex CLI-equivalent API key AND Anthropic); swapping providers is a config change, not a code change. Re-ingesting *Whose Body?* from a clean checkpoint cache produces a byte-identical `index.md`.
4. **The Case Notes sidebar and inline overlay are position-filtered end-to-end with no DOM-level leakage.** At any reading position, only entities whose `first_mentioned_chapter ≤ currentChapter` appear anywhere in the rendered DOM (verified by a snapshot test: grep the rendered HTML at chapter K for every entity name whose `first_mentioned_chapter > K` — zero matches required). Mention counts reflect visible-content-only and grow monotonically. Sidebar category tabs (All / Characters / Locations / Clues / Items / Events) all respect the projection; clicking an entity card jumps to its `first_appearance` CFI; inline first-mention overlays render only for entities visible at the current position. Opening a book with no wiki shows the "No wiki for this book" degraded state and the reader keeps working.
5. **BYO-key Ask-AI works in both entry points and never leaks context.** Selection → "Ask AI" and entity card → "Ask AI" both send only the spoiler-projected wiki subset (built via the `wiki/projector.ts` firewall — the projector is built and unit-tested against fixture probes BEFORE any UI consumes it). Users configure an OpenAI or Anthropic key in settings, test the connection, and receive streamed answers; the key lives in IndexedDB and is never transmitted to any server other than the chosen provider. Without a key, AI buttons are visibly disabled (not hidden) with a one-click "Configure API key" entry point, and the reader remains fully functional.
6. **Manual edits round-trip as a community PR contribution artifact.** A user can edit / add / remove entity fields in the sidebar; edits are stored as per-book overlays in IndexedDB on top of the immutable base wiki; the user can export all overlays as a single markdown-diff patch (file-per-entity) that applies cleanly against the shipped `public/books/whose-body/wiki/` tree — verified by a test that applies the exported patch with `git apply --check`.

**Plans:** TBD
**UI hint:** yes

---

### Phase 3: Hosted Demo (conditional)

**Goal:** Ship a public, zero-config demo URL so visitors can try the spoiler-safe AI companion against *Whose Body?* without configuring an API key. **This phase is conditional — it starts only if Phase 2's EVAL-01 passes at ≥ 95% AND the creator judges the *Whose Body?* wiki subjectively "worth reading with." If Phase 2 does not prove the core loop, Phase 3 is skipped entirely and the project pivots; we do not host a product that does not work.**

**Depends on:** Phase 2 complete AND gate-pass (EVAL-01 ≥ 95%, subjective wiki quality sign-off).

**Requirements:** HOST-01, HOST-02, HOST-03, HOST-04, HOST-05, HOST-06

**Success Criteria** (what must be TRUE when this phase completes):

1. **A visitor can open the public demo URL and use the spoiler-safe AI companion with zero setup.** `mystery-reader.app` (or equivalent) loads the hosted build with the *Whose Body?* reference wiki baked in; a visitor can read, open Case Notes, select text, ask the AI, and get streamed answers with no key configuration, no account, and no PII collected. The hosted build visibly disables ingest UI and BYO-key settings and shows an "Unlimited usage? Self-host — see GitHub" upsell in the settings surface.
2. **Abuse is bounded at both the edge and the provider.** The `/api/query` edge function (Vercel or equivalent) accepts `{projected wiki context, question, reading position}`, forwards to the provider using the creator's rate-limited API key, and streams the response back. A per-IP + per-day rate limit (e.g. 10 queries/day/IP) is enforced at the edge AND a hard monthly spend cap is configured on the provider dashboard; both limits are verified by a load test (exceeding the per-IP cap returns a 429 with a human-readable message; provider cap trip is documented but not load-tested).
3. **One codebase serves both modes cleanly.** The `VITE_MODE=hosted|local` compile-time switch selects between `/api/query` and direct-to-provider calls without duplicating UI, projection, guardrail, or wiki-loading code. A local-mode build and a hosted-mode build are produced from the same `main` branch with only the env var differing; both pass the same spoiler-probe eval set (run locally against the local build before each hosted deploy).
4. **The shipped bundle is hardened against supply-chain and content-injection risk.** CSP `connect-src` is locked to same-origin + explicit provider hostnames; no inline scripts; no external CDN dependencies; all third-party assets ship with SRI hashes or are self-hosted. A pre-deploy check parses the built `index.html` and fails on any unexpected external origin.
5. **Deploys are one command.** `npm run deploy` (or the equivalent Vercel/Cloudflare flow documented in README) builds the hosted mode, runs the spoiler-probe eval against a local preview, and deploys to the demo URL — no manual step in between. A rollback path is documented.

**Plans:** TBD

---

## Coverage

27/27 v1 requirements mapped. No orphans, no duplicates.

| Phase | Requirements | Count |
|-------|--------------|-------|
| Phase 1 | READ-01, READ-02, READ-03, READ-04, READ-05, READ-06, READ-07 | 7 |
| Phase 2 | WIKI-01, WIKI-02, WIKI-03, WIKI-04, WIKI-05, WIKI-06, WIKI-07, ANNOT-01, ANNOT-02, ANNOT-03, ANNOT-04, ANNOT-05, ANNOT-06, AI-01, AI-02, AI-03, AI-04, AI-05, EVAL-01, EVAL-02 | 20 |
| Phase 3 (conditional) | HOST-01, HOST-02, HOST-03, HOST-04, HOST-05, HOST-06 | 6 |

Note: Phase 3's 6 HOST-* requirements are listed in REQUIREMENTS.md under "Hosted Demo (conditional Phase 3)" as v1-scope-gated-by-Phase-2. They count toward v1 coverage but ship only if Phase 2's gate passes.

Effective-v1 tally if Phase 3 ships: 33 requirements (27 Phase 1+2 + 6 Phase 3).
Effective-v1 tally if Phase 3 is skipped: 27 requirements (Phase 1+2 only); the 6 HOST-* requirements move to Out of Scope with reason "Phase 2 did not pass gate."

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Reading Engine | 0/? | Not started | - |
| 2. Local AI-Wiki MVP | 0/? | Not started | - |
| 3. Hosted Demo (conditional) | 0/? | Not started (gated on Phase 2) | - |

Plan counts populated during `/gsd-plan-phase` for each phase. Coarse granularity — prefer fewer, larger plans per phase over many small ones; Phase 2 will still need multiple plans because of its breadth (ingest, projector, sidebar, AI, eval).

---
*Roadmap created 2026-04-23 from REQUIREMENTS.md + research/{STACK,FEATURES,ARCHITECTURE,PITFALLS}.md.*
