import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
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
  tex.anisotropy = 4;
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
