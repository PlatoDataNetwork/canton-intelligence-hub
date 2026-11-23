import { searchWeb } from "./web.server";
import { getProjectById } from "@/lib/analyst/search";

// Follow-up questions for the Agent when it is focused on one registry project. Each call reads fresh headlines about
// the project and the Canton Network, then asks the model for new questions people would search for now, skipping any
// question already shown or asked, so the list changes every time.

export type Focus = { id: string; name: string; website: string; category: string; summary: string; git: number };

export function parseFocus(raw: unknown): Focus | null {
  // Only the registry id is taken from the caller; every other field comes from the server's own snapshot,
  // so request text can never become part of the model's instructions.
  const f = raw as Record<string, unknown> | null;
  if (!f || typeof f !== "object" || typeof f["id"] !== "string") return null;
  const doc = getProjectById(f["id"].slice(0, 120));
  if (!doc) return null;
  const str = (k: string, n: number) => (typeof doc[k] === "string" ? (doc[k] as string).slice(0, n) : "");
  return { id: doc.id, name: doc.title.slice(0, 200), website: str("site", 300), category: Array.isArray(doc["categories"]) ? (doc["categories"] as unknown[]).map(String).join(", ").slice(0, 200) : "", summary: str("tagline", 600) || str("desc", 600), git: Number(f["git"]) || 0 };
}

export function focusNote(f: Focus): string {
  return `The visitor pressed "Analyse" on the registry card for ${f.name} (registry id "${f.id}"${f.website ? `, ${f.website}` : ""}). ` +
    `Treat every question in this chat as being about ${f.name} unless they clearly say otherwise. Call get_project with that id first, ` +
    `then answer primarily from the internal Canton database tools (registry, GitHub, feed, research — the same data our MCP server exposes). ` +
    `Write conversationally: short paragraphs, plain language, no preamble.`;
}

export function pickQuestions(text: string, avoid: string[]): string[] {
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const a = cleaned.indexOf("["), b = cleaned.lastIndexOf("]");
  if (a < 0 || b <= a) return [];
  const seen = new Set(avoid.map((q) => q.toLowerCase().trim()));
  try {
    const list: unknown = JSON.parse(cleaned.slice(a, b + 1));
    if (!Array.isArray(list)) return [];
    return list
      .map((q) => String(typeof q === "string" ? q : (q as { text?: unknown })?.text ?? "").trim().slice(0, 200))
      .filter((q) => q.length > 10 && !seen.has(q.toLowerCase()))
      .slice(0, 4);
  } catch {
    return [];
  }
}

export async function suggestQuestions(request: Request, focus: Focus, avoid: string[], lastAnswer: string) {
  const apiKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
  if (!apiKey) return { questions: [], error: "Suggestions are not configured." };
  const news = await Promise.all([
    searchWeb(`${focus.name} news ${new Date().getFullYear()}`).catch(() => []),
    searchWeb(`Canton Network ${focus.category.split(",")[0] ?? ""} latest`).catch(() => []),
  ]);
  const headlines = news.flat().filter((n) => n.title).slice(0, 10)
    .map((n) => `- ${n.title}${n.snippet ? ` — ${n.snippet.slice(0, 160)}` : ""}`).join("\n");
  const { createResponsesCall, LOVABLE_AI_GATEWAY, RESEARCH_MODEL } = await import("@/research/responses");
  const { result } = createResponsesCall(
    request,
    { baseURL: (await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL ?? LOVABLE_AI_GATEWAY, apiKey, model: RESEARCH_MODEL },
    [{
      role: "user",
      content:
        `Project: ${focus.name}${focus.website ? ` (${focus.website})` : ""}\nCategory: ${focus.category || "unknown"}\n` +
        `About: ${focus.summary || "no description"}\nPublic GitHub repos tracked: ${focus.git}\n` +
        `Today: ${new Date().toISOString().slice(0, 10)}. Variation seed: ${crypto.randomUUID().slice(0, 8)}\n\n` +
        `Recent headlines:\n${headlines || "(none found)"}\n\n` +
        (lastAnswer ? `The visitor just read this answer:\n${lastAnswer.slice(0, 1500)}\n\n` : "") +
        (avoid.length ? `Do not repeat or rephrase any of these:\n${avoid.map((q) => `- ${q}`).join("\n")}\n\n` : "") +
        `Write four short questions (under 16 words each) that people are most likely searching for about ${focus.name} right now, ` +
        `tied to the headlines and current Canton Network affairs where possible, mixing news, adoption, technology and risk. ` +
        `Name the project in each question. Return json only: an array of four strings.`,
    }],
    "You write timely, specific follow-up questions for a research chat. No preamble, json only.",
  );
  const questions = pickQuestions(await result.text, avoid);
  return { questions, error: questions.length ? undefined : "No suggestions right now." };
}
