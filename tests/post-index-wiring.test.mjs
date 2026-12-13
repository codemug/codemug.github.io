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
  assert.match(component, /sections\.length >= 2 &&/);
});

test('the list is a native popover inside a labelled nav, with a way to close it', () => {
  assert.match(component, /<nav class="pi" aria-label="On this page" data-post-index>/);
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

test('style contract: no em dashes, en dashes or curly quotes in the component', () => {
  assert.equal(/[—–‘’“”]/.test(component), false);
});
