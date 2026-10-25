import { useEffect, useRef } from "react";
import { Archive, Columns3, List, Search, X } from "lucide-react";
import { isFiltering, matchesFilter, type DueFilter } from "../lib/filter";
import { archivedCount, useStore, visibleCards } from "../store";
import { LabelChip } from "./CardItem";

const dueOptions: { value: DueFilter; label: string }[] = [
  { value: "any", label: "Any due date" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due today" },
  { value: "week", label: "Next 7 days" },
  { value: "none", label: "No due date" },
];

export function FilterBar() {
  const board = useStore((s) => s.boards.find((b) => b.id === s.activeBoardId));
  const cards = useStore((s) => s.cards);
  const lists = useStore((s) => s.lists);
  const filter = useStore((s) => s.filter);
  const view = useStore((s) => s.view);
  const { setFilter, clearFilter, setView, setArchiveOpen } = useStore();
  const inputRef = useRef<HTMLInputElement>(null);

  // "/" jumps to search from anywhere that isn't a text field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || el.matches("input, textarea, select") || el.isContentEditable) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!board) return null;

  const boardCards = visibleCards(cards, lists, board.id);
  const archivedTotal = archivedCount(cards, lists, board.id);
  const active = isFiltering(filter);
  const matches = active ? boardCards.filter((c) => matchesFilter(c, board, filter)).length : boardCards.length;

  const toggleLabel = (id: string) =>
    setFilter({
      labelIds: filter.labelIds.includes(id) ? filter.labelIds.filter((l) => l !== id) : [...filter.labelIds, id],
    });

  return (
    <div
      role="search"
      aria-label="Search and filter cards"
      className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2 sm:px-5"
    >
      <label className="relative min-w-0 flex-1 sm:w-auto sm:flex-none">
        <span className="sr-only">Search cards</span>
        <Search size={13} className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          value={filter.query}
          onChange={(e) => setFilter({ query: e.target.value })}
          onKeyDown={(e) => e.key === "Escape" && (e.target as HTMLInputElement).blur()}
          placeholder="Search cards   /"
          className="h-[28px] w-full rounded-[7px] border border-line bg-surface pr-2 pl-7 text-[11.5px] outline-none focus:border-primary sm:w-[200px] pointer-coarse:h-10 pointer-coarse:text-base"
        />
      </label>

      <select
        aria-label="Due date filter"
        value={filter.due}
        onChange={(e) => setFilter({ due: e.target.value as DueFilter })}
        className="h-[28px] rounded-[7px] border border-line bg-surface px-1.5 text-[11.5px] pointer-coarse:h-10 pointer-coarse:text-base"
      >
        {dueOptions.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <select
        aria-label="Assignee filter"
        value={filter.assignee}
        onChange={(e) => setFilter({ assignee: e.target.value })}
        className="h-[28px] max-w-[150px] rounded-[7px] border border-line bg-surface px-1.5 text-[11.5px] pointer-coarse:h-10 pointer-coarse:text-base"
      >
        <option value="any">Anyone</option>
        <option value="none">Unassigned</option>
        {board.members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>

      <div
        className="flex w-full items-center gap-1 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0"
        role="group"
        aria-label="Filter by label"
      >
        {board.labels.map((l) => {
          const on = filter.labelIds.includes(l.id);
          return (
            <button
              key={l.id}
              aria-pressed={on}
              onClick={() => toggleLabel(l.id)}
              className={`shrink-0 rounded-[5px] ring-offset-1 ring-offset-surface pointer-coarse:py-1.5 ${
                on ? "ring-2 ring-primary" : "hover:ring-2 hover:ring-line-strong"
              }`}
            >
              <LabelChip label={l} />
            </button>
          );
        })}
      </div>

      {active && (
        <>
          <span className="ml-1 text-[11px] text-muted tabular-nums" aria-live="polite">
            {matches} of {boardCards.length} cards
          </span>
          <button
            onClick={clearFilter}
            className="inline-flex h-[24px] items-center gap-1 rounded-[7px] px-2 text-[11px] font-semibold text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X size={12} />
            Clear
          </button>
        </>
      )}

      {archivedTotal > 0 && (
        <button
          onClick={() => setArchiveOpen(true)}
          className="ml-auto inline-flex h-[28px] items-center gap-1.5 rounded-[7px] border border-line px-2 text-[11px] font-semibold text-ink-2 hover:bg-surface-2 pointer-coarse:h-10"
        >
          <Archive size={12} />
          Archived ({archivedTotal})
        </button>
      )}

      <div
        role="group"
        aria-label="View"
        className={`flex rounded-[7px] border border-line p-0.5 ${archivedTotal > 0 ? "" : "ml-auto"}`}
      >
        {(["board", "list"] as const).map((v) => (
          <button
            key={v}
            aria-pressed={view === v}
            onClick={() => setView(v)}
            title={`${v === "board" ? "Board" : "List"} view (${v === "board" ? "B" : "L"})`}
            className={`inline-flex h-[22px] items-center gap-1 rounded-[5px] px-2 text-[11px] font-semibold pointer-coarse:h-9 ${
              view === v ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {v === "board" ? <Columns3 size={12} /> : <List size={12} />}
            {v === "board" ? "Board" : "List"}
          </button>
        ))}
      </div>
    </div>
  );
}
