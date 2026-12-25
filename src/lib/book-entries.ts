// Loads a book for the pages: its book.json and the chapter files that are visible in this build, in book order.
import { getCollection, render } from "astro:content";
// ponytail: one book. A second book turns this import into a glob over src/content/book/*/book.json.
import book from "../content/book/building-ai-agents-2027/book.json";
import { groups, outline } from "./book.mjs";
import { buildIndex } from "./post-index.mjs";

export async function loadBook() {
  const prefix = `${book.slug}/`;
  // Drafts are hidden in production builds, visible in `astro dev`.
  const entries = await getCollection("book", ({ id, data }) => id.startsWith(prefix) && (import.meta.env.PROD ? !data.draft : true));
  const bySlug = new Map(entries.map((entry) => [entry.id.slice(prefix.length), entry]));
  const chapters = outline(book, [...bySlug.keys()]).map((chapter) => ({ ...chapter, entry: bySlug.get(chapter.slug)! }));
  return { book, chapters };
}

type Loaded = Awaited<ReturnType<typeof loadBook>>;

// The whole book as one index, for the navigation that every book page carries: the parts, their chapters,
// and each chapter's sections as Astro reports them for the rendered page.
export async function loadIndex({ book, chapters }: Loaded) {
  const home = `/books/${book.slug}/`;
  const items = await Promise.all(
    chapters.map(async (chapter) => ({
      slug: chapter.slug,
      part: chapter.part,
      n: chapter.n,
      title: chapter.entry.data.title,
      href: `${home}${chapter.slug}/`,
      sections: buildIndex((await render(chapter.entry)).headings),
    })),
  );
  return { title: book.title, home, parts: groups(book, items) };
}
