import * as THREE from 'three';
import type { TimeOfDay } from '../types';
import { attachModel, createPolyHavenPBR } from './assets';
import { createBox, DIORAMA_D, HOUSE_X, INDOOR_CX, OUTDOOR_CX } from './helpers';

export interface StreetEnvironmentHandle {
  group: THREE.Group;
  update: (elapsed: number, timeOfDay: TimeOfDay) => void;
}

const STREET_W = 76;

/**
 * Continuous 4-house residential street block holding all 4 two-story houses side-by-side:
 *   Japanese (-21) | Chinese (-7) | European (+7) | American (+21)
 */
export function createStreetEnvironment(): StreetEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'neighborhood_street';

  // Wide earth/grass lot spanning all 4 houses
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#3f5236',
    roughness: 0.96,
    metalness: 0.0,
  });
  const groundLot = new THREE.Mesh(new THREE.PlaneGeometry(STREET_W + 16, 36), grassMat);
  groundLot.rotation.x = -Math.PI / 2;
  groundLot.position.set(0, -0.46, 1.5);
  groundLot.receiveShadow = true;
  group.add(groundLot);

  // Paved asphalt road
  const asphaltMat = createPolyHavenPBR('asphalt', {
    repeatX: 14,
    repeatY: 1.6,
    normalScale: 0.95,
    roughness: 0.92,
  });
  const road = new THREE.Mesh(new THREE.BoxGeometry(STREET_W + 16, 0.14, 6.4), asphaltMat);
  road.position.set(0, -0.42, 7.4);
  road.receiveShadow = true;
  group.add(road);

  // Dashed yellow-cream center lane markings
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#e6d8a8',
    roughness: 0.85,
  });
  for (let x = -STREET_W / 2 - 4; x <= STREET_W / 2 + 4; x += 2.8) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.02, 0.16), stripeMat);
    dash.position.set(x, -0.34, 7.4);
    dash.receiveShadow = true;
    group.add(dash);
  }

  // Raised concrete curbs on both sides of the street
  const curbMat = new THREE.MeshStandardMaterial({ color: '#9c988f', roughness: 0.9 });
  const curb = createBox(STREET_W + 16, 0.24, 0.28, curbMat, 0, -0.34, 4.12);
  curb.castShadow = false;
  const farCurb = createBox(STREET_W + 16, 0.22, 0.28, curbMat, 0, -0.35, 10.68);
  farCurb.castShadow = false;
  group.add(curb, farCurb);

  // Textured cobblestone sidewalk
  const sidewalkMat = createPolyHavenPBR('sidewalk', {
    repeatX: 22,
    repeatY: 1.0,
    normalScale: 1.1,
    roughness: 0.88,
  });
  const sidewalk = createBox(STREET_W + 16, 0.18, 2.0, sidewalkMat, 0, -0.35, 5.05);
  sidewalk.castShadow = false;
  group.add(sidewalk);

  // Front stone walkways connecting sidewalk to EVERY house's front door & garden gate
  Object.values(HOUSE_X).forEach((hx) => {
    const walkToDoor = createBox(1.85, 0.12, 1.85, sidewalkMat, hx + INDOOR_CX - 0.85, -0.3, DIORAMA_D / 2 + 0.85);
    walkToDoor.castShadow = false;
    const walkToGarden = createBox(1.35, 0.12, 1.85, sidewalkMat, hx + OUTDOOR_CX - 0.35, -0.3, DIORAMA_D / 2 + 0.85);
    walkToGarden.castShadow = false;
    group.add(walkToDoor, walkToGarden);
  });

  // 5 streetlamps evenly spaced along the sidewalk
  const lampLights: THREE.PointLight[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  [-28, -14, 0, 14, 28].forEach((lx) => {
    attachModel('street_lamp_01', {
      targetHeight: 4.15,
      pos: [lx, -0.26, 4.45],
      rotY: 0,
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
    glow.position.set(lx, 3.55, 4.45);
    group.add(glow);

    const light = new THREE.PointLight('#ffbd63', 4.8, 14, 1.45);
    light.position.set(lx, 3.4, 4.55);
    lampLights.push(light);
    group.add(light);
  });

  // Sidewalk benches between houses
  [-14.5, 14.5].forEach((bx) => {
    attachModel('painted_wooden_bench', {
      targetSpan: 1.85,
      pos: [bx, -0.26, 5.15],
      rotY: Math.PI,
      parent: group,
    });
  });

  return {
    group,
    update(elapsed, timeOfDay) {
      const isDark = timeOfDay === 'night';
      const isSunset = timeOfDay === 'sunset';
      const lampMult = isDark ? 1.4 : isSunset ? 0.95 : 0.08;
      const flicker = 0.96 + Math.sin(elapsed * 2.4) * 0.04;

      lampLights.forEach((l) => {
        l.intensity = 4.8 * lampMult * flicker;
      });
      lampBulbs.forEach((b) => {
        b.emissiveIntensity = (isDark ? 2.2 : isSunset ? 1.65 : 0.15) * flicker;
      });
      grassMat.color.set(isDark ? '#1d261a' : isSunset ? '#3a422b' : '#4d663f');
    },
  };
}
