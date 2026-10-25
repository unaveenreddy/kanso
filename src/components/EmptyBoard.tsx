import { useState } from "react";
import { Columns3, Plus } from "lucide-react";
import { useStore } from "../store";

/** Shown when the active board has no lists at all (new board with its lists deleted). */
export function EmptyBoard() {
  const { addList, addStarterLists, setArchiveOpen } = useStore();
  const archivedLists = useStore((s) => s.lists.filter((l) => l.boardId === s.activeBoardId && l.archivedAt).length);
  const [name, setName] = useState("");

  return (
    <div className="grid h-full place-items-center bg-canvas px-4">
      <div className="w-full max-w-[360px] text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-column bg-surface-2 text-muted">
          <Columns3 size={22} />
        </div>
        <h2 className="m-0 text-base font-semibold tracking-tight">This board has no lists yet</h2>
        <p className="mt-1.5 mb-5 text-[12.5px] leading-relaxed text-muted">
          Lists are the columns cards move through, like To do, Doing and Done.
        </p>
        {archivedLists > 0 && (
          <button
            onClick={() => setArchiveOpen(true)}
            className="mb-4 inline-flex h-8 items-center rounded-[7px] border border-line px-3 text-[12px] font-semibold hover:bg-surface-2"
          >
            Restore from Archived ({archivedLists})
          </button>
        )}

        <button
          onClick={addStarterLists}
          className="inline-flex h-9 items-center gap-1.5 rounded-[7px] bg-primary px-4 text-[12px] font-semibold text-white hover:bg-primary-hover"
        >
          Add To do / Doing / Done
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addList(name);
            setName("");
          }}
          className="mt-4 flex items-center gap-1.5"
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Or name your own first list…"
            aria-label="First list name"
            className="h-9 min-w-0 flex-1 rounded-[7px] border border-line bg-surface px-2.5 text-[12px] outline-none focus:border-primary"
          />
          <button
            disabled={!name.trim()}
            aria-label="Add list"
            className="grid size-9 place-items-center rounded-[7px] border border-line text-ink-2 hover:bg-surface-2 disabled:opacity-40"
          >
            <Plus size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
