// Inline code must be allowed to wrap, or a long metric name makes a post scroll sideways on a phone.
// The browser check is tests/browser/phone-width.spec.mjs; this keeps the rule from being dropped.
// Run: node --test tests/prose-wrap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles/global.css', 'utf8');

test('inline code in prose may wrap anywhere', () => {
  assert.match(css, /\.prose :not\(pre\) > code \{\s*overflow-wrap: anywhere;\s*\}/);
});

test('code inside a table keeps its normal wrapping, because the table scrolls in its own box', () => {
  assert.match(css, /\.prose table code \{\s*overflow-wrap: normal;\s*\}/);
  assert.match(css, /\.prose table \{[^}]*overflow-x: auto;/);
});

test('code blocks still scroll inside their own box', () => {
  assert.match(css, /\.prose pre \{[^}]*overflow-x: auto;/);
});
