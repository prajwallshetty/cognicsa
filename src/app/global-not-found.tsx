import SiteLayout, { metadata as siteMetadata, viewport } from "./(site)/layout";
import Template from "./(site)/template";
import NotFound from "./(site)/not-found";

/**
 * 404 for URLs that match no route. The website and the admin panel have separate root layouts, so this renders
 * the website's own layout and 404 page, unchanged, exactly as a 404 looked before.
 */
export const metadata = siteMetadata;
export { viewport };

export default function GlobalNotFound() {
  return (
    <SiteLayout params={Promise.resolve({})}>
      <Template>
        <NotFound />
      </Template>
    </SiteLayout>
  );
}
