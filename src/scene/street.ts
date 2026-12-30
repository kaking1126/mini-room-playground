import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { HousingStyle, TimeOfDay, WeatherType } from '../types';
import { attachModel, createPolyHavenPBR } from './assets';
import { createBox, DIORAMA_D, HOUSE_PLACEMENTS, INDOOR_CX, localToWorld, OUTDOOR_CX } from './helpers';
import { createSkyGradientMaterial } from './shaders';

export interface StreetEnvironmentHandle {
  group: THREE.Group;
  carGroups: THREE.Group[];
  lampGroups: THREE.Group[];
  flashCarHonk: (carIndex: number) => void;
  setHoveredLamp: (lampIndex: number | null) => void;
  getHoveredLamp: () => number | null;
  update: (
    elapsed: number,
    timeOfDay: TimeOfDay,
    weather: WeatherType,
    activeHouseX?: number,
    isInside?: boolean
  ) => void;
}

const STREET_W = 76;
const LAMP_POSITIONS = [-28, -14, 0, 14, 28];

/** Procedural soft crescent moon texture (low brightness, clear moon shape, subtle craters) */
function createCrescentMoonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Outer pale silver-cream disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.clip();

  const grad = ctx.createRadialGradient(98, 110, 12, 128, 128, 114);
  grad.addColorStop(0, '#eef3fa');
  grad.addColorStop(0.55, '#c8d2e2');
  grad.addColorStop(1, '#98a6bd');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle lunar maria craters
  ctx.fillStyle = 'rgba(110, 124, 148, 0.28)';
  [
    [82, 106, 22],
    [104, 162, 18],
    [68, 148, 13],
    [118, 84, 14],
    [96, 128, 10],
  ].forEach(([mx, my, r]) => {
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft shadowed dark limb carving a crisp crescent silhouette
  const shadow = ctx.createRadialGradient(168, 112, 62, 162, 114, 102);
  shadow.addColorStop(0, '#090e1c');
  shadow.addColorStop(0.82, '#090e1c');
  shadow.addColorStop(0.95, 'rgba(9, 14, 28, 0.65)');
  shadow.addColorStop(1, 'rgba(9, 14, 28, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(166, 114, 98, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft additive headlight beam texture (zero extra PointLights!) */
function createHeadlightBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 32, 128, 32);
  grad.addColorStop(0, 'rgba(255, 240, 195, 0.48)');
  grad.addColorStop(0.45, 'rgba(255, 232, 175, 0.16)');
  grad.addColorStop(1, 'rgba(255, 232, 175, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(128, 0);
  ctx.lineTo(128, 64);
  ctx.lineTo(0, 46);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface CarActor {
  group: THREE.Group;
  lane: 0 | 1;
  dir: 1 | -1;
  speed: number;
  cooldown: number;
  active: boolean;
  honkTimer: number;
  beamMat: THREE.MeshBasicMaterial;
}

type CarVariant = 'sedan' | 'rack' | 'spoiler' | 'touring';

function createCarMesh(
  paintHex: string,
  beamTex: THREE.CanvasTexture,
  variant: CarVariant = 'sedan'
): { group: THREE.Group; beamMat: THREE.MeshBasicMaterial } {
  const car = new THREE.Group();
  const paintMat = new THREE.MeshStandardMaterial({
    color: paintHex,
    roughness: 0.3,
    metalness: 0.58,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1b2636',
    roughness: 0.14,
    metalness: 0.8,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#cfd5de',
    metalness: 0.9,
    roughness: 0.2,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.72 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#181a1f', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#c4cad3', metalness: 0.85, roughness: 0.26 });

  // Lower body chassis
  const chassis = new THREE.Mesh(new RoundedBoxGeometry(3.62, 0.58, 1.58, 2, 0.11), paintMat);
  chassis.position.y = 0.51;
  chassis.castShadow = true;
  car.add(chassis);

  // Sculpted painted greenhouse roof & sloped windshield/rear window profile
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.18, 0.0);
  cabinShape.lineTo(-0.78, 0.52);
  cabinShape.lineTo(0.56, 0.52);
  cabinShape.lineTo(1.02, 0.0);
  cabinShape.closePath();
  const cabinCore = new THREE.Mesh(
    new THREE.ExtrudeGeometry(cabinShape, { depth: 1.32, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }),
    glassMat
  );
  cabinCore.position.set(-0.08, 0.76, -0.66);
  car.add(cabinCore);

  // Painted roof cap & pillars framing the cabin
  const roofCap = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.08, 1.38, 2, 0.03), paintMat);
  roofCap.position.set(-0.19, 1.29, 0);
  car.add(roofCap);

  // Crisp sloped windshield & rear window frame trims
  const windshieldFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 1.34), paintMat);
  windshieldFrame.position.set(0.69, 1.03, 0);
  windshieldFrame.rotation.z = 0.72;
  const rearFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 1.34), paintMat);
  rearFrame.position.set(-1.05, 1.03, 0);
  rearFrame.rotation.z = -0.66;
  // Slightly recessed glass highlights on windshield & rear
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.54, 1.18), glassMat);
  frontGlass.position.set(0.71, 1.03, 0);
  frontGlass.rotation.z = 0.72;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.52, 1.18), glassMat);
  rearGlass.position.set(-1.07, 1.03, 0);
  rearGlass.rotation.z = -0.66;
  car.add(windshieldFrame, rearFrame, frontGlass, rearGlass);

  // Center B-pillar divider on each side
  [-0.7, 0.7].forEach((pz) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 0.05), darkTrimMat);
    pillar.position.set(-0.16, 1.03, pz);
    car.add(pillar);
  });

  // Left & right side mirrors
  [-0.86, 0.86].forEach((mz) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.12), darkTrimMat);
    stalk.position.set(0.66, 0.86, mz * 0.94);
    const housing = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.1, 0.16, 1, 0.02), paintMat);
    housing.position.set(0.65, 0.87, mz * 1.03);
    car.add(stalk, housing);
  });

  // Front grille & chrome bumper accents
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.68), darkTrimMat);
  grille.position.set(1.81, 0.48, 0);
  const grilleSlats = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.64), chromeMat);
  grilleSlats.position.set(1.815, 0.52, 0);
  const frontBumper = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.11, 1.54, 1, 0.03), chromeMat);
  frontBumper.position.set(1.81, 0.32, 0);
  const rearBumper = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.11, 1.54, 1, 0.03), chromeMat);
  rearBumper.position.set(-1.81, 0.32, 0);
  car.add(grille, grilleSlats, frontBumper, rearBumper);

  // Rear license plate strip
  const plateMat = new THREE.MeshStandardMaterial({ color: '#ece8d8', roughness: 0.5 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.36), plateMat);
  plate.position.set(-1.82, 0.49, 0);
  car.add(plate);

  // Style variety: roof rack on 'rack' car, sleek trunk spoiler on 'spoiler' car
  if (variant === 'rack') {
    [-0.5, 0.5].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.05, 0.06), darkTrimMat);
      rail.position.set(-0.2, 1.36, rz);
      car.add(rail);
    });
    [-0.6, -0.2, 0.2].forEach((rx) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 1.06), chromeMat);
      bar.position.set(rx, 1.39, 0);
      car.add(bar);
    });
  } else if (variant === 'spoiler') {
    const wing = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.045, 1.34, 1, 0.01), paintMat);
    wing.position.set(-1.66, 0.94, 0);
    wing.rotation.z = -0.14;
    [-0.44, 0.44].forEach((sz) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.05), darkTrimMat);
      strut.position.set(-1.63, 0.85, sz);
      car.add(strut);
    });
    car.add(wing);
  }

  // 4 wheels with hubcaps
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.24, 10);
  rimGeo.rotateX(Math.PI / 2);
  [
    [-1.1, 0.77],
    [1.1, 0.77],
    [-1.1, -0.77],
    [1.1, -0.77],
  ].forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(wx, 0.32, wz);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(wx, 0.32, wz);
    car.add(tire, rim);
  });

  // Glowing front headlights (car faces +X in local space)
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fff4d4',
    emissive: '#ffe4a3',
    emissiveIntensity: 2.6,
  });
  [-0.54, 0.54].forEach((hz) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.28), headMat);
    h.position.set(1.8, 0.53, hz);
    car.add(h);
  });

  // Glowing red rear taillights
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ff4b3b',
    emissive: '#ff2e1f',
    emissiveIntensity: 2.2,
  });
  [-0.54, 0.54].forEach((tz) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.3), tailMat);
    t.position.set(-1.8, 0.54, tz);
    car.add(t);
  });

  // Soft additive headlight beam projected on the road (no dynamic PointLight cost!)
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.2), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(4.3, 0.04, 0);
  car.add(beam);

  return { group: car, beamMat };
}

/**
 * Symmetric 8-house two-sided avenue holding 4 houses on the North side and 4 facing them on the South:
 *   North (z=0, rotY=0):       Japan (-21) | China (-7) | Korea (+7) | Taiwan (+21)
 *   South (z=17.9, rotY=PI):   France (-21) | England (-7) | Germany (+7) | America (+21)
 * Includes starry night sky dome, soft crescent moon, full-street Rain/Snow/Fireflies,
 * dual-side streetlamps, and random passing cars.
 */
export function createStreetEnvironment(): StreetEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'neighborhood_street';

  // === Smooth Starry Night Sky Dome (zero blocky shader patches) ===
  const skyMat = createSkyGradientMaterial('#070d1f', '#1c2c4a');
  skyMat.uniforms.uStars.value = 0.0;
  skyMat.side = THREE.BackSide;
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 24, 16), skyMat);
  group.add(skyDome);

  // Real crisp pinpoint starfield on upper sky hemisphere
  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.18 + Math.random() * 0.82); // upper hemisphere only
    const r = 145;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: '#dce8ff',
    size: 0.65,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    fog: false,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Soft low-brightness crescent moon clearly visible above the skyline
  const moonTex = createCrescentMoonTexture();
  const moonMat = new THREE.MeshBasicMaterial({
    map: moonTex,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.5), moonMat);
  moon.position.set(-3.0, 26.0, -68.0);
  group.add(moon);

  // Wide earth/grass lot spanning far to avoid dark horizon cutoffs (covers z in [-20, +38] and beyond)
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#1d261a',
    roughness: 0.96,
    metalness: 0.0,
  });
  const groundLot = new THREE.Mesh(new THREE.PlaneGeometry(220, 180), grassMat);
  groundLot.rotation.x = -Math.PI / 2;
  groundLot.position.set(0, -0.46, 9.0);
  groundLot.receiveShadow = true;
  group.add(groundLot);

  // Paved asphalt road centered at z=8.95, width=6.4 (z in [5.75, 12.15])
  const asphaltMat = createPolyHavenPBR('asphalt', {
    repeatX: 14,
    repeatY: 1.6,
    normalScale: 0.95,
    roughness: 0.92,
  });
  const road = new THREE.Mesh(new THREE.BoxGeometry(STREET_W + 16, 0.14, 6.4), asphaltMat);
  road.position.set(0, -0.42, 8.95);
  road.receiveShadow = true;
  group.add(road);

  // Dashed yellow-cream center lane markings at z=8.95
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#e6d8a8',
    roughness: 0.85,
  });
  for (let x = -STREET_W / 2 - 4; x <= STREET_W / 2 + 4; x += 2.8) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.02, 0.16), stripeMat);
    dash.position.set(x, -0.34, 8.95);
    dash.receiveShadow = true;
    group.add(dash);
  }

  // Raised concrete curbs on both sides of the street (North z=5.65, South z=12.25)
  const curbMat = new THREE.MeshStandardMaterial({ color: '#9c988f', roughness: 0.9 });
  const northCurb = createBox(STREET_W + 16, 0.24, 0.28, curbMat, 0, -0.34, 5.65);
  northCurb.castShadow = false;
  const southCurb = createBox(STREET_W + 16, 0.24, 0.28, curbMat, 0, -0.34, 12.25);
  southCurb.castShadow = false;
  group.add(northCurb, southCurb);

  // Textured cobblestone sidewalks on BOTH sides (North z=4.55 [3.55..5.55], South z=13.35 [12.35..14.35])
  const sidewalkMat = createPolyHavenPBR('sidewalk', {
    repeatX: 22,
    repeatY: 1.0,
    normalScale: 1.1,
    roughness: 0.88,
  });
  const northSidewalk = createBox(STREET_W + 16, 0.18, 2.0, sidewalkMat, 0, -0.35, 4.55);
  northSidewalk.castShadow = false;
  const southSidewalk = createBox(STREET_W + 16, 0.18, 2.0, sidewalkMat, 0, -0.35, 13.35);
  southSidewalk.castShadow = false;
  group.add(northSidewalk, southSidewalk);

  // Front stone walkways connecting sidewalks to ALL 8 houses' front doors & garden gates
  (Object.keys(HOUSE_PLACEMENTS) as HousingStyle[]).forEach((style) => {
    const doorW = localToWorld(style, [INDOOR_CX - 0.85, -0.3, DIORAMA_D / 2 + 0.55]);
    const walkToDoor = createBox(1.85, 0.12, 1.35, sidewalkMat, doorW.x, doorW.y, doorW.z);
    walkToDoor.castShadow = false;
    const gateW = localToWorld(style, [OUTDOOR_CX - 0.35, -0.3, DIORAMA_D / 2 + 0.55]);
    const walkToGarden = createBox(1.35, 0.12, 1.35, sidewalkMat, gateW.x, gateW.y, gateW.z);
    walkToGarden.castShadow = false;
    group.add(walkToDoor, walkToGarden);
  });

  // 10 streetlamps (5 North at z=5.18, 5 South at z=12.72) wrapped in raycastable lampGroups
  const lampGroups: THREE.Group[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  const lampCoords: Array<{ x: number; z: number; side: 'north' | 'south' }> = [];
  let hoveredLampIndex: number | null = null;

  LAMP_POSITIONS.forEach((lx) => {
    lampCoords.push({ x: lx, z: 5.18, side: 'north' });
    lampCoords.push({ x: lx, z: 12.72, side: 'south' });
  });

  lampCoords.forEach(({ x: lx, z: lz, side }) => {
    const lg = new THREE.Group();
    lg.position.set(lx, -0.26, lz);
    attachModel('street_lamp_01', {
      targetHeight: 4.15,
      pos: [0, 0, 0],
      rotY: side === 'north' ? 0 : Math.PI,
      parent: lg,
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: '#ffbc5e',
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    lampBulbs.push(bulbMat);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), bulbMat);
    glow.position.set(0, 3.81, 0);
    lg.add(glow);

    // Invisible wide hit cylinder so hovering any part of the streetlamp feels effortless
    const hitCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 4.3, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitCyl.position.set(0, 2.15, 0);
    lg.add(hitCyl);

    group.add(lg);
    lampGroups.push(lg);

    const light = new THREE.PointLight('#ffbd63', 0, 16, 1.4);
    light.position.set(lx, 3.4, lz + (side === 'north' ? 0.1 : -0.1));
    lampLights.push(light);
    group.add(light);
  });

  // Sidewalk benches on both sides between houses
  [-14.5, 14.5].forEach((bx) => {
    attachModel('painted_wooden_bench', {
      targetSpan: 1.85,
      pos: [bx, -0.26, 4.12],
      rotY: 0,
      parent: group,
    });
    attachModel('painted_wooden_bench', {
      targetSpan: 1.85,
      pos: [bx, -0.26, 13.78],
      rotY: Math.PI,
      parent: group,
    });
  });

  // === Random Passing Cars (4-car pool across 2 lanes: Westbound z=7.55, Eastbound z=10.35) ===
  const beamTex = createHeadlightBeamTexture();
  const carColors = ['#2c3e55', '#6e2629', '#8d949c', '#2d4a3a'];
  const carVariants: CarVariant[] = ['sedan', 'spoiler', 'rack', 'touring'];
  const cars: CarActor[] = carColors.map((col, idx) => {
    const lane: 0 | 1 = idx % 2 === 0 ? 0 : 1;
    const dir: 1 | -1 = lane === 0 ? 1 : -1;
    const { group: mesh, beamMat } = createCarMesh(col, beamTex, carVariants[idx]);
    mesh.position.set(
      dir === 1 ? -44 : 44,
      -0.35,
      lane === 0 ? 10.35 : 7.55
    );
    mesh.rotation.y = dir === 1 ? 0 : Math.PI;
    mesh.visible = false;
    group.add(mesh);

    return {
      group: mesh,
      lane,
      dir,
      speed: 6.4 + Math.random() * 4.0,
      cooldown: 0.6 + idx * 1.9,
      active: false,
      honkTimer: 0,
      beamMat,
    };
  });
  const carGroups = cars.map((c) => c.group);

  // === Optimized Full-Street Weather System (z in [-6, +24]) ===
  const rainCount = 650;
  const rainPos = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 3] = (Math.random() - 0.5) * STREET_W;
    rainSeeds[i * 3 + 1] = Math.random() * 11.5;
    rainSeeds[i * 3 + 2] = -6 + Math.random() * 30;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#c4deff',
    transparent: true,
    opacity: 0.5,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  group.add(rainLines);

  const snowCount = 620;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSeeds = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowSeeds[i * 3] = (Math.random() - 0.5) * STREET_W;
    snowSeeds[i * 3 + 1] = Math.random() * 11.5;
    snowSeeds[i * 3 + 2] = -6 + Math.random() * 30;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: '#f2f7ff',
    size: 0.095,
    transparent: true,
    opacity: 0.88,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  group.add(snowPoints);

  // Subtle warm night fireflies when clear
  const fireflyCount = 84;
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflySeeds = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    fireflySeeds[i * 3] = (Math.random() - 0.5) * STREET_W;
    fireflySeeds[i * 3 + 1] = 0.5 + Math.random() * 4.5;
    fireflySeeds[i * 3 + 2] = -6 + Math.random() * 30;
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  const fireflyMat = new THREE.PointsMaterial({
    color: '#ffdf88',
    size: 0.085,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  group.add(fireflies);

  let lastElapsed = 0;

  return {
    group,
    carGroups,
    lampGroups,
    flashCarHonk(carIndex: number) {
      const car = cars[carIndex];
      if (car && car.active) {
        car.honkTimer = 0.45;
      }
    },
    setHoveredLamp(lampIndex: number | null) {
      hoveredLampIndex = lampIndex;
    },
    getHoveredLamp() {
      return hoveredLampIndex;
    },
    update(elapsed, _timeOfDay, weather, activeHouseX = -21, isInside = false) {
      const dt = Math.min(Math.max(elapsed - lastElapsed, 0), 0.05);
      lastElapsed = elapsed;

      skyMat.uniforms.uTime.value = elapsed;
      moon.position.x = activeHouseX * 0.65 - 3;

      // Keep ALL lamp PointLights permanently visible=true (zero shader recompile!)
      // Light the nearest lamp on both the North and South sidewalks to illuminate both rows
      let nearestNorthIdx = 0;
      let nearestNorthDist = Infinity;
      let nearestSouthIdx = 1;
      let nearestSouthDist = Infinity;
      lampCoords.forEach(({ x: lx, side }, i) => {
        const d = Math.abs(lx - activeHouseX);
        if (side === 'north' && d < nearestNorthDist) {
          nearestNorthDist = d;
          nearestNorthIdx = i;
        } else if (side === 'south' && d < nearestSouthDist) {
          nearestSouthDist = d;
          nearestSouthIdx = i;
        }
      });

      // Only the hovered/tapped streetlamp flashes; all other lamps stay steady
      lampLights.forEach((l, i) => {
        const isHovered = hoveredLampIndex === i;
        if (isHovered) {
          const strobe = Math.sin(elapsed * 28) > 0 ? 1 : 0.08;
          l.intensity = 10.5 * strobe;
        } else {
          l.intensity = !isInside && (i === nearestNorthIdx || i === nearestSouthIdx) ? 6.2 : 0;
        }
      });
      lampBulbs.forEach((b, i) => {
        if (hoveredLampIndex === i) {
          const strobe = Math.sin(elapsed * 28) > 0 ? 4.2 : 0.25;
          b.emissiveIntensity = strobe;
        } else {
          b.emissiveIntensity = 2.1;
        }
      });

      // Animate random passing cars + honk headlight flash & hop
      for (const car of cars) {
        if (!car.active) {
          car.cooldown -= dt;
          if (car.cooldown <= 0) {
            car.active = true;
            car.group.visible = true;
            car.speed = 6.0 + Math.random() * 4.5;
            car.group.position.x = car.dir === 1 ? -44 : 44;
          }
          continue;
        }
        car.group.position.x += car.dir * car.speed * dt;
        if (car.honkTimer > 0) {
          car.honkTimer = Math.max(0, car.honkTimer - dt);
          const hop = Math.sin((car.honkTimer / 0.45) * Math.PI * 2) * 0.09;
          car.group.position.y = -0.35 + Math.abs(hop);
          car.beamMat.opacity = 1.0;
        } else {
          car.group.position.y = -0.35;
          car.beamMat.opacity = 0.72;
        }
        if (Math.abs(car.group.position.x) > 45) {
          car.active = false;
          car.group.visible = false;
          car.honkTimer = 0;
          car.cooldown = 1.5 + Math.random() * 5.0;
        }
      }

      // Wet reflective street surface during rain
      const isRain = weather === 'rain';
      const isSnow = weather === 'snow';
      asphaltMat.roughness = isRain ? 0.42 : 0.92;
      sidewalkMat.roughness = isRain ? 0.48 : 0.88;

      rainLines.visible = isRain;
      snowPoints.visible = isSnow;
      fireflies.visible = !isRain && !isSnow;

      if (isRain) {
        const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const sx = rainSeeds[i * 3];
          const sy = rainSeeds[i * 3 + 1];
          const sz = rainSeeds[i * 3 + 2];
          const y = 11.5 - ((elapsed * 10.5 + sy) % 11.5);
          const x = sx - ((elapsed * 0.8 + sy) % 0.45);
          attr.setXYZ(i * 2, x, y, sz);
          attr.setXYZ(i * 2 + 1, x - 0.07, y - 0.52, sz);
        }
        attr.needsUpdate = true;
      } else if (isSnow) {
        const attr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          const sx = snowSeeds[i * 3];
          const sy = snowSeeds[i * 3 + 1];
          const sz = snowSeeds[i * 3 + 2];
          const y = 11.5 - ((elapsed * 1.15 + sy) % 11.5);
          const x = sx + Math.sin(elapsed * 1.1 + sy * 2.5) * 0.32;
          const z = sz + Math.cos(elapsed * 0.9 + sx * 0.4) * 0.16;
          attr.setXYZ(i, x, y, z);
        }
        attr.needsUpdate = true;
      } else {
        const attr = fireflyGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < fireflyCount; i++) {
          const sx = fireflySeeds[i * 3];
          const sy = fireflySeeds[i * 3 + 1];
          const sz = fireflySeeds[i * 3 + 2];
          attr.setXYZ(
            i,
            sx + Math.sin(elapsed * 0.65 + i) * 0.45,
            sy + Math.sin(elapsed * 1.1 + i * 1.7) * 0.28,
            sz + Math.cos(elapsed * 0.55 + i) * 0.35
          );
        }
        attr.needsUpdate = true;
      }
    },
  };
}
