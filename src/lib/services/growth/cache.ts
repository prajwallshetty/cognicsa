import "server-only";
import { revalidateTag } from "next/cache";

/** Expires a cache tag immediately. Works from server actions, route handlers and background jobs. */
export const bust = (...tags: string[]) => { for (const t of tags) revalidateTag(t, { expire: 0 }); };
