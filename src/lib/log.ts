import * as Sentry from "@sentry/nextjs";

/**
 * Server-side structured logging: one line to the service log file (logs/desk.log) and one
 * Sentry log with searchable attributes. Messages are constant strings ("job finished") and the
 * details go in attributes, so Sentry can aggregate by message and filter by attribute.
 *
 * Writes go to process.stdout/stderr rather than console.* so Sentry's console integration
 * doesn't record the same line twice.
 */
type Attrs = Record<string, string | number | boolean | null | undefined>;
type Level = "info" | "warn" | "error";

function emit(level: Level, message: string, attrs: Attrs = {}) {
  const clean = Object.fromEntries(Object.entries(attrs).filter(([, v]) => v !== undefined && v !== null)) as Record<string, string | number | boolean>;
  const details = Object.entries(clean)
    .map(([k, v]) => `${k}=${typeof v === "string" && /\s/.test(v) ? JSON.stringify(v) : v}`)
    .join(" ");
  (level === "info" ? process.stdout : process.stderr).write(`[desk] ${level === "info" ? "" : `${level}: `}${message}${details ? ` ${details}` : ""}\n`);
  Sentry.logger[level](message, clean);
}

export const log = {
  info: (message: string, attrs?: Attrs) => emit("info", message, attrs),
  warn: (message: string, attrs?: Attrs) => emit("warn", message, attrs),
  error: (message: string, attrs?: Attrs) => emit("error", message, attrs),
};

export function errorAttrs(err: unknown): Attrs {
  return err instanceof Error ? { "error.type": err.name, "error.message": err.message.slice(0, 500) } : { "error.message": String(err).slice(0, 500) };
}
