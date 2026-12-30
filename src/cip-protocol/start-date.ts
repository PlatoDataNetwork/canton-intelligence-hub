import { RESET_DAY } from "@/research/cip-math";

/** Start of the run on screen. Changes by itself when the index restarts. */
export const restarted = (now = Date.now()) => now >= Date.parse(RESET_DAY);
export const startedOn = (now = Date.now()) => (restarted(now) ? "1 Jan 2027" : "19 Nov 2026");
export const startedOnLong = (now = Date.now()) => (restarted(now) ? "1 January 2027, restarted" : "19 November 2026");
