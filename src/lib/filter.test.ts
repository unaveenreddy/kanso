import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Board, Card } from "../types";
import { emptyFilter, isFiltering, matchesFilter, type Filter } from "./filter";

const board: Board = {
  id: "b1",
  name: "Test",
  labels: [
    { id: "l-design", name: "Design", color: "#f0f" },
    { id: "l-qa", name: "QA", color: "#fa0" },
  ],
  members: [
    { id: "m-anya", name: "Anya", color: "#00f" },
    { id: "m-milo", name: "Milo", color: "#0f0" },
  ],
  starred: false,
  createdAt: 0,
  updatedAt: 0,
};

const card = (over: Partial<Card> = {}): Card => ({
  id: "c1",
  boardId: "b1",
  listId: "list1",
  title: "Write the pricing copy",
  description: "",
  position: 1000,
  labelIds: [],
  checklist: [],
  comments: [],
  createdAt: 0,
  updatedAt: 0,
  ...over,
});

const f = (patch: Partial<Filter>): Filter => ({ ...emptyFilter, ...patch });

describe("isFiltering", () => {
  it("is false for the empty filter and for whitespace-only search", () => {
    expect(isFiltering(emptyFilter)).toBe(false);
    expect(isFiltering(f({ query: "   " }))).toBe(false);
  });

  it("is true when any criterion is set", () => {
    expect(isFiltering(f({ query: "x" }))).toBe(true);
    expect(isFiltering(f({ labelIds: ["l-qa"] }))).toBe(true);
    expect(isFiltering(f({ due: "today" }))).toBe(true);
    expect(isFiltering(f({ assignee: "none" }))).toBe(true);
  });
});

describe("matchesFilter: text search", () => {
  it("matches title case-insensitively", () => {
    expect(matchesFilter(card(), board, f({ query: "PRICING" }))).toBe(true);
    expect(matchesFilter(card(), board, f({ query: "roadmap" }))).toBe(false);
  });

  it("searches description, checklist items, comments, label names and assignee name", () => {
    const c = card({
      description: "Needs the new brand voice",
      checklist: [{ id: "i1", text: "Collect screenshots", done: false }],
      comments: [{ id: "k1", text: "Ping legal before launch", createdAt: 0 }],
      labelIds: ["l-design"],
      assigneeId: "m-anya",
    });
    for (const q of ["brand voice", "screenshots", "legal", "design", "anya"]) {
      expect(matchesFilter(c, board, f({ query: q }))).toBe(true);
    }
  });

  it("requires the whole phrase to appear", () => {
    expect(matchesFilter(card(), board, f({ query: "pricing roadmap" }))).toBe(false);
  });
});

describe("matchesFilter: labels", () => {
  it("matches a card that has ANY of the chosen labels", () => {
    const c = card({ labelIds: ["l-qa"] });
    expect(matchesFilter(c, board, f({ labelIds: ["l-design", "l-qa"] }))).toBe(true);
    expect(matchesFilter(c, board, f({ labelIds: ["l-design"] }))).toBe(false);
  });

  it("excludes unlabelled cards when a label filter is on", () => {
    expect(matchesFilter(card(), board, f({ labelIds: ["l-qa"] }))).toBe(false);
  });
});

describe("matchesFilter: assignee", () => {
  it("filters to one member", () => {
    const c = card({ assigneeId: "m-milo" });
    expect(matchesFilter(c, board, f({ assignee: "m-milo" }))).toBe(true);
    expect(matchesFilter(c, board, f({ assignee: "m-anya" }))).toBe(false);
  });

  it("'none' keeps only unassigned cards", () => {
    expect(matchesFilter(card(), board, f({ assignee: "none" }))).toBe(true);
    expect(matchesFilter(card({ assigneeId: "m-anya" }), board, f({ assignee: "none" }))).toBe(false);
  });
});

describe("matchesFilter: due dates", () => {
  beforeEach(() => {
    // Only Date is faked so promises and IndexedDB keep working.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 24, 12, 0, 0)); // 24 Oct 2026, local time
  });
  afterEach(() => vi.useRealTimers());

  const due = (d: string) => card({ dueDate: d });

  it("overdue means before today", () => {
    expect(matchesFilter(due("2026-10-23"), board, f({ due: "overdue" }))).toBe(true);
    expect(matchesFilter(due("2026-10-24"), board, f({ due: "overdue" }))).toBe(false);
  });

  it("today matches only today", () => {
    expect(matchesFilter(due("2026-10-24"), board, f({ due: "today" }))).toBe(true);
    expect(matchesFilter(due("2026-10-25"), board, f({ due: "today" }))).toBe(false);
  });

  it("week covers today through 7 days ahead, not past or later", () => {
    expect(matchesFilter(due("2026-10-24"), board, f({ due: "week" }))).toBe(true);
    expect(matchesFilter(due("2026-10-31"), board, f({ due: "week" }))).toBe(true);
    expect(matchesFilter(due("2026-11-01"), board, f({ due: "week" }))).toBe(false);
    expect(matchesFilter(due("2026-10-23"), board, f({ due: "week" }))).toBe(false);
  });

  it("'none' keeps only cards without a due date; other options exclude them", () => {
    expect(matchesFilter(card(), board, f({ due: "none" }))).toBe(true);
    expect(matchesFilter(due("2026-10-24"), board, f({ due: "none" }))).toBe(false);
    expect(matchesFilter(card(), board, f({ due: "today" }))).toBe(false);
  });
});

describe("matchesFilter: combined", () => {
  it("applies every criterion together", () => {
    const c = card({ labelIds: ["l-qa"], assigneeId: "m-anya" });
    expect(matchesFilter(c, board, f({ query: "pricing", labelIds: ["l-qa"], assignee: "m-anya" }))).toBe(true);
    expect(matchesFilter(c, board, f({ query: "pricing", labelIds: ["l-qa"], assignee: "m-milo" }))).toBe(false);
  });
});
