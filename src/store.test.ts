import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSampleSnapshot } from "./data/seed";
import { emptyFilter } from "./lib/filter";
import { cardsForList, useStore } from "./store";
import { cardByTitle, listByTitle, listTitles, resetStore, titlesIn } from "./test/helpers";

const s = () => useStore.getState();

beforeEach(async () => {
  await resetStore();
});

describe("cards", () => {
  it("adds a card at the bottom of its list and ignores blank titles", () => {
    s().addCard(listByTitle("Backlog").id, "  Plan the launch  ");
    s().addCard(listByTitle("Backlog").id, "   ");
    const titles = titlesIn("Backlog");
    expect(titles.at(-1)).toBe("Plan the launch");
    expect(titles).toHaveLength(5);
  });

  it("updates fields and stamps updatedAt", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().updateCard(card.id, { dueDate: "2026-12-01", description: "Hello" });
    const after = cardByTitle("Pricing page hero copy");
    expect(after.dueDate).toBe("2026-12-01");
    expect(after.description).toBe("Hello");
    expect(after.updatedAt).toBeGreaterThanOrEqual(card.updatedAt);
  });

  it("deletes a card and closes the drawer if it was open", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().openCard(card.id);
    s().deleteCard(card.id);
    expect(s().cards.some((c) => c.id === card.id)).toBe(false);
    expect(s().selectedCardId).toBeNull();
  });

  it("adds comments as separate entries", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().addComment(card.id, "First");
    s().addComment(card.id, "  ");
    s().addComment(card.id, "Second");
    expect(cardByTitle("Pricing page hero copy").comments.map((c) => c.text)).toEqual(["First", "Second"]);
  });
});

describe("moveCard", () => {
  it("moves within a list: down lands after the target, up lands before it", () => {
    const [a, b, c, d] = titlesIn("Backlog");
    // Move the first card to index 2 (after the card currently at index 2).
    s().moveCard(cardByTitle(a).id, listByTitle("Backlog").id, 2);
    expect(titlesIn("Backlog")).toEqual([b, c, a, d]);
    // Move the last card to the very top.
    s().moveCard(cardByTitle(d).id, listByTitle("Backlog").id, 0);
    expect(titlesIn("Backlog")).toEqual([d, b, c, a]);
  });

  it("moves across lists and keeps the source consistent", () => {
    const title = titlesIn("Backlog")[0];
    s().moveCard(cardByTitle(title).id, listByTitle("Done").id, 1);
    expect(titlesIn("Done")[1]).toBe(title);
    expect(titlesIn("Backlog")).not.toContain(title);
  });

  it("drops into an empty list", () => {
    s().addList("Later");
    const title = titlesIn("Backlog")[0];
    s().moveCard(cardByTitle(title).id, listByTitle("Later").id, 0);
    expect(titlesIn("Later")).toEqual([title]);
  });

  it("clamps an out-of-range index to the end", () => {
    const title = titlesIn("Backlog")[0];
    s().moveCard(cardByTitle(title).id, listByTitle("Done").id, 99);
    expect(titlesIn("Done").at(-1)).toBe(title);
  });

  it("survives many repeated inserts at the same spot (fractional positions stay ordered)", () => {
    const listId = listByTitle("Backlog").id;
    const first = titlesIn("Backlog")[0];
    for (let i = 0; i < 30; i++) {
      s().addCard(listId, `n${i}`);
      s().moveCard(cardByTitle(`n${i}`).id, listId, 1); // always right after the first card
    }
    const titles = titlesIn("Backlog");
    expect(titles[0]).toBe(first);
    expect(titles.slice(1, 4)).toEqual(["n29", "n28", "n27"]);
  });
});

describe("lists", () => {
  it("reorders lists with moveList", () => {
    s().moveList(listByTitle("Done").id, 0);
    expect(listTitles()).toEqual(["Done", "Backlog", "In Progress", "In Review"]);
    s().moveList(listByTitle("Done").id, 3);
    expect(listTitles()).toEqual(["Backlog", "In Progress", "In Review", "Done"]);
  });

  it("renames a list, ignoring blanks", () => {
    const id = listByTitle("Backlog").id;
    s().renameList(id, "   ");
    expect(listTitles()[0]).toBe("Backlog");
    s().renameList(id, "Ideas");
    expect(listTitles()[0]).toBe("Ideas");
  });

  it("deleting a list deletes its cards and closes their open drawer", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().openCard(card.id);
    s().deleteList(listByTitle("In Review").id);
    expect(s().cards.some((c) => c.title === "Pricing page hero copy")).toBe(false);
    expect(s().selectedCardId).toBeNull();
    expect(listTitles()).not.toContain("In Review");
  });

  it("adds the three starter lists in one undo step", () => {
    for (const l of [...s().lists]) s().deleteList(l.id);
    const before = s().past.length;
    s().addStarterLists();
    expect(listTitles()).toEqual(["To do", "Doing", "Done"]);
    expect(s().past.length).toBe(before + 1);
  });
});

describe("undo and redo", () => {
  it("undoes and redoes a move", () => {
    const before = titlesIn("Backlog");
    s().moveCard(cardByTitle(before[0]).id, listByTitle("Done").id, 0);
    s().undo();
    expect(titlesIn("Backlog")).toEqual(before);
    s().redo();
    expect(titlesIn("Backlog")).not.toContain(before[0]);
    expect(titlesIn("Done")[0]).toBe(before[0]);
  });

  it("does nothing when there is nothing to undo or redo", () => {
    const snapshot = s().cards;
    s().undo();
    s().redo();
    expect(s().cards).toBe(snapshot);
  });

  it("a new change clears the redo stack", () => {
    s().addCard(listByTitle("Backlog").id, "A");
    s().undo();
    expect(s().future).toHaveLength(1);
    s().addCard(listByTitle("Backlog").id, "B");
    expect(s().future).toHaveLength(0);
  });

  describe("typing coalesces into one step", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 9, 24, 12, 0, 0));
    });
    afterEach(() => vi.useRealTimers());

    it("merges quick edits to the same field, but not slow ones or other fields", () => {
      const id = cardByTitle("Pricing page hero copy").id;
      const start = s().past.length;

      s().updateCard(id, { description: "H" });
      vi.setSystemTime(Date.now() + 300);
      s().updateCard(id, { description: "He" });
      vi.setSystemTime(Date.now() + 300);
      s().updateCard(id, { description: "Hel" });
      expect(s().past.length).toBe(start + 1);

      s().updateCard(id, { dueDate: "2026-12-01" }); // different field: new step
      expect(s().past.length).toBe(start + 2);

      vi.setSystemTime(Date.now() + 5000);
      s().updateCard(id, { dueDate: "2026-12-02" }); // same field but long pause: new step
      expect(s().past.length).toBe(start + 3);

      s().undo();
      expect(cardByTitle("Pricing page hero copy").dueDate).toBe("2026-12-01");
      s().undo();
      s().undo();
      expect(cardByTitle("Pricing page hero copy").description).toBe("");
    });

    it("keeps each comment as its own step", () => {
      const id = cardByTitle("Pricing page hero copy").id;
      s().addComment(id, "one");
      s().addComment(id, "two");
      s().undo();
      expect(cardByTitle("Pricing page hero copy").comments.map((c) => c.text)).toEqual(["one"]);
    });
  });

  it("caps history at 100 steps", () => {
    const listId = listByTitle("Backlog").id;
    for (let i = 0; i < 120; i++) s().addCard(listId, `c${i}`);
    expect(s().past.length).toBe(100);
  });
});

describe("boards", () => {
  it("creates a board with starter lists, makes it active and records it as recent", () => {
    s().createBoard("Roadmap");
    const board = s().boards.find((b) => b.name === "Roadmap")!;
    expect(s().activeBoardId).toBe(board.id);
    expect(listTitles()).toEqual(["To do", "Doing", "Done"]);
    expect(s().recentBoardIds[0]).toBe(board.id);
  });

  it("renames and stars boards", () => {
    const id = s().boards[0].id;
    s().renameBoard(id, "Redesign v2");
    s().toggleStar(id);
    expect(s().boards[0].name).toBe("Redesign v2");
    expect(s().boards[0].starred).toBe(false); // sample starts starred
  });

  it("deleting a board removes its lists and cards but not other boards' data", () => {
    s().createBoard("Scratch");
    const scratch = s().activeBoardId!;
    s().addCard(listByTitle("To do").id, "scratch card");
    const originalCards = s().cards.filter((c) => c.boardId !== scratch).length;

    s().deleteBoard(scratch);
    expect(s().boards.some((b) => b.id === scratch)).toBe(false);
    expect(s().lists.some((l) => l.boardId === scratch)).toBe(false);
    expect(s().cards.some((c) => c.boardId === scratch)).toBe(false);
    expect(s().cards).toHaveLength(originalCards);
    expect(s().activeBoardId).toBe(s().boards[0].id);
    expect(s().recentBoardIds).not.toContain(scratch);
  });

  it("refuses to delete the last remaining board", () => {
    const only = s().boards[0].id;
    s().deleteBoard(only);
    expect(s().boards).toHaveLength(1);
  });

  it("undoing a board creation falls back to a board that exists", () => {
    s().createBoard("Temp");
    s().undo();
    expect(s().boards).toHaveLength(1);
    expect(s().boards.some((b) => b.id === s().activeBoardId)).toBe(true);
  });

  it("undoing a board deletion brings back its lists and cards", () => {
    s().createBoard("Temp");
    const temp = s().activeBoardId!;
    s().addCard(listByTitle("To do").id, "keep me");
    s().deleteBoard(temp);
    s().undo();
    expect(s().cards.some((c) => c.title === "keep me")).toBe(true);
    expect(s().lists.filter((l) => l.boardId === temp)).toHaveLength(3);
  });

  it("selecting a board clears filters and the open card", () => {
    s().createBoard("Other");
    const first = s().boards[0].id;
    s().setFilter({ query: "pricing" });
    s().openCard(s().cards[0].id);
    s().selectBoard(first);
    expect(s().filter).toEqual(emptyFilter);
    expect(s().selectedCardId).toBeNull();
  });

  it("keeps recent boards most-recent-first without duplicates", () => {
    const first = s().boards[0].id;
    s().createBoard("A");
    s().createBoard("B");
    s().selectBoard(first);
    const a = s().boards.find((b) => b.name === "A")!.id;
    s().selectBoard(a);
    const recent = s().recentBoardIds;
    expect(recent[0]).toBe(a);
    expect(new Set(recent).size).toBe(recent.length);
  });
});

describe("members", () => {
  const boardId = () => s().activeBoardId!;

  it("adds a member with a colour, and reuses an existing one case-insensitively", () => {
    const id = s().addMember(boardId(), "Priya")!;
    const again = s().addMember(boardId(), "  priya ");
    expect(again).toBe(id);
    const members = s().boards[0].members;
    expect(members.filter((m) => m.name === "Priya")).toHaveLength(1);
    expect(members.find((m) => m.id === id)!.color).toMatch(/^#/);
    expect(s().addMember(boardId(), "   ")).toBeNull();
  });

  it("removing a member unassigns their cards and resets a filter on them", () => {
    const anya = s().boards[0].members.find((m) => m.name === "Anya")!;
    expect(s().cards.some((c) => c.assigneeId === anya.id)).toBe(true);
    s().setFilter({ assignee: anya.id });
    s().removeMember(boardId(), anya.id);
    expect(s().boards[0].members.some((m) => m.id === anya.id)).toBe(false);
    expect(s().cards.some((c) => c.assigneeId === anya.id)).toBe(false);
    expect(s().filter.assignee).toBe("any");
    // ...and it is one undo step.
    s().undo();
    expect(s().cards.some((c) => c.assigneeId === anya.id)).toBe(true);
  });
});

describe("WIP limits", () => {
  const limitOf = (title: string) => listByTitle(title).wipLimit;

  it("sets, rounds and clears a limit", () => {
    const id = listByTitle("Done").id;
    s().setWipLimit(id, 5);
    expect(limitOf("Done")).toBe(5);
    s().setWipLimit(id, 2.6);
    expect(limitOf("Done")).toBe(3);
    s().setWipLimit(id, undefined);
    expect(limitOf("Done")).toBeUndefined();
  });

  it("ignores values below 1 or not a number", () => {
    const id = listByTitle("Done").id;
    s().setWipLimit(id, 4);
    for (const bad of [0, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
      s().setWipLimit(id, bad);
      // Infinity and NaN clear the limit; below-1 numbers are rejected. Both must never store junk.
      const v = limitOf("Done");
      expect(v === undefined || (Number.isInteger(v) && v >= 1)).toBe(true);
    }
    s().setWipLimit(id, 4);
    s().setWipLimit(id, 0);
    expect(limitOf("Done")).toBe(4);
  });

  it("is one undo step, and setting the same value adds no step", () => {
    const id = listByTitle("Done").id;
    const before = s().past.length;
    s().setWipLimit(id, 6);
    s().setWipLimit(id, 6);
    expect(s().past.length).toBe(before + 1);
    s().undo();
    expect(limitOf("Done")).toBeUndefined();
  });
});

describe("collapsing lists", () => {
  it("toggles a list and is not an undo step", () => {
    const id = listByTitle("Done").id;
    const before = s().past.length;
    s().toggleCollapsed(id);
    expect(listByTitle("Done").collapsed).toBe(true);
    expect(s().past.length).toBe(before);
    s().toggleCollapsed(id);
    expect(listByTitle("Done").collapsed).toBe(false);
  });

  it("undoing another change does not re-open or re-close lists", () => {
    s().addCard(listByTitle("Backlog").id, "Something");
    s().toggleCollapsed(listByTitle("Done").id);
    s().undo(); // undoes the card, from a snapshot taken before the list was collapsed
    expect(s().cards.some((c) => c.title === "Something")).toBe(false);
    expect(listByTitle("Done").collapsed).toBe(true);
    s().redo();
    expect(listByTitle("Done").collapsed).toBe(true);
  });

  it("collapse and expand all only touch the active board", () => {
    s().createBoard("Other");
    const other = s().activeBoardId!;
    s().selectBoard(s().boards[0].id);
    s().setAllCollapsed(true);
    expect(s().lists.filter((l) => l.boardId === s().activeBoardId).every((l) => l.collapsed)).toBe(true);
    expect(s().lists.filter((l) => l.boardId === other).some((l) => l.collapsed)).toBe(false);
    s().setAllCollapsed(false);
    expect(s().lists.filter((l) => l.boardId === s().activeBoardId).some((l) => l.collapsed)).toBe(false);
  });

  it("is remembered after a reload", async () => {
    s().toggleCollapsed(listByTitle("Done").id);
    s().setWipLimit(listByTitle("Backlog").id, 7);
    await new Promise((r) => setTimeout(r, 50));
    useStore.setState({ lists: [], cards: [], boards: [], ready: false });
    await s().init();
    expect(listByTitle("Done").collapsed).toBe(true);
    expect(listByTitle("Backlog").wipLimit).toBe(7);
  });
});

describe("duplicating cards", () => {
  it("puts the copy right below the original with the details but not the comments", () => {
    const original = cardByTitle("Redesign dashboard empty states");
    s().addComment(original.id, "A comment");
    const withComment = cardByTitle("Redesign dashboard empty states");
    const before = titlesIn("In Progress");

    const copyId = s().duplicateCard(original.id)!;
    const copy = s().cards.find((c) => c.id === copyId)!;
    expect(titlesIn("In Progress")).toEqual([before[0], "Redesign dashboard empty states (copy)", ...before.slice(1)]);
    expect(copy.listId).toBe(original.listId);
    expect(copy.description).toBe(original.description);
    expect(copy.assigneeId).toBe(original.assigneeId);
    expect(copy.dueDate).toBe(original.dueDate);
    expect(copy.labelIds).toEqual(original.labelIds);
    expect(copy.comments).toEqual([]);
    expect(withComment.comments).toHaveLength(1);
  });

  it("copies checklist steps as not done, with new ids", () => {
    const original = cardByTitle("Redesign dashboard empty states");
    expect(original.checklist.some((i) => i.done)).toBe(true);
    const copyId = s().duplicateCard(original.id);
    const copy = s().cards.find((c) => c.id === copyId)!;
    expect(copy.checklist.map((i) => i.text)).toEqual(original.checklist.map((i) => i.text));
    expect(copy.checklist.every((i) => !i.done)).toBe(true);
    const originalIds = new Set(original.checklist.map((i) => i.id));
    expect(copy.checklist.some((i) => originalIds.has(i.id))).toBe(false);
    // The original keeps its own progress.
    expect(cardByTitle("Redesign dashboard empty states").checklist.some((i) => i.done)).toBe(true);
  });

  it("places a copy of the last card at the end", () => {
    const last = titlesIn("Backlog").at(-1)!;
    s().duplicateCard(cardByTitle(last).id);
    expect(titlesIn("Backlog").at(-1)).toBe(`${last} (copy)`);
  });

  it("is one undo step and returns null for a missing or archived card", () => {
    const card = cardByTitle("Pricing page hero copy");
    const count = s().cards.length;
    s().duplicateCard(card.id);
    s().undo();
    expect(s().cards).toHaveLength(count);
    expect(s().duplicateCard("nope")).toBeNull();
    s().archiveCard(card.id);
    expect(s().duplicateCard(card.id)).toBeNull();
  });
});

describe("archiving cards", () => {
  it("hides an archived card from its list and restores it in place", () => {
    const before = titlesIn("Backlog");
    const card = cardByTitle(before[1]);
    s().archiveCard(card.id);
    expect(cardsForList(s().cards, listByTitle("Backlog").id).map((c) => c.title)).toEqual(
      before.filter((t) => t !== card.title),
    );
    expect(s().cards.find((c) => c.id === card.id)!.archivedAt).toBeTypeOf("number");
    s().restoreCard(card.id);
    expect(cardsForList(s().cards, listByTitle("Backlog").id).map((c) => c.title)).toEqual(before);
  });

  it("closes the drawer if that card was open, and is one undo step", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().openCard(card.id);
    s().archiveCard(card.id);
    expect(s().selectedCardId).toBeNull();
    s().undo();
    expect(s().cards.find((c) => c.id === card.id)!.archivedAt).toBeUndefined();
  });

  it("archiving twice or restoring a live card does nothing", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().restoreCard(card.id);
    expect(s().past.length).toBe(0);
    s().archiveCard(card.id);
    const stamp = s().cards.find((c) => c.id === card.id)!.archivedAt;
    s().archiveCard(card.id);
    expect(s().cards.find((c) => c.id === card.id)!.archivedAt).toBe(stamp);
    expect(s().past.length).toBe(1);
  });

  it("moveCard indices count only visible cards", () => {
    const [a, b, c] = titlesIn("Backlog");
    s().archiveCard(cardByTitle(b).id);
    // Visible order is now [a, c, d]; moving `a` to index 1 should land after `c`.
    s().moveCard(cardByTitle(a).id, listByTitle("Backlog").id, 1);
    const visible = cardsForList(s().cards, listByTitle("Backlog").id).map((x) => x.title);
    expect(visible[0]).toBe(c);
    expect(visible[1]).toBe(a);
  });

  it("deleting a list removes its archived cards too; deleting an archived card works", () => {
    const keep = cardByTitle("Pricing page hero copy");
    s().archiveCard(keep.id);
    s().deleteCard(keep.id);
    expect(s().cards.some((c) => c.id === keep.id)).toBe(false);

    const other = cardByTitle("Accessibility pass: colour contrast");
    s().archiveCard(other.id);
    s().deleteList(listByTitle("In Review").id);
    expect(s().cards.some((c) => c.id === other.id)).toBe(false);
  });

  it("survives export and import along with collapsed lists", async () => {
    const card = cardByTitle("Pricing page hero copy");
    s().archiveCard(card.id);
    s().toggleCollapsed(listByTitle("Done").id);
    await s().importJson(s().exportJson());
    expect(s().cards.find((c) => c.id === card.id)!.archivedAt).toBeTypeOf("number");
    expect(listByTitle("Done").collapsed).toBe(true);
  });
});

describe("export and import", () => {
  it("round-trips everything, including members and assignees", async () => {
    const json = s().exportJson();
    await resetStore(createSampleSnapshot()); // different ids
    await s().importJson(json);
    const exported = JSON.parse(json);
    expect(s().boards).toEqual(exported.boards);
    expect(s().cards).toHaveLength(exported.cards.length);
    expect(s().cards.some((c) => c.assigneeId)).toBe(true);
  });

  it("rejects invalid files and leaves the current data untouched", async () => {
    const before = s().cards;
    await expect(s().importJson("not json")).rejects.toThrow();
    await expect(s().importJson(JSON.stringify({ version: 1, boards: "nope" }))).rejects.toThrow();
    expect(s().cards).toBe(before);
  });

  it("clears undo history, filters and the open card on import", async () => {
    s().addCard(listByTitle("Backlog").id, "x");
    s().setFilter({ query: "x" });
    await s().importJson(s().exportJson());
    expect(s().past).toHaveLength(0);
    expect(s().future).toHaveLength(0);
    expect(s().filter).toEqual(emptyFilter);
  });
});

describe("persistence", () => {
  it("writes changes through to IndexedDB so a reload would see them", async () => {
    s().addCard(listByTitle("Backlog").id, "Persist me");
    s().renameList(listByTitle("Done").id, "Shipped");
    await new Promise((r) => setTimeout(r, 50)); // let the fire-and-forget writes land
    // init() reads straight from the database, as a page reload would.
    useStore.setState({ cards: [], lists: [], boards: [], ready: false });
    await s().init();
    expect(s().cards.some((c) => c.title === "Persist me")).toBe(true);
    expect(s().lists.some((l) => l.title === "Shipped")).toBe(true);
  });
});
