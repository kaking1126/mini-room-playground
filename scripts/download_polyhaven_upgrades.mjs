import fs from 'node:fs/promises';
import path from 'node:path';

const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const PUBLIC_DIR = 'C:\\Users\\kakin\\.gemini\\antigravity\\scratch\\mini-room-playground\\public\\assets\\models';

const UPGRADE_MODELS = [
  // Japanese / Onsen upgrades
  'wooden_bucket_01',
  'rock_moss_set_02',
  'tree_small_02',
  // Chinese upgrades
  'chinese_stool',
  'chinese_cabinet',
  // European upgrades
  'outdoor_table_chair_set_01',
  'street_lamp_01',
  'shrub_01',
  'vintage_oil_lamp',
  'planter_box_01',
  // American upgrades
  'fir_sapling_medium',
  'Rockingchair_01',
  'wine_barrel_01',
  'sofa_03',
  'modern_ceiling_lamp_01',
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

async function downloadModel(id) {
  const outDir = path.join(PUBLIC_DIR, id);
  const metaRes = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
  if (!metaRes.ok) {
    console.warn(`SKIP model ${id}: HTTP ${metaRes.status}`);
    return false;
  }
  const meta = await metaRes.json();
  const gltfBlock = meta.gltf?.['1k']?.gltf;
  if (!gltfBlock) {
    console.warn(`SKIP model ${id}: no 1k gltf`);
    return false;
  }

  const mainDest = path.join(outDir, `${id}.gltf`);
  await downloadFile(gltfBlock.url, mainDest);

  const includes = gltfBlock.include || {};
  await Promise.all(
    Object.entries(includes).map(([relPath, info]) =>
      downloadFile(info.url, path.join(outDir, relPath))
    )
  );
  console.log(`OK model ${id} (${Object.keys(includes).length + 1} files)`);
  return true;
}

for (let i = 0; i < UPGRADE_MODELS.length; i += 4) {
  await Promise.all(UPGRADE_MODELS.slice(i, i + 4).map((id) => downloadModel(id)));
}

console.log('UPGRADE DOWNLOADS DONE');
