/* Refresh the startup publication allow-list without altering the source snapshot.
   Run after every intel-snapshot refresh against a deployment with readiness filtering. */
import { readFileSync, writeFileSync } from "node:fs";

const snapshot = JSON.parse(readFileSync(new URL("../src/data/intel-snapshot.json", import.meta.url), "utf8"));
const endpoint = new URL("/api/public/feed-items?all=1", process.env["FEED_ORIGIN"] || "http://localhost:8080");
const response = await fetch(endpoint);
if (!response.ok) throw new Error(`Completed feed unavailable (${response.status})`);
const data = await response.json();
if (!Array.isArray(data.items)) throw new Error("Invalid completed feed response");
const ready = new Set(data.items.map((item) => item.url));
const urls = [...new Set(snapshot.filter((item) => item.source_type === "github" || ready.has(item.url)).map((item) => item.url))].sort();
writeFileSync(new URL("../src/data/intel-published-urls.json", import.meta.url), JSON.stringify(urls, null, 2) + "\n");
console.log(`Startup publication allow-list: ${urls.length} URLs; unfinished source rows preserved.`);