import "server-only";
import { db } from "@/lib/prisma";

import { NETWORKS, networkOf } from "./social-rules";
export { NETWORKS, networkOf, socialCampaignUrl } from "./social-rules";

export type SocialReport = {
  ga4Connected: boolean;
  hasRows: boolean;
  byNetwork: { key: string; label: string; sessions: number; users: number; engagedSessions: number; keyEvents: number; enquiries: number }[];
  landing: { network: string; page: string; sessions: number; engagedSessions: number; keyEvents: number }[];
  /** Enquiries recorded by the site with channel "social" whose network could not be identified (no UTM source). */
  unattributedEnquiries: number;
};

/** LinkedIn and Instagram visits from the stored GA4 "social" breakdown, plus enquiries the site recorded (counts only, no personal data). */
export async function socialReport(days = 28): Promise<SocialReport> {
  const from = new Date(Date.now() - days * 86_400_000);
  const [ga4Rows, rows, leads] = await Promise.all([
    db().ga4Daily.count({ where: { date: { gte: from } } }),
    db().ga4Dim.findMany({ where: { kind: "social", date: { gte: from } }, select: { key: true, sessions: true, users: true, engagedSessions: true, keyEvents: true } }),
    db().lead.groupBy({ by: ["utmSource"], where: { channel: "social", createdAt: { gte: from } }, _count: true }),
  ]);
  const totals = new Map<string, { sessions: number; users: number; engagedSessions: number; keyEvents: number }>();
  const land = new Map<string, { network: string; page: string; sessions: number; engagedSessions: number; keyEvents: number }>();
  for (const r of rows) {
    const [source, page = "/"] = r.key.split("|");
    const n = networkOf(source);
    if (!n) continue;
    const t = totals.get(n) ?? { sessions: 0, users: 0, engagedSessions: 0, keyEvents: 0 };
    t.sessions += r.sessions; t.users += r.users; t.engagedSessions += r.engagedSessions; t.keyEvents += r.keyEvents;
    totals.set(n, t);
    const lk = `${n}|${page}`;
    const l = land.get(lk) ?? { network: n, page, sessions: 0, engagedSessions: 0, keyEvents: 0 };
    l.sessions += r.sessions; l.engagedSessions += r.engagedSessions; l.keyEvents += r.keyEvents;
    land.set(lk, l);
  }
  const enq = new Map<string, number>();
  let unattributed = 0;
  for (const l of leads) { const n = l.utmSource ? networkOf(l.utmSource) : null; if (n) enq.set(n, (enq.get(n) ?? 0) + l._count); else unattributed += l._count; }
  return {
    ga4Connected: ga4Rows > 0, hasRows: rows.length > 0,
    byNetwork: NETWORKS.map((n) => ({ key: n.key, label: n.label, ...(totals.get(n.key) ?? { sessions: 0, users: 0, engagedSessions: 0, keyEvents: 0 }), enquiries: enq.get(n.key) ?? 0 })),
    landing: [...land.values()].sort((a, b) => b.sessions - a.sessions).slice(0, 15),
    unattributedEnquiries: unattributed,
  };
}
