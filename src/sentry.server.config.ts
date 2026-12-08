import * as Sentry from "@sentry/nextjs";
import { isRecoverable } from "./lib/errors";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  // One reader, a few dozen requests and ~15 scheduled jobs a day: keep every trace. Sampling
  // at 10% dropped most chats and nearly every job.
  tracesSampleRate: 1.0,
  integrations: [
    // Catches console.warn/error from Next and libraries. The app's own logs go through
    // src/lib/log.ts (structured, with attributes) and don't use console.
    Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
    Sentry.nodeRuntimeMetricsIntegration(),
  ],
  dataCollection: {
    userInfo: false,
    httpBodies: [],
    // Record prompts, responses and tool inputs/outputs on agent spans so traces and the
    // Agent Conversations view show what each agent actually did.
    genAI: { inputs: true, outputs: true },
  },
  beforeSend(event, hint) {
    // A tool that hit a 403, a missing Wikipedia page or a timeout is something the agent works
    // around, not a bug: it stays visible as a failed tool span and a warning log. Only the
    // AI SDK's automatic capture of tool errors is dropped; jobs report their own failures.
    const auto = event.exception?.values?.some((e) => e.mechanism?.type === "auto.ai.vercelai");
    if (auto && isRecoverable(hint.originalException)) return null;
    return event;
  },
});
