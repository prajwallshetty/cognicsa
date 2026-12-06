import "server-only";
import { db } from "@/lib/prisma";

export type KindStats = { kind: string; measured: number; improved: number; worsened: number; noChange: number; inconclusive: number; successRate: number | null; multiplier: number };

/** What happened to past actions, by kind. Only unconfounded, conclusive outcomes teach the system. */
export async function learningStats(): Promise<Map<string, KindStats>> {
  const rows = await db().seoAction.findMany({ where: { status: "MEASURED" }, select: { kind: true, outcome: true } });
  const m = new Map<string, KindStats>();
  for (const r of rows) {
    const o = r.outcome as { verdict?: string; confounders?: string[] } | null;
    const s = m.get(r.kind) ?? { kind: r.kind, measured: 0, improved: 0, worsened: 0, noChange: 0, inconclusive: 0, successRate: null, multiplier: 1 };
    s.measured++;
    if (!o?.verdict || o.verdict === "INCONCLUSIVE" || o.confounders?.length) s.inconclusive++;
    else if (o.verdict === "IMPROVED") s.improved++;
    else if (o.verdict === "WORSENED") s.worsened++;
    else s.noChange++;
    m.set(r.kind, s);
  }
  for (const s of m.values()) {
    const n = s.improved + s.worsened + s.noChange;
    if (n >= 3) { s.successRate = s.improved / n; s.multiplier = 0.7 + 0.6 * ((s.improved + 1) / (n + 2)); }
  }
  return m;
}
