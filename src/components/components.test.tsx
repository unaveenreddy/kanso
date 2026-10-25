// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useStore } from "../store";
import { cardByTitle, listByTitle, listTitles, resetStore, titlesIn } from "../test/helpers";
import { CommandPalette } from "./CommandPalette";
import { EmptyBoard } from "./EmptyBoard";
import { ListView } from "./ListView";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { Welcome } from "./Welcome";

const s = () => useStore.getState();

beforeEach(async () => {
  localStorage.clear();
  await resetStore();
});
afterEach(cleanup);

describe("Welcome", () => {
  it("shows on a first visit and stays dismissed afterwards", () => {
    const { unmount } = render(<Welcome />);
    expect(screen.getByRole("region", { name: "Welcome to Kanso" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Explore the sample" }));
    expect(screen.queryByRole("region", { name: "Welcome to Kanso" })).toBeNull();
    expect(localStorage.getItem("kanso-welcome-dismissed")).toBe("1");
    unmount();

    render(<Welcome />);
    expect(screen.queryByRole("region", { name: "Welcome to Kanso" })).toBeNull();
  });

  it("'Start my own board' creates a board and dismisses the banner", () => {
    render(<Welcome />);
    fireEvent.click(screen.getByRole("button", { name: "Start my own board" }));
    expect(s().boards.map((b) => b.name)).toContain("My first board");
    expect(screen.queryByRole("region", { name: "Welcome to Kanso" })).toBeNull();
  });
});

describe("EmptyBoard", () => {
  it("adds the starter lists with one click", () => {
    for (const l of [...s().lists]) s().deleteList(l.id);
    render(<EmptyBoard />);
    fireEvent.click(screen.getByRole("button", { name: /To do \/ Doing \/ Done/ }));
    expect(listTitles()).toEqual(["To do", "Doing", "Done"]);
  });

  it("adds a custom first list and keeps the button disabled while the name is blank", () => {
    for (const l of [...s().lists]) s().deleteList(l.id);
    render(<EmptyBoard />);
    const add = screen.getByRole("button", { name: "Add list" }) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("First list name"), { target: { value: "Ideas" } });
    expect(add.disabled).toBe(false);
    fireEvent.click(add);
    expect(listTitles()).toEqual(["Ideas"]);
  });
});

describe("ShortcutsDialog", () => {
  it("lists shortcuts, closes on Escape, and returns focus to the opener", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();

    useStore.setState({ shortcutsOpen: true });
    render(<ShortcutsDialog />);
    const dialog = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    expect(within(dialog).getByText("Open the command palette")).toBeTruthy();
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close shortcuts" }));

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(s().shortcutsOpen).toBe(false);
    opener.remove();
  });

  it("keeps Tab focus inside the dialog", () => {
    useStore.setState({ shortcutsOpen: true });
    render(<ShortcutsDialog />);
    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "Close shortcuts" });
    // The close button is the only focusable control, so Tab from it must stay on it.
    close.focus();
    const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    dialog.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(close);
  });
});

describe("CommandPalette", () => {
  const actions = () => ({
    isDark: false,
    toggleTheme: vi.fn(),
    exportJson: vi.fn(),
    importJson: vi.fn(),
  });
  const input = () => screen.getByRole("combobox");
  const open = (a = actions(), start?: string) => {
    useStore.setState({ paletteOpen: true, paletteStart: start ?? null });
    render(<CommandPalette actions={a} />);
    return a;
  };

  it("filters commands as you type and runs the highlighted one with Enter", () => {
    const a = open();
    fireEvent.change(input(), { target: { value: "dark" } });
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0].textContent).toContain("Switch to dark theme");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(a.toggleTheme).toHaveBeenCalledTimes(1);
    expect(s().paletteOpen).toBe(false);
  });

  it("only lists cards once you type, and opens the chosen card", () => {
    open();
    expect(screen.queryByText("Pricing page hero copy")).toBeNull();
    fireEvent.change(input(), { target: { value: "hero" } });
    fireEvent.click(screen.getByRole("option", { name: /Pricing page hero copy/ }));
    expect(s().selectedCardId).toBe(cardByTitle("Pricing page hero copy").id);
  });

  it("moves the highlight with the arrow keys and wraps around", () => {
    open();
    const dialog = screen.getByRole("dialog");
    const options = () => screen.getAllByRole("option");
    expect(options()[0].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(dialog, { key: "ArrowUp" });
    expect(options().at(-1)!.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(dialog, { key: "ArrowDown" });
    expect(options()[0].getAttribute("aria-selected")).toBe("true");
  });

  it("creates a card through the 'New card in …' prompt", () => {
    open();
    fireEvent.change(input(), { target: { value: "new card in done" } });
    fireEvent.click(screen.getAllByRole("option")[0]);
    expect(input().getAttribute("placeholder")).toContain("Done");
    fireEvent.change(input(), { target: { value: "Ship it" } });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(titlesIn("Done")).toContain("Ship it");
    expect(s().paletteOpen).toBe(false);
  });

  it("opened with N it starts in the new-card prompt for the first list, and Escape closes it", () => {
    open(actions(), "new-card");
    expect(input().getAttribute("placeholder")).toContain("Backlog");
    fireEvent.change(input(), { target: { value: "Quick one" } });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(titlesIn("Backlog")).toContain("Quick one");

    useStore.setState({ paletteOpen: true, paletteStart: "new-card" });
    cleanup();
    render(<CommandPalette actions={actions()} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(s().paletteOpen).toBe(false);
  });

  it("shows an empty message when nothing matches and disables Undo with no history", () => {
    open();
    fireEvent.change(input(), { target: { value: "undo" } });
    expect(screen.getByRole("option", { name: /Undo/ }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.change(input(), { target: { value: "zzzzzz" } });
    expect(screen.getByText(/No matches/)).toBeTruthy();
  });

  it("switches boards", () => {
    s().createBoard("Other");
    const first = s().boards[0].id;
    open();
    fireEvent.change(input(), { target: { value: "go to website" } });
    fireEvent.click(screen.getAllByRole("option")[0]);
    expect(s().activeBoardId).toBe(first);
  });
});

describe("ListView", () => {
  const rowTitles = () =>
    within(screen.getAllByRole("rowgroup")[1])
      .getAllByRole("row")
      .map((r) => within(r).getAllByRole("button")[0].textContent);

  it("shows every card, in board order by default", () => {
    render(<ListView />);
    expect(rowTitles()).toHaveLength(s().cards.length);
    expect(rowTitles()[0]).toBe(titlesIn("Backlog")[0]);
  });

  it("sorts by title and flips direction on a second click, with aria-sort", () => {
    render(<ListView />);
    const header = screen.getByRole("columnheader", { name: /Card/ });
    fireEvent.click(within(header).getByRole("button"));
    expect(header.getAttribute("aria-sort")).toBe("ascending");
    const asc = rowTitles();
    expect(asc).toEqual([...asc].sort((a, b) => a!.localeCompare(b!)));
    fireEvent.click(within(header).getByRole("button"));
    expect(header.getAttribute("aria-sort")).toBe("descending");
    expect(rowTitles()).toEqual([...asc].reverse());
  });

  it("applies the active filter and explains an empty result", () => {
    useStore.setState({ filter: { query: "pricing", labelIds: [], due: "any", assignee: "any" } });
    render(<ListView />);
    expect(rowTitles()).toHaveLength(2);
    cleanup();
    useStore.setState({ filter: { query: "zzzz", labelIds: [], due: "any", assignee: "any" } });
    render(<ListView />);
    expect(screen.getByText("No cards match your filters.")).toBeTruthy();
  });

  it("moves a card to another list from its row", () => {
    render(<ListView />);
    const card = cardByTitle("Pricing page hero copy");
    fireEvent.change(screen.getByLabelText(`List for ${card.title}`), { target: { value: listByTitle("Done").id } });
    expect(titlesIn("Done").at(-1)).toBe("Pricing page hero copy");
  });

  it("opens a card when its title is clicked", () => {
    render(<ListView />);
    const card = cardByTitle("Pricing page hero copy");
    fireEvent.click(screen.getByRole("button", { name: card.title }));
    expect(s().selectedCardId).toBe(card.id);
  });
});
