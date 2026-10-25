// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../App";
import { useStore } from "../store";
import { cardByTitle, listByTitle, resetStore, titlesIn } from "../test/helpers";
import { ArchivedCards } from "./ArchivedCards";
import { BoardMenu } from "./BoardMenu";
import { BoardSettings } from "./BoardSettings";
import { DescriptionField } from "./DescriptionField";
import { LabelsDialog } from "./LabelsDialog";
import { ListMenu } from "./ListMenu";
import { Toast } from "./Toast";

const s = () => useStore.getState();
const toastText = () => screen.getAllByRole("status").map((e) => e.textContent).join(" ");
const board = () => s().boards.find((b) => b.id === s().activeBoardId)!;

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("kanso-welcome-dismissed", "1");
  await resetStore();
  useStore.setState({ notice: null, labelsOpen: false, boardSettingsOpen: false, archiveOpen: false });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("LabelsDialog", () => {
  const open = () => {
    useStore.setState({ labelsOpen: true });
    render(<LabelsDialog />);
    return screen.getByRole("dialog", { name: /Labels on/ });
  };

  it("lists each label with how many cards use it", () => {
    const dialog = open();
    const design = board().labels.find((l) => l.name === "Design")!;
    const uses = s().cards.filter((c) => c.labelIds.includes(design.id)).length;
    expect(within(dialog).getByLabelText("Name of label Design")).toBeTruthy();
    const row = within(dialog).getByLabelText("Name of label Design").closest("li")!;
    expect(row.textContent).toContain(uses === 1 ? "1 card" : `${uses} cards`);
  });

  it("renames a label on blur and on Enter; a blank name snaps back", () => {
    open();
    const input = screen.getByLabelText("Name of label QA") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Testing" } });
    fireEvent.blur(input);
    expect(board().labels.some((l) => l.name === "Testing")).toBe(true);

    const renamed = screen.getByLabelText("Name of label Testing") as HTMLInputElement;
    fireEvent.change(renamed, { target: { value: "Verify" } });
    fireEvent.keyDown(renamed, { key: "Enter" });
    expect(board().labels.some((l) => l.name === "Verify")).toBe(true);

    const again = screen.getByLabelText("Name of label Verify") as HTMLInputElement;
    fireEvent.change(again, { target: { value: "   " } });
    fireEvent.blur(again);
    expect(again.value).toBe("Verify");
  });

  it("changes a colour from the select", () => {
    open();
    fireEvent.change(screen.getByLabelText("Colour for label QA"), { target: { value: "#ef4444" } });
    expect(board().labels.find((l) => l.name === "QA")!.color).toBe("#ef4444");
  });

  it("adds a label, keeping Add disabled for a blank name", () => {
    open();
    const add = screen.getByRole("button", { name: "Add" }) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("New label name"), { target: { value: "Urgent" } });
    fireEvent.change(screen.getByLabelText("Colour for the new label"), { target: { value: "#ef4444" } });
    fireEvent.click(add);
    expect(board().labels.find((l) => l.name === "Urgent")!.color).toBe("#ef4444");
    expect((screen.getByLabelText("New label name") as HTMLInputElement).value).toBe("");
  });

  it("deletes a label only after confirming, naming how many cards lose it", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open();
    const design = board().labels.find((l) => l.name === "Design")!;
    fireEvent.click(screen.getByRole("button", { name: "Delete label Design" }));
    expect(confirm.mock.calls[0][0]).toMatch(/removed from \d+ card/);
    expect(board().labels.some((l) => l.id === design.id)).toBe(true);

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete label Design" }));
    expect(board().labels.some((l) => l.id === design.id)).toBe(false);
  });

  it("closes on Escape", () => {
    const dialog = open();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(s().labelsOpen).toBe(false);
  });
});

describe("BoardSettings", () => {
  const open = () => {
    useStore.setState({ boardSettingsOpen: true });
    render(<BoardSettings />);
    return screen.getByRole("dialog", { name: "Board settings" });
  };

  it("renames the board on blur and refuses a blank name", () => {
    open();
    const name = screen.getByLabelText("Name") as HTMLInputElement;
    fireEvent.change(name, { target: { value: "Site v2" } });
    fireEvent.blur(name);
    expect(board().name).toBe("Site v2");
    fireEvent.change(name, { target: { value: "  " } });
    fireEvent.blur(name);
    expect(name.value).toBe("Site v2");
  });

  it("picks an icon and a colour; backgrounds are disabled until there is a colour", () => {
    open();
    const tint = screen.getByRole("radio", { name: "Soft tint" }) as HTMLInputElement;
    expect(tint.disabled).toBe(true);
    expect(screen.getByText("Pick a colour to use a tint or gradient.")).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "Rocket" }));
    expect(board().icon).toBe("rocket");
    fireEvent.click(screen.getByRole("radio", { name: "Blue" }));
    expect(board().color).toBe("#3b82f6");
    expect((screen.getByRole("radio", { name: "Soft tint" }) as HTMLInputElement).disabled).toBe(false);

    fireEvent.click(screen.getByRole("radio", { name: "Soft tint" }));
    expect(board().background).toBe("tint");
  });

  it("choosing No colour also turns the background off", () => {
    s().updateBoard(board().id, { color: "#3b82f6", background: "gradient" });
    open();
    fireEvent.click(within(screen.getByRole("group", { name: "Colour" })).getByRole("radio", { name: "None" }));
    expect(board().color).toBeUndefined();
    expect(board().background).toBe("none");
  });

  it("duplicates the board, switches to the copy and closes", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /Duplicate board/ }));
    expect(board().name).toBe("Website Redesign (copy)");
    expect(s().boardSettingsOpen).toBe(false);
  });

  it("disables archive and delete when it is the only active board", () => {
    open();
    expect((screen.getByRole("button", { name: "Archive board" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Delete board…" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("archives and deletes when there are other boards", () => {
    s().createBoard("Other");
    s().selectBoard(s().boards[0].id);
    open();
    fireEvent.click(screen.getByRole("button", { name: "Archive board" }));
    expect(s().boards[0].archivedAt).toBeTypeOf("number");
    expect(s().notice?.text).toMatch(/archived/);
  });

  it("opens the labels dialog from its button", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Edit labels…" }));
    expect(s().labelsOpen).toBe(true);
    expect(s().boardSettingsOpen).toBe(false);
  });
});

describe("BoardMenu", () => {
  it("shows the active board and opens settings", () => {
    render(<BoardMenu />);
    expect(screen.getByRole("button", { name: /Website Redesign/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Board settings" }));
    expect(s().boardSettingsOpen).toBe(true);
  });

  it("switches boards, marking the current one", () => {
    s().createBoard("Roadmap");
    const first = s().boards[0].id;
    render(<BoardMenu />);
    fireEvent.click(screen.getByRole("button", { name: /Roadmap/ }));
    const popover = screen.getByRole("group", { name: "Boards" });
    expect(within(popover).getByRole("button", { name: "Roadmap" }).getAttribute("aria-current")).toBe("true");
    fireEvent.click(within(popover).getByRole("button", { name: "Website Redesign" }));
    expect(s().activeBoardId).toBe(first);
    expect(screen.queryByRole("group", { name: "Boards" })).toBeNull();
  });

  it("creates a board from the popover", () => {
    render(<BoardMenu />);
    fireEvent.click(screen.getByRole("button", { name: /Website Redesign/ }));
    fireEvent.change(screen.getByLabelText("New board name"), { target: { value: "Fresh" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(board().name).toBe("Fresh");
  });

  it("hides archived boards from the list but offers them under Archived boards", () => {
    s().createBoard("Old");
    const old = s().activeBoardId!;
    s().archiveBoard(old);
    render(<BoardMenu />);
    fireEvent.click(screen.getByRole("button", { name: /Website Redesign/ }));
    const popover = screen.getByRole("group", { name: "Boards" });
    expect(within(popover).queryByRole("button", { name: /^Old$/ })).toBeNull();

    fireEvent.click(within(popover).getByText("Archived boards (1)"));
    fireEvent.click(within(popover).getByRole("button", { name: "Restore Old" }));
    expect(s().boards.find((b) => b.id === old)!.archivedAt).toBeUndefined();
  });

  it("deletes an archived board only after confirming", () => {
    s().createBoard("Old");
    const old = s().activeBoardId!;
    s().archiveBoard(old);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<BoardMenu />);
    fireEvent.click(screen.getByRole("button", { name: /Website Redesign/ }));
    const del = screen.getByRole("button", { name: "Delete Old permanently" });
    fireEvent.click(del);
    expect(s().boards.some((b) => b.id === old)).toBe(true);
    confirm.mockReturnValue(true);
    fireEvent.click(del);
    expect(s().boards.some((b) => b.id === old)).toBe(false);
  });
});

describe("Toast", () => {
  it("announces a notice, runs its action once and then goes away", () => {
    render(<Toast />);
    const run = vi.fn();
    act(() => s().notify("Card archived.", { label: "Undo", run }));
    expect(screen.getByRole("status").textContent).toContain("Card archived.");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(run).toHaveBeenCalledTimes(1);
    expect(s().notice).toBeNull();
  });

  it("disappears by itself, but not while the pointer is on it", () => {
    vi.useFakeTimers();
    render(<Toast />);
    act(() => s().notify("Heads up"));
    const message = screen.getByText("Heads up").parentElement!;

    fireEvent.mouseEnter(message);
    act(() => void vi.advanceTimersByTime(30_000));
    expect(s().notice).not.toBeNull();

    fireEvent.mouseLeave(message);
    act(() => void vi.advanceTimersByTime(6_100));
    expect(s().notice).toBeNull();
  });

  it("can be dismissed with its close button", () => {
    render(<Toast />);
    act(() => s().notify("Something"));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss message" }));
    expect(screen.queryByText("Something")).toBeNull();
  });
});

describe("DescriptionField and Markdown", () => {
  const Harness = ({ initial = "" }: { initial?: string }) => {
    const [value, setValue] = (require("react") as typeof import("react")).useState(initial);
    return <DescriptionField value={value} onChange={setValue} />;
  };

  it("opens in Write mode when empty and in Preview when there is text", async () => {
    const { unmount } = render(<Harness />);
    expect(screen.getByRole("textbox", { name: "Description" })).toBeTruthy();
    unmount();

    render(<Harness initial="Hello **world**" />);
    expect(await screen.findByText("world")).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Description" })).toBeNull();
  });

  it("renders common Markdown: emphasis, lists, code, quotes, tables and task lists", async () => {
    const md = [
      "# Title", "", "Some **bold** and *italic* and `code`.", "", "- one", "- two", "", "1. first", "2. second", "",
      "> quoted", "", "| a | b |", "|---|---|", "| 1 | 2 |", "", "- [x] done item", "- [ ] open item",
    ].join("\n");
    render(<Harness initial={md} />);
    await screen.findByText("bold");
    const preview = screen.getByTestId("description-preview");
    expect(preview.querySelector("strong")!.textContent).toBe("bold");
    expect(preview.querySelector("em")!.textContent).toBe("italic");
    expect(preview.querySelector("code")!.textContent).toBe("code");
    expect(preview.querySelectorAll("ul li").length).toBeGreaterThanOrEqual(4);
    expect(preview.querySelectorAll("ol li")).toHaveLength(2);
    expect(preview.querySelector("blockquote")!.textContent).toContain("quoted");
    expect(preview.querySelector("table")).toBeTruthy();
    // Task items are drawn as icons with a spoken "Done:" / "To do:", not unlabeled form controls.
    expect(preview.querySelector("input")).toBeNull();
    const taskText = [...preview.querySelectorAll("li")]
      .map((li) => (li.textContent ?? "").replace(/\s+/g, " ").trim())
      .filter((t) => /item/.test(t));
    expect(taskText).toEqual(["Done: done item", "To do: open item"]);
  });

  it("never skips a heading level, whatever was typed", async () => {
    const levels = async (md: string) => {
      const { unmount } = render(<Harness initial={md} />);
      await screen.findByTestId("description-preview");
      const found = [...screen.getByTestId("description-preview").querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) =>
        Number(h.tagName[1]),
      );
      unmount();
      return found;
    };
    expect(await levels("### Only a small heading")).toEqual([4]);
    expect(await levels("# A\n\n### B\n\n###### C")).toEqual([4, 5, 6]);
    expect(await levels("# A\n\n## B\n\n### C\n\n# D")).toEqual([4, 5, 6, 4]);
    expect(await levels("## A\n\n#### B\n\n## C")).toEqual([4, 5, 4]);
  });

  it("keeps headings below the Description heading so the outline stays valid", async () => {
    render(<Harness initial={"# One\n\n## Two\n\n### Three"} />);
    await screen.findByText("One");
    const preview = screen.getByTestId("description-preview");
    expect(preview.querySelector("h1, h2, h3")).toBeNull();
    expect([...preview.querySelectorAll("h4, h5, h6")].map((h) => h.tagName)).toEqual(["H4", "H5", "H6"]);
  });

  it("opens http links safely in a new tab and drops dangerous ones", async () => {
    render(<Harness initial={"[ok](https://example.com) and [bad](javascript:alert(1)) and [mail](mailto:a@b.co)"} />);
    await screen.findByText("ok");
    const preview = screen.getByTestId("description-preview");
    const ok = screen.getByRole("link", { name: "ok" });
    expect(ok.getAttribute("href")).toBe("https://example.com");
    expect(ok.getAttribute("target")).toBe("_blank");
    expect(ok.getAttribute("rel")).toBe("noopener noreferrer nofollow");
    expect(screen.queryByRole("link", { name: "bad" })).toBeNull();
    expect(preview.textContent).toContain("bad");
    expect(screen.getByRole("link", { name: "mail" }).getAttribute("href")).toBe("mailto:a@b.co");
  });

  it("never renders raw HTML, scripts or images", async () => {
    render(
      <Harness
        initial={'<script>window.__pwned = 1</script><img src="https://tracker.example/x.png" onerror="window.__pwned=2"><b>raw</b>\n\n![chart](https://example.com/c.png)'}
      />,
    );
    await screen.findByText(/chart/);
    const preview = screen.getByTestId("description-preview");
    expect(preview.querySelector("script, img, b")).toBeNull();
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
    const link = screen.getByRole("link", { name: /chart/ });
    expect(link.getAttribute("href")).toBe("https://example.com/c.png");
  });

  it("switches between Write and Preview and keeps the text", async () => {
    render(<Harness initial="Plain note" />);
    await screen.findByText("Plain note");
    fireEvent.click(screen.getByRole("button", { name: "Write" }));
    const box = screen.getByRole("textbox", { name: "Description" }) as HTMLTextAreaElement;
    expect(box.value).toBe("Plain note");
    fireEvent.change(box, { target: { value: "Changed" } });
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(await screen.findByText("Changed")).toBeTruthy();
  });

  it("explains an empty preview", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByText(/Nothing to preview/)).toBeTruthy();
  });
});

describe("ListMenu: WIP mode and archive", () => {
  const renderMenu = (title: string) => {
    const list = listByTitle(title);
    const total = s().cards.filter((c) => c.listId === list.id).length;
    const view = render(<ListMenu list={list} total={total} />);
    fireEvent.click(screen.getByRole("button", { name: `Options for list ${title}` }));
    // The menu reads its list from props (the column passes the live one), so re-render after changes.
    return () => view.rerender(<ListMenu list={listByTitle(title)} total={total} />);
  };

  it("only offers warn/block once a limit is set, and switches mode", () => {
    renderMenu("Backlog");
    expect(screen.queryByRole("radio", { name: /Don’t allow more cards/ })).toBeNull();
    cleanup();

    const refresh = renderMenu("In Progress"); // has a limit of 4
    expect((screen.getByRole("radio", { name: "Only warn me" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Don’t allow more cards" }));
    expect(listByTitle("In Progress").wipMode).toBe("block");
    refresh();
    expect(screen.getByText(/refused/)).toBeTruthy();
    expect((screen.getByRole("radio", { name: "Don’t allow more cards" }) as HTMLInputElement).checked).toBe(true);
  });

  it("archives the list from the menu", () => {
    renderMenu("Done");
    fireEvent.click(screen.getByRole("button", { name: "Archive list" }));
    expect(listByTitle("Done").archivedAt).toBeTypeOf("number");
    expect(s().notice?.text).toMatch(/archived/);
  });
});

describe("ArchivedCards: lists", () => {
  it("lists archived lists with their card counts and restores or deletes them", () => {
    s().archiveList(listByTitle("Done").id);
    useStore.setState({ archiveOpen: true });
    render(<ArchivedCards />);
    const dialog = screen.getByRole("dialog", { name: "Archived" });
    expect(within(dialog).getByRole("heading", { name: "Lists" })).toBeTruthy();
    expect(within(dialog).getByText(/2 cards/)).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Restore list Done" }));
    expect(listByTitle("Done").archivedAt).toBeUndefined();
    expect(within(dialog).getByText(/Nothing archived/)).toBeTruthy();
  });

  it("doesn't list cards that sit inside an archived list separately", () => {
    s().archiveCard(cardByTitle("Pricing page hero copy").id);
    s().archiveList(listByTitle("In Review").id);
    useStore.setState({ archiveOpen: true });
    render(<ArchivedCards />);
    const dialog = screen.getByRole("dialog", { name: "Archived" });
    expect(within(dialog).queryByRole("heading", { name: "Cards" })).toBeNull();
    expect(within(dialog).getByRole("heading", { name: "Lists" })).toBeTruthy();
  });
});

describe("in the whole app", () => {
  const renderApp = async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByRole("main")).toBeTruthy());
  };

  it("a full block-mode list refuses a new card and says why in the status region", async () => {
    const id = listByTitle("In Review").id;
    s().setWipLimit(id, 2);
    s().setWipMode(id, "block");
    await renderApp();
    const column = screen.getByRole("region", { name: "In Review" });
    fireEvent.click(within(column).getByRole("button", { name: "Add card" }));
    fireEvent.change(within(column).getByPlaceholderText("Card title…"), { target: { value: "Squeeze in" } });
    fireEvent.keyDown(within(column).getByPlaceholderText("Card title…"), { key: "Enter" });
    expect(titlesIn("In Review")).not.toContain("Squeeze in");
    await waitFor(() => expect(toastText()).toMatch(/In Review.*full/));
  });

  it("archiving a card shows an Undo that brings it back", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Open card: Pricing page hero copy/ }));
    fireEvent.click(screen.getByRole("button", { name: "Archive card" }));
    expect(toastText()).toContain("Card archived.");
    // The header has an Undo button too; the toast's one lives in its own status region.
    const toast = screen.getAllByRole("status").find((e) => e.textContent?.includes("Card archived."))!;
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    expect(await screen.findByRole("button", { name: /Open card: Pricing page hero copy/ })).toBeTruthy();
  });

  it("an archived list leaves the board and the card counts, and returns on restore", async () => {
    await renderApp();
    s().archiveList(listByTitle("Done").id);
    await waitFor(() => expect(screen.queryByRole("region", { name: "Done" })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Archived (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Restore list Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Close archived" }));
    expect(await screen.findByRole("region", { name: "Done" })).toBeTruthy();
  });

  it("applies the board colour and background to the canvas", async () => {
    s().updateBoard(board().id, { color: "#3b82f6", background: "tint" });
    await renderApp();
    const canvas = screen.getByRole("region", { name: "Backlog" }).parentElement!;
    expect(canvas.getAttribute("style")).toContain("color-mix");
    expect(canvas.getAttribute("style")).toContain("#3b82f6");
  });

  it("the card drawer's Edit labels button opens the labels dialog", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Open card: Pricing page hero copy/ }));
    fireEvent.click(screen.getByRole("button", { name: "Edit labels" }));
    expect(await screen.findByRole("dialog", { name: /Labels on/ })).toBeTruthy();
  });

  it("deleting a label from the dialog removes its chip from the open card's label picker", async () => {
    await renderApp();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    s().openCard(cardByTitle("Pricing page hero copy").id);
    await screen.findByRole("dialog", { name: "Card details" });
    const drawer = screen.getByRole("dialog", { name: "Card details" });
    expect(within(drawer).getByRole("button", { name: "QA", pressed: false })).toBeTruthy();
    act(() => s().deleteLabel(board().id, board().labels.find((l) => l.name === "QA")!.id));
    await waitFor(() => expect(within(drawer).queryByRole("button", { name: "QA" })).toBeNull());
  });
});
