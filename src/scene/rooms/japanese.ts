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
import { createPlasterPBR, createStonePBR, createTatamiPBR, createWoodPBR } from '../pbr';
import { createWaterMaterial } from '../shaders';
import { createCulturalPaintingTexture, createScrollArtTexture } from '../textures';

export function buildJapaneseRoom(palette: PalettePreset): RoomBuildResult {
  const root = new THREE.Group();
  const items: InteractiveItemHandle[] = [];

  const floorMat = createTatamiPBR(palette.floor);
  const outdoorStoneMat = createPolyHavenPBR('concrete_floor_worn_001', { repeatX: 2.5, repeatY: 2.5, colorTint: '#9a9b90', normalScale: 1.2 });
  const wallBackMat = createPolyHavenPBR('clay_plaster', { repeatX: 2.2, repeatY: 1.4, colorTint: palette.wall, normalScale: 0.7 });
  const wallLeftMat = createPolyHavenPBR('clay_plaster', { repeatX: 2.2, repeatY: 1.4, colorTint: palette.wallSecondary, normalScale: 0.7 });
  const woodMat = createWoodPBR(palette.wood, 5, 2, 2, 0.56);
  const darkWoodMat = createWoodPBR('#3d281c', 4, 1, 1, 0.5);
  const engawaMat = createPolyHavenPBR('wood_floor_deck', { repeatX: 1, repeatY: 3.5, colorTint: '#b88e68', normalScale: 1.0 });
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.78 });
  const rugMat = new THREE.MeshStandardMaterial({ color: palette.rug, roughness: 0.88 });
  const baseMat = createWoodPBR(palette.base, 3, 2, 1, 0.68);
  const rockMat = createStonePBR('#72726a', 1, 1);

  const shell = createIndoorOutdoorShell({
    style: 'japanese',
    indoorFloorMat: floorMat,
    outdoorFloorMat: outdoorStoneMat,
    wallBackMat,
    wallLeftMat,
    baseMat,
    trimMat: woodMat,
    outdoorBackHeight: 1.65,
  });
  root.add(shell.group);

  // Indoor architectural beams & tokonoma alcove platform
  root.add(createBox(0.18, 3.6, 0.18, woodMat, -5.02, 1.8, -2.82));
  root.add(createBox(5.6, 0.1, 0.08, woodMat, INDOOR_CX, 2.65, -2.86));
  root.add(createBox(0.08, 0.1, 5.8, woodMat, -5.06, 2.65, 0));
  root.add(createRoundedBox(2.2, 0.14, 1.0, 0.02, woodMat, -3.9, 0.07, -2.38));

  // New Poly Haven tokonoma & veranda accents
  attachModel('wooden_bowl_02', { targetSpan: 0.32, pos: [-4.45, 0.14, -2.35], parent: root });
  attachModel('ceramic_vase_03', { targetHeight: 0.42, pos: [-3.35, 0.14, -2.35], parent: root });
  attachModel('brass_vase_02', { targetHeight: 0.28, pos: [-3.82, 0.14, -2.32], parent: root });
  attachModel('Lantern_01', { targetHeight: 0.34, pos: [PARTITION_X + 0.58, 0.13, 2.15], parent: root });

  // Bamboo privacy fence along back of outdoor sector
  const bambooMat = new THREE.MeshStandardMaterial({ color: '#58784a', roughness: 0.62 });
  for (let i = 0; i < 20; i++) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 2.15, 8), bambooMat);
    stalk.position.set(PARTITION_X + 0.35 + i * 0.21, 1.05, -2.74);
    stalk.castShadow = true;
    root.add(stalk);
  }

  // Wooden engawa veranda deck overlooking the hot spring
  root.add(createRoundedBox(1.15, 0.18, 5.7, 0.02, engawaMat, PARTITION_X + 0.58, 0.04, 0));

  // Lightweight Poly Haven garden foliage beside the onsen
  attachModel('potted_plant_04', {
    targetHeight: 1.55,
    pos: [OUTDOOR_CX + 1.48, -0.04, -1.72],
    rotY: 0.65,
    parent: root,
  });
  attachModel('calathea_orbifolia_01', {
    targetHeight: 1.15,
    pos: [OUTDOOR_CX + 1.38, -0.04, 1.82],
    rotY: 1.2,
    parent: root,
  });
  attachModel('shrub_03', {
    targetSpan: 1.05,
    pos: [OUTDOOR_CX + 0.55, -0.04, -2.1],
    rotY: 2.1,
    parent: root,
  });

  // Stepping stones leading from engawa to hot spring
  [
    [1.82, 1.65],
    [2.12, 2.08],
    [2.65, 2.2],
  ].forEach(([sx, sz]) => {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 8), rockMat);
    stone.position.set(sx, 0.01, sz);
    stone.receiveShadow = true;
    root.add(stone);
  });

  // =========================================================================
  // 1. INDOOR: IRORI HEARTH (realistic sunken charcoal fire + kettle)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.95, 0, -0.15);

    const frameW = 1.55;
    g.add(createRoundedBox(frameW, 0.12, 0.18, 0.02, darkWoodMat, 0, 0.06, frameW / 2 - 0.09));
    g.add(createRoundedBox(frameW, 0.12, 0.18, 0.02, darkWoodMat, 0, 0.06, -frameW / 2 + 0.09));
    g.add(createRoundedBox(0.18, 0.12, frameW - 0.36, 0.02, darkWoodMat, -frameW / 2 + 0.09, 0.06, 0));
    g.add(createRoundedBox(0.18, 0.12, frameW - 0.36, 0.02, darkWoodMat, frameW / 2 - 0.09, 0.06, 0));

    // Recessed ash pit
    g.add(createBox(1.2, 0.06, 1.2, createStonePBR('#45403a', 1, 1), 0, 0.02, 0));

    // Hanging iron kettle (tetsubin) + real brass pot aesthetic
    const ironMat = new THREE.MeshStandardMaterial({ color: '#1e2024', metalness: 0.78, roughness: 0.42 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.55, 8), ironMat);
    rod.position.set(0, 1.52, 0);
    g.add(rod);
    const kettle = attachModel('brass_pot_01', { targetHeight: 0.34, pos: [0, 0.56, 0], parent: g });

    const fire = createRealisticFire({ scale: 0.9, baseIntensity: 4.5, lightDistance: 7.5, emberCount: 32 });
    fire.group.position.set(0, 0.06, 0);
    g.add(fire.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'jp-irori',
        name: 'Irori Sunken Hearth',
        shortLabel: 'Irori Fire',
        description: 'Traditional sunken hearth with realistic glowing embers heating a cast-iron tetsubin kettle.',
        icon: '🔥',
        cameraPos: [-1.15, 0.92, 1.45],
        cameraTarget: [-2.95, 0.38, -0.15],
        actionLabelOn: 'Dim Hearth',
        actionLabelOff: 'Stoke Fire',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        fire.update(elapsed, active, focused);
        kettle.position.y = 0.56 + (active ? Math.sin(elapsed * 2.2) * 0.008 : 0);
      },
    });
  }

  // =========================================================================
  // 2. OUTDOOR HERO: ROTENBURO HOT SPRING (ONSEN)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX + 0.15, 0, 0.25);

    // 3 well-placed mossy rock clusters + sculpted low carved stone rim ring (gap-free, low-poly)
    const rockAngles = [0.28, 2.38, 4.48];
    rockAngles.forEach((a, i) => {
      attachModel(i % 2 === 0 ? 'rock_moss_set_01' : 'rock_moss_set_02', {
        targetSpan: i === 0 ? 1.22 : 1.08,
        pos: [Math.cos(a) * 1.26, -0.04, Math.sin(a) * 1.08],
        rotY: a + 0.8,
        parent: g,
      });
    });
    const stoneRimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.26, 0.14, 10, 32),
      rockMat
    );
    stoneRimRing.rotation.x = Math.PI / 2;
    stoneRimRing.scale.set(1.06, 0.9, 0.55);
    stoneRimRing.position.y = 0.06;
    stoneRimRing.receiveShadow = true;
    stoneRimRing.castShadow = true;
    g.add(stoneRimRing);
    // Real ferns tucked beside the hot spring stones
    attachModel('fern_02', { targetHeight: 0.65, pos: [-1.15, -0.04, -0.95], rotY: 0.5, parent: g });
    attachModel('fern_02', { targetHeight: 0.52, pos: [1.32, -0.04, 0.78], rotY: -1.1, parent: g });

    // === Solid 3D Hinoki Cedar Wooden Onsen Tub (prevents flat disc look from eye level) ===
    const hinokiWallMat = createWoodPBR('#a87a4e', 8, 2, 1, 0.58);
    const hinokiRimMat = createWoodPBR('#bf9060', 4, 2, 1, 0.52);
    const ironHoopMat = new THREE.MeshStandardMaterial({
      color: '#25272b',
      metalness: 0.85,
      roughness: 0.36,
    });
    const innerStoneMat = createStonePBR('#3d484d', 2, 2);

    // Outer solid tapered wooden tub wall (using open LatheGeometry with thickness)
    const tubHeight = 0.56;
    const tubOuterR = 1.24;
    const tubInnerR = 1.08;
    const tubProfile = [
      new THREE.Vector2(0.0, 0.02),
      new THREE.Vector2(tubOuterR - 0.06, 0.02),
      new THREE.Vector2(tubOuterR, tubHeight),
      new THREE.Vector2(tubInnerR, tubHeight),
      new THREE.Vector2(tubInnerR - 0.04, 0.14),
      new THREE.Vector2(0.0, 0.14),
    ];
    const tubMesh = new THREE.Mesh(new THREE.LatheGeometry(tubProfile, 40), hinokiWallMat);
    tubMesh.scale.set(1.06, 1, 0.9);
    tubMesh.castShadow = true;
    tubMesh.receiveShadow = true;
    g.add(tubMesh);

    // Wide beveled Hinoki wooden lip / rim cap around top of tub
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.095, 12, 40), hinokiRimMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.scale.set(1.06, 0.9, 0.58);
    rimRing.position.y = tubHeight;
    rimRing.castShadow = true;
    rimRing.receiveShadow = true;
    g.add(rimRing);

    // Two dark iron barrel binding hoops wrapping the wooden tub
    [0.18, 0.41].forEach((hy, idx) => {
      const hr = tubOuterR - (idx === 0 ? 0.042 : 0.014);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.018, 8, 40), ironHoopMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.scale.set(1.06, 0.9, 1);
      hoop.position.y = hy;
      g.add(hoop);
    });

    // Dark mineral stone floor inside the tub so water reads with real depth
    const tubFloor = new THREE.Mesh(new THREE.CircleGeometry(tubInnerR - 0.03, 36), innerStoneMat);
    tubFloor.rotation.x = -Math.PI / 2;
    tubFloor.scale.set(1.06, 0.9, 1);
    tubFloor.position.y = 0.15;
    tubFloor.receiveShadow = true;
    g.add(tubFloor);

    // Wooden stepping bench at front edge of the onsen tub
    g.add(createRoundedBox(0.92, 0.24, 0.36, 0.02, hinokiRimMat, -0.35, 0.12, 1.24));

    // Animated milky-mineral thermal onsen water recessed cleanly INSIDE the wooden tub
    const waterMat = createWaterMaterial('#497d8a', '#b6dde6');
    waterMat.uniforms.uOpacity.value = 0.88;
    const waterMesh = new THREE.Mesh(new THREE.CircleGeometry(tubInnerR + 0.01, 36), waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.scale.set(1.06, 0.9, 1);
    waterMesh.position.y = 0.46;
    g.add(waterMesh);

    // Subtle rising white mineral foam rings on surface
    const foamMat = new THREE.MeshBasicMaterial({
      color: '#e8f6fa',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const foamRing1 = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 24), foamMat);
    foamRing1.rotation.x = -Math.PI / 2;
    foamRing1.position.set(0.56, 0.475, -0.22);
    const foamRing2 = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.18, 24), foamMat);
    foamRing2.rotation.x = -Math.PI / 2;
    foamRing2.position.set(-0.28, 0.475, 0.18);
    g.add(foamRing1, foamRing2);

    // Real Poly Haven wooden bath bucket & folded towel seated right on the wooden rim
    attachModel('wooden_bucket_01', {
      targetHeight: 0.24,
      pos: [-0.94, tubHeight + 0.03, 0.56],
      rotY: 0.4,
      parent: g,
    });
    const towel = createRoundedBox(0.28, 0.06, 0.2, 0.025, new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.92 }), -0.62, tubHeight + 0.065, 0.84);
    g.add(towel);

    // Bamboo shishi-odoshi pouring spout arched over the wooden rim
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.98, 10), bambooMat);
    spout.rotation.z = 1.28;
    spout.position.set(1.06, 0.88, -0.22);
    const stream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.034, 0.38, 8),
      new THREE.MeshStandardMaterial({
        color: '#dff6fa',
        transparent: true,
        opacity: 0.82,
        roughness: 0.08,
      })
    );
    stream.position.set(0.64, 0.64, -0.22);
    g.add(spout, stream);

    // Thick lush rising hot spring steam plumes
    const steam = createSteamPlumeCluster(10, 1.45, 1.85, '#f4f9fc');
    steam.group.position.y = 0.46;
    g.add(steam.group);

    // Underwater warm amber glow
    const onsenLight = new THREE.PointLight('#6dd4d4', 1.5, 4.8, 1.8);
    onsenLight.position.set(0, 0.55, 0);
    g.add(onsenLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'jp-onsen',
        name: 'Rotenburo Hot Spring',
        shortLabel: 'Hot Spring',
        description: 'Steaming natural rock outdoor onsen fed by a bamboo spout overlooking the maple garden.',
        icon: '♨️',
        cameraPos: [OUTDOOR_CX + 0.1, 1.48, 2.95],
        cameraTarget: [OUTDOOR_CX + 0.15, 0.32, 0.2],
        actionLabelOn: 'Calm Steam',
        actionLabelOff: 'Full Heat',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused, _cycle, timeOfDay) {
        waterMat.uniforms.uTime.value = elapsed;
        waterMat.uniforms.uSkyTint.value.set(
          timeOfDay === 'sunset' ? '#ffba82' : timeOfDay === 'night' ? '#496394' : '#d8eeff'
        );
        stream.visible = active;
        if (active) {
          stream.scale.x = 0.85 + Math.sin(elapsed * 14) * 0.18;
          stream.scale.z = 0.85 + Math.cos(elapsed * 12) * 0.18;
          const f1 = 1 + ((elapsed * 0.7) % 1.4);
          foamRing1.scale.setScalar(f1);
          const f2 = 1 + (((elapsed * 0.55) + 0.6) % 1.3);
          foamRing2.scale.setScalar(f2);
        }
        steam.update(elapsed, active ? (focused ? 0.72 : 0.55) : 0.1);
        onsenLight.intensity = timeOfDay === 'night' ? 2.6 : active ? 1.4 : 0.4;
      },
    });
  }

  // =========================================================================
  // 3. OUTDOOR: STONE TORO LANTERN
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX - 1.05, 0, -1.65);

    // Real wooden Japanese-style lantern model + warm glowing firebox light
    attachModel('wooden_lantern_01', { targetHeight: 1.08, pos: [0, 0, 0], parent: g });
    const light = new THREE.PointLight('#ffaa4a', 2.8, 6.2, 1.6);
    light.position.set(0, 0.72, 0.12);
    g.add(light);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'jp-toro',
        name: 'Stone Garden Lantern',
        shortLabel: 'Toro Lantern',
        description: 'Carved granite yukimi-doro lantern lighting the path to the steaming hot spring.',
        icon: '🏮',
        cameraPos: [OUTDOOR_CX - 0.1, 1.15, 0.15],
        cameraTarget: [OUTDOOR_CX - 1.05, 0.85, -1.65],
        actionLabelOn: 'Extinguish',
        actionLabelOff: 'Light Lantern',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.9 + Math.sin(elapsed * 7.2) * 0.1;
        light.intensity = active ? (focused ? 3.8 : 2.8) * flick : 0;
      },
    });
  }

  // =========================================================================
  // 4. SLIDING SHOJI PARTITION (indoor <-> outdoor glass/washi door)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(PARTITION_X, 1.55, 0);

    const paperMat = new THREE.MeshStandardMaterial({
      color: '#fbf3e1',
      emissive: '#ffdca8',
      emissiveIntensity: 0.1,
      roughness: 0.86,
      transparent: true,
      opacity: 0.65,
    });
    const makePanel = (z: number) => {
      const p = new THREE.Group();
      p.position.set(0, 0, z);
      p.add(createBox(0.05, 3.05, 1.48, paperMat, 0, 0, 0));
      p.add(createBox(0.07, 3.08, 0.06, woodMat, 0, 0, -0.74));
      p.add(createBox(0.07, 3.08, 0.06, woodMat, 0, 0, 0.74));
      p.add(createBox(0.07, 0.06, 1.5, woodMat, 0, 1.5, 0));
      p.add(createBox(0.07, 0.06, 1.5, woodMat, 0, -1.5, 0));
      for (const gy of [-0.75, 0, 0.75]) p.add(createBox(0.065, 0.03, 1.46, woodMat, 0, gy, 0));
      return p;
    };
    const pBack = makePanel(-0.85);
    const pFront = makePanel(0.85);
    pFront.position.x = 0.06;
    g.add(pBack, pFront);

    root.add(g);

    items.push({
      meta: {
        id: 'jp-shoji',
        name: 'Shoji Veranda Doors',
        shortLabel: 'Shoji Doors',
        description: 'Sliding rice-paper lattice doors opening the tea room straight to the hot spring garden.',
        icon: '🚪',
        cameraPos: [-1.45, 1.55, 2.35],
        cameraTarget: [PARTITION_X + 0.8, 1.25, -0.1],
        actionLabelOn: 'Slide Closed',
        actionLabelOff: 'Slide Open',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, _elapsed, active) {
        const off = active ? 1.15 : 0;
        pBack.position.z += (-0.85 - off - pBack.position.z) * 0.1;
        pFront.position.z += (0.85 + off - pFront.position.z) * 0.1;
      },
    });
  }

  // =========================================================================
  // 5. INDOOR: KOTATSU & MATCHA TEA SET
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.1, 0, 1.35);

    g.add(createRoundedBox(1.55, 0.42, 1.25, 0.08, rugMat, 0, 0.21, 0));
    g.add(createRoundedBox(1.42, 0.08, 1.12, 0.025, woodMat, 0, 0.46, 0));
    g.add(createRoundedBox(0.62, 0.03, 0.42, 0.01, darkWoodMat, 0, 0.515, 0));

    // Photorealistic ceramic tea set model from Poly Haven
    attachModel('tea_set_01', { targetSpan: 0.78, pos: [0, 0.5, 0], rotY: 0.25, parent: g });

    const steam = createSteamPlumeCluster(2, 0.22, 0.52, '#ffffff');
    steam.group.position.set(-0.1, 0.68, 0);
    g.add(steam.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'jp-kotatsu',
        name: 'Kotatsu & Tea Set',
        shortLabel: 'Kotatsu Tea',
        description: 'Quilted low table with freshly brewed matcha steaming in a glazed ceramic kyusu.',
        icon: '🍵',
        cameraPos: [-0.25, 1.15, 2.55],
        cameraTarget: [-1.1, 0.56, 1.35],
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
  // 6. INDOOR: PAPER ANDON LANTERN
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-0.45, 0, -1.95);

    g.add(createRoundedBox(0.46, 0.06, 0.46, 0.015, darkWoodMat, 0, 0.03, 0));
    const shadeMat = new THREE.MeshStandardMaterial({
      color: '#fff2d1',
      emissive: '#ffbc5e',
      emissiveIntensity: 1.6,
      roughness: 0.72,
    });
    g.add(createRoundedBox(0.32, 0.78, 0.32, 0.02, shadeMat, 0, 0.48, 0));
    [
      [-0.17, -0.17],
      [0.17, -0.17],
      [-0.17, 0.17],
      [0.17, 0.17],
    ].forEach(([px, pz]) => g.add(createBox(0.035, 0.9, 0.035, darkWoodMat, px, 0.49, pz)));
    g.add(createBox(0.42, 0.04, 0.42, darkWoodMat, 0, 0.94, 0));
    const light = new THREE.PointLight('#ffbd66', 2.2, 6.0, 1.6);
    light.position.set(0, 0.62, 0.15);
    g.add(light);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'jp-andon',
        name: 'Andon Floor Lantern',
        shortLabel: 'Andon Lamp',
        description: 'Warm washi lantern illuminating the tokonoma and tatami floor.',
        icon: '💡',
        cameraPos: [-1.45, 0.98, -0.65],
        cameraTarget: [-0.45, 0.52, -1.95],
        actionLabelOn: 'Switch Off',
        actionLabelOff: 'Switch On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const pulse = 0.95 + Math.sin(elapsed * 3.8) * 0.05;
        shadeMat.emissiveIntensity = active ? (focused ? 2.1 : 1.55) * pulse : 0.05;
        light.intensity = active ? (focused ? 3.0 : 2.2) * pulse : 0;
      },
    });
  }

  // =========================================================================
  // 7. INDOOR: HANGING SCROLL (Kakemono)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-3.9, 1.88, -2.82);

    g.add(createBox(0.86, 1.58, 0.03, new THREE.MeshStandardMaterial({ color: '#6b5e4f', roughness: 0.9 }), 0, 0, 0));
    const scrollTex = [0, 1, 2].map((i) => createScrollArtTexture(i));
    const artMat = new THREE.MeshStandardMaterial({ map: scrollTex[0], roughness: 0.85 });
    const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.24), artMat);
    artPlane.position.z = 0.02;
    g.add(artPlane);

    const rollerTop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.96, 12), darkWoodMat);
    rollerTop.rotation.z = Math.PI / 2;
    rollerTop.position.set(0, 0.79, 0.02);
    const rollerBot = rollerTop.clone();
    rollerBot.position.y = -0.79;
    g.add(rollerTop, rollerBot);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'jp-scroll',
        name: 'Kakemono Scroll',
        shortLabel: 'Wall Scroll',
        description: 'Hanging ink scroll displayed in the raised tokonoma alcove.',
        icon: '📜',
        cameraPos: [-3.9, 1.88, -1.05],
        cameraTarget: [-3.9, 1.88, -2.82],
        actionLabelOn: 'Next Art',
        actionLabelOff: 'Next Art',
        defaultActive: true,
        cycleCount: 3,
        cycleLabels: ['Mt. Fuji', 'Bamboo Ink', 'Enso Circle'],
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, _active, _focused, cycleIndex) {
        artMat.map = scrollTex[cycleIndex % 3];
        artMat.needsUpdate = true;
        g.rotation.z = Math.sin(elapsed * 1.3) * 0.008;
      },
    });
  }

  // =========================================================================
  // 8. INDOOR: BONSAI & MANEKI-NEKO SHELF
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-4.65, 0, 1.45);

    g.add(createRoundedBox(0.55, 0.06, 1.65, 0.015, woodMat, 0, 0.78, 0));
    g.add(createRoundedBox(0.55, 0.06, 1.65, 0.015, woodMat, 0, 0.14, 0));
    [
      [-0.22, -0.74],
      [0.22, -0.74],
      [-0.22, 0.74],
      [0.22, 0.74],
    ].forEach(([lx, lz]) => g.add(createBox(0.06, 0.78, 0.06, darkWoodMat, lx, 0.39, lz)));

    // Real sculpted potted plant & ceramic vase on wooden shelf
    attachModel('potted_plant_04', { targetHeight: 0.72, pos: [0, 0.81, -0.35], parent: g });
    attachModel('ceramic_vase_01', { targetHeight: 0.42, pos: [0.02, 0.81, 0.38], parent: g });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'jp-bonsai',
        name: 'Botanical Shelf & Vase',
        shortLabel: 'Plant Shelf',
        description: 'Lush potted plant and hand-thrown stoneware vase resting on a cypress display shelf.',
        icon: '🌿',
        cameraPos: [-3.05, 1.28, 1.85],
        cameraTarget: [-4.65, 1.02, 1.45],
        actionLabelOn: 'Calm Sway',
        actionLabelOff: 'Gentle Sway',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active) {
        g.rotation.z = active ? Math.sin(elapsed * 1.4) * 0.005 : 0;
      },
    });
  }

  // =========================================================================
  // 9. LEVEL 2: UPPER RYOKAN BEDROOM LOFT
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(INDOOR_CX, LEVEL2_Y, 0);

    // Traditional low futon bedding platform with crisp quilt & pillows
    g.add(createRoundedBox(2.2, 0.14, 2.5, 0.03, woodMat, -1.25, 0.07, -0.95));
    g.add(createRoundedBox(1.9, 0.16, 2.2, 0.05, new THREE.MeshStandardMaterial({ color: '#f2ece2', roughness: 0.9 }), -1.25, 0.21, -0.95));
    g.add(createRoundedBox(1.94, 0.12, 1.45, 0.05, accentMat, -1.25, 0.29, -0.58));
    g.add(createRoundedBox(0.56, 0.12, 0.34, 0.04, new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.85 }), -1.62, 0.34, -1.78));
    g.add(createRoundedBox(0.56, 0.12, 0.34, 0.04, new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.85 }), -0.88, 0.34, -1.78));

    // Low chabudai desk & vase
    g.add(createRoundedBox(1.05, 0.07, 0.72, 0.02, darkWoodMat, 0.85, 0.38, 1.1));
    attachModel('ceramic_vase_02', { targetHeight: 0.36, pos: [0.85, 0.42, 1.08], parent: g });
    attachModel('wooden_bowl_01', { targetSpan: 0.24, pos: [0.58, 0.42, 1.16], parent: g });
    attachModel('calathea_orbifolia_01', { targetHeight: 0.72, pos: [-2.18, 0.02, 1.45], parent: g });
    // Balcony potted plant
    attachModel('potted_plant_04', { targetHeight: 0.95, pos: [3.35, 0.02, -1.65], parent: g });

    // Woven zabuton floor cushions beside the chabudai desk
    g.add(createRoundedBox(0.56, 0.07, 0.56, 0.025, accentMat, 0.22, 0.04, 1.1));
    g.add(createRoundedBox(0.56, 0.07, 0.56, 0.025, rugMat, 1.48, 0.04, 1.1));

    // Back wall: Ukiyo-e Great Wave & Red Fuji framed prints
    const waveArt = createFramedPainting(1.55, 1.02, darkWoodMat, createCulturalPaintingTexture('japanese', 0));
    waveArt.position.set(-1.15, 1.65, -2.84);
    const fujiArt = createFramedPainting(1.05, 0.74, darkWoodMat, createCulturalPaintingTexture('japanese', 1));
    fujiArt.position.set(1.1, 1.62, -2.84);
    g.add(waveArt, fujiArt);

    // Left wall: indigo Noren doorway-style accent panels & gold-leaf byobu touch
    const norenMat = new THREE.MeshStandardMaterial({ color: '#273c5c', roughness: 0.9 });
    [-0.4, 0, 0.4].forEach((nz) => {
      g.add(createBox(0.03, 0.95, 0.34, norenMat, -2.74, 2.05, nz - 0.8));
    });
    const byobu = createFramedPainting(1.35, 0.9, new THREE.MeshStandardMaterial({ color: '#d4a64a', metalness: 0.75, roughness: 0.35 }), createCulturalPaintingTexture('japanese', 1));
    byobu.rotation.y = Math.PI / 2;
    byobu.position.set(-2.74, 1.62, 0.95);
    g.add(byobu);

    // Bedside wooden lantern + warm reading light
    attachModel('wooden_lantern_01', { targetHeight: 0.72, pos: [0.28, 0.02, -1.72], parent: g });
    const loftLight = new THREE.PointLight('#ffbe6b', 2.8, 6.2, 1.6);
    loftLight.position.set(0.28, 0.65, -1.6);
    g.add(loftLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'jp-loft',
        name: 'Upper Ryokan Loft',
        shortLabel: '2F Ryokan Loft',
        description: 'Quiet second-floor tatami sleeping loft with low futon bedding, chabudai desk, and balcony view.',
        icon: '🛏️',
        cameraPos: [0.2, LEVEL2_Y + 1.55, 2.55],
        cameraTarget: [INDOOR_CX - 0.5, LEVEL2_Y + 0.55, -0.85],
        actionLabelOn: 'Lantern Off',
        actionLabelOff: 'Lantern On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.94 + Math.sin(elapsed * 4.5) * 0.06;
        loftLight.intensity = active ? (focused ? 3.8 : 2.8) * flick : 0;
      },
    });
  }

  return {
    root,
    items,
    windowAnchor: { position: [OUTDOOR_CX, 1.5, -2.8], normal: 'back', width: 4.4, height: 2.0 },
    applyPalette(p) {
      floorMat.color.set(p.floor);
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
