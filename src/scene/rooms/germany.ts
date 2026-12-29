import * as THREE from 'three';
import type { InteractiveItemHandle, PalettePreset, RoomBuildResult } from '../../types';
import { attachModel, createPolyHavenPBR } from '../assets';
import {
  createBox,
  createFramedPainting,
  createIndoorOutdoorShell,
  createRealisticFire,
  createRoundedBox,
  createStringLights,
  enableShadows,
  INDOOR_CX,
  LEVEL2_Y,
  OUTDOOR_CX,
  PARTITION_X,
} from '../helpers';
import { createWoodPBR } from '../pbr';
import { createCulturalPaintingTexture } from '../textures';

export function buildGermanyRoom(palette: PalettePreset): RoomBuildResult {
  const root = new THREE.Group();
  const items: InteractiveItemHandle[] = [];

  const floorMat = createPolyHavenPBR('wood_floor_deck', {
    repeatX: 2.4,
    repeatY: 2.4,
    colorTint: palette.floor,
    normalScale: 0.9,
  });
  const patioStone = createPolyHavenPBR('concrete_floor_worn_001', {
    repeatX: 2.5,
    repeatY: 2.5,
    colorTint: '#9a9387',
    normalScale: 1.05,
  });
  const wallBackMat = createPolyHavenPBR('clay_plaster', {
    repeatX: 2.2,
    repeatY: 1.4,
    colorTint: palette.wall,
    normalScale: 0.65,
  });
  const wallLeftMat = createPolyHavenPBR('clay_plaster', {
    repeatX: 2.2,
    repeatY: 1.4,
    colorTint: palette.wallSecondary,
    normalScale: 0.65,
  });
  const woodMat = createWoodPBR(palette.wood, 5, 2, 2, 0.56);
  const darkOakMat = createWoodPBR('#3d291c', 4, 1, 1, 0.52);
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.42 });
  const baseMat = createWoodPBR(palette.base, 3, 2, 1, 0.68);

  const shell = createIndoorOutdoorShell({
    style: 'germany',
    indoorFloorMat: floorMat,
    outdoorFloorMat: patioStone,
    wallBackMat,
    wallLeftMat,
    baseMat,
    trimMat: darkOakMat,
    outdoorBackHeight: 1.5,
  });
  root.add(shell.group);

  // Exposed interior Bavarian timber beams
  root.add(createBox(5.6, 0.14, 0.12, darkOakMat, INDOOR_CX, 2.75, -2.84));
  root.add(createBox(0.14, 3.6, 0.14, darkOakMat, -5.02, 1.8, -2.82));

  // Overhead Biergarten string lights
  const strings = createStringLights(
    new THREE.Vector3(PARTITION_X + 0.1, 3.05, -2.45),
    new THREE.Vector3(OUTDOOR_CX + 1.9, 2.95, 2.2),
    7
  );
  root.add(strings.group);

  // =========================================================================
  // 1. INDOOR HERO: GREEN/CREAM CERAMIC KACHELOFEN HEARTH (de-hearth)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.95, 0, -2.28);

    const tileGreenMat = new THREE.MeshStandardMaterial({ color: '#3b6149', roughness: 0.34 });
    const tileCreamMat = new THREE.MeshStandardMaterial({ color: '#e8e0ce', roughness: 0.38 });
    const fireboxMat = new THREE.MeshStandardMaterial({ color: '#1b1716', roughness: 1 });

    // Classic stepped Bavarian ceramic stove
    g.add(createRoundedBox(1.48, 0.24, 0.96, 0.03, tileCreamMat, 0, 0.12, 0.06));
    g.add(createRoundedBox(1.32, 1.05, 0.84, 0.04, tileGreenMat, 0, 0.76, 0));
    g.add(createRoundedBox(1.4, 0.14, 0.9, 0.03, tileCreamMat, 0, 1.32, 0));
    g.add(createRoundedBox(1.16, 1.08, 0.74, 0.04, tileGreenMat, 0, 1.92, -0.02));
    g.add(createRoundedBox(1.26, 0.16, 0.82, 0.03, tileCreamMat, 0, 2.52, -0.02));
    g.add(createBox(0.84, 0.68, 0.24, fireboxMat, 0, 0.64, 0.34));

    const fire = createRealisticFire({ scale: 0.88, baseIntensity: 5.2, lightDistance: 8.2, emberCount: 28 });
    fire.group.position.set(0, 0.34, 0.38);
    g.add(fire.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'de-hearth',
        name: 'Ceramic Kachelofen Hearth',
        shortLabel: 'Kachelofen',
        description: 'Traditional green-and-cream glazed Bavarian tiled stove radiating cozy Alpine warmth.',
        icon: '🔥',
        cameraPos: [-2.45, 1.05, -0.35],
        cameraTarget: [-2.95, 0.75, -2.28],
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
  // 2. INDOOR: HEAVY OAK BAVARIAN DINING TABLE (de-table)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.35, 0, 0.95);

    g.add(createRoundedBox(1.85, 0.1, 1.08, 0.03, darkOakMat, 0, 0.74, 0));
    [
      [-0.78, -0.42],
      [0.78, -0.42],
      [-0.78, 0.42],
      [0.78, 0.42],
    ].forEach(([lx, lz]) => g.add(createBox(0.11, 0.72, 0.11, darkOakMat, lx, 0.36, lz)));

    attachModel('wooden_bowl_02', { targetSpan: 0.36, pos: [-0.28, 0.79, 0.06], parent: g });
    attachModel('brass_candleholders', { targetHeight: 0.34, pos: [0.32, 0.79, -0.08], parent: g });
    attachModel('wine_barrel_01', { targetHeight: 0.88, pos: [-1.42, 0, -0.45], parent: g });
    attachModel('wooden_stool_01', { targetHeight: 0.48, pos: [-0.45, 0, 0.76], rotY: 0.2, parent: g });
    attachModel('wooden_stool_01', { targetHeight: 0.48, pos: [0.45, 0, 0.76], rotY: -0.2, parent: g });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'de-table',
        name: 'Bavarian Oak Table',
        shortLabel: 'Oak Table',
        description: 'Sturdy Alpine oak dining table set with brass candleholders, wooden bowl, and oak beer barrel.',
        icon: '🍺',
        cameraPos: [0.05, 1.28, 2.35],
        cameraTarget: [-1.35, 0.78, 0.95],
        actionLabelOn: 'Cheers!',
        actionLabelOff: 'Cheers!',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, _elapsed, _active) {},
    });
  }

  // =========================================================================
  // 3. INDOOR: BLACK FOREST WALL CLOCK & SHELF (de-clock)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-4.65, 0, 0.25);
    g.rotation.y = Math.PI / 2;

    const clockModel = attachModel('wall_clock', { targetHeight: 0.62, pos: [0, 1.92, 0.02], parent: g });
    g.add(createRoundedBox(1.45, 0.08, 0.36, 0.02, darkOakMat, 0, 1.38, 0.14));
    attachModel('ceramic_vase_04', { targetHeight: 0.34, pos: [-0.42, 1.42, 0.14], parent: g });
    attachModel('wooden_bowl_01', { targetSpan: 0.24, pos: [0.38, 1.42, 0.14], parent: g });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'de-clock',
        name: 'Black Forest Clock',
        shortLabel: 'Wall Clock',
        description: 'Carved Black Forest timepiece ticking steadily above a cozy oak wall shelf.',
        icon: '🕰️',
        cameraPos: [-2.85, 1.72, 0.55],
        cameraTarget: [-4.65, 1.68, 0.25],
        actionLabelOn: 'Pause Tick',
        actionLabelOff: 'Wind Clock',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active) {
        clockModel.rotation.z = active ? Math.sin(elapsed * 3.14) * 0.012 : 0;
      },
    });
  }

  // =========================================================================
  // 4. OUTDOOR HERO: NIGHT BIERGARTEN PATIO (de-biergarten)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX, 0, 0.2);

    attachModel('outdoor_table_chair_set_01', { targetSpan: 1.55, pos: [-0.25, -0.04, 0.55], rotY: 0.15, parent: g });
    attachModel('painted_wooden_bench', { targetSpan: 1.65, pos: [0.35, -0.04, -1.65], rotY: 0, parent: g });
    attachModel('wine_barrel_01', { targetHeight: 0.88, pos: [-1.45, -0.04, -1.45], parent: g });
    attachModel('shrub_03', { targetSpan: 1.05, pos: [1.42, -0.04, 1.55], rotY: 0.8, parent: g });
    attachModel('potted_plant_04', { targetHeight: 1.18, pos: [1.35, -0.04, -1.65], rotY: 1.9, parent: g });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'de-biergarten',
        name: 'Bavarian Biergarten',
        shortLabel: 'Biergarten',
        description: 'Warm lantern-lit outdoor Biergarten terrace with oak barrel, wooden bench, and garden shrubs.',
        icon: '🍻',
        cameraPos: [OUTDOOR_CX + 0.2, 1.48, 2.95],
        cameraTarget: [OUTDOOR_CX, 0.65, 0.2],
        actionLabelOn: 'Lights Off',
        actionLabelOff: 'Lights On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active) {
        strings.update(elapsed, active);
      },
    });
  }

  // =========================================================================
  // 5. LEVEL 2: ALPINE TIMBER LOFT (de-loft)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(INDOOR_CX, LEVEL2_Y, 0);

    attachModel('Rockingchair_01', { targetHeight: 1.02, pos: [-1.15, 0.02, 0.15], rotY: 0.72, parent: g });
    attachModel('modern_wooden_cabinet', { targetSpan: 1.38, pos: [0.85, 0.02, -2.05], parent: g });
    attachModel('vintage_oil_lamp', { targetHeight: 0.34, pos: [0.85, 0.86, -2.05], parent: g });
    attachModel('potted_plant_04', { targetHeight: 0.88, pos: [3.35, 0.02, -1.65], parent: g });

    // Neuschwanstein Castle & Black Forest Fachwerk village paintings
    const castleArt = createFramedPainting(1.58, 1.02, darkOakMat, createCulturalPaintingTexture('germany', 0));
    castleArt.position.set(-1.15, 1.78, -2.84);
    const forestArt = createFramedPainting(1.16, 0.8, darkOakMat, createCulturalPaintingTexture('germany', 1));
    forestArt.rotation.y = Math.PI / 2;
    forestArt.position.set(-2.74, 1.72, -0.45);
    g.add(castleArt, forestArt);

    const loftLight = new THREE.PointLight('#ffca7a', 2.6, 6.2, 1.6);
    loftLight.position.set(0.85, 1.25, -1.85);
    g.add(loftLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'de-loft',
        name: 'Alpine Timber Loft',
        shortLabel: '2F Alpine Loft',
        description: 'Warm upstairs timber retreat with a rocking chair, oil lamp, and Neuschwanstein castle artwork.',
        icon: '🏔️',
        cameraPos: [0.35, LEVEL2_Y + 1.62, 2.55],
        cameraTarget: [INDOOR_CX - 0.25, LEVEL2_Y + 0.78, -0.95],
        actionLabelOn: 'Lamp Off',
        actionLabelOff: 'Lamp On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.94 + Math.sin(elapsed * 5.0) * 0.06;
        loftLight.intensity = active ? (focused ? 3.6 : 2.6) * flick : 0;
      },
    });
  }

  return {
    root,
    items,
    windowAnchor: { position: [OUTDOOR_CX, 1.6, -2.8], normal: 'back', width: 4.4, height: 2.0 },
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
