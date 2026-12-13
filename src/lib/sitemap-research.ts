import core from "../../public/canton/research/core-2026.json";
import library from "../../public/canton/research/library-2026.json";
import rwa from "../../public/canton/research/rwa-2026.json";
import validators from "../../public/canton/research/validators-2026.json";
import deepdives from "../../public/canton/research/deepdives-2026.json";
import { researchSitemapEntries } from "./sitemap-content";

// Bundle published bodies so readiness never depends on a runtime filesystem or fetch.
const files = import.meta.glob<string>("../../public/canton/research/*.article.html", {
  query: "?raw", import: "default", eager: true,
});
const bodies = Object.fromEntries(Object.entries(files).map(([path, body]) => [path.replace("../../public/canton/", ""), body]));

export const RESEARCH_SITEMAP_ENTRIES = researchSitemapEntries(
  [...core, ...library, ...rwa, ...validators, ...deepdives], bodies,
);