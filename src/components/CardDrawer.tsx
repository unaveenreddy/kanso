import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { Archive, Copy, MessageSquare, Tags, Trash2, X } from "lucide-react";
import { useStore } from "../store";
import { uid } from "../data/seed";
import { useDialog } from "../lib/useDialog";
import { Avatar } from "./Avatar";
import { DescriptionField } from "./DescriptionField";
import { LabelChip } from "./CardItem";

/** Mounts the dialog only while a card is open, so focus handling starts and ends with it. */
export function CardDrawer() {
  const selectedCardId = useStore((s) => s.selectedCardId);
  const exists = useStore((s) => s.cards.some((c) => c.id === s.selectedCardId));
  if (!selectedCardId || !exists) return null;
  return <DrawerBody key={selectedCardId} />;
}

function DrawerBody() {
  const {
    selectedCardId,
    openCard,
    updateCard,
    deleteCard,
    duplicateCard,
    archiveCard,
    setLabelsOpen,
    addComment,
    addMember,
    removeMember,
  } = useStore();
  const card = useStore((s) => s.cards.find((c) => c.id === s.selectedCardId));
  const list = useStore((s) => s.lists.find((l) => l.id === card?.listId));
  const board = useStore((s) => s.boards.find((b) => b.id === card?.boardId));
  const [comment, setComment] = useState("");
  const [newItem, setNewItem] = useState("");
  const [newPerson, setNewPerson] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialog(dialogRef);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && openCard(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openCard]);

  if (!selectedCardId || !card || !board) return null;
  const assignee = board.members.find((m) => m.id === card.assigneeId);
  const done = card.checklist.filter((i) => i.done).length;

  const toggleLabel = (id: string) =>
    updateCard(card.id, {
      labelIds: card.labelIds.includes(id) ? card.labelIds.filter((l) => l !== id) : [...card.labelIds, id],
    });

  return (
    <>
      <div className="fixed inset-0 z-10 bg-black/40" onClick={() => openCard(null)} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Card details"
        className="fixed inset-y-0 right-0 z-20 flex w-[min(424px,100%)] flex-col border-l border-line bg-surface shadow-[-24px_0_60px_rgba(0,0,0,0.18)]"
      >
        <div className="flex h-[46px] items-center gap-2 border-b border-line px-4">
          <span className="text-[9.5px] font-semibold tracking-wider text-muted uppercase">{list?.title}</span>
          <button
            aria-label="Duplicate card"
            title="Duplicate card (checklist starts unchecked; comments are not copied)"
            onClick={() => {
              const copy = duplicateCard(card.id);
              if (copy) openCard(copy);
            }}
            className="ml-auto grid size-[26px] place-items-center rounded text-muted hover:bg-surface-2 hover:text-ink pointer-coarse:size-10"
          >
            <Copy size={15} />
          </button>
          <button
            aria-label="Archive card"
            title="Archive card (restore it later from Archived)"
            onClick={() => archiveCard(card.id)}
            className="grid size-[26px] place-items-center rounded text-muted hover:bg-surface-2 hover:text-ink pointer-coarse:size-10"
          >
            <Archive size={15} />
          </button>
          <button
            aria-label="Delete card"
            title="Delete card permanently"
            onClick={() => confirm("Delete this card permanently? You can undo this right after.") && deleteCard(card.id)}
            className="grid size-[26px] place-items-center rounded text-muted hover:bg-surface-2 hover:text-danger pointer-coarse:size-10"
          >
            <Trash2 size={15} />
          </button>
          <button
            data-autofocus
            aria-label="Close card"
            onClick={() => openCard(null)}
            className="grid size-[26px] place-items-center rounded text-muted hover:bg-surface-2 pointer-coarse:size-10"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-[18px]">
          <h2 className="sr-only">Card details</h2>
          <input
            aria-label="Card title"
            value={card.title}
            onChange={(e) => updateCard(card.id, { title: e.target.value })}
            className="w-full rounded bg-transparent text-xl font-semibold tracking-tight outline-none focus:bg-surface-2"
          />

          <div className="space-y-2 border-y border-line py-3 text-[11px]">
            <div className="flex items-center gap-2.5">
              <label htmlFor="card-assignee" className="w-[78px] text-muted">
                Assignee
              </label>
              {assignee && <Avatar member={assignee} size={20} />}
              <select
                id="card-assignee"
                value={card.assigneeId ?? ""}
                onChange={(e) => updateCard(card.id, { assigneeId: e.target.value || undefined })}
                className="h-[26px] min-w-0 rounded-[5px] border border-line bg-surface px-1.5 text-[11px]"
              >
                <option value="">Unassigned</option>
                {board.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <details className="ml-[88px] text-[11px]">
              <summary className="cursor-pointer text-muted hover:text-ink">People on this board</summary>
              <ul className="m-0 mt-1.5 list-none space-y-1 p-0">
                {board.members.length === 0 && <li className="text-faint">No one yet — add a name below.</li>}
                {board.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-2">
                    <Avatar member={m} size={18} />
                    <span className="min-w-0 flex-1 truncate">{m.name}</span>
                    <button
                      aria-label={`Remove ${m.name} from this board`}
                      onClick={() => confirm(`Remove ${m.name}? Their cards become unassigned.`) && removeMember(board.id, m.id)}
                      className="grid size-5 place-items-center rounded text-muted hover:bg-surface-2 hover:text-danger pointer-coarse:size-8"
                    >
                      <X size={12} />
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="mt-1.5 flex gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  const id = addMember(board.id, newPerson);
                  if (id) updateCard(card.id, { assigneeId: id });
                  setNewPerson("");
                }}
              >
                <input
                  value={newPerson}
                  onChange={(e) => setNewPerson(e.target.value)}
                  placeholder="Add and assign…"
                  aria-label="New person's name"
                  className="h-[26px] min-w-0 flex-1 rounded-[5px] border border-line bg-surface px-2 text-[11px] outline-none focus:border-primary"
                />
                <button
                  disabled={!newPerson.trim()}
                  className="h-[26px] rounded-[5px] bg-primary px-2 text-[11px] font-semibold text-white hover:bg-primary-hover disabled:opacity-40"
                >
                  Add
                </button>
              </form>
            </details>
            <div className="flex items-center gap-2.5">
              <span className="w-[78px] text-muted">Due date</span>
              <input
                type="date"
                aria-label="Due date"
                value={card.dueDate ?? ""}
                onChange={(e) => updateCard(card.id, { dueDate: e.target.value || undefined })}
                className="h-[26px] rounded-[5px] border border-line px-1.5 text-[11px]"
              />
            </div>
            <div className="flex items-start gap-2.5">
              <span className="w-[78px] pt-0.5 text-muted">Labels</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {board.labels.map((l) => (
                  <button
                    key={l.id}
                    aria-pressed={card.labelIds.includes(l.id)}
                    onClick={() => toggleLabel(l.id)}
                    className={`rounded-[5px] ring-offset-1 ring-offset-surface ${
                      card.labelIds.includes(l.id) ? "ring-2 ring-primary" : "hover:ring-2 hover:ring-line-strong"
                    }`}
                  >
                    <LabelChip label={l} />
                  </button>
                ))}
                {board.labels.length === 0 && <span className="text-faint">No labels yet.</span>}
                <button
                  onClick={() => setLabelsOpen(true)}
                  className="inline-flex h-[22px] items-center gap-1 rounded-[5px] px-1.5 text-[11px] font-semibold text-muted hover:bg-surface-2 hover:text-ink pointer-coarse:h-9"
                >
                  <Tags size={12} />
                  Edit labels
                </button>
              </div>
            </div>
          </div>

          <section>
            <DescriptionField value={card.description} onChange={(description) => updateCard(card.id, { description })} />
          </section>

          <section>
            <h3 className="mb-2 flex items-center text-[10px] font-bold tracking-wider text-muted uppercase">
              Checklist
              {card.checklist.length > 0 && (
                <span className="ml-auto text-[9px] font-semibold tracking-normal text-faint normal-case">
                  {done} of {card.checklist.length}
                </span>
              )}
            </h3>
            <div className="space-y-1">
              {card.checklist.length === 0 && (
                <p className="m-0 text-[11px] text-faint">Break the work into steps — add the first one below.</p>
              )}
              {card.checklist.map((item) => (
                <label key={item.id} className="flex cursor-pointer items-start gap-2 py-1 text-[11.5px]">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() =>
                      updateCard(card.id, {
                        checklist: card.checklist.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)),
                      })
                    }
                    className="mt-0.5 size-3.5 accent-primary"
                  />
                  <span className={item.done ? "text-faint line-through" : "text-ink-2"}>{item.text}</span>
                </label>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = newItem.trim();
                if (!text) return;
                updateCard(card.id, { checklist: [...card.checklist, { id: uid(), text, done: false }] });
                setNewItem("");
              }}
            >
              <input
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                placeholder="Add an item…"
                aria-label="New checklist item"
                className="mt-1 h-7 w-full rounded-[5px] border border-line px-2 text-[11px] outline-none focus:border-primary"
              />
            </form>
          </section>

          <section>
            <h3 className="mb-2 text-[10px] font-bold tracking-wider text-muted uppercase">Comments</h3>
            {card.comments.length === 0 && <p className="m-0 text-[11px] text-faint">No comments yet.</p>}
            {card.comments.map((c) => (
              <div key={c.id} className="py-1.5">
                <time className="text-[8.5px] text-faint">{format(c.createdAt, "MMM d, HH:mm")}</time>
                <p className="m-0 text-[11px] leading-[1.55] text-ink-2">{c.text}</p>
              </div>
            ))}
          </section>
        </div>

        <footer className="border-t border-line p-3">
          <textarea
            aria-label="Comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write a comment…"
            className="h-11 w-full resize-none rounded-[5px] border border-line p-2 text-[11px] outline-none focus:border-primary"
          />
          <div className="mt-2 flex justify-end">
            <button
              onClick={() => {
                addComment(card.id, comment);
                setComment("");
              }}
              className="inline-flex h-[27px] items-center gap-1.5 rounded-[7px] bg-primary px-2.5 text-[11px] font-semibold text-white hover:bg-primary-hover"
            >
              <MessageSquare size={13} />
              Comment
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}
