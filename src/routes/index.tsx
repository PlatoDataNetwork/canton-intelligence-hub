import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Canton Intelligence" },
      { name: "description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:title", content: "Infiniti Signals — Vertical Intelligence for Canton Network" },
      { property: "og:description", content: "Vertical Intelligence. Vertical AI. Canton Network." },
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
      <style>{`
        html,body{margin:0;padding:0;overflow:hidden;background:#0b0b0c;}
        .canton-frame{position:fixed;top:53px;left:0;width:100vw;height:calc(100vh - 53px);height:calc(100dvh - 53px);border:0;margin:0;display:block;background:#0b0b0c;}
        @media (max-width:640px){.canton-frame{top:45px;height:calc(100vh - 45px);height:calc(100dvh - 45px);}}
      `}</style>
      <iframe
        className="canton-frame"
        src="/canton/index.html?v=18"
        title="Canton Intelligence"
      />
    </>
  );
}
