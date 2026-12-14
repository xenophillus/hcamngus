// Prints a student's missions, answers and the Explorer text behind each one.
//   npm run answer-key -- K7Q2MX            (standard level)
//   npm run answer-key -- K7Q2MX challenge
import { readFile } from 'node:fs/promises';
import { createMissionEngine, normalizeCrewCode } from '../src/content/missions.js';

const [raw, level = 'standard'] = process.argv.slice(2);
const code = normalizeCrewCode(raw);
if (!code) {
  console.error('Usage: npm run answer-key -- <6-character crew code> [standard|challenge]');
  process.exit(1);
}
const bank = JSON.parse(await readFile(new URL('../src/content/career-bank.json', import.meta.url), 'utf8'));
const engine = createMissionEngine(bank);
const STATION_NAMES = [
  'MEDBAY · Identity scan',
  'ELECTRICAL · Reconnect records',
  'ADMIN · Personnel assignment',
  'COMMS · Tune transmitter',
  'ADMIN · Swipe Card',
  'STORAGE · Download Data',
  'WEAPONS · Unlock Manifolds',
  'ELECTRICAL · Divert Power',
  'NAVIGATION · Chart Course',
  'O2 · Enter Code',
  'REACTOR · Start Reactor',
  'UPPER ENGINE · Inspect Sample',
];
const { missions } = engine.generate(code, level);
const name = (id) => engine.careers[id].title;
console.log('Crew code ' + code + ' (' + level + ')\n');
for (const m of missions) {
  let answer = m.answer;
  if (Array.isArray(answer)) answer = answer.map(name).join(' → ');
  else if (typeof answer === 'object')
    answer = Object.entries(answer)
      .map(([k, v]) => name(k) + ' → ' + (m.kind === 'cables' ? m.right.find((r) => r.id === v).label : v))
      .join('; ');
  console.log('■ ' + STATION_NAMES[m.station] + ' [' + m.template + ']');
  console.log('  ' + m.prompt);
  if (m.clues) console.log('  ' + m.clues.join('  '));
  console.log('  ANSWER: ' + answer);
  for (const e of m.evidence) console.log('    · ' + e.title + ' — ' + e.section + ': "' + e.quote + '"');
  console.log('');
}
