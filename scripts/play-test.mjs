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
  await page.waitForSelector('#task:not([hidden]) #career-body .mg', { timeout: 5000 });
  await page.waitForTimeout(300);
}
const sel = (attr, v) => '[' + attr + '="' + v.replace(/"/g, '\\"') + '"]';
const box = (s) => page.locator(s).boundingBox();
const mid = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
async function dragTo(fromSel, to, ms = 500) {
  const a = mid(await box(fromSel));
  const b = typeof to === 'string' ? mid(await box(to)) : to;
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  const steps = 20;
  for (let s = 1; s <= steps; s++) {
    await page.mouse.move(a.x + ((b.x - a.x) * s) / steps, a.y + ((b.y - a.y) * s) / steps);
    await page.waitForTimeout(ms / steps);
  }
  await page.mouse.up();
}
async function hold(s, ms) {
  const c = mid(await box(s));
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}
// Waits until an element's center is inside a horizontal window [x0, x1].
async function waitCenterX(s, x0, x1, timeout = 30000) {
  await page.waitForFunction(
    ([s, x0, x1]) => {
      const e = document.querySelector(s);
      if (!e) return false;
      const r = e.getBoundingClientRect();
      const c = r.left + r.width / 2;
      return r.width > 0 && c >= x0 && c <= x1 && getComputedStyle(e).visibility !== 'hidden';
    },
    [s, x0, x1],
    { timeout, polling: 'raf' },
  );
}
const games = {
  async lock(m, wrong) {
    const v = (wrong ? String((+m.answer % 900) + 7) : m.answer).padStart(m.maxDigits, '0');
    for (let i = 0; i < v.length; i++)
      for (let k = 0; k < +v[i]; k++) await page.click(sel('data-roll', i + ':1'));
    const track = await box('.mg-handle-track');
    await dragTo('[data-handle]', { x: track.x + track.width / 2, y: track.y + track.height + 40 });
  },
  async lever(m, wrong) {
    const v = wrong ? (+m.answer + 3) % 30 : +m.answer;
    const slot = await box('.mg-slot');
    await page.mouse.click(slot.x + slot.width / 2, slot.y + slot.height - (v / 30) * slot.height);
    await hold('[data-ignite]', 1500);
  },
  async valves(m, wrong) {
    for (let i = 0; i < m.maxDigits; i++) {
      const v = wrong ? (+m.answer[i] % 5) + 1 : +m.answer[i];
      for (let k = 0; k < v; k++) await page.click(sel('data-valve', String(i)));
    }
    await hold('[data-open]', 1300);
  },
  async blaster(m, wrong) {
    for (const id of wrong ? m.answer.slice().reverse() : m.answer) {
      // Aim where this asteroid is on top (they drift and bounce).
      const c = await page.waitForFunction(
        (id) => {
          const e = document.querySelector('[data-rock="' + CSS.escape(id) + '"]');
          const r = e.getBoundingClientRect();
          const x = r.left + r.width / 2,
            y = r.top + r.height / 2;
          return document.elementFromPoint(x, y)?.closest('[data-rock]') === e && { x, y };
        },
        id,
        { polling: 'raf' },
      );
      const { x, y } = await c.jsonValue();
      await page.mouse.click(x, y);
      await page.waitForTimeout(200);
    }
  },
  async swipe(m, wrong) {
    for (const id of wrong ? m.answer.slice().reverse() : m.answer) {
      await page.click(sel('data-badge', id));
      const lane = await box('[data-lane]');
      const card = await box('[data-card]');
      await page.mouse.move(card.x + 20, card.y + card.height / 2);
      await page.mouse.down();
      for (let s = 1; s <= 20; s++) {
        await page.mouse.move(card.x + 20 + (lane.width * s) / 20, card.y + card.height / 2);
        await page.waitForTimeout(35);
      }
      await page.mouse.up();
      await page.waitForTimeout(150);
    }
  },
  async claw(m, wrong) {
    const st = await box('[data-stage]');
    const cx = st.x + st.width / 2;
    for (const id of wrong ? m.answer.slice().reverse() : m.answer) {
      await waitCenterX(sel('data-capsule', id), cx - 30, cx);
      await page.click('[data-grab]');
      await page.waitForTimeout(650);
    }
  },
  async stack(m, wrong) {
    const seq = wrong ? m.answer.slice().reverse() : m.answer;
    for (let k = 0; k < seq.length; k++) await dragTo(sel('data-crate', seq[k]), sel('data-step', String(k)));
  },
  async catcher(m, wrong) {
    const sky = await box('[data-sky]');
    const want = wrong ? [m.items.map((i) => i.id).find((id) => !m.answer.includes(id))] : m.answer;
    const held = () => page.$$eval('[data-eject]', (bs) => bs.map((b) => b.dataset.eject));
    const t0 = Date.now();
    for (;;) {
      const h = await held();
      if (want.every((id) => h.includes(id))) break;
      if (Date.now() - t0 > 90000) throw new Error('catcher: timed out');
      // Follow the lowest visible canister we still want.
      const target = await page.evaluate(
        (want) => {
          let best = null;
          for (const id of want) {
            const e = document.querySelector('[data-can="' + CSS.escape(id) + '"]');
            if (!e || getComputedStyle(e).visibility === 'hidden') continue;
            const r = e.getBoundingClientRect();
            if (!best || r.top > best.top) best = { top: r.top, x: r.left + r.width / 2 };
          }
          return best;
        },
        want.filter((id) => !h.includes(id)),
      );
      await page.mouse.move(target ? target.x : sky.x + sky.width / 2, sky.y + 60);
      await page.waitForTimeout(40);
    }
    for (const id of await held()) if (!want.includes(id)) await page.click(sel('data-eject', id));
    await page.click('[data-seal]');
  },
  async sorter(m, wrong) {
    for (let n = 0; n < m.items.length; n++) {
      await page.waitForFunction(() => document.querySelector('[data-pkg]')?.dataset.pkg, null, {
        timeout: 5000,
      });
      const id = await page.$eval('[data-pkg]', (e) => e.dataset.pkg);
      const bin = wrong ? m.bins.find((b) => b.id !== m.answer[id]).id : m.answer[id];
      const c = await box(sel('data-chute', bin));
      await waitCenterX('[data-pkg]', c.x + c.width * 0.3, c.x + c.width * 0.6);
      await page.click(sel('data-chute', bin));
      await page.waitForFunction((id) => document.querySelector('[data-pkg]')?.dataset.pkg !== id, id, {
        timeout: 5000,
      });
    }
  },
  async route(m, wrong) {
    for (const [id, dest] of Object.entries(m.answer)) {
      const to = wrong ? m.options.find((o) => o.id !== dest).id : dest;
      await dragTo(sel('data-ship', id), sel('data-planet', to));
    }
    await page.click('[data-launch]');
    await page.waitForTimeout(1600);
  },
  async cables(m, wrong) {
    const ids = Object.keys(m.answer);
    for (let k = 0; k < ids.length; k++) {
      const target = wrong ? m.answer[ids[(k + 1) % ids.length]] : m.answer[ids[k]];
      await dragTo(sel('data-plug', ids[k]), sel('data-socket', target), 400);
    }
  },
};
async function solve(m, wrong = false) {
  const game = await page.$eval('#career-body', (e) => e.dataset.game);
  await games[game](m, wrong);
  await page.waitForTimeout(700);
  return game;
}
let ok = true;
for (const [n, m] of expected.missions.entries()) {
  await openStation(m.station);
  if (shots) await page.screenshot({ path: shots + '/station-' + m.station + '-' + m.template + '.png' });
  const game = await solve(m, true);
  await page
    .waitForFunction(() => /Incorrect/.test(document.querySelector('#career-feedback').textContent), null, {
      timeout: 5000,
    })
    .catch(() => {});
  const fb = await page.textContent('#career-feedback');
  const resetOk = /Incorrect/.test(fb);
  console.log(
    '  wrong move at station ' +
      m.station +
      ' (' +
      game +
      '): "' +
      fb +
      '"' +
      (resetOk ? '' : '  <-- expected a reset'),
  );
  ok &&= resetOk;
  if (shots && n === 0) await page.screenshot({ path: shots + '/wrong-answer.png' });
  await page.waitForFunction(
    () => /Station reset/.test(document.querySelector('#career-feedback').textContent),
    null,
    {
      timeout: 6000,
    },
  );
  await solve(m);
  await page
    .waitForFunction(
      () => /TASK COMPLETE/.test(document.querySelector('#career-feedback').textContent),
      null,
      {
        timeout: 5000,
      },
    )
    .catch(() => {});
  const fb2 = await page.textContent('#career-feedback');
  const pass = /TASK COMPLETE/.test(fb2);
  ok &&= pass;
  if (shots) await page.screenshot({ path: shots + '/station-' + m.station + '-' + game + '-done.png' });
  console.log(
    (pass ? 'PASS ' : 'FAIL ') +
      'station ' +
      m.station +
      ' ' +
      m.template +
      ' (' +
      game +
      ')' +
      (pass ? '' : ': ' + fb2),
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
