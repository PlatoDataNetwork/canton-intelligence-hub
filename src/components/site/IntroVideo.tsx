import { useEffect, useState } from "react";
import { assetUrl } from "@/lib/responsive-image";
import introVideo from "@/assets/canton-signals-intro-1080.mp4.asset.json";
import { VIDEOS, videoShareUrl } from "@/lib/video-catalog";

/**
 * The Canton Signals intro video, shown in a dark overlay. One implementation for the
 * public site header and the dashboard header; styles live in src/styles.css (.site-video-*).
 * Closes on the X, the backdrop, or Escape.
 */
export function IntroVideoOverlay({ open, onClose, src, shareUrl }: { open: boolean; onClose: () => void; src?: string | undefined; shareUrl?: string | undefined }) {
  const videoUrl = src ?? introVideo.url;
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
        <video
          ref={startPlayback}
          src={assetUrl(videoUrl)}
          controls
          autoPlay
          playsInline
          preload="auto"
          onError={(e) => {
            // Fall back to the same-origin asset path, which works on Lovable hosts.
            const v = e.currentTarget;
            if (v.src !== new URL(videoUrl, location.href).href) { v.src = videoUrl; v.play().catch(() => {}); }
          }}
        />
        <ShareTray shareUrl={VIDEOS.find((video) => video.src === videoUrl) ? videoShareUrl(VIDEOS.find((video) => video.src === videoUrl)?.id ?? "teaser") : shareUrl} />
      </div>
    </div>
  );
}

// Some browsers (Safari, many phones) refuse to start a video with sound by itself and
// leave a black, paused player. Retry muted so the clip always starts; the viewer can unmute.
function startPlayback(v: HTMLVideoElement | null) {
  if (!v) return;
  v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
}

// Shares the dedicated clip address, not the media library.
const SHARE_URL = videoShareUrl("teaser");
const SHARE_TEXT = "Canton Signals: open to everyone, free forever.";

function ShareTray({ shareUrl }: { shareUrl?: string | undefined }) {
  const [copied, setCopied] = useState(false);
  const url = shareUrl ?? SHARE_URL;
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(SHARE_TEXT);
  const links: [string, string][] = [
    ["X", `https://x.com/intent/tweet?url=${u}&text=${t}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`],
    ["WhatsApp", `https://wa.me/?text=${t}%20${u}`],
    ["Reddit", `https://www.reddit.com/submit?url=${u}&title=${t}`],
    ["Email", `mailto:?subject=${t}&body=${u}`],
  ];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };
  return (
    <div className="site-video-share" aria-label="Share this video">
      <span className="site-video-share-label">Share this</span>
      {links.map(([name, href]) => (
        <a key={name} href={href} target="_blank" rel="noopener noreferrer">
          {name}
        </a>
      ))}
      <button type="button" onClick={copy}>
        {copied ? "Copied!" : "Copy link"}
      </button>
    </div>
  );
}
