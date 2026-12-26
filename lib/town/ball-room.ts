/** Three shared finds. A claimed slot returns at a new spot three minutes later. */
export const BALL_WAIT = 180_000;
export type BallSlot = { pos: number; due: number; round: number };
export type BallRoom = { day: number; slots: BallSlot[] };

const nextSpot = (room: BallRoom, slot: number, total: number) => {
  const start = (room.day * 131 + (slot + 1) * 37 + room.slots[slot].round * 53) % total;
  for (let step = 0; step < total; step++) {
    const pos = (start + step) % total;
    if (!room.slots.some((other, i) => i !== slot && other.due === 0 && other.pos === pos)) return pos;
  }
  return start;
};

export function advanceBalls(previous: BallRoom | null, day: number, now: number, total: number, claim = -1) {
  const room: BallRoom = previous?.day === day ? { day, slots: previous.slots.map((s) => ({ ...s })) } : { day, slots: [] };
  let changed = !previous || previous.day !== day;
  if (!room.slots.length) for (let i = 0; i < 3; i++) {
    room.slots.push({ pos: -1, due: 0, round: 0 });
    room.slots[i].pos = nextSpot(room, i, total);
  }
  for (let i = 0; i < room.slots.length; i++) if (room.slots[i].due && room.slots[i].due <= now) {
    room.slots[i].round++;
    room.slots[i].due = 0;
    room.slots[i].pos = nextSpot(room, i, total);
    changed = true;
  }
  let claimed = false;
  if (claim >= 0) for (const slot of room.slots) if (slot.pos === claim && slot.due === 0) {
    slot.due = now + BALL_WAIT; claimed = changed = true; break;
  }
  return { room, spots: room.slots.filter((s) => !s.due).map((s) => s.pos), claimed, changed };
}
