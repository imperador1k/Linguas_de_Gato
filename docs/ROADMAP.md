# Roadmap — Linguas de Gato

[Current priorities and acceptance criteria (PT)](PLANO-UX-E-APRENDIZAGEM.md)

Milestones are ordered by learning value and technical dependency. Each one ends with type checks, tests, a build and a browser verification.

## M0 — Foundation ✅

- npm workspace: `apps/client`, `apps/server`, `packages/shared`.
- Strict TypeScript, Vitest, dev, build and start scripts.
- Design system: tokens, typography, light and dark themes, UI primitives.
- Application shell: responsive navigation, overview dashboard, "Planned" module pages.
- Fastify API: health, capabilities, central error handling, env validation, security headers.
- Listening workspace (foundation):
  - YouTube URL input with validation and an official embedded player.
  - Local audio/video drag-and-drop with validation.
  - Custom media player with keyboard shortcuts and playback speed.
  - SRT/WebVTT import with a synchronised, click-to-seek transcript.
  - Transcription card driven by server capabilities (disabled until M2).

## M1 — Listening practice ✅

- Replay the current line (`R`), loop a line, and A-B loops with tenth-of-a-second points (`A`, `B`, `Esc`).
- Dictation mode: pick a line, the reference stays hidden, type what you hear, then see accuracy, WER and a word-level diff (substitutions, near-miss spellings, missed and extra words). Retry any line; the last 20 attempts per line are kept.
- Text comparison engine in `shared` (normalisation, Levenshtein word alignment, WER), with unit tests.
- YouTube through the official IFrame Player API: the transcript follows playback, lines seek the video, and unavailable or non-embeddable videos are handled.
- IndexedDB persistence (versioned, native API): sessions, transcripts, loop, playback position and speed, dictation progress. Session URLs (`/listening/session/:id`) restore on reload. Media is not copied unless the learner opts in.
- Session list with deletion, storage usage, and an in-memory fallback when IndexedDB is unavailable.

## M2 — Automatic transcription (Groq Whisper) ✅

- Groq transcription provider behind `modules/ai`: `whisper-large-v3-turbo` ("Fast", the default) or `whisper-large-v3` ("Higher accuracy"); `verbose_json`, segment and word timestamps, temperature 0; English or automatic language detection. Provider responses are validated and normalised with Zod.
- `POST /api/transcriptions`: streamed multipart upload to a private temp directory; extension, MIME, size and magic-byte checks; a configurable limit (25 MB default, up to 100 MB); timeout; at most two concurrent jobs; cleanup on every path, including cancellation; stale-upload sweep at startup.
- Request guards against CSRF and DNS rebinding on state-changing API calls.
- Sentence-sized dictation cues built from word timestamps (pure function in `shared`, tested).
- Listening: a "Transcribe" source tab (drag and drop, file metadata, language and model choice, privacy notice, real upload progress, cancellable processing) that creates a persistent session and offers "Start dictation". Existing file sessions can transcribe from their sidebar.

### Later: long recordings

Files above the upload limit are rejected with a clear message. Automatic splitting of long audio (chunking with overlap, then stitching the timestamps) is deferred, because it needs audio decoding (FFmpeg or WebCodecs) that this milestone intentionally avoids.

## M3 — Speaking Lab ✅

- Curated prompt library (14 tasks, B2 and C1 in seven categories), custom topics, free and guided modes, suggested durations of 30/60/120/180 s.
- Microphone recording with MediaRecorder: explicit permission on "Start recording", MIME negotiation, pause/resume/finish/cancel, live level meter, 180 s maximum, playback, clear permission-denied and unsupported-browser states, guarded navigation, resource cleanup.
- Transcription through the M2 pipeline (unchanged), then a transcript review where the learner corrects recognition errors per segment, with play-from-timestamp.
- Speaking feedback via Groq Chat Completions (`openai/gpt-oss-120b` by default, strict Structured Outputs): grammar, vocabulary, coherence, naturalness and task achievement with qualitative levels; every correction quotes the transcript and is verified on the server; deterministic fluency measurements (rate, pauses, repetitions, possible fillers) kept separate.
- Follow-up exercises built from the learner's own sentences, with saved answers.
- Attempts saved in IndexedDB (schema v2, M1/M2 data preserved); recordings opt-in and deletable.

### AI exercise generation ✅ (with M3)

- Shared generation service (`POST /api/exercises/generate`, one generator per module, strict schemas, evidence verification where facts are involved), using the configured chat model.
- Speaking: generate B2/C1/C2 tasks (free, guided, debate, critical thinking) with discussion points, follow-ups, useful language and objectives; preview, regenerate, edit, save. No model answers.
- Listening: comprehension questions (main idea, detail, inference, speaker intention, vocabulary in context; multiple choice and short answer) grounded in the saved transcript; answer first, then results with explanations and the evidence passage.
- Database v3 (`listeningExercises`). Writing, Grammar, Reading and Vocabulary will add their own generators when those modules are built.

### Speaking mentor

- Milo provides real-time scene conversations from Speaking and Today. Settings -> Memory stores, validates and backs up the learner's chosen facts locally; facts are sent only when both the Settings switch and the conversation's per-chat switch are on.
- Pronunciation and prosody feedback needs dedicated audio analysis (phoneme alignment), not a transcript; deferred.
- A view of recurring mistakes across attempts: done in Progress (M6).

## M4 — Writing & Grammar Lab ✅

- Writing: AI-generated B2/C1/C2 tasks in 12 formats (essays, emails, report, proposal, article, review, summary, paraphrase, reformulation) with register, target length, required elements, criteria, objectives and useful language; preview, regenerate, edit, save. No model answers.
- Writing environment: autosaved drafts (one per task) restored after reload, live word and character counts against the range, optional timer, draft management.
- Writing feedback: seven dimensions with qualitative levels; every correction quotes the text (verified by span), is classified as an error or a stylistic suggestion, and explains why it matters; annotated text, errors-only version and an optional improved version.
- Grammar: AI-generated sets on 12 advanced areas in six question types, verified for ambiguity and consistency; deterministic scoring with harmless-difference normalisation; rules and distractor explanations after checking; retries with result history; optional AI second opinion on open answers that never changes the score.
- Database v4 (writing tasks, drafts, attempts, grammar sets).

### Later: writing and grammar

- Side-by-side diff of the original and improved versions.
- Grammar sets generated from recurring mistakes in Writing and Speaking: done as Personalized training (M6).

## M5 — Reading & Vocabulary Lab ✅

- Reading: AI-generated texts (B2–C2; article, opinion piece, informative article, report, narrative; length; interests; language focus) and pasted texts; a comfortable reading view with preferences, saved progress and completion.
- Comprehension questions grounded in the text (seven types), verified quotes and paragraph references, copy-only answers rejected, answers hidden until checked, "Show in text".
- Contextual lookups of selected words and expressions (meaning here, definition, collocations, synonyms and antonyms, register, examples, patterns, AI-estimated CEFR, optional Portuguese).
- A personal collection: one entry per expression with several contextual meanings, sources and examples; search and filters; a simple review schedule; practice from saved expressions with deterministic scoring and separate AI feedback on open answers.
- Database v5.

### Later: reading and vocabulary

- Import from files (EPUB, PDF) the learner owns; other languages through the existing `language` fields.
- Vocabulary from Listening transcripts and Writing feedback; an adaptive review algorithm.

## M6 — Personal Learning Engine ✅

- `/progress` with Overview, Skills, Recurring errors, Recommendations, Personalized training and Data & backups.
- Metrics from all six modules over 7/30/90 days or all time, each with a definition and its denominator; measured time (recordings, writing timer) kept apart from estimates (reading); no total study time, combined score or CEFR level.
- Error intelligence: a canonical taxonomy of 32 categories; traceable observations from Speaking and Writing feedback (errors only), checked Grammar rounds, dictation diffs, comprehension sets and vocabulary practice and reviews; Whisper corrections, suggestions, duplicates and unchecked work excluded.
- Deterministic insights with thresholds (recurring, preliminary, improving, strength, not enough evidence), trends and evidence drill-down.
- Recommendations ranked by frequency, recency, evidence quality, skill importance and recent practice; done/dismissed until new evidence appears.
- Learner-selected focus in Progress: choose up to two learning categories, see only evidence from saved practice, and open the relevant existing practice activity. Focus preferences are local and included in backups.
- Targeted practice through the existing Grammar, Writing and Speaking generators with a bounded profile (one area, ≤ 5 real examples).
- Versioned JSON backup of every store and preference, optional bounded media, validated atomic import (merge or replace with a safety backup).
- Database v6.

### Later: progress

- Insight history over time (snapshots).
- Automatic periodic backup reminders; backups split into several files for large media libraries.

## M7 — UX redesign ✅

- Navigation, Settings & data, Today, shared hub anatomy, feedback pages that show the learner's work first, targeted practice from each module's own panel, stale-version banner. See `M7_ROADMAP.md` and `M7_FINAL_UX_AUDIT.md`.

## M8 — Media persistence & reliability ✅

- Imported audio is kept in the browser by default (≤ 100 MB; opt-out at creation; up to 500 MB on request), saved in the same transaction as the session; a full disk saves the session without the copy and says so.
- Speaking recordings are kept with their attempt by default, deletable on their own.
- Media states everywhere they matter: *Audio saved*, *Audio not saved*, *Needs the file*, *Recording saved / not saved*, *No recording*, *Storage limit reached*; the save control sits under the player.
- Reconnecting a file can keep it again; a missing copy is detected and never reported as saved.
- The update banner asks before a reload would lose unsaved audio.
- No database migration (stores and flags existed since v1/v2); backups unchanged and round-trip kept media.

### Later: media

- A separate media export for libraries over the 100 MB backup limit.
- Storage status (persisted or not, space used) in Settings & data.
- Optional File System Access handles (Chromium) to reopen large files without copying them.

## M9 — Vocabulary Trainer: foundation & local exercise engine ✅

- A validated, versioned content contract for static vocabulary packs (`docs/VOCABULARY_PACKS.md`), loaded lazily as static files, never bundled or stored per learner.
- Library view inside Vocabulary: language (English only), pack, CEFR (where known, or "not rated"), topic, part of speech and exercise filters; a 47-entry original demonstration pack.
- Local Spelling, Context and Definition rounds: chosen size, progress, Enter to check, progressive hints (recorded), graded feedback (correct / almost / wrong form / incorrect), results, retry of the hard ones. No AI or `/api/` requests.
- Language-aware answer matching; rounds stored as existing practice sets (`model: 'local'`); trained words join the existing collection and review ladder; learning-engine observations, metrics and Today updated without double counting. No database migration.
- Hints taken before leaving a round are restored when it is resumed; checking a round writes the collection changes and the checked round in one transaction.
- Scope: the trainer engine and a demonstration pack only. The production vocabulary catalogue and the data pipeline that will produce it are **not** part of M9 (see below).

### Later: vocabulary

- A reproducible vocabulary data pipeline (sources, licences, provenance, candidate generation), then a reviewed pilot, before any production import.
- Import of the production library (15,000–20,000 entries) in several packs, with licences checked.
- Audio mode with licensed recorded pronunciations.
- More translation languages and target languages (a cross-cutting change: `LANGUAGE_CODES`, labels, normalisation rules).
- Server-side or worker-based search if packs outgrow in-memory filtering.

## Later

- Additional target languages (content packs keyed by `LanguageCode`).
- Interface localisation (message catalogs).
- An offline-capable PWA.
