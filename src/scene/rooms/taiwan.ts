import * as THREE from 'three';
import type { InteractiveItemHandle, PalettePreset, RoomBuildResult } from '../../types';
import { attachModel, createPolyHavenPBR } from '../assets';
import {
  createBox,
  createFramedPainting,
  createIndoorOutdoorShell,
  createRealisticFire,
  createRoundedBox,
  createSteamPlumeCluster,
  enableShadows,
  INDOOR_CX,
  LEVEL2_Y,
  OUTDOOR_CX,
  PARTITION_X,
} from '../helpers';
import { createWoodPBR } from '../pbr';
import { createCulturalPaintingTexture } from '../textures';

export function buildTaiwanRoom(palette: PalettePreset): RoomBuildResult {
  const root = new THREE.Group();
  const items: InteractiveItemHandle[] = [];

  const floorMat = createPolyHavenPBR('herringbone_parquet', {
    repeatX: 2.5,
    repeatY: 2.5,
    colorTint: palette.floor,
    normalScale: 0.9,
  });
  const verandaMat = createPolyHavenPBR('wood_floor_deck', {
    repeatX: 2.2,
    repeatY: 2.6,
    colorTint: '#8c5d3b',
    normalScale: 1.0,
  });
  const wallBackMat = createPolyHavenPBR('red_brick_03', {
    repeatX: 2.2,
    repeatY: 1.6,
    colorTint: palette.wall,
    normalScale: 1.05,
  });
  const wallLeftMat = createPolyHavenPBR('clay_plaster', {
    repeatX: 2.2,
    repeatY: 1.4,
    colorTint: palette.wallSecondary,
    normalScale: 0.72,
  });
  const woodMat = createWoodPBR(palette.wood, 5, 2, 2, 0.48);
  const darkWoodMat = createWoodPBR('#382319', 4, 1, 1, 0.46);
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.62 });
  const baseMat = createWoodPBR(palette.base, 3, 2, 1, 0.65);

  const shell = createIndoorOutdoorShell({
    style: 'taiwan',
    indoorFloorMat: floorMat,
    outdoorFloorMat: verandaMat,
    wallBackMat,
    wallLeftMat,
    baseMat,
    trimMat: woodMat,
    outdoorBackHeight: 1.55,
  });
  root.add(shell.group);

  // Warm wood display cabinet & tea house accents
  attachModel('chinese_cabinet', { targetHeight: 1.85, pos: [-4.52, 0, -2.25], parent: root });
  attachModel('ceramic_vase_01', { targetHeight: 0.42, pos: [-4.55, 0, 1.25], parent: root });
  attachModel('wooden_bowl_02', { targetSpan: 0.28, pos: [-0.72, 0, -1.95], parent: root });

  // =========================================================================
  // 1. INDOOR HERO: CHARCOAL OOLONG STOVE (tw-stove)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.95, 0, -0.35);

    const brickBase = createPolyHavenPBR('red_brick_03', { repeatX: 1.4, repeatY: 1.0, normalScale: 1.2 });
    g.add(createRoundedBox(1.18, 0.42, 1.18, 0.03, brickBase, 0, 0.21, 0));
    g.add(createRoundedBox(1.26, 0.07, 1.26, 0.02, darkWoodMat, 0, 0.45, 0));

    // Brass kettle resting above glowing charcoal oolong stove
    attachModel('brass_pot_01', { targetHeight: 0.38, pos: [0, 0.56, 0], parent: g });

    const fire = createRealisticFire({ scale: 0.78, baseIntensity: 4.6, lightDistance: 7.5, emberCount: 28 });
    fire.group.position.set(0, 0.44, 0);
    g.add(fire.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'tw-stove',
        name: 'Charcoal Oolong Stove',
        shortLabel: 'Oolong Stove',
        description: 'Red-brick Jiufen tea stove simmering mountain spring water inside a brass kettle.',
        icon: '🔥',
        cameraPos: [-1.25, 1.12, 1.35],
        cameraTarget: [-2.95, 0.58, -0.35],
        actionLabelOn: 'Dim Stove',
        actionLabelOff: 'Stoke Fire',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        fire.update(elapsed, active, focused);
      },
    });
  }

  // =========================================================================
  // 2. INDOOR: GONGFU TEA TABLE (tw-tea)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.15, 0, 1.05);

    attachModel('chinese_tea_table', { targetSpan: 1.42, pos: [0, 0, 0], parent: g });
    attachModel('wooden_stool_01', { targetHeight: 0.46, pos: [-0.88, 0, 0.2], rotY: 0.4, parent: g });
    attachModel('wooden_stool_01', { targetHeight: 0.46, pos: [0.85, 0, -0.15], rotY: -0.6, parent: g });
    attachModel('tea_set_01', { targetSpan: 0.7, pos: [0, 0.48, 0], rotY: 0.2, parent: g });

    const steam = createSteamPlumeCluster(2, 0.22, 0.52, '#f5f2eb');
    steam.group.position.set(-0.08, 0.65, 0);
    g.add(steam.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'tw-tea',
        name: 'Gongfu Tea Table',
        shortLabel: 'Gongfu Tea',
        description: 'Warm carved tea table pouring fragrant Alishan high-mountain oolong tea.',
        icon: '🍵',
        cameraPos: [-0.15, 1.24, 2.25],
        cameraTarget: [-1.15, 0.62, 1.05],
        actionLabelOn: 'Cool Tea',
        actionLabelOff: 'Steep Oolong',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        steam.update(elapsed, active ? (focused ? 0.65 : 0.4) : 0);
      },
    });
  }

  // =========================================================================
  // 3. INDOOR: JIUFEN RED LANTERN STRAND & MUSIC BOX (tw-lanterns)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.4, 2.48, -1.85);

    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#d92c23',
      emissive: '#ff4f28',
      emissiveIntensity: 1.55,
      roughness: 0.46,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d8ab4e', metalness: 0.82, roughness: 0.28 });

    const lanterns: THREE.Mesh[] = [];
    [-1.4, -0.5, 0.4, 1.3].forEach((lx, i) => {
      const cord = createBox(0.025, 0.55, 0.025, darkWoodMat, lx, 0.38, 0);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), lanternMat);
      l.scale.set(0.95, 1.15, 0.95);
      l.position.set(lx, 0, i % 2 === 0 ? 0.12 : -0.05);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), goldMat);
      cap.position.set(lx, 0.21, l.position.z);
      const tassel = createBox(0.04, 0.24, 0.04, accentMat, lx, -0.32, l.position.z);
      g.add(cord, l, cap, tassel);
      lanterns.push(l);
    });

    const light = new THREE.PointLight('#ff7c43', 2.8, 7.2, 1.5);
    light.position.set(0, -0.25, 0.35);
    g.add(light);

    root.add(g);

    items.push({
      meta: {
        id: 'tw-lanterns',
        name: 'Jiufen Red Lanterns',
        shortLabel: 'Red Lanterns',
        description: 'Warm glowing strand of red Jiufen silk lanterns softly swaying above the tea parlor.',
        icon: '🏮',
        cameraPos: [-1.1, 2.25, 0.75],
        cameraTarget: [-2.4, 2.45, -1.85],
        actionLabelOn: 'Dim Lanterns',
        actionLabelOff: 'Brighten',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const m = active ? (focused ? 1.45 : 1.0) : 0.14;
        lanternMat.emissiveIntensity = 1.55 * m;
        light.intensity = 2.8 * m;
        lanterns.forEach((l, i) => {
          l.rotation.z = Math.sin(elapsed * 1.6 + i * 0.9) * 0.06;
        });
      },
    });
  }

  // =========================================================================
  // 4. OUTDOOR HERO: HILLSIDE VERANDA (tw-patio)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX, 0, 0.2);

    // Cozy veranda seating with stools, lush ferns & glowing tea lantern
    attachModel('wooden_stool_01', { targetHeight: 0.46, pos: [-0.85, -0.04, 0.45], rotY: 0.3, parent: g });
    attachModel('wooden_stool_01', { targetHeight: 0.46, pos: [0.35, -0.04, 0.65], rotY: -0.5, parent: g });
    attachModel('side_table_01', { targetHeight: 0.56, pos: [-0.25, -0.04, 0.55], parent: g });
    attachModel('tea_set_01', { targetSpan: 0.46, pos: [-0.25, 0.52, 0.55], parent: g });

    attachModel('fern_02', { targetHeight: 0.68, pos: [1.35, -0.04, -1.65], rotY: 0.4, parent: g });
    attachModel('potted_plant_04', { targetHeight: 1.32, pos: [1.28, -0.04, 1.55], rotY: -0.6, parent: g });
    attachModel('calathea_orbifolia_01', { targetHeight: 0.92, pos: [-1.15, -0.04, -1.85], rotY: 1.1, parent: g });

    attachModel('wooden_lantern_01', { targetHeight: 1.05, pos: [-1.32, -0.04, -0.65], parent: g });
    const light = new THREE.PointLight('#ffaa4a', 2.4, 5.8, 1.6);
    light.position.set(-1.32, 0.72, -0.55);
    g.add(light);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'tw-patio',
        name: 'Hillside Tea Veranda',
        shortLabel: 'Tea Veranda',
        description: 'Open-air cedar veranda overlooking the misty hills, framed by lush ferns and a warm tea lantern.',
        icon: '🌿',
        cameraPos: [OUTDOOR_CX + 0.15, 1.48, 2.95],
        cameraTarget: [OUTDOOR_CX, 0.52, 0.2],
        actionLabelOn: 'Dim Lantern',
        actionLabelOff: 'Light Lantern',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.92 + Math.sin(elapsed * 5.8) * 0.08;
        light.intensity = active ? (focused ? 3.4 : 2.4) * flick : 0;
      },
    });
  }

  // =========================================================================
  // 5. LEVEL 2: TEA LOFT (tw-loft)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(INDOOR_CX, LEVEL2_Y, 0);

    attachModel('chinese_armchair', { targetHeight: 0.98, pos: [-1.25, 0.02, -0.55], rotY: 1.05, parent: g });
    attachModel('side_table_01', { targetHeight: 0.56, pos: [-0.25, 0.02, -0.65], parent: g });
    attachModel('Lantern_01', { targetHeight: 0.42, pos: [-0.25, 0.58, -0.65], parent: g });
    attachModel('ceramic_vase_03', { targetHeight: 0.44, pos: [1.1, 0.02, -1.95], parent: g });
    attachModel('potted_plant_04', { targetHeight: 0.88, pos: [3.35, 0.02, -1.65], parent: g });

    // Jiufen & Alishan cultural paintings
    const jiufenArt = createFramedPainting(1.48, 0.98, darkWoodMat, createCulturalPaintingTexture('taiwan', 0));
    jiufenArt.position.set(-1.1, 1.72, -2.84);
    const alishanArt = createFramedPainting(1.16, 0.78, darkWoodMat, createCulturalPaintingTexture('taiwan', 1));
    alishanArt.position.set(1.05, 1.68, -2.84);
    g.add(jiufenArt, alishanArt);

    const loftLight = new THREE.PointLight('#ffba66', 2.8, 6.4, 1.6);
    loftLight.position.set(-0.25, 0.95, -0.55);
    g.add(loftLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'tw-loft',
        name: 'Alishan Tea Loft',
        shortLabel: '2F Tea Loft',
        description: 'Cozy second-floor tea loft decorated with Jiufen lantern night and Alishan sunrise paintings.',
        icon: '🏮',
        cameraPos: [0.25, LEVEL2_Y + 1.55, 2.55],
        cameraTarget: [INDOOR_CX - 0.25, LEVEL2_Y + 0.78, -0.95],
        actionLabelOn: 'Lantern Off',
        actionLabelOff: 'Lantern On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.93 + Math.sin(elapsed * 4.8) * 0.07;
        loftLight.intensity = active ? (focused ? 3.8 : 2.8) * flick : 0;
      },
    });
  }

  return {
    root,
    items,
    windowAnchor: { position: [OUTDOOR_CX, 1.5, -2.8], normal: 'back', width: 4.4, height: 2.0 },
    applyPalette(p) {
      wallBackMat.color.set(p.wall);
      wallLeftMat.color.set(p.wallSecondary);
      woodMat.color.set(p.wood);
      accentMat.color.set(p.accent);
      baseMat.color.set(p.base);
    },
    setWindowBackdrop() {},
    setViewMode(mode) {
      shell.setExteriorVisible(mode === 'street');
    },
    exteriorHitObjects: [shell.exteriorGroup],
    update(_dt, elapsed, time, weather) {
      shell.outdoorWeather.update(elapsed, time, weather);
    },
  };
}
