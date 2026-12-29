import * as THREE from 'three';
import type { TimeOfDay } from '../types';
import { attachModel, createPolyHavenPBR } from './assets';
import { createBox, DIORAMA_D, INDOOR_CX, OUTDOOR_CX } from './helpers';

export interface StreetEnvironmentHandle {
  group: THREE.Group;
  update: (elapsed: number, timeOfDay: TimeOfDay) => void;
}

/**
 * Grounded residential neighborhood street wrapping the full house diorama:
 * - Wide earth/grass apron around the lot
 * - Paved asphalt road with dashed center lane markings
 * - Raised concrete curb & cobblestone sidewalk
 * - Stone walkway leading directly to the front door and garden gate
 * - Two Poly Haven street lamps that glow automatically at sunset/night
 * - Sidewalk bench & neighboring pitched-roof houses on left and right
 */
export function createStreetEnvironment(): StreetEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'neighborhood_street';

  // Wide ground lot
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#3f5236',
    roughness: 0.96,
    metalness: 0.0,
  });
  const groundLot = new THREE.Mesh(new THREE.PlaneGeometry(42, 30), grassMat);
  groundLot.rotation.x = -Math.PI / 2;
  groundLot.position.set(0, -0.46, 1.5);
  groundLot.receiveShadow = true;
  group.add(groundLot);

  // Paved asphalt street
  const asphaltMat = createPolyHavenPBR('asphalt', {
    repeatX: 7,
    repeatY: 1.6,
    normalScale: 0.95,
    roughness: 0.92,
  });
  const road = new THREE.Mesh(new THREE.BoxGeometry(42, 0.14, 6.4), asphaltMat);
  road.position.set(0, -0.42, 6.9);
  road.receiveShadow = true;
  group.add(road);

  // Crisp painted dashed center lane lines
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#e6d8a8',
    roughness: 0.85,
  });
  for (let x = -18; x <= 18; x += 2.8) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.02, 0.16), stripeMat);
    dash.position.set(x, -0.34, 6.9);
    dash.receiveShadow = true;
    group.add(dash);
  }

  // Raised concrete curb along street edge
  const curbMat = new THREE.MeshStandardMaterial({ color: '#9c988f', roughness: 0.9 });
  const curb = createBox(42, 0.24, 0.28, curbMat, 0, -0.34, 3.62);
  curb.castShadow = false;
  group.add(curb);

  // Opposite-side curb for street completeness
  const farCurb = createBox(42, 0.22, 0.28, curbMat, 0, -0.35, 10.18);
  farCurb.castShadow = false;
  group.add(farCurb);

  // Textured cobblestone sidewalk
  const sidewalkMat = createPolyHavenPBR('sidewalk', {
    repeatX: 12,
    repeatY: 1.0,
    normalScale: 1.1,
    roughness: 0.88,
  });
  const sidewalk = createBox(42, 0.18, 1.95, sidewalkMat, 0, -0.35, 4.55);
  sidewalk.castShadow = false;
  group.add(sidewalk);

  // Front stone walkways connecting sidewalk directly to front door and garden gate
  const walkToDoor = createBox(1.85, 0.12, 1.45, sidewalkMat, INDOOR_CX - 0.85, -0.3, DIORAMA_D / 2 + 0.65);
  walkToDoor.castShadow = false;
  const walkToGarden = createBox(1.35, 0.12, 1.45, sidewalkMat, OUTDOOR_CX - 0.35, -0.3, DIORAMA_D / 2 + 0.65);
  walkToGarden.castShadow = false;
  group.add(walkToDoor, walkToGarden);

  // Streetlamps along sidewalk
  const lampLights: THREE.PointLight[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  [-7.2, 7.2].forEach((lx) => {
    attachModel('street_lamp_01', {
      targetHeight: 3.85,
      pos: [lx, -0.26, 3.95],
      rotY: lx < 0 ? 0.2 : -0.2,
      parent: group,
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: '#ffbc5e',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    lampBulbs.push(bulbMat);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bulbMat);
    glow.position.set(lx, 3.25, 3.95);
    group.add(glow);

    const light = new THREE.PointLight('#ffbd63', 4.5, 13, 1.5);
    light.position.set(lx, 3.15, 4.05);
    lampLights.push(light);
    group.add(light);
  });

  // Sidewalk bench
  attachModel('painted_wooden_bench', {
    targetSpan: 1.85,
    pos: [5.75, -0.26, 4.52],
    rotY: Math.PI,
    parent: group,
  });

  // Neighboring house silhouettes on left & right to complete the residential block
  const neighborWindowMats: THREE.MeshStandardMaterial[] = [];
  const buildNeighborHouse = (cx: number, wallColor: string, roofColor: string, height: number) => {
    const nh = new THREE.Group();
    nh.position.set(cx, -0.45, -0.6);

    const w = 7.4;
    const d = 6.2;
    const wallMat = createPolyHavenPBR('clay_plaster', {
      repeatX: 2.2,
      repeatY: 1.5,
      colorTint: wallColor,
      normalScale: 0.65,
    });
    const roofMat = createPolyHavenPBR('roof_tiles', {
      repeatX: 3.5,
      repeatY: 2.0,
      colorTint: roofColor,
      normalScale: 0.9,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#3b332d', roughness: 0.8 });

    // Body
    nh.add(createBox(w, height, d, wallMat, 0, height / 2, 0));
    // Foundation plinth
    nh.add(createBox(w + 0.25, 0.36, d + 0.25, new THREE.MeshStandardMaterial({ color: '#4d4a46', roughness: 0.9 }), 0, 0.18, 0));

    // Pitched gable roof
    const sLen = d * 0.62;
    const frontSlope = createBox(w + 0.7, 0.16, sLen, roofMat, 0, height + 0.85, d * 0.24);
    frontSlope.rotation.x = 0.44;
    const backSlope = createBox(w + 0.7, 0.16, sLen, roofMat, 0, height + 0.85, -d * 0.24);
    backSlope.rotation.x = -0.44;
    nh.add(frontSlope, backSlope);
    nh.add(createBox(w + 0.8, 0.18, 0.22, trimMat, 0, height + 1.65, 0));

    // Warm-glowing street-facing windows
    const winMat = new THREE.MeshStandardMaterial({
      color: '#ffdfad',
      emissive: '#ffaa4a',
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    neighborWindowMats.push(winMat);
    [-2.0, 2.0].forEach((wx) => {
      const frame = createBox(1.38, 1.48, 0.14, trimMat, wx, height * 0.56, d / 2 + 0.04);
      const pane = createBox(1.16, 1.24, 0.16, winMat, wx, height * 0.56, d / 2 + 0.05);
      nh.add(frame, pane);
    });

    // Entry door
    nh.add(createBox(1.18, 2.2, 0.16, trimMat, 0, 1.1, d / 2 + 0.05));

    group.add(nh);
  };

  buildNeighborHouse(-12.4, '#c7b9a4', '#4d443d', 3.75);
  buildNeighborHouse(12.6, '#b8b2a6', '#3d454c', 3.55);

  return {
    group,
    update(elapsed, timeOfDay) {
      const isDark = timeOfDay === 'night';
      const isSunset = timeOfDay === 'sunset';
      const lampMult = isDark ? 1.35 : isSunset ? 0.95 : 0.08;
      const flicker = 0.96 + Math.sin(elapsed * 2.4) * 0.04;

      lampLights.forEach((l) => {
        l.intensity = 4.8 * lampMult * flicker;
      });
      lampBulbs.forEach((b) => {
        b.emissiveIntensity = (isDark ? 2.2 : isSunset ? 1.65 : 0.15) * flicker;
      });
      neighborWindowMats.forEach((m) => {
        m.emissiveIntensity = isDark ? 1.1 : isSunset ? 0.72 : 0.08;
      });
      grassMat.color.set(isDark ? '#1d261a' : isSunset ? '#3a422b' : '#4d663f');
    },
  };
}
