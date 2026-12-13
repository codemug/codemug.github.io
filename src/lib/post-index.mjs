// Post index for the "On this page" nav: group headings into sections, then track the active one while scrolling.

// Group depth-3 headings under the depth-2 heading that precedes them, skipping every other depth and any slug-less heading.
export function buildIndex(headings) {
  if (!Array.isArray(headings)) return [];
  const sections = [];
  for (const h of headings) {
    if (!h || typeof h.slug !== "string" || h.slug === "") continue;
    const text = typeof h.text === "string" ? h.text.trim() : "";
    if (h.depth === 2) sections.push({ slug: h.slug, text, children: [] });
    else if (h.depth === 3 && sections.length) sections.at(-1).children.push({ slug: h.slug, text });
  }
  return sections;
}

// Last depth-2 heading at or above the line, and the last depth-3 heading reached after it.
export function activeIds(flat, line) {
  if (!Array.isArray(flat)) return { section: null, sub: null };
  let section = null;
  let sub = null;
  for (const h of flat) {
    if (h.top > line) continue;
    if (h.depth === 2) { section = h.slug; sub = null; }
    else if (h.depth === 3 && section !== null) sub = h.slug;
  }
  return { section, sub };
}
