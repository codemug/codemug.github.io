import { test, expect } from '@playwright/test';

// No post may scroll sideways on a phone. Wide things (code blocks, tables, figures) scroll inside
// their own box; inline code has to wrap.
const POSTS = ['gaming-pc-agent-platform', ...[1, 2, 3, 4, 5, 6].map((n) => `sre-guide-deploying-llms-part-${n}`)];

for (const width of [390, 360]) {
  test.describe(`phone (${width}px)`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const slug of POSTS) {
      test(`${slug} does not scroll sideways`, async ({ page }) => {
        await page.goto(`/blog/${slug}/`, { waitUntil: 'load' });
        await page.waitForTimeout(600);
        const result = await page.evaluate(() => {
          const view = document.documentElement.clientWidth;
          const over = document.documentElement.scrollWidth - view;
          // name the elements that stick out, so a failure says what to fix
          const inScroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) return true; } return false; };
          const culprits = [...document.querySelectorAll('.prose *')]
            .filter((el) => el.getBoundingClientRect().right > view + 1 && !inScroller(el))
            .slice(0, 5)
            .map((el) => `${el.tagName.toLowerCase()} in ${el.parentElement.tagName.toLowerCase()}: ${el.textContent.trim().slice(0, 60)}`);
          return { over, culprits };
        });
        expect(result.culprits).toEqual([]);
        expect(result.over).toBe(0);
      });
    }
  });
}
