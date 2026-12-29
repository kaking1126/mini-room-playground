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
} from '../helpers';
import { createStonePBR, createWoodPBR } from '../pbr';
import { createCulturalPaintingTexture, createRugTexture } from '../textures';

export function buildEnglandRoom(palette: PalettePreset): RoomBuildResult {
  const root = new THREE.Group();
  const items: InteractiveItemHandle[] = [];

  const floorMat = createPolyHavenPBR('herringbone_parquet', {
    repeatX: 2.6,
    repeatY: 2.6,
    colorTint: palette.floor,
    normalScale: 0.9,
  });
  const gardenStone = createPolyHavenPBR('concrete_floor_worn_001', {
    repeatX: 2.4,
    repeatY: 2.4,
    colorTint: '#7a8a74',
    normalScale: 1.0,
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
  const woodMat = createWoodPBR(palette.wood, 5, 2, 2, 0.48);
  const creamMat = new THREE.MeshStandardMaterial({ color: '#f0ebe1', roughness: 0.68 });
  const limestoneMat = createStonePBR('#dbd5c8', 1.5, 1.5);
  const goldMat = new THREE.MeshStandardMaterial({ color: palette.accent, metalness: 0.86, roughness: 0.24 });
  const rugMat = new THREE.MeshStandardMaterial({
    map: createRugTexture(palette.rug, palette.accent, 'floral'),
    roughness: 0.92,
  });
  const baseMat = createWoodPBR(palette.base, 3, 2, 1, 0.65);

  const shell = createIndoorOutdoorShell({
    style: 'england',
    indoorFloorMat: floorMat,
    outdoorFloorMat: gardenStone,
    wallBackMat,
    wallLeftMat,
    baseMat,
    trimMat: creamMat,
    outdoorBackHeight: 1.65,
  });
  root.add(shell.group);

  // Classic Georgian wainscoting & parlor rug
  root.add(createBox(5.6, 0.08, 0.08, creamMat, INDOOR_CX, 1.05, -2.86));
  root.add(createBox(0.08, 0.08, 5.8, creamMat, -5.06, 1.05, 0));
  root.add(createBox(3.4, 0.03, 2.75, rugMat, INDOOR_CX + 0.12, 0.015, 0.48));

  // =========================================================================
  // 1. INDOOR HERO: CARVED LIMESTONE FIREPLACE (uk-fireplace)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.65, 0, -2.42);

    const fireboxMat = new THREE.MeshStandardMaterial({ color: '#1b1817', roughness: 1 });
    g.add(createRoundedBox(2.0, 0.14, 0.92, 0.02, limestoneMat, 0, 0.07, 0.12));
    g.add(createRoundedBox(0.38, 1.28, 0.68, 0.02, limestoneMat, -0.72, 0.72, -0.02));
    g.add(createRoundedBox(0.38, 1.28, 0.68, 0.02, limestoneMat, 0.72, 0.72, -0.02));
    g.add(createRoundedBox(2.14, 0.16, 0.84, 0.025, limestoneMat, 0, 1.42, 0.02));
    g.add(createBox(1.56, 2.2, 0.48, wallBackMat, 0, 2.52, -0.14));
    g.add(createBox(1.08, 1.02, 0.36, fireboxMat, 0, 0.62, -0.14));
    g.add(createBox(1.16, 0.04, 0.04, goldMat, 0, 0.22, 0.38));

    attachModel('brass_candleholders', { targetHeight: 0.34, pos: [-0.72, 1.5, 0.14], parent: g });
    attachModel('brass_candleholders', { targetHeight: 0.34, pos: [0.72, 1.5, 0.14], parent: g });
    attachModel('mantel_clock_01', { targetHeight: 0.32, pos: [0, 1.5, 0.12], parent: g });

    const fire = createRealisticFire({ scale: 1.08, baseIntensity: 5.6, lightDistance: 8.6, emberCount: 30 });
    fire.group.position.set(0, 0.15, 0.04);
    g.add(fire.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'uk-fireplace',
        name: 'Victorian Stone Fireplace',
        shortLabel: 'Fireplace',
        description: 'Carved limestone hearth topped with brass candleholders and a ticking mantel clock.',
        icon: '🔥',
        cameraPos: [-2.65, 0.88, -0.42],
        cameraTarget: [-2.65, 0.58, -2.42],
        actionLabelOn: 'Extinguish Fire',
        actionLabelOff: 'Ignite Fire',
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
  // 2. INDOOR: AFTERNOON TEA PARLOR NOOK (uk-tea)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.25, 0, 0.85);

    attachModel('ArmChair_01', { targetHeight: 1.08, pos: [-0.35, 0, 0.05], rotY: 0.52, parent: g });
    attachModel('side_table_01', { targetHeight: 0.62, pos: [0.46, 0, 0.22], parent: g });
    attachModel('tea_set_01', { targetSpan: 0.58, pos: [0.46, 0.62, 0.22], parent: g });

    const steam = createSteamPlumeCluster(2, 0.2, 0.46, '#ffffff');
    steam.group.position.set(0.46, 0.74, 0.22);
    g.add(steam.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'uk-tea',
        name: 'Afternoon Tea Nook',
        shortLabel: 'Afternoon Tea',
        description: 'Plush Victorian armchair beside a side table pouring steaming Earl Grey tea.',
        icon: '☕',
        cameraPos: [0.05, 1.15, 2.05],
        cameraTarget: [-1.25, 0.62, 0.85],
        actionLabelOn: 'Cool Tea',
        actionLabelOff: 'Pour Tea',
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
  // 3. INDOOR: GRANDFATHER CLOCK & BOOKSHELF (uk-clock)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-4.65, 0, -0.35);
    g.rotation.y = Math.PI / 2;

    const clockModel = attachModel('vintage_grandfather_clock_01', { targetHeight: 2.38, pos: [-0.55, 0, 0], parent: g });
    attachModel('wooden_bookshelf_worn', { targetHeight: 1.92, pos: [0.85, 0, 0], parent: g });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'uk-clock',
        name: 'Grandfather Clock & Books',
        shortLabel: 'Grandfather Clock',
        description: 'Antique English grandfather clock keeping steady time beside a worn oak bookcase.',
        icon: '🕰️',
        cameraPos: [-2.85, 1.62, -0.1],
        cameraTarget: [-4.65, 1.35, -0.35],
        actionLabelOn: 'Pause Tick',
        actionLabelOff: 'Wind Clock',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active) {
        clockModel.rotation.z = active ? Math.sin(elapsed * 3.14) * 0.004 : 0;
      },
    });
  }

  // =========================================================================
  // 4. OUTDOOR HERO: ENGLISH ROSE & HEDGE GARDEN (uk-garden)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX, 0, 0.15);

    attachModel('outdoor_table_chair_set_01', { targetSpan: 1.55, pos: [-0.25, -0.04, 0.85], rotY: -0.25, parent: g });
    attachModel('vintage_oil_lamp', { targetHeight: 0.34, pos: [-0.25, 0.72, 0.85], parent: g });

    // Planter boxes & lush hedges
    [
      [1.35, -1.72],
      [1.35, 1.55],
    ].forEach(([tx, tz], idx) => {
      attachModel('planter_box_01', { targetSpan: 0.72, pos: [tx, -0.04, tz], rotY: idx * 1.57, parent: g });
      attachModel('shrub_03', { targetSpan: 0.82, pos: [tx, 0.28, tz], rotY: idx * 2.1, parent: g });
    });

    // Climbing rose accent spheres along back garden wall
    const roseMat = new THREE.MeshStandardMaterial({ color: '#d44b66', roughness: 0.58 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#2f5a38', roughness: 0.78 });
    for (let i = 0; i < 8; i++) {
      const rx = -1.55 + i * 0.44;
      const ry = 0.85 + Math.sin(i * 1.4) * 0.32;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), leafMat);
      leaf.position.set(rx, ry, -2.52);
      const rose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), roseMat);
      rose.position.set(rx + 0.05, ry + 0.06, -2.42);
      g.add(leaf, rose);
    }

    const gardenLight = new THREE.PointLight('#ffca75', 2.2, 5.2, 1.6);
    gardenLight.position.set(-0.25, 1.0, 0.85);
    g.add(gardenLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'uk-garden',
        name: 'English Rose Garden',
        shortLabel: 'Rose Garden',
        description: 'Wrought-iron garden seating tucked beside blooming climbing roses and manicured box hedges.',
        icon: '🌹',
        cameraPos: [OUTDOOR_CX + 0.25, 1.42, 2.95],
        cameraTarget: [OUTDOOR_CX, 0.65, 0.15],
        actionLabelOn: 'Dim Lamp',
        actionLabelOff: 'Light Lamp',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.92 + Math.sin(elapsed * 8.0) * 0.08;
        gardenLight.intensity = active ? (focused ? 3.2 : 2.2) * flick : 0;
      },
    });
  }

  // =========================================================================
  // 5. LEVEL 2: VICTORIAN MASTER BEDROOM LOFT (uk-bedroom)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(INDOOR_CX, LEVEL2_Y, 0);

    attachModel('GothicBed_01', { targetSpan: 2.35, pos: [-1.15, 0.02, -0.95], parent: g });
    attachModel('side_table_01', { targetHeight: 0.58, pos: [0.35, 0.02, -1.55], parent: g });
    attachModel('desk_lamp_arm_01', { targetHeight: 0.46, pos: [0.35, 0.6, -1.55], rotY: 0.5, parent: g });
    attachModel('potted_plant_04', { targetHeight: 0.88, pos: [3.35, 0.02, -1.65], parent: g });

    g.add(createBox(3.15, 0.03, 2.75, rugMat, -1.05, 0.025, -0.82));

    // Big Ben Thames Moonlight & Cotswolds Rose Cottage paintings
    const thamesArt = createFramedPainting(1.65, 1.06, goldMat, createCulturalPaintingTexture('england', 0));
    thamesArt.position.set(-1.12, 1.8, -2.84);
    const cotswoldsArt = createFramedPainting(1.16, 0.82, goldMat, createCulturalPaintingTexture('england', 1));
    cotswoldsArt.rotation.y = Math.PI / 2;
    cotswoldsArt.position.set(-2.74, 1.72, -0.55);
    g.add(thamesArt, cotswoldsArt);

    const bedLight = new THREE.PointLight('#ffca7a', 2.6, 6.2, 1.6);
    bedLight.position.set(0.35, 1.05, -1.4);
    g.add(bedLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'uk-bedroom',
        name: 'Victorian Master Loft',
        shortLabel: '2F Master Loft',
        description: 'Cozy upstairs Victorian bedroom featuring a carved bed, reading lamp, and Thames moonlight art.',
        icon: '🛏️',
        cameraPos: [0.35, LEVEL2_Y + 1.62, 2.55],
        cameraTarget: [INDOOR_CX - 0.35, LEVEL2_Y + 0.72, -0.95],
        actionLabelOn: 'Lamp Off',
        actionLabelOff: 'Lamp On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.94 + Math.sin(elapsed * 5.2) * 0.06;
        bedLight.intensity = active ? (focused ? 3.6 : 2.6) * flick : 0;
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
      goldMat.color.set(p.accent);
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
