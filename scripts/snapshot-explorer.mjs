// Downloads the Career Explorer's published data files and saves the parts
// the game uses to content/explorer-snapshot.json. Run it when the Explorer
// changes:  npm run content:snapshot
// The build never downloads anything; it reads the committed snapshot.
import { createHash } from 'node:crypto';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CAREERS } from '../content/curation.mjs';

export const EXPLORER = 'https://healthcare-career-explorer.vercel.app';
const DATA = EXPLORER + '/assets/data/';

async function fetchText(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' -> HTTP ' + r.status);
  return r.text();
}
const sha = (t) => createHash('sha256').update(t).digest('hex');

// The data files are ES modules. Import them from a temporary folder so their
// exports can be read without evaluating anything from the network in-process
// beyond these plain data modules.
async function importModule(dir, name, text) {
  const file = join(dir, name);
  await writeFile(file, text);
  return import(pathToFileURL(file).href);
}

export async function fetchExplorer() {
  const dir = join(tmpdir(), 'explorer-' + process.pid + '-' + Date.now());
  await mkdir(dir, { recursive: true });
  try {
    const files = {};
    for (const name of ['career-map.js', 'reviewed-profile-summaries.js', 'canonical-profile-catalog.js'])
      files[name] = await fetchText(DATA + name);
    const { careerMap } = await importModule(dir, 'career-map.js', files['career-map.js']);
    const { reviewedProfileSummaries } = await importModule(
      dir,
      'reviewed-profile-summaries.js',
      files['reviewed-profile-summaries.js'],
    );
    const { canonicalProfileCatalog } = await importModule(
      dir,
      'canonical-profile-catalog.js',
      files['canonical-profile-catalog.js'],
    );
    const profiles = {};
    for (const id of Object.keys(CAREERS)) {
      const item = canonicalProfileCatalog.profiles[id];
      if (!item) continue;
      const text = await fetchText(DATA + 'profiles/' + item.file);
      files['profiles/' + item.file] = text;
      profiles[id] = JSON.parse(text);
    }
    return {
      files,
      careerMap,
      reviewedProfileSummaries,
      canonicalProfileCatalog,
      profiles,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const SECTIONS = {
  duties: 'Duties and Responsibilities',
  outlook: 'Salary, Entry-Level Earnings, and Job Outlook',
};

export function toSnapshot(src) {
  const careers = {};
  for (const c of src.careerMap) {
    const summary = src.reviewedProfileSummaries[c.id];
    const pay = summary?.pay?.find(
      (p) => p.payType === 'annual median' && /^(US|United States)$/.test(p.geography),
    );
    careers[c.id] = {
      title: c.title,
      pathways: c.pathways,
      hasProfile: !!src.canonicalProfileCatalog.profiles[c.id],
      pay: pay ? { displayText: pay.displayText, scopeText: pay.scopeText } : null,
      preparation: summary?.education?.[0]?.displayText ?? null,
    };
  }
  const profiles = {};
  for (const [id, p] of Object.entries(src.profiles)) {
    const section = (h) => p.sections.find((s) => s.heading === h)?.text ?? '';
    profiles[id] = {
      title: p.title,
      pathways: p.pathways,
      duties: section(SECTIONS.duties),
      outlook: section(SECTIONS.outlook),
    };
  }
  return {
    source: EXPLORER,
    fetchedAt: new Date().toISOString(),
    files: Object.fromEntries(
      Object.entries(src.files).map(([k, v]) => [k, { sha256: sha(v), bytes: v.length }]),
    ),
    careers,
    profiles,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snap = toSnapshot(await fetchExplorer());
  await writeFile(
    new URL('../content/explorer-snapshot.json', import.meta.url),
    JSON.stringify(snap, null, 1) + '\n',
  );
  console.log(
    'Saved snapshot: ' +
      Object.keys(snap.careers).length +
      ' careers, ' +
      Object.keys(snap.profiles).length +
      ' profiles.',
  );
}
