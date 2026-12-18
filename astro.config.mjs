import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

// Addresses from the old Wix site, so existing links and search results keep working.
const moved = {
  "/projects-7": "/projects/",
  "/contact-8": "/contact/",
  "/cart-page": "/cart/",
  "/category/all-products": "/shop/",
  "/category/equipment": "/shop/equipment/",
  "/category/storage": "/shop/storage/",
  "/category/tools": "/shop/tools/",
  "/product-page/[slug]": "/products/[slug]",
  "/post/[slug]": "/blog/[slug]",
  "/english-privacy-policy": "/privacy-policy/",
  "/english-terms-conditions": "/terms-conditions/",
  "/english-refund-policy": "/refund-policy/",
  "/success-message": "/quote-received/",
};

export default defineConfig({
  // Used for canonical links, sharing tags, product data, and the sitemap.
  site: "https://www.ipp-usa.com",
  devToolbar: { enabled: false },
  redirects: moved,
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
