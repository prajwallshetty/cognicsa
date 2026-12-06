import "server-only";
import { site } from "@/lib/academy/site";

type Delivery = { ok: true } | { ok: false; reason: "not_configured" | "failed" };

/**
 * Sends a validated enquiry. Configure ONE of:
 *  - RESEND_API_KEY + ENQUIRY_TO_EMAIL (+ optional ENQUIRY_FROM_EMAIL) — email via Resend
 *  - ENQUIRY_WEBHOOK_URL — JSON POST to any endpoint (CRM, Slack/Zapier, serverless function)
 * Without configuration nothing is stored or sent, and the caller says so.
 */
export async function deliverEnquiry(kind: string, label: string, data: Record<string, string>): Promise<Delivery> {
  const { RESEND_API_KEY, ENQUIRY_TO_EMAIL, ENQUIRY_FROM_EMAIL, ENQUIRY_WEBHOOK_URL } = process.env;
  const rows = Object.entries(data).filter(([k]) => k !== "consent");

  try {
    if (RESEND_API_KEY && ENQUIRY_TO_EMAIL) {
      const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n");
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: ENQUIRY_FROM_EMAIL ?? `Cognicsa Academy Website <no-reply@${new URL(site.url).hostname}>`,
          to: ENQUIRY_TO_EMAIL.split(",").map((s) => s.trim()),
          reply_to: data.email,
          subject: `[${label}] ${data.name}`,
          text,
        }),
      });
      return res.ok ? { ok: true } : { ok: false, reason: "failed" };
    }
    if (ENQUIRY_WEBHOOK_URL) {
      const res = await fetch(ENQUIRY_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, label, submittedAt: new Date().toISOString(), data: Object.fromEntries(rows) }),
      });
      return res.ok ? { ok: true } : { ok: false, reason: "failed" };
    }
    return { ok: false, reason: "not_configured" };
  } catch {
    return { ok: false, reason: "failed" };
  }
}
