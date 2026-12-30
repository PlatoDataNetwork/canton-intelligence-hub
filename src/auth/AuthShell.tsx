import { useLayoutEffect, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/BrandMark";
import art from "@/assets/overview-graphite.webp.asset.json";
import "./auth.css";

/** Two columns on desktop (form, artwork); the form alone on phones, where the artwork isn't downloaded. */
export function AuthShell({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    try {
      const theme = localStorage.getItem("ci-theme");
      if (theme === "light" || theme === "dark") document.documentElement.setAttribute("data-theme", theme);
    } catch {
      /* storage unavailable */
    }
  }, []);
  return (
    <div className="auth">
      <div className="auth-side">
        <header>
          <Link to="/" aria-label="Canton Signals home">
            <BrandMark size={24} />
          </Link>
        </header>
        <main className="auth-form">{children}</main>
      </div>
      <picture className="auth-art">
        <source media="(min-width: 960px)" srcSet={art.url} />
        <img
          src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
          alt=""
          width={1200}
          height={800}
          fetchPriority="high"
        />
      </picture>
    </div>
  );
}
