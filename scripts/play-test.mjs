// Plays a full mission set in a real browser: one wrong answer first (to see
// the reset and cooldown), then every mission solved through its controls.
//   node scripts/play-test.mjs <game URL> [crew code] [screenshot folder]
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createMissionEngine } from '../src/content/missions.js';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright'));
}
const [base, code = 'K7Q2MX', shots] = process.argv.slice(2);
const bank = JSON.parse(await readFile(new URL('../src/content/career-bank.json', import.meta.url), 'utf8'));
const expected = createMissionEngine(bank).generate(code, 'standard');
if (shots) await mkdir(shots, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 1000 },
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
// For a protected Vercel preview, pass its share link in SHARE_URL first.
if (process.env.SHARE_URL) await page.goto(process.env.SHARE_URL, { waitUntil: 'networkidle' });
const url = new URL(base);
url.searchParams.set('crew', code);
url.searchParams.set('playtest', '1');
await page.goto(url.href, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.goto(url.href, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.healthCrewPlaytest && document.querySelector('#game canvas'), null, {
  timeout: 30000,
});
await page.waitForTimeout(1500);
const got = await page.evaluate(() => window.healthCrewPlaytest.missions());
if (JSON.stringify(got.missions) !== JSON.stringify(expected.missions))
  throw new Error('Browser missions differ from Node engine');
console.log(
  'Missions match the engine for crew ' +
    code +
    ': stations ' +
    got.missions.map((m) => m.station).join(', '),
);
console.log('HUD:', await page.textContent('#count'));

async function openStation(i) {
  await page.evaluate((i) => window.healthCrewPlaytest.goTo(i), i);
  await page.waitForTimeout(150);
  await page.keyboard.down('e');
  await page.waitForTimeout(120);
  await page.keyboard.up('e');
  await page.waitForSelector('#task:not([hidden]) #career-verify', {
    timeout: 5000,
  });
}
async function drag(fromSel, toSel, ms = 400) {
  const a = await page.locator(fromSel).boundingBox();
  const b = await page.locator(toSel).boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  const steps = 20;
  for (let s = 1; s <= steps; s++) {
    await page.mouse.move(
      a.x + a.width / 2 + ((b.x + b.width / 2 - a.x - a.width / 2) * s) / steps,
      a.y + a.height / 2 + ((b.y + b.height / 2 - a.y - a.height / 2) * s) / steps,
    );
    await page.waitForTimeout(ms / steps);
  }
  await page.mouse.up();
}
const sel = (attr, v) => '[' + attr + '="' + v.replace(/"/g, '\\"') + '"]';
async function solve(m, wrong = false) {
  const a = m.answer;
  if (m.kind === 'keypad') {
    const v = wrong ? (a === '9' ? '8' : '9') : a;
    for (const d of v) await page.click(sel('data-digit', d));
  } else if (m.kind === 'order') {
    const seq = wrong ? a.slice().reverse() : a;
    for (const id of seq) await page.click(sel('data-seq', id));
  } else if (m.kind === 'swipe') {
    const seq = wrong ? a.slice().reverse() : a;
    for (const id of seq) {
      await page.click(sel('data-job', id));
      const slot = await page.locator('#swipe-slot').boundingBox();
      const card = await page.locator('#swipe-card').boundingBox();
      await page.mouse.move(card.x + 20, card.y + card.height / 2);
      await page.mouse.down();
      for (let s = 1; s <= 15; s++) {
        await page.mouse.move(card.x + 20 + (slot.width * s) / 15, card.y + card.height / 2);
        await page.waitForTimeout(25);
      }
      await page.mouse.up();
    }
  } else if (m.kind === 'switches') {
    const ids = wrong ? m.items.map((i) => i.id).filter((id) => !a.includes(id)) : a;
    for (const id of ids) await page.click(sel('data-switch', id));
  } else if (m.kind === 'sort') {
    for (const [id, bin] of Object.entries(a)) {
      await page.click(sel('data-item', id));
      await page.click(sel('data-dest', wrong ? m.bins.find((b) => b.id !== bin).id : bin));
    }
  } else if (m.kind === 'route') {
    for (const [id, dest] of Object.entries(a))
      await page.selectOption(sel('data-route', id), wrong ? m.options.find((o) => o.id !== dest).id : dest);
  } else if (m.kind === 'cables') {
    const ids = Object.keys(a);
    for (let k = 0; k < ids.length; k++) {
      const target = wrong ? a[ids[(k + 1) % ids.length]] : a[ids[k]];
      await drag(sel('data-plug', ids[k]), sel('data-socket', target));
    }
  }
}
async function submit(m) {
  if (m.hold) {
    const b = await page.locator('#career-verify').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1500);
    await page.mouse.up();
  } else await page.click('#career-verify');
  await page.waitForTimeout(250);
}
let ok = true;
for (const [n, m] of expected.missions.entries()) {
  await openStation(m.station);
  if (shots && n < 8)
    await page.screenshot({
      path: shots + '/station-' + m.station + '-' + m.kind + '.png',
    });
  if (n === 0 || m.kind === 'cables') {
    await solve(m, true);
    await submit(m);
    const fb = await page.textContent('#career-feedback');
    const resetOk = /Incorrect/.test(fb);
    console.log(
      '  wrong answer at station ' +
        m.station +
        ' (' +
        m.kind +
        '): "' +
        fb +
        '"' +
        (resetOk ? '' : '  <-- expected a reset'),
    );
    ok &&= resetOk;
    if (shots && n === 0) await page.screenshot({ path: shots + '/wrong-answer.png' });
    await page.waitForFunction(() => !document.querySelector('#career-verify').disabled, null, {
      timeout: 6000,
    });
  }
  await solve(m);
  await submit(m);
  const fb = await page.textContent('#career-feedback');
  const pass = /TASK COMPLETE/.test(fb);
  ok &&= pass;
  console.log(
    (pass ? 'PASS ' : 'FAIL ') +
      'station ' +
      m.station +
      ' ' +
      m.template +
      ' (' +
      m.kind +
      ')' +
      (pass ? '' : ': ' + fb),
  );
  await page.click('#back');
}
const hud = await page.textContent('#count');
const status = await page.textContent('#status');
console.log('HUD after play:', hud, '|', status);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
console.log('HUD after reload:', await page.textContent('#count'));
if (shots) await page.screenshot({ path: shots + '/finished.png' });
console.log(errors.length ? 'Page errors: ' + errors.join(' | ') : 'No page errors.');
await browser.close();
process.exit(ok && !errors.length && /8 \/ 8/.test(hud) ? 0 : 1);
