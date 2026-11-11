import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Canton Intelligence" },
      { name: "description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:title", content: "Canton Intelligence" },
      { property: "og:description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton-ecosystem-compass.lovable.app/og-image.png" },
      { name: "twitter:image", content: "https://canton-ecosystem-compass.lovable.app/og-image.png" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <>
      <style>{`html,body{margin:0;padding:0;overflow:hidden;background:#0b0b0c;} :root{--pb-h:53px} @media (max-width:640px){:root{--pb-h:45px}}`}</style>
      <iframe
        src="/canton/index.html"
        title="Canton Intelligence"
        style={{ position: "fixed", top: "var(--pb-h, 53px)", left: 0, width: "100vw", height: "calc(100vh - var(--pb-h, 53px))", border: "none", margin: 0, display: "block", background: "#0b0b0c" }}
      />
    </>
  );
}
