// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../App";
import { useStore } from "../store";
import { cardByTitle, listByTitle, resetStore, titlesIn } from "../test/helpers";
import { ArchivedCards } from "./ArchivedCards";
import { Board } from "./Board";
import { CommandPalette } from "./CommandPalette";
import { ListMenu } from "./ListMenu";

const s = () => useStore.getState();

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("kanso-welcome-dismissed", "1");
  await resetStore();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openMenu = (listTitle: string) =>
  fireEvent.click(screen.getByRole("button", { name: `Options for list ${listTitle}` }));

describe("ListMenu (WIP limit, collapse, delete)", () => {
  const renderMenu = (title = "Backlog") => {
    const list = listByTitle(title);
    const total = s().cards.filter((c) => c.listId === list.id).length;
    render(<ListMenu list={list} total={total} />);
    openMenu(title);
    return { list, input: screen.getByLabelText("Card limit") as HTMLInputElement };
  };

  it("opens with the current limit and focuses the field", () => {
    const { input } = renderMenu("In Progress");
    expect(input.value).toBe("4");
    expect(document.activeElement).toBe(input);
  });

  it("saves a new limit on Enter and on blur", () => {
    const { list, input } = renderMenu();
    fireEvent.change(input, { target: { value: "3" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(listByTitle("Backlog").wipLimit).toBe(3);

    fireEvent.change(input, { target: { value: "9" } });
    fireEvent.blur(input);
    expect(s().lists.find((l) => l.id === list.id)!.wipLimit).toBe(9);
  });

  it("clears the limit when the field is emptied", () => {
    const { input } = renderMenu("In Progress");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(listByTitle("In Progress").wipLimit).toBeUndefined();
  });

  it("snaps back from values that aren't whole numbers of at least 1", () => {
    const { input } = renderMenu("In Progress");
    for (const bad of ["0", "-3", "2.5"]) {
      fireEvent.change(input, { target: { value: bad } });
      fireEvent.blur(input);
      expect(listByTitle("In Progress").wipLimit).toBe(4);
    }
  });

  it("warns in the popover when the list is over its limit", () => {
    s().setWipLimit(listByTitle("Backlog").id, 2);
    renderMenu();
    expect(screen.getByText(/Over the limit: 4 cards, limit 2/)).toBeTruthy();
  });

  it("collapses the list from the menu", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Collapse list" }));
    expect(listByTitle("Backlog").collapsed).toBe(true);
  });

  it("deletes the list only after confirming", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderMenu("Done");
    fireEvent.click(screen.getByRole("button", { name: /Delete list/ }));
    expect(s().lists.some((l) => l.title === "Done")).toBe(true);

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: /Delete list/ }));
    expect(s().lists.some((l) => l.title === "Done")).toBe(false);
  });

  it("closes on Escape and returns focus to its button", () => {
    renderMenu();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByLabelText("Card limit")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Options for list Backlog" }));
  });
});

describe("collapsed lists on the board", () => {
  it("shows a slim strip instead of cards, and expands again", () => {
    s().toggleCollapsed(listByTitle("Backlog").id);
    render(<Board />);

    const strip = screen.getByRole("region", { name: "Backlog" });
    expect(within(strip).queryByRole("button", { name: /Open card/ })).toBeNull();
    expect(within(strip).getByTitle("4 cards").textContent).toBe("4");
    // Other lists are unaffected.
    expect(screen.getByRole("button", { name: /Open card: Pricing page hero copy/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Expand list Backlog" }));
    expect(listByTitle("Backlog").collapsed).toBe(false);
    expect(screen.getByRole("button", { name: /Open card: Write copy for the new pricing page/ })).toBeTruthy();
  });

  it("flags a collapsed list that is over its limit", () => {
    s().setWipLimit(listByTitle("Backlog").id, 2);
    s().toggleCollapsed(listByTitle("Backlog").id);
    render(<Board />);
    const count = screen.getByTitle("4 of 2 cards");
    expect(count.className).toContain("text-danger");
  });

  it("shows the limit badge on an expanded list, danger-coloured when over", () => {
    s().setWipLimit(listByTitle("Backlog").id, 2);
    render(<Board />);
    const badge = screen.getByTitle("WIP limit: 2");
    expect(badge.textContent).toContain("4/2");
    expect(badge.textContent).toContain("Card limit: 4 of 2, over the limit");
    expect(badge.className).toContain("text-danger");

    // Block mode is visible and spoken too.
    cleanup();
    s().setWipMode(listByTitle("Backlog").id, "block");
    render(<Board />);
    const blocked = screen.getByTitle("WIP limit: 2 (blocks new cards)");
    expect(blocked.textContent).toContain("new cards are blocked when full");
  });
});

describe("duplicate and archive from the card drawer", () => {
  const renderApp = async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByRole("main")).toBeTruthy());
  };

  it("Duplicate opens the copy", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Open card: Pricing page hero copy/ }));
    fireEvent.click(screen.getByRole("button", { name: "Duplicate card" }));
    expect(titlesIn("In Review")).toContain("Pricing page hero copy (copy)");
    expect((screen.getByLabelText("Card title") as HTMLInputElement).value).toBe("Pricing page hero copy (copy)");
  });

  it("Archive closes the drawer, hides the card and offers an Archived list", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Open card: Pricing page hero copy/ }));
    fireEvent.click(screen.getByRole("button", { name: "Archive card" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The card plays a short exit animation, so wait for it to leave rather than checking at once.
    await waitFor(() => expect(screen.queryByRole("button", { name: /Open card: Pricing page hero copy/ })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Archived (1)" }));
    const dialog = screen.getByRole("dialog", { name: "Archived" });
    expect(within(dialog).getByText("Pricing page hero copy")).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Restore Pricing page hero copy" }));
    expect(within(dialog).getByText(/Nothing archived/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Archived \(/ })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close archived" }));
    expect(screen.getByRole("button", { name: /Open card: Pricing page hero copy/ })).toBeTruthy();
  });

  it("filter counts and the card total ignore archived cards", async () => {
    s().archiveCard(cardByTitle("Pricing page hero copy").id);
    await renderApp();
    fireEvent.change(screen.getByRole("textbox", { name: "Search cards" }), { target: { value: "copy" } });
    // Of the 9 visible cards, only "Write copy for the new pricing page" still matches.
    expect(screen.getByText("1 of 9 cards")).toBeTruthy();
  });
});

describe("ArchivedCards dialog", () => {
  it("shows an empty state and closes on Escape", () => {
    useStore.setState({ archiveOpen: true });
    render(<ArchivedCards />);
    expect(screen.getByText(/Nothing archived/)).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(s().archiveOpen).toBe(false);
  });

  it("deletes an archived card permanently only after confirming", () => {
    const card = cardByTitle("Pricing page hero copy");
    s().archiveCard(card.id);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<ArchivedCards />);
    const del = screen.getByRole("button", { name: "Delete Pricing page hero copy permanently" });
    fireEvent.click(del);
    expect(s().cards.some((c) => c.id === card.id)).toBe(true);
    confirm.mockReturnValue(true);
    fireEvent.click(del);
    expect(s().cards.some((c) => c.id === card.id)).toBe(false);
  });

  it("lists the newest archive first and names the list it came from", () => {
    const first = cardByTitle("Pricing page hero copy");
    const second = cardByTitle("Brand direction: 3 moodboards");
    s().archiveCard(first.id);
    useStore.setState({
      cards: s().cards.map((c) => (c.id === first.id ? { ...c, archivedAt: Date.now() - 60_000 } : c)),
    });
    s().archiveCard(second.id);
    render(<ArchivedCards />);
    const rows = screen.getAllByRole("listitem");
    expect(rows[0].textContent).toContain("Brand direction: 3 moodboards");
    expect(rows[0].textContent).toContain("From Done");
    expect(rows[1].textContent).toContain("From In Review");
  });
});

describe("command palette: archive and collapse commands", () => {
  const actions = { isDark: false, toggleTheme: vi.fn(), exportJson: vi.fn(), importJson: vi.fn() };
  const open = () => {
    useStore.setState({ paletteOpen: true });
    render(<CommandPalette actions={actions} />);
  };
  const type = (value: string) =>
    fireEvent.change(screen.getByRole("combobox"), { target: { value } });

  it("only offers 'Show archived cards' when something is archived", () => {
    open();
    type("archived");
    expect(screen.getByText(/No matches/)).toBeTruthy();
    cleanup();

    s().archiveCard(cardByTitle("Pricing page hero copy").id);
    open();
    type("archived");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(s().archiveOpen).toBe(true);
    expect(s().paletteOpen).toBe(false);
  });

  it("collapses all lists, then offers to expand them", () => {
    open();
    type("collapse all");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(s().lists.every((l) => l.collapsed)).toBe(true);
    cleanup();

    open();
    type("expand all");
    expect(screen.getByRole("option", { name: /Expand all lists/ })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(s().lists.some((l) => l.collapsed)).toBe(false);
  });
});
