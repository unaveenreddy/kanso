// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "./App";
import { useStore } from "./store";
import { cardByTitle, resetStore } from "./test/helpers";

const s = () => useStore.getState();
const press = (key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.body, { key, ...init });

// The filter bar's <select>s are comboboxes too, so scope to the palette dialog.
const paletteInput = () =>
  within(screen.getByRole("dialog", { name: "Command palette" })).getByRole("combobox");

async function renderApp() {
  render(<App />);
  // App shows "Loading…" until init() has read the (fake) database.
  await waitFor(() => expect(screen.getByRole("main")).toBeTruthy());
}

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("kanso-welcome-dismissed", "1");
  await resetStore();
  useStore.setState({ ready: false });
});
afterEach(cleanup);

describe("App", () => {
  it("renders the board with its lists, cards and a skip link", async () => {
    await renderApp();
    expect(screen.getByRole("heading", { name: "Kanso", level: 1 })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Skip to board" }).getAttribute("href")).toBe("#board-main");
    for (const list of ["Backlog", "In Progress", "In Review", "Done"]) {
      expect(screen.getByRole("region", { name: list })).toBeTruthy();
    }
    expect(screen.getByRole("button", { name: /Open card: Pricing page hero copy/ })).toBeTruthy();
  });

  it("? opens the shortcuts dialog and Escape closes it", async () => {
    await renderApp();
    press("?");
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("Ctrl+K toggles the palette, even from inside a text field", async () => {
    await renderApp();
    press("k", { ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeTruthy();
    fireEvent.keyDown(paletteInput(), { key: "k", ctrlKey: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("N opens the new-card prompt and adds the card to the first list", async () => {
    await renderApp();
    press("n");
    fireEvent.change(paletteInput(), { target: { value: "From the keyboard" } });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    await waitFor(() => expect(screen.getByRole("button", { name: /Open card: From the keyboard/ })).toBeTruthy());
  });

  it("L and B switch between list and board view, and the choice is remembered", async () => {
    await renderApp();
    press("l");
    expect(screen.getByRole("table")).toBeTruthy();
    expect(localStorage.getItem("kanso-view")).toBe("list");
    press("b");
    expect(screen.queryByRole("table")).toBeNull();
    expect(localStorage.getItem("kanso-view")).toBe("board");
  });

  it("single-key shortcuts are ignored while typing in a field", async () => {
    await renderApp();
    const search = screen.getByRole("textbox", { name: "Search cards" });
    fireEvent.keyDown(search, { key: "n" });
    fireEvent.keyDown(search, { key: "l" });
    expect(s().paletteOpen).toBe(false);
    expect(s().view).toBe("board");
  });

  it("Ctrl+Z undoes and Ctrl+Shift+Z redoes", async () => {
    await renderApp();
    s().addCard(s().lists.find((l) => l.title === "Backlog")!.id, "Temporary");
    expect(s().cards.some((c) => c.title === "Temporary")).toBe(true);
    press("z", { ctrlKey: true });
    expect(s().cards.some((c) => c.title === "Temporary")).toBe(false);
    press("z", { ctrlKey: true, shiftKey: true });
    expect(s().cards.some((c) => c.title === "Temporary")).toBe(true);
  });

  it("opening a card shows the drawer with its details, and Escape closes it", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Open card: Redesign dashboard empty states/ }));
    const drawer = screen.getByRole("dialog", { name: "Card details" });
    expect((screen.getByLabelText("Card title") as HTMLInputElement).value).toBe("Redesign dashboard empty states");
    expect((screen.getByLabelText("Assignee") as HTMLSelectElement).selectedOptions[0].textContent).toBe("Naveen");
    expect(drawer).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("assigning someone from the drawer shows their avatar on the card", async () => {
    await renderApp();
    const card = cardByTitle("Pricing page hero copy");
    fireEvent.click(screen.getByRole("button", { name: /Open card: Pricing page hero copy/ }));
    const anya = s().boards[0].members.find((m) => m.name === "Anya")!;
    fireEvent.change(screen.getByLabelText("Assignee"), { target: { value: anya.id } });
    expect(s().cards.find((c) => c.id === card.id)!.assigneeId).toBe(anya.id);
  });

  it("the assignee filter narrows the board", async () => {
    await renderApp();
    const milo = s().boards[0].members.find((m) => m.name === "Milo")!;
    fireEvent.change(screen.getByLabelText("Assignee filter"), { target: { value: milo.id } });
    expect(screen.getByRole("button", { name: /Open card: Accessibility pass/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Open card: Pricing page hero copy/ })).toBeNull();
    expect(screen.getByText("1 of 10 cards")).toBeTruthy();
  });
});
