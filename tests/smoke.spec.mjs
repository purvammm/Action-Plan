import { test } from '@playwright/test';
import { open, watch, expect } from './helpers.mjs';

test('Today renders for an onboarded learner with no errors and no network', async ({ page }) => {
  const w = watch(page);
  await open(page, '#/today');
  await expect(page.locator('main h1').first()).toBeVisible();
  expect(w.errors).toEqual([]);
  expect(w.requests).toEqual([]);
});
