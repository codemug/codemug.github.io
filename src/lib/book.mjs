// Book helpers. A book's order, parts and chapter numbers come from its book.json alone, so moving a chapter is one edit there.

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]; // twelve parts is the ceiling

const inPart = (chapter) => typeof chapter.part === "number";

// The chapters that have a visible file, in book order. A chapter's number counts every chapter that sits in a part,
// hidden ones included, so a draft does not renumber the rest. Front and back matter have no number.
export function outline(book, visibleSlugs) {
  const known = new Set(book.chapters.map((c) => c.slug));
  const stray = visibleSlugs.filter((slug) => !known.has(slug));
  if (stray.length) throw new Error(`chapter files not listed in book.json: ${stray.join(", ")}`);
  const visible = new Set(visibleSlugs);
  let n = 0;
  return book.chapters
    .map((c) => ({ ...c, n: inPart(c) ? ++n : null }))
    .filter((c) => visible.has(c.slug));
}

export function neighbours(chapters, slug) {
  const i = chapters.findIndex((c) => c.slug === slug);
  if (i < 0) return { prev: null, next: null };
  return { prev: chapters[i - 1] ?? null, next: chapters[i + 1] ?? null };
}

// Front matter, then each part with its chapters, then back matter. Groups with no visible chapter are dropped.
export function groups(book, chapters) {
  const of = (part) => chapters.filter((c) => c.part === part);
  return [
    { numeral: "", title: "", blurb: "", chapters: of("front") },
    ...book.parts.map((p, i) => ({ numeral: NUMERALS[i], title: p.title, blurb: p.blurb, chapters: of(i + 1) })),
    { numeral: "", title: "", blurb: "", chapters: of("back") },
  ].filter((g) => g.chapters.length > 0);
}

export function label(book, chapter) {
  return inPart(chapter) ? `Part ${NUMERALS[chapter.part - 1]} · Chapter ${chapter.n}` : "";
}

// Reading time in whole minutes, at 230 words a minute.
export function minutes(text) {
  const words = typeof text === "string" ? text.split(/\s+/).filter(Boolean).length : 0;
  return Math.max(1, Math.round(words / 230));
}
