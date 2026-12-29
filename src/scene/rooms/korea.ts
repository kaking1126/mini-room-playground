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
import { createStonePBR, createWoodPBR } from '../pbr';
import { createCulturalPaintingTexture } from '../textures';

export function buildKoreaRoom(palette: PalettePreset): RoomBuildResult {
  const root = new THREE.Group();
  const items: InteractiveItemHandle[] = [];

  const floorMat = createPolyHavenPBR('wood_floor_deck', {
    repeatX: 2.4,
    repeatY: 2.4,
    colorTint: palette.floor,
    normalScale: 0.85,
  });
  const terraceStone = createPolyHavenPBR('concrete_floor_worn_001', {
    repeatX: 2.4,
    repeatY: 2.4,
    colorTint: '#918e85',
    normalScale: 1.15,
  });
  const wallBackMat = createPolyHavenPBR('clay_plaster', {
    repeatX: 2.2,
    repeatY: 1.4,
    colorTint: palette.wall,
    normalScale: 0.68,
  });
  const wallLeftMat = createPolyHavenPBR('clay_plaster', {
    repeatX: 2.2,
    repeatY: 1.4,
    colorTint: palette.wallSecondary,
    normalScale: 0.68,
  });
  const woodMat = createWoodPBR(palette.wood, 5, 2, 2, 0.54);
  const darkWoodMat = createWoodPBR('#452c1b', 4, 1, 1, 0.48);
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.78 });
  const rugMat = new THREE.MeshStandardMaterial({ color: palette.rug, roughness: 0.88 });
  const baseMat = createWoodPBR(palette.base, 3, 2, 1, 0.66);
  const stoneMat = createStonePBR('#727069', 1.5, 1.5);

  const shell = createIndoorOutdoorShell({
    style: 'korea',
    indoorFloorMat: floorMat,
    outdoorFloorMat: terraceStone,
    wallBackMat,
    wallLeftMat,
    baseMat,
    trimMat: woodMat,
    outdoorBackHeight: 1.65,
  });
  root.add(shell.group);

  // Hanok architectural corner pillars & wooden ceiling beam trim
  root.add(createBox(0.18, 3.6, 0.18, woodMat, -5.02, 1.8, -2.82));
  root.add(createBox(5.6, 0.1, 0.08, woodMat, INDOOR_CX, 2.72, -2.86));
  root.add(createBox(0.08, 0.1, 5.8, woodMat, -5.06, 2.72, 0));

  // Decorative hanok wooden deck border (maru) leading to outdoor jangdokdae
  root.add(createRoundedBox(1.05, 0.16, 5.65, 0.02, woodMat, PARTITION_X + 0.52, 0.03, 0));

  // Indoor accents: ceramic jars & wooden bowl
  attachModel('ceramic_vase_02', { targetHeight: 0.44, pos: [-4.58, 0, -2.2], parent: root });
  attachModel('wooden_bowl_01', { targetSpan: 0.28, pos: [-4.35, 0, 1.6], parent: root });
  attachModel('potted_plant_04', { targetHeight: 0.92, pos: [-0.45, 0, 2.15], parent: root });

  // Outdoor stone garden shrubs & moss rocks
  attachModel('rock_moss_set_02', { targetSpan: 1.12, pos: [OUTDOOR_CX + 1.45, -0.04, -1.75], rotY: 0.8, parent: root });
  attachModel('shrub_03', { targetSpan: 0.98, pos: [OUTDOOR_CX + 1.38, -0.04, 1.88], rotY: 1.7, parent: root });
  attachModel('fern_02', { targetHeight: 0.58, pos: [OUTDOOR_CX - 0.85, -0.04, -2.05], rotY: 0.4, parent: root });

  // =========================================================================
  // 1. INDOOR HERO: ONDOL BRAZIER HEARTH (kr-ondol)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.95, 0, -0.25);

    // Carved stone hearth base + low wood frame
    g.add(createRoundedBox(1.36, 0.14, 1.36, 0.03, stoneMat, 0, 0.07, 0));
    g.add(createRoundedBox(1.48, 0.08, 0.14, 0.02, darkWoodMat, 0, 0.14, 0.68));
    g.add(createRoundedBox(1.48, 0.08, 0.14, 0.02, darkWoodMat, 0, 0.14, -0.68));
    g.add(createRoundedBox(0.14, 0.08, 1.24, 0.02, darkWoodMat, -0.68, 0.14, 0));
    g.add(createRoundedBox(0.14, 0.08, 1.24, 0.02, darkWoodMat, 0.68, 0.14, 0));

    // Brass pot warming over the glowing ondol charcoal brazier
    attachModel('brass_pot_01', { targetHeight: 0.34, pos: [0, 0.52, 0], parent: g });

    const fire = createRealisticFire({ scale: 0.86, baseIntensity: 4.8, lightDistance: 7.8, emberCount: 28 });
    fire.group.position.set(0, 0.12, 0);
    g.add(fire.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'kr-ondol',
        name: 'Ondol Brazier Hearth',
        shortLabel: 'Ondol Hearth',
        description: 'Warm Korean ondol charcoal hearth heating a polished brass pot over a stone floor slab.',
        icon: '🔥',
        cameraPos: [-1.15, 0.98, 1.45],
        cameraTarget: [-2.95, 0.42, -0.25],
        actionLabelOn: 'Dim Coals',
        actionLabelOff: 'Stoke Ondol',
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
  // 2. INDOOR: SOBAN TEA TABLE & FLOOR CUSHIONS (kr-soban)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.2, 0, 1.25);

    // Low lacquered soban table with carved legs
    g.add(createRoundedBox(1.18, 0.06, 0.82, 0.025, darkWoodMat, 0, 0.38, 0));
    [
      [-0.48, -0.32],
      [0.48, -0.32],
      [-0.48, 0.32],
      [0.48, 0.32],
    ].forEach(([lx, lz]) => g.add(createBox(0.06, 0.36, 0.06, darkWoodMat, lx, 0.18, lz)));

    // Traditional bangseok floor cushions
    g.add(createRoundedBox(0.56, 0.08, 0.56, 0.03, accentMat, -0.82, 0.04, 0));
    g.add(createRoundedBox(0.56, 0.08, 0.56, 0.03, rugMat, 0.82, 0.04, 0));

    attachModel('tea_set_01', { targetSpan: 0.68, pos: [0, 0.41, 0], rotY: 0.25, parent: g });

    const steam = createSteamPlumeCluster(2, 0.22, 0.52, '#f5f4ef');
    steam.group.position.set(-0.08, 0.58, 0);
    g.add(steam.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'kr-soban',
        name: 'Soban Tea Table',
        shortLabel: 'Soban Tea',
        description: 'Low lacquered Korean soban table flanked by embroidered silk floor cushions and steaming barley tea.',
        icon: '🍵',
        cameraPos: [-0.2, 1.15, 2.5],
        cameraTarget: [-1.2, 0.48, 1.25],
        actionLabelOn: 'Cool Tea',
        actionLabelOff: 'Pour Hot Tea',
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
  // 3. INDOOR: HANJI SCREEN & MINHWA ARTWORK / GAYAGEUM (kr-gayageum)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-3.2, 0, -2.18);

    // Folding hanji screen panels
    attachModel('chinese_screen_panels', { targetHeight: 1.92, pos: [0, 0, -0.05], parent: g });

    // Cycleable Minhwa / Joseon Moon Jar framed artwork hanging beside it
    const artTextures = [
      createCulturalPaintingTexture('korea', 0),
      createCulturalPaintingTexture('korea', 1),
    ];
    const artMat = new THREE.MeshStandardMaterial({ map: artTextures[0], roughness: 0.78 });
    const frameGroup = new THREE.Group();
    frameGroup.position.set(-1.35, 1.65, -0.58);
    frameGroup.add(createBox(1.18, 0.84, 0.04, darkWoodMat, 0, 0, 0));
    const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.72), artMat);
    artPlane.position.z = 0.025;
    frameGroup.add(artPlane);
    g.add(frameGroup);

    // Stylized resting gayageum wooden zither body on low stand
    const zitherMat = createWoodPBR('#9e6b3f', 6, 1, 1, 0.42);
    const zither = createRoundedBox(1.42, 0.06, 0.24, 0.02, zitherMat, 0.15, 0.36, 0.56);
    zither.rotation.y = 0.12;
    g.add(zither);
    g.add(createBox(0.06, 0.32, 0.2, darkWoodMat, -0.4, 0.16, 0.62));
    g.add(createBox(0.06, 0.32, 0.2, darkWoodMat, 0.7, 0.16, 0.5));

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'kr-gayageum',
        name: 'Gayageum & Minhwa Art',
        shortLabel: 'Gayageum Art',
        description: 'Twelve-string Korean gayageum resting beside a hanji screen and cycleable Minhwa folk painting.',
        icon: '🎶',
        cameraPos: [-2.45, 1.48, 0.35],
        cameraTarget: [-3.2, 1.15, -2.18],
        actionLabelOn: 'Next Art',
        actionLabelOff: 'Next Art',
        defaultActive: true,
        cycleCount: 2,
        cycleLabels: ['Minhwa Tiger', 'Moon Jar'],
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, _focused, cycleIndex) {
        artMat.map = artTextures[cycleIndex % 2];
        artMat.needsUpdate = true;
        zither.position.y = 0.36 + (active ? Math.sin(elapsed * 2.1) * 0.004 : 0);
      },
    });
  }

  // =========================================================================
  // 4. OUTDOOR HERO: JANGDOKDAE STONE TERRACE (kr-jangdok)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX + 0.15, 0, -0.15);

    // Raised stone platform for earthenware jangdok jars
    g.add(createRoundedBox(2.85, 0.22, 2.25, 0.03, stoneMat, 0, 0.06, 0));

    // Authentic earthenware jar cluster + moss rocks
    attachModel('ceramic_vase_01', { targetHeight: 0.72, pos: [-0.72, 0.17, -0.35], parent: g });
    attachModel('ceramic_vase_03', { targetHeight: 0.58, pos: [0.05, 0.17, -0.45], parent: g });
    attachModel('ceramic_vase_04', { targetHeight: 0.48, pos: [0.75, 0.17, -0.2], parent: g });
    attachModel('ceramic_vase_02', { targetHeight: 0.54, pos: [-0.28, 0.17, 0.45], parent: g });
    attachModel('rock_moss_set_01', { targetSpan: 0.85, pos: [0.82, 0.14, 0.65], rotY: 0.4, parent: g });

    // Stone courtyard lantern lighting the jars at night
    attachModel('wooden_lantern_01', { targetHeight: 1.05, pos: [-1.15, 0.14, 0.82], parent: g });
    const light = new THREE.PointLight('#ffaa4a', 2.6, 6.0, 1.6);
    light.position.set(-1.15, 0.86, 0.88);
    g.add(light);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'kr-jangdok',
        name: 'Jangdokdae Stone Terrace',
        shortLabel: 'Jangdokdae',
        description: 'Sun-baked stone terrace lined with glazed Korean earthenware jars and a warm garden lantern.',
        icon: '🏺',
        cameraPos: [OUTDOOR_CX + 0.15, 1.48, 2.85],
        cameraTarget: [OUTDOOR_CX + 0.15, 0.48, -0.15],
        actionLabelOn: 'Dim Lantern',
        actionLabelOff: 'Light Lantern',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.92 + Math.sin(elapsed * 6.0) * 0.08;
        light.intensity = active ? (focused ? 3.5 : 2.6) * flick : 0;
      },
    });
  }

  // =========================================================================
  // 5. LEVEL 2: HANOK LOFT (kr-maru)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(INDOOR_CX, LEVEL2_Y, 0);

    // Low platform bedding & cushions
    g.add(createRoundedBox(2.05, 0.12, 2.25, 0.03, woodMat, -1.25, 0.06, -0.95));
    g.add(createRoundedBox(1.82, 0.14, 1.98, 0.05, new THREE.MeshStandardMaterial({ color: '#f2ece2', roughness: 0.9 }), -1.25, 0.18, -0.95));
    g.add(createRoundedBox(1.86, 0.11, 1.32, 0.05, accentMat, -1.25, 0.25, -0.6));
    g.add(createRoundedBox(0.56, 0.07, 0.56, 0.025, rugMat, 0.95, 0.04, 0.85));
    g.add(createRoundedBox(0.56, 0.07, 0.56, 0.025, accentMat, 0.95, 0.04, 1.55));

    // Joseon white moon jar painting on back wall
    const moonJarArt = createFramedPainting(1.48, 0.98, darkWoodMat, createCulturalPaintingTexture('korea', 1));
    moonJarArt.position.set(-0.95, 1.68, -2.84);
    const tigerArt = createFramedPainting(1.06, 0.72, darkWoodMat, createCulturalPaintingTexture('korea', 0));
    tigerArt.rotation.y = Math.PI / 2;
    tigerArt.position.set(-2.74, 1.65, 0.6);
    g.add(moonJarArt, tigerArt);

    attachModel('calathea_orbifolia_01', { targetHeight: 0.78, pos: [3.35, 0.02, -1.6], parent: g });
    attachModel('wooden_lantern_01', { targetHeight: 0.76, pos: [0.32, 0.02, -1.68], parent: g });
    const loftLight = new THREE.PointLight('#ffbe6b', 2.6, 6.2, 1.6);
    loftLight.position.set(0.32, 0.68, -1.55);
    g.add(loftLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'kr-maru',
        name: 'Hanok Upper Maru Loft',
        shortLabel: '2F Hanok Loft',
        description: 'Serene upstairs hanok loft featuring a Joseon moon jar painting, floor cushions, and warm wooden lantern.',
        icon: '🛏️',
        cameraPos: [0.25, LEVEL2_Y + 1.55, 2.55],
        cameraTarget: [INDOOR_CX - 0.35, LEVEL2_Y + 0.65, -0.85],
        actionLabelOn: 'Lantern Off',
        actionLabelOff: 'Lantern On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.94 + Math.sin(elapsed * 4.5) * 0.06;
        loftLight.intensity = active ? (focused ? 3.5 : 2.6) * flick : 0;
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
      rugMat.color.set(p.rug);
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
