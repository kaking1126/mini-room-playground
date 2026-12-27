import fs from 'node:fs/promises';
import path from 'node:path';

const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const PUBLIC_DIR = 'C:\\Users\\kakin\\.gemini\\antigravity\\scratch\\mini-room-playground\\public\\assets';

const MODELS = [
  // Shared / Japanese
  'tea_set_01',
  'wooden_lantern_01',
  'rock_moss_set_01',
  'potted_plant_02',
  'fern_02',
  'brass_pot_01',
  'ceramic_vase_01',
  // Chinese
  'chinese_tea_table',
  'chinese_armchair',
  'chinese_console_table',
  'antique_ceramic_vase_01',
  // European
  'ArmChair_01',
  'vintage_grandfather_clock_01',
  'lantern_chandelier_01',
  'wooden_bookshelf_worn',
  'brass_candleholders',
  'book_encyclopedia_set_01',
  'side_table_01',
  // American
  'mid_century_lounge_chair',
  'modern_coffee_table_01',
  'modern_wooden_cabinet',
  'stone_fire_pit',
  'Lantern_01',
];

const HDRIS = {
  morning: 'garden_nook',
  sunset: 'belfast_sunset',
  night: 'courtyard_night',
};

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function downloadFile(url, dest) {
  try {
    await fs.access(dest);
    return; // already downloaded
  } catch {}
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await ensureDir(path.dirname(dest));
  await fs.writeFile(dest, buf);
}

async function downloadModel(id) {
  const outDir = path.join(PUBLIC_DIR, 'models', id);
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

async function downloadHdri(label, id) {
  const metaRes = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
  if (!metaRes.ok) {
    console.warn(`SKIP hdri ${id}: HTTP ${metaRes.status}`);
    return false;
  }
  const meta = await metaRes.json();
  const hdrUrl = meta.hdri?.['1k']?.hdr?.url;
  if (!hdrUrl) {
    console.warn(`SKIP hdri ${id}: no 1k hdr`);
    return false;
  }
  const dest = path.join(PUBLIC_DIR, 'hdris', `${label}.hdr`);
  await downloadFile(hdrUrl, dest);
  console.log(`OK hdri ${label} (${id})`);
  return true;
}

await ensureDir(PUBLIC_DIR);

// Download HDRIs
for (const [label, id] of Object.entries(HDRIS)) {
  await downloadHdri(label, id);
}

// Download models in small batches of 4
for (let i = 0; i < MODELS.length; i += 4) {
  await Promise.all(MODELS.slice(i, i + 4).map((id) => downloadModel(id)));
}

console.log('ALL DONE');
