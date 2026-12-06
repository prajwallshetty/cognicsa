import Link from "next/link";
import { ArrowUpRight, Clock, Signal } from "lucide-react";
import type { Course } from "@/lib/academy/content/courses";
import { cn } from "@/lib/utils";

export function CourseCard({ course, featured }: { course: Course; featured?: boolean }) {
  return (
    <Link
      href={`/courses/${course.slug}`}
      className={cn(
        "group flex h-full flex-col rounded-[var(--radius-lg)] border border-line bg-white p-7 transition-[border-color,box-shadow] duration-300 hover:border-royal/30 hover:shadow-lift",
        featured && "bg-navy-900 text-white hover:border-sky/40",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className={cn("rounded-full px-3 py-1 font-mono text-[0.6875rem] tracking-wider uppercase", featured ? "bg-white/10 text-sky" : "bg-royal-soft text-royal")}>{course.duration}</span>
        <span className={cn("flex size-9 items-center justify-center rounded-full border transition-colors", featured ? "border-white/20 group-hover:bg-white group-hover:text-navy-900" : "border-line group-hover:border-royal group-hover:bg-royal group-hover:text-white")}>
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
      </div>
      <h3 className={cn("mt-6 font-display text-2xl font-semibold tracking-tight", featured ? "text-white" : "text-navy-900")}>{course.name}</h3>
      <p className={cn("mt-3 flex-1 leading-relaxed", featured ? "text-white/65" : "text-muted")}>{course.lead}</p>
      <dl className={cn("mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t pt-5 text-sm", featured ? "border-white/10 text-white/60" : "border-line text-muted")}>
        <div className="flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden /><dt className="sr-only">Duration</dt><dd>{course.duration}</dd></div>
        <div className="flex items-center gap-1.5"><Signal className="size-3.5" aria-hidden /><dt className="sr-only">Level</dt><dd>{course.level}</dd></div>
      </dl>
    </Link>
  );
}
