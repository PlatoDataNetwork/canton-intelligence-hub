export type Theme = "dark" | "light";
export const resolveTheme = (saved: string | null): Theme => saved === "light" ? "light" : "dark";
export const THEME_BOOTSTRAP = `(()=>{let t="dark";try{t=localStorage.getItem("ci-theme")==="light"?"light":"dark"}catch{}document.documentElement.dataset["theme"]=t;document.documentElement.classList.toggle("dark",t==="dark");document.documentElement.style.colorScheme=t})()`;

export function applyTheme(theme: Theme) {
  document.documentElement.dataset["theme"] = theme;
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
  try { localStorage.setItem("ci-theme", theme); } catch { /* preference remains in memory */ }
  window.dispatchEvent(new Event("ci:theme-change"));
}