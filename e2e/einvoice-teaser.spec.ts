/**
 * Startseiten-Hinweis und Navigationseintrag „E-Rechnung“.
 *
 * Prüft: Der Hinweis führt auf /e-rechnung-erstellen und sendet genau ein Ereignis
 * erechnung_teaser_clicked mit dem festen Wert { placement: 'home' } und sonst nichts;
 * der Navigationseintrag führt auf dieselbe Seite und erscheint nur auf Deutsch.
 * Analytics wird wie in einvoice-privacy.spec.ts durch einen Stellvertreter ersetzt.
 */
import { expect, test } from '@playwright/test';

const ANALYTICS_STUB = `
(function () {
  function send(args) {
    if (args[0] !== 'event') return;
    fetch('/_vercel/insights/event', {
      method: 'POST',
      keepalive: true,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ en: args[1].name, ed: args[1].data }),
    });
  }
  (window.vaq || []).forEach(send);
  window.vaq = [];
  window.va = function () { send(arguments); };
})();`;

test('Startseiten-Hinweis: Link auf /e-rechnung-erstellen, Ereignis nur mit festem Wert', async ({ page }) => {
  const events: { en: string; ed: unknown }[] = [];
  await page.route('**/_vercel/insights/script.js', (route) => route.fulfill({ contentType: 'application/javascript', body: ANALYTICS_STUB }));
  await page.route('**/_vercel/speed-insights/script.js', (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.route('**/_vercel/insights/event', (route) => {
    events.push(JSON.parse(route.request().postData() ?? '{}'));
    return route.fulfill({ status: 200, body: 'ok' });
  });
  await page.goto('/');
  const teaser = page.locator('section[aria-labelledby="erechnung-teaser"]');
  await expect(teaser.getByRole('heading', { level: 2 })).toHaveText('Neu: E-Rechnung erstellen – mit GiroCode');
  await expect(teaser).toContainText('Kleinunternehmer sind ausgenommen.');
  const link = teaser.getByRole('link', { name: 'E-Rechnung erstellen →' });
  await expect(link).toHaveAttribute('href', '/e-rechnung-erstellen');
  await page.waitForFunction(() => typeof (window as unknown as { va?: unknown }).va === 'function');
  await link.click();
  await page.waitForURL('**/e-rechnung-erstellen');
  await expect.poll(() => events.filter((e) => e.en === 'erechnung_teaser_clicked').length).toBe(1);
  expect(events.find((e) => e.en === 'erechnung_teaser_clicked')).toEqual({ en: 'erechnung_teaser_clicked', ed: { placement: 'home' } });
});

test('Navigation: „E-Rechnung“ führt auf /e-rechnung-erstellen, nur auf Deutsch', async ({ page }) => {
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    // keine waagerechte Scrollleiste durch den zusätzlichen Eintrag
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/');
  await page.locator('header nav').getByRole('link', { name: 'E-Rechnung', exact: true }).click();
  await page.waitForURL('**/e-rechnung-erstellen');

  // schmaler Desktop: Eintrag im Tools-Menü
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.locator('header nav').getByRole('link', { name: 'E-Rechnung', exact: true })).toBeHidden();
  await page.locator('header nav').getByRole('button', { name: /Tools/ }).hover();
  await page.getByRole('link', { name: /E-Rechnung\s*ZUGFeRD oder XRechnung/ }).click();
  await page.waitForURL('**/e-rechnung-erstellen');

  // mobil: Eintrag im Menü
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  await page.getByRole('link', { name: 'E-Rechnung', exact: true }).click();
  await page.waitForURL('**/e-rechnung-erstellen');

  for (const locale of ['en', 'fr', 'es', 'it']) {
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto(`/${locale}`);
    await expect(page.locator('header').getByRole('link', { name: 'E-Rechnung', exact: true })).toHaveCount(0);
    await expect(page.locator('a[href="/e-rechnung-erstellen"]')).toHaveCount(0);
  }
});
