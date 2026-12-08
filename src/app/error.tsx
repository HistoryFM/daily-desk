"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** Error boundary for pages: reports the error and keeps the masthead and nav usable. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error, { tags: { "desk.ui": "page-error-boundary" } });
  }, [error]);

  return (
    <div className="max-w-xl py-16">
      <div className="kicker mb-2">Something broke</div>
      <h1 className="font-serif text-3xl mb-3">This page failed to load.</h1>
      <p className="text-ink-2 mb-6">It has been reported{error.digest ? ` (ref ${error.digest})` : ""}. Trying again usually works if a job was mid-write.</p>
      <button type="button" className="btn" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
