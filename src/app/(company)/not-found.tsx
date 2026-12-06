import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="relative -mt-[4rem] overflow-hidden bg-mist pt-[4rem]">
      <div aria-hidden className="bg-grid mask-radial absolute inset-0" />
      <div className="container-x relative py-32 text-center lg:py-44">
        <p className="eyebrow">Error 404</p>
        <h1 className="mt-6 font-display text-5xl font-semibold tracking-tight sm:text-6xl">This page doesn&apos;t exist.</h1>
        <p className="mx-auto mt-6 max-w-md text-lg text-muted">The link may be outdated, or the page may have moved.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/company">
              Back to home <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/company/contact">Contact us</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
