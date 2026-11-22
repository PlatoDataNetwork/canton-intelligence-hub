import data from "./programs.json";
import { PRICED_ASSETS } from "@/research/cip-basket";

export type Program = {
  id: string; company: string; title: string; status: string; featured: boolean;
  category: string; difficulty: string; reward: string; rewardUsd: string | null;
  about: string; howTo: string; dates: string | null; participants: number;
  url: string | null; logo: string | null; registryId: string | null;
};

// Snapshot of Canton ecosystem reward campaigns; links go to each company's official site.
export const PROGRAMS = (data as Program[]).map((p) => ({ ...p, summary: p.about }));
export const officialUrl = (p: Program) => p.url ?? (p.registryId ? `/projects/${p.registryId}` : "/app/rewards");
export const isLive = (p: Program) => p.status !== "Ended";
export const CATEGORIES = ["All", "Learn & Earn", "Community", "On-Chain", "Rewards"] as const;

const KEY = "rewards-watchlist";
export type Saved = Record<string, "saved" | "interested" | "participated">;
export function readSaved(): Saved { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } }
export function writeSaved(s: Saved) { localStorage.setItem(KEY, JSON.stringify(s)); window.dispatchEvent(new Event(KEY)); }

/** Public token (pricing overlay id + symbol) of a program's company, when one exists. */
export const tokenFor = (p: Program) => { const a = PRICED_ASSETS.find((c) => c.pid && c.pid === p.registryId); return a ? { id: a.id, symbol: a.symbol } : null; };
