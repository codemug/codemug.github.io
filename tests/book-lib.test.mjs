// Book helpers: chapter order, numbering, parts and neighbours all come from book.json.
// Run: node --test tests/book-lib.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { outline, neighbours, groups, label, minutes } from '../src/lib/book.mjs';

const book = {
  slug: 'b',
  parts: [{ title: 'One', blurb: 'first' }, { title: 'Two', blurb: 'second' }],
  chapters: [
    { slug: 'preface', part: 'front' },
    { slug: 'a', part: 1 },
    { slug: 'b', part: 1 },
    { slug: 'c', part: 2 },
    { slug: 'glossary', part: 'back' },
  ],
};
const all = ['preface', 'a', 'b', 'c', 'glossary'];

test('outline keeps the order of book.json and numbers only the chapters that sit in a part', () => {
  assert.deepEqual(outline(book, all).map((c) => [c.slug, c.n]), [['preface', null], ['a', 1], ['b', 2], ['c', 3], ['glossary', null]]);
});

test('a hidden chapter is left out, and the numbers of the others do not move', () => {
  assert.deepEqual(outline(book, ['a', 'c']).map((c) => [c.slug, c.n]), [['a', 1], ['c', 3]]);
});

test('outline rejects a chapter file that book.json does not list', () => {
  assert.throws(() => outline(book, ['a', 'stray']), /stray/);
});

test('neighbours are the chapters before and after, and null at either end', () => {
  const list = outline(book, all);
  assert.deepEqual([neighbours(list, 'a').prev.slug, neighbours(list, 'a').next.slug], ['preface', 'b']);
  assert.equal(neighbours(list, 'preface').prev, null);
  assert.equal(neighbours(list, 'glossary').next, null);
  assert.deepEqual(neighbours(list, 'missing'), { prev: null, next: null });
});

test('groups are the front matter, each part with its chapters, then the back matter, and empty groups are dropped', () => {
  const g = groups(book, outline(book, all));
  assert.deepEqual(g.map((x) => [x.title, x.chapters.map((c) => c.slug)]), [['', ['preface']], ['One', ['a', 'b']], ['Two', ['c']], ['', ['glossary']]]);
  assert.deepEqual(g.map((x) => x.numeral), ['', 'I', 'II', '']);
  assert.deepEqual(groups(book, outline(book, ['c'])).map((x) => x.title), ['Two']);
});

test('the label names the part and the chapter, and front and back matter have none', () => {
  const list = outline(book, all);
  assert.equal(label(book, list[3]), 'Part II · Chapter 3');
  assert.equal(label(book, list[0]), '');
});

test('reading time is counted from the prose at 230 words a minute, and is never under a minute', () => {
  assert.equal(minutes('word '.repeat(460)), 2);
  assert.equal(minutes('one two'), 1);
  assert.equal(minutes(undefined), 1);
});
