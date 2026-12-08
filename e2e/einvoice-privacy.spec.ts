/**
 * Datenschutztest für /e-rechnung-erstellen.
 *
 * Der Test schlägt fehl, sobald
 *  1. irgendein Request an einen fremden Host geht,
 *  2. irgendein Request einen Body hat – einzige Ausnahme ist der Statistik-Endpunkt
 *     /_vercel/insights/event, dessen Body unter 3. vollständig geprüft wird,
 *  3. ein Analytics-Payload etwas anderes enthält als die erwarteten festen Werte
 *     oder einen der eingegebenen Werte (Name, IBAN, Rechnungsnummer, …),
 *  4. zwischen Klick und Download etwas anderes als GET-Requests an die eigene Herkunft läuft,
 *  5. Eingaben in localStorage, sessionStorage, Cookies, der URL oder der Konsole landen.
 *
 * Das Vercel-Analytics-Skript gibt es nur auf Vercel. Lokal ersetzt der Test es durch einen
 * Stellvertreter, der sich wie das Original verhält: Er nimmt die Ereignisse aus window.vaq
 * und sendet sie per POST an /_vercel/insights/event. So wird der echte Aufruf track(...) der
 * Seite geprüft, nicht eine Attrappe davon.
 */
import { expect, test, type Page, type Request } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const INPUT = {
  sellerName: 'Geheimfirma Zeta GmbH',
  sellerStreet: 'Verschwiegenweg 17',
  sellerPostcode: '28195',
  sellerCity: 'Bremen',
  sellerVatId: 'DE811907980',
  sellerEmail: 'rechnung@geheimfirma-zeta.example.com',
  contactName: 'Zora Zeta',
  contactPhone: '+49 421 5550199',
  contactEmail: 'zora@geheimfirma-zeta.example.com',
  buyerName: 'Verborgen & Söhne AG',
  buyerStreet: 'Diskretallee 3',
  buyerPostcode: '20095',
  buyerCity: 'Hamburg',
  buyerEmail: 'eingang@verborgen-ag.example.com',
  buyerReference: '04011000-1234512345-06',
  number: 'GEHEIM-2027-4711',
  lineName: 'Vertrauliche Beratung Projekt Nachtfalter',
  iban: 'DE02 1203 0000 0000 2020 51',
  accountName: 'Zeta Treuhandkonto',
};
/** Alles, was in keinem Request, Speicher oder Log auftauchen darf (auch ohne Leerzeichen). */
const SECRETS = [...Object.values(INPUT), INPUT.iban.replace(/\s/g, ''), '1.234,56', '1234.56', '3.672,82', '3672.82'];

const ANALYTICS_STUB = `
(function () {
  function send(args) {
    if (args[0] !== 'event') return;
    fetch('/_vercel/insights/event', {
      method: 'POST',
      keepalive: true,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ o: location.href, r: document.referrer, en: args[1].name, ed: args[1].data }),
    });
  }
  (window.vaq || []).forEach(send);
  window.vaq = [];
  window.va = function () { send(arguments); };
})();`;

interface Seen {
  method: string;
  url: string;
  body: string | null;
}

async function instrument(page: Page, origin: string) {
  const requests: Seen[] = [];
  const consoleLines: string[] = [];
  page.on('request', (r: Request) => requests.push({ method: r.method(), url: r.url(), body: r.postData() }));
  page.on('console', (m) => consoleLines.push(m.text()));
  page.on('pageerror', (e) => consoleLines.push(String(e)));
  await page.route('**/_vercel/insights/script.js', (route) => route.fulfill({ contentType: 'application/javascript', body: ANALYTICS_STUB }));
  await page.route('**/_vercel/speed-insights/script.js', (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.route('**/_vercel/insights/event', (route) => route.fulfill({ status: 200, body: 'ok' }));
  const analytics = () =>
    requests.filter((r) => r.url === `${origin}/_vercel/insights/event`).map((r) => JSON.parse(r.body ?? '{}') as { o: string; en: string; ed: unknown });
  return { requests, consoleLines, analytics };
}

/** Klick → Download; liefert die Requests, die dazwischen gestartet wurden. */
async function clickAndDownload(page: Page, requests: Seen[], testId: string) {
  const from = requests.length;
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId(testId).click()]);
  const between = requests.slice(from);
  const path = await download.path();
  return { download, between, bytes: readFileSync(path) };
}

function assertOnlyOwnGets(between: Seen[], origin: string) {
  for (const r of between) {
    if (r.url === `${origin}/_vercel/insights/event`) continue; // wird separat vollständig geprüft
    expect(r.method, `Request zwischen Klick und Download: ${r.method} ${r.url}`).toBe('GET');
    expect(r.body, `Request mit Body zwischen Klick und Download: ${r.url}`).toBeNull();
    expect(new URL(r.url).origin, `fremder Host zwischen Klick und Download: ${r.url}`).toBe(origin);
  }
}

async function fillBasics(page: Page) {
  await page.locator('#ei-seller-name').fill(INPUT.sellerName);
  await page.locator('#ei-seller-address-line1').fill(INPUT.sellerStreet);
  await page.locator('#ei-seller-address-postcode').fill(INPUT.sellerPostcode);
  await page.locator('#ei-seller-address-city').fill(INPUT.sellerCity);
  await page.locator('#ei-seller-vatId').fill(INPUT.sellerVatId);
  await page.locator('#ei-buyer-name').fill(INPUT.buyerName);
  await page.locator('#ei-buyer-address-line1').fill(INPUT.buyerStreet);
  await page.locator('#ei-buyer-address-postcode').fill(INPUT.buyerPostcode);
  await page.locator('#ei-buyer-address-city').fill(INPUT.buyerCity);
  await page.locator('#ei-number').fill(INPUT.number);
  await page.locator('#ei-delivery-date').fill('2027-01-12');
  await page.locator('#ei-dueDate').fill('2027-01-29');
  await page.locator('#ei-lines-0-name').fill(INPUT.lineName);
  await page.locator('#ei-lines-0-quantity').fill('2,5');
  await page.locator('#ei-lines-0-unitPrice').fill('1.234,56');
  await page.locator('#ei-payment-iban').fill(INPUT.iban);
  await page.locator('#ei-payment-accountName').fill(INPUT.accountName);
}

test('E-Rechnung: beide Formate entstehen lokal, kein Request mit Rechnungsdaten', async ({ page, baseURL, context }) => {
  const origin = new URL(baseURL as string).origin;
  const { requests, consoleLines, analytics } = await instrument(page, origin);

  const response = await page.goto('/e-rechnung-erstellen');
  expect(response?.status()).toBe(200);
  const csp = response?.headers()['content-security-policy'] ?? '';
  expect(csp, 'CSP der Seite').toContain("connect-src 'self';");
  expect(csp).not.toContain('resend');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('E-Rechnung kostenlos erstellen');
  // Kategorie Z wird nicht angeboten, Land ist eine Auswahlliste
  await expect(page.locator('#ei-lines-0-vatRate option')).toHaveText(['19 %', '7 %']);
  expect(await page.locator('#ei-seller-address-country').evaluate((el) => el.tagName)).toBe('SELECT');
  await expect(page.locator('#ei-seller-address-country')).toHaveValue('DE');

  // 1) Leeres Formular: Fehler am Feld, Sprung zum ersten Fehler, keine Datei
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByTestId('download-zugferd').click();
  await expect(page.getByTestId('error-summary')).toBeVisible();
  await expect(page.locator('#ei-seller-name')).toBeFocused();
  await expect(page.locator('#ei-seller-name-error')).toHaveText('Diese Angabe fehlt.');
  await expect(page.locator('#ei-seller-name')).toBeInViewport();
  expect(downloads).toBe(0);

  // 2) Ausfüllen; eine eindeutig ungültige Zahl bleibt ein Feldfehler
  await fillBasics(page);
  await page.locator('#ei-lines-0-unitPrice').fill('1,2,3');
  await page.getByTestId('download-zugferd').click();
  await expect(page.locator('#ei-lines-0-unitPrice-error')).toHaveText('Bitte eine gültige Zahl größer als 0 eingeben.');
  await expect(page.locator('#ei-lines-0-unitPrice')).toBeFocused();
  expect(downloads).toBe(0);
  await page.locator('#ei-lines-0-unitPrice').fill('1.234,56');
  await page.locator('#ei-lines-0-unitPrice').blur();
  // 2,5 × 1.234,56 = 3.086,40; 19 % = 586,42; Summe 3.672,82
  await expect(page.getByTestId('sum-net')).toHaveText('3.086,40 €');
  await expect(page.getByTestId('sum-total')).toHaveText('3.672,82 €');
  await expect(page.getByTestId('error-summary')).toHaveCount(0);

  // 3) ZUGFeRD: Erzeugung wird erst jetzt nachgeladen
  const chunksBefore = requests.filter((r) => r.url.endsWith('.ttf') || r.url.endsWith('.icc')).length;
  expect(chunksBefore, 'Fonts werden nicht vor dem Klick geladen').toBe(0);
  const zugferd = await clickAndDownload(page, requests, 'download-zugferd');
  assertOnlyOwnGets(zugferd.between, origin);
  expect(zugferd.download.suggestedFilename()).toBe('Rechnung-GEHEIM-2027-4711.pdf');
  expect(zugferd.bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  expect(zugferd.bytes.includes(Buffer.from('factur-x.xml'))).toBe(true);
  expect(zugferd.between.some((r) => r.url.endsWith('.ttf')), 'Fonts werden beim Klick geladen').toBe(true);
  await expect(page.getByTestId('status')).toContainText('Die Datei wurde erzeugt');

  // 4) XRechnung verlangt zusätzliche Felder
  await page.getByTestId('download-xrechnung').click();
  await expect(page.locator('#ei-buyerReference-error')).toHaveText('Diese Angabe fehlt.');
  await expect(page.locator('#ei-seller-electronicAddress-error')).toBeVisible();
  await expect(page.locator('#ei-seller-contact-name-error')).toBeVisible();
  await expect(page.locator('#ei-buyer-electronicAddress-error')).toBeVisible();
  expect(downloads).toBe(1);
  await page.locator('#ei-seller-electronicAddress').fill(INPUT.sellerEmail);
  await page.locator('#ei-seller-contact-name').fill(INPUT.contactName);
  await page.locator('#ei-seller-contact-phone').fill(INPUT.contactPhone);
  await page.locator('#ei-seller-contact-email').fill(INPUT.contactEmail);
  await page.locator('#ei-buyer-electronicAddress').fill(INPUT.buyerEmail);
  await page.locator('#ei-buyerReference').fill(INPUT.buyerReference);
  const xr = await clickAndDownload(page, requests, 'download-xrechnung');
  assertOnlyOwnGets(xr.between, origin);
  expect(xr.download.suggestedFilename()).toBe('Rechnung-GEHEIM-2027-4711-xrechnung.xml');
  const xml = xr.bytes.toString('utf8');
  expect(xml).toContain('urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0');
  expect(xml).toContain('<ram:IBANID>DE02120300000000202051</ram:IBANID>');
  expect(xml).toContain('<ram:ChargeAmount>1234.56</ram:ChargeAmount>');
  expect(xml).toContain('<ram:BilledQuantity unitCode="C62">2.5</ram:BilledQuantity>');
  expect(xml).toContain('<ram:GrandTotalAmount>3672.82</ram:GrandTotalAmount>');
  expect(xml).toContain('Verborgen &amp; Söhne AG');

  // 5) Kleinunternehmer: Steuersatz-Spalte weg, Hinweis sichtbar, zweite Position
  await page.locator('input[name="ei-vat-mode"][value="kleinunternehmer"]').check();
  await expect(page.locator('#ei-lines-0-vatRate')).toHaveCount(0);
  await expect(page.getByTestId('exemption-notice')).toContainText('§ 19 UStG');
  await page.getByRole('button', { name: 'Position hinzufügen' }).click();
  await page.locator('#ei-lines-1-name').fill('Zweite Position');
  await page.locator('#ei-lines-1-unitPrice').fill('100');
  await expect(page.getByTestId('sum-total')).toHaveText('3.186,40 €');
  const ku = await clickAndDownload(page, requests, 'download-zugferd');
  assertOnlyOwnGets(ku.between, origin);
  expect(ku.bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  expect(downloads).toBe(3);

  // ── Auswertung über den gesamten Lauf ────────────────────────────────────────
  await page.waitForTimeout(500);

  const foreign = requests.filter((r) => !r.url.startsWith('blob:') && !r.url.startsWith('data:') && new URL(r.url).origin !== origin);
  expect(foreign.map((r) => r.url), 'Requests an fremde Hosts').toEqual([]);

  const withBody = requests.filter((r) => r.body !== null && r.url !== `${origin}/_vercel/insights/event`);
  expect(withBody.map((r) => `${r.method} ${r.url}`), 'Requests mit Body (außer Statistik)').toEqual([]);
  const nonGet = requests.filter((r) => r.method !== 'GET' && r.url !== `${origin}/_vercel/insights/event`);
  expect(nonGet.map((r) => `${r.method} ${r.url}`), 'Nicht-GET-Requests (außer Statistik)').toEqual([]);

  // kein Rechnungswert in irgendeiner URL oder irgendeinem Body
  for (const r of requests) {
    const haystack = `${decodeURIComponent(r.url)}\n${r.body ?? ''}`;
    for (const secret of SECRETS) expect(haystack.includes(secret), `„${secret}“ in Request ${r.method} ${r.url}`).toBe(false);
  }

  // Analytics: genau diese Ereignisse mit genau diesen festen Werten, sonst nichts
  const events = analytics();
  console.log('ANALYTICS-PAYLOADS ' + JSON.stringify(events));
  expect(events.map((e) => ({ en: e.en, ed: e.ed }))).toEqual([
    { en: 'einvoice_validation_failed', ed: { format: 'zugferd', vat_mode: 'standard' } },
    { en: 'einvoice_validation_failed', ed: { format: 'zugferd', vat_mode: 'standard' } },
    { en: 'einvoice_generated', ed: { format: 'zugferd', vat_mode: 'standard', lines_bucket: '1' } },
    { en: 'einvoice_validation_failed', ed: { format: 'xrechnung-cii', vat_mode: 'standard' } },
    { en: 'einvoice_generated', ed: { format: 'xrechnung-cii', vat_mode: 'standard', lines_bucket: '1' } },
    { en: 'einvoice_generated', ed: { format: 'zugferd', vat_mode: 'kleinunternehmer', lines_bucket: '2-5' } },
  ]);
  for (const e of events) expect(new URL(e.o).search, 'Analytics-URL ohne Query').toBe('');

  // Speicher, Cookies, URL, Konsole
  const stored = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
  const cookies = JSON.stringify(await context.cookies());
  const logs = consoleLines.join('\n');
  for (const secret of SECRETS) {
    expect(stored.includes(secret), `„${secret}“ in localStorage/sessionStorage`).toBe(false);
    expect(cookies.includes(secret), `„${secret}“ in Cookies`).toBe(false);
    expect(decodeURIComponent(page.url()).includes(secret), `„${secret}“ in der URL`).toBe(false);
    expect(logs.includes(secret), `„${secret}“ in der Konsole`).toBe(false);
  }
  expect(new URL(page.url()).search).toBe('');

  console.log(
    `REQUESTS gesamt=${requests.length} fremd=${foreign.length} mitBody(ohne Statistik)=${withBody.length} ` +
      `zwischenKlickUndDownload: zugferd=${zugferd.between.length} xrechnung=${xr.between.length} kleinunternehmer=${ku.between.length}`,
  );
  console.log('NACHGELADEN-BEIM-ERSTEN-KLICK\n' + zugferd.between.map((r) => `${r.method} ${new URL(r.url).pathname}`).join('\n'));
});

test('Logo: PNG und JPEG werden angenommen, CMYK und andere Formate freundlich abgelehnt', async ({ page, baseURL }) => {
  const origin = new URL(baseURL as string).origin;
  const { requests } = await instrument(page, origin);
  const asset = (n: string) => join(process.cwd(), 'scripts/einvoice/fixture-assets', n);
  await page.goto('/e-rechnung-erstellen');

  await page.locator('#ei-logo').setInputFiles(asset('logo-cmyk.jpg'));
  await expect(page.locator('#ei-logo-error')).toContainText('CMYK');
  await expect(page.getByTestId('logo-loaded')).toHaveCount(0);

  await page.locator('#ei-logo').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') });
  await expect(page.locator('#ei-logo-error')).toContainText('PNG oder JPEG');

  await page.locator('#ei-logo').setInputFiles({ name: 'gross.png', mimeType: 'image/png', buffer: Buffer.alloc(1_000_001) });
  await expect(page.locator('#ei-logo-error')).toContainText('größer als 1 MB');

  await page.locator('#ei-logo').setInputFiles(asset('logo-progressive.jpg'));
  await expect(page.getByTestId('logo-loaded')).toContainText('logo-progressive.jpg (400 × 120 px)');
  await page.locator('#ei-logo').setInputFiles(asset('logo-alpha.png'));
  await expect(page.getByTestId('logo-loaded')).toContainText('logo-alpha.png (400 × 120 px)');
  await expect(page.locator('#ei-logo-error')).toHaveCount(0);

  await fillBasics(page);
  const from = requests.length;
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-zugferd').click()]);
  const pdf = readFileSync(await download.path());
  expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  // das Logo wird nicht hochgeladen: kein Request mit Body, nichts an fremde Hosts
  for (const r of requests.slice(from)) {
    if (r.url === `${origin}/_vercel/insights/event`) continue;
    expect(r.body).toBeNull();
    expect(new URL(r.url).origin).toBe(origin);
  }
  expect(requests.filter((r) => r.body !== null && r.url !== `${origin}/_vercel/insights/event`)).toEqual([]);
});

test('Empfänger im Ausland: Hinweis erscheint, blockiert aber nicht', async ({ page, baseURL }) => {
  const origin = new URL(baseURL as string).origin;
  await instrument(page, origin);
  await page.goto('/e-rechnung-erstellen');
  await expect(page.getByTestId('foreign-notice')).toHaveCount(0);
  await page.locator('#ei-buyer-address-country').selectOption('AT');
  await expect(page.getByTestId('foreign-notice')).toContainText('Reverse Charge');
  await fillBasics(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-zugferd').click()]);
  expect(readFileSync(await download.path()).subarray(0, 5).toString('latin1')).toBe('%PDF-');
  await page.locator('#ei-buyer-address-country').selectOption('DE');
  await expect(page.getByTestId('foreign-notice')).toHaveCount(0);
});
