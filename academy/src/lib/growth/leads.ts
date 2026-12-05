import "server-only";
import { randomBytes } from "node:crypto";
import { db, hasDb } from "@/lib/db";

const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|brave)\./i;

/** Records that an enquiry happened (no personal data) and returns a reference to include in the delivered enquiry. */
export async function recordLead(a: { kind: string; course?: string; page?: string; referrer?: string }): Promise<string | null> {
  if (!hasDb) return null;
  try {
    let channel = "unknown";
    if (a.referrer) { try { channel = SEARCH.test(new URL(a.referrer).hostname) ? "organic" : "other"; } catch { channel = SEARCH.test(a.referrer) ? "organic" : "other"; } }
    const ref = `L-${randomBytes(4).toString("hex").toUpperCase()}`;
    await db().lead.create({ data: { ref, kind: a.kind, course: a.course?.slice(0, 80), page: a.page?.slice(0, 200), channel } });
    return ref;
  } catch { return null; }
}

/** A lead whose enquiry could not be delivered is removed, so counts reflect real enquiries only. */
export async function discardLead(ref: string | null) {
  if (ref) await db().lead.deleteMany({ where: { ref } }).catch(() => {});
}
