// Footprints for the user-provided building sprites in public/town/buildings.
// The images are loaded into the town atlas in scenery.ts.
import type { Easel } from "./brush";

type Old = (x: number, y: number, w: number, h: number, dx: number, dy: number) => void;
type Home = readonly [number, number, (e: Easel, old: Old) => void];
const imageOnly = () => {};

export const BUILDING_NAMES = ["houseA", "houseB", "cafe", "lab", "hut", "clocktower"] as const;
export const HOMES: Record<(typeof BUILDING_NAMES)[number], Home> = {
  houseA: [80, 92, imageOnly],
  houseB: [80, 92, imageOnly],
  cafe: [80, 84, imageOnly],
  lab: [80, 66, imageOnly],
  hut: [56, 60, imageOnly],
  clocktower: [48, 96, imageOnly],
};
