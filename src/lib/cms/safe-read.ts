/**
 * For CMS reads that the public site renders: if the database is missing, unreachable or not yet migrated, serve the
 * fallback (the website's own content) instead of failing the build or the page.
 */
export async function safeRead<T>(what: string, fallback: T, read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (e) {
    const reason = e instanceof Error ? e.message.split("\n").filter(Boolean).slice(-1)[0] : String(e);
    console.warn(`[cms] could not read ${what}: ${reason}`);
    return fallback;
  }
}
