import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TIME_PRESETS } from '../data/styles';
import type { HousingStyle, TimeOfDay, WeatherType } from '../types';
import { attachModel, createPolyHavenPBR } from './assets';
import { createBarkPBR, createStonePBR } from './pbr';
import { createEmberBedMaterial, createFlameMaterial, createSteamMaterial } from './shaders';

/** Combined indoor + outdoor cutaway diorama dimensions */
export const INDOOR_W = 5.6;
export const OUTDOOR_W = 4.6;
export const TOTAL_W = INDOOR_W + OUTDOOR_W; // 10.2
export const DIORAMA_D = 5.8;
export const WALL_H = 3.55;
export const LEVEL2_Y = WALL_H; // 3.55
export const LEVEL2_H = 3.05;
export const TOTAL_H = LEVEL2_Y + LEVEL2_H; // 6.60
export const WALL_T = 0.24;

/** Indoor floor spans x in [-5.1, +0.5], Outdoor spans x in [+0.5, +5.1] */
export const INDOOR_CX = -TOTAL_W / 2 + INDOOR_W / 2; // -2.3
export const PARTITION_X = -TOTAL_W / 2 + INDOOR_W; // +0.5
export const OUTDOOR_CX = PARTITION_X + OUTDOOR_W / 2; // +2.8

/** Street placement for all 8 two-story houses facing each other across the avenue */
export interface HousePlacement {
  x: number;
  z: number;
  rotY: number;
  side: 'north' | 'south';
}

export const HOUSE_PLACEMENTS: Record<HousingStyle, HousePlacement> = {
  japan:   { x: -21, z: 0,    rotY: 0,       side: 'north' },
  china:   { x: -7,  z: 0,    rotY: 0,       side: 'north' },
  korea:   { x: 7,   z: 0,    rotY: 0,       side: 'north' },
  taiwan:  { x: 21,  z: 0,    rotY: 0,       side: 'north' },
  france:  { x: -21, z: 17.9, rotY: Math.PI, side: 'south' },
  england: { x: -7,  z: 17.9, rotY: Math.PI, side: 'south' },
  germany: { x: 7,   z: 17.9, rotY: Math.PI, side: 'south' },
  america: { x: 21,  z: 17.9, rotY: Math.PI, side: 'south' },
};

export function localToWorld(
  style: HousingStyle,
  local: [number, number, number]
): THREE.Vector3 {
  const p = HOUSE_PLACEMENTS[style];
  const cos = Math.cos(p.rotY);
  const sin = Math.sin(p.rotY);
  return new THREE.Vector3(
    p.x + local[0] * cos + local[2] * sin,
    local[1],
    p.z - local[0] * sin + local[2] * cos
  );
}

export function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function createBox(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Creates a crisp framed wall painting with recessed artwork plane */
export function createFramedPainting(
  w: number,
  h: number,
  frameMat: THREE.Material,
  texture: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();
  const border = 0.055;
  const depth = 0.05;
  // Backing board
  g.add(createBox(w, h, 0.025, frameMat, 0, 0, 0));
  // Frame bars
  g.add(createBox(w + border * 2, border, depth, frameMat, 0, h / 2 + border / 2, 0.015));
  g.add(createBox(w + border * 2, border, depth, frameMat, 0, -h / 2 - border / 2, 0.015));
  g.add(createBox(border, h, depth, frameMat, -w / 2 - border / 2, 0, 0.015));
  g.add(createBox(border, h, depth, frameMat, w / 2 + border / 2, 0, 0.015));
  // Artwork canvas
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.02, h - 0.02),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.72 })
  );
  art.position.z = 0.02;
  g.add(art);
  return g;
}

export function createRoundedBox(
  w: number,
  h: number,
  d: number,
  radius: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  segments = 3
): THREE.Mesh {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segments, radius), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Builds a realistic multi-part indoor + outdoor architectural shell with a toggleable full-house street facade */
export interface IndoorOutdoorShellHandle {
  group: THREE.Group;
  exteriorGroup: THREE.Group;
  outdoorWeather: OutdoorWeatherHandle;
  setExteriorVisible: (visible: boolean) => void;
}

export function createIndoorOutdoorShell(options: {
  style?: HousingStyle;
  indoorFloorMat: THREE.Material;
  outdoorFloorMat: THREE.Material;
  wallBackMat: THREE.Material;
  wallLeftMat: THREE.Material;
  baseMat: THREE.Material;
  trimMat: THREE.Material;
  outdoorBackHeight?: number;
  partitionDoorOpenable?: boolean;
}): IndoorOutdoorShellHandle {
  const style: HousingStyle = options.style ?? 'japan';
  const group = new THREE.Group();
  const halfD = DIORAMA_D / 2;

  // Solid architectural cutaway plinth beneath y=0
  const baseSlab = createRoundedBox(TOTAL_W + 0.56, 0.38, DIORAMA_D + 0.56, 0.06, options.baseMat, 0, -0.22, 0);
  const plinthLip = createRoundedBox(TOTAL_W + 0.72, 0.1, DIORAMA_D + 0.72, 0.03, options.baseMat, 0, -0.42, 0);
  group.add(baseSlab, plinthLip);

  // Indoor floor
  const inFloor = createBox(INDOOR_W, 0.08, DIORAMA_D, options.indoorFloorMat, INDOOR_CX, -0.04, 0);
  inFloor.castShadow = false;
  group.add(inFloor);

  // Outdoor ground/terrace floor (slightly recessed step down for realism)
  const outFloor = createBox(OUTDOOR_W, 0.08, DIORAMA_D, options.outdoorFloorMat, OUTDOOR_CX, -0.09, 0);
  outFloor.castShadow = false;
  group.add(outFloor);

  // Back wall for indoor sector
  group.add(
    createBox(INDOOR_W + WALL_T, WALL_H, WALL_T, options.wallBackMat, INDOOR_CX - WALL_T / 2, WALL_H / 2, -halfD - WALL_T / 2)
  );
  // Left wall for indoor sector
  group.add(
    createBox(WALL_T, WALL_H, DIORAMA_D, options.wallLeftMat, -TOTAL_W / 2 - WALL_T / 2, WALL_H / 2, 0)
  );

  // Low garden wall / privacy fence along back of outdoor sector
  const gardenWallH = options.outdoorBackHeight ?? 1.45;
  group.add(
    createBox(OUTDOOR_W, gardenWallH, 0.2, options.wallBackMat, OUTDOOR_CX, gardenWallH / 2 - 0.05, -halfD - 0.1)
  );
  group.add(
    createBox(OUTDOOR_W + 0.08, 0.09, 0.28, options.trimMat, OUTDOOR_CX, gardenWallH - 0.02, -halfD - 0.1)
  );

  // Indoor baseboards & top wall cap trim
  group.add(createBox(INDOOR_W, 0.14, 0.05, options.trimMat, INDOOR_CX, 0.07, -halfD + 0.025));
  group.add(createBox(0.05, 0.14, DIORAMA_D, options.trimMat, -TOTAL_W / 2 + 0.025, 0.07, 0));
  group.add(
    createBox(INDOOR_W + WALL_T + 0.08, 0.1, WALL_T + 0.08, options.trimMat, INDOOR_CX - WALL_T / 2, WALL_H + 0.05, -halfD - WALL_T / 2)
  );
  group.add(
    createBox(WALL_T + 0.08, 0.1, DIORAMA_D + 0.08, options.trimMat, -TOTAL_W / 2 - WALL_T / 2, WALL_H + 0.05, 0)
  );

  // Corner pillar & partition header separating indoor and outdoor sectors
  group.add(createBox(0.22, WALL_H + 0.08, 0.22, options.trimMat, PARTITION_X, WALL_H / 2, -halfD));
  group.add(createBox(0.22, WALL_H + 0.08, 0.22, options.trimMat, PARTITION_X, WALL_H / 2, halfD - 0.12));
  group.add(createBox(0.2, 0.36, DIORAMA_D, options.wallBackMat, PARTITION_X, WALL_H - 0.18, 0));
  group.add(createBox(0.24, 0.09, DIORAMA_D + 0.06, options.trimMat, PARTITION_X, WALL_H - 0.36, 0));
  // Wooden threshold step between indoor & outdoor
  group.add(createBox(0.32, 0.06, DIORAMA_D, options.trimMat, PARTITION_X, -0.02, 0));

  // === Solid Interior Wooden Staircase (Level 1 -> Level 2) with Stairwell Cutout ===
  const stairGroup = new THREE.Group();
  const stairW = 0.84;
  const stairX = PARTITION_X - 0.48;
  const zBottom = 1.75;
  const zTop = -1.85;
  const runLen = zBottom - zTop; // 3.60
  const numSteps = 12;
  const stepRise = LEVEL2_Y / numSteps;
  const stepRun = runLen / numSteps;
  const pitch = Math.atan2(LEVEL2_Y, runLen);

  // Two solid diagonal stringer beams flanking the steps
  const stringerLen = Math.hypot(LEVEL2_Y, runLen);
  const stringerMidZ = (zBottom + zTop) * 0.5;
  [-stairW / 2 + 0.04, stairW / 2 - 0.04].forEach((ox) => {
    const stringer = createBox(0.08, 0.22, stringerLen, options.trimMat, stairX + ox, LEVEL2_Y * 0.5 - 0.08, stringerMidZ);
    stringer.rotation.x = pitch;
    stairGroup.add(stringer);
  });

  // Closed risers + overhanging treads seated cleanly onto stringers
  for (let i = 0; i < numSteps; i++) {
    const treadY = (i + 1) * stepRise - 0.025;
    const treadZ = zBottom - (i + 0.5) * stepRun;
    // Tread
    stairGroup.add(createBox(stairW + 0.04, 0.055, stepRun + 0.05, options.trimMat, stairX, treadY, treadZ));
    // Solid riser beneath front edge
    stairGroup.add(createBox(stairW - 0.02, stepRise, 0.04, options.wallBackMat, stairX, i * stepRise + stepRise * 0.5, treadZ + stepRun * 0.46));
  }

  // Properly aligned wooden handrail, newel posts & vertical balusters
  const railX = stairX - stairW / 2 + 0.02;
  const stairRailH = 0.82;
  const rail = createBox(0.065, 0.065, stringerLen + 0.14, options.trimMat, railX, LEVEL2_Y * 0.5 + stairRailH, stringerMidZ);
  rail.rotation.x = pitch;
  stairGroup.add(rail);

  // Bottom and top newel posts
  stairGroup.add(createBox(0.11, stairRailH + 0.12, 0.11, options.trimMat, railX, (stairRailH + 0.12) * 0.5, zBottom + 0.02));
  stairGroup.add(createBox(0.11, stairRailH + 0.12, 0.11, options.trimMat, railX, LEVEL2_Y + (stairRailH + 0.12) * 0.5, zTop - 0.02));

  // Vertical balusters
  for (let i = 1; i < numSteps; i += 2) {
    const by = (i + 0.5) * stepRise;
    const bz = zBottom - (i + 0.5) * stepRun;
    stairGroup.add(createBox(0.04, stairRailH, 0.04, options.trimMat, railX, by + stairRailH * 0.5, bz));
  }
  group.add(stairGroup);

  // === LEVEL 2: Upper Floor Slab (with real stairwell cutout), Balcony, Walls & Trim ===
  const stairWellX = stairX - stairW / 2 - 0.06; // ~ -0.46
  const mainL2W = stairWellX - (-TOTAL_W / 2); // left floor spans [-5.1, -0.46]
  const l2MainFloor = createBox(mainL2W, 0.14, DIORAMA_D, options.indoorFloorMat, -TOTAL_W / 2 + mainL2W / 2, LEVEL2_Y - 0.05, 0);
  l2MainFloor.castShadow = true;
  group.add(l2MainFloor);

  // Small rear landing connecting top of stairs into Level 2
  const landingW = PARTITION_X - stairWellX;
  const landingD = zTop - (-halfD); // from back wall (-2.9) to top step (-1.85)
  if (landingD > 0.1) {
    const l2Landing = createBox(landingW, 0.14, landingD, options.indoorFloorMat, stairWellX + landingW / 2, LEVEL2_Y - 0.05, -halfD + landingD / 2);
    l2Landing.castShadow = true;
    group.add(l2Landing);
  }
  // Small front strip bridging stairwell front to front wall
  const frontStripD = halfD - zBottom;
  if (frontStripD > 0.1) {
    const l2FrontStrip = createBox(landingW, 0.14, frontStripD, options.indoorFloorMat, stairWellX + landingW / 2, LEVEL2_Y - 0.05, zBottom + frontStripD / 2);
    l2FrontStrip.castShadow = true;
    group.add(l2FrontStrip);
  }

  // 2nd-floor balcony / veranda extending 1.35 over outdoor garden side
  const balcW = 1.35;
  const balcX = PARTITION_X + balcW / 2;
  const balcSlab = createBox(balcW, 0.14, DIORAMA_D - 0.08, options.trimMat, balcX, LEVEL2_Y - 0.05, 0);
  group.add(balcSlab);

  // Style-matched balcony railing
  const railColorByStyle: Record<HousingStyle, string> = {
    japan: '#6b472d',
    china: '#a62f25',
    korea: '#8c5e35',
    taiwan: '#8c3b2b',
    france: '#23262b',
    england: '#23262b',
    germany: '#4f3524',
    america: '#7a5233',
  };
  const isWroughtIron = style === 'france' || style === 'england';
  const railMat = new THREE.MeshStandardMaterial({
    color: railColorByStyle[style],
    roughness: isWroughtIron ? 0.45 : 0.62,
    metalness: isWroughtIron ? 0.72 : 0.05,
  });
  const railH = 0.88;
  const rEdgeX = PARTITION_X + balcW - 0.06;
  group.add(createBox(0.07, 0.07, DIORAMA_D - 0.16, railMat, rEdgeX, LEVEL2_Y + railH, 0));
  group.add(createBox(balcW, 0.07, 0.07, railMat, balcX, LEVEL2_Y + railH, -halfD + 0.08));
  group.add(createBox(balcW, 0.07, 0.07, railMat, balcX, LEVEL2_Y + railH, halfD - 0.08));
  for (let i = 0; i < 10; i++) {
    const bz = -halfD + 0.25 + i * ((DIORAMA_D - 0.5) / 9);
    group.add(createBox(0.045, railH, 0.045, railMat, rEdgeX, LEVEL2_Y + railH / 2, bz));
  }
  // Support columns under balcony edge
  group.add(createBox(0.14, LEVEL2_Y, 0.14, options.trimMat, rEdgeX - 0.04, LEVEL2_Y / 2, -halfD + 0.2));
  group.add(createBox(0.14, LEVEL2_Y, 0.14, options.trimMat, rEdgeX - 0.04, LEVEL2_Y / 2, halfD - 0.2));

  // Level 2 Back Wall & Left Wall
  group.add(
    createBox(INDOOR_W + WALL_T, LEVEL2_H, WALL_T, options.wallBackMat, INDOOR_CX - WALL_T / 2, LEVEL2_Y + LEVEL2_H / 2, -halfD - WALL_T / 2)
  );
  group.add(
    createBox(WALL_T, LEVEL2_H, DIORAMA_D, options.wallLeftMat, -TOTAL_W / 2 - WALL_T / 2, LEVEL2_Y + LEVEL2_H / 2, 0)
  );
  // Level 2 baseboards & top wall cap trim
  group.add(createBox(INDOOR_W, 0.12, 0.05, options.trimMat, INDOOR_CX, LEVEL2_Y + 0.08, -halfD + 0.025));
  group.add(createBox(0.05, 0.12, DIORAMA_D, options.trimMat, -TOTAL_W / 2 + 0.025, LEVEL2_Y + 0.08, 0));
  group.add(
    createBox(INDOOR_W + WALL_T + 0.08, 0.1, WALL_T + 0.08, options.trimMat, INDOOR_CX - WALL_T / 2, TOTAL_H + 0.05, -halfD - WALL_T / 2)
  );
  group.add(
    createBox(WALL_T + 0.08, 0.1, DIORAMA_D + 0.08, options.trimMat, -TOTAL_W / 2 - WALL_T / 2, TOTAL_H + 0.05, 0)
  );

  // Level 2 corner pillars & header
  group.add(createBox(0.22, LEVEL2_H + 0.06, 0.22, options.trimMat, PARTITION_X, LEVEL2_Y + LEVEL2_H / 2, -halfD));
  group.add(createBox(0.22, LEVEL2_H + 0.06, 0.22, options.trimMat, PARTITION_X, LEVEL2_Y + LEVEL2_H / 2, halfD - 0.12));
  group.add(createBox(0.2, 0.28, DIORAMA_D, options.wallBackMat, PARTITION_X, TOTAL_H - 0.14, 0));
  group.add(createBox(0.24, 0.08, DIORAMA_D + 0.06, options.trimMat, PARTITION_X, TOTAL_H - 0.28, 0));

  // === Full 2-Story House Roof (Real PBR Roof Slates), Eaves & Chimney ===
  const roofColorByStyle: Record<HousingStyle, string> = {
    japan: '#4b5058',
    china: '#7a3f32',
    korea: '#3e434d',
    taiwan: '#8c3b2b',
    france: '#484d59',
    england: '#454b54',
    germany: '#52392c',
    america: '#4d4138',
  };
  const roofMat = createPolyHavenPBR('roof_tiles', {
    repeatX: 4,
    repeatY: 2.5,
    colorTint: roofColorByStyle[style],
    normalScale: 1.05,
    roughness: 0.78,
  });
  const roofOverhangW = INDOOR_W + 1.05;
  const roofDepth = DIORAMA_D + 0.9;
  const slopeLen = roofDepth * 0.56;
  const slopeAngle = style === 'germany' ? 0.52 : 0.42;

  // Back sloped roof panel (always visible so interior stays framed against the sky)
  const backRoof = createBox(roofOverhangW, 0.14, slopeLen, roofMat, INDOOR_CX - 0.15, TOTAL_H + 0.72, -halfD * 0.55 - 0.18);
  backRoof.rotation.x = -slopeAngle;
  group.add(backRoof);

  // Ridge beam capping the roof peak
  group.add(createBox(roofOverhangW + 0.12, 0.18, 0.24, options.trimMat, INDOOR_CX - 0.15, TOTAL_H + 1.38, -0.08));

  // Exposed interior ceiling rafters running from back wall to ridge
  for (let i = 0; i < 6; i++) {
    const rx = -TOTAL_W / 2 + 0.5 + i * ((INDOOR_W - 0.8) / 5);
    const rafter = createBox(0.11, 0.14, DIORAMA_D * 0.52, options.trimMat, rx, TOTAL_H + 0.6, -halfD * 0.52);
    rafter.rotation.x = -slopeAngle;
    group.add(rafter);
  }

  // Left-side rear triangular gable wall filling above the left wall up to the roof slope
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfD - WALL_T, 0);
  gableShape.lineTo(0, 1.38);
  gableShape.lineTo(0, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: WALL_T, bevelEnabled: false });
  const gableMesh = new THREE.Mesh(gableGeo, options.wallLeftMat);
  gableMesh.rotation.y = Math.PI / 2;
  gableMesh.position.set(-TOTAL_W / 2 - WALL_T, TOTAL_H, 0);
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  group.add(gableMesh);

  // Architectural chimney stack rising above the rear roofline
  const chimneyMat = createPolyHavenPBR('red_brick_03', {
    repeatX: 1.0,
    repeatY: 2.2,
    colorTint: style === 'america' ? '#a65d48' : style === 'taiwan' ? '#9e4736' : '#7a726c',
    normalScale: 1.1,
  });
  group.add(createBox(0.68, 2.0, 0.68, chimneyMat, INDOOR_CX - 0.5, TOTAL_H + 1.2, -halfD + 0.25));
  group.add(createBox(0.84, 0.12, 0.84, options.trimMat, INDOOR_CX - 0.5, TOTAL_H + 2.22, -halfD + 0.25));

  // Front stone entry step outside the front entry door
  group.add(createBox(1.85, 0.16, 0.68, options.trimMat, INDOOR_CX - 0.85, -0.02, halfD + 0.3));

  // === Full-House 2-Story Street-Facing Exterior (toggled off in 'inside' inspect mode) ===
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'house_exterior_facade';

  const zFront = halfD + WALL_T / 2;
  const xLeft = -TOTAL_W / 2 - WALL_T;
  const xRight = PARTITION_X;

  // Level 1 front wall cutouts: Door around INDOOR_CX - 0.85, Window around INDOOR_CX + 1.4
  const doorCx = INDOOR_CX - 0.85;
  const doorW = 1.26;
  const doorH = 2.38;
  const winCx = INDOOR_CX + 1.4;
  const winW = 1.72;
  const winCy = 1.78;
  const winH = 1.48;

  const addFrontSeg = (x1: number, x2: number, y1: number, y2: number) => {
    const sw = x2 - x1;
    const sh = y2 - y1;
    if (sw <= 0.01 || sh <= 0.01) return;
    exteriorGroup.add(createBox(sw, sh, WALL_T, options.wallBackMat, (x1 + x2) / 2, (y1 + y2) / 2, zFront));
  };

  // Level 1 wall segments
  addFrontSeg(xLeft, doorCx - doorW / 2, 0, WALL_H);
  addFrontSeg(doorCx - doorW / 2, doorCx + doorW / 2, doorH, WALL_H);
  addFrontSeg(doorCx + doorW / 2, winCx - winW / 2, 0, WALL_H);
  addFrontSeg(winCx - winW / 2, winCx + winW / 2, 0, winCy - winH / 2);
  addFrontSeg(winCx - winW / 2, winCx + winW / 2, winCy + winH / 2, WALL_H);
  addFrontSeg(winCx + winW / 2, xRight, 0, WALL_H);

  // Mid-level architectural belt / tiled eave separating Level 1 and Level 2
  if (style === 'japan' || style === 'china' || style === 'korea' || style === 'taiwan') {
    const midEave = createBox(INDOOR_W + 0.72, 0.1, 0.85, roofMat, INDOOR_CX - 0.1, LEVEL2_Y + 0.02, halfD + WALL_T + 0.34);
    midEave.rotation.x = 0.28;
    exteriorGroup.add(midEave);
    const beltColor =
      style === 'china' ? '#a62f25'
      : style === 'korea' ? '#6b4528'
      : style === 'taiwan' ? '#9e4736'
      : '#5e412c';
    exteriorGroup.add(
      createBox(INDOOR_W + 0.78, 0.09, 0.12, new THREE.MeshStandardMaterial({ color: beltColor, roughness: 0.55 }), INDOOR_CX - 0.1, LEVEL2_Y - 0.1, halfD + WALL_T + 0.72)
    );
  } else {
    exteriorGroup.add(createBox(INDOOR_W + WALL_T + 0.22, 0.18, 0.22, options.trimMat, INDOOR_CX - WALL_T / 2, LEVEL2_Y, halfD + WALL_T + 0.06));
  }

  // Front baseboard & top cornice trim
  exteriorGroup.add(createBox(INDOOR_W + WALL_T + 0.08, 0.14, 0.08, options.trimMat, INDOOR_CX - WALL_T / 2, 0.07, halfD + WALL_T + 0.02));
  exteriorGroup.add(createBox(INDOOR_W + WALL_T + 0.1, 0.14, 0.14, options.trimMat, INDOOR_CX - WALL_T / 2, TOTAL_H - 0.04, halfD + WALL_T + 0.03));

  // Framed wooden Front Entry Door + brass handle + porch canopy + lantern
  const doorColorByStyle: Record<HousingStyle, string> = {
    japan: '#6b472d',
    china: '#8c2820',
    korea: '#6b4528',
    taiwan: '#7a2e22',
    france: '#1d2738',
    england: '#1f4232',
    germany: '#4f3524',
    america: '#4a3222',
  };
  const doorMat = new THREE.MeshStandardMaterial({
    color: doorColorByStyle[style],
    roughness: style === 'england' || style === 'france' ? 0.38 : 0.55,
  });
  exteriorGroup.add(createBox(doorW - 0.08, doorH - 0.06, 0.08, doorMat, doorCx, doorH / 2 - 0.01, zFront - 0.02));
  exteriorGroup.add(createBox(0.09, doorH + 0.08, WALL_T + 0.08, options.trimMat, doorCx - doorW / 2 - 0.02, doorH / 2, zFront));
  exteriorGroup.add(createBox(0.09, doorH + 0.08, WALL_T + 0.08, options.trimMat, doorCx + doorW / 2 + 0.02, doorH / 2, zFront));
  exteriorGroup.add(createBox(doorW + 0.22, 0.11, WALL_T + 0.1, options.trimMat, doorCx, doorH + 0.04, zFront));
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#d8ab4e', metalness: 0.88, roughness: 0.22 })
  );
  knob.position.set(doorCx + 0.42, 1.06, zFront + 0.09);
  exteriorGroup.add(knob);

  // Small covered entry canopy over front door
  const canopy = createBox(doorW + 0.72, 0.1, 0.85, roofMat, doorCx, doorH + 0.34, halfD + WALL_T + 0.34);
  canopy.rotation.x = 0.26;
  exteriorGroup.add(canopy);
  exteriorGroup.add(createBox(0.09, 0.46, 0.09, options.trimMat, doorCx - doorW / 2 - 0.24, doorH + 0.12, halfD + WALL_T + 0.62));
  exteriorGroup.add(createBox(0.09, 0.46, 0.09, options.trimMat, doorCx + doorW / 2 + 0.24, doorH + 0.12, halfD + WALL_T + 0.62));

  // Warm porch lantern beside front door
  attachModel('Lantern_01', {
    targetHeight: 0.38,
    pos: [doorCx + doorW / 2 + 0.28, 1.65, halfD + WALL_T + 0.14],
    parent: exteriorGroup,
  });
  const porchLight = new THREE.PointLight('#ffbd63', 2.6, 5.8, 1.6);
  porchLight.position.set(doorCx + doorW / 2 + 0.28, 1.75, halfD + WALL_T + 0.32);
  exteriorGroup.add(porchLight);

  // Warm semi-transparent paned glass material
  const winGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffe3b3',
    emissive: '#ffaa4a',
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.4,
    roughness: 0.12,
  });

  const addFramedWindow = (cx: number, cy: number, w: number, h: number) => {
    exteriorGroup.add(createBox(w - 0.08, h - 0.08, 0.04, winGlassMat, cx, cy, zFront));
    exteriorGroup.add(createBox(w + 0.18, 0.1, WALL_T + 0.12, options.trimMat, cx, cy - h / 2 - 0.02, zFront + 0.02));
    exteriorGroup.add(createBox(w + 0.14, 0.09, WALL_T + 0.08, options.trimMat, cx, cy + h / 2 + 0.02, zFront));
    exteriorGroup.add(createBox(0.08, h + 0.06, WALL_T + 0.08, options.trimMat, cx - w / 2 - 0.02, cy, zFront));
    exteriorGroup.add(createBox(0.08, h + 0.06, WALL_T + 0.08, options.trimMat, cx + w / 2 + 0.02, cy, zFront));
    exteriorGroup.add(createBox(0.045, h, 0.06, options.trimMat, cx, cy, zFront + 0.01));
    exteriorGroup.add(createBox(w, 0.045, 0.06, options.trimMat, cx, cy, zFront + 0.01));
  };

  // Level 1 front window
  addFramedWindow(winCx, winCy, winW, winH);

  // Level 2 front wall with TWO style-matched upper windows
  const uWin1X = INDOOR_CX - 1.35;
  const uWin2X = INDOOR_CX + 1.35;
  const uWinW = 1.48;
  const uWinH = 1.32;
  const uWinY = LEVEL2_Y + 1.62;

  addFrontSeg(xLeft, uWin1X - uWinW / 2, LEVEL2_Y, TOTAL_H);
  addFrontSeg(uWin1X - uWinW / 2, uWin1X + uWinW / 2, LEVEL2_Y, uWinY - uWinH / 2);
  addFrontSeg(uWin1X - uWinW / 2, uWin1X + uWinW / 2, uWinY + uWinH / 2, TOTAL_H);
  addFrontSeg(uWin1X + uWinW / 2, uWin2X - uWinW / 2, LEVEL2_Y, TOTAL_H);
  addFrontSeg(uWin2X - uWinW / 2, uWin2X + uWinW / 2, LEVEL2_Y, uWinY - uWinH / 2);
  addFrontSeg(uWin2X - uWinW / 2, uWin2X + uWinW / 2, uWinY + uWinH / 2, TOTAL_H);
  addFrontSeg(uWin2X + uWinW / 2, xRight, LEVEL2_Y, TOTAL_H);

  addFramedWindow(uWin1X, uWinY, uWinW, uWinH);
  addFramedWindow(uWin2X, uWinY, uWinW, uWinH);

  // Front sloped roof panel mirroring rear roof atop Level 2
  const frontRoof = createBox(roofOverhangW, 0.14, slopeLen, roofMat, INDOOR_CX - 0.15, TOTAL_H + 0.72, halfD * 0.55 + 0.04);
  frontRoof.rotation.x = slopeAngle;
  exteriorGroup.add(frontRoof);

  // Left-side front triangular gable wall completing Level 2 roof enclosure
  const frontGableShape = new THREE.Shape();
  frontGableShape.moveTo(0, 0);
  frontGableShape.lineTo(0, 1.38);
  frontGableShape.lineTo(halfD + WALL_T, 0);
  frontGableShape.closePath();
  const frontGableGeo = new THREE.ExtrudeGeometry(frontGableShape, { depth: WALL_T, bevelEnabled: false });
  const frontGableMesh = new THREE.Mesh(frontGableGeo, options.wallLeftMat);
  frontGableMesh.rotation.y = Math.PI / 2;
  frontGableMesh.position.set(-TOTAL_W / 2 - WALL_T, TOTAL_H, 0);
  frontGableMesh.castShadow = true;
  frontGableMesh.receiveShadow = true;
  exteriorGroup.add(frontGableMesh);

  // Right-side upper gable wall closing the roof end above the balcony
  const rightGableGeo = new THREE.ExtrudeGeometry(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-halfD - WALL_T, 0);
      s.lineTo(0, 1.38);
      s.lineTo(halfD + WALL_T, 0);
      s.closePath();
      return s;
    })(),
    { depth: 0.2, bevelEnabled: false }
  );
  const rightGable = new THREE.Mesh(rightGableGeo, options.wallBackMat);
  rightGable.rotation.y = Math.PI / 2;
  rightGable.position.set(PARTITION_X - 0.1, TOTAL_H, 0);
  rightGable.castShadow = true;
  exteriorGroup.add(rightGable);

  // Style-specific exterior architectural accents
  if (style === 'france') {
    // Parisian dormer window on roof
    const dormer = createBox(1.25, 0.95, 1.15, options.wallBackMat, INDOOR_CX + 0.55, TOTAL_H + 1.05, halfD * 0.42);
    const dormerRoof = createBox(1.42, 0.12, 1.28, roofMat, INDOOR_CX + 0.55, TOTAL_H + 1.56, halfD * 0.42);
    const dormerGlass = createBox(0.76, 0.62, 0.06, winGlassMat, INDOOR_CX + 0.55, TOTAL_H + 1.06, halfD * 0.42 + 0.58);
    exteriorGroup.add(dormer, dormerRoof, dormerGlass);

    // Cream stone cornice band
    const corniceMat = new THREE.MeshStandardMaterial({ color: '#ece5d8', roughness: 0.72 });
    exteriorGroup.add(createBox(INDOOR_W + WALL_T + 0.24, 0.18, 0.22, corniceMat, INDOOR_CX - WALL_T / 2, TOTAL_H - 0.02, zFront + 0.12));

    // Black wrought-iron Juliet balcony bars in front of BOTH Level 2 windows
    const julietIronMat = new THREE.MeshStandardMaterial({ color: '#23262b', metalness: 0.72, roughness: 0.42 });
    [uWin1X, uWin2X].forEach((wx) => {
      const jy = uWinY - uWinH / 2 + 0.28;
      exteriorGroup.add(createBox(uWinW + 0.24, 0.05, 0.05, julietIronMat, wx, jy + 0.22, zFront + 0.2));
      exteriorGroup.add(createBox(uWinW + 0.24, 0.04, 0.04, julietIronMat, wx, jy - 0.22, zFront + 0.2));
      for (let b = -3; b <= 3; b++) {
        exteriorGroup.add(createBox(0.032, 0.48, 0.032, julietIronMat, wx + b * 0.22, jy, zFront + 0.2));
      }
      exteriorGroup.add(createBox(0.04, 0.04, 0.22, julietIronMat, wx - uWinW / 2 - 0.08, jy + 0.22, zFront + 0.1));
      exteriorGroup.add(createBox(0.04, 0.04, 0.22, julietIronMat, wx + uWinW / 2 + 0.08, jy + 0.22, zFront + 0.1));
    });

    // Arched dark navy door trim accent
    const archTrim = new THREE.Mesh(
      new THREE.TorusGeometry(doorW / 2 + 0.04, 0.06, 8, 20, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#1d2738', roughness: 0.42 })
    );
    archTrim.position.set(doorCx, doorH - 0.08, zFront + 0.09);
    exteriorGroup.add(archTrim);
  } else if (style === 'england') {
    // Georgian white/cream window lintels & sills
    const georgianMat = new THREE.MeshStandardMaterial({ color: '#f2ede3', roughness: 0.65 });
    [
      [winCx, winCy, winW, winH],
      [uWin1X, uWinY, uWinW, uWinH],
      [uWin2X, uWinY, uWinW, uWinH],
    ].forEach(([wx, wy, ww, wh]) => {
      exteriorGroup.add(createBox(ww + 0.26, 0.14, 0.16, georgianMat, wx, wy + wh / 2 + 0.08, zFront + 0.08));
      exteriorGroup.add(createBox(ww + 0.24, 0.11, 0.2, georgianMat, wx, wy - wh / 2 - 0.05, zFront + 0.1));
    });
    // Brass door knocker & fanlight transom accent above deep British racing green door
    const brassMat = new THREE.MeshStandardMaterial({ color: '#d8ab4e', metalness: 0.88, roughness: 0.24 });
    const knocker = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 8, 16), brassMat);
    knocker.position.set(doorCx, 1.48, zFront + 0.08);
    exteriorGroup.add(knocker);
    const fanlight = new THREE.Mesh(new THREE.CircleGeometry(doorW * 0.42, 18, 0, Math.PI), winGlassMat);
    fanlight.position.set(doorCx, doorH - 0.06, zFront + 0.08);
    exteriorGroup.add(fanlight);
    // Stone front portico columns
    const porticoMat = new THREE.MeshStandardMaterial({ color: '#dfd9cc', roughness: 0.72 });
    [-doorW / 2 - 0.24, doorW / 2 + 0.24].forEach((ox) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, doorH + 0.26, 12), porticoMat);
      col.position.set(doorCx + ox, (doorH + 0.26) / 2, halfD + WALL_T + 0.56);
      col.castShadow = true;
      exteriorGroup.add(col);
      exteriorGroup.add(createBox(0.24, 0.12, 0.24, porticoMat, doorCx + ox, 0.06, halfD + WALL_T + 0.56));
    });
  } else if (style === 'germany') {
    // Unmistakable Bavarian Fachwerk dark exposed timber beams on Level 1 & Level 2 front facade
    const beamMat = new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.72 });
    const bz = zFront + 0.14;
    // Horizontal beams
    [0.12, LEVEL2_Y - 0.12, LEVEL2_Y + 0.16, TOTAL_H - 0.12].forEach((by) => {
      exteriorGroup.add(createBox(INDOOR_W + WALL_T + 0.06, 0.13, 0.08, beamMat, INDOOR_CX - WALL_T / 2, by, bz));
    });
    // Vertical posts
    [xLeft + 0.12, xLeft + 1.55, INDOOR_CX, xRight - 1.55, xRight - 0.12].forEach((bx) => {
      exteriorGroup.add(createBox(0.13, TOTAL_H - 0.16, 0.08, beamMat, bx, TOTAL_H / 2, bz));
    });
    // Diagonal Fachwerk cross-braces on Level 1 & Level 2
    const addBrace = (x1: number, y1: number, x2: number, y2: number) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const brace = createBox(len, 0.11, 0.075, beamMat, (x1 + x2) / 2, (y1 + y2) / 2, bz);
      brace.rotation.z = ang;
      exteriorGroup.add(brace);
    };
    // Level 1 left & right diagonal braces
    addBrace(xLeft + 0.16, 0.2, xLeft + 1.48, LEVEL2_Y - 0.18);
    addBrace(xLeft + 0.16, LEVEL2_Y - 0.18, xLeft + 1.48, 0.2);
    addBrace(xRight - 1.48, 0.2, xRight - 0.16, LEVEL2_Y - 0.18);
    // Level 2 diagonal braces framing the upper windows
    addBrace(xLeft + 0.16, LEVEL2_Y + 0.22, uWin1X - uWinW / 2 - 0.08, TOTAL_H - 0.2);
    addBrace(uWin2X + uWinW / 2 + 0.08, LEVEL2_Y + 0.22, xRight - 0.16, TOTAL_H - 0.2);
    addBrace(INDOOR_CX - 0.35, LEVEL2_Y + 0.22, INDOOR_CX + 0.35, TOTAL_H - 0.2);
    addBrace(INDOOR_CX + 0.35, LEVEL2_Y + 0.22, INDOOR_CX - 0.35, TOTAL_H - 0.2);

    // Wooden window flower boxes with green foliage & red blooms under BOTH Level 2 windows
    const boxWoodMat = new THREE.MeshStandardMaterial({ color: '#5c3d26', roughness: 0.72 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#3b6e3c', roughness: 0.8 });
    const bloomMat = new THREE.MeshStandardMaterial({ color: '#cc3535', roughness: 0.65 });
    [uWin1X, uWin2X].forEach((wx) => {
      const fy = uWinY - uWinH / 2 - 0.14;
      exteriorGroup.add(createBox(uWinW + 0.18, 0.18, 0.24, boxWoodMat, wx, fy, zFront + 0.18));
      for (let i = -2; i <= 2; i++) {
        const bush = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), leafMat);
        bush.position.set(wx + i * 0.26, fy + 0.12, zFront + 0.2);
        exteriorGroup.add(bush);
        const flower = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 6), bloomMat);
        flower.position.set(wx + i * 0.26 + (i % 2 === 0 ? 0.04 : -0.04), fy + 0.19, zFront + 0.25);
        exteriorGroup.add(flower);
      }
    });
  } else if (style === 'korea') {
    // Flared warm wooden cheoma eave beams & stone lower facade plinth
    const cheomaMat = new THREE.MeshStandardMaterial({ color: '#6b4528', roughness: 0.6 });
    const plinthMat = createStonePBR('#7d7b74', 2, 1);
    const latticeMat = new THREE.MeshStandardMaterial({ color: '#8c5e35', roughness: 0.58 });
    exteriorGroup.add(createBox(roofOverhangW + 0.42, 0.13, 0.16, cheomaMat, INDOOR_CX - 0.15, TOTAL_H + 0.06, halfD + 0.66));
    exteriorGroup.add(createBox(INDOOR_W + WALL_T + 0.1, 0.58, 0.12, plinthMat, INDOOR_CX - WALL_T / 2, 0.29, zFront + 0.08));
    // Hanok wooden lattice window mullions
    [
      [winCx, winCy, winW, winH],
      [uWin1X, uWinY, uWinW, uWinH],
      [uWin2X, uWinY, uWinW, uWinH],
    ].forEach(([wx, wy, ww, wh]) => {
      for (const ox of [-ww * 0.25, ww * 0.25]) {
        exteriorGroup.add(createBox(0.032, wh, 0.065, latticeMat, wx + ox, wy, zFront + 0.02));
      }
      for (const oy of [-wh * 0.25, wh * 0.25]) {
        exteriorGroup.add(createBox(ww, 0.032, 0.065, latticeMat, wx, wy + oy, zFront + 0.02));
      }
    });
  } else if (style === 'taiwan') {
    // Curved red-tile eave beam, ochre/red-brick trim & pair of glowing red Jiufen lanterns flanking the door
    const brickTrimMat = new THREE.MeshStandardMaterial({ color: '#9e4736', roughness: 0.72 });
    exteriorGroup.add(createBox(roofOverhangW + 0.34, 0.12, 0.14, brickTrimMat, INDOOR_CX - 0.15, TOTAL_H + 0.06, halfD + 0.66));
    exteriorGroup.add(createBox(INDOOR_W + WALL_T + 0.1, 0.48, 0.1, brickTrimMat, INDOOR_CX - WALL_T / 2, 0.24, zFront + 0.07));
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#d92c23',
      emissive: '#ff4928',
      emissiveIntensity: 1.65,
      roughness: 0.45,
    });
    const rodMat = new THREE.MeshStandardMaterial({ color: '#3b2418', roughness: 0.6 });
    const tasselMat = new THREE.MeshStandardMaterial({ color: '#d8ab4e', roughness: 0.5 });
    [-doorW / 2 - 0.3, doorW / 2 + 0.3].forEach((ox) => {
      const lx = doorCx + ox;
      const lz = halfD + WALL_T + 0.56;
      exteriorGroup.add(createBox(0.025, 0.26, 0.025, rodMat, lx, doorH + 0.18, lz));
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), lanternGlowMat);
      lantern.scale.set(0.95, 1.18, 0.95);
      lantern.position.set(lx, doorH - 0.02, lz);
      exteriorGroup.add(lantern);
      exteriorGroup.add(createBox(0.04, 0.18, 0.04, tasselMat, lx, doorH - 0.28, lz));
    });
  } else if (style === 'japan' || style === 'china') {
    const eaveAccentMat = new THREE.MeshStandardMaterial({
      color: style === 'china' ? '#a62f25' : '#5e412c',
      roughness: 0.55,
    });
    exteriorGroup.add(createBox(roofOverhangW + 0.28, 0.12, 0.14, eaveAccentMat, INDOOR_CX - 0.15, TOTAL_H + 0.06, halfD + 0.64));
  } else if (style === 'america') {
    exteriorGroup.add(createBox(0.14, doorH + 0.34, 0.14, options.trimMat, doorCx - doorW / 2 - 0.26, (doorH + 0.34) / 2, halfD + WALL_T + 0.62));
    exteriorGroup.add(createBox(0.14, doorH + 0.34, 0.14, options.trimMat, doorCx + doorW / 2 + 0.26, (doorH + 0.34) / 2, halfD + WALL_T + 0.62));
  }

  // Front outdoor street-facing garden fence & gate framing the yard from the street
  const fenceH = style === 'japan' || style === 'korea' ? 1.15 : 1.05;
  const gateX = OUTDOOR_CX - 0.35;
  const gateW = 1.25;
  const fZ = halfD + 0.08;
  const leftFenceW = Math.max(0.2, gateX - gateW / 2 - PARTITION_X);
  exteriorGroup.add(createBox(leftFenceW, fenceH, 0.16, options.wallBackMat, PARTITION_X + leftFenceW / 2, fenceH / 2 - 0.05, fZ));
  const rightFenceX1 = gateX + gateW / 2;
  const rightFenceW = Math.max(0.2, TOTAL_W / 2 - rightFenceX1);
  exteriorGroup.add(createBox(rightFenceW, fenceH, 0.16, options.wallBackMat, rightFenceX1 + rightFenceW / 2, fenceH / 2 - 0.05, fZ));
  exteriorGroup.add(createBox(0.24, fenceH + 0.38, 0.24, options.trimMat, gateX - gateW / 2 - 0.08, (fenceH + 0.38) / 2 - 0.05, fZ));
  exteriorGroup.add(createBox(0.24, fenceH + 0.38, 0.24, options.trimMat, gateX + gateW / 2 + 0.08, (fenceH + 0.38) / 2 - 0.05, fZ));

  group.add(exteriorGroup);

  // Weather system spanning the entire outdoor sector
  const outdoorWeather = createOutdoorWeather(OUTDOOR_CX, OUTDOOR_W, DIORAMA_D);
  group.add(outdoorWeather.group);

  return {
    group,
    exteriorGroup,
    outdoorWeather,
    setExteriorVisible(visible: boolean) {
      exteriorGroup.visible = visible;
    },
  };
}

/** Live outdoor Rain / Snow falling across the whole outdoor garden sector */
export interface OutdoorWeatherHandle {
  group: THREE.Group;
  update: (elapsed: number, timeOfDay: TimeOfDay, weather: WeatherType) => void;
}

export function createOutdoorWeather(cx: number, width: number, depth: number): OutdoorWeatherHandle {
  const group = new THREE.Group();
  group.position.set(cx, 0, 0);

  // Rain streaks
  const rainCount = 150;
  const rainPos = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 3] = (Math.random() - 0.5) * width;
    rainSeeds[i * 3 + 1] = Math.random() * 4.4;
    rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * depth;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#c4e0ff', transparent: true, opacity: 0.55 });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.visible = false;
  group.add(rain);

  // Snowflakes
  const snowCount = 140;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSeeds = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowSeeds[i * 3] = (Math.random() - 0.5) * width;
    snowSeeds[i * 3 + 1] = Math.random() * 4.4;
    snowSeeds[i * 3 + 2] = (Math.random() - 0.5) * depth;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({ color: '#f5f9ff', size: 0.08, transparent: true, opacity: 0.88 });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.visible = false;
  group.add(snow);

  // Clear-weather sunlit floating dust motes / fireflies at night
  const moteCount = 32;
  const motePos = new Float32Array(moteCount * 3);
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#ffe8a8',
    size: 0.075,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  return {
    group,
    update(_elapsed, _timeOfDay, _weather) {
      // Weather is now rendered uniformly across the entire neighborhood street in street.ts
    },
  };
}

/**
 * YouTube-grade cozy animated fireplace core:
 * - Split bark logs arranged over a cast-iron grate
 * - Pulsing red-orange shader ember bed
 * - 6 overlapping angled FBM flame planes with independent seeds
 * - Floating glowing sparks / embers with additive bloom
 * - Realistic multi-frequency flickering PointLight
 */
export interface FireClusterHandle {
  group: THREE.Group;
  light: THREE.PointLight;
  update: (elapsed: number, active: boolean, focused: boolean) => void;
}

export function createRealisticFire(options: {
  scale?: number;
  baseIntensity?: number;
  lightDistance?: number;
  emberCount?: number;
  withLogs?: boolean;
}): FireClusterHandle {
  const scale = options.scale ?? 1;
  const group = new THREE.Group();

  // Pulsing ash/ember bed
  const emberBedMat = createEmberBedMaterial();
  const emberBed = new THREE.Mesh(
    new THREE.CircleGeometry(0.46 * scale, 24),
    emberBedMat
  );
  emberBed.rotation.x = -Math.PI / 2;
  emberBed.position.y = 0.02;
  group.add(emberBed);

  // Stacked split logs + cast-iron grate
  if (options.withLogs !== false) {
    const barkMat = createBarkPBR();
    const logConfigs: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; len: number }> = [
      { x: -0.05, y: 0.09, z: 0.04, rx: 0, ry: 0.18, rz: Math.PI / 2, len: 0.72 },
      { x: 0.06, y: 0.11, z: -0.08, rx: 0.08, ry: -0.25, rz: Math.PI / 2, len: 0.68 },
      { x: -0.08, y: 0.19, z: -0.02, rx: 0, ry: 0.58, rz: 1.24, len: 0.58 },
      { x: 0.12, y: 0.18, z: 0.02, rx: 0, ry: -0.62, rz: -1.26, len: 0.54 },
    ];
    logConfigs.forEach((cfg) => {
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055 * scale, 0.068 * scale, cfg.len * scale, 10),
        barkMat
      );
      log.position.set(cfg.x * scale, cfg.y * scale, cfg.z * scale);
      log.rotation.set(cfg.rx, cfg.ry, cfg.rz);
      log.castShadow = true;
      group.add(log);
    });

    const ironMat = new THREE.MeshStandardMaterial({ color: '#1b1c20', metalness: 0.82, roughness: 0.48 });
    for (let i = -2; i <= 2; i++) {
      const bar = createBox(0.025 * scale, 0.028 * scale, 0.42 * scale, ironMat, i * 0.14 * scale, 0.05 * scale, 0.04 * scale);
      group.add(bar);
    }
    group.add(createBox(0.72 * scale, 0.03 * scale, 0.03 * scale, ironMat, 0, 0.06 * scale, 0.22 * scale));
  }

  // 4 overlapping flame tongues (optimized fill rate for smooth Chrome FPS)
  const flameMats: THREE.ShaderMaterial[] = [];
  const planeGeo = new THREE.PlaneGeometry(0.72 * scale, 0.88 * scale, 6, 8);
  const angles = [0, 0.78, -0.78, Math.PI / 2];
  angles.forEach((ang, idx) => {
    const mat = createFlameMaterial();
    mat.uniforms.uSeed.value = idx * 2.17;
    flameMats.push(mat);
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.position.set(
      (idx % 2 === 0 ? -0.05 : 0.05) * scale,
      0.38 * scale,
      ((idx % 3) - 1) * 0.04 * scale
    );
    mesh.rotation.y = ang;
    const hScale = idx < 2 ? 1.08 : 0.88;
    mesh.scale.set(idx < 2 ? 1.0 : 0.88, hScale, 1);
    group.add(mesh);
  });

  // Soft rising sparks / glowing embers
  const emberCount = Math.min(options.emberCount ?? 20, 20);
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberSeeds[i * 3] = (Math.random() - 0.5) * 0.55 * scale;
    emberSeeds[i * 3 + 1] = 0.5 + Math.random() * 0.95;
    emberSeeds[i * 3 + 2] = Math.random() * Math.PI * 2;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: '#ffcf6b',
    size: 0.048 * scale,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);

  // Warm flickering PointLight illuminating the entire hearth & room
  const baseInt = options.baseIntensity ?? 5.5;
  const light = new THREE.PointLight('#ff8c38', baseInt, options.lightDistance ?? 8.5, 1.45);
  light.position.set(0, 0.52 * scale, 0.35 * scale);
  group.add(light);

  let level = 1;

  return {
    group,
    light,
    update(elapsed, active, focused) {
      const target = active ? (focused ? 1.24 : 1.0) : 0.0;
      level += (target - level) * 0.09;

      emberBedMat.uniforms.uTime.value = elapsed;
      emberBedMat.uniforms.uIntensity.value = active ? (focused ? 1.35 : 1.0) : 0.05;

      flameMats.forEach((m, idx) => {
        m.uniforms.uTime.value = elapsed * (0.95 + idx * 0.04);
        m.uniforms.uIntensity.value = level * (idx < 2 ? 1.0 : 0.85);
      });

      const pos = emberGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        const x0 = emberSeeds[i * 3];
        const spd = emberSeeds[i * 3 + 1];
        const ph = emberSeeds[i * 3 + 2];
        const y = ((elapsed * spd * 0.65 + ph) % 1.35) * scale;
        const sway = Math.sin(elapsed * 2.8 + ph * 2.5) * 0.16 * scale;
        pos.setXYZ(i, x0 + sway, 0.15 * scale + y, Math.cos(elapsed * 2.1 + ph) * 0.12 * scale);
      }
      pos.needsUpdate = true;
      embers.visible = level > 0.06;
      emberMat.opacity = level * (focused ? 1 : 0.82);

      // Authentic multi-harmonic fireplace flash
      const flicker =
        0.78 +
        Math.sin(elapsed * 11.4) * 0.13 +
        Math.sin(elapsed * 23.7) * 0.09 +
        Math.cos(elapsed * 6.3) * 0.08 +
        Math.sin(elapsed * 37.1) * 0.04;
      light.intensity = baseInt * level * flicker * (focused ? 1.32 : 1.0);
    },
  };
}

/** Creates a stack of soft curling steam planes (great for hot springs, tea & coffee) */
export function createSteamPlumeCluster(
  count: number,
  radius: number,
  height: number,
  tintHex = '#eef4ff'
): { group: THREE.Group; update: (elapsed: number, opacity: number) => void } {
  const group = new THREE.Group();
  const mats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < count; i++) {
    const mat = createSteamMaterial(tintHex);
    mats.push(mat);
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 0.9, height, 4, 10),
      mat
    );
    const ang = (i / count) * Math.PI * 2;
    plane.position.set(Math.cos(ang) * radius * 0.25, height * 0.5, Math.sin(ang) * radius * 0.25);
    plane.rotation.y = ang * 0.85;
    group.add(plane);
  }
  return {
    group,
    update(elapsed, opacity) {
      mats.forEach((m, i) => {
        m.uniforms.uTime.value = elapsed + i * 1.37;
        m.uniforms.uOpacity.value = opacity;
      });
    },
  };
}

/** Realistic organic rock cluster for hot springs, ponds & firepits */
export function createRockRing(
  count: number,
  radiusX: number,
  radiusZ: number,
  material: THREE.Material,
  scaleBase = 0.28
): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(i * 3.1) * 0.08;
    const rx = Math.cos(a) * radiusX;
    const rz = Math.sin(a) * radiusZ;
    const r = scaleBase * (0.78 + ((i * 7) % 5) * 0.11);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), material);
    rock.scale.set(1.15 + (i % 3) * 0.18, 0.58 + (i % 2) * 0.2, 0.95 + ((i + 1) % 3) * 0.14);
    rock.position.set(rx, r * 0.36, rz);
    rock.rotation.set((i % 3) * 0.2, a, (i % 2) * 0.15);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  }
  return g;
}

/** Warm glowing outdoor string lights strung between two anchor points */
export function createStringLights(
  start: THREE.Vector3,
  end: THREE.Vector3,
  count: number
): { group: THREE.Group; update: (elapsed: number, active: boolean) => void } {
  const group = new THREE.Group();
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    p.y -= Math.sin(t * Math.PI) * 0.38;
    points.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 20, 0.014, 6, false),
    new THREE.MeshStandardMaterial({ color: '#1b1d21', roughness: 0.8 })
  );
  group.add(wire);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: '#ffbe63',
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const p = curve.getPoint(t);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bulbMat);
    bulb.position.copy(p).add(new THREE.Vector3(0, -0.06, 0));
    group.add(bulb);
  }
  const mid = curve.getPoint(0.5);
  const light = new THREE.PointLight('#ffcb77', 2.4, 7.5, 1.5);
  light.position.copy(mid).add(new THREE.Vector3(0, -0.25, 0));
  group.add(light);

  return {
    group,
    update(elapsed, active) {
      const p = 0.94 + Math.sin(elapsed * 2.2) * 0.06;
      bulbMat.emissiveIntensity = active ? 1.9 * p : 0.06;
      light.intensity = active ? 2.4 * p : 0;
    },
  };
}

/** Disposes geometries and materials recursively when swapping rooms */
export function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        for (const val of Object.values(m)) {
          if (val instanceof THREE.Texture) val.dispose();
        }
        m.dispose();
      });
    }
  });
}
