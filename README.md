# Mark Vincent Madrid, portfolio

Next.js 16, React 19, TypeScript and Tailwind CSS 4.

```
npm install
npm run dev      # http://localhost:3000
npm test         # chat filter, limits, daily reset and the town's rules
npm run build
```

## Where things are

| To change | Edit |
| --- | --- |
| Projects, jobs, stack, achievements, links | `lib/site.ts` |
| Home page order and intro text | `app/page.tsx` |
| Colours and type sizes | `app/globals.css` |
| Heading font | `--font-display` in `app/globals.css` |
| Snow amount, speed and pile height | `components/Snow.tsx` |
| Tour stops and wording, and how long it rests at each (it runs by itself) | `steps` and `REST` in `components/Tour.tsx` |
| How the page glides to a section | `components/Glide.tsx` |
| Theme change speed | `REVEAL` in `components/Theme.tsx` |
| Phone menu: what is in it | `components/Rail.tsx` |
| Phone menu: how fast the wave of dots opens it | `.menu` in `app/globals.css`, dots from `node scripts/menu-dither.mjs` |
| Footer: the 23 small scenes on its edge, played in random order | `lib/stage/scenes.ts` |
| Footer: how each Pokémon steps or flaps, and how tall it is | `lib/stage/gait.ts` |
| Footer: small things people hold or use | `lib/stage/props.ts` |
| Footer: how large everybody is there, and how they are drawn | `lib/stage/brush.ts`, `lib/stage/trim.ts` |
| Footer: the pause between two scenes | `PAUSE` in `components/Stage.tsx` |
| Cursors | `scripts/cursors.mjs`, then `node scripts/cursors.mjs` |
| Town: characters, monsters, odds, balls | `lib/town/cast.ts` |
| Town: map, grass, buildings | `lib/town/map.ts` |
| Town: what signs and people say | `lib/town/talk.ts` |
| Town: people out for a stroll, their names and what they say | `lib/town/walkers.ts` |
| Town: which drawing Mark, Lia, the Postman, Tess and the Barista use, and the two cats | `LOCALS` and `cats` in `lib/town/walkers.ts` |
| Town: how all of them look | `public/NPC`, then `node --experimental-strip-types scripts/walkers.mjs` |
| Town: what the cats do | `lib/town/cats.ts` |
| Town: houses the townsfolk go into (visitors can't) | `DOORS` in `lib/town/map.ts` |
| Town: where they stop to rest | `HANGOUTS` in `lib/town/map.ts`, and `NOOKS` for the cats |
| Town: when it gets dark | `lib/town/clock.ts` |
| Town: festivals, their dates and what people say | `lib/town/calendar.ts` |
| Town: what goes up for a festival, and the letters over the square | `lib/town/dress.ts` |
| Town: cliffs, mountain, paths and water, painted | `lib/town/ground.ts` |
| Town: trees, shrubs, tall grass, flowers and stones | `lib/town/flora.ts` |
| Town: the three snowmen at Christmas | `lib/town/snowmen.ts` |
| Town: Pokéballs hidden beside the tall grass, five a day | `HIDEOUTS` and `hiddenOn` in `lib/town/map.ts` |
| Town: homes | `lib/town/homes.ts` |
| Santa and his reindeer, flying behind the portrait and the footer at Christmas | `lib/santa.ts`, `components/Santa.tsx` |
| Portrait with or without the red curtain | `CURTAIN` in `app/page.tsx`, pictures from `scripts/portrait-alone.mjs` and `scripts/portrait.mjs` |
| Town: beach and camp pieces | `lib/town/scenery.ts` |
| Town: waves, river, footprints, how deep someone sinks in | `lib/town/shore.ts` |
| Town: branches, snowflakes and grass in front of the camera | `lib/town/lens.ts` |
| Town: the arrow where you tap, and Pokémon running off | `lib/town/marker.ts`, `lib/town/farewell.ts` |
| Town: animals, smoke, leaves, fireworks | `lib/town/life.ts` |
| Blocked words | `lib/chat/moderation.ts` |
| Chat limits per visitor | `lib/chat/limits.ts` |

A project's `id` is also its image name: `public/icons/<id>.png` (logo, run it through `scripts/logo.mjs` for the pixel dither) and `public/mockups/<id>.webp` (two devices, 900 by 875, seen from low and close like BrewCode's, with a transparent background; use a new file name for a new picture, because browsers keep the old one). Achievements work the same way in `public/gallery`, at any shape: photos are shown whole, so give each one its `size` in `lib/site.ts`. The portrait is `public/portrait.webp`, at five sizes so that the dither stays sharp on every screen. Make it again with `node scripts/portrait.mjs <person cutout.png> <curtain.png>`, then raise the version in `app/page.tsx`. The fine dots over photos and mockups are the `.dither` class, so the files themselves stay clean.

## Community chat

Set `REDIS_URL` in Vercel, using the same value as the old site. Each day's messages live under their own key, which Redis deletes at midnight in Manila. Development uses separate keys (`portfolio-dev:`), so tests never show up on the live site. Without `REDIS_URL` the chat runs in memory, which is only suitable for local work.

A visitor can send one message every 3 seconds, 10 a minute and 80 a day. Saying the same thing twice within a minute is refused. The whole chat takes 90 a minute. What someone writes also floats over their character in town for a few seconds, at most four at a time. If Redis stops answering, the chat says it is resting and the rest of the site carries on.

## My Town

The town follows the visitor's own calendar: Christmas (December 1 to 29), New Year, Valentine's Day, Easter, Pahiyas, Independence Day and Halloween. The snowmen leave at midnight after December 25 (`snowmenOn`), while the other decorations stay. From December 25 to January 2 a small firework goes up now and then after dark; the full show runs from midnight to dawn on January 1 (`fireworksAt`, both in `lib/town/calendar.ts`). To see another day while developing, add it to the address, for example `/?town=2027-02-14T20:00`.

A lobby everyone on the site shares. New visitors start in the back of a truck, give a name of up to 10 letters (`NAME_MAX` in `lib/chat/sizes.ts`), pick one of 25 characters (Mark's own is not offered) and get off in town.

- Each step in tall grass has a 3% chance of finding a monster (`FIND`). Before a visitor's first find it is 9% (`FIRST`).
- Luck grows with every step in tall grass since the last catch, and is full after 240 (`LUCKY`). More luck means rarer monsters.
- One ball, one try: common 35%, rare 42%, pseudo-legendary 50%, legendary 60% (`CATCH`). Rarer monsters are easier to catch once found.
- Ten Pokéballs per visitor and a full six-Pokémon party (`BALLS`, `TEAM`). Talking to Mark or Lia when out of Pokéballs restocks your bag to ten. Progress is kept in the visitor's browser under `mark.town.3`.

Day and night follow the clock of the visitor's own device, not the site's theme: the sun comes up between 5:00 and 6:00 and goes down between 17:30 and 18:30.

Each browser moves its own visitor and sends the last few tiles about four times a second while others are around, or every 2.5 seconds when alone. `app/api/town` checks every number, filters names, and allows 60 updates per visitor every 10 seconds. Up to 24 people see each other; anyone after that explores alone, and so does everyone if Redis stops answering. The town's key expires by itself after a minute.

### Art credits

The people of the town, both the ones visitors choose from and the townsfolk, and the two cats come from the sheets in `public/NPC`, supplied by Mark Vincent Madrid. `node --experimental-strip-types scripts/walkers.mjs` packs them into `walkers.png` and `cats.png` and brings everybody to about the same height and width. The Pokémon icons (`monsters.png`), Mystery Dungeon portraits (`monster-faces.png`), Emerald battle fronts (`emerald-fronts.png`) and multi-frame Emerald entry animations (`anim/*.png`) come from Mark's PKMN.NET Sprite Resource v4.0.0 pack, quantized into the town's five soft greys (`GREY` in `lib/town/ground.ts`) via `node scripts/town-sprites.mjs`, alongside a custom 10-frame pixel-art Pokéball animation sheet (`pokeball.png`). The houses, trees and objects in `tiles.png` were drawn for this site, and `lib/town/ground.ts` paints the grass, path and water in code. The townsfolk (`walkers.png`) and the two cats (`cats.png`) are made from the sheets in `public/NPC`, which were also supplied by Mark. Credits are in `public/town/CREDITS.txt`, linked from the corner of the town.

The thirty earlier characters are no longer used. Their sheets and the scripts that made them are kept in `archive/old-characters`, which is not part of the published site.

## Fonts and icons

- Geist Pixel Square and Geist Mono: SIL Open Font License 1.1 (`app/fonts/GEIST-LICENSE.txt`).
- Roobert: a commercial typeface by Displaay. Confirm that your licence covers web use before launch.
- Pixelarticons: MIT.
