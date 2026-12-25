import { useEffect, useMemo, useRef, useState } from "react";
import { Bars, Card, Failed, Loading, useTheme, useWidth } from "./charts";
import { useRegistry, type Company, type Edge, type Registry } from "./data";
import { countBy, num, type Insight, type NetState } from "./model";
import type { ViewProps } from "./views";

export const KIND_LABEL: Record<string, string> = { same_legal_entity: "Same legal entity", shares_domain: "Shares a web domain", mentioned_in_profile: "Named in a profile", co_announced: "Announced together", canton_network: "Listed as part of Canton" };
type Node = { c: Company; x: number; y: number; n: number };

/** A small spring layout. The start positions are fixed, so the same companies always land in the same place. */
function place(list: Company[], edges: Edge[]): Node[] {
  const deg = new Map<string, number>(); for (const e of edges) { deg.set(e.a, (deg.get(e.a) ?? 0) + 1); deg.set(e.b, (deg.get(e.b) ?? 0) + 1); }
  const nodes: Node[] = list.filter((c) => deg.has(c.id)).map((c, i) => ({ c, n: deg.get(c.id)!, x: Math.cos(i * 2.39996) * Math.sqrt(i + 1) * 14, y: Math.sin(i * 2.39996) * Math.sqrt(i + 1) * 14 }));
  const at = new Map(nodes.map((n, i) => [n.c.id, i])), links = edges.map((e) => [at.get(e.a), at.get(e.b)] as const).filter((l): l is readonly [number, number] => l[0] !== undefined && l[1] !== undefined);
  const dx = new Float64Array(nodes.length), dy = new Float64Array(nodes.length);
  for (let step = 0; step < 220; step++) {
    const heat = 9 * (1 - step / 220) + 0.3; dx.fill(0); dy.fill(0);
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]!; dx[i]! -= a.x * 0.035; dy[i]! -= a.y * 0.035;
      for (let j = i + 1; j < nodes.length; j++) { const b = nodes[j]!, x = a.x - b.x, y = a.y - b.y, d = x * x + y * y + 0.5; if (d > 40_000) continue; const f = 260 / d; dx[i]! += x * f; dy[i]! += y * f; dx[j]! -= x * f; dy[j]! -= y * f; }
    }
    for (const [i, j] of links) { const a = nodes[i]!, b = nodes[j]!, x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y) || 1, f = (d - 26) * 0.08; dx[i]! += (x / d) * f; dy[i]! += (y / d) * f; dx[j]! -= (x / d) * f; dy[j]! -= (y / d) * f; }
    nodes.forEach((n, i) => { const l = Math.hypot(dx[i]!, dy[i]!) || 1, m = Math.min(l, heat); n.x += (dx[i]! / l) * m; n.y += (dy[i]! / l) * m; });
  }
  return nodes;
}

function Graph({ nodes, edges, on, selected, onSelect }: { nodes: Node[]; edges: Edge[]; on: Set<string>; selected?: string | undefined; onSelect: (id: string) => void }) {
  const [wrap, w] = useWidth<HTMLDivElement>(), ref = useRef<HTMLCanvasElement>(null), theme = useTheme(), h = Math.round(Math.min(560, Math.max(320, w * 0.62)));
  const [hover, setHover] = useState<Node | null>(null);
  const box = useMemo(() => { const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }, [nodes]);
  const px = (n: Node) => [18 + ((n.x - box.x0) / (box.x1 - box.x0 || 1)) * (w - 36), 18 + ((n.y - box.y0) / (box.y1 - box.y0 || 1)) * (h - 36)] as const, focus = hover?.c.id ?? selected;
  useEffect(() => {
    const c = ref.current, g = c?.getContext("2d"); if (!c || !g || !w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const css = getComputedStyle(c), v = (k: string) => css.getPropertyValue(k).trim(), by = new Map(nodes.map((n) => [n.c.id, n])), near = new Set<string>(focus ? [focus] : []);
    if (focus) for (const e of edges) { if (e.a === focus) near.add(e.b); if (e.b === focus) near.add(e.a); }
    for (const e of edges) { const a = by.get(e.a), b = by.get(e.b); if (!a || !b) continue; const hot = focus && (e.a === focus || e.b === focus), lit = on.has(e.a) && on.has(e.b); g.globalAlpha = hot ? 1 : focus ? 0.12 : lit ? 0.55 : 0.14; g.strokeStyle = hot ? v("--ink2") : v("--ink3"); g.lineWidth = hot ? 1.6 : 1; g.beginPath(); g.moveTo(...px(a)); g.lineTo(...px(b)); g.stroke(); }
    for (const n of nodes) { const [x, y] = px(n), lit = focus ? near.has(n.c.id) : on.has(n.c.id); g.globalAlpha = lit ? 1 : 0.2; g.fillStyle = lit ? v("--nx-accent") : v("--ink3"); g.beginPath(); g.arc(x, y, 2.6 + Math.sqrt(n.n) * 1.5, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.font = `12px ${css.fontFamily}`; g.textBaseline = "middle"; g.lineWidth = 3; g.strokeStyle = v("--panel"); g.fillStyle = v("--ink");
    const names = focus ? nodes.filter((n) => near.has(n.c.id)).slice(0, 24) : nodes.filter((n) => on.has(n.c.id)).sort((a, b) => b.n - a.n).slice(0, w < 600 ? 5 : 12), taken: [number, number, number][] = [];
    for (const n of names) { const [x, y] = px(n), wide = g.measureText(n.c.name).width, left = x + 9 + wide > w ? x - 9 - wide : x + 9; if (n.c.id !== focus && taken.some(([a, b, c2]) => Math.abs(b - y) < 14 && left < a + c2 + 6 && left + wide + 6 > a)) continue; taken.push([left, y, wide]); g.strokeText(n.c.name, left, y); g.fillText(n.c.name, left, y); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- px depends on box, w and h
  }, [nodes, edges, on, w, h, focus, theme, box]);
  const find = (e: { clientX: number; clientY: number }, reach: number) => { const b = ref.current?.getBoundingClientRect(); if (!b) return null; let best: Node | null = null, far = reach * reach; for (const n of nodes) { const [x, y] = px(n), q = (x - e.clientX + b.left) ** 2 + (y - e.clientY + b.top) ** 2; if (q < far) { far = q; best = n; } } return best; };
  return <div ref={wrap}><canvas ref={ref} style={{ width: "100%", height: h, display: "block", cursor: hover ? "pointer" : "default" }} role="img" aria-label={`${num(nodes.length)} connected companies. The list of most connected companies holds the same records.`}
    onPointerMove={(e) => { if (e.pointerType === "mouse") setHover(find(e, 14)); }} onPointerLeave={() => setHover(null)} onClick={(e) => { const n = find(e, 18); if (n) onSelect(n.c.id); }} /></div>;
}

export function ecosystemInsights(r: Registry, s: NetState): Insight[] {
  const find = (s.q ?? "").toLowerCase(), shown = r.projects.filter((c) => (!s.cat || c.categories?.includes(s.cat)) && (!find || c.name.toLowerCase().includes(find))), ids = new Set(shown.map((c) => c.id));
  if (shown.length < 3) return [];
  const edges = r.relationships.filter((e) => e.kind !== "canton_network"), ends = edges.flatMap((e) => [e.a, e.b]).filter((id) => ids.has(id)), top = countBy(ends, (x) => x, (id) => shown.find((c) => c.id === id)?.name ?? id), who = s.cat || find ? "matching companies" : "registry companies", out: Insight[] = [];
  if (top[0]) out.push({ id: "c-top", lead: top[0].label, body: `The most connected of the ${num(shown.length)} ${who}, with ${num(top[0].value)} evidenced links.`, patch: { sel: { kind: "project", id: top[0].key } }, action: "See the evidence" });
  out.push({ id: "c-alone", lead: `${num(shown.length - top.length)} unlinked`, body: `${num(shown.length - top.length)} of the ${num(shown.length)} ${who} have no evidenced link to another company in the registry. That can be a gap in the public record rather than a lack of partners.` });
  const kinds = countBy(edges.filter((e) => ids.has(e.a) || ids.has(e.b)), (e) => e.kind, (k) => KIND_LABEL[k] ?? k);
  if (kinds[0]) out.push({ id: "c-kind", lead: kinds[0].label, body: `The most common kind of evidence, behind ${num(kinds[0].value)} of ${num(kinds.reduce((a, k) => a + k.value, 0))} links here.` });
  return out;
}

export function EcosystemView({ s, go }: ViewProps) {
  const q = useRegistry(true), r = q.data;
  const edges = useMemo(() => r?.relationships.filter((e) => e.kind !== "canton_network") ?? [], [r]), nodes = useMemo(() => (r ? place(r.projects, edges) : []), [r, edges]);
  const has = (c: Company, cat: string | undefined, find: string) => (!cat || !!c.categories?.includes(cat)) && (!find || c.name.toLowerCase().includes(find));
  const find = (s.q ?? "").toLowerCase(), shown = useMemo(() => r?.projects.filter((c) => has(c, s.cat, find)) ?? [], [r, s.cat, find]), on = useMemo(() => new Set(shown.map((c) => c.id)), [shown]);
  if (q.isPending) return <Loading label="Loading the company registry" tall />;
  if (!r) return <Failed what="The company registry" retry={() => void q.refetch()} />;
  const deg = new Map(nodes.map((n) => [n.c.id, n.n])), cats = countBy(r.projects.filter((c) => has(c, undefined, find)).flatMap((c) => c.categories ?? []), (c) => c), touching = edges.filter((e) => on.has(e.a) || on.has(e.b));
  const pick = (id: string) => go({ sel: { kind: "project", id } }), chosen = s.sel?.kind === "project" ? s.sel.id : undefined;
  return <div className="nx-grid">
    <Card title="How Canton companies connect" wide note={`${num(nodes.length)} of ${num(r.projects.length)} registry companies have at least one evidenced link to another. Simply being listed on Canton is not counted. Registry snapshot of ${r.generated}.`}><Graph nodes={nodes} edges={edges} on={on} selected={chosen} onSelect={pick} /></Card>
    <Card title="Most connected" note="By number of evidenced links."><Bars groups={shown.map((c) => ({ key: c.id, label: c.name, value: deg.get(c.id) ?? 0 })).filter((g) => g.value || find || s.cat).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))} share={false} onPick={pick} selected={chosen} limit={10} empty="No company matches. Remove a filter." /></Card>
    <Card title="Category" note="A company can be in several."><Bars groups={cats} share={false} selected={s.cat} onPick={(k) => go({ cat: s.cat === k ? null : k })} limit={10} /></Card>
    <Card title="Kind of evidence" note="For the companies in view."><Bars groups={countBy(touching, (e) => e.kind, (k) => KIND_LABEL[k] ?? k)} empty="No evidenced links for these companies." /></Card>
  </div>;
}
