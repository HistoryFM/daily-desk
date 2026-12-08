import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  // Scheduled agent jobs are few (~15 a day) and are the point of the app: keep every one.
  // Everything else (page and API requests) keeps the original rate.
  tracesSampler: ({ attributes, inheritOrSampleWith }) =>
    attributes?.["desk.job"] ? 1.0 : inheritOrSampleWith(process.env.NODE_ENV === "development" ? 1.0 : 0.1),
  integrations: [
    Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
    Sentry.nodeRuntimeMetricsIntegration(),
  ],
  dataCollection: {
    userInfo: false,
    httpBodies: [],
    genAI: { inputs: false, outputs: false },
  },
});
