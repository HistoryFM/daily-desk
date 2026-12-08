import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");

    // The desk runs its own scheduler inside the server process (catches up after sleep).
    if (process.env.DESK_SCHEDULER !== "0") {
      const { registerJobs, startScheduler } = await import("./lib/scheduler");
      const { JOBS } = await import("./lib/jobs");
      registerJobs(JOBS);
      startScheduler();
    }
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
