"use client";

import { Suspense } from "react";
import { useSelectedLayoutSegment } from "next/navigation";

/**
 * Renders the public website chrome (header, footer, intro, WhatsApp button, analytics) everywhere except the
 * admin panel, which has its own layout. Used from the root layout, so the selected segment is the first path
 * segment ("admin" for every admin route). Every public route is static, so the segment resolves during
 * prerendering and the chrome is in the HTML exactly as before; the Suspense boundary only matters for admin
 * routes with request-time params.
 */
export function PublicOnly({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  return useSelectedLayoutSegment() === "admin" ? null : <>{children}</>;
}
