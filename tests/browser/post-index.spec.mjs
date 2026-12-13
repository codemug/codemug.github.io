import { test, expect } from '@playwright/test';

// The "On this page" index (src/components/PostIndex.astro) on the published posts.
const POSTS = ['gaming-pc-agent-platform', ...[1, 2, 3, 4, 5, 6].map((n) => `sre-guide-deploying-llms-part-${n}`)];
const LONG = 'sre-guide-deploying-llms-part-5'; // 5 sections, 44 sub-headings, many figures
const CALC = 'sre-guide-deploying-llms-part-6'; // holds the full-width cost calculator

const open = async (page, slug) => {
  await page.goto(`/blog/${slug}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('[data-post-index] a[data-pi-link]'));
};
// the markdown headings of the post, as the index should list them. They are direct children of
// .prose; a heading nested deeper belongs to an embedded component (the cost calculator has one).
const headingIds = (page) => page.evaluate(() => {
  const out = [];
  let seenSection = false;
  for (const h of document.querySelectorAll('.prose > h2[id], .prose > h3[id]')) {
    if (h.tagName === 'H2') seenSection = true;
    if (seenSection) out.push(h.id);
  }
  return out;
});
const linkSlugs = (page) => page.$$eval('[data-post-index] a[data-pi-link]', (as) => as.map((a) => a.dataset.piLink));
const box = (page, sel) => page.locator(sel).first().evaluate((el) => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width }; });

test.describe('wide screen (1920px): a rail', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  for (const slug of POSTS) {
    test(`${slug}: the index lists the post's own headings, in order`, async ({ page }) => {
      await open(page, slug);
      const ids = await headingIds(page);
      expect(ids.length).toBeGreaterThan(3);
      expect(await linkSlugs(page)).toEqual(ids);
    });
  }

  test('the rail is shown without a button and stays clear of every figure', async ({ page }) => {
    await open(page, LONG);
    await expect(page.locator('.pi-list')).toBeVisible();
    await expect(page.locator('.pi-toggle')).toBeHidden();
    const rail = await box(page, '.pi-list');
    expect(rail.left).toBeGreaterThanOrEqual(8);
    const figureLefts = await page.$$eval('.prose .dk', (els) => els.map((el) => el.getBoundingClientRect().left));
    expect(figureLefts.length).toBeGreaterThan(5);
    for (const left of figureLefts) expect(left - rail.right).toBeGreaterThanOrEqual(16);
  });

  test('a click scrolls to the section, marks it, and opens only its sub-headings', async ({ page }) => {
    await open(page, LONG);
    const third = page.locator('.pi-l2').nth(2);
    const slug = await third.getAttribute('data-pi-section');
    await third.locator('> a').click();
    await expect(third.locator('> a')).toHaveAttribute('aria-current', 'location');
    await expect.poll(() => page.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top), slug)).toBeLessThan(260);
    expect(await page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, slug)).toBeGreaterThan(40);
    const shown = await page.$$eval('.pi-l2', (lis) => lis.filter((li) => { const ol = li.querySelector('ol'); return ol && getComputedStyle(ol).display !== 'none'; }).map((li) => li.dataset.piSection));
    expect(shown).toEqual([slug]);
    expect(await page.locator('.pi-list a[aria-current]').count()).toBeLessThanOrEqual(2);
  });

  test('the end of the page marks the last section', async ({ page }) => {
    await open(page, LONG);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect(page.locator('.pi-l2').last().locator('> a')).toHaveAttribute('aria-current', 'location');
  });

  test('the rail hides while the full-width calculator passes behind it, and comes back', async ({ page }) => {
    await open(page, CALC);
    await expect(page.locator('.pi-list')).not.toHaveClass(/pi-away/);
    await page.evaluate(() => { const c = document.getElementById('tokenomics-calc'); window.scrollTo({ top: c.getBoundingClientRect().top + window.scrollY - 100, behavior: 'instant' }); });
    await expect(page.locator('.pi-list')).toHaveClass(/pi-away/);
    await expect(page.locator('.pi-list')).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(page.locator('.pi-list')).not.toHaveClass(/pi-away/);
    await expect(page.locator('.pi-list')).toBeVisible();
  });

  test('without JavaScript the rail still lists every section', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`/blog/${LONG}/`);
    await expect(page.locator('.pi-list')).toBeVisible();
    expect(await page.locator('.pi-l2 > a').count()).toBe(5);
    await ctx.close();
  });
});

test.describe('laptop (1440px): a button and a panel', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the button sits beside the text, and the list opens as a panel that Escape closes', async ({ page }) => {
    await open(page, LONG);
    await expect(page.locator('.pi-toggle')).toBeVisible();
    await expect(page.locator('.pi-list')).toBeHidden();
    const button = await box(page, '.pi-toggle');
    const text = await box(page, '.prose > p');
    expect(button.right).toBeLessThan(text.left);
    await page.locator('.pi-toggle').click();
    await expect(page.locator('.pi-list')).toBeVisible();
    const panel = await box(page, '.pi-list');
    expect(Math.round(panel.left)).toBe(0);
    expect(panel.width).toBeLessThanOrEqual(321);
    expect(await page.locator('.pi-l3 a').first().isVisible()).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('.pi-list')).toBeHidden();
  });

  test('picking a heading closes the panel and shows the section name on the button', async ({ page }) => {
    await open(page, LONG);
    await page.locator('.pi-toggle').click();
    const second = page.locator('.pi-l2').nth(1).locator('> a');
    const name = (await second.textContent()).trim();
    await second.click();
    await expect(page.locator('.pi-list')).toBeHidden();
    await expect(page.locator('[data-pi-now]')).toHaveText(name);
  });

  test('without JavaScript the button still opens the list', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`/blog/${LONG}/`);
    await expect(page.locator('.pi-list')).toBeHidden();
    await page.locator('.pi-toggle').click();
    await expect(page.locator('.pi-list')).toBeVisible();
    await ctx.close();
  });
});

test.describe('phone (390px): a bar under the header', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the bar spans the screen under the header, and adds no sideways scroll', async ({ page }) => {
    await open(page, LONG);
    const header = await box(page, 'header');
    const bar = await box(page, '.pi-toggle');
    expect(Math.abs(bar.top - header.bottom)).toBeLessThanOrEqual(1);
    expect(Math.round(bar.width)).toBe(390);
    // this post already scrolls sideways on a phone (long inline code), so compare with and without the index
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const withIndex = await overflow();
    await page.evaluate(() => document.querySelector('[data-post-index]').remove());
    expect(withIndex).toBe(await overflow());
  });

  test('a post that fits a phone still fits with the index', async ({ page }) => {
    await open(page, 'gaming-pc-agent-platform');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });

  test('the list drops down under the bar, and a picked heading lands below the bar', async ({ page }) => {
    await open(page, LONG);
    await page.locator('.pi-toggle').click();
    await expect(page.locator('.pi-list')).toBeVisible();
    const bar = await box(page, '.pi-toggle');
    const list = await box(page, '.pi-list');
    expect(list.top).toBeGreaterThanOrEqual(bar.bottom - 1);
    expect(Math.round(list.width)).toBe(390);
    const fourth = page.locator('.pi-l2').nth(3);
    const slug = await fourth.getAttribute('data-pi-section');
    await fourth.locator('> a').click();
    await expect(page.locator('.pi-list')).toBeHidden();
    await expect(fourth.locator('> a')).toHaveAttribute('aria-current', 'location');
    await expect.poll(() => page.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top), slug)).toBeLessThan(300);
    expect(await page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, slug)).toBeGreaterThanOrEqual(bar.bottom);
  });
});
