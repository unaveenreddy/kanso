import { beforeEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { createSampleSnapshot } from "./seed";
import { IndexedDbRepository, snapshotSchema } from "./repository";

describe("snapshotSchema", () => {
  it("accepts a valid snapshot", () => {
    expect(snapshotSchema.safeParse(createSampleSnapshot()).success).toBe(true);
  });

  it("upgrades boards from older exports that have no members", () => {
    const old = JSON.parse(JSON.stringify(createSampleSnapshot()));
    delete old.boards[0].members;
    for (const c of old.cards) delete c.assigneeId;
    const parsed = snapshotSchema.parse(old);
    expect(parsed.boards[0].members).toEqual([]);
  });

  it("rejects a wrong version, missing arrays and wrongly typed fields", () => {
    const good = createSampleSnapshot();
    expect(snapshotSchema.safeParse({ ...good, version: 2 }).success).toBe(false);
    expect(snapshotSchema.safeParse({ version: 1, boards: [], lists: [] }).success).toBe(false);
    const bad = JSON.parse(JSON.stringify(good));
    bad.cards[0].position = "first";
    expect(snapshotSchema.safeParse(bad).success).toBe(false);
  });

  it("does not let unexpected top-level junk through as data", () => {
    const parsed = snapshotSchema.parse({ ...createSampleSnapshot(), __proto_pollution: { x: 1 } });
    expect(Object.keys(parsed).sort()).toEqual(["boards", "cards", "lists", "version"]);
  });
});

describe("IndexedDbRepository", () => {
  let repo: IndexedDbRepository;

  beforeEach(() => {
    // A brand-new in-memory database per test; the name keeps it unique too.
    globalThis.indexedDB = new IDBFactory();
    repo = new IndexedDbRepository(`test-${Math.random()}`);
  });

  it("starts empty", async () => {
    const snap = await repo.loadAll();
    expect(snap).toEqual({ version: 1, boards: [], lists: [], cards: [] });
  });

  it("round-trips a snapshot through replaceAll and loadAll", async () => {
    const sample = createSampleSnapshot();
    await repo.replaceAll(sample);
    const loaded = await repo.loadAll();
    expect(loaded.boards).toEqual(sample.boards);
    expect(loaded.lists).toHaveLength(sample.lists.length);
    expect(loaded.cards).toHaveLength(sample.cards.length);
  });

  it("replaceAll discards what was there before", async () => {
    await repo.replaceAll(createSampleSnapshot());
    const second = createSampleSnapshot();
    await repo.replaceAll(second);
    const loaded = await repo.loadAll();
    expect(loaded.boards.map((b) => b.id)).toEqual([second.boards[0].id]);
    expect(loaded.cards).toHaveLength(second.cards.length);
  });

  it("puts and deletes individual records", async () => {
    const sample = createSampleSnapshot();
    await repo.replaceAll(sample);
    const card = { ...sample.cards[0], title: "Renamed" };
    await repo.putCard(card);
    await repo.deleteCard(sample.cards[1].id);
    await repo.deleteList(sample.lists[3].id);
    const loaded = await repo.loadAll();
    expect(loaded.cards.find((c) => c.id === card.id)?.title).toBe("Renamed");
    expect(loaded.cards.some((c) => c.id === sample.cards[1].id)).toBe(false);
    expect(loaded.lists.some((l) => l.id === sample.lists[3].id)).toBe(false);
  });

  it("deleteBoard removes only the board record", async () => {
    const sample = createSampleSnapshot();
    await repo.replaceAll(sample);
    await repo.deleteBoard(sample.boards[0].id);
    const loaded = await repo.loadAll();
    expect(loaded.boards).toEqual([]);
    expect(loaded.lists.length).toBe(sample.lists.length);
  });

  it("gives boards saved before members existed an empty members list", async () => {
    const sample = createSampleSnapshot();
    const legacy = { ...sample.boards[0] } as Partial<(typeof sample.boards)[number]>;
    delete legacy.members;
    await repo.putBoard(legacy as (typeof sample.boards)[number]);
    const loaded = await repo.loadAll();
    expect(loaded.boards[0].members).toEqual([]);
  });
});
