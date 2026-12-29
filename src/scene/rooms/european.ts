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
  OUTDOOR_W,
  PARTITION_X,
} from '../helpers';
import { createPlasterPBR, createStonePBR, createWoodPBR } from '../pbr';
import { createWaterMaterial } from '../shaders';
import {
  createClockFaceTexture,
  createCulturalPaintingTexture,
  createGlobeTexture,
  createRugTexture,
  createVinylLabelTexture,
} from '../textures';

function createHardcoverBookRow(count: number, maxWidth: number, goldMat: THREE.Material): THREE.Group {
  const row = new THREE.Group();
  const colors = ['#5c1e26', '#213f33', '#1f2e4a', '#7c5328', '#3c2a42', '#6b3b24'];
  let x = -maxWidth / 2;
  for (let i = 0; i < count; i++) {
    const t = 0.036 + ((i * 17) % 10) * 0.0022;
    const h = 0.22 + ((i * 23) % 10) * 0.009;
    const d = 0.16 + ((i * 13) % 6) * 0.006;
    if (x + t > maxWidth / 2) break;
    const mat = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.72 });
    const book = createBox(t - 0.003, h, d, mat, x + t / 2, h / 2, 0);
    if (i === count - 1) book.rotation.z = -0.09;
    const band = createBox(t - 0.002, 0.012, d + 0.004, goldMat, x + t / 2, h * 0.74, 0);
    row.add(book, band);
    x += t;
  }
  return row;
}

export function buildFranceRoom(palette: PalettePreset): RoomBuildResult {
  const root = new THREE.Group();
  const items: InteractiveItemHandle[] = [];

  const floorMat = createPolyHavenPBR('herringbone_parquet', { repeatX: 2.6, repeatY: 2.6, colorTint: palette.floor, normalScale: 0.95 });
  const terraceStone = createPolyHavenPBR('concrete_floor_worn_001', { repeatX: 2.5, repeatY: 2.5, colorTint: '#d0c9bb', normalScale: 1.0 });
  const wallBackMat = createPolyHavenPBR('clay_plaster', { repeatX: 2.2, repeatY: 1.4, colorTint: palette.wall, normalScale: 0.65 });
  const wallLeftMat = createPolyHavenPBR('clay_plaster', { repeatX: 2.2, repeatY: 1.4, colorTint: palette.wallSecondary, normalScale: 0.65 });
  const woodMat = createWoodPBR(palette.wood, 5, 2, 2, 0.46);
  const creamMat = new THREE.MeshStandardMaterial({ color: '#efeae0', roughness: 0.7 });
  const limestoneMat = createStonePBR('#ded7ca', 1.5, 1.5);
  const goldMat = new THREE.MeshStandardMaterial({ color: palette.accent, metalness: 0.88, roughness: 0.24 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#22252b', metalness: 0.75, roughness: 0.48 });
  const rugMat = new THREE.MeshStandardMaterial({
    map: createRugTexture(palette.rug, palette.accent, 'floral'),
    roughness: 0.92,
  });
  const baseMat = createWoodPBR(palette.base, 3, 2, 1, 0.65);

  const shell = createIndoorOutdoorShell({
    style: 'france',
    indoorFloorMat: floorMat,
    outdoorFloorMat: terraceStone,
    wallBackMat,
    wallLeftMat,
    baseMat,
    trimMat: creamMat,
    outdoorBackHeight: 1.55,
  });
  root.add(shell.group);

  // New Poly Haven mantel clock & brass vase accents
  attachModel('mantel_clock_01', { targetHeight: 0.32, pos: [-2.65, 1.5, -2.3], parent: root });
  attachModel('brass_vase_02', { targetHeight: 0.3, pos: [-0.92, 0.62, 1.05], parent: root });
  attachModel('ceramic_vase_03', { targetHeight: 0.34, pos: [-3.08, 1.5, -2.3], parent: root });

  // Classic wainscoting molding & rug
  root.add(createBox(5.6, 0.08, 0.08, creamMat, INDOOR_CX, 1.05, -2.86));
  root.add(createBox(0.08, 0.08, 5.8, creamMat, -5.06, 1.05, 0));
  root.add(createBox(3.5, 0.03, 2.8, rugMat, INDOOR_CX + 0.15, 0.015, 0.5));

  // Wrought-iron terrace balustrade along outdoor edge
  for (let i = 0; i < 12; i++) {
    root.add(createBox(0.035, 0.78, 0.035, ironMat, PARTITION_X + 0.45 + i * 0.36, 0.39, 2.75));
  }
  root.add(createBox(OUTDOOR_W - 0.3, 0.06, 0.08, ironMat, OUTDOOR_CX, 0.78, 2.75));

  // Real Poly Haven planter boxes, shrubs & classic European street lamp
  [
    [OUTDOOR_CX + 1.5, -1.92],
    [OUTDOOR_CX + 1.5, 1.88],
  ].forEach(([tx, tz], idx) => {
    attachModel('planter_box_01', {
      targetSpan: 0.72,
      pos: [tx, -0.04, tz],
      rotY: idx * 1.57,
      parent: root,
    });
    attachModel('shrub_03', {
      targetSpan: 0.78,
      pos: [tx, 0.28, tz],
      rotY: idx * 2.1,
      parent: root,
    });
  });
  attachModel('street_lamp_01', {
    targetHeight: 2.95,
    pos: [OUTDOOR_CX - 1.75, -0.04, -2.05],
    rotY: 0.5,
    parent: root,
  });

  // Overhead terrace string lights
  const strings = createStringLights(
    new THREE.Vector3(PARTITION_X + 0.1, 3.05, -2.5),
    new THREE.Vector3(OUTDOOR_CX + 1.9, 2.95, 2.2),
    7
  );
  root.add(strings.group);

  // =========================================================================
  // 1. INDOOR HERO: CARVED LIMESTONE FIREPLACE (YouTube-cozy flames!)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-2.65, 0, -2.42);

    const fireboxMat = new THREE.MeshStandardMaterial({ color: '#1b1817', roughness: 1 });
    // Stepped hearth slab
    g.add(createRoundedBox(2.0, 0.14, 0.92, 0.02, limestoneMat, 0, 0.07, 0.12));
    // Sculpted side pillars with decorative caps
    g.add(createRoundedBox(0.38, 1.28, 0.68, 0.02, limestoneMat, -0.72, 0.72, -0.02));
    g.add(createRoundedBox(0.38, 1.28, 0.68, 0.02, limestoneMat, 0.72, 0.72, -0.02));
    // Corbels
    g.add(createRoundedBox(0.22, 0.26, 0.18, 0.03, limestoneMat, -0.72, 1.22, 0.34));
    g.add(createRoundedBox(0.22, 0.26, 0.18, 0.03, limestoneMat, 0.72, 1.22, 0.34));
    // Crowned mantel shelf
    g.add(createRoundedBox(2.14, 0.16, 0.84, 0.025, limestoneMat, 0, 1.42, 0.02));
    // Chimney breast
    g.add(createBox(1.56, 2.2, 0.48, wallBackMat, 0, 2.52, -0.14));
    // Dark recessed firebox
    g.add(createBox(1.08, 1.02, 0.36, fireboxMat, 0, 0.62, -0.14));
    // Brass fender & irons
    g.add(createBox(1.16, 0.04, 0.04, goldMat, 0, 0.22, 0.38));

    // Real brass candleholders on the mantel + glowing mirror
    attachModel('brass_candleholders', { targetHeight: 0.34, pos: [-0.72, 1.5, 0.14], parent: g });
    attachModel('brass_candleholders', { targetHeight: 0.34, pos: [0.72, 1.5, 0.14], parent: g });
    // Real gilded fireplace mantel mirror
    g.add(createRoundedBox(1.0, 1.18, 0.08, 0.02, goldMat, 0, 2.28, 0.14));
    g.add(
      createBox(
        0.82,
        0.98,
        0.04,
        new THREE.MeshStandardMaterial({ color: '#a5b9c4', metalness: 0.9, roughness: 0.1 }),
        0,
        2.28,
        0.18
      )
    );

    const fire = createRealisticFire({ scale: 1.1, baseIntensity: 5.8, lightDistance: 8.8, emberCount: 38 });
    fire.group.position.set(0, 0.15, 0.04);
    g.add(fire.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'eu-fireplace',
        name: 'Carved Stone Fireplace',
        shortLabel: 'Fireplace',
        description: 'Classic Parisian townhouse hearth roaring with multi-layered flames, glowing ember bed, and floating sparks.',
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
  // 2. OUTDOOR HERO: TIERED MARBLE COURTYARD FOUNTAIN
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX - 0.05, 0, -0.15);

    // Outer octagonal marble rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.14, 10, 24), limestoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.24;
    g.add(rim);
    const waterMat = createWaterMaterial('#2c6e7f', '#7fc8d4');
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), waterMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.22;
    g.add(pool);

    // Tiered lathe pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.85, 16), limestoneMat);
    ped.position.y = 0.52;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.18, 0.2, 20), limestoneMat);
    bowl.position.y = 0.92;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 12), limestoneMat);
    spire.position.y = 1.18;
    g.add(ped, bowl, spire);

    // Animated falling water arcs
    const arcCount = 6;
    const arcs: THREE.Mesh[] = [];
    const dropMat = new THREE.MeshStandardMaterial({
      color: '#dcf5fc',
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
    });
    for (let i = 0; i < arcCount; i++) {
      const a = (i / arcCount) * Math.PI * 2;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(Math.cos(a) * 0.4, 0.96, Math.sin(a) * 0.4),
        new THREE.Vector3(Math.cos(a) * 0.68, 0.88, Math.sin(a) * 0.68),
        new THREE.Vector3(Math.cos(a) * 0.72, 0.22, Math.sin(a) * 0.72)
      );
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.024, 6, false), dropMat);
      arcs.push(mesh);
      g.add(mesh);
    }

    const fLight = new THREE.PointLight('#b8ecff', 1.2, 4.5, 1.8);
    fLight.position.set(0, 0.55, 0);
    g.add(fLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'eu-fountain',
        name: 'Marble Courtyard Fountain',
        shortLabel: 'Fountain',
        description: 'Tiered Parisian limestone fountain bubbling with shimmering water arcs under the bistro lights.',
        icon: '⛲',
        cameraPos: [OUTDOOR_CX, 1.48, 2.55],
        cameraTarget: [OUTDOOR_CX - 0.05, 0.65, -0.15],
        actionLabelOn: 'Pause Water',
        actionLabelOff: 'Run Fountain',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, _focused, _cycle, timeOfDay) {
        waterMat.uniforms.uTime.value = elapsed * (active ? 1.2 : 0.2);
        waterMat.uniforms.uSkyTint.value.set(
          timeOfDay === 'sunset' ? '#ffba82' : timeOfDay === 'night' ? '#496394' : '#d8eeff'
        );
        arcs.forEach((m, i) => {
          m.visible = active;
          m.scale.y = 0.96 + Math.sin(elapsed * 12 + i) * 0.05;
        });
        fLight.intensity = timeOfDay === 'night' ? 2.1 : 0.8;
      },
    });
  }

  // =========================================================================
  // 3. OUTDOOR: PARISIAN BISTRO TABLE & STREETLAMP
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(OUTDOOR_CX - 0.4, 0, 1.65);

    // Real Poly Haven outdoor bistro table & chair set + vintage oil lamp
    attachModel('outdoor_table_chair_set_01', {
      targetSpan: 1.55,
      pos: [0, -0.04, 0],
      rotY: -0.35,
      parent: g,
    });
    attachModel('vintage_oil_lamp', {
      targetHeight: 0.34,
      pos: [0, 0.72, 0],
      parent: g,
    });
    const light = new THREE.PointLight('#ffbd63', 2.0, 4.8, 1.7);
    light.position.y = 0.96;
    g.add(light);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'eu-bistro',
        name: 'Bistro Table & String Lights',
        shortLabel: 'Bistro Lights',
        description: 'Parisian bistro café table and chairs lit by a vintage oil lamp beneath terrace string lights.',
        icon: '🕯️',
        cameraPos: [OUTDOOR_CX + 0.65, 1.25, 2.95],
        cameraTarget: [OUTDOOR_CX - 0.4, 0.82, 1.65],
        actionLabelOn: 'Lights Off',
        actionLabelOff: 'Lights On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active) {
        const flick = 0.92 + Math.sin(elapsed * 9) * 0.08;
        light.intensity = active ? 2.0 * flick : 0;
        strings.update(elapsed, active);
      },
    });
  }

  // =========================================================================
  // 4. INDOOR: WINGBACK CHAIR & TEA
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.3, 0, 0.85);

    // Photorealistic upholstered armchair, side table & porcelain tea set
    attachModel('ArmChair_01', { targetHeight: 1.08, pos: [-0.32, 0, 0.1], rotY: 0.48, parent: g });
    attachModel('side_table_01', { targetHeight: 0.62, pos: [0.48, 0, 0.22], parent: g });
    attachModel('tea_set_01', { targetSpan: 0.56, pos: [0.48, 0.62, 0.22], parent: g });

    const steam = createSteamPlumeCluster(2, 0.2, 0.46, '#ffffff');
    steam.group.position.set(0.48, 0.74, 0.22);
    g.add(steam.group);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'eu-chair',
        name: 'Wingback Chair & Tea',
        shortLabel: 'Reading Chair',
        description: 'Tufted velvet armchair beside a pedestal table with steaming Earl Grey tea.',
        icon: '☕',
        cameraPos: [0.05, 1.15, 2.05],
        cameraTarget: [-1.3, 0.62, 0.85],
        actionLabelOn: 'Cool Tea',
        actionLabelOff: 'Refresh Tea',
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
  // 5. INDOOR: CRYSTAL CHANDELIER
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-1.65, 2.9, -0.35);

    // Real vintage chandelier model + warm canopy light
    attachModel('lantern_chandelier_01', { targetHeight: 0.92, pos: [0, -0.35, 0], parent: g });
    const light = new THREE.PointLight('#ffdca0', 3.0, 9.0, 1.5);
    light.position.set(0, -0.15, 0);
    g.add(light);

    root.add(g);

    items.push({
      meta: {
        id: 'eu-chandelier',
        name: 'Lantern Chandelier',
        shortLabel: 'Chandelier',
        description: 'Ornate wrought-iron chandelier casting a warm canopy of glowing light.',
        icon: '✨',
        cameraPos: [-0.35, 2.55, 1.15],
        cameraTarget: [-1.65, 2.9, -0.35],
        actionLabelOn: 'Dim Lights',
        actionLabelOff: 'Brighten',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const twinkle = 0.94 + Math.sin(elapsed * 5.0) * 0.06;
        light.intensity = active ? (focused ? 3.8 : 3.0) * twinkle : 0;
      },
    });
  }

  // =========================================================================
  // 6. INDOOR: GRANDFATHER CLOCK
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-4.65, 0, -0.65);
    g.rotation.y = Math.PI / 2;

    // Real photorealistic vintage grandfather clock model
    const clockModel = attachModel('vintage_grandfather_clock_01', { targetHeight: 2.38, pos: [0, 0, 0], parent: g });

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'eu-clock',
        name: 'Vintage Grandfather Clock',
        shortLabel: 'Clock',
        description: 'Detailed antique wooden floor clock standing proudly in the parlor.',
        icon: '🕰️',
        cameraPos: [-2.95, 1.65, -0.65],
        cameraTarget: [-4.65, 1.38, -0.65],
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
  // 7. INDOOR: BOOKSHELF & ANTIQUE GLOBE
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-4.65, 0, 1.35);
    g.rotation.y = Math.PI / 2;

    // Real worn wooden bookshelf + lightweight hardcover books + globe
    attachModel('wooden_bookshelf_worn', { targetHeight: 1.92, pos: [0, 0, 0], parent: g });
    const shelfBooks1 = createHardcoverBookRow(11, 0.56, goldMat);
    shelfBooks1.position.set(-0.18, 1.24, 0.04);
    const shelfBooks2 = createHardcoverBookRow(9, 0.46, goldMat);
    shelfBooks2.position.set(0.12, 0.84, 0.04);
    g.add(shelfBooks1, shelfBooks2);
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 22, 18),
      new THREE.MeshStandardMaterial({ map: createGlobeTexture(), roughness: 0.38 })
    );
    globe.position.set(0.28, 2.08, 0.02);
    g.add(globe);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'eu-globe',
        name: 'Bookshelf & Globe',
        shortLabel: 'Antique Globe',
        description: 'Mahogany bookcase crowned with a spinning vintage terrestrial globe.',
        icon: '🌍',
        cameraPos: [-2.95, 1.88, 1.65],
        cameraTarget: [-4.65, 1.65, 1.35],
        actionLabelOn: 'Stop Globe',
        actionLabelOff: 'Spin Globe',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(dt, _elapsed, active, focused) {
        if (active) globe.rotation.y += dt * (focused ? 1.6 : 0.7);
      },
    });
  }

  // =========================================================================
  // 8. INDOOR: BRASS GRAMOPHONE
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(-0.35, 0, -1.65);

    g.add(createRoundedBox(0.68, 0.78, 0.62, 0.02, woodMat, 0, 0.39, 0));
    g.add(createRoundedBox(0.46, 0.16, 0.46, 0.02, woodMat, 0, 0.86, 0));
    const vinyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.015, 24),
      new THREE.MeshStandardMaterial({ map: createVinylLabelTexture('#b88f4c'), roughness: 0.26 })
    );
    vinyl.position.y = 0.96;
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 20, 1, true), goldMat);
    horn.position.set(-0.08, 1.24, -0.1);
    horn.rotation.x = Math.PI * 0.42;
    horn.rotation.z = 0.25;
    (horn.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    g.add(vinyl, horn);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'eu-gramophone',
        name: 'Brass Gramophone',
        shortLabel: 'Gramophone',
        description: 'Classic brass-horn gramophone spinning a warm crackling vinyl waltz.',
        icon: '🎵',
        cameraPos: [-1.45, 1.45, -0.25],
        cameraTarget: [-0.35, 1.08, -1.65],
        actionLabelOn: 'Pause Vinyl',
        actionLabelOff: 'Play Vinyl',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(dt, elapsed, active) {
        if (active) {
          vinyl.rotation.y -= dt * 2.4;
          horn.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.02);
        }
      },
    });
  }

  // =========================================================================
  // 9. LEVEL 2: CLASSIC MASTER BEDROOM SUITE
  // =========================================================================
  {
    const g = new THREE.Group();
    g.position.set(INDOOR_CX, LEVEL2_Y, 0);

    // Real Poly Haven carved wooden bed, drawer cabinet & bedside table
    attachModel('GothicBed_01', { targetSpan: 2.35, pos: [-1.15, 0.02, -0.95], rotY: 0, parent: g });
    attachModel('drawer_cabinet', { targetHeight: 0.92, pos: [1.15, 0.02, -2.05], rotY: 0, parent: g });
    attachModel('side_table_01', { targetHeight: 0.58, pos: [0.35, 0.02, -1.55], parent: g });
    attachModel('vintage_oil_lamp', { targetHeight: 0.34, pos: [0.35, 0.6, -1.55], parent: g });
    attachModel('brass_candleholders', { targetHeight: 0.28, pos: [0.85, 0.94, -2.02], parent: g });
    attachModel('alarm_clock_01', { targetHeight: 0.2, pos: [1.38, 0.94, -2.0], rotY: -0.25, parent: g });
    const dresserBooks = createHardcoverBookRow(7, 0.34, goldMat);
    dresserBooks.position.set(1.12, 0.94, -2.02);
    g.add(dresserBooks);
    attachModel('wooden_bowl_02', { targetSpan: 0.24, pos: [0.16, 0.6, -1.62], parent: g });
    attachModel('potted_plant_04', { targetHeight: 0.88, pos: [3.35, 0.02, -1.65], parent: g });

    // Plush patterned bedroom rug beneath GothicBed_01
    g.add(createBox(3.15, 0.03, 2.75, rugMat, -1.05, 0.025, -0.82));

    // Back wall: Large gilded Eiffel Tower Night Seine painting above bed
    const canalArt = createFramedPainting(1.75, 1.12, goldMat, createCulturalPaintingTexture('france', 0));
    canalArt.position.set(-1.12, 1.82, -2.84);
    // Left wall: Impressionist water lily pond
    const floralArt = createFramedPainting(1.18, 0.84, goldMat, createCulturalPaintingTexture('france', 1));
    floralArt.rotation.y = Math.PI / 2;
    floralArt.position.set(-2.74, 1.72, -0.55);
    g.add(canalArt, floralArt);

    // Velvet drapery panels framing the balcony side
    const drapeMat = new THREE.MeshStandardMaterial({ color: palette.rug, roughness: 0.92 });
    g.add(createBox(0.18, 2.55, 0.38, drapeMat, 2.62, 1.32, -2.55));
    g.add(createBox(0.18, 2.55, 0.38, drapeMat, 2.62, 1.32, 2.55));

    const bedLight = new THREE.PointLight('#ffca7a', 2.8, 6.5, 1.6);
    bedLight.position.set(0.35, 1.05, -1.4);
    g.add(bedLight);

    enableShadows(g);
    root.add(g);

    items.push({
      meta: {
        id: 'eu-bedroom',
        name: 'Master Bedroom Suite',
        shortLabel: '2F Bedroom',
        description: 'Classic upstairs bedroom with a carved timber bed, antique dresser, and warm bedside oil lamp.',
        icon: '🛏️',
        cameraPos: [0.35, LEVEL2_Y + 1.65, 2.55],
        cameraTarget: [INDOOR_CX - 0.35, LEVEL2_Y + 0.72, -0.95],
        actionLabelOn: 'Lamp Off',
        actionLabelOff: 'Lamp On',
        defaultActive: true,
      },
      group: g,
      hitObjects: [g],
      update(_dt, elapsed, active, focused) {
        const flick = 0.93 + Math.sin(elapsed * 6.2) * 0.07;
        bedLight.intensity = active ? (focused ? 3.8 : 2.8) * flick : 0;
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
