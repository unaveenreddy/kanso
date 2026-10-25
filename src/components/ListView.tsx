import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Calendar, CheckSquare } from "lucide-react";
import { dueInfo } from "../lib/due";
import { isFiltering, matchesFilter } from "../lib/filter";
import { orderedLists, useStore, visibleCards } from "../store";
import type { Card } from "../types";
import { Avatar } from "./Avatar";
import { LabelChip } from "./CardItem";
import { EmptyBoard } from "./EmptyBoard";

type SortKey = "list" | "title" | "assignee" | "due" | "progress";
interface Sort {
  key: SortKey;
  dir: "asc" | "desc";
}

const dueClass = {
  overdue: "text-danger font-semibold",
  today: "text-danger font-semibold",
  soon: "text-warn font-semibold",
  later: "text-ink-2",
} as const;

const progress = (c: Card) => (c.checklist.length ? c.checklist.filter((i) => i.done).length / c.checklist.length : -1);

export function ListView() {
  const allLists = useStore((s) => s.lists);
  const activeBoardId = useStore((s) => s.activeBoardId);
  const cards = useStore((s) => s.cards);
  const filter = useStore((s) => s.filter);
  const board = useStore((s) => s.boards.find((b) => b.id === s.activeBoardId));
  const { openCard, moveCard } = useStore();
  const [sort, setSort] = useState<Sort>({ key: "list", dir: "asc" });

  const lists = useMemo(() => orderedLists(allLists, activeBoardId), [allLists, activeBoardId]);

  const rows = useMemo(() => {
    if (!board) return [];
    const listIndex = new Map(lists.map((l, i) => [l.id, i]));
    const memberName = (c: Card) => board.members.find((m) => m.id === c.assigneeId)?.name ?? "";
    const visible = visibleCards(cards, allLists, board.id).filter(
      (c) => !isFiltering(filter) || matchesFilter(c, board, filter),
    );

    const compare = (a: Card, b: Card): number => {
      switch (sort.key) {
        case "title":
          return a.title.localeCompare(b.title);
        case "assignee": {
          // Unassigned always sorts last, whichever direction.
          const [x, y] = [memberName(a), memberName(b)];
          if (!x !== !y) return x ? -1 : 1;
          return x.localeCompare(y);
        }
        case "due": {
          if (!a.dueDate !== !b.dueDate) return a.dueDate ? -1 : 1;
          return (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
        }
        case "progress":
          return progress(a) - progress(b);
        default:
          return (listIndex.get(a.listId) ?? 0) - (listIndex.get(b.listId) ?? 0) || a.position - b.position;
      }
    };
    const sorted = [...visible].sort(compare);
    const noDirection = sort.key === "assignee" || sort.key === "due";
    // For "no value last" keys, descending reverses only the cards that have a value.
    if (sort.dir === "desc") {
      if (!noDirection) return sorted.reverse();
      const has = sorted.filter((c) => (sort.key === "due" ? c.dueDate : c.assigneeId));
      const none = sorted.filter((c) => !(sort.key === "due" ? c.dueDate : c.assigneeId));
      return [...has.reverse(), ...none];
    }
    return sorted;
  }, [cards, board, lists, allLists, filter, sort]);

  if (!board) return null;
  if (lists.length === 0) return <EmptyBoard />;

  const toggle = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  const header = (key: SortKey, label: string, className = "") => (
    <th
      scope="col"
      aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      className={`p-0 text-left ${className}`}
    >
      <button
        onClick={() => toggle(key)}
        className="flex w-full items-center gap-1 px-3 py-2 text-left text-[10px] font-bold tracking-wider text-muted uppercase hover:text-ink pointer-coarse:py-3"
      >
        {label}
        {sort.key === key && (sort.dir === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
      </button>
    </th>
  );

  const total = visibleCards(cards, allLists, board.id).length;

  return (
    <div className="relative h-full overflow-auto bg-canvas px-3 py-3 sm:px-5">
      <table className="w-full min-w-[320px] border-separate border-spacing-0 overflow-hidden rounded-column border border-line bg-surface text-[12.5px]">
        <caption className="sr-only">
          Cards on {board.name}, {rows.length} shown
        </caption>
        <thead className="bg-surface-2">
          <tr>
            {header("title", "Card")}
            {header("list", "List")}
            {header("assignee", "Assignee", "hidden sm:table-cell")}
            {header("due", "Due")}
            {header("progress", "Checklist", "hidden md:table-cell")}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-10 text-center text-[12px] text-muted">
                {total === 0 ? "No cards yet. Press N to add one." : "No cards match your filters."}
              </td>
            </tr>
          )}
          {rows.map((card) => {
            const member = board.members.find((m) => m.id === card.assigneeId);
            const due = card.dueDate ? dueInfo(card.dueDate) : null;
            const done = card.checklist.filter((i) => i.done).length;
            const labels = board.labels.filter((l) => card.labelIds.includes(l.id));
            return (
              <tr key={card.id} onClick={() => openCard(card.id)} className="cursor-pointer border-t border-line hover:bg-surface-2">
                <td className="border-t border-line px-3 py-2 align-top">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openCard(card.id);
                    }}
                    className="block max-w-full text-left font-medium hover:underline"
                  >
                    {card.title}
                  </button>
                  {labels.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {labels.map((l) => (
                        <LabelChip key={l.id} label={l} />
                      ))}
                    </div>
                  )}
                </td>
                <td className="border-t border-line px-3 py-2 align-top" onClick={(e) => e.stopPropagation()}>
                  <select
                    aria-label={`List for ${card.title}`}
                    value={card.listId}
                    onChange={(e) =>
                      moveCard(
                        card.id,
                        e.target.value,
                        cards.filter((c) => c.listId === e.target.value && c.id !== card.id && !c.archivedAt).length,
                      )
                    }
                    className="h-7 max-w-[140px] rounded-[5px] border border-line bg-surface px-1 text-[11.5px] pointer-coarse:h-10"
                  >
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="hidden border-t border-line px-3 py-2 align-top sm:table-cell">
                  {member ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Avatar member={member} size={20} />
                      <span className="text-[11.5px]">{member.name}</span>
                    </span>
                  ) : (
                    <span className="text-faint">—</span>
                  )}
                </td>
                <td className="border-t border-line px-3 py-2 align-top whitespace-nowrap">
                  {due ? (
                    <span className={`inline-flex items-center gap-1 text-[11.5px] tabular-nums ${dueClass[due.state]}`}>
                      <Calendar size={12} />
                      {due.label}
                    </span>
                  ) : (
                    <span className="text-faint">—</span>
                  )}
                </td>
                <td className="hidden border-t border-line px-3 py-2 align-top md:table-cell">
                  {card.checklist.length ? (
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-ink-2 tabular-nums">
                      <CheckSquare size={12} />
                      {done}/{card.checklist.length}
                    </span>
                  ) : (
                    <span className="text-faint">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
