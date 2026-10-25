import { useEffect, useRef, useState } from "react";
import { ArchiveRestore, Check, ChevronDown, Plus, Settings, Star, Trash2 } from "lucide-react";
import { useStore } from "../store";
import { BoardIcon } from "./BoardIcon";

const rowBtn =
  "grid size-6 shrink-0 place-items-center rounded text-muted hover:bg-surface-2 hover:text-ink pointer-coarse:size-9";

/** Board picker: switch, star, create, and restore archived boards. Settings live in their own dialog. */
export function BoardMenu() {
  const allBoards = useStore((s) => s.boards);
  const activeBoardId = useStore((s) => s.activeBoardId);
  const recentBoardIds = useStore((s) => s.recentBoardIds);
  const { selectBoard, createBoard, toggleStar, restoreBoard, deleteBoard, setBoardSettingsOpen } = useStore();

  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const boards = allBoards.filter((b) => !b.archivedAt);
  const archived = allBoards.filter((b) => b.archivedAt).sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));
  const active = boards.find((b) => b.id === activeBoardId);
  // Recent shortcuts only help once there are more boards than fit in one glance.
  const recent =
    boards.length > 3
      ? recentBoardIds
          .map((id) => boards.find((b) => b.id === id))
          .filter((b): b is (typeof boards)[number] => !!b && b.id !== activeBoardId)
          .slice(0, 3)
      : [];
  // Favorites first, then alphabetical — stable so rows don't jump while editing.
  const sorted = [...boards].sort((a, b) => Number(b.starred) - Number(a.starred) || a.name.localeCompare(b.name));

  const close = () => {
    setOpen(false);
    setNewName("");
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!active) return null;

  const pick = (id: string) => {
    selectBoard(id);
    close();
  };

  return (
    <div ref={rootRef} className="relative flex items-center gap-1.5">
      <button
        ref={triggerRef}
        aria-controls="board-popover"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex h-[30px] max-w-[260px] items-center gap-1.5 rounded-[7px] border border-line bg-surface px-2.5 text-[12px] font-semibold hover:bg-surface-2 pointer-coarse:h-10"
      >
        <BoardIcon icon={active.icon} color={active.color} />
        <span className="truncate">{active.name}</span>
        <ChevronDown size={14} className="shrink-0 text-muted" />
      </button>
      <button
        aria-label={active.starred ? "Remove from favorites" : "Add to favorites"}
        aria-pressed={active.starred}
        title={active.starred ? "Unstar board" : "Star board"}
        onClick={() => toggleStar(active.id)}
        className={rowBtn}
      >
        <Star size={15} className={active.starred ? "fill-amber-400 text-amber-400" : ""} />
      </button>
      <button
        aria-label="Board settings"
        title="Board settings: name, icon, colour, labels, duplicate, archive"
        onClick={() => setBoardSettingsOpen(true)}
        className={rowBtn}
      >
        <Settings size={15} />
      </button>

      {open && (
        <div
          id="board-popover"
          role="group"
          aria-label="Boards"
          onKeyDown={(e) => {
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-board-item]")];
            if (items.length === 0) return;
            e.preventDefault();
            const at = items.indexOf(document.activeElement as HTMLElement);
            const next = e.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
            items[at === -1 && e.key === "ArrowDown" ? 0 : next].focus();
          }}
          className="absolute top-[36px] left-0 z-30 w-[min(300px,calc(100vw-1.5rem))] rounded-[10px] border border-line bg-surface p-1.5 shadow-card-hover"
        >
          {recent.length > 0 && (
            <div role="group" aria-label="Recent boards" className="mb-1 border-b border-line pb-1">
              <div className="px-2.5 pt-1 pb-0.5 text-[9.5px] font-bold tracking-wider text-muted uppercase">Recent</div>
              {recent.map((b) => (
                <button
                  key={b.id}
                  data-board-item
                  onClick={() => pick(b.id)}
                  className="flex h-8 w-full items-center gap-2 rounded-[7px] px-2.5 text-left text-[12px] hover:bg-surface-2 pointer-coarse:h-11"
                >
                  <BoardIcon icon={b.icon} color={b.color} />
                  <span className="truncate">{b.name}</span>
                </button>
              ))}
            </div>
          )}

          <div className="max-h-[280px] overflow-y-auto">
            {sorted.map((b) => (
              <div
                key={b.id}
                className={`flex items-center gap-1 rounded-[7px] px-1 ${b.id === activeBoardId ? "bg-surface-2" : "hover:bg-surface-2"}`}
              >
                <button
                  data-board-item
                  aria-current={b.id === activeBoardId ? "true" : undefined}
                  onClick={() => pick(b.id)}
                  className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded px-1.5 text-left text-[12px] pointer-coarse:h-11"
                >
                  <span className="grid size-3.5 shrink-0 place-items-center">
                    {b.id === activeBoardId && <Check size={13} className="text-primary" />}
                  </span>
                  <BoardIcon icon={b.icon} color={b.color} />
                  <span className="truncate">{b.name}</span>
                </button>
                <button
                  aria-label={b.starred ? `Unstar ${b.name}` : `Star ${b.name}`}
                  aria-pressed={b.starred}
                  onClick={() => toggleStar(b.id)}
                  className={`${rowBtn} ${b.starred ? "" : "opacity-0 hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"}`}
                >
                  <Star size={13} className={b.starred ? "fill-amber-400 text-amber-400" : ""} />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              createBoard(newName);
              close();
            }}
            className="mt-1.5 flex items-center gap-1.5 border-t border-line pt-1.5"
          >
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New board name…"
              aria-label="New board name"
              className="h-7 min-w-0 flex-1 rounded-[5px] border border-line bg-surface px-2 text-[12px] outline-none focus:border-primary pointer-coarse:h-10"
            />
            <button
              disabled={!newName.trim()}
              className="inline-flex h-7 items-center gap-1 rounded-[7px] bg-primary px-2.5 text-[11px] font-semibold text-white hover:bg-primary-hover disabled:opacity-40 pointer-coarse:h-10"
            >
              <Plus size={13} />
              Create
            </button>
          </form>

          {archived.length > 0 && (
            <details className="mt-1.5 border-t border-line pt-1.5">
              <summary className="cursor-pointer px-2 py-1 text-[11px] font-semibold text-muted hover:text-ink">
                Archived boards ({archived.length})
              </summary>
              <ul className="m-0 mt-1 list-none p-0">
                {archived.map((b) => (
                  <li key={b.id} className="flex items-center gap-1 px-1">
                    <span className="min-w-0 flex-1 truncate px-1.5 text-[12px] text-ink-2">{b.name}</span>
                    <button aria-label={`Restore ${b.name}`} title="Restore" onClick={() => restoreBoard(b.id)} className={rowBtn}>
                      <ArchiveRestore size={13} />
                    </button>
                    <button
                      aria-label={`Delete ${b.name} permanently`}
                      title="Delete permanently"
                      onClick={() => {
                        const n = useStore.getState().cards.filter((c) => c.boardId === b.id).length;
                        if (confirm(`Delete “${b.name}” and its ${n} card${n === 1 ? "" : "s"} permanently? You can undo this.`)) deleteBoard(b.id);
                      }}
                      className={`${rowBtn} hover:text-danger`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
