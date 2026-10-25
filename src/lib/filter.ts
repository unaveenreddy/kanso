import { differenceInCalendarDays, parseISO } from "date-fns";
import type { Board, Card, Id } from "../types";

export type DueFilter = "any" | "overdue" | "today" | "week" | "none";

export interface Filter {
  query: string;
  labelIds: Id[];
  due: DueFilter;
  /** "any" = no filter, "none" = unassigned, otherwise a member id. */
  assignee: "any" | "none" | Id;
}

export const emptyFilter: Filter = { query: "", labelIds: [], due: "any", assignee: "any" };

export const isFiltering = (f: Filter) =>
  f.query.trim() !== "" || f.labelIds.length > 0 || f.due !== "any" || f.assignee !== "any";

export function matchesFilter(card: Card, board: Board, f: Filter): boolean {
  if (f.labelIds.length > 0 && !f.labelIds.some((id) => card.labelIds.includes(id))) return false;

  if (f.assignee === "none" && card.assigneeId) return false;
  if (f.assignee !== "any" && f.assignee !== "none" && card.assigneeId !== f.assignee) return false;

  if (f.due !== "any") {
    if (f.due === "none") {
      if (card.dueDate) return false;
    } else {
      if (!card.dueDate) return false;
      const days = differenceInCalendarDays(parseISO(card.dueDate), new Date());
      if (f.due === "overdue" && days >= 0) return false;
      if (f.due === "today" && days !== 0) return false;
      if (f.due === "week" && (days < 0 || days > 7)) return false;
    }
  }

  const q = f.query.trim().toLowerCase();
  if (q) {
    const labelNames = board.labels.filter((l) => card.labelIds.includes(l.id)).map((l) => l.name);
    const assignee = board.members.find((m) => m.id === card.assigneeId)?.name ?? "";
    const haystack = [
      card.title,
      assignee,
      card.description,
      ...card.checklist.map((i) => i.text),
      ...card.comments.map((c) => c.text),
      ...labelNames,
    ]
      .join("\n")
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}
