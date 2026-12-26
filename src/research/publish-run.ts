/* What the quarter-hour publishing step hands to a writing job so the job can be stopped safely. Pure; no I/O.
   A job that is started without it (its own route, a request by hand) behaves exactly as before. */

/** `wrote`: an AI call is about to be made. `enter`: called right before a write that can make a signal visible;
    false means the step was closed and the job must stop without writing. */
export type PublishRun = { wrote(): void; enter(visible?: boolean): boolean };

/** One per step. After `close()` the step can no longer publish; it returns true when a visible write had already begun,
    which is the one case whose outcome nobody can know. */
export function publishGate(onWrite: () => void = () => {}) {
  let closed = false, committing = false;
  return {
    run: { wrote: onWrite, enter(visible = true) { if (closed) return false; if (visible) committing = true; return true; } } satisfies PublishRun,
    close() { closed = true; return committing; },
    get committing() { return committing; },
  };
}

/** Rejects when `signal` fires, even if the pending call never settles, so nothing after it can run late. */
export function untilAborted<T>(pending: PromiseLike<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const stop = () => reject(Object.assign(new Error("Rewrite stopped: no answer inside the run's time limit"), { statusCode: 504 }));
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    Promise.resolve(pending).then(resolve, reject);
  });
}
