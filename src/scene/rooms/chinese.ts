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
  OUTDOOR_W,
  PARTITION_X,
} from '../helpers';
import { createPlasterPBR, createStonePBR, createWoodPBR } from '../pbr';
import { createWaterMaterial } from '../shaders';
import { createCulturalPaintingTexture, createInkScreenTexture, createRugTexture } from '../textures';

export function buildChineseRoom(palette: PalettePreset): RoomBuildResult {
  const root = new THREE.Group();
  const items: InteractiveItemHandle[] = [];

  const floorMat = createPolyHavenPBR('herringbone_parquet', { repeatX: 2.5, repeatY: 2.5, colorTint: palette.floor, normalScale: 0.9 });
  const courtyardStone = createPolyHavenPBR('concrete_floor_worn_001', { repeatX: 2.4, repeatY: 2.4, colorTint: '#9c988d', normalScale: 1.1 });
  const wallBackMat = createPolyHavenPBR('clay_plaster', { repeatX: 2.2, repeatY: 1.4, colorTint: palette.wall, normalScale: 0.7 });
  const wallLeftMat = createPolyHavenPBR('clay_plaster', { repeatX: 2.2, repeatY: 1.4, colorTint: palette.wallSecondary, normalScale: 0.7 });
  const woodMat = createWoodPBR(palette.wood, 5, 2, 2, 0.44);
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d8ab4e', metalness: 0.88, roughness: 0.24 });
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.56 });
  const rugMat = new THREE.MeshStandardMaterial({
    map: createRugTexture(palette.rug, palette.accent, 'oriental'),
    roughness: 0.9,
  });
  const baseMat = createWoodPBR(palette.base, 3, 2, 1, 0.65);

  const shell = createIndoorOutdoorShell({
    style: 'chinese',
    indoorFloorMat: floorMat,
    outdoorFloorMat: courtyardStone,
    wallBackMat,
    wallLeftMat,
    baseMat,
    trimMat: woodMat,
    outdoorBackHeight: 1.75,
  });
  root.add(shell.group);

  // Indoor rug & carved trim
  root.add(createBox(3.4, 0.03, 2.7, rugMat, INDOOR_CX + 0.15, 0.015, 0.45));
  root.add(createBox(0.22, 3.6, 0.22, woodMat, -5.02, 1.8, -2.82));

  // New Poly Haven Chinese cabinet, brass vase & wooden bowl
  attachModel('chinese_cabinet', { targetHeight: 1.92, pos: [-4.55, 0, -2.35], rotY: 0, parent: root });
  attachModel('brass_vase_02', { targetHeight: 0.36, pos: [-4.58, 0.85, -1.0], parent: root });
  attachModel('wooden_bowl_02', { targetSpan: 0.28, pos: [-0.75, 0.48, 0.88], parent: root });

  // Decorative vermilion lattice railing along courtyard edge
  const railPostPositions = [PARTITION_X + 0.15, OUTDOOR_CX + 1.95];
  railPostPositions.forEach((px) => {
    root.add(createBox(0.14, 0.9, 0.14, accentMat, px, 0.42, 2.7));
  });
  root.add(createBox(OUTDOOR_W - 0.35, 0.08, 0.12, accentMat, OUTDOOR_CX, 0.78, 2.7));

  // Lightweight Poly Haven courtyard foliage & stool
  attachModel('calathea_orbifolia_01', {
    targetHeight: 1.28,
    pos: [OUTDOOR_CX + 1.42, -0.04, -1.68],
    rotY: -0.5,
    parent: root,
  });
  attachModel('shrub_03', {
    targetSpan: 0.98,
    pos: [OUTDOOR_CX + 1.38, -0.04, 1.85],
    rotY: 0.9,
    parent: root,
  });
  attachModel('potted_plant_04', {
    targetHeight: 1.15,
    pos: [OUTDOOR_CX + 0.45, -0.04, -2.05],
    rotY: 1.3,
    parent: root,
  });
  attachModel('chinese_stool', {
    targetHeight: 0.48,
    pos: [INDOOR_CX + 1.1, 0, 1.48],
    rotY: -0.4,
    parent: root,
  });

  // =========================================================================
  // 1. INDOOR HERO: CARVED BRASS BRAZIER (realistic glowing charcoal fire)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.95, 0, 1.15);

    // Real sculpted brass pot + tripod fire glow
    attachModel('brass_pot_01', { targetSpan: 0.95, pos: [0, 0, 0], parent: g });

    const fire = createRealisticFire({ scale: 0.8, baseIntensity: 4.8, lightDistance: 7.8, emberCount: 32 });
    fire.group.position.y = 0.44;
    g.add(fire.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'cn-brazier',
        name: 'Brass Courtyard Brazier',
        shortLabel: 'Brass Brazier',
        description: 'Gilded bronze tripod brazier crackling warmly with molten embers and layered flames.',
        icon: '🔥',
        cameraPos: [-1.4, 1.18, 2.55],
        cameraTarget: [-2.95, 0.62, 1.15],
        actionLabelOn: 'Dim Coals',
        actionLabelOff: 'Stoke Brazier',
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
  // 2. OUTDOOR HERO: KOI & LOTUS POND
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX - 0.1, 0, 0.2);

    // 3 well-placed mossy rock clusters + sculpted dark-granite coping stone rim ring
    [0.35, 2.4, 4.5].forEach((a, i) => {
      attachModel(i % 2 === 0 ? 'rock_moss_set_02' : 'rock_moss_set_01', {
        targetSpan: i === 1 ? 1.18 : 1.02,
        pos: [Math.cos(a) * 1.36, -0.05, Math.sin(a) * 1.14],
        rotY: a + 0.6,
        parent: g,
      });
    });
    const pondRimMat = createStonePBR('#5c5c56', 2, 1);
    const pondRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.14, 10, 32),
      pondRimMat
    );
    pondRim.rotation.x = Math.PI / 2;
    pondRim.scale.set(1.06, 0.88, 0.62);
    pondRim.position.y = 0.12;
    pondRim.receiveShadow = true;
    pondRim.castShadow = true;
    g.add(pondRim);
    attachModel('fern_02', { targetHeight: 0.58, pos: [1.35, -0.04, -0.92], rotY: 0.7, parent: g });

    const waterMat = createWaterMaterial('#0c2f29', '#255c50');
    waterMat.uniforms.uOpacity.value = 0.84;
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.42, 32), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.scale.set(1.06, 0.88, 1);
    water.position.y = 0.16;
    g.add(water);

    // Lotus pads & blooming pink flowers
    const padMat = new THREE.MeshStandardMaterial({ color: '#3f7545', roughness: 0.68 });
    const lotusMat = new THREE.MeshStandardMaterial({ color: '#f5a6be', roughness: 0.45 });
    [
      [-0.55, -0.35, 0.24, true],
      [-0.25, -0.58, 0.19, false],
      [0.62, 0.28, 0.25, true],
      [0.42, -0.42, 0.2, false],
    ].forEach(([lx, lz, r, hasFlower]) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(r as number, r as number, 0.02, 14), padMat);
      pad.position.set(lx as number, 0.18, lz as number);
      g.add(pad);
      if (hasFlower) {
        const flower = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 8), lotusMat);
        flower.rotation.x = Math.PI;
        flower.position.set(lx as number, 0.24, lz as number);
        g.add(flower);
      }
    });

    // Articulated multi-part swimming Koi fish with calico markings & wagging tail/fins
    const makeKoiTexture = (base: string, spot1: string, spot2: string) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 128, 64);
      ctx.fillStyle = spot1;
      ctx.beginPath();
      ctx.ellipse(42, 28, 22, 16, 0.2, 0, Math.PI * 2);
      ctx.ellipse(90, 38, 18, 13, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spot2;
      ctx.beginPath();
      ctx.ellipse(68, 22, 10, 8, 0.4, 0, Math.PI * 2);
      ctx.ellipse(24, 42, 8, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const koiPalettes: [string, string, string][] = [
      ['#f4efe6', '#d94d1e', '#1e1c1a'],
      ['#e65a22', '#f7f2e8', '#1f1c18'],
      ['#f0b330', '#f7f2e8', '#b5371c'],
    ];

    const koiGroup: THREE.Group[] = [];
    koiPalettes.forEach(([base, s1, s2], idx) => {
      const kf = new THREE.Group();
      const skinMat = new THREE.MeshStandardMaterial({
        map: makeKoiTexture(base, s1, s2),
        roughness: 0.16,
        metalness: 0.08,
      });
      const finMat = new THREE.MeshStandardMaterial({
        color: '#f7ece0',
        roughness: 0.3,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });

      // Streamlined lathe body (pointed nose & tapered tail)
      const bodyPts = [
        new THREE.Vector2(0, 0.18),
        new THREE.Vector2(0.036, 0.13),
        new THREE.Vector2(0.052, 0.05),
        new THREE.Vector2(0.044, -0.04),
        new THREE.Vector2(0.022, -0.14),
        new THREE.Vector2(0.008, -0.18),
      ];
      const body = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 14), skinMat);
      body.rotation.x = Math.PI / 2;
      body.scale.set(0.85, 1, 0.65);
      kf.add(body);

      // Sweeping translucent pectoral fins
      const finGeo = new THREE.PlaneGeometry(0.11, 0.065);
      const finL = new THREE.Mesh(finGeo, finMat);
      finL.rotation.x = -Math.PI / 2;
      finL.rotation.z = 0.55;
      finL.position.set(0.058, 0, 0.055);
      const finR = finL.clone();
      finR.rotation.z = -0.55;
      finR.position.set(-0.058, 0, 0.055);
      kf.add(finL, finR);

      // Articulated wagging tail fin
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0, -0.17);
      const tailShape = new THREE.Shape();
      tailShape.moveTo(0, 0);
      tailShape.lineTo(-0.075, -0.12);
      tailShape.quadraticCurveTo(0, -0.08, 0.075, -0.12);
      tailShape.closePath();
      const tailMesh = new THREE.Mesh(new THREE.ShapeGeometry(tailShape), finMat);
      tailMesh.rotation.x = Math.PI / 2;
      tailPivot.add(tailMesh);
      kf.add(tailPivot);

      kf.position.y = 0.14;
      kf.userData = {
        radius: 0.42 + idx * 0.28,
        speed: 0.38 + idx * 0.12,
        phase: idx * 2.15,
        tailPivot,
        finL,
        finR,
      };
      koiGroup.push(kf);
      g.add(kf);
    });

    const pondLight = new THREE.PointLight('#6ec9b8', 1.2, 4.5, 1.8);
    pondLight.position.set(0, 0.4, 0);
    g.add(pondLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'cn-pond',
        name: 'Koi & Lotus Pond',
        shortLabel: 'Koi Pond',
        description: 'Tranquil stone courtyard pond with blooming pink lotuses and animated swimming koi fish.',
        icon: '🐟',
        cameraPos: [OUTDOOR_CX, 1.55, 2.95],
        cameraTarget: [OUTDOOR_CX - 0.1, 0.22, 0.2],
        actionLabelOn: 'Rest Koi',
        actionLabelOff: 'Swim Koi',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, _focused, _cycle, timeOfDay) {
        waterMat.uniforms.uTime.value = elapsed;
        waterMat.uniforms.uSkyTint.value.set(
          timeOfDay === 'sunset' ? '#ffba82' : timeOfDay === 'night' ? '#496394' : '#d8eeff'
        );
        koiGroup.forEach((kf) => {
          const swimRate = active ? 1 : 0.18;
          const t = elapsed * kf.userData.speed * swimRate + kf.userData.phase;
          const r = kf.userData.radius;
          kf.position.x = Math.cos(t) * r;
          kf.position.z = Math.sin(t) * r * 0.8;
          kf.rotation.y = -t;
          // Natural tail wag & pectoral fin flutter
          const wag = Math.sin(elapsed * (active ? 7.5 : 2.2) + kf.userData.phase);
          kf.userData.tailPivot.rotation.y = wag * 0.36;
          kf.userData.finL.rotation.y = wag * 0.18;
          kf.userData.finR.rotation.y = -wag * 0.18;
        });
        pondLight.intensity = timeOfDay === 'night' ? 2.2 : 0.9;
      },
    });
  }

  // =========================================================================
  // 3. INDOOR: GONGFU TEA TABLE
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.1, 0, 0.65);

    // Authentic Poly Haven Chinese tea table & armchair + real porcelain tea set
    attachModel('chinese_tea_table', { targetSpan: 1.45, pos: [0, 0, 0], parent: g });
    attachModel('chinese_armchair', { targetHeight: 1.0, pos: [-0.95, 0, -0.15], rotY: 1.35, parent: g });
    attachModel('tea_set_01', { targetSpan: 0.68, pos: [0, 0.48, 0], rotY: 0.3, parent: g });

    const steam = createSteamPlumeCluster(2, 0.22, 0.52, '#f5f2eb');
    steam.group.position.set(-0.1, 0.64, 0);
    g.add(steam.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'cn-tea',
        name: 'Gongfu Tea Table',
        shortLabel: 'Gongfu Tea',
        description: 'Rosewood tea table set with a clay Yixing teapot and celadon tasting cups.',
        icon: '🫖',
        cameraPos: [-0.2, 1.24, 1.88],
        cameraTarget: [-1.1, 0.72, 0.65],
        actionLabelOn: 'Stop Steep',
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
  // 4. INDOOR: SILK PALACE LANTERN
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.35, 2.55, -0.85);

    g.add(createBox(0.025, 0.85, 0.025, goldMat, 0, 0.52, 0));
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#c92e24',
      emissive: '#ff5226',
      emissiveIntensity: 1.5,
      roughness: 0.48,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), bodyMat);
    body.scale.set(1, 0.86, 1);
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16), goldMat);
    capT.position.y = 0.25;
    const capB = capT.clone();
    capB.position.y = -0.25;
    const tassel = createBox(0.055, 0.34, 0.055, accentMat, 0, -0.45, 0);
    g.add(body, capT, capB, tassel);

    const light = new THREE.PointLight('#ff8243', 2.8, 7.0, 1.5);
    light.position.set(0, -0.1, 0);
    g.add(light);

    root.add(g);

    items.push({
      meta: {
        id: 'cn-lantern',
        name: 'Silk Palace Lantern',
        shortLabel: 'Silk Lantern',
        description: 'Crimson silk lantern trimmed in gold leaf with a gently swaying tassel.',
        icon: '🏮',
        cameraPos: [-0.25, 2.25, 0.75],
        cameraTarget: [-1.35, 2.45, -0.85],
        actionLabelOn: 'Dim Lantern',
        actionLabelOff: 'Brighten',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        g.rotation.z = Math.sin(elapsed * 1.5) * 0.04;
        tassel.rotation.z = Math.sin(elapsed * 2.4 - 0.5) * 0.12;
        const m = active ? (focused ? 1.45 : 1.0) : 0.15;
        bodyMat.emissiveIntensity = 1.45 * m;
        light.intensity = 2.8 * m;
      },
    });
  }

  // =========================================================================
  // 5. INDOOR: CELADON INCENSE BURNER
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-4.58, 0, -0.65);

    // Authentic Poly Haven Chinese console table & incense vessel
    attachModel('chinese_console_table', { targetSpan: 1.35, pos: [0, 0, 0], rotY: Math.PI / 2, parent: g });
    attachModel('brass_pot_01', { targetHeight: 0.28, pos: [0, 0.85, 0], parent: g });

    const smoke = createSteamPlumeCluster(3, 0.24, 0.88, '#dce5ec');
    smoke.group.position.set(0, 1.16, 0);
    g.add(smoke.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'cn-incense',
        name: 'Celadon Incense Burner',
        shortLabel: 'Incense',
        description: 'Sandalwood incense curling upward from a glazed celadon censer.',
        icon: '💨',
        cameraPos: [-3.1, 1.55, -0.35],
        cameraTarget: [-4.58, 1.32, -0.65],
        actionLabelOn: 'Extinguish',
        actionLabelOff: 'Light Incense',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        smoke.update(elapsed * 0.85, active ? (focused ? 0.65 : 0.42) : 0);
      },
    });
  }

  // =========================================================================
  // 6. INDOOR: FOLDING INK SCREEN
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.95, 0, -2.18);

    const screenTex = [0, 1, 2].map((v) => createInkScreenTexture(v));
    const artMat = new THREE.MeshStandardMaterial({ map: screenTex[0], roughness: 0.78 });

    [-0.78, 0, 0.78].forEach((px, idx) => {
      const panel = new THREE.Group();
      panel.position.set(px, 1.05, idx === 1 ? -0.14 : 0);
      panel.rotation.y = idx === 0 ? 0.25 : idx === 2 ? -0.25 : 0;
      panel.add(createRoundedBox(0.76, 2.02, 0.06, 0.015, woodMat, 0, 0, 0));
      const art = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 1.82), artMat);
      art.position.z = 0.035;
      panel.add(art);
      g.add(panel);
    });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'cn-screen',
        name: 'Folding Ink Screen',
        shortLabel: 'Ink Screen',
        description: 'Three-panel rosewood divider showcasing misty mountain shanshui brushwork.',
        icon: '🖼️',
        cameraPos: [-2.45, 1.28, 0.25],
        cameraTarget: [-2.95, 1.15, -2.18],
        actionLabelOn: 'Next Painting',
        actionLabelOff: 'Next Painting',
        defaultActive: true,
        cycleCount: 3,
        cycleLabels: ['Dawn Peaks', 'Jade Mist', 'Autumn Seal'],
      },
      group: g,
      hitObjects: [g],
      update(_dt, _elapsed, _active, _focused, cycleIndex) {
        artMat.map = screenTex[cycleIndex % 3];
        artMat.needsUpdate = true;
      },
    });
  }

  // =========================================================================
  // 7. OUTDOOR: STONE GARDEN LANTERN & FIREFLIES
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX - 1.45, 0, -1.65);

    // Real sculpted courtyard wooden lantern model
    attachModel('wooden_lantern_01', { targetHeight: 1.15, pos: [0, 0, 0], parent: g });
    const light = new THREE.PointLight('#ffaa4a', 2.8, 6.2, 1.6);
    light.position.set(0, 0.78, 0.1);
    g.add(light);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'cn-garden-lantern',
        name: 'Courtyard Garden Lantern',
        shortLabel: 'Garden Lantern',
        description: 'Warm carved lantern reflecting golden light onto the koi pond.',
        icon: '✨',
        cameraPos: [OUTDOOR_CX - 0.25, 1.25, 0.0],
        cameraTarget: [OUTDOOR_CX - 1.45, 0.9, -1.65],
        actionLabelOn: 'Extinguish',
        actionLabelOff: 'Light Lantern',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.92 + Math.sin(elapsed * 6.5) * 0.08;
        light.intensity = active ? (focused ? 3.8 : 2.8) * flick : 0;
      },
    });
  }

  // =========================================================================
  // 8. INDOOR: PORCELAIN VASE & FIREFLIES
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-0.35, 0, -2.0);

    g.add(createRoundedBox(0.56, 0.92, 0.56, 0.02, woodMat, 0, 0.46, 0));
    const vase = attachModel('antique_ceramic_vase_01', { targetHeight: 0.62, pos: [0, 0.92, 0], parent: g });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'cn-vase',
        name: 'Ming Porcelain Vase',
        shortLabel: 'Porcelain Vase',
        description: 'Glossy blue-and-white porcelain vase resting on a carved rosewood pedestal.',
        icon: '🏺',
        cameraPos: [-1.4, 1.38, -0.55],
        cameraTarget: [-0.35, 1.15, -2.0],
        actionLabelOn: 'Toggle Shine',
        actionLabelOff: 'Toggle Shine',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active) {
        if (active) vase.rotation.y = Math.sin(elapsed * 0.6) * 0.05;
      },
    });
  }

  // =========================================================================
  // 9. LEVEL 2: UPPER SCHOLAR'S PAVILION
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(INDOOR_CX, LEVEL2_Y, 0);

    // Folding Chinese screen panels, armchair & scholar's desk
    attachModel('chinese_screen_panels', { targetHeight: 1.95, pos: [-1.55, 0.02, -2.05], rotY: 0.15, parent: g });
    attachModel('chinese_armchair', { targetHeight: 1.0, pos: [-0.95, 0.02, -0.15], rotY: 1.25, parent: g });
    attachModel('chinese_console_table', { targetSpan: 1.45, pos: [0.55, 0.02, -1.25], rotY: 0, parent: g });
    attachModel('brass_vase_01', { targetHeight: 0.36, pos: [0.55, 0.86, -1.25], parent: g });
    attachModel('ceramic_vase_04', { targetHeight: 0.3, pos: [0.88, 0.86, -1.24], parent: g });
    attachModel('tea_set_01', { targetSpan: 0.56, pos: [0.18, 0.86, -1.22], parent: g });
    attachModel('antique_ceramic_vase_01', { targetHeight: 0.58, pos: [1.92, 0.02, -2.15], parent: g });
    attachModel('potted_plant_04', { targetHeight: 0.92, pos: [3.35, 0.02, -1.65], parent: g });

    // Back wall: Shanshui Ink-Wash & Plum Blossom framed paintings
    const shanshui = createFramedPainting(1.52, 1.0, woodMat, createCulturalPaintingTexture('chinese', 0));
    shanshui.position.set(0.85, 1.72, -2.84);
    const plum = createFramedPainting(1.12, 0.78, woodMat, createCulturalPaintingTexture('chinese', 1));
    plum.rotation.y = Math.PI / 2;
    plum.position.set(-2.74, 1.68, -0.55);
    g.add(shanshui, plum);

    // Decorative vermilion silk wall knot & tassel ornaments
    [-1.95, 2.05].forEach((kx) => {
      const knot = createRoundedBox(0.22, 0.22, 0.04, 0.04, accentMat, kx, 1.98, -2.82);
      const tassel = createBox(0.06, 0.36, 0.03, accentMat, kx, 1.68, -2.82);
      g.add(knot, tassel);
    });

    // Hanging crimson silk pavilion lantern
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#c92e24',
      emissive: '#ff5226',
      emissiveIntensity: 1.45,
      roughness: 0.48,
    });
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), lanternMat);
    lantern.scale.set(1, 0.86, 1);
    lantern.position.set(0.0, 2.25, 0.0);
    g.add(lantern);
    const studyLight = new THREE.PointLight('#ff8c4a', 3.0, 6.8, 1.5);
    studyLight.position.set(0.0, 2.05, 0.1);
    g.add(studyLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'cn-study',
        name: "Upper Scholar's Pavilion",
        shortLabel: "2F Scholar's Loft",
        description: 'Serene upper pavilion with folding screen panels, rosewood armchair, and glowing crimson lantern.',
        icon: '🏮',
        cameraPos: [0.35, LEVEL2_Y + 1.65, 2.55],
        cameraTarget: [INDOOR_CX - 0.1, LEVEL2_Y + 0.95, -1.05],
        actionLabelOn: 'Dim Lantern',
        actionLabelOff: 'Brighten',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        lantern.rotation.z = Math.sin(elapsed * 1.4) * 0.04;
        const m = active ? (focused ? 1.45 : 1.0) : 0.12;
        lanternMat.emissiveIntensity = 1.4 * m;
        studyLight.intensity = 3.0 * m;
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
