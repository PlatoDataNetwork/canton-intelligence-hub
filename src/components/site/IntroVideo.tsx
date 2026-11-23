import { useEffect } from "react";
import introVideo from "@/assets/canton-signals-intro.mp4.asset.json";

/**
 * The Canton Signals intro video, shown in a dark overlay. One implementation for the
 * public site header and the dashboard header; styles live in src/styles.css (.site-video-*).
 * Closes on the X, the backdrop, or Escape.
 */
export function IntroVideoOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="site-video-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Canton Signals intro video"
      onClick={onClose}
    >
      <div className="site-video-box" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="site-video-close" aria-label="Close video" onClick={onClose}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <video src={introVideo.url} controls autoPlay playsInline preload="metadata" />
      </div>
    </div>
  );
}
