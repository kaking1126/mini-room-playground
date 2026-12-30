import * as THREE from 'three';
import { IS_MOBILE } from './assets';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const scale = IS_MOBILE && w >= 512 ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);
  return [canvas, ctx];
}

function finalize(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = IS_MOBILE ? 1 : 8;
  tex.needsUpdate = true;
  return tex;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

const proceduralTexCache = new Map<string, PBRTextureSet>();

/** Rich wood plank PBR material with paired color, bump & roughness maps (texture-cached) */
export function createWoodPBR(
  baseHex: string,
  planks = 6,
  repeatX = 2,
  repeatY = 2,
  roughnessBase = 0.56
): THREE.MeshStandardMaterial {
  const key = `wood:${baseHex}:${planks}:${repeatX}:${repeatY}:${roughnessBase}`;
  let cached = proceduralTexCache.get(key);
  if (!cached) {
    const w = 512;
    const h = 512;
    const [cCol, col] = makeCanvas(w, h);
    const [cBmp, bmp] = makeCanvas(w, h);
    const [cRgh, rgh] = makeCanvas(w, h);

    const base = new THREE.Color(baseHex);
    const plankH = h / planks;

    col.fillStyle = baseHex;
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#808080';
    bmp.fillRect(0, 0, w, h);
    const rVal = Math.round(roughnessBase * 255);
    rgh.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rgh.fillRect(0, 0, w, h);

    for (let i = 0; i < planks; i++) {
      const y0 = i * plankH;
      const tone = (hash2(i, 3) - 0.5) * 0.09;
      const pCol = base.clone().offsetHSL(0, (hash2(i, 7) - 0.5) * 0.06, tone);
      col.fillStyle = `#${pCol.getHexString()}`;
      col.fillRect(0, y0, w, plankH);

      // Organic grain fibers
      for (let g = 0; g < 26; g++) {
        const gy = y0 + (g / 26) * plankH;
        const dark = g % 3 === 0;
        col.strokeStyle = dark ? 'rgba(28,14,5,0.16)' : 'rgba(255,235,205,0.08)';
        bmp.strokeStyle = dark ? 'rgba(65,65,65,0.5)' : 'rgba(180,180,180,0.4)';
        rgh.strokeStyle = dark ? 'rgba(210,210,210,0.35)' : 'rgba(120,120,120,0.3)';
        col.lineWidth = 1.4;
        bmp.lineWidth = 1.5;
        rgh.lineWidth = 1.5;
        col.beginPath();
        bmp.beginPath();
        rgh.beginPath();
        const freq = 0.015 + hash2(i, g) * 0.012;
        const phase = hash2(g, i) * 10;
        for (let x = 0; x <= w; x += 24) {
          const dy = Math.sin(x * freq + phase) * 3.2;
          if (x === 0) {
            col.moveTo(x, gy + dy);
            bmp.moveTo(x, gy + dy);
            rgh.moveTo(x, gy + dy);
          } else {
            col.lineTo(x, gy + dy);
            bmp.lineTo(x, gy + dy);
            rgh.lineTo(x, gy + dy);
          }
        }
        col.stroke();
        bmp.stroke();
        rgh.stroke();
      }

      // Subtle knot
      if (hash2(i, 19) > 0.45) {
        const kx = 80 + hash2(i, 23) * 360;
        const ky = y0 + plankH * (0.3 + hash2(i, 29) * 0.4);
        col.fillStyle = 'rgba(35,18,8,0.28)';
        col.beginPath();
        col.ellipse(kx, ky, 14, 6, 0.1, 0, Math.PI * 2);
        col.fill();
        bmp.fillStyle = 'rgba(40,40,40,0.6)';
        bmp.beginPath();
        bmp.ellipse(kx, ky, 14, 6, 0.1, 0, Math.PI * 2);
        bmp.fill();
      }

      // Deep bevel seam
      col.fillStyle = 'rgba(18,9,4,0.52)';
      col.fillRect(0, y0, w, 3.2);
      bmp.fillStyle = '#181818';
      bmp.fillRect(0, y0, w, 4);
      rgh.fillStyle = '#f0f0f0';
      rgh.fillRect(0, y0, w, 4);

      // Cross joint
      const jx = Math.floor(60 + hash2(i, 11) * 390);
      col.fillRect(jx, y0, 3, plankH);
      bmp.fillRect(jx, y0, 3, plankH);
    }

    cached = {
      map: finalize(cCol, repeatX, repeatY, true),
      bumpMap: finalize(cBmp, repeatX, repeatY, false),
      roughnessMap: IS_MOBILE ? undefined : finalize(cRgh, repeatX, repeatY, false),
    };
    proceduralTexCache.set(key, cached);
  }

  return new THREE.MeshStandardMaterial({
    map: cached.map,
    bumpMap: cached.bumpMap,
    bumpScale: 0.032,
    roughnessMap: cached.roughnessMap,
    roughness: IS_MOBILE ? roughnessBase : 1.0,
    metalness: 0.02,
  });
}

/** Realistic aged brick masonry with recessed mortar bump (texture-cached) */
export function createBrickPBR(baseHex = '#964935', repeatX = 1.5, repeatY = 1.5): THREE.MeshStandardMaterial {
  const key = `brick:${baseHex}:${repeatX}:${repeatY}`;
  let cached = proceduralTexCache.get(key);
  if (!cached) {
    const w = 512;
    const h = 512;
    const [cCol, col] = makeCanvas(w, h);
    const [cBmp, bmp] = makeCanvas(w, h);

    col.fillStyle = '#beb3a3';
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#242424';
    bmp.fillRect(0, 0, w, h);

    const rows = 10;
    const cols = 4;
    const bh = h / rows;
    const bw = w / cols;
    const base = new THREE.Color(baseHex);

    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 0 ? 0 : bw / 2;
      for (let c = -1; c <= cols; c++) {
        const shade = hash2(c + 10, r + 5);
        const bCol = base.clone().offsetHSL(
          (shade - 0.5) * 0.025,
          (hash2(r, c + 3) - 0.5) * 0.14,
          (shade - 0.5) * 0.18
        );
        const x = c * bw + off + 4;
        const y = r * bh + 4;
        col.fillStyle = `#${bCol.getHexString()}`;
        col.fillRect(x, y, bw - 8, bh - 8);

        const bv = Math.floor(155 + shade * 65);
        bmp.fillStyle = `rgb(${bv},${bv},${bv})`;
        bmp.fillRect(x, y, bw - 8, bh - 8);

        // Pitted speckle texture on brick
        for (let s = 0; s < 18; s++) {
          const sx = x + hash2(s, r * 11 + c) * (bw - 12);
          const sy = y + hash2(c * 7 + s, r) * (bh - 12);
          col.fillStyle = s % 2 === 0 ? 'rgba(20,10,6,0.18)' : 'rgba(240,210,180,0.1)';
          col.fillRect(sx, sy, 3 + hash2(s, c) * 4, 2.5);
          bmp.fillStyle = s % 2 === 0 ? 'rgba(70,70,70,0.6)' : 'rgba(220,220,220,0.4)';
          bmp.fillRect(sx, sy, 3, 2);
        }
      }
    }

    cached = {
      map: finalize(cCol, repeatX, repeatY, true),
      bumpMap: finalize(cBmp, repeatX, repeatY, false),
    };
    proceduralTexCache.set(key, cached);
  }

  return new THREE.MeshStandardMaterial({
    map: cached.map,
    bumpMap: cached.bumpMap,
    bumpScale: 0.065,
    roughness: 0.9,
    metalness: 0.02,
  });
}

/** Natural carved fieldstone / limestone PBR with subtle veins & bump (texture-cached) */
export function createStonePBR(baseHex = '#cdc5b8', repeatX = 1.5, repeatY = 1.5): THREE.MeshStandardMaterial {
  const key = `stone:${baseHex}:${repeatX}:${repeatY}`;
  let cached = proceduralTexCache.get(key);
  if (!cached) {
    const [cCol, col] = makeCanvas(512, 512);
    const [cBmp, bmp] = makeCanvas(512, 512);
    col.fillStyle = baseHex;
    col.fillRect(0, 0, 512, 512);
    bmp.fillStyle = '#909090';
    bmp.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 650; i++) {
      const x = hash2(i, 1) * 512;
      const y = hash2(i, 2) * 512;
      const rad = 4 + hash2(i, 3) * 28;
      const dark = hash2(i, 4) > 0.5;
      col.fillStyle = dark ? 'rgba(65,58,50,0.06)' : 'rgba(255,250,240,0.07)';
      col.beginPath();
      col.arc(x, y, rad, 0, Math.PI * 2);
      col.fill();
      bmp.fillStyle = dark ? 'rgba(85,85,85,0.22)' : 'rgba(215,215,215,0.2)';
      bmp.beginPath();
      bmp.arc(x, y, rad * 0.85, 0, Math.PI * 2);
      bmp.fill();
    }

    // Flagstone seams
    const rows = 4;
    col.strokeStyle = 'rgba(45,42,38,0.28)';
    bmp.strokeStyle = '#252525';
    col.lineWidth = 4;
    bmp.lineWidth = 6;
    for (let r = 0; r <= rows; r++) {
      const y = (r / rows) * 512;
      col.beginPath();
      col.moveTo(0, y);
      col.lineTo(512, y);
      col.stroke();
      bmp.beginPath();
      bmp.moveTo(0, y);
      bmp.lineTo(512, y);
      bmp.stroke();
    }

    cached = {
      map: finalize(cCol, repeatX, repeatY, true),
      bumpMap: finalize(cBmp, repeatX, repeatY, false),
    };
    proceduralTexCache.set(key, cached);
  }

  return new THREE.MeshStandardMaterial({
    map: cached.map,
    bumpMap: cached.bumpMap,
    bumpScale: 0.045,
    roughness: 0.84,
    metalness: 0.03,
  });
}

/** Realistic fine-woven tatami rush mat PBR (texture-cached) */
export function createTatamiPBR(baseHex = '#c5bb85'): THREE.MeshStandardMaterial {
  const key = `tatami:${baseHex}`;
  let cached = proceduralTexCache.get(key);
  if (!cached) {
    const [cCol, col] = makeCanvas(512, 512);
    const [cBmp, bmp] = makeCanvas(512, 512);
    col.fillStyle = baseHex;
    col.fillRect(0, 0, 512, 512);
    bmp.fillStyle = '#808080';
    bmp.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 3) {
      col.fillStyle = y % 6 === 0 ? 'rgba(80,72,38,0.16)' : 'rgba(255,248,210,0.09)';
      col.fillRect(0, y, 512, 1.5);
      bmp.fillStyle = y % 6 === 0 ? '#606060' : '#a8a8a8';
      bmp.fillRect(0, y, 512, 1.5);
    }

    // Brocade borders (heri)
    col.strokeStyle = '#33402e';
    col.lineWidth = 14;
    col.strokeRect(7, 7, 498, 498);
    col.beginPath();
    col.moveTo(256, 0);
    col.lineTo(256, 512);
    col.moveTo(0, 172);
    col.lineTo(256, 172);
    col.moveTo(256, 340);
    col.lineTo(512, 340);
    col.stroke();

    cached = {
      map: finalize(cCol, 1, 1, true),
      bumpMap: finalize(cBmp, 1, 1, false),
    };
    proceduralTexCache.set(key, cached);
  }

  return new THREE.MeshStandardMaterial({
    map: cached.map,
    bumpMap: cached.bumpMap,
    bumpScale: 0.02,
    roughness: 0.88,
  });
}

/** Soft woven plaster / stucco wall PBR (texture-cached) */
export function createPlasterPBR(baseHex: string): THREE.MeshStandardMaterial {
  const key = `plaster:${baseHex}`;
  let cached = proceduralTexCache.get(key);
  if (!cached) {
    const [cCol, col] = makeCanvas(512, 512);
    const [cBmp, bmp] = makeCanvas(512, 512);
    col.fillStyle = baseHex;
    col.fillRect(0, 0, 512, 512);
    bmp.fillStyle = '#808080';
    bmp.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 420; i++) {
      const x = hash2(i, 9) * 512;
      const y = hash2(i, 13) * 512;
      const rad = 10 + hash2(i, 17) * 34;
      col.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.035)' : 'rgba(40,32,24,0.035)';
      col.beginPath();
      col.arc(x, y, rad, 0, Math.PI * 2);
      col.fill();
      bmp.fillStyle = i % 2 === 0 ? 'rgba(155,155,155,0.12)' : 'rgba(105,105,105,0.12)';
      bmp.beginPath();
      bmp.arc(x, y, rad * 0.8, 0, Math.PI * 2);
      bmp.fill();
    }

    cached = {
      map: finalize(cCol, 2, 2, true),
      bumpMap: finalize(cBmp, 2, 2, false),
    };
    proceduralTexCache.set(key, cached);
  }

  return new THREE.MeshStandardMaterial({
    map: cached.map,
    bumpMap: cached.bumpMap,
    bumpScale: 0.014,
    roughness: 0.92,
    metalness: 0.0,
  });
}

/** Charred bark / split firewood PBR (texture-cached) */
export function createBarkPBR(): THREE.MeshStandardMaterial {
  const key = 'bark:default';
  let cached = proceduralTexCache.get(key);
  if (!cached) {
    const [cCol, col] = makeCanvas(256, 256);
    const [cBmp, bmp] = makeCanvas(256, 256);
    col.fillStyle = '#332219';
    col.fillRect(0, 0, 256, 256);
    bmp.fillStyle = '#555555';
    bmp.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x += 6) {
      const d = hash2(x, 3);
      col.fillStyle = d > 0.5 ? '#241610' : '#4a3223';
      col.fillRect(x, 0, 4 + d * 3, 256);
      bmp.fillStyle = d > 0.5 ? '#202020' : '#cccccc';
      bmp.fillRect(x, 0, 4, 256);
    }

    cached = {
      map: finalize(cCol, 1, 1, true),
      bumpMap: finalize(cBmp, 1, 1, false),
    };
    proceduralTexCache.set(key, cached);
  }

  return new THREE.MeshStandardMaterial({
    map: cached.map,
    bumpMap: cached.bumpMap,
    bumpScale: 0.08,
    roughness: 0.96,
  });
}
