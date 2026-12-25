/**
 * A small layer over jsPDF that writes real text with a structure tree (headings, lists, a table, links with
 * descriptions), a language and a title, so a screen reader can follow the page. jsPDF has no tagging of its own.
 */
import type { jsPDF } from "jspdf";

type Node = { tag: string; kids: (Node | { mcid: number } | { link: number })[]; attr?: string; id?: number };
type Annot = { rect: number[]; url: string; label: string; node: Node; id?: number };
type Internals = {
  write: (s: string) => void; out: (s: string) => void; newObjectDeferred: () => number; newObjectDeferredBegin: (id: number, out: boolean) => void;
  events: { subscribe: (e: string, f: () => void) => void }; pageSize: { getHeight: () => number };
};
const hex = (s: string) => `<FEFF${[...Array(s.length).keys()].map((i) => s.charCodeAt(i).toString(16).padStart(4, "0")).join("").toUpperCase()}>`;
const uri = (u: string) => new URL(u).href.replace(/[\\()]/g, (c) => `\\${c}`);

export function tagged(pdf: jsPDF, title: string) {
  const io = pdf.internal as unknown as Internals, root: Node = { tag: "Document", kids: [] }, owners: Node[] = [], annots: Annot[] = [], all: Node[] = [];
  let treeId = 0, parentsId = 0;
  const walk = (n: Node) => { all.push(n); for (const k of n.kids) if ("tag" in k) walk(k); };
  pdf.setProperties({ title, author: "Canton Signals", subject: "Company briefing", creator: "Canton Signals" }); pdf.setLanguage("en-US"); pdf.viewerPreferences({ DisplayDocTitle: true }, true);
  io.events.subscribe("putPage", () => {
    all.length = 0; walk(root); treeId = io.newObjectDeferred(); parentsId = io.newObjectDeferred();
    for (const n of all) n.id = io.newObjectDeferred(); for (const a of annots) a.id = io.newObjectDeferred();
    io.out(`/StructParents 0 /Tabs /S /Annots [${annots.map((a) => `${a.id} 0 R`).join(" ")}]`);
  });
  io.events.subscribe("postPutResources", () => {
    const obj = (id: number, body: string) => { io.newObjectDeferredBegin(id, true); io.out(body); io.out("endobj"); };
    const parent = new Map<Node, number>([[root, treeId]]); for (const n of all) for (const k of n.kids) if ("tag" in k) parent.set(k, n.id!);
    obj(treeId, `<</Type /StructTreeRoot /K ${root.id} 0 R /ParentTree ${parentsId} 0 R /ParentTreeNextKey ${annots.length + 1}>>`);
    obj(parentsId, `<</Nums [0 [${owners.map((n) => `${n.id} 0 R`).join(" ")}] ${annots.map((a, i) => `${i + 1} ${a.node.id} 0 R`).join(" ")}]>>`);
    for (const n of all) obj(n.id!, `<</Type /StructElem /S /${n.tag} /P ${parent.get(n)} 0 R /Pg 3 0 R ${n.attr ?? ""} /K [${n.kids.map((k) => ("tag" in k ? `${k.id} 0 R` : "mcid" in k ? k.mcid : `<</Type /OBJR /Obj ${annots[k.link]!.id} 0 R>>`)).join(" ")}]>>`);
    annots.forEach((a, i) => obj(a.id!, `<</Type /Annot /Subtype /Link /F 4 /Border [0 0 0] /Rect [${a.rect.map((x) => x.toFixed(2)).join(" ")}] /StructParent ${i + 1} /Contents ${hex(a.label)} /A <</S /URI /URI (${uri(a.url)})>>>>`));
  });
  io.events.subscribe("putCatalog", () => io.out(`/MarkInfo <</Marked true>> /StructTreeRoot ${treeId} 0 R`));
  return {
    root,
    add(parent: Node, tag: string, attr?: string): Node { const n: Node = { tag, kids: [], ...(attr ? { attr } : {}) }; parent.kids.push(n); return n; },
    /** Draws content that belongs to a node. */
    mark(n: Node, draw: () => void) { const mcid = owners.push(n) - 1; n.kids.push({ mcid }); io.write(`/${n.tag} <</MCID ${mcid}>> BDC`); draw(); io.write("EMC"); },
    /** Draws decoration that a screen reader should skip. */
    decor(draw: () => void) { io.write("/Artifact BMC"); draw(); io.write("EMC"); },
    link(n: Node, x: number, top: number, w: number, h: number, url: string, label: string) { const H = io.pageSize.getHeight(); n.kids.push({ link: annots.push({ rect: [x, H - top - h, x + w, H - top], url, label, node: n }) - 1 }); },
  };
}
