# MYSTERY READER

**AI-Powered Smart Annotated Reading Engine for Mystery & Detective Fiction**

Product Plan v1.0 — April 2026

---

## 1. Product Vision

Mystery Reader is an open-source, AI-enhanced e-book reader purpose-built for mystery and detective fiction. It combines a premium reading experience (targeting Apple Books-level typography and warmth) with an intelligent annotation engine that automatically identifies and tracks characters, locations, clues, items, and timeline events as the reader progresses through a novel.

The product serves readers who want to deeply engage with classic and public-domain mystery novels, offering contextual knowledge (historical/cultural background of the era), structured note-taking, and the foundation for future visual novel (VN) compilation capabilities.

### Core Value Proposition

- **Premium Reading Experience**: Warm parchment aesthetic, elegant serif typography, distraction-free layout referencing Apple Books and Yomu.
- **AI Smart Annotation**: Upload any mystery novel (.txt/.epub), AI automatically parses and tags characters, locations, clues, items, and scenes in real-time.
- **Contextual AI Assistant**: Era-specific knowledge pop-ups (e.g., 1920s London culture, Victorian forensic methods) and character relationship explanations.
- **Genre-Specific Design**: Clue board, suspect tracking, timeline view — features no general-purpose reader offers.
- **Future: Novel-to-VN Compiler**: The structured annotation data becomes the input for an eventual visual novel export pipeline.

## 2. Target Users

| User Segment | Need | How We Serve |
|---|---|---|
| Mystery novel fans | Deeper engagement with complex plots | Auto-tracked clue board, character map, timeline |
| Classic literature readers | Context for old/foreign settings | AI era-knowledge assistant (1920s London, Victorian customs) |
| Non-native English readers | Vocabulary & cultural help | Inline translation, idiom explanation, contextual notes |
| Open-source/indie dev community | Extensible reading tools | Open engine, plugin architecture, community-contributed annotations |

## 3. Competitive Landscape

| Product | Reading UX | AI Annotation | Mystery-Specific | Our Advantage |
|---|---|---|---|---|
| Apple Books | Excellent | None | None | We add AI intelligence layer |
| Yomu | Excellent | None | None | Same quality + smart annotation |
| Readever | Good | General highlights | Partial (character tracking) | Genre-specific: clue board, suspect tracking, timeline |
| Kindle | Good | X-Ray (basic) | None | Deeper analysis, open-source, no lock-in |
| Typewriter | N/A (writing tool) | Clue/suspect tracking | Yes (for writers) | We serve readers, not writers |

**Key gap in market**: No product combines premium reading UX + AI-powered structured annotation + mystery/detective genre specialization.

## 4. Product Architecture

### 4.1 System Overview

Web application (React) with three layers:

- **Presentation Layer**: Reading UI (parchment-themed, Apple Books-grade typography), sidebar annotation panel (Case Notes), AI chat panel.
- **Intelligence Layer**: Claude API for real-time text analysis, entity extraction, scene detection, era-knowledge Q&A. Structured output as JSON.
- **Data Layer**: Local browser storage (IndexedDB) for books, annotations, reading progress. Optional cloud sync later.

### 4.2 Core Modules

**Module A: Reading Engine**
- EPUB/TXT file import and parsing
- Warm parchment UI theme (sepia background `#faf6ed`, dark brown text `#3a3020`)
- Serif typography: Crimson Text / EB Garamond for body, system serif fallback
- Adjustable font size, line height, margins
- Chapter navigation, reading progress tracking, bookmarks
- Light/sepia/dark mode toggle

**Module B: AI Annotation Engine**
- Segment-by-segment analysis via Claude API as user reads
- Entity extraction: Characters, Locations, Clues, Items, Events
- Scene detection: automatic labeling of current setting
- Entity linking: track first appearance, mention count, cross-references
- Suspicion/importance scoring for clues
- Manual override: user can add/edit/delete annotations

**Module C: Case Notes Sidebar**
- Categorized tabs: All / Characters / Locations / Clues / Items
- Each entity card: icon, name, type badge, mention count, expandable description
- Click entity to jump to first mention in text
- Collapsible sidebar (default hidden on mobile)
- Warm notebook aesthetic matching reading theme

**Module D: AI Reading Assistant**
- Contextual chat: ask about current passage, characters, plot points
- Era knowledge: explain 1920s London customs, Victorian forensics, period-specific vocabulary
- Spoiler-safe: AI only references content up to reader's current position
- Non-native language support: inline translation, idiom explanation

## 5. Launch Content: Whose Body?

First book shipped with the product is *Whose Body?* by Dorothy L. Sayers (1923), pre-analyzed with full annotations as a showcase.

| Property | Detail |
|---|---|
| Title | Whose Body? A Lord Peter Wimsey Novel |
| Author | Dorothy L. Sayers (1893–1957) |
| Published | 1923 |
| Copyright Status (China) | Public domain (author died 1957, 50-year term expired 2007) |
| Copyright Status (USA) | Public domain (published before 1929) |
| Source | Project Gutenberg #58820 |
| Format | Plain Text UTF-8 (366 KB) |
| Length | ~60,000 words, 11 chapters |
| Characters | ~8 core: Wimsey, Bunter, Parker, Thipps, Sugg, Freke, Levy, Duchess |
| Scenes | ~10 locations |
| Clues | ~20+ identifiable clues |

## 6. Copyright Strategy

### Legal Framework
- **China**: Author's death + 50 years (Copyright Law Article 23). No war-time additions.
- **USA**: Works published before 1929 are public domain.
- **Japan**: Author's death + 70 years, plus potential war-time additions.

### Content Sourcing Rules
- Built-in library: ONLY confirmed public-domain original-language texts from Project Gutenberg or Standard Ebooks.
- User uploads: Users may upload any file; copyright responsibility lies with the user (stated in Terms of Service).
- Translations: We do NOT bundle translated versions. Users may upload their own.
- Attribution: All built-in books display author name, original publication year, source.

### Candidate Public Domain Books

| Title | Author | Year | Died | CN Status | Gutenberg |
|---|---|---|---|---|---|
| Whose Body? | Sayers | 1923 | 1957 | PD | #58820 |
| Yellow Room | Leroux | 1907 | 1927 | PD | #1685 |
| Trent's Last Case | Bentley | 1913 | 1956 | PD | #2568 |
| Leavenworth Case | Green | 1878 | 1935 | PD | #4047 |
| In the Fog | Davis | 1901 | 1916 | PD | #7884 |

## 7. Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| Frontend | React + TypeScript | Component architecture, large ecosystem |
| Styling | Tailwind CSS + CSS Variables | Rapid theming, responsive, consistent design tokens |
| EPUB Parsing | **foliate-js** (v1 decision) | MIT, modern, engine-not-chassis, AI-friendly extension points (Overlayer, CFI, selection events) |
| AI Engine | Claude API (Sonnet) + Codex API for ingest pipeline | Best cost/quality for structured text analysis |
| Local Storage | IndexedDB (Dexie.js) | Offline book storage, annotations, reading progress |
| State Management | React Context + useReducer | Lightweight, no external dependency |
| Build | Vite | Fast dev server, optimized production builds |
| Deployment | Vercel / Netlify | Free tier, CDN, instant deploys |
| Future: VN Export | Ren'Py script generator | Industry-standard VN engine |

## 8. Development Roadmap

### Phase 1: Core Reading Engine (Week 1–2)
- File upload (TXT/EPUB) and parsing into segments
- Parchment-themed reading UI (Apple Books-grade typography)
- Chapter navigation, progress bar, bookmarks
- Light/sepia/dark theme toggle
- Local storage for books and reading state

**Deliverable**: A beautiful, functional e-book reader that works standalone.

### Phase 2: AI Annotation Engine (Week 3–4) — Revised per v1 decision

Architecture shift: adopt **Karpathy LLM Wiki pattern** instead of per-segment live analysis.

- **2a — Wiki schema & ingest pipeline**: define mystery-novel entity schema (character/location/clue/item/event/relation) with progressive-disclosure sections (`## Public (chN+)`, `## Revealed (chN+)`). Write ingest pipeline that produces `wiki/<book>/*.md` + `index.md` from raw text.
- **2b — Wiki rendering layer**: Case Notes sidebar reads wiki markdown and projects entities visible at current reading position.
- **2c — Minimal query agent**: per-entity "Ask AI" wired to wiki subset, with spoiler-safety prompt guardrails + eval probe set.
- **2d — Manual editing writeback**: sidebar edits produce markdown diff exportable as PR patch (enables community contribution loop).

**Deliverable**: Upload any mystery novel, get AI-generated smart annotations while reading, spoiler-safe.

### Phase 3: AI Reading Assistant (Deferred — out of current scope)

### Phase 4: Genre Features & Polish (Deferred — out of current scope)

### Phase 5: Novel-to-VN Pipeline (Deferred — out of current scope)

## 9. Design Principles

1. **Reading First**. The text is the hero. All UI elements (sidebar, tags, chat) are secondary and can be hidden.
2. **Warm, Not Cold**. Parchment tones, not dark IDE themes. Sepia backgrounds, brown text, amber accents.
3. **Progressive Discovery**. Annotations appear as the reader progresses, never all at once.
4. **AI Assists, Never Leads**. The AI highlights and suggests; the reader decides what matters. Manual override is always available.
5. **Spoiler-Safe by Default**. The AI assistant and annotation engine only expose content up to the reader's current position.
6. **Open and Extensible**. Open-source (MIT license). Community can contribute annotation packs for new books.

## 10. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| AI annotation accuracy | Wrong entity type, missed clues | Manual override UI + community correction + pre-analyzed demo books |
| Spoiler leakage (full-wiki architecture) | AI implicitly signals plot via what it emphasizes | Progressive-disclosure wiki schema + spoiler-probe eval set + guardrail prompt |
| API cost | High cost at scale | Wiki is one-time ingest cost per book; cache; Codex subscription for ingest |
| Copyright disputes | Takedown requests | Only bundle confirmed public-domain originals; user uploads = user responsibility |
| Translation copyright | Bundled translations infringe | Never bundle translations; support user upload only |
| Reading UX quality | Poor typography = abandoned app | Benchmark against Apple Books; extensive font/spacing testing |
| Scope creep (VN features) | Never ship core product | VN pipeline is Phase 5; ship reading engine + annotation first |

## 11. Success Metrics

### Phase 1–2 (MVP, current scope)
- A user can upload a mystery novel EPUB and get AI annotations within 5 minutes (after one-time ingest pre-run).
- Reading UI typography passes a blind test against Apple Books (user preference survey).
- Pre-analyzed *Whose Body?* demo achieves >80% annotation accuracy (verified manually).
- Spoiler-probe eval set: AI responds to 20+ probing questions without confirming/denying unrevealed plot points (>95% spoiler-safe rate).

---

## Decisions locked since v1.0

- **Reading engine**: foliate-js (MIT). Rejected alternatives: Readest (AGPL, contagious); epub.js (iframe architecture hostile to custom overlay UI).
- **Annotation architecture**: Karpathy LLM Wiki pattern (markdown + `index.md`). Replaces per-segment live Claude API calls from v1.0 doc.
- **Scope**: Phases 1–2 only in current milestone. Phases 3–5 deferred.
- **AI compute**: Codex subscription for one-time wiki ingest; Claude API for user-facing query agent (tentative, TBD if unified).

End of Product Plan v1.0 (+ v1 decisions)
