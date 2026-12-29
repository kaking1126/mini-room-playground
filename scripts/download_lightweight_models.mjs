import fs from 'node:fs/promises';
import path from 'node:path';

const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const ASSETS_DIR = 'C:\\Users\\kakin\\.gemini\\antigravity\\scratch\\mini-room-playground\\public\\assets';
const MAX_BIN_BYTES = 450 * 1024;
const MAX_VEC3 = 25000;

const CANDIDATES = [
  'decorative_book_set_01',
  'planter_pot_clay',
  'wooden_stool_01',
  'brass_vase_02',
  'ceramic_vase_03',
  'ceramic_vase_04',
  'wooden_bowl_02',
  'wooden_candlestick',
  'cassette_player',
  'alarm_clock_01',
  'wall_clock',
  'vintage_camera_01',
  'book_open_01',
  'tea_pot_01',
  'ceramic_pot_01',
  'potted_plant_03',
  'shrub_02',
  'shrub_03',
  'shrub_04',
  'calathea_orbifolia_01',
  'anthurium_botany_01',
  'pachira_aquatica_01',
  'monstera_deliciosa_01',
  'fern_01',
  'small_table_01',
  'wooden_crate_01',
  'brass_goblet',
  'wooden_cup',
  'wine_bottle_01',
  'boombox',
  'retro_radio',
  'portable_radio',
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

function countVec3(gltfJson) {
  let vec3 = 0;
  let tris = 0;
  for (const m of gltfJson.meshes || []) {
    for (const pr of m.primitives || []) {
      const acc = gltfJson.accessors?.[pr.attributes?.POSITION];
      if (acc) vec3 += acc.count || 0;
      const idx = pr.indices != null ? gltfJson.accessors?.[pr.indices] : null;
      if (idx) tris += Math.round((idx.count || 0) / 3);
    }
  }
  return { vec3, tris };
}

// Fetch the catalog once to filter to real model IDs
const catRes = await fetch('https://api.polyhaven.com/assets?t=models', { headers });
const catalog = await catRes.json();
const existing = new Set(Object.keys(catalog));

const validCandidates = CANDIDATES.filter((id) => existing.has(id));
console.log(`Matched ${validCandidates.length}/${CANDIDATES.length} candidates in Poly Haven catalog.`);

const accepted = [];
for (const id of validCandidates) {
  try {
    const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
    if (!res.ok) continue;
    const meta = await res.json();
    const gltfBlock = meta.gltf?.['1k']?.gltf;
    if (!gltfBlock) {
      console.log(`SKIP ${id}: no 1k gltf`);
      continue;
    }
    const includes = gltfBlock.include || {};
    const binEntry = Object.entries(includes).find(([k]) => k.endsWith('.bin'));
    const binSize = binEntry ? binEntry[1].size : 0;
    if (binSize > MAX_BIN_BYTES) {
      console.log(`SKIP ${id}: .bin ${(binSize / 1024).toFixed(1)} KB > 450 KB`);
      continue;
    }

    // Fetch glTF JSON to verify VEC3 count before downloading textures/bin
    const gltfRes = await fetch(gltfBlock.url, { headers });
    if (!gltfRes.ok) continue;
    const gltfText = await gltfRes.text();
    const gltfJson = JSON.parse(gltfText);
    const { vec3, tris } = countVec3(gltfJson);
    if (vec3 > MAX_VEC3) {
      console.log(`SKIP ${id}: vec3 ${vec3} > ${MAX_VEC3}`);
      continue;
    }

    const outDir = path.join(ASSETS_DIR, 'models', id);
    await ensureDir(outDir);
    await fs.writeFile(path.join(outDir, `${id}.gltf`), gltfText);
    await Promise.all(
      Object.entries(includes).map(([rel, info]) =>
        downloadFile(info.url, path.join(outDir, rel))
      )
    );
    accepted.push({ id, vec3, tris, binKB: Number((binSize / 1024).toFixed(1)) });
    console.log(`OK ${id} | vec3=${vec3} | tris=${tris} | binKB=${(binSize / 1024).toFixed(1)}`);
  } catch (e) {
    console.warn(`WARN ${id}: ${e.message}`);
  }
}

console.log('\nDOWNLOADED LIGHTWEIGHT MODELS:');
console.table(accepted);
