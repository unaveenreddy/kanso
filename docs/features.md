# Kanso — feature specification

Status (24 Oct 2026): **the v1 cut at the bottom of this file is built.** The checkboxes in sections 1–11 below were written during planning and have *not* been ticked individually; use `HANDOFF.md` for what exists today. Since then the small gaps were closed: WIP limit UI with warn and block modes, list collapse, card duplicate/archive, list archive, label management, board icon/colour/background, board duplicate/archive, and Markdown descriptions. Still not built: sections 3–11 beyond the v1 cut (calendar/timeline, sprints, automation, accounts and sync, insights, and so on).
Working name: **Kanso**

## Decisions locked so far

| Area | Decision |
|---|---|
| v1 scope | Local-first, single user. Structured so a sync layer can be added later. |
| Stack | Vite + React + TypeScript + Tailwind CSS |
| Visual direction | TBD — three concepts in `design/style-options.html` |
| Persistence | IndexedDB (via a small repository layer) |
| Data portability | JSON export / import from day one |

## Product principles

- **Fast to open, fast to use.** No login wall, no network round-trip for a card move.
- **Keyboard-first, mouse-friendly.** Every core action reachable without the mouse.
- **Calm by default.** Dense information without visual noise.
- **Own your data.** Local database + plain JSON export; no lock-in.
- **Sync-ready, not sync-dependent.** IDs, timestamps and ordering are designed for a future server.

---

## 1. Boards & structure

- [ ] Multiple boards with name, icon, color and background
- [ ] Star / favorite boards, recent boards
- [ ] Create, rename, duplicate, archive and delete boards
- [ ] Lists: create, rename, reorder, collapse, archive
- [ ] WIP limits per list (warn or block)
- [ ] Cards: create, inline edit, duplicate, archive, delete
- [ ] Drag and drop within and between lists
- [ ] Keyboard move: pick up, move left/right/up/down, drop
- [ ] Swimlanes grouped by label, assignee or priority
- [ ] Board templates and card templates
- [ ] Recurring cards

## 2. Cards

- [ ] Title and markdown description
- [ ] Colored labels (multiple per card, board-level label set)
- [ ] Assignees (single user locally; multiple later)
- [ ] Due date with overdue / due-soon states
- [ ] Checklist with progress bar
- [ ] Attachments (links in v1, file uploads later)
- [ ] Comments and activity history
- [ ] Cover color or image
- [ ] Custom fields: priority, estimate, size
- [ ] Card relations: blocks / blocked by, parent / child
- [ ] Watchers (with sync)
- [ ] Trash with restore

## 3. Views

- [ ] Board view (default)
- [ ] List / table view
- [ ] Calendar view
- [ ] Timeline view
- [ ] Saved views with filter, sort and group settings
- [ ] Group by list, label, assignee, priority
- [ ] “My tasks” across boards
- [ ] Compact / comfortable density

## 4. Planning

- [ ] Backlog vs. active sprint
- [ ] Sprint dates, goal and capacity
- [ ] Story points and estimates
- [ ] Epics / milestones
- [ ] Dependencies between cards
- [ ] Roadmap view
- [ ] Workload per member (with sync)

## 5. Search & navigation

- [ ] Global search across cards, comments and labels
- [ ] Command palette (`Ctrl/Cmd + K`)
- [ ] Quick filters: mine, due today, overdue, unassigned
- [ ] Filter by label, assignee, priority, due range
- [ ] Keyboard shortcuts and a shortcut cheat-sheet
- [ ] Undo / redo
- [ ] Recent items and favorites
- [ ] Breadcrumbs

## 6. Automation & rules

- [ ] Rule builder: when / if / then
- [ ] Examples: move to Done → stamp completion; due in 2 days → notify
- [ ] Auto-archive completed cards after N days
- [ ] Auto-label from title or template
- [ ] Webhooks (after sync exists)
- [ ] Public API (later)

## 7. Collaboration (after local-first v1)

- [ ] Accounts: email/password, magic link, OAuth
- [ ] Workspaces and members
- [ ] Roles: owner, admin, member, viewer
- [ ] Real-time sync and presence
- [ ] Comments, @mentions, notifications
- [ ] Activity feed and watch/follow
- [ ] Read-only public share link

## 8. Insights

- [ ] Cards completed over time
- [ ] Cycle time and lead time
- [ ] Burndown / burnup
- [ ] Cumulative flow
- [ ] WIP aging
- [ ] Per-member workload
- [ ] Export report as CSV

## 9. Data & integrations

- [ ] JSON export / import (v1)
- [ ] CSV export (v1.1)
- [ ] Markdown export
- [ ] Trello import
- [ ] GitHub, Slack and Google Calendar integrations (later)
- [ ] Backup / restore snapshots

## 10. UX & quality

- [ ] Responsive layout: desktop, tablet, mobile web
- [ ] Touch-friendly drag and drop
- [ ] Light / dark theme, accent colors
- [ ] Accessible: keyboard nav, ARIA, visible focus, contrast, reduced motion
- [ ] Empty, loading, error and offline states
- [ ] Onboarding with a sample board
- [ ] Toast notifications
- [ ] Optimistic updates with rollback
- [ ] PWA install (later)
- [ ] Optional i18n

## 11. Admin & security

- [ ] Soft delete and restore
- [ ] Local data backup reminders
- [ ] Auth, 2FA, audit log (with sync)
- [ ] Rate limiting and server-side validation (with sync)

---

## v1 — the cut we build first

**Core loop:** open the app → pick a board → move cards → edit a card → everything persists locally.

1. Board, list and card CRUD
2. Polished drag and drop, including keyboard moves
3. Card detail: description, labels, assignee, due date, checklist, comments
4. Board switcher, favorites, recent boards
5. Search and filter (text, label, assignee, due state)
6. Local persistence with IndexedDB + JSON export/import
7. Undo / redo for card and list actions
8. Light / dark theme
9. Keyboard shortcuts + command palette
10. Responsive layout and accessible focus states
11. Sample board, onboarding and empty states

**Deliberately deferred:** accounts, realtime collaboration, automations, analytics, calendar/timeline views, file uploads, integrations, email notifications, native apps.

## Data model sketch

```
Workspace
  └─ Board (id, name, color, createdAt, updatedAt)
       └─ List (id, boardId, title, position, wipLimit)
            └─ Card (id, listId, title, description, position,
                      labelIds[], assigneeId?, dueDate?, priority?,
                      checklist[], comments[], archivedAt?)
```

- IDs are UUIDs so a future server can accept them unchanged.
- Ordering uses fractional / lexicographic keys, not array indexes.
- Every entity carries `createdAt`, `updatedAt` and optional `deletedAt` for future sync and undo.
- Repository interface (`BoardRepository`, `CardRepository`) hides IndexedDB behind promises; a sync adapter can implement the same contract later.

## Open questions

1. Which visual direction: **01 Neobrutalist**, **02 Precision**, or **03 Familiar**?
2. Keep the working name **Kanso**, or rename before the UI is built?
3. Should v1 support multiple assignees per card, or one?
4. Do we want a calendar view in v1, or is board + list enough?
5. Sprint planning in v1, or plain lists first?
