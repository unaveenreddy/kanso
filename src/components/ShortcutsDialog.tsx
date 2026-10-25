import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useStore } from "../store";
import { useDialog } from "../lib/useDialog";

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-grid min-w-[22px] place-items-center rounded border border-line-strong bg-surface-2 px-1.5 py-0.5 font-sans text-[10.5px] font-semibold text-ink-2">
    {children}
  </kbd>
);

interface Shortcut {
  keys: string[][];
  label: string;
}

const groups: { title: string; items: Shortcut[] }[] = [
  {
    title: "General",
    items: [
      { keys: [["Ctrl", "K"]], label: "Open the command palette" },
      { keys: [["?"]], label: "Show this list" },
      { keys: [["Esc"]], label: "Close a dialog, card or menu" },
    ],
  },
  {
    title: "Board",
    items: [
      { keys: [["/"]], label: "Search cards" },
      { keys: [["N"]], label: "New card" },
      { keys: [["B"], ["L"]], label: "Board view, list view" },
      { keys: [["Enter"]], label: "Open the focused card" },
    ],
  },
  {
    title: "Editing",
    items: [
      { keys: [["Ctrl", "Z"]], label: "Undo" },
      { keys: [["Ctrl", "Shift", "Z"], ["Ctrl", "Y"]], label: "Redo" },
    ],
  },
  {
    title: "Moving cards and lists",
    items: [
      { keys: [["Space"]], label: "Pick up the focused card or list grip, then drop" },
      { keys: [["←"], ["→"], ["↑"], ["↓"]], label: "Move the picked-up item" },
      { keys: [["Esc"]], label: "Cancel the move" },
    ],
  },
];

export function ShortcutsDialog() {
  const setShortcutsOpen = useStore((s) => s.setShortcutsOpen);
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref);

  const close = () => setShortcutsOpen(false);

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-3"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            close();
          }
        }}
        className="max-h-full w-full max-w-[520px] overflow-y-auto rounded-column border border-line bg-surface p-5 shadow-card-hover"
      >
        <div className="mb-3 flex items-center">
          <h2 id="shortcuts-title" className="m-0 text-base font-semibold tracking-tight">
            Keyboard shortcuts
          </h2>
          <button
            data-autofocus
            aria-label="Close shortcuts"
            onClick={close}
            className="ml-auto grid size-7 place-items-center rounded text-muted hover:bg-surface-2 pointer-coarse:size-10"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h3 className="mb-1.5 text-[10px] font-bold tracking-wider text-muted uppercase">{g.title}</h3>
              <dl className="m-0 divide-y divide-line">
                {g.items.map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3 py-1.5">
                    <dt className="text-[12px] text-ink-2">{item.label}</dt>
                    <dd className="m-0 flex shrink-0 items-center gap-1.5">
                      {item.keys.map((combo, i) => (
                        <span key={i} className="flex items-center gap-1">
                          {i > 0 && <span className="text-[10px] text-faint">or</span>}
                          {combo.map((k) => (
                            <Key key={k}>{k}</Key>
                          ))}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <p className="mt-4 mb-0 text-[11px] text-faint">On Mac, use Cmd in place of Ctrl.</p>
      </div>
    </div>
  );
}
