import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { IntroVideoOverlay } from "@/components/site/IntroVideo";
import teaserVideo from "@/assets/canton-signals-intro-1080.mp4.asset.json";
import deepDiveVideo from "@/assets/canton-deepdive.mp4.asset.json";
import { EXPORT_DISCLOSURE } from "@/lib/public-api/export-disclosure";
import "./document-actions.css";
import { ResearchDeck } from "@/research-deck/ResearchDeck";
import { downloadDeckMarkdown } from "@/research-deck/deck-markdown";

type PdfDocument = { title: string; kicker: string; subtitle: string; meta: string[]; body: string; disclaimer: boolean; reportCover?: boolean; frontMatter?: string; dark?: boolean };
type DocumentTools = {
  CantonDeck?: {
    render: (options: { view: HTMLElement; esc: (text: string) => string; slug: string; isolated: boolean }) => (() => void) | undefined;
    download: (slug: string, esc: (text: string) => string, disclosure: string[]) => Promise<void>;
  };
  CantonPDF?: { doc: (options: PdfDocument) => Promise<void> };
};
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

function DeckPreview({ slug }: { slug: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(1);
  useEffect(() => {
    const view = ref.current;
    if (!view || slug === 'canton-network-ecosystem-deep-dive') return;
    return (window as Window & DocumentTools).CantonDeck?.render({ view, esc: escapeHtml, slug, isolated: true });
  }, [slug]);
  return slug === 'canton-network-ecosystem-deep-dive' ? <div className="document-research-deck"><ResearchDeck current={slide} print={false} published onNavigate={setSlide} /></div> : <div ref={ref} />;
}

/** React controls mounted into the legacy paper's dedicated, otherwise empty action slot. */
export function DocumentActions({ path }: { path: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState<"paper" | "deck" | "teaser" | "deepdive" | null>(null);
  const [paper, setPaper] = useState("");
  const [busy, setBusy] = useState<"paper" | "deck" | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setOpen(null);
    const root = document.querySelector(".ci-main");
    if (!root) return;
    const sync = () => setSlot(root.querySelector<HTMLElement>("[data-document-actions]"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [path]);
  if (!slot?.isConnected) return null;
  const slug = slot.dataset['documentActions'] ?? "canton-network-ecosystem-deep-dive";
  const page = slot.closest(".wp-page");
  const showPaper = () => {
    const cover = page?.querySelector(".wp-cover")?.cloneNode(true) as HTMLElement | undefined;
    cover?.querySelector(".wp-actions")?.remove();
    const article = page?.querySelector(".wp-article")?.cloneNode(true) as HTMLElement | undefined;
    article?.querySelectorAll("[data-power25]").forEach(slot => { slot.replaceChildren(); });
    const contents = page?.querySelector(".wp-toc")?.cloneNode(true) as HTMLElement | undefined;
    const front = page?.querySelector(".wp-front-disclaimer")?.outerHTML ?? "";
    setPaper(`${cover?.outerHTML ?? ""}${front}${contents?.outerHTML ?? ""}<div class="wp-article">${article?.innerHTML ?? ""}</div>`);
    setOpen("paper");
  };
  const download = async (kind: "paper" | "deck") => {
    if (busy) return;
    setBusy(kind); setError("");
    try {
      const tools = window as Window & DocumentTools;
      if (kind === "deck") {
        if (slug === 'canton-network-ecosystem-deep-dive') {
          const response = await fetch('/api/public/whitepaper-pdf?slug=canton-deep-research-deck');
          if (!response.ok) throw new Error('The deck could not be downloaded. Please try again.');
          const url = URL.createObjectURL(await response.blob());
          const link = document.createElement('a');
          link.href = url; link.download = 'Canton-Deep-Research-Deck-Dark.pdf'; link.click();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          return;
        }
        if (!tools.CantonDeck) throw new Error("The deck is still loading. Please try again.");
        await tools.CantonDeck.download(slug, escapeHtml, EXPORT_DISCLOSURE.split("\n\n"));
      } else {
        if (!tools.CantonPDF || !page) throw new Error("The white paper is still loading. Please try again.");
        const body = page.querySelector(".wp-article")?.cloneNode(true) as HTMLElement | undefined;
        body?.querySelectorAll("[data-power25]").forEach(slot => slot.remove());
        const disclaimer = body?.querySelector("#wp-disclaimer");
        if (disclaimer) { while (disclaimer.nextSibling) disclaimer.nextSibling.remove(); disclaimer.remove(); }
        await tools.CantonPDF.doc({
          title: page.querySelector("h1")?.innerHTML ?? "Canton Network Ecosystem",
          kicker: "Canton Signals · White Paper",
          subtitle: page.querySelector(".wp-subtitle")?.textContent ?? "",
          meta: ["Updated Dec 2, 2026", "Published November 11, 2026", "Dark edition"],
          reportCover: true,
          dark: true,
          frontMatter: page.querySelector(".wp-front-disclaimer")?.innerHTML ?? "",
          body: `${body?.innerHTML ?? ""}<h2>Research Disclaimer &amp; Important Disclosures</h2>${EXPORT_DISCLOSURE.split("\n\n").map(p => `<p>${escapeHtml(p)}</p>`).join("")}`,
          disclaimer: false,
        });
      }
    } catch (e) { setError(e instanceof Error ? e.message : "The download failed. Please try again."); }
    finally { setBusy(null); }
  };
  return <>
    {createPortal(<div className="document-actions">
      <Button variant="outline" className="document-action" onClick={showPaper}>Whitepaper</Button>
      <Button variant="outline" className="document-action" onClick={() => setOpen("deck")}>Deck</Button>
      <Button variant="outline" className="document-action" title="Download the dark white paper" disabled={!!busy} onClick={() => void download("paper")}>{busy === "paper" ? "Preparing…" : "Download WP"}</Button>
      <Button variant="outline" className="document-action" title="Download the dark deck" disabled={!!busy} onClick={() => void download("deck")}>{busy === "deck" ? "Preparing…" : "Download Deck"}</Button>
      {slug === 'canton-network-ecosystem-deep-dive' && <Button variant="outline" className="document-action" title="Download the deck as Markdown" onClick={downloadDeckMarkdown}>Download .md</Button>}
      <Button variant="outline" className="document-action" onClick={() => setOpen("teaser")}>Video Teaser</Button>
      <Button variant="outline" className="document-action" onClick={() => setOpen("deepdive")}>Video Deep Dive</Button>
      {error && <p className="document-action-note" role="alert">{error}</p>}
    </div>, slot)}
    <Dialog open={open === "paper" || open === "deck"} onOpenChange={(value) => { if (!value) setOpen(null); }}>
      <DialogContent className="document-dialog" aria-describedby={undefined}>
        <DialogTitle className="document-dialog-heading">{open === "deck" ? "Canton Deep Research Deck" : "Canton Signals — White Paper"}</DialogTitle>
        <div className={open === "deck" && slug === "canton-network-ecosystem-deep-dive" ? "document-dialog-scroll" : "document-dialog-scroll ci-host"}>
          {open === "deck" ? <DeckPreview slug={slug} /> : <div onClick={event => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const link = target.closest<HTMLAnchorElement>("[data-wp-target]");
            if (!link) return;
            event.preventDefault();
            const id = link.dataset['wpTarget'];
            if (!id) return;
            event.currentTarget.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({ block: "start", behavior: "auto" });
          }} dangerouslySetInnerHTML={{ __html: paper }} />}
        </div>
      </DialogContent>
    </Dialog>
    <IntroVideoOverlay open={open === "teaser" || open === "deepdive"} onClose={() => setOpen(null)} src={open === "deepdive" ? deepDiveVideo.url : teaserVideo.url} shareUrl={open === "deepdive" ? "https://canton.w3ai.io/deepdive" : "https://canton.w3ai.io/video"} />
  </>;
}