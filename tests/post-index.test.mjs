// Post index gates: buildIndex groups headings into sections and sub-headings, activeIds picks the
// last reached section and sub-heading at a scroll line. Run: node --test tests/post-index.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

import { buildIndex, activeIds } from "../src/lib/post-index.mjs";

test("buildIndex: groups depth-3 headings under the depth-2 heading before them", () => {
  const headings = [
    { depth: 2, slug: "one", text: "One" },
    { depth: 3, slug: "one-a", text: "One A" },
    { depth: 3, slug: "one-b", text: "One B" },
    { depth: 2, slug: "two", text: "Two" },
  ];
  assert.deepEqual(buildIndex(headings), [
    { slug: "one", text: "One", children: [{ slug: "one-a", text: "One A" }, { slug: "one-b", text: "One B" }] },
    { slug: "two", text: "Two", children: [] },
  ]);
});

test("buildIndex: ignores depth 1 and depth 4 headings", () => {
  const headings = [
    { depth: 1, slug: "title", text: "Title" },
    { depth: 2, slug: "one", text: "One" },
    { depth: 4, slug: "deep", text: "Deep" },
    { depth: 3, slug: "one-a", text: "One A" },
    { depth: 5, slug: "deeper", text: "Deeper" },
  ];
  assert.deepEqual(buildIndex(headings), [
    { slug: "one", text: "One", children: [{ slug: "one-a", text: "One A" }] },
  ]);
});

test("buildIndex: drops depth-3 headings that come before the first depth-2 heading", () => {
  const headings = [
    { depth: 3, slug: "orphan", text: "Orphan" },
    { depth: 2, slug: "one", text: "One" },
    { depth: 3, slug: "one-a", text: "One A" },
  ];
  assert.deepEqual(buildIndex(headings), [
    { slug: "one", text: "One", children: [{ slug: "one-a", text: "One A" }] },
  ]);
});

test("buildIndex: skips headings with an empty or missing slug", () => {
  const headings = [
    { depth: 2, slug: "", text: "Empty slug" },
    { depth: 2, slug: "one", text: "One" },
    { depth: 3, text: "Missing slug" },
    { depth: 3, slug: "one-a", text: "One A" },
  ];
  assert.deepEqual(buildIndex(headings), [
    { slug: "one", text: "One", children: [{ slug: "one-a", text: "One A" }] },
  ]);
});

test("buildIndex: trims heading text", () => {
  const headings = [
    { depth: 2, slug: "one", text: "  One  " },
    { depth: 3, slug: "one-a", text: "\tOne A\n" },
  ];
  assert.deepEqual(buildIndex(headings), [
    { slug: "one", text: "One", children: [{ slug: "one-a", text: "One A" }] },
  ]);
});

test("buildIndex: returns [] for [], null and undefined", () => {
  assert.deepEqual(buildIndex([]), []);
  assert.deepEqual(buildIndex(null), []);
  assert.deepEqual(buildIndex(undefined), []);
});

test("buildIndex: does not mutate its input", () => {
  const headings = [
    { depth: 2, slug: "one", text: " One " },
    { depth: 3, slug: "one-a", text: "One A" },
  ];
  const before = structuredClone(headings);
  buildIndex(headings);
  assert.deepEqual(headings, before);
});

test("activeIds: nothing reached returns nulls", () => {
  assert.deepEqual(activeIds([{ slug: "a", depth: 2, top: 100 }], 10), { section: null, sub: null });
});

test("activeIds: a section reached with no sub reached returns that section and sub null", () => {
  const flat = [
    { slug: "a", depth: 2, top: 50 },
    { slug: "a-1", depth: 3, top: 200 },
  ];
  assert.deepEqual(activeIds(flat, 100), { section: "a", sub: null });
});

test("activeIds: returns the last reached sub-heading inside the reached section", () => {
  const flat = [
    { slug: "a", depth: 2, top: 10 },
    { slug: "a-1", depth: 3, top: 50 },
    { slug: "a-2", depth: 3, top: 90 },
    { slug: "b", depth: 2, top: 500 },
  ];
  assert.deepEqual(activeIds(flat, 100), { section: "a", sub: "a-2" });
});

test("activeIds: a sub-heading of an earlier section is not reported once a later section is reached", () => {
  const flat = [
    { slug: "a", depth: 2, top: 10 },
    { slug: "a-1", depth: 3, top: 20 },
    { slug: "b", depth: 2, top: 50 },
    { slug: "b-1", depth: 3, top: 500 },
  ];
  assert.deepEqual(activeIds(flat, 60), { section: "b", sub: null });
});

test("activeIds: a reached depth-3 heading before any depth-2 heading gives nulls", () => {
  const flat = [
    { slug: "orphan", depth: 3, top: 10 },
    { slug: "a", depth: 2, top: 500 },
  ];
  assert.deepEqual(activeIds(flat, 100), { section: null, sub: null });
});

test("activeIds: line = Infinity returns the last section and its last sub-heading", () => {
  const flat = [
    { slug: "a", depth: 2, top: 10 },
    { slug: "a-1", depth: 3, top: 20 },
    { slug: "b", depth: 2, top: 30 },
    { slug: "b-1", depth: 3, top: 40 },
  ];
  assert.deepEqual(activeIds(flat, Infinity), { section: "b", sub: "b-1" });
});

test("activeIds: a heading exactly on the line counts as reached", () => {
  assert.deepEqual(activeIds([{ slug: "a", depth: 2, top: 100 }], 100), { section: "a", sub: null });
  const flat = [
    { slug: "a", depth: 2, top: 50 },
    { slug: "a-1", depth: 3, top: 100 },
  ];
  assert.deepEqual(activeIds(flat, 100), { section: "a", sub: "a-1" });
});

test("activeIds: returns nulls for [], null and undefined", () => {
  assert.deepEqual(activeIds([], 10), { section: null, sub: null });
  assert.deepEqual(activeIds(null, 10), { section: null, sub: null });
  assert.deepEqual(activeIds(undefined, 10), { section: null, sub: null });
});
