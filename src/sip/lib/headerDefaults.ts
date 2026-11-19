// @ts-nocheck — imported CIP code, kept close to the source project.
// Paths whose icons appear in the top header by default. The user can hide
// any of these via the "Unpin" / "Remove from header" toggle on a page.
export const DEFAULT_HEADER_PATHS: string[] = [
  "/dashboard",
  "/media",
  "/cipx-index",
  "/oracle",
  "/sip-ledger",
  "/sip-live",
  "/sip-repository",
  "/sentiment",
  "/sip-signals",
];

export const isDefaultHeaderPath = (path: string) =>
  DEFAULT_HEADER_PATHS.includes(path);
