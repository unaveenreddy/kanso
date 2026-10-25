export type Id = string;

export interface Label {
  id: Id;
  name: string;
  color: string;
}

export interface ChecklistItem {
  id: Id;
  text: string;
  done: boolean;
}

export interface Comment {
  id: Id;
  text: string;
  createdAt: number;
}

export interface Member {
  id: Id;
  name: string;
  color: string;
}

export interface Board {
  id: Id;
  name: string;
  labels: Label[];
  members: Member[];
  /** Key into BOARD_ICON_KEYS. */
  icon?: string;
  /** Accent colour from COLOR_PRESETS; also tints the canvas when `background` is set. */
  color?: string;
  background?: "none" | "tint" | "gradient";
  archivedAt?: number;
  starred: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface List {
  id: Id;
  boardId: Id;
  title: string;
  position: number;
  /** Soft limit: the header warns when the list holds more cards than this. */
  wipLimit?: number;
  /** "warn" (default) only flags the list; "block" refuses new cards once it is full. */
  wipMode?: "warn" | "block";
  /** Archived lists are hidden together with their cards, and can be restored. */
  archivedAt?: number;
  /** View preference, kept with the list so it survives reloads. Not part of undo. */
  collapsed?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Card {
  id: Id;
  boardId: Id;
  listId: Id;
  title: string;
  description: string;
  position: number;
  labelIds: Id[];
  assigneeId?: Id; // one assignee per card in v1; refers to Board.members
  dueDate?: string; // yyyy-mm-dd
  /** Set when archived: hidden from the board, lists and search, but kept and restorable. */
  archivedAt?: number;
  checklist: ChecklistItem[];
  comments: Comment[];
  createdAt: number;
  updatedAt: number;
}

export interface Snapshot {
  version: 1;
  boards: Board[];
  lists: List[];
  cards: Card[];
}
