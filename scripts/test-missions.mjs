// Generates thousands of mission sets and checks the rules the classroom
// depends on. Run with: npm test
import { readFile } from 'node:fs/promises';
import {
  createMissionEngine,
  checkAnswer,
  newCrewCode,
  STATIONS,
  MISSIONS_PER_STUDENT,
} from '../src/content/missions.js';

const bank = JSON.parse(await readFile(new URL('../src/content/career-bank.json', import.meta.url), 'utf8'));
const engine = createMissionEngine(bank);
const C = bank.careers;
let failures = 0;
const fail = (code, msg) => {
  if (failures++ < 20) console.error('FAIL ' + code + ': ' + msg);
};
let seed = 42;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

const N = 3000;
const answerSets = new Map();
const careerUse = new Map();
for (const level of ['standard', 'challenge']) {
  for (let n = 0; n < N; n++) {
    const code = newCrewCode(rand);
    const set = engine.generate(code, level);
    const again = engine.generate(code, level);
    if (JSON.stringify(set) !== JSON.stringify(again)) fail(code, 'not deterministic');
    const ms = set.missions;
    if (ms.length !== MISSIONS_PER_STUDENT) fail(code, ms.length + ' missions');
    const groups = ms.map((m) => STATIONS[m.station].group);
    if (new Set(groups).size !== groups.length) fail(code, 'two missions of one type');
    const paths = new Set(ms.flatMap((m) => m.pathways));
    if (paths.size !== 5) fail(code, 'pathways covered: ' + [...paths].join(', '));
    for (const m of ms) {
      if (!checkAnswer(m, m.answer)) fail(code, m.template + ' rejects its own answer');
      if (!m.evidence.length) fail(code, m.template + ' has no Explorer evidence');
      const twins = m.careers.map((id) => C[id].twin).filter(Boolean);
      if (new Set(twins).size !== twins.length) fail(code, m.template + ' uses two twin careers');
      if (level === 'standard' && m.careers.some((id) => C[id].tier > 1))
        fail(code, 'standard set uses challenge career');
      // Re-derive every answer from the bank, independently of the engine.
      const t = m.template;
      if (t === 'payEntry') {
        const a = C[m.careers[0]].pay.amount;
        if (m.answer !== String(Math.round(a / 1000)) || a % 1000 === 500) fail(code, 'payEntry ' + a);
      }
      if (t === 'growthEntry' && m.answer !== String(C[m.careers[0]].growth.pct)) fail(code, 'growthEntry');
      if (t === 'eduCode' && m.answer !== m.careers.map((id) => C[id].edu.level).join(''))
        fail(code, 'eduCode');
      const strictlyUp = (get) => m.answer.every((id, i) => i === 0 || get(C[id]) > get(C[m.answer[i - 1]]));
      if (t === 'payOrder' && !strictlyUp((c) => c.pay.amount)) fail(code, 'payOrder tie or wrong order');
      if (t === 'growthOrder' && !strictlyUp((c) => c.growth.pct))
        fail(code, 'growthOrder tie or wrong order');
      if (t === 'eduOrder' && !strictlyUp((c) => c.edu.level)) fail(code, 'eduOrder tie or wrong order');
      if (t === 'pathwaySwitches') {
        const on = m.careers.filter((id) => C[id].pathway === m.pathway).sort();
        if (JSON.stringify(on) !== JSON.stringify(m.answer) || on.length < 2 || on.length === m.items.length)
          fail(code, 'switches');
      }
      if (
        (t === 'pathwaySort' || t === 'pathwayRoute') &&
        m.careers.some((id) => m.answer[id] !== C[id].pathway)
      )
        fail(code, t);
      if (t === 'dutyCables') {
        for (const ev of m.evidence)
          if (!C[ev.career].duties.some((d) => d.quote === ev.quote)) fail(code, 'duty evidence');
        const labels = m.right.map((r) => r.label.toLowerCase());
        if (new Set(labels).size !== labels.length) fail(code, 'duplicate duty text');
      }
      for (const id of m.careers) {
        if (!C[id].pathway && t.startsWith('pathway')) fail(code, 'multi-pathway career in pathway mission');
        careerUse.set(id, (careerUse.get(id) || 0) + 1);
      }
      if (level === 'standard') {
        const k = m.station + '|' + JSON.stringify(m.answer) + '|' + m.careers.join();
        answerSets.set(k, (answerSets.get(k) || 0) + 1);
      }
    }
  }
}
// How often do two students share the exact same mission at a station?
let same = 0;
for (const v of answerSets.values()) same += v * (v - 1);
const pairs = N * (N - 1);
console.log(
  'Checked ' +
    2 * N +
    ' mission sets. Distinct careers used: ' +
    careerUse.size +
    '. Chance two students share an identical mission at a given assigned station: ' +
    ((100 * same) / pairs / MISSIONS_PER_STUDENT).toFixed(2) +
    '%.',
);
if (failures) {
  console.error(failures + ' failures');
  process.exit(1);
}
console.log('All mission rules passed.');
