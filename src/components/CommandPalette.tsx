import { useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { archivedCount, orderedLists, useStore, visibleCards } from "../store";
import { useDialog } from "../lib/useDialog";
import { isFiltering } from "../lib/filter";

interface Command {
  id: string;
  group: "Create" | "Actions" | "Boards" | "Cards";
  label: string;
  hint?: string;
  shortcut?: string;
  run?: () => void;
  /** Commands with a prompt ask for one line of text, then submit it. */
  prompt?: { placeholder: string; submit: (text: string) => void };
}

export interface PaletteActions {
  isDark: boolean;
  toggleTheme(): void;
  exportJson(): void;
  importJson(): void;
  /** True when the browser is ready to install Kanso as an app. */
  canInstall?: boolean;
  install?(): void;
}

const GROUP_ORDER: Command["group"][] = ["Create", "Actions", "Boards", "Cards"];
const MAX_CARDS = 8;

export function CommandPalette({ actions }: { actions: PaletteActions }) {
  const s = useStore();
  const start = useStore((st) => st.paletteStart);
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref);

  const lists = useMemo(() => orderedLists(s.lists, s.activeBoardId), [s.lists, s.activeBoardId]);
  const board = s.boards.find((b) => b.id === s.activeBoardId);

  const commands = useMemo<Command[]>(() => {
    const out: Command[] = [];

    lists.forEach((l, i) =>
      out.push({
        id: `new-card:${l.id}`,
        group: "Create",
        label: `New card in ${l.title}`,
        shortcut: i === 0 ? "N" : undefined,
        prompt: { placeholder: `Title for the new card in ${l.title}…`, submit: (t) => s.addCard(l.id, t) },
      }),
    );
    out.push({
      id: "new-board",
      group: "Create",
      label: "New board…",
      prompt: { placeholder: "Name your new board…", submit: (t) => s.createBoard(t) },
    });

    out.push(
      { id: "undo", group: "Actions", label: "Undo", shortcut: "Ctrl Z", run: s.past.length ? s.undo : undefined },
      { id: "redo", group: "Actions", label: "Redo", shortcut: "Ctrl Shift Z", run: s.future.length ? s.redo : undefined },
      {
        id: "view",
        group: "Actions",
        label: s.view === "board" ? "Switch to list view" : "Switch to board view",
        shortcut: s.view === "board" ? "L" : "B",
        run: () => s.setView(s.view === "board" ? "list" : "board"),
      },
      {
        id: "theme",
        group: "Actions",
        label: actions.isDark ? "Switch to light theme" : "Switch to dark theme",
        run: actions.toggleTheme,
      },
    );
    if (board) {
      out.push({
        id: "star",
        group: "Actions",
        label: board.starred ? `Unstar “${board.name}”` : `Star “${board.name}”`,
        run: () => s.toggleStar(board.id),
      });
    }
    if (isFiltering(s.filter)) out.push({ id: "clear-filter", group: "Actions", label: "Clear filters", run: s.clearFilter });
    const archived = archivedCount(s.cards, s.lists, s.activeBoardId);
    if (archived > 0) {
      out.push({
        id: "archive",
        group: "Actions",
        label: "Show archived cards",
        hint: String(archived),
        run: () => s.setArchiveOpen(true),
      });
    }
    if (lists.length > 0) {
      const allCollapsed = lists.every((l) => l.collapsed);
      out.push({
        id: "collapse-all",
        group: "Actions",
        label: allCollapsed ? "Expand all lists" : "Collapse all lists",
        run: () => s.setAllCollapsed(!allCollapsed),
      });
    }
    if (board) {
      out.push(
        { id: "board-settings", group: "Actions", label: "Board settings…", run: () => s.setBoardSettingsOpen(true) },
        { id: "labels", group: "Actions", label: "Edit labels…", run: () => s.setLabelsOpen(true) },
        { id: "duplicate-board", group: "Actions", label: `Duplicate “${board.name}”`, run: () => s.duplicateBoard(board.id) },
      );
    }
    out.push({ id: "data", group: "Actions", label: "Data & backup…", run: () => s.setDataOpen(true) });
    if (actions.canInstall) {
      out.push({ id: "install", group: "Actions", label: "Install Kanso as an app", run: actions.install });
    }
    out.push(
      { id: "export", group: "Actions", label: "Export data as JSON", run: actions.exportJson },
      { id: "import", group: "Actions", label: "Import data from JSON…", run: actions.importJson },
      { id: "shortcuts", group: "Actions", label: "Keyboard shortcuts", shortcut: "?", run: () => s.setShortcutsOpen(true) },
    );

    s.boards
      .filter((b) => b.id !== s.activeBoardId && !b.archivedAt)
      .forEach((b) =>
        out.push({ id: `board:${b.id}`, group: "Boards", label: `Go to ${b.name}`, run: () => s.selectBoard(b.id) }),
      );

    const listTitle = (id: string) => lists.find((l) => l.id === id)?.title;
    visibleCards(s.cards, s.lists, s.activeBoardId).forEach((c) =>
        out.push({
          id: `card:${c.id}`,
          group: "Cards",
          label: c.title,
          hint: listTitle(c.listId),
          run: () => s.openCard(c.id),
        }),
      );
    return out;
    // `s` is the whole store; commands must rebuild whenever any of it changes.
  }, [s, lists, board, actions]);

  // Opened with a starting command (the N shortcut) → jump straight into its prompt.
  const [prompting, setPrompting] = useState<Command | null>(() =>
    start === "new-card" && lists[0]
      ? {
          id: "new-card:start",
          group: "Create",
          label: `New card in ${lists[0].title}`,
          prompt: { placeholder: `Title for the new card in ${lists[0].title}…`, submit: (t) => s.addCard(lists[0].id, t) },
        }
      : null,
  );
  const startedInPrompt = useRef(prompting !== null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const visible = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = commands.filter((c) => {
      if (c.group === "Cards" && tokens.length === 0) return false; // cards only appear when searching
      const hay = `${c.label} ${c.hint ?? ""}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
    let cards = 0;
    return matches
      .filter((c) => c.group !== "Cards" || ++cards <= MAX_CARDS)
      .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  }, [commands, query]);

  const close = () => s.closePalette();

  const choose = (c: Command | undefined) => {
    if (!c || (!c.run && !c.prompt)) return;
    if (c.prompt) {
      setPrompting(c);
      setQuery("");
      return;
    }
    close();
    // After close so focus restores first; commands that open dialogs then take focus.
    c.run?.();
  };

  const submitPrompt = () => {
    const text = query.trim();
    if (!prompting?.prompt || !text) return;
    prompting.prompt.submit(text);
    close();
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (prompting && !startedInPrompt.current) {
        setPrompting(null);
        setQuery("");
      } else close();
      return;
    }
    if (prompting) {
      if (e.key === "Enter") {
        e.preventDefault();
        submitPrompt();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % Math.max(visible.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + visible.length) % Math.max(visible.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(visible[active]);
    }
  };

  const activeId = !prompting && visible[active] ? `cmd-${visible[active].id}` : undefined;
  let lastGroup = "";

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center bg-black/40 p-3 pt-[12vh]"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={onKeyDown}
        className="w-full max-w-[560px] overflow-hidden rounded-column border border-line bg-surface shadow-card-hover"
      >
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search size={15} className="shrink-0 text-muted" />
          <input
            data-autofocus
            role="combobox"
            aria-expanded={!prompting}
            aria-controls="palette-list"
            aria-activedescendant={activeId}
            aria-label={prompting ? prompting.label : "Type a command or search cards"}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder={prompting?.prompt?.placeholder ?? "Type a command or search cards…"}
            className="h-12 min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-faint"
          />
          {prompting && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] text-muted">
              <CornerDownLeft size={12} /> to add
            </span>
          )}
        </div>

        {prompting ? (
          <p className="m-0 px-4 py-3 text-[11.5px] text-muted">
            {prompting.label}. Press Enter to add, Esc to {startedInPrompt.current ? "cancel" : "go back"}.
          </p>
        ) : (
          <ul id="palette-list" role="listbox" aria-label="Commands" className="m-0 max-h-[50vh] list-none overflow-y-auto p-1.5">
            {visible.length === 0 && <li className="px-3 py-6 text-center text-[12px] text-muted">No matches for “{query}”.</li>}
            {visible.map((c, i) => {
              const heading = c.group !== lastGroup;
              lastGroup = c.group;
              const disabled = !c.run && !c.prompt;
              return (
                <li key={c.id} role="presentation">
                  {heading && (
                    <div className="px-2.5 pt-2 pb-1 text-[9.5px] font-bold tracking-wider text-muted uppercase">{c.group}</div>
                  )}
                  <div
                    id={`cmd-${c.id}`}
                    role="option"
                    aria-selected={i === active}
                    aria-disabled={disabled}
                    onMouseMove={() => active !== i && setActive(i)}
                    onClick={() => choose(c)}
                    className={`flex cursor-pointer items-center gap-2 rounded-[7px] px-2.5 py-2 text-[12.5px] pointer-coarse:py-3 ${
                      i === active ? "bg-primary-soft text-ink" : "text-ink-2"
                    } ${disabled ? "cursor-default opacity-40" : ""}`}
                  >
                    <span className="min-w-0 flex-1 truncate">{c.label}</span>
                    {c.hint && <span className="shrink-0 text-[10.5px] text-muted">{c.hint}</span>}
                    {c.shortcut && (
                      <span className="flex shrink-0 gap-1">
                        {c.shortcut.split(" ").map((k) => (
                          <kbd key={k} className="rounded border border-line-strong bg-surface-2 px-1.5 py-px font-sans text-[10px] font-semibold text-ink-2">
                            {k}
                          </kbd>
                        ))}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
