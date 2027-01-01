import { Briefcase, Building, ChevronLeft, ChevronRight, Close, Code, CommentText, CornerDownLeft, Gamepad, Home, Laptop, Layout, Mail, Menu, Monitor, Moon, Sun, Trophy } from "pixelarticons/react";
import type { SVGProps } from "react";

/** Hollow 2px-grid pixel quote icon matching pixelarticons' 24×24 stroke weight. */
function Quotes(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" shapeRendering="crispEdges" {...props}>
      <path d="M3 5h7v10H8v2H4v-2h4v-2H3V5zm2 2v4h3V7H5zm9-2h7v10h-2v2h-4v-2h4v-2h-5V5zm2 2v4h3V7h-3z" />
    </svg>
  );
}

const set = { home: Home, projects: Layout, experience: Briefcase, achievements: Trophy, testimonials: Quotes, chat: CommentText, play: Gamepad, mail: Mail, close: Close, enter: CornerDownLeft, left: ChevronLeft, right: ChevronRight, menu: Menu, system: Monitor, light: Sun, dark: Moon, laptop: Laptop, school: Building, code: Code };
export type IconName = keyof typeof set;

export function Icon({ name, size = 14, className }: { name: IconName; size?: number; className?: string }) {
  const Glyph = set[name];
  return <Glyph width={size} height={size} className={`shrink-0 ${className ?? ""}`} aria-hidden focusable={false} />;
}

/** Mark's logo, redrawn on a 26 by 26 grid. */
export function Logo({ size = 26, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 26 26" width={size} height={size} fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden>
      <path d="M14 0h8v1h-8zM12 1h10v1h-10zM10 2h7v1h-7zM20 2h2v1h-2zM8 3h7v1h-7zM20 3h2v1h-2zM6 4h7v1h-7zM19 4h2v1h-2zM4 5h7v1h-7zM19 5h2v1h-2zM2 6h7v1h-7zM19 6h2v1h-2zM1 7h6v1h-6zM20 7h2v1h-2zM1 8h4v1h-4zM21 8h2v1h-2zM1 9h4v1h-4zM22 9h2v1h-2zM1 10h4v1h-4zM10 10h2v1h-2zM16 10h2v1h-2zM22 10h2v1h-2zM1 11h4v1h-4zM10 11h2v1h-2zM16 11h2v1h-2zM22 11h2v1h-2zM1 12h4v1h-4zM10 12h2v1h-2zM16 12h2v1h-2zM22 12h2v1h-2zM1 13h4v1h-4zM10 13h2v1h-2zM16 13h2v1h-2zM22 13h2v1h-2zM1 14h4v1h-4zM10 14h2v1h-2zM16 14h2v1h-2zM22 14h2v1h-2zM1 15h4v1h-4zM22 15h2v1h-2zM1 16h4v1h-4zM22 16h2v1h-2zM1 17h4v1h-4zM22 17h2v1h-2zM1 18h4v1h-4zM22 18h2v1h-2zM1 19h5v1h-5zM22 19h2v1h-2zM2 20h6v1h-6zM21 20h2v1h-2zM4 21h6v1h-6zM19 21h2v1h-2zM6 22h6v1h-6zM17 22h2v1h-2zM8 23h6v1h-6zM15 23h2v1h-2zM10 24h4v1h-4zM11 25h2v1h-2z" />
    </svg>
  );
}
