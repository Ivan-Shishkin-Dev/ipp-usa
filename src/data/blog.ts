import { getCollection } from "astro:content";

/** Newest first. Posts from the same day keep their order on the live blog. */
const liveOrder = [
  "essential-industrial-products-for-efficient-material-handling-solutions",
  "top-construction-material-handling-tips-for-warehouse-efficiency",
  "maximizing-warehouse-productivity-with-innovative-material-handling-equipment",
];
const rank = (id: string) => (liveOrder.includes(id) ? liveOrder.indexOf(id) : -1);

export async function getPosts() {
  const posts = await getCollection("blog");
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf() || rank(a.id) - rank(b.id));
}

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);
export const shortDate = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
/** The start of a post's text, cut at a word like the live blog's cards. */
export function excerpt(text: string, length = 130) {
  if (text.length <= length) return text;
  return text.slice(0, text.lastIndexOf(" ", length)) + "...";
}
