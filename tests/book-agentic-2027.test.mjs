// "Building AI agents in 2027", the book: the style contract on every chapter, the book's structure, figures that
// exist and are used once, and public safety. Run: node --test tests/book-agentic-2027.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const DECK = 'src/components/illustrations/deck';
const DIR = 'src/content/book/building-ai-agents-2027';
const bookJson = readFileSync(`${DIR}/book.json`, 'utf8');
const book = JSON.parse(bookJson);
const HOME = `/books/${book.slug}/`;
const figures = JSON.parse(readFileSync(`${DECK}/figures.json`, 'utf8'));
const manifest = JSON.parse(readFileSync(`${DECK}/slides.json`, 'utf8'));
const names = Object.keys(figures).filter((n) => n.startsWith('ag-'));
const slideIds = names.flatMap((n) => figures[n].slides);
const BAD = /[—–‘’“”]/;

let n = 0;
const chapters = book.chapters.map((c) => {
  const text = readFileSync(`${DIR}/${c.slug}.mdx`, 'utf8');
  const [, front, body] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  // prose only: no fenced code, no inline code
  const prose = body.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  return { ...c, n: typeof c.part === 'number' ? ++n : null, text, front, body, prose };
});
const each = (check) => { for (const c of chapters) check(c); };

test('book.json lists every chapter file once, in parts that exist, with front matter first and back matter last', () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.mdx')).map((f) => f.slice(0, -4)).sort();
  assert.deepEqual(book.chapters.map((c) => c.slug).sort(), files);
  assert.equal(new Set(files).size, files.length);
  const rank = (c) => (c.part === 'front' ? 0 : c.part === 'back' ? book.parts.length + 1 : c.part);
  for (const c of book.chapters) assert.ok(c.part === 'front' || c.part === 'back' || (Number.isInteger(c.part) && c.part >= 1 && c.part <= book.parts.length), `part of ${c.slug}`);
  assert.deepEqual(book.chapters.map(rank), book.chapters.map(rank).sort((a, b) => a - b), 'chapters are grouped by part, in order');
  for (let p = 1; p <= book.parts.length; p++) assert.ok(book.chapters.some((c) => c.part === p), `part ${p} has a chapter`);
  assert.ok(n >= 12, `only ${n} numbered chapters`);
});

test('the book has a publication date, and a chapter page hands it to the layout for its article metadata', () => {
  assert.match(book.published ?? '', /^\d{4}-\d{2}-\d{2}$/, 'book.json needs a published date such as 2026-12-25');
  const chapterPage = readFileSync('src/pages/books/[book]/[chapter].astro', 'utf8');
  assert.match(chapterPage, /publishedTime=\{new Date\(book\.published\)\.toISOString\(\)\}/);
});

test('the single article is retired, so the text is not published twice', () => {
  assert.equal(existsSync('src/content/blog/agentic-engineering-2027.mdx'), false);
});

test('frontmatter of every chapter has a title, a description and a draft flag', () => each((c) => {
  for (const k of ['title', 'description']) assert.match(c.front, new RegExp(`^${k}: ".+"$`, 'm'), `${k} of ${c.slug}`);
  assert.match(c.front, /^draft: (true|false)$/m, c.slug);
}));

test('style: no em dashes, en dashes or curly quotes in the chapters, book.json, the captions or the slides', () => {
  each((c) => assert.equal(BAD.test(c.text), false, c.slug));
  assert.equal(BAD.test(bookJson), false, 'book.json');
  for (const name of names) for (const cap of Object.values(figures[name].captions)) assert.equal(BAD.test(cap), false, `caption of ${name}`);
  for (const id of slideIds) assert.equal(BAD.test(readFileSync(`${DECK}/slides/${id}.html`, 'utf8')), false, `slide ${id}`);
});

test('style: no colon in the middle of a prose sentence', () => each((c) => {
  // a colon may end a line (it introduces a list or a code block) or follow a bold label; links and times are not prose colons
  const lines = c.prose.replace(/\]\([^)]*\)/g, ']').split('\n').filter((l) => !/^(import |<|\|)/.test(l));
  const hits = lines.filter((l) => /:(?!\s*$)/.test(l.replace(/\*\*[^*]+:\*\*/g, '').replace(/^#+ .*$/, '')));
  assert.deepEqual(hits, [], c.slug);
}));

test("style: source text is rephrased, not quoted, so only the author's own short phrases stay in double quotes", () => {
  // The author asked for passages from docs to be put in the book's own words. Prose only: code is already stripped.
  const OWN = ['who is asking', 'Sign in with', 'agent', 'application', 'owner of this document',
    'member of the team that owns this folder', 'no more than three deployments an hour'];
  each((c) => {
    const lines = c.prose.split('\n').filter((l) => !/^(import |<)/.test(l));
    const quoted = lines.flatMap((l) => [...l.matchAll(/"([^"\n]+)"/g)].map((m) => m[1]));
    assert.deepEqual(quoted.filter((q) => !OWN.includes(q)), [], c.slug);
  });
  for (const name of names) for (const cap of Object.values(figures[name].captions)) assert.equal(/"/.test(cap), false, `quoted text in the caption of ${name}`);
});

test('style: no roadmap openers and no proof-of-checking phrasing', () => each((c) => {
  for (const re of [/\bIn this (section|chapter)\b/i, /\bLet's dive\b/i, /\bthis (part|section|chapter) covers\b/i, /\bthe research\b/i, /\bwe (checked|verified|measured)\b/i, /\bas of 20\d\d\b/i]) {
    assert.equal(re.test(c.prose), false, `rejected phrasing ${re} in ${c.slug}`);
  }
}));

test('style: the book speaks in its own voice, so no document is the speaker of a sentence', () => each((c) => {
  // The author asked for "its docs say ..." to be said directly, with a link on the words. A company may still be
  // the subject where who says it matters (a claim about its own conduct, a warning, a measurement of its own).
  const text = c.prose.replace(/\]\([^)]*\)/g, ']');
  const DOC = "(?:docs?|documentation|README|guide|notes|write-up|post|page|spec|proposal|source)";
  const SAYS = "(?:say|says|said|state|states|describe|describes|warn|warns|note|notes|explain|explains|point out|points out|add|adds|tell|tells|ask|asks|argue|argues)";
  const hits = [
    ...text.matchAll(new RegExp(`[^.\\n]*\\b${DOC}\\]?(?:'s)? (?:\\w+ ){0,3}?${SAYS}\\b[^.\\n]*`, 'gi')),
    ...text.matchAll(/[^.\n]*\b(?:describes itself|calls itself|presents itself|by its own account|according to the)\b[^.\n]*/gi),
  ].map((m) => m[0].trim());
  const OWN = [/Part \d\]? of (?:my|the) SRE guide/, /^The page (?:makes|shows)/, /it states the job clearly/, /^A fetched page can tell the model/];
  assert.deepEqual(hits.filter((h) => !OWN.some((re) => re.test(h))), [], c.slug);
}));

test('structure: a chapter takes its title from the frontmatter, so its body has sections but no H1 and no numbered heading', () => each((c) => {
  // a line that starts with # inside a fenced code block is sample text, not a heading of the book
  const text = c.body.replace(/```[\s\S]*?```/g, '');
  assert.equal([...text.matchAll(/^# /gm)].length, 0, `an H1 in ${c.slug}`);
  assert.equal([...text.matchAll(/^#+ \d+\. /gm)].length, 0, `a numbered heading in ${c.slug}`);
  if (c.n !== null) assert.ok([...text.matchAll(/^## /gm)].length >= 1, `${c.slug} has no section`);
}));

test('cross-references: every link into the book reaches a chapter, and a link that says chapter N reaches chapter N', () => {
  const bySlug = new Map(chapters.map((c) => [c.slug, c]));
  each((c) => {
    for (const m of c.body.matchAll(/\[([^\]]*)\]\(\/books\/([^)]*)\)/g)) {
      const target = m[2].match(new RegExp(`^${book.slug}/([a-z0-9-]+)/$`));
      assert.ok(target && bySlug.has(target[1]), `${c.slug} links to /books/${m[2]}`);
      const said = m[1].match(/^(?:[Cc]hapter )?(\d+)$/);
      if (said) assert.equal(Number(said[1]), bySlug.get(target[1]).n, `${c.slug}: "${m[1]}" points at ${target[1]}`);
    }
    // the article's own words for its parts are gone, and a bare number is always a link
    assert.equal(/\b[Ss]ections? \d+/.test(c.prose), false, `a section number in ${c.slug}`);
    assert.equal(/\b[Cc]hapters? \d+/.test(c.prose.replace(/\[[^\]]*\]\([^)]*\)/g, '')), false, `an unlinked chapter number in ${c.slug}`);
  });
});

test('nothing is left unfinished in the text', () => each((c) => {
  for (const re of [/\[OPEN\b/, /\[FIGURE\b/, /\bTODO\b/, /is being drafted/]) assert.equal(re.test(c.body), false, `left in ${c.slug}: ${re}`);
}));

test('figures: the book uses only deck figures, each ag- figure exactly once, in figures.json order', () => {
  const used = [];
  each((c) => {
    assert.ok(!c.text.includes('<Fig ') && !c.text.includes('AnimRuntime'), c.slug);
    const mine = [...c.body.matchAll(/<DeckFig name="([^"]+)" \/>/g)].map((m) => m[1]);
    used.push(...mine);
    // a chapter with figures loads the runtime once, before its first figure, and a chapter without figures does not load it
    assert.equal((c.text.match(/<DeckRuntime \/>/g) || []).length, mine.length ? 1 : 0, `DeckRuntime in ${c.slug}`);
    if (mine.length) assert.ok(c.body.indexOf('<DeckRuntime />') < c.body.indexOf('<DeckFig '), `DeckRuntime comes first in ${c.slug}`);
  });
  assert.deepEqual(used, names);
  assert.ok(names.length >= 6, `only ${names.length} figures`);
});

test('figures: every slide exists, its steps match the manifest, and its caption says what is made up or shortened', () => {
  for (const name of names) {
    let states = 0;
    for (const id of figures[name].slides) {
      const file = `${DECK}/slides/${id}.html`;
      assert.ok(existsSync(file), `slide file ${id}`);
      const html = readFileSync(file, 'utf8');
      const steps = Number((html.match(/data-steps="(\d+)"/) || [])[1] || 0);
      assert.ok(manifest[id], `manifest entry for ${id}`);
      assert.equal(manifest[id].steps, steps, `steps of ${id}`);
      assert.match(html, new RegExp(`<section class="slide" id="${id}"`), `section id of ${id}`);
      assert.match(html, new RegExp(`aria-labelledby="${id}-t ${id}-d"`), `accessible name of ${id}`);
      const cap = figures[name].captions[id];
      assert.ok(cap.length > 20 && /\)$/.test(cap), `caption tag of ${id}`);
      states += steps + 1;
    }
    assert.ok(states <= 12, `${name}: ${states} states`);
  }
});

test('the a-prefixed slides on disk are exactly the slides of this book, with no orphan and none missing', () => {
  const onDisk = readdirSync(`${DECK}/slides`).filter((f) => /^a\d/.test(f)).map((f) => f.slice(0, -5)).sort();
  assert.deepEqual(onDisk, [...slideIds].sort());
});

test('public safety: no internal names, account ids or local paths in the chapters, book.json or the slides', () => {
  const banned = /careem|\/Users\/|claude-workspaces|\.lanes|AKIA[0-9A-Z]{8,}|\b(?!1{12}\b)\d{12}\b/i;
  each((c) => assert.equal(banned.test(c.text), false, c.slug));
  assert.equal(banned.test(bookJson), false, 'book.json');
  for (const id of slideIds) assert.equal(banned.test(readFileSync(`${DECK}/slides/${id}.html`, 'utf8')), false, id);
});

test('one running example: get_weather takes a city, and the vendors\' location parameter is not left in', () => {
  const code = chapters.flatMap((c) => [...c.body.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((m) => m[1])).join('\n');
  assert.ok(code.includes('"city"'));
  assert.equal(/"location"|"units?"/.test(code), false);
});

// Wiring: the two page templates and the collection.
const chapterPage = readFileSync('src/pages/books/[book]/[chapter].astro', 'utf8');
const contentsPage = readFileSync('src/pages/books/[book]/index.astro', 'utf8');
const loader = readFileSync('src/lib/book-entries.ts', 'utf8');
const schema = readFileSync('src/content.config.ts', 'utf8');

test('the book collection reads the chapter files, and drafts are hidden in a production build', () => {
  assert.match(schema, /const book = defineCollection\(\{\s*loader: glob\(\{ pattern: "\*\*\/\*\.mdx", base: "\.\/src\/content\/book" \}\)/);
  assert.match(schema, /export const collections = \{ blog, book \};/);
  assert.match(loader, /import\.meta\.env\.PROD \? !data\.draft : true/);
  assert.match(loader, /outline\(book, \[\.\.\.bySlug\.keys\(\)\]\)/);
});

test('a chapter page has the index, a way back to the contents, and previous and next links', () => {
  assert.match(chapterPage, /const \{ Content \} = await render\(chapter\.entry\);/);
  assert.match(chapterPage, /<PostIndex book=\{\{ \.\.\.index, current: chapter\.slug \}\} \/>/);
  assert.ok(chapterPage.indexOf('<PostIndex ') < chapterPage.indexOf('<article '), 'index comes before the article');
  assert.match(chapterPage, /props: \{ book, chapter, index, \.\.\.neighbours\(chapters, chapter\.slug\) \}/);
  assert.match(chapterPage, /<nav\s+aria-label="Chapters"/);
  assert.match(chapterPage, /rel=\{rel\}/);
  assert.match(chapterPage, /href=\{home\}/);
});

test('the contents page lists the parts and their chapters, and is not built when no chapter is visible', () => {
  assert.match(contentsPage, /return chapters\.length > 0 \? \[\{ params: \{ book: book\.slug \}, props: \{ book, chapters, index: await loadIndex\(loaded\) \} \}\] : \[\];/);
  assert.match(contentsPage, /const parts = groups\(book, chapters\);/);
  assert.match(contentsPage, /href=\{`\$\{home\}\$\{chapter\.slug\}\/`\}/);
});

test('style contract: no em dashes, en dashes or curly quotes in the book templates', () => {
  for (const file of [chapterPage, contentsPage, loader]) assert.equal(BAD.test(file), false);
});

test('the home page carries a banner for the book that links to its contents page, and only when a chapter is visible', () => {
  const homePage = readFileSync('src/pages/index.astro', 'utf8');
  assert.match(homePage, /import \{ loadBook \} from "\.\.\/lib\/book-entries";/);
  assert.match(homePage, /const \{ book, chapters \} = await loadBook\(\);/);
  const banner = homePage.match(/chapters\.length > 0 && \(\s*<a\b[\s\S]*?<\/a>\s*\)/);
  assert.ok(banner, 'the banner is one link, shown only when a chapter is visible');
  assert.match(banner[0], /href=\{`\/books\/\$\{book\.slug\}\/`\}/);
  assert.match(banner[0], /\{book\.title\}/);
  assert.equal(BAD.test(banner[0]), false);
  const at = homePage.indexOf(banner[0]);
  assert.ok(at > homePage.indexOf('Get in touch'), 'the banner sits below the Get in touch button');
  assert.ok(at < homePage.indexOf('</header>'), 'the banner is still inside the hero');
});

test('the writing page lists the book as an entry among the posts, by date, with a book icon before its title', () => {
  const writing = readFileSync('src/pages/blog/index.astro', 'utf8');
  // one list holds the posts and the book, newest first, and the book is in it only when a chapter is visible
  assert.match(writing, /\.\.\.\(chapters\.length > 0\s*\?\s*\[/);
  assert.match(writing, /href: `\/books\/\$\{book\.slug\}\/`/);
  assert.match(writing, /date: new Date\(book\.published\)/);
  assert.match(writing, /\.sort\(\(a, b\) => b\.date\.getTime\(\) - a\.date\.getTime\(\)\)/);
  assert.match(writing, /\{entries\.map\(\(entry\) => \(/);
  assert.equal((writing.match(/<ul\b/g) ?? []).length, 1, 'one list, no separate card for the book');
  // the icon is decoration, so the entry also says "Book" to a screen reader
  const icon = writing.match(/\{entry\.isBook && \(([\s\S]*?)\)\}/);
  assert.ok(icon, 'the book entry starts with an icon');
  assert.match(icon[1], /<svg[^>]*aria-hidden="true"/);
  assert.match(icon[1], /<span class="sr-only">Book: <\/span>/);
  assert.ok(writing.indexOf(icon[0]) < writing.indexOf('{entry.title}'), 'the icon comes before the title');
  assert.equal(BAD.test(writing), false);
});

test('the book has its own link preview image, 1200 by 630, and every book page hands it to the layout', () => {
  const file = `public/og/${book.slug}.png`;
  assert.ok(existsSync(file), `${file} is missing: run npm run og:book`);
  const png = readFileSync(file);
  assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length < 1_000_000, 'the image is under 1 MB');
  for (const page of [chapterPage, contentsPage]) {
    assert.match(page, /ogImage=\{`\/og\/\$\{book\.slug\}\.png`\}/);
    assert.match(page, /ogImageAlt=\{`\$\{book\.title\}\. \$\{book\.subtitle\}\. A book by Usman Shahid\.`\}/);
  }
});

test("the preview image is drawn from a template that carries the book's current title, subtitle and counts", () => {
  const template = readFileSync('scripts/og-book.html', 'utf8');
  const text = template.replace(/<style[\s\S]*?<\/style>/, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(text.includes(book.subtitle), 'subtitle');
  // the title is split over two lines in the template, so compare without spaces
  assert.ok(text.replace(/ /g, '').includes(book.title.replace(/ /g, '')), 'title');
  assert.ok(text.includes(`${chapters.filter((c) => c.n !== null).length} chapters`), 'chapter count');
  assert.ok(text.includes(`${book.parts.length} parts`), 'part count');
  assert.ok(text.includes(`${names.length} figures`), 'figure count');
  assert.equal(BAD.test(template), false);
});

test('the layout takes the alt text of the preview image from the page, with the profile line as the default', () => {
  const base = readFileSync('src/layouts/Base.astro', 'utf8');
  assert.match(base, /ogImageAlt\?: string;/);
  assert.match(base, /ogImageAlt = "Usman Shahid · Staff Site Reliability Engineer",/);
  assert.match(base, /<meta property="og:image:alt" content=\{ogImageAlt\} \/>/);
});
