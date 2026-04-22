# Feature Research

**Domain:** AI-enhanced web e-reader for mystery/detective fiction (greenfield, Phases 1–2 only)
**Researched:** 2026-04-22
**Confidence:** HIGH (grounded in PROJECT.md scope, Mystery_Reader_Product_Plan_v1.md, and current competitor review data)

---

## Summary

The single most important finding: **Kindle X-Ray — the closest competing feature to what we are building — is explicitly called out by reviewers as spoiler-unsafe for mystery novels** ("don't use it if you're spoiler-sensitive, especially for mystery novels"). That is not a rumor, it is the single most repeated caveat about X-Ray in consumer writeups. Our entire Phase-2 spoiler-safety thesis is a direct response to a validated market gap.

The second finding: general e-reader pain points in 2026 cluster on (a) *clunky, rigid annotation* (both Kindle and Apple Books), (b) *fragmented reading state across devices*, and (c) *poor PDF handling in newer cross-platform readers*. (c) and (b) are out of scope for us (we are EPUB-only, local-first), so we can ignore them without apology. (a) is an opening — but *not* one we should chase in MVP beyond the basics, because our differentiator is the AI companion, not richer manual highlighting.

Third: nothing in the public domain or indie reader space combines **premium typography + entity-level progressive disclosure + genre-specific schema**. Readest is the nearest feature match but is AGPL and non-genre-specialized; Apple Books and Yomu are typography-only; Kindle X-Ray is genre-neutral and spoiler-leaky.

---

## Feature Landscape

### Table Stakes (Users Expect These)

If any of these are missing, an e-reader launching in 2026 feels broken. Reviews of Apple Books, Kindle, and Readest all assume these exist.

| Feature | Why Expected | Complexity | Phase | Notes |
|---------|--------------|------------|-------|-------|
| EPUB file import (local) | Standard e-book format since 2007; any reader that can't open EPUB is not a reader | LOW | **Phase 1** (READ-01) | foliate-js handles this out of the box; just wire a file picker + drag-drop |
| Pre-bundled sample book on first run | Empty-state is the #1 abandonment trigger for new readers | LOW | **Phase 1** (READ-06) | *Whose Body?* ships in-repo as PD EPUB |
| Chapter navigation via TOC | Every reader since 1998 has had this; foliate-js provides NCX/navMap parsing | LOW | **Phase 1** (READ-02) | foliate-js exposes TOC object directly |
| Progress indicator (chapter % + overall %) | Readers track where they are; absence feels amateurish | LOW | **Phase 1** (READ-02) | CFI-based progress calculation |
| Bookmarks (add / list / jump) | Core navigation primitive; Kindle/Apple Books have had this for 15+ years | LOW | **Phase 1** (READ-02) | Persist CFI + label in IndexedDB |
| Serif body typography with adjustable size | Reading UX differentiator vs a raw HTML viewer; Apple Books sets the bar | LOW | **Phase 1** (READ-03, READ-04) | Crimson Text + EB Garamond; CSS variables for size |
| Adjustable line height + margins | Reading comfort; Readest review explicitly called out "far more extensive" controls as the reason it wins | LOW | **Phase 1** (READ-04) | CSS variable set, persisted in IndexedDB |
| Light / Sepia / Dark theme toggle | Expected since Kindle Paperwhite; Yomu/Apple Books have warm sepia as the signature | LOW | **Phase 1** (READ-04) | Three CSS variable presets; sepia is the *default* |
| Text selection | Precondition for quoting, annotating, and our Ask-AI feature | LOW | **Phase 1** | Browser native + foliate-js selection events |
| Reading position persistence across sessions | Non-negotiable; the #1 way users lose trust in a reader is losing their place | LOW | **Phase 1** (READ-05) | CFI stored per book in IndexedDB |
| Book library (even if one book) persists | Users expect books they open to stay opened | LOW | **Phase 1** (READ-05) | Dexie collection of book records |
| In-book text search | Every major reader has find-in-book; readers routinely use it to relocate a character's first mention | MEDIUM | **Phase 1 (stretch) or Deferred** | foliate-js has basic search; can defer to v1.1 without users abandoning — but close call. See MVP section. |
| Keyboard navigation (arrow keys, space to advance) | Desktop-first users rely on this; a web reader without keyboard shortcuts feels web-1.0 | LOW | **Phase 1** | Keydown handler on reader shell |
| Distraction-free mode (hide chrome) | Reading First principle; Apple Books, Yomu, Readest all have this | LOW | **Phase 1** | Toggle to hide header/sidebar |

**Note on "search":** Borderline table-stakes. Kindle/Apple Books have it, Readest has it, and users of complex mysteries absolutely use it ("wait, where was Parker first mentioned?"). However: **the Case Notes sidebar with entity-jump already solves 80% of why mystery readers search** ("jump to first mention of Levy"). For MVP we can ship without raw text search because entity-jump is a better substitute for the mystery use case. Flag as a v1.1 candidate.

### Differentiators (Competitive Advantage)

Features that set the product apart — these are where we actually compete.

#### Genre-Specific (Mystery/Detective)

| Feature | Value Proposition | Complexity | Phase | Notes |
|---------|-------------------|------------|-------|-------|
| Entity-typed sidebar (Character / Location / Clue / Item / Event) | Kindle X-Ray is flat; Readest's "character tracking" is partial. A mystery-native typology is a visible, felt difference on page one. | MEDIUM | **Phase 2** (ANNOT-02) | Category tabs; wiki schema drives the types |
| Clue entity type with mention-count + first-appearance jump | No competitor has "clue" as a first-class entity. This is the single most obvious "oh, it's built for mystery" signal. | MEDIUM | **Phase 2** (ANNOT-02, ANNOT-03) | Clue is just a specialized entity type in the wiki schema |
| First-appearance CFI jump per entity | Solves "who is this again?" in one click — faster than searching, and doesn't spoil | LOW | **Phase 2** (ANNOT-03) | CFI stored in wiki frontmatter per entity |
| Mention-count badges per entity | Signals relative importance without AI having to assert "this is important" (which would be a soft spoiler) | LOW | **Phase 2** (ANNOT-02) | Count computed during ingest |
| Progressive-disclosure wiki sections (`## Public (ch1+)`, `## Revealed (ch3+)`) | The mechanism that makes genre-specific annotation safe. Every section is chapter-gated. | MEDIUM | **Phase 2** (WIKI-02) | Core schema invariant; enforced by rendering layer, not by LLM good-faith |
| Inline first-mention marks in text | Visual signal that AI has "seen" this character/clue — anchors the sidebar to the prose | MEDIUM | **Phase 2** (ANNOT-04) | foliate-js Overlayer, scoped to current position |
| Fair-play clue signaling (visible clue mark WITHOUT interpretation) | Mystery convention: the reader should see clues as clues, but not be told what they mean. Mark-without-explain is the right UX. | MEDIUM | **Phase 2** (ANNOT-04) | Clue marks are neutral: "this is a clue," not "this is THE clue" |
| Character disambiguation (nickname / title / alias tracking) | Sayers calls Wimsey "Peter," "Lord Peter," "his lordship," "Wimsey" — reader loses track; AI should unify | MEDIUM | **Phase 2** (WIKI-02) | Wiki entity has `aliases:` array; ingest pipeline resolves |

#### AI-Specific

| Feature | Value Proposition | Complexity | Phase | Notes |
|---------|-------------------|------------|-------|-------|
| Offline LLM-wiki ingest (one-time per book) | Richer than live-per-segment analysis because AI sees the whole novel; zero per-reader-minute cost; reproducible artifact | HIGH | **Phase 2** (WIKI-01, WIKI-03) | Karpathy LLM Wiki pattern; Codex sub for ingest |
| Spoiler-safe by construction (not by prompt intent) | Kindle X-Ray's #1 mystery complaint is spoiler leakage; our wiki *structurally* cannot leak because chapter-gated sections are filtered before the model ever sees them | HIGH | **Phase 2** (AI-03, WIKI-02) | Projection happens pre-prompt, not via guardrail instructions |
| Ask-AI on selected text (floating action) | Lets the reader ask "does this detail matter?" in-context without leaving the page | MEDIUM | **Phase 2** (AI-01) | See MVP minimum-surface section below |
| Ask-AI on entity card (context for this character/clue) | Lets the reader ask "who is Bunter again, without telling me anything from later" | MEDIUM | **Phase 2** (AI-02) | Scoped to current-chapter wiki projection |
| Standing spoiler-probe eval set | Converts spoiler-safety from "we tried" to "we measured ≥95%" — marketable, trustable, enforceable in CI | MEDIUM | **Phase 2** (EVAL-01) | ≥20 probes; gate for Phase 2 done |
| Wiki inspectable as markdown files | Trust lever: users can read *why* the AI knows what it knows; community can PR corrections | LOW | **Phase 2** (WIKI-01) | Files live in repo/public dir; just render or link |
| Manual edit → markdown diff export | Turns users into wiki contributors; PR-patch workflow means *Whose Body?* wiki improves over time | MEDIUM | **Phase 2** (ANNOT-05) | IndexedDB diff, export as `.patch` |

### Anti-Features (Deliberately NOT Built)

Many of these are already in PROJECT.md's Out-of-Scope list; captured here with rationale so the product line holds.

| Feature | Why Tempting | Why We Don't | Alternative |
|---------|--------------|--------------|-------------|
| **Persistent AI chat panel (multi-turn)** | "ChatGPT for your book" is the expected 2026 framing; easy to demo | Conversation state makes spoiler-safety dramatically harder (the model has to re-check every turn); chat panels drift from the text and become a parallel product; high cost per session. Per-selection and per-entity Ask-AI cover 90% of real use. | Per-selection + per-entity Ask-AI (single-shot). Deferred Phase 3+. |
| **Era / cultural context pop-ups as separate feature** | 1920s London factoids are delightful | Not core to the spoiler-safe companion value loop; reader can already ask "what does 'chaffing' mean?" via selection Ask-AI; a dedicated era module is a second product. | Era context is an *implicit* capability of the query agent, not a standalone surface. Deferred. |
| **Clue board / relationship graph / timeline view** | Visually impressive; matches genre-product fantasy | Each is a weeks-long UX project; sidebar + CFI jumps deliver the information content at 10% of the build cost; visual views without AI judgment risk being soft spoilers (arranging clues implies importance) | Sidebar-filtered-by-position is the MVP. Deferred Phase 4. |
| **Social features (shared annotations, book clubs, comments)** | Social is the standard "engagement" lever | Introduces server, accounts, moderation, content liability; directly fights spoiler-safety (other users *will* spoil); is not the product we set out to build | Markdown diff export → GitHub PR is our "social." Out of scope permanently. |
| **Cloud sync / multi-device** | Readest's signature feature; real pain point in the market | Requires auth, server, privacy model, conflict resolution — each a week of work. Local-first covers desktop MVP; sync is a v2 concern after validation | IndexedDB local-first. Deferred. |
| **Author / publisher dashboards** | Monetization fantasy | We serve readers, not writers; Typewriter is the writing-side competitor; adding a writer product dilutes positioning | Not built. Permanent. |
| **Mobile responsive design** | "We need mobile" is the default PM instinct | Desktop reading session is where deep annotation happens; mobile is glanceable reading; touch + foliate-js overlay UI has unsolved UX problems; v2 concern | Desktop-first Tailwind breakpoints only. Deferred. |
| **Non-mystery genres** | Growth fantasy | Wiki schema is genre-specialized (clue, suspect, red herring); generalizing dilutes every design decision; "for mystery lovers" is a sharper market position than "for readers" | Schema stays genre-specific. Out of scope permanently. |
| **Built-in multi-book library / storefront** | Apple-Books-like shelf is visually appealing | One bundled book + user upload covers MVP; shelf UX becomes content curation problem; adds no value to the AI-companion core loop | Single bundled book + upload. Multi-book shelf deferred. |
| **Ren'Py / VN export** | Was Phase 5 in v1.0 plan; remains an option | Wiki *is* the VN source of truth, so optionality is preserved; actually building the exporter is a separate project | Wiki schema preserves VN-export path. Deferred. |
| **Bundled translations** | Users want Chinese Sayers | Translation copyright is independent of original copyright; legal risk is real | Users upload own translations. Permanently out. |
| **Live per-segment Claude API analysis during reading** | Was the v1.0 plan; feels "smarter" | Slower reading UX, expensive per user, harder to spoiler-audit, annotations are poorer (AI lacks whole-book context) | Offline LLM-wiki ingest. Rejected in v1. |
| **Rich manual highlight colors / pen tools / freehand annotation** | Apple Books + Kindle complaints explicitly cite "clunky, tedious, rigid" annotation — this is a real pain point | Our differentiator is the *AI* companion, not a better highlighter. Building good pen/stylus tools is months of UX work that competes with the AI story. Bookmarks + selection Ask-AI cover the note-taking use case for MVP. | Basic selection → Ask-AI in Phase 2; richer manual annotation deferred to v1.x if users demand it |
| **Account system / user auth** | Expected in 2026 | Local-first means we don't need one; adding it is weeks + a privacy surface area | No accounts. Out of scope for MVP. |
| **Text-to-speech / audio narration** | Readest has it (poorly — geo-locked Bing voices per reviewer complaint) | Not the use case we serve (deep reading, not passive listening); browser TTS is usable but not differentiating; adding good TTS is weeks | Deferred indefinitely. |
| **PDF support** | Common request | foliate-js PDF story is weak; Readest's PDF is literally its most-complained-about feature in 2026 reviews; EPUB is the mystery PD format on Gutenberg anyway | EPUB-only. PDF out of MVP. |

---

## Feature Dependencies

```
READ-01 (EPUB import)
    └─requires─> foliate-js bundled + working
        └─required by─> READ-02 (TOC/bookmarks/progress)
                            └─required by─> READ-05 (persistence)
                                                └─required by─> READ-06 (bundled book loads)

READ-03 (parchment typography) ──independent of engine, pure CSS──> READ-04 (theme toggle)

WIKI-01 (ingest pipeline)
    └─produces─> WIKI-02 (schema on disk)
                    └─required by─> WIKI-03 (Whose Body? wiki baked)
                                        └─required by─> ANNOT-01 (sidebar reads wiki)
                                                           └─required by─> ANNOT-02 (tabs + cards)
                                                                              └─required by─> ANNOT-03 (jump to CFI)
                                                                              └─required by─> ANNOT-04 (inline marks)
                                                                              └─required by─> ANNOT-05 (manual edit + diff)

ANNOT-01 + text selection (Phase 1 plumbing)
    └─required by─> AI-01 (selection Ask-AI)
    └─required by─> AI-02 (entity Ask-AI)
                        └─required by─> AI-03 (projection guardrail)
                                            └─required by─> EVAL-01 (spoiler probe set passes)
```

### Dependency Notes

- **Everything under WIKI/ANNOT/AI depends on READ-02 CFI support** — CFI is the universal position primitive: progress, bookmarks, entity first-appearance, inline marks, reading-position-for-projection. If the Phase-1 CFI plumbing is shaky, all of Phase 2 is shaky. **Do CFI right in Phase 1.**
- **EVAL-01 is the gate, not a nice-to-have** — AI-03 (projection) without EVAL-01 is a promise; AI-03 with EVAL-01 is evidence. The eval set is what lets us say "spoiler-safe" in marketing copy without lying.
- **ANNOT-05 (manual edit → diff) depends on ANNOT-02 being field-editable** — which means the sidebar cards need to be designed as forms from the start, not read-only views that get retrofitted. Worth flagging in Phase-2 UX.
- **Text selection plumbing (foliate-js selection events) is a Phase-1 prerequisite for Phase-2 Ask-AI** — budget time for it in Phase 1 even though the AI call lives in Phase 2.
- **Inline marks (ANNOT-04) depend on entity CFIs being accurate** — if the ingest pipeline's CFI resolution is fuzzy (e.g. first-mention off by a sentence), marks will look wrong. Ingest must record exact CFIs, not just chapter numbers.

---

## MVP Definition

### Launch With (Phases 1–2, locked scope)

**Phase 1 — Reading Engine (READ-01 through READ-06):**
- [ ] EPUB upload + foliate-js render
- [ ] Parchment + sepia + dark themes with Crimson Text / EB Garamond
- [ ] Adjustable font size / line height / margins, persisted
- [ ] TOC navigation, progress %, bookmarks, keyboard shortcuts
- [ ] Distraction-free toggle (hide chrome)
- [ ] IndexedDB persistence for book, reading position, bookmarks, theme prefs
- [ ] *Whose Body?* pre-bundled, loads with zero user action

**Phase 2 — LLM-Wiki Annotation (WIKI/ANNOT/AI/EVAL):**
- [ ] Wiki schema + offline ingest pipeline (Karpathy pattern)
- [ ] *Whose Body?* ships with hand-verified wiki baked in
- [ ] Case Notes sidebar with entity-type tabs, position-filtered
- [ ] Click entity → jump to first-mention CFI
- [ ] Inline first-mention marks via foliate-js Overlayer
- [ ] Manual entity edit in sidebar; export diff as markdown patch
- [ ] Ask-AI on text selection (single-shot)
- [ ] Ask-AI on entity card (single-shot, entity-scoped)
- [ ] Wiki projection prevents any section past current chapter reaching the prompt
- [ ] Spoiler-probe eval set ≥20 questions, ≥95% pass

### Add After Validation (v1.1 — near-term, only if users ask)

- [ ] In-book text search (table-stakes-adjacent; defer only if entity-jump proves sufficient in user testing)
- [ ] Reading session stats (words today, streak)
- [ ] Import additional PD books from Project Gutenberg with prebuilt wikis
- [ ] Richer manual highlight (color categories, note attachment to highlights)
- [ ] Export reading notes as markdown

### Future Consideration (v2+)

- [ ] Persistent AI chat panel with multi-turn context (original Phase 3)
- [ ] Era / cultural context panel (original Phase 3)
- [ ] Clue board visual view (original Phase 4)
- [ ] Character relationship graph (original Phase 4)
- [ ] Timeline view (original Phase 4)
- [ ] Multi-book library / shelf (original Phase 4)
- [ ] Mobile responsive layout (original Phase 4)
- [ ] Ren'Py / VN export pipeline (original Phase 5)
- [ ] Cloud sync (deferred from MVP)

---

## MVP AI Interaction: Minimum Viable Surface

**Question: per-selection, per-entity, both, or neither?**

**Verdict: BOTH, but both single-shot (no multi-turn, no chat history).**

Rationale:

1. **Auto-annotations alone (neither) are insufficient.** The whole value prop ("a reader who can *ask* 'who's this again' or 'does this detail matter'") requires an ask surface. Shipping just the sidebar without an Ask-AI affordance means the reader can *see* what AI knows, but not *query* it — which is the actual spoiler-safe-companion promise. Kindle X-Ray already does view-only; we need to do better than that or there's no reason to switch.

2. **Per-selection alone is insufficient for the mystery use case.** The most common mystery reader question is "who is this character again?" — which is triggered by seeing a name, not by highlighting a passage. Forcing the reader to select the name and type a question is more friction than a one-click entity card.

3. **Per-entity alone is insufficient for the "does this detail matter" use case.** When a reader wants to ask about a *passage* (a clue description, a turn of phrase, a piece of dialogue), there's no single entity to click — the question is scoped to prose, not to a sidebar card.

4. **Multi-turn chat is not needed for MVP and hurts spoiler-safety.** Each additional turn is another surface where the model might lean on remembered context that includes the user's earlier more-specific question to leak. Single-shot, freshly-projected wiki per query is the safer architecture. Also: chat UX is a weeks-long project on its own. Ship without it.

**Concretely, MVP ships:**
- **AI-01 (selection Ask-AI):** Floating action appears on text selection: "Ask AI about this." Opens a small panel with the selection + a text input + a "Ask" button + the answer. Close the panel = conversation ends. No history. Each query is independent, each uses a fresh wiki projection for the current chapter.
- **AI-02 (entity Ask-AI):** Every entity card has "Tell me more" (or equivalent). One-click expand that calls the AI with that entity's current-chapter projection + a templated question ("What do we know about <entity> so far?"). Optional follow-up text input for a custom question, same single-shot semantics.

**Not in MVP:**
- Chat history panel
- Multi-turn conversation
- "Thinking" / agent mode
- Proactive AI suggestions ("You might want to ask about Levy")
- Era/cultural context as a separate surface (let AI-01 handle it implicitly)

This is the **minimum** that demonstrates the "spoiler-safe AI companion" value, and anything less would fail to validate the core thesis.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| EPUB upload + foliate-js render (READ-01) | HIGH | LOW | P1 |
| Parchment typography + theme toggle (READ-03/04) | HIGH | LOW | P1 |
| TOC / progress / bookmarks (READ-02) | HIGH | LOW | P1 |
| IndexedDB persistence (READ-05) | HIGH | MEDIUM | P1 |
| Bundled *Whose Body?* sample (READ-06) | HIGH | LOW | P1 |
| Wiki ingest pipeline (WIKI-01) | HIGH | HIGH | P1 |
| Wiki schema with progressive disclosure (WIKI-02) | HIGH | MEDIUM | P1 |
| Baked *Whose Body?* wiki (WIKI-03) | HIGH | MEDIUM (manual verification) | P1 |
| Position-filtered sidebar (ANNOT-01/02) | HIGH | MEDIUM | P1 |
| Entity → CFI jump (ANNOT-03) | HIGH | LOW | P1 |
| Inline first-mention marks (ANNOT-04) | MEDIUM | MEDIUM | P1 |
| Manual edit + markdown diff (ANNOT-05) | MEDIUM | MEDIUM | P1 |
| Selection Ask-AI (AI-01) | HIGH | MEDIUM | P1 |
| Entity Ask-AI (AI-02) | HIGH | LOW | P1 |
| Wiki projection spoiler guard (AI-03) | HIGH (core thesis) | MEDIUM | P1 |
| Spoiler-probe eval set (EVAL-01) | HIGH (gate) | MEDIUM | P1 |
| In-book text search | MEDIUM | LOW | P2 (v1.1) |
| Richer manual highlights (colors/notes) | MEDIUM | MEDIUM | P2 |
| Import additional PD books | MEDIUM | MEDIUM (wiki pre-gen per book) | P2 |
| Export reading notes as markdown | LOW | LOW | P2 |
| Persistent multi-turn AI chat | MEDIUM | HIGH | P3 |
| Era/cultural context pop-ups | MEDIUM | MEDIUM | P3 |
| Clue board visual view | MEDIUM | HIGH | P3 |
| Character relationship graph | MEDIUM | HIGH | P3 |
| Timeline view | MEDIUM | HIGH | P3 |
| Mobile responsive | MEDIUM | HIGH | P3 |
| Multi-book library shelf | LOW | MEDIUM | P3 |
| Cloud sync | LOW (for our user) | HIGH | P3 |
| Ren'Py VN export | LOW (for MVP audience) | HIGH | P3 |
| TTS / audio | LOW | HIGH (if done well) | P3 |
| PDF support | LOW | HIGH | P3 / never |
| Social features | NEGATIVE (conflicts w/ spoiler-safe) | HIGH | never |
| Author dashboards | NEGATIVE (dilutes positioning) | HIGH | never |
| Non-mystery genres | NEGATIVE (dilutes schema) | HIGH | never |
| Bundled translations | NEGATIVE (legal) | HIGH | never |

**Priority key:**
- **P1** — Phase 1 or Phase 2; required for MVP launch.
- **P2** — v1.1 candidates; add after MVP validates, if users pull for it.
- **P3** — Deferred / v2+. Not building in current milestone.
- **never** — Permanently out of scope.

---

## Competitor Feature Analysis

| Feature | Apple Books | Kindle (+ X-Ray) | Yomu | Readest | Our Approach |
|---------|-------------|------------------|------|---------|--------------|
| Typography quality | Excellent (gold standard) | Good | Excellent | Excellent (most adjustable) | Match Apple Books/Yomu warmth; leverage Readest-level control via CSS vars |
| EPUB support | Native | Via conversion | Native | Native | Native via foliate-js |
| Theme: warm sepia | Yes (signature) | Yes | Yes | Yes | Yes — **default theme** |
| Character tracking | None | X-Ray flat list | None | Partial (notes only) | Entity-typed, position-filtered, CFI-linked |
| Clue tracking | None | None | None | None | **First-class "clue" entity type** — genre-unique |
| AI annotation | None | X-Ray (authored, not AI) | None | None | LLM-wiki auto-generated + human-verified |
| AI Q&A on selection | None | None | None | None | **Single-shot, spoiler-projected** — genre-unique |
| Spoiler-safety | N/A | **Actively unsafe** (per reviewer warnings) | N/A | N/A | **Structural via wiki projection** — core thesis |
| Annotation quality (reviewer sentiment) | "Clunky, tedious, rigid" | "Clunky, tedious, rigid" | Better | Good | Lean on AI not on manual highlighter features |
| Manual highlighting | Yes, 5 colors | Yes, 4 colors | Yes | Yes | Basic (MVP); rich deferred |
| Cross-device sync | Yes (iCloud) | Yes (Whispersync) | Limited | Yes (Readest's signature) | **No** — local-first, MVP |
| In-book search | Yes | Yes | Yes | Yes | Deferred to v1.1 (entity-jump substitutes for mystery use case) |
| License | Closed | Closed | Closed | AGPL (contagious) | **MIT** — fully reusable |
| Genre specialization | None | None | None | None | **Mystery-only** — core positioning |

### Citable User Pain Points from 2026 Reviews

1. **Kindle X-Ray is spoiler-leaky for mysteries.** Direct quote from reviews: "don't use it if you're spoiler-sensitive, especially for mystery novels." X-Ray can also "produce duplicate terms and sometimes misidentifies a term as a character, and vice versa." → **Our entity-type wiki schema + progressive-disclosure sections directly address both complaints.** (Source: SlashGear, justkindlebooks.com, kboards.com)
2. **Apple Books + Kindle annotation is "clunky, tedious, and rigid,"** particularly for freehand. → We *don't* try to win on freehand highlighter UX; we win on AI companion. Basic highlight is enough.
3. **Apple Books highlight exports lack page references.** Kindle's notebook HTML export is better. → ANNOT-05 (markdown diff export) gives us a richer, reproducible export format that both beats.
4. **Readest's PDF handling is broken** ("bouncing dots, gives up"); **Readest TTS is undocumented and geo-locked.** → We ship neither. These are classic "added because expected, shipped badly" features; omitting them entirely is a feature.
5. **Readest's fonts/layout controls are the most extensive on the market** and reviewers cite them as the reason to switch. → We need to match this bar on Phase-1 typography controls (font size, weight, line height, margins, theme). Don't under-invest here.
6. **Fragmented reading state across devices is a top e-reader pain** (reviewer praise for Readest+KOReader combo). → Not our problem — local-first, single-device MVP. Flag as v2 if user demand materializes.

---

## Sources

- `/Users/likioclaw/projects/mystery-reader/.planning/PROJECT.md` — scope, Out of Scope list, requirements (primary source, HIGH confidence)
- `/Users/likioclaw/projects/mystery-reader/docs/Mystery_Reader_Product_Plan_v1.md` — v1.0 product plan + locked decisions (primary source, HIGH confidence)
- [Apple Books vs. Kindle App comparison — SlashGear](https://www.slashgear.com/1658812/apple-books-vs-kindle-app/) — annotation feature gaps (MEDIUM)
- [X-Ray (Amazon Kindle) — Wikipedia](https://en.wikipedia.org/wiki/X-Ray_(Amazon_Kindle)) — baseline to beat (MEDIUM)
- [Kindle X-Ray explained — SlashGear](https://www.slashgear.com/1475659/kindle-x-ray-feature-explained/) — **contains the spoiler-warning quote for mystery novels** (MEDIUM, multi-source confirmed)
- [How to Use Kindle X-Ray — justkindlebooks.com](https://www.justkindlebooks.com/article_jkb/how-to-use-kindle-xray/) — X-Ray capability bounds (MEDIUM)
- [X-Ray for Authors Tips — KDP](https://kdp.amazon.com/en_US/help/topic/G202197430) — duplicate-term / misidentification known issues (HIGH, first-party Amazon)
- [Readest GitHub](https://github.com/readest/readest) — feature list, confirmed AGPL-adjacent license concern (HIGH)
- [Readest App Store listing](https://apps.apple.com/us/app/readest-ebook-reader/id6738622779) — feature breadth (MEDIUM)
- [Readest + KOReader multi-device praise — eReadersForum](https://www.ereadersforum.com/threads/readest-and-koreader-the-new-power-duo-for-seamless-multi-device-reading.10012/) — sync pain point (MEDIUM)
- [TechRadar best e-readers 2026](https://www.techradar.com/best/best-ereader) — market positioning context (MEDIUM)
- [Good e-Reader Spring 2026 picks](https://goodereader.com/blog/electronic-readers/the-top-8-best-e-readers-to-buy-for-spring-2026) — market context (MEDIUM)
- [Annotate books in Apple Books — Apple Support](https://support.apple.com/guide/iphone/annotate-books-iph17bf340c1/ios) — feature set baseline (HIGH, first-party)

---
*Feature research for: AI-enhanced mystery-fiction e-reader*
*Researched: 2026-04-22*
