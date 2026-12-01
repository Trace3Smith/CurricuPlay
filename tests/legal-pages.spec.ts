import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/*
 * /privacy and /terms are public (Google's OAuth review reads them signed out), and the sign-in
 * page and the Games hub link to both plus the support address. The text lives in
 * src/modules/legal/*.md, copied from classthread-legal-pages-2026-11-30.md with three
 * wording fixes Trace approved on Dec 1, 2026 so the policy matches the code.
 */
const source = (name: string) => readFileSync(`src/modules/legal/${name}.md`, 'utf8');
const plain = (line: string) => line.replace(/^#+ |^- /, '').replaceAll('**', '').trim();
const FIXTURE = 'http://127.0.0.1:5174';

async function expectFooter(page: Page, footer: ReturnType<Page['locator']>) {
  await expect(footer.getByRole('link', { name: 'Privacy', exact: true })).toHaveAttribute('href', '/privacy');
  await expect(footer.getByRole('link', { name: 'Terms', exact: true })).toHaveAttribute('href', '/terms');
  await expect(footer.getByRole('link', { name: 'support@classthread.app' })).toHaveAttribute('href', 'mailto:support@classthread.app');
  await expect(footer).toHaveText('Privacy · Terms · support@classthread.app');
}

for (const [name, title] of [['privacy', 'Privacy Policy'], ['terms', 'Terms of Use']] as const) {
  for (const base of ['', FIXTURE]) {
    test(`/${name} loads signed out with every line of its text ${base ? '(sign-in configured)' : '(sign-in not configured)'}`, async ({ page }) => {
      await page.goto(`${base}/${name}`);
      const article = page.getByTestId(`legal-${name}`);
      await expect(page).toHaveURL(new RegExp(`/${name}$`));
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      await expect(page).toHaveTitle(`${title} · ClassThread`);
      // "Last updated" is at the top, straight under the title.
      await expect(article.locator('h1 + p')).toHaveText('Last updated: November 30, 2026');
      const text = (await article.innerText()).replace(/\s+/g, ' ');
      for (const line of source(name).split('\n').map(plain).filter(Boolean)) expect(text, line).toContain(line.replace(/\s+/g, ' '));
      await expectFooter(page, article.getByRole('navigation', { name: 'Legal' }));
    });
  }
}

test('Privacy text keeps the three Dec 1 corrections and the rest of the approved wording', () => {
  const privacy = source('privacy');
  expect(privacy).toContain('If you use Google sign-in, our sign-in provider also keeps the name and profile picture Google shares; we only use your email address.');
  expect(privacy).toContain('a secure sign-in session cookie, a short-lived cookie used to finish signing in securely, and a short-lived cookie that remembers where to return you after Google sign-in.');
  expect(privacy).toContain('You can update your profile, lessons, resources and the status of your tasks inside ClassThread. To remove anything else, or to delete your account and everything stored with it, email **support@classthread.app**');
  expect(privacy).not.toContain('change or remove most');
  expect(privacy).toContain('Google\'s "openid," "email," and "profile" permissions');
  expect(source('terms')).toContain('These terms are governed by the laws of the State of Georgia, USA.');
});

test('The policy still describes what the code does: Google scopes, cookies and upload limits', () => {
  // If one of these changes, the Privacy Policy must be updated with it.
  expect(readFileSync('server/providers/supabase/index.ts', 'utf8')).toContain("scopes: 'openid email profile'");
  expect(readFileSync('server/providers/supabase/index.ts', 'utf8')).toContain("name: 'classthread-auth'");
  expect(readFileSync('server/app.ts', 'utf8')).toContain("const NEXT_COOKIE = 'classthread-next'");
  expect(readFileSync('supabase/migrations/202609270001_resources_curriculum.sql', 'utf8')).toContain('byte_size between 0 and 2097152');
  expect(readFileSync('index.html', 'utf8')).not.toMatch(/<script[^>]+src="https?:/);
});

for (const base of ['', FIXTURE]) {
  test(`Sign-in page shows what ClassThread is and links to Privacy, Terms and support ${base ? '(configured)' : '(not configured)'}`, async ({ page }) => {
    await page.goto(`${base}/`);
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByText('A home for your teaching assignments, your next steps, and the work that matters.')).toBeVisible();
    const footer = page.locator('.ct-sign-in').getByRole('navigation', { name: 'Legal' });
    await expectFooter(page, footer);
    await footer.getByRole('link', { name: 'Privacy', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
    await page.goBack();
    await page.locator('.ct-sign-in').getByRole('link', { name: 'Terms', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Terms of Use' })).toBeVisible();
  });
}

for (const [width, height] of [[1920, 1080], [1536, 864], [1280, 720]]) {
  test(`Games hub footer links to Privacy, Terms and support at ${width}×${height}, readable and inside the page`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/games');
    const footer = page.locator('.app.hub .hub-legal');
    await expectFooter(page, footer);
    const size = await footer.evaluate(element => parseFloat(getComputedStyle(element).fontSize));
    expect(size).toBeGreaterThanOrEqual(28 * Math.min(height / 1080, width / 1920) - 0.01);
    // The hub still fits one Smart Board screen with the footer: no scrolling either way.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
    await footer.getByRole('link', { name: 'Terms', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Terms of Use' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('button', { name: /QUICK CHECK/ })).toBeVisible();
  });
}
