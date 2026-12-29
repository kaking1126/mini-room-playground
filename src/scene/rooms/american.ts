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
  createStringLights,
  enableShadows,
  INDOOR_CX,
  LEVEL2_Y,
  OUTDOOR_CX,
  PARTITION_X,
} from '../helpers';
import { createBrickPBR, createPlasterPBR, createStonePBR, createWoodPBR } from '../pbr';
import { createWaterMaterial } from '../shaders';
import { createCulturalPaintingTexture, createRugTexture, createVinylLabelTexture, drawTVFrame } from '../textures';

export function buildAmericanRoom(palette: PalettePreset): RoomBuildResult {
  const root = new THREE.Group();
  const items: InteractiveItemHandle[] = [];

  const floorMat = createPolyHavenPBR('herringbone_parquet', { repeatX: 2.5, repeatY: 2.5, colorTint: palette.floor, normalScale: 0.85 });
  const deckMat = createPolyHavenPBR('wood_floor_deck', { repeatX: 2.2, repeatY: 2.8, colorTint: '#9e704c', normalScale: 1.05 });
  const wallBackMat = createPolyHavenPBR('clay_plaster', { repeatX: 2.2, repeatY: 1.4, colorTint: palette.wall, normalScale: 0.65 });
  const wallLeftMat = createPolyHavenPBR('clay_plaster', { repeatX: 2.2, repeatY: 1.4, colorTint: palette.wallSecondary, normalScale: 0.65 });
  const woodMat = createWoodPBR(palette.wood, 5, 2, 2, 0.5);
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.72 });
  const rugMat = new THREE.MeshStandardMaterial({
    map: createRugTexture(palette.rug, palette.accent, 'geometric'),
    roughness: 0.94,
  });
  const baseMat = createWoodPBR(palette.base, 3, 2, 1, 0.7);
  const rockMat = createStonePBR('#726f68', 1, 1);

  const shell = createIndoorOutdoorShell({
    style: 'american',
    indoorFloorMat: floorMat,
    outdoorFloorMat: deckMat,
    wallBackMat,
    wallLeftMat,
    baseMat,
    trimMat: woodMat,
    outdoorBackHeight: 1.25,
  });
  root.add(shell.group);

  // Lightweight Poly Haven mantel clock, vase, cassette player, wall clock & desk lamp
  attachModel('mantel_clock_01', { targetHeight: 0.3, pos: [-2.95, 1.48, -2.3], parent: root });
  attachModel('ceramic_vase_04', { targetHeight: 0.34, pos: [-2.22, 1.48, -2.3], parent: root });
  attachModel('cassette_player', { targetSpan: 0.44, pos: [-0.15, 0.82, -1.55], rotY: -0.15, parent: root });
  attachModel('desk_lamp_arm_01', { targetHeight: 0.56, pos: [-3.95, 0, -2.1], rotY: 0.6, parent: root });
  attachModel('wall_clock', { targetHeight: 0.48, pos: [-1.2, 2.15, -2.85], parent: root });
  attachModel('wooden_stool_01', { targetHeight: 0.48, pos: [OUTDOOR_CX - 1.38, -0.04, 1.95], rotY: 0.3, parent: root });

  // Mid-century rug & sofa
  root.add(createBox(3.4, 0.03, 2.6, rugMat, INDOOR_CX + 0.15, 0.015, 0.55));
  // Real Poly Haven sofa & mid-century lounge chair
  attachModel('sofa_03', { targetSpan: 2.15, pos: [-4.22, 0, 0.72], rotY: Math.PI / 2, parent: root });
  attachModel('mid_century_lounge_chair', { targetHeight: 0.88, pos: [-1.7, 0, 2.02], rotY: 2.65, parent: root });
  attachModel('potted_plant_04', { targetHeight: 0.95, pos: [-0.45, 0, 2.15], parent: root });

  // Lightweight Poly Haven greenery framing the cedar deck
  [
    ['calathea_orbifolia_01', OUTDOOR_CX + 1.48, -1.92, 1.15, 0.2],
    ['shrub_03', OUTDOOR_CX + 0.28, -2.18, 1.05, 1.4],
    ['potted_plant_04', OUTDOOR_CX + 1.62, 1.92, 1.35, -0.7],
  ].forEach(([id, px, pz, h, rot]) => {
    attachModel(id as string, {
      targetHeight: h as number,
      pos: [px as number, -0.04, pz as number],
      rotY: rot as number,
      parent: root,
    });
  });

  // Overhead warm deck string lights
  const strings = createStringLights(
    new THREE.Vector3(PARTITION_X + 0.1, 3.0, -2.35),
    new THREE.Vector3(OUTDOOR_CX + 1.9, 2.88, 2.25),
    7
  );
  root.add(strings.group);

  // =========================================================================
  // 1. INDOOR HERO: BRICK HEARTH FIREPLACE (YouTube-cozy flames!)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.68, 0, -2.42);

    const brickMat = createPolyHavenPBR('red_brick_03', { repeatX: 1.8, repeatY: 1.8, normalScale: 1.35 });
    g.add(createRoundedBox(2.02, 0.16, 0.94, 0.02, brickMat, 0, 0.08, 0.12));
    g.add(createRoundedBox(0.4, 1.26, 0.7, 0.02, brickMat, -0.72, 0.72, -0.02));
    g.add(createRoundedBox(0.4, 1.26, 0.7, 0.02, brickMat, 0.72, 0.72, -0.02));
    g.add(createBox(1.62, 2.28, 0.56, brickMat, 0, 2.46, -0.08));
    // Thick live-edge walnut mantel beam
    g.add(createRoundedBox(2.14, 0.16, 0.86, 0.025, woodMat, 0, 1.4, 0.02));
    // Dark recessed firebox
    g.add(createBox(1.06, 1.0, 0.36, new THREE.MeshStandardMaterial({ color: '#1b1716', roughness: 1 }), 0, 0.64, -0.14));

    const fire = createRealisticFire({ scale: 1.1, baseIntensity: 5.9, lightDistance: 8.8, emberCount: 38 });
    fire.group.position.set(0, 0.16, 0.06);
    g.add(fire.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-fireplace',
        name: 'Brick Hearth Fireplace',
        shortLabel: 'Brick Hearth',
        description: 'Textured red-brick cabin hearth blazing with multi-layered flames, glowing ember bed, and crackling sparks.',
        icon: '🔥',
        cameraPos: [-2.68, 0.88, -0.4],
        cameraTarget: [-2.68, 0.58, -2.42],
        actionLabelOn: 'Dim Hearth',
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
  // 2. OUTDOOR HERO: STONE DECK FIREPIT
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX - 0.15, 0, 0.85);

    // Real photorealistic stone fire pit model from Poly Haven
    attachModel('stone_fire_pit', { targetSpan: 1.32, pos: [0, 0, 0], parent: g });
    const fire = createRealisticFire({ scale: 0.78, baseIntensity: 4.8, lightDistance: 8.0, emberCount: 32 });
    fire.group.position.y = 0.22;
    g.add(fire.group);

    // Pair of real Poly Haven wooden rocking chairs facing the firepit
    attachModel('Rockingchair_01', {
      targetHeight: 1.02,
      pos: [-1.32, -0.04, -0.15],
      rotY: 1.15,
      parent: g,
    });
    attachModel('Rockingchair_01', {
      targetHeight: 1.02,
      pos: [1.32, -0.04, -0.15],
      rotY: -1.15,
      parent: g,
    });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-firepit',
        name: 'Cedar Deck Firepit',
        shortLabel: 'Deck Firepit',
        description: 'Outdoor fieldstone firepit crackling under the pine trees and warm string lights.',
        icon: '🏕️',
        cameraPos: [OUTDOOR_CX - 0.1, 1.15, 3.05],
        cameraTarget: [OUTDOOR_CX - 0.15, 0.38, 0.85],
        actionLabelOn: 'Dim Firepit',
        actionLabelOff: 'Light Firepit',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        fire.update(elapsed, active, focused);
        strings.update(elapsed, active);
      },
    });
  }

  // =========================================================================
  // 3. OUTDOOR: STEAMING CEDAR BARREL HOT TUB
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX + 0.1, 0, -1.25);

    // Real Poly Haven wooden barrel side accent next to cedar hot tub
    attachModel('wine_barrel_01', {
      targetHeight: 0.85,
      pos: [-1.38, -0.04, -0.25],
      rotY: 0.3,
      parent: g,
    });
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.9, 0.72, 24), woodMat);
    tub.position.y = 0.36;
    const bandMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', metalness: 0.85, roughness: 0.35 });
    const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.025, 8, 28), bandMat);
    band1.rotation.x = Math.PI / 2;
    band1.position.y = 0.2;
    const band2 = band1.clone();
    band2.position.y = 0.56;
    g.add(tub, band1, band2);

    const waterMat = createWaterMaterial('#246a7a', '#70c4d4');
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.88, 24), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.68;
    g.add(water);

    const steam = createSteamPlumeCluster(5, 1.0, 1.25, '#f2f7fa');
    steam.group.position.y = 0.68;
    g.add(steam.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-hottub',
        name: 'Cedar Hot Tub',
        shortLabel: 'Hot Tub',
        description: 'Steaming barrel hot tub nestled on the back deck beneath the evergreens.',
        icon: '♨️',
        cameraPos: [OUTDOOR_CX + 0.15, 1.65, 0.95],
        cameraTarget: [OUTDOOR_CX + 0.1, 0.65, -1.25],
        actionLabelOn: 'Calm Steam',
        actionLabelOff: 'Boost Heat',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused, _cycle, timeOfDay) {
        waterMat.uniforms.uTime.value = elapsed;
        waterMat.uniforms.uSkyTint.value.set(
          timeOfDay === 'sunset' ? '#ffba82' : timeOfDay === 'night' ? '#496394' : '#d8eeff'
        );
        steam.update(elapsed, active ? (focused ? 0.58 : 0.42) : 0.06);
      },
    });
  }

  // =========================================================================
  // 4. INDOOR: COFFEE TABLE & MUG
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.65, 0, 0.78);

    // Real modern coffee table model from Poly Haven
    attachModel('modern_coffee_table_01', { targetSpan: 1.35, pos: [0, 0, 0], rotY: Math.PI / 2, parent: g });
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.065, 0.12, 14),
      new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.3 })
    );
    mug.position.set(0.18, 0.48, -0.18);
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.11, 14),
      new THREE.MeshStandardMaterial({ color: '#d87a4a', roughness: 0.48 })
    );
    candle.position.set(-0.18, 0.48, 0.24);
    const wick = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#ffd97d' })
    );
    wick.position.set(-0.18, 0.56, 0.24);
    g.add(mug, candle, wick);

    const steam = createSteamPlumeCluster(2, 0.22, 0.48, '#ffffff');
    steam.group.position.set(0.18, 0.56, -0.18);
    g.add(steam.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-coffee',
        name: 'Coffee Table & Mug',
        shortLabel: 'Coffee Mug',
        description: 'Walnut mid-century coffee table with a fresh pour-over brew and glowing candle.',
        icon: '☕',
        cameraPos: [-1.45, 1.05, 1.65],
        cameraTarget: [-2.65, 0.56, 0.78],
        actionLabelOn: 'Cool Brew',
        actionLabelOff: 'Fresh Brew',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        steam.update(elapsed, active ? (focused ? 0.65 : 0.4) : 0);
        wick.visible = active;
      },
    });
  }

  // =========================================================================
  // 5. INDOOR: ARC FLOOR LAMP
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-4.35, 0, -1.05);

    const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a654', metalness: 0.86, roughness: 0.24 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.08, 18), new THREE.MeshStandardMaterial({ color: '#2b2d30' }));
    base.position.y = 0.04;
    g.add(base);
    g.add(createBox(0.045, 2.05, 0.045, brassMat, 0, 1.06, 0));
    g.add(createBox(0.85, 0.045, 0.045, brassMat, 0.42, 2.06, 0));
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 18, 1, true), brassMat);
    shade.position.set(0.82, 1.94, 0);
    (shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ffcf6b', emissiveIntensity: 1.9 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), bulbMat);
    bulb.position.set(0.82, 1.88, 0);
    const light = new THREE.PointLight('#ffd27d', 2.4, 7.0, 1.5);
    light.position.set(0.82, 1.78, 0);
    g.add(shade, bulb, light);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-lamp',
        name: 'Arc Floor Lamp',
        shortLabel: 'Arc Lamp',
        description: 'Iconic brass mid-century arc lamp arching warmly over the sofa.',
        icon: '💡',
        cameraPos: [-2.45, 1.85, 0.35],
        cameraTarget: [-3.85, 1.68, -1.05],
        actionLabelOn: 'Switch Off',
        actionLabelOff: 'Switch On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, _elapsed, active, focused) {
        bulbMat.emissiveIntensity = active ? (focused ? 2.4 : 1.85) : 0.05;
        light.intensity = active ? (focused ? 3.2 : 2.4) : 0;
      },
    });
  }

  // =========================================================================
  // 6. INDOOR: TURNTABLE & VINYL CONSOLE
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-0.55, 0, -1.55);

    // Real modern wooden cabinet console from Poly Haven
    attachModel('modern_wooden_cabinet', { targetSpan: 1.38, pos: [0, 0, 0], parent: g });

    g.add(createBox(0.56, 0.08, 0.42, new THREE.MeshStandardMaterial({ color: '#242529' }), -0.22, 0.86, 0));
    const record = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.015, 24),
      new THREE.MeshStandardMaterial({ map: createVinylLabelTexture(palette.accent), roughness: 0.25 })
    );
    record.position.set(-0.22, 0.91, 0);
    g.add(record);

    const eqBars: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const bar = createBox(
        0.045,
        0.22,
        0.045,
        new THREE.MeshStandardMaterial({ color: '#61d0a8', emissive: '#3ea37e', emissiveIntensity: 0.9 }),
        0.18 + i * 0.07,
        0.92,
        0
      );
      eqBars.push(bar);
      g.add(bar);
    }

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-turntable',
        name: 'Turntable Console',
        shortLabel: 'Turntable',
        description: 'Walnut hi-fi credenza spinning a jazz LP with bouncing equalizer bars.',
        icon: '🎶',
        cameraPos: [-0.95, 1.38, -0.15],
        cameraTarget: [-0.55, 0.92, -1.55],
        actionLabelOn: 'Pause Record',
        actionLabelOff: 'Play Record',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(dt, elapsed, active) {
        if (active) record.rotation.y -= dt * 2.5;
        eqBars.forEach((b, i) => {
          const s = active ? 0.35 + Math.abs(Math.sin(elapsed * 6.5 + i * 1.1)) * 1.15 : 0.15;
          b.scale.y = s;
          b.position.y = 0.82 + s * 0.11;
        });
      },
    });
  }

  // =========================================================================
  // 7. INDOOR: RETRO TV
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-0.65, 0, 1.35);
    g.rotation.y = -0.68;

    g.add(createRoundedBox(0.92, 0.66, 0.56, 0.025, woodMat, 0, 0.66, 0));
    [
      [-0.36, -0.18],
      [0.36, -0.18],
      [-0.36, 0.18],
      [0.36, 0.18],
    ].forEach(([lx, lz]) => g.add(createBox(0.06, 0.34, 0.06, woodMat, lx, 0.17, lz)));

    const tvCanvas = document.createElement('canvas');
    tvCanvas.width = 256;
    tvCanvas.height = 192;
    const tvCtx = tvCanvas.getContext('2d')!;
    const tvTex = new THREE.CanvasTexture(tvCanvas);
    tvTex.colorSpace = THREE.SRGBColorSpace;
    const screenMat = new THREE.MeshStandardMaterial({
      map: tvTex,
      emissiveMap: tvTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.9,
      roughness: 0.22,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.5), screenMat);
    screen.position.set(-0.05, 0.66, 0.285);
    g.add(screen);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-tv',
        name: 'Retro Console TV',
        shortLabel: 'Retro TV',
        description: 'Classic walnut television cycling through cozy sunset, aquarium, and lo-fi channels.',
        icon: '📺',
        cameraPos: [-1.85, 1.02, 2.55],
        cameraTarget: [-0.65, 0.68, 1.35],
        actionLabelOn: 'Next Channel',
        actionLabelOff: 'Next Channel',
        defaultActive: true,
        cycleCount: 3,
        cycleLabels: ['Sunset Bay', 'Aquarium', 'Lo-Fi Bars'],
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, _focused, cycleIndex) {
        if (active) {
          const lastDraw = (g.userData.lastTvDraw as number | undefined) ?? -1;
          if (elapsed - lastDraw >= 0.083) {
            g.userData.lastTvDraw = elapsed;
            drawTVFrame(tvCtx, cycleIndex, elapsed);
            tvTex.needsUpdate = true;
          }
        }
        screenMat.emissiveIntensity = active ? 0.95 : 0.05;
      },
    });
  }

  // =========================================================================
  // 8. INDOOR: GUITAR & NEON SIGN
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-4.65, 0, 2.25);
    g.rotation.y = Math.PI / 2;

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.1, 18),
      new THREE.MeshStandardMaterial({ color: '#d48d46', roughness: 0.34 })
    );
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.42, 0.15);
    const neck = createBox(0.06, 0.62, 0.04, woodMat, 0, 0.84, 0.15);
    g.add(body, neck);

    const neonMat = new THREE.MeshStandardMaterial({
      color: '#ff90c0',
      emissive: '#ff4f9a',
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    const neonRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 8, 28), neonMat);
    neonRing.position.set(0, 1.95, 0.02);
    const neonLight = new THREE.PointLight('#ff5fa8', 1.6, 4.5, 1.8);
    neonLight.position.set(0, 1.95, 0.3);
    g.add(neonRing, neonLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-guitar',
        name: 'Guitar & Neon Sign',
        shortLabel: 'Guitar & Neon',
        description: 'Spruce acoustic guitar beneath a glowing retro cabin neon ring.',
        icon: '🎸',
        cameraPos: [-3.05, 1.38, 2.25],
        cameraTarget: [-4.65, 1.25, 2.25],
        actionLabelOn: 'Neon Off',
        actionLabelOff: 'Neon On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active) {
        const pulse = 0.92 + Math.sin(elapsed * 4.5) * 0.08;
        neonMat.emissiveIntensity = active ? 1.95 * pulse : 0.08;
        neonLight.intensity = active ? 1.6 * pulse : 0;
      },
    });
  }

  // =========================================================================
  // 9. LEVEL 2: TIMBER CABIN LOFT
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(INDOOR_CX, LEVEL2_Y, 0);

    // Timber platform bed with cozy accent blanket & pillows
    g.add(createRoundedBox(2.05, 0.36, 2.25, 0.03, woodMat, -1.25, 0.18, -1.0));
    g.add(createRoundedBox(1.88, 0.22, 2.08, 0.05, new THREE.MeshStandardMaterial({ color: '#ebe4d6', roughness: 0.9 }), -1.25, 0.44, -1.0));
    g.add(createRoundedBox(1.92, 0.14, 1.3, 0.05, accentMat, -1.25, 0.56, -0.58));
    g.add(createRoundedBox(0.54, 0.14, 0.34, 0.04, new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.85 }), -1.58, 0.62, -1.78));
    g.add(createRoundedBox(0.54, 0.14, 0.34, 0.04, new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.85 }), -0.92, 0.62, -1.78));

    // Dresser, reading lamp, boombox, alarm clock, bowl & loft plant
    attachModel('drawer_cabinet', { targetHeight: 0.88, pos: [1.05, 0.02, -2.05], parent: g });
    attachModel('desk_lamp_arm_01', { targetHeight: 0.48, pos: [0.82, 0.9, -2.05], rotY: 0.4, parent: g });
    attachModel('boombox', { targetSpan: 0.46, pos: [1.34, 0.9, -2.05], rotY: -0.2, parent: g });
    attachModel('wooden_bowl_02', { targetSpan: 0.24, pos: [1.05, 0.9, -1.92], parent: g });
    attachModel('alarm_clock_01', { targetHeight: 0.18, pos: [0.58, 0.9, -1.92], rotY: 0.35, parent: g });
    attachModel('mid_century_lounge_chair', { targetHeight: 0.84, pos: [1.18, 0.02, 0.88], rotY: -2.25, parent: g });
    attachModel('calathea_orbifolia_01', { targetHeight: 0.92, pos: [3.35, 0.02, -1.65], parent: g });

    // Geometric loft rug under bed
    g.add(createBox(2.95, 0.03, 2.75, rugMat, -1.15, 0.025, -0.92));

    // Back wall: National Park Starry Mountain & Cabin Sunset posters
    const parkArt = createFramedPainting(1.38, 0.96, woodMat, createCulturalPaintingTexture('american', 0));
    parkArt.position.set(-1.18, 1.78, -2.84);
    const sunsetArt = createFramedPainting(1.12, 0.78, woodMat, createCulturalPaintingTexture('american', 1));
    sunsetArt.position.set(1.05, 1.74, -2.84);
    g.add(parkArt, sunsetArt);

    // Warm draped string lights across upper back wall
    const loftStrings = createStringLights(
      new THREE.Vector3(-2.55, 2.68, -2.7),
      new THREE.Vector3(2.45, 2.68, -2.7),
      8
    );
    g.add(loftStrings.group);

    const loftLight = new THREE.PointLight('#ffd27d', 2.8, 6.2, 1.6);
    loftLight.position.set(1.05, 1.35, -1.75);
    g.add(loftLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'us-loft',
        name: 'Timber Cabin Loft',
        shortLabel: '2F Cabin Loft',
        description: 'Warm upstairs cabin sleeping loft with a timber bed, dresser, and articulated reading lamp.',
        icon: '🛏️',
        cameraPos: [0.35, LEVEL2_Y + 1.65, 2.55],
        cameraTarget: [INDOOR_CX - 0.3, LEVEL2_Y + 0.68, -0.95],
        actionLabelOn: 'Lamp Off',
        actionLabelOff: 'Lamp On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        loftLight.intensity = active ? (focused ? 3.8 : 2.8) : 0;
        loftStrings.update(elapsed, active);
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
