/**
 * A failure outside our code that an agent is expected to work around: a site returning 403,
 * a Wikipedia page that doesn't exist, an article id the model made up. These are recorded as
 * failed tool spans and warning logs, not as Sentry issues, so issues stay about real bugs.
 */
export class RecoverableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RecoverableError";
  }
}

/** Network-level failures of third-party calls (timeouts, resets, DNS) that are also not bugs. */
export function isRecoverable(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (err.name === "RecoverableError" || err.name === "TimeoutError" || err.name === "AbortError" || err.name === "ChaosError") return true;
  // undici's "fetch failed" wraps ECONNRESET / ENOTFOUND and friends.
  return err.name === "TypeError" && err.message === "fetch failed";
}
