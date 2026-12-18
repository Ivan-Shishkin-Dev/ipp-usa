import type { APIRoute } from "astro";
import { getPosts } from "../data/blog";
import { site } from "../data/site";

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// The blog's RSS feed, at the same address as on the old site.
export const GET: APIRoute = async context => {
  const posts = await getPosts();
  const items = posts.map(post => {
    const link = new URL(`/blog/${post.id}/`, context.site).href;
    return `<item><title>${escape(post.data.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${post.data.date.toUTCString()}</pubDate><description>${escape(post.data.description)}</description></item>`;
  });
  const feed = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escape(site.name)}</title><link>${new URL("/blog/", context.site).href}</link><description>${escape(site.name)} blog</description>${items.join("")}</channel></rss>`;
  return new Response(feed, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
};
