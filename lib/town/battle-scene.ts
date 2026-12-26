import { monsters } from "./cast";
import { SHEET } from "./walkers";
import { townTime } from "./clock";
import type { Battle, BattleEvent, Seat } from "./battle";
import { joints } from "./battle-rig";
import { closeUp, frameRate, HIT, motionFor, weightOf, type Cue } from "./battle-motion";
import {
  block,
  burst,
  dark,
  dust,
  effects,
  ink,
  mix,
  pale,
  part,
  shockLines,
  streaks,
  waves,
  white,
  type Point,
} from "./battle-effects";

const { sin, cos, PI, round } = Math;
type Pen = CanvasRenderingContext2D;
const ease = (q: number) => q * q * (3 - 2 * q);
const between = (q: number, lo: number, hi: number) => q >= lo && q < hi;
const load = async (name: string) => {
  const img = new Image();
  img.src = "/town/" + name + ".png";
  await img.decode();
  return img;
};

function sprite(
  g: Pen,
  sheet: HTMLImageElement,
  index: number,
  rear: boolean,
  x: number,
  y: number,
  scale: number,
  angle = 0,
  flip = false,
  opacity = 1,
) {
  g.save();
  g.translate(round(x), round(y));
  if (angle) g.rotate(angle);
  g.scale(flip ? -scale : scale, scale);
  g.globalAlpha = opacity;
  g.drawImage(sheet, index * 112, rear ? 112 : 0, 112, 112, -56, -102, 112, 112);
  g.restore();
}

function portrait(g: Pen, sheet: HTMLImageElement, e: BattleEvent, dex: number, rear: boolean, q: number, tick: number) {
  const dir = rear ? 1 : -1,
    [mx, my] = joints[dex][0];
  const cry = motionFor(e) === "cry",
    breath = cry || e.move === "Flamethrower";
  const u = part(q, 0.105, 0.365);
  const scale = (1 + Math.min((my - 4) / 80, 1)) * (u < 0.24 ? 1.12 : 1.38);
  const x = 160 - dir * 31,
    y = 93 + round(2 * sin(tick * 2));
  const frame = u < 0.23 ? 4 : u < 0.4 ? 8 : breath ? (u < 0.5 || tick % 5 === 1 ? 9 : 10) : 14;
  const offset = frame === 10 ? 5 : frame === 4 ? -4 : 0;
  block(g, 0, 0, 320, 192, ink);
  g.save();
  g.beginPath();
  g.moveTo(0, 34 + dir * 10);
  g.lineTo(320, 34 - dir * 10);
  g.lineTo(320, 158 - dir * 10);
  g.lineTo(0, 158 + dir * 10);
  g.clip();
  block(g, 0, 0, 320, 192, dark);
  streaks(g, tick, dir, 0.5);
  if (u > 0.37) shockLines(g, { x, y }, 1);
  const side = frame === 14 && (dex === 373 || dex === 25);
  const flip = side ? !rear : rear;
  sprite(g, sheet, frame, false, x - (mx - 48 - offset) * scale * (flip ? -1 : 1), y + (96 - my) * scale, scale, 0, flip);
  if (cry && u > 0.45) waves(g, { x: x + dir * 10, y }, dir, tick);
  g.restore();
}

export async function loadArena(canvas: HTMLCanvasElement, initial: Battle, mine: Seat) {
  const party = [...new Set([...initial.a.team, ...initial.b.team].map((m) => monsters[m.species].dex))];
  const [arena, walkers, sheets] = await Promise.all([
    load("battle/arenas"),
    load("walkers"),
    Promise.all(party.map(async (dex) => [dex, await load("battle/" + dex)] as const)),
  ]);
  const poses = new Map(sheets);
  const g = canvas.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const hour = townTime().getHours(),
    zone = { grass: 0, water: 1, rock: 2 }[initial.terrain];
  const left = (hour < 6 || hour >= 18 ? 2 : hour >= 15 ? 1 : 0) * 256,
    top = zone * 232;
  const enemy: Seat = mine === "a" ? "b" : "a";
  const anchor = (seat: Seat) => (seat === mine ? { x: 81, y: 184 } : { x: 238, y: 98 });
  const stage = canvas.parentElement!;
  return (battle: Battle, cue: Cue | null, q: number, time: number, calm = false) => {
    const e = cue?.kind === "move" ? cue : null,
      tick = Math.floor((time * frameRate(cue)) / 1000);
    const kind = e ? motionFor(e) : null,
      weight = e ? weightOf(e) : "none";
    const heavy = weight === "heavy",
      light = weight === "light";
    const attack = e?.actor,
      victim = attack === mine ? enemy : mine,
      direction = attack === mine ? 1 : -1;
    const contact = kind && ["rush", "ram", "cut", "bite", "fall", "strike"].includes(kind);
    const cinematic = e && closeUp(e) && !calm;
    const intro = cue?.kind === "intro";
    const close = cinematic && between(q, 0.105, 0.365);
    // Leave the action unobstructed during the windup and reveal HP at contact.
    const hide = Boolean(!calm && e && between(q, 0.1, heavy ? 0.61 : 0.53));
    if (stage.hasAttribute("data-focus") !== hide) stage.toggleAttribute("data-focus", hide);
    const cast = (seat: Seat) => monsters[battle[seat].team[battle[seat].active].species];
    if (close && attack) {
      const { dex } = cast(attack);
      portrait(g, poses.get(dex)!, e, dex, attack === mine, q, tick);
      return;
    }
    const shock = weight !== "none" && between(q, HIT, 0.72);
    const stop = heavy && between(q, HIT, 0.548);
    const shake = calm
      ? 0
      : shock
        ? (1 - part(q, HIT, 0.72)) * (heavy ? 5 : light ? 1 : 3)
        : kind === "tremor" && between(q, 0.36, 0.5)
          ? 3
          : 0;
    const flash = heavy && between(q, HIT, 0.529) && !calm;
    g.save();
    g.translate(round(shake * sin(tick * 3.7)), round(shake * cos(tick * 4.3)));
    g.drawImage(arena, left, top, 256, 152, -6, -6, 332, 204);
    const slide = intro ? 1 - ease(part(q, 0.1, 0.49)) : 0;
    g.drawImage(arena, left, top + 152, 256, 40, 78 + round(slide * 182), 65, 320, 50);
    g.drawImage(arena, left, top + 192, 256, 40, -78 - round(slide * 204), 142, 320, 50);
    if (flash) block(g, -6, -6, 332, 204, ink);
    if (e && !calm && between(q, 0.36, 0.5)) streaks(g, tick, direction, contact ? 0.64 : 0.25);
    let source = anchor(attack ?? mine),
      target = anchor(victim);
    // The attacker crosses in front on contact, regardless of which trainer is viewing.
    const order: Seat[] = attack && contact ? [victim, attack] : [enemy, mine];
    for (const seat of order) {
      const rear = seat === mine,
        dir = rear ? 1 : -1,
        side = battle[seat],
        a = anchor(seat);
      if (intro) {
        const n = side.face,
          z = rear ? 4 : 3;
        const x = a.x - dir * (slide * 190 + 190 * ease(part(q, 0.83, 1)));
        const frame = q > 0.56 && q < 0.76 ? 2 : 1;
        g.drawImage(
          walkers,
          ((n % SHEET.across) * 3 + frame) * SHEET.wide,
          (Math.floor(n / SHEET.across) * 4 + (rear ? 3 : 0)) * SHEET.high,
          SHEET.wide,
          SHEET.high,
          round(x) - 16 * z,
          a.y - (rear ? 115 : 108),
          32 * z,
          40 * z,
        );
        continue;
      }
      const entering = cue?.kind === "entry" || (cue?.kind === "switch" && cue.actor === seat);
      const faint = cue?.kind === "faint" && cue.actor === seat;
      const mon = side.team[side.active],
        m = cast(seat),
        sheet = poses.get(m.dex)!;
      const ko = e?.knockout && victim === seat;
      if (!mon.hp && !faint && !entering && !ko && !(cue?.kind === "damage" && cue.actor === seat)) continue;
      const [mx, my] = joints[m.dex][Number(rear)];
      const small = m.height < 0.9,
        scale = (rear ? 1.24 : 1) * (small ? 1.24 : 1);
      const slow = m.gait === "heavy_stomp" || m.height > 3;
      const float = m.flies || m.gait === "swim_glide" || m.gait === "ghost_float";
      const clock = calm ? 0 : time / (slow ? 3100 : small ? 1720 : 2350) + m.dex * 0.19 + (rear ? 0.43 : 0);
      const phase = clock % 1,
        breath = sin(clock * PI * 2);
      const high = float && !calm ? 7 + round(breath * (m.gait === "dart_flap" ? 6 : 4)) : 0;
      let frame = calm ? 0 : [0, 1, 2, 2, 1, 0, 3, 3, 0][Math.floor(phase * 9)];
      if (!calm && (/flap|soar/.test(m.gait) ? (clock * 2) % 1 < 0.23 : clock % 3 > 0.0 && clock % 3 < 0.09)) frame = 13;
      let x = a.x,
        y = a.y - high,
        angle = 0,
        alpha = 1,
        z = scale;
      const centerY = (m.height < 1 ? 19 : 30) * scale;
      if (float) {
        g.save();
        g.globalAlpha = 0.37;
        g.fillStyle = ink;
        g.beginPath();
        g.ellipse(x, a.y, (small ? 14 : 24) - high * 0.34, 3, 0, 0, PI * 2);
        g.fill();
        g.restore();
      }
      if (entering) {
        const u = part(q, rear ? 0.2 : 0.08, 0.92),
          travel = part(u, 0, 0.48);
        const ball = mix({ x: a.x - 88 * dir, y: a.y - 30 }, a, travel);
        ball.y -= 58 * sin(PI * travel);
        if (u < 0.48) {
          block(g, ball.x - 6, ball.y - 10, 12, 12, ink);
          block(g, ball.x - 5, ball.y - 9, 10, 4, pale);
          block(g, ball.x - 5, ball.y - 3, 10, 4, white);
          block(g, ball.x - 1, ball.y - 5, 3, 3, white);
        }
        burst(g, { x, y: y - centerY }, part(u, 0.4, 1));
        const open = part(u, 0.44, 1);
        z *= ease(open) + sin(open * PI) * 0.28;
        y -= 19 * sin(PI * open);
        frame = open < 0.8 ? 6 : 3;
      }
      if (faint) {
        frame = 12;
        angle = -dir * 0.25;
        y += high + 7;
        y += round(q * q * 52);
        alpha = 1 - ease(q);
      }
      if (e && attack === seat && !calm) {
        const wind = part(q, 0, 0.2) - part(q, 0.36, 0.43),
          release = part(q, 0.35, 0.44) - part(q, 0.68, 0.84);
        frame = q < 0.07 ? 3 : q < 0.17 ? 4 : q < 0.36 ? 5 : q < 0.44 ? 6 : q < 0.67 ? 7 : q < 0.8 ? 4 : q < 0.91 ? 3 : 0;
        x -= dir * wind * (slow ? 8 : 12);
        if (contact) {
          const rush = kind === "rush",
            leap = kind === "fall",
            kick = e.move === "Blaze Kick";
          const dst = anchor(victim);
          const u = part(q, rush ? 0.444 : leap ? 0.405 : 0.39, 0.5);
          const retreat = part(q, 0.615, 0.79),
            reach = u - ease(retreat);
          const span = cast(victim).height > 1.5 ? 39 : 29;
          x += (dst.x - a.x - dir * span) * reach;
          y += (dst.y - a.y + high - (cast(victim).flies ? 7 : 0)) * reach;
          if (leap) {
            const height = e.move === "Dragon Ascent" ? 94 : 62;
            y -= height * (part(q, 0.24, 0.405) - part(q, 0.425, 0.5));
            angle = dir * (u < 0.6 ? -0.29 : 0.34) * release;
          } else if (kind === "strike") {
            y -= (kick ? 37 : 20) * sin(PI * u);
            angle = dir * (kick ? PI * 2 * u : 0.5 * release);
            if (e.move === "Iron Tail") angle = dir * PI * 2 * u;
            if (kick || e.move === "Iron Tail") {
              // Spin about the hips. A rotation around the feet would fling the head off stage.
              x -= sin(angle) * centerY;
              y += (cos(angle) - 1) * centerY;
            }
          } else if (kind === "cut") {
            y -= 23 * sin(PI * u);
            angle = dir * 0.36 * release;
          } else if (kind === "bite") {
            frame = q < 0.36 ? 4 : q < 0.45 ? 9 : q < 0.52 ? 10 : q < 0.66 ? 7 : 0;
          } else angle = dir * (rush ? 0.32 : 0.23) * release;
          y -= sin(PI * retreat) * (rush ? 9 : 22);
          if (rush && between(q, 0.405, 0.615)) {
            if (q < 0.455) alpha = 0.2;
            for (let i = 1; i < 5; i++) {
              const trailX = x - dir * i * 20,
                trailY = y + dir * i * 11;
              sprite(g, sheet, 6, rear, trailX, trailY, z, angle, false, 0.55 - i * 0.1);
              block(g, trailX - 16, trailY - 26 + sin(i + tick) * 8, 33, 2, white);
            }
          }
          if (q > 0.78) dust(g, a, part(q, 0.78, 0.96));
        } else if (kind === "tremor") {
          y -= 43 * sin(PI * part(q, 0.14, 0.43));
          frame = q < 0.395 ? 8 : q < 0.57 ? 5 : 0;
          dust(g, a, part(q, 0.42, 0.76));
        } else if (kind === "cry" || kind === "flame" || kind === "jet") {
          const voicing = between(q, 0.35, 0.69);
          if (voicing) {
            frame = tick % 5 === 0 ? 9 : 10;
            x += dir * (tick % 2 ? 2 : 0);
          }
          angle = -dir * 0.12 * wind + dir * 0.085 * release;
        } else if (kind === "dance" || kind === "heal") {
          frame = q < 0.25 ? 4 : q < 0.72 ? 8 : 0;
          y -= sin(PI * q) * 12;
          if (e.move === "Double Team")
            for (const d of [-1, 1]) sprite(g, sheet, frame, rear, x + d * sin(q * PI) * 29, y, z, 0, false, 0.48);
        } else {
          frame = q < 0.26 ? 4 : q < 0.42 ? 8 : q < 0.65 ? 6 : 0;
          y -= sin(PI * part(q, 0.18, 0.68)) * 14;
          x -= dir * 7 * sin(PI * part(q, 0.43, 0.7));
        }
        source =
          contact || kind === "dance" || kind === "heal" || kind === "tremor"
            ? { x: a.x, y: a.y - centerY }
            : { x: x + (mx - 48) * z + dir * 5, y: y + (my - 96) * z - 3 };
      } else if (e && victim === seat && !calm) {
        target = { x, y: y - centerY };
        if (e.miss) x -= dir * 25 * sin(PI * part(q, 0.35, 0.76));
        else if (weight !== "none" && q >= HIT) {
          const r = part(q, heavy ? 0.548 : HIT, heavy ? 0.98 : light ? 0.69 : 0.83);
          const fall = part(r, 0.22, 0.44),
            recover = ko ? 0 : part(r, 0.61, 0.91);
          const bounce = sin(PI * part(r, 0, 0.44));
          const stagger = part(r, 0, 0.16) - ease(part(r, 0.56, 0.96));
          if (light) {
            const twitch = [0, 5, -2, 3, -1, 0][Math.floor(r * 5)];
            x -= dir * twitch;
            frame = r < 0.59 ? 11 : 0;
          } else {
            x -= dir * stagger * (heavy ? 24 : 12);
            y -= bounce * (heavy ? 18 : 6);
            angle = -dir * (heavy ? 0.39 : 0.17) * stagger;
            frame = r < 0.29 ? 11 : ko || r < 0.72 ? 12 : r < 0.89 ? 4 : 0;
            if (heavy) {
              y += (high + 7) * (fall - recover);
              if (between(r, 0.38, 0.7)) x += tick % 2 ? 2 : -2;
              dust(g, { x, y: a.y }, part(r, 0.4, 0.73));
            }
          }
          if (stop) frame = 11;
          if (r < 0.3 && tick % 2 && !flash) alpha = 0.54;
        } else if (kind === "cry" && between(q, 0.49, 0.73)) {
          frame = 4;
          x += tick % 2 ? 2 : -2;
        }
      }
      if (cue?.kind === "damage" && cue.actor === seat && !calm && q < 0.6) {
        x += tick % 2 ? 3 : -3;
        frame = 11;
      }
      if (z > 0.01) sprite(g, sheet, frame, rear, x, y, z, angle, false, alpha);
      if (cue?.kind === "heal" && cue.actor === seat) burst(g, { x, y: y - centerY }, q);
    }
    if (e && !calm) {
      if (flash) shockLines(g, target, 0);
      effects(g, e, source, target, q, tick);
    }
    if (intro) {
      const height = 1 - ease(part(q, 0.12, 0.49));
      streaks(g, tick, 1, slide * 0.75);
      g.drawImage(arena, zone * 256, 696, 256, 80, 0, 192 - round(height * 126), 320, 126);
    }
    g.restore();
  };
}
