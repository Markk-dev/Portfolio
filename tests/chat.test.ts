import assert from "node:assert/strict";
import { test } from "node:test";
import { chatDay, nextMidnight } from "../lib/chat/day.ts";
import { MemoryLimiter, isRepeat } from "../lib/chat/limits.ts";
import { checkName, checkText, isAbusive } from "../lib/chat/moderation.ts";

test("blocks insults, slurs and disguised spellings", () => {
  for (const bad of ["gago ka", "GAGO", "g@go!", "g a g o", "g.a.g.o", "gaaagoooo", "putang ina mo", "p u t a n g i n a", "tangina", "t4ng1na", "k!ngina", "ang bobo mo", "b0b0", "tarantado", "ulol", "fuck you", "f u c k", "fuuuck", "sh1t", "nigger", "n1gg3r", "negro", "faggot", "chink", "retard", "kill yourself", "kys", "hayop ka", "pûta", "pu\u200bta", "everyonegago ka", "hellotangina", "heyputanginamo", "supertarantado"])
    assert.equal(isAbusive(bad), true, `should block: ${bad}`);
});

test("leaves ordinary English, Tagalog and names alone", () => {
  for (const good of ["Merry Christmas!", "Hello, great computation work", "Paki check po ng site", "Ang ganda ng portfolio mo!", "gagawin ko bukas", "masarap ang putahe", "boba tea tayo", "Tito Boy", "class assignment for the bass", "I live in Scunthorpe", "Ang galing!", "Magandang gabi po", "spice up the design", "I passed 3 of 5 tests", "good job, see you soon", "Lucena City", "tangan ko ang libro", "Hi Mark, love the snow", "a b c d", "Pasko na!!!", "document the analysis", "Can I see 2 more?", "lumbago", "Santiago", "Chicago", "umaagos ang tubig", "bagong taon", "snigger bar", "Nigeria", "tanging ina ng tahanan"])
    assert.equal(isAbusive(good), false, `should allow: ${good}`);
});

test("checks names and messages", () => {
  assert.deepEqual(checkName("  Ana   Reyes "), { ok: true, value: "Ana Reyes" });
  assert.equal(checkName("Maria Cruz").ok, true); assert.equal(checkName("Maria Cruzo").ok, false); // ten letters at most
  for (const bad of ["", "x".repeat(11), "admin", "Mark Vincent Madrid", "gago", 42, null]) assert.equal(checkName(bad).ok, false);
  assert.equal(checkText("nice work").ok, true);
  for (const bad of ["  ", "y".repeat(241), "visit spam.com now", "https://x.y", "text me 0917 123 4567", undefined]) assert.equal(checkText(bad).ok, false);
});

test("the same words twice in a row are refused for a minute", () => {
  const said = [{ by: "a", text: "Hello there!", at: 1000 }, { by: "b", text: "hi", at: 2000 }];
  assert.equal(isRepeat(said, "a", "hello  THERE", 5000), true); assert.equal(isRepeat(said, "a", "hello again", 5000), false);
  assert.equal(isRepeat(said, "b", "Hello there!", 5000), false); assert.equal(isRepeat(said, "a", "Hello there!", 62_000), false); assert.equal(isRepeat(said, "c", "hi", 5000), false);
  assert.equal(isRepeat([{ by: "a", text: "???", at: 0 }], "a", "!!!", 10), false); assert.equal(isRepeat([{ by: "a", text: "😀", at: 0 }], "a", "😀", 10), true);
});

test("the day turns over at midnight in the Philippines", () => {
  const before = Date.parse("2026-12-25T15:59:59Z"), after = Date.parse("2026-12-25T16:00:00Z");
  assert.equal(chatDay(before), "2026-12-25");
  assert.equal(chatDay(after), "2026-12-26");
  assert.equal(nextMidnight(before) * 1000, after);
  assert.equal(nextMidnight(after) * 1000, after + 86_400_000);
});

test("the limiter refuses extra hits, then resets, and stays bounded", () => {
  const l = new MemoryLimiter(10), rule = { limit: 2, windowMs: 1000 };
  assert.equal(l.hit("a", rule, 0), 0);
  assert.equal(l.hit("a", rule, 1), 0);
  assert.equal(l.hit("a", rule, 400), 600);
  assert.equal(l.hit("b", rule, 400), 0);
  assert.equal(l.hit("a", rule, 1000), 0);
  for (let i = 0; i < 100; i++) l.hit(`k${i}`, rule, 1100);
  assert.ok((l as unknown as { slots: Map<string, unknown> }).slots.size <= 10);
});
