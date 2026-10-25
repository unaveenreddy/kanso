import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronsRight, GripVertical, Lock, Plus } from "lucide-react";
import type { Card, Label, List, Member } from "../types";
import { useStore } from "../store";
import { CardItem } from "./CardItem";
import { ListMenu } from "./ListMenu";

function SortableCard({ card, labels, members }: { card: Card; labels: Label[]; members: Member[] }) {
  const openCard = useStore((s) => s.openCard);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: "card" },
  });
  return (
    <CardItem
      card={card}
      labels={labels}
      assignee={members.find((m) => m.id === card.assigneeId)}
      onOpen={() => openCard(card.id)}
      sortable={{
        setNodeRef,
        style: { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 },
        attributes,
        listeners,
      }}
    />
  );
}

interface Props {
  list: List;
  /** Cards currently visible (after filtering). */
  cards: Card[];
  /** All cards in the list, used for counts and the WIP limit. */
  total: number;
  labels: Label[];
  members: Member[];
}

export function Column({ list, cards, total, labels, members }: Props) {
  const { addCard, renameList, toggleCollapsed } = useStore();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const { setNodeRef, isOver } = useDroppable({ id: `col:${list.id}` });
  const {
    attributes: handleAttrs,
    listeners: handleListeners,
    setNodeRef: setColumnRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `list:${list.id}`, data: { type: "list" } });

  const overLimit = list.wipLimit !== undefined && total > list.wipLimit;

  const submit = () => {
    addCard(list.id, draft);
    setDraft("");
  };

  const columnStyle = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
    opacity: isDragging ? 0.7 : 1,
  };

  const grip = (
    <button
      ref={setActivatorNodeRef}
      {...handleAttrs}
      {...handleListeners}
      aria-label={`Reorder list ${list.title}`}
      title="Drag to reorder (or Space, then arrow keys)"
      className="grid size-[22px] shrink-0 cursor-grab touch-none place-items-center rounded text-faint opacity-0 group-hover:opacity-100 hover:bg-surface hover:text-ink focus-visible:opacity-100 active:cursor-grabbing pointer-coarse:size-9 pointer-coarse:opacity-100"
    >
      <GripVertical size={14} />
    </button>
  );

  // Collapsed: a slim strip. It is still a drop target, so cards can be dragged onto it.
  if (list.collapsed) {
    return (
      <section
        ref={setColumnRef}
        style={columnStyle}
        aria-label={list.title}
        data-over={isOver || undefined}
        className={`group flex h-fit max-h-full w-11 shrink-0 snap-start flex-col items-center gap-1.5 rounded-column bg-surface-2 py-2 ${
          isOver ? "ring-2 ring-primary/30" : ""
        } ${isDragging ? "shadow-card-hover" : ""}`}
      >
        {grip}
        <div ref={setNodeRef} className="flex flex-col items-center gap-1.5">
          <button
            aria-label={`Expand list ${list.title}`}
            aria-expanded={false}
            title="Expand list"
            onClick={() => toggleCollapsed(list.id)}
            className="grid size-[26px] place-items-center rounded text-muted hover:bg-surface hover:text-ink pointer-coarse:size-9"
          >
            <ChevronsRight size={14} />
          </button>
          <span
            className={`rounded-full px-1.5 text-[9px] font-semibold tabular-nums ${
              overLimit ? "bg-danger-soft text-danger" : "bg-ink/5 text-muted"
            }`}
            title={list.wipLimit !== undefined ? `${total} of ${list.wipLimit} cards` : `${total} cards`}
          >
            {total}
          </span>
          <button
            onClick={() => toggleCollapsed(list.id)}
            tabIndex={-1}
            aria-hidden="true"
            className="px-1 py-2 text-[12px] font-semibold tracking-tight [writing-mode:vertical-rl] hover:text-primary"
          >
            {list.title}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={setColumnRef}
      style={columnStyle}
      aria-label={list.title}
      data-over={isOver || undefined}
      className={`group flex max-h-full w-[min(85vw,320px)] shrink-0 snap-start flex-col rounded-column bg-surface-2 p-2 sm:w-[272px] ${
        isOver ? "ring-2 ring-primary/30" : ""
      } ${isDragging ? "shadow-card-hover" : ""}`}
    >
      <header className="flex items-center gap-1.5 px-1 pt-0.5 pb-2">
        <span className="-ml-1 flex">{grip}</span>
        <input
          aria-label="List title"
          defaultValue={list.title}
          onBlur={(e) => renameList(list.id, e.target.value || list.title)}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="min-w-0 flex-1 rounded bg-transparent px-1 text-xs font-semibold outline-none focus:bg-surface pointer-coarse:h-9"
        />
        <span className="rounded-full bg-ink/5 px-1.5 text-[9px] font-semibold text-muted tabular-nums">
          {cards.length === total ? total : `${cards.length}/${total}`}
        </span>
        {list.wipLimit !== undefined && (
          <span
            title={`WIP limit: ${list.wipLimit}${list.wipMode === "block" ? " (blocks new cards)" : ""}`}
            className={`relative inline-flex items-center gap-0.5 rounded-full px-1.5 text-[8px] font-bold tabular-nums ${
              overLimit ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn"
            }`}
          >
            <span aria-hidden="true" className="inline-flex items-center gap-0.5">
              {list.wipMode === "block" && <Lock size={7} strokeWidth={3} />}
              {total}/{list.wipLimit}
            </span>
            <span className="sr-only">
              Card limit: {total} of {list.wipLimit}
              {list.wipMode === "block" ? ", new cards are blocked when full" : ""}
              {overLimit ? ", over the limit" : ""}
            </span>
          </span>
        )}
        <ListMenu list={list} total={total} />
      </header>

      <div ref={setNodeRef} className="flex min-h-8 flex-col gap-2 overflow-y-auto px-px pb-0.5">
        <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <SortableCard key={card.id} card={card} labels={labels} members={members} />
          ))}
        </SortableContext>
        {cards.length === 0 && (
          <p className="m-0 rounded-card border border-dashed border-line-strong px-3 py-5 text-center text-[11.5px] text-muted">
            {total === 0 ? "No cards yet. Add one below or drop a card here." : "No cards match your filters."}
          </p>
        )}
      </div>

      {adding ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="mt-2"
        >
          <textarea
            autoFocus
            rows={2}
            value={draft}
            placeholder="Card title…"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
              if (e.key === "Escape") setAdding(false);
            }}
            className="w-full resize-none rounded-card border border-line-strong bg-surface p-2 text-[12.5px] outline-none focus:border-primary"
          />
          <div className="mt-1 flex gap-1.5">
            <button className="h-[27px] rounded-[7px] bg-primary px-2.5 text-[11px] font-semibold text-white hover:bg-primary-hover">
              Add card
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="h-[27px] rounded-[7px] px-2.5 text-[11px] font-semibold text-muted hover:bg-surface"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="mt-2 flex items-center gap-1.5 rounded-[5px] p-1.5 text-left text-[11px] font-medium text-muted hover:bg-surface hover:text-ink pointer-coarse:p-2.5"
        >
          <Plus size={13} />
          Add card
        </button>
      )}
    </section>
  );
}
