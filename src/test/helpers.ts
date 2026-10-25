import { createSampleSnapshot } from "../data/seed";
import { useStore } from "../store";
import type { Card, List, Snapshot } from "../types";

/** Put the store (and the fake IndexedDB behind it) back to a fresh sample board. */
export async function resetStore(snapshot: Snapshot = createSampleSnapshot()) {
  await useStore.getState().importJson(JSON.stringify(snapshot));
  useStore.setState({
    ready: true,
    loadError: null,
    view: "board",
    recentBoardIds: [],
    paletteOpen: false,
    paletteStart: null,
    shortcutsOpen: false,
    selectedCardId: null,
  });
  return snapshot;
}

export const listByTitle = (title: string): List => {
  const l = useStore.getState().lists.find((x) => x.title === title);
  if (!l) throw new Error(`No list titled ${title}`);
  return l;
};

export const cardByTitle = (title: string): Card => {
  const c = useStore.getState().cards.find((x) => x.title === title);
  if (!c) throw new Error(`No card titled ${title}`);
  return c;
};

/** Titles of a list's cards, top to bottom. */
export const titlesIn = (listTitle: string): string[] => {
  const id = listByTitle(listTitle).id;
  return useStore
    .getState()
    .cards.filter((c) => c.listId === id)
    .sort((a, b) => a.position - b.position)
    .map((c) => c.title);
};

export const listTitles = (): string[] => {
  const { lists, activeBoardId } = useStore.getState();
  return lists
    .filter((l) => l.boardId === activeBoardId && !l.archivedAt)
    .sort((a, b) => a.position - b.position)
    .map((l) => l.title);
};
