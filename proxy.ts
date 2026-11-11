/* Site-wide password gate, enforced at Vercel's edge.
 *
 * Why middleware rather than a check inside the app: Vercel serves /assets/* and the
 * files in public/ from the CDN before application code runs, so a guard in the route
 * (TanStack's beforeLoad, a server function) protects the HTML document while the bundle
 * carrying the same data stays one URL away. Middleware runs ahead of resource
 * resolution, and — measured on this project 2026-10-27 — ahead of the CDN cache: a file
 * confirmed at x-vercel-cache: HIT, age 21 was still withheld from a request without the
 * cookie. So this is the only layer in our own code that can withhold those bytes, and
 * /assets/* keeps its immutable caching.
 *
 * What this does NOT protect: Lovable Cloud. Where a dashboard reads Cloud from the
 * browser, the Supabase publishable key is inlined into the bundle at build time
 * (anything VITE_-prefixed is), and a read of <ref>.supabase.co/rest/v1/dashboard_docs
 * never reaches this domain. MVIS has no Cloud wiring at all, so there is nothing to read
 * here — but the limit is real on the other dashboards and must not be forgotten when
 * this is rolled out. Closing it is a separate change: revoke the anon SELECT grant and
 * read through a server function holding a server-only key.
 *
 * Deliberately kept to one self-contained file. The entrypoint is compiled by Vercel, and
 * this gate fails closed: if it does not build, the site does not serve. A relative import
 * is almost certainly fine, but "almost certainly" is not worth a dark site, so the unlock
 * page is inlined rather than imported.
 *
 * SITE_PASSWORD and SESSION_SECRET come from Vercel environment variables. Neither value
 * appears in this repo, in a log line, or in any response body.
 */
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { put } from "@vercel/blob";

export const config = {
  // node, not edge: createHmac and timingSafeEqual are Node APIs.
  runtime: "nodejs",
  // An exclude list, never an allowlist: anything not named here is gated, so a file added
  // to public/ later is protected without anyone remembering to update this. An allowlist
  // fails open on exactly what the gate exists to prevent.
  //
  // /unlock is deliberately NOT excluded — the form posts to it and this handler answers.
  //
  // Nothing else is exempt here. A path is only ever added below when Amjad has decided
  // that specific file is public, with the decision recorded. Never as a blanket rule by
  // directory name: the gate can reach any of these paths perfectly well, and FG serves a
  // confidential deck from a directory shaped exactly like a public one.
  matcher: [
    "/((?!favicon\\.ico|favicon-32\\.png|icon-512\\.png|apple-touch-icon\\.png|robots\\.txt).*)",
  ],
};

const COOKIE = "site-gate";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

/** Equal-length by construction, so timingSafeEqual cannot throw on a length mismatch. */
function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

/** Constant-time. A plain === leaks the secret one character at a time. */
function equals(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

function b64url(input: Buffer | string) {
  return Buffer.from(input).toString("base64url");
}

function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload, "utf8").digest();
}

/** `<base64url payload>.<base64url hmac>`. The payload carries only an expiry. */
function issue(secret: string) {
  const payload = b64url(JSON.stringify({ exp: Date.now() + MAX_AGE_SECONDS * 1000 }));
  return `${payload}.${b64url(sign(payload, secret))}`;
}

function valid(token: string | undefined, secret: string) {
  if (!token) return false;
  const [payload, mac] = token.split(".");
  if (!payload || !mac) return false;
  // Verify before parsing: the payload is not trusted until the MAC checks out.
  if (!equals(Buffer.from(mac, "base64url"), sign(payload, secret))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      exp?: number;
    };
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}

function readCookie(request: Request, name: string) {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return undefined;
}

/** A gated response must not be stored by the CDN, a shared proxy or the browser. */
const NO_STORE = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "private, no-store, max-age=0, must-revalidate",
};

/** Where to send the viewer after unlocking.
 *
 * Two earlier versions of this were wrong, in instructive ways.
 *
 * A prefix test (`startsWith("/") && !startsWith("//")`) lets "/\\evil.example.com"
 * through: browsers normalise the backslash to a slash, so the Location becomes
 * "//evil.example.com" and leaves the origin.
 *
 * Resolving against a placeholder and checking `u.origin` is *also* not enough, which is
 * the subtle one. "/..//evil.example.com" resolves with the placeholder's origin — so the
 * check passes — but `.pathname` is then "//evil.example.com", protocol-relative on its
 * own. That string goes into the Location header and the browser resolves it against the
 * real origin, landing on evil.example.com. Checking the origin proves the *parse* was
 * same-origin; it says nothing about the string being handed back.
 *
 * So the property is asserted on the value actually emitted: it must resolve to the
 * placeholder origin, it must not begin with "//", and re-resolving it must still give
 * the placeholder origin. Verified against 22 hostile shapes and 300,000 randomised
 * inputs with no escape, while legitimate paths keep their query string.
 */
function sameOriginPath(to: string) {
  const PLACEHOLDER = "https://placeholder.invalid";
  try {
    const u = new URL(to, PLACEHOLDER);
    if (u.origin !== PLACEHOLDER) return "/";
    const path = u.pathname + u.search;
    // Protocol-relative on its own, however it was parsed.
    if (path.startsWith("//")) return "/";
    // The value we are about to emit, re-checked as the browser will read it.
    if (new URL(path, PLACEHOLDER).origin !== PLACEHOLDER) return "/";
    return path;
  } catch {
    return "/";
  }
}

/** Escapes the one value that reaches the page, so a crafted path cannot inject markup. */
function attr(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* The show/hide control is an eye inside the field, not a button beside it. Inline SVG,
 * stroked in currentColor, drawn in the same line weight as the rest of the UI — no icon
 * font and nothing fetched. */
const EYE =
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
  `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;

const EYE_OFF =
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
  `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M10.7 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.2 3.2"/>` +
  `<path d="M6.6 6.6A18.6 18.6 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6"/>` +
  `<path d="m2 2 20 20"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`;

/* The RetailVolts footer, copied from retailvolts.com (Tailwind classes there; the same values
 * here as plain CSS): logo left, the five links right, a hairline, then the copyright line. Its
 * links open retailvolts.com in a new tab. The logo is inline SVG, so the page still fetches nothing. */
const RV_FOOTER = `<footer class="rv">
  <div class="rv-in">
    <div class="rv-row">
      <a class="rv-logo" href="https://www.retailvolts.com/" target="_blank" rel="noreferrer" aria-label="RetailVolts home"><svg width="180" height="34" viewBox="0 0 760 140" role="img" aria-label="RetailVolts" xmlns="http://www.w3.org/2000/svg"><title>RetailVolts</title><g transform="translate(20 20)"><path fill="#FF6A00" d="M65.6 0C69.2 0 71.0 4.4 68.5 6.9L44.9 30.5H75.0C79.0 30.5 80.8 35.5 77.9 38.2L28.9 84.6C26.3 87.1 22.0 85.2 22.0 81.6V53.2H4.4C0.5 53.2-1.4 48.5 1.4 45.7L45.7 2.0C47.0 0.7 48.8 0 50.7 0H65.6Z"></path><path fill="#FFFFFF" d="m 137.776,37.184 q 3.816,0 5.976,1.152 2.16,1.152 2.16,2.88 0,0.504 -0.072,0.72 -0.648,2.304 -2.88,2.304 -0.36,0 -1.08,-0.144 -2.88,-0.504 -4.68,-0.504 -5.184,0 -8.352,2.376 -3.168,2.376 -3.168,6.408 V 73.4 q 0,1.728 -0.936,2.664 Q 123.88,77 122.08,77 120.352,77 119.416,76.136 118.48,75.2 118.48,73.4 V 41.216 q 0,-1.728 0.936,-2.664 0.936,-0.936 2.664,-0.936 3.6,0 3.6,3.6 v 1.368 q 2.16,-2.52 5.328,-3.96 3.168,-1.44 6.768,-1.44 z m 46.36794,19.512 q 0,1.368 -0.936,2.304 -0.936,0.864 -2.376,0.864 h -27.36 q 0.792,5.04 4.536,8.136 3.816,3.096 9.288,3.096 2.16,0 4.464,-0.792 2.376,-0.792 3.888,-1.944 1.008,-0.792 2.376,-0.792 1.368,0 2.16,0.72 1.296,1.08 1.296,2.448 0,1.296 -1.152,2.16 -2.448,1.944 -6.12,3.168 -3.6,1.224 -6.912,1.224 -5.904,0 -10.584,-2.52 -4.68,-2.592 -7.344,-7.128 -2.592,-4.536 -2.592,-10.296 0,-5.76 2.448,-10.296 2.52,-4.608 6.912,-7.128 4.464,-2.592 10.08,-2.592 5.544,0 9.576,2.448 4.032,2.448 6.192,6.84 2.16,4.392 2.16,10.08 z m -17.928,-13.176 q -5.256,0 -8.568,2.88 -3.24,2.88 -4.104,7.704 h 23.976 q -0.648,-4.824 -3.6,-7.704 -2.952,-2.88 -7.704,-2.88 z m 42.26402,26.28 q 1.296,0 2.16,1.008 0.936,1.008 0.936,2.592 0,1.584 -1.224,2.592 -1.152,1.008 -3.024,1.008 h -1.296 q -3.528,0 -6.48,-1.8 -2.88,-1.872 -4.536,-5.04 -1.656,-3.168 -1.656,-7.128 V 45.248 h -3.312 q -1.512,0 -2.448,-0.864 -0.936,-0.864 -0.936,-2.16 0,-1.44 0.936,-2.304 0.936,-0.864 2.448,-0.864 h 3.312 V 28.688 q 0,-1.584 1.008,-2.592 1.008,-1.008 2.592,-1.008 1.584,0 2.592,1.008 1.008,1.008 1.008,2.592 v 10.368 h 6.12 q 1.512,0 2.448,0.864 0.936,0.864 0.936,2.304 0,1.296 -0.936,2.16 -0.936,0.864 -2.448,0.864 h -6.12 v 17.784 q 0,2.88 1.584,4.824 1.584,1.944 3.888,1.944 z m 28.15193,-32.472 q 5.544,0 10.008,2.664 4.536,2.592 7.128,7.2 2.664,4.536 2.664,10.152 V 73.4 q 0,1.584 -1.08,2.664 -1.008,1.008 -2.592,1.008 -1.584,0 -2.664,-1.008 -1.008,-1.08 -1.008,-2.664 v -2.664 q -2.52,3.096 -6.12,4.824 -3.6,1.728 -7.776,1.728 -5.184,0 -9.432,-2.592 -4.176,-2.592 -6.624,-7.128 -2.376,-4.608 -2.376,-10.224 0,-5.616 2.592,-10.152 2.592,-4.608 7.128,-7.2 4.608,-2.664 10.152,-2.664 z m 0,33.48 q 3.6,0 6.48,-1.728 2.952,-1.8 4.608,-4.824 1.656,-3.096 1.656,-6.912 0,-3.816 -1.656,-6.912 -1.656,-3.096 -4.608,-4.824 -2.88,-1.8 -6.48,-1.8 -3.6,0 -6.552,1.8 -2.88,1.728 -4.608,4.824 -1.656,3.096 -1.656,6.912 0,3.816 1.656,6.912 1.728,3.024 4.608,4.824 2.952,1.728 6.552,1.728 z M 269.96784,77 q -1.584,0 -2.664,-1.008 -1.008,-1.08 -1.008,-2.664 v -32.04 q 0,-1.656 1.008,-2.664 1.08,-1.008 2.664,-1.008 1.656,0 2.664,1.008 1.008,1.008 1.008,2.664 v 32.04 q 0,1.584 -1.008,2.664 -1.008,1.008 -2.664,1.008 z m 0,-45.792 q -1.944,0 -3.384,-1.368 -1.368,-1.44 -1.368,-3.384 0,-1.944 1.368,-3.312 1.44,-1.44 3.384,-1.44 1.944,0 3.312,1.44 1.44,1.368 1.44,3.312 0,1.944 -1.44,3.384 -1.368,1.368 -3.312,1.368 z M 294.87984,77 q -3.096,0 -5.616,-1.656 -2.448,-1.728 -3.816,-4.752 -1.368,-3.096 -1.368,-6.912 V 24.368 q 0,-1.584 1.008,-2.592 1.008,-1.008 2.592,-1.008 1.584,0 2.592,1.008 1.008,1.008 1.008,2.592 V 63.68 q 0,2.664 1.008,4.392 1.008,1.728 2.592,1.728 h 1.8 q 1.44,0 2.304,1.008 0.936,1.008 0.936,2.592 0,1.584 -1.368,2.592 -1.368,1.008 -3.528,1.008 z m 38.59189,-38.88 q 0.936,0.432 1.44,1.224 0.504,0.72 0.504,1.656 0,0.648 -0.36,1.368 l -15.264,32.184 q -1.08,2.376 -3.312,2.376 -1.224,0 -2.016,-0.504 -0.792,-0.576 -1.44,-1.872 l -15.264,-32.184 q -0.288,-0.576 -0.288,-1.296 0,-1.944 2.016,-2.952 0.648,-0.36 1.512,-0.36 0.864,0 1.656,0.504 0.792,0.432 1.224,1.296 l 12.528,27 12.384,-27 q 0.432,-0.864 1.224,-1.296 0.864,-0.504 1.8,-0.504 0.936,0 1.656,0.36 z m 23.75999,39.168 q -5.76,0 -10.296,-2.52 -4.536,-2.592 -7.056,-7.128 -2.52,-4.536 -2.52,-10.296 0,-5.832 2.52,-10.368 2.52,-4.536 7.056,-7.056 4.536,-2.592 10.296,-2.592 5.688,0 10.152,2.592 4.536,2.52 7.056,7.056 2.592,4.536 2.592,10.368 0,5.76 -2.52,10.296 -2.52,4.536 -7.056,7.128 -4.464,2.52 -10.224,2.52 z m 0,-6.48 q 3.672,0 6.552,-1.728 2.952,-1.728 4.536,-4.752 1.656,-3.096 1.656,-6.984 0,-3.888 -1.656,-6.984 -1.584,-3.096 -4.536,-4.824 -2.88,-1.728 -6.552,-1.728 -3.672,0 -6.624,1.728 -2.88,1.728 -4.536,4.824 -1.656,3.096 -1.656,6.984 0,3.888 1.656,6.984 1.656,3.024 4.536,4.752 2.952,1.728 6.624,1.728 z M 395.53568,77 q -3.096,0 -5.616,-1.656 -2.448,-1.728 -3.816,-4.752 -1.368,-3.096 -1.368,-6.912 V 24.368 q 0,-1.584 1.008,-2.592 1.008,-1.008 2.592,-1.008 1.584,0 2.592,1.008 1.008,1.008 1.008,2.592 V 63.68 q 0,2.664 1.008,4.392 1.008,1.728 2.592,1.728 h 1.8 q 1.44,0 2.304,1.008 0.936,1.008 0.936,2.592 0,1.584 -1.368,2.592 -1.368,1.008 -3.528,1.008 z m 27.21593,-7.2 q 1.296,0 2.16,1.008 0.936,1.008 0.936,2.592 0,1.584 -1.224,2.592 -1.152,1.008 -3.024,1.008 h -1.296 q -3.528,0 -6.48,-1.8 -2.88,-1.872 -4.536,-5.04 -1.656,-3.168 -1.656,-7.128 V 45.248 h -3.312 q -1.512,0 -2.448,-0.864 -0.936,-0.864 -0.936,-2.16 0,-1.44 0.936,-2.304 0.936,-0.864 2.448,-0.864 h 3.312 V 28.688 q 0,-1.584 1.008,-2.592 1.008,-1.008 2.592,-1.008 1.584,0 2.592,1.008 1.008,1.008 1.008,2.592 v 10.368 h 6.12 q 1.512,0 2.448,0.864 0.936,0.864 0.936,2.304 0,1.296 -0.936,2.16 -0.936,0.864 -2.448,0.864 h -6.12 v 17.784 q 0,2.88 1.584,4.824 1.584,1.944 3.888,1.944 z m 24.62396,7.488 q -4.896,0 -9.216,-1.512 -4.32,-1.512 -6.768,-3.96 -0.936,-0.936 -0.936,-2.232 0,-1.728 1.44,-2.808 1.368,-1.008 2.52,-1.008 1.44,0 2.736,1.296 1.368,1.512 4.104,2.664 2.736,1.08 5.832,1.08 4.104,0 6.336,-1.368 2.304,-1.368 2.304,-3.672 0,-2.232 -2.232,-3.672 -2.232,-1.512 -7.56,-2.52 -13.824,-2.664 -13.824,-11.376 0,-3.528 2.088,-5.976 2.088,-2.448 5.472,-3.672 3.384,-1.224 7.2,-1.224 4.68,0 8.352,1.512 3.744,1.512 5.904,4.176 0.936,1.152 0.936,2.304 0,1.224 -1.224,2.232 -0.792,0.576 -2.016,0.576 -1.872,0 -3.384,-1.368 -1.8,-1.656 -3.816,-2.304 -2.016,-0.72 -4.896,-0.72 -3.312,0 -5.472,1.152 -2.088,1.08 -2.088,3.096 0,1.44 0.72,2.448 0.72,0.936 2.736,1.8 2.016,0.792 5.832,1.584 7.848,1.584 11.088,4.392 3.312,2.808 3.312,7.272 0,3.312 -1.8,6.048 -1.8,2.664 -5.328,4.248 -3.456,1.512 -8.352,1.512 z" aria-label="retailvolts"></path></g></svg></a>
      <nav class="rv-nav" aria-label="RetailVolts">
        <a href="https://www.retailvolts.com/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>
        <a href="https://www.retailvolts.com/terms" target="_blank" rel="noreferrer">Terms</a>
        <a href="https://www.retailvolts.com/fls" target="_blank" rel="noreferrer">Forward-Looking Statement</a>
        <a href="https://www.retailvolts.com/disclaimer" target="_blank" rel="noreferrer">Disclaimer</a>
        <a href="https://gatewatch.ai" target="_blank" rel="noreferrer">GateWatch.AI</a>
      </nav>
    </div>
    <div class="rv-copy"><p>&copy; 2026 Retail Volts Inc. All rights reserved. Wyoming Corporation.</p></div>
  </div>
</footer>`;

/* The header band the dashboards show above every page, repeated here so the sign-in page
 * carries it too: RetailVolts on the left, Infiniti Signals on the right, at the same sizes as in
 * the app. Inline SVG, because the files in public/ sit behind this gate. */
const RV_BAND = `<div class="pb">
  <div class="pb-in">
    <a href="https://www.retailvolts.com/" target="_blank" rel="noreferrer" aria-label="RetailVolts, opens in a new tab"><svg class="pb-rv" width="133" height="26" viewBox="17 17 469 92" role="img" aria-label="RetailVolts" xmlns="http://www.w3.org/2000/svg"><title>RetailVolts</title><g transform="translate(20 20)"><path fill="#FF6A00" d="M65.6 0C69.2 0 71.0 4.4 68.5 6.9L44.9 30.5H75.0C79.0 30.5 80.8 35.5 77.9 38.2L28.9 84.6C26.3 87.1 22.0 85.2 22.0 81.6V53.2H4.4C0.5 53.2-1.4 48.5 1.4 45.7L45.7 2.0C47.0 0.7 48.8 0 50.7 0H65.6Z"></path><path fill="#FFFFFF" d="m 137.776,37.184 q 3.816,0 5.976,1.152 2.16,1.152 2.16,2.88 0,0.504 -0.072,0.72 -0.648,2.304 -2.88,2.304 -0.36,0 -1.08,-0.144 -2.88,-0.504 -4.68,-0.504 -5.184,0 -8.352,2.376 -3.168,2.376 -3.168,6.408 V 73.4 q 0,1.728 -0.936,2.664 Q 123.88,77 122.08,77 120.352,77 119.416,76.136 118.48,75.2 118.48,73.4 V 41.216 q 0,-1.728 0.936,-2.664 0.936,-0.936 2.664,-0.936 3.6,0 3.6,3.6 v 1.368 q 2.16,-2.52 5.328,-3.96 3.168,-1.44 6.768,-1.44 z m 46.36794,19.512 q 0,1.368 -0.936,2.304 -0.936,0.864 -2.376,0.864 h -27.36 q 0.792,5.04 4.536,8.136 3.816,3.096 9.288,3.096 2.16,0 4.464,-0.792 2.376,-0.792 3.888,-1.944 1.008,-0.792 2.376,-0.792 1.368,0 2.16,0.72 1.296,1.08 1.296,2.448 0,1.296 -1.152,2.16 -2.448,1.944 -6.12,3.168 -3.6,1.224 -6.912,1.224 -5.904,0 -10.584,-2.52 -4.68,-2.592 -7.344,-7.128 -2.592,-4.536 -2.592,-10.296 0,-5.76 2.448,-10.296 2.52,-4.608 6.912,-7.128 4.464,-2.592 10.08,-2.592 5.544,0 9.576,2.448 4.032,2.448 6.192,6.84 2.16,4.392 2.16,10.08 z m -17.928,-13.176 q -5.256,0 -8.568,2.88 -3.24,2.88 -4.104,7.704 h 23.976 q -0.648,-4.824 -3.6,-7.704 -2.952,-2.88 -7.704,-2.88 z m 42.26402,26.28 q 1.296,0 2.16,1.008 0.936,1.008 0.936,2.592 0,1.584 -1.224,2.592 -1.152,1.008 -3.024,1.008 h -1.296 q -3.528,0 -6.48,-1.8 -2.88,-1.872 -4.536,-5.04 -1.656,-3.168 -1.656,-7.128 V 45.248 h -3.312 q -1.512,0 -2.448,-0.864 -0.936,-0.864 -0.936,-2.16 0,-1.44 0.936,-2.304 0.936,-0.864 2.448,-0.864 h 3.312 V 28.688 q 0,-1.584 1.008,-2.592 1.008,-1.008 2.592,-1.008 1.584,0 2.592,1.008 1.008,1.008 1.008,2.592 v 10.368 h 6.12 q 1.512,0 2.448,0.864 0.936,0.864 0.936,2.304 0,1.296 -0.936,2.16 -0.936,0.864 -2.448,0.864 h -6.12 v 17.784 q 0,2.88 1.584,4.824 1.584,1.944 3.888,1.944 z m 28.15193,-32.472 q 5.544,0 10.008,2.664 4.536,2.592 7.128,7.2 2.664,4.536 2.664,10.152 V 73.4 q 0,1.584 -1.08,2.664 -1.008,1.008 -2.592,1.008 -1.584,0 -2.664,-1.008 -1.008,-1.08 -1.008,-2.664 v -2.664 q -2.52,3.096 -6.12,4.824 -3.6,1.728 -7.776,1.728 -5.184,0 -9.432,-2.592 -4.176,-2.592 -6.624,-7.128 -2.376,-4.608 -2.376,-10.224 0,-5.616 2.592,-10.152 2.592,-4.608 7.128,-7.2 4.608,-2.664 10.152,-2.664 z m 0,33.48 q 3.6,0 6.48,-1.728 2.952,-1.8 4.608,-4.824 1.656,-3.096 1.656,-6.912 0,-3.816 -1.656,-6.912 -1.656,-3.096 -4.608,-4.824 -2.88,-1.8 -6.48,-1.8 -3.6,0 -6.552,1.8 -2.88,1.728 -4.608,4.824 -1.656,3.096 -1.656,6.912 0,3.816 1.656,6.912 1.728,3.024 4.608,4.824 2.952,1.728 6.552,1.728 z M 269.96784,77 q -1.584,0 -2.664,-1.008 -1.008,-1.08 -1.008,-2.664 v -32.04 q 0,-1.656 1.008,-2.664 1.08,-1.008 2.664,-1.008 1.656,0 2.664,1.008 1.008,1.008 1.008,2.664 v 32.04 q 0,1.584 -1.008,2.664 -1.008,1.008 -2.664,1.008 z m 0,-45.792 q -1.944,0 -3.384,-1.368 -1.368,-1.44 -1.368,-3.384 0,-1.944 1.368,-3.312 1.44,-1.44 3.384,-1.44 1.944,0 3.312,1.44 1.44,1.368 1.44,3.312 0,1.944 -1.44,3.384 -1.368,1.368 -3.312,1.368 z M 294.87984,77 q -3.096,0 -5.616,-1.656 -2.448,-1.728 -3.816,-4.752 -1.368,-3.096 -1.368,-6.912 V 24.368 q 0,-1.584 1.008,-2.592 1.008,-1.008 2.592,-1.008 1.584,0 2.592,1.008 1.008,1.008 1.008,2.592 V 63.68 q 0,2.664 1.008,4.392 1.008,1.728 2.592,1.728 h 1.8 q 1.44,0 2.304,1.008 0.936,1.008 0.936,2.592 0,1.584 -1.368,2.592 -1.368,1.008 -3.528,1.008 z m 38.59189,-38.88 q 0.936,0.432 1.44,1.224 0.504,0.72 0.504,1.656 0,0.648 -0.36,1.368 l -15.264,32.184 q -1.08,2.376 -3.312,2.376 -1.224,0 -2.016,-0.504 -0.792,-0.576 -1.44,-1.872 l -15.264,-32.184 q -0.288,-0.576 -0.288,-1.296 0,-1.944 2.016,-2.952 0.648,-0.36 1.512,-0.36 0.864,0 1.656,0.504 0.792,0.432 1.224,1.296 l 12.528,27 12.384,-27 q 0.432,-0.864 1.224,-1.296 0.864,-0.504 1.8,-0.504 0.936,0 1.656,0.36 z m 23.75999,39.168 q -5.76,0 -10.296,-2.52 -4.536,-2.592 -7.056,-7.128 -2.52,-4.536 -2.52,-10.296 0,-5.832 2.52,-10.368 2.52,-4.536 7.056,-7.056 4.536,-2.592 10.296,-2.592 5.688,0 10.152,2.592 4.536,2.52 7.056,7.056 2.592,4.536 2.592,10.368 0,5.76 -2.52,10.296 -2.52,4.536 -7.056,7.128 -4.464,2.52 -10.224,2.52 z m 0,-6.48 q 3.672,0 6.552,-1.728 2.952,-1.728 4.536,-4.752 1.656,-3.096 1.656,-6.984 0,-3.888 -1.656,-6.984 -1.584,-3.096 -4.536,-4.824 -2.88,-1.728 -6.552,-1.728 -3.672,0 -6.624,1.728 -2.88,1.728 -4.536,4.824 -1.656,3.096 -1.656,6.984 0,3.888 1.656,6.984 1.656,3.024 4.536,4.752 2.952,1.728 6.624,1.728 z M 395.53568,77 q -3.096,0 -5.616,-1.656 -2.448,-1.728 -3.816,-4.752 -1.368,-3.096 -1.368,-6.912 V 24.368 q 0,-1.584 1.008,-2.592 1.008,-1.008 2.592,-1.008 1.584,0 2.592,1.008 1.008,1.008 1.008,2.592 V 63.68 q 0,2.664 1.008,4.392 1.008,1.728 2.592,1.728 h 1.8 q 1.44,0 2.304,1.008 0.936,1.008 0.936,2.592 0,1.584 -1.368,2.592 -1.368,1.008 -3.528,1.008 z m 27.21593,-7.2 q 1.296,0 2.16,1.008 0.936,1.008 0.936,2.592 0,1.584 -1.224,2.592 -1.152,1.008 -3.024,1.008 h -1.296 q -3.528,0 -6.48,-1.8 -2.88,-1.872 -4.536,-5.04 -1.656,-3.168 -1.656,-7.128 V 45.248 h -3.312 q -1.512,0 -2.448,-0.864 -0.936,-0.864 -0.936,-2.16 0,-1.44 0.936,-2.304 0.936,-0.864 2.448,-0.864 h 3.312 V 28.688 q 0,-1.584 1.008,-2.592 1.008,-1.008 2.592,-1.008 1.584,0 2.592,1.008 1.008,1.008 1.008,2.592 v 10.368 h 6.12 q 1.512,0 2.448,0.864 0.936,0.864 0.936,2.304 0,1.296 -0.936,2.16 -0.936,0.864 -2.448,0.864 h -6.12 v 17.784 q 0,2.88 1.584,4.824 1.584,1.944 3.888,1.944 z m 24.62396,7.488 q -4.896,0 -9.216,-1.512 -4.32,-1.512 -6.768,-3.96 -0.936,-0.936 -0.936,-2.232 0,-1.728 1.44,-2.808 1.368,-1.008 2.52,-1.008 1.44,0 2.736,1.296 1.368,1.512 4.104,2.664 2.736,1.08 5.832,1.08 4.104,0 6.336,-1.368 2.304,-1.368 2.304,-3.672 0,-2.232 -2.232,-3.672 -2.232,-1.512 -7.56,-2.52 -13.824,-2.664 -13.824,-11.376 0,-3.528 2.088,-5.976 2.088,-2.448 5.472,-3.672 3.384,-1.224 7.2,-1.224 4.68,0 8.352,1.512 3.744,1.512 5.904,4.176 0.936,1.152 0.936,2.304 0,1.224 -1.224,2.232 -0.792,0.576 -2.016,0.576 -1.872,0 -3.384,-1.368 -1.8,-1.656 -3.816,-2.304 -2.016,-0.72 -4.896,-0.72 -3.312,0 -5.472,1.152 -2.088,1.08 -2.088,3.096 0,1.44 0.72,2.448 0.72,0.936 2.736,1.8 2.016,0.792 5.832,1.584 7.848,1.584 11.088,4.392 3.312,2.808 3.312,7.272 0,3.312 -1.8,6.048 -1.8,2.664 -5.328,4.248 -3.456,1.512 -8.352,1.512 z" aria-label="retailvolts"></path></g></svg></a>
    <a href="https://infiniti.w3ai.io/" target="_blank" rel="noreferrer" aria-label="Infiniti Signals, opens in a new tab"><svg class="pb-inf" width="163" height="25" xmlns="http://www.w3.org/2000/svg" viewBox="-11 -15 1206 185" role="img" aria-label="Infiniti Signals"><title>Infiniti Signals</title><g fill="#FF6A00"><g transform="translate(0.000000,165.000000) scale(0.100000,-0.100000)">
<path d="M670 1556 c-139 -32 -248 -92 -346 -190 -160 -163 -234 -430 -190
-683 19 -113 43 -176 100 -273 125 -212 339 -330 600 -330 144 0 260 33 366
104 57 38 227 203 246 238 18 35 18 111 -1 148 -32 62 -117 102 -181 86 -15
-4 -77 -56 -139 -115 -126 -122 -180 -151 -283 -151 -242 1 -392 172 -392 446
0 180 79 326 206 385 109 49 236 50 330 3 55 -28 157 -129 699 -694 277 -290
328 -335 417 -379 116 -58 204 -75 348 -67 63 3 138 12 167 20 180 49 336 178
416 346 57 118 77 194 84 325 22 389 -193 704 -534 779 -41 9 -118 16 -180 16
-204 0 -324 -52 -492 -215 -56 -55 -109 -112 -117 -127 -35 -68 -7 -167 59
-206 89 -52 136 -36 256 85 110 111 170 145 270 151 210 14 361 -105 402 -316
16 -86 7 -232 -20 -301 -63 -165 -178 -245 -351 -246 -74 0 -93 4 -143 29 -66
32 -108 71 -387 366 -639 673 -661 693 -816 747 -68 23 -97 27 -209 29 -78 2
-152 -2 -185 -10z"/>
</g></g><g fill="#FFFFFF"><g transform="translate(0.000000,165.000000) scale(0.100000,-0.100000)">
<path d="M3660 850 l0 -580 125 0 125 0 0 580 0 580 -125 0 -125 0 0 -580z"/>
<path d="M5051 1415 c-88 -28 -131 -96 -140 -225 l-6 -85 -57 -3 -58 -3 0 -79
0 -80 60 0 60 0 0 -335 0 -335 115 0 115 0 0 335 0 335 80 0 80 0 0 80 0 80
-80 0 -80 0 0 53 c0 70 18 87 99 94 l61 6 0 88 0 89 -102 -1 c-57 0 -123 -6
-147 -14z"/>
<path d="M5362 1328 l3 -103 115 0 115 0 3 103 3 102 -121 0 -121 0 3 -102z"/>
<path d="M6530 1325 l0 -105 115 0 115 0 0 105 0 105 -115 0 -115 0 0 -105z"/>
<path d="M7382 1328 l3 -103 115 0 115 0 3 103 3 102 -121 0 -121 0 3 -102z"/>
<path d="M6980 1360 l-45 -5 -2 -125 -1 -125 -56 -3 -56 -3 0 -79 0 -80 58 0
57 0 0 -248 c0 -136 4 -264 8 -285 20 -93 107 -142 252 -142 128 0 125 -2 125
100 l0 85 -57 0 c-32 0 -64 4 -72 9 -9 6 -18 35 -22 68 -9 73 -11 325 -3 376
l7 37 73 0 74 0 0 80 0 80 -75 0 -74 0 -3 132 -3 132 -70 1 c-38 0 -90 -2
-115 -5z"/>
<path d="M4357 1104 c-28 -9 -65 -32 -92 -58 l-45 -43 0 49 0 48 -115 0 -115
0 0 -415 0 -415 114 0 114 0 4 263 c3 248 4 264 26 308 38 79 129 110 208 73
66 -31 69 -46 72 -361 l3 -283 115 0 114 0 0 300 c0 177 -4 320 -11 350 -16
73 -64 139 -124 170 -62 31 -192 38 -268 14z"/>
<path d="M6059 1111 c-44 -14 -73 -32 -111 -69 l-38 -36 0 47 0 47 -115 0
-115 0 0 -415 0 -415 114 0 115 0 3 267 c3 261 4 269 27 309 52 92 172 112
237 42 29 -32 33 -44 39 -120 4 -46 5 -171 2 -277 -3 -106 -3 -199 0 -207 4
-11 31 -14 119 -14 l114 0 0 291 c0 340 -9 400 -67 468 -55 64 -102 84 -208
88 -49 1 -102 -1 -116 -6z"/>
<path d="M5360 685 l0 -416 118 3 117 3 3 413 2 412 -120 0 -120 0 0 -415z"/>
<path d="M6530 685 l0 -415 115 0 115 0 0 415 0 415 -115 0 -115 0 0 -415z"/>
<path d="M7385 1087 c-3 -6 -4 -192 -3 -412 l3 -400 115 0 115 0 3 413 2 412
-115 0 c-83 0 -117 -3 -120 -13z"/>
</g></g><g fill="#9A9A9A" transform="translate(772.9 138.0) scale(0.919 1)"><path d="M53.79 1.57Q42.75 1.57 32.96 -2.04Q23.18 -5.64 16.64 -12.80Q10.10 -19.97 8.69 -30.69L26.15 -30.69Q28.19 -21.53 35.94 -16.80Q43.69 -12.06 54.65 -12.06Q61.31 -12.06 67.06 -14.13Q72.82 -16.21 76.34 -20.24Q79.87 -24.27 79.87 -30.07Q79.87 -36.57 75.52 -40.36Q71.17 -44.16 62.48 -46.43L39.78 -52.07Q27.33 -54.97 19.73 -61.94Q12.14 -68.90 12.14 -82.14Q12.14 -92.00 17.58 -99.28Q23.02 -106.57 32.38 -110.60Q41.73 -114.63 53.56 -114.63Q67.10 -114.63 76.38 -110.01Q85.66 -105.39 90.48 -97.84Q95.29 -90.28 95.37 -81.43L78.30 -81.43Q77.60 -88.64 74.03 -92.90Q70.47 -97.17 64.99 -99.05Q59.51 -100.93 53.01 -100.93Q41.42 -100.93 35.59 -95.80Q29.75 -90.67 29.75 -83.62Q29.75 -77.13 33.98 -73.37Q38.21 -69.61 46.67 -67.57L68.59 -62.17Q84.09 -58.65 90.48 -50.46Q96.86 -42.28 96.86 -31.55Q96.86 -21.85 91.45 -14.41Q86.05 -6.97 76.38 -2.70Q66.71 1.57 53.79 1.57ZM101.34 -96.62L101.34 -113.14L118.17 -113.14L118.17 -96.62ZM101.73 -0.00L101.73 -80.96L117.86 -80.96L117.86 -0.00ZM160.15 26.78Q140.42 26.78 129.62 21.26Q118.81 15.74 118.81 5.87Q118.81 1.57 120.89 -1.45Q122.96 -4.46 125.82 -6.42Q128.68 -8.38 131.11 -9.47Q133.53 -10.57 134.24 -11.12Q132.91 -11.90 130.83 -13.12Q128.76 -14.33 127.11 -16.40Q125.47 -18.48 125.47 -21.85Q125.47 -25.76 129.19 -29.09Q132.91 -32.42 140.42 -33.98Q132.98 -37.58 128.95 -43.69Q124.92 -49.80 124.92 -56.69Q124.92 -68.51 134.75 -75.36Q144.57 -82.21 161.02 -82.21Q169.08 -82.21 174.44 -80.37Q179.81 -78.53 184.35 -75.40Q186.31 -76.11 190.46 -77.83Q194.61 -79.55 198.99 -81.35Q203.38 -83.15 205.88 -84.17L205.80 -69.61L191.71 -67.02Q194.14 -61.78 194.14 -56.69Q194.14 -49.56 190.30 -43.69Q186.46 -37.82 178.79 -34.30Q171.12 -30.77 159.61 -30.77Q158.51 -30.77 156.75 -30.81Q154.99 -30.85 153.89 -31.01Q146.53 -30.77 143.83 -29.32Q141.13 -27.87 141.13 -26.15Q141.13 -23.96 144.61 -23.18Q148.10 -22.39 156.24 -21.85Q159.14 -21.61 163.60 -21.38Q168.06 -21.14 173.62 -20.75Q186.86 -19.97 193.90 -14.09Q200.95 -8.22 200.95 1.49Q200.95 12.61 190.85 19.69Q180.75 26.78 160.15 26.78ZM160.08 -41.03Q168.22 -41.03 173.19 -44.94Q178.16 -48.86 178.16 -56.38Q178.16 -64.05 173.19 -68.24Q168.22 -72.43 160.08 -72.43Q151.86 -72.43 146.80 -68.20Q141.75 -63.97 141.75 -56.38Q141.75 -49.09 146.57 -45.06Q151.39 -41.03 160.08 -41.03ZM163.05 16.52Q184.74 16.52 184.74 4.23Q184.74 -0.31 181.18 -3.21Q177.62 -6.11 170.65 -6.58L149.04 -7.99Q145.83 -8.14 142.69 -6.58Q139.56 -5.01 137.49 -2.23Q135.41 0.55 135.41 3.91Q135.41 10.02 142.15 13.27Q148.88 16.52 163.05 16.52ZM206.84 -0.00L206.84 -80.96L223.20 -80.96L223.20 -69.30Q226.10 -74.15 232.25 -78.07Q238.39 -81.98 248.02 -81.98Q255.62 -81.98 262.08 -78.97Q268.54 -75.95 272.45 -69.57Q276.37 -63.19 276.37 -53.09L276.37 -0.00L259.61 -0.00L259.61 -51.29Q259.61 -59.98 254.91 -64.21Q250.22 -68.43 242.93 -68.43Q237.92 -68.43 233.50 -66.79Q229.07 -65.15 226.33 -61.82Q223.59 -58.49 223.59 -53.48L223.59 -0.00ZM305.12 1.57Q293.37 1.57 285.82 -4.70Q278.26 -10.96 278.26 -22.24Q278.26 -35.70 287.78 -42.36Q297.29 -49.02 318.27 -49.41L331.58 -49.80L331.58 -55.67Q331.58 -62.64 327.43 -66.63Q323.29 -70.63 314.59 -70.55Q308.17 -70.47 303.08 -67.49Q297.99 -64.52 296.43 -57.79L281.94 -57.79Q282.65 -69.92 291.61 -76.23Q300.58 -82.53 315.38 -82.53Q331.98 -82.53 339.85 -75.79Q347.71 -69.06 347.71 -56.61L347.71 -0.00L333.46 -0.00L332.21 -14.88Q327.67 -5.56 320.70 -2.00Q313.73 1.57 305.12 1.57ZM310.37 -10.10Q315.46 -10.10 320.31 -12.49Q325.16 -14.88 328.34 -18.67Q331.51 -22.47 331.58 -26.70L331.58 -40.09L320.62 -39.85Q308.09 -39.70 301.24 -36.06Q294.39 -32.42 294.39 -23.88Q294.39 -17.38 298.89 -13.74Q303.40 -10.10 310.37 -10.10ZM375.21 1.10Q365.58 1.10 360.92 -2.11Q356.26 -5.32 354.78 -10.45Q353.29 -15.58 353.29 -21.38L353.29 -116.35L369.81 -116.35L369.81 -23.10Q369.81 -11.82 378.89 -11.12L383.12 -10.96L383.12 -0.31Q378.82 1.10 375.21 1.10ZM416.10 1.57Q407.57 1.57 400.21 -1.14Q392.85 -3.84 387.87 -9.47Q382.90 -15.11 381.65 -24.12L396.61 -24.12Q398.17 -17.15 403.61 -13.86Q409.05 -10.57 416.02 -10.57Q423.70 -10.57 428.47 -13.35Q433.25 -16.13 433.25 -21.92Q433.25 -29.83 422.60 -32.26L406.47 -36.10Q396.45 -38.37 390.42 -43.50Q384.39 -48.62 384.31 -57.94Q384.31 -68.67 392.30 -75.60Q400.29 -82.53 416.02 -82.53Q429.65 -82.53 437.99 -76.42Q446.33 -70.31 446.64 -58.72L432.15 -58.72Q431.29 -64.28 427.06 -67.46Q422.84 -70.63 415.87 -70.63Q408.59 -70.63 404.00 -67.77Q399.42 -64.91 399.42 -59.04Q399.42 -55.04 402.79 -52.74Q406.16 -50.43 412.89 -48.94L428.24 -45.10Q436.15 -43.06 440.41 -39.31Q444.68 -35.55 446.36 -31.16Q448.05 -26.78 448.05 -22.86Q448.05 -11.43 439.51 -4.93Q430.98 1.57 416.10 1.57Z"/></g></svg></a>
  </div>
</div>`;

/* The unlock screen: a centred box with an email and the shared password (an eye shows or hides
 * it), an unlock button, and the RetailVolts footer at the foot of the page. Self-contained — no
 * framework, no webfont, no analytics, nothing fetched. The form works without the script; the
 * script only drives the toggle. The box is achromatic; the only colour is the footer's own logo. */
function unlockPage({
  state,
  to = "/",
  email = "",
}: {
  state: "locked" | "wrong" | "bad-email" | "unconfigured";
  to?: string;
  email?: string;
}) {
  const message =
    state === "wrong"
      ? `<p class="msg" role="alert">That password is not right.</p>`
      : state === "bad-email"
        ? `<p class="msg" role="alert">Enter a valid email address.</p>`
        : state === "unconfigured"
          ? `<p class="msg" role="alert">This site is not configured yet.</p>`
          : "";

  // Focus the first field still to fill: the email, or the password once an email came back.
  const focusPassword = state === "wrong" && email !== "";

  // With no password set there is nothing to submit, so no box is shown.
  const form =
    state === "unconfigured"
      ? ""
      : `<form method="POST" action="/unlock">
      <input type="hidden" name="to" value="${attr(to)}" />
      <label for="e">Email</label>
      <input id="e" name="email" type="email" required maxlength="254" inputmode="email"
             autocomplete="email" spellcheck="false" value="${attr(email)}"${focusPassword ? "" : " autofocus"} />
      <label for="p">Password</label>
      <div class="field">
        <input id="p" name="password" type="password" required${focusPassword ? " autofocus" : ""}
               autocomplete="current-password" spellcheck="false" />
        <button type="button" id="t" aria-label="Show password" aria-pressed="false">${EYE}</button>
      </div>
      <button class="go" type="submit">Unlock</button>
      <p class="fine">Your email is recorded with each sign-in.</p>
    </form>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Sign in</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background: #000;
    color: #f5f5f5;
    font: 400 15px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  /* The box sits in the middle of whatever height the footer leaves. */
  main { flex: 1 0 auto; display: grid; place-items: center; padding: 48px 24px; }
  .box { width: 100%; max-width: 340px; }
  h1 { margin: 0 0 4px; font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
  .sub { margin: 0 0 22px; color: #a1a1a1; font-size: 14px; }
  form { display: grid; gap: 8px; }
  label { margin-top: 6px; color: #a1a1a1; font-size: 13px; }
  /* The eye sits inside the field, so the box is positioned and the input leaves room. */
  .field { position: relative; display: flex; }
  input[type="email"], input[type="password"], input[type="text"] {
    flex: 1 1 auto;
    width: 100%;
    min-width: 0;
    padding: 11px 13px;
    background: #0b0b0b;
    color: #f5f5f5;
    border: 1px solid #2e2e2e;
    border-radius: 8px;
    font: inherit;
  }
  .field input { padding-right: 42px; letter-spacing: 0.02em; }
  input:focus-visible, button:focus-visible, a:focus-visible {
    outline: 2px solid #8f8f8f;
    outline-offset: 2px;
  }
  input:focus-visible { border-color: #4a4a4a; }
  #t {
    position: absolute;
    right: 5px;
    top: 50%;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    background: transparent;
    color: #8f8f8f;
    border: 0;
    border-radius: 6px;
    cursor: pointer;
  }
  #t:hover { color: #f5f5f5; }
  #t svg { display: block; }
  .go {
    margin-top: 10px;
    padding: 11px 14px;
    background: #f5f5f5;
    color: #000;
    border: 0;
    border-radius: 8px;
    font: 500 15px/1 inherit;
    cursor: pointer;
  }
  .go:hover { background: #fff; }
  .msg { margin: 0 0 14px; color: #d8d8d8; font-size: 14px; }
  .fine { margin: 6px 0 0; color: #6f6f6f; font-size: 12px; }
  /* Header band, as in the dashboards: dark in both looks. */
  .pb { background: #0a0a0a; border-bottom: 1px solid rgba(255, 255, 255, 0.08); color-scheme: dark; }
  .pb-in { display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 52px; padding: 0 24px; max-width: 1600px; margin: 0 auto; }
  .pb a { display: inline-flex; align-items: center; border-radius: 6px; }
  .pb svg { display: block; }
  .pb .pb-rv { width: 133px; height: 26px; }
  .pb .pb-inf { width: 163px; height: 25px; }
  @media (max-width: 640px) {
    .pb-in { height: 44px; padding: 0 16px; }
    .pb .pb-rv { width: 102px; height: 20px; }
    .pb .pb-inf { width: 124px; height: 19px; }
  }
  /* retailvolts.com footer: border-t border-white/10 bg-[#050505]; max-w-7xl px-6 py-16 lg:px-8;
     flex-col gap-10 md:flex-row md:items-center; nav gap-x-8 gap-y-3; text-sm #A1A1AA hover white;
     mt-12 border-t pt-8. */
  .rv { border-top: 1px solid rgba(255, 255, 255, 0.1); background: #050505; color: #fff; font-size: 16px; line-height: 24px; }
  .rv-in { max-width: 1280px; margin: 0 auto; padding: 64px 24px; }
  .rv-row { display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 40px; }
  .rv-logo { display: inline-flex; flex-shrink: 0; }
  .rv-logo svg { display: block; width: 180px; height: 34px; }
  .rv-nav { display: flex; flex-wrap: wrap; gap: 12px 32px; }
  .rv-nav a, .rv-copy p { color: #a1a1aa; font-size: 14px; line-height: 20px; }
  .rv-nav a { text-decoration: none; transition: color 0.15s cubic-bezier(0.4, 0, 0.2, 1); }
  .rv-nav a:hover { color: #fff; }
  .rv-copy { margin-top: 48px; padding-top: 32px; border-top: 1px solid rgba(255, 255, 255, 0.1); }
  .rv-copy p { margin: 0; }
  @media (min-width: 768px) { .rv-row { flex-direction: row; align-items: center; } }
  @media (min-width: 1024px) { .rv-in { padding-left: 32px; padding-right: 32px; } }
</style>
</head>
<body>
${RV_BAND}
<main>
<div class="box">
<h1>Sign in</h1>
<p class="sub">Enter your email and the access password.</p>
${message}
${form}
</div>
</main>
${RV_FOOTER}
<script>
  (function () {
    var t = document.getElementById("t"), p = document.getElementById("p");
    if (!t || !p) return;
    var EYE = ${JSON.stringify(EYE)}, EYE_OFF = ${JSON.stringify(EYE_OFF)};
    t.addEventListener("click", function () {
      var show = p.type === "password";
      p.type = show ? "text" : "password";
      t.innerHTML = show ? EYE_OFF : EYE;
      t.setAttribute("aria-pressed", String(show));
      t.setAttribute("aria-label", show ? "Hide password" : "Show password");
      p.focus();
    });
  })();
</script>
</body>
</html>`;
}

/** A plausible address, lower-cased, or "" — the page asks again rather than recording junk. */
function normEmail(raw: string) {
  const e = raw.trim().toLowerCase();
  return e.length <= 254 && /^[^\s@<>"(),;:]{1,64}@[^\s@<>"(),;:]+\.[a-z]{2,}$/.test(e) ? e : "";
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/* The sign-in record. Every attempt that carries a valid email goes to this dashboard's private
 * Vercel Blob store — BLOB_READ_WRITE_TOKEN comes from the store's connection to the project, so
 * nothing secret is in the repo:
 *
 *   logins/YYYY-MM-DD/<time>-<ok|wrong-password>-<email>.json   one file per attempt
 *   registered/<email>.json                                     written once, on an email's first
 *                                                               successful sign-in
 *
 * Each file holds the email, the site, the time, the result, Vercel's country/region/city for the
 * request, and the browser's user agent. The password is never recorded. Recording never decides
 * the outcome: a missing token, a failed write or a slow store leaves the gate exactly as it would
 * be without it, and the attempt waits at most 2.5 s for the store. */
async function recordLogin(request: Request, url: URL, email: string, result: "ok" | "wrong-password") {
  if (!process.env["BLOB_READ_WRITE_TOKEN"]) return;
  const at = new Date().toISOString();
  const h = request.headers;
  const city = h.get("x-vercel-ip-city");
  const record = {
    at,
    site: url.hostname,
    email,
    result,
    country: h.get("x-vercel-ip-country") ?? undefined,
    region: h.get("x-vercel-ip-country-region") ?? undefined,
    city: city ? safeDecode(city) : undefined,
    userAgent: (h.get("user-agent") ?? "").slice(0, 300) || undefined,
  };
  const slug = email.replace(/[^a-z0-9@._-]/g, "_");
  const json = { access: "private" as const, contentType: "application/json" };
  const attempt = put(
    `logins/${at.slice(0, 10)}/${at.replace(/[:.]/g, "-")}-${result}-${slug}.json`,
    JSON.stringify(record),
    { ...json, addRandomSuffix: true },
  ).catch((e: unknown) => {
    // The email stays out of the log line; the record itself is what failed to save.
    console.error("sign-in record not saved:", e instanceof Error ? e.message : String(e));
  });
  // Already registered is the normal case after the first sign-in; that write is meant to fail.
  const registration =
    result === "ok"
      ? put(`registered/${slug}.json`, JSON.stringify({ email, firstSignIn: at, site: url.hostname }), {
          ...json,
          addRandomSuffix: false,
          allowOverwrite: false,
        }).catch(() => undefined)
      : Promise.resolve();
  await Promise.race([
    Promise.all([attempt, registration]),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
}

export default async function middleware(request: Request) {
  const password = process.env["SITE_PASSWORD"];
  const secret = process.env["SESSION_SECRET"];

  // Fail closed, and deny explicitly rather than throwing: a thrown error becomes a 500
  // that may render as a generic error page, which reads as a broken site rather than a
  // locked one. A preview deploy without these variables must be shut, not open.
  if (!password || !secret || secret.length < 32) {
    return new Response(unlockPage({ state: "unconfigured" }), { status: 503, headers: NO_STORE });
  }

  const url = new URL(request.url);

  if (request.method === "POST" && url.pathname === "/unlock") {
    const form = await request.formData();
    const submitted = String(form.get("password") ?? "");
    const to = String(form.get("to") ?? "/");
    const email = normEmail(String(form.get("email") ?? ""));
    if (!email) {
      return new Response(unlockPage({ state: "bad-email", to }), { status: 401, headers: NO_STORE });
    }
    if (!equals(sha256(submitted), sha256(password))) {
      // The password is never logged or echoed back; the email is recorded and returned to its field.
      await recordLogin(request, url, email, "wrong-password");
      return new Response(unlockPage({ state: "wrong", to, email }), { status: 401, headers: NO_STORE });
    }
    await recordLogin(request, url, email, "ok");
    return new Response(null, {
      status: 303,
      headers: {
        // Same-origin paths only, so the form cannot be used as an open redirect.
        location: sameOriginPath(to),
        "set-cookie": `${COOKIE}=${issue(secret)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}`,
        "cache-control": "private, no-store",
      },
    });
  }

  // Unlocked: hand the request on to the app or the static file.
  if (valid(readCookie(request, COOKIE), secret)) return;

  // Everything else gets the unlock screen, including a path that does not resolve — the
  // framework's own 404 references the JS bundle, which would hand the bundle URL to
  // anyone who asked for a path that does not exist.
  return new Response(unlockPage({ state: "locked", to: url.pathname + url.search }), {
    status: 401,
    headers: NO_STORE,
  });
}
