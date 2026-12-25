// The "On this page" index is wired once, in the post template, so every post gets it.
// Run: node --test tests/post-index-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const template = readFileSync('src/pages/blog/[...slug].astro', 'utf8');
const schema = readFileSync('src/content.config.ts', 'utf8');
const component = readFileSync('src/components/PostIndex.astro', 'utf8');

test('the post template takes the headings from render() and hands them to the index', () => {
  assert.match(template, /import PostIndex from "\.\.\/\.\.\/components\/PostIndex\.astro";/);
  assert.match(template, /const \{ Content, headings \} = await render\(post\);/);
  assert.equal((template.match(/<PostIndex headings=\{headings\} \/>/g) || []).length, 1);
});

test('the index is rendered outside the animated article, and a post can opt out with toc: false', () => {
  assert.ok(template.indexOf('<PostIndex ') < template.indexOf('<article '), 'index comes before the article');
  assert.match(template, /\{toc && <PostIndex headings=\{headings\} \/>\}/);
  assert.match(schema, /toc: z\.boolean\(\)\.default\(true\)/);
});

test('the component builds its list from the shared module and skips posts with fewer than two sections', () => {
  assert.match(component, /import \{ buildIndex \} from "\.\.\/lib\/post-index\.mjs";/);
  assert.match(component, /import \{ activeIds \} from "\.\.\/lib\/post-index\.mjs";/);
  assert.match(component, /\(book \|\| sections\.length >= 2\) &&/);
});

test('the list is a native popover inside a labelled nav, with a way to close it', () => {
  assert.match(component, /const name = book \? "Contents" : "On this page";/);
  assert.match(component, /<nav class="pi" aria-label=\{name\} data-post-index/);
  assert.match(component, /<div class="pi-list" id="pi-list" popover>/);
  assert.match(component, /popovertarget="pi-list"/);
  assert.match(component, /popovertargetaction="hide"/);
});

test('the styles cover print and reduced motion, and the rail clears the 1100px figures', () => {
  assert.match(component, /@media print \{\s*\.pi \{\s*display: none;/);
  assert.match(component, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(component, /left: calc\(50% - 550px - 28px - var\(--pi-w\)\);/);
  assert.match(component, /@media \(min-width: 1660px\)/);
});

// A book page gets the whole book in the same index, so a reader can go anywhere from any page.
const sectionList = readFileSync('src/components/PostIndexSections.astro', 'utf8');
const chapterPage = readFileSync('src/pages/books/[book]/[chapter].astro', 'utf8');
const contentsPage = readFileSync('src/pages/books/[book]/index.astro', 'utf8');
const bookLoader = readFileSync('src/lib/book-entries.ts', 'utf8');

test('on a book page the index is the whole book: parts, every chapter, and every chapter\'s sections', () => {
  assert.match(component, /book\.parts\.map\(\(part\) =>/);
  assert.match(component, /part\.chapters\.map\(\(chapter\) =>/);
  assert.match(component, /const here = chapter\.slug === book\.current;/);
  assert.match(component, /<details open=\{here\}>/);
  assert.match(component, /aria-current=\{here \? "page" : undefined\}/);
  // the chapter being read lists its sections as links into this page, every other chapter as links to its own page
  assert.match(component, /<PostIndexSections sections=\{chapter\.sections\} base=\{here \? "" : chapter\.href\} \/>/);
  assert.match(component, /<PostIndexSections sections=\{sections\} \/>/);
});

test('only the sections of the page being read are tracked while scrolling', () => {
  assert.match(sectionList, /const here = base === "";/);
  assert.match(sectionList, /href=\{`\$\{base\}#\$\{s\.slug\}`\} data-pi-link=\{here \? s\.slug : undefined\}/);
  assert.match(sectionList, /data-pi-section=\{here \? s\.slug : undefined\}/);
});

test('every book page, the contents page included, hands the whole book to the index', () => {
  assert.match(bookLoader, /sections: buildIndex\(\(await render\(chapter\.entry\)\)\.headings\)/);
  assert.match(bookLoader, /parts: groups\(book, items\)/);
  assert.match(chapterPage, /<PostIndex book=\{\{ \.\.\.index, current: chapter\.slug \}\} \/>/);
  assert.ok(chapterPage.indexOf('<PostIndex ') < chapterPage.indexOf('<article '), 'index comes before the article');
  assert.match(contentsPage, /<PostIndex book=\{index\} \/>/);
  assert.equal(/\btoc\b/.test(chapterPage), false, 'a chapter cannot opt out of the index');
});

test('the list keeps the chapter being read in view, on load and when the panel opens', () => {
  assert.match(component, /list\.addEventListener\("toggle", showHere\);/);
  assert.match(component, /if \(top < 0 \|\| top > list\.clientHeight \* 0\.6\) list\.scrollTop = here\.offsetTop - list\.clientHeight \/ 3;/);
});

test('a section reached from another page is held in place while the figures above it are built', () => {
  assert.match(component, /const arrived = location\.hash \? document\.getElementById\(decodeURIComponent\(location\.hash\.slice\(1\)\)\) : null;/);
  assert.match(component, /new ResizeObserver\(\(\) => arrived\.scrollIntoView\(\{ behavior: "instant" \}\)\)/);
  // the reader's own scrolling, typing or tapping ends it, and so does a timer
  assert.match(component, /\["wheel", "touchstart", "keydown", "pointerdown"\]/);
  assert.match(component, /window\.setTimeout\(release, 4000\);/);
});

test('style contract: no em dashes, en dashes or curly quotes in the component', () => {
  assert.equal(/[—–‘’“”]/.test(component), false);
  assert.equal(/[—–‘’“”]/.test(sectionList), false);
});
