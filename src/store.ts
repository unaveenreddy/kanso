import { create } from "zustand";
import { IndexedDbRepository, snapshotSchema, type Repository } from "./data/repository";
import { LABEL_NAME_MAX } from "./data/presets";
import { createSampleSnapshot, defaultLabels, makeMember, uid } from "./data/seed";
import { DAY_MS, DEFAULT_INTERVAL_DAYS, downloadBackup } from "./lib/backup";
import { emptyFilter, type Filter } from "./lib/filter";
import type { Board, Card, Id, Label, List, Snapshot } from "./types";

const repo: Repository = new IndexedDbRepository();

export type View = "board" | "list";

const VIEW_KEY = "kanso-view";
const RECENT_KEY = "kanso-recent-boards";
const RECENT_LIMIT = 5;

// localStorage can be missing (tests, SSR) or blocked; these preferences are best-effort.
const readPref = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writePref = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
};
const LAST_BACKUP_KEY = "kanso-last-backup";
const BACKUP_INTERVAL_KEY = "kanso-backup-interval";
const BACKUP_SNOOZE_KEY = "kanso-backup-snooze";
const FIRST_SEEN_KEY = "kanso-first-seen";

const readNumber = (key: string): number | null => {
  const raw = readPref(key);
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : null;
};

/** When this browser first opened Kanso; recorded once, so the "never backed up" reminder has a start date. */
const readFirstSeen = (): number => {
  const seen = readNumber(FIRST_SEEN_KEY);
  if (seen !== null) return seen;
  const now = Date.now();
  writePref(FIRST_SEEN_KEY, String(now));
  return now;
};

const readRecent = (): Id[] => {
  try {
    const parsed: unknown = JSON.parse(readPref(RECENT_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is Id => typeof x === "string") : [];
  } catch {
    return [];
  }
};

interface Doc {
  boards: Board[];
  lists: List[];
  cards: Card[];
}

const HISTORY_LIMIT = 100;
const COALESCE_MS = 1000;

/** A short message shown in the toast, optionally with one action (usually Undo). */
export interface Notice {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

interface State extends Doc {
  ready: boolean;
  loadError: string | null;
  activeBoardId: Id | null;
  selectedCardId: Id | null;
  filter: Filter;
  view: View;
  recentBoardIds: Id[];
  paletteOpen: boolean;
  /** Command to start in when the palette opens (e.g. "new-card"). */
  paletteStart: string | null;
  shortcutsOpen: boolean;
  archiveOpen: boolean;
  labelsOpen: boolean;
  boardSettingsOpen: boolean;
  dataOpen: boolean;
  notice: Notice | null;

  /** Backup reminders. Times are ms since epoch; stored in localStorage, not in the board data. */
  lastBackupAt: number | null;
  firstSeenAt: number;
  backupIntervalDays: number;
  backupSnoozedUntil: number;
  /** true = the browser promised not to clear Kanso's data automatically; null = unknown or unsupported. */
  storagePersisted: boolean | null;
  storageUsage: number | null;

  past: Doc[];
  future: Doc[];
  lastEdit: { key: string; at: number } | null;

  init(): Promise<void>;
  selectBoard(id: Id): void;
  createBoard(name: string): void;
  renameBoard(id: Id, name: string): void;
  /** Name, icon, colour and canvas background in one place; one undo step per field edit. */
  updateBoard(id: Id, patch: Partial<Pick<Board, "name" | "icon" | "color" | "background">>): void;
  toggleStar(id: Id): void;
  duplicateBoard(id: Id): Id | null;
  archiveBoard(id: Id): void;
  restoreBoard(id: Id): void;
  deleteBoard(id: Id): void;
  openCard(id: Id | null): void;
  setFilter(patch: Partial<Filter>): void;
  clearFilter(): void;
  setView(view: View): void;
  openPalette(start?: string): void;
  closePalette(): void;
  setShortcutsOpen(open: boolean): void;
  setArchiveOpen(open: boolean): void;
  setLabelsOpen(open: boolean): void;
  setBoardSettingsOpen(open: boolean): void;
  setDataOpen(open: boolean): void;
  /** Saves everything as a JSON file and remembers when, so reminders know. */
  exportBackup(): void;
  snoozeBackup(days: number): void;
  setBackupInterval(days: number): void;
  /** Reads whether the browser protects our data, and how much space it uses. */
  refreshStorageStatus(): Promise<void>;
  /** Asks the browser not to clear our data automatically. Returns whether it agreed. */
  requestPersistence(): Promise<boolean>;
  notify(text: string, action?: Notice["action"]): void;
  dismissNotice(): void;

  addMember(boardId: Id, name: string): Id | null;
  removeMember(boardId: Id, memberId: Id): void;

  addLabel(boardId: Id, name: string, color: string): Id | null;
  updateLabel(boardId: Id, labelId: Id, patch: Partial<Pick<Label, "name" | "color">>): void;
  /** Removes the label from the board and from every card that had it. */
  deleteLabel(boardId: Id, labelId: Id): void;

  /** Returns false (and shows a notice) when the list is full in block mode. */
  addCard(listId: Id, title: string): boolean;
  updateCard(id: Id, patch: Partial<Card>): void;
  deleteCard(id: Id): void;
  /** Returns false (and shows a notice) when the destination list is full in block mode. */
  moveCard(cardId: Id, toListId: Id, index: number): boolean;
  /** Copies a card (not its comments) next to the original; returns the copy's id. */
  duplicateCard(id: Id): Id | null;
  archiveCard(id: Id): void;
  restoreCard(id: Id): boolean;

  addList(title: string): void;
  addStarterLists(): void;
  renameList(id: Id, title: string): void;
  moveList(id: Id, index: number): void;
  /** `undefined` removes the limit. Other values are rounded and must be at least 1. */
  setWipLimit(id: Id, limit: number | undefined): void;
  setWipMode(id: Id, mode: "warn" | "block"): void;
  toggleCollapsed(id: Id): void;
  setAllCollapsed(collapsed: boolean): void;
  archiveList(id: Id): void;
  restoreList(id: Id): void;
  deleteList(id: Id): void;

  addComment(cardId: Id, text: string): void;

  undo(): void;
  redo(): void;

  exportJson(): string;
  importJson(text: string): Promise<void>;
}

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;
const docOf = (s: Doc): Doc => ({ boards: s.boards, lists: s.lists, cards: s.cards });
const firstActiveBoard = (boards: Board[]) => boards.find((b) => !b.archivedAt) ?? boards[0];

let noticeCounter = 0;

export const useStore = create<State>((set, get) => {
  /**
   * Record the current document so the next change can be undone. Edits sharing a
   * `key` made within COALESCE_MS (e.g. typing in one field) collapse into one step.
   */
  const pushHistory = (key?: string) => {
    const s = get();
    const now = Date.now();
    if (key && s.lastEdit?.key === key && now - s.lastEdit.at < COALESCE_MS) {
      set({ lastEdit: { key, at: now } });
      return;
    }
    set({
      past: [...s.past, docOf(s)].slice(-HISTORY_LIMIT),
      future: [],
      lastEdit: key ? { key, at: now } : null,
    });
  };

  /** Move a board to the front of the recent list (most recent first). */
  const touchRecent = (id: Id) => {
    const next = [id, ...get().recentBoardIds.filter((x) => x !== id)].slice(0, RECENT_LIMIT);
    set({ recentBoardIds: next });
    writePref(RECENT_KEY, JSON.stringify(next));
  };

  const dropRecent = (id: Id) => {
    const recent = get().recentBoardIds.filter((x) => x !== id);
    set({ recentBoardIds: recent });
    writePref(RECENT_KEY, JSON.stringify(recent));
  };

  const notify = (text: string, action?: Notice["action"]) => set({ notice: { id: ++noticeCounter, text, action } });

  /** A notice offering Undo that only works if nothing else has been changed since. */
  const notifyWithUndo = (text: string) => {
    const mark = get().past.length;
    notify(text, {
      label: "Undo",
      run: () => {
        if (get().past.length === mark) get().undo();
      },
    });
  };

  const updateBoardRecord = (id: Id, change: (b: Board) => Board, key?: string) => {
    const existing = get().boards.find((b) => b.id === id);
    if (!existing) return;
    pushHistory(key);
    const next = { ...change(existing), updatedAt: Date.now() };
    set((s) => ({ boards: s.boards.map((b) => (b.id === id ? next : b)) }));
    void repo.putBoard(next);
  };

  const updateListRecord = (id: Id, change: (l: List) => List) => {
    const existing = get().lists.find((l) => l.id === id);
    if (!existing) return null;
    const next = { ...change(existing), updatedAt: Date.now() };
    set((s) => ({ lists: s.lists.map((l) => (l.id === id ? next : l)) }));
    void repo.putList(next);
    return next;
  };

  /** Block mode: true when the list already holds as many visible cards as its limit. */
  const isFull = (list: List) =>
    list.wipMode === "block" &&
    list.wipLimit !== undefined &&
    get().cards.filter((c) => c.listId === list.id && !c.archivedAt).length >= list.wipLimit;

  const refuseFull = (list: List) =>
    notify(`“${list.title}” is full (limit ${list.wipLimit}). Move or archive a card first, or raise the limit.`);

  /**
   * After loading: read the storage status, and ask the browser to keep our data unless it would
   * show a permission prompt (Firefox does; that one waits for the button in "Data & backup").
   */
  const protectStorage = async () => {
    await get().refreshStorageStatus();
    const quietlyAllowed = typeof navigator !== "undefined" && !/firefox/i.test(navigator.userAgent);
    if (get().storagePersisted === false && quietlyAllowed) {
      await get().requestPersistence();
      await get().refreshStorageStatus();
    }
  };

  const restore = (doc: Doc) => {
    // Undoing a board create (or redoing a delete or archive) can leave the active board gone.
    const { activeBoardId, lists: current } = get();
    const stillThere = doc.boards.some((b) => b.id === activeBoardId && !b.archivedAt);
    // Collapsing is a view preference, not an edit: undo must not re-open or re-close lists.
    const collapsedNow = new Map(current.map((l) => [l.id, l.collapsed]));
    const lists = doc.lists.map((l) => (collapsedNow.has(l.id) ? { ...l, collapsed: collapsedNow.get(l.id) } : l));
    set({
      ...doc,
      lists,
      activeBoardId: stillThere ? activeBoardId : (firstActiveBoard(doc.boards)?.id ?? null),
      selectedCardId: null,
      lastEdit: null,
    });
    void repo.replaceAll({ version: 1, ...doc, lists });
  };

  return {
    ready: false,
    loadError: null,
    boards: [],
    lists: [],
    cards: [],
    activeBoardId: null,
    selectedCardId: null,
    filter: emptyFilter,
    view: readPref(VIEW_KEY) === "list" ? "list" : "board",
    recentBoardIds: readRecent(),
    paletteOpen: false,
    paletteStart: null,
    shortcutsOpen: false,
    archiveOpen: false,
    labelsOpen: false,
    boardSettingsOpen: false,
    dataOpen: false,
    notice: null,
    lastBackupAt: readNumber(LAST_BACKUP_KEY),
    firstSeenAt: readFirstSeen(),
    backupIntervalDays: readNumber(BACKUP_INTERVAL_KEY) ?? DEFAULT_INTERVAL_DAYS,
    backupSnoozedUntil: readNumber(BACKUP_SNOOZE_KEY) ?? 0,
    storagePersisted: null,
    storageUsage: null,
    past: [],
    future: [],
    lastEdit: null,

    async init() {
      set({ loadError: null });
      try {
        let snap = await repo.loadAll();
        if (snap.boards.length === 0) {
          snap = createSampleSnapshot();
          await repo.replaceAll(snap);
        }
        // Reopen the board used last time, if it still exists and isn't archived.
        const lastId = readRecent()[0];
        const last = snap.boards.find((b) => b.id === lastId && !b.archivedAt);
        const activeBoardId = (last ?? firstActiveBoard(snap.boards)).id;
        set({ ...snap, activeBoardId, ready: true });
        touchRecent(activeBoardId);
        void protectStorage();
      } catch (err) {
        // IndexedDB can be blocked (private windows, strict privacy settings, full disk).
        set({ loadError: err instanceof Error ? err.message : "Could not open local storage." });
      }
    },

    selectBoard(id) {
      set({ activeBoardId: id, selectedCardId: null, filter: emptyFilter });
      touchRecent(id);
    },

    createBoard(name) {
      const text = name.trim();
      if (!text) return;
      const now = Date.now();
      const board: Board = {
        id: uid(),
        name: text,
        labels: defaultLabels(),
        members: [],
        starred: false,
        createdAt: now,
        updatedAt: now,
      };
      const lists: List[] = ["To do", "Doing", "Done"].map((title, i) => ({
        id: uid(),
        boardId: board.id,
        title,
        position: (i + 1) * 1000,
        createdAt: now,
        updatedAt: now,
      }));
      pushHistory();
      set((s) => ({
        boards: [...s.boards, board],
        lists: [...s.lists, ...lists],
        activeBoardId: board.id,
        selectedCardId: null,
        filter: emptyFilter,
      }));
      touchRecent(board.id);
      void repo.putBoard(board);
      lists.forEach((l) => void repo.putList(l));
    },

    renameBoard(id, name) {
      const text = name.trim();
      const existing = get().boards.find((b) => b.id === id);
      if (!existing || !text || text === existing.name) return;
      updateBoardRecord(id, (b) => ({ ...b, name: text }));
    },

    updateBoard(id, patch) {
      const existing = get().boards.find((b) => b.id === id);
      if (!existing) return;
      const next: Partial<Board> = { ...patch };
      if (patch.name !== undefined) {
        const text = patch.name.trim();
        if (!text) delete next.name;
        else next.name = text;
      }
      const changed = (Object.keys(next) as (keyof Board)[]).filter((k) => next[k] !== existing[k]);
      if (changed.length === 0) return;
      updateBoardRecord(id, (b) => ({ ...b, ...next }), `board:${id}:${changed.join(",")}`);
    },

    toggleStar(id) {
      updateBoardRecord(id, (b) => ({ ...b, starred: !b.starred }));
    },

    duplicateBoard(id) {
      const s = get();
      const board = s.boards.find((b) => b.id === id);
      if (!board) return null;
      const now = Date.now();

      // New ids everywhere, so the copy is independent. Archived lists and cards are left behind.
      const labelMap = new Map(board.labels.map((l) => [l.id, uid()]));
      const memberMap = new Map(board.members.map((m) => [m.id, uid()]));
      const copy: Board = {
        ...board,
        id: uid(),
        name: `${board.name} (copy)`,
        labels: board.labels.map((l) => ({ ...l, id: labelMap.get(l.id)! })),
        members: board.members.map((m) => ({ ...m, id: memberMap.get(m.id)! })),
        starred: false,
        archivedAt: undefined,
        createdAt: now,
        updatedAt: now,
      };
      const srcLists = s.lists.filter((l) => l.boardId === id && !l.archivedAt);
      const listMap = new Map(srcLists.map((l) => [l.id, uid()]));
      const lists: List[] = srcLists.map((l) => ({
        ...l,
        id: listMap.get(l.id)!,
        boardId: copy.id,
        createdAt: now,
        updatedAt: now,
      }));
      const cards: Card[] = s.cards
        .filter((c) => c.boardId === id && !c.archivedAt && listMap.has(c.listId))
        .map((c) => ({
          ...c,
          id: uid(),
          boardId: copy.id,
          listId: listMap.get(c.listId)!,
          labelIds: c.labelIds.map((x) => labelMap.get(x)).filter((x): x is Id => !!x),
          assigneeId: c.assigneeId ? memberMap.get(c.assigneeId) : undefined,
          checklist: c.checklist.map((i) => ({ ...i, id: uid(), done: false })),
          comments: [],
          createdAt: now,
          updatedAt: now,
        }));

      pushHistory();
      set((st) => ({
        boards: [...st.boards, copy],
        lists: [...st.lists, ...lists],
        cards: [...st.cards, ...cards],
        activeBoardId: copy.id,
        selectedCardId: null,
        filter: emptyFilter,
      }));
      touchRecent(copy.id);
      void repo.putBoard(copy);
      lists.forEach((l) => void repo.putList(l));
      cards.forEach((c) => void repo.putCard(c));
      return copy.id;
    },

    archiveBoard(id) {
      const s = get();
      const board = s.boards.find((b) => b.id === id);
      if (!board || board.archivedAt) return;
      if (s.boards.filter((b) => !b.archivedAt).length <= 1) {
        notify("Keep at least one active board. Create another before archiving this one.");
        return;
      }
      pushHistory();
      const next = { ...board, archivedAt: Date.now(), updatedAt: Date.now() };
      const boards = s.boards.map((b) => (b.id === id ? next : b));
      set({
        boards,
        activeBoardId: s.activeBoardId === id ? firstActiveBoard(boards).id : s.activeBoardId,
        selectedCardId: null,
        filter: s.activeBoardId === id ? emptyFilter : s.filter,
      });
      dropRecent(id);
      void repo.putBoard(next);
      notifyWithUndo(`“${board.name}” archived.`);
    },

    restoreBoard(id) {
      if (!get().boards.find((b) => b.id === id)?.archivedAt) return;
      updateBoardRecord(id, (b) => ({ ...b, archivedAt: undefined }));
    },

    deleteBoard(id) {
      const s = get();
      const board = s.boards.find((b) => b.id === id);
      if (!board) return;
      // The app always needs one active board to show; an archived board can always go.
      if (!board.archivedAt && s.boards.filter((b) => !b.archivedAt).length <= 1) return;
      const doomedLists = s.lists.filter((l) => l.boardId === id);
      const doomedCards = s.cards.filter((c) => c.boardId === id);
      const remaining = s.boards.filter((b) => b.id !== id);
      pushHistory();
      set({
        boards: remaining,
        lists: s.lists.filter((l) => l.boardId !== id),
        cards: s.cards.filter((c) => c.boardId !== id),
        activeBoardId: s.activeBoardId === id ? firstActiveBoard(remaining).id : s.activeBoardId,
        selectedCardId: null,
        filter: s.activeBoardId === id ? emptyFilter : s.filter,
      });
      dropRecent(id);
      void repo.deleteBoard(id);
      doomedLists.forEach((l) => void repo.deleteList(l.id));
      doomedCards.forEach((c) => void repo.deleteCard(c.id));
    },

    openCard: (id) => set({ selectedCardId: id }),
    setView(view) {
      set({ view });
      writePref(VIEW_KEY, view);
    },
    openPalette: (start) => set({ paletteOpen: true, paletteStart: start ?? null, shortcutsOpen: false }),
    closePalette: () => set({ paletteOpen: false, paletteStart: null }),
    setShortcutsOpen: (open) => set({ shortcutsOpen: open, paletteOpen: false }),
    setArchiveOpen: (open) => set({ archiveOpen: open, paletteOpen: false }),
    setLabelsOpen: (open) => set({ labelsOpen: open, paletteOpen: false }),
    setBoardSettingsOpen: (open) => set({ boardSettingsOpen: open, paletteOpen: false }),
    setDataOpen: (open) => set({ dataOpen: open, paletteOpen: false }),

    exportBackup() {
      downloadBackup(get().exportJson());
      const now = Date.now();
      set({ lastBackupAt: now, backupSnoozedUntil: 0 });
      writePref(LAST_BACKUP_KEY, String(now));
      writePref(BACKUP_SNOOZE_KEY, "0");
    },

    snoozeBackup(days) {
      const until = Date.now() + days * DAY_MS;
      set({ backupSnoozedUntil: until });
      writePref(BACKUP_SNOOZE_KEY, String(until));
    },

    setBackupInterval(days) {
      const value = Math.max(0, Math.round(days));
      set({ backupIntervalDays: value });
      writePref(BACKUP_INTERVAL_KEY, String(value));
    },

    async refreshStorageStatus() {
      const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
      if (!storage) return;
      try {
        const [persisted, estimate] = await Promise.all([
          storage.persisted?.() ?? Promise.resolve(null),
          storage.estimate?.() ?? Promise.resolve(null),
        ]);
        set({ storagePersisted: persisted, storageUsage: estimate?.usage ?? null });
      } catch {
        /* status is informational; leave it unknown */
      }
    },

    async requestPersistence() {
      const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
      if (!storage?.persist) return false;
      try {
        const granted = await storage.persist();
        set({ storagePersisted: granted });
        return granted;
      } catch {
        return false;
      }
    },

    notify,
    dismissNotice: () => set({ notice: null }),

    addMember(boardId, name) {
      const text = name.trim();
      const board = get().boards.find((b) => b.id === boardId);
      if (!text || !board) return null;
      const existing = board.members.find((m) => m.name.toLowerCase() === text.toLowerCase());
      if (existing) return existing.id;
      const member = makeMember(text, board.members.length);
      updateBoardRecord(boardId, (b) => ({ ...b, members: [...b.members, member] }));
      return member.id;
    },

    removeMember(boardId, memberId) {
      const board = get().boards.find((b) => b.id === boardId);
      if (!board) return;
      pushHistory();
      const now = Date.now();
      const next = { ...board, members: board.members.filter((m) => m.id !== memberId), updatedAt: now };
      const unassigned = get().cards.filter((c) => c.boardId === boardId && c.assigneeId === memberId);
      const cleared = unassigned.map((c) => ({ ...c, assigneeId: undefined, updatedAt: now }));
      set((s) => ({
        boards: s.boards.map((b) => (b.id === boardId ? next : b)),
        cards: s.cards.map((c) => cleared.find((x) => x.id === c.id) ?? c),
        filter: s.filter.assignee === memberId ? { ...s.filter, assignee: "any" } : s.filter,
      }));
      void repo.putBoard(next);
      cleared.forEach((c) => void repo.putCard(c));
    },

    addLabel(boardId, name, color) {
      const text = name.trim().slice(0, LABEL_NAME_MAX);
      if (!text || !get().boards.some((b) => b.id === boardId)) return null;
      const label: Label = { id: uid(), name: text, color };
      updateBoardRecord(boardId, (b) => ({ ...b, labels: [...b.labels, label] }));
      return label.id;
    },

    updateLabel(boardId, labelId, patch) {
      const board = get().boards.find((b) => b.id === boardId);
      const label = board?.labels.find((l) => l.id === labelId);
      if (!board || !label) return;
      const next: Partial<Label> = {};
      if (patch.color !== undefined && patch.color !== label.color) next.color = patch.color;
      if (patch.name !== undefined) {
        const text = patch.name.trim().slice(0, LABEL_NAME_MAX);
        if (text && text !== label.name) next.name = text;
      }
      const changed = Object.keys(next);
      if (changed.length === 0) return;
      updateBoardRecord(
        boardId,
        (b) => ({ ...b, labels: b.labels.map((l) => (l.id === labelId ? { ...l, ...next } : l)) }),
        `label:${labelId}:${changed.join(",")}`,
      );
    },

    deleteLabel(boardId, labelId) {
      const board = get().boards.find((b) => b.id === boardId);
      if (!board?.labels.some((l) => l.id === labelId)) return;
      pushHistory();
      const now = Date.now();
      const nextBoard = { ...board, labels: board.labels.filter((l) => l.id !== labelId), updatedAt: now };
      const touched = get()
        .cards.filter((c) => c.boardId === boardId && c.labelIds.includes(labelId))
        .map((c) => ({ ...c, labelIds: c.labelIds.filter((x) => x !== labelId), updatedAt: now }));
      set((s) => ({
        boards: s.boards.map((b) => (b.id === boardId ? nextBoard : b)),
        cards: s.cards.map((c) => touched.find((x) => x.id === c.id) ?? c),
        filter: s.filter.labelIds.includes(labelId)
          ? { ...s.filter, labelIds: s.filter.labelIds.filter((x) => x !== labelId) }
          : s.filter,
      }));
      void repo.putBoard(nextBoard);
      touched.forEach((c) => void repo.putCard(c));
    },

    setFilter: (patch) => set((s) => ({ filter: { ...s.filter, ...patch } })),
    clearFilter: () => set({ filter: emptyFilter }),

    addCard(listId, title) {
      const text = title.trim();
      const list = get().lists.find((l) => l.id === listId);
      if (!text || !list) return false;
      if (isFull(list)) {
        refuseFull(list);
        return false;
      }
      const siblings = get().cards.filter((c) => c.listId === listId);
      const last = Math.max(0, ...siblings.map((c) => c.position));
      const now = Date.now();
      const card: Card = {
        id: uid(),
        boardId: list.boardId,
        listId,
        title: text,
        description: "",
        position: last + 1000,
        labelIds: [],
        checklist: [],
        comments: [],
        createdAt: now,
        updatedAt: now,
      };
      pushHistory();
      set((s) => ({ cards: [...s.cards, card] }));
      void repo.putCard(card);
      return true;
    },

    updateCard(id, patch) {
      const existing = get().cards.find((c) => c.id === id);
      if (!existing) return;
      pushHistory(`card:${id}:${Object.keys(patch).join(",")}`);
      const next = { ...existing, ...patch, updatedAt: Date.now() };
      set((s) => ({ cards: s.cards.map((c) => (c.id === id ? next : c)) }));
      void repo.putCard(next);
    },

    deleteCard(id) {
      pushHistory();
      set((s) => ({
        cards: s.cards.filter((c) => c.id !== id),
        selectedCardId: s.selectedCardId === id ? null : s.selectedCardId,
      }));
      void repo.deleteCard(id);
    },

    moveCard(cardId, toListId, index) {
      const { cards, lists } = get();
      const card = cards.find((c) => c.id === cardId);
      if (!card) return false;
      // Reordering inside a full list is fine; only moving a card *into* one is refused.
      const toList = lists.find((l) => l.id === toListId);
      if (toList && card.listId !== toListId && isFull(toList)) {
        refuseFull(toList);
        return false;
      }
      // Indices come from what the user sees, which excludes archived cards.
      const target = cards
        .filter((c) => c.listId === toListId && c.id !== cardId && !c.archivedAt)
        .sort(byPosition);
      const i = Math.max(0, Math.min(index, target.length));
      const before = target[i - 1]?.position;
      const after = target[i]?.position;
      const position =
        before === undefined && after === undefined
          ? 1000
          : before === undefined
            ? after! - 1000
            : after === undefined
              ? before + 1000
              : (before + after) / 2;
      pushHistory();
      const next = { ...card, listId: toListId, position, updatedAt: Date.now() };
      set((s) => ({ cards: s.cards.map((c) => (c.id === cardId ? next : c)) }));
      void repo.putCard(next);
      return true;
    },

    duplicateCard(id) {
      const original = get().cards.find((c) => c.id === id);
      if (!original || original.archivedAt) return null;
      const list = get().lists.find((l) => l.id === original.listId);
      if (list && isFull(list)) {
        refuseFull(list);
        return null;
      }
      // Slot the copy right below the original: halfway to the next card, or after the last.
      const siblings = cardsForList(get().cards, original.listId);
      const next = siblings[siblings.findIndex((c) => c.id === id) + 1];
      const position = next ? (original.position + next.position) / 2 : original.position + 1000;
      const now = Date.now();
      const copy: Card = {
        ...original,
        id: uid(),
        title: `${original.title} (copy)`,
        position,
        labelIds: [...original.labelIds],
        // A copy is fresh work: same steps, none done yet; the conversation stays with the original.
        checklist: original.checklist.map((i) => ({ ...i, id: uid(), done: false })),
        comments: [],
        createdAt: now,
        updatedAt: now,
      };
      pushHistory();
      set((s) => ({ cards: [...s.cards, copy] }));
      void repo.putCard(copy);
      return copy.id;
    },

    archiveCard(id) {
      const card = get().cards.find((c) => c.id === id);
      if (!card || card.archivedAt) return;
      pushHistory();
      const next = { ...card, archivedAt: Date.now(), updatedAt: Date.now() };
      set((s) => ({
        cards: s.cards.map((c) => (c.id === id ? next : c)),
        selectedCardId: s.selectedCardId === id ? null : s.selectedCardId,
      }));
      void repo.putCard(next);
      notifyWithUndo("Card archived.");
    },

    restoreCard(id) {
      const card = get().cards.find((c) => c.id === id);
      if (!card?.archivedAt) return false;
      const list = get().lists.find((l) => l.id === card.listId);
      if (list?.archivedAt) {
        notify(`Restore the list “${list.title}” first; this card belongs to it.`);
        return false;
      }
      if (list && isFull(list)) {
        refuseFull(list);
        return false;
      }
      pushHistory();
      const next = { ...card, archivedAt: undefined, updatedAt: Date.now() };
      set((s) => ({ cards: s.cards.map((c) => (c.id === id ? next : c)) }));
      void repo.putCard(next);
      return true;
    },

    addList(title) {
      const text = title.trim();
      const boardId = get().activeBoardId;
      if (!text || !boardId) return;
      const last = Math.max(0, ...get().lists.filter((l) => l.boardId === boardId).map((l) => l.position));
      const now = Date.now();
      const list: List = { id: uid(), boardId, title: text, position: last + 1000, createdAt: now, updatedAt: now };
      pushHistory();
      set((s) => ({ lists: [...s.lists, list] }));
      void repo.putList(list);
    },

    addStarterLists() {
      const boardId = get().activeBoardId;
      if (!boardId) return;
      const now = Date.now();
      const lists: List[] = ["To do", "Doing", "Done"].map((title, i) => ({
        id: uid(),
        boardId,
        title,
        position: (i + 1) * 1000,
        createdAt: now,
        updatedAt: now,
      }));
      pushHistory();
      set((s) => ({ lists: [...s.lists, ...lists] }));
      lists.forEach((l) => void repo.putList(l));
    },

    renameList(id, title) {
      const existing = get().lists.find((l) => l.id === id);
      const text = title.trim();
      if (!existing || !text || text === existing.title) return;
      pushHistory();
      updateListRecord(id, (l) => ({ ...l, title: text }));
    },

    moveList(id, index) {
      const { lists } = get();
      const list = lists.find((l) => l.id === id);
      if (!list) return;
      // `index` counts positions among the board's other visible lists, like moveCard.
      const others = lists
        .filter((l) => l.boardId === list.boardId && l.id !== id && !l.archivedAt)
        .sort(byPosition);
      const i = Math.max(0, Math.min(index, others.length));
      const before = others[i - 1]?.position;
      const after = others[i]?.position;
      const position =
        before === undefined && after === undefined
          ? 1000
          : before === undefined
            ? after! - 1000
            : after === undefined
              ? before + 1000
              : (before + after) / 2;
      if (position === list.position) return;
      pushHistory();
      updateListRecord(id, (l) => ({ ...l, position }));
    },

    setWipLimit(id, limit) {
      const list = get().lists.find((l) => l.id === id);
      if (!list) return;
      const value = limit === undefined || !Number.isFinite(limit) ? undefined : Math.round(limit);
      if (value !== undefined && value < 1) return;
      if (value === list.wipLimit) return;
      pushHistory();
      updateListRecord(id, (l) => ({ ...l, wipLimit: value }));
    },

    setWipMode(id, mode) {
      const list = get().lists.find((l) => l.id === id);
      if (!list || (list.wipMode ?? "warn") === mode) return;
      pushHistory();
      updateListRecord(id, (l) => ({ ...l, wipMode: mode }));
    },

    // Collapsing is a view preference: it is saved with the list but is not an undo step.
    toggleCollapsed(id) {
      const list = get().lists.find((l) => l.id === id);
      if (!list) return;
      const next = { ...list, collapsed: !list.collapsed };
      set((s) => ({ lists: s.lists.map((l) => (l.id === id ? next : l)) }));
      void repo.putList(next);
    },

    setAllCollapsed(collapsed) {
      const boardId = get().activeBoardId;
      const changed = get()
        .lists.filter((l) => l.boardId === boardId && !l.archivedAt && !!l.collapsed !== collapsed)
        .map((l) => ({ ...l, collapsed }));
      if (changed.length === 0) return;
      set((s) => ({ lists: s.lists.map((l) => changed.find((c) => c.id === l.id) ?? l) }));
      changed.forEach((l) => void repo.putList(l));
    },

    archiveList(id) {
      const list = get().lists.find((l) => l.id === id);
      if (!list || list.archivedAt) return;
      pushHistory();
      updateListRecord(id, (l) => ({ ...l, archivedAt: Date.now() }));
      set((s) => ({
        selectedCardId: s.cards.some((c) => c.id === s.selectedCardId && c.listId === id) ? null : s.selectedCardId,
      }));
      notifyWithUndo(`List “${list.title}” archived with its cards.`);
    },

    restoreList(id) {
      const list = get().lists.find((l) => l.id === id);
      if (!list?.archivedAt) return;
      pushHistory();
      updateListRecord(id, (l) => ({ ...l, archivedAt: undefined }));
    },

    deleteList(id) {
      const doomed = get().cards.filter((c) => c.listId === id);
      pushHistory();
      set((s) => ({
        lists: s.lists.filter((l) => l.id !== id),
        cards: s.cards.filter((c) => c.listId !== id),
        selectedCardId: doomed.some((c) => c.id === s.selectedCardId) ? null : s.selectedCardId,
      }));
      void repo.deleteList(id);
      doomed.forEach((c) => void repo.deleteCard(c.id));
    },

    addComment(cardId, text) {
      const body = text.trim();
      const card = get().cards.find((c) => c.id === cardId);
      if (!body || !card) return;
      // A comment is its own undo step, never merged with typing in other fields.
      set({ lastEdit: null });
      get().updateCard(cardId, {
        comments: [...card.comments, { id: uid(), text: body, createdAt: Date.now() }],
      });
      set({ lastEdit: null });
    },

    undo() {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      set({ past: s.past.slice(0, -1), future: [docOf(s), ...s.future] });
      restore(prev);
    },

    redo() {
      const s = get();
      const next = s.future[0];
      if (!next) return;
      set({ past: [...s.past, docOf(s)], future: s.future.slice(1) });
      restore(next);
    },

    exportJson() {
      const { boards, lists, cards } = get();
      const snap: Snapshot = { version: 1, boards, lists, cards };
      return JSON.stringify(snap, null, 2);
    },

    async importJson(text) {
      const snap = snapshotSchema.parse(JSON.parse(text));
      await repo.replaceAll(snap);
      set({
        ...snap,
        activeBoardId: firstActiveBoard(snap.boards)?.id ?? null,
        selectedCardId: null,
        filter: emptyFilter,
        past: [],
        future: [],
        lastEdit: null,
      });
    },
  };
});

/** The board's lists that aren't archived, left to right. */
export const orderedLists = (lists: List[], boardId: Id | null) =>
  lists.filter((l) => l.boardId === boardId && !l.archivedAt).sort(byPosition);

/** Visible (non-archived) cards of a list, top to bottom. */
export const cardsForList = (cards: Card[], listId: Id) =>
  cards.filter((c) => c.listId === listId && !c.archivedAt).sort(byPosition);

/** Every card the user can currently see on a board: not archived, and not in an archived list. */
export const visibleCards = (cards: Card[], lists: List[], boardId: Id | null) => {
  const live = new Set(lists.filter((l) => l.boardId === boardId && !l.archivedAt).map((l) => l.id));
  return cards.filter((c) => c.boardId === boardId && !c.archivedAt && live.has(c.listId));
};

/** How many archived things the board's Archived dialog would list: lists, plus cards archived on their own. */
export const archivedCount = (cards: Card[], lists: List[], boardId: Id | null) => {
  const boardLists = lists.filter((l) => l.boardId === boardId);
  const live = new Set(boardLists.filter((l) => !l.archivedAt).map((l) => l.id));
  return (
    boardLists.filter((l) => l.archivedAt).length +
    cards.filter((c) => c.boardId === boardId && c.archivedAt && live.has(c.listId)).length
  );
};

/** Block mode: true when the list holds as many visible cards as its limit allows. */
export const isListFull = (list: List, cards: Card[]) =>
  list.wipMode === "block" &&
  list.wipLimit !== undefined &&
  cards.filter((c) => c.listId === list.id && !c.archivedAt).length >= list.wipLimit;
