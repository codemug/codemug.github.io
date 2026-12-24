import { glob } from "astro/loaders";
import { defineCollection, z } from "astro:content";

// Blog posts live as Markdown in src/content/blog/. Each file's name (minus
// .md) becomes its URL slug: src/content/blog/my-post.md -> /blog/my-post/.
const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    // Hidden in production builds; visible in `astro dev`.
    draft: z.boolean().default(false),
    // Set this ONLY when the post was FIRST published somewhere else and that
    // URL should stay the canonical source (search-engine credit). Leave it
    // unset for original posts, and this blog is the canonical home - which is
    // the whole point: publish here first, then syndicate elsewhere with a
    // canonical link pointing back to this URL.
    canonicalUrl: z.string().url().optional(),
    // Optional per-post social-card image (absolute path from /public, e.g.
    // "/og/my-post.png"). Falls back to the site default.
    ogImage: z.string().optional(),
    // Show the giscus comments + reactions section. Set false to opt a post out.
    comments: z.boolean().default(true),
    // Show the "On this page" index, built from the post's own headings. Set false to opt a post out.
    toc: z.boolean().default(true),
  }),
});

// A book is a folder of chapters, src/content/book/<book>/<chapter>.mdx, served at
// /books/<book>/<chapter>/. The order of the chapters and the parts they sit in live
// in the book.json beside them, so a chapter file carries only its own text.
const book = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/book" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    // Hidden in production builds; visible in `astro dev`. A book whose chapters
    // are all drafts has no contents page in production either.
    draft: z.boolean().default(false),
    comments: z.boolean().default(true),
    // No `toc` switch here: every page of a book carries the index of the whole book.
  }),
});

export const collections = { blog, book };
