import data from "./programs.json";

export type Program = {
  id: string; company: string; title: string; status: string; featured: boolean;
  category: string; difficulty: string; reward: string; rewardUsd: string | null;
  about: string; howTo: string; dates: string | null; participants: number;
  url: string | null; logo: string | null; registryId: string | null;
};

// Snapshot of Canton ecosystem reward campaigns; links go to each company's official site.
export const PROGRAMS = (data as Program[]).map((p) => ({ ...p, summary: p.about }));
export const officialUrl = (p: Program) => p.url ?? (p.registryId ? `/projects/${p.registryId}` : "/rewards");
export const isLive = (p: Program) => p.status !== "Ended";
export const CATEGORIES = ["All", "Learn & Earn", "Community", "On-Chain", "Rewards"] as const;

const KEY = "rewards-watchlist";
export type Saved = Record<string, "saved" | "interested" | "participated">;
export function readSaved(): Saved { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } }
export function writeSaved(s: Saved) { localStorage.setItem(KEY, JSON.stringify(s)); window.dispatchEvent(new Event(KEY)); }
