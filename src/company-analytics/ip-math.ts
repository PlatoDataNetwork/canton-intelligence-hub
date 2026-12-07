export type ParsedIp = { family: 4 | 6; value: bigint; bits: number };
export type VerifiedNetwork = { company_slug: string; cidr: string };
export type RegistryMatch = { id: string; name: string; aliases?: string[] };

function ipv4(input: string): ParsedIp | null {
  const parts = input.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p))) return null;
  const numbers = parts.map(Number);
  if (numbers.some((n) => n < 0 || n > 255)) return null;
  return { family: 4, value: numbers.reduce((value, n) => value * 256n + BigInt(n), 0n), bits: 32 };
}

function hexPieces(input: string): number[] | null {
  if (!input) return [];
  const parts = input.split(":");
  const out: number[] = [];
  for (const part of parts) {
    if (part.includes(".")) {
      if (part !== parts.at(-1)) return null;
      const parsed = ipv4(part);
      if (!parsed) return null;
      out.push(Number((parsed.value >> 16n) & 0xffffn), Number(parsed.value & 0xffffn));
    } else {
      if (!/^[\da-f]{1,4}$/i.test(part)) return null;
      out.push(Number.parseInt(part, 16));
    }
  }
  return out;
}

function ipv6(input: string): ParsedIp | null {
  if (!/^[:\da-f.]+$/i.test(input)) return null;
  const halves = input.split("::");
  if (halves.length > 2) return null;
  const head = hexPieces(halves[0] ?? "");
  const tail = hexPieces(halves[1] ?? "");
  if (!head || !tail) return null;
  if (halves.length === 1 && head.length !== 8) return null;
  if (halves.length === 2 && head.length + tail.length >= 8) return null;
  const missing = halves.length === 2 ? 8 - head.length - tail.length : 0;
  const pieces = [...head, ...Array.from({ length: missing }, () => 0), ...tail];
  if (pieces.length !== 8) return null;
  return { family: 6, value: pieces.reduce((value, n) => (value << 16n) + BigInt(n), 0n), bits: 128 };
}

export function parseIp(raw: string): ParsedIp | null {
  let input = raw.trim().toLowerCase();
  if (input.startsWith("[") && input.includes("]")) input = input.slice(1, input.indexOf("]"));
  input = input.split("%")[0] ?? "";
  const mapped = input.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped?.[1]) return ipv4(mapped[1]);
  if (input.includes(":")) return ipv6(input);
  return ipv4(input);
}

function formatIpv6(value: bigint): string {
  const parts = Array.from({ length: 8 }, (_, index) => Number((value >> BigInt((7 - index) * 16)) & 0xffffn).toString(16));
  let bestStart = -1;
  let bestLength = 0;
  for (let i = 0; i < 8;) {
    if (parts[i] !== "0") { i += 1; continue; }
    let end = i;
    while (end < 8 && parts[end] === "0") end += 1;
    if (end - i > bestLength && end - i >= 2) { bestStart = i; bestLength = end - i; }
    i = end;
  }
  if (bestStart < 0) return parts.join(":");
  const left = parts.slice(0, bestStart).join(":");
  const right = parts.slice(bestStart + bestLength).join(":");
  return `${left}::${right}`;
}

export function formatIp(parsed: ParsedIp): string {
  if (parsed.family === 6) return formatIpv6(parsed.value);
  return [24, 16, 8, 0].map((shift) => Number((parsed.value >> BigInt(shift)) & 255n)).join(".");
}

export function networkPrefix(raw: string): string | null {
  const parsed = parseIp(raw);
  if (!parsed) return null;
  const prefix = parsed.family === 4 ? 24 : 48;
  const shift = BigInt(parsed.bits - prefix);
  return `${formatIp({ ...parsed, value: (parsed.value >> shift) << shift })}/${prefix}`;
}

export function cidrContains(cidr: string, rawIp: string): boolean {
  const [address, rawPrefix, extra] = cidr.trim().split("/");
  const parsedAddress = address ? parseIp(address) : null;
  const parsedIp = parseIp(rawIp);
  if (!parsedAddress || !parsedIp || extra !== undefined || parsedAddress.family !== parsedIp.family) return false;
  const prefix = Number(rawPrefix);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > parsedAddress.bits) return false;
  const shift = BigInt(parsedAddress.bits - prefix);
  return (parsedAddress.value >> shift) === (parsedIp.value >> shift);
}

export function isPublicIp(raw: string): boolean {
  const parsed = parseIp(raw);
  if (!parsed) return false;
  if (parsed.family === 6) {
    const first = Number((parsed.value >> 112n) & 0xffffn);
    const second = Number((parsed.value >> 96n) & 0xffffn);
    if (parsed.value === 0n || parsed.value === 1n) return false;
    if ((first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00) return false;
    return !(first === 0x2001 && second === 0x0db8);
  }
  const [a = 0, b = 0, c = 0] = formatIp(parsed).split(".").map(Number);
  if ([0, 10, 127].includes(a) || a >= 224) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 192 && b === 88 && c === 99) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}

export function validCidr(cidr: string): boolean {
  const [address, rawPrefix, extra] = cidr.trim().split("/");
  const parsed = address ? parseIp(address) : null;
  if (!parsed || extra !== undefined || !/^\d{1,3}$/.test(rawPrefix ?? "")) return false;
  const prefix = Number(rawPrefix);
  return prefix >= 0 && prefix <= parsed.bits;
}

export function bestVerifiedMatch(rawIp: string, networks: VerifiedNetwork[]): VerifiedNetwork | null {
  return networks
    .filter((network) => cidrContains(network.cidr, rawIp))
    .sort((a, b) => Number(b.cidr.split("/")[1]) - Number(a.cidr.split("/")[1]))[0] ?? null;
}

const LEGAL_WORDS = new Set(["inc", "llc", "ltd", "limited", "corp", "corporation", "company", "co", "gmbh", "ag", "sas", "plc", "holdings"]);
export function normalizeOrganization(input: string): string {
  return input.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((word) => word && !LEGAL_WORDS.has(word)).join(" ");
}

export function matchRegistryOrganization(organization: string, companies: RegistryMatch[]): RegistryMatch | null {
  const org = normalizeOrganization(organization);
  if (org.length < 4) return null;
  const matches = new Map<string, { company: RegistryMatch; length: number }>();
  for (const company of companies) {
    for (const candidate of [company.name, ...(company.aliases ?? [])]) {
      const name = normalizeOrganization(candidate);
      if (name.length < 4) continue;
      const found = org === name || org.startsWith(`${name} `) || org.endsWith(` ${name}`) || org.includes(` ${name} `);
      const prior = matches.get(company.id);
      if (found && (!prior || name.length > prior.length)) matches.set(company.id, { company, length: name.length });
    }
  }
  return [...matches.values()].sort((a, b) => b.length - a.length)[0]?.company ?? null;
}
