"use client";

import { useEffect, useRef, useState } from "react";
import type { Battle, BattleChoice, BattleMember, BattleSide, Seat } from "@/lib/town/battle";
import { loadArena } from "@/lib/town/battle-scene";
import { cueDuration, frameRate, HIT, pendingEvents, type Cue } from "@/lib/town/battle-motion";
import { openBattleSound } from "@/lib/town/battle-sound";
import { monsters } from "@/lib/town/cast";
import { TownBox } from "./TownBox";
import styles from "./BattlePanel.module.css";

type Props = {
  battle: Battle;
  meId: string;
  busy: boolean;
  error: string;
  onChoice: (choice: BattleChoice) => void;
  onLeave: () => void;
};
type Frame = { board: Battle; cue: Cue | null; text: string; started: number; duration: number };

function useArena(latest: Battle, mine: Seat) {
  // Pin the revision being animated. An immediate forced switch must wait for the KO.
  const [battle, setBattle] = useState(latest);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false);
  const [frame, setFrame] = useState<Frame>({ board: battle, cue: null, text: "", started: 0, duration: 1 });
  const [played, setPlayed] = useState(-1);
  useEffect(() => {
    if (played === battle.revision && latest.revision > played) setBattle(latest);
  }, [played, latest, battle.revision]);
  const current = useRef(frame),
    previous = useRef(battle);
  const skip = useRef<() => void>(() => {});
  const first = useRef(battle);
  const audio = useRef<ReturnType<typeof openBattleSound> | null>(null);
  const [muted, setMuted] = useState(false);
  const silence = useRef(false);
  function unlock() {
    try {
      audio.current ??= openBattleSound();
      void audio.current.resume().catch(() => {});
    } catch {
      /* Audio is optional on older browsers. */
    }
  }
  function toggleSound() {
    if (muted) unlock();
    else audio.current?.stop();
    silence.current = !muted;
    setMuted(!muted);
  }
  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );
  const other = mine === "a" ? "b" : "a";
  useEffect(() => {
    let stopped = false,
      id = 0,
      last = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    loadArena(canvas.current!, first.current, mine)
      .then((draw) => {
        if (stopped) return;
        setReady(true);
        const paint = (now: number) => {
          if (stopped) return;
          id = requestAnimationFrame(paint);
          const f = current.current;
          const fps = frameRate(f.cue);
          const tick = Math.floor(((now - f.started) * fps) / 1000);
          const stamp = f.started + (calm ? 0 : (tick * 1000) / fps);
          if (document.hidden || stamp === last) return;
          last = stamp;
          const q = Math.min(1, Math.max(0, (stamp - f.started) / f.duration));
          draw(f.board, f.cue, calm ? 0.78 : q, calm ? 0 : stamp, calm);
        };
        id = requestAnimationFrame(paint);
      })
      .catch(() => {
        if (!stopped) {
          setFailed(true);
          setReady(true);
        }
      });
    return () => {
      stopped = true;
      cancelAnimationFrame(id);
    };
  }, [mine]);

  // A poll may repeat the same decision many times. Play only newly resolved revisions.
  useEffect(() => {
    if (!ready) return;
    let timer = 0;
    const start = battle.revision === 0;
    const queue = pendingEvents(previous.current.revision, battle);
    if (start)
      queue.unshift(
        { kind: "intro", text: battle[other].name + " wants to battle!" },
        { kind: "entry", text: "Go, " + monsters[battle[mine].team[0].species].name + "!" },
      );
    const board = structuredClone(previous.current);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    skip.current = () => {
      clearTimeout(timer);
      queue.length = 0;
      audio.current?.stop();
      advance();
    };
    let text = "";
    const advance = () => {
      const cue = queue.shift();
      if (!cue) {
        previous.current = battle;
        current.current = { board: battle, cue: null, text, duration: 1, started: performance.now() };
        setFrame(current.current);
        setPlayed(battle.revision);
        return;
      }
      const duration = calm ? 460 : cueDuration(cue);
      if ("actor" in cue) {
        const side = board[cue.actor];
        if (cue.kind === "switch") side.active = cue.slot;
        if (cue.hp !== undefined) side.team[cue.slot].hp = cue.hp;
      }
      if (cue.text) text = cue.text;
      if (cue.kind === "move") {
        const attacker = monsters[board[cue.actor].team[cue.slot].species];
        if (!silence.current && !calm) audio.current?.play(cue, duration / 1000, attacker.dex, attacker.height);
        const impact = queue[0];
        if (impact?.kind === "damage" && impact.hp !== undefined && !impact.text) {
          queue.shift();
          const hp = impact.hp;
          timer = window.setTimeout(() => {
            board[impact.actor].team[impact.slot].hp = hp;
            if (cue.effectiveness === 2) text = "Super effective!";
            if (cue.effectiveness === 0.5) text = "Not very effective…";
            if (cue.critical) text += " Critical hit!";
            current.current = { ...current.current, text };
            setFrame(current.current);
            timer = window.setTimeout(advance, duration * (1 - HIT));
          }, duration * HIT);
        } else timer = window.setTimeout(advance, duration);
      } else timer = window.setTimeout(advance, duration);
      current.current = { board, text, cue, duration, started: performance.now() };
      setFrame(current.current);
    };
    advance();
    return () => {
      clearTimeout(timer);
      audio.current?.stop();
    };
  }, [ready, battle, mine, other]);
  return {
    canvas,
    frame,
    playing: played !== latest.revision,
    ready,
    failed,
    skip: () => skip.current(),
    muted,
    toggleSound,
    unlock,
  };
}

function Party({ side }: { side: BattleSide }) {
  return (
    <span className={styles.party} aria-label={side.team.filter((m) => m.hp).length + " Pokémon remaining"}>
      {Array.from({ length: 6 }, (_, i) => (
        <i key={i} data-ball={side.team[i]?.hp ? "ready" : side.team[i] ? "out" : "empty"} />
      ))}
    </span>
  );
}
function Health({ mon }: { mon: BattleMember }) {
  const percent = (mon.hp / mon.maxHp) * 100;
  return (
    <div className={styles.health}>
      <span>HP</span>
      <div
        role="meter"
        aria-label={monsters[mon.species].name + " HP"}
        aria-valuemin={0}
        aria-valuemax={mon.maxHp}
        aria-valuenow={mon.hp}
      >
        <i style={{ width: percent + "%" }} data-low={percent <= 20} />
      </div>
    </div>
  );
}
function Plate({ side, player, intro }: { side: BattleSide; player: boolean; intro: boolean }) {
  const mon = side.team[side.active];
  return (
    <div className={player ? styles.near : styles.far}>
      <div className={"pixel-box " + styles.plate}>
        <div className={styles.name}>
          <strong>{intro ? side.name : monsters[mon.species].name}</strong>
          <small>{intro ? "TRAINER" : "Lv." + mon.level}</small>
        </div>
        {intro ? (
          <Party side={side} />
        ) : (
          <>
            <Health mon={mon} />
            <div className={styles.numbers}>
              {mon.status && <b>{mon.status.toUpperCase()}</b>}
              {player ? (
                <span>
                  {mon.hp} / {mon.maxHp}
                </span>
              ) : (
                <Party side={side} />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function BattlePanel({ battle, meId, busy, error, onChoice, onLeave }: Props) {
  const mine = battle.a.id === meId ? "a" : "b",
    other = mine === "a" ? "b" : "a";
  const { canvas, frame, playing, ready, failed, skip, muted, toggleSound, unlock } = useArena(battle, mine);
  const self = battle[mine],
    foe = battle[other],
    mon = self.team[self.active];
  const [menu, setMenu] = useState<"moves" | "party" | "leave">("moves");
  const dialog = useRef<HTMLDivElement>(null);
  const intro = frame.cue?.kind === "intro",
    waiting = Boolean(self.choice) || self.need === "wait";
  const forced = self.need === "switch",
    switching = forced || menu === "party";
  useEffect(() => {
    dialog.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    setMenu("moves");
  }, [battle.revision]);
  const send = (choice: BattleChoice) => {
    if (!busy && !playing && !waiting) {
      if (!muted) unlock();
      onChoice(choice);
    }
  };
  const result = battle.winner === "draw" ? "It’s a draw!" : battle.winner === meId ? "You won!" : foe.name + " won!";
  const prompt = !ready
    ? "Entering the arena…"
    : playing
      ? frame.text
      : battle.winner
        ? result
        : waiting
          ? "Waiting for " + foe.name + "…"
          : switching
            ? "Choose your next Pokémon."
            : "What will " + monsters[mon.species].name + " do?";
  return (
    <div
      className={styles.overlay}
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-label="Trainer battle"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (playing) return;
          setMenu(menu === "moves" && !battle.winner ? "leave" : "moves");
        }
        if (e.key.startsWith("Arrow")) {
          const buttons = [...dialog.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          const cols = dialog.current!.querySelector<HTMLDivElement>("[data-grid]")?.clientWidth ?? 0;
          const across = switching && cols >= 480 ? 3 : 2;
          const delta = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" ? -across : across;
          buttons[(index + delta + buttons.length) % buttons.length]?.focus();
          e.preventDefault();
        }
      }}
    >
      <div className={styles.game}>
        <div className={styles.header}>
          <span>
            {self.name} <em>vs</em> {foe.name}
          </span>
          <span>Turn {playing ? frame.board.turn : battle.turn}</span>
          <button type="button" aria-label={muted ? "Unmute battle" : "Mute battle"} onClick={toggleSound}>
            {muted ? "muted" : "sound"}
          </button>
          {battle.winner && !playing ? (
            <button onClick={onLeave} disabled={busy || playing}>
              done
            </button>
          ) : (
            <button disabled={playing} onClick={() => setMenu("leave")}>
              forfeit
            </button>
          )}
        </div>
        <div className={styles.stage}>
          <canvas width={320} height={192} ref={canvas} aria-hidden />
          {failed && <p role="alert">Battle artwork unavailable.</p>}
          {ready && (
            <>
              <Plate player={false} side={frame.board[other]} intro={intro} />
              <Plate player side={frame.board[mine]} intro={intro} />
            </>
          )}
        </div>
        <TownBox label="Battle commands" inline={styles.console} compact>
          <div className={styles.comment}>
            <span className="pixel" role="status">
              {menu === "leave" ? "Forfeit this battle?" : prompt}
            </span>
            {menu !== "leave" && !playing && !battle.winner && !waiting && !forced && (
              <button disabled={self.trapped || busy} onClick={() => setMenu(switching ? "moves" : "party")}>
                {switching ? "← fight" : self.trapped ? "trapped" : "switch ⇄"}
              </button>
            )}
          </div>
          <div data-grid="" data-party={switching && !waiting && !playing && menu !== "leave"} className={styles.controls}>
            {menu === "leave" ? (
              <>
                <button onClick={() => setMenu("moves")}>keep battling</button>
                <button disabled={busy} onClick={onLeave}>
                  forfeit
                </button>
              </>
            ) : playing ? (
              <div className={styles.idle}>
                <span
                  className={styles.portrait}
                  style={portraitStyle(frame.board[mine].team[frame.board[mine].active].species)}
                />
                <span>
                  {intro ? "Trainer battle" : monsters[frame.board[mine].team[frame.board[mine].active].species].name}
                </span>
                <button onClick={skip}>{intro ? "skip intro →" : "skip →"}</button>
              </div>
            ) : battle.winner ? (
              <div className={styles.idle}>
                <span>{frame.text}</span>
                <button onClick={onLeave} disabled={busy}>
                  back to town →
                </button>
              </div>
            ) : waiting ? (
              <div className={styles.idle}>
                <span className={styles.portrait} style={portraitStyle(mon.species)} />
                <span>{self.choice ? "Choice locked" : "Choosing a replacement"}</span>
              </div>
            ) : switching ? (
              self.team.map((p, i) => (
                <button
                  key={i}
                  disabled={busy || !p.hp || i === self.active}
                  onClick={() => send({ kind: "switch", slot: i })}
                >
                  <span className={styles.portrait} style={portraitStyle(p.species)} />
                  <span className={styles.stats}>
                    <span className="pixel">{monsters[p.species].name}</span>
                    {p.hp ? <Health mon={p} /> : <small>Fainted</small>}
                    {i === self.active && p.hp > 0 && <small>In battle</small>}
                  </span>
                </button>
              ))
            ) : (
              self.moves.map((m, i) => (
                <button
                  key={m.name}
                  disabled={busy || m.disabled}
                  onClick={() => send({ kind: "move", slot: i })}
                  title={m.category + (m.power ? " · Power " + m.power : "")}
                >
                  <span className="pixel">{m.name}</span>
                  <small>
                    <b>{m.type}</b> PP {m.pp}/{m.maxpp}
                  </small>
                </button>
              ))
            )}
          </div>
          <div className={styles.footer}>
            <span>{frame.board[mine].team[frame.board[mine].active].ability}</span>
            <Party side={frame.board[mine]} />
          </div>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </TownBox>
      </div>
    </div>
  );
}

function portraitStyle(species: number) {
  return { backgroundPosition: ((species % 7) * 100) / 6 + "% " + Math.floor(species / 7) * 20 + "%" };
}
