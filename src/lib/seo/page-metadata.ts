import type { Metadata } from "next";
import { pageOverride } from "@/lib/blog/live";

/**
 * Applies an approved SEO Engine override (title and/or description) to a page's own metadata. Without an
 * override, or without a reachable database, the page's metadata is returned unchanged. Pages use it as
 * `export const generateMetadata = withSeoOverrides(metadata)`.
 */
export function withSeoOverrides(source: Metadata | (() => Promise<Metadata>)) {
  return async function generateMetadata(): Promise<Metadata> {
    const base = typeof source === "function" ? await source() : source;
    const path = typeof base.alternates?.canonical === "string" ? base.alternates.canonical : null;
    const o = path ? await pageOverride(path) : null;
    if (!o) return base;
    const title = o.title ?? null;
    const description = o.description ?? base.description;
    return {
      ...base,
      ...(title ? { title: { absolute: title } } : {}),
      description,
      openGraph: { ...base.openGraph, ...(title ? { title } : {}), description: description ?? undefined },
      twitter: { ...base.twitter, ...(title ? { title } : {}), description: description ?? undefined },
    };
  };
}
