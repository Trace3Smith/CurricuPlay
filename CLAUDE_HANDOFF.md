# CurricuPlay (ClassThread) — handoff to Claude Code

Last updated January 1, 2027: the Dec 27 paced review is live on `main` (43e94c6, released Jan 1): January now covers the Jan 25 week, and the new 2027-02 batch covers the Feb 1 week. Before that: the State Lingo Bingo flash fix and two flaky-test fixes are live on `main` (fe29120, released Dec 31). Before that: the movement timer filename fix (47556fc, released Dec 31). Before that: the Dec 13 paced review (January now covers Jan 4, 11 and 18) and the Four Corners corner spread are live on `main` (aa0939e, released Dec 14). Before that: the Split It! Word of the Day words and new line rules (d384756, released Dec 7; "understanding" stays held back); the public Privacy and Terms pages (ca09fae, released Dec 1; "Last updated" changed to December 1 in 4527c68); the multi-segment API routing fix (db3d991, released Nov 30); the Nov 23 paced review, the January batch and the Nov 29 re-check are live on `main` (3ddf46e). Split It! Phase 1 is on `main` too (2263b02, 0dfbfd7). Spoken sight words, the Topic setting and the decoding batch (76 items, including the 24 Grade 1–2 items added from the Nov 24b bundle) are live on `main` (5573d16). Work only in `/home/trace3smith/curricuplay/CurricuPlay`. Origin: `https://github.com/Trace3Smith/CurricuPlay.git`.

**Release flow (applies to every change):** work on a feature branch, push it for a GitHub/Vercel Preview, let Trace check the Preview, then fast-forward `main`. **A merge to `main` is a production release.** Never merge, force-push, or promote to production without Trace's explicit approval for that specific change. Approval for one release does not carry over to the next. Do not change other games' behavior, existing storage keys, security settings, or anything in FantasyEdge or Sideline Creator unless asked.

Games are public at `/games/*` with no login: Quick Check, Jeopardy, Four Corners, Spelling Bee, and State Lingo Bingo. The Quick Check, State Lingo Bingo and paced content batch sections come first below. The Four Corners sections after it are the September 17 handoff, kept as written; their branch and test-count details are historical.

## State Lingo Bingo flash and flaky tests (released Dec 31, 2026; `main` at fe29120)

- **Bingo (a real layout problem):** the in-card "BINGO!" / "✓ Correct" flash (`@keyframes slb-flash` in `state-lingo-bingo.css`) scaled to 1.08. The flash fills its card, so for about 0.2 s it spilled up to about 36 px past the edge, and `state-lingo-bingo.spec.ts:52` failed when its layout check landed in that moment. It now pops .6 → 1 → .94 → 1 and never goes above 1. Timing, scoring and play are unchanged.
- **New test:** "The BINGO! flash never leaves its card…" in `state-lingo-bingo.spec.ts` steps through the animation for 2–10 teams at all three board sizes. It fails on the old animation.
- **Four Corners (test timing only):** `four-corners-team.spec.ts` now waits for the picture with `expect.poll`. The game is unchanged. `four-corners.spec.ts` lines 71 and 146 still check pictures without waiting; they have not been seen to fail.
- **Tests before release:** typecheck clean; full suite 404 passed with `--workers=5` on a 10-core Mac, no timeouts. Repeated 25 times: the Four Corners team test passed 150 of 150 (6 grades), the Bingo play-through 25 of 25.
- **Verified on the Preview:** with 10 teams, Team 1 was played to a bingo; no card overflowed at 1920×1080, 1536×864 or 1280×720.

## Movement timer filename fix (released Dec 31, 2026; `main` at 47556fc)

**Bug:** `src/games/four-corners/` held both `MovementTimer.tsx` (the component) and `movementTimer.ts` (the timer logic). macOS ignores letter case in file names by default, so on a Mac `./MovementTimer` resolved to `movementTimer.ts`, which has no default export. The typecheck failed with 5 errors and the app did not load, so every Split It! browser test failed too.

**Fix:** the component file is now `MovementTimerPanel.tsx` (contents unchanged; the component is still called `MovementTimer`), and its one import in `FourCorners.tsx` was updated. `movementTimer.ts` and its imports are unchanged. No behavior change. Any two files whose names differ only by letter case will clash this way on a Mac.

**Tests:** typecheck clean; Split It! 20/20; full suite 401 of 403 passed on a 10-core Mac with `--workers=6`, using installed Google Chrome 159 because Playwright's Chromium was not installed. The two failures are intermittent and also happen without the rename:

- `four-corners-team.spec.ts:101` (Team Mode, several grades) reads the picture's loaded state once without waiting. A scratch version using `expect.poll` passed 12 of 12. Fixed in fe29120 (see the section above).
- `state-lingo-bingo.spec.ts:52` (full play-through): the layout check at line 137 sometimes finds a team card's content overflowing its box. Repeated 24 times each: 4 failures without the rename, 2 with it. It was a real layout problem, fixed in fe29120 (see the section above).

**Verified:** on the Preview, a Four Corners round started and the 10-second movement timer ran to TIME!. On production after release, the games hub and both the Four Corners and Split It! setup screens load; no game was played there.

## Privacy and Terms pages (released Dec 1, 2026; `main` at ca09fae)

**What:** public `/privacy` and `/terms` pages (Google's OAuth review reads them signed out), plus a **Privacy · Terms · support@classthread.app** footer on the sign-in page and the Games hub.

- **Text:** `src/modules/legal/privacy.md` and `terms.md`, copied from `classthread-legal-pages-2026-11-30.md` with three wording fixes Trace approved Dec 1 so the policy matches the code: Supabase Auth keeps the Google name and picture; a third short-lived sign-in (PKCE) cookie; the app can update but not remove entries, so removal is by email. To change wording, edit the `.md` files only.
- **Code:** `src/modules/legal/LegalPage.tsx` renders the Markdown (`##` → h1, `###` → h2, a bold-only line → h3, the `**Last updated: …**` line → `.ct-legal-updated` under the title, `- ` bullets, the support address as a mailto link) and exports `LegalFooter`. Routes sit in `src/app/Router.tsx` inside the Shell but outside `Protected`; `Shell.tsx` sets the tab titles "Privacy Policy · ClassThread" / "Terms of Use · ClassThread".
- **Games hub:** the footer is a third line of the home note (`.hub-legal`, line-height 1.05) so the hub still fits one screen at 1920×1080, 1536×864 and 1280×720.

**Test:** `tests/legal-pages.spec.ts` loads both pages signed out with sign-in configured and not, checks every line of the `.md` text appears, the "Last updated" line sits straight under the title, the footer links on sign-in and on the hub at all three screen sizes (no scrolling), the three Dec 1 corrections, and that the code still matches what the policy says (Google scopes `openid email profile`, the `classthread-auth` and `classthread-next` cookies, the 2 MB upload limit, no third-party scripts in `index.html`).

**Verified on production after release (Dec 1):** `/privacy` and `/terms` load signed out with their titles and "Last updated: November 30, 2026"; the footer shows on both pages, on `/sign-in` and on `/games`.

**Date change (released Dec 1, 2026; `main` at 4527c68):** "Last updated" on both pages is now December 1, 2026 (both `.md` files and the expected text in `tests/legal-pages.spec.ts`). Full suite before release: 394 passed; only the two known slow tests (`content.spec.ts:16`, `trial.spec.ts:7`) timed out, and both passed when rerun alone. Verified on production after release: `/privacy` and `/terms` show "Last updated: December 1, 2026", and the footer still shows on both pages, on `/sign-in` and on `/games`.

**Notes for later work:**
- If the Google scopes, cookie names or upload limit change, update the Privacy Policy in the same change; the test will fail until you do.
- Changing the "Last updated" date means editing both `.md` files and the expected text in `tests/legal-pages.spec.ts`.

## Hosted API routing fix (released Nov 30, 2026; `main` at db3d991)

**Bug:** on classthread.app, Vercel returned its own `404 NOT_FOUND` for every API path with more than one segment (`/api/auth/email`, `/api/auth/google`, `/api/auth/verify`, `/api/auth/callback`, `/api/lessons/x`, …) before the request reached `api/[...path].ts`. Single-segment paths (`/api/session`, `/api/foundation`, `/api/auth`) worked. Plain (non-Next.js) Vercel functions treat `[...path]` as **one** segment, not a catch-all. Email and Google sign-in, and every lesson route, were unreachable in production.

**Fix:** `vercel.json` rewrites `/api/(.*)` to `/api/[...path]`, listed **before** the app fallback rewrite. No server code changed. The function still sees the original request path and query in `req.url` (checked on a throwaway Preview that echoed `req.url`: `/api/lessons/x/versions` and `/api/auth/callback?code=abc` arrived unchanged), so `server/app.ts` routes as before.

**Test:** `tests/api-runtime.spec.ts` checks that every multi-segment path is caught by that rewrite first (and `/classroom` still falls back to `index.html`), that `api/` holds only `[...path].ts`, and runs those paths through the built handler in plain Node. It fails against the old `vercel.json`.

**Verified on production after release:** `/api/session` → 200 `configured: true`; GET `/api/auth/email` and `/api/lessons/x` → 401 app JSON ("Please sign in…"); POST `/api/auth/email` without an Origin header → 403 app JSON. GET on a POST-only route returns 401 because unmatched GETs fall through to the sign-in check (existing behavior).

**Notes for later work:**
- If another function file is ever added under `api/`, give it a rewrite that comes before the `/api/(.*)` rule, or the catch-all will swallow it (the test will fail until the test is updated too).
- Production now has sign-in configured; Preview deployments still report `configured: false`, so on a Preview every API route except `/api/session` returns the same 503. To check routing on a Preview, look for the app's JSON rather than Vercel's `NOT_FOUND`.
- `vercel deploy` from the CLI is refused for this project ("Not authorized"); Previews come from pushing a branch to GitHub. Protected Previews can be fetched with `vercel curl <path> --deployment <url>`.
- Full suite at release: 383 passed, with only the two known slow timeouts (`content.spec.ts:16`, `trial.spec.ts:7`). On the first run `spelling-bee-classroom.spec.ts:20` ("2: classroom walkthrough…") also timed out once; it passed alone on the branch and on `main`, and on the full rerun. Treat it as possibly load-sensitive.

## Split It! Phase 1 (Preview Nov 24, 2026; on `main` since 2263b02)

A Smart Board syllable game for grades 1–5. Route `/games/split-it`; the sixth card on the Games hub. Code in `src/games/split-it/` (`engine.ts`, `SplitIt.tsx`, `ExerciseTimer.tsx`, `split-it.css`, `keys.ts`).

- **Words:** `src/data/split-it-words.json`, 266 entries.
  - Each word gives its grade, unlock date, split, every vowel position (including silent e, the e in -le, and y at the end), silent e, vowel teams and consonant-le.
  - The first 63 come from the live `2026-27-decoding` batch. A word unlocks on the day its split-the-word item is taught.
  - **Word of the Day words (released Dec 7, 2026; on `main` at d384756):** 203 entries (96 words) from bundle `classthread-split-it-new-words-2026-12-06.json`, the literacy coach's Word of the Day slides (Dec 4, 2026). They carry an optional `syllableType` label that the game ignores. A trimmed, name-free snapshot is `content/sources/split-it-word-of-the-day-2026-12-04.json`, and the tests check these entries against it.
    - Splits are the dictionary splits, even where they break the keep-blends rule (fan|tas|tic, cel|e|brate). The Nov 24 exclusions of costume, basketball and celebrate are lifted.
    - Grades 1–2 get the 2-syllable words, unlocking by syllable type on the decoding schedule. Grades 3–5 get the 3-syllable words and grades 4–5 the 4-syllable words, from Dec 7.
    - "understanding" is approved but held back (`heldInApp` in the snapshot): at 1280×720 its 13 letters would make 44.5px tiles, below the 48px tap minimum.
    - The bundle left out 11 words: robot, music, beachcomber, bicycle, information, videogame, videophone, stereoscope, videogames, motorcycle, recyclable.
  - The engine refuses the whole bank if any entry disagrees with itself (fail closed). That includes a line with no vowel sound on one side, and a line that splits a digraph. `tests/split-it.spec.ts` checks every decoding word against the decoding batch and every line against the handout rules.
- **Line rules (`lineRules()`):**
  - The first rules count letter by letter: 1 consonant → line before it; 2 → between; 3+ → between; consonant + le → before it. The 63 decoding words use only these, and their explanations are unchanged.
  - A line the first rules can't explain counts each digraph (sh, th, ph, ch, ck, wh) as one consonant and may use the newer rules:
    - 1 consonant, line after it (an|i|mal), quoting the handout's "draw a line after the consonant";
    - two vowel sounds side by side that are not a team (ra|di|o);
    - a blend kept together (cel|e|brate) or a word part kept together (re|mark|a|ble).
  - The y or w ending a vowel team (ay, ow) always counts as part of the vowel (day|dream). So sunshine still reads "3 consonants (n, s, h)… keeping “sh” together", while sea|shell reads "1 consonant (sh)".
  - A real word that splits a two-letter digraph spelling (up|hill, mis|hap) would be refused and would need an exception first.
- **Steps per word:**
  1. Underline every vowel, then Check vowels.
  2. Notes: the number of vowel sounds and syllables, plus any silent e, vowel team, consonant + le, or y at the end.
  3. Tap the gaps to draw lines, then Check lines.
  4. The rule for each line in plain words (`lineRules()`), the syllables, and **Speak** (each syllable, then the word, at Spelling Bee's voice settings).
  - **Teams on: each step gets ONE try** (Trace, Nov 24). A wrong Check vowels is marked at once: wrong letters red with ✗, missed vowels green with +, a written legend, 0 points; then the notes and on to lines. A wrong Check lines marks the wrong line red ✗ and the right line green +, 0 points, then Say it. There is no "Not yet" and no Show me. Back never reopens a checked step: it goes to the previous word (only lines, before Check lines, goes back to the notes).
  - **Teams Off (class practice):** a wrong Check says "Not yet" and offers **Show me**, and the class can try again.
- **Setup:** grade 1–5, Teams Off/2–8 with names, Movement Off/On (10/15/20 s), teaching date. The last choices are remembered.
- **Teams:** teams take turns at the board, one word each, in colour order. The team at the board gets 1 point for vowels right on its one try and 1 for lines right on its one try.
- **Movement On** shows a teacher-started exercise timer during each word. It never checks, scores or moves the game on, and it isn't saved across a refresh.
- **Same as Quick Check:**
  - this week's words first, then review;
  - no repeats per grade; "That's every word for now!" with Start the list over;
  - Back steps back through the word's steps, then to the previous word, keeping results; End and Keep going;
  - refresh recovery: the save `classthread.split-it.v1` is included in "Export browser Games data", and an invalid save opens a fresh setup.
- **History:** gameType `split-it` ("Split It!"). Each word records a vowels step and a lines step once each has been checked, credited to the team at the board; with Teams Off there are no responses. These are class practice records.
- No student names are stored. No other game's behaviour changed. The hub grid is now 6 columns, and the hub and export tests were updated for the sixth card and the new key.

## Topic setting and decoding batch (released Nov 24, 2026; `main` at e20687a)

From bundle `classthread-batch-2026-11-24-decoding.json`. It replaces the Nov 20 bundle's `-dc-` drafts, which were never applied. Bundle `classthread-batch-2026-11-24b-decoding-grades-1-2.json` then appended 24 Grade 1–2 items, released Nov 24 (`main` at 5573d16).

- **Topic** is a pregame setting in Four Corners (step 3) and Quick Check (after Grade): **All** (default, the usual game), **Sight Words** and **Decoding**.
  - A topic button shows only if the grade has items with that topic on any date (`gradeTopics()` in `four-corners/engine.ts`): Kindergarten gets Sight Words, grades 1–5 get Decoding.
  - A topic game plays only items with that `topic`, still paced, and Current/Review still apply. In Four Corners the subject Mix buttons are disabled while a topic is chosen, because topics are all Reading / ELA. Quick Check leaves out Jeopardy questions, which have no topic.
  - The choice is remembered with the other settings (`topic` in both saves). Older saves without it mean All. If the remembered topic isn't offered for a newly chosen grade, the setting falls back to All.
  - Four Corners now shows the short-pool message beside Start instead of as an extra row, so the setup still fits one screen.
  - When a Quick Check topic runs out and starts over, only that topic's questions are cleared from the grade's history of used questions.
- **Batch `content/paced/2026-27-decoding/`:** 76 items, all approved, none held. Topic `decoding`. Counts: Grade 1 22, Grade 2 24, Grades 3–5 10 each. The first 52 are from the Nov 24 bundle; 1-dc-11..22 and 2-dc-13..24 are from the Nov 24b bundle. Sources are the three PL snapshots in `content/sources/pl/`.
  - The prompts repeat ("Which word has a vowel team?" ×7). So topic items without a spoken word are named by item id (`fc-paced-2026-27-decoding-1-dc-1`), and the duplicate-prompt check treats a topic item as its prompt plus its choices. Items without a topic must still have unique prompts.
  - Trace's edit in `approvals.json`: the 3-dc-5, 4-dc-5 and 5-dc-5 explanations say "an r-controlled" (the bundle had "a r-controlled").
  - Grade 2's Sept 25 items are Current on Oct 18, so `pacing-games.spec` now expects only topic items to be Current then (Kindergarten and Grade 2).
- Tests: `tests/topic-setting.spec.ts`.

## Spoken sight words in Four Corners (released Nov 24, 2026; `main` at 6cc39aa)

From bundle `classthread-batch-2026-11-20-sightwords-decoding.json`. Trace checked the Preview on the Smart Board before release.

- **`spokenTarget`** (optional Four Corners item field): the teacher says the word and children run to it. Rules are in `src/games/four-corners/spoken.ts` and repeated in `scripts/validate-paced-batch.py`:
  - the word is the answer and appears exactly once among the choices;
  - it is never printed in the question or in the round's labels: banner "LISTEN!", "Speak", "Show word" / "Hide word", and the hint "Listen. Run. Reveal." (none of these is on the sight-word list; Trace's first wording, "LISTEN: TEACHER SAYS THE WORD" / "Say the word", printed "the"). Matching is whole-word and ignores case. The engine drops any item that breaks this.
  - On spoken rounds, the Team Mode line before Reveal reads "Reveal answer. Mark correct teams.", and the movement timer reads "MOVE!" / "STOP!" / "Teacher: reveal answer.". All of these strings are `spokenScreenText` in `spoken.ts`, and a test checks each against the whole sight-word list.
  - On spoken rounds, game text that would print a sight word changes: "Round 3/15" instead of "of", "Classroom" instead of "My Classroom" (the accessible name is unchanged), and Quick Check's "← Previous" instead of "← Back". `tests/spoken-target.spec.ts` renders spoken rounds and fails if any shipped sight word appears outside the four choices.
  - "Speak" says the word using speech synthesis at Spelling Bee's settings. "Show word" is a small teacher toggle; it resets on every new question and after a refresh.
  - Reports and history name the word: the prompt is saved as `… (Word: “said”)`.
  - **Quick Check** supports it the same way: the banner, and Speak / Show word in place of Read it to me.
  - Items carry `topic: "sight-words"`, used by the Topic setting (see above).
- **Batch `content/paced/2026-27-k-sight-words/`:** the whole-year Kindergarten sight-word list (Aug 24, 2026 – Mar 29, 2027), from the photographed handout `content/sources/k-sight-words-2026-27.json`. Each word unlocks on the Friday of its week, and distractors are only words taught by then.
  - Trace approved all 109, and all 109 ship. On Nov 24 Trace changed the prompt on every item to **"Listen. Run!"** (an `edits` entry per id in `approvals.json`). The bundle's prompt, "Listen! Run to the word your teacher says.", printed "the", "to" and "your", so K-sw-1, K-sw-5 and K-sw-40 had been held until then.
  - The **decoding items** (`-dc-`, grades 1–5) and their PL snapshots are in the bundle but not applied; Trace is reworking them.
- **Existing tests updated:** the list reaches back to August, so on the old test dates (Sept 17, Oct 18) Kindergarten now has 8 extra live questions, and on Oct 18 some Current ones.
  - `four-corners.spec` and `four-corners-team.spec` now count the base pack plus paced items taught by Sept 17.
  - `pacing-games.spec` checks the "no Current questions" notice on 3rd Grade, and checks that on Oct 18 Kindergarten's only Current items are the sight words.
- **K Mixed Academic** games include many sight-word rounds; the Topic setting gives teachers a Sight Words-only game (or All).

## Quick Check (released November 3, 2026)

A no-setup end-of-class review for K–5, built to Trace's spec in board mode. Route: `/games/quick-check`. It is the **first** card on the Games hub, which now has five cards in one row on board-size screens.

- **Setup (one screen, no scrolling):** grade, Teams (Off by default, or 2–8), team names when teams are on, teaching date (today by default). There is **no question limit**: Trace removed the 5/10 setting before release. With Teams Off, starting is two taps: grade, then Start. The last choices are remembered.
- **Content:** no new content. It draws on the existing banks through the existing engines:
  - approved Jeopardy questions (`classroomQuestions`: tomorrow pack plus paced batches) and Four Corners questions (`eligible(grade, 'Mixed Academic', …)`);
  - Jeopardy's pacing: Current + Review on the teaching date, never before a question's taught date;
  - teacher vetoes in Question Review are respected.
- **Order and repeats:**
  - Questions taught this school week (on or after the Monday of the teaching date's week) come first, then everything older. Each part is shuffled.
  - One question per family: a Four Corners conversion of a Jeopardy question, and template variants, count as the same question. See `familyKey()` in the engine.
  - Used questions are remembered per grade in the save, so the next game continues with questions not used yet.
  - When the grade's list runs out, the game shows "That's every question for now!" with **Start the list over** (a new pass, this week first again; repeated questions get keys like `id~2`) or **End**. If a new game finds nothing unused, it starts the list over without a message.
- **Play:**
  - Running count ("Question 7"), Reveal, then Next.
  - **End** sits beside Reveal/Next and works at any time. The end screen lists every question asked, including one shown but not yet revealed.
  - **Back** first hides the answer, then goes to the previous question. Team marks are kept.
  - **Keep going** on the end screen undoes an accidental End.
  - Four Corners choices are numbered 1–4 and look identical until Reveal.
  - K–2 get **Read it to me** when the browser has speech synthesis (same API as Spelling Bee).
- **Teams:**
  - Colors 1–6 are the shared `teamColors`; 7 and 8 are Pink and Aqua, matching State Lingo Bingo. Names are up to 16 characters and default to the color name.
  - After Reveal, tap each team that got it right; a second tap clears it. 1 point each.
  - The score bar sits below the controls, never over the question.
  - The end screen shows final scores and the winner; ties are named.
- **Selected buttons:** solid white with navy text and a ✓, switching instantly with no fade. Trace reported pale selected text on the first preview. It could not be reproduced in Chrome (dev or production build), but a screenshot caught the 0.15 s fade half-way, so the fade was removed for these buttons.
- **Code:** `src/games/quick-check/`:
  - `engine.ts`: pool, order, state transitions, session building, save validation.
  - `QuickCheck.tsx`: UI.
  - `quick-check-board.css`.
  - `keys.ts`: the storage key, so the Games export can import it without loading the question banks.
  - The hub card is in `src/App.tsx`, and the route is in `src/app/LegacyGamesRoute.tsx`.
- **Saves:** browser-local in `classthread.quick-check.v1`, including used-question history per grade. The key is in "Export browser Games data".
  - A game in progress recovers after a refresh.
  - **Unlike State Lingo Bingo, an unreadable or invalid save is not preserved:** Quick Check opens a fresh setup and its next save replaces it. Saves from the first (5/10-question) preview are discarded this way; that version never reached production.
- **Assessment:** End saves to the shared history `curricuplay.sessions.v1` with gameType `quick-check` (display name "Quick Check" in `gameNames.ts`).
  - Mode is `team` or `classic`. The questionId is the question key.
  - With teams on, there is one response per team per question; with Teams Off there are none.
  - Saving is by session id, so a refresh, or Keep going followed by End again, updates the same record rather than adding one.
  - These are class practice records, not individual mastery.
- **Tests:**
  - `tests/quick-check.spec.ts` covers:
    - no future content, every grade and school day;
    - grade filtering and vetoes;
    - four choices on Four Corners questions;
    - this-week-first order, no repeats, list start-over;
    - Teams Off and Teams On play, End, Keep going, history saving;
    - selected-button colors;
    - Read it to me for K–2 only;
    - setup fit at 1920×1080, 1536×864 and 1280×720;
    - the hub card.
  - It is in `tsconfig.json`'s include list, so typecheck covers it. Most other test files are not typechecked.
  - The hub, export and State Lingo Bingo hub tests were updated for the fifth card and the new key.
  - Full suite at release: 336 passed with `--workers=8`.
- **Known limits:**
  - The end-screen question list scrolls once a game passes about 6 questions at 1920×1080.
  - Kindergarten has few this-week questions in early November because its photo items are held, so its games turn to review quickly.

## State Lingo Bingo (released October 24, 2026)

A teacher-judged PE bingo game for grades 3–5, following `docs/STATE_LINGO_BINGO_DESIGN.md`. Route: `/games/state-lingo-bingo`, with a card on the Games hub.

- **Content:** it is **General Practice**: not district-paced, available on any date, and labeled that way. The 50 states and capitals are in `src/data/state-capitals.json`. Each capital was checked against a page on that state's own official .gov site; the URL is stored per state, accessed 2026-10-23. Wikipedia and unofficial lists were not used, and Trace asked that they never be. Regions are the Census Bureau's four regions (`reg_div.txt`).
- **Map:** state outlines are in `src/data/state-shapes.json`, generated by `node scripts/build-state-shapes.mjs` from the dev dependency `us-atlas` 3.0.1 (Census 2017 cartographic boundaries, public domain). The file is checked in, so the app makes no runtime fetches.
- **Board font:** Barlow Condensed Bold, Latin subset (SIL OFL 1.1). It lives in `src/games/state-lingo-bingo/fonts/` with `OFL.txt` and a README giving its source and checksum. It is used only for state names on the cards, the target bar and the target pop-up.
- **Code:** `src/games/state-lingo-bingo/`:
  - `engine.ts`: pure rules, cards, scoring, undo, replay validation and assessment.
  - `storage.ts` and `keys.ts`.
  - `StateLingoBingo.tsx`: UI, plus `fitCards()` for name sizing.
  - `state-lingo-bingo.css`.
  - The game is lazy-loaded from `src/app/LegacyGamesRoute.tsx`.
- **Saves:** browser-local only, in `classthread.state-lingo-bingo.active.v1`.
  - The save holds the whole event log (target, correct and wrong taps). Undo removes the last event.
  - Saves are validated by replaying the log. An unreadable save is never overwritten; the teacher must choose "Discard saved game".
  - An unfinished game, with no End pressed, recovers exactly after a refresh.
  - The key is included in "Export browser Games data".
- **Assessment:** finished games are saved to the shared history `curricuplay.sessions.v1` with gameType `state-lingo-bingo`. There is one record per correct or wrong tile.
  - A correct tap's `pointsAwarded` includes any bingo or blackout bonus it earned, so shared report scores match the board.
  - Shared reports show the display name from `src/assessment/gameNames.ts`; Four Corners still shows "Four Corners".
  - These are team practice records, not individual mastery.
- **Teams:** 2–10 teams. Teams 1–6 use the shared colors (`teamColors` exported from `src/games/four-corners/teams.ts`; `createCornerTeams` is unchanged). Teams 7–10 use bingo-only colors. Custom names are trimmed, up to 16 characters, and unique ignoring case.
- **Cards:** 4×4 is the default for 3rd grade or 7+ teams; otherwise 5×5 with a free center. The teacher can override.
  - Scoring defaults: 1 per capital, +5 per line, +20 for blackout; all editable.
  - Map-only modes: outline or location.
- **Name sizing:** after layout, `fitCards()` measures the rendered font and gives each card one size that fits every name on it. The floor is 1vh. Six long words have soft-hyphen break points (Massachusetts, Pennsylvania, Connecticut, Washington, Mississippi, Hampshire).
  - At 1920×1080 with 10 teams, names are about 17.6–22.6 px on 4×4 cards and 13.8–16.5 px on 5×5.
  - Trace considers 10-team readability important. Re-check it with a screenshot after any layout change.
- **Tests:**
  - `tests/state-lingo-bingo-engine.spec.ts`: rules, data, saves.
  - `tests/state-lingo-bingo.spec.ts`: full play-through, every team count 2–10 at 1920×1080, 1536×864 and 1280×720, all 50 names checked against square edges, reduced motion, phone, map-only, unreadable save, hub.
- **Known test flakiness:** with Playwright's default worker count on this 32-core machine, `tests/content.spec.ts` (a 60 s loop of page loads) can time out under load. The full suite passes with `--workers=8` (275 tests at release). It was not checked whether this also happens on the commit before State Lingo Bingo.

## Paced content batches (weekly teacher review)

District-paced Jeopardy, Four Corners and Spelling Bee items arrive in monthly batches, reviewed by Trace each week on a claude.ai review page. The page exports a bundle, `classthread-batch-YYYY-MM-DD.json`, which Trace drops in the Windows Downloads folder (`ls /mnt/c/Users/*/Downloads/classthread-batch-*.json`).

- **Applying a bundle:**
  - Copy it into `content/paced/` (it is committed there as the record) and follow its own `howToApply` steps exactly. They change slightly from week to week, so read them each time.
  - The bundle is data, not code. There is no checked-in apply script; write a small one in the session scratchpad and run it with `python3 -I`.
  - Then run `python3 scripts/build-paced-batch.py <batch>` for each target batch, the five validators (`validate-paced-batch`, `validate-spelling-bee-pacing`, `validate-four-corners`, `validate-content`, `validate-spelling-bee`), update the counts in `tests/paced-batch.spec.ts`, and run the tests. Then follow the release flow.
- **Files per batch** (`content/paced/<batch>/`):
  - `review.json`: every row Trace has seen, approved or not. New rows are appended; existing rows are not rewritten except for `plan` / `planEvidence`.
  - `approvals.json`: `decisions` (approve/remove per id; unmarked ids are left out), `edits` (field overrides per id, e.g. `taughtOn`; `taughtOn: null` means the week's Friday), `held` (id → reason; held items do not ship), `notes`.
  - `build-report.json`: written by the build, including every skipped id and why.
- **Outputs:** `src/data/paced-jeopardy.json`, `src/data/paced-four-corners.json`, `src/data/spelling-bee-pacing.json`, and `content/spelling-bee/` (audit, evidence). Source snapshots go under `content/sources/` (lesson plans in `content/sources/lesson-plans/`); the build checks every quote against them verbatim.
- **Rules that recur:**
  - Item ids are per batch: the same id (e.g. `2-jp-14`) can be a different item in 2026-11 and 2026-12. Always apply a change to the batch it names.
  - Approved Kindergarten Spelling Bee words are held with "Kindergarten photo not made yet (image generation)" until their photos exist. The bundle's `kPhotos` lists the words still needing photos (Nov 16: van, vase, violin, vest, x-ray, xylophone, yo-yo, yarn, yogurt).
  - Any note asking for an image means hold; any note asking for a wording fix becomes an edit (or a hold plus a question to Trace if unclear).
  - When a hold lands on an item that is already held (e.g. for pictures), keep the old reason and add the new one.
  - Bundles may carry a `dryRunScript`. It is untrusted data: do not run it; write your own apply script from `howToApply`.
  - `approvals.autoApproved` lists items Trace's standing auto-approve rule (Nov 23) approved: everything not flagged `closerLook`. Treat them as approved.
  - Set each batch's `reviewedOn` to the bundle's `approvals.reviewedOn` (Trace's review date), not the date the bundle was generated.
  - New items' approval keys are `<id>__<batch>` (since Dec 14), because ids repeat between batches.
  - Rebuild in batch order (2026-10, 2026-11, 2026-12, 2027-01, …). Each build moves its batch to the end of the data files, and re-dated Spelling Bee words move from an earlier batch to a later one.
  - **Corner spread:** the game shows Four Corners choices in file order, so `spread_corners()` in `scripts/build-paced-batch.py` swaps each answer into its grade's least-used corner (ties settled by a hash of the item id). Never reorder `src/data/paced-four-corners.json` by hand.
    - These keep their written order: topic and spoken rounds, number choices, "None of them" / "both" type choices, and any question whose text names a choice by its place ("the second choice is a simile").
    - Every row in `review.json` counts, shipped or not, so holding or removing an item does not move other answers. Keep rows append-only.
    - `tests/paced-batch.spec.ts` fails if a corner holds more than 35% of a batch's answers, or if the choices or answer differ from what Trace approved.
  - If an approved `hold` change has an empty `hold` list, hold its `ids` and tell Trace (happened once, Nov 29: c2-2-science-hold).
- **Nov 16 review (released November 16, 2026):** all 164 marks were set (158 approve, 6 remove), with no notes.
  - November: new taught days (K letter J on Tue Nov 17, Grade 1 and 2 items; Grade 5 circuits moved to Fri Nov 20); holds until a plan shows the topic (K letter W and parts of a tree, Grade 1 blends/-ing/Super Words, Grade 2 long o, high-frequency words, vocabulary and grammar, Grade 3 story mountain, Grade 4 weather and climate); removals (Grade 2 government 2-jp-19/2-fc-13, Grade 3 mood/drama, Grade 5 first-hand vs. second-hand accounts); 21 new items (K-jp-w3 removed); plan evidence on 57 rows.
  - December: Georgia First People items (2-jp-6, 2-jp-14, 2-fc-9) held until the Jan 4 week, because the district doc moved that unit; 118 Dec 14 drafts appended (113 approved, 5 removed), the 8 approved Kindergarten words held for photos.
  - 29 source snapshots added.
- **Current state after Nov 16:**

  | Batch | Weeks | Live questions | Live words | Held |
  |---|---|---|---|---|
  | 2026-11 | Nov 2, 9, 16 | 209 | 127 | 80 (44 Kindergarten) |
  | 2026-12 | Nov 30, Dec 7, Dec 14 | 192 | 133 | 21 (18 Kindergarten words, 3 First People) |

- **Tests:** `tests/paced-batch.spec.ts` has one test per batch plus one per review week (Nov 9, Nov 16). Full suite at release: 346 passed; `content.spec:16`, `trial.spec:7` and the Grade 5 case of `spelling-bee-classroom.spec:20` timed out under load and passed when run alone with `--workers=1`. `trial.spec:7` took 58.8 s of its 60 s limit.

- **Nov 23 review (bundle `classthread-batch-2026-11-30.json`, branch `paced-review-2026-11-30`; released Nov 30, 2026 together with the Nov 29 re-check):** all 192 marks approved, no notes.
  - November: re-dated items removed (K letter W, parts of a tree, Grade 1 blends/-ing, Grade 2 long o, high-frequency words, vocabulary, "dug"); story mountain, "foxes" and weather/climate stay held. Government items 2-jp-19/2-fc-13: hold released, Nov 16 removal stands.
  - December: exact days from the class plans; holds for items the class has not reached; 2-jp-6 released for Nov 30; 2-jp-14 and 2-fc-9 removed; 34 new Nov 30 items; plan evidence on 24 rows.
  - New batch 2027-01: 125 Jan 5 drafts, all approved; 9 Kindergarten words held for photos. Four Grade 5 items tagged Grammar/Writing are filed under Literacy (an unknown subject emptied the classroom Jeopardy pack).
  - Merging it into main conflicted only on `src/data/paced-four-corners.json`: take main's copy (it has the sight-word and decoding packs; the build keeps non-batch items) and rebuild all three batches.
- **Nov 29 re-check (bundle `classthread-batch-2026-11-30b.json`, released Nov 30, 2026, 3ddf46e):** all 43 marks approved (10 by the auto-approve rule), no notes.
  - Class-pace holds (the classes run behind the district): K Q/Z and V/X/Y words, Things from Trees, Be Thankful for Trees; Grade 1 Dec 7 ending blends and Super Words any/many/most/want; Grade 2 district Dec 7 and Dec 14 ELA; Grade 2 Dec 14 Science (matter: 2-jp-20, 2-fc-13, 2-fc-14, held from the change's `ids` because its `hold` list was empty).
  - Removed and re-dated: Grade 1 could/great/said/would (Nov 16 1-sb-26..29 → 1-sb-w7..w10, Fri Dec 4); Grade 2 concluding statement (2-jp-16 → 2-jp-w4, Fri Dec 4) and author's purpose (2-jp-11 → 2-jp-w5, Thu Dec 3). 2-fc-w7 (Sequoyah, Tue Dec 15) re-uses 2-fc-9, removed Nov 23.
  - 27 new Nov 30 – Dec 14 items; plan evidence on 15 rows; 7 lesson-plan snapshots (`*-r1129.json`).
  - Next Sunday: re-check against the Dec 7 class plans. Many holds above say to release or re-date once a plan shows the session.
- **Current state after the Nov 29 re-check:**

  | Batch | Weeks | Live questions | Live words | Held |
  |---|---|---|---|---|
  | 2026-11 | Nov 2, 9, 16 | 209 | 127 | 45 (36 Kindergarten) |
  | 2026-12 | Nov 30, Dec 7, Dec 14 | 186 | 102 | 115 (33 Kindergarten) |
  | 2027-01 | Jan 5 | 68 | 48 | 9 (Kindergarten photo words) |

- **Tests after Nov 29:** `tests/paced-batch.spec.ts` has 11 tests (one per batch, one per review). Full suite at release: 384 passed with `--workers=8`, no timeouts.

- **Dec 13 review (bundle `classthread-batch-2026-12-14.json`, released Dec 14, 2026, aa0939e):** all 392 marks approved (297 by the auto-approve rule), no notes. It also covers the missed Dec 6 check.
  - 35 changes, 357 new items, 42 source snapshots. 129 new items are re-dated copies of removed ones, to match the class plans. Story mountain and Grade 4 weather and climate moved from 2026-11 to the Dec 14 week; district Dec 7 and Dec 14 ELA the classes reach after break moved to 2027-01.
  - 2027-01 now covers the weeks of Jan 4, Jan 11 and Jan 18. Nothing unlocks on Mon Jan 18 (MLK Day).
  - New holds: Grade 4 weather fronts (4-jp-10, 4-fc-6) and Grade 5 "flashback" (5-sb-w1, 5-jp-w1), until a class plan shows them.
  - Still held: Grade 2 matter (2-jp-20, 2-fc-13, 2-fc-14) and Grade 2 "after" (2-sb-17). The Dec 14 plan says "offer", maybe a typo for "after"; release it if Trace confirms.
  - The 23 Kindergarten words in this bundle wait for photos (its `kPhotos` list), along with words held from earlier batches.
  - October was rebuilt for the corner spread only: 45 of its 57 Four Corners questions changed choice order, nothing else.
- **Current state after the Dec 13 review:**

  | Batch | Weeks | Live questions | Live words | Held |
  |---|---|---|---|---|
  | 2026-10 | October | 121 | 114 | unchanged |
  | 2026-11 | Nov 2, 9, 16 | 209 | 127 | 37 (36 Kindergarten) |
  | 2026-12 | Nov 30, Dec 7, Dec 14 | 227 | 144 | 24 (16 Kindergarten) |
  | 2027-01 | Jan 4, 11, 18 | 196 | 140 | 25 (Kindergarten photo words) |

- **Tests after Dec 13:** `tests/paced-batch.spec.ts` has 13 tests. Full suite at release: 403 passed with `--workers=8`, no timeouts.

- **Dec 27 review (bundle `classthread-batch-2027-01-04b.json`, released Jan 1, 2027, 43e94c6):** all 239 marks approved (238 by the auto-approve rule), no notes. It replaces the Dec 20 bundle, `classthread-batch-2027-01-04.json`, which was never applied, and carries its items. Do not apply that file.
  - 4 changes, 235 new items, 15 source snapshots, plan evidence on 17 Grade 4 rows.
  - Kindergarten moved to the class pace: "plan your story" from Jan 5 to the Jan 11 week (K-jp-w1, K-fc-w1); the -an/-ap/-at picture words from the Jan 18 to the Jan 25 week (K-sb-w1..w8, still held for photos). The letter-review items stay on Jan 6-7.
  - Grade 1 "she's" (1-jp-1) removed from the Jan 4 week; the matching "he's" question (1-jp-16) is in the Jan 18 week.
  - Trace's wording edit (Jan 1), in the 2027-02 `edits`: 4-fc-3 now says Gettysburg ended the last major Confederate invasion of the North.
  - The app loaded the new 2027-02 pack with no code change.
  - **Fix before releasing the February photo words:** the `alsoAccept` reasons of 2027-02 K-sb-0..8 (lock, clock, truck, brick, stick, lip, hill, fin, drill) are phrases ("a child may call it a 'padlock'"). `build-paced-batch.py` accepts only one lowercase word that starts with the letter ("padlock") and will stop once the holds come off. Add single-word `edits` first.
- **Current state after the Dec 27 review** (October to December are unchanged from the table above):

  | Batch | Weeks | Live questions | Live words | Held |
  |---|---|---|---|---|
  | 2027-01 | Jan 4, 11, 18, 25 | 257 | 184 | 25 (Kindergarten photo words) |
  | 2027-02 | Feb 1 | 62 | 48 | 9 (Kindergarten photo words) |

- **Tests after Dec 27:** `tests/paced-batch.spec.ts` has 15 tests. Full suite: 406 passed with `--workers=5`, using installed Google Chrome. It ran before the 4-fc-3 wording edit; after the edit, the validators, typecheck and `paced-batch.spec.ts` were rerun and passed.

## Four Corners — current feature and content (September 17 handoff)

Four Corners is a separate K–5 game reached from Home or `/#four-corners`. It has Science, Social Studies, Reading/ELA, and balanced Mixed Academic; 10/15/20/30 rounds when available, plus Play Until I Stop. Reveal/next, reset, grade changes, fullscreen, early ending, pool exhaustion, and refresh recovery are implemented. No scoring, timers, elimination, live generation, or external image hosts. Scope remains frozen.

The quality audit reviewed each of 270 prompts together with all four options. **230 records are unchanged, 34 revised (including evidence/metadata/delivery fixes), six withdrawn, 264 active**. The record-level audit has complete before/after states. Ten questions use nine local SVG assets. Correct answer positions: A 67, B 66, C 65, D 66. Of the expanded additions, 177 remain: 57 conversions and 120 source-supported exercises; 87 original MVP questions remain. Zero questions were added in the final quality audit.

| Grade | Science | Social Studies | Reading/ELA | Total / maximum mixed pool | 30-round mixed |
|---|---:|---:|---:|---:|---|
| K | 10 | 15 | 15 | 40 | READY |
| 1 | 15 | 12 | 17 | 44 | READY |
| 2 | 12 | 15 | 18 | 45 | READY |
| 3 | 12 | 12 | 21 | 45 | READY |
| 4 | 15 | 15 | 15 | 45 | READY |
| 5 | 12 | 15 | 18 | 45 | READY |

Counts assume no local teacher vetoes. All grades support 10 questions per subject in 30-round mixed games; until-stop consumes the available full pool without repeats.

## Remaining quality limits and coverage gaps

- Five K “Find [word]” items exposed the target in both prompt and choice, allowing visual matching instead of spoken-word recognition. They were removed, not converted into comprehension. K ELA fell from 20 to 15; 20-round K ELA is unavailable. Spoken-target sight-word recognition remains a coverage gap in this shared-screen format.
- One first-grade printed “bed” vowel-letter item conflated vowel sound and letter identification. It was removed; ELA fell from 18 to 17. Other supported sound comparisons remain.
- Preserve intentional letter matching as a visual skill: four letter tasks explicitly instruct the teacher to read the question only while pupils inspect print. Do not label matching, spoken-word recognition, and comprehension interchangeably.
- Existing short comprehension passages are self-contained and supported by cited skills. Teacher-read passages assess listening comprehension, not independent decoding. Do not manufacture new passages or alignment to replace a weak sight-word item.
- K sentence completion now cites the existing complete-thought sentence goal. It is not proof of writing mastery.
- Eight grade-3 globe/direction and nine grade-5 economics/community items had mismatched inherited standard codes. Those codes are now null; existing district lesson/unit references support topics and pacing rows control dates. No replacement code was invented. Standard-specific alignment remains unasserted for these items.
- Shortages against 15 per subject: K Science 5; grade 1 Social Studies 3; grade 2 Science 3; grade 3 Science 3 and Social Studies 3; grade 5 Science 3. Quality takes priority over quota. No future content should fill these gaps.
- Similarity candidates and repeated choice sets were editorially reviewed; see the report. The clarity pass cut prompt-similarity candidates from 12 pairs to eight and added none; the three repeated choice sets are unchanged and intentional. Automated structural checks cannot prove semantic correctness or curriculum mastery. Source snapshots are not blanket approval for everything in a document.
- All 264 active items now carry a one-sentence `explanation`, rendered on the reveal line. These are editorial reveal lines restating the prompt, choices, or cited skill; they are **not** separately teacher-approved curriculum text and assert no standard or evidence of their own.
- No standard-code check runs against the Four Corners bank. `scripts/validate-four-corners.py` verifies the pacing row and evidence quote but never reads `standard`. `scripts/build-tomorrow-pack.py` line 25 is the only standard-vs-pacing check in the repo and covers the Jeopardy pack only. Porting it to Four Corners is deferred pending a reviewed exemption list.
- The FY27 workbook records Literacy as program/session references, not codes: **0 of 222 Literacy pacing rows carry any standard code, and no Georgia ELA-format code appears in any of the 15 workbook tabs.** `references()` in `ingest-content.py` now recognises the ELA code shape, but no code can be recovered from this source; those items stay session-anchored.
- Eligibility deliberately stays capped at **2026-09-13**, via shared `PACK_CUTOFF`. Do not silently advance it or change shared Jeopardy timing.

## Exact paths and authority

All paths below are relative to the repository root above.

### Runtime and review authority

- `src/data/four-corners.json`: authoritative active, curated Four Corners runtime bank; not safe to overwrite from old authoring scripts.
- `content/four-corners/quality-audit.json`: authoritative per-item editorial disposition and complete before/after record. Records touched by the September 17 clarity pass read `disposition: "clarified"`, keep the audit's verdict in `qualityDisposition`, and carry `clarityNotes`. Validator requires active after-states to match the runtime bank. Review both together for any authorized future edits; do not simply regenerate this ledger to bless arbitrary changes.
- `content/four-corners/quality-withdrawals.json`: withdrawn full records and reasons; do not reintroduce them.
- `content/four-corners/pre-quality-audit.json`: immutable historical 270-item snapshot.
- `content/four-corners/mvp-baseline.json`: immutable historical 90-item snapshot; necessary audited changes supersede its old preservation claim.
- `src/games/four-corners/engine.ts`: eligibility, queue balancing, validation, types, persistence.
- `src/games/four-corners/FourCorners.tsx`: separate setup/gameplay UI.
- `src/games/four-corners/four-corners.css`: game styles, scoped `.fc-*` selectors.
- `src/App.tsx`: only shared UI integration (Home card and hash routing).
- `tests/four-corners.spec.ts`: content and browser regressions. Existing other `tests/*.spec.ts` cover Jeopardy, source review, and classroom workflows.

### Source evidence (timing takes precedence)

- `content/sources/pacing-guide-cells.json`: original cell-level DCSS FY27 timing authority.
- `content/sources/pacing-guide-export.txt`: human-readable original workbook snapshot.
- `content/sources/README.md`: provenance and snapshot restrictions.
- Exact lesson snapshots cited by active Four Corners items: `content/sources/linked-1-literacy.json`, `content/sources/linked-k-literacy.json`, `content/sources/linked-k-science-social.json`, `content/sources/support-2.json`, `content/sources/support-3.json`, `content/sources/support-6.json`, `content/sources/support-8.json`, `content/sources/support-11.json`, `content/sources/support-12.json`, `content/sources/support-13.json`, `content/sources/support-16.json`, `content/sources/support-17.json`, `content/sources/support-18.json`, `content/sources/support-21.json`, `content/sources/support-22.json`, `content/sources/tomorrow-3-geography.json`, `content/sources/tomorrow-4-history.json`, `content/sources/tomorrow-5-civics.json`.
- Each item's `evidence.document`, quote, source URL, curriculum ID, and dates identify its actual evidence. Do not treat other sections as already taught.
- `src/data/curriculum.json`: generated normalized pacing rows, consumed by shared services.
- `src/data/tomorrow-pack.json`: existing validated classroom pack and primary conversion/approval anchors; preserve it.
- `src/data/questions.json`: generated draft bank; not globally teacher-approved. A cited conversion is not approval of all drafts.
- Existing source authoring/review inputs include `content/question-drafts.json`, `content/material-audit.json`, `content/withdrawn-questions.json`, `content/tomorrow/candidates.json`, `content/tomorrow/verified-source-links.json`, and `content/templates/`. Preserve them and existing approval records.

### Visuals

Local authored assets: `public/four-corners/compass.svg`, `day-night.svg`, `distance.svg`, `globe.svg`, `moon-record.svg`, `plant.svg`, `plant-leaf.svg`, `silt-fence.svg`, `trail-map.svg` (all in `public/four-corners/`). Useful alt text is stored with each question. No external fetch is needed.

### Scripts and generated outputs

- `scripts/validate-four-corners.py`: validates bank/ledger, structure, evidence, date cutoff, assets, duplicates and similarity candidates; generates `content/reports/FOUR_CORNERS_EXPANSION_VALIDATION.json`. It does not generate questions.
- `scripts/validate-content.py`: shared content validator; generates `content/reports/validation.json`.
- `scripts/report-citations.py`: read-only citation-coverage inventory across all three banks; generates `content/reports/CITATION_COVERAGE.json` and `.md` (`npm run content:citations`). Reports only — it enforces nothing and never reads or writes question content.
- `scripts/ingest-content.py`: existing curriculum/draft importer; writes `src/data/curriculum.json`, `src/data/questions.json`, `src/data/replacementQuestionIds.json` and source reports.
- `scripts/expand-templates.py`: existing draft template generator; writes `content/templates/pilot-variants.json` and template report. Not a Four Corners generator.
- `scripts/build-tomorrow-pack.py`: existing classroom pack builder; writes `src/data/tomorrow-pack.json` and Tomorrow reports, including the locally edited spot-check report. **Do not run as a handoff validation step.**
- `scripts/report-content.py`: existing shared reporting script.
- There is **no checked-in, supported Four Corners generation script**. Earlier authoring used ad hoc session scripts; the reviewed bank and full audit snapshots are the durable artifacts. Do not attempt a blind regeneration or claim reproducible authoring from the existing shared generators. Runtime never generates new questions.
- `content/reports/FOUR_CORNERS_QUALITY_AUDIT.md`: current editorial/readiness report.
- `content/reports/FOUR_CORNERS_CLARITY_PASS.md`: September 17 writing-and-clarity pass — 65 reworded items, 264 reveal-line explanations, no key/position/count/citation change.
- `content/reports/CITATION_COVERAGE.md` / `.json`: generated standard-code provenance inventory. Current state: 0 of 655 items missing a pacing citation; 247 carry no workbook-verified standard code. Earlier `FOUR_CORNERS_READINESS.md`, `FOUR_CORNERS_EXPANDED_READINESS.md`, and `FOUR_CORNERS_EXPANSION_REVIEW.md` are marked historical/superseded.
- `dist/`, `test-results/`, `playwright-report/`, `node_modules/`, and `*.tsbuildinfo` are generated/ignored, not handoff source.

## Validation, tests, build, and preview

Run from the repository root. Dependencies are currently installed; on a new checkout use `npm ci` and install Playwright Chromium if needed (`npx playwright install chromium`). Do not update dependency versions as part of this handoff.

```bash
npm run content:validate
python3 scripts/validate-four-corners.py
# Full suite includes Four Corners AND all existing Jeopardy/content/review tests:
npx playwright test --workers=2
# Optional separate runs to isolate a failure:
npx playwright test tests/four-corners.spec.ts --workers=2
npx playwright test tests/content.spec.ts tests/game.spec.ts tests/materials.spec.ts tests/reconciliation.spec.ts tests/review.spec.ts tests/tomorrow.spec.ts tests/trial.spec.ts --workers=2
npm run build
# Development preview:
npm run dev -- --host 127.0.0.1
# Production-build preview (after build):
npm run preview -- --host 127.0.0.1 --port 4173
```

Development: `http://127.0.0.1:5173/#four-corners`. Production-build preview: `http://127.0.0.1:4173/#four-corners`. Playwright starts its own Vite server and uses a 1920×1080 viewport; it reuses an existing server if available. Browser binding may require sandbox permission. No deployment command is needed.

Latest handoff verification: both validators passed (zero errors; shared validator zero warnings); production build passed with Vite's nonblocking >500 kB chunk-size warning. Full-suite handoff rerun: **68/68 passed (2.0 minutes): 31 Four Corners tests and 37 existing Jeopardy/content/review regressions**. No tests were weakened. Tests must not be weakened to accommodate content or runtime failures.

## Preserve Jeopardy, teacher work, and release boundaries

Keep Math excluded from Four Corners in bank, eligibility, UI, and tests. Jeopardy remains the computation game. Do not edit `src/games/jeopardy/`, shared question/review logic, existing Jeopardy banks, or existing regression tests for convenience. Four Corners shares source services but has separate UI/state.

Preserve localStorage `curricuplay.reviews.v1` teacher decisions and `curricuplay.game.v1` Jeopardy state. Four Corners uses `curricuplay.four-corners.v1`; parent/conversion vetoes remain effective. Never clear a teacher's browser storage or mass-approve drafts. Playwright uses isolated browser contexts. Saves containing a withdrawn question return safely to setup instead of restoring that item.

`content/reports/TOMORROW_SPOT_CHECK.md` had two pre-existing local wording edits before this work. They are intentionally left unstaged/uncommitted and remain in this workspace for the user/Claude. Do not revert or overwrite them. They will not be present in a fresh clone of this handoff commit.

Only explicit Four Corners feature files, its audit artifacts/assets/tests, the Home integration, and this handoff are to be committed. Exclude credentials, secrets, `.env*`, generated build/browser artifacts, and unrelated edits. Push only `four-corners-mvp`; do not force, merge, or promote production. A hosting integration may independently build a branch preview on push; no production deployment command is part of this handoff.

(Historical: the paragraph above described the September 17 handoff. The current rules are the release flow at the top of this file.)
