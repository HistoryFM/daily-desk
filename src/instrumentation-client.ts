import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  // Single-reader app with low traffic: keep every trace.
  tracesSampleRate: 1.0,
  integrations: [Sentry.replayIntegration()],
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  dataCollection: {
    userInfo: false,
    genAI: { inputs: false, outputs: false },
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
