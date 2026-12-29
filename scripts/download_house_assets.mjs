import fs from 'node:fs/promises';
import path from 'node:path';

const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const ASSETS_DIR = 'C:\\Users\\kakin\\.gemini\\antigravity\\scratch\\mini-room-playground\\public\\assets';
const MAX_BIN_BYTES = 18 * 1024 * 1024;

const STREET_HDRI_CANDIDATES = ['evening_road_01', 'cobblestone_street_night', 'dresden_station_night'];

const TEX_TARGETS = {
  asphalt: ['asphalt_02', 'asphalt_04', 'asphalt_pit_lane'],
  roof_tiles: ['roof_slates_02', 'clay_roof_tiles_02', 'roof_07'],
  sidewalk: ['cobblestone_floor_08', 'pavement_02', 'brick_pavement_02'],
};

const MODELS = [
  'mantel_clock_01',
  'painted_wooden_bench',
  'desk_lamp_arm_01',
  'brass_vase_01',
  'ceramic_vase_02',
  'wooden_bowl_01',
  'vintage_radio_transceiver',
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

// 1. Street HDRI
{
  const out = path.join(ASSETS_DIR, 'hdris', 'street.hdr');
  let ok = false;
  for (const id of STREET_HDRI_CANDIDATES) {
    try {
      const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
      if (!res.ok) continue;
      const meta = await res.json();
      const url = meta.hdri?.['1k']?.hdr?.url;
      if (!url) continue;
      await downloadFile(url, out);
      const st = await fs.stat(out);
      console.log(`OK hdri street <- ${id} (${(st.size / 1024 / 1024).toFixed(2)} MB)`);
      ok = true;
      break;
    } catch (e) {
      console.warn(`WARN hdri ${id}:`, e.message);
    }
  }
  if (!ok) console.warn('FAIL hdri street');
}

// 2. Exterior PBR textures
for (const [folder, candidates] of Object.entries(TEX_TARGETS)) {
  let ok = false;
  for (const id of candidates) {
    try {
      const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
      if (!res.ok) continue;
      const meta = await res.json();
      const diffuse = meta.Diffuse?.['1k']?.jpg;
      const nor = meta.nor_gl?.['1k']?.jpg;
      const rough = meta.Rough?.['1k']?.jpg;
      if (!diffuse || !nor || !rough) continue;
      const outDir = path.join(ASSETS_DIR, 'textures', folder);
      await ensureDir(outDir);
      await Promise.all([
        downloadFile(diffuse.url, path.join(outDir, 'Diffuse.jpg')),
        downloadFile(nor.url, path.join(outDir, 'nor_gl.jpg')),
        downloadFile(rough.url, path.join(outDir, 'Rough.jpg')),
      ]);
      console.log(`OK tex ${folder} <- ${id}`);
      ok = true;
      break;
    } catch (e) {
      console.warn(`WARN tex ${folder} (${id}):`, e.message);
    }
  }
  if (!ok) console.warn(`FAIL tex ${folder}`);
}

// 3. Lightweight Poly Haven GLTF models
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

console.log('HOUSE ASSETS DONE');
