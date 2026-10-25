import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { COLOR_PRESETS, LABEL_NAME_MAX } from "../data/presets";
import { useDialog } from "../lib/useDialog";
import { useStore } from "../store";
import type { Label } from "../types";
import { LabelChip } from "./CardItem";

function ColourSelect({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  const isPreset = COLOR_PRESETS.some((c) => c.value === value);
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 rounded-[5px] border border-line bg-surface px-1.5 text-[12px] pointer-coarse:h-10"
    >
      {!isPreset && <option value={value}>Custom</option>}
      {COLOR_PRESETS.map((c) => (
        <option key={c.id} value={c.value}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

function LabelRow({ boardId, label, uses }: { boardId: string; label: Label; uses: number }) {
  const { updateLabel, deleteLabel } = useStore();
  const [draft, setDraft] = useState(label.name);
  // Keep the field in step when the name changes from elsewhere (undo, redo).
  useEffect(() => setDraft(label.name), [label.name]);

  const commit = () => {
    updateLabel(boardId, label.id, { name: draft });
    if (!draft.trim()) setDraft(label.name); // empty names aren't allowed: snap back
  };

  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <span className="w-[92px] shrink-0">
        <LabelChip label={{ ...label, name: draft.trim() || label.name }} />
      </span>
      <input
        aria-label={`Name of label ${label.name}`}
        value={draft}
        maxLength={LABEL_NAME_MAX}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        className="h-8 min-w-[110px] flex-1 rounded-[5px] border border-line bg-surface px-2 text-[12px] outline-none focus:border-primary pointer-coarse:h-10"
      />
      <ColourSelect
        label={`Colour for label ${label.name}`}
        value={label.color}
        onChange={(color) => updateLabel(boardId, label.id, { color })}
      />
      <span className="w-12 shrink-0 text-[11px] text-muted tabular-nums">{uses === 1 ? "1 card" : `${uses} cards`}</span>
      <button
        aria-label={`Delete label ${label.name}`}
        onClick={() => {
          const where = uses > 0 ? ` It will be removed from ${uses} card${uses === 1 ? "" : "s"}.` : "";
          if (confirm(`Delete the label “${label.name}”?${where} You can undo this.`)) deleteLabel(boardId, label.id);
        }}
        className="grid size-8 shrink-0 place-items-center rounded text-muted hover:bg-surface-2 hover:text-danger pointer-coarse:size-10"
      >
        <Trash2 size={14} />
      </button>
    </li>
  );
}

/** Add, rename, recolour and delete the active board's labels. */
export function LabelsDialog() {
  const board = useStore((s) => s.boards.find((b) => b.id === s.activeBoardId));
  const cards = useStore((s) => s.cards);
  const { setLabelsOpen, addLabel } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref);

  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(COLOR_PRESETS[8].value);
  const close = () => setLabelsOpen(false);

  if (!board) return null;
  const usesOf = (id: string) => cards.filter((c) => c.boardId === board.id && c.labelIds.includes(id)).length;

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-3"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="labels-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            close();
          }
        }}
        className="flex max-h-full w-full max-w-[560px] flex-col rounded-column border border-line bg-surface shadow-card-hover"
      >
        <div className="flex items-center border-b border-line px-4 py-3">
          <h2 id="labels-title" className="m-0 text-base font-semibold tracking-tight">
            Labels on {board.name}
          </h2>
          <button
            data-autofocus
            aria-label="Close labels"
            onClick={close}
            className="ml-auto grid size-7 place-items-center rounded text-muted hover:bg-surface-2 pointer-coarse:size-10"
          >
            <X size={15} />
          </button>
        </div>

        <div className="overflow-y-auto px-4">
          {board.labels.length === 0 ? (
            <p className="m-0 py-8 text-center text-[12.5px] text-muted">No labels yet. Add the first one below.</p>
          ) : (
            <ul className="m-0 list-none divide-y divide-line p-0">
              {board.labels.map((l) => (
                <LabelRow key={l.id} boardId={board.id} label={l} uses={usesOf(l.id)} />
              ))}
            </ul>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (addLabel(board.id, name, color)) setName("");
          }}
          className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3"
        >
          <input
            aria-label="New label name"
            value={name}
            maxLength={LABEL_NAME_MAX}
            placeholder="New label…"
            onChange={(e) => setName(e.target.value)}
            className="h-8 min-w-[130px] flex-1 rounded-[5px] border border-line bg-surface px-2 text-[12px] outline-none focus:border-primary pointer-coarse:h-10"
          />
          <ColourSelect label="Colour for the new label" value={color} onChange={setColor} />
          <button
            disabled={!name.trim()}
            className="inline-flex h-8 items-center gap-1 rounded-[7px] bg-primary px-3 text-[12px] font-semibold text-white hover:bg-primary-hover disabled:opacity-40 pointer-coarse:h-10"
          >
            <Plus size={13} />
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
