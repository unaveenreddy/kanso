# Accessibility and device testing

Last audited: 24 Oct 2026, against the app as built in this repo.

## What was checked automatically

| Check | How | Result |
|---|---|---|
| Colour contrast of every text/background pair, both themes, label chips, avatars | `src/test/contrast.test.ts` (runs with `npm test`) | All pairs >= 4.5:1; primary icon >= 3:1 |
| axe-core 4.10.2 (WCAG 2.0/2.1/2.2 A and AA plus best-practice rules) | Run by hand in the browser against the live app | 0 violations in every state below |
| Page-level horizontal scroll at 375px | Measured in the browser | None |
| One tab stop per card (no nested focusable controls) | Measured in the browser | Pass |

axe states covered: board (light, dark, with welcome banner), list view (light, dark), card drawer (light, dark), command palette, shortcuts dialog, board popover (with and without the Recent group), new board with empty columns, board with no lists (light, dark), and at phone width: board, list view, drawer and palette.

axe finds roughly a third of real accessibility problems. Passing it is not the same as being accessible; the manual checks below still apply.

To repeat the axe run: open the app, paste the contents of https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js into the console (or add it as a script tag), then run `await axe.run()`.

Added later (24 Oct 2026): the list options popover (over limit), collapsed list strips (light and dark), the card drawer with Duplicate/Archive buttons (dark), and the archived-cards dialog (light and dark) were also run through axe with 0 violations. The new popover was **not** checked at phone width (the emulation didn't apply in that session); its CSS caps it at 80% of the screen width, but please confirm on a real phone.

**Now automated (25 Oct 2026):** the axe scan is a permanent Playwright test, `e2e/a11y.spec.ts` (`npm run test:e2e`), covering the board, list view, welcome banner, card drawer (write and Markdown preview), command palette, shortcuts, archived, labels and board-settings dialogs, board picker with archived boards, list options (block mode), collapsed list, empty board, the toast, a coloured gradient board, and the phone layout; all in light and dark. It uses axe-core 4.14, which also enforces the WCAG 2.5.3 "label in name" rule. Real mouse, keyboard and touch input is exercised by `drag.spec.ts`, `touch.spec.ts` and `touch-tablet.spec.ts` in Microsoft Edge.

**Found by those tests and fixed:** the Enter-key bug on cards, a duplicate focusable card while dragging, lost "Picked up" announcements, same-column arrow-key targeting, page-wide sideways scroll caused by hidden text escaping a scroller, card names that reordered their visible text, link and Undo text that failed contrast in dark mode, an unlabeled Markdown task checkbox, a skipped heading level in rendered Markdown, and a doubled accessible name on colour swatches. Contrast of every selectable colour (label chips and board tints) is guarded by `src/test/contrast.test.ts`.

## What was fixed in this pass

- Cards were an `<article>` with `role="button"` containing a heading, and had two nested focusable elements. They are now one `div role="button"` with a single tab stop.
- A card's spoken name now includes its details, for example "Open card: Write copy (Content; due Nov 3; assigned to Sana; 3 of 6 checklist items done)". Before it was the title only.
- Drag and drop is announced in plain language instead of internal ids: "Picked up card X", "card X is over card Y in In Progress", "Dropped card X…", "Move cancelled…". Instructions are read when a card or list grip gets focus.
- Dialogs (card drawer, command palette, shortcuts) trap Tab inside, move focus in when they open and return it to where it was when they close (`src/lib/useDialog.ts`).
- The board switcher used the ARIA `menu` role for content that includes text fields and buttons. It is now a disclosure popover with arrow-key navigation, Escape to close and focus returned to its button.
- Filter and view controls are in a labelled `search` landmark; there is a "Skip to board" link and one `h1`.
- Muted and faint text colours, danger red, label chip text (light theme), dark-theme primary blue and three avatar colours were darkened or lightened to pass 4.5:1.
- Inactive label filter chips no longer fade with opacity (which dropped them below contrast); the selected state is a ring.
- Heading levels no longer skip.

## Known limits

- Colour is not the only signal for due dates (the label says "Today", "Tomorrow" or the date), but overdue cards share a red style with "Today". The text differs; the colour does not.
- The screen-reader behaviour above was reasoned from the markup and from dnd-kit's live-region output, and the live-region text was read back in the browser. It has not been tried with a real screen reader (NVDA, JAWS, VoiceOver, TalkBack).
- Touch drag was verified with synthetic touch events, not on a physical device.
- No automated drag-and-drop browser tests (Playwright) yet; drag flows were checked by hand.
- Windows High Contrast mode has not been viewed (see the status table); 200% and 400% zoom were checked only by simulating the narrower viewport, not with real browser zoom.

## Status of the manual checks (24 Oct 2026)

| Check | Status | Notes |
|---|---|---|
| Browser zoom 200% | **Done (simulated)** | Tested by shrinking the viewport to 512px wide (the same layout width as 200% zoom on a 1024px window): no page-level sideways scroll, no clipped content, axe clean on board, list view and drawer, palette fits. |
| Reflow at 400% zoom (WCAG 1.4.10) | **Done (simulated)** | 320px wide: no page-level sideways scroll (columns and the list table scroll inside their own areas, which is allowed), axe clean on board, list view and drawer; the board popover (12–308px) and list options popover (10–260px) fit on screen. |
| Windows High Contrast / forced colours | **Fixed, not seen** | Reviewed the markup: selected label chips, the active view button, the highlighted palette option, the current board and the drop-target column showed state only through a box-shadow or background, which this mode removes. Added a `@media (forced-colors: active)` block in `src/index.css` that outlines buttons and gives "on" states a heavy system-colour outline. I could not turn on forced-colours mode in this environment, so this has **not been viewed**. Please look at it once on Windows (Settings > Accessibility > Contrast themes). |
| `crypto.randomUUID` on plain http | **Fixed** | It only exists on https or localhost. IDs now fall back to `getRandomValues` (tested), so opening the app on a LAN address over http works. |
| Real phone and tablet | **Needs a person** | See the checklist below. |
| Real screen reader | **Needs a person** | See the checklist below. |
| Firefox, Safari, Edge | **Needs a person** | Only Chromium was available. Expected support floor, from Tailwind 4 and the CSS used (`color-mix`, `@layer`, `@property`): Chrome/Edge 111+, Safari 16.4+, Firefox 128+. Older browsers will not render the styles correctly. |

## Manual checklist: screen reader

Try one of NVDA (Windows, free), VoiceOver (Mac/iOS) or TalkBack (Android).

- [ ] Tab reaches the skip link first; activating it moves to the board.
- [ ] A card is announced with its title, labels, due date, assignee and counts, and as a button.
- [ ] Space on a card announces "Picked up card…"; arrow keys announce where it is; Space drops it and announces the result; Escape announces the cancel.
- [ ] The grip button on a list announces as "Reorder list <name>" and can move the list the same way.
- [ ] Opening a card announces a dialog; Tab stays inside; Escape closes it and focus returns to the card.
- [ ] `Ctrl+K` opens the palette; the highlighted command is announced as you arrow through; Enter runs it.
- [ ] `?` opens the shortcuts list and it can be read as a list of terms and keys.
- [ ] The board picker opens with Enter, arrows move between boards, Escape closes and returns to the button.

## Manual checklist: real devices

Use a real phone and a real tablet if possible (iPhone Safari and Android Chrome cover most users).

- [ ] Swiping the board sideways scrolls it; it does not start dragging a card.
- [ ] Press and hold a card for about a fifth of a second, then drag it to another list; it drops where expected.
- [ ] Dragging near the screen edge scrolls the board so far-away lists can be reached.
- [ ] Press and hold the grip on a list; dragging reorders lists.
- [ ] Tapping a card opens the drawer; the drawer fills the screen; the Close button is easy to hit.
- [ ] Tapping into a text field does not zoom the page (iOS), and the keyboard does not hide the field you are typing in.
- [ ] The page does not scroll sideways, and the bottom of the board is not hidden under the browser's address bar.
- [ ] Buttons (undo, redo, theme, export, import, view switch) are easy to hit with a thumb.
- [ ] Export downloads a JSON file and Import accepts it.
- [ ] Rotate the device; the layout recovers.
- [ ] Dark theme follows the system setting on first visit; the toggle overrides it and is remembered.
- [ ] With the device offline, the app still opens and changes still save (after the first load).

## Manual checklist: desktop browsers

- [ ] Chrome, Firefox, Safari and Edge: drag with the mouse, keyboard moves, palette, shortcuts, export/import.
- [x] Browser zoom at 200% and 400% (simulated, see the status table); please repeat once with real zoom.
- [ ] Windows High Contrast / forced colours: focus rings and card edges stay visible, and these show a visible "on" state: label filter chips, the Board/List switch, the highlighted palette option, the current board in the picker, the column a card is being dragged over.
