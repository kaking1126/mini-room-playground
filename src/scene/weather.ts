import * as THREE from 'three';
import { TIME_PRESETS } from '../data/styles';
import type { TimeOfDay, WeatherType } from '../types';
import { createSkyGradientMaterial } from './shaders';

export interface WindowBackdropHandle {
  group: THREE.Group;
  setState: (timeOfDay: TimeOfDay, weather: WeatherType) => void;
  update: (elapsed: number, timeOfDay: TimeOfDay, weather: WeatherType) => void;
}

/**
 * Exterior recessed diorama box visible through a room's back wall window.
 * Includes sky gradient shader, stars at night, sun/moon disc, cultural scenery slot,
 * and animated Rain / Snow particles.
 */
export function createWindowBackdrop(options: {
  cx: number;
  cy: number;
  width: number;
  height: number;
  depth?: number;
  sceneryBuilder: (group: THREE.Group) => void;
}): WindowBackdropHandle {
  const depth = options.depth ?? 1.1;
  const group = new THREE.Group();
  group.position.set(options.cx, options.cy, -3.24 - depth / 2);

  // Sky plane
  const skyMat = createSkyGradientMaterial(
    TIME_PRESETS.morning.skyTop,
    TIME_PRESETS.morning.skyBottom
  );
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(options.width + 0.6, options.height + 0.6),
    skyMat
  );
  skyPlane.position.z = -depth / 2 + 0.04;
  group.add(skyPlane);

  // Celestial orb (sun / moon)
  const orbMat = new THREE.MeshBasicMaterial({ color: '#fff2cc' });
  const orb = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), orbMat);
  orb.position.set(options.width * 0.22, options.height * 0.24, -depth / 2 + 0.07);
  group.add(orb);

  // Dark housing enclosure so exterior box looks tidy when orbiting slightly
  const shellMat = new THREE.MeshStandardMaterial({ color: '#262930', roughness: 0.9 });
  const sideGeo = new THREE.BoxGeometry(0.08, options.height + 0.48, depth);
  const topGeo = new THREE.BoxGeometry(options.width + 0.48, 0.08, depth);
  const leftSide = new THREE.Mesh(sideGeo, shellMat);
  leftSide.position.x = -(options.width + 0.4) / 2;
  const rightSide = new THREE.Mesh(sideGeo, shellMat);
  rightSide.position.x = (options.width + 0.4) / 2;
  const topSide = new THREE.Mesh(topGeo, shellMat);
  topSide.position.y = (options.height + 0.4) / 2;
  const bottomSide = new THREE.Mesh(topGeo, shellMat);
  bottomSide.position.y = -(options.height + 0.4) / 2;
  group.add(leftSide, rightSide, topSide, bottomSide);

  // Cultural scenery group
  const scenery = new THREE.Group();
  scenery.position.set(0, -options.height / 2, -depth * 0.08);
  options.sceneryBuilder(scenery);
  group.add(scenery);

  // Rain streaks
  const rainCount = 85;
  const rainPos = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 3] = (Math.random() - 0.5) * options.width * 1.1;
    rainSeeds[i * 3 + 1] = Math.random() * options.height;
    rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * (depth * 0.65);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#c2ddff',
    transparent: true,
    opacity: 0.72,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  group.add(rainLines);

  // Snowflakes
  const snowCount = 90;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSeeds = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowSeeds[i * 3] = (Math.random() - 0.5) * options.width * 1.1;
    snowSeeds[i * 3 + 1] = Math.random() * options.height;
    snowSeeds[i * 3 + 2] = (Math.random() - 0.5) * (depth * 0.65);
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: '#ffffff',
    size: 0.065,
    transparent: true,
    opacity: 0.9,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  group.add(snowPoints);

  const setState = (timeOfDay: TimeOfDay, weather: WeatherType) => {
    const preset = TIME_PRESETS[timeOfDay];
    const top = new THREE.Color(preset.skyTop);
    const bot = new THREE.Color(preset.skyBottom);
    if (weather === 'rain') {
      top.lerp(new THREE.Color('#303b4d'), 0.5);
      bot.lerp(new THREE.Color('#5a6b80'), 0.5);
    } else if (weather === 'snow') {
      top.lerp(new THREE.Color('#6b7b94'), 0.38);
      bot.lerp(new THREE.Color('#ced8e6'), 0.45);
    }
    skyMat.uniforms.uTop.value.copy(top);
    skyMat.uniforms.uBottom.value.copy(bot);
    skyMat.uniforms.uStars.value = timeOfDay === 'night' && weather === 'clear' ? 1 : 0;

    orb.visible = weather === 'clear';
    if (timeOfDay === 'morning') {
      orbMat.color.set('#fff3c4');
      orb.position.y = options.height * 0.24;
    } else if (timeOfDay === 'sunset') {
      orbMat.color.set('#ff9b54');
      orb.position.y = options.height * 0.02;
    } else {
      orbMat.color.set('#e8efff');
      orb.position.y = options.height * 0.26;
    }

    rainLines.visible = weather === 'rain';
    snowPoints.visible = weather === 'snow';
  };

  setState('morning', 'clear');

  return {
    group,
    setState,
    update(elapsed, _timeOfDay, weather) {
      skyMat.uniforms.uTime.value = elapsed;

      if (weather === 'rain') {
        const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const sx = rainSeeds[i * 3];
          const sy = rainSeeds[i * 3 + 1];
          const sz = rainSeeds[i * 3 + 2];
          const y = options.height / 2 - ((elapsed * 4.4 + sy) % options.height);
          const x = sx - ((elapsed * 0.5 + sy) % 0.15);
          attr.setXYZ(i * 2, x, y, sz);
          attr.setXYZ(i * 2 + 1, x - 0.04, y - 0.24, sz);
        }
        attr.needsUpdate = true;
      } else if (weather === 'snow') {
        const attr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          const sx = snowSeeds[i * 3];
          const sy = snowSeeds[i * 3 + 1];
          const sz = snowSeeds[i * 3 + 2];
          const y = options.height / 2 - ((elapsed * 0.65 + sy) % options.height);
          const x = sx + Math.sin(elapsed * 1.4 + sy * 4.0) * 0.16;
          attr.setXYZ(i, x, y, sz);
        }
        attr.needsUpdate = true;
      }
    },
  };
}
