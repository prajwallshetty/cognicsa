/** Date-range handling for the analytics pages. All dates are UTC calendar days; `to` is inclusive. */
export const DAY = 86_400_000;
export const presets = [
  ["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 days"], ["28d", "Last 28 days"], ["30d", "Last 30 days"], ["90d", "Last 90 days"], ["this-month", "This month"], ["last-month", "Last month"],
] as const;
export type Preset = (typeof presets)[number][0] | "custom";

export type Range = { preset: Preset; label: string; from: string; to: string; prevFrom: string; prevTo: string; days: number };

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const day = (s: string) => Date.parse(`${s}T00:00:00Z`);
const valid = (s?: string | null) => Boolean(s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(day(s)));

export function resolveRange(p: { range?: string; from?: string; to?: string }, now = Date.now()): Range {
  const today = day(iso(now));
  let from = today - 29 * DAY, to = today, preset: Preset = "30d";
  const r = p.range;
  if (r === "today") { from = today; preset = "today"; }
  else if (r === "yesterday") { from = to = today - DAY; preset = "yesterday"; }
  else if (r === "7d") { from = today - 6 * DAY; preset = "7d"; }
  else if (r === "28d") { from = today - 27 * DAY; preset = "28d"; }
  else if (r === "90d") { from = today - 89 * DAY; preset = "90d"; }
  else if (r === "this-month") { const d = new Date(today); from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); preset = "this-month"; }
  else if (r === "last-month") { const d = new Date(today); from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1); to = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0); preset = "last-month"; }
  else if (r === "custom" && valid(p.from) && valid(p.to)) {
    from = day(p.from!); to = day(p.to!); preset = "custom";
    if (from > to) [from, to] = [to, from];
    if (to > today) to = today;
    if (to - from > 549 * DAY) from = to - 549 * DAY; // GSC keeps ~16 months
  }
  const days = Math.round((to - from) / DAY) + 1;
  const label = preset === "custom" ? `${iso(from)} → ${iso(to)}` : presets.find((x) => x[0] === preset)![1];
  return { preset, label, from: iso(from), to: iso(to), prevFrom: iso(from - days * DAY), prevTo: iso(from - DAY), days };
}

export const dateList = (from: string, to: string) => { const out: string[] = []; for (let t = day(from); t <= day(to); t += DAY) out.push(iso(t)); return out; };
export const asDate = (s: string) => new Date(`${s}T00:00:00Z`);
export const change = (cur: number, prev: number) => (prev > 0 ? (cur - prev) / prev : null);
