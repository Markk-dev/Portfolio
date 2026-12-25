// Everybody in town: the people who stroll about (eight each day, others tomorrow), who are also the characters a visitor can be,
// the five locals, and the two cats.
// No imports, so the tests and scripts/walkers.mjs can read it too.
import type { Festival } from "./calendar";

/** "from" is their drawing in public/NPC. scripts/walkers.mjs puts them all on one sheet, in this order. Each entry of "says" is one conversation. */
export type Walker = { id: string; name: string; from: string; says: string[][] };
const walker = (name: string, from: string, ...says: string[][]): Walker => ({ id: `walk-${from}`, name, from, says });

export const walkers: readonly Walker[] = [
  walker("Migo", "blue-shirt", ["I take the long way home. The town is nicer that way."], ["The view behind the rails is the best one here. Take the stairs north."]),
  walker("Rufo", "red-hair", ["I came for the coffee and stayed for the projects."], ["The lab has an exam platform inside. I did not pass, but it was very smooth."]),
  walker("Pia", "red-hood", ["Have you seen the pond? The fish come close if you stand still."], ["I count the ducks every day. The number never matches."]),
  walker("Benji", "blond-overalls", ["The flowers by the lab are mine to water. Please walk around them."], ["Good soil here. Everything grows, even the side projects."]),
  walker("Ilya", "red-beret", ["I am sketching the town. It only needs five shades of grey."], ["The mountain is hard to draw. No two rocks are the same."]),
  walker("Kiko", "blue-hair", ["Hold Shift and you run. I learned that far too late."], ["Tap the ground and you walk there by yourself. Very relaxing."]),
  walker("Nina", "green-bandana", ["The grass by the river moves even without wind. Bring a Pokéball."], ["I rest here between two walks. Then I walk again."]),
  walker("Sam", "green-jacket", ["Whatever you write in the chat floats over your head. Choose wisely."], ["Other visitors walk here too. Say hello when you meet one."]),
  walker("Tomas", "brown-spikes", ["I test bridges for a living. This one is fine."], ["The waterfall is loud up close. I like it."]),
  walker("Gil", "blue-spikes", ["I am on a break. It has been a long break."], ["The studio records people from far away, and it sounds as if they were next door."]),
  walker("Luz", "green-cap", ["Something glints beside the tall grass. I left it there for you."], ["Every morning there are new things to find here."]),
  walker("Tonyo", "brown-helmet", ["The cave is closed for construction. I wear the helmet anyway."], ["Safety first. Features second."]),
  walker("Niko", "orange-visor", ["I jog to the beach and back. Mostly back."], ["The sea is shallow at first. Your Pokémon will like it."]),
  walker("Doc Ramon", "white-shirt", ["A short walk after every deploy. Doctor's orders."], ["Rest your eyes. Look at the sea for a minute."]),
  walker("Ren", "green-robe", ["I practise standing still. It is harder than it looks."], ["Quiet place, this. That is why I come."]),
  walker("Pido", "red-yellow-cap", ["I know a shortcut to the camp. It is the bridge."], ["Six Pokémon is the limit. I asked."]),
  walker("Amihan", "leaf-hat", ["The wind comes from the sea today. You can see it in the grass."], ["I gather leaves for tea. The barista pretends not to notice."]),
  walker("Jek", "red-cap", ["My record is three rare ones in a day. Nobody saw it, of course."], ["Keep looking in the same grass. Your luck goes up."]),
  walker("Oka", "red-headband", ["I carried a parcel for the postman once. Never again."], ["Strong legs, slow steps. That is the secret."]),
  walker("Andoy", "white-hat", ["The lights come on at half past five. It is my favourite minute of the day."], ["The town dresses up for the holidays. Come back and see."]),
  walker("Eli", "green-hair", ["I read every sign in town. There are fewer than you think."], ["The mailbox by the first house really works. Mark reads it."]),
  walker("Kaz", "green-band", ["My Pokémon walks faster than I do, so I left it at home."], ["It is a small town, but the walk is worth it."]),
  walker("Mika", "brown-pigtails", ["I run everywhere. Walking feels like waiting."], ["Race you to the fountain. I already won."]),
  walker("Dana", "blue-bandana", ["I fix boats, but nobody here has one yet."], ["The beach is the best place to think. Then I go back to work."]),
  // Mark. He is a local, so he does not stroll, and nobody can newly pick him in the chat
  walker("Mark", "lime-hair", ["Hello there."]),
  walker("Basti", "grey-hair", ["My hair grows faster than the tall grass."], ["One of the cats follows the sun. Look for it on a bench."]),
];
/** Mark's own place in the list above. */
export const MINE = 24;

/** What the five locals look like, by their id in cast.ts. Also drawings in public/NPC. */
export const LOCALS: Readonly<Record<string, string>> = { mark: "lime-hair", girl: "white-beanie", post: "cyclist", picnic: "green-beret", barista: "long-brown-hair" };

/** The cats. Only the first one has drawings of a nap, so it is the one that sleeps on benches. */
export const cats: readonly Walker[] = [
  { id: "cat-ginger", name: "Mango", from: "cat-ginger", says: [["Mango looks up at you and purrs."], ["Mango blinks slowly. That means yes."], ["Mango knows every warm bench in town."]] },
  { id: "cat-calico", name: "Mocha", from: "cat-calico", says: [["Mocha leans against your shoes."], ["Mocha looks away. Then back at you."], ["Mocha smells of coffee. The barista denies everything."]] },
];

/** Everybody on walkers.png, in this order. The cats come last and only have their portrait there. */
export const drawn: readonly string[] = [...new Set([...walkers.map((w) => w.from), ...Object.values(LOCALS)])];
/** How walkers.png is laid out, in pixels. Below the people are two rows of pictures of everyone: down to the waist, and only the head. */
export const SHEET = { across: 10, wide: 32, high: 40, feet: 36, bust: 26, head: 19, rows: Math.ceil(drawn.length / 10) } as const;
/** How many are out at the same time. */
export const OUT = 8;
/** Who is out on this day, counted in days, as places in the list above. "not" leaves out whoever a visitor looks like already. Everybody has their turn within four days. */
export const outOn = (day: number, not: (look: number) => boolean = () => false): number[] => Array.from({ length: walkers.length }, (_, i) => (((day * OUT + i) % walkers.length) + walkers.length) % walkers.length).filter((look) => look !== MINE && !not(look)).slice(0, OUT);

/** What they say first while the town is dressed up. */
export const HELLO: Record<Festival, string> = { newyear: "Happy New Year!", valentine: "Happy Valentine's Day!", easter: "Happy Easter!", pahiyas: "Happy Pahiyas!", independence: "Maligayang Araw ng Kalayaan!", halloween: "Happy Halloween!", christmas: "Merry Christmas!" };
