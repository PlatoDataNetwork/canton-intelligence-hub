import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AgentLauncher } from "./AgentLauncher";

const route = vi.hoisted(() => ({ path: "/network" }));
vi.mock("@tanstack/react-router", () => ({ useRouterState: () => route.path }));
vi.mock("@/network/agent-bridge", () => ({ useNetworkBridge: () => null }));
vi.mock("./AgentChat", () => ({ AgentChat: () => <textarea aria-label="Question" /> }));

let root: Root | undefined;
let host: HTMLDivElement;
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  vi.unstubAllGlobals();
});

async function render(path: string) {
  route.path = path;
  if (!root) {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  await act(async () => root?.render(<AgentLauncher />));
}

it("opens on Network, allows closing, and closes when navigating away", async () => {
  await render("/network");
  expect(host.querySelector('[role="dialog"]')).not.toBeNull();
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Close Agent"]')?.click());
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  await render("/network");
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  await render("/overview");
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  await render("/network");
  expect(host.querySelector('[role="dialog"]')).not.toBeNull();
  await render("/social");
  expect(host.querySelector('[role="dialog"]')).toBeNull();
});