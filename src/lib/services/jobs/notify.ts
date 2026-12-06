import "server-only";
import { db } from "@/lib/prisma";

/**
 * Records an in-app notification and, when configured, also emails
 * (RESEND_API_KEY + NOTIFY_EMAIL_TO) or POSTs to NOTIFY_WEBHOOK_URL.
 */
export async function notify(level: "info" | "warning" | "error", title: string, body?: string) {
  await db().notification.create({ data: { level, title, body } });
  if (level === "info") return;
  const { RESEND_API_KEY, NOTIFY_EMAIL_TO, NOTIFY_EMAIL_FROM, NOTIFY_WEBHOOK_URL } = process.env;
  try {
    if (RESEND_API_KEY && NOTIFY_EMAIL_TO) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: NOTIFY_EMAIL_FROM ?? "Cognicsa Academy <no-reply@cognicsa.com>", to: NOTIFY_EMAIL_TO.split(",").map((s) => s.trim()), subject: `[SEO Engine] ${title}`, text: body ?? title }),
        signal: AbortSignal.timeout(15_000),
      });
    }
    if (NOTIFY_WEBHOOK_URL) {
      await fetch(NOTIFY_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ level, title, body }), signal: AbortSignal.timeout(15_000) });
    }
  } catch {
    // Notification delivery must never break job processing.
  }
}
