import { useEffect, useRef } from "react";
import { Download, Moon, Redo2, Sun, TriangleAlert, Undo2, Upload } from "lucide-react";
import { useStore } from "./store";
import { useTheme } from "./lib/theme";
import { Board } from "./components/Board";
import { promptInstall, useCanInstall } from "./lib/pwa";
import { restoreFromFile } from "./lib/restore";
import { ArchivedCards } from "./components/ArchivedCards";
import { BackupReminder } from "./components/BackupReminder";
import { DataDialog } from "./components/DataDialog";
import { BoardMenu } from "./components/BoardMenu";
import { BoardSettings } from "./components/BoardSettings";
import { LabelsDialog } from "./components/LabelsDialog";
import { Toast } from "./components/Toast";
import { CardDrawer } from "./components/CardDrawer";
import { CommandPalette } from "./components/CommandPalette";
import { FilterBar } from "./components/FilterBar";
import { ListView } from "./components/ListView";
import { ShortcutsDialog } from "./components/ShortcutsDialog";
import { Welcome } from "./components/Welcome";

const iconBtn =
  "grid size-[27px] place-items-center rounded-[7px] border border-line text-ink-2 hover:bg-surface-2 disabled:opacity-35 disabled:hover:bg-transparent pointer-coarse:size-10";

export default function App() {
  const { ready, loadError, init, exportBackup, undo, redo } = useStore();
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const view = useStore((s) => s.view);
  const paletteOpen = useStore((s) => s.paletteOpen);
  const shortcutsOpen = useStore((s) => s.shortcutsOpen);
  const archiveOpen = useStore((s) => s.archiveOpen);
  const labelsOpen = useStore((s) => s.labelsOpen);
  const boardSettingsOpen = useStore((s) => s.boardSettingsOpen);
  const dataOpen = useStore((s) => s.dataOpen);
  const { theme, toggle } = useTheme();
  const canInstall = useCanInstall();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void init();
  }, [init]);

  // App-wide shortcuts. Ctrl/Cmd+K works everywhere; everything else stays out of the way
  // while typing in a field or while a dialog is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useStore.getState();
      const el = e.target instanceof HTMLElement ? e.target : null;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === "k") {
        e.preventDefault();
        if (st.paletteOpen) st.closePalette();
        else st.openPalette();
        return;
      }

      if (el?.matches("input, textarea, select") || el?.isContentEditable) return;
      if (st.paletteOpen || st.shortcutsOpen || st.archiveOpen || st.labelsOpen || st.boardSettingsOpen || st.dataOpen) return;

      if (mod) {
        if (key === "z" && !e.shiftKey) st.undo();
        else if ((key === "z" && e.shiftKey) || key === "y") st.redo();
        else return;
        e.preventDefault();
        return;
      }
      if (e.altKey || st.selectedCardId) return;

      if (e.key === "?") st.setShortcutsOpen(true);
      else if (key === "n") st.openPalette("new-card");
      else if (key === "b") st.setView("board");
      else if (key === "l") st.setView("list");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (loadError) {
    return (
      <div className="grid h-full place-items-center px-4">
        <div role="alert" className="max-w-[380px] text-center">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-column bg-danger-soft text-danger">
            <TriangleAlert size={22} />
          </div>
          <h1 className="m-0 text-base font-semibold tracking-tight">Kanso can't open its storage</h1>
          <p className="mt-1.5 mb-5 text-[12.5px] leading-relaxed text-muted">
            Your boards are saved in this browser's local database, and it isn't available right now. This often
            happens in private windows or when site data is blocked. Allow site storage for this page and try
            again.
          </p>
          <p className="mb-5 text-[11px] break-words text-faint">{loadError}</p>
          <button
            onClick={() => void init()}
            className="h-9 rounded-[7px] bg-primary px-4 text-[12px] font-semibold text-white hover:bg-primary-hover"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!ready) return <div className="grid h-full place-items-center text-muted">Loading…</div>;

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    await restoreFromFile(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="flex h-full flex-col">
      <a
        href="#board-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-[7px] focus:bg-primary focus:px-3 focus:py-2 focus:text-[12px] focus:font-semibold focus:text-white"
      >
        Skip to board
      </a>
      <header className="flex min-h-[54px] shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-3 py-2 sm:px-5">
        <h1 className="sr-only m-0 text-base font-bold tracking-tight sm:not-sr-only">Kanso</h1>
        <BoardMenu />

        <div className="ml-auto flex items-center gap-1.5">
          <button aria-label="Undo" title="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo} className={iconBtn}>
            <Undo2 size={14} />
          </button>
          <button aria-label="Redo" title="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo} className={iconBtn}>
            <Redo2 size={14} />
          </button>
          <button
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title="Toggle theme"
            onClick={toggle}
            className={iconBtn}
          >
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button
            aria-label="Export JSON"
            title="Export a backup file"
            onClick={exportBackup}
            className="inline-flex h-[27px] items-center gap-1.5 rounded-[7px] border border-line px-2.5 text-[11px] font-semibold hover:bg-surface-2 pointer-coarse:h-10"
          >
            <Download size={13} />
            <span className="hidden sm:inline">Export</span>
          </button>
          <button
            aria-label="Import JSON"
            title="Import JSON"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-[27px] items-center gap-1.5 rounded-[7px] border border-line px-2.5 text-[11px] font-semibold hover:bg-surface-2 pointer-coarse:h-10"
          >
            <Upload size={13} />
            <span className="hidden sm:inline">Import</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => void onImport(e.target.files?.[0])}
          />
        </div>
      </header>

      <Welcome />
      <BackupReminder />
      <FilterBar />

      <main id="board-main" tabIndex={-1} className="min-h-0 flex-1 outline-none">
        {view === "board" ? <Board /> : <ListView />}
      </main>
      <CardDrawer />
      {paletteOpen && (
        <CommandPalette
          actions={{
            isDark: theme === "dark",
            toggleTheme: toggle,
            exportJson: exportBackup,
            importJson: () => fileRef.current?.click(),
            canInstall,
            install: () => void promptInstall(),
          }}
        />
      )}
      {shortcutsOpen && <ShortcutsDialog />}
      {archiveOpen && <ArchivedCards />}
      {labelsOpen && <LabelsDialog />}
      {boardSettingsOpen && <BoardSettings />}
      {dataOpen && <DataDialog />}
      <Toast />
    </div>
  );
}
