// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "../App";
import { DAY_MS } from "../lib/backup";
import { restoreFromFile } from "../lib/restore";
import { useStore } from "../store";
import { cardByTitle, resetStore } from "../test/helpers";
import { BackupReminder } from "./BackupReminder";
import { CommandPalette } from "./CommandPalette";
import { DataDialog } from "./DataDialog";

const s = () => useStore.getState();

/** Stands in for the browser's storage API (jsdom has none). */
function stubStorage(opts: { persisted?: boolean; persistResult?: boolean; usage?: number } = {}) {
  let persisted = opts.persisted ?? false;
  const storage = {
    persisted: vi.fn(async () => persisted),
    // Like a real browser: once it says yes, persisted() keeps saying yes.
    persist: vi.fn(async () => {
      const granted = opts.persistResult ?? true;
      if (granted) persisted = true;
      return granted;
    }),
    estimate: vi.fn(async () => ({ usage: opts.usage ?? 2048, quota: 1e9 })),
  };
  Object.defineProperty(navigator, "storage", { value: storage, configurable: true });
  return storage;
}

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("kanso-welcome-dismissed", "1");
  // Downloads: jsdom has no object URLs and can't follow an anchor click.
  URL.createObjectURL = vi.fn(() => "blob:fake");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await resetStore();
  useStore.setState({
    lastBackupAt: null,
    firstSeenAt: Date.now(),
    backupIntervalDays: 7,
    backupSnoozedUntil: 0,
    storagePersisted: null,
    storageUsage: null,
    dataOpen: false,
    notice: null,
  });
  Object.defineProperty(navigator, "storage", { value: undefined, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("exportBackup", () => {
  it("downloads a dated file and remembers when, clearing any snooze", () => {
    useStore.setState({ backupSnoozedUntil: Date.now() + DAY_MS });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
    const before = Date.now();
    s().exportBackup();

    expect(click).toHaveBeenCalledTimes(1);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(s().lastBackupAt).toBeGreaterThanOrEqual(before);
    expect(s().backupSnoozedUntil).toBe(0);
    expect(Number(localStorage.getItem("kanso-last-backup"))).toBe(s().lastBackupAt);
  });

  it("the file really contains the boards, lists and cards", async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => (blobs.push(b as Blob), "blob:fake"));
    s().exportBackup();
    const parsed = JSON.parse(await blobs[0].text());
    expect(parsed.version).toBe(1);
    expect(parsed.boards[0].name).toBe("Website Redesign");
    expect(parsed.cards).toHaveLength(10);
  });
});

describe("BackupReminder", () => {
  const later = () => useStore.setState({ firstSeenAt: Date.now() - 4 * DAY_MS });

  it("stays hidden for a new user, with no data, or when switched off", () => {
    const { container, rerender } = render(<BackupReminder />);
    expect(container.firstChild).toBeNull();

    later();
    useStore.setState({ cards: [] });
    rerender(<BackupReminder />);
    expect(container.firstChild).toBeNull();
  });

  it("appears after the grace period and says that nothing has been saved yet", () => {
    later();
    render(<BackupReminder />);
    const banner = screen.getByRole("region", { name: "Backup reminder" });
    expect(banner.textContent).toContain("You haven't saved a backup yet");
  });

  it("exporting from the banner records the backup and hides it", () => {
    later();
    render(<BackupReminder />);
    fireEvent.click(screen.getByRole("button", { name: "Export backup" }));
    expect(s().lastBackupAt).not.toBeNull();
    expect(screen.queryByRole("region", { name: "Backup reminder" })).toBeNull();
  });

  it("'Remind me in 3 days' and the close button both snooze for 3 days", () => {
    later();
    const { unmount } = render(<BackupReminder />);
    fireEvent.click(screen.getByRole("button", { name: /Remind me in 3 days/ }));
    expect(s().backupSnoozedUntil).toBeGreaterThan(Date.now() + 2.9 * DAY_MS);
    expect(localStorage.getItem("kanso-backup-snooze")).toBe(String(s().backupSnoozedUntil));
    unmount();

    useStore.setState({ backupSnoozedUntil: 0 });
    render(<BackupReminder />);
    fireEvent.click(screen.getByRole("button", { name: /Dismiss backup reminder/ }));
    expect(s().backupSnoozedUntil).toBeGreaterThan(Date.now() + 2.9 * DAY_MS);
  });

  it("Details opens the Data & backup dialog", () => {
    later();
    render(<BackupReminder />);
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(s().dataOpen).toBe(true);
  });

  it("an export long ago brings it back after the interval", () => {
    useStore.setState({ lastBackupAt: Date.now() - 8 * DAY_MS });
    render(<BackupReminder />);
    expect(screen.getByRole("region", { name: "Backup reminder" }).textContent).toContain("8 days ago");
  });
});

describe("DataDialog", () => {
  const open = () => {
    useStore.setState({ dataOpen: true });
    render(<DataDialog />);
    return screen.getByRole("dialog", { name: "Data & backup" });
  };

  it("explains where the data lives and reports no backup yet", () => {
    const dialog = open();
    expect(dialog.textContent).toContain("only in this browser");
    expect(screen.getByTestId("backup-status").textContent).toContain("You haven't saved a backup yet");
  });

  it("Export now updates the status immediately", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Export backup now" }));
    expect(screen.getByTestId("backup-status").textContent).toContain("today");
  });

  it("changes and remembers the reminder interval, including turning it off", () => {
    open();
    const select = screen.getByLabelText("Remind me") as HTMLSelectElement;
    expect(select.value).toBe("7");
    fireEvent.change(select, { target: { value: "30" } });
    expect(s().backupIntervalDays).toBe(30);
    expect(localStorage.getItem("kanso-backup-interval")).toBe("30");
    fireEvent.change(select, { target: { value: "0" } });
    expect(s().backupIntervalDays).toBe(0);
    expect(screen.queryByText(/Next reminder/)).toBeNull();
  });

  it("shows a protected state and how much space is used", async () => {
    stubStorage({ persisted: true, usage: 5 * 1024 * 1024 });
    open();
    expect(await screen.findByText(/Protected\./)).toBeTruthy();
    expect(await screen.findByText(/about 5\.0 MB/)).toBeTruthy();
  });

  it("offers protection when it isn't granted, and reports the browser's answer", async () => {
    const storage = stubStorage({ persisted: false, persistResult: true });
    open();
    expect(await screen.findByText(/Not protected\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ask the browser to protect my data" }));
    await waitFor(() => expect(storage.persist).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Protected\./)).toBeTruthy();
    expect(s().notice?.text).toMatch(/now protected/);
  });

  it("says so honestly when the browser refuses", async () => {
    stubStorage({ persisted: false, persistResult: false });
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Ask the browser to protect my data" }));
    await waitFor(() => expect(s().notice?.text).toMatch(/didn't agree/));
    expect(screen.getByText(/Not protected\./)).toBeTruthy();
  });

  it("is honest when the browser doesn't report storage status", () => {
    open();
    expect(screen.getByText(/doesn't say whether it protects stored data/)).toBeTruthy();
  });

  it("closes on Escape", () => {
    const dialog = open();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(s().dataOpen).toBe(false);
  });
});

describe("storage protection at startup", () => {
  const start = async () => {
    useStore.setState({ ready: false });
    render(<App />);
    await waitFor(() => expect(screen.getByRole("main")).toBeTruthy());
  };

  it("asks the browser to protect the data automatically when it isn't already", async () => {
    const storage = stubStorage({ persisted: false, persistResult: true });
    await start();
    await waitFor(() => expect(storage.persist).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(s().storagePersisted).toBe(true));
  });

  it("doesn't ask again when it is already protected", async () => {
    const storage = stubStorage({ persisted: true });
    await start();
    await waitFor(() => expect(s().storagePersisted).toBe(true));
    expect(storage.persist).not.toHaveBeenCalled();
  });

  it("leaves Firefox alone (its prompt waits for the button)", async () => {
    const storage = stubStorage({ persisted: false });
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 Gecko/20100101 Firefox/128.0");
    await start();
    await waitFor(() => expect(s().storagePersisted).toBe(false));
    expect(storage.persist).not.toHaveBeenCalled();
  });

  it("works with no storage API at all", async () => {
    await start();
    expect(s().storagePersisted).toBeNull();
  });
});

describe("restoreFromFile", () => {
  const backup = () => new File([s().exportJson()], "my-backup.json", { type: "application/json" });

  it("does nothing if you cancel the warning", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const file = backup();
    s().addCard(s().lists[0].id, "Added after the backup");
    expect(await restoreFromFile(file)).toBe(false);
    expect(confirm.mock.calls[0][0]).toContain("my-backup.json");
    expect(confirm.mock.calls[0][0]).toContain("cannot be undone");
    expect(s().cards.some((c) => c.title === "Added after the backup")).toBe(true);
  });

  it("replaces everything and says so", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const file = backup();
    s().addCard(s().lists[0].id, "Added after the backup");
    expect(await restoreFromFile(file)).toBe(true);
    expect(s().cards.some((c) => c.title === "Added after the backup")).toBe(false);
    expect(s().notice?.text).toBe("Backup restored.");
    expect(cardByTitle("Pricing page hero copy")).toBeTruthy();
  });

  it("refuses an invalid file and leaves the current data untouched", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const before = s().cards;
    expect(await restoreFromFile(new File(["not a backup"], "junk.json"))).toBe(false);
    expect(alert).toHaveBeenCalledWith(expect.stringContaining("nothing was changed"));
    expect(s().cards).toBe(before);
  });
});

describe("command palette: data commands", () => {
  const actions = { isDark: false, toggleTheme: vi.fn(), exportJson: vi.fn(), importJson: vi.fn() };
  const type = (v: string) => fireEvent.change(screen.getByRole("combobox"), { target: { value: v } });

  it("opens Data & backup", () => {
    useStore.setState({ paletteOpen: true });
    render(<CommandPalette actions={actions} />);
    type("backup");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(s().dataOpen).toBe(true);
  });

  it("offers Install only when the browser is ready to install", () => {
    useStore.setState({ paletteOpen: true });
    const { unmount } = render(<CommandPalette actions={actions} />);
    type("install");
    expect(screen.getByText(/No matches/)).toBeTruthy();
    unmount();

    const install = vi.fn();
    render(<CommandPalette actions={{ ...actions, canInstall: true, install }} />);
    type("install");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(install).toHaveBeenCalledTimes(1);
  });
});

describe("in the whole app", () => {
  it("the Export button records a backup, so the reminder never shows right after", async () => {
    useStore.setState({ firstSeenAt: Date.now() - 4 * DAY_MS, ready: false });
    render(<App />);
    await waitFor(() => expect(screen.getByRole("region", { name: "Backup reminder" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Export JSON" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Backup reminder" })).toBeNull());
    expect(s().lastBackupAt).not.toBeNull();
  });

  it("Import asks before replacing and keeps data if you decline", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<App />);
    await waitFor(() => expect(screen.getByRole("main")).toBeTruthy());
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File([s().exportJson()], "old.json", { type: "application/json" });
    s().addCard(s().lists[0].id, "Keep me");
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    expect(confirm).toHaveBeenCalled();
    expect(s().cards.some((c) => c.title === "Keep me")).toBe(true);
  });
});
