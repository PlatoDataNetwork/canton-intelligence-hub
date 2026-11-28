import { dashboardHref } from "@/lib/dashboard-path";
import { useEffect, useState } from "react";
import { AgentFab } from "@/agent/AgentFab";
import mobileCss from "@/mobile.css?url";

/** Dashboard pages that were renamed: old path -> current path. */
const LEGACY_PATHS: Record<string, string> = { "/spotlight": "/showcase" };

/** Hosts the static dashboard and mirrors its in-frame page to the address bar. */
export function CantonFrame({ initialPath, base = "" }: { initialPath: string; base?: string }) {
  const [src] = useState(() => {
    const p = initialPath.replace(/^\//, "");
    const [path = "", qs] = p.split("?");
    const seg = path.split("/")[0] ?? "";
    const alias = LEGACY_PATHS["/" + seg];
    const canon = alias ? alias.replace(/^\//, "") + path.slice(seg.length) : path;
    return `/canton/index.html?v=78#/${canon}${qs ? "?" + qs : ""}`;
  });
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "ci:route") return;
      const next = dashboardHref(String(e.data.path || ""));
      if (next !== window.location.pathname + window.location.search)
        window.history.replaceState(window.history.state, "", next);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [base]);
  return (
    <>
      <style>{`
        html,body{margin:0;padding:0;overflow:hidden;background:#0b0b0c;}
        :root{--z:1}
        @media (min-width:1600px){:root{--z:1.08}}
        @media (min-width:1900px){:root{--z:1.18}}
        @media (min-width:2300px){:root{--z:1.32}}
        @media (min-width:2800px){:root{--z:1.5}}
        .canton-frame{position:fixed;top:calc(53px * var(--z));left:0;width:100vw;height:calc(100vh - 53px * var(--z));height:calc(100dvh - 53px * var(--z));border:0;margin:0;display:block;background:#0b0b0c;}
        @media (max-width:640px){.canton-frame{top:calc(45px * var(--z));height:calc(100vh - 45px * var(--z));height:calc(100dvh - 45px * var(--z));}}
      `}</style>
      <iframe className="canton-frame" src={src} title="Canton Signals" onLoad={(event) => {
        const doc = event.currentTarget.contentDocument;
        if (!doc || doc.getElementById("mobile-shell-styles")) return;
        const link = doc.createElement("link");
        link.id = "mobile-shell-styles"; link.rel = "stylesheet"; link.href = mobileCss;
        doc.head.appendChild(link);
      }} />
      <AgentFab />
    </>
  );
}
