import { expect, test } from '@playwright/test';

test.describe('Full MVP End-to-End Flow (Phases 1–7)', () => {
  test('exercises registration, birth profile, astrology calculation, Muhurat, markets/indicators, AI explanation, paper trading, and fail-closed broker guard', async ({
    page,
    request,
  }) => {
    // 1. Live broker order endpoint must ALWAYS fail closed (403)
    const liveOrderRes = await request.post('/api/broker/live-order', {
      data: { symbol: 'RELIANCE', side: 'BUY', quantity: 1 },
    });
    expect(liveOrderRes.status()).toBe(403);

    // 2. Register user & complete birth profile onboarding
    const email = `full_e2e_${Date.now()}@example.com`;
    await page.goto('/register');
    await page.getByLabel('Full name').fill('Ananya Fullstack');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('FullE2EPassword123');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create Account & Continue' }).click();

    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByLabel(/confirm that the local birth time/i).check();
    await page.getByLabel(/explicitly consent/i).check();
    await page.getByRole('button', { name: 'Save Birth Profile' }).click();

    // 3. Calculate reproducible mock Vedic chart on /astrology
    await expect(page).toHaveURL(/\/astrology/);
    await page.getByRole('button', { name: 'Calculate & Persist Chart' }).click();
    await expect(page.getByText(/Computed Chart Snapshot/i)).toBeVisible();
    await expect(
      page.getByText('Ashwini').or(page.getByText('Mesha (Aries)')).first(),
    ).toBeVisible();

    // 4. Evaluate Muhurat day
    await page.goto('/muhurta');
    await page.getByRole('button', { name: 'Evaluate Day' }).click();
    await expect(page.getByText('Rahu Kaal')).toBeVisible();

    // 5. Indicators & Grounded AI Explanation
    await page.goto('/indicators');
    await page.getByRole('button', { name: /Explain .* Metrics/i }).click();
    await expect(
      page.getByText(/Educational explanation of supplied structured outputs/i),
    ).toBeVisible();

    // 6. Paper Trading simulated order flow
    await page.goto('/paper-trading');
    await expect(page.getByText('PAPER / SIMULATED').first()).toBeVisible();
    await page.getByLabel(/I confirm this is a/i).check();
    await page.getByRole('button', { name: 'Submit Simulated Paper Order' }).click();
    await expect(
      page.getByText(/Simulated BUY order .* recorded with status: FILLED/i),
    ).toBeVisible();

    // 7. Broker discovery status check (must remain disabled)
    const brokerDiscovery = await page.request.get('/api/broker/discovery');
    expect(brokerDiscovery.ok()).toBeTruthy();
    const discJson = (await brokerDiscovery.json()) as {
      liveBrokerEnabled: boolean;
      capabilities: { liveOrderExecutionSupported: boolean };
    };
    expect(discJson.liveBrokerEnabled).toBe(false);
    expect(discJson.capabilities.liveOrderExecutionSupported).toBe(false);
  });
});
