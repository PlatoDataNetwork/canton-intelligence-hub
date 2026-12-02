import { describe, expect, it, vi } from "vitest";
const capture = vi.hoisted(() => ({ pages: [] as HTMLElement[], links: [] as Array<Record<string, unknown>> }));
vi.mock("html2canvas-pro", () => ({ default: async (page: HTMLElement) => {
  capture.pages.push(page);
  return { toDataURL: () => "data:image/jpeg;base64,test" };
} }));
vi.mock("jspdf", () => ({ jsPDF: class {
  internal = { pageSize: { getWidth: () => 595, getHeight: () => 842 } };
  addPage() {} addImage() {} save() {}
  link(_x: number, _y: number, _w: number, _h: number, options: Record<string, unknown>) { capture.links.push(options); }
} }));
import { exportDoc } from "../lib/pdf-export";
describe("Report front matter and navigation", () => {
  it("places full disclosure between cover and contents while retaining closing disclosure", async () => {
    capture.pages.length = 0;
    await exportDoc({ head: "", foot: "", cover: '<div id="cover"></div>', frontMatter: '<h2 id="full-disclosure"></h2>', toc: '<section><h2 id="pp-contents-heading"></h2><ol><li><a href="#section-one">Section one</a></li></ol></section>', body: '<h2 id="section-one"></h2>', disclaimer: '<div id="closing-disclosure"></div>' }, "report");
    expect(capture.pages.map(p => p.querySelector(".pp-content [id]")?.id)).toEqual(["cover", "full-disclosure", "pp-contents-heading", "section-one", "closing-disclosure"]);
  });
  it("does not insert front matter into other exports", async () => {
    capture.pages.length = 0;
    await exportDoc({ head: "", foot: "", cover: "<div></div>", toc: "", body: "<p></p>", disclaimer: "" }, "other");
    expect(capture.pages).toHaveLength(2);
  });
});