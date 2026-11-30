// Stored homepage captures for Registry companies: one saved image + page metadata per company,
// kept in site_captures so the Web tab never depends on a live screenshot request.

export const CAPTURE_FRESH_MS = 30 * 24 * 3600e3; // recapture monthly
const RETRY_MS = 24 * 3600e3; // failed captures wait a day
const MAX_IMAGE_BYTES = 1_500_000;

export type CaptureMeta = { title?: string | undefined; description?: string | undefined; publisher?: string | undefined; author?: string | undefined; date?: string | undefined; url?: string | undefined };
export type StoredCapture = { project_id: string; url: string; image_url: string | null; meta: CaptureMeta; captured_at: string | null; attempted_at: string; last_error: string | null };

let sites: Map<string, string> | null = null;
/** Registry id -> published website. Only these URLs are ever captured. */
export async function registryWebsite(id: string): Promise<string | null> {
  if (!sites) {
    const { default: registry } = await import("../../public/canton/data/registry.json");
    sites = new Map();
    for (const p of (registry as unknown as { projects: { id: string; links?: { type?: string; url?: string }[] }[] }).projects) {
      const u = p.links?.find((l) => l.type === "website")?.url;
      if (u && /^https?:\/\//.test(u)) sites.set(p.id, u);
    }
  }
  return sites.get(id) ?? null;
}

async function publicDb() {
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  return createClient(url as string, key as string, { auth: { persistSession: false } });
}

async function adminDb() {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return null; // external hosts read only
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function readCapture(id: string): Promise<StoredCapture | null> {
  const admin = await adminDb();
  const db = admin ?? (await publicDb());
  const { data } = await db.from("site_captures").select("project_id, url, image_url, meta, captured_at, attempted_at, last_error").eq("project_id", id).maybeSingle();
  return (data as StoredCapture | null) ?? null;
}

export async function readCaptureImage(id: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; type: string } | null> {
  const db = (await adminDb()) ?? (await publicDb());
  const { data } = await db.from("site_captures").select("image_data, image_type").eq("project_id", id).not("image_url", "is", null).maybeSingle();
  if (!data?.image_data) return null;
  const bin = atob(data.image_data);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, type: data.image_type || "image/jpeg" };
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function isDue(c: StoredCapture | null, now = Date.now()): boolean {
  if (!c) return true;
  if (c.image_url && c.captured_at) return now - Date.parse(c.captured_at) > CAPTURE_FRESH_MS;
  return now - Date.parse(c.attempted_at) > RETRY_MS;
}

/** Captures the homepage through Microlink and stores image + metadata. Needs server write access. */
export async function captureSite(id: string): Promise<StoredCapture | null> {
  const admin = await adminDb();
  const url = await registryWebsite(id);
  if (!admin || !url) return null;
  const attempted = new Date().toISOString();
  try {
    const api = `https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=true&screenshot.type=jpeg&viewport.width=1280&viewport.height=800`;
    const res = await fetch(api, { signal: AbortSignal.timeout(25_000) });
    const json = (await res.json()) as { status?: string; message?: string; data?: CaptureMeta & { screenshot?: { url?: string } } };
    if (json.status !== "success" || !json.data) throw new Error(json.message || `capture service ${res.status}`);
    const shot = json.data.screenshot?.url;
    if (!shot) throw new Error("no screenshot returned");
    const img = await fetch(shot, { signal: AbortSignal.timeout(15_000) });
    if (!img.ok) throw new Error(`screenshot download ${img.status}`);
    const bytes = new Uint8Array(await img.arrayBuffer());
    if (bytes.length > MAX_IMAGE_BYTES) throw new Error("screenshot too large");
    const type = img.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    const meta: CaptureMeta = { title: json.data.title, description: json.data.description, publisher: json.data.publisher, author: json.data.author, date: json.data.date, url: json.data.url };
    const row = { project_id: id, url, image_url: `/api/public/site-capture-image?id=${encodeURIComponent(id)}&v=${Date.parse(attempted)}`, meta, captured_at: attempted, attempted_at: attempted, last_error: null };
    const { error } = await admin.from("site_captures").upsert({ ...row, image_data: toBase64(bytes), image_type: type });
    if (error) throw error;
    return row;
  } catch (e) {
    const msg = String(e instanceof Error ? e.message : e).slice(0, 300);
    // Keep any earlier image; only record the failed attempt.
    const prev = await readCapture(id);
    if (prev) await admin.from("site_captures").update({ attempted_at: attempted, last_error: msg }).eq("project_id", id);
    else await admin.from("site_captures").insert({ project_id: id, url, attempted_at: attempted, last_error: msg });
    return null;
  }
}
