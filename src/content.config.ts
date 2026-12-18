import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Each file name is the post's address: my-post.md becomes /blog/my-post/.
const blog = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/blog" }),
  schema: ({ image }) => z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    author: z.string(),
    /** Reading time in minutes */
    minutes: z.number(),
    image: image(),
  }),
});

export const collections = { blog };
