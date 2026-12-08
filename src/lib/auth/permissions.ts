/** Capability matrix tying SEO Engine features to Admin Panel roles. */
export type Role = "SUPER_ADMIN" | "SEO_MANAGER" | "CONTENT_MANAGER" | "EDITOR";

export const capabilities = {
  "seo.view": ["SUPER_ADMIN", "SEO_MANAGER", "CONTENT_MANAGER", "EDITOR"],
  "seo.keywords": ["SUPER_ADMIN", "SEO_MANAGER"],
  "seo.audit": ["SUPER_ADMIN", "SEO_MANAGER"],
  "seo.optimizer": ["SUPER_ADMIN", "SEO_MANAGER"],
  "seo.links": ["SUPER_ADMIN", "SEO_MANAGER", "CONTENT_MANAGER"],
  "seo.reports": ["SUPER_ADMIN", "SEO_MANAGER"],
  "content.generate": ["SUPER_ADMIN", "SEO_MANAGER", "CONTENT_MANAGER"],
  "content.edit": ["SUPER_ADMIN", "SEO_MANAGER", "CONTENT_MANAGER", "EDITOR"],
  "content.publish": ["SUPER_ADMIN", "CONTENT_MANAGER"],
  "growth.view": ["SUPER_ADMIN", "SEO_MANAGER", "CONTENT_MANAGER"],
  "growth.manage": ["SUPER_ADMIN", "SEO_MANAGER"],
  "analytics.view": ["SUPER_ADMIN", "SEO_MANAGER", "CONTENT_MANAGER"],
  "analytics.manage": ["SUPER_ADMIN", "SEO_MANAGER"],
  // Website CMS (separate from the SEO engine). SEO_MANAGER can view the CMS but not change it (the "Viewer" role).
  "cms.view": ["SUPER_ADMIN", "SEO_MANAGER", "CONTENT_MANAGER", "EDITOR"],
  "cms.edit": ["SUPER_ADMIN", "CONTENT_MANAGER", "EDITOR"],
  "cms.media": ["SUPER_ADMIN", "CONTENT_MANAGER", "EDITOR"],
  "cms.publish": ["SUPER_ADMIN", "CONTENT_MANAGER"],
  "cms.forms": ["SUPER_ADMIN", "CONTENT_MANAGER"],
  "cms.submissions": ["SUPER_ADMIN", "CONTENT_MANAGER"],
  "cms.settings": ["SUPER_ADMIN"],
  "settings.credentials": ["SUPER_ADMIN"],
  "settings.automation": ["SUPER_ADMIN"],
  "settings.users": ["SUPER_ADMIN"],
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof capabilities;

export const can = (role: Role, cap: Capability) => (capabilities[cap] as readonly Role[]).includes(role);

export const roleLabels: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  SEO_MANAGER: "SEO Manager",
  CONTENT_MANAGER: "Content Manager",
  EDITOR: "Editor",
};
