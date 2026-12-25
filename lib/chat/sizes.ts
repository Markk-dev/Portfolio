// Shared with the browser, so it stays apart from the word filter.
export const NAME_MAX = 10;
export const TEXT_MAX = 240;
/** How many characters there are for visitors: the people in lib/town/walkers.ts. */
export const FACES = 26;
/** This one is Mark himself, so nobody else is offered him. */
export const TAKEN = 24;
/** Everybody a visitor can choose from. Whoever already is Mark keeps him. */
export const offered = (mine?: number) => Array.from({ length: FACES }, (_, i) => i).filter((i) => i !== TAKEN || mine === TAKEN);
export const anyFace = () => { const n = Math.floor(Math.random() * (FACES - 1)); return n < TAKEN ? n : n + 1; };
