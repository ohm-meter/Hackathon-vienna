#!/usr/bin/env node
// Klickt den Demo-Ablauf in der lokalen Rechnung-Röntgen-App und macht je Schritt ein Bild.
// Aufruf über aufnehmen.sh: RECHNUNG_URL=http://127.0.0.1:<port> video/aufnahme/aufnehmen.sh
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.join(__dirname, '..', 'node_modules', 'playwright'));

const B = process.env.RECHNUNG_URL;
const OUT = process.argv[2];
if (!B || !/^http:\/\/127\.0\.0\.1:\d+$/.test(B)) {
  console.error('RECHNUNG_URL muss http://127.0.0.1:<port> sein');
  process.exit(2);
}
if (!OUT) {
  console.error('Aufruf: node aufnehmen.cjs <ausgabeordner>');
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });

const fontDir = path.join(__dirname, '..', 'node_modules', '@fontsource', 'ibm-plex-sans', 'files');
const fontCss = [400, 600].map((weight) => {
  const file = path.join(fontDir, `ibm-plex-sans-latin-${weight}-normal.woff2`);
  const b64 = fs.readFileSync(file).toString('base64');
  return `@font-face{font-family:"IBM Plex Sans";src:url(data:font/woff2;base64,${b64}) format("woff2");font-weight:${weight};font-style:normal;font-display:block;}`;
}).join('');

const log = [];
const ruhe = (p, ms = 700) => p.waitForTimeout(ms);

(async () => {
  const br = await chromium.launch({ channel: 'chrome', args: ['--hide-scrollbars'] });
  const ctx = await br.newContext({
    viewport: { width: 1440, height: 860 },
    deviceScaleFactor: 2,
    locale: 'de-AT',
    timezoneId: 'Europe/Vienna',
  });
  const p = await ctx.newPage();
  await p.addInitScript((css) => {
    const style = document.createElement('style');
    style.textContent = css;
    document.documentElement.appendChild(style);
  }, fontCss);

  let n = 0;
  const foto = async (name) => {
    n += 1;
    const f = `${String(n).padStart(2, '0')}-${name}.png`;
    await p.screenshot({ path: path.join(OUT, f) });
    log.push(`FOTO ${f}`);
  };
  const schritt = async (name, fn) => {
    try {
      await fn();
      log.push(`OK   ${name}`);
    } catch (e) {
      log.push(`FEHL ${name}: ${e.message.split('\n')[0]}`);
      await p.screenshot({ path: path.join(OUT, `fehler-${name.replace(/\W+/g, '-')}.png`) }).catch(() => {});
    }
  };
  const tafel = async () => {
    await p.locator('[data-testid=count-hold] strong', { hasText: '1' }).waitFor({ timeout: 30000 });
    await p.locator('[data-testid=count-propose] strong', { hasText: '2' }).waitFor();
    await p.locator('[data-testid=count-orange] strong', { hasText: '1' }).waitFor();
    await p.locator('canvas.page-canvas').evaluate((canvas) => {
      const start = Date.now();
      return new Promise((resolve, reject) => {
        const tick = () => {
          if (canvas.width > 0) resolve();
          else if (Date.now() - start > 30000) reject(new Error('Rechnungsblatt bleibt leer'));
          else setTimeout(tick, 150);
        };
        tick();
      });
    });
    await p.evaluate(() => document.fonts.ready);
    await ruhe(p, 600);
  };

  await schritt('Uebersicht', async () => {
    await p.goto(B, { waitUntil: 'networkidle' });
    await tafel();
    await p.getByTestId('reviewer').fill('Ada Beispiel');
    await p.getByTestId('audit-as').filter({ hasText: 'Ada Beispiel' }).waitFor();
    await p.getByTestId('lupe-visual').filter({ hasText: 'DE89370400440532013000' }).waitFor();
    await p.getByTestId('lupe-xml').filter({ hasText: 'DE12500105170648489890' }).waitFor();
    await p.getByTestId('lupe-mismatch').waitFor();
    await p.getByTestId('pick-rep-mismatch-iban').getByText('INV-2026-0099').waitFor();
    await p.evaluate(() => window.scrollTo(0, 0));
    await foto('uebersicht');
    await foto('angehalten');
  });

  await schritt('Zwei IBANs', async () => {
    await p.getByTestId('lupe-readout').scrollIntoViewIfNeeded();
    await ruhe(p, 400);
    await foto('zwei-ibans');
  });

  await schritt('Gruen vorschlagen', async () => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.locator('.report-pick', { hasText: 'INV-2026-0042' }).first().click();
    await p.getByTestId('lupe-visual').filter({ hasText: 'DE89370400440532013000' }).waitFor();
    await p.waitForFunction(() => !document.querySelector('[data-testid="lupe-mismatch"]'));
    const knopf = p.getByTestId('hitl-propose');
    if (await knopf.isDisabled()) throw new Error('Zur Zahlung vorschlagen ist auf Grün gesperrt');
    await p.getByTestId('human-status').filter({ hasText: 'Wartet auf Mensch' }).waitFor();
    await ruhe(p, 800);
    await foto('gruen-vorschlagen');
    await knopf.click();
    await p.getByTestId('human-status').filter({ hasText: 'Vorgeschlagen' }).waitFor({ timeout: 10000 });
    await p.getByTestId('audit-as').filter({ hasText: 'Ada Beispiel' }).waitFor();
    await p.getByText('Kein Versand, keine Zahlung', { exact: false }).first().waitFor();
    await ruhe(p, 400);
    await foto('nur-status');
  });

  await schritt('Rot gesperrt', async () => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.locator('.report-pick', { hasText: 'INV-2026-0099' }).click();
    await p.getByTestId('lupe-mismatch').waitFor();
    const knopf = p.getByTestId('hitl-propose');
    if (!(await knopf.isDisabled())) throw new Error('Zur Zahlung vorschlagen ist auf Rot offen');
    await knopf.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await ruhe(p, 400);
    await foto('rot-gesperrt');
  });

  await schritt('Orange', async () => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.locator('.report-pick', { hasText: 'INV-2026-0077' }).click();
    await p.getByTestId('verdict').filter({ hasText: 'Zweite Prüfung' }).waitFor();
    await p.getByTestId('lupe-visual').filter({ hasText: 'DE89370400440532013000' }).waitFor();
    await p.waitForFunction(() => !document.querySelector('[data-testid="lupe-mismatch"]'));
    const knopf = p.getByTestId('hitl-propose');
    if (await knopf.isDisabled()) throw new Error('Zur Zahlung vorschlagen ist auf Orange gesperrt');
    await ruhe(p, 600);
    await foto('orange');
  });

  await schritt('Pruefstufe', async () => {
    await p.locator('.settings-drawer summary').click();
    await p.getByTestId('orange-settings').waitFor();
    await p.getByText('Immer rot').first().waitFor();
    const orange = p.getByRole('radio', { name: 'Orange, zweite Prüfung' });
    await orange.waitFor();
    if (!(await orange.isChecked())) throw new Error('USt-Id steht nicht auf Orange');
    await p.getByTestId('orange-settings').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await ruhe(p, 400);
    await foto('pruefstufe');
  });

  await schritt('Audit', async () => {
    await p.getByTestId('view-audit').click();
    await p.getByTestId('audit-banner').filter({ hasText: 'Kette intakt' }).waitFor({ timeout: 10000 });
    await p.getByText('Entscheidung', { exact: true }).first().waitFor();
    await p.getByText('Ada Beispiel').first().waitFor();
    await ruhe(p, 500);
    await foto('audit');
  });

  await br.close();
  fs.writeFileSync(path.join(OUT, 'protokoll.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
  if (log.some((line) => line.startsWith('FEHL'))) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
