import { Suspense } from "react";
import { requireUser } from "@/lib/auth/session";
import { CmsTabs } from "./tabs";

export default async function CmsLayout({ children }: LayoutProps<"/admin/cms">) {
  await requireUser("cms.view");
  return (
    <>
      <CmsTabs />
      <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>{children}</Suspense>
    </>
  );
}
