import fs from 'node:fs/promises';
import path from 'node:path';

const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const TEX_DIR = 'C:\\Users\\kakin\\.gemini\\antigravity\\scratch\\mini-room-playground\\public\\assets\\textures';

const WANTED = [
  'wood_floor_deck',
  'herringbone_parquet',
  'red_brick_03',
  'concrete_floor_worn_001',
  'clay_plaster',
];

async function downloadTex(id) {
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
  if (!res.ok) return console.warn('SKIP', id);
  const meta = await res.json();
  const out = path.join(TEX_DIR, id);
  await fs.mkdir(out, { recursive: true });

  for (const channel of ['Diffuse', 'nor_gl', 'Rough']) {
    const entry = meta[channel]?.['1k']?.jpg || meta[channel]?.['1k']?.png;
    if (!entry) continue;
    const ext = entry.url.endsWith('.png') ? 'png' : 'jpg';
    const dest = path.join(out, `${channel}.${ext}`);
    const b = Buffer.from(await (await fetch(entry.url, { headers })).arrayBuffer());
    await fs.writeFile(dest, b);
  }
  console.log('OK tex', id);
}

await Promise.all(WANTED.map(downloadTex));
console.log('TEX DONE');
