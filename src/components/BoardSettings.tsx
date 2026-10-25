import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, Archive, Tags, Trash2, X } from "lucide-react";
import { BOARD_BACKGROUNDS, BOARD_ICON_KEYS, COLOR_PRESETS, type BoardIconKey } from "../data/presets";
import { useDialog } from "../lib/useDialog";
import { boardCanvasStyle } from "../lib/boardStyle";
import { useStore } from "../store";
import { BoardIcon, ICONS } from "./BoardIcon";

const actionBtn =
  "flex h-9 w-full items-center gap-2 rounded-[7px] border border-line px-3 text-left text-[12px] font-semibold hover:bg-surface-2 pointer-coarse:h-11";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1.5 p-0 text-[10px] font-bold tracking-wider text-muted uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Name, icon, colour and background of the active board, plus duplicate, archive and delete. */
export function BoardSettings() {
  const board = useStore((s) => s.boards.find((b) => b.id === s.activeBoardId));
  const activeCount = useStore((s) => s.boards.filter((b) => !b.archivedAt).length);
  const { setBoardSettingsOpen, setLabelsOpen, updateBoard, duplicateBoard, archiveBoard, deleteBoard } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref);

  const [name, setName] = useState(board?.name ?? "");
  useEffect(() => setName(board?.name ?? ""), [board?.name]);

  const close = () => setBoardSettingsOpen(false);
  if (!board) return null;

  const commitName = () => {
    updateBoard(board.id, { name });
    if (!name.trim()) setName(board.name);
  };
  const icon = (board.icon ?? "columns") as BoardIconKey;
  const isLastActive = activeCount <= 1;

  const swatch = "size-6 rounded-full border border-line-strong peer-checked:ring-2 peer-checked:ring-primary peer-checked:ring-offset-2 peer-checked:ring-offset-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary pointer-coarse:size-9";

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-3"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="board-settings-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            close();
          }
        }}
        className="flex max-h-full w-full max-w-[520px] flex-col rounded-column border border-line bg-surface shadow-card-hover"
      >
        <div className="flex items-center border-b border-line px-4 py-3">
          <h2 id="board-settings-title" className="m-0 text-base font-semibold tracking-tight">
            Board settings
          </h2>
          <button
            data-autofocus
            aria-label="Close board settings"
            onClick={close}
            className="ml-auto grid size-7 place-items-center rounded text-muted hover:bg-surface-2 pointer-coarse:size-10"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-4">
          <div>
            <label htmlFor="board-name" className="mb-1.5 block text-[10px] font-bold tracking-wider text-muted uppercase">
              Name
            </label>
            <input
              id="board-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => e.key === "Enter" && commitName()}
              className="h-9 w-full rounded-[7px] border border-line bg-surface px-2.5 text-[13px] outline-none focus:border-primary pointer-coarse:h-11"
            />
          </div>

          <Group title="Icon">
            <div className="flex flex-wrap gap-1.5">
              {BOARD_ICON_KEYS.map((key) => (
                <label key={key} title={ICONS[key].name} className="relative">
                  <input
                    type="radio"
                    name="board-icon"
                    value={key}
                    checked={icon === key}
                    onChange={() => updateBoard(board.id, { icon: key })}
                    className="peer sr-only"
                  />
                  <span
                    className="grid size-8 cursor-pointer place-items-center rounded-[7px] border border-line text-ink-2 hover:bg-surface-2 peer-checked:border-primary peer-checked:bg-primary-soft peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary pointer-coarse:size-11"
                  >
                    <BoardIcon icon={key} size={16} />
                  </span>
                  <span className="sr-only">{ICONS[key].name}</span>
                </label>
              ))}
            </div>
          </Group>

          <Group title="Colour">
            <div className="flex flex-wrap items-center gap-1.5">
              <label title="No colour" className="relative">
                <input
                  type="radio"
                  name="board-color"
                  checked={!board.color}
                  onChange={() => updateBoard(board.id, { color: undefined, background: "none" })}
                  className="peer sr-only"
                />
                <span
                  className="grid h-7 cursor-pointer place-items-center rounded-full border border-line-strong px-2.5 text-[11px] font-semibold text-ink-2 peer-checked:ring-2 peer-checked:ring-primary peer-checked:ring-offset-2 peer-checked:ring-offset-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary pointer-coarse:h-9"
                >
                  None
                </span>
              </label>
              {COLOR_PRESETS.map((c) => (
                <label key={c.id} title={c.name} className="relative">
                  <input
                    type="radio"
                    name="board-color"
                    value={c.value}
                    checked={board.color === c.value}
                    onChange={() => updateBoard(board.id, { color: c.value })}
                    className="peer sr-only"
                  />
                  <span className={`${swatch} block cursor-pointer`} style={{ background: c.value }} />
                  <span className="sr-only">{c.name}</span>
                </label>
              ))}
            </div>
          </Group>

          <Group title="Background">
            <div className="flex flex-wrap gap-2">
              {BOARD_BACKGROUNDS.map((bg) => (
                <label key={bg.id} className="relative">
                  <input
                    type="radio"
                    name="board-background"
                    value={bg.id}
                    disabled={!board.color && bg.id !== "none"}
                    checked={(board.background ?? "none") === bg.id}
                    onChange={() => updateBoard(board.id, { background: bg.id })}
                    className="peer sr-only"
                  />
                  <span className="inline-flex h-8 cursor-pointer items-center rounded-[7px] border border-line px-3 text-[12px] font-semibold peer-checked:border-primary peer-checked:bg-primary-soft peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary pointer-coarse:h-10">
                    {bg.name}
                  </span>
                </label>
              ))}
            </div>
            {!board.color && <p className="mt-1.5 mb-0 text-[11px] text-muted">Pick a colour to use a tint or gradient.</p>}
            <div
              aria-hidden="true"
              className="mt-2.5 flex h-14 items-center gap-2 rounded-[7px] border border-line bg-canvas px-3 text-[12px] font-semibold"
              style={boardCanvasStyle(board)}
            >
              <BoardIcon icon={icon} color={board.color} size={16} />
              {board.name}
            </div>
          </Group>

          <div className="space-y-2 border-t border-line pt-4">
            <button
              onClick={() => {
                close();
                setLabelsOpen(true);
              }}
              className={actionBtn}
            >
              <Tags size={14} className="text-muted" />
              Edit labels…
            </button>
            <button
              onClick={() => {
                if (duplicateBoard(board.id)) close();
              }}
              className={actionBtn}
            >
              <Copy size={14} className="text-muted" />
              Duplicate board
              <span className="ml-auto text-[11px] font-normal text-muted">Lists, cards and labels; no comments</span>
            </button>
            <button
              disabled={isLastActive}
              onClick={() => {
                close();
                archiveBoard(board.id);
              }}
              title={isLastActive ? "Keep at least one active board" : undefined}
              className={`${actionBtn} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <Archive size={14} className="text-muted" />
              Archive board
            </button>
            <button
              disabled={isLastActive}
              onClick={() => {
                const cards = useStore.getState().cards.filter((c) => c.boardId === board.id).length;
                if (confirm(`Delete “${board.name}” and its ${cards} card${cards === 1 ? "" : "s"}? You can undo this.`)) {
                  close();
                  deleteBoard(board.id);
                }
              }}
              title={isLastActive ? "You need at least one board" : undefined}
              className={`${actionBtn} text-danger disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <Trash2 size={14} />
              Delete board…
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
