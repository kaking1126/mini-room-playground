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

/** Country-style cultural wall paintings for each housing style's 2nd floor */
export function createCulturalPaintingTexture(
  style: 'japanese' | 'chinese' | 'european' | 'american',
  variant = 0
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 340);

  if (style === 'japanese') {
    if (variant % 2 === 0) {
      // Ukiyo-e Great Wave inspired composition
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
      // Foam crest highlights
      ctx.fillStyle = '#f4efe6';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(92 + i * 24, 96 + Math.sin(i) * 16, 12 - i * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Red Fuji & soaring crane silhouette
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
  } else if (style === 'chinese') {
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
      // Red artist seal stamp
      ctx.fillStyle = '#b83227';
      ctx.fillRect(422, 42, 34, 34);
    } else {
      // Blossoming Plum Branch & Golden Moon
      ctx.fillStyle = '#ece2cf';
      ctx.fillRect(0, 0, 512, 340);
      ctx.fillStyle = '#e5be67';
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
      [
        [152, 208],
        [218, 172],
        [278, 148],
        [338, 128],
        [398, 116],
        [244, 212],
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 14, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (style === 'european') {
    if (variant % 2 === 0) {
      // Classic Venetian Night Canal oil painting
      const sky = ctx.createLinearGradient(0, 0, 0, 210);
      sky.addColorStop(0, '#131d36');
      sky.addColorStop(1, '#31496e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 210);
      const water = ctx.createLinearGradient(0, 210, 0, 340);
      water.addColorStop(0, '#1c324a');
      water.addColorStop(1, '#0d1929');
      ctx.fillStyle = water;
      ctx.fillRect(0, 210, 512, 130);
      // Warm bridge silhouette & golden lantern reflections
      ctx.fillStyle = '#2b2420';
      ctx.fillRect(0, 185, 512, 32);
      ctx.fillStyle = '#ffcf70';
      for (let x = 72; x < 480; x += 88) {
        ctx.beginPath();
        ctx.arc(x, 168, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.45;
        ctx.fillRect(x - 4, 216, 8, 96);
        ctx.globalAlpha = 1;
      }
      // Moon
      ctx.fillStyle = '#f5e8c2';
      ctx.beginPath();
      ctx.arc(412, 68, 28, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Chiaroscuro Floral Still-Life
      ctx.fillStyle = '#231e1a';
      ctx.fillRect(0, 0, 512, 340);
      ctx.fillStyle = '#6e4f34';
      ctx.beginPath();
      ctx.ellipse(256, 268, 62, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      [
        [224, 152, '#c94a4a'],
        [282, 146, '#e5b864'],
        [254, 118, '#f2e8d8'],
        [198, 192, '#d4828f'],
        [308, 188, '#c96f4b'],
      ].forEach(([fx, fy, col]) => {
        ctx.fillStyle = col as string;
        ctx.beginPath();
        ctx.arc(fx as number, fy as number, 28, 0, Math.PI * 2);
        ctx.fill();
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
      // Layered peaks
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
      // Pine silhouettes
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
