import { useEffect, useState } from "react";
import { AgentFab } from "@/agent/AgentFab";

/** Dashboard pages that were renamed: old path -> current path. */
const LEGACY_PATHS: Record<string, string> = { "/showcase": "/spotlight" };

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
      const next = base + "/" + String(e.data.path || "");
      if (next !== window.location.pathname + window.location.search)
        window.history.replaceState(window.history.state, "", next);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [base]);
  return (
    <>
      <style>{`
        html,body{margin:0;padding:0;overflow:hidden;background:var(--background);}
        .canton-frame{position:fixed;top:var(--shell-header-height);left:0;width:100%;height:calc(100dvh - var(--shell-header-height));border:0;margin:0;display:block;background:var(--background);}
        @media(max-width:639px){.canton-frame{top:104px;height:calc(100dvh - 104px);}}
      `}</style>
      <iframe className="canton-frame" src={src} title="Canton Open Intelligence" />
      <AgentFab />
    </>
  );
}
