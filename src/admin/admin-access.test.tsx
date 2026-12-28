import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  session: null as null | { access_token: string; user: { id: string; email: string } },
  admin: false as boolean | "error",
  otp: vi.fn(), setSession: vi.fn(), updateUser: vi.fn(),
  rpc: vi.fn(), signIn: vi.fn(), reset: vi.fn(), signOut: vi.fn(), listeners: [] as Array<(e: string, s: unknown) => void>,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: (name: string, args: unknown) => { auth.rpc(name, args); return Promise.resolve(auth.admin === "error" ? { data: null, error: { message: "x" } } : { data: auth.admin, error: null }); },
  auth: {
    getSession: async () => ({ data: { session: auth.session } }),
    onAuthStateChange: (f: (e: string, s: unknown) => void) => { auth.listeners.push(f); return { data: { subscription: { unsubscribe() {} } } }; },
    signInWithPassword: auth.signIn, resetPasswordForEmail: auth.reset, signOut: auth.signOut,
    signInWithOtp: auth.otp, setSession: auth.setSession, updateUser: auth.updateUser,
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
beforeEach(() => { auth.session = null; auth.admin = false; auth.listeners.length = 0; for (const f of [auth.otp, auth.setSession, auth.updateUser, auth.rpc, auth.signIn, auth.reset, auth.signOut]) f.mockReset().mockResolvedValue({ error: null }); });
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

it("accepts only an emailed one-time link", () => {
  expect(parseRecovery("#access_token=a&refresh_token=b&type=recovery")).toEqual({ kind: "tokens", access_token: "a", refresh_token: "b" });
  for (const type of ["magiclink", "signup"]) expect(parseRecovery(`#access_token=a&refresh_token=b&type=${type}`)).toMatchObject({ kind: "tokens" });
  for (const type of ["invite", "email_change", ""]) expect(parseRecovery(`#access_token=a&refresh_token=b&type=${type}`)).toEqual({ kind: "none" });
  expect(parseRecovery("#access_token=a&type=signup")).toEqual({ kind: "none" });
  expect(parseRecovery("#error=access_denied&error_code=otp_expired")).toEqual({ kind: "expired" });
  expect(parseRecovery("")).toEqual({ kind: "none" });
});

describe("first-time setup", () => {
  const ask = async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "First time here? Set up your account" }));
    expect(screen.queryByLabelText("Password")).toBeNull();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: " New@Example.com " } });
    fireEvent.click(screen.getByRole("button", { name: "Email me a link" }));
  };
  it("emails a one-time link that opens the password form, for any address", async () => {
    await ask();
    expect(await screen.findByRole("status")).toHaveTextContent("Check new@example.com for a link to choose your password.");
    expect(auth.otp).toHaveBeenCalledWith({ email: "new@example.com", options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/admin/reset-password` } });
    expect(auth.reset).not.toHaveBeenCalled();
    expect(auth.rpc).not.toHaveBeenCalled();
  });
  it.each([[429, "Too many requests. Wait a minute, then try again."], [500, "The email could not be sent. Try again in a moment."]])("explains a %s like the reset form", async (status, text) => {
    auth.otp.mockResolvedValue({ error: { status, message: "User not found" } });
    await ask();
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });
});

describe("the password page", () => {
  // The link is read once per page load, so each case loads the page afresh.
  const visit = async (hash: string) => {
    window.history.replaceState(null, "", `/admin/reset-password${hash}`);
    vi.resetModules();
    const { ResetPassword } = await import("./ResetPassword");
    render(<ResetPassword />);
  };
  it.each(["recovery", "magiclink", "signup"])("opens from a %s link, hides the token and continues to /admin", async (type) => {
    await visit(`#access_token=a&refresh_token=b&type=${type}`);
    fireEvent.change(await screen.findByLabelText("New password"), { target: { value: "long-enough-1" } });
    expect(window.location.href).not.toContain("access_token");
    fireEvent.change(screen.getByLabelText("Repeat new password"), { target: { value: "long-enough-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(await screen.findByRole("link", { name: "Continue" })).toHaveAttribute("href", "/admin");
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "long-enough-1" });
  });
  it("points to the reset link when the account must confirm its current password", async () => {
    auth.updateUser.mockResolvedValue({ error: { message: "Current password required" } });
    await visit("#access_token=a&refresh_token=b&type=magiclink");
    fireEvent.change(await screen.findByLabelText("New password"), { target: { value: "long-enough-1" } });
    fireEvent.change(screen.getByLabelText("Repeat new password"), { target: { value: "long-enough-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Forgot password?");
  });
  it("stays closed to someone who is only signed in", async () => {
    as("owner@example.com", true);
    await visit("");
    expect(await screen.findByRole("heading", { name: "This link no longer works" })).toBeVisible();
    expect(screen.queryByLabelText("New password")).toBeNull();
  });
  it("stays closed when the link's token is refused", async () => {
    auth.setSession.mockResolvedValue({ error: { message: "invalid" } });
    await visit("#access_token=forged&refresh_token=b&type=signup");
    expect(await screen.findByRole("heading", { name: "This link no longer works" })).toBeVisible();
  });
});
