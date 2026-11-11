import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Canton Intelligence" },
      { name: "description", content: "Canton Intelligence — Ecosystem Command Center." },
      { property: "og:title", content: "Canton Intelligence" },
      { property: "og:description", content: "Canton Intelligence — Ecosystem Command Center." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <>
      <style>{`html,body{margin:0;padding:0;overflow:hidden;background:#0b0b0c;}`}</style>
      <iframe
        src="/canton/index.html"
        title="Canton Intelligence"
        style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", border: "none", margin: 0, display: "block", background: "#0b0b0c" }}
      />
    </>
  );
}
