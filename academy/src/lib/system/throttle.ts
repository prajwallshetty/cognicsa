import "server-only";

const hits = new Map<string, number[]>();
/** Small in-process limiter for admin actions that call external services (connection tests). Throws when exceeded. */
export function throttle(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new Error("Too many requests. Wait a minute and try again.");
  hits.set(key, [...recent, now]);
}
