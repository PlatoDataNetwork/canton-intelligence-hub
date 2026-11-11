import { useEffect, useState } from "react";

/** Hosts the static dashboard and mirrors its in-frame page to the address bar. */
export function CantonFrame({ initialPath }: { initialPath: string }) {
  const [src] = useState(() => `/canton/index.html?v=22#/${initialPath.replace(/^\//, "")}`);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "ci:route") return;
      const next = "/" + String(e.data.path || "");
      if (next !== window.location.pathname + window.location.search)
        window.history.replaceState(window.history.state, "", next);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return (
    <>
      <style>{`
        html,body{margin:0;padding:0;overflow:hidden;background:#0b0b0c;}
        .canton-frame{position:fixed;top:53px;left:0;width:100vw;height:calc(100vh - 53px);height:calc(100dvh - 53px);border:0;margin:0;display:block;background:#0b0b0c;}
        @media (max-width:640px){.canton-frame{top:45px;height:calc(100vh - 45px);height:calc(100dvh - 45px);}}
      `}</style>
      <iframe className="canton-frame" src={src} title="Canton Intelligence" />
    </>
  );
}
