import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { isOps, type OpsReport } from "@/lib/seo/ops-reports";
import { Badge, PageTitle, Panel, Table, td, th } from "@/components/admin/ui";

const tone = { real: "ok", unavailable: "warn", recommendation: "info" } as const;
const text = { real: "From stored data", unavailable: "Not available", recommendation: "Recommendation" } as const;

export default async function ReportView({ params }: PageProps<"/admin/seo/reports/[id]">) {
  await requirePage("seo.reports");
  const { id } = await params;
  const r = await db().report.findUnique({ where: { id } });
  if (!r || !isOps(r.data)) notFound();
  const d = r.data as unknown as OpsReport;
  return (
    <>
      <PageTitle title={d.title} description={`${d.period.from} → ${d.period.to} · generated ${d.generatedAt.slice(0, 16).replace("T", " ")} UTC`}>
        <a className="text-sm text-royal hover:underline" href={`/api/admin/reports/${r.id}?format=pdf`}>PDF</a> <a className="ml-3 text-sm text-royal hover:underline" href={`/api/admin/reports/${r.id}?format=csv`}>CSV</a>
      </PageTitle>
      {d.narrative && <Panel title="Summary" description={`${d.narrative.note} (${d.narrative.provider})`}><p className="text-sm whitespace-pre-line">{d.narrative.text}</p></Panel>}
      {d.sections.map((s) => (
        <Panel key={s.title} title={s.title} className="mt-4" action={<Badge tone={tone[s.basis]}>{text[s.basis]}</Badge>}>
          {s.lines.map((l) => <p key={l} className="text-sm">{l}</p>)}
          {s.table && <Table><thead><tr>{s.table.head.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead><tbody className="divide-y divide-line">{s.table.rows.map((row) => <tr key={row.join("|")}>{row.map((c, i) => <td key={i} className={td}>{c}</td>)}</tr>)}</tbody></Table>}
        </Panel>
      ))}
    </>
  );
}
