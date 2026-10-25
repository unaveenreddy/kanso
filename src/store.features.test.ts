import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSampleSnapshot } from "./data/seed";
import { LABEL_NAME_MAX } from "./data/presets";
import {
  archivedCount,
  cardsForList,
  isListFull,
  orderedLists,
  useStore,
  visibleCards,
} from "./store";
import { cardByTitle, listByTitle, listTitles, resetStore, titlesIn } from "./test/helpers";

const s = () => useStore.getState();
const board = () => s().boards.find((b) => b.id === s().activeBoardId)!;

beforeEach(async () => {
  useStore.setState({ notice: null, labelsOpen: false, boardSettingsOpen: false });
  await resetStore();
});

describe("labels", () => {
  it("adds a label with a trimmed, length-capped name; blank names are refused", () => {
    const id = s().addLabel(board().id, `  ${"x".repeat(LABEL_NAME_MAX + 10)}  `, "#ef4444")!;
    const label = board().labels.find((l) => l.id === id)!;
    expect(label.name).toBe("x".repeat(LABEL_NAME_MAX));
    expect(label.color).toBe("#ef4444");
    expect(s().addLabel(board().id, "   ", "#ef4444")).toBeNull();
    expect(s().addLabel("nope", "Ghost", "#ef4444")).toBeNull();
  });

  it("renames and recolours, ignoring blank names and no-ops", () => {
    const label = board().labels.find((l) => l.name === "QA")!;
    const before = s().past.length;
    s().updateLabel(board().id, label.id, { name: "   " });
    s().updateLabel(board().id, label.id, { name: "QA", color: label.color });
    expect(s().past.length).toBe(before);

    s().updateLabel(board().id, label.id, { name: "Testing", color: "#14b8a6" });
    const after = board().labels.find((l) => l.id === label.id)!;
    expect(after).toMatchObject({ name: "Testing", color: "#14b8a6" });
  });

  it("typing a new name coalesces into one undo step", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(2026, 9, 25, 9, 0, 0));
      const label = board().labels.find((l) => l.name === "QA")!;
      const start = s().past.length;
      for (const name of ["T", "Te", "Tes", "Test"]) {
        s().updateLabel(board().id, label.id, { name });
        vi.setSystemTime(Date.now() + 200);
      }
      expect(s().past.length).toBe(start + 1);
      s().undo();
      expect(board().labels.find((l) => l.id === label.id)!.name).toBe("QA");
    } finally {
      vi.useRealTimers();
    }
  });

  it("deleting a label strips it from every card and from an active filter, in one undo step", () => {
    const design = board().labels.find((l) => l.name === "Design")!;
    const using = s().cards.filter((c) => c.labelIds.includes(design.id));
    expect(using.length).toBeGreaterThan(0);
    s().setFilter({ labelIds: [design.id] });
    const before = s().past.length;

    s().deleteLabel(board().id, design.id);
    expect(board().labels.some((l) => l.id === design.id)).toBe(false);
    expect(s().cards.some((c) => c.labelIds.includes(design.id))).toBe(false);
    expect(s().filter.labelIds).toEqual([]);
    expect(s().past.length).toBe(before + 1);

    s().undo();
    expect(board().labels.some((l) => l.id === design.id)).toBe(true);
    expect(s().cards.filter((c) => c.labelIds.includes(design.id))).toHaveLength(using.length);
  });

  it("only touches the board it was asked about", () => {
    s().createBoard("Other");
    const other = s().activeBoardId!;
    const label = s().boards.find((b) => b.id === other)!.labels[0];
    s().selectBoard(s().boards[0].id);
    const sampleCards = s().cards.filter((c) => c.boardId === s().boards[0].id).map((c) => c.labelIds.length);
    s().deleteLabel(other, label.id);
    expect(s().cards.filter((c) => c.boardId === s().boards[0].id).map((c) => c.labelIds.length)).toEqual(sampleCards);
  });
});

describe("WIP block mode", () => {
  const prepare = (title = "In Review", limit = 2) => {
    const id = listByTitle(title).id;
    s().setWipLimit(id, limit);
    s().setWipMode(id, "block");
    return id;
  };

  it("refuses new cards once the list is full, with a notice, and allows them below the limit", () => {
    const id = prepare("In Review", 3); // has 2 cards
    expect(s().addCard(id, "Fits")).toBe(true);
    expect(s().addCard(id, "One too many")).toBe(false);
    expect(titlesIn("In Review")).not.toContain("One too many");
    expect(s().notice?.text).toMatch(/In Review.*full.*limit 3/);
  });

  it("refuses moving a card in from another list, but allows reordering inside the full list", () => {
    const id = prepare("In Review", 2);
    const outsider = titlesIn("Backlog")[0];
    expect(s().moveCard(cardByTitle(outsider).id, id, 0)).toBe(false);
    expect(titlesIn("Backlog")).toContain(outsider);

    const [a, b] = titlesIn("In Review");
    expect(s().moveCard(cardByTitle(b).id, id, 0)).toBe(true);
    expect(titlesIn("In Review")).toEqual([b, a]);
  });

  it("lets cards leave a full or over-full list", () => {
    const id = prepare("Backlog", 1); // already over the limit (4 cards)
    expect(isListFull(listByTitle("Backlog"), s().cards)).toBe(true);
    const card = titlesIn("Backlog")[0];
    expect(s().moveCard(cardByTitle(card).id, listByTitle("Done").id, 0)).toBe(true);
    expect(id).toBe(listByTitle("Backlog").id);
  });

  it("refuses duplicating a card or restoring an archived card into a full list", () => {
    const id = prepare("In Review", 2);
    const card = cardByTitle(titlesIn("In Review")[0]);
    expect(s().duplicateCard(card.id)).toBeNull();

    s().setWipMode(id, "warn");
    s().archiveCard(card.id);
    s().setWipMode(id, "block");
    s().addCard(id, "Took the spot");
    s().setWipLimit(id, 2);
    expect(cardsForList(s().cards, id)).toHaveLength(2);
    expect(s().restoreCard(card.id)).toBe(false);
    expect(s().cards.find((c) => c.id === card.id)!.archivedAt).toBeTypeOf("number");
  });

  it("archived cards don't count toward the limit", () => {
    const id = prepare("In Review", 2);
    s().archiveCard(cardByTitle(titlesIn("In Review")[0]).id);
    expect(s().addCard(id, "Now there is room")).toBe(true);
  });

  it("warn mode (the default) never blocks", () => {
    const id = listByTitle("In Review").id;
    s().setWipLimit(id, 1);
    expect(listByTitle("In Review").wipMode).toBeUndefined();
    expect(s().addCard(id, "Over, but only a warning")).toBe(true);
    expect(isListFull(listByTitle("In Review"), s().cards)).toBe(false);
  });

  it("setWipMode is one undo step and ignores no-ops", () => {
    const id = listByTitle("Done").id;
    s().setWipMode(id, "warn"); // already the default
    expect(s().past.length).toBe(0);
    s().setWipMode(id, "block");
    expect(listByTitle("Done").wipMode).toBe("block");
    s().undo();
    expect(listByTitle("Done").wipMode).toBeUndefined();
  });
});

describe("archiving lists", () => {
  it("hides the list and its cards everywhere, and restores them in place", () => {
    const original = listTitles();
    const total = visibleCards(s().cards, s().lists, s().activeBoardId).length;
    const reviewCards = titlesIn("In Review").length;

    s().archiveList(listByTitle("In Progress").id);
    expect(listTitles()).toEqual(original.filter((t) => t !== "In Progress"));
    expect(orderedLists(s().lists, s().activeBoardId).map((l) => l.title)).not.toContain("In Progress");
    expect(visibleCards(s().cards, s().lists, s().activeBoardId).length).toBe(total - titlesIn("In Progress").length);
    expect(archivedCount(s().cards, s().lists, s().activeBoardId)).toBe(1);

    s().restoreList(listByTitle("In Progress").id);
    expect(listTitles()).toEqual(original);
    expect(visibleCards(s().cards, s().lists, s().activeBoardId).length).toBe(total);
    expect(titlesIn("In Review")).toHaveLength(reviewCards);
  });

  it("keeps the cards inside, closes an open card from that list, and is one undo step", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().openCard(card.id);
    const before = s().past.length;
    s().archiveList(listByTitle("In Review").id);
    expect(s().selectedCardId).toBeNull();
    expect(s().past.length).toBe(before + 1);
    expect(s().cards.some((c) => c.id === card.id)).toBe(true);
    s().undo();
    expect(listTitles()).toContain("In Review");
  });

  it("moveList indices ignore archived lists", () => {
    s().archiveList(listByTitle("In Progress").id);
    // Visible: Backlog, In Review, Done. Move Done to index 1 -> Backlog, Done, In Review.
    s().moveList(listByTitle("Done").id, 1);
    expect(listTitles()).toEqual(["Backlog", "Done", "In Review"]);
  });

  it("a card can't be restored while its list is archived", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().archiveCard(card.id);
    s().archiveList(listByTitle("In Review").id);
    expect(s().restoreCard(card.id)).toBe(false);
    expect(s().notice?.text).toMatch(/Restore the list/);
  });

  it("deleting an archived list removes it and its cards; export/import keeps it archived", async () => {
    s().archiveList(listByTitle("Done").id);
    await s().importJson(s().exportJson());
    expect(listByTitle("Done").archivedAt).toBeTypeOf("number");
    const id = listByTitle("Done").id;
    s().deleteList(id);
    expect(s().lists.some((l) => l.id === id)).toBe(false);
    expect(s().cards.some((c) => c.listId === id)).toBe(false);
  });

  it("setAllCollapsed skips archived lists", () => {
    s().archiveList(listByTitle("Done").id);
    s().setAllCollapsed(true);
    expect(listByTitle("Done").collapsed).toBeFalsy();
    expect(listByTitle("Backlog").collapsed).toBe(true);
  });

  it("cardsForList is per list and visibleCards respects archived cards too", () => {
    s().archiveCard(cardByTitle("Pricing page hero copy").id);
    expect(cardsForList(s().cards, listByTitle("In Review").id)).toHaveLength(1);
    expect(visibleCards(s().cards, s().lists, s().activeBoardId)).toHaveLength(9);
  });
});

describe("board appearance", () => {
  it("updates icon, colour and background, trims the name and refuses a blank one", () => {
    const id = board().id;
    s().updateBoard(id, { icon: "rocket", color: "#3b82f6", background: "tint", name: "  Site v2  " });
    expect(board()).toMatchObject({ icon: "rocket", color: "#3b82f6", background: "tint", name: "Site v2" });
    s().updateBoard(id, { name: "   " });
    expect(board().name).toBe("Site v2");
  });

  it("is undoable, coalesces same-field typing, and skips unchanged values", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(2026, 9, 25, 9, 0, 0));
      const id = board().id;
      const start = s().past.length;
      s().updateBoard(id, { name: board().name }); // unchanged
      expect(s().past.length).toBe(start);
      s().updateBoard(id, { name: "A" });
      vi.setSystemTime(Date.now() + 200);
      s().updateBoard(id, { name: "AB" });
      expect(s().past.length).toBe(start + 1);
      s().updateBoard(id, { icon: "zap" }); // different field -> new step
      expect(s().past.length).toBe(start + 2);
      s().undo();
      expect(board().icon).toBeUndefined();
      s().undo();
      expect(board().name).toBe("Website Redesign");
    } finally {
      vi.useRealTimers();
    }
  });

  it("round-trips through export and import, and old boards without appearance load fine", async () => {
    s().updateBoard(board().id, { icon: "book", color: "#8b5cf6", background: "gradient" });
    await s().importJson(s().exportJson());
    expect(board()).toMatchObject({ icon: "book", color: "#8b5cf6", background: "gradient" });

    const legacy = createSampleSnapshot();
    await s().importJson(JSON.stringify(legacy));
    expect(board().icon).toBeUndefined();
  });
});

describe("duplicating a board", () => {
  it("makes an independent copy with remapped labels, people, lists and cards", () => {
    const source = board();
    s().updateBoard(source.id, { icon: "rocket", color: "#3b82f6", background: "tint" });
    s().addComment(cardByTitle("Pricing page hero copy").id, "private note");
    s().archiveCard(cardByTitle("Brand direction: 3 moodboards").id);
    s().archiveList(listByTitle("Done").id);

    const copyId = s().duplicateBoard(source.id)!;
    const copy = s().boards.find((b) => b.id === copyId)!;
    expect(s().activeBoardId).toBe(copyId);
    expect(copy.name).toBe("Website Redesign (copy)");
    expect(copy).toMatchObject({ icon: "rocket", color: "#3b82f6", background: "tint", starred: false });

    // Nothing is shared with the original.
    const sourceIds = new Set([
      ...s().lists.filter((l) => l.boardId === source.id).map((l) => l.id),
      ...s().cards.filter((c) => c.boardId === source.id).map((c) => c.id),
      ...source.labels.map((l) => l.id),
      ...source.members.map((m) => m.id),
    ]);
    const copyLists = s().lists.filter((l) => l.boardId === copyId);
    const copyCards = s().cards.filter((c) => c.boardId === copyId);
    for (const id of [...copyLists.map((l) => l.id), ...copyCards.map((c) => c.id), ...copy.labels.map((l) => l.id), ...copy.members.map((m) => m.id)]) {
      expect(sourceIds.has(id)).toBe(false);
    }

    // Archived lists/cards are left behind; comments are not copied; checklist starts unchecked.
    expect(copyLists.map((l) => l.title).sort()).toEqual(["Backlog", "In Progress", "In Review"]);
    expect(copyCards.some((c) => c.title === "Brand direction: 3 moodboards")).toBe(false);
    expect(copyCards.every((c) => c.comments.length === 0)).toBe(true);
    expect(copyCards.every((c) => c.checklist.every((i) => !i.done))).toBe(true);

    // Labels and assignees point at the copy's own records.
    const withLabel = copyCards.find((c) => c.title === "Redesign dashboard empty states")!;
    expect(withLabel.labelIds.every((id) => copy.labels.some((l) => l.id === id))).toBe(true);
    expect(copy.members.some((m) => m.id === withLabel.assigneeId)).toBe(true);
    expect(copy.members.find((m) => m.id === withLabel.assigneeId)!.name).toBe("Naveen");
  });

  it("editing the copy leaves the original alone, and the whole thing is one undo step", () => {
    const source = board();
    const before = s().cards.filter((c) => c.boardId === source.id).length;
    const steps = s().past.length;
    const copyId = s().duplicateBoard(source.id)!;
    expect(s().past.length).toBe(steps + 1);

    s().deleteLabel(copyId, s().boards.find((b) => b.id === copyId)!.labels[0].id);
    expect(s().boards.find((b) => b.id === source.id)!.labels).toHaveLength(source.labels.length);

    s().undo();
    s().undo();
    expect(s().boards.some((b) => b.id === copyId)).toBe(false);
    expect(s().cards.filter((c) => c.boardId === source.id)).toHaveLength(before);
  });

  it("returns null for an unknown board and records the copy as recent", () => {
    expect(s().duplicateBoard("nope")).toBeNull();
    const id = s().duplicateBoard(board().id)!;
    expect(s().recentBoardIds[0]).toBe(id);
  });
});

describe("archiving boards", () => {
  it("refuses to archive the only active board, with a notice", () => {
    s().archiveBoard(board().id);
    expect(board().archivedAt).toBeUndefined();
    expect(s().notice?.text).toMatch(/at least one active board/);
  });

  it("archives the active board, switches to another and forgets it as recent", () => {
    const first = board().id;
    s().createBoard("Second");
    const second = s().activeBoardId!;
    s().archiveBoard(second);
    expect(s().boards.find((b) => b.id === second)!.archivedAt).toBeTypeOf("number");
    expect(s().activeBoardId).toBe(first);
    expect(s().recentBoardIds).not.toContain(second);
  });

  it("restores a board, and an archived board can be deleted even when it is not the last", () => {
    s().createBoard("Second");
    const second = s().activeBoardId!;
    s().archiveBoard(second);
    s().restoreBoard(second);
    expect(s().boards.find((b) => b.id === second)!.archivedAt).toBeUndefined();
    s().archiveBoard(second);
    s().deleteBoard(second);
    expect(s().boards.some((b) => b.id === second)).toBe(false);
  });

  it("the last active board can't be deleted even if archived boards exist", () => {
    s().createBoard("Second");
    const second = s().activeBoardId!;
    s().archiveBoard(second);
    const only = s().boards.find((b) => !b.archivedAt)!.id;
    s().deleteBoard(only);
    expect(s().boards.some((b) => b.id === only)).toBe(true);
  });

  it("undoing an archive brings the board back, and init never opens an archived board", async () => {
    s().createBoard("Second");
    const second = s().activeBoardId!;
    s().archiveBoard(second);
    s().undo();
    expect(s().boards.find((b) => b.id === second)!.archivedAt).toBeUndefined();

    s().archiveBoard(second);
    await new Promise((r) => setTimeout(r, 50)); // let the fire-and-forget writes land
    useStore.setState({ boards: [], lists: [], cards: [], ready: false });
    await s().init();
    expect(s().activeBoardId).not.toBe(second);
    expect(s().boards.find((b) => b.id === s().activeBoardId)!.archivedAt).toBeUndefined();
  });
});

describe("notices", () => {
  it("archive notices offer Undo, and Undo works only while nothing else has changed", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().archiveCard(card.id);
    expect(s().notice?.text).toBe("Card archived.");
    s().notice!.action!.run();
    expect(s().cards.find((c) => c.id === card.id)!.archivedAt).toBeUndefined();

    s().archiveCard(card.id);
    const stale = s().notice!.action!;
    s().addCard(listByTitle("Backlog").id, "Made after archiving");
    stale.run(); // must not undo the newer change
    expect(titlesIn("Backlog")).toContain("Made after archiving");
    expect(s().cards.find((c) => c.id === card.id)!.archivedAt).toBeTypeOf("number");
  });

  it("notify replaces the current notice and dismiss clears it", () => {
    s().notify("One");
    const first = s().notice!.id;
    s().notify("Two");
    expect(s().notice).toMatchObject({ text: "Two" });
    expect(s().notice!.id).toBeGreaterThan(first);
    s().dismissNotice();
    expect(s().notice).toBeNull();
  });
});

afterEach(() => vi.useRealTimers());
