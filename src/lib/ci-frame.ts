/** Commands the host header sends into the dashboard frame. */
export type CiCommand =
  | { type: "ci:cmd"; cmd: "sidebar" }
  | { type: "ci:cmd"; cmd: "close-drawer" }
  | { type: "ci:cmd"; cmd: "theme"; theme: "dark" | "light" }
  | { type: "ci:cmd"; cmd: "lang"; code: string }
  | { type: "ci:cmd"; cmd: "search"; q: string }
  | { type: "ci:cmd"; cmd: "go"; path: string };

/** Posts a command to the dashboard iframe, which owns the actual UI state. */
export function sendCiCommand(cmd: CiCommand) {
  // The sidebar is native React in the /app layout; it listens for these window events.
  if (cmd.cmd === "sidebar" || cmd.cmd === "close-drawer") window.dispatchEvent(new Event("ci:" + cmd.cmd));
  if (cmd.cmd === "theme") document.documentElement.setAttribute("data-theme", cmd.theme);
  const frame = document.querySelector<HTMLIFrameElement>(".canton-frame");
  frame?.contentWindow?.postMessage(cmd, window.location.origin);
}
