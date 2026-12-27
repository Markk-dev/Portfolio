import { useState } from "react";
import { monsters, TEAM } from "@/lib/town/cast";
import type { Gift } from "@/lib/town/gifts";
import type { Player } from "@/lib/town/wire";
import { EmeraldAnimSprite, Face } from "./Sprite";
import { TownBox } from "./TownBox";

type Visitor = Pick<Player, "name" | "id" | "t" | "face">;
const action = "pixel h-9 px-2.5 text-[13px] text-soft hover:bg-ink hover:text-bg disabled:opacity-50";
const focus = (button: HTMLButtonElement | null) => {
  if (
    button &&
    document.activeElement?.tagName !== "INPUT" &&
    !button.closest('[role="group"]')?.contains(document.activeElement)
  ) {
    button.focus({ preventScroll: true });
  }
};

export function TownGift({
  gift,
  you,
  species,
  level,
  visitors,
  posting,
  remaining,
  error,
  back,
  give,
  reply,
}: {
  gift?: Gift | null;
  you?: string;
  species: number;
  level: number;
  visitors: Visitor[];
  posting: boolean;
  remaining: number;
  error: string;
  back: () => void;
  give: (id: string) => void;
  reply: (action: "takeGift" | "cancelGift" | "declineGift") => void;
}) {
  const [target, setTarget] = useState<Visitor | null>(null);
  const recipient = visitors.find((p) => p.id === target?.id);
  const incoming = gift && gift.to === you;
  const mon = monsters[species];
  const prompt = gift?.accepted
    ? "Saving the transfer…"
    : incoming
      ? gift.sender + " wants to give you " + mon.name + "!"
      : gift
        ? "Waiting for " + gift.recipient + "…"
        : target
          ? "Give " + mon.name + " to " + target.name + "?"
          : "Who should get " + mon.name + "?";
  return (
    <div className="absolute inset-0 z-20 bg-bg/25">
      <TownBox label="Give Pokémon">
        <div className="flex items-center gap-3">
          <span className="pixel-box grid size-12 shrink-0 place-items-center bg-raise">
            <EmeraldAnimSprite dex={mon.dex} size={46} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="pixel text-[14px] leading-5 text-ink">{prompt}</p>
            <p className="mt-0.5 font-mono text-[11px] text-mute">
              {mon.name} · Lv.{level}
              {gift && !gift.accepted && <span className="float-right">{remaining}s</span>}
            </p>
          </div>
        </div>
        {!gift && !target && (
          <div className="mt-2 max-h-[min(36cqh,210px)] overflow-y-auto overscroll-contain border-y border-line">
            {visitors.length === 0 && <p className="py-3 text-[13px] text-mute">No other trainers in town yet.</p>}
            {visitors.map((p) => (
              <button
                type="button"
                data-choice
                key={p.id}
                disabled={p.t.length >= TEAM || posting}
                className="flex min-h-11 w-full items-center gap-3 px-1.5 text-ink enabled:hover:bg-lift disabled:opacity-50"
                onClick={() => setTarget(p)}
              >
                <Face n={p.face} size={30} />
                <span className="pixel text-[14px]">{p.name}</span>
                <span className="ml-auto font-mono text-[11px] text-mute">
                  {p.t.length >= TEAM ? "party full" : p.t.length + "/" + TEAM + " →"}
                </span>
              </button>
            ))}
          </div>
        )}
        {target && !gift && (
          <div className="mt-2 flex items-center gap-2 text-[13px] text-soft">
            <Face n={target.face} size={26} />
            <span>
              {!recipient
                ? target.name + " left town."
                : recipient.t.length >= TEAM
                  ? "Their party is full."
                  : "Leaves your party only if they accept."}
            </span>
          </div>
        )}
        {error && (
          <p role="status" className="mt-1 text-[12px] text-soft">
            {error}
          </p>
        )}
        <div className="mt-1 flex justify-end gap-1">
          {!gift ? (
            <>
              <button
                key={target?.id ?? "list"}
                type="button"
                data-choice
                ref={focus}
                disabled={posting}
                className={action}
                onClick={() => (target ? setTarget(null) : back())}
              >
                back
              </button>
              {target && (
                <button
                  type="button"
                  data-choice
                  disabled={posting || !recipient || recipient.t.length >= TEAM}
                  className={action}
                  onClick={() => give(target.id)}
                >
                  give →
                </button>
              )}
            </>
          ) : (
            !gift.accepted && (
              <>
                <button
                  type="button"
                  data-choice
                  ref={focus}
                  disabled={posting}
                  className={action}
                  onClick={() => reply(incoming ? "declineGift" : "cancelGift")}
                >
                  {incoming ? "decline" : "cancel"}
                </button>
                {incoming && (
                  <button type="button" data-choice disabled={posting} className={action} onClick={() => reply("takeGift")}>
                    accept →
                  </button>
                )}
              </>
            )
          )}
        </div>
      </TownBox>
    </div>
  );
}
