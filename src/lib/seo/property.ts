/** Whether `url` lies inside a Search Console property: a domain property (`sc-domain:example.com`) or a URL-prefix property. */
export function urlInProperty(url: string, property: string) {
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (!/^https?:$/.test(u.protocol)) return false;
  if (property.startsWith("sc-domain:")) { const d = property.slice(10).toLowerCase(); return u.hostname === d || u.hostname.endsWith(`.${d}`); }
  return u.toString().startsWith(property);
}
