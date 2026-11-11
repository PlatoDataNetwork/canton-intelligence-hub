import type { Config } from "./company";

/** Inline script for <head>: applies the brand accent and the saved Dark/White choice before first paint. */
export function bootScript(cfg: Config) {
  const accent = cfg.accent
    ? `r.style.setProperty("--accent-d",${JSON.stringify(cfg.accent.dark)});r.style.setProperty("--accent-l",${JSON.stringify(cfg.accent.light)});`
    : "";
  // The second brand variable, set the same way and for the same reason: before first paint, so the
  // chrome never flashes white and then turn brand-coloured. Absent, dash.css keeps its own defaults.
  const chrome = cfg.chrome
    ? `r.style.setProperty("--solid-d",${JSON.stringify(cfg.chrome.dark)});r.style.setProperty("--solid-l",${JSON.stringify(cfg.chrome.light)});r.style.setProperty("--on-solid-d",${JSON.stringify(cfg.chrome.onDark)});r.style.setProperty("--on-solid-l",${JSON.stringify(cfg.chrome.onLight)});`
    : "";
  return `(function(r){${accent}${chrome}try{var v=localStorage.getItem(${JSON.stringify(cfg.key + "-look")});if(v==="white"||v==="dark")r.dataset.look=v}catch(e){}})(document.documentElement)`;
}
