import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";

import { NAME_MAX, TEXT_MAX } from "./sizes.ts";

export type Verdict = { ok: true; value: string } | { ok: false; reason: string };

const english = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

// Filipino and extra English terms the English filter does not know. Matched as whole words, so
// "computation", "putahe", "gagawin" and "boba" stay fine. To block another word, add it here.
const WORDS = `
puta putang putangina putanginamo tangina tanginamo tangna pota potangina potaena puchangina kingina
pokpok gago gaga gagong gagu kagaguhan tanga tangang katangahan bobo bobong kabobohan bubu inutil ulol ulul ulolo
tarantado tarantada katarantaduhan punyeta punyemas leche letse lintik kupal hindot hinayupak
kantot kantutan kinantot iyot iyotan jakol jakolan salsal tite titi etits burat bayag puke puki pekpek pepek tamod chupa tsupa bilat
yawa yawaa pisti piste pesteng buang bogo boang pakshet pakyu pakyo fuckyu engot gunggong ungas ogag shunga
negro negra nigga nigger niggas nognog baluga intsik beho kafir
chink chinks gook gooks spic spics kike kikes coon wetback beaner raghead towelhead sandnigger zipperhead
faggot fag tranny dyke shemale retard retarded retards whore slut slutty cunt twat wanker
nazi hitler heil kkk rape rapist kys
`.trim().split(/\s+/);

const PHRASES = [
  /\bputang ?ina\b/, /\btang ?ina\b/, /\bking ?ina\b/, /\bhayop ka\b/, /\banimal ka\b/, /\bdemonyo ka\b/, /\bmamatay ka\b/, /\bpatayin kita\b/,
  /\bkil+ (yourself|urself)\b/, /\bkil+ you\b/, /\bgo die\b/, /\bwhite power\b/, /\bgo back to (your|ur) country\b/, /\bang (pangit|panget) mo\b/,
];

// Never part of an ordinary word, so these are caught even when glued to one, as in "everyonegago".
const GLUED = /(putangina|tangina|kingina|tarantad|punyeta|hindot|kantutan|pokpok|pakyu)|gago$/;

const LOOKALIKE: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g", "@": "a", $: "s", "!": "i", "|": "i", "+": "t", "€": "e" };
const squeeze = (s: string) => s.replace(/(.)\1+/g, "$1");
const BLOCKED = new Set(WORDS.map(squeeze));

/** Lowercase, no accents, look-alike characters turned back into letters. */
function plain(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .toLowerCase()
    .replace(/[01345789@$!|+€]/g, (c) => LOOKALIKE[c] ?? c);
}

export function isAbusive(input: string): boolean {
  if (english.hasMatch(input)) return true;
  // both readings: "g@go!" ends in punctuation, "k!ngina" hides a letter behind it
  for (const source of [input, input.replace(/[!|+]+(?=\s|$)/g, " ")]) {
    const words = plain(source).split(/[^a-z]+/).filter(Boolean);
    if (words.some((w) => BLOCKED.has(squeeze(w)) || GLUED.test(squeeze(w)))) return true;
    // "g a g o" and "p.u.t.a": join runs of single letters back into a word
    const joined = words.map((w) => (w.length === 1 ? w : ` ${w} `)).join("");
    if (joined.split(/\s+/).some((w) => BLOCKED.has(squeeze(w)))) return true;
    const sentence = words.map(squeeze).join(" ");
    if (PHRASES.some((p) => p.test(sentence) || p.test(words.join(" ")))) return true;
  }
  return false;
}

const LINK = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|ph|io|app|dev|xyz|ru|cn|info|link|site|shop|top|gg|ly|me|co)\b)/i;
const LONG_NUMBER = /(?:\d[\s().-]?){9,}/;
const RESERVED = /^(admin|administrator|moderator|mod|system|owner|mark ?vincent ?madrid)$/i;

const tidy = (raw: unknown) =>
  typeof raw === "string" ? raw.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, " ").replace(/\s+/g, " ").trim() : "";

export function checkName(raw: unknown): Verdict {
  const value = tidy(raw);
  if (!value) return { ok: false, reason: "Please enter a name." };
  if (value.length > NAME_MAX) return { ok: false, reason: `Names can be up to ${NAME_MAX} characters.` };
  if (RESERVED.test(value)) return { ok: false, reason: "That name is reserved. Please choose another." };
  if (isAbusive(value) || LINK.test(value)) return { ok: false, reason: "That name can't be used here. Please choose another." };
  return { ok: true, value };
}

export function checkText(raw: unknown): Verdict {
  const value = tidy(raw);
  if (!value) return { ok: false, reason: "Please write a message." };
  if (value.length > TEXT_MAX) return { ok: false, reason: `Messages can be up to ${TEXT_MAX} characters.` };
  if (LINK.test(value)) return { ok: false, reason: "Links are not allowed in this chat." };
  if (LONG_NUMBER.test(value)) return { ok: false, reason: "Please leave out phone and account numbers. This chat is public." };
  if (isAbusive(value)) return { ok: false, reason: "That message has language we keep out of this chat. Please rephrase it." };
  return { ok: true, value };
}
