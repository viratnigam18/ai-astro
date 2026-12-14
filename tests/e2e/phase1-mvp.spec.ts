import { expect, test } from '@playwright/test';

test.describe('Phase 1 MVP User Workflows', () => {
  test('renders compliance banners, blocks gated research API, and completes signup -> birth profile -> market states -> settings export', async ({
    page,
    request,
  }) => {
    // Verify health and fail-closed research API
    const healthRes = await request.get('/api/health');
    expect(healthRes.ok()).toBeTruthy();
    const healthJson = (await healthRes.json()) as {
      flags: { liveBrokerEnabled: boolean; publicRecommendationsEnabled: boolean };
    };
    expect(healthJson.flags.liveBrokerEnabled).toBe(false);
    expect(healthJson.flags.publicRecommendationsEnabled).toBe(false);

    const researchRes = await request.get('/api/research/status');
    expect(researchRes.status()).toBe(403);

    // Home page compliance badges
    await page.goto('/');
    await expect(page.getByText('DEMO / SIMULATED').first()).toBeVisible();
    await expect(page.getByText('NOT A BROKER / NOT LIVE').first()).toBeVisible();

    // Register a unique test user
    const uniqueEmail = `e2e_${Date.now()}@example.com`;
    await page.goto('/register');
    await page.getByLabel('Full name').fill('Priya Tester');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.getByLabel('Password').fill('E2EPassword123');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create Account & Continue' }).click();

    await expect(page).toHaveURL(/\/onboarding/);

    // Complete Birth Profile onboarding
    await page.getByLabel(/confirm that the local birth time/i).check();
    await page.getByLabel(/explicitly consent/i).check();
    await page.getByRole('button', { name: 'Save Birth Profile' }).click();

    await expect(page).toHaveURL(/\/astrology/);
    await expect(
      page.getByRole('heading', { name: 'Astrology Profile & Calculation Conventions' }),
    ).toBeVisible();

    // Check Muhurat and Market Overview including loading/empty/error states
    await page.goto('/muhurta');
    await expect(page.getByRole('heading', { name: 'Muhurat Calendar' })).toBeVisible();

    await page.goto('/markets');
    await expect(page.getByText('NIFTY50').first()).toBeVisible();
    await page.getByRole('button', { name: 'empty' }).click();
    await expect(page.getByText('No synthetic instruments match your filter')).toBeVisible();
    await page.getByRole('button', { name: 'error' }).click();
    await expect(page.getByText('Simulated Feed Unavailable')).toBeVisible();
    await page.getByRole('button', { name: 'Reset to Synthetic Sample Data' }).click();
    await expect(page.getByText('NIFTY50').first()).toBeVisible();

    // Settings & Privacy consent + JSON export check
    await page.goto('/settings');
    await expect(
      page.getByRole('heading', { name: 'Purpose-Specific Privacy Consents' }),
    ).toBeVisible();
    const exportRes = await page.request.get('/api/privacy/export');
    expect(exportRes.ok()).toBeTruthy();
    const exported = (await exportRes.json()) as { account: { email: string } };
    expect(exported.account.email).toBe(uniqueEmail);

    // Responsive mobile viewport menu check
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
  });
});
