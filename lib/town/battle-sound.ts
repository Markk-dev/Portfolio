import type { BattleEvent } from "./battle";
import { HIT, motionFor, weightOf } from "./battle-motion";

// Short synthesized effects only. Create the audio context on a trainer's gesture.
export function openBattleSound() {
  const ctx = new AudioContext();
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  let bus: GainNode;
  function stop() {
    bus?.disconnect();
  }
  function play(e: BattleEvent, seconds: number, dex: number, height: number) {
    stop();
    if (ctx.state !== "running" || document.hidden) return;
    bus = ctx.createGain();
    bus.gain.value = 0.36;
    bus.connect(ctx.destination);
    const start = ctx.currentTime,
      hit = start + HIT * seconds;
    const kind = motionFor(e),
      weight = weightOf(e);
    const note = (at: number, len: number, from: number, to: number, gain: number, wave: OscillatorType | "noise") => {
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(gain, at + 0.014);
      env.gain.exponentialRampToValueAtTime(0.0001, at + len);
      env.connect(bus);
      const freq = (param: AudioParam) => {
        param.setValueAtTime(from, at);
        param.exponentialRampToValueAtTime(to, at + len);
      };
      if (wave === "noise") {
        const source = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter();
        source.buffer = noise;
        source.loop = true;
        filter.type = "bandpass";
        freq(filter.frequency);
        source.connect(filter).connect(env);
        source.start(at);
        source.stop(at + len);
      } else {
        const source = ctx.createOscillator();
        source.type = wave;
        freq(source.frequency);
        source.connect(env);
        source.start(at);
        source.stop(at + len);
      }
    };
    if (kind === "cry") {
      const pitch = 135 + (dex % 19) * 7 - 13 * Math.min(height, 5);
      note(start + 0.08, 0.6, 100, 890, 0.24, "noise");
      for (let i = 0; i < 8; i++) {
        const at = start + seconds * 0.22 + i * 0.107,
          f = pitch * (1 - i * 0.046) * (i % 2 ? 0.86 : 1);
        note(at, 0.24, f * 1.24, f * 0.64, 0.13, "sawtooth");
        note(at, 0.28, f * 0.59, f * 0.33, 0.22, "triangle");
        note(at, 0.22, 1900, 220, 0.26, "noise");
      }
    } else if (kind === "heal" || kind === "dance") {
      note(start + 0.2, 0.83, 210, 880, 0.12, "triangle");
      note(start + 0.26, 1, 800, 2300, 0.15, "noise");
    } else if (kind === "bolt") {
      for (let i = 0; i < 6; i++) note(hit - 0.32 + i * 0.079, 0.15, 3150, 260, 0.1, "sawtooth");
    } else if (kind === "flame" || kind === "jet") {
      for (let i = 0; i < 6; i++) note(hit - 0.52 + i * 0.12, 0.44, kind === "flame" ? 470 : 1550, 170, 0.6, "noise");
    } else {
      note(hit - 0.24, 0.28, 260, 3300, 0.35, "noise");
    }
    if (weight !== "none") {
      const heavy = weight === "heavy",
        gain = heavy ? 0.7 : weight === "light" ? 0.21 : 0.46;
      note(hit, 0.22, 3200, 140, gain, "noise");
      note(hit, heavy ? 0.75 : 0.23, heavy ? 141 : 225, heavy ? 38 : 69, gain, "sine");
      if (heavy) {
        note(hit + 0.08, 0.82, 580, 60, 0.63, "noise");
        note(hit + seconds * 0.24, 0.38, 145, 41, 0.42, "triangle");
      }
    }
  }
  return { play, stop, resume: () => ctx.resume(), close: () => ctx.close() };
}
