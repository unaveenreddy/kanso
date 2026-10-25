import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { z } from "zod";
import type { Board, Card, Id, List, Snapshot } from "../types";

/** Storage contract. A sync adapter can implement this later. */
export interface Repository {
  loadAll(): Promise<Snapshot>;
  putBoard(board: Board): Promise<void>;
  putList(list: List): Promise<void>;
  putCard(card: Card): Promise<void>;
  deleteBoard(id: Id): Promise<void>;
  deleteList(id: Id): Promise<void>;
  deleteCard(id: Id): Promise<void>;
  replaceAll(snapshot: Snapshot): Promise<void>;
}

// Zod's "JIT" mode probes whether `new Function` is allowed. Under our content-security-policy
// (no 'unsafe-eval') that probe is reported as a violation even though it is caught, and the data is
// far too small for JIT to matter, so switch it off.
z.config({ jitless: true });

const labelSchema = z.object({ id: z.string(), name: z.string(), color: z.string() });
const memberSchema = z.object({ id: z.string(), name: z.string(), color: z.string() });

export const snapshotSchema = z.object({
  version: z.literal(1),
  boards: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      labels: z.array(labelSchema),
      // Older exports and saved boards predate members.
      members: z.array(memberSchema).default([]),
      icon: z.string().optional(),
      color: z.string().optional(),
      background: z.enum(["none", "tint", "gradient"]).optional(),
      archivedAt: z.number().optional(),
      starred: z.boolean(),
      createdAt: z.number(),
      updatedAt: z.number(),
    }),
  ),
  lists: z.array(
    z.object({
      id: z.string(),
      boardId: z.string(),
      title: z.string(),
      position: z.number(),
      wipLimit: z.number().optional(),
      wipMode: z.enum(["warn", "block"]).optional(),
      archivedAt: z.number().optional(),
      collapsed: z.boolean().optional(),
      createdAt: z.number(),
      updatedAt: z.number(),
    }),
  ),
  cards: z.array(
    z.object({
      id: z.string(),
      boardId: z.string(),
      listId: z.string(),
      title: z.string(),
      description: z.string(),
      position: z.number(),
      labelIds: z.array(z.string()),
      assigneeId: z.string().optional(),
      dueDate: z.string().optional(),
      archivedAt: z.number().optional(),
      checklist: z.array(z.object({ id: z.string(), text: z.string(), done: z.boolean() })),
      comments: z.array(z.object({ id: z.string(), text: z.string(), createdAt: z.number() })),
      createdAt: z.number(),
      updatedAt: z.number(),
    }),
  ),
});

interface KansoDB extends DBSchema {
  boards: { key: Id; value: Board };
  lists: { key: Id; value: List };
  cards: { key: Id; value: Card };
}

export class IndexedDbRepository implements Repository {
  private db: Promise<IDBPDatabase<KansoDB>>;

  constructor(name = "kanso") {
    this.db = openDB<KansoDB>(name, 1, {
      upgrade(db) {
        db.createObjectStore("boards", { keyPath: "id" });
        db.createObjectStore("lists", { keyPath: "id" });
        db.createObjectStore("cards", { keyPath: "id" });
      },
    });
  }

  async loadAll(): Promise<Snapshot> {
    const db = await this.db;
    const [boards, lists, cards] = await Promise.all([
      db.getAll("boards"),
      db.getAll("lists"),
      db.getAll("cards"),
    ]);
    // Boards saved before members existed have no `members` field.
    return { version: 1, boards: boards.map((b) => ({ ...b, members: b.members ?? [] })), lists, cards };
  }

  async putBoard(board: Board) {
    await (await this.db).put("boards", board);
  }
  async putList(list: List) {
    await (await this.db).put("lists", list);
  }
  async putCard(card: Card) {
    await (await this.db).put("cards", card);
  }
  async deleteBoard(id: Id) {
    await (await this.db).delete("boards", id);
  }
  async deleteList(id: Id) {
    await (await this.db).delete("lists", id);
  }
  async deleteCard(id: Id) {
    await (await this.db).delete("cards", id);
  }

  async replaceAll(snapshot: Snapshot) {
    const db = await this.db;
    const tx = db.transaction(["boards", "lists", "cards"], "readwrite");
    await Promise.all([
      tx.objectStore("boards").clear(),
      tx.objectStore("lists").clear(),
      tx.objectStore("cards").clear(),
    ]);
    await Promise.all([
      ...snapshot.boards.map((b) => tx.objectStore("boards").put(b)),
      ...snapshot.lists.map((l) => tx.objectStore("lists").put(l)),
      ...snapshot.cards.map((c) => tx.objectStore("cards").put(c)),
    ]);
    await tx.done;
  }
}
