import * as THREE from 'three';
import type { TimeOfDay, WeatherType } from '../types';
import { attachModel, createPolyHavenPBR } from './assets';
import { createBox, DIORAMA_D, HOUSE_X, INDOOR_CX, OUTDOOR_CX } from './helpers';

export interface StreetEnvironmentHandle {
  group: THREE.Group;
  update: (elapsed: number, timeOfDay: TimeOfDay, weather: WeatherType) => void;
}

const STREET_W = 76;

/**
 * Continuous 4-house residential street block holding all 4 two-story houses side-by-side:
 *   Japanese (-21) | Chinese (-7) | European (+7) | American (+21)
 * Includes full-street Rain, Snow & Night Fireflies spanning x in [-38, +38].
 */
export function createStreetEnvironment(): StreetEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'neighborhood_street';

  // Wide earth/grass lot spanning all 4 houses
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#1d261a',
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
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    lampBulbs.push(bulbMat);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bulbMat);
    glow.position.set(lx, 3.55, 4.45);
    group.add(glow);

    const light = new THREE.PointLight('#ffbd63', 6.5, 16, 1.4);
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

  // === Full-Street Weather System (x in [-38, +38], z in [-6, +16], y in [0, 11.5]) ===
  const rainCount = 900;
  const rainPos = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 3] = (Math.random() - 0.5) * STREET_W;
    rainSeeds[i * 3 + 1] = Math.random() * 11.5;
    rainSeeds[i * 3 + 2] = -6 + Math.random() * 22;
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

  const snowCount = 850;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSeeds = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowSeeds[i * 3] = (Math.random() - 0.5) * STREET_W;
    snowSeeds[i * 3 + 1] = Math.random() * 11.5;
    snowSeeds[i * 3 + 2] = -6 + Math.random() * 22;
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

  // Subtle warm night fireflies drifting across yards & sidewalk when clear
  const fireflyCount = 90;
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflySeeds = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    fireflySeeds[i * 3] = (Math.random() - 0.5) * STREET_W;
    fireflySeeds[i * 3 + 1] = 0.5 + Math.random() * 4.5;
    fireflySeeds[i * 3 + 2] = -4 + Math.random() * 14;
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

  return {
    group,
    update(elapsed, _timeOfDay, weather) {
      const flicker = 0.96 + Math.sin(elapsed * 2.4) * 0.04;
      lampLights.forEach((l) => {
        l.intensity = 6.5 * flicker;
      });
      lampBulbs.forEach((b) => {
        b.emissiveIntensity = 2.1 * flicker;
      });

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
