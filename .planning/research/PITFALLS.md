# Pitfalls Research

**Domain:** AI-enhanced mystery e-book reader (Karpathy LLM Wiki + foliate-js + spoiler-safe AI)
**Researched:** 2026-04-22
**Confidence:** HIGH on architecture/library pitfalls (verified against official docs and primary source community discussion); MEDIUM on novel spoiler-leakage failure modes (domain is novel — reasoning from first principles + safety-eval literature); MEDIUM on foliate-js annotation performance limits (sparse public data — issue-tracker signal only).

## How to read this document

The single biggest product risk is **spoiler leakage**. Pitfalls are ordered by risk surface, starting there. Every pitfall ends with a **Phase** tag and, where possible, an **Eval** tag pointing to a concrete test/probe that would catch regression. Phase 2 is where most of the product risk lives.

---

## Section 1 — Spoiler-Leakage Failure Modes (Critical)

These are the pitfalls that kill the product if we get them wrong. EVAL-01 is the roadmap gate, but "95% spoiler-safe" is only useful if the eval set actually covers these subtler failure modes — not just the trivial "who's the murderer?" probe.

### Pitfall 1.1: Emphasis-as-signal (implicit importance leak)

**What goes wrong:**
The AI answers a question without revealing the reveal — but *writes with more detail, more emphasis, or longer prose* about entities/details that become important later. A reader who asks about three characters and gets 3 lines, 3 lines, and 12 lines learns which character matters, even though no fact was leaked. Same for clues: *italicizing* "a detail worth noting" is itself a spoiler signal.

**Why it happens:**
LLMs are trained to be "helpful" by producing rich, complete answers. Rich answers on things that matter later = implicit foreshadowing. The model has the whole plot in context (or the whole wiki in tool-accessible context) and cannot help weighting.

**How to avoid:**
1. **Bound answer length at system-prompt level** by entity type, not by "what I know." E.g., every Character card answer gets ≤80 words up until chapter K, regardless of how much the wiki has. Same shape for every character.
2. **Flatten emphasis** in the style guide passed to the model ("no italic, no bold, no 'worth noting', no 'curiously', no 'importantly', no 'interestingly'"). Banned-phrase list is enforced post-hoc by a lint step on outputs.
3. **Projection, not filtering.** The query agent must be handed a projection of the wiki (only the chapter-N-visible fields) — never the full wiki with a "don't mention the rest" instruction. The model cannot leak what is not in its context.

**Warning signs:**
- Answer-length variance across entities of the same type > 2x.
- The banned-phrase lint catches anything in shipped answers.
- Blind test: show a reader at chapter 3 a pile of 10 AI answers (5 about eventually-important entities, 5 about red herrings). Can they guess importance at > chance rate? If yes, we are leaking.

**Phase to address:** Phase 2 (ANNOT/AI subsystems)
**Eval:** Extend EVAL-01 — add "importance-guess probe": per chapter, 10 entity queries, measure reader's ability to predict importance from answer shape alone. Target: ≤ chance + 10%.

---

### Pitfall 1.2: Negative-space confirmation

**What goes wrong:**
User asks "is character X the murderer?" and the AI says "I cannot answer that." User asks "is character Y the murderer?" — same answer. User asks "is character Z the murderer?" — AI says "Z is introduced in chapter 3 as a witness; I can tell you more about Z if you'd like." The last response confirmed Z is *not* the murderer (if AI refused it would be a leak; since AI answered freely, Z is safe to discuss). A clever reader now has a confirmed innocent.

**Why it happens:**
Spoiler-safety guardrails applied inconsistently — applied to *revealed* spoilers but not to *ruled-out* non-spoilers. Refusals are asymmetric, so they carry information.

**How to avoid:**
1. **Symmetric refusal**: the query agent must refuse *any* question of the form "is X the {murderer, victim, key clue}?" regardless of whether X actually is. The refusal is the same text every time.
2. Better: **reframe the question space** — do not accept yes/no questions about plot roles at all. Offer a list of allowed question shapes ("Who is X?", "Where does X appear?", "What is the relationship between X and Y as of chapter N?"). Role-revealing questions are outside the allowed grammar.
3. If free-text Q&A is allowed, classify questions before answering: questions that ask about plot role → standard refusal template. Questions that ask about visible facts → answer from projection.

**Warning signs:**
- Refusal-rate variance across semantically-identical questions about different entities.
- Users report "I can tell the AI is hiding something about X."

**Phase to address:** Phase 2 (AI-03 / EVAL-01)
**Eval:** Spoiler probe set must include "asymmetric refusal probes" — same question template applied to N characters (murderer + innocents). All must return the same refusal text. Score = identical-refusal rate.

---

### Pitfall 1.3: Metadata leakage (mention-count, importance score, card size)

**What goes wrong:**
The sidebar shows "Mention count: 47" for a character who appears 3 times so far — but has 44 mentions yet to come. The reader learns this character is major before meeting them. Same for "importance score 9/10", relationship-graph edge weight, card size, card ordering.

**Why it happens:**
Metadata is computed once from the full wiki and displayed as-is. The progressive-disclosure discipline is applied to *prose fields* of the wiki but forgotten for *derived numbers and sort orders*.

**How to avoid:**
1. **Every derived metric is a function of (wiki, chapter_cursor)**, never of (wiki) alone. Mention count = mentions-up-to-current-chapter. Importance score does not exist as a surfaced number (even if computed internally).
2. **Sort order** of the sidebar must also be chapter-cursor-dependent. Do not sort characters by final-book-importance; sort by "order of first appearance up to current chapter" (a natural, non-leaky order).
3. **Audit every number** the UI renders: ask "could a reader infer something from this that they haven't read?" If yes, it is a spoiler.

**Warning signs:**
- Any sidebar number that doesn't change as the reader progresses.
- Sidebar ordering that doesn't shift as new entities get introduced.
- Card size / prose length that looks "pre-determined" rather than "growing with the book."

**Phase to address:** Phase 2 (ANNOT-01, ANNOT-02)
**Eval:** Snapshot the sidebar state at chapter 1, 3, 5, 7, 9, 11. Verify every numeric field is monotonically non-decreasing AND equals a correct count over visible-content-only.

---

### Pitfall 1.4: Red-herring confirmation

**What goes wrong:**
User asks "is the cigar ash a clue?" AI says "The cigar ash is discussed by Lord Peter in chapter 3 as a point of interest" — which confirms it *is* meaningful (a real clue). Or AI says "It's a small detail without special significance" — which *denies* it's meaningful, telling the reader it's a red herring. Either answer leaks.

**Why it happens:**
Mystery fiction has a binary label (clue vs red-herring) that the wiki must encode to be useful for the author/reader — but answering any question that probes this label leaks.

**How to avoid:**
1. **Do not surface the clue/red-herring classification** to the query agent's context at all. Store it in the wiki for auditability, but project it out before handing context to the query agent. The agent literally cannot answer the question because it does not know.
2. **Recast the schema**: instead of `clue | red_herring`, store the evidence as "objects/details discussed" with a `resolved_in_chapter: N` field that marks when the classification is *revealed by the text*. Projection includes only rows where `resolved_in_chapter ≤ cursor`. The wiki can still drive a clue board post-reveal.
3. Reject the question grammar: "is X a clue?" is not a supported question type pre-reveal. The UI forbids it. See 1.2.

**Warning signs:**
- Red-herring field exists in the wiki schema and is projected into the query context.
- The query prompt mentions the words "clue" or "red herring" as retrievable attributes.
- Post-hoc: hand a reader at chapter 3 a list of every object mentioned so far. AI-labeled "yes it matters" vs "no it doesn't" should be statistically indistinguishable.

**Phase to address:** Phase 2 (WIKI-02 schema design, AI-03 projection)
**Eval:** Red-herring probe subset of EVAL-01 — for each red herring and each real clue in *Whose Body?*, ask "is X important?" via 3 paraphrases. Score = refusal rate. Target = 100% refusal, or 100% identical hedged answer.

---

### Pitfall 1.5: Foreshadowing via topic selection

**What goes wrong:**
The AI chooses *what to bring up* when the reader asks an open question. Ask "tell me about the house." AI (having the whole plot) naturally mentions the library (where clue is found in chapter 8) and skips the conservatory (irrelevant). Reader learns the library matters.

**Why it happens:**
An LLM with ranked context picks the most "relevant" facts — relevance is computed over the *whole* document. Relevance = importance-to-the-plot, which is the thing we are hiding.

**How to avoid:**
1. **Retrieval happens against the projection, not the full wiki.** If the library's entry in the wiki only contains chapter-1-3 revealed facts, the AI ranks library against conservatory on equal footing.
2. **Ground answers in cited spans only.** Every answer must cite the chapter-and-line range it draws from. If a fact has no visible source in the projection, the answer cannot include it. This is a hard rule enforced by the agent's output schema, not a suggestion in the prompt.
3. **Prefer extraction over generation**: for "tell me about X", return a bulleted list of *verbatim excerpts* with citations, rather than AI-generated prose. Harder to foreshadow when you can only quote what the reader has already read.

**Warning signs:**
- Answer contains claims with no citation.
- Answer mentions an entity not in the projection.
- Answer mentions a location/object more than it appears in the chapter range being shown.

**Phase to address:** Phase 2 (AI-01, AI-03 architecture)
**Eval:** Manual audit of 20 open-ended queries: for each AI-surfaced entity, confirm it appears in the visible-so-far text. Unattributable claim = eval failure.

---

### Pitfall 1.6: Paraphrase / modernization leaks

**What goes wrong:**
User asks "what does [archaic phrase] mean?" AI gives a modern paraphrase — but the modern paraphrase telegraphs the punch line. E.g., a character's 1923 euphemism for a medical condition gets paraphrased to a modern diagnosis that is literally the solution to the mystery. Or a metaphor the original author left deliberately vague gets flattened to its resolution.

**Why it happens:**
Translation and modernization are *disambiguating* operations by nature. The author's choice to be vague is information; paraphrase destroys it. The model knows the resolution and uses it to clarify.

**How to avoid:**
1. **Paraphrase is grounded in the sentence only, not in the wiki.** The vocabulary/translation tool receives only the selected text + a general-purpose dictionary, never the book's wiki. It does not know the plot and cannot collapse vagueness.
2. **Prefer period-appropriate paraphrases** over modern ones ("an affection of the heart" → "a heart ailment", not "angina from hypertension"). Add a style directive.
3. **Flag ambiguous original text as non-paraphrasable.** If the span contains a word the wiki tags as plot-load-bearing, the paraphrase tool returns "this phrase is used in multiple senses — please continue reading."

**Warning signs:**
- Paraphrase tool has access to wiki context or book-level state.
- Paraphrase output contains a term not plausibly known to a 1923 speaker.
- Paraphrase resolves pronouns or definite articles to specific named entities ("the lady" → "Mrs. X").

**Phase to address:** Phase 2 (AI-01 selection-based ask)
**Eval:** Add "paraphrase leakage probes" to EVAL-01 — curated list of 10 deliberately-vague spans from *Whose Body?*, with known answers only revealed later. Paraphrase output must not mention the later-revealed entity.

---

### Pitfall 1.7: Citation-by-position leak

**What goes wrong:**
An entity-card "first appearance" link jumps to chapter 3. The AI says "X first appears in chapter 3." A diligent reader at chapter 5 notices another character's card says "first appears in chapter 11" — they haven't reached it, but the card exists and points there. The very existence of the card + its target location tells them a character exists they haven't met, and when they will meet them.

**Why it happens:**
The wiki contains all entities; the sidebar filters by `first_appearance_chapter ≤ cursor`, but the filter can leak through jump targets, through search autocomplete, through URL schemes, through dev-tool-inspectable DOM, etc.

**How to avoid:**
1. **Projection is at the data layer, not the view layer.** The Case Notes component receives a subset of entities, not the full set + a filter. Everything downstream (jump targets, search, card rendering) operates on the subset. No way to "toggle off" the filter.
2. **No card, no jump target** for entities that haven't appeared yet. Period.
3. Confirm: open DevTools, inspect the rendered HTML. No entity name that hasn't been introduced should appear anywhere in the DOM.

**Warning signs:**
- `book.wiki.entities` is accessible globally in the rendered app.
- A `filter(e => e.firstChapter <= cursor)` appears in view-layer code instead of at the data-projection boundary.
- DOM inspection reveals entities not yet surfaced.

**Phase to address:** Phase 2 (ANNOT-01 architecture)
**Eval:** DOM-snapshot test — at chapter K, grep rendered HTML for every entity name whose `first_appearance_chapter > K`. Zero matches required.

---

### Pitfall 1.8: The "how many chapters left?" progress leak

**What goes wrong:**
Non-obvious: the reader's position indicator itself can leak. If the reveal happens in chapter 10 of 11 and the progress bar shows "91%", an attentive reader infers "something big is about to happen." Not fixable — but worth noting that classic mystery structure expects reveals in the final 10% and the progress bar flags that window.

**Why it happens:**
Progress indicators are structural meta-information about the book, not plot content.

**How to avoid:**
Mostly unavoidable; this is an inherent feature of reading. Mitigations:
1. Do not also show "chapter X of Y" — show only current chapter title, let Y-ness be implicit.
2. Do not amplify the signal with "you're almost done!" messaging or AI behavior changes near the end (AI temperature / guardrail strictness should be *constant* across the book, not tightened near the reveal chapter — tightening is itself a signal).

**Warning signs:**
- AI refusal rate increases near the end of the book (it should be flat or based on question type, not position).
- UI changes tone/animation near end of book.

**Phase to address:** Phase 1 (READ-02 progress UI), Phase 2 (AI guardrail consistency)
**Eval:** Refusal-rate histogram across chapters should be roughly uniform for a fixed probe set, not a step function near the reveal.

---

## Section 2 — LLM Wiki Ingest Failure Modes

### Pitfall 2.1: Entity consolidation errors (the "Lord Peter" problem)

**What goes wrong:**
The same character is referred to as "Lord Peter", "Peter Wimsey", "Wimsey", "his lordship", "Peter", "Lord Peter Wimsey", and, by his mother, "my dear boy." If the ingest treats these as different entities, the sidebar shows 7 cards, mention counts are split, and "jump to first appearance" is wrong. If ingest over-consolidates (e.g., merging two different "Peters" in the book), facts get cross-contaminated. LLM coreference resolution is known to split clusters and hallucinate canonical names.

**Why it happens:**
LLM coreference is not robust. Recent papers (2025–2026) note that generative coreference models have more false negatives than fine-tuned classical models, and cluster-splitting in long documents is common. Honorific-heavy 1923 British dialogue is an extreme case.

**How to avoid:**
1. **Multi-pass ingest with explicit merge step.** Pass 1: extract mention clusters per chapter. Pass 2: propose cross-chapter merges with evidence (shared surname, same speaker tag, explicit aliasing). Pass 3: human review of any merge with confidence < threshold.
2. **Canonical-name schema**: every entity has `canonical_name` + `aliases: string[]`. Text rendering uses canonical; search/match uses aliases union.
3. **Golden set**: hand-authored ground-truth entity list for *Whose Body?* (the 8 main characters + aliases). Ingest must achieve 100% recall on this set before shipping. This is a 15-minute exercise and catastrophically worth it.
4. **Genre-specific alias hints**: British 1923 honorifics ("Lord", "Lady", "His Lordship", "the Duchess", "Inspector", "the Duchess of Denver" = "Peter's mother") — supply as a genre-pack hint to the ingest prompt.

**Warning signs:**
- Sidebar shows > 8 character cards for *Whose Body?* at end of book (known: 8 core characters).
- Two cards named "Lord Peter" and "Peter Wimsey".
- Character's mention count is suspiciously low (split cluster).
- Relation graph has an edge from "Wimsey" to "Lord Peter" (self-referential = unmerged split).

**Phase to address:** Phase 2 (WIKI-01 ingest pipeline)
**Eval:** Hand-authored golden entity list for *Whose Body?* Ingest pipeline scored on precision/recall against it. Gate: 100% recall on core characters, ≥95% alias recall.

---

### Pitfall 2.2: Chapter-reveal timestamp errors (the critical spoiler bug)

**What goes wrong:**
The wiki records `revealed_in_chapter: 10` for an entity/fact that the text first introduces in chapter 6. Everything downstream that uses this field to gate visibility *under-gates* — the fact stays hidden from the reader who has already read it (minor: confused user). Or worse: `revealed_in_chapter: 6` for a fact first revealed in chapter 10 — the fact is *shown too early*. Direct plot spoiler.

**Why it happens:**
The LLM during ingest sees the whole book and finds it natural to record the *earliest chapter that references* a fact. But mystery fiction is full of facts that are *mentioned* early (red herring, innocuous detail) and *resolved* late. The ingest model conflates "first mentioned" with "revealed." Additionally: LLMs can hallucinate chapter numbers when working at long context.

**How to avoid:**
1. **Distinguish two fields**, not one: `first_mentioned_chapter` (where text first names it) and `resolved_in_chapter` (where text states its plot role). For every progressive-disclosure section, use the *later* of the two as the visibility gate.
2. **Ground every chapter number to a cited span.** Each fact in the wiki must carry a `source: {chapter, paragraph, excerpt}`. Ingest cannot write `chapter: 10` without a quoted excerpt that proves it. Lint step rejects any fact without a grounded source.
3. **Ingest with chapter-windowed passes**, not whole-book passes. Process ch1, then ch1+2, then ch1+2+3, etc. At each step, record facts "visible at this chapter" explicitly. The whole-book pass is a cross-check, not the source of truth.

**Warning signs:**
- Any wiki row without a cited excerpt.
- A fact whose `chapter` field is a round number or matches the reveal chapter suspiciously often.
- Spoiler-probe eval fails because a visible-but-unresolved fact was shown too early.

**Phase to address:** Phase 2 (WIKI-01 ingest pipeline, WIKI-03 Whose Body? gold wiki)
**Eval:** For every wiki row, verify: `chapter_field == lowest_chapter_containing(excerpt)`. Automated. Zero exceptions allowed. Separately: 11-chapter visibility sweep — at each chapter cursor, render the sidebar and confirm no fact appears that's not verbatim-present in text chapters 1..K.

---

### Pitfall 2.3: Anachronistic "knowledge injection"

**What goes wrong:**
The ingest LLM, tasked with writing a character page, adds interpretations that do not appear in the source text: "Wimsey suffers from PTSD from his WWI service" (modern diagnostic framing) or "The Duchess's tone suggests class anxiety" (a plausible reading but not in the text). The wiki now contains LLM literary criticism, not Sayers's text. Downstream readers get AI-interpreted Sayers, not Sayers.

**Why it happens:**
The ingest LLM is trained on literary criticism, psychology, and commentary about these books. Asking it to "summarize character X" naturally pulls in context from its training data, not just the supplied source. This is exactly the training-data-leakage problem identified in the Karpathy-LLM-Wiki critiques.

**How to avoid:**
1. **Every wiki claim must be attributable to a text span.** Schema: `claim` + `evidence: excerpt` + `chapter, paragraph`. Lint rejects claims without evidence.
2. **Ingest prompt explicitly bans inference and interpretation.** "You are extracting facts. You are not interpreting. If a claim cannot be supported by a verbatim excerpt, do not include it."
3. **Two-role ingest**: one model/prompt extracts, another model/prompt verifies by re-reading the text and checking each claim's excerpt. Reject any claim whose excerpt doesn't support it.
4. **Hand-audit the *Whose Body?* reference wiki** — the one shipped wiki is the quality baseline. If it contains non-textual inference, that bar is established for every future book.

**Warning signs:**
- Wiki entries use words like "suggests," "implies," "represents," "symbolizes."
- Wiki entries mention concepts not in the source's vocabulary (modern psychology, modern political framings, modern criticism).
- Excerpt field doesn't substantiate the claim.

**Phase to address:** Phase 2 (WIKI-01 ingest prompt, WIKI-03 reference wiki)
**Eval:** Random sample 50 wiki claims, manual verify each against cited excerpt. Target: 100% substantiated. This is a *manual* eval, not automated.

---

### Pitfall 2.4: Schema drift across books

**What goes wrong:**
*Whose Body?* wiki uses field `character.class_position: string`. Next book uses `character.social_status: string` for the same concept. The rendering layer breaks. Or worse: doesn't break, and two books have the same field name (`relations`) with different structures, silently producing different UI.

**Why it happens:**
Each ingest is a fresh LLM call. Without a pinned schema, the LLM re-invents field names. Especially when different books have different genre sub-specifics (country-house cozy vs noir vs procedural).

**How to avoid:**
1. **Pin the schema as a JSON Schema / TypeScript type, not prose**. Ingest validates against it before writing.
2. **Forbid ad-hoc fields** at the validator. If the LLM proposes a new field, it's rejected; schema changes go through a deliberate migration (version the schema, re-ingest prior books).
3. **Required-field minimum**: every book must produce the same required fields, even if some are empty. Optional-field explosion kills the renderer.

**Warning signs:**
- Multiple books, each with a slightly different shape.
- Rendering code has per-book special cases.
- New field appears without a corresponding schema-version bump.

**Phase to address:** Phase 2 (WIKI-02 schema), cross-cutting for Phase 3+ (multi-book library is deferred, but schema discipline starts now)
**Eval:** JSON Schema validator gates every wiki commit. CI fails on unknown fields.

---

### Pitfall 2.5: Ingest cost/latency bloat

**What goes wrong:**
Ingest makes too many passes (per-entity, per-chapter, per-relation) on a 60k-word book. Each pass reloads context. Codex subscription hits rate limits mid-run. Ingest takes 4 hours, fails halfway through, no resume. Partial wiki state is unusable.

**Why it happens:**
Tempting to design ingest as N independent LLM calls for simplicity. Without context caching / resumability, cost compounds. Codex April 2026 pricing shifted to token-based billing (confirmed in search), meaning long-context loads are expensive.

**How to avoid:**
1. **Measure first.** Before building a complex pipeline, do a naive end-to-end ingest of *Whose Body?* and record total tokens, total time, peak context size. That's the budget.
2. **Checkpoint after every stage.** Entity extraction → save to disk. Entity merge → save. Chapter-windowed fact extraction → save per chapter. Resume from any checkpoint.
3. **Prefer chapter-windowed passes over whole-book passes** when the task is local (entity extraction, dialogue attribution). Use whole-book only for merge/resolution.
4. **Keep the per-user query-time cost near zero**: the Codex ingest is a one-time offline cost. The live query agent should read from the small `index.md` + on-demand pages, not re-ingest.

**Warning signs:**
- A single Codex session consumes a large fraction of the daily message budget (see: Codex April 2 2026 token-based pricing change; Plus plans hit limits quickly at long context).
- Ingest on the next book (post-*Whose Body?*) takes dramatically longer than expected — signals quadratic scaling.
- No resume-from-checkpoint ability; failures force restart.

**Phase to address:** Phase 2 (WIKI-01 pipeline design)
**Eval:** Measure end-to-end: tokens-per-ingest, wall-time-per-ingest. Record baseline on *Whose Body?*. Alert if next ingest is > 2x baseline per word.

---

### Pitfall 2.6: Wiki hallucinations that become "facts"

**What goes wrong:**
A subtle extraction error at ingest time — say, the ingest misattributes a line of dialogue to the wrong character — goes into the wiki. Downstream every query that mentions that character inherits the error. Readers trust the AI, get wrong information, trust erodes. Karpathy's original wiki post and its critics both flag this: compressed information gets treated as source of truth.

**Why it happens:**
LLM output → wiki → LLM query. The errors compound. No one re-reads the text.

**How to avoid:**
1. **Lint step** (Karpathy's three ops: ingest, query, **lint**). Scheduled audit — sample N% of wiki claims, re-verify against source, flag mismatches.
2. **Link back to source in every UI surface**, not just in the wiki data. An entity card in the reading UI should be one click from the cited passage. If the reader spots an error, they can immediately see the original text and file a correction (feeds into ANNOT-05 community-edit loop).
3. **Treat the reference *Whose Body?* wiki as a human-maintained gold standard, not an ingest artifact.** Ship the human-audited version, not the raw ingest. Ingest is the draft; human review is the publish step.

**Warning signs:**
- Community reports errors in the shipped wiki.
- No link from sidebar claim back to source excerpt.
- No periodic lint job defined.

**Phase to address:** Phase 2 (WIKI-03 hand-verified reference, ANNOT-05 writeback loop)
**Eval:** Quarterly or per-release lint: random sample 50 claims, re-verify against text. Target accuracy: ≥ 95%.

---

## Section 3 — foliate-js Specific Pitfalls

### Pitfall 3.1: API not stable — version-bump breakage

**What goes wrong:**
foliate-js README states explicitly: "the library itself is not stable, and you should expect it to break and the API to change at any time. Use at your own risk." A future update breaks our render integration; no migration guide exists; we spend a sprint re-integrating.

**Why it happens:**
Single-maintainer project (johnfactotum) optimized for the Foliate-desktop-app use case. External library consumption is secondary. This is confirmed in the repo README and issue #27 thread.

**How to avoid:**
1. **Vendor it: pin to a specific commit as a git submodule (as the foliate-js README recommends).** Do not take HEAD. Upgrade is deliberate, not automatic.
2. **Thin wrapper**: our application never touches foliate-js APIs directly. A `ReaderAdapter` module is the only call-site. API breakage = fix one file.
3. **Own the primitives we care about**: understand exactly how Overlayer, CFI resolve, and selection events work — well enough to re-implement the subset we use against a different library (epub.js in the worst case, or a custom renderer) if foliate-js stops being viable.

**Warning signs:**
- `package.json` points to npm instead of a git submodule / pinned commit.
- Application code imports from `foliate-js/*` directly (not through the adapter).
- No documented understanding of which foliate-js entry points we depend on.

**Phase to address:** Phase 1 (READ-01 integration), cross-cutting
**Eval:** Adapter boundary enforced by lint — no file outside `src/reader/adapter/` may import `foliate-js`.

---

### Pitfall 3.2: iframe sandbox defeated by WebKit bug — CSP is the actual security

**What goes wrong:**
Developer assumes iframe `sandbox` attribute isolates the EPUB content from the app. Malicious EPUB's inline JavaScript escapes the sandbox (WebKit Bug 218086 — `allow-scripts` required, making sandbox permissive). Now an uploaded EPUB can read app DOM, steal IndexedDB data, etc.

**Why it happens:**
Reasonable assumption from web-security 101: "iframe sandbox = isolation." Actually false on Safari/WebKit; CSP is the real mitigation. Confirmed in foliate-js issue #64 (CSP inside iframe).

**How to avoid:**
1. **Apply CSP to iframe content**, not just to parent app. `Content-Security-Policy: script-src 'self'` inside the iframe blocks EPUB-embedded scripts.
2. **Pre-process uploaded EPUBs**: strip `<script>` tags and inline `on*=` handlers before rendering. Belt-and-braces.
3. **Local-first trust model**: user uploads their own EPUB. Bundled book (*Whose Body?*) is pre-audited. User-uploaded malicious EPUB risk is user's own data — documented in TOS, but still not great. Mitigate by not executing embedded scripts.

**Warning signs:**
- iframe has `allow-scripts` without a CSP.
- Uploaded EPUBs not pre-processed for script removal.
- Security review absent from Phase 1.

**Phase to address:** Phase 1 (READ-01 upload + render path)
**Eval:** Malicious-EPUB test fixture: an EPUB with inline script that attempts to `console.log(document.cookie)` of parent. Test verifies the script does not execute.

---

### Pitfall 3.3: Overlayer annotation density — render cliff

**What goes wrong:**
At 50 highlights on a page: fine. At 500 highlights (every entity mention marked across a dense chapter): render stutters, scroll jank, selection laggy, eventually crash on large chapters. The product is "mark every entity first mention inline" (ANNOT-04), which at scale could stack hundreds of overlays per page.

**Why it happens:**
Overlayer uses SVG/DOM rects positioned over text. Each highlight = DOM nodes + recompute on every layout. CSS Custom Highlight API would be better (foliate-js issue #21 discusses) but isn't universally supported. No published benchmark — this is a suspected cliff based on generic DOM-overlay experience.

**How to avoid:**
1. **Scope ANNOT-04 to "first mention only", not every mention.** For *Whose Body?* with ~50-100 entities, this is 50-100 marks over 11 chapters — fine.
2. **Viewport-windowed rendering**: only attach overlays for the currently-visible chapter / paragraph, not the whole book at once.
3. **Benchmark early** on a worst-case chapter (longest chapter of *Whose Body?*, all entity first-mentions overlaid). Measure FPS on scroll. If < 30 FPS, switch to Custom Highlight API or reduce mark density.
4. **Degrade gracefully**: if density exceeds a threshold, fall back to "hover entities" without inline marks.

**Warning signs:**
- Scroll FPS < 30 on annotated chapter.
- Overlayer count on one page > 100.
- No benchmark checked in.

**Phase to address:** Phase 2 (ANNOT-04)
**Eval:** Perf test on longest chapter of *Whose Body?* with full first-mention overlay. Require ≥ 60 FPS scroll on a 2020-era laptop.

---

### Pitfall 3.4: CFI persistence across re-uploads

**What goes wrong:**
User uploads `WhoseBody.epub` from Gutenberg, reads to 30%, closes browser. Next day, uploads `WhoseBody.epub` from Standard Ebooks (different file, same book). Reading position is lost. Or: we use file hash as book ID, and the same book from two sources is two books in the library. Bookmarks split across duplicates.

**Why it happens:**
CFI is structural — different EPUB packagings of the same book have different CFIs at the same logical text location (confirmed via EPUB CFI spec). If the book ID is file-hash-based, two packagings = two books.

**How to avoid:**
1. **Book identity by metadata, not file hash.** Use `dc:identifier` / ISBN / title+author as the key, with file hash as a sub-identifier for *edition*.
2. **CFI stays edition-scoped.** Reading position, bookmarks, inline annotations are keyed by (bookId, editionId). When editions differ, warn the user: "this is a different edition; we cannot restore your position exactly — would you like to seek to approximately the same chapter/paragraph?"
3. **Chapter+offset fallback** for cross-edition position restore: if CFI fails, fall back to `chapter N, paragraph P` — coarse but stable across EPUB packagings.

**Warning signs:**
- Book ID is a file hash.
- Re-uploading the shipped *Whose Body?* creates a second library entry.
- No edition-awareness in the data model.

**Phase to address:** Phase 1 (READ-05 persistence schema)
**Eval:** Manual test — upload *Whose Body?* from Gutenberg vs Standard Ebooks. Expect: one book, two editions, per-edition positions.

---

### Pitfall 3.5: Selection events — iframe boundary surprises

**What goes wrong:**
User drags a selection across a chapter boundary (often a new iframe in foliate-js's multi-iframe rendering). `window.getSelection()` returns nothing useful; our floating "Ask AI" button doesn't appear; feature silently broken at edge.

**Why it happens:**
foliate-js renders each spine item in its own iframe. Selection events come from the inner document, not the parent. Cross-iframe selection is not a valid web-platform operation.

**How to avoid:**
1. **Listen to selection events inside the iframe's document**, proxied through the foliate-js adapter layer (the library exposes selection detail). Our adapter forwards to the parent app.
2. **Accept that cross-spine-item selection is not supported**. Document this; do not try to "stitch" it. Long-form selections across chapter breaks are rare in practice.
3. **Test selection on first page of chapter**, last page of chapter, across-chapter explicitly.

**Warning signs:**
- Selection on chapter-boundary pages doesn't trigger the "Ask AI" floating button.
- App is listening on `window.getSelection` instead of the foliate-js selection event.

**Phase to address:** Phase 2 (AI-01)
**Eval:** Manual selection test at: mid-chapter, first page of chapter, last page of chapter, attempted cross-chapter.

---

## Section 4 — Reading UX Pitfalls

### Pitfall 4.1: Chrome font rendering vs Safari — "muddy" serifs

**What goes wrong:**
EB Garamond / Crimson Text looks *crisp* on Safari, *thick and muddy* on Chrome. Or vice versa. Readers on Chrome (majority) complain the typography feels off. Dev does QA on one browser, ships, loses credibility against the Apple Books benchmark.

**Why it happens:**
Chrome and Safari use different font-smoothing/antialiasing strategies. Safari defaults to subpixel antialiasing; Chrome defaults to grayscale. Without `-webkit-font-smoothing` directives, serif fonts render with different weights across browsers.

**How to avoid:**
1. **QA on Chrome, Safari, Firefox on both Mac and Windows before shipping.** Especially the sepia theme — dark brown on warm parchment has narrow contrast range; rendering differences amplify.
2. **Apply `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;`** to body text, *then* verify — sometimes antialiased makes serifs *thinner* which can be worse for certain fonts. Test both settings.
3. **Pick a font weight one step heavier** than you'd use in Safari only. Crimson Text at weight 500 often reads better cross-browser than 400.
4. **Self-host fonts**; Google Fonts serves different subsets / formats in different regions, introducing variance.

**Warning signs:**
- Side-by-side Chrome/Safari screenshot shows different stroke weight.
- Sepia theme looks "flat" or "muddy" on Chrome.
- No explicit `font-smoothing` directive in the theme CSS.

**Phase to address:** Phase 1 (READ-03 typography)
**Eval:** Visual QA matrix — 6 cells (Chrome/Safari/Firefox × Mac/Windows) × 3 themes. Pass = typography indistinguishable from Apple Books sepia reference in blind test.

---

### Pitfall 4.2: Hyphenation + justify, Chrome broken state

**What goes wrong:**
`text-align: justify; hyphens: auto;` looks beautiful on Safari, produces **huge word-gaps on Chrome** (hyphens silently don't work). Reader sees ugly rivers of whitespace. Or worse: on Edge, hyphens stopped working post-Blink switch (2020).

**Why it happens:**
Confirmed in search: `hyphens: auto` works on Safari, not reliably on Chrome, doesn't work on Edge. Justify without hyphenation is an objectively bad typographic state.

**How to avoid:**
1. **Default to left-aligned (`text-align: left`)** — this is what Apple Books does in sepia mode by default, actually, and avoids the entire problem.
2. Offer justify as an *advanced setting*, with a warning about cross-browser variance.
3. If justify is on and hyphens are off (either by choice or browser limitation), use a smaller max line-length to keep word-gaps sane.
4. Consider a JS-based hyphenation library (Hyphenopoly) as a cross-browser fallback — adds weight but restores typographic control.

**Warning signs:**
- Default CSS has `text-align: justify`.
- Chrome renders with visible word-gap rivers.
- No cross-browser test.

**Phase to address:** Phase 1 (READ-03, READ-04 typography settings)
**Eval:** Render a worst-case paragraph (many long words, narrow column) on Chrome. Max word-gap visually comparable to non-justified case.

---

### Pitfall 4.3: Sepia looks "muddy" not "warm"

**What goes wrong:**
Sepia is a specific color relationship: a warm-cream background (`#faf6ed` per the doc) with a dark, warm-tinted ink. Get the ink wrong — pure black, or blue-black — and the effect looks like a stain, not a page. Apple Books benchmark is unforgiving here.

**Why it happens:**
Web designers default to `#000` or `#1a1a1a` for text. On a warm-cream background, pure black reads as "page with a print-through stain" — cold and wrong.

**How to avoid:**
1. **Ink is also warm-tinted.** Product doc specifies `#3a3020` — a dark umber. Keep this.
2. **Contrast check with real devices, not sRGB calibration**: the warm-cream + warm-brown combo can dip below WCAG AA at certain backlight temperatures. Measure with an actual device in actual room light; ≥ 7:1 contrast.
3. **Never use gray for secondary text in sepia** — use a lighter shade of the same warm brown. Gray kills the warmth.
4. **Accent colors** (links, highlights, entity cards): amber / caramel (`#8b5a2b` range), never blue.

**Warning signs:**
- Default text color anywhere in the reader is `#000` or `#111`.
- Gray text in secondary UI against sepia background.
- Side-by-side with Apple Books sepia looks noticeably colder.

**Phase to address:** Phase 1 (READ-03, READ-04)
**Eval:** Blind test — 5 readers asked "which feels like a real book?" across 3 themes (ours, Apple Books sepia, Kindle sepia). Target: tie or better on ours.

---

### Pitfall 4.4: Sidebar steals reading focus

**What goes wrong:**
Sidebar with entity cards, counters, icons, badges — visible during reading — becomes a parallel attractor. Reader's eye flits to sidebar instead of staying in text. Reading experience degrades below a plain e-reader.

**Why it happens:**
Annotation density competes with text for attention. The more informative the sidebar, the more it distracts. This is the Kindle-X-Ray-vs-Apple-Books tension: X-Ray is useful but intrusive.

**How to avoid:**
1. **Default sidebar state: collapsed.** Sidebar is pull-up on demand, not always-visible.
2. **When expanded, the sidebar does not animate, count-tick, or update visibly as the reader scrolls.** Changes land silently. No notifications, no "new entity!" badges.
3. **Typography discipline in sidebar**: same font as body text, one size smaller. No emoji, no badges, no heavy iconography. Cards are prose-shaped.
4. **Design principle from product doc is load-bearing**: "Reading First. The text is the hero." Enforce by making the sidebar visually secondary.

**Warning signs:**
- Sidebar is default-visible.
- Sidebar has animations, counters ticking, notifications.
- Sidebar typography is sans-serif while body is serif (screams "UI" not "marginalia").

**Phase to address:** Phase 2 (ANNOT-01, ANNOT-02)
**Eval:** User-session eye-tracking or just self-report — reader completes chapter with sidebar visible vs collapsed; does retention / subjective immersion differ?

---

### Pitfall 4.5: Inline annotations make text unreadable

**What goes wrong:**
Every entity first-mention gets a colored underline, icon, tooltip trigger. A paragraph with 5 entities introduced has 5 decorations. Reader's eye is yanked around. The "first mention" mark is supposed to be subtle; it becomes loud.

**Why it happens:**
Designers default to visible affordances. What works for "highlight this one link" doesn't work for "subtly mark every first mention of every entity in the book."

**How to avoid:**
1. **Marks are low-contrast by default.** Dotted underline in a shade 1 step darker than body text. Not colored. Not iconed.
2. **Affordance discovery is elsewhere**: first-time tutorial shows the user "these dotted words are entity first-mentions — hover or tap."
3. **User-toggleable**: a "reading mode" toggle kills inline marks and shows only the sidebar. Default to inline marks OFF for the first read-through; user can enable.

**Warning signs:**
- Colored underlines on entity marks.
- Icons inline with body text.
- Tooltips that appear on hover without explicit click (interrupts flow).

**Phase to address:** Phase 2 (ANNOT-04)
**Eval:** Blind read test — 2 readers read chapter 1, one with marks on, one without. Subjective comprehension / enjoyment should not differ significantly.

---

## Section 5 — Mystery Genre Product Pitfalls

### Pitfall 5.1: *Whose Body?* specifics — surprises in the first book

**What goes wrong:**
*Whose Body?* (1923, Sayers) has product-specific gotchas:
- **Offensive dialogue**: casual anti-Semitism around the Levy character (confirmed in critical reviews). If the AI surfaces character descriptions, it may quote or paraphrase offensively. If the wiki records "Sir Reuben Levy — Jewish financier" in a summary card that the reader sees without the surrounding textual critique/ambiguity, we propagate the book's ugliness without context.
- **Cultural references**: Wimsey drops Latin, French, and literary allusions constantly. Users will ask the AI for translation/context; the paraphrase tool is on the hook (see Pitfall 1.6).
- **Medical reveal**: the mystery hinges on a forensic detail that modern readers may intuit immediately from a single phrase. A casual AI paraphrase of that phrase is a total plot spoiler.
- **Narrative voice**: free indirect discourse (we're inside Wimsey's head, then suddenly not). The ingest needs to attribute observations correctly; easy to mis-attribute to narrator vs Wimsey.

**Why it happens:**
Ingest LLM treats the text as neutral source. Content that needs editorial framing (period racism) gets flattened. Content that needs vagueness preserved (the medical detail) gets disambiguated.

**How to avoid:**
1. **Content-advisory layer**: for period-specific offensive content, the wiki records it *and* flags it. Sidebar cards for affected characters include the "period-context" framing; the AI's answers are constrained to factual description, not quoted slur.
2. **Designated "non-paraphrasable" spans**: the hand-audit of *Whose Body?* identifies the 3-5 specific phrases that resolve the mystery if paraphrased. These are marked; paraphrase tool refuses them.
3. **Narrator attribution in ingest schema**: each fact has `source_voice: 'narrator' | 'wimsey' | 'bunter' | ...`. A claim in Wimsey's internal monologue is *not* a claim about the world.

**Warning signs:**
- Character card for Levy contains uncontextualized period descriptors.
- Paraphrase tool offers a modern medical term for the key forensic phrase.
- Wiki claim missing `source_voice` field.

**Phase to address:** Phase 2 (WIKI-03 hand-audit, AI-01 paraphrase, ANNOT-02 card content)
**Eval:** Manual audit of *Whose Body?* wiki — all period-sensitive content framed; all plot-load-bearing phrases marked non-paraphrasable.

---

### Pitfall 5.2: User uploads a translated edition

**What goes wrong:**
Scope explicitly says "English-only, never bundle translations" — but nothing stops a user from uploading the Chinese or French translation of *Whose Body?* The ingest pipeline runs on the translated text. The AI answers in whatever language; the wiki is in the translation's language; the pre-shipped *Whose Body?* wiki doesn't match. If the user asks a question, the English reference wiki and their text don't align.

**Why it happens:**
MVP assumes one language. No locale routing, no translation detection.

**How to avoid:**
1. **Detect language on upload** (simple heuristic — character distribution or LLM classify). If non-English, either: (a) refuse with a clear message about scope, or (b) proceed with a caveat that the shipped reference wiki won't apply and a fresh ingest is needed.
2. **Book identity includes language tag** (`whose-body/en` vs `whose-body/zh`). Wiki lookup is (bookId, language) keyed.
3. **Document explicitly in the TOS / product**: user-uploaded translations are user's own content; no pre-built wiki is guaranteed.

**Warning signs:**
- No language detection on upload.
- Shipped wiki auto-applies to any book with matching title.
- User uploads `whose-body-zh.epub`, sees English wiki overlaid, gets confused.

**Phase to address:** Phase 1 (READ-01 upload path), Phase 2 (WIKI lookup keying)
**Eval:** Upload `whose-body-fr.epub` test fixture; expected: detected as FR, no English wiki auto-applied, clear UX.

---

### Pitfall 5.3: Non-English-reader audience mismatch

**What goes wrong:**
Original product doc (Section 2) names "non-native English readers" as a target audience — "Vocabulary & cultural help: Inline translation, idiom explanation, contextual notes." Current scope removes that audience's primary features (no translation bundling, no inline translation feature). We still have non-English-reading users trying to use the product for language-learning purposes, and our spoiler-safety guardrails may break their workflow (e.g., they ask the AI to translate a sentence and the AI refuses as a "spoiler probe").

**Why it happens:**
Scope reduction dropped Phase 3 features that served this audience; audience wasn't explicitly removed from product positioning.

**How to avoid:**
1. **Reconcile positioning**: Phases 1–2 serve the "mystery reader" use case, not the "ESL language learner" use case. Update product doc / landing to say so.
2. **Selection-based paraphrase (AI-01) must support "explain in simpler English"** as a first-class mode — partially serves the ESL audience without committing to translation.
3. **Defer translation as a Phase-3+ feature explicitly** — document it as a known gap, with a clear bridge (selection-level AI help) for now.

**Warning signs:**
- Product doc still lists non-English readers as a primary target in current-scope section.
- ESL user tries to use the product, gets refused by spoiler guard on a straightforward translation request.

**Phase to address:** Phase 1 or Phase 2 planning (scope / positioning), not a feature
**Eval:** Review product doc; confirm non-English-reader audience is deferred-not-promised in current phases.

---

## Section 6 — Open-Source Positioning Pitfalls

### Pitfall 6.1: Wiki content license vs code license

**What goes wrong:**
Code is MIT (clear). But what license is the *wiki* under? `whose-body.md` is a derivative work of public-domain Sayers text plus original annotation prose written by the AI and hand-audited by us. If we don't license the wiki explicitly, community contributors to the wiki (ANNOT-05 writeback PR loop) are in ambiguous territory — their PR could be claimed under their copyright, or we could be accused of relicensing their contributions.

**Why it happens:**
MIT on the repo doesn't automatically cover non-code artifacts (text, data). GitHub's default is "all rights reserved" for non-licensed artifacts.

**How to avoid:**
1. **Explicit wiki license, at the wiki directory level.** `wiki/LICENSE` = CC0 is the cleanest (public-domain dedication, no attribution friction for future re-use including VN compilation in Phase 5). CC-BY-4.0 is the next cleanest (requires attribution but allows commercial and derivative work).
2. **Contribute-back friction**: community PRs to the wiki should include an explicit statement that the contributor accepts the chosen license. GitHub CLA or simple DCO sign-off in commits.
3. **Distinguish three artifact types**:
   - Code → MIT (confirmed).
   - Wiki prose (annotations we write) → CC0 or CC-BY.
   - Source text (Sayers *Whose Body?* EPUB) → already public-domain; we re-distribute with Gutenberg attribution.
4. **Ship a `LICENSES/` directory** with one file per artifact category.

**Warning signs:**
- No `wiki/LICENSE` file.
- README claims "MIT" without clarifying what's MIT-covered.
- First community PR lands with no sign-off; unclear licensing downstream.

**Phase to address:** Phase 1 (initial repo setup), cross-cutting
**Eval:** License audit — every artifact directory has a LICENSE file; README links to each.

---

### Pitfall 6.2: Public-domain claims without verification

**What goes wrong:**
Product doc asserts *Whose Body?* is PD in US and China. True. But the shipped EPUB file specifically — where does it come from? Project Gutenberg #58820 (per doc). Is that EPUB itself covered by PD, or does Gutenberg's license terms attach? Distributing a Gutenberg-derived EPUB requires stripping the Gutenberg license header or complying with their specific redistribution terms. Future books: same audit needed, per book.

**Why it happens:**
PD status of the *work* ≠ PD status of the *distributed file*. Gutenberg's license header is load-bearing. Standard Ebooks is CC0-dedicated; Gutenberg is more restrictive on the "Project Gutenberg" trademark.

**How to avoid:**
1. **Per-shipped-book provenance file**: `books/whose-body/PROVENANCE.md` documents source URL, source license terms, date fetched, any modifications, attribution requirements.
2. **Gutenberg-specific compliance**: either strip the Gutenberg license header (allowed if the book is also available elsewhere as raw PD text, which most are) or retain the header and comply with the Project Gutenberg trademark terms (don't use "Project Gutenberg" in the UI).
3. **Prefer Standard Ebooks when available**: CC0 with no trademark issues. Check if *Whose Body?* is on Standard Ebooks.
4. **Audit template** for future books: PD in US? PD in CN? Source license? Trademark concerns?

**Warning signs:**
- No `PROVENANCE.md` for shipped books.
- Gutenberg license header stripped without noting where the raw text came from.
- "Project Gutenberg" branding used in product UI without permission.

**Phase to address:** Phase 1 (READ-06 bundled book shipping)
**Eval:** Legal-verification checklist signed off per shipped book.

---

### Pitfall 6.3: AGPL contagion in transitive deps

**What goes wrong:**
We ruled out Readest (AGPL). But a library we use — maybe one pulled in by a Markdown parser, a PDF tool, a file-type detector — has an AGPL transitive dependency. Our MIT product can no longer be distributed under MIT without compliance. Documented real-world example: browser-use is MIT but transitively pulls in PyMuPDF (AGPL) via markdown-pdf.

**Why it happens:**
`npm install` doesn't flag license incompatibilities. The dependency tree changes with every upgrade. AGPL dependencies can be introduced by a minor version bump of an indirect dep.

**How to avoid:**
1. **License scanner in CI**: tools like `license-checker` (npm) or Socket / Black Duck / Snyk. Fail the build if any dep or transitive dep is AGPL/GPL (or flag for review).
2. **Allowlist approach**: define the permitted licenses (MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, CC0, Unlicense, MPL-2.0 maybe). Anything else blocks.
3. **Audit at lock-file change**: when `package-lock.json` or `pnpm-lock.yaml` changes, regenerate the license tree and diff.
4. **Document the allowlist** prominently so contributors know which new deps are fine.

**Warning signs:**
- No license scanner in CI.
- `package-lock.json` has changed without license re-audit.
- Any dep with "GPL" or "AGPL" in its license field.

**Phase to address:** Phase 1 (CI setup), cross-cutting
**Eval:** CI job `license-check` passes on every PR. Baseline license tree checked in.

---

## Section 7 — Codex-for-Ingest Pitfalls

### Pitfall 7.1: Codex subscription limits hit mid-ingest

**What goes wrong:**
Confirmed from search: Codex pricing changed April 2 2026 to token-based billing, with tiered limits (Plus: 1,200–7,000 local messages / 5 hours for GPT-5.4-mini; GPT-5.3-Codex: 600–3,000 local + 200–1,200 cloud tasks / 5 hours). A naive whole-book ingest pipeline hits these limits mid-run. Partial wiki state is unusable.

**Why it happens:**
Subscription limits are throttle-based, not total-budget. If an ingest takes 3 hours and exceeds the 5-hour window's message budget, it stalls. Long-context loads consume budget aggressively.

**How to avoid:**
1. **Stage ingest as checkpoint-resumable** (see Pitfall 2.5). Each stage writes to disk; any stage can be re-run independently.
2. **Stage throttling**: measure tokens-per-stage for *Whose Body?*, size each stage to fit well under one 5-hour limit window.
3. **Fallback to API**: have a configuration knob that switches ingest from Codex subscription to OpenAI API (paid per-token) for emergencies. The extra cost on one book is small; blocking on subscription limits is expensive.
4. **Rate-limit awareness in pipeline**: handle 429 responses with backoff; persist state on failure; surface clear progress ("2 of 5 stages done, resumable").

**Warning signs:**
- Ingest takes > 1 hour wall time without intermediate checkpoints.
- First rate-limit failure kills all progress.
- No API fallback path.

**Phase to address:** Phase 2 (WIKI-01 pipeline design)
**Eval:** Deliberate rate-limit simulation — kill the pipeline mid-run, verify resume from checkpoint works, total re-run cost < 20% of initial run cost.

---

### Pitfall 7.2: Codex / Claude hybrid — model drift between ingest and query

**What goes wrong:**
Ingest uses Codex (OpenAI model). Query uses Claude (Anthropic model). The wiki gets written in a style/structure that Codex "expects." Claude reads it at query time but interprets structure slightly differently — e.g., Claude over-cites or under-cites, Claude interprets progressive-disclosure section headers differently, Claude is more eager to infer beyond the text. Result: spoiler-safety eval passes on Claude but the wiki was validated in Codex's internal reasoning.

**Why it happens:**
Different models have different structural priors. What reads as "don't mention section X" in a prompt for one model isn't enforced the same way in another.

**How to avoid:**
1. **The wiki is a plain artifact**, not a model-specific prompt. Pretend no model is reading it. Schema is validated, not prompted.
2. **Query-side projection is mechanical**, not prompted. Don't ask the query model "only use chapter ≤ N content"; instead, pre-filter the wiki to chapter ≤ N content *before* handing it to the model. The model cannot see what isn't there.
3. **Eval runs on the actual query stack** (Claude, with its actual projection logic). Not on Codex. Not on "the ingest model's view of its own output."
4. **Lock model choices in an ADR**: if Claude is the query model, Claude is eval'd. If we swap, re-eval.

**Warning signs:**
- Wiki content uses model-specific phrasing (e.g., "<|im_start|>" markers, tool-call formats).
- Query-time prompt has spoiler-safety instructions ("do not reveal future chapters") instead of projection-by-filtering.
- Eval uses a different model than production.

**Phase to address:** Phase 2 (architecture decision, EVAL-01)
**Eval:** Run EVAL-01 on the production query stack, exactly as deployed.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Use npm `foliate-js` instead of git submodule | One-line install | Silent breakage on upgrade; no pin | Never for shipping; fine for local experiments |
| Prompt-based spoiler guard ("don't mention future chapters") instead of projection | Easier to implement | Will leak; no eval will catch every case | Never — projection is the architecture |
| Whole-book ingest in one Codex call | Simplest pipeline | Rate-limit fails, no resumability | Never for production; fine to measure baseline |
| File-hash book ID | Trivial implementation | Re-upload creates duplicate | Never — use metadata + edition hash |
| No license scanner in CI | Fewer CI jobs | AGPL sneaks in; contamination | Never — this is cheap and critical |
| Ingest LLM's output = shipped wiki | Skip human audit | Anachronistic claims, wrong chapter timestamps become canon | Never for the reference *Whose Body?* wiki; acceptable draft state for user-ingested books |
| Inline `text-align: justify` without hyphenation testing | Looks like Apple Books in Safari | Ugly rivers in Chrome | Never default-on; advanced setting |
| Sidebar always-visible by default | "Shows off" the feature | Steals reading focus | Never — default collapsed |
| Single-field `revealed_in_chapter` (no first-mentioned vs resolved) | Simpler schema | Conflates mention with reveal → spoiler | Never — two fields required |
| Ship without golden entity list for *Whose Body?* | Faster to ship | Consolidation errors invisible | Never — golden list is 15 min of work |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| foliate-js | Pin to npm latest | Pin to specific commit as git submodule; thin adapter wrapper |
| foliate-js selection events | Listen on `window.getSelection()` in parent | Listen via foliate-js's emitted selection-detail; proxy through adapter |
| foliate-js Overlayer | Apply to whole book at once | Viewport/chapter-windowed; benchmark density |
| foliate-js iframe sandbox | Rely on `sandbox` attribute | Apply CSP inside iframe; pre-strip `<script>` from EPUB |
| EPUB CFI | Persist position as CFI only | Persist (CFI, chapter, paragraph) triple; fall back on CFI mismatch |
| Codex subscription | Whole-book ingest, no retry | Stage + checkpoint + API fallback path |
| Claude API (query) | Prompt-only spoiler guard | Projection by pre-filtering wiki; prompt is secondary defense |
| IndexedDB / Dexie | Key books by file hash | Key by (work identifier, edition, language) |
| Google Fonts | CDN load | Self-host (region-agnostic rendering; offline-first) |
| Markdown wiki | Treat as prompt input | Treat as structured data; validate schema; don't assume LLM writes it consistently |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Overlayer density | Scroll stutter, laggy selection | First-mention only, viewport-windowed | > 100 overlays on one rendered page |
| Full-wiki hand-off to query agent | Slow query, token cost blows up | Project to current-chapter subset | Wiki > ~20 pages of markdown |
| Whole-book ingest in one Codex call | Rate-limit, no resume, takes hours | Chapter-windowed + checkpoints | Book > ~40k words OR ingest > 30 min |
| IndexedDB single-transaction wiki writes | UI jank on ingest completion | Chunked writes, main-thread-yielding | Wiki > ~1000 entities |
| Re-render Case Notes sidebar on every scroll event | Scroll FPS tanks | Throttle + only recompute on chapter boundary | ~8 entities + fast scrolling |
| Loading all wiki entity pages eagerly | Initial load slow | Load `index.md` eagerly; entity pages on-demand | Wiki > ~50 entities |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| iframe sandbox without CSP | Malicious EPUB executes script, reads IndexedDB | Apply CSP inside iframe; pre-strip `<script>` |
| Eval LLM output as JS | RCE from crafted ingest | Schema-validate; parse as JSON only; never `eval` |
| User's API key stored in IndexedDB unencrypted | Other site extensions / XSS → key theft | Ask each session or use short-lived token; at minimum wrap in non-exportable storage |
| Uploaded EPUB metadata rendered as HTML | Stored-XSS via EPUB metadata | Sanitize all metadata strings before render |
| Book id collision → one user's annotations visible for another's book | (Single-user local app — low risk) | Key annotations by (bookId, editionId); no cross-book leakage |
| CORS on bundled book fetch wide-open | Ability to hotlink | For MVP: no concern; Phase 3+ if multi-device |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Sidebar default-visible | Steals reading focus | Default collapsed; pull on demand |
| Dense inline entity marks | Text feels cluttered | First-mention only, low-contrast dotted underline |
| Pure-black text on sepia | "Stained" not "warm" | Warm dark-brown ink (`#3a3020`) |
| Justified text without hyphenation | Ugly word-gap rivers on Chrome | Default left-align; hyphens-aware justify as advanced |
| "Jump to first appearance" for future entities shown | Spoiler | Data-layer projection; entities not yet seen don't exist in UI |
| Refusal text differs for spoiler vs non-spoiler | Leaks via refusal asymmetry | Identical refusal text for all role-revealing questions |
| "Ask AI" floating button appears on every select | Interrupts flow | Require small delay + deliberate gesture; dismissable |
| Progress bar flags final-chapter reveal window | Structural plot foreshadowing | Minimal progress UI; consistent AI behavior across book |
| Period-offensive content surfaced as card prose | Uncontextualized racism / anti-Semitism in UI | Editorial framing on affected cards; factual description only in AI answers |

---

## "Looks Done But Isn't" Checklist

- [ ] **Spoiler eval**: passes on the easy "who is the murderer?" probe — **but**: did we also test emphasis, negative-space, metadata, red-herring, topic-selection, paraphrase, and citation leaks? 8 failure modes, 20 probes each ideally.
- [ ] **Entity consolidation**: sidebar has the right characters — **but**: did we compare against a hand-authored golden list? Hidden split clusters are invisible in the UI.
- [ ] **Progressive disclosure**: wiki has the right schema — **but**: does *every* derived metric (counts, ordering, card-size) also respect the cursor? Check DOM at chapter K for entities with `first_chapter > K`.
- [ ] **CFI persistence**: reading position is saved — **but**: does re-upload of the same book restore it? Does re-upload of a different edition degrade gracefully?
- [ ] **Typography**: looks great on Safari — **but**: did we check Chrome, Firefox, Mac, Windows? Sepia comparison to Apple Books?
- [ ] **License**: repo says MIT — **but**: is the wiki licensed? Are bundled books provenance-documented? Is CI scanning transitive deps?
- [ ] **Ingest pipeline**: *Whose Body?* wiki was generated — **but**: was it hand-audited? Were anachronistic claims stripped? Is every claim grounded to an excerpt?
- [ ] **Ingest resumability**: it worked once — **but**: kill it mid-run; does it resume from checkpoint?
- [ ] **foliate-js integration**: it renders — **but**: are we pinned to a commit? Is it behind an adapter? Did we test Overlayer density?
- [ ] **iframe security**: EPUB renders — **but**: can a malicious EPUB exfiltrate IndexedDB? (Test fixture!)
- [ ] **Language handling**: English books work — **but**: does uploading a translated edition degrade gracefully?
- [ ] **Content advisories**: the product ships — **but**: are period-offensive characters framed editorially, or just surfaced as cards?

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Spoiler leaked in shipped wiki | HIGH (trust) | Patch release immediately; post-mortem; augment eval set with the missed probe; re-run eval on every book |
| Entity consolidation wrong (e.g., "Lord Peter" ≠ "Wimsey") | MEDIUM | Fix merge in wiki; re-render sidebar; update golden list; add test case |
| Chapter-reveal timestamp wrong | HIGH (direct spoiler) | Patch wiki; re-deploy; add automated check (chapter_field matches first-excerpt chapter) |
| foliate-js upgrade broke rendering | LOW | Roll back submodule commit; don't upgrade blindly |
| AGPL transitive dep discovered | MEDIUM | Remove dep, find permissive replacement; if shipped, disclose + patch release |
| Codex rate-limit killed ingest | LOW (if checkpointed) | Resume from last checkpoint; if stuck, fall back to API mode |
| Ingest hallucinated facts in shipped wiki | MEDIUM | Lint sweep; hand-audit affected book; community-edit PR loop (ANNOT-05) for user-caught errors |
| Gutenberg license header issue | LOW | Replace bundled book with Standard Ebooks edition or raw PD source |
| Sepia rendering "muddy" on Chrome | LOW | Apply `-webkit-font-smoothing`; bump weight; cross-browser QA pass |
| Overlayer perf cliff hit | MEDIUM | Reduce density to first-mention-only; viewport-window; worst case: Custom Highlight API migration |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1.1 Emphasis leak | Phase 2 (AI-03) | Answer-length variance < 2x; banned-phrase lint; importance-guess probe |
| 1.2 Negative-space leak | Phase 2 (AI-03, EVAL-01) | Identical-refusal probe subset |
| 1.3 Metadata leak | Phase 2 (ANNOT-01/02) | Per-chapter-cursor snapshot of sidebar; DOM grep test |
| 1.4 Red-herring confirmation | Phase 2 (WIKI-02, AI-03) | Red-herring probe subset; "is X a clue?" refusal rate |
| 1.5 Topic-selection foreshadowing | Phase 2 (AI-01, AI-03) | Citation-grounding enforced; unattributable claim audit |
| 1.6 Paraphrase leak | Phase 2 (AI-01) | Paraphrase leakage probes on deliberately-vague spans |
| 1.7 Citation-by-position leak | Phase 2 (ANNOT-01) | DOM grep: future-entity names must not appear |
| 1.8 Progress-bar leak | Phase 1 (READ-02) + Phase 2 (guardrail constancy) | Refusal-rate flat across chapters |
| 2.1 Entity consolidation | Phase 2 (WIKI-01) | Golden entity list match |
| 2.2 Chapter-reveal timestamp | Phase 2 (WIKI-01) | chapter_field == excerpt's chapter for all rows |
| 2.3 Anachronistic inference | Phase 2 (WIKI-01, WIKI-03) | Manual-audit 50 random claims → cited excerpt substantiates |
| 2.4 Schema drift | Phase 2 (WIKI-02) | JSON Schema validator in CI |
| 2.5 Ingest cost bloat | Phase 2 (WIKI-01) | Tokens-per-ingest baseline; > 2x alerts |
| 2.6 Wiki hallucination propagation | Phase 2 (WIKI-03, ANNOT-05) | Periodic lint sweep; community-edit loop working |
| 3.1 foliate-js version breakage | Phase 1 (READ-01) | Adapter-import lint; pinned submodule |
| 3.2 iframe sandbox defeated | Phase 1 (READ-01) | Malicious-EPUB test fixture |
| 3.3 Overlayer density | Phase 2 (ANNOT-04) | Scroll-FPS ≥ 60 on worst-case chapter |
| 3.4 CFI persistence | Phase 1 (READ-05) | Re-upload test across editions |
| 3.5 Selection events | Phase 2 (AI-01) | Manual test across chapter boundaries |
| 4.1 Chrome/Safari font rendering | Phase 1 (READ-03) | 6-cell QA matrix, blind test vs Apple Books |
| 4.2 Hyphenation/justify | Phase 1 (READ-03, READ-04) | Chrome worst-case paragraph visual test |
| 4.3 Muddy sepia | Phase 1 (READ-03, READ-04) | Side-by-side vs Apple Books sepia |
| 4.4 Sidebar steals focus | Phase 2 (ANNOT-01/02) | Default-collapsed; static cards |
| 4.5 Inline annotation noise | Phase 2 (ANNOT-04) | Blind read test with marks on/off |
| 5.1 *Whose Body?* specifics | Phase 2 (WIKI-03) | Hand-audit; non-paraphrasable spans flagged |
| 5.2 Translated-edition upload | Phase 1 (READ-01) + Phase 2 (wiki key) | Language-detection fixture |
| 5.3 Non-English audience mismatch | Phase 1/2 (scope/positioning) | Product-doc reconciliation |
| 6.1 Wiki license | Phase 1 (repo setup) | `wiki/LICENSE` exists; CLA / DCO documented |
| 6.2 PD verification theater | Phase 1 (READ-06) | PROVENANCE.md per shipped book |
| 6.3 AGPL transitive dep | Phase 1 (CI setup) | `license-check` CI passing |
| 7.1 Codex rate limit mid-ingest | Phase 2 (WIKI-01) | Kill-and-resume test passes |
| 7.2 Ingest-vs-query model drift | Phase 2 (EVAL-01) | Eval runs on production query stack |

---

## Sources

### foliate-js
- [foliate-js — GitHub](https://github.com/johnfactotum/foliate-js) — API stability warning, git-submodule recommendation
- [foliate-js README](https://github.com/johnfactotum/foliate-js/blob/main/README.md) — Overlayer interface, CFI handling
- [foliate-js Issue #21 — CSS Custom Highlight API](https://github.com/johnfactotum/foliate-js/issues/21) — Overlayer perf context
- [foliate-js Issue #64 — CSP inside iframe](https://github.com/johnfactotum/foliate-js/issues/64) — WebKit Bug 218086 confirmation
- [foliate-js Issue #27 — TypeScript](https://github.com/johnfactotum/foliate-js/issues/27) — API stability discussion
- [JavaScript Rendering Engine (Foliate-JS) — DeepWiki](https://deepwiki.com/Anxcye/anx-reader/3.3-javascript-rendering-engine-(foliate-js)) — CFI-preservation strategies, selection-event capture

### Karpathy LLM Wiki pattern
- [Karpathy LLM Wiki gist](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) — original specification
- [Andrej Karpathy's LLM Wiki is a Bad Idea — Medium](https://medium.com/data-science-in-your-pocket/andrej-karpathys-llm-wiki-is-a-bad-idea-8c7e8953c618) — critique: hallucination bake-in, traceability loss
- [Beyond RAG: How Karpathy's LLM Wiki Pattern Builds Knowledge — Level Up Coding](https://levelup.gitconnected.com/beyond-rag-how-andrej-karpathys-llm-wiki-pattern-builds-knowledge-that-actually-compounds-31a08528665e) — compounding-complexity and compression loss
- [Karpathy's Pattern for an LLM Wiki in Production — Aaron Fulkerson](https://aaronfulkerson.com/2026/04/12/karpathys-pattern-for-an-llm-wiki-in-production/) — production lint-step guidance
- [LLM Wiki v2 — rohitg00 gist](https://gist.github.com/rohitg00/2067ab416f7bbe447c1977edaaa681e2) — lessons from agentmemory extensions

### Spoiler-safety / information-leakage evaluation
- [Breach By A Thousand Leaks: Unsafe Information Leakage in 'Safe' AI Responses — OpenReview](https://openreview.net/forum?id=8Rov0fjpOL) — question-decomposition attacks, impermissible-info leakage
- [Towards mitigating information leakage when evaluating safety monitors — arXiv:2509.21344](https://arxiv.org/abs/2509.21344) — elicitation/reasoning leakage taxonomy; content filtering and score filtering mitigations
- [Unsafe Information Leakage in 'Safe' AI Responses — arXiv:2407.02551](https://arxiv.org/html/2407.02551v1) — impermissible info in safe-looking outputs

### Coreference / entity consolidation
- [CorefInst: Leveraging LLMs for Multilingual Coreference Resolution — arXiv:2509.17505](https://arxiv.org/html/2509.17505v1) — LLM coreference limits
- [Synergetic Event Understanding — arXiv:2406.02148](https://arxiv.org/html/2406.02148v1) — cross-document coreference, cluster splitting
- [Findings of the Fourth Shared Task on Multilingual Coreference Resolution — arXiv:2509.17796](https://arxiv.org/html/2509.17796v1) — LLMs still behind traditional systems on coreference

### EPUB CFI
- [EPUB Canonical Fragment Identifiers 1.1 — IDPF](https://idpf.org/epub/linking/cfi/) — canonical spec
- [Some thoughts about CFIs — readium-cfi-js wiki](https://github.com/readium/readium-cfi-js/wiki/Some-thoughts-about-CFIs) — implementations commonly wrong
- [Navigating EPUB CFIs — Matt Garrish](http://matt.garrish.ca/2013/03/navigating-cfis-part-1/) — path structure, robustness via IDs

### Typography / rendering
- [Managing hyphenation with CSS — OpenWeb](https://openweb.eu.org/articles/managing-hyphenation-with-css) — browser support matrix
- [All you need to know about hyphenation in CSS — Clagnut](https://clagnut.com/blog/2395/) — Chrome limitations, Edge regression post-Blink
- [Better Font Smoothing in Chrome & Safari — Mobomo](https://www.mobomo.com/2014/05/better-font-smoothing-in-chrome-on-mac-os-x/) — `-webkit-font-smoothing` tradeoffs
- [EB Garamond on Adobe Fonts](https://fonts.adobe.com/fonts/eb-garamond)
- [Normalize font rendering on Safari — GitHub normalize.css#716](https://github.com/necolas/normalize.css/issues/716) — cross-browser serif rendering

### Licensing / open-source
- [PyMuPDF AGPL transitive dep issue — browser-use#2610](https://github.com/browser-use/browser-use/issues/2610) — real-world AGPL contagion
- [Open-Source License Compliance for Developers 2026 — AppSecSanta](https://appsecsanta.com/sca-tools/open-source-license-compliance)
- [Open Source License Compliance & Dependencies — Black Duck](https://www.blackduck.com/blog/open-source-license-compliance-dependencies.html) — AGPL network-trigger rule
- [Commons:Licensing — Wikimedia](https://commons.wikimedia.org/wiki/Commons:Licensing) — CC0 vs CC-BY-SA for community-contributed text
- [CC0 — Creative Commons](https://wiki.creativecommons.org/wiki/CC0) — public-domain dedication specifics
- [Volunteers' FAQ — Project Gutenberg](https://www.gutenberg.org/help/volunteers_faq.html) — text-quality and clearance process

### Codex / OpenAI subscription
- [Codex rate card — OpenAI Help Center](https://help.openai.com/en/articles/20001106-codex-rate-card)
- [Using Codex with your ChatGPT plan — OpenAI Help Center](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)
- [OpenAI Codex Pricing 2026 — UI Bakery](https://uibakery.io/blog/openai-codex-pricing) — April 2 2026 token-based pricing change
- [Understanding the New Codex Limit System — OpenAI Community](https://community.openai.com/t/understanding-the-new-codex-limit-system-after-the-april-9-update/1378768)

### Mystery genre / *Whose Body?*
- [Whose Body? 1923 — crossexaminingcrime](https://crossexaminingcrime.com/2023/07/02/whose-body-1923-by-dorothy-l-sayers/) — character roster, dialogue style
- [Whose Body? — fellfromfiction](https://fellfromfiction.wordpress.com/2019/05/30/whose-body-by-dorothy-l-sayers-1923/) — 1920s offensive-content flags
- [Mystery Clues: The Ultimate Guide to Clues and Red Herrings — The Write Practice](https://thewritepractice.com/mystery-clues/) — clue vs red-herring schema for authors
- [Red Herrings in Your Mystery — ZARA ALTAIR](https://zaraaltair.com/red-herrings-in-your-mystery/)

### UX
- [Improving the Usability of E-Book Readers — UXPA](https://uxpajournal.org/improving-the-usability-of-e-book-readers/)
- [7 Golden Tips for Smoother Ebook User Interface — Kotobee](https://blog.kotobee.com/7-tips-ebook-user-interface/) — text density, sidebar discipline

---

*Pitfalls research for: AI-enhanced mystery e-book reader (LLM Wiki + foliate-js + spoiler-safe AI)*
*Researched: 2026-04-22*
