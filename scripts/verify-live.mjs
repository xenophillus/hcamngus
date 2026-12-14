// Opens every curated career on the live Career Explorer in a real browser
// and checks that the exact text each mission relies on is visible to a
// student: title, pathway, pay benchmark, Preparation summary, growth
// sentence and duty statements. Needs Playwright:  npm run content:verify-live
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright'));
}
const bank = JSON.parse(await readFile(new URL('../src/content/career-bank.json', import.meta.url), 'utf8'));
const norm = (t) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').toLowerCase();
const ids = Object.entries(bank.careers)
  .filter(([, c]) => c.tier < 3)
  .map(([id]) => id);
const browser = await chromium.launch();
const results = [];
let bad = 0;
for (const id of ids) {
  const c = bank.careers[id];
  const page = await browser.newPage();
  await page.goto(c.url, { waitUntil: 'networkidle' });
  await page
    .waitForFunction(() => document.body.innerText.includes('Pay, education'), null, { timeout: 15000 })
    .catch(() => {});
  await page.waitForTimeout(500);
  const texts = [await page.evaluate(() => document.body.innerText)];
  for (const heading of ['Duties and Responsibilities', 'Salary, Entry-Level Earnings, and Job Outlook']) {
    // The profile shows one section at a time; open it from its numbered menu entry.
    const clicked = await page.evaluate((h) => {
      const el = [...document.querySelectorAll('button, a')].find(
        (e) => /^\d+\.\s/.test(e.textContent.trim()) && e.textContent.trim().endsWith(h),
      );
      el?.click();
      return !!el;
    }, heading);
    if (clicked) {
      await page.waitForTimeout(600);
      texts.push(await page.evaluate(() => document.body.innerText));
    }
  }
  await page.close();
  const seen = norm(texts.join('\n'));
  const checks = [['title', c.title]];
  if (c.pathway) checks.push(['pathway', c.pathway]);
  if (c.pay) checks.push(['pay', c.pay.display]);
  if (c.edu) checks.push(['preparation', c.edu.quote]);
  if (c.growth) checks.push(['growth', c.growth.quote]);
  for (const d of c.duties) checks.push(['duty', d.text]);
  const missing = checks.filter(([, q]) => !seen.includes(norm(q)));
  if (missing.length) bad++;
  results.push({ id, title: c.title, checked: checks.length, missing });
  console.log(
    (missing.length ? 'MISSING ' : 'ok      ') +
      id +
      (missing.length ? ' → ' + missing.map((m) => m[0] + ': ' + m[1].slice(0, 60)).join(' | ') : ''),
  );
}
await browser.close();
await writeFile(
  new URL('../content/live-verification.json', import.meta.url),
  JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 1) + '\n',
);
console.log(ids.length + ' careers checked, ' + bad + ' with missing text.');
process.exit(bad ? 1 : 0);
