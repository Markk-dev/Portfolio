const MANILA = 8 * 3_600_000; // the Philippines has no daylight saving time
const DAY = 86_400_000;

/** The chat's calendar day in Philippine time, as YYYY-MM-DD. */
export const chatDay = (now = Date.now()) => new Date(now + MANILA).toISOString().slice(0, 10);

/** The next midnight in Philippine time, in unix seconds. Every chat key expires then. */
export const nextMidnight = (now = Date.now()) => ((Math.floor((now + MANILA) / DAY) + 1) * DAY - MANILA) / 1000;
