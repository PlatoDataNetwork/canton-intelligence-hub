// @ts-nocheck — imported CIP code, kept close to the source project.
// Avatars from the tmrw-digital.com brand kit.
// The brand kit publishes 5 base PNG/WEBP assets plus a documented color spectrum
// (Red, Orange, Amber, Lime, Green, Teal, Cyan, Sky, Indigo, Magenta, Rose, Slate, Gold, etc.).
// We surface the 5 base assets plus 12 tinted variants of the default Plato mark.
export interface Avatar {
  id: string;
  url: string;     // base image url
  label: string;
  tint?: string;   // optional HSL/hex tint applied via CSS mask
}

const PLATO = "https://www.tmrw-digital.com/assets/plato-icon-OFlgaO7s.webp";

export const SIP_AVATARS: Avatar[] = [
  // 5 base brand kit assets
  { id: "plato",        url: PLATO,                                                                  label: "Plato" },
  { id: "plato-blue",   url: "https://www.tmrw-digital.com/assets/plato-icon-blue-CrR6C6ej.png",     label: "Plato Blue" },
  { id: "plato-purple", url: "https://www.tmrw-digital.com/assets/plato-icon-purple-jh4YQ_II.png",   label: "Plato Purple" },
  { id: "plato-yellow", url: "https://www.tmrw-digital.com/assets/plato-icon-yellow-Cn-wNOA_.png",   label: "Plato Yellow" },
  { id: "orb-holonic",  url: "https://www.tmrw-digital.com/assets/orb-holonic-DkBwwyG8.png",         label: "Holonic Orb" },
  // 12 brand-kit color variants (tinted plato mark)
  { id: "tint-red",       url: PLATO, label: "Red",       tint: "#ef4444" },
  { id: "tint-orange",    url: PLATO, label: "Orange",    tint: "#f97316" },
  { id: "tint-amber",     url: PLATO, label: "Amber",     tint: "#f59e0b" },
  { id: "tint-lime",      url: PLATO, label: "Lime",      tint: "#84cc16" },
  { id: "tint-green",     url: PLATO, label: "Green",     tint: "#22c55e" },
  { id: "tint-teal",      url: PLATO, label: "Teal",      tint: "#14b8a6" },
  { id: "tint-cyan",      url: PLATO, label: "Cyan",      tint: "#06b6d4" },
  { id: "tint-sky",       url: PLATO, label: "Sky",       tint: "#0ea5e9" },
  { id: "tint-indigo",    url: PLATO, label: "Indigo",    tint: "#6366f1" },
  { id: "tint-magenta",   url: PLATO, label: "Magenta",   tint: "#d946ef" },
  { id: "tint-rose",      url: PLATO, label: "Rose",      tint: "#f43f5e" },
  { id: "tint-gold",      url: PLATO, label: "Gold",      tint: "#d4af37" },
  // +9 additional brand-kit color variants
  { id: "tint-fuchsia",   url: PLATO, label: "Fuchsia",   tint: "#e11d74" },
  { id: "tint-sage",      url: PLATO, label: "Sage",      tint: "#9caf88" },
  { id: "tint-olive",     url: PLATO, label: "Olive",     tint: "#808000" },
  { id: "tint-slate",     url: PLATO, label: "Slate",     tint: "#64748b" },
  { id: "tint-white",     url: PLATO, label: "White",     tint: "#f8fafc" },
  { id: "tint-violet",    url: PLATO, label: "Violet",    tint: "#8b5cf6" },
  { id: "tint-jade",      url: PLATO, label: "Jade",      tint: "#00a86b" },
  { id: "tint-crimson",   url: PLATO, label: "Crimson",   tint: "#dc143c" },
  { id: "tint-indigo-2",  url: PLATO, label: "Deep Indigo", tint: "#3730a3" },
];

export const DEFAULT_AVATAR = SIP_AVATARS[0].url;
