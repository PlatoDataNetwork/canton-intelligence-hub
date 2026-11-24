import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";

// Whole-text numbers like "721", "$1.2B", "45%", "12+", "3,400" — the parts we animate.
const NUM = /^([^\d-]{0,3})(-?\d{1,3}(?:,\d{3})+|-?\d+(?:\.\d+)?)([^\d]{0,4})$/;
const REVEAL = "main section, main article, main [class*='card'], main [class*='stat'], main h1, main h2, main .site-hero > *";

function countUp(el: HTMLElement) {
  if (el.dataset["counted"]) return;
  const text = (el.textContent ?? "").trim();
  const m = NUM.exec(text);
  if (!m) return;
  const [, pre = "", raw = "", post = ""] = m;
  const target = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(target) || target === 0 || (target >= 1900 && target <= 2100 && !raw.includes(","))) return;
  el.dataset["counted"] = "1";
  const decimals = raw.includes(".") ? raw.split(".")[1]!.length : 0;
  const commas = raw.includes(",");
  const fmt = (v: number) => {
    const s = v.toFixed(decimals);
    return commas ? Number(s).toLocaleString("en-US", { minimumFractionDigits: decimals }) : s;
  };
  const dur = 1400;
  const t0 = performance.now();
  const step = (t: number) => {
    const p = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = pre + fmt(target * e) + post;
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = text;
  };
  requestAnimationFrame(step);
}

/** Fades elements in as they scroll into view and counts up stand-alone numbers on static site pages. */
export function useScrollMotion() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const main = document.querySelector<HTMLElement>(".site main");
    if (!main) return;
    const vh = window.innerHeight;
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const el = en.target as HTMLElement;
          io.unobserve(el);
          if (el.classList.contains("sm-reveal")) el.classList.add("sm-in");
          else countUp(el);
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" },
    );
    const scan = () => {
      main.querySelectorAll<HTMLElement>(REVEAL).forEach((el, i) => {
        if (el.dataset["sm"] || el.closest(".intel, .pg, .pg-prof")) return;
        el.dataset["sm"] = "1";
        // Leave anything already on screen alone so the first paint never blinks.
        if (el.getBoundingClientRect().top < vh * 0.9) return;
        el.classList.add("sm-reveal");
        el.style.setProperty("--sm-delay", `${(i % 4) * 70}ms`);
        io.observe(el);
      });
      main.querySelectorAll<HTMLElement>("*").forEach((el) => {
        if (el.children.length || el.dataset["counted"] || el.dataset["cw"]) return;
        if (el.closest("input,textarea,select,button,nav,pre,code,time,[data-no-count],.notranslate")) return;
        if (!NUM.test((el.textContent ?? "").trim())) return;
        el.dataset["cw"] = "1";
        io.observe(el);
      });
    };
    scan();
    let raf = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(scan);
    });
    mo.observe(main, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [pathname]);
}
