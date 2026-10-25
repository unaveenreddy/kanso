# Kanso — session handoff

**Last updated:** 24 Oct 2026
**Project path:** `D:\Design\Kanban project`
**Status:** v1 feature-complete (24 Oct 2026), pending manual device and screen-reader checks. Direction **02 Precision** chosen; defaults accepted (keep name Kanso, single assignee, board + list views, no sprints).

**Built so far** (`src/`): types, IndexedDB repository (`data/repository.ts`) with zod-validated JSON import, sample seed, zustand store, board with dnd-kit drag and drop (pointer + Space-to-pick-up keyboard), add/rename/delete lists, add cards, card drawer (title, due date, labels, description, checklist, comments, delete), WIP badge, export/import. `npm run build` passes; drag, add, drawer and reload persistence were checked in the browser.

**Also built (later in the same session):** search and filter bar (text across title/description/checklist/comments/labels, label chips, due-date filter, `/` focuses search, "n of m cards" count, filtered columns show `x/total`); undo/redo (store-level history of up to 100 steps, typing in one field coalesces within 1s, Ctrl/Cmd+Z and Ctrl+Shift+Z / Ctrl+Y outside text fields, header buttons, history cleared on import); light/dark theme (tokens in `src/index.css`, saved in localStorage, defaults to system preference).

**Board management (built):** `components/BoardMenu.tsx` replaces the old board dropdown. Create (new boards get To do / Doing / Done and the default label set), rename inline, star/unstar (favorites sort first), delete with confirm (cascades lists and cards, undoable). The last remaining board can't be deleted. All board actions go through undo/redo; undoing a create or redoing a delete falls back to the first board.

**List reordering (built):** each column header has a grip handle (`Reorder list …`, visible on hover/focus). Drag it, or focus it and press Space, arrow keys, Space. Lists and cards share one `DndContext` in `Board.tsx`; ids are `list:<id>` for column sortables, plain card ids for cards, `col:<id>` for column drop zones. `collisionDetection` and `keyboardCoordinates` scope each drag type to its own targets (lists only see lists; cards never see the `list:` wrappers). `moveList` mirrors `moveCard` (fractional positions, undoable, persisted).

**Responsive + touch (built):** sensors are now `MouseSensor` (6px), `TouchSensor` (220ms press, 8px tolerance, so swipes still scroll) and `KeyboardSensor`. Below `sm` (640px) columns are `min(85vw, 320px)` with proximity scroll-snap, the header/filter bar tighten (Kanso wordmark and Export/Import labels hide; search + due filter share a row; label chips scroll sideways), the card drawer is full-screen, and `#root` uses `100dvh`. On touch devices (`pointer-coarse:` variant) hover-only controls (list grip, delete, board-menu row actions) are always visible, hit targets grow to 36–40px and text fields use 16px to avoid iOS zoom. Checked at 375px (phone), 768px (tablet) and desktop; touch drags were verified with synthetic touch events, not on a physical device.

**Onboarding + empty states (built):** `Welcome.tsx` one-time banner (tips for drag, `/` search, undo, export; buttons "Start my own board" and "Explore the sample"; dismissal saved in localStorage key `kanso-welcome-dismissed`). Empty columns show "No cards yet…" (or "No cards match your filters." while filtering). `EmptyBoard.tsx` appears when a board has zero lists (one-click To do/Doing/Done via `addStarterLists`, or name your own list). Card drawer shows hints for empty checklist and comments. `init()` now catches storage failures into `loadError` and App shows a "can't open its storage" screen with Try again. The error screen was exercised by setting `loadError` on the live store, not by blocking IndexedDB.

**Command palette + shortcuts (built):** `Ctrl/Cmd+K` opens `CommandPalette.tsx` (works from inside text fields). Commands: New card in <each list> and New board (these ask for a title), Undo/Redo, switch view, toggle theme, star board, clear filters, export/import, keyboard shortcuts, Go to <board>, and open any card once you type. Opening with `N` jumps straight into "new card in the first list". Single-key shortcuts (ignored while typing or when a dialog/card is open): `/` search, `N` new card, `B` board view, `L` list view, `?` shortcuts. `ShortcutsDialog.tsx` is the cheat-sheet. Dialog open state lives in the store (`paletteOpen`, `paletteStart`, `shortcutsOpen`); the global key handler is in `App.tsx`.

**Assignees (built, one per card):** boards now have `members` (`{id, name, color}`) and cards an optional `assigneeId`. Add people from the card drawer ("People on this board" → add and assign; removing someone unassigns their cards in one undo step). Avatars show on cards and in list view; there is an "Anyone / Unassigned / <person>" filter and the text search also matches assignee names. Older saved data and exports without `members` load fine (schema defaults to `[]`). The seed board includes four sample people; a board you already had in IndexedDB before this change has none until you add some.

**List view (built):** `ListView.tsx`, a real table (Card, List, Assignee, Due, Checklist) with sortable headers (`aria-sort`), the same filters as the board, a per-row "move to list" select, and responsive column hiding. Toggle with the Board/List switch in the filter bar or `B`/`L`; the choice is remembered (`kanso-view`).

**Recent boards (built):** the last 5 opened boards are remembered (`kanso-recent-boards`), the app reopens the last one used, and the board picker shows a "Recent" group once there are more than 3 boards. The picker is now a disclosure popover (not an ARIA menu) with arrow-key navigation.

**Tests (built):** `npm test` (Vitest + jsdom + Testing Library + fake-indexeddb): about 130 tests across filter rules, due dates, the repository and schema (including legacy-data upgrade), the store (moves, undo/redo and coalescing, boards, members, import/export, persistence), components (welcome, empty board, palette, list view, shortcuts dialog and focus trap), whole-app keyboard shortcuts, and colour contrast of the design tokens. Date-dependent tests fake only `Date`. Sanity-checked by temporarily breaking the code and confirming the tests fail. There are no Playwright/browser drag tests; drag flows were checked by hand. (Now ~165 tests; the list-management tests are in `src/components/listManagement.test.tsx`.)

**Accessibility pass (built):** see [`docs/accessibility-and-devices.md`](docs/accessibility-and-devices.md) for what was audited, what was fixed, known limits, and manual checklists for screen readers and real devices. axe-core found no violations in any audited state after fixes; contrast is now enforced by a test.

**Small v1 gaps (built):**
- *WIP limit UI:* each list header has an options button (`ListMenu.tsx`, a disclosure popover that takes focus): "Card limit" (whole number >= 1, empty = no limit; bad input snaps back), Collapse list, Delete list (confirm, undoable; the old inline trash button moved here). The limit is a **warning only**, not a block: the header badge turns red and the popover says "Over the limit". Archived cards don't count.
- *Collapse:* `List.collapsed` is saved with the list. A collapsed list is a 44px strip (expand button, vertical title, count, red when over limit) and is still a drop target for cards. Collapsing is a view preference, not an undo step, and undo/redo deliberately preserve current collapsed state. Palette has "Collapse all lists" / "Expand all lists".
- *Duplicate:* drawer button. Copy is titled "<title> (copy)", sits right below the original, keeps description/labels/assignee/due date, copies checklist steps **unchecked**, and does **not** copy comments. It opens the copy.
- *Archive:* drawer button sets `Card.archivedAt`. Archived cards disappear from the board, list view, counts, search and palette (`cardsForList` and the filters skip them) but stay in the data and exports. An "Archived (n)" button in the filter bar (and palette command) opens `ArchivedCards.tsx` to restore or permanently delete them. Deleting a list deletes its archived cards too.

**Item B work (all built, 25 Oct 2026):**
- *Label management:* `LabelsDialog.tsx` (drawer's "Edit labels", board settings, palette). Add, rename (typing coalesces to one undo step), recolour from a fixed 13-colour preset list (`data/presets.ts`; every preset is contrast-checked in `contrast.test.ts`), delete with a count of affected cards (strips the label from cards and any active filter). Names are capped at 24 characters.
- *WIP block mode:* `List.wipMode` = `warn` (default) or `block`. In block mode a full list refuses new cards, cards moved in from other lists, copies and restored cards, with a toast explaining why; reordering inside it and moving cards out stay allowed. Set in the list menu once a limit exists. The header badge shows a lock and speaks "Card limit: n of m, new cards are blocked when full".
- *Toast:* `Toast.tsx`, an always-mounted `role=status` region driven by `store.notice`. Archive actions offer **Undo**, which only works if nothing else changed since (guards against undoing the wrong thing).
- *Archive lists and boards:* `List.archivedAt`, `Board.archivedAt`. An archived list is hidden with its cards and counts (`visibleCards`, `archivedCount`, `orderedLists` in `store.ts` are the single source of truth: use them instead of filtering by hand). The Archived dialog (`ArchivedCards.tsx`) restores or permanently deletes lists and cards. Boards: Archive/Restore in board settings and the picker's "Archived boards"; the last active board can't be archived or deleted.
- *Board settings:* `BoardSettings.tsx` (gear next to the board name, or palette "Board settings…"): name, icon, colour, canvas background (None / Soft tint / Gradient, tint capped at 8%, see `lib/boardStyle.ts`), Edit labels, **Duplicate board** (new ids, labels/people/lists/cards remapped, checklist unchecked, no comments, archived items left behind), Archive, Delete. The board picker is now simpler: switch, star, create, archived boards.
- *Markdown descriptions:* `DescriptionField.tsx` (Write / Preview, opens in Preview when there is text) and `MarkdownView.tsx`, loaded as a separate chunk (~48 KB gzipped) via `react-markdown` + `remark-gfm`. Raw HTML is dropped, images become links, only http(s)/mailto/tel links are kept (and open with `noopener noreferrer nofollow`), headings are re-levelled to h4–h6 without skipping a level, and task-list items are icons with a spoken "Done:"/"To do:".
- *Playwright:* `npm run test:e2e` runs `e2e/` in **Microsoft Edge** (`channel: "msedge"`, no browser download; see `playwright.config.ts` to change the browser). Projects: `desktop` (real mouse drags, keyboard moves, collapsed/full/archived lists, undo, reload persistence; `drag.spec.ts`), `phone` (real touch swipe/hold/tap via CDP; `touch.spec.ts`), `tablet` (touch drags between lists; `touch-tablet.spec.ts`), plus `a11y.spec.ts`, an axe-core scan of every screen and dialog in light and dark and at phone width. 41 tests, stable over repeated runs.
- *Bugs the real-browser tests caught, now fixed:* Enter on a focused card opened the drawer and then instantly closed it (Enter's default action "clicked" the drawer's new Close button); the drag overlay was a second focusable "button" per card; dnd-kit's "Picked up…" announcement was overwritten before a screen reader could say it; arrow-key moves chose a neighbour in the same column; hidden screen-reader text inside cards escaped the board scroller and made the page scroll sideways on phones (cards and scrollers are now `relative`; **keep any `sr-only` text inside a positioned container**); card names are now built from their visible content (axe "label in name") instead of a custom `aria-label`; link text uses a dedicated `--color-link` because the primary blue fails contrast as small dark-theme text.

**Personal-use hardening (built, 25 Oct 2026):** the user is the only user, so the focus is not losing data and using it like an app.
- *Data & backup:* `DataDialog.tsx` (palette: "Data & backup…"). Last backup, reminder interval (3 days / week / 2 weeks / month / never), Export now, Restore from a file, storage protection status and space used. State lives in localStorage (`kanso-last-backup`, `kanso-backup-interval`, `kanso-backup-snooze`, `kanso-first-seen`); pure rules are in `lib/backup.ts`.
- *Backup reminder:* `BackupReminder.tsx`, a banner shown 3 days after first use (then every interval) until you export; "Remind me in 3 days" and the close button snooze it. Every export path (header button, palette, banner, dialog) goes through `store.exportBackup()` so the date is always recorded. Import now asks before replacing everything (`lib/restore.ts`).
- *Storage protection:* after loading, the app asks the browser to keep its data (`navigator.storage.persist()`), except in Firefox where that shows a prompt, so there it waits for the button in Data & backup.
- *Installable offline app:* `vite-plugin-pwa` (config in `vite.config.ts`; service worker and manifest are generated at build time, not in dev). Icons come from `public/icon.svg` via `scripts/make-icons.mjs`. A new version shows a toast with Reload (`main.tsx`); the palette offers "Install Kanso as an app" when the browser allows (`lib/pwa.ts`).
- *Finishing touches:* real title, description, theme colour, favicon and iOS icon in `index.html`; Inter is bundled (`@fontsource-variable/inter`), no Google Fonts request.
- *Deploy config:* `vercel.json` (strict CSP and other security headers, long cache for hashed assets). zod runs in `jitless` mode so its capability probe doesn't violate the CSP. See `docs/deploying.md`.
- *Production tests:* `e2e/production.spec.ts` runs against `vite preview` of the real build: the app under the exact deployed CSP with zero violations, every request stays on the app's own origin, manifest and icon sizes, service worker takes control, offline reload with data and the lazy Markdown chunk, edits made offline persist, backup reminder and restore through a real file chooser. Totals now: 340 unit tests, 55 e2e tests.

**Manual checks (partly done):** 200%/400% zoom were simulated and pass; forced-colours CSS and a `crypto.randomUUID` fallback were added (see the status table in `docs/accessibility-and-devices.md`). Still needs a person: real phone/tablet, a real screen reader, Firefox/Safari/Edge, and one look at Windows High Contrast.

**Still to do:** the human-only checks above (item A); Playwright tests for drag flows; everything after v1 in `docs/features.md` (calendar/timeline views, card archive and templates, sprints, automations, accounts and sync, insights).

**Dev note:** if the Vite dev server serves a stale module after several quick edits (e.g. "X is not defined" for something that is clearly imported), restart `npm run dev`; `npm run build` is the source of truth. The sections below are the original design-phase handoff.

Read this file first when resuming in a new session. It captures the conversation, decisions, feature scope, and what already exists on disk. The canonical feature spec is [`docs/features.md`](docs/features.md); this handoff mirrors the important parts.

---

## TL;DR

- Building **Kanso**, a local-first kanban app.
- Stack is locked: **Vite + React + TypeScript + Tailwind CSS**.
- Scope is locked: **single-user local-first now, sync later**; data layer designed so a backend can be added without a rewrite.
- Three visual directions are built as a **static interactive HTML preview**:
  - `01 Neobrutalist`
  - `02 Precision`
  - `03 Familiar`
- (Original design-phase note; superseded by the status above.) The app is now scaffolded and the v1 cut is built. It is still not a git repository.
- **Commands:** `npm run dev`, `npm test`, `npm run build`.
- **Next action:** the manual checks listed under "Still to do" above.

---

## 1. What the user asked for

1. “We are going to design and build a new project just like kanban and save it in here `D:\Design\Kanban project`; before we build let's list the features.”
2. After the feature list and three scoping questions, the user chose:
   - **Scope:** Local-first, sync later
   - **Stack:** Vite + React + TypeScript + Tailwind
   - **Visuals:** “Show me options first”
3. After reviewing the feature list and the three design directions, the user asked for this handoff file so the work can continue in a fresh session.

---

## 2. Decisions locked

| Area | Decision |
|---|---|
| Product | Kanban board for an individual / small product team |
| v1 scope | Local-first, single user, no accounts or server |
| Future | Sync/collaboration added later against the same repository interface |
| Frontend | Vite + React + TypeScript |
| Styling | Tailwind CSS |
| Persistence | IndexedDB behind a repository layer |
| Data portability | JSON export / import from day one |
| Visual direction | **Not chosen yet** — three options exist |
| Working name | Kanso (can still change) |

---

## 3. What exists on disk

```
D:\Design\Kanban project\
├─ README.md
├─ HANDOFF.md                  ← this file
├─ docs\
│  └─ features.md              ← full feature spec, v1 cut, data model
└─ design\
   ├─ style-options.html       ← interactive comparison of 3 directions
   ├─ style-options.js         ← theme switch, card drawer, deep links
   └─ styles\
      ├─ themes.css            ← design tokens for all 3 directions
      ├─ base.css              ← review shell, switcher, specimen panel
      └─ app.css               ← sidebar, board, cards, drawer
```

**Important:** the preview is a static design prototype, not the app. Do not treat its HTML/CSS as production component structure. It exists to choose a direction and aesthetic.

### How to open the preview

Double-click `design\style-options.html`, or:

```powershell
Start-Process "D:\Design\Kanban project\design\style-options.html"
```

- Switch directions with the top buttons or keys `1` / `2` / `3`.
- Click any card to open the card-detail drawer.
- Deep link: `style-options.html#brutal`, `#clean`, `#atlassian`.
- Open a card automatically: `style-options.html?card=1#clean`.

---

## 4. Conversation history

### Session 1 — feature definition

- Checked `D:\` and confirmed `D:\Design\Kanban project` existed and was empty.
- Confirmed tooling: Node `v24.16.0`, npm `11.13.0` (via `npm.cmd`), git `2.54.0`.
- Presented a full kanban feature list grouped into 11 areas.
- Recommended a v1 cut: boards + lists + cards + drag and drop, card detail, search/filter, board switcher, dark/light, shortcuts, undo, sample data, responsive.

### User choices

> Scope: **Local-first, sync later**
> Stack: **Vite + React + TypeScript + Tailwind (Recommended)**
> Visuals: **Show me options first**

### Session 2 — visual directions

- Built a self-contained preview page with no JS/CSS library dependencies, using the **same 12-card board** for a fair comparison.
- Each direction includes: sidebar, top bar, board header, four columns, 12 cards with labels/avatars/dates/checklists/comments, a card-detail drawer, and a design-token specimen panel.
- Iterated after screenshot QA:
  - fixed all-yellow column headers in the brutal theme
  - removed entrance animations that made cards invisible in early screenshots
  - moved “Add card” directly below the last card instead of pinning it to the column bottom
  - added a distinct dark Jira-style global navigation to the Familiar direction
  - added an amber “due soon” state (Tomorrow) distinct from red “Today”
  - focused the drawer container instead of the close button to avoid a heavy focus ring on open
- Wrote `README.md` and `docs/features.md`.
- Asked the user to choose a visual direction. Awaiting that choice.

### User request for handoff

> “Make a file with the features and chat history so that we can read it before starting this in new session.”

This file is that handoff.

---

## 5. Feature list

The full, unchecked backlog lives in `docs/features.md`. Condensed version:

### Boards & structure
- Multiple boards; icons, colors, backgrounds; star/favorite; recent boards
- Create, rename, duplicate, archive, delete boards
- Lists: create, rename, reorder, collapse, archive, WIP limits
- Cards: create, inline edit, duplicate, archive, delete
- Drag and drop within/between lists
- Keyboard moves: pick up, move, drop
- Swimlanes by label/assignee/priority
- Board templates, card templates, recurring cards

### Cards
- Title and markdown description
- Multiple colored labels
- Assignees (single user locally; multiple later)
- Due date with overdue / due-soon states
- Checklist with progress
- Attachments (links in v1; file uploads later)
- Comments and activity history
- Cover color/image
- Custom fields: priority, estimate, size
- Card relations: blocks/blocked by, parent/child
- Watchers (with sync)
- Trash with restore

### Views
- Board, list/table, calendar, timeline
- Saved views with filter/sort/group settings
- Group by list, label, assignee, priority
- “My tasks” across boards
- Compact / comfortable density

### Planning
- Backlog vs. active sprint
- Sprint dates, goal, capacity
- Story points / estimates
- Epics and milestones
- Dependencies
- Roadmap
- Workload per member (with sync)

### Search & navigation
- Global search across cards, comments, labels
- Command palette (`Ctrl/Cmd + K`)
- Quick filters: mine, due today, overdue, unassigned
- Filter by label, assignee, priority, due range
- Keyboard shortcuts + cheat-sheet
- Undo / redo
- Recent items, favorites, breadcrumbs

### Automation
- Rule builder: when / if / then
- Move to Done → stamp completion; due soon → notify
- Auto-archive, auto-label
- Webhooks and public API later

### Collaboration (after local-first v1)
- Accounts: email/password, magic link, OAuth
- Workspaces, members, roles (owner/admin/member/viewer)
- Real-time sync + presence
- Comments, @mentions, notifications
- Activity feed, watch/follow
- Public read-only share link

### Insights
- Completed over time, cycle time, lead time
- Burndown / burnup, cumulative flow
- WIP aging, per-member workload
- CSV report export

### Data & integrations
- JSON export/import (v1)
- CSV and Markdown export
- Trello import
- GitHub, Slack, Google Calendar
- Backup / restore

### UX & quality
- Responsive desktop/tablet/mobile web
- Touch drag and drop
- Light/dark theme, accent colors
- Accessibility: keyboard, ARIA, focus, contrast, reduced motion
- Empty/loading/error/offline states
- Onboarding + sample board
- Toasts, optimistic updates with rollback
- PWA install (later)
- Optional i18n

### Admin & security
- Soft delete / restore
- Local backup reminders
- Auth, 2FA, audit log (with sync)
- Rate limiting and server validation (with sync)

---

## 6. v1 build cut

**Core loop:** open app → pick board → move cards → edit card → everything persists locally.

1. Board, list and card CRUD
2. Polished drag and drop, plus keyboard moves
3. Card detail: description, labels, assignee, due date, checklist, comments
4. Board switcher, favorites, recent boards
5. Search and filter (text, label, assignee, due state)
6. IndexedDB persistence + JSON export/import
7. Undo / redo for card and list actions
8. Light / dark theme
9. Keyboard shortcuts + command palette
10. Responsive layout and accessible focus states
11. Sample board, onboarding and empty states

**Deliberately deferred:** accounts, realtime collaboration, automations, analytics, calendar/timeline, file uploads, integrations, email notifications, native apps.

---

## 7. The three visual directions

| # | Name | Character | Best for |
|---|---|---|---|
| 01 | **Neobrutalist** | Warm paper canvas, yellow sidebar, 2–3px black borders, hard 4–6px shadows, Archivo Black headings, vivid column headers, uppercase labels | A product with a strong point of view; portfolio-ready |
| 02 | **Precision** | White/neutral surfaces, single blue accent, 8–12px radii, soft borders/shadows, Inter throughout, quiet labels | Linear/Height-style modern SaaS; calm and dense |
| 03 | **Familiar** | Jira/Trello vocabulary, 3px radii, lozenge labels, blue underline tabs, dense cards, dark Atlassian-style global nav | Teams moving from Jira/Trello; lowest learning curve |

All three share: same board, columns, 12 cards, sidebar, board header, card drawer, and token specimens.

**Awaiting:** pick `01`, `02`, `03`, or a deliberate mix (e.g., Precision layout + Familiar navigation).

---

## 8. Architecture plan (proposed, not built)

```
Vite + React + TypeScript + Tailwind
  UI: board, lists, cards, drawer, dialogs, command palette
  State: local store (Zustand or Jotai) + repository layer
  Storage: IndexedDB (idb) behind BoardRepository / CardRepository
  Validation: Zod at the persistence boundary
  DnD: dnd-kit
  Icons: lucide-react
  Dates: date-fns
  Tests: Vitest + Testing Library; Playwright for drag flows
```

**Data model sketch**

```
Workspace
  └─ Board (id, name, color, createdAt, updatedAt)
       └─ List (id, boardId, title, position, wipLimit)
            └─ Card (id, listId, title, description, position,
                      labelIds[], assigneeId?, dueDate?, priority?,
                      checklist[], comments[], archivedAt?)
```

- UUIDs so a future server can accept existing IDs.
- Fractional/lexicographic ordering, not array indexes.
- `createdAt`, `updatedAt`, optional `deletedAt` on every entity for sync and undo.
- Repository interface hides IndexedDB; a sync adapter can implement the same contract later.

---

## 9. Open questions for the next session

1. **Which visual direction?** 01 Neobrutalist, 02 Precision, 03 Familiar, or a mix?
2. Keep the name **Kanso**, or rename before the UI is built?
3. Multiple assignees per card in v1, or one?
4. Include calendar view in v1, or board + list only?
5. Sprint planning in v1, or plain lists first?
6. Any brand constraints (logo, colors, existing product family)?

---

## 10. Next steps

1. User picks a direction.
2. Scaffold Vite + React + TypeScript + Tailwind in `D:\Design\Kanban project`.
3. Convert the chosen direction into design tokens and base components.
4. Build the data layer (repository + IndexedDB + JSON export).
5. Build board/lists/cards + dnd-kit drag and drop.
6. Build the card drawer and editing flows.
7. Add persistence, undo, search/filter, board switcher.
8. Add shortcuts, command palette, light/dark.
9. Responsive + accessibility pass.
10. Seed sample board, empty states, then test the full core loop.

---

## 11. Environment notes

- Windows, PowerShell. Project is **not** a git repository yet.
- Node `v24.16.0`; npm `11.13.0` must be invoked as `npm.cmd` because `npm.ps1` is blocked by the execution policy.
- Git `2.54.0` available.
- Preview runs from the filesystem; no dev server needed. Google Fonts load from the network when available, with system fallbacks.
- The preview uses no external JS/CSS libraries. Google Fonts are optional and fall back to system fonts.
