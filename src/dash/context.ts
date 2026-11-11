import { createContext, useContext } from "react";

import type { Config, Content } from "./company";
import { fromLegacy } from "./legacy";
import { COLLECTIONS } from "./schema";
import type { Data, Week } from "./types";

/** A dataset with every collection present (missing ones become empty lists), normalised on load with the
    same lossless mapping the tests check (legacy.ts): Cloud rows written in an older shape still render. */
export function complete(d: Partial<Data>, self?: string): Data {
  const n = fromLegacy(d as Record<string, unknown>, self ? { self } : {}) as Partial<Data>;
  return Object.fromEntries(COLLECTIONS.map((c) => [c, n[c] ?? []])) as unknown as Data;
}

export type Dash = {
  data: Data;
  cfg: Config;
  txt: Content;
  today: string;
  campaign: string;
  setCampaign: (id: string) => void;
  /** Rows that belong to the selected campaign (or to no campaign). */
  mine: <T extends { campaign?: string | undefined }>(arr: T[]) => T[];
  weeks: Week[];
  weekState: (w: Week) => "done" | "now" | "next";
  weekOf: (date: string) => Week | null;
  libWeek: number | "All" | null;
  setLibWeek: (w: number | "All") => void;
};

export const DashCtx = createContext<Dash | null>(null);

export function useDash() {
  const d = useContext(DashCtx);
  if (!d) throw new Error("useDash outside the dashboard");
  return d;
}
