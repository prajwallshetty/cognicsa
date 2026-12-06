import Link from "next/link";
import { Button } from "@/components/website/ui/button";

export const metadata = { title: "Page not found", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <section className="container-x py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-5xl">We couldn&apos;t find that page</h1>
      <p className="mx-auto mt-4 max-w-md text-muted">The page may have moved. Try our courses or get in touch.</p>
      <div className="mt-8 flex justify-center gap-3"><Button asChild><Link href="/courses">View courses</Link></Button><Button asChild variant="secondary"><Link href="/contact">Contact</Link></Button></div>
    </section>
  );
}
