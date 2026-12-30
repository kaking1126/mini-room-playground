import * as THREE from 'three';
import type { HousingStyle } from '../types';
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

function finalizeTexture(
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
  tex.anisotropy = IS_MOBILE ? 1 : 4;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodPlankTexture(baseHex = '#9e6b43', planks = 6): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = (Math.random() - 0.5) * 26;
    ctx.fillStyle = shade > 0 ? `rgba(255,240,220,${shade / 255})` : `rgba(30,15,5,${-shade / 255})`;
    ctx.fillRect(0, i * plankH, 512, plankH);

    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(40,20,8,0.12)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 12; g++) {
      const y = i * plankH + (g + 0.5) * (plankH / 12);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 64) {
        ctx.lineTo(x, y + Math.sin(x * 0.02 + i * 2 + g) * 2.5);
      }
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(20,10,4,0.38)';
    ctx.fillRect(0, i * plankH, 512, 3);
    const jointX = ((i * 173 + 90) % 440) + 36;
    ctx.fillRect(jointX, i * plankH, 3, plankH);
  }
  return finalizeTexture(canvas, 2, 2);
}

export function createTatamiTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c8be8b';
  ctx.fillRect(0, 0, 512, 512);

  // Fine woven rush lines
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(90,82,42,0.12)' : 'rgba(255,248,210,0.08)';
    ctx.fillRect(0, y, 512, 1.5);
  }

  // Classic 4.5 mat grid borders
  const border = '#3c4a35';
  ctx.strokeStyle = border;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 500);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 170);
  ctx.lineTo(256, 170);
  ctx.moveTo(256, 340);
  ctx.lineTo(512, 340);
  ctx.stroke();

  return finalizeTexture(canvas, 1, 1);
}

export function createBrickTexture(baseHex = '#9c4e38'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#cfc5b8';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const cols = 4;
  const bh = 512 / rows;
  const bw = 512 / cols;
  const base = new THREE.Color(baseHex);

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c++) {
      const col = base.clone().offsetHSL(
        (Math.random() - 0.5) * 0.02,
        (Math.random() - 0.5) * 0.08,
        (Math.random() - 0.5) * 0.1
      );
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(c * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }
  return finalizeTexture(canvas, 1, 1);
}

export function createRugTexture(
  primaryHex: string,
  accentHex: string,
  pattern: 'geometric' | 'floral' | 'stripe' | 'oriental'
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 512, 512);

  if (pattern === 'geometric') {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.lineWidth = 4;
    ctx.strokeRect(46, 46, 420, 420);
    ctx.fillStyle = 'rgba(255,245,225,0.22)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const cx = 256;
      const cy = 128 + i * 128;
      ctx.moveTo(cx, cy - 42);
      ctx.lineTo(cx + 68, cy);
      ctx.lineTo(cx, cy + 42);
      ctx.lineTo(cx - 68, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'oriental') {
    ctx.strokeStyle = '#e6c57f';
    ctx.lineWidth = 14;
    ctx.strokeRect(20, 20, 472, 472);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(48, 48, 416, 416);
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(256, 256, 98, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e6c57f';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#e6c57f';
    ctx.beginPath();
    ctx.arc(256, 256, 28, 0, Math.PI * 2);
    ctx.fill();
  } else if (pattern === 'floral') {
    ctx.strokeStyle = 'rgba(235,215,175,0.5)';
    ctx.lineWidth = 12;
    ctx.strokeRect(28, 28, 456, 456);
    for (let y = 96; y < 440; y += 84) {
      for (let x = 96; x < 440; x += 84) {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  } else {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? accentHex : 'rgba(255,245,230,0.22)';
      ctx.fillRect(0, i * 64 + 10, 512, 18);
    }
  }
  return finalizeTexture(canvas, 1, 1);
}

export function createScrollArtTexture(variant: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = variant === 1 ? '#f2e8d9' : variant === 2 ? '#e9dfca' : '#efe7d6';
  ctx.fillRect(0, 0, 256, 512);

  if (variant % 3 === 0) {
    // Minimal Mt. Fuji + Red Sun
    ctx.fillStyle = '#c94a38';
    ctx.beginPath();
    ctx.arc(178, 128, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#333b42';
    ctx.beginPath();
    ctx.moveTo(20, 410);
    ctx.lineTo(128, 200);
    ctx.lineTo(236, 410);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f6f2ea';
    ctx.beginPath();
    ctx.moveTo(96, 262);
    ctx.lineTo(128, 200);
    ctx.lineTo(160, 262);
    ctx.lineTo(142, 248);
    ctx.lineTo(128, 266);
    ctx.lineTo(114, 248);
    ctx.closePath();
    ctx.fill();
  } else if (variant % 3 === 1) {
    // Bamboo stalks
    ctx.strokeStyle = '#394f3d';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(76, 470);
    ctx.quadraticCurveTo(96, 280, 124, 90);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(160, 470);
    ctx.quadraticCurveTo(150, 310, 178, 160);
    ctx.stroke();
    ctx.fillStyle = '#3f5a44';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(122 + (i % 2) * 34, 150 + i * 44, 28, 7, -0.4 + (i % 2) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Enso ink circle
    ctx.strokeStyle = '#252528';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 250, 74, 0.25, Math.PI * 1.9);
    ctx.stroke();
    ctx.fillStyle = '#b9382c';
    ctx.fillRect(166, 360, 22, 22);
  }
  return finalizeTexture(canvas, 1, 1);
}

export function createInkScreenTexture(variant: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 320);
  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, variant % 2 === 0 ? '#ede3cf' : '#e0e6df');
  bg.addColorStop(1, variant % 2 === 0 ? '#d8c8ad' : '#c6d1c6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 320);

  // Layered misty mountains
  const layers = [
    { color: 'rgba(65,75,78,0.28)', amp: 58, base: 170 },
    { color: 'rgba(50,60,62,0.45)', amp: 48, base: 215 },
    { color: 'rgba(35,42,44,0.7)', amp: 32, base: 260 },
  ];
  layers.forEach((l, idx) => {
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.moveTo(0, 320);
    for (let x = 0; x <= 512; x += 24) {
      const y = l.base - Math.abs(Math.sin(x * 0.008 + idx * 1.7 + variant)) * l.amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(512, 320);
    ctx.closePath();
    ctx.fill();
  });

  // Red seal & gold cloud
  ctx.fillStyle = '#b9382c';
  ctx.beginPath();
  ctx.arc(variant % 3 === 1 ? 110 : 390, 82, 24, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, 1, 1);
}

export function createClockFaceTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f4ead5';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#9a7438';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#2d231a';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  numerals.forEach((n, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(n, 128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
  });

  return finalizeTexture(canvas, 1, 1);
}

export function createGlobeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#4e7987';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#c8b482';
  // Stylized vintage continents
  ctx.beginPath();
  ctx.ellipse(110, 95, 52, 34, 0.2, 0, Math.PI * 2);
  ctx.ellipse(145, 168, 28, 42, -0.1, 0, Math.PI * 2);
  ctx.ellipse(275, 92, 66, 36, 0.05, 0, Math.PI * 2);
  ctx.ellipse(285, 162, 38, 42, 0.1, 0, Math.PI * 2);
  ctx.ellipse(395, 108, 56, 32, -0.1, 0, Math.PI * 2);
  ctx.ellipse(425, 185, 28, 20, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(240,225,185,0.28)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 32; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  return finalizeTexture(canvas, 1, 1);
}

export function createTVChannelTexture(channel: number, elapsed: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 192);
  drawTVFrame(ctx, channel, elapsed);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function drawTVFrame(ctx: CanvasRenderingContext2D, channel: number, t: number): void {
  const c = channel % 3;
  if (c === 0) {
    // Cozy sunset beach loop
    const grad = ctx.createLinearGradient(0, 0, 0, 192);
    grad.addColorStop(0, '#3a2d66');
    grad.addColorStop(0.55, '#e88b5a');
    grad.addColorStop(1, '#26446b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = '#ffd27d';
    ctx.beginPath();
    ctx.arc(128, 102 + Math.sin(t * 0.8) * 6, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,160,0.6)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const w = 70 - i * 8 + Math.sin(t * 3 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(128 - w / 2, 134 + i * 9);
      ctx.lineTo(128 + w / 2, 134 + i * 9);
      ctx.stroke();
    }
  } else if (c === 1) {
    // Retro aquarium / jellyfish
    ctx.fillStyle = '#0f364d';
    ctx.fillRect(0, 0, 256, 192);
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 70 + t * (28 + i * 5)) % 280) - 20;
      const fy = 40 + i * 28 + Math.sin(t * 2 + i) * 10;
      ctx.fillStyle = i % 2 === 0 ? '#ff9457' : '#ffd86b';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - 12, fy);
      ctx.lineTo(fx - 22, fy - 7);
      ctx.lineTo(fx - 22, fy + 7);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Retro color bars + cozy static
    const colors = ['#e5e5e5', '#e5cf4b', '#4bc7d6', '#5ad66f', '#c95ad6', '#d64b4b', '#4b5fd6'];
    colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * (256 / 7), 0, 256 / 7 + 1, 150);
    });
    ctx.fillStyle = '#20242c';
    ctx.fillRect(0, 150, 256, 42);
    ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.sin(t * 10) * 0.25})`;
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CH 03 • LO-FI', 128, 176);
  }
}

export function createVinylLabelTexture(accentHex = '#c95e3a'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();

  for (let r = 52; r < 122; r += 5) {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(128, 128, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f5efe6';
  ctx.beginPath();
  ctx.arc(128, 128, 6, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, 1, 1);
}

/** Country-style cultural wall paintings for each housing style's 2nd floor */
export function createCulturalPaintingTexture(
  style: HousingStyle,
  variant = 0
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 340);

  if (style === 'japan') {
    if (variant % 2 === 0) {
      // Ukiyo-e Mt. Fuji + cherry blossoms
      const sky = ctx.createLinearGradient(0, 0, 0, 340);
      sky.addColorStop(0, '#e8ddc4');
      sky.addColorStop(1, '#d8c5a0');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 340);
      // Distant Mt. Fuji
      ctx.fillStyle = '#334e68';
      ctx.beginPath();
      ctx.moveTo(220, 260);
      ctx.lineTo(318, 148);
      ctx.lineTo(416, 260);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f7f4ec';
      ctx.beginPath();
      ctx.moveTo(292, 178);
      ctx.lineTo(318, 148);
      ctx.lineTo(344, 178);
      ctx.lineTo(328, 168);
      ctx.lineTo(318, 182);
      ctx.lineTo(306, 168);
      ctx.closePath();
      ctx.fill();
      // Deep Prussian blue curling wave
      ctx.fillStyle = '#183a61';
      ctx.beginPath();
      ctx.moveTo(0, 340);
      ctx.lineTo(0, 175);
      ctx.bezierCurveTo(60, 48, 210, 56, 250, 172);
      ctx.bezierCurveTo(192, 128, 130, 148, 142, 232);
      ctx.lineTo(512, 268);
      ctx.lineTo(512, 340);
      ctx.closePath();
      ctx.fill();
      // Cherry blossom branch accent
      ctx.strokeStyle = '#3d2820';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(512, 55);
      ctx.quadraticCurveTo(420, 88, 345, 72);
      ctx.stroke();
      ctx.fillStyle = '#f4b0c2';
      [[352, 70], [385, 80], [420, 76], [455, 62], [488, 56]].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
      });
      // Foam crest highlights
      ctx.fillStyle = '#f4efe6';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(92 + i * 24, 96 + Math.sin(i) * 16, 12 - i * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Red Fuji & soaring sun
      ctx.fillStyle = '#efe2c6';
      ctx.fillRect(0, 0, 512, 340);
      ctx.fillStyle = '#c84a32';
      ctx.beginPath();
      ctx.moveTo(60, 310);
      ctx.lineTo(256, 78);
      ctx.lineTo(452, 310);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f7f2e8';
      ctx.beginPath();
      ctx.moveTo(212, 130);
      ctx.lineTo(256, 78);
      ctx.lineTo(300, 130);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b9382c';
      ctx.beginPath();
      ctx.arc(412, 76, 28, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'china') {
    if (variant % 2 === 0) {
      // Shanshui Ink-Wash Misty Peaks
      const bg = ctx.createLinearGradient(0, 0, 0, 340);
      bg.addColorStop(0, '#efe6d5');
      bg.addColorStop(1, '#d9cbb2');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 340);
      [
        { col: 'rgba(55,62,64,0.26)', base: 195, amp: 76 },
        { col: 'rgba(42,48,50,0.48)', base: 242, amp: 60 },
        { col: 'rgba(28,32,34,0.78)', base: 288, amp: 38 },
      ].forEach((layer, idx) => {
        ctx.fillStyle = layer.col;
        ctx.beginPath();
        ctx.moveTo(0, 340);
        for (let x = 0; x <= 512; x += 18) {
          ctx.lineTo(x, layer.base - Math.abs(Math.sin(x * 0.009 + idx * 1.9)) * layer.amp);
        }
        ctx.lineTo(512, 340);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = '#b83227';
      ctx.fillRect(422, 42, 34, 34);
    } else {
      // Blossoming Plum Branch & Red Sun
      ctx.fillStyle = '#ece2cf';
      ctx.fillRect(0, 0, 512, 340);
      ctx.fillStyle = '#d95342';
      ctx.beginPath();
      ctx.arc(365, 112, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3b2b24';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 290);
      ctx.quadraticCurveTo(180, 175, 420, 108);
      ctx.stroke();
      ctx.fillStyle = '#d96b7e';
      [[152, 208], [218, 172], [278, 148], [338, 128], [398, 116], [244, 212]].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 14, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (style === 'korea') {
    if (variant % 2 === 0) {
      // Minhwa tiger & magpie under pine tree
      ctx.fillStyle = '#dfd1b3';
      ctx.fillRect(0, 0, 512, 340);
      // Pine trunk & needles
      ctx.strokeStyle = '#4a3321';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(395, 340);
      ctx.quadraticCurveTo(360, 190, 410, 40);
      ctx.stroke();
      ctx.fillStyle = '#2d5738';
      [[350, 95, 76, 30], [425, 125, 68, 28], [295, 130, 58, 22]].forEach(([px, py, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, -0.1, 0, Math.PI * 2);
        ctx.fill();
      });
      // Stylized folk tiger
      ctx.fillStyle = '#d9913b';
      ctx.beginPath();
      ctx.ellipse(180, 240, 82, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(118, 192, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#241a12';
      ctx.lineWidth = 5;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(148 + i * 24, 200);
        ctx.lineTo(156 + i * 24, 248);
        ctx.stroke();
      }
      // Magpie perched on pine
      ctx.fillStyle = '#182438';
      ctx.beginPath();
      ctx.ellipse(305, 108, 18, 10, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2f4f8';
      ctx.beginPath();
      ctx.ellipse(308, 112, 8, 5, -0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Joseon white moon jar on deep indigo silk
      const bg = ctx.createLinearGradient(0, 0, 0, 340);
      bg.addColorStop(0, '#182848');
      bg.addColorStop(1, '#263c66');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 340);
      ctx.fillStyle = '#131d33';
      ctx.fillRect(0, 268, 512, 72);
      // Soft halo glow behind moon jar
      const halo = ctx.createRadialGradient(256, 178, 30, 256, 178, 140);
      halo.addColorStop(0, 'rgba(244, 240, 228, 0.25)');
      halo.addColorStop(1, 'rgba(244, 240, 228, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(256, 178, 140, 0, Math.PI * 2);
      ctx.fill();
      // White moon jar silhouette
      const jar = ctx.createRadialGradient(232, 152, 14, 256, 178, 92);
      jar.addColorStop(0, '#fcfaf4');
      jar.addColorStop(0.7, '#e8e2d3');
      jar.addColorStop(1, '#c8c0b0');
      ctx.fillStyle = jar;
      ctx.beginPath();
      ctx.ellipse(256, 180, 82, 92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(220, 82, 72, 18);
    }
  } else if (style === 'taiwan') {
    if (variant % 2 === 0) {
      // Jiufen glowing red lantern alley at night
      const sky = ctx.createLinearGradient(0, 0, 0, 340);
      sky.addColorStop(0, '#0d1528');
      sky.addColorStop(1, '#1e2c44');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 340);
      // Steep hillside rooftops
      ctx.fillStyle = '#241d1c';
      ctx.fillRect(0, 80, 128, 260);
      ctx.fillRect(384, 65, 128, 275);
      // Stone steps receding down the alley
      ctx.fillStyle = '#2c303a';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(140, 195 + i * 18, 232, 12);
      }
      // Strands of glowing red Jiufen lanterns
      const lanterns: Array<[number, number, number]> = [
        [156, 118, 18], [218, 102, 15], [278, 108, 16], [344, 122, 19],
        [176, 166, 14], [244, 156, 13], [312, 168, 15],
        [204, 212, 11], [272, 208, 11],
      ];
      lanterns.forEach(([lx, ly, r]) => {
        const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, r * 2.4);
        glow.addColorStop(0, 'rgba(255, 120, 60, 0.72)');
        glow.addColorStop(1, 'rgba(255, 60, 30, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, ly, r * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e83e2a';
        ctx.beginPath();
        ctx.ellipse(lx, ly, r * 0.85, r, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      // Alishan golden sea of clouds sunrise
      const sky = ctx.createLinearGradient(0, 0, 0, 240);
      sky.addColorStop(0, '#2a3860');
      sky.addColorStop(0.5, '#d97648');
      sky.addColorStop(1, '#f7cc79');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 240);
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(256, 152, 42, 0, Math.PI * 2);
      ctx.fill();
      // Layered mountain ridges above clouds
      ctx.fillStyle = '#3c4558';
      ctx.beginPath();
      ctx.moveTo(0, 260);
      ctx.lineTo(110, 152);
      ctx.lineTo(240, 210);
      ctx.lineTo(390, 140);
      ctx.lineTo(512, 205);
      ctx.lineTo(512, 340);
      ctx.lineTo(0, 340);
      ctx.closePath();
      ctx.fill();
      // Rolling sea of golden clouds
      ctx.fillStyle = 'rgba(255, 240, 214, 0.82)';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 74, 248 + Math.sin(i * 1.4) * 14, 62, 28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(244, 212, 168, 0.72)';
      ctx.fillRect(0, 258, 512, 82);
    }
  } else if (style === 'france') {
    if (variant % 2 === 0) {
      // Parisian Eiffel Tower golden night Seine
      const sky = ctx.createLinearGradient(0, 0, 0, 215);
      sky.addColorStop(0, '#0f1830');
      sky.addColorStop(1, '#2a3d66');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 215);
      const river = ctx.createLinearGradient(0, 215, 0, 340);
      river.addColorStop(0, '#1e304c');
      river.addColorStop(1, '#0d182b');
      ctx.fillStyle = river;
      ctx.fillRect(0, 215, 512, 125);
      // Warm glowing Eiffel Tower silhouette
      ctx.strokeStyle = '#ffcf70';
      ctx.lineWidth = 4;
      ctx.fillStyle = 'rgba(255, 207, 112, 0.25)';
      ctx.beginPath();
      ctx.moveTo(256, 42);
      ctx.quadraticCurveTo(246, 130, 198, 215);
      ctx.lineTo(314, 215);
      ctx.quadraticCurveTo(266, 130, 256, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Reflections on the Seine
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = 'rgba(255, 210, 118, 0.35)';
        ctx.fillRect(228 + i * 10, 224 + (i % 2) * 8, 5, 78 - i * 6);
      }
      // Moon
      ctx.fillStyle = '#f5e8c2';
      ctx.beginPath();
      ctx.arc(412, 68, 24, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Impressionist water lily pond
      const bg = ctx.createLinearGradient(0, 0, 0, 340);
      bg.addColorStop(0, '#2a4a5e');
      bg.addColorStop(0.5, '#3b6d6c');
      bg.addColorStop(1, '#264f4c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 340);
      // Pastel dappled strokes
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 190, 180, 0.28)' : 'rgba(90, 145, 165, 0.28)';
        ctx.fillRect((i * 73) % 480, (i * 41) % 300, 62, 10);
      }
      // Lily pads & blossoms
      [[112, 198, '#f0a6be'], [238, 232, '#f7e6a8'], [372, 186, '#e892b4'], [182, 126, '#f4d8e4']].forEach(([x, y, col]) => {
        ctx.fillStyle = '#497c52';
        ctx.beginPath();
        ctx.ellipse(x as number, y as number, 34, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col as string;
        ctx.beginPath();
        ctx.arc(x as number, (y as number) - 4, 11, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (style === 'england') {
    if (variant % 2 === 0) {
      // Big Ben foggy Thames moonlight
      const sky = ctx.createLinearGradient(0, 0, 0, 220);
      sky.addColorStop(0, '#182433');
      sky.addColorStop(1, '#4b5c6e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 220);
      ctx.fillStyle = '#203040';
      ctx.fillRect(0, 220, 512, 120);
      // Full moon in London mist
      ctx.fillStyle = '#edf1f5';
      ctx.beginPath();
      ctx.arc(135, 86, 30, 0, Math.PI * 2);
      ctx.fill();
      // Big Ben tower silhouette & glowing clock dial
      ctx.fillStyle = '#1b2026';
      ctx.fillRect(320, 72, 58, 152);
      ctx.beginPath();
      ctx.moveTo(316, 72);
      ctx.lineTo(349, 26);
      ctx.lineTo(382, 72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffdc8a';
      ctx.beginPath();
      ctx.arc(349, 108, 16, 0, Math.PI * 2);
      ctx.fill();
      // Westminster bridge & water shimmer
      ctx.fillStyle = '#161b21';
      ctx.fillRect(0, 206, 512, 22);
      ctx.fillStyle = 'rgba(255, 220, 138, 0.35)';
      ctx.fillRect(338, 232, 24, 92);
    } else {
      // Cotswolds rose cottage garden
      const sky = ctx.createLinearGradient(0, 0, 0, 190);
      sky.addColorStop(0, '#6a96ba');
      sky.addColorStop(1, '#c8dceb');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 190);
      ctx.fillStyle = '#4c7a48';
      ctx.fillRect(0, 190, 512, 150);
      // Honey-stone cottage & thatched roof
      ctx.fillStyle = '#d4bd8f';
      ctx.fillRect(148, 148, 216, 98);
      ctx.fillStyle = '#6c5a44';
      ctx.beginPath();
      ctx.moveTo(126, 150);
      ctx.lineTo(256, 86);
      ctx.lineTo(386, 150);
      ctx.closePath();
      ctx.fill();
      // Deep green door & rose bushes
      ctx.fillStyle = '#1f4232';
      ctx.fillRect(240, 186, 32, 60);
      ['#e05a70', '#f4b0c2', '#d94858', '#f2d492'].forEach((col, i) => {
        ctx.fillStyle = col;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.arc(124 + i * 86 + k * 14, 250 + (k % 2) * 16, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
  } else if (style === 'germany') {
    if (variant % 2 === 0) {
      // Neuschwanstein Alpine castle under stars
      const sky = ctx.createLinearGradient(0, 0, 0, 230);
      sky.addColorStop(0, '#101d36');
      sky.addColorStop(1, '#2b4a70');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 230);
      ctx.fillStyle = '#fff5cf';
      for (let i = 0; i < 30; i++) {
        ctx.beginPath();
        ctx.arc((i * 97) % 512, (i * 43) % 120, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Snow-capped Alps
      ctx.fillStyle = '#5a6e82';
      ctx.beginPath();
      ctx.moveTo(0, 340);
      ctx.lineTo(130, 128);
      ctx.lineTo(270, 224);
      ctx.lineTo(410, 112);
      ctx.lineTo(512, 210);
      ctx.lineTo(512, 340);
      ctx.closePath();
      ctx.fill();
      // White fairytale castle silhouette
      ctx.fillStyle = '#ebe6dc';
      ctx.fillRect(202, 168, 108, 68);
      ctx.fillRect(216, 118, 22, 56);
      ctx.fillRect(272, 128, 20, 44);
      ctx.fillStyle = '#2d4460';
      ctx.beginPath();
      ctx.moveTo(212, 118);
      ctx.lineTo(227, 82);
      ctx.lineTo(242, 118);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(268, 128);
      ctx.lineTo(282, 96);
      ctx.lineTo(296, 128);
      ctx.closePath();
      ctx.fill();
      // Dark pine forest foreground
      ctx.fillStyle = '#1b2e26';
      ctx.fillRect(0, 240, 512, 100);
    } else {
      // Black Forest Fachwerk village
      const sky = ctx.createLinearGradient(0, 0, 0, 200);
      sky.addColorStop(0, '#1e2c44');
      sky.addColorStop(1, '#4c6078');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 200);
      ctx.fillStyle = '#223828';
      ctx.fillRect(0, 200, 512, 140);
      // Two cozy half-timbered houses with warm windows
      [110, 290].forEach((hx) => {
        ctx.fillStyle = '#ede6d8';
        ctx.fillRect(hx, 158, 112, 96);
        ctx.fillStyle = '#52392c';
        ctx.beginPath();
        ctx.moveTo(hx - 14, 158);
        ctx.lineTo(hx + 56, 98);
        ctx.lineTo(hx + 126, 158);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3b281c';
        ctx.lineWidth = 4;
        ctx.strokeRect(hx, 158, 112, 96);
        ctx.beginPath();
        ctx.moveTo(hx, 206);
        ctx.lineTo(hx + 112, 206);
        ctx.moveTo(hx + 56, 158);
        ctx.lineTo(hx + 56, 254);
        ctx.stroke();
        ctx.fillStyle = '#ffcf70';
        ctx.fillRect(hx + 18, 174, 22, 20);
        ctx.fillRect(hx + 72, 174, 22, 20);
      });
    }
  } else {
    if (variant % 2 === 0) {
      // Vintage National Park Starry Mountain Poster
      const sky = ctx.createLinearGradient(0, 0, 0, 240);
      sky.addColorStop(0, '#14233c');
      sky.addColorStop(1, '#3b5b78');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 340);
      ctx.fillStyle = '#fff3c4';
      for (let i = 0; i < 36; i++) {
        ctx.beginPath();
        ctx.arc((i * 89) % 512, (i * 47) % 140, 2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#5f6f78';
      ctx.beginPath();
      ctx.moveTo(0, 340);
      ctx.lineTo(130, 142);
      ctx.lineTo(260, 245);
      ctx.lineTo(395, 128);
      ctx.lineTo(512, 240);
      ctx.lineTo(512, 340);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1d3228';
      for (let x = 24; x < 500; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 228 + (x % 3) * 14);
        ctx.lineTo(x - 22, 340);
        ctx.lineTo(x + 22, 340);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Rustic Cabin Sunset Horizon
      const sky = ctx.createLinearGradient(0, 0, 0, 340);
      sky.addColorStop(0, '#3a2d5c');
      sky.addColorStop(0.55, '#d97848');
      sky.addColorStop(1, '#f2b86b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 340);
      ctx.fillStyle = '#fff0c4';
      ctx.beginPath();
      ctx.arc(256, 178, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d221c';
      ctx.fillRect(0, 232, 512, 108);
    }
  }

  return finalizeTexture(canvas, 1, 1);
}


const flagTexCache = new Map<HousingStyle, THREE.CanvasTexture>();
const mailboxBadgeCache = new Map<HousingStyle, THREE.CanvasTexture>();
const exteriorSignCache = new Map<string, THREE.CanvasTexture>();

function finalizeClampTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = IS_MOBILE ? 1 : 4;
  tex.needsUpdate = true;
  return tex;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5,
  rotation = -Math.PI / 2
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotation + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

/** Cached 256×170 procedural country flag textures for all 8 houses */
export function createCountryFlagTexture(style: HousingStyle): THREE.CanvasTexture {
  const cached = flagTexCache.get(style);
  if (cached) return cached;

  const w = 256;
  const h = 170;
  const [canvas, ctx] = makeCanvas(w, h);

  switch (style) {
    case 'japan': {
      ctx.fillStyle = '#f8f6f0';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#bc002d';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 50, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'china': {
      ctx.fillStyle = '#de2910';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffde00';
      drawStar(ctx, 42, 42, 24, 9.5);
      const smalls: Array<[number, number, number]> = [
        [84, 18, -0.45],
        [102, 36, -0.15],
        [102, 60, 0.25],
        [84, 78, 0.55],
      ];
      for (const [sx, sy, rot] of smalls) {
        drawStar(ctx, sx, sy, 8.5, 3.4, 5, rot);
      }
      break;
    }
    case 'korea': {
      ctx.fillStyle = '#f8f6f0';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const r = 42;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.58);
      // Red top half
      ctx.fillStyle = '#cd2e3a';
      ctx.beginPath();
      ctx.arc(0, 0, r, Math.PI, 0, false);
      ctx.arc(r / 2, 0, r / 2, 0, Math.PI, false);
      ctx.arc(-r / 2, 0, r / 2, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      // Blue bottom half
      ctx.fillStyle = '#0047a0';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI, false);
      ctx.arc(-r / 2, 0, r / 2, Math.PI, 0, false);
      ctx.arc(r / 2, 0, r / 2, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4 black corner trigrams (Geon, Gam, Gon, Ri)
      const drawTrigram = (angle: number, bars: [boolean, boolean, boolean]) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.fillStyle = '#111111';
        bars.forEach((solid, idx) => {
          const y = 60 + idx * 10;
          if (solid) {
            ctx.fillRect(-20, y, 40, 6);
          } else {
            ctx.fillRect(-20, y, 17, 6);
            ctx.fillRect(3, y, 17, 6);
          }
        });
        ctx.restore();
      };
      drawTrigram(-Math.PI * 0.75, [true, true, true]);
      drawTrigram(Math.PI * 0.25, [false, false, false]);
      drawTrigram(-Math.PI * 0.25, [false, true, false]);
      drawTrigram(Math.PI * 0.75, [true, false, true]);
      break;
    }
    case 'taiwan': {
      ctx.fillStyle = '#fe0000';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#000095';
      ctx.fillRect(0, 0, w / 2, h / 2);
      ctx.fillStyle = '#ffffff';
      drawStar(ctx, w / 4, h / 4, 30, 14, 12, -Math.PI / 2);
      ctx.fillStyle = '#000095';
      ctx.beginPath();
      ctx.arc(w / 4, h / 4, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w / 4, h / 4, 12.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'france': {
      ctx.fillStyle = '#002654';
      ctx.fillRect(0, 0, w / 3 + 1, h);
      ctx.fillStyle = '#f8f6f0';
      ctx.fillRect(w / 3, 0, w / 3 + 1, h);
      ctx.fillStyle = '#ce1126';
      ctx.fillRect((w * 2) / 3, 0, w / 3 + 1, h);
      break;
    }
    case 'england': {
      // Crisp Union Jack
      ctx.fillStyle = '#012169';
      ctx.fillRect(0, 0, w, h);
      // White saltire
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      // Red saltire
      ctx.strokeStyle = '#c8102e';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      // White cross fimbriation
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 2 - 24, 0, 48, h);
      ctx.fillRect(0, h / 2 - 24, w, 48);
      // Red St George's cross
      ctx.fillStyle = '#c8102e';
      ctx.fillRect(w / 2 - 14, 0, 28, h);
      ctx.fillRect(0, h / 2 - 14, w, 28);
      break;
    }
    case 'germany': {
      ctx.fillStyle = '#141414';
      ctx.fillRect(0, 0, w, h / 3 + 1);
      ctx.fillStyle = '#dd0000';
      ctx.fillRect(0, h / 3, w, h / 3 + 1);
      ctx.fillStyle = '#ffce00';
      ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      break;
    }
    case 'america': {
      const sh = h / 13;
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#b22234' : '#f8f6f0';
        ctx.fillRect(0, i * sh, w, sh + 1);
      }
      const cw = w * 0.42;
      const ch = sh * 7;
      ctx.fillStyle = '#3c3b6e';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#ffffff';
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 6; col++) {
          const sx = 10 + col * 17.5;
          const sy = 9 + row * 18;
          drawStar(ctx, sx, sy, 4.2, 1.8);
        }
      }
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 5; col++) {
          const sx = 18.8 + col * 17.5;
          const sy = 18 + row * 18;
          drawStar(ctx, sx, sy, 4.2, 1.8);
        }
      }
      break;
    }
  }

  // Subtle woven fabric shading
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);

  const tex = finalizeClampTexture(canvas);
  flagTexCache.set(style, tex);
  return tex;
}

/** Cached 128×128 front emblem badge textures for each country's mailbox */
export function createMailboxBadgeTexture(style: HousingStyle): THREE.CanvasTexture {
  const cached = mailboxBadgeCache.get(style);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  switch (style) {
    case 'japan': {
      ctx.fillStyle = '#d62828';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 68px sans-serif';
      ctx.fillText('〒', 64, 54);
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('POST', 64, 102);
      break;
    }
    case 'china': {
      ctx.fillStyle = '#1b7a46';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 112, 112);
      ctx.fillStyle = '#f2c94c';
      ctx.fillRect(24, 42, 80, 10);
      ctx.beginPath();
      ctx.moveTo(24, 62);
      ctx.lineTo(104, 62);
      ctx.lineTo(64, 84);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('中国邮政', 64, 102);
      break;
    }
    case 'korea': {
      ctx.fillStyle = '#d92b2b';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 20, 128, 12);
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('우체통', 64, 66);
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('POST', 64, 98);
      break;
    }
    case 'taiwan': {
      ctx.fillStyle = '#fff6df';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#1f8a4c';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 112, 112);
      ctx.fillStyle = '#1f8a4c';
      ctx.font = 'bold 62px serif';
      ctx.fillText('郵', 64, 66);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('TAIWAN POST', 64, 104);
      break;
    }
    case 'france': {
      ctx.fillStyle = '#f2c522';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#002654';
      ctx.beginPath();
      ctx.moveTo(18, 66);
      ctx.lineTo(110, 40);
      ctx.lineTo(84, 66);
      ctx.lineTo(106, 76);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('LA POSTE', 64, 102);
      break;
    }
    case 'england': {
      ctx.fillStyle = '#f7f3e8';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#1f1f1f';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 112, 112);
      ctx.fillStyle = '#c8102e';
      ctx.font = 'bold 18px serif';
      ctx.fillText('ROYAL MAIL', 64, 38);
      ctx.fillStyle = '#d4a017';
      ctx.beginPath();
      ctx.arc(64, 68, 16, Math.PI, 0);
      ctx.lineTo(80, 82);
      ctx.lineTo(48, 82);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1f1f1f';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('POST OFFICE', 64, 102);
      break;
    }
    case 'germany': {
      ctx.fillStyle = '#f7c911';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(64, 62, 24, 0.25, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = '#141414';
      ctx.beginPath();
      ctx.moveTo(80, 56);
      ctx.lineTo(104, 44);
      ctx.lineTo(104, 68);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('POST', 64, 106);
      break;
    }
    case 'america': {
      ctx.fillStyle = '#b9c0c7';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#475059';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 112, 112);
      ctx.fillStyle = '#1f2933';
      ctx.font = 'bold 26px serif';
      ctx.fillText('U.S.', 64, 48);
      ctx.fillText('MAIL', 64, 82);
      break;
    }
  }

  const tex = finalizeClampTexture(canvas);
  mailboxBadgeCache.set(style, tex);
  return tex;
}

/** Cached exterior cultural signage textures (noren, plaque, hanging sign, Bavarian crest) */
export function createExteriorSignTexture(
  kind: 'japan-noren' | 'china-plaque' | 'taiwan-sign' | 'germany-crest'
): THREE.CanvasTexture {
  const cached = exteriorSignCache.get(kind);
  if (cached) return cached;

  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D;

  if (kind === 'japan-noren') {
    [canvas, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#1c2e4a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < 128; y += 6) ctx.fillRect(0, y, 256, 1);
    ctx.fillStyle = 'rgba(10,14,20,0.85)';
    ctx.fillRect(84, 24, 5, 104);
    ctx.fillRect(168, 24, 5, 104);
    ctx.strokeStyle = '#f2ede4';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 66, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f2ede4';
    ctx.beginPath();
    ctx.arc(128, 66, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'china-plaque') {
    [canvas, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#8f1d18';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#e8c15d';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 220, 92);
    ctx.fillStyle = '#f2d06b';
    ctx.font = 'bold 74px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', 128, 68);
  } else if (kind === 'taiwan-sign') {
    [canvas, ctx] = makeCanvas(128, 320);
    ctx.fillStyle = '#a82a20';
    ctx.fillRect(0, 0, 128, 320);
    ctx.strokeStyle = '#f3cc6a';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 304);
    ctx.fillStyle = '#ffefbe';
    ctx.font = 'bold 54px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ['九', '份', '茶', '坊'].forEach((ch, i) => {
      ctx.fillText(ch, 64, 58 + i * 68);
    });
  } else {
    [canvas, ctx] = makeCanvas(160, 180);
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(0, 0, 160, 180);
    ctx.fillStyle = '#2b78c5';
    for (let r = -2; r < 10; r++) {
      for (let c = -2; c < 10; c++) {
        if ((r + c) % 2 === 0) {
          ctx.beginPath();
          const cx = c * 32 + (r % 2) * 16;
          const cy = r * 26;
          ctx.moveTo(cx, cy - 16);
          ctx.lineTo(cx + 20, cy);
          ctx.lineTo(cx, cy + 16);
          ctx.lineTo(cx - 20, cy);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.strokeStyle = '#3b281c';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 146, 166);
  }

  const tex = finalizeClampTexture(canvas);
  exteriorSignCache.set(kind, tex);
  return tex;
}
