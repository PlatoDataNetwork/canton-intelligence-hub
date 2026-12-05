import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EndpointList } from "./ApiPlayground";
import { saveKey } from "./api-key-store";

vi.mock("@/lib/public-api/export", () => ({ SILOS: [] }));

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });

describe("API card interaction", () => {
  it("toggles the same request controls from the card and Try it area", () => {
    saveKey("csk_" + "a".repeat(32));
    render(<EndpointList docs={[]} version="v2" />);
    fireEvent.click(screen.getByText("/v2/projects"));
    expect(screen.getByLabelText("Search name")).toBeVisible();
    fireEvent.click(screen.getByText("Close"));
    expect(screen.queryByLabelText("Search name")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try List projects" }));
    fireEvent.click(screen.getByRole("button", { name: "Try Project profile" }));
    expect(screen.queryByLabelText("Search name")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Project ID")).toBeVisible();
  });

  it("retains API key requirements when opening a card", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    render(<EndpointList docs={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Try List projects" }));
    expect(screen.getByRole("dialog", { name: "Try the API" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Run request" })).not.toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("saves an existing key and resumes controls without automatically running a request", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    render(<EndpointList docs={[]} version="v2" />);
    fireEvent.click(screen.getByRole("button", { name: "Try List projects" }));
    fireEvent.change(screen.getByLabelText("API key", { exact: true }), { target: { value: "csk_" + "a".repeat(32) } });
    fireEvent.click(screen.getByRole("button", { name: "Save key & continue" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Run request" })).toBeVisible();
    expect(localStorage.getItem("cs_api_key")).toBe("csk_" + "a".repeat(32));
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("generates a key for the selected version and retains the selected request", async () => {
    const key = "csk_" + "b".repeat(32);
    const fetcher = vi.fn().mockResolvedValue(Response.json({ api_key: key }, { status: 201 }));
    vi.stubGlobal("fetch", fetcher);
    render(<EndpointList docs={[]} version="v2" />);
    fireEvent.click(screen.getByRole("button", { name: "Try Project profile" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate new key" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "visitor@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate API key" }));
    await waitFor(() => expect(screen.getByText("Your API key is ready")).toBeVisible());
    expect(fetcher).toHaveBeenCalledWith("/api/public/v2/keys", expect.objectContaining({ method: "POST", body: JSON.stringify({ email: "visitor@example.com", website: "" }) }));
    expect(localStorage.getItem("cs_api_key")).toBe(key);
    fireEvent.click(screen.getByRole("button", { name: "Continue to request" }));
    expect(screen.getByLabelText("Project ID")).toBeVisible();
    expect(screen.getByRole("button", { name: "Run request" })).toBeVisible();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("runs public health only on request and keeps the results panel open", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "ok" }), {
      status: 200, headers: { "content-type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetcher);
    render(<EndpointList docs={[]} version="v2" />);
    fireEvent.click(screen.getByRole("button", { name: "Try Service health" }));
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Run request" }));
    await waitFor(() => expect(screen.getByText("200")).toBeVisible());
    expect(fetcher).toHaveBeenCalledWith("/api/public/v2/health", { headers: {} });
    fireEvent.click(screen.getByRole("button", { name: "Raw JSON" }));
    expect(screen.getByRole("button", { name: "Close Service health" })).toHaveAttribute("aria-expanded", "true");
  });
});