import { useState, type ReactNode } from "react";
import { Sparkles, X } from "lucide-react";
import { useStore } from "../store";

const KEY = "kanso-welcome-dismissed";

const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded border border-line bg-surface px-1 py-px font-sans text-[10px] font-semibold text-ink-2">
    {children}
  </kbd>
);

/** One-time tour for first-time visitors. Dismissal is remembered in localStorage. */
export function Welcome() {
  const [dismissed, setDismissed] = useState(read);
  const createBoard = useStore((s) => s.createBoard);

  if (dismissed) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* storage blocked — banner just returns next visit */
    }
    setDismissed(true);
  };

  return (
    <section
      aria-label="Welcome to Kanso"
      className="flex shrink-0 items-start gap-3 border-b border-line bg-primary-soft px-3 py-3 sm:px-5"
    >
      <Sparkles size={16} className="mt-0.5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1 text-[12px] leading-relaxed text-ink-2">
        <p className="m-0 font-semibold text-ink">Welcome to Kanso — your boards live on this device.</p>
        <ul className="m-0 mt-1 list-none space-y-0.5 p-0">
          <li>Drag cards between lists (press and hold on touch screens). Drag the grip to reorder lists.</li>
          <li>
            Press <Kbd>/</Kbd> to search, <Kbd>Ctrl</Kbd> <Kbd>Z</Kbd> to undo. Use Export now and then to keep a
            backup.
          </li>
        </ul>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            onClick={() => {
              createBoard("My first board");
              dismiss();
            }}
            className="h-7 rounded-[7px] bg-primary px-2.5 text-[11px] font-semibold text-white hover:bg-primary-hover"
          >
            Start my own board
          </button>
          <button
            onClick={dismiss}
            className="h-7 rounded-[7px] border border-line bg-surface px-2.5 text-[11px] font-semibold hover:bg-surface-2"
          >
            Explore the sample
          </button>
        </div>
      </div>
      <button
        aria-label="Dismiss welcome"
        onClick={dismiss}
        className="grid size-6 shrink-0 place-items-center rounded text-muted hover:bg-surface hover:text-ink pointer-coarse:size-9"
      >
        <X size={14} />
      </button>
    </section>
  );
}
