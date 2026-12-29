import fs from 'node:fs/promises';
import path from 'node:path';

const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const ASSETS_DIR = 'C:\\Users\\kakin\\.gemini\\antigravity\\scratch\\mini-room-playground\\public\\assets';
const MAX_BIN_BYTES = 8 * 1024 * 1024;

const SEASHORE_CANDIDATES = ['golden_bay', 'ansteys_beach_evening', 'ingwe_beach_sunny'];
const MODELS = [
  'GothicBed_01',
  'chinese_screen_panels',
  'drawer_cabinet',
  'potted_plant_01',
  'potted_plant_04',
  'fir_sapling',
];

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function downloadFile(url, dest) {
  try {
    await fs.access(dest);
    return;
  } catch {}
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await ensureDir(path.dirname(dest));
  await fs.writeFile(dest, buf);
}

// 1. Seashore HDRI
{
  const out = path.join(ASSETS_DIR, 'hdris', 'seashore.hdr');
  let ok = false;
  for (const id of SEASHORE_CANDIDATES) {
    try {
      const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
      if (!res.ok) continue;
      const meta = await res.json();
      const url = meta.hdri?.['1k']?.hdr?.url;
      if (!url) continue;
      await downloadFile(url, out);
      const st = await fs.stat(out);
      console.log(`OK hdri seashore <- ${id} (${(st.size / 1024 / 1024).toFixed(2)} MB)`);
      ok = true;
      break;
    } catch (e) {
      console.warn(`WARN hdri ${id}:`, e.message);
    }
  }
  if (!ok) console.warn('FAIL hdri seashore');
}

// 2. Lightweight 2nd-floor & greenery models (max 8 MB .bin)
for (const id of MODELS) {
  try {
    const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
    if (!res.ok) {
      console.warn(`SKIP model ${id}: HTTP ${res.status}`);
      continue;
    }
    const meta = await res.json();
    const gltfBlock = meta.gltf?.['1k']?.gltf;
    if (!gltfBlock) {
      console.warn(`SKIP model ${id}: no 1k gltf`);
      continue;
    }
    const includes = gltfBlock.include || {};
    const binEntry = Object.entries(includes).find(([k]) => k.endsWith('.bin'));
    if (binEntry && binEntry[1].size > MAX_BIN_BYTES) {
      console.warn(`SKIP model ${id}: .bin too large (${(binEntry[1].size / 1024 / 1024).toFixed(2)} MB)`);
      continue;
    }
    const outDir = path.join(ASSETS_DIR, 'models', id);
    await downloadFile(gltfBlock.url, path.join(outDir, `${id}.gltf`));
    await Promise.all(
      Object.entries(includes).map(([rel, info]) =>
        downloadFile(info.url, path.join(outDir, rel))
      )
    );
    const binSize = binEntry ? (await fs.stat(path.join(outDir, binEntry[0]))).size : 0;
    console.log(`OK model ${id} (${Object.keys(includes).length + 1} files, bin ${(binSize / 1024 / 1024).toFixed(2)} MB)`);
  } catch (e) {
    console.warn(`FAIL model ${id}:`, e.message);
  }
}

console.log('V2 ASSETS DONE');
