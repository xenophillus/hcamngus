// Builds src/content/career-bank.json from the committed Explorer snapshot
// (content/explorer-snapshot.json) and the hand curation (content/curation.mjs).
//
// Every fact in the bank keeps the exact Explorer wording it came from. The
// script exits with an error, and so stops `npm run build`, when a curated
// career was renamed or removed, a quoted sentence is no longer in the
// profile, or a figure can't be read.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { CAREERS, EDU_LEVELS, PATHWAY_EXCLUDE } from '../content/curation.mjs';

export const PATHWAYS = [
  'Therapeutic Services',
  'Diagnostic Services',
  'Health Informatics',
  'Support Services',
  'Biotechnology Research and Development',
];
const plain = (t) =>
  t
    .replace(/\*\*/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[(\d+)\]\([^)]*\)/g, '')
    .replace(/\s+/g, ' ');

// Words in a career's title that would give the answer away if a duty
// statement contained them (stems of distinctive words, and initialisms).
const GENERIC = new Set(
  'medical technician technologist specialist assistant health healthcare clinical services manager officer worker scientist'.split(
    ' ',
  ),
);
function titleClues(title) {
  const words = title.match(/[A-Za-z]+/g) || [];
  const stems = words
    .filter((w) => w.length >= 4 && !GENERIC.has(w.toLowerCase()))
    .map((w) => new RegExp('\\b' + w.slice(0, 5), 'i'));
  const long = words.filter((w) => w.length > 2);
  const initials = [...(title.match(/\(([A-Z]{2,})\)/g) || []).map((a) => a.slice(1, -1))];
  if (long.length >= 2)
    initials.push(
      long
        .map((w) => w[0])
        .join('')
        .toUpperCase(),
    );
  return [...stems, ...initials.filter((a) => a.length >= 2).map((a) => new RegExp('\\b' + a))];
}

export function buildBank(snap) {
  const errors = [];
  const fail = (id, msg) => errors.push(id + ': ' + msg);
  const careers = {};
  for (const [id, c] of Object.entries(snap.careers)) {
    if (!c.hasProfile) continue;
    const cur = CAREERS[id];
    const single = c.pathways.length === 1 && !PATHWAY_EXCLUDE.includes(id) ? c.pathways[0] : null;
    let pay = null;
    if (c.pay) {
      const m = c.pay.displayText.match(/\$([\d,]+)/);
      if (m)
        pay = {
          amount: +m[1].replace(/,/g, ''),
          display: c.pay.displayText,
          scope: c.pay.scopeText,
        };
    }
    const entry = {
      title: c.title,
      pathway: single,
      pathways: c.pathways,
      tier: cur ? cur.tier : 3,
      twin: cur?.twin ?? null,
      url: snap.source + '/#career-map/' + id,
      pay,
      growth: null,
      edu: null,
      duties: [],
    };
    for (const p of c.pathways) if (!PATHWAYS.includes(p)) fail(id, 'unknown pathway ' + p);
    if (cur) {
      const prof = snap.profiles[id];
      if (!prof) {
        fail(id, 'curated career has no Explorer profile');
        continue;
      }
      if (prof.title !== c.title)
        fail(id, 'profile title "' + prof.title + '" differs from map title "' + c.title + '"');
      if (!pay) fail(id, 'no U.S. annual median pay benchmark');
      if (cur.growth) {
        const text = plain(prof.outlook);
        // One sentence that projects growth (not a decline or a range) for 2025 to 2035.
        const sentence = text
          .split(/(?<=\.)\s+/)
          .find(
            (s) =>
              /projected/i.test(s) &&
              /\bgrow(th)?\b/i.test(s) &&
              !/decline/i.test(s) &&
              /2025 to 2035|2025–2035/.test(s) &&
              (s.match(/\d+%/g) || []).length === 1 &&
              !/\d+%[–-]\d+%/.test(s),
          );
        if (!sentence) fail(id, 'no single projected-growth sentence for 2025 to 2035');
        else
          entry.growth = {
            pct: +sentence.match(/(\d+)%/)[1],
            period: '2025–2035',
            quote: sentence.trim(),
          };
      }
      if (cur.edu) {
        if (!EDU_LEVELS[cur.edu]) fail(id, 'unknown education level ' + cur.edu);
        if (!c.preparation) fail(id, 'no Preparation text for education level');
        else entry.edu = { level: cur.edu, quote: c.preparation };
      }
      for (const label of cur.duties || []) {
        const line = prof.duties
          .split('\n')
          .map((l) => l.replace(/\*\*/g, ''))
          .find((l) => l.startsWith('- ' + label + ':'));
        if (!line) {
          fail(id, 'duty "' + label + '" not found');
          continue;
        }
        let text = line.slice(label.length + 3).trim();
        let shown = text.split('; ')[0].replace(/\.$/, '');
        if (shown.length > 150) shown = shown.slice(0, shown.lastIndexOf(', ', 150));
        if (!plain(prof.duties).includes(shown)) fail(id, 'duty text not verbatim: ' + shown);
        const giveaway = titleClues(c.title).find((re) => re.test(shown));
        if (giveaway) fail(id, 'duty "' + label + '" names the career (' + giveaway.source + ')');
        entry.duties.push({ label, text: shown, quote: text });
      }
    }
    careers[id] = entry;
  }
  for (const id of Object.keys(CAREERS))
    if (!careers[id]) fail(id, 'curated career missing from the Explorer map');
  return {
    errors,
    bank: {
      source: snap.source,
      snapshotFetchedAt: snap.fetchedAt,
      pathways: PATHWAYS,
      eduLevels: EDU_LEVELS,
      careers,
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snap = JSON.parse(
    await readFile(new URL('../content/explorer-snapshot.json', import.meta.url), 'utf8'),
  );
  const { errors, bank } = buildBank(snap);
  if (errors.length) {
    console.error('Career bank check failed:\n  ' + errors.join('\n  '));
    process.exit(1);
  }
  await mkdir(new URL('../src/content/', import.meta.url), { recursive: true });
  await writeFile(
    new URL('../src/content/career-bank.json', import.meta.url),
    JSON.stringify(bank, null, 1) + '\n',
  );
  const all = Object.values(bank.careers);
  const cur = all.filter((c) => c.tier < 3);
  console.log(
    'Career bank: ' +
      all.length +
      ' careers (' +
      cur.length +
      ' curated), ' +
      cur.filter((c) => c.growth).length +
      ' growth, ' +
      cur.filter((c) => c.edu).length +
      ' education, ' +
      cur.reduce((n, c) => n + c.duties.length, 0) +
      ' duty facts.',
  );
}
