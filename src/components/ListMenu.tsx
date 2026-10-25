import { useEffect, useId, useRef, useState } from "react";
import { Archive, ChevronsLeft, MoreHorizontal, Trash2 } from "lucide-react";
import { useStore } from "../store";
import type { List } from "../types";

interface Props {
  list: List;
  /** Cards in the list, archived ones excluded. */
  total: number;
}

const itemBtn =
  "flex h-9 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[12px] hover:bg-surface-2 pointer-coarse:h-11";

/** Per-list options: card (WIP) limit, collapse, delete. A disclosure popover, not an ARIA menu. */
export function ListMenu({ list, total }: Props) {
  const { setWipLimit, setWipMode, toggleCollapsed, archiveList, deleteList } = useStore();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverId = useId();
  const limitId = useId();

  const close = (returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close(true);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Keyboard and screen-reader users land in the popover when it opens.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const commitLimit = () => {
    const text = draft.trim();
    // A number field reports "" for unparseable text like "1e" too, which must not wipe the limit.
    const unreadable = inputRef.current?.validity.badInput;
    if (text === "" && !unreadable) return setWipLimit(list.id, undefined);
    if (unreadable) return setDraft(list.wipLimit === undefined ? "" : String(list.wipLimit));
    const n = Number(text);
    // Anything that isn't a whole number >= 1 snaps back to what is saved.
    if (Number.isInteger(n) && n >= 1) setWipLimit(list.id, n);
    else setDraft(list.wipLimit === undefined ? "" : String(list.wipLimit));
  };

  const over = list.wipLimit !== undefined && total > list.wipLimit;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        aria-label={`Options for list ${list.title}`}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => {
          if (!open) setDraft(list.wipLimit === undefined ? "" : String(list.wipLimit));
          setOpen(!open);
        }}
        className="grid size-[22px] place-items-center rounded text-muted opacity-0 group-hover:opacity-100 hover:bg-surface focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:size-9 pointer-coarse:opacity-100"
      >
        <MoreHorizontal size={14} />
      </button>

      {open && (
        <div
          id={popoverId}
          role="group"
          aria-label={`Options for ${list.title}`}
          className="absolute top-full right-0 z-30 mt-1 w-[min(250px,80vw)] rounded-[10px] border border-line bg-surface p-2 shadow-card-hover"
        >
          <label htmlFor={limitId} className="block px-1 text-[11px] font-semibold text-ink-2">
            Card limit
          </label>
          <input
            id={limitId}
            ref={inputRef}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={draft}
            placeholder="No limit"
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitLimit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitLimit();
              }
            }}
            className="mt-1 h-8 w-full rounded-[5px] border border-line bg-surface px-2 text-[12px] outline-none focus:border-primary pointer-coarse:h-10"
          />
          <p className={`mt-1 mb-2 px-1 text-[11px] leading-snug ${over ? "text-danger" : "text-muted"}`}>
            {over
              ? `Over the limit: ${total} cards, limit ${list.wipLimit}.`
              : "The most cards this list should hold. Leave empty for no limit."}
          </p>

          {list.wipLimit !== undefined && (
            <fieldset className="m-0 mb-2 border-0 p-0">
              <legend className="px-1 text-[11px] font-semibold text-ink-2">When the list is full</legend>
              {(
                [
                  ["warn", "Only warn me"],
                  ["block", "Don’t allow more cards"],
                ] as const
              ).map(([mode, text]) => (
                <label key={mode} className="flex cursor-pointer items-center gap-2 px-1 py-1 text-[12px] pointer-coarse:py-2">
                  <input
                    type="radio"
                    name={`wip-mode-${list.id}`}
                    checked={(list.wipMode ?? "warn") === mode}
                    onChange={() => setWipMode(list.id, mode)}
                    className="size-3.5 accent-primary"
                  />
                  {text}
                </label>
              ))}
              {list.wipMode === "block" && (
                <p className="m-0 px-1 text-[11px] leading-snug text-muted">
                  New, moved-in, copied and restored cards are refused. Cards can still be moved out or reordered.
                </p>
              )}
            </fieldset>
          )}

          <div className="border-t border-line pt-1">
            <button
              onClick={() => {
                toggleCollapsed(list.id);
                close();
              }}
              className={itemBtn}
            >
              <ChevronsLeft size={14} className="text-muted" />
              Collapse list
            </button>
            <button
              onClick={() => {
                close();
                archiveList(list.id);
              }}
              className={itemBtn}
            >
              <Archive size={14} className="text-muted" />
              Archive list
            </button>
            <button
              onClick={() => {
                if (confirm(`Delete "${list.title}" and its ${total} card${total === 1 ? "" : "s"}? You can undo this.`)) {
                  close();
                  deleteList(list.id);
                }
              }}
              className={`${itemBtn} text-danger`}
            >
              <Trash2 size={14} />
              Delete list…
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
