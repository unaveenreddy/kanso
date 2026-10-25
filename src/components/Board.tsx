import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  closestCorners,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { boardCanvasStyle } from "../lib/boardStyle";
import { isFiltering, matchesFilter } from "../lib/filter";
import { cardsForList, orderedLists, useStore } from "../store";
import { CardItem } from "./CardItem";
import { Column } from "./Column";
import { EmptyBoard } from "./EmptyBoard";

const isListId = (id: string | number) => String(id).startsWith("list:");

/**
 * Lists and cards share one DndContext. A dragged list should only collide with other
 * lists, and a dragged card only with cards and column drop zones — never the column
 * wrappers, which are sortable too.
 */
const collisionDetection: CollisionDetection = (args) => {
  const draggingList = args.active.data.current?.type === "list";
  const droppableContainers = args.droppableContainers.filter((c) => isListId(c.id) === draggingList);
  return draggingList
    ? closestCenter({ ...args, droppableContainers })
    : closestCorners({ ...args, droppableContainers });
};

/** sortableKeyboardCoordinates, restricted to the same targets as `collisionDetection`. */
const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const draggingList = args.context.active?.data.current?.type === "list";
  const all = args.context.droppableContainers;
  const { droppableRects, collisionRect } = args.context;
  const horizontal = event.code === "ArrowLeft" || event.code === "ArrowRight";
  const vertical = event.code === "ArrowUp" || event.code === "ArrowDown";
  // Cards in the same column share (nearly) the same left edge. The held card is drawn slightly
  // rotated, which widens its box enough that its neighbours look "to the right" of it, so decide
  // by column instead: Left/Right go to other columns, Up/Down stay in this one.
  const sameColumn = (id: UniqueIdentifier) => {
    const r = droppableRects.get(id);
    return !r || !collisionRect ? false : Math.abs(r.left - collisionRect.left) < 40;
  };
  const scoped = {
    getEnabled: () =>
      all
        .getEnabled()
        .filter((c) => isListId(c.id) === draggingList)
        .filter((c) => draggingList || (horizontal && !sameColumn(c.id)) || (vertical && sameColumn(c.id)) || (!horizontal && !vertical)),
    get: (id: UniqueIdentifier) => all.get(id),
  };
  return sortableKeyboardCoordinates(event, {
    ...args,
    context: { ...args.context, droppableContainers: scoped as unknown as typeof all },
  });
};

export function Board() {
  const allLists = useStore((s) => s.lists);
  const activeBoardId = useStore((s) => s.activeBoardId);
  const lists = useMemo(() => orderedLists(allLists, activeBoardId), [allLists, activeBoardId]);
  const cards = useStore((s) => s.cards);
  const board = useStore((s) => s.boards.find((b) => b.id === s.activeBoardId));
  const filter = useStore((s) => s.filter);
  const { moveCard, moveList, addList } = useStore();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [addingList, setAddingList] = useState(false);
  const [listDraft, setListDraft] = useState("");

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Touch needs a short press so a swipe still scrolls the board instead of dragging.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      // Enter is reserved for opening a card; Space picks it up.
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  // Spoken by screen readers during a drag. dnd-kit's defaults read out raw ids.
  const listTitle = (id: string) => lists.find((l) => l.id === id)?.title ?? "a list";
  const describe = (id: UniqueIdentifier): string => {
    const key = String(id);
    if (isListId(key)) return `list ${listTitle(key.slice("list:".length))}`;
    if (key.startsWith("col:")) return `list ${listTitle(key.slice("col:".length))}`;
    const card = cards.find((c) => c.id === key);
    return card ? `card ${card.title}` : "item";
  };
  const where = (id: UniqueIdentifier): string => {
    const key = String(id);
    const card = cards.find((c) => c.id === key);
    return card ? `${describe(id)} in ${listTitle(card.listId)}` : describe(id);
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${describe(active.id)}.`,
    // dnd-kit fires "over" right after pick-up, with the item over itself, which would replace
    // "Picked up…" before a screen reader says it. Only announce when it is over something else.
    onDragOver: ({ active, over }) =>
      over && over.id !== active.id ? `${describe(active.id)} is over ${where(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${describe(active.id)} over ${where(over.id)}.` : `Dropped ${describe(active.id)}.`,
    onDragCancel: ({ active }) => `Move cancelled. ${describe(active.id)} was not moved.`,
  };

  if (!board) return null;
  if (lists.length === 0) return <EmptyBoard />;
  const activeCard = cards.find((c) => c.id === activeId);

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;

    if (active.data.current?.type === "list") {
      const fromId = String(active.id).slice("list:".length);
      const toId = String(over.id).slice("list:".length);
      if (fromId === toId) return;
      // Same trick as cards: moveList ignores the dragged list, so the target's
      // current index puts it before when moving left and after when moving right.
      const overIndex = lists.findIndex((l) => l.id === toId);
      if (overIndex >= 0) moveList(fromId, overIndex);
      return;
    }

    const activeCardId = String(active.id);
    const moving = cards.find((c) => c.id === activeCardId);
    if (!moving) return;
    const overId = String(over.id);

    if (overId.startsWith("col:")) {
      const listId = overId.slice(4);
      moveCard(activeCardId, listId, cardsForList(cards, listId).filter((c) => c.id !== activeCardId).length);
      return;
    }

    const overCard = cards.find((c) => c.id === overId);
    if (!overCard || overCard.id === moving.id) return;
    const targetCards = cardsForList(cards, overCard.listId);
    const overIndex = targetCards.findIndex((c) => c.id === overCard.id);
    // moveCard ignores the dragged card, so overIndex lands before the target when
    // moving up or across lists, and after it when moving down within a list.
    moveCard(activeCardId, overCard.listId, overIndex);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Press Enter to open. Press Space to pick up. Use the arrow keys to move. Press Space again to drop, or Escape to cancel.",
        },
      }}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div
        style={boardCanvasStyle(board)}
        className="relative flex h-full snap-x snap-proximity items-start gap-3 overflow-x-auto bg-canvas px-3 pt-3.5 pb-4 sm:snap-none sm:px-5"
      >
        <SortableContext items={lists.map((l) => `list:${l.id}`)} strategy={horizontalListSortingStrategy}>
          {lists.map((list) => {
            const all = cardsForList(cards, list.id);
            const visible = isFiltering(filter) ? all.filter((c) => matchesFilter(c, board, filter)) : all;
            return (
              <Column
                key={list.id}
                list={list}
                cards={visible}
                total={all.length}
                labels={board.labels}
                members={board.members}
              />
            );
          })}
        </SortableContext>

        {addingList ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addList(listDraft);
              setListDraft("");
              setAddingList(false);
            }}
            className="w-[min(85vw,320px)] shrink-0 snap-start rounded-column bg-surface-2 p-2 sm:w-[272px]"
          >
            <input
              autoFocus
              value={listDraft}
              placeholder="List title…"
              onChange={(e) => setListDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setAddingList(false)}
              className="w-full rounded-card border border-line-strong bg-surface p-2 text-[12.5px] outline-none focus:border-primary"
            />
          </form>
        ) : (
          <button
            onClick={() => setAddingList(true)}
            className="flex w-[200px] shrink-0 items-center justify-center gap-1.5 rounded-column border border-dashed border-line-strong p-2.5 text-[11px] font-medium text-muted hover:bg-surface hover:text-ink"
          >
            <Plus size={13} />
            Add list
          </button>
        )}
      </div>

      <DragOverlay>
        {activeCard ? (
          <CardItem
            card={activeCard}
            labels={board.labels}
            assignee={board.members.find((m) => m.id === activeCard.assigneeId)}
            onOpen={() => {}}
            dragging
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
