import { differenceInCalendarDays, format, parseISO } from "date-fns";

export type DueState = "overdue" | "today" | "soon" | "later";

export function dueInfo(dueDate: string): { label: string; state: DueState } {
  const date = parseISO(dueDate);
  const days = differenceInCalendarDays(date, new Date());
  if (days < 0) return { label: format(date, "MMM d"), state: "overdue" };
  if (days === 0) return { label: "Today", state: "today" };
  if (days === 1) return { label: "Tomorrow", state: "soon" };
  return { label: format(date, "MMM d"), state: "later" };
}
