import type { CSSProperties, KeyboardEvent } from "react";
import { Calendar, CheckSquare, MessageSquare } from "lucide-react";
import type { Card, Label, Member } from "../types";
import { dueInfo, type DueState } from "../lib/due";
import { Avatar } from "./Avatar";

const dueStyle: Record<DueState, string> = {
  overdue: "bg-danger-soft text-danger font-semibold px-1.5 py-0.5 rounded",
  today: "bg-danger-soft text-danger font-semibold px-1.5 py-0.5 rounded",
  soon: "bg-warn-soft text-warn font-semibold px-1.5 py-0.5 rounded",
  later: "text-muted",
};

export function LabelChip({ label }: { label: Label }) {
  return (
    <span
      className="inline-flex h-[18px] items-center rounded-[5px] px-1.5 text-[10.5px] font-medium whitespace-nowrap"
      style={{
        background: `color-mix(in srgb, ${label.color} 13%, var(--chip-base))`,
        color: `color-mix(in srgb, ${label.color} var(--chip-mix), var(--chip-ink))`,
      }}
    >
      {label.name}
    </span>
  );
}

/** What useSortable hands back; applied to the card itself so there is one focusable element. */
export interface SortableBinding {
  setNodeRef: (el: HTMLElement | null) => void;
  style: CSSProperties;
  attributes: object;
  listeners?: Record<string, unknown>;
}

interface Props {
  card: Card;
  labels: Label[];
  assignee?: Member;
  onOpen: () => void;
  dragging?: boolean;
  sortable?: SortableBinding;
}

/** Words only a screen reader hears; they turn badges like "4/9" into a sentence. */
const Say = ({ children }: { children: string }) => <span className="sr-only">{children}</span>;

export function CardItem({ card, labels, assignee, onOpen, dragging, sortable }: Props) {
  const cardLabels = labels.filter((l) => card.labelIds.includes(l.id));
  const done = card.checklist.filter((i) => i.done).length;
  const due = card.dueDate ? dueInfo(card.dueDate) : null;

  return (
    // The card is one button. Its name is built from its own content (not an aria-label, so what
    // is on screen is always part of what is spoken), with hidden words added for context. The
    // title comes first in the reading order even though labels are drawn above it.
    <div
      ref={sortable?.setNodeRef}
      style={sortable?.style}
      {...sortable?.attributes}
      {...sortable?.listeners}
      role="button"
      data-card-title={card.title}
      // The copy shown under the pointer while dragging is purely visual: hide it from
      // assistive tech and the tab order so there aren't two "buttons" for one card.
      tabIndex={dragging ? -1 : 0}
      aria-hidden={dragging || undefined}
      onClick={onOpen}
      onKeyDown={(e) => {
        // dnd-kit's keyboard sensor takes Space; Enter is ours and opens the card.
        (sortable?.listeners?.onKeyDown as ((e: KeyboardEvent<HTMLElement>) => void) | undefined)?.(e);
        if (!e.defaultPrevented && e.key === "Enter") {
          // Opening moves focus into the drawer. Without this, Enter's own default action
          // would then "click" the drawer's newly focused Close button and shut it again.
          e.preventDefault();
          onOpen();
        }
      }}
      // `relative` contains the absolutely positioned screen-reader-only words below. Without a
      // positioned ancestor they escape the board's scroll area and widen the whole page.
      className={`relative flex flex-col rounded-card border border-line bg-surface p-2.5 shadow-card transition-shadow hover:shadow-card-hover ${
        dragging ? "rotate-1 shadow-card-hover" : ""
      }`}
    >
      <Say>Open card: </Say>
      <p className="order-2 m-0 mb-2 text-[12.5px] leading-[1.45] font-medium">{card.title}</p>

      {cardLabels.length > 0 && (
        <div className="order-1 mb-1.5 flex flex-wrap gap-1">
          <Say>. Labels: </Say>
          {cardLabels.map((l) => (
            <LabelChip key={l.id} label={l} />
          ))}
        </div>
      )}

      <div className="order-3 flex min-h-5 items-center gap-2 text-[10px] text-faint">
        {due && (
          <span className={`inline-flex items-center gap-1 tabular-nums ${dueStyle[due.state]}`}>
            <Say>. Due </Say>
            <Calendar size={12} aria-hidden="true" />
            {due.label}
          </span>
        )}
        {card.checklist.length > 0 && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Say>. Checklist </Say>
            <CheckSquare size={12} aria-hidden="true" />
            {done}/{card.checklist.length}
            <Say> done</Say>
          </span>
        )}
        {card.comments.length > 0 && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Say>. Comments </Say>
            <MessageSquare size={12} aria-hidden="true" />
            {card.comments.length}
          </span>
        )}
        {assignee && (
          <span className="ml-auto">
            <Say>. Assigned to </Say>
            <Avatar member={assignee} size={20} />
          </span>
        )}
      </div>
    </div>
  );
}
