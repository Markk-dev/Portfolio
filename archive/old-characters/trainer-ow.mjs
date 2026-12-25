// Generates public/town/trainers-ow.png: 35 crisp 24x24 4-directional Pokémon Emerald chibi overworld sprites
// matching the exact 504x480 grid (7x5 characters, 3 walk frames x 4 directions: down, left, right, up)
// and 5-grey monochrome pixel grammar of the town.

const GREY = [
  [43, 43, 48],    // 0: #2b2b30 outline / deep dark
  [92, 92, 99],    // 1: #5c5c63 dark tone
  [140, 140, 147], // 2: #8c8c93 mid tone
  [182, 182, 188], // 3: #b6b6bc light tone
  [219, 219, 223], // 4: #dbdbdf highlight / skin
];

/**
 * Per-trainer chibi pixel traits matching TRAINER_FILES[0..34] (RSE Gen 3 Trainers).
 * Colors are palette indices 0..4 (0=ink, 1=dark, 2=mid, 3=light, 4=highlight).
 */
const TRAITS = [
  // Row 0: Brendan, Wally, Hiker, Swimmer, Sailor, Aroma Lady, Ninja Boy
  { hair: 0, hat: "beanie", hatC: 4, hatTrim: 1, face: "normal", top: "jacket", topC: 1, accent: 4, bottom: "pants", botC: 1, back: "pack", backC: 2 },
  { hair: 3, hairStyle: "fluffy", face: "normal", top: "shirt", topC: 4, accent: 2, bottom: "pants", botC: 1 },
  { hair: 1, hat: "explorer", hatC: 2, hatTrim: 0, face: "beard", beardC: 1, top: "vest", topC: 2, accent: 1, bottom: "pants", botC: 1, wide: true, back: "pack", backC: 3 },
  { hair: 2, hairStyle: "buzz", face: "goggles", top: "bare", topC: 4, accent: 3, bottom: "shorts", botC: 1 },
  { hair: 1, hat: "sailor", hatC: 4, hatTrim: 1, face: "normal", top: "sailor", topC: 4, accent: 1, bottom: "pants", botC: 3, wide: true },
  { hair: 1, hairStyle: "long", face: "normal", top: "blouse", topC: 2, accent: 3, bottom: "skirt", botC: 4 },
  { hair: 1, hat: "ninja", hatC: 1, hatTrim: 3, face: "mask", top: "tunic", topC: 1, accent: 3, bottom: "pants", botC: 0, back: "tails", backC: 3 },

  // Row 1: Guitarist, Hex Maniac, Triathlete M, Bird Keeper, Ruin Maniac, Wallace, Phoebe
  { hair: 2, hairStyle: "spiky", face: "shades", top: "vest", topC: 1, accent: 4, bottom: "pants", botC: 1 },
  { hair: 1, hairStyle: "long", hat: "witch", hatC: 1, hatTrim: 3, face: "normal", top: "cloak", topC: 2, accent: 4, bottom: "skirt", botC: 1 },
  { hair: 2, hairStyle: "swept", face: "shades", top: "sport", topC: 1, accent: 4, bottom: "shorts", botC: 2 },
  { hair: 1, hairStyle: "spiky", face: "normal", top: "vest", topC: 1, accent: 4, bottom: "pants", botC: 2 },
  { hair: 2, hat: "gogglecap", hatC: 2, hatTrim: 4, face: "normal", top: "vest", topC: 3, accent: 1, bottom: "shorts", botC: 2, back: "pack", backC: 2 },
  { hair: 3, hairStyle: "wavy", hat: "crest", hatC: 4, hatTrim: 1, face: "normal", top: "suit", topC: 4, accent: 1, bottom: "pants", botC: 1, back: "cape", backC: 1 },
  { hair: 1, hairStyle: "buns_flower", face: "normal", top: "crop", topC: 2, accent: 4, bottom: "skirt", botC: 1 },

  // Row 2: Black Belt, Breeder F, Expert M, Dragon Tamer, Psychic M, Spenser, Beauty
  { hair: 0, hairStyle: "spiky", hat: "headband", hatC: 4, hatTrim: 0, face: "normal", top: "gi", topC: 4, accent: 0, bottom: "pants", botC: 4, back: "tails", backC: 4 },
  { hair: 1, hairStyle: "ponytail", hat: "bandana", hatC: 2, hatTrim: 4, face: "normal", top: "apron", topC: 3, accent: 1, bottom: "pants", botC: 1 },
  { hair: 4, hairStyle: "elder", face: "mustache", beardC: 4, top: "kimono", topC: 4, accent: 2, bottom: "skirt", botC: 1 },
  { hair: 1, hairStyle: "spiky", face: "normal", top: "tunic", topC: 1, accent: 3, bottom: "pants", botC: 1, back: "cape", backC: 1 },
  { hair: 2, hairStyle: "fluffy", face: "normal", top: "tunic", topC: 1, accent: 3, bottom: "shorts", botC: 1 },
  { hair: 3, hairStyle: "bald", face: "longbeard", beardC: 4, top: "robe", topC: 3, accent: 1, bottom: "skirt", botC: 3 },
  { hair: 3, hairStyle: "bob", hat: "hairband", hatC: 1, hatTrim: 4, face: "normal", top: "blouse", topC: 1, accent: 3, bottom: "pants", botC: 2 },

  // Row 3: Ace Trainer M, Wattson, Ranger F, Gentleman, Youngster, Poké Fan F, Glacia
  { hair: 1, hairStyle: "spiky", face: "normal", top: "jacket", topC: 2, accent: 4, bottom: "pants", botC: 1 },
  { hair: 4, hairStyle: "tuft", face: "longbeard", beardC: 4, top: "shirt", topC: 1, accent: 4, bottom: "pants", botC: 3, wide: true },
  { hair: 1, hairStyle: "ponytail", hat: "cap", hatC: 2, hatTrim: 4, face: "normal", top: "jacket", topC: 2, accent: 4, bottom: "shorts", botC: 1 },
  { hair: 1, hat: "bowler", hatC: 1, hatTrim: 0, face: "mustache", beardC: 1, top: "suit", topC: 2, accent: 4, bottom: "pants", botC: 1 },
  { hair: 1, hat: "cap", hatC: 1, hatTrim: 4, face: "normal", top: "tee", topC: 4, accent: 2, bottom: "shorts", botC: 1 },
  { hair: 2, hairStyle: "wavy", face: "normal", top: "coat", topC: 2, accent: 4, bottom: "skirt", botC: 2 },
  { hair: 3, hairStyle: "updo", face: "normal", top: "stole", topC: 4, accent: 1, bottom: "skirt", botC: 1 },

  // Row 4: Kindler, Runner F, Mark (Steven), Lia (May), Postman (Camper), Tess (Picnicker), Barista (Juan)
  { hair: 1, hat: "bandana", hatC: 3, hatTrim: 1, face: "normal", top: "apron", topC: 2, accent: 1, bottom: "pants", botC: 1, back: "tails", backC: 3 },
  { hair: 1, hairStyle: "buns", face: "shades", top: "sport", topC: 2, accent: 4, bottom: "shorts", botC: 1 },
  { hair: 3, hairStyle: "steven", face: "normal", top: "suit", topC: 1, accent: 4, bottom: "pants", botC: 1 },
  { hair: 1, hairStyle: "may", hat: "may_bandana", hatC: 2, hatTrim: 4, face: "normal", top: "jacket", topC: 2, accent: 4, bottom: "shorts", botC: 1 },
  { hair: 1, hat: "cap", hatC: 2, hatTrim: 3, face: "normal", top: "scout", topC: 3, accent: 0, bottom: "shorts", botC: 1, back: "pack", backC: 2 },
  { hair: 1, hairStyle: "bob", hat: "sunhat", hatC: 2, hatTrim: 4, face: "normal", top: "scout", topC: 3, accent: 0, bottom: "skirt", botC: 1 },
  { hair: 1, hairStyle: "juan", face: "mustache", beardC: 1, top: "suit", topC: 2, accent: 4, bottom: "pants", botC: 1, back: "cape", backC: 1 },
];

/** Small 24x24 pixel canvas helper using palette index -1 (transparent) or 0..4. */
function makeGrid() {
  const g = new Int8Array(24 * 24).fill(-1);
  const set = (x, y, c) => {
    if (x >= 1 && x < 23 && y >= 1 && y < 23) g[y * 24 + x] = c;
  };
  const get = (x, y) => (x >= 0 && x < 24 && y >= 0 && y < 24 ? g[y * 24 + x] : -1);
  const rect = (x, y, w, h, c) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  const hline = (x, y, w, c) => rect(x, y, w, 1, c);
  const vline = (x, y, h, c) => rect(x, y, 1, h, c);
  return { g, set, get, rect, hline, vline };
}

/** Draws a single 24x24 frame for trainer `t`, direction `dir` (0=down, 1=left, 3=up), walk frame `f` (0=left, 1=stand, 2=right). */
function drawFrame(t, dir, f) {
  const p = makeGrid();
  const lift = f === 1 ? 0 : -1; // crisp 1px RPG walk bounce on stride frames (matching people.png)
  const skin = 4;
  const skinShade = 3;
  const hair = t.hair ?? 1;
  const hairHi = Math.min(4, hair + 1);
  const topC = t.topC ?? 2;
  const topDark = Math.max(1, topC - 1);
  const accent = t.accent ?? 4;
  const botC = t.botC ?? 1;
  const shoeC = botC === 0 ? 1 : 0;

  // ── 1. BACK ACCESSORIES BEHIND BODY (cape when facing down, backpack when facing left) ──
  if (dir === 0 && t.back === "cape") {
    p.rect(6, 13 + lift, 12, 6, t.backC);
    p.hline(6, 18 + lift, 12, Math.max(0, t.backC - 1));
  }
  if (dir === 1 && t.back === "pack") {
    p.rect(15, 13 + lift, 3, 5, t.backC);
    p.hline(15, 14 + lift, 3, Math.min(4, t.backC + 1));
    p.hline(15, 17 + lift, 3, Math.max(0, t.backC - 1));
  }
  if (dir === 1 && t.back === "cape") {
    const sway = f === 1 ? 0 : 1;
    p.rect(14, 13 + lift, 3 + sway, 6, t.backC);
    p.vline(16 + sway, 15 + lift, 4, Math.max(0, t.backC - 1));
  }

  // ── 2. LEGS & BOOTS (y = 18..20, outline sits cleanly on y = 21 matching people.png!) ──
  if (dir === 0 || dir === 3) {
    const isSkirt = t.bottom === "skirt";
    const isShorts = t.bottom === "shorts";
    if (f === 1) {
      // Standing evenly on both feet
      p.rect(8, 18, 3, 2, isShorts ? skinShade : botC);
      p.rect(13, 18, 3, 2, isShorts ? skinShade : botC);
      p.hline(8, 20, 3, shoeC);
      p.hline(13, 20, 3, shoeC);
    } else if (f === 0) {
      // Left foot steps down/forward, right foot lifts 1px
      p.rect(8, 18, 3, 2, isShorts ? skinShade : botC);
      p.hline(8, 20, 3, shoeC);
      p.rect(13, 18, 3, 1, isShorts ? skinShade : botC);
      p.hline(13, 19, 3, shoeC);
    } else {
      // Right foot steps down/forward, left foot lifts 1px
      p.rect(8, 18, 3, 1, isShorts ? skinShade : botC);
      p.hline(8, 19, 3, shoeC);
      p.rect(13, 18, 3, 2, isShorts ? skinShade : botC);
      p.hline(13, 20, 3, shoeC);
    }
    if (isShorts) {
      p.rect(8, 17 + lift, 8, 2, botC);
    } else if (isSkirt) {
      p.rect(7, 16 + lift, 10, 3, botC);
      p.hline(7, 18 + lift, 10, Math.max(0, botC - 1));
      if (t.top === "cloak" || t.top === "stole") p.hline(8, 17 + lift, 8, accent);
    }
  } else {
    // Side view (facing LEFT, dir === 1; RIGHT is mirrored later)
    const isSkirt = t.bottom === "skirt";
    const isShorts = t.bottom === "shorts";
    const legC = isShorts ? skinShade : botC;
    if (f === 1) {
      p.rect(10, 18, 4, 2, legC);
      p.hline(9, 20, 5, shoeC);
    } else if (f === 0) {
      // Wide stride A
      p.rect(8, 18, 3, 2, legC);
      p.hline(8, 20, 3, shoeC);
      p.rect(13, 18, 3, 2, Math.max(0, legC - 1));
      p.hline(13, 20, 3, shoeC);
    } else {
      // Opposite stride B
      p.rect(9, 18, 3, 2, Math.max(0, legC - 1));
      p.hline(9, 20, 3, shoeC);
      p.rect(12, 18, 3, 2, legC);
      p.hline(12, 20, 3, shoeC);
    }
    if (isShorts) p.rect(9, 17 + lift, 6, 2, botC);
    else if (isSkirt) {
      p.rect(8, 16 + lift, 8, 3, botC);
      p.hline(8, 18 + lift, 8, Math.max(0, botC - 1));
    }
  }

  // ── 3. TORSO & ARMS (y = 12..17 + lift) ──
  if (dir === 0 || dir === 3) {
    const w = t.wide ? 10 : 8;
    const tx = t.wide ? 7 : 8;
    p.rect(tx, 13 + lift, w, 5, topC);
    p.hline(tx, 17 + lift, w, topDark);

    // Distinct outfit details (front view vs back view)
    if (dir === 0) {
      if (t.top === "jacket" || t.top === "vest" || t.top === "coat") {
        p.rect(11, 13 + lift, 2, 5, accent);
        p.set(10, 13 + lift, 0);
        p.set(13, 13 + lift, 0);
      } else if (t.top === "suit") {
        p.rect(11, 13 + lift, 2, 3, accent);
        p.vline(11, 14 + lift, 3, 0);
        p.set(12, 13 + lift, accent);
      } else if (t.top === "sailor") {
        p.rect(8, 13 + lift, 8, 2, accent);
        p.rect(11, 14 + lift, 2, 2, 0);
      } else if (t.top === "gi") {
        p.set(11, 13 + lift, 0);
        p.set(12, 14 + lift, 0);
        p.hline(tx, 16 + lift, w, 0); // black belt!
      } else if (t.top === "scout") {
        p.hline(9, 13 + lift, 6, accent); // neckerchief
        p.rect(11, 14 + lift, 2, 1, accent);
      } else if (t.top === "apron") {
        p.rect(9, 14 + lift, 6, 4, topC);
        p.hline(8, 13 + lift, 8, accent);
      } else if (t.top === "sport") {
        p.hline(tx, 14 + lift, w, accent);
      } else if (t.top === "crop") {
        p.hline(tx, 16 + lift, w, skin);
      } else if (t.top === "bare") {
        p.hline(tx, 15 + lift, w, skinShade);
      } else if (t.top === "stole") {
        p.rect(7, 13 + lift, 10, 2, topC);
        p.rect(8, 15 + lift, 8, 3, accent);
      } else if (t.top === "kimono" || t.top === "robe") {
        p.hline(tx, 16 + lift, w, accent);
        p.set(11, 13 + lift, accent);
        p.set(12, 14 + lift, accent);
      } else if (t.top === "tunic") {
        p.rect(11, 13 + lift, 2, 4, accent);
        p.hline(tx, 16 + lift, w, accent);
      } else if (t.top === "shirt" || t.top === "tee") {
        p.vline(11, 14 + lift, 3, accent);
      }
    } else {
      // Back view details
      if (t.top === "sailor") p.rect(8, 13 + lift, 8, 2, accent);
      if (t.top === "gi") p.hline(tx, 16 + lift, w, 0);
      if (t.top === "stole") p.rect(7, 13 + lift, 10, 2, topC);
    }

    // Arms (swing smoothly with walk frames!)
    const lArmY = 13 + lift + (f === 0 ? 1 : 0);
    const rArmY = 13 + lift + (f === 2 ? 1 : 0);
    const sleeveC = t.top === "bare" || t.top === "crop" || t.top === "sport" ? skin : topC;
    const lx = t.wide ? 5 : 6;
    const rx = t.wide ? 17 : 16;
    p.rect(lx, lArmY, 2, 3, sleeveC);
    p.set(lx + 1, lArmY + 3, skin);
    p.rect(rx, rArmY, 2, 3, sleeveC);
    p.set(rx, rArmY + 3, skin);
    // Crisp 1px inner arm-to-torso line matching people.png!
    p.vline(tx, 15 + lift, 3, 0);
    p.vline(tx + w - 1, 15 + lift, 3, 0);
    // Crisp dark leg gap between boots on front/back view
    if (t.bottom !== "skirt") {
      p.vline(11, 19, 2, 0);
      p.vline(12, 19, 2, 0);
    }

    // Back-view backpack / cape / scarf tails drawn OVER torso!
    if (dir === 3) {
      if (t.back === "pack") {
        p.rect(8, 13 + lift, 8, 5, t.backC);
        p.hline(8, 14 + lift, 8, Math.min(4, t.backC + 1));
        p.hline(8, 17 + lift, 8, Math.max(0, t.backC - 1));
        p.vline(8, 13 + lift, 5, 0);
        p.vline(15, 13 + lift, 5, 0);
      } else if (t.back === "cape") {
        p.rect(7, 13 + lift, 10, 7, t.backC);
        p.hline(7, 19 + lift, 10, Math.max(0, t.backC - 1));
        p.vline(9, 14 + lift, 5, Math.min(4, t.backC + 1));
        p.vline(14, 14 + lift, 5, Math.min(4, t.backC + 1));
      }
    }
  } else {
    // Side torso (facing left)
    const tx = t.wide ? 8 : 9;
    const tw = t.wide ? 7 : 6;
    p.rect(tx, 13 + lift, tw, 5, topC);
    p.hline(tx, 17 + lift, tw, topDark);
    if (t.top === "gi") p.hline(tx, 16 + lift, tw, 0);
    if (t.top === "sailor") p.rect(tx, 13 + lift, tw, 2, accent);
    if (t.top === "jacket" || t.top === "suit" || t.top === "vest") p.vline(tx, 13 + lift, 5, accent);
    if (t.top === "stole") p.rect(tx - 1, 13 + lift, tw + 1, 2, topC);
    if (t.top === "crop") p.hline(tx, 16 + lift, tw, skin);

    // Swinging side arm with crisp separation pixel
    const ax = f === 0 ? 9 : f === 2 ? 13 : 11;
    const sleeveC = t.top === "bare" || t.top === "crop" || t.top === "sport" ? skin : topDark;
    p.rect(ax, 14 + lift, 2, 3, sleeveC);
    p.set(ax, 17 + lift, skin);
    p.vline(ax + 2, 14 + lift, 3, 0);
  }

  // ── 4. HEAD & FACE (crisp iconic 10x8 chibi GBA head, y = 5..12 + lift) ──
  const hy = 5 + lift;
  if (dir === 0) {
    // Base head shape + crisp dark chin/neck separator (matching people.png!)
    p.rect(7, hy, 10, 8, hair);
    p.rect(7, hy + 3, 10, 4, skin);
    p.hline(8, hy + 6, 8, skinShade);
    p.hline(7, hy + 7, 10, 0); // crisp dark chin/collar divider!

    // Crisp 2px dark RPG eyes (or shades/goggles/mask!)
    if (t.face === "shades") {
      p.rect(7, hy + 4, 4, 2, 0);
      p.rect(13, hy + 4, 4, 2, 0);
      p.hline(11, hy + 4, 2, 0);
      p.set(8, hy + 4, 4);
      p.set(14, hy + 4, 4);
    } else if (t.face === "goggles") {
      p.rect(7, hy + 3, 4, 2, 0);
      p.rect(13, hy + 3, 4, 2, 0);
      p.hline(11, hy + 3, 2, 0);
      p.set(8, hy + 3, 4);
      p.set(14, hy + 3, 4);
      p.set(9, hy + 5, 0);
      p.set(14, hy + 5, 0);
    } else if (t.face === "mask") {
      // Ninja mask covers nose/mouth cleanly
      p.rect(7, hy + 5, 10, 2, t.hatC);
      p.vline(9, hy + 3, 2, 0);
      p.vline(14, hy + 3, 2, 0);
    } else {
      p.vline(9, hy + 4, 2, 0);
      p.vline(14, hy + 4, 2, 0);
    }

    // Beards & Mustaches (with subtle outline so white beards read crisply against pale shirts!)
    if (t.face === "beard") {
      p.rect(7, hy + 6, 10, 2, t.beardC);
      p.hline(8, hy + 7, 8, 0);
    } else if (t.face === "mustache") {
      p.hline(9, hy + 6, 6, t.beardC === 4 ? 2 : t.beardC);
    } else if (t.face === "longbeard") {
      p.rect(7, hy + 6, 10, 2, t.beardC);
      p.rect(8, hy + 8, 8, 2, t.beardC);
      p.hline(9, hy + 6, 6, Math.max(1, t.beardC - 1));
      p.hline(8, hy + 10, 8, 0); // crisp bottom beard border!
    }

    // Hairstyles (front view)
    drawHairFront(p, t, hy, hair, hairHi);
    // Hats & Headgear (front view)
    drawHatFront(p, t, hy);
  } else if (dir === 1) {
    // Side head (facing left) + crisp dark jaw/neck divider!
    p.rect(7, hy, 10, 8, hair);
    p.rect(7, hy + 3, 5, 4, skin);
    p.hline(7, hy + 6, 5, skinShade);
    p.hline(7, hy + 7, 10, 0); // crisp dark jaw/neck line!

    if (t.face === "shades") {
      p.rect(7, hy + 4, 4, 2, 0);
      p.set(8, hy + 4, 4);
    } else if (t.face === "goggles") {
      p.rect(7, hy + 3, 4, 2, 0);
      p.set(8, hy + 3, 4);
      p.set(9, hy + 5, 0);
    } else if (t.face === "mask") {
      p.rect(7, hy + 5, 6, 2, t.hatC);
      p.vline(9, hy + 3, 2, 0);
    } else {
      p.vline(9, hy + 4, 2, 0);
    }

    if (t.face === "beard") p.rect(7, hy + 6, 5, 2, t.beardC);
    else if (t.face === "mustache") p.hline(7, hy + 6, 3, t.beardC === 4 ? 2 : t.beardC);
    else if (t.face === "longbeard") {
      p.rect(6, hy + 6, 5, 3, t.beardC);
      p.hline(6, hy + 9, 5, 0);
    }

    drawHairSide(p, t, hy, hair, hairHi);
    drawHatSide(p, t, hy);
  } else {
    // Back head (dir === 3, facing UP) + crisp collar separator
    p.rect(7, hy, 10, 8, hair);
    p.hline(8, hy + 1, 8, hairHi);
    p.hline(7, hy + 7, 10, 0);
    drawHairBack(p, t, hy, hair, hairHi);
    drawHatBack(p, t, hy);
  }

  // ── 5. AUTO-OUTLINE: crisp 1px #2b2b30 exterior silhouette outline! ──
  const out = new Int8Array(p.g);
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24; x++) {
      if (p.get(x, y) !== -1) continue;
      if (p.get(x - 1, y) !== -1 || p.get(x + 1, y) !== -1 || p.get(x, y - 1) !== -1 || p.get(x, y + 1) !== -1) {
        out[y * 24 + x] = 0;
      }
    }
  }
  return out;
}

function drawHairFront(p, t, hy, hair, hi) {
  const s = t.hairStyle;
  p.hline(8, hy, 8, hi);
  if (s === "spiky") {
    p.set(7, hy - 1, hair); p.set(10, hy - 1, hair); p.set(13, hy - 1, hair); p.set(16, hy - 1, hair);
    p.set(9, hy + 3, hair); p.set(13, hy + 3, hair);
  } else if (s === "fluffy") {
    p.rect(6, hy, 12, 3, hair);
    p.set(9, hy - 1, hi); p.set(14, hy - 1, hair);
    p.set(8, hy + 3, hair); p.set(11, hy + 3, hair); p.set(15, hy + 3, hair);
  } else if (s === "steven") {
    // Iconic sleek silver side-swept bangs across forehead!
    p.rect(6, hy, 12, 3, hair);
    p.hline(8, hy, 7, hi);
    p.rect(10, hy + 3, 6, 1, hair);
    p.rect(12, hy + 4, 5, 1, hair);
    p.vline(6, hy + 2, 4, hair);
    p.vline(17, hy + 2, 4, hair);
  } else if (s === "may") {
    // Friendly dark side bangs framing cheeks without crowding the eyes
    p.vline(6, hy + 3, 5, hair);
    p.vline(17, hy + 3, 5, hair);
    p.set(7, hy + 3, hair); p.set(16, hy + 3, hair);
    p.set(11, hy + 3, hair);
  } else if (s === "juan") {
    // Slicked hair with aristocratic pale front curl
    p.hline(8, hy - 1, 8, hair);
    p.rect(10, hy + 1, 4, 2, 4);
  } else if (s === "long") {
    p.rect(6, hy + 1, 2, 9, hair);
    p.rect(16, hy + 1, 2, 9, hair);
    p.set(7, hy + 3, hair); p.set(16, hy + 3, hair);
  } else if (s === "wavy") {
    p.rect(6, hy + 1, 2, 7, hair);
    p.rect(16, hy + 1, 2, 7, hair);
    p.set(5, hy + 6, hair); p.set(18, hy + 6, hair);
  } else if (s === "bob") {
    p.rect(6, hy + 2, 2, 6, hair);
    p.rect(16, hy + 2, 2, 6, hair);
  } else if (s === "buns" || s === "buns_flower") {
    p.rect(5, hy - 1, 3, 3, hair);
    p.rect(16, hy - 1, 3, 3, hair);
    if (s === "buns_flower") {
      p.rect(6, hy - 1, 2, 2, 4);
      p.rect(16, hy - 1, 2, 2, 4);
    }
  } else if (s === "updo") {
    p.rect(9, hy - 2, 6, 2, hair);
    p.hline(10, hy - 2, 4, hi);
    p.vline(6, hy + 2, 5, hair); p.vline(17, hy + 2, 5, hair);
  } else if (s === "elder") {
    p.rect(6, hy + 1, 2, 6, 3);
    p.rect(16, hy + 1, 2, 6, 3);
    p.hline(7, hy + 1, 10, 3);
  } else if (s === "bald") {
    p.rect(7, hy, 10, 3, 4);
    p.hline(9, hy + 1, 6, 3);
    p.set(7, hy + 2, hair); p.set(16, hy + 2, hair);
  } else if (s === "tuft") {
    // Wattson's pointed white top tuft + bald shiny forehead
    p.rect(7, hy, 10, 3, 4);
    p.hline(8, hy + 1, 8, 3);
    p.rect(11, hy - 2, 2, 2, 4);
    p.set(11, hy - 3, 3);
    p.set(7, hy + 2, 3); p.set(16, hy + 2, 3);
  } else if (s === "buzz") {
    p.rect(7, hy + 1, 10, 2, hair);
  }
}

function drawHairSide(p, t, hy, hair, hi) {
  const s = t.hairStyle;
  p.hline(9, hy, 7, hi);
  if (s === "spiky") {
    p.set(8, hy - 1, hair); p.set(11, hy - 1, hair); p.set(14, hy - 1, hair);
  } else if (s === "fluffy" || s === "steven") {
    p.set(6, hy + 2, hair); p.set(7, hy + 3, hair);
    p.set(10, hy - 1, hi);
    p.rect(14, hy + 2, 3, 6, hair);
  } else if (s === "long" || s === "wavy") {
    p.rect(12, hy + 2, 5, 10, hair);
    if (s === "wavy") p.rect(16, hy + 6, 2, 4, hair);
  } else if (s === "bob" || s === "elder" || s === "may") {
    p.rect(12, hy + 2, 5, 6, hair);
  } else if (s === "ponytail") {
    p.rect(16, hy + 3, 2, 5, hair);
    p.set(18, hy + 6, hair);
  } else if (s === "buns" || s === "buns_flower") {
    p.rect(14, hy - 1, 3, 3, hair);
    if (s === "buns_flower") p.rect(15, hy - 1, 2, 2, 4);
  } else if (s === "updo") {
    p.rect(11, hy - 2, 5, 2, hair);
  } else if (s === "bald") {
    p.rect(7, hy, 10, 3, 4);
    p.rect(13, hy + 3, 4, 4, 4);
  } else if (s === "tuft") {
    p.rect(7, hy, 10, 3, 4);
    p.rect(11, hy - 2, 2, 2, 4);
    p.rect(13, hy + 3, 4, 4, 4);
  } else if (s === "juan") {
    p.rect(7, hy + 1, 3, 2, 4);
  }
}

function drawHairBack(p, t, hy, hair, hi) {
  const s = t.hairStyle;
  if (s === "spiky") {
    p.set(7, hy - 1, hair); p.set(10, hy - 1, hair); p.set(13, hy - 1, hair); p.set(16, hy - 1, hair);
  } else if (s === "fluffy" || s === "steven") {
    p.rect(6, hy, 12, 7, hair);
    p.hline(8, hy + 1, 8, hi);
  } else if (s === "long") {
    p.rect(6, hy + 1, 12, 12, hair);
    p.hline(8, hy + 2, 8, hi);
  } else if (s === "wavy") {
    p.rect(6, hy + 1, 12, 10, hair);
    p.set(5, hy + 6, hair); p.set(18, hy + 6, hair);
  } else if (s === "bob" || s === "elder" || s === "may") {
    p.rect(6, hy + 2, 12, 7, hair);
  } else if (s === "ponytail") {
    p.rect(10, hy + 4, 4, 6, hair);
  } else if (s === "buns" || s === "buns_flower") {
    p.rect(5, hy - 1, 3, 3, hair);
    p.rect(16, hy - 1, 3, 3, hair);
    if (s === "buns_flower") { p.set(6, hy, 4); p.set(17, hy, 4); }
  } else if (s === "updo") {
    p.rect(9, hy - 2, 6, 3, hair);
  } else if (s === "bald" || s === "tuft") {
    p.rect(7, hy, 10, 6, 4);
    if (s === "tuft") p.rect(11, hy - 2, 2, 2, 4);
  }
  if (t.back === "tails") {
    p.rect(10, hy + 3, 2, 5, t.backC);
    p.rect(13, hy + 4, 2, 4, t.backC);
  }
}

function drawHatFront(p, t, hy) {
  const h = t.hat, c = t.hatC ?? 2, tr = t.hatTrim ?? 4;
  if (!h) return;
  if (h === "beanie") {
    // Brendan's iconic white knit beanie + dark headband stripe!
    p.rect(7, hy - 2, 10, 4, c);
    p.hline(8, hy - 2, 8, 4);
    p.hline(7, hy + 1, 10, tr);
    p.hline(10, hy + 1, 4, 0);
    p.set(8, hy + 2, 0); p.set(15, hy + 2, 0);
  } else if (h === "may_bandana") {
    // May's iconic Hoenn bandana with twin bow knots on top!
    p.rect(7, hy - 1, 10, 4, c);
    p.hline(7, hy + 1, 10, tr);
    p.rect(6, hy - 3, 3, 2, c);
    p.rect(15, hy - 3, 3, 2, c);
    p.set(7, hy - 2, tr); p.set(16, hy - 2, tr);
  } else if (h === "cap") {
    p.rect(7, hy - 2, 10, 4, c);
    p.hline(10, hy - 1, 4, tr);
    p.hline(6, hy + 2, 12, Math.max(0, c - 1));
  } else if (h === "explorer" || h === "sunhat") {
    p.rect(8, hy - 2, 8, 3, c);
    p.hline(8, hy + 1, 8, tr);
    p.hline(5, hy + 2, 14, c);
    if (h === "explorer") p.vline(15, hy - 3, 2, 4); // feather!
  } else if (h === "sailor") {
    p.rect(8, hy - 2, 8, 3, c);
    p.hline(7, hy + 1, 10, tr);
  } else if (h === "witch") {
    // Hex Maniac's iconic pointed witch hat!
    p.rect(11, hy - 4, 2, 1, c);
    p.rect(10, hy - 3, 4, 1, c);
    p.rect(9, hy - 2, 6, 2, c);
    p.hline(8, hy, 8, tr);
    p.hline(5, hy + 1, 14, c);
  } else if (h === "bowler") {
    p.rect(8, hy - 3, 8, 4, c);
    p.hline(8, hy, 8, tr);
    p.hline(6, hy + 1, 12, c);
  } else if (h === "headband" || h === "hairband") {
    p.hline(7, hy + 1, 10, c);
  } else if (h === "bandana") {
    p.rect(7, hy - 1, 10, 3, c);
    p.hline(8, hy, 8, tr);
    p.set(6, hy, c); p.set(17, hy, c);
  } else if (h === "gogglecap") {
    p.rect(7, hy - 1, 10, 3, c);
    p.rect(8, hy, 3, 2, tr); p.rect(13, hy, 3, 2, tr);
    p.set(9, hy, 0); p.set(14, hy, 0);
  } else if (h === "ninja") {
    p.rect(7, hy - 1, 10, 4, c);
    p.hline(7, hy + 1, 10, tr);
  } else if (h === "crest") {
    p.hline(8, hy - 1, 8, c);
    p.rect(10, hy - 2, 4, 2, c);
    p.set(11, hy - 1, tr);
  }
}

function drawHatSide(p, t, hy) {
  const h = t.hat, c = t.hatC ?? 2, tr = t.hatTrim ?? 4;
  if (!h) return;
  if (h === "beanie") {
    p.rect(7, hy - 2, 10, 4, c);
    p.hline(6, hy + 1, 11, tr);
    p.set(7, hy + 2, 0);
  } else if (h === "may_bandana") {
    p.rect(7, hy - 1, 10, 4, c);
    p.hline(7, hy + 1, 10, tr);
    p.rect(10, hy - 3, 4, 2, c);
    p.set(11, hy - 2, tr);
  } else if (h === "cap") {
    p.rect(7, hy - 2, 10, 4, c);
    p.hline(5, hy + 2, 8, Math.max(0, c - 1)); // visor projecting left!
  } else if (h === "explorer" || h === "sunhat") {
    p.rect(8, hy - 2, 8, 3, c);
    p.hline(8, hy + 1, 8, tr);
    p.hline(5, hy + 2, 14, c);
    if (h === "explorer") p.vline(14, hy - 3, 2, 4);
  } else if (h === "sailor") {
    p.rect(8, hy - 2, 8, 3, c);
    p.hline(7, hy + 1, 10, tr);
  } else if (h === "witch") {
    p.rect(11, hy - 4, 2, 1, c);
    p.rect(10, hy - 3, 4, 1, c);
    p.rect(9, hy - 2, 6, 2, c);
    p.hline(8, hy, 8, tr);
    p.hline(5, hy + 1, 14, c);
  } else if (h === "bowler") {
    p.rect(8, hy - 3, 8, 4, c);
    p.hline(8, hy, 8, tr);
    p.hline(6, hy + 1, 12, c);
  } else if (h === "headband" || h === "hairband") {
    p.hline(7, hy + 1, 10, c);
    if (h === "headband") { p.set(17, hy + 2, c); p.set(18, hy + 3, c); }
  } else if (h === "bandana") {
    p.rect(7, hy - 1, 10, 3, c);
    p.set(17, hy + 1, c); p.set(18, hy + 2, c);
  } else if (h === "gogglecap") {
    p.rect(7, hy - 1, 10, 3, c);
    p.rect(7, hy, 3, 2, tr); p.set(8, hy, 0);
  } else if (h === "ninja") {
    p.rect(7, hy - 1, 10, 4, c);
    p.hline(7, hy + 1, 10, tr);
    p.set(17, hy + 2, tr); p.set(18, hy + 3, tr);
  } else if (h === "crest") {
    p.rect(9, hy - 2, 5, 2, c);
  }
}

function drawHatBack(p, t, hy) {
  const h = t.hat, c = t.hatC ?? 2, tr = t.hatTrim ?? 4;
  if (!h) return;
  if (h === "beanie") {
    p.rect(7, hy - 2, 10, 5, c);
    p.hline(7, hy + 1, 10, tr);
  } else if (h === "may_bandana") {
    p.rect(7, hy - 1, 10, 4, c);
    p.hline(7, hy + 1, 10, tr);
    p.rect(6, hy - 3, 3, 2, c);
    p.rect(15, hy - 3, 3, 2, c);
  } else if (h === "cap") {
    p.rect(7, hy - 2, 10, 4, c);
    p.hline(7, hy + 2, 10, Math.max(0, c - 1));
  } else if (h === "explorer" || h === "sunhat") {
    p.rect(8, hy - 2, 8, 3, c);
    p.hline(8, hy + 1, 8, tr);
    p.hline(5, hy + 2, 14, c);
  } else if (h === "sailor") {
    p.rect(8, hy - 2, 8, 3, c);
    p.hline(7, hy + 1, 10, tr);
  } else if (h === "witch") {
    p.rect(11, hy - 4, 2, 1, c);
    p.rect(10, hy - 3, 4, 1, c);
    p.rect(9, hy - 2, 6, 2, c);
    p.hline(8, hy, 8, tr);
    p.hline(5, hy + 1, 14, c);
  } else if (h === "bowler") {
    p.rect(8, hy - 3, 8, 4, c);
    p.hline(8, hy, 8, tr);
    p.hline(6, hy + 1, 12, c);
  } else if (h === "headband" || h === "hairband") {
    p.hline(7, hy + 1, 10, c);
  } else if (h === "bandana" || h === "gogglecap") {
    p.rect(7, hy - 1, 10, 3, c);
  } else if (h === "ninja") {
    p.rect(7, hy - 1, 10, 8, c);
    p.hline(7, hy + 1, 10, tr);
  } else if (h === "crest") {
    p.rect(9, hy - 2, 6, 2, c);
  }
}

/** Builds the raw RGBA buffer for public/town/trainers-ow.png (504x480: 7x5 trainers, 3 frames x 4 dirs of 24x24). */
export function renderOverworldTrainersSheet() {
  const CELL = 24, COLS = 7, ROWS = 5, FRAMES = 3, DIRS = 4;
  const W = COLS * FRAMES * CELL; // 504
  const H = ROWS * DIRS * CELL;   // 480
  const buf = Buffer.alloc(W * H * 4);

  for (let i = 0; i < TRAITS.length; i++) {
    const t = TRAITS[i];
    const col = i % COLS, row = Math.floor(i / COLS);
    for (let dir = 0; dir < DIRS; dir++) {
      for (let f = 0; f < FRAMES; f++) {
        // dir 2 (right) is the exact crisp horizontal mirror of dir 1 (left)!
        const grid = drawFrame(t, dir === 2 ? 1 : dir, f);
        const mirror = dir === 2;
        const ox = (col * FRAMES + f) * CELL;
        const oy = (row * DIRS + dir) * CELL;
        for (let y = 0; y < CELL; y++) {
          for (let x = 0; x < CELL; x++) {
            const c = grid[y * CELL + (mirror ? CELL - 1 - x : x)];
            if (c < 0) continue;
            const di = ((oy + y) * W + (ox + x)) * 4;
            buf[di] = GREY[c][0];
            buf[di + 1] = GREY[c][1];
            buf[di + 2] = GREY[c][2];
            buf[di + 3] = 255;
          }
        }
      }
    }
  }
  return { buf, width: W, height: H };
}
