# Kanso

A local-first kanban app for people who want a fast, calm board without signing up for a service.

**Status: v1 feature-complete**, pending manual checks on real devices and a screen reader. Direction: **02 Precision** (Vite + React + TypeScript + Tailwind v4). Boards, lists and cards with drag and drop (mouse, touch, keyboard), card drawer with assignee/labels/due date/checklist/comments, board and list views, search and filters, undo/redo, light/dark theme, command palette and shortcuts, board management, onboarding and empty states, IndexedDB persistence and JSON export/import.

## Run the app

```bash
npm install
npm run dev      # development server
npm test         # ~300 unit and component tests (Vitest)
npm run test:e2e # ~55 real-browser tests, including the production build (Playwright, uses Edge)
npm run build    # type-check and production build
```

Putting it online (Vercel), installing it as an app, and keeping your data safe: [`docs/deploying.md`](docs/deploying.md).

Accessibility audit notes and manual test checklists: [`docs/accessibility-and-devices.md`](docs/accessibility-and-devices.md).

Defaults confirmed: name stays Kanso, one assignee per card, board + list views only, plain lists (no sprints) in v1.

## Preview the directions

Open [`design/style-options.html`](design/style-options.html) in a browser.

- Switch directions with the buttons at the top, or keys `1` / `2` / `3`
- Click any card to open the card-detail drawer
- The same 12 cards are used in all three directions so the comparison is fair
- Deep link to a direction: `style-options.html#clean` (also `#brutal`, `#atlassian`)

### The three directions

| # | Direction | Feel |
|---|---|---|
| 01 | **Neobrutalist** | Chunky borders, hard shadows, loud labels, zero radius |
| 02 | **Precision** | Neutral surfaces, one blue accent, quiet depth, Linear-adjacent |
| 03 | **Familiar** | Jira/Trello vocabulary, enterprise blue, dark global nav, dense |

## Decisions locked

- **Scope:** local-first, single user; data layer structured for sync later
- **Stack:** Vite + React + TypeScript + Tailwind CSS
- **Storage:** IndexedDB behind a repository interface
- **Portability:** JSON export / import from day one

## Next steps

1. Run the manual checks in [`docs/accessibility-and-devices.md`](docs/accessibility-and-devices.md) (real phone and tablet, a screen reader, Firefox/Safari, Windows High Contrast).
2. Then post-v1 features from [`docs/features.md`](docs/features.md): calendar and timeline views, sprints, automations, accounts and sync, insights.

## Project docs

- [`HANDOFF.md`](HANDOFF.md) — session handoff: conversation, decisions, feature summary, next steps
- [`docs/features.md`](docs/features.md) — full feature list, v1 cut, data model sketch, open questions
- [`design/style-options.html`](design/style-options.html) — interactive visual comparison
