import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { DocParts } from "@/lib/pdf-export";

type PaperOptions = { title: string; body: string; frontMatter: string; theme?: "light" | "dark" };

function pdfTools() {
  const exportDoc = vi.fn(async (_parts: DocParts, _filename: string) => {});
  const host = {
    CantonPdfExport: async () => ({ exportDoc }),
    CantonPDF: undefined as { doc: (options: PaperOptions) => Promise<void> } | undefined,
  };
  const source = readFileSync("public/canton/pdf.js", "utf8");
  new Function("window", "document", source)(host, document);
  const tools = host.CantonPDF;
  if (!tools) throw new Error("PDF tools missing");
  return { tools, exportDoc };
}

describe("White paper download editions", () => {
  it.each(["dark", "light"] as const)("exports the selected %s edition with a distinct filename and complete content", async theme => {
    const { tools, exportDoc } = pdfTools();
    await tools.doc({ title: "Canton Network Ecosystem", body: '<h2 id="network">Network</h2><p>Research body</p>', frontMatter: "Full disclosure", theme });
    expect(exportDoc).toHaveBeenCalledWith(expect.objectContaining({ theme, frontMatter: "Full disclosure", body: '<h2 id="network">Network</h2><p>Research body</p>' }), `Canton-Network-Ecosystem-${theme === "dark" ? "Dark" : "Light"}`);
  });
  it("keeps existing exports unchanged when no edition was selected", async () => {
    const { tools, exportDoc } = pdfTools();
    await tools.doc({ title: "Other Research", body: "<p>Research</p>", frontMatter: "" });
    const call = exportDoc.mock.calls[0];
    if (!call) throw new Error("No export");
    expect(call[0]).not.toHaveProperty("theme");
    expect(call[1]).toBe("Other-Research");
  });
});