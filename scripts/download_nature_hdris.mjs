import fs from 'node:fs/promises';
import path from 'node:path';

const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const HDRI_DIR = 'C:\\Users\\kakin\\.gemini\\antigravity\\scratch\\mini-room-playground\\public\\assets\\hdris';

const NATURE_HDRIS = {
  forest: ['forest_slope', 'autumn_forest_04', 'pine_attic'],
  mountain: ['kloppenheim_06_puresky', 'kloppenheim_02', 'belfast_sunset_puresky'],
  lake: ['cedar_bridge_sunset_1', 'symmetrical_garden_02', 'chinese_garden'],
};

await fs.mkdir(HDRI_DIR, { recursive: true });

for (const [label, candidates] of Object.entries(NATURE_HDRIS)) {
  let ok = false;
  for (const id of candidates) {
    try {
      const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers });
      if (!res.ok) continue;
      const meta = await res.json();
      const url = meta.hdri?.['1k']?.hdr?.url;
      if (!url) continue;
      const buf = Buffer.from(await (await fetch(url, { headers })).arrayBuffer());
      await fs.writeFile(path.join(HDRI_DIR, `${label}.hdr`), buf);
      console.log(`OK hdri ${label} <- ${id} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
      ok = true;
      break;
    } catch (e) {
      console.warn(`FAIL ${id}:`, e.message);
    }
  }
  if (!ok) console.warn(`Could not download ${label}`);
}
