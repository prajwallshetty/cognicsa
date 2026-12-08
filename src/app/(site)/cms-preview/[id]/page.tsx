import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { SectionsView } from "@/components/cms/section-view";
import type { Section } from "@/lib/cms/sections";

export function generateStaticParams() { return [{ id: "__none__" }]; }
export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("cms.view"); // signed-out visitors are redirected to the admin sign-in; nothing is leaked
  const { id } = await params;
  const p = await db().cmsPage.findUnique({ where: { id }, select: { title: true, slug: true, sections: true, status: true } });
  if (!p) notFound();
  return (
    <>
      <div className="sticky top-0 z-50 bg-amber-400 px-4 py-2 text-center text-sm font-medium text-black">Draft preview — {p.status} · not visible to the public</div>
      <SectionsView sections={(p.sections ?? []) as unknown as Section[]} path={`/${p.slug}`} title={p.title} />
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={null}><Preview params={params} /></Suspense>;
}
