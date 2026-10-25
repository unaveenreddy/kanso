import {
  BookOpen,
  Code,
  Columns3,
  Folder,
  Heart,
  House,
  Megaphone,
  Palette,
  Rocket,
  Target,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { BoardIconKey } from "../data/presets";

export const ICONS: Record<BoardIconKey, { icon: LucideIcon; name: string }> = {
  columns: { icon: Columns3, name: "Columns" },
  folder: { icon: Folder, name: "Folder" },
  rocket: { icon: Rocket, name: "Rocket" },
  megaphone: { icon: Megaphone, name: "Megaphone" },
  palette: { icon: Palette, name: "Palette" },
  code: { icon: Code, name: "Code" },
  book: { icon: BookOpen, name: "Book" },
  target: { icon: Target, name: "Target" },
  home: { icon: House, name: "Home" },
  heart: { icon: Heart, name: "Heart" },
  zap: { icon: Zap, name: "Bolt" },
  users: { icon: Users, name: "People" },
};

/** Decorative board icon tinted with the board colour; the board's name always sits next to it. */
export function BoardIcon({ icon, color, size = 14 }: { icon?: string; color?: string; size?: number }) {
  const entry = ICONS[(icon ?? "columns") as BoardIconKey] ?? ICONS.columns;
  const Icon = entry.icon;
  return <Icon aria-hidden="true" size={size} className="shrink-0" style={color ? { color } : undefined} />;
}
