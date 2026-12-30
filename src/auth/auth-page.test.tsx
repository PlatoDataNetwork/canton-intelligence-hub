import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ leave: vi.fn(), replace: vi.fn() }));
const auth = vi.hoisted(() => ({
  signInWithOtp: vi.fn(), verifyOtp: vi.fn(), resend: vi.fn(), resetPasswordForEmail: vi.fn(),
  signInWithPassword: vi.fn(), signUp: vi.fn(), getSession: vi.fn(), getUser: vi.fn(), signOut: vi.fn(),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth, rpc } }));
vi.mock("@/crm/leave", () => ({ leaveToSignIn: nav.leave }));
vi.mock("@tanstack/react-router", async (real) => ({ ...(await real<object>()), Outlet: () => <p>CRM records</p>, useRouter: () => ({ history: { replace: nav.replace } }), Link: (p: { children: React.ReactNode }) => <a href="/x">{p.children}</a> }));

import { AuthPage } from "./AuthPage";
import { Route as AuthRoute } from "@/routes/auth";
import { Route as CrmRoute } from "@/routes/_dashboard.crm";

const click = async (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const page = (emailCode = false) => render(<AuthPage next="/crm/tasks" emailCode={emailCode} onSignedIn={() => {}} />);

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/auth");
  for (const f of [auth.signInWithOtp, auth.verifyOtp, auth.resend, auth.resetPasswordForEmail, auth.signInWithPassword, auth.signOut]) f.mockResolvedValue({ error: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("sign-in page", () => {
  it("emails a link that returns to this site and page, then waits 45 seconds before resending", async () => {
    vi.useFakeTimers();
    page();
    type("Email address", " Ana@Example.com ");
    await click("Continue with email");
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: "ana@example.com",
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/auth?next=%2Fcrm%2Ftasks` },
    });
    expect(screen.getByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(screen.queryByLabelText("6-digit code")).toBeNull();
    expect(screen.getByRole("button", { name: "Resend in 45s" })).toBeDisabled();
    for (let i = 0; i < 45; i++) await act(async () => void vi.advanceTimersByTime(1000));
    await click("Resend email");
    expect(auth.signInWithOtp).toHaveBeenCalledTimes(2);
    await click("Use a different email");
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
  });

  it("checks a 6-digit code once emails carry one", async () => {
    page(true);
    type("Email address", "ana@example.com");
    await click("Continue with email");
    type("6-digit code", "12 34");
    await click("Verify");
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    type("6-digit code", "123456");
    await click("Verify");
    expect(auth.verifyOtp).toHaveBeenCalledWith({ email: "ana@example.com", token: "123456", type: "email" });
  });

  it("never reveals through a reset request whether an account exists", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: { name: "AuthApiError", code: "over_email_send_rate_limit", message: "wait" } });
    render(<AuthPage next="/crm" start="forgot" onSignedIn={() => {}} />);
    type("Email address", "ana@example.com");
    await click("Email me a reset link");
    expect(screen.getByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("needs 8 characters for a new password", async () => {
    page();
    await click("Create an account");
    type("Email address", "ana@example.com");
    type(/^Password/, "1234567");
    await click("Create account");
    expect(screen.getByRole("alert")).toHaveTextContent("at least 8 characters");
    expect(auth.signUp).not.toHaveBeenCalled();
  });
});

type Options = { beforeLoad: (a: object) => Promise<object>; component: React.ComponentType };
/** Runs a route's check, then draws it with the result, as the router does. */
async function open(route: unknown, search: object = {}) {
  const r = route as { options: Options };
  const context = await r.options.beforeLoad({ search });
  Object.assign(r, { useRouteContext: () => context, useSearch: () => search });
  const Page = r.options.component;
  render(<QueryClientProvider client={new QueryClient()}><Page /></QueryClientProvider>);
  return context;
}

describe("CRM gate", () => {
  it("sends a signed-out visitor to sign in with the page they wanted, showing nothing from the CRM", async () => {
    window.history.replaceState(null, "", "/crm/tasks?x=1");
    auth.getSession.mockResolvedValue({ data: { session: null } });
    await open(CrmRoute);
    expect(nav.leave).toHaveBeenCalledWith("/crm/tasks?x=1");
    expect(screen.queryByText("CRM records")).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("ends a session the database no longer accepts", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "old" } } });
    rpc.mockResolvedValue({ data: null, error: { message: "JWT expired" }, status: 401 });
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthApiError" } });
    expect(await open(CrmRoute)).toEqual({ access: "out" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(screen.queryByText("CRM records")).toBeNull();
  });
  it("opens for a confirmed account, not for an unconfirmed one", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "new" } } });
    auth.getUser.mockResolvedValue({ data: { user: { id: "1" } }, error: null });
    rpc.mockResolvedValue({ data: false, error: null, status: 200 });
    await open(CrmRoute);
    expect(screen.getByText("Confirm your email first")).toBeInTheDocument();
    expect(screen.queryByText("CRM records")).toBeNull();
    cleanup();
    rpc.mockResolvedValue({ data: true, error: null, status: 200 });
    await open(CrmRoute);
    expect(screen.getByText("CRM records")).toBeInTheDocument();
  });
  it("sends someone already signed in on, and only to a CRM page", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "new" } } });
    await open(AuthRoute, { next: "/crm/pipeline" });
    expect(nav.replace).toHaveBeenLastCalledWith("/crm/pipeline");
    cleanup();
    await open(AuthRoute, { next: "//evil.example" });
    expect(nav.replace).toHaveBeenLastCalledWith("/crm");
  });
});
