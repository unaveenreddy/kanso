import { useRef } from "react";
import { formatDistanceToNow } from "date-fns";
import { ArchiveRestore, Trash2, X } from "lucide-react";
import { useStore } from "../store";
import { useDialog } from "../lib/useDialog";

const restoreBtn =
  "inline-flex h-7 shrink-0 items-center gap-1 rounded-[7px] border border-line px-2 text-[11px] font-semibold hover:bg-surface-2 pointer-coarse:h-10";
const deleteBtn =
  "grid size-7 shrink-0 place-items-center rounded text-muted hover:bg-surface-2 hover:text-danger pointer-coarse:size-10";

/** The active board's archived lists and cards, with restore and permanent delete. */
export function ArchivedCards() {
  const cards = useStore((s) => s.cards);
  const lists = useStore((s) => s.lists);
  const activeBoardId = useStore((s) => s.activeBoardId);
  const { setArchiveOpen, restoreCard, deleteCard, restoreList, deleteList } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref);

  const archivedLists = lists
    .filter((l) => l.boardId === activeBoardId && l.archivedAt)
    .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));
  const liveListIds = new Set(lists.filter((l) => l.boardId === activeBoardId && !l.archivedAt).map((l) => l.id));
  // A card inside an archived list comes back with the list; only cards archived on their own are listed.
  const archivedCards = cards
    .filter((c) => c.boardId === activeBoardId && c.archivedAt && liveListIds.has(c.listId))
    .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));
  const close = () => setArchiveOpen(false);
  const empty = archivedLists.length === 0 && archivedCards.length === 0;

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-3"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            close();
          }
        }}
        className="flex max-h-full w-full max-w-[520px] flex-col rounded-column border border-line bg-surface shadow-card-hover"
      >
        <div className="flex items-center border-b border-line px-4 py-3">
          <h2 id="archive-title" className="m-0 text-base font-semibold tracking-tight">
            Archived
          </h2>
          <button
            data-autofocus
            aria-label="Close archived"
            onClick={close}
            className="ml-auto grid size-7 place-items-center rounded text-muted hover:bg-surface-2 pointer-coarse:size-10"
          >
            <X size={15} />
          </button>
        </div>

        <div className="overflow-y-auto">
          {empty && (
            <p className="m-0 px-4 py-10 text-center text-[12.5px] text-muted">
              Nothing archived. Archive a card or a list to tuck it away without deleting it.
            </p>
          )}

          {archivedLists.length > 0 && (
            <section aria-labelledby="archived-lists-title">
              <h3 id="archived-lists-title" className="m-0 px-4 pt-3 pb-1 text-[10px] font-bold tracking-wider text-muted uppercase">
                Lists
              </h3>
              <ul className="m-0 list-none divide-y divide-line p-0">
                {archivedLists.map((l) => {
                  const n = cards.filter((c) => c.listId === l.id).length;
                  return (
                    <li key={l.id} className="flex items-center gap-2 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-[12.5px] font-medium">{l.title}</p>
                        <p className="m-0 text-[11px] text-muted">
                          {n === 1 ? "1 card" : `${n} cards`} · archived {formatDistanceToNow(l.archivedAt!, { addSuffix: true })}
                        </p>
                      </div>
                      <button aria-label={`Restore list ${l.title}`} onClick={() => restoreList(l.id)} className={restoreBtn}>
                        <ArchiveRestore size={13} />
                        Restore
                      </button>
                      <button
                        aria-label={`Delete list ${l.title} permanently`}
                        title="Delete permanently"
                        onClick={() =>
                          confirm(`Delete the list “${l.title}” and its ${n} card${n === 1 ? "" : "s"} permanently? You can undo this right after.`) &&
                          deleteList(l.id)
                        }
                        className={deleteBtn}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {archivedCards.length > 0 && (
            <section aria-labelledby="archived-cards-title">
              <h3 id="archived-cards-title" className="m-0 px-4 pt-3 pb-1 text-[10px] font-bold tracking-wider text-muted uppercase">
                Cards
              </h3>
              <ul className="m-0 list-none divide-y divide-line p-0">
                {archivedCards.map((c) => (
                  <li key={c.id} className="flex items-center gap-2 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-[12.5px] font-medium">{c.title}</p>
                      <p className="m-0 text-[11px] text-muted">
                        From {lists.find((l) => l.id === c.listId)?.title ?? "a deleted list"} · archived{" "}
                        {formatDistanceToNow(c.archivedAt!, { addSuffix: true })}
                      </p>
                    </div>
                    <button aria-label={`Restore ${c.title}`} onClick={() => restoreCard(c.id)} className={restoreBtn}>
                      <ArchiveRestore size={13} />
                      Restore
                    </button>
                    <button
                      aria-label={`Delete ${c.title} permanently`}
                      title="Delete permanently"
                      onClick={() => confirm(`Delete "${c.title}" permanently? You can undo this right after.`) && deleteCard(c.id)}
                      className={deleteBtn}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
