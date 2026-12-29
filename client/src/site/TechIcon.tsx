import {
  Box,
  Boxes,
  ClipboardCheck,
  Cog,
  Cpu,
  Database,
  Orbit,
  SlidersHorizontal,
  SquareTerminal,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import { TECH, type GenericIcon, type Tech, type TechId } from "./tech";

const GENERIC: Record<GenericIcon, LucideIcon> = {
  tune: SlidersHorizontal,
  chip: Cpu,
  model: Boxes,
  graph: Waypoints,
  check: ClipboardCheck,
  terminal: SquareTerminal,
  orbit: Orbit,
  gear: Cog,
  cube: Box,
  database: Database,
};

/** 기술 로고 하나. 이름이 옆에 있으므로 화면 낭독기에는 읽히지 않게 합니다. */
export function TechIcon({ id, size = 16 }: { id: TechId; size?: number }) {
  const tech: Tech = TECH[id];
  if (tech.path)
    return (
      <svg className="tech-icon" width={size} height={size} viewBox="0 0 24 24" fill={tech.color ?? "currentColor"} aria-hidden="true">
        <path d={tech.path} />
      </svg>
    );
  const Icon = GENERIC[tech.icon ?? "cube"];
  return <Icon className="tech-icon" size={size} strokeWidth={1.8} aria-hidden="true" />;
}

/** 로고와 이름을 나란히 적은 목록 */
export function TechList({ ids, size, label }: { ids: TechId[]; size?: number; label?: string }) {
  return (
    <ul className="tech-list" aria-label={label}>
      {ids.map(id => (
        <li key={id}>
          <TechIcon id={id} size={size} />
          {TECH[id].name}
        </li>
      ))}
    </ul>
  );
}
