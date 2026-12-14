// Downloads the upstream Among Us browser-game assets that Healthcare Crew
// builds on, verifies each file against its size and git blob SHA-1, and
// writes it to every destination listed in upstream-assets.json.
//
// Nothing downloaded here is committed (see .gitignore). Run automatically
// before `vite` and `vite build`; files already present and valid are skipped.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const manifest = JSON.parse(await fs.readFile(path.join(root, 'scripts/upstream-assets.json'), 'utf8'));
const base = `https://raw.githubusercontent.com/Infinity-DJ-Gaming/among-us-browser-game/${manifest.commit}/`;
const cacheDir = path.join(root, 'node_modules/.cache/upstream-assets');

const blobSha = (buf) => createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
const valid = (buf, f) => buf.length === f.size && blobSha(buf) === f.sha;

async function load(f) {
  const cached = path.join(cacheDir, f.file);
  try {
    const buf = await fs.readFile(cached);
    if (valid(buf, f)) return buf;
  } catch {}
  const res = await fetch(base + f.file);
  if (!res.ok) throw new Error(`${f.file}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!valid(buf, f)) throw new Error(`Integrity check failed: ${f.file}`);
  await fs.mkdir(cacheDir, { recursive: true });
  await fs.writeFile(cached, buf);
  return buf;
}

async function write(rel, data) {
  const out = path.join(root, rel);
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, data);
}

// The lab sabotage controllers are imported from /native-lab/ by the main
// game, so their relative asset URLs must become absolute.
const patches = {
  'absolute-lab-paths': (buf) =>
    buf
      .toString('utf8')
      .replace(/(['"])(assets-(?:lights-v4|polus-door)[^'"]+)\1/g, (_m, q, a) => q + '/native-lab/' + a + q),
};

const derivations = {
  // 5792x3168 Skeld map, split into four 2896x1584 textures.
  async 'skeld-tiles'(buf) {
    const meta = await sharp(buf).metadata();
    if (meta.width !== 5792 || meta.height !== 3168) throw new Error('Unexpected Skeld map dimensions');
    for (let i = 0; i < 4; i++) {
      const tile = await sharp(buf)
        .extract({ left: (i % 2) * 2896, top: Math.floor(i / 2) * 1584, width: 2896, height: 1584 })
        .png()
        .toBuffer();
      await write(`public/art/skeld-${i}.png`, tile);
    }
  },
  // 13-frame crewmate strip (idle + 12 walk frames); frame 0 is the idle pose.
  async 'crew-idle'(buf, f) {
    const meta = await sharp(buf).metadata();
    if (meta.width !== 1248 || meta.height !== 112) throw new Error(`Unexpected sprite size ${f.file}`);
    const idle = await sharp(buf).extract({ left: 0, top: 0, width: 96, height: 112 }).png().toBuffer();
    for (const dest of f.to) await write(dest.replace(/\.png$/, '-idle.png'), idle);
  },
};

const queue = [...manifest.files];
let count = 0;
async function worker() {
  for (let f; (f = queue.shift()); ) {
    let buf = await load(f);
    if (f.patch) buf = patches[f.patch](buf);
    for (const dest of f.to) await write(dest, buf);
    if (f.derive) await derivations[f.derive](buf, f);
    count++;
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`Upstream assets ready: ${count} files verified from ${manifest.commit.slice(0, 7)}`);
