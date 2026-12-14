// Mission engine: turns the career bank into a personal set of missions.
//
// It knows nothing about the ship, its art or its stations' looks. A station
// is just an index with a mission template; the game decides how a "kind"
// (keypad, order, switches, sort, route, cables) is drawn. The same crew code
// always produces the same missions, so a teacher can rebuild any student's
// answer key with scripts/answer-key.mjs.

// Station index -> template. Stations sharing a group never appear in the same
// student's set, so nobody gets two missions of the same type.
export const STATIONS = [
  { template: 'payEntry', group: 'payEntry' }, // 0
  { template: 'dutyCables', group: 'dutyCables' }, // 1
  { template: 'pathwaySort', group: 'pathwayPlace' }, // 2
  { template: 'growthEntry', group: 'growthEntry' }, // 3
  { template: 'payOrder', group: 'payOrder', kind: 'swipe' }, // 4
  { template: 'growthOrder', group: 'growthOrder', hold: true }, // 5
  { template: 'eduOrder', group: 'eduOrder' }, // 6
  { template: 'pathwaySwitches', group: 'pathwaySwitches' }, // 7
  { template: 'pathwayRoute', group: 'pathwayPlace' }, // 8
  { template: 'eduCode', group: 'eduCode' }, // 9
  { template: 'payOrder', group: 'payOrder' }, // 10
  { template: 'growthEntry', group: 'growthEntry' }, // 11
];
export const MISSIONS_PER_STUDENT = 8;
export const LEVELS = { standard: 1, challenge: 2 };

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCrewCode(random = Math.random) {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(random() * CODE_CHARS.length)];
  return s;
}
export function normalizeCrewCode(code) {
  const s = String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return s.length === 6 && [...s].every((c) => CODE_CHARS.includes(c)) ? s : null;
}

function rngFrom(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createMissionEngine(bank) {
  const PATHWAYS = bank.pathways;
  const all = Object.entries(bank.careers).map(([id, c]) => ({ id, ...c }));
  const byId = Object.fromEntries(all.map((c) => [c.id, c]));
  const short = (p) => (p === 'Biotechnology Research and Development' ? 'Biotechnology R&D' : p);

  function evidence(c, fact, quote, section) {
    return { career: c.id, title: c.title, url: c.url, fact, section, quote };
  }
  const payEv = (c) => evidence(c, 'Pay benchmark', c.pay.display, 'Pay, education & qualifications');
  const growthEv = (c) =>
    evidence(
      c,
      'Projected growth ' + c.growth.pct + '%',
      c.growth.quote,
      'Salary, Entry-Level Earnings, and Job Outlook',
    );
  const eduEv = (c) =>
    evidence(
      c,
      'Education level ' + c.edu.level,
      c.edu.quote,
      'Pay, education & qualifications → Preparation',
    );
  const pathEv = (c) => evidence(c, 'Pathway', c.pathway, 'Profile heading');
  const dutyEv = (c, d) => evidence(c, 'Duty: ' + d.label, d.quote, 'Duties and Responsibilities');

  function generate(code, level = 'standard') {
    const maxTier = LEVELS[level] ?? 1;
    // Challenge sets may also use any Explorer profile with one pathway.
    const pool = all.filter((c) => c.tier <= maxTier || (maxTier === 2 && c.tier === 3));
    const curated = all.filter((c) => c.tier <= maxTier);

    for (let attempt = 0; attempt < 200; attempt++) {
      const rand = rngFrom(code + '|' + level + '|' + attempt);
      const pick = (a) => a[Math.floor(rand() * a.length)];
      const shuffle = (a) => {
        a = a.slice();
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      };
      const used = new Set();
      const covered = new Set();
      // Choose careers for one mission: prefer careers not used yet in this
      // set, from pathways not yet covered; never two from one twin group.
      function choose(cands, n, { distinct, pathwayDistinct = false } = {}) {
        const out = [];
        const twins = new Set();
        const paths = new Set();
        const ranked = shuffle(cands).sort(
          (a, b) => (used.has(a.id) - used.has(b.id)) * 4 + (covered.has(a.pathway) - covered.has(b.pathway)),
        );
        for (const c of ranked) {
          if (out.length === n) break;
          if (c.twin && twins.has(c.twin)) continue;
          if (pathwayDistinct && paths.has(c.pathway)) continue;
          if (distinct && out.some((o) => !distinct(o, c))) continue;
          out.push(c);
          if (c.twin) twins.add(c.twin);
          paths.add(c.pathway);
        }
        return out.length === n ? out : null;
      }
      const mark = (cs) =>
        cs.forEach((c) => {
          used.add(c.id);
          c.pathways.forEach((p) => covered.add(p));
        });
      const farApart = (get, gap) => (a, b) => Math.abs(get(a) - get(b)) >= gap(a, b);
      const pctGap = (a, b) => 0.06 * Math.max(a.pay.amount, b.pay.amount);

      const T = {
        payEntry() {
          const [c] =
            choose(
              curated.filter((c) => c.pay),
              1,
            ) || [];
          if (!c) return null;
          return {
            kind: 'keypad',
            prompt:
              'Look up ' +
              c.title +
              ' in the Career Explorer. Enter its U.S. median annual pay in thousands of dollars, rounded to the nearest thousand (for example, $61,240 is entered as 61).',
            maxDigits: 3,
            answer: String(Math.round(c.pay.amount / 1000)),
            careers: [c],
            evidence: [payEv(c)],
          };
        },
        growthEntry() {
          const [c] =
            choose(
              curated.filter((c) => c.growth),
              1,
            ) || [];
          if (!c) return null;
          return {
            kind: 'keypad',
            prompt:
              'Look up ' +
              c.title +
              ' in the Career Explorer. Enter its projected employment growth from 2025 to 2035, as a whole-number percent.',
            maxDigits: 2,
            answer: String(c.growth.pct),
            careers: [c],
            evidence: [growthEv(c)],
          };
        },
        eduCode() {
          const cs = choose(
            curated.filter((c) => c.edu),
            3,
          );
          if (!cs || new Set(cs.map((c) => c.edu.level)).size < 2) return null;
          return {
            kind: 'keypad',
            prompt:
              'Enter a 3-digit code: one digit for each career, in the order listed, showing the education route its Career Explorer profile describes.',
            clues: cs.map((c, i) => i + 1 + '. ' + c.title),
            key: Object.entries(bank.eduLevels).map(([d, label]) => d + ' = ' + label),
            maxDigits: 3,
            answer: cs.map((c) => c.edu.level).join(''),
            careers: cs,
            evidence: cs.map(eduEv),
          };
        },
        payOrder(st) {
          const n = maxTier > 1 ? 4 : 3;
          const cs = choose(
            pool.filter((c) => c.pay && c.pathway),
            n,
            {
              distinct: farApart((c) => c.pay.amount, pctGap),
              pathwayDistinct: true,
            },
          );
          if (!cs) return null;
          const sorted = cs.slice().sort((a, b) => a.pay.amount - b.pay.amount);
          return {
            kind: st.kind || 'order',
            prompt:
              "Compare the U.S. median annual pay shown on each career's Career Explorer profile. " +
              (st.kind === 'swipe' ? 'Swipe their ID cards' : 'Select them') +
              ' from lowest to highest pay.',
            items: shuffle(cs).map((c) => ({ id: c.id, label: c.title })),
            answer: sorted.map((c) => c.id),
            careers: cs,
            evidence: sorted.map(payEv),
          };
        },
        growthOrder() {
          const cs = choose(
            curated.filter((c) => c.growth),
            3,
            {
              distinct: farApart(
                (c) => c.growth.pct,
                () => 2,
              ),
            },
          );
          if (!cs) return null;
          const sorted = cs.slice().sort((a, b) => a.growth.pct - b.growth.pct);
          return {
            kind: 'order',
            prompt:
              "Each career's Career Explorer profile projects its employment growth from 2025 to 2035. Select the files from lowest to highest projected growth, then hold Download.",
            items: shuffle(cs).map((c) => ({ id: c.id, label: c.title })),
            answer: sorted.map((c) => c.id),
            careers: cs,
            evidence: sorted.map(growthEv),
          };
        },
        eduOrder() {
          const cs = choose(
            curated.filter((c) => c.edu),
            3,
            { distinct: (a, b) => a.edu.level !== b.edu.level },
          );
          if (!cs) return null;
          const sorted = cs.slice().sort((a, b) => a.edu.level - b.edu.level);
          return {
            kind: 'order',
            prompt:
              "Read the Preparation summary on each career's Career Explorer profile. Unlock the manifolds from the least to the most formal education.",
            key: Object.entries(bank.eduLevels).map(([d, label]) => d + ' = ' + label),
            items: shuffle(cs).map((c) => ({ id: c.id, label: c.title })),
            answer: sorted.map((c) => c.id),
            careers: cs,
            evidence: sorted.map(eduEv),
          };
        },
        pathwaySwitches() {
          const missing = PATHWAYS.filter((p) => !covered.has(p));
          const P = pick(missing.length ? missing : PATHWAYS);
          const inP = choose(
            pool.filter((c) => c.pathway === P),
            2 + Math.floor(rand() * 2),
          );
          if (!inP) return null;
          inP.forEach((c) => used.add(c.id));
          const out = choose(
            pool.filter((c) => c.pathway && c.pathway !== P),
            6 - inP.length,
            {
              pathwayDistinct: true,
            },
          );
          if (!out) return null;
          const cs = [...inP, ...out];
          return {
            kind: 'switches',
            prompt:
              'Divert power to ' +
              P +
              ". Use the Career Explorer to check each career's pathway. Switch ON every career in " +
              P +
              ' and leave the others OFF.',
            pathway: P,
            items: shuffle(cs).map((c) => ({ id: c.id, label: c.title })),
            answer: inP.map((c) => c.id).sort(),
            careers: cs,
            evidence: cs.map(pathEv),
          };
        },
        pathwaySort() {
          const cs = choose(
            pool.filter((c) => c.pathway),
            5,
            { pathwayDistinct: true },
          );
          if (!cs) return null;
          return {
            kind: 'sort',
            prompt:
              "File each personnel record in the drawer for its career pathway. Check each career's pathway in the Career Explorer.",
            bins: PATHWAYS.map((p) => ({ id: p, label: p })),
            items: shuffle(cs).map((c) => ({ id: c.id, label: c.title })),
            answer: Object.fromEntries(cs.map((c) => [c.id, c.pathway])),
            careers: cs,
            evidence: cs.map(pathEv),
          };
        },
        pathwayRoute() {
          const cs = choose(
            pool.filter((c) => c.pathway),
            4,
            { pathwayDistinct: true },
          );
          if (!cs) return null;
          return {
            kind: 'route',
            prompt:
              'Chart a course for each crewmate to the wing of their career pathway. Check each pathway in the Career Explorer.',
            options: PATHWAYS.map((p) => ({ id: p, label: short(p) })),
            items: shuffle(cs).map((c) => ({ id: c.id, label: c.title })),
            answer: Object.fromEntries(cs.map((c) => [c.id, c.pathway])),
            careers: cs,
            evidence: cs.map(pathEv),
          };
        },
        dutyCables() {
          const n = maxTier > 1 ? 4 : 3;
          const cs = choose(
            curated.filter((c) => c.duties.length),
            n,
            { pathwayDistinct: true },
          );
          if (!cs) return null;
          const duty = Object.fromEntries(cs.map((c) => [c.id, pick(c.duties)]));
          const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
          return {
            kind: 'cables',
            prompt:
              "Each socket is a duty quoted from a Career Explorer profile (Duties and Responsibilities). Drag each career's cable to its duty.",
            left: shuffle(cs).map((c) => ({ id: c.id, label: c.title })),
            right: shuffle(cs).map((c) => ({
              id: c.id,
              label: cap(duty[c.id].text),
            })),
            answer: Object.fromEntries(cs.map((c) => [c.id, c.id])),
            careers: cs,
            evidence: cs.map((c) => dutyEv(c, duty[c.id])),
          };
        },
      };

      // Pick one station per template group, in random group order.
      const groups = {};
      STATIONS.forEach((s, i) => (groups[s.group] ||= []).push(i));
      const chosenGroups = shuffle(Object.keys(groups)).slice(0, MISSIONS_PER_STUDENT);
      const stations = chosenGroups.map((g) => pick(groups[g]));
      // Generate single-career missions last so they can fill pathway gaps.
      const order = stations
        .slice()
        .sort(
          (a, b) =>
            (STATIONS[a].template.endsWith('Entry') ? 1 : 0) -
            (STATIONS[b].template.endsWith('Entry') ? 1 : 0),
        );
      const missions = [];
      let ok = true;
      for (const station of order) {
        const st = STATIONS[station];
        const m = T[st.template](st);
        if (!m) {
          ok = false;
          break;
        }
        mark(m.careers);
        missions.push({
          station,
          template: st.template,
          hold: !!st.hold,
          ...m,
          careers: m.careers.map((c) => c.id),
          pathways: [...new Set(m.careers.flatMap((c) => c.pathways))],
        });
      }
      if (!ok || PATHWAYS.some((p) => !covered.has(p))) continue;
      missions.sort((a, b) => a.station - b.station);
      return { code, level, missions };
    }
    throw new Error('Could not build a mission set for ' + code);
  }

  return { generate, careers: byId, pathways: PATHWAYS };
}

// Compares a response with a mission's answer. Responses use the same shapes
// as answers: a string (keypad), an id array (order, swipe), a sorted id
// array (switches) or an id -> id map (sort, route, cables).
export function checkAnswer(m, r) {
  if (r == null) return false;
  if (m.kind === 'keypad') return String(r) === m.answer;
  if (m.kind === 'order' || m.kind === 'swipe')
    return Array.isArray(r) && r.length === m.answer.length && r.every((v, i) => v === m.answer[i]);
  if (m.kind === 'switches') {
    const s = [...r].sort();
    return s.length === m.answer.length && s.every((v, i) => v === m.answer[i]);
  }
  const keys = Object.keys(m.answer);
  return keys.length === Object.keys(r).length && keys.every((k) => r[k] === m.answer[k]);
}
