import { site, type DivisionKey } from "./site";

/**
 * WhatsApp click-to-chat. Every WhatsApp link on the site is built here from the one configured
 * number (site.whatsapp), so no page ever holds a phone number or wa.me URL of its own.
 */
export type WhatsAppContext = "general" | "technologies" | "academy" | "innovations" | "finishing-school";

export const whatsappMessages: Record<WhatsAppContext, string> = {
  general: "Hello Cognicsa team, I would like to know more about your services.",
  technologies:
    "Hello Cognicsa Technologies, I am interested in your AI, software development and engineering solutions. Could you share more details?",
  academy:
    "Hello Cognicsa Academy, I am interested in your training programmes. Could you share the course details, duration, syllabus and admission information?",
  innovations: "Hello Cognicsa Innovations, I would like to discuss a technology product or innovation opportunity.",
  "finishing-school":
    "Hello Cognicsa Academy, I am interested in the six-month AI Finishing School programme. Please share the curriculum, duration, fees and upcoming batch details.",
};

/** The division an enquiry belongs to, for routing and analytics. */
export const whatsappDivision: Record<WhatsAppContext, DivisionKey | "general"> = {
  general: "general",
  technologies: "technologies",
  academy: "academy",
  innovations: "innovations",
  "finishing-school": "academy",
};

/** wa.me link with the message URL-encoded, or null while no number is configured. */
export function whatsappHref(context: WhatsAppContext, message = whatsappMessages[context]): string | null {
  if (!site.whatsapp) return null;
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;
}

/** The right conversation for the page a visitor is on. */
export function contextForPath(pathname: string): WhatsAppContext {
  if (pathname.startsWith("/academy/programmes/ai-finishing-school")) return "finishing-school";
  if (pathname.startsWith("/academy")) return "academy";
  if (pathname.startsWith("/technologies")) return "technologies";
  if (pathname.startsWith("/innovations")) return "innovations";
  return "general";
}
