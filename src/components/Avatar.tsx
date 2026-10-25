import type { Member } from "../types";

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

export function Avatar({ member, size = 20 }: { member: Member; size?: number }) {
  return (
    <span
      role="img"
      aria-label={member.name}
      title={member.name}
      className="inline-grid shrink-0 place-items-center rounded-full font-bold text-white select-none"
      style={{ background: member.color, width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {initials(member.name)}
    </span>
  );
}
