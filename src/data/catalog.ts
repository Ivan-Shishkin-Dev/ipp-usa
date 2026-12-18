import type { ImageMetadata } from "astro";
import raw from "./products.json";

export interface Media {
  type: "photo" | "video";
  /** File in src/assets/products. For a video this is its still picture. */
  file: string;
  /** Address of the video file, for videos only */
  video?: string;
}
export interface Choice {
  label: string;
  /** Which of the product's photos to show when this choice is picked */
  media?: number;
}
export interface Option {
  title: string;
  required: boolean;
  choices: Choice[];
}
export interface Product {
  slug: string;
  name: string;
  price: number;
  brand: string | null;
  /** A short badge on the photo, such as "New!" */
  ribbon: string;
  inStock: boolean;
  categories: string[];
  /** Description as HTML */
  description: string;
  /** Description as plain text, for search engines and sharing */
  summary: string;
  options: Option[];
  /** Fold-out sections under the buy button, such as "Product Specifications" */
  info: { title: string; html: string }[];
  media: Media[];
}

/** In the order the shop shows them: newest first. */
export const products = raw as Product[];

const photos = import.meta.glob<{ default: ImageMetadata }>("../assets/products/*", { eager: true });
export function photo(file: string) {
  const match = photos[`../assets/products/${file}`];
  if (!match) throw new Error(`Missing product photo: ${file}`);
  return match.default;
}

export const categories = [
  { slug: "", name: "All Products" },
  { slug: "equipment", name: "Equipment" },
  { slug: "storage", name: "Storage" },
  { slug: "tools", name: "Tools" },
];
export const shopPath = (slug = "") => (slug ? `/shop/${slug}/` : "/shop/");
export const productPath = (slug: string) => `/products/${slug}/`;
export const inCategory = (name: string) => products.filter(product => product.categories.includes(name));

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const money = (amount: number) => usd.format(amount);

const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });
/** The filter groups for a list of products: each option title with every choice offered under it. */
export function filterGroups(list: Product[]) {
  const groups = new Map<string, Set<string>>();
  for (const product of list) {
    for (const option of product.options) {
      const labels = groups.get(option.title) ?? new Set<string>();
      option.choices.forEach(choice => labels.add(choice.label));
      groups.set(option.title, labels);
    }
  }
  return [...groups].map(([title, labels]) => ({ title, labels: [...labels].sort(byName) })).sort((a, b) => byName(a.title, b.title));
}

/** The choices of each option group, in the shape the shop filter reads. */
export const optionMap = (product: Product) =>
  Object.fromEntries(product.options.map(option => [option.title, option.choices.map(choice => choice.label)]));
