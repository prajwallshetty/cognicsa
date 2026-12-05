import { Suspense } from "react";

export const metadata = {
  title: { absolute: "SEO Engine · Cognicsa Academy Admin" },
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-dvh bg-mist text-ink">
      <Suspense fallback={<div className="p-10 text-sm text-muted">Loading…</div>}>{children}</Suspense>
    </div>
  );
}
