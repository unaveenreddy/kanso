import type { Card, Id, Label, List, Member, Snapshot } from "../types";

/**
 * Random v4 UUID. `crypto.randomUUID` only exists in secure contexts (https or localhost)
 * and in newer browsers, so fall back to getRandomValues, which is available everywhere.
 */
export const uid = (): Id => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant 10
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

// Each has >= 4.5:1 contrast with the white initials drawn on it.
export const MEMBER_COLORS = ["#2563eb", "#7c3aed", "#047857", "#b45309", "#db2777", "#0e7490"];

export const makeMember = (name: string, index: number): Member => ({
  id: uid(),
  name,
  color: MEMBER_COLORS[index % MEMBER_COLORS.length],
});

const DAY = 86_400_000;
const isoDay = (offset: number) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);

export const defaultLabels = (): Label[] => [
  { id: uid(), name: "Design", color: "#ec4899" },
  { id: uid(), name: "Frontend", color: "#3b82f6" },
  { id: uid(), name: "Research", color: "#8b5cf6" },
  { id: uid(), name: "Content", color: "#10b981" },
  { id: uid(), name: "QA", color: "#f59e0b" },
];

export function createSampleSnapshot(): Snapshot {
  const now = Date.now();
  const boardId = uid();

  const labels = defaultLabels();
  const lb = (name: string) => labels.find((l) => l.name === name)!.id;
  const members = ["Naveen", "Anya", "Milo", "Sana"].map(makeMember);
  const who = (name: string) => members.find((m) => m.name === name)!.id;

  const lists: List[] = ["Backlog", "In Progress", "In Review", "Done"].map((title, i) => ({
    id: uid(),
    boardId,
    title,
    position: (i + 1) * 1000,
    wipLimit: title === "In Progress" ? 4 : undefined,
    createdAt: now,
    updatedAt: now,
  }));
  const [backlog, progress, review, done] = lists.map((l) => l.id);

  const mk = (
    listId: Id,
    i: number,
    title: string,
    label: string,
    extra: Partial<Card> = {},
  ): Card => ({
    id: uid(),
    boardId,
    listId,
    title,
    description: "",
    position: (i + 1) * 1000,
    labelIds: [lb(label)],
    checklist: [],
    comments: [],
    createdAt: now,
    updatedAt: now,
    ...extra,
  });

  const cards: Card[] = [
    mk(backlog, 0, "Audit current IA and page inventory", "Research", { dueDate: isoDay(4), assigneeId: who("Anya") }),
    mk(backlog, 1, "Write copy for the new pricing page", "Content", { dueDate: isoDay(10), assigneeId: who("Sana") }),
    mk(backlog, 2, "Competitive teardown: onboarding flows", "Research"),
    mk(backlog, 3, "Set up analytics events for launch", "Frontend"),
    mk(progress, 0, "Redesign dashboard empty states", "Design", {
      dueDate: isoDay(0),
      assigneeId: who("Naveen"),
      description:
        "Rework the first-run experience. Replace illustration-only states with a short setup checklist and one primary action.",
      checklist: [
        { id: uid(), text: "Audit current empty states", done: true },
        { id: uid(), text: "Sketch three directions", done: true },
        { id: uid(), text: "Design final screens", done: false },
      ],
    }),
    mk(progress, 1, "Component library: buttons & inputs", "Frontend", { dueDate: isoDay(19) }),
    mk(review, 0, "Accessibility pass: colour contrast", "QA", { dueDate: isoDay(1), assigneeId: who("Milo") }),
    mk(review, 1, "Pricing page hero copy", "Content"),
    mk(done, 0, "Kickoff & research synthesis", "Research"),
    mk(done, 1, "Brand direction: 3 moodboards", "Design"),
  ];

  return {
    version: 1,
    boards: [
      { id: boardId, name: "Website Redesign", labels, members, starred: true, createdAt: now, updatedAt: now },
    ],
    lists,
    cards,
  };
}
