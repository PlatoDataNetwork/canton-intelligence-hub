import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { IntroVideoOverlay } from "./IntroVideo";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("starts the media player with audio enabled", async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const { container } = render(<IntroVideoOverlay open onClose={() => {}} />);
  await waitFor(() => expect(play).toHaveBeenCalled());
  expect(container.querySelector("video")?.muted).toBe(false);
});

it("keeps audio enabled when the browser requires a tap to play", async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new DOMException("Tap required", "NotAllowedError"));
  const { container } = render(<IntroVideoOverlay open onClose={() => {}} />);
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(container.querySelector("video")?.muted).toBe(false);
});