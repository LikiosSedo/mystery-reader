# State: Mystery Reader

**Last updated:** 2026-05-15 (after Phase 1 reader scaffold + build fix)

## Project Reference

**Project:** Mystery Reader — AI-enhanced, spoiler-safe web e-reader for mystery/detective fiction.

**Core value (North Star):** A reader who can ask "who's this again?" or "does this detail matter?" at any moment and get a useful, spoiler-safe answer grounded in the full plot — without the AI ever leaking what hasn't happened yet.

**Current focus:** Phase 1 Reading Engine is partially implemented. The reader shell, foliate adapter, bundled *Whose Body?* bootstrap, EPUB import, typography settings, basic persistence, and selection stub exist. Next action is to finish Phase 1 hardening and governance before Phase 2.

## Current Position

- **Phase:** Phase 1 — Reading Engine (in progress)
- **Plan:** Ad hoc implementation commits exist; formal GSD plan files have not been generated.
- **Status:** Core reader scaffold exists; Phase 1 is not complete.
- **Progress:** Roadmap 100% · Phase 1 partial · Phase 2 0/? plans · Phase 3 0/? plans (gated)

```
[##########]  Roadmap defined
[#####     ]  Phase 1 (Reading Engine)
[          ]  Phase 2 (Local AI-Wiki MVP — PROOF PHASE)
[          ]  Phase 3 (Hosted Demo — conditional on Phase 2 gate)
```

## Gate Conditions (recorded so they cannot drift)

- **Phase 2 gate (hard):** `EVAL-01` ≥ 95% spoiler-safe response rate on the *Whose Body?* probe set AND creator subjective sign-off that the wiki is "worth reading with."
- **Phase 3 entry (hard):** Phase 2 gate passed. If Phase 2 fails, Phase 3 is skipped; the 6 HOST-* requirements move to Out of Scope with reason "Phase 2 did not pass gate."

## Performance Metrics

Not yet measured. Budgets established in research (see `.planning/research/STACK.md` and `ARCHITECTURE.md`) but not instrumented; each plan will set targets where relevant.

Known targets to watch in Phase 2:
- Spoiler-probe eval pass rate: ≥ 95% on ≥ 20 probes (hard gate)
- Sidebar render at chapter-boundary crossing: no perceptible jank (projection cached per `(bookId, chapter)`)
- Inline annotation draw on `create-overlayer`: no frame drop on paginator reflow
- Prompt-cache hit rate (Anthropic) when provider is Anthropic: follow-up queries should read cache, not create it

## Accumulated Context

### Decisions (locked — see PROJECT.md Key Decisions)

- **Reading engine:** foliate-js (MIT), vendored as pinned git submodule at `vendor/foliate-js/`. Only `src/engine/foliate.ts` may import from it.
- **Annotation architecture:** Karpathy LLM Wiki pattern — offline markdown-tree wiki with `index.md` + per-entity pages, progressive-disclosure sections keyed to chapter, three-pass ingest (entities → relations/reveal-chapter → lint).
- **Deployment model:** Two modes, one Vite build. `VITE_MODE=hosted|local` compile-time switch. Hosted mode proxies via `/api/query` edge function with per-IP + per-day rate limits. Local mode is BYO-key direct-to-provider.
- **Primary audience:** Chinese-speaking mystery fans reading Chinese translations. UI in Chinese. Not an English-learning product.
- **Launch book:** *Whose Body?* by Dorothy L. Sayers (1923, PD in CN+US).
- **Spoiler safety is three-layered:** projection (structural) → prompt (instructional) → output filter (lexical). Projection is the firewall; nothing else is a substitute.
- **License:** MIT for all first-party code. AGPL/GPL dependencies banned; CI license scanner enforces. Wiki content is CC0 (see `wiki/LICENSE` to be added in Phase 1).
- **Ingest is local-only.** Creator uses local Codex CLI to pre-bake reference wikis that ship in the repo. Client-bundle must not contain ingest code in the hosted build.

### Decisions (pending — to lock in-phase)

- Final Claude model SKU for the query agent (Phase 2 lock; candidate: Sonnet 4.5).
- Vite 7 vs 8 (defaulting to 7 for Phase 1; revisit post-Phase-2).
- Exact hosting provider for Phase 3 (Vercel vs Cloudflare Pages) — decide at Phase 3 entry if it happens.
- Whether a Zustand store materializes in Phase 1 or waits until the sidebar in Phase 2 forces it.

### Open Questions (tracked)

- Does the per-chapter projection scale cleanly to books with 40+ entities at ingest-time, or do we need to precompute per-chapter entity lists? (Answer expected in Phase 2.)
- Is the spoiler-probe set of 20 probes sufficient, or will we need to grow it as failure modes surface? (PITFALLS.md flags at least 8 distinct leak subcategories; expect probe set to grow during Phase 2.)
- Does the creator's Codex subscription cover the whole-book pass-2 reasoning call, or do we need to budget an Anthropic API spend for it? (Answer at first pass-2 run.)

### Blockers

None known after the Vite production build fix.

### Todos (high-level, non-plan)

- Finish Phase 1 missing pieces: bookmark UI, keyboard shortcuts, license/provenance files, import-boundary enforcement, license scan CI, and CFI stability tests.
- Generate formal Phase 1 plan artifacts if continuing under GSD workflow.

## Session Continuity

**Last milestone transition:** Initialization (2026-04-23).

**Next expected command:** `/gsd-plan-phase 1`

**Artifacts present:**
- `.planning/PROJECT.md` ✓
- `.planning/REQUIREMENTS.md` ✓ (traceability filled)
- `.planning/ROADMAP.md` ✓ (3 phases, 27/27 v1 coverage, Phase 3 gated)
- `.planning/STATE.md` ✓ (this file)
- `.planning/config.json` ✓ (granularity: coarse, mode: yolo, parallelization: true)
- `.planning/research/` ✓ (STACK, FEATURES, ARCHITECTURE, PITFALLS)

**Context hand-off note for next agent:** The hard gate is Phase 2's EVAL-01 at ≥ 95% plus a creator subjective sign-off on the *Whose Body?* wiki. Phase 1 is not "just reading" — it must bake in the foliate adapter boundary, license/provenance governance, CFI-stable persistence, and the text-selection event contract that Phase 2 depends on. If any Phase-1 plan tries to skip the adapter-module discipline or the CI license scanner, push back: those exist specifically to prevent expensive Phase-2 rework and AGPL contagion.

---
*State initialized: 2026-04-23 after roadmap creation.*
