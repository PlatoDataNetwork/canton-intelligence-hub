import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Session = { user: { id: string; email: string } } | null;
const sb = vi.hoisted(() => ({
  stored: null as unknown,
  listeners: new Set<(event: string, session: unknown) => void>(),
  signOut: vi.fn(),
  leave: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signOut: sb.signOut,
      getSession: async () => ({ data: { session: sb.stored } }),
      onAuthStateChange: (tell: (event: string, session: unknown) => void) => {
        sb.listeners.add(tell);
        void Promise.resolve().then(() => tell("INITIAL_SESSION", sb.stored));
        return { data: { subscription: { unsubscribe: () => sb.listeners.delete(tell) } } };
      },
    },
  },
}));
vi.mock("@/crm/leave", () => ({ leaveToSignIn: sb.leave }));

import { AccountBox, AccountMenu } from "./AccountControls";
import { isBarePage } from "@/lib/bare-pages";

const ana: Session = { user: { id: "1", email: "ana.long.address@example.com" } };
const emit = (event: string, session: Session) => {
  sb.stored = session;
  sb.listeners.forEach((tell) => tell(event, session));
};
let qc: QueryClient;
const show = async (session: Session, path = "/registry") => {
  sb.stored = session;
  window.history.replaceState(null, "", path);
  qc = new QueryClient();
  qc.setQueryData(["crm", "contacts"], ["private"]);
  qc.setQueryData(["prices"], [1]);
  await act(async () => void render(<QueryClientProvider client={qc}><AccountMenu /><AccountBox /></QueryClientProvider>));
};
const openMenu = () => fireEvent.click(screen.getByRole("button", { name: "Your account" }));
const pick = (name: string) => act(async () => void fireEvent.click(screen.getByRole("menuitem", { name })));

beforeEach(() => {
  vi.clearAllMocks();
  sb.signOut.mockImplementation(async () => {
    emit("SIGNED_OUT", null);
    return { error: null };
  });
});
afterEach(cleanup);

it("sends neither 'Sign in' nor an email from the server", () => {
  const html = renderToString(<QueryClientProvider client={new QueryClient()}><AccountMenu /></QueryClientProvider>);
  expect(html).toContain("acct-wait");
  expect(html).not.toContain("Sign in");
});

it("shows Sign in to visitors, in the header and the sidebar", async () => {
  await show(null);
  const links = screen.getAllByRole("link", { name: "Sign in" });
  expect(links.map((a) => a.getAttribute("href"))).toEqual(["/auth", "/auth"]);
  expect(screen.getByText("Guest")).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
});

it("opens the account menu with the keyboard and gives focus back", async () => {
  await show(ana);
  expect(screen.queryByText("Guest")).toBeNull();
  expect(screen.getByTitle(ana!.user.email)).toHaveTextContent(ana!.user.email);
  const button = screen.getByRole("button", { name: "Your account" });
  button.focus();
  fireEvent.keyDown(button, { key: "ArrowDown" });
  const crm = screen.getByRole("menuitem", { name: "Open CRM" });
  expect(crm).toHaveFocus();
  expect(crm).toHaveAttribute("href", "/crm");
  fireEvent.keyDown(crm, { key: "ArrowDown" });
  expect(screen.getByRole("menuitem", { name: "Sign out" })).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  expect(button).toHaveFocus();
});

it("signs this browser out and stays on a normal page", async () => {
  await show(ana);
  openMenu();
  await pick("Sign out");
  expect(sb.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(sb.leave).not.toHaveBeenCalled();
  expect(window.location.pathname).toBe("/registry");
  expect(screen.getAllByRole("link", { name: "Sign in" })[0]).toHaveFocus();
  expect(qc.getQueryData(["crm", "contacts"])).toBeUndefined();
  expect(qc.getQueryData(["prices"])).toEqual([1]);
});

it("goes to sign-in from a CRM page", async () => {
  await show(ana, "/crm/tasks");
  openMenu();
  await pick("Sign out");
  expect(sb.leave).toHaveBeenCalledExactlyOnceWith();
});

it("says so and stays signed in when sign-out fails", async () => {
  sb.signOut.mockResolvedValue({ error: { message: "x" } });
  await show(ana, "/crm");
  openMenu();
  await pick("Sign out");
  expect(screen.getByRole("alert")).toHaveTextContent("You're still signed in.");
  expect(screen.getByRole("button", { name: "Your account" })).toBeInTheDocument();
  expect(sb.leave).not.toHaveBeenCalled();
  expect(qc.getQueryData(["crm", "contacts"])).toEqual(["private"]);
});

it("counts as signed out when only the server call failed", async () => {
  sb.signOut.mockImplementation(async () => {
    emit("SIGNED_OUT", null);
    return { error: { message: "offline" } };
  });
  await show(ana);
  openMenu();
  await pick("Sign out");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getAllByRole("link", { name: "Sign in" })).toHaveLength(2);
});

it("follows sign-in and sign-out in another tab", async () => {
  await show(null);
  act(() => emit("SIGNED_IN", ana));
  expect(screen.getByRole("button", { name: "Your account" })).toBeInTheDocument();
  act(() => emit("SIGNED_OUT", null));
  expect(screen.getAllByRole("link", { name: "Sign in" })).toHaveLength(2);
  expect(qc.getQueryData(["crm", "contacts"])).toBeUndefined();
  expect(sb.signOut).not.toHaveBeenCalled();
});

it("keeps the controls off bare pages", () => {
  for (const p of ["/auth", "/reset-password", "/genesis", "/signal-wave", "/research-deck", "/research-deck-preview", "/auth/"]) expect(isBarePage(p), p).toBe(true);
  for (const p of ["/", "/registry", "/crm", "/about"]) expect(isBarePage(p), p).toBe(false);
  // The root leaves before it draws the header, and none of these pages draws the website header itself.
  const root = readFileSync("src/routes/__root.tsx", "utf8");
  expect(root.indexOf("if (bare)")).toBeLessThan(root.indexOf("<PartnerBar />"));
  for (const f of ["auth", "reset-password", "genesis", "signal-wave", "research-deck"]) expect(readFileSync(`src/routes/${f}.tsx`, "utf8"), f).not.toContain("SiteLayout");
});
