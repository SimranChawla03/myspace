import { test, expect } from '@playwright/test';

const viewports = [
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

for (const vp of viewports) {
  test(`Landing and Auth pages render cleanly at ${vp.name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/');
    await expect(page.getByText(/Your life, your goals/i)).toBeVisible();
    await page.goto('/login');
    await expect(page.getByRole('button', { name: /Sign In/i })).toBeVisible();
    await page.goto('/register');
    await expect(page.getByRole('button', { name: /Create Account/i })).toBeVisible();

    expect(errors).toEqual([]);
  });
}

test('Full E2E browser flow: Register, Dashboard, Goals progress persistence, Habits tracking, and All Modules navigation', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const apiFailures: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.url().includes('/api/') && res.status() >= 400) {
      apiFailures.push(`${res.status()} ${res.url()}`);
    }
  });

  const uniqueEmail = `e2e_${Date.now()}@myspace.local`;

  // 1. Register new account via UI
  await page.goto('/register');
  await page.getByLabel(/Full Name/i).fill('Playwright Aria');
  await page.getByLabel(/Email/i).fill(uniqueEmail);
  await page.getByLabel(/^Password$/i).fill('MySpace2026!');
  await page.getByLabel(/Confirm Password/i).fill('MySpace2026!');
  await page.getByRole('button', { name: /Create Account/i }).click();

  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText(/Your day is looking fresh!/i)).toBeVisible();

  // 2. Goals: Create goal, update progress to 25%, reload, verify 25% persists
  await page.goto('/goals');
  await page.getByRole('button', { name: /New Goal/i }).click();
  await page.getByLabel(/Goal Title/i).fill('E2E Goal Progress Test');
  await page.getByRole('button', { name: /Save Goal/i }).click();
  await expect(page.getByText('E2E Goal Progress Test')).toBeVisible();

  const pctInput = page.getByLabel(/Progress percentage for E2E Goal Progress Test/i);
  await pctInput.fill('25');
  await page.getByRole('button', { name: /Update Progress/i }).click();
  await expect(page.getByText('25%').first()).toBeVisible();

  await page.reload();
  await expect(page.getByText('E2E Goal Progress Test')).toBeVisible();
  await expect(page.getByText('25%').first()).toBeVisible();

  // 3. Habits: Create habit, mark completed, reload, verify Undo Today persists
  await page.goto('/habits');
  await page.getByRole('button', { name: /Plant Habit/i }).click();
  await page.getByLabel(/Habit Name/i).fill('E2E Morning Walk');
  await page.getByRole('button', { name: /Plant Habit ✿/i }).click();
  await expect(page.getByText('E2E Morning Walk').first()).toBeVisible();

  await page.getByRole('button', { name: /Mark Completed/i }).click();
  await expect(page.getByRole('button', { name: /Undo Today/i })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /Undo Today/i })).toBeVisible();

  // 4. Navigate across all modules verifying no crashes or 4xx/5xx API failures
  const routes = [
    '/tasks',
    '/calendar',
    '/history',
    '/fitness',
    '/study',
    '/career',
    '/communication',
    '/self-care',
    '/finance',
    '/journal',
    '/travel',
    '/entertainment',
    '/wishlist',
    '/vision-board',
    '/rewards',
    '/notifications',
    '/settings',
    '/profile',
  ];

  for (const r of routes) {
    await page.goto(r);
    await expect(page.locator('main')).toBeVisible();
  }

  // Clean up test account via Settings -> Delete Account or API
  const token = await page.evaluate(() => {
    const raw = localStorage.getItem('myspace-auth-storage');
    return raw ? JSON.parse(raw).state?.token : null;
  });
  if (token) {
    await page.request.delete('http://localhost:5000/api/auth/account', {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  expect(pageErrors).toEqual([]);
  expect(apiFailures).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
