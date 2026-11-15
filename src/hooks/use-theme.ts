import { useEffect, useState } from "react";
import { applyTheme, resolveTheme, type Theme } from "@/lib/theme";

export function useTheme() {
  const [theme, setTheme] = useState<Theme>("dark");
  useEffect(() => {
    const sync = () => setTheme(resolveTheme(document.documentElement.dataset["theme"] ?? null));
    const storage = (event: StorageEvent) => { if (event.key === "ci-theme") applyTheme(resolveTheme(event.newValue)); };
    sync();
    window.addEventListener("ci:theme-change", sync);
    window.addEventListener("storage", storage);
    return () => { window.removeEventListener("ci:theme-change", sync); window.removeEventListener("storage", storage); };
  }, []);
  return { theme, toggleTheme: () => applyTheme(theme === "dark" ? "light" : "dark") };
}