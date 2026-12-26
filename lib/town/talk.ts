import { jobs, projects, site } from "../site";
import { BALLS, TEAM, monsters, type Monster } from "./cast";
import { LOCALS, cats, drawn, walkers } from "./walkers";

/** What signs, doors and townsfolk say. Each string is one page. A link shows on the last page, and "look" is the portrait of who is speaking. */
export type Talk = { who: string; look?: number; pages: string[]; link?: { href: string; label: string } };
/** Who they are talking to, and how often they have talked before. */
export type Guest = { name: string; team: number[]; balls: number; seen: number };

const line = (id: string) => projects.find((p) => p.id === id)?.line ?? "";
const work = { href: "/projects", label: "all projects" };
/** Something new each visit, then around again. */
const turn = (g: Guest, ...sets: string[][]) => sets[g.seen % sets.length];
const local = (id: string) => drawn.indexOf(LOCALS[id]);
const pet = (g: Guest) => monsters[g.team[g.team.length - 1]]?.name;

/** Charming Pokémon Emerald / Yellow style partner lines when talking to or petting a Pokémon in your party. */
export function partnerLine(m: Monster, mood = 0): string {
  const pool = m.flies
    ? [
        `${m.name} flaps its wings excitedly and loops around you!`,
        `${m.name} hovers close and lets out a cheerful cry!`,
        `${m.name} glides in the breeze, keeping watch over the town.`,
      ]
    : m.rarity === 3
      ? [
          `${m.name} radiates a calm, legendary aura beside you!`,
          `${m.name} glances up at the sky, then nods warmly at you.`,
          `${m.name} stands proudly at your side. Everyone is staring!`,
        ]
      : [
          `${m.name} hops happily around your shoes!`,
          `${m.name} perks up and looks eager to explore more tall grass!`,
          `${m.name} nuzzles closer with a bright, energetic cry!`,
        ];
  return pool[((mood % pool.length) + pool.length) % pool.length];
}

export const talks: Record<string, (g: Guest) => Talk> = {
  town: () => ({ who: "Town sign", pages: ["MY TOWN. Population: five locals, one developer, two cats, whoever is out for a walk, and you.", "Please keep your Pokémon off the flowers."] }),
  shore: () => ({ who: "Beach", pages: ["MY TOWN BEACH. Walk through the waves to meet Water Pokémon.", "Two Water Pokémon unlock Surf. Kyogre may appear offshore when your luck is full."] }),
  north: (g) => ({ who: "Cave", pages: turn(g, ["It’s too dark in there. Going farther would be dangerous."], ["Something blinks back from the darkness. Better stay outside."]) }),
  lookout: () => ({ who: "Lookout", pages: ["MY TOWN LOOKOUT. The whole town is down there, and the sea behind it.", "On a clear day you can see the whole beach."] }),
  truck: (g) => ({ who: "Moving truck", pages: turn(g, ["It smells like cardboard and a new Hoenn adventure."], ["One box says: KEYBOARDS. DO NOT SHAKE. You can hear them clicking."]) }),
  home: (g) => ({ who: "Mark's house", pages: turn(g, ["You hear typing inside. It stops. Then it gets faster."], ["The lights are still on. They are always on."]), link: { href: "/experience", label: "experience" } }),
  mail: () => ({ who: "Mailbox", pages: ["There is room for one more letter. Yours, maybe?"], link: { href: `mailto:${site.email}`, label: "write to Mark" } }),
  lab: () => ({ who: "Project lab", pages: ["A stack of exam papers hums quietly on the desk.", `Easecan. ${line("easecan")}`, `Temet. ${line("temet")}`], link: work }),
  studio: () => ({ who: "CastTalk studio", pages: ["The red light is on. Somebody is recording.", `CastTalk. ${line("casttalk")}`], link: work }),
  cafe: () => ({ who: "BrewCode café", pages: ["It smells like coffee and working payments.", `BrewCode. ${line("brewcode")}`], link: work }),
  mark: (g) => ({
    who: "Mark", look: local("mark"),
    pages: g.seen === 0
      ? [`You made it, ${g.name}! I'm Mark. Welcome to my town.`, `I'm an Admin Assistant at ${jobs[0].place.replace(", Inc.", "")}, and the sole developer for our cluster.`, "My projects are in the lab, down on the left. And wild Pokémon are rustling in the tall grass…"]
      : g.balls === 0
        ? [`Out of Pokéballs, ${g.name}? Here — take a fresh pack of ${BALLS} from the lab!`, "Good luck filling all six party slots!"]
      : g.team.length === TEAM ? [`A full team of ${TEAM} Pokémon already? You are a better Trainer than I am, ${g.name}, and I built the place.`]
      : pet(g) ? turn(g, [`${pet(g)} looks right at home beside you. Tap your Pokémon anytime to say hello!`, `You can carry up to ${TEAM} Pokémon in your party, if you are lucky.`], ["If you ever need a website, you know where I live."])
      : turn(g, ["No Pokémon yet? Try the tall grass above the lab. It was moving a minute ago."], ["Take the stairs north when you have a minute. The view up there has layers."], ["Take your time. Good things load slowly."]),
  }),
  girl: (g) => ({
    who: "Lia", look: local("girl"),
    pages: g.balls === 0
      ? [`Zero Pokéballs left? Don't worry — I brought spares! Take ${BALLS} fresh Pokéballs!`, "Now get back out there and catch something rare!"]
      : turn(g, [`I counted. You have ${g.balls} ${g.balls === 1 ? "Pokéball" : "Pokéballs"} left. Make ${g.balls === 1 ? "it" : "them"} count!`], ["The rare ones hide well, but they stay in the ball more easily. Funny, right?"], ["Somebody keeps dropping Pokéballs beside the tall grass. Look for something that glints. There are new ones every day."], ["With two Flying Pokémon and full luck, look for Rayquaza in the northwest grass.", "Jirachi favors the northeast grass. Bring three legendary Pokémon and full luck."]),
  }),
  post: (g) => ({ who: "Postman", look: local("post"), pages: turn(g, ["Two parcels, nine letters and one bug report.", "Nobody is ever happy about the bug report."], ["Mark answers every email. I should know, I carry them."]) }),
  picnic: (g) => ({ who: "Tess", look: local("picnic"), pages: turn(g, ["I came here for a picnic. A Wingull flew off with my sandwich."], ["Looking for Water Pokémon? Wade into the shallow shore south of the café!", "The longer you search grass or shore, the luckier you get."]) }),
  barista: (g) => ({ who: "Barista", look: local("barista"), pages: turn(g, ["One kapeng barako, coming up. Careful, it is stronger than it looks."], ["Flying Pokémon glide right beside you. The rest trot behind, one by one."], [pet(g) ? `Is ${pet(g)} with you? The first Pokéblock is on the house.` : "Bring a Pokémon next time. Their first Pokéblock is free."]) }),
};
for (const [look, w] of walkers.entries()) talks[w.id] = (g) => ({ who: w.name, look, pages: turn(g, ...w.says) });
for (const [i, c] of cats.entries()) talks[c.id] = (g) => ({ who: c.name, look: drawn.length + i, pages: turn(g, ...c.says) });
