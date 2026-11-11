/* The bundled datasets, for tests: the active company in src/ and the two reference examples. */
import type { Company } from "@/dash/company";
import type { Data } from "@/dash/types";
import activeCfg from "@/dashboard.config";
import activeTxt from "@/dashboard.content";
import activeData from "@/dashboard.data.json";
import coprCfg from "../../examples/copr/dashboard.config";
import coprTxt from "../../examples/copr/dashboard.content";
import coprData from "../../examples/copr/dashboard.data.json";
import exCfg from "../../examples/example/dashboard.config";
import exTxt from "../../examples/example/dashboard.content";
import exData from "../../examples/example/dashboard.data.json";
import brandCfg from "../../examples/brand/dashboard.config";
import brandTxt from "../../examples/brand/dashboard.content";
import brandData from "../../examples/brand/dashboard.data.json";

export type Set = Company & { data: Data; today: string };

export const DATASETS: Record<"active" | "copr" | "example" | "brand", Set> = {
  active: {
    config: activeCfg,
    content: activeTxt,
    data: activeData as unknown as Data,
    today: "2026-10-16",
  },
  copr: {
    config: coprCfg,
    content: coprTxt,
    data: coprData as unknown as Data,
    today: "2026-10-16",
  },
  example: { config: exCfg, content: exTxt, data: exData as unknown as Data, today: "2026-10-16" },
  /* The non-issuer variant (1.6.0): no security, so the Intelligence view drops the nine market
     modules and shows the catalogue instead. */
  brand: {
    config: brandCfg,
    content: brandTxt,
    data: brandData as unknown as Data,
    today: "2026-10-16",
  },
};
