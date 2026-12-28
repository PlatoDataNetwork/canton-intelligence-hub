import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  session: null as null | { access_token: string; user: { id: string; email: string } },
  admin: false as boolean | "error",
  rpc: vi.fn(), signIn: vi.fn(), reset: vi.fn(), signOut: vi.fn(), listeners: [] as Array<(e: string, s: unknown) => void>,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: (name: string, args: unknown) => { auth.rpc(name, args); return Promise.resolve(auth.admin === "error" ? { data: null, error: { message: "x" } } : { data: auth.admin, error: null }); },
  auth: {
    getSession: async () => ({ data: { session: auth.session } }),
    onAuthStateChange: (f: (e: string, s: unknown) => void) => { auth.listeners.push(f); return { data: { subscription: { unsubscribe() {} } } }; },
    signInWithPassword: auth.signIn, resetPasswordForEmail: auth.reset, signOut: auth.signOut,
  },
} }));
vi.mock("@tanstack/react-router", async (o) => ({ ...await o<object>(), Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a> }));
import { AdminLayout } from "./AdminLayout";
import { AdminMenuEntry } from "./AdminMenuEntry";
import { adminFetch } from "./admin-fetch";
import { ADMIN_PAGES } from "./pages";
import { parseRecovery } from "./recovery";

const as = (email: string, admin: boolean | "error") => { auth.session = { access_token: "h.token.s", user: { id: email, email } }; auth.admin = admin; };
const open = () => { const client = new QueryClient(); client.setQueryData(["x-data"], { secret: 1 }); render(<QueryClientProvider client={client}><AdminLayout><p>private figures</p></AdminLayout></QueryClientProvider>); return client; };
beforeEach(() => { auth.session = null; auth.admin = false; auth.listeners.length = 0; for (const f of [auth.rpc, auth.signIn, auth.reset, auth.signOut]) f.mockReset().mockResolvedValue({ error: null }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("the administrator area", () => {
  it("shows a signed-out visitor only the sign-in form, without sign-up", async () => {
    const client = open();
    expect(await screen.findByRole("heading", { name: "Administrator sign-in" })).toBeVisible();
    expect(screen.queryByText("private figures")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Administrator menu" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/sign up|create an account|register/i);
    expect(client.getQueryData(["x-data"])).toBeUndefined();
  });
  it.each(["visitor@example.com", "crm-member@platodata.io"])("tells %s, who lacks the role, there is no access, with sign out", async (email) => {
    as(email, false); open();
    expect(await screen.findByRole("heading", { name: "No administrator access" })).toBeVisible();
    expect(screen.queryByText("private figures")).toBeNull();
    expect(auth.rpc).toHaveBeenCalledWith("has_role", { _user_id: email, _role: "admin" });
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
  });
  it("opens for an administrator with every page of the list, the email and sign out", async () => {
    as("owner@example.com", true); open();
    expect(await screen.findByText("private figures")).toBeVisible();
    for (const p of ADMIN_PAGES) expect(screen.getByRole("link", { name: p.label })).toHaveAttribute("href", p.to);
    expect(screen.getByText("owner@example.com")).toBeVisible();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeVisible();
  });
  it("closes when the session ends", async () => {
    as("owner@example.com", true); const client = open();
    await screen.findByText("private figures");
    auth.listeners.forEach((f) => f("SIGNED_OUT", null));
    expect(await screen.findByRole("heading", { name: "Administrator sign-in" })).toBeVisible();
    expect(client.getQueryData(["x-data"])).toBeUndefined();
  });
  it("stays closed when the role cannot be checked", async () => {
    as("owner@example.com", "error"); open();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText("private figures")).toBeNull();
  });
  it("sends the reset link to the page that sets the new password", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Forgot password?" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "Owner@Example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Email me a link" }));
    expect(await screen.findByRole("status")).toHaveTextContent("If owner@example.com has an account");
    expect(auth.reset).toHaveBeenCalledWith("owner@example.com", { redirectTo: `${window.location.origin}/admin/reset-password` });
  });
});

describe("the Admin menu entry", () => {
  it.each([["signed out", null, false], ["a CRM member", "crm-member@platodata.io", false], ["an administrator", "owner@example.com", true]] as const)("for %s", async (_who, email, visible) => {
    if (email) as(email, visible);
    render(<AdminMenuEntry />);
    if (visible) expect(await screen.findByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
    else { await new Promise((r) => setTimeout(r, 20)); expect(screen.queryByRole("link", { name: "Admin" })).toBeNull(); }
  });
});

it("sends the token in the header, never in the address", async () => {
  as("owner@example.com", true);
  const seen = vi.fn(async (_path: string, _init: RequestInit) => new Response("{}"));
  vi.stubGlobal("fetch", seen);
  await adminFetch("/api/public/crawler-visits?days=30");
  const [url, init] = seen.mock.calls[0]!;
  expect(url).toBe("/api/public/crawler-visits?days=30");
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer h.token.s");
});

it("accepts only a real reset link", () => {
  expect(parseRecovery("#access_token=a&refresh_token=b&type=recovery")).toEqual({ kind: "tokens", access_token: "a", refresh_token: "b" });
  expect(parseRecovery("#access_token=a&refresh_token=b&type=magiclink")).toEqual({ kind: "none" });
  expect(parseRecovery("#error=access_denied&error_code=otp_expired")).toEqual({ kind: "expired" });
  expect(parseRecovery("")).toEqual({ kind: "none" });
});
