import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getStyleMeta, STYLE_LIST, TIME_PRESETS } from '../data/styles';
import type {
  HousingStyle,
  InteractiveItemHandle,
  InteractiveItemMeta,
  InteriorZone,
  PalettePreset,
  PerfStats,
  RoomBuildResult,
  TimeOfDay,
  ViewMode,
  WeatherType,
} from '../types';
import { IS_MOBILE, loadDeferredModelsIn, loadHDRI, preloadAllAssets } from './assets';
import { disposeObject, HOUSE_PLACEMENTS, localToWorld } from './helpers';
import { buildAmericanRoom } from './rooms/american';
import { buildChineseRoom } from './rooms/chinese';
import { buildEnglandRoom } from './rooms/england';
import { buildFranceRoom } from './rooms/european';
import { buildGermanyRoom } from './rooms/germany';
import { buildJapaneseRoom } from './rooms/japanese';
import { buildKoreaRoom } from './rooms/korea';
import { buildTaiwanRoom } from './rooms/taiwan';
import { createStreetEnvironment, type StreetEnvironmentHandle } from './street';

export interface HoverInfo {
  item: InteractiveItemMeta;
  x: number;
  y: number;
}

export interface RoomEngineCallbacks {
  onItemsChanged: (items: InteractiveItemMeta[]) => void;
  onHoverChange: (info: HoverInfo | null) => void;
  onFocusChange: (item: InteractiveItemMeta | null) => void;
  onItemStateChange: (states: Record<string, boolean>, cycles: Record<string, number>) => void;
  onViewModeChange?: (mode: ViewMode) => void;
  onStyleChange?: (style: HousingStyle) => void;
  onLoadProgress?: (percent: number, label: string) => void;
  onReady?: (totalItems: number) => void;
  onCarBeep?: () => void;
  onLampFlash?: () => void;
  onPerfStats?: (stats: PerfStats) => void;
}

const POOL_LIGHT_COUNT = 4;
const POINTER_THROTTLE_MS = 33;
const PERF_REPORT_MS = 500;

interface LightAnchor {
  source: THREE.PointLight;
  worldPos: THREE.Vector3;
  baseIntensity: number;
  parentHouse: HousingStyle | null;
  ownerItemId: string | null;
  isLamp: boolean;
  lampIndex: number;
}

interface ItemHitProxy {
  mesh: THREE.Mesh;
  item: InteractiveItemHandle;
}

interface HouseHitProxy {
  mesh: THREE.Mesh;
  style: HousingStyle;
}

interface LampHitProxy {
  mesh: THREE.Mesh;
  lampIndex: number;
}

interface CarHitProxy {
  mesh: THREE.Mesh;
  carIndex: number;
  carGroup: THREE.Group;
}

function getZoneCameraGoal(
  style: HousingStyle,
  zone: InteriorZone
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  switch (zone) {
    case 'floor1':
      return {
        pos: localToWorld(style, [1.2, 2.6, 9.6]),
        target: localToWorld(style, [-1.8, 1.4, -0.4]),
      };
    case 'floor2':
      return {
        pos: localToWorld(style, [1.4, 6.2, 9.2]),
        target: localToWorld(style, [-1.8, 4.9, -0.4]),
      };
    case 'garden':
      return {
        pos: localToWorld(style, [5.6, 4.4, 10.6]),
        target: localToWorld(style, [2.8, 1.3, 0.0]),
      };
    case 'overview':
    default:
      return {
        pos: localToWorld(style, [3.2, 4.9, 10.2]),
        target: localToWorld(style, [0, 2.6, -0.3]),
      };
  }
}

function computeResponsiveFov(aspect: number): number {
  if (aspect >= 1.0) return 36;
  const clamped = Math.max(aspect, 0.45);
  const baseHalfTan = Math.tan(THREE.MathUtils.degToRad(36) / 2);
  const targetRad = 2 * Math.atan(baseHalfTan * (1.06 / clamped));
  return Math.min(62, Math.max(36, THREE.MathUtils.radToDeg(targetRad)));
}

function getCameraGoal(style: HousingStyle, mode: ViewMode): { pos: THREE.Vector3; target: THREE.Vector3 } {
  if (mode === 'street') {
    return {
      pos: localToWorld(style, [4.8, 6.8, 12.6]),
      target: localToWorld(style, [0, 2.6, 0.2]),
    };
  }
  return {
    pos: localToWorld(style, [3.2, 4.9, 10.2]),
    target: localToWorld(style, [0, 2.6, -0.3]),
  };
}

export class RoomEngine {
  private container: HTMLElement;
  private callbacks: RoomEngineCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private controls: OrbitControls;

  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;

  private houses = new Map<HousingStyle, RoomBuildResult>();
  private street: StreetEnvironmentHandle | null = null;
  private currentStyle: HousingStyle = 'japan';
  private readonly timeOfDay: TimeOfDay = 'night';
  private weather: WeatherType = 'clear';
  private viewMode: ViewMode = 'street';

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hoveredId: string | null = null;
  private focusedId: string | null = null;

  private itemActive: Record<string, boolean> = {};
  private itemCycle: Record<string, number> = {};

  private camStartPos = new THREE.Vector3();
  private camStartTarget = new THREE.Vector3();
  private camGoalPos = new THREE.Vector3();
  private camGoalTarget = new THREE.Vector3();
  private camAnimT = 1;
  private camAnimDuration = 0.65;
  private isTransitioning = false;

  private pointerDownPos = { x: 0, y: 0 };
  private activePointers = new Set<number>();
  private hadMultiTouch = false;
  private lampFlashTimer: number | null = null;
  private orientationTimer: number | null = null;
  private loadingHouses = new Set<HousingStyle>();
  private originalEmissives = new Map<
    THREE.MeshStandardMaterial,
    { color: THREE.Color; intensity: number }
  >();

  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;

  // Fixed 4-light pool: NUM_POINT_LIGHTS is permanently 4 (zero shader recompiles!)
  private lightPool: THREE.PointLight[] = [];
  private lightAnchors: LightAnchor[] = [];
  private houseAnchors = new Map<HousingStyle, LightAnchor[]>();
  private lampAnchors: LightAnchor[] = [];
  private originalLightCount = 0;

  // Single 12-triangle invisible Box3 hit proxies for fast CPU raycasting
  private hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  private hitProxyGroup = new THREE.Group();
  private itemHitProxies = new Map<HousingStyle, ItemHitProxy[]>();
  private houseHitProxies: HouseHitProxy[] = [];
  private lampHitProxies: LampHitProxy[] = [];
  private carHitProxies: CarHitProxy[] = [];

  private lastPointerMoveMs = 0;
  private lastHoveredLamp: number | null = null;
  private perfFrames = 0;
  private perfLastReportMs = performance.now();

  constructor(
    container: HTMLElement,
    initialStyle: HousingStyle,
    callbacks: RoomEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentStyle = initialStyle;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#10192e', 0.008);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(computeResponsiveFov(aspect), aspect, 0.1, 300);

    const initGoal = getCameraGoal(initialStyle, 'street');
    this.camera.position.copy(initGoal.pos);
    this.camGoalPos.copy(initGoal.pos);
    this.camGoalTarget.copy(initGoal.target);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    // Cap pixel ratio at 1.0 for buttery 60 FPS on HiDPI Chrome displays with native MSAA
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = TIME_PRESETS.night.exposure;
    this.container.appendChild(this.renderer.domElement);

    // Fallback IBL while preloading real Poly Haven HDRIs
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.85;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    this.controls.target.copy(initGoal.target);
    this.applyStreetConstraints();

    this.controls.addEventListener('start', () => {
      if (!this.focusedId) this.isTransitioning = false;
    });

    // Lighting rig sized for the 2-story buildings (TOTAL_H = 6.6)
    this.ambientLight = new THREE.AmbientLight('#fff8ec', 0.45);
    this.hemiLight = new THREE.HemisphereLight('#c8e4ff', '#5e493b', 0.65);
    this.keyLight = new THREE.DirectionalLight('#ffd19e', 1.9);
    this.keyLight.castShadow = true;
    const shadowRes = IS_MOBILE ? 512 : 1024;
    this.keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 48;
    const d = 12.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;

    this.fillLight = new THREE.DirectionalLight('#7b8cde', 0.55);
    this.fillLight.position.set(-8, 9, 10);

    this.scene.add(this.ambientLight, this.hemiLight, this.keyLight, this.keyLight.target, this.fillLight);
    this.updateKeyLightForHouse(initialStyle);

    // Initialize fixed pool of 4 shared PointLights (NUM_POINT_LIGHTS = 4 forever)
    for (let i = 0; i < POOL_LIGHT_COUNT; i++) {
      const pl = new THREE.PointLight('#ffcf8c', 0, 14, 1.5);
      pl.visible = true;
      this.lightPool.push(pl);
      this.scene.add(pl);
    }
    this.hitProxyGroup.name = 'raycast_hit_proxies';
    this.scene.add(this.hitProxyGroup);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    window.addEventListener('keydown', this.handleKeyDown);
    const el = this.renderer.domElement;
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointercancel', this.handlePointerCancel);
    el.addEventListener('pointerleave', this.handlePointerLeave);
    el.addEventListener('webglcontextlost', this.handleContextLost, false);

    // Preload ALL models and sky HDRIs BEFORE building & rendering the street
    void this.initSceneAsync(initialStyle);
  }

  private async initSceneAsync(initialStyle: HousingStyle): Promise<void> {
    await preloadAllAssets(this.pmrem, (loaded, total, label) => {
      if (this.disposed) return;
      const pct = Math.round((loaded / total) * 100);
      this.callbacks.onLoadProgress?.(pct, label);
    });
    if (this.disposed) return;

    // Build continuous 4-house neighborhood street
    this.street = createStreetEnvironment();
    this.scene.add(this.street.group);

    // Build all 8 two-story houses on both sides of the avenue (assets already cached!)
    for (const s of STYLE_LIST) {
      const built = this.buildRoomByStyle(s.id, s.palettes[0]);
      const placement = HOUSE_PLACEMENTS[s.id];
      built.root.position.set(placement.x, 0, placement.z);
      built.root.rotation.y = placement.rotY;
      built.setWindowBackdrop(this.timeOfDay, this.weather);
      built.setViewMode?.('street');
      this.scene.add(built.root);
      this.houses.set(s.id, built);

      built.items.forEach((it) => {
        this.itemActive[it.meta.id] = it.meta.defaultActive;
        this.itemCycle[it.meta.id] = 0;
      });
    }

    this.currentStyle = initialStyle;
    this.updateKeyLightForHouse(initialStyle);
    this.applyLighting();
    this.applyHDRI();

    // Harvest all child PointLights from houses & street into our fixed 4-light pool
    this.harvestPointLights();

    // Build single 12-triangle Box3 hit proxies for items, houses, lamps & cars
    this.buildHitProxies();

    // Pre-warm shaders safely (skip flipping all 8 houses to inside on mobile to prevent OOM!)
    this.callbacks.onLoadProgress?.(98, 'compiling shaders');
    if (IS_MOBILE) {
      this.renderer.compile(this.scene, this.camera);
    } else {
      this.houses.forEach((house) => {
        house.root.visible = true;
        house.setViewMode?.('inside');
      });
      this.renderer.compile(this.scene, this.camera);
      this.renderer.render(this.scene, this.camera);
      this.houses.forEach((house) => {
        house.setViewMode?.('street');
      });
    }

    this.syncVisibilityAndLights();
    this.refreshShadows();
    this.updateLightPool();

    const activeHouse = this.houses.get(initialStyle);
    if (activeHouse) {
      this.callbacks.onItemsChanged(activeHouse.items.map((i) => i.meta));
    }
    this.callbacks.onItemStateChange({ ...this.itemActive }, { ...this.itemCycle });

    this.clock.start();
    this.callbacks.onReady?.(this.getTotalItemCount());
    this.animate();
  }

  public getTotalItemCount(): number {
    let total = 0;
    this.houses.forEach((house) => {
      total += house.items.length;
    });
    return total;
  }

  private updateKeyLightForHouse(style: HousingStyle): void {
    const placement = HOUSE_PLACEMENTS[style];
    const p = TIME_PRESETS[this.timeOfDay];
    const frontZOffset = placement.side === 'south' ? -(p.keyPos[2] + 3.0) : p.keyPos[2] + 3.0;
    this.keyLight.position.set(
      placement.x + p.keyPos[0],
      p.keyPos[1] + 4.0,
      placement.z + frontZOffset
    );
    this.keyLight.target.position.set(placement.x, 2.0, placement.z);
    this.keyLight.target.updateMatrixWorld();
  }

  private getActiveRoom(): RoomBuildResult | undefined {
    return this.houses.get(this.currentStyle);
  }

  private applyStreetConstraints(): void {
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minDistance = 8.0;
    this.controls.maxDistance = this.camera.aspect < 0.85 ? 42.0 : 36.0;
  }

  private applyOverviewConstraints(): void {
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = this.camera.aspect < 0.85 ? 30.0 : 26.0;
  }

  private applyFocusConstraints(): void {
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.14;
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minDistance = 0.7;
    this.controls.maxDistance = 10.0;
  }

  private buildRoomByStyle(style: HousingStyle, palette: PalettePreset): RoomBuildResult {
    switch (style) {
      case 'china':
        return buildChineseRoom(palette);
      case 'korea':
        return buildKoreaRoom(palette);
      case 'taiwan':
        return buildTaiwanRoom(palette);
      case 'france':
        return buildFranceRoom(palette);
      case 'england':
        return buildEnglandRoom(palette);
      case 'germany':
        return buildGermanyRoom(palette);
      case 'america':
        return buildAmericanRoom(palette);
      case 'japan':
      default:
        return buildJapaneseRoom(palette);
    }
  }

  public setStyle(style: HousingStyle, palette?: PalettePreset): void {
    const prev = this.houses.get(this.currentStyle);
    const next = this.houses.get(style);
    if (!next) return;

    this.clearHoverHighlight();
    this.hoveredId = null;
    this.focusedId = null;
    this.callbacks.onHoverChange(null);
    this.callbacks.onFocusChange(null);

    if (prev && prev !== next && this.viewMode === 'inside') {
      prev.setViewMode?.('street');
    }

    this.currentStyle = style;
    if (palette) {
      next.applyPalette(palette);
    }
    next.setViewMode?.(this.viewMode);
    if (this.viewMode === 'inside') {
      this.ensureHouseModelsLoaded(style);
    }

    this.updateKeyLightForHouse(style);
    this.syncVisibilityAndLights();
    this.refreshShadows();
    this.callbacks.onItemsChanged(next.items.map((i) => i.meta));

    const goal = getCameraGoal(style, this.viewMode);
    this.startCameraTransition(goal.pos, goal.target);
    if (this.viewMode === 'street') this.applyStreetConstraints();
    else this.applyOverviewConstraints();
  }

  private startCameraTransition(pos: THREE.Vector3, target: THREE.Vector3, duration = 0.65): void {
    this.camStartPos.copy(this.camera.position);
    this.camStartTarget.copy(this.controls.target);
    this.camGoalPos.copy(pos);
    this.camGoalTarget.copy(target);
    this.camAnimT = 0;
    this.camAnimDuration = duration;
    this.isTransitioning = true;
  }

  public setViewMode(mode: ViewMode): void {
    this.viewMode = mode;
    this.clearHoverHighlight();
    this.hoveredId = null;
    this.callbacks.onHoverChange(null);

    const active = this.getActiveRoom();
    if (mode === 'street') {
      this.focusedId = null;
      this.callbacks.onFocusChange(null);
      active?.setViewMode?.('street');
      const goal = getCameraGoal(this.currentStyle, 'street');
      this.startCameraTransition(goal.pos, goal.target);
      this.applyStreetConstraints();
    } else {
      active?.setViewMode?.('inside');
      this.ensureHouseModelsLoaded(this.currentStyle);
      if (!this.focusedId) {
        const goal = getCameraGoal(this.currentStyle, 'inside');
        this.startCameraTransition(goal.pos, goal.target);
        this.applyOverviewConstraints();
      }
    }
    // No shadow re-bake on zoom toggle — eliminates click-to-zoom hang!
    this.syncVisibilityAndLights();
    this.callbacks.onViewModeChange?.(mode);
  }

  public setPalette(palette: PalettePreset): void {
    this.getActiveRoom()?.applyPalette(palette);
  }

  private refreshShadows(): void {
    this.renderer.shadowMap.needsUpdate = true;
  }

  /**
   * Harvest every PointLight inside houses & street into lightweight anchors,
   * detach them from the scene graph so Three.js only compiles NUM_POINT_LIGHTS = 4,
   * and keep references to each detached PointLight so existing room/street update()
   * loops continue driving intensity/color transparently.
   */
  private harvestPointLights(): void {
    this.scene.updateMatrixWorld(true);
    this.lightAnchors = [];
    this.houseAnchors.clear();
    this.lampAnchors = [];
    let count = 0;

    const toDetach: Array<{ light: THREE.PointLight; parent: THREE.Object3D }> = [];

    // 1. House PointLights
    this.houses.forEach((house, style) => {
      const anchors: LightAnchor[] = [];
      const itemMap = new Map<THREE.Object3D, string>();
      for (const item of house.items) {
        itemMap.set(item.group, item.meta.id);
      }

      house.root.traverse((obj) => {
        if (!(obj instanceof THREE.PointLight)) return;
        const worldPos = new THREE.Vector3();
        obj.getWorldPosition(worldPos);

        // Determine owning interactive item id (if inside an item group)
        let ownerItemId: string | null = null;
        let cur: THREE.Object3D | null = obj.parent;
        while (cur && cur !== house.root) {
          const found = itemMap.get(cur);
          if (found) {
            ownerItemId = found;
            break;
          }
          cur = cur.parent;
        }

        const anchor: LightAnchor = {
          source: obj,
          worldPos,
          baseIntensity: obj.intensity,
          parentHouse: style,
          ownerItemId,
          isLamp: false,
          lampIndex: -1,
        };
        anchors.push(anchor);
        this.lightAnchors.push(anchor);
        count++;
        if (obj.parent) toDetach.push({ light: obj, parent: obj.parent });
      });

      this.houseAnchors.set(style, anchors);
    });

    // 2. Street PointLights (streetlamps)
    if (this.street) {
      this.street.group.traverse((obj) => {
        if (!(obj instanceof THREE.PointLight)) return;
        const worldPos = new THREE.Vector3();
        obj.getWorldPosition(worldPos);

        // Match nearest lampGroup index by 2D Euclidean distance (both sidewalks share X positions)
        let lampIndex = -1;
        let bestDist = Infinity;
        this.street!.lampGroups.forEach((lg, idx) => {
          const d = Math.hypot(lg.position.x - worldPos.x, lg.position.z - worldPos.z);
          if (d < bestDist && d < 2.0) {
            bestDist = d;
            lampIndex = idx;
          }
        });

        const anchor: LightAnchor = {
          source: obj,
          worldPos,
          baseIntensity: obj.intensity,
          parentHouse: null,
          ownerItemId: null,
          isLamp: lampIndex >= 0,
          lampIndex,
        };
        if (anchor.isLamp) this.lampAnchors.push(anchor);
        this.lightAnchors.push(anchor);
        count++;
        if (obj.parent) toDetach.push({ light: obj, parent: obj.parent });
      });
    }

    for (const { light, parent } of toDetach) {
      parent.remove(light);
    }
    this.originalLightCount = count;
    console.info(
      `[perf-profiler] Pooled ${this.originalLightCount} scene PointLights into ${POOL_LIGHT_COUNT} shared GPU lights.`
    );
  }

  /** Dynamically assign the 4 pooled PointLights each frame without shader recompiles */
  private updateLightPool(): void {
    const insideMode = this.viewMode === 'inside' || this.focusedId !== null;
    const activeAnchors = this.houseAnchors.get(this.currentStyle) ?? [];

    // Rank active house anchors by STATIC baseIntensity + focus boost (zero frame-to-frame slot swapping!)
    const rankedHouse = activeAnchors
      .map((a, idx) => {
        const isActive = a.source.intensity > 0.005;
        const focusBoost = this.focusedId && a.ownerItemId === this.focusedId ? 100 : 0;
        return { a, idx, score: isActive ? focusBoost + a.baseIntensity : -1 };
      })
      .filter((x) => x.score >= 0)
      .sort((x, y) => y.score - x.score || x.idx - y.idx);

    const assign = (slot: number, anchor: LightAnchor | undefined) => {
      const pl = this.lightPool[slot];
      if (!pl) return;
      if (!anchor || anchor.source.intensity <= 0.005) {
        pl.intensity = 0;
        return;
      }
      pl.position.copy(anchor.worldPos);
      pl.color.copy(anchor.source.color);
      pl.intensity = anchor.source.intensity;
      pl.distance = anchor.source.distance;
      pl.decay = anchor.source.decay;
    };

    // Slots 0, 1, 2: active house top 3 anchors (stable order, steady lighting)
    assign(0, rankedHouse[0]?.a);
    assign(1, rankedHouse[1]?.a);
    assign(2, rankedHouse[2]?.a);

    // Slot 3: locked to hovered streetlamp when flashing, else nearest active lamp by 2D distance
    if (!insideMode && this.lampAnchors.length > 0) {
      const hoveredIdx = this.street?.getHoveredLamp() ?? null;
      let chosen: LightAnchor | undefined;
      if (hoveredIdx !== null) {
        chosen = this.lampAnchors.find((la) => la.lampIndex === hoveredIdx);
      }
      if (!chosen) {
        const placement = HOUSE_PLACEMENTS[this.currentStyle];
        let bestDist = Infinity;
        for (const la of this.lampAnchors) {
          if (la.source.intensity <= 0.005) continue;
          const dist = Math.hypot(la.worldPos.x - placement.x, la.worldPos.z - placement.z);
          if (dist < bestDist) {
            bestDist = dist;
            chosen = la;
          }
        }
      }
      assign(3, chosen);
    } else {
      assign(3, rankedHouse[3]?.a);
    }
  }

  /** Build single 12-triangle invisible Box3 hit proxies so raycasting never hits 200k+ GLTF tris */
  private buildHitProxies(): void {
    this.scene.updateMatrixWorld(true);
    this.hitProxyGroup.clear();
    this.itemHitProxies.clear();
    this.houseHitProxies = [];
    this.lampHitProxies = [];
    this.carHitProxies = [];

    const makeBoxProxy = (box: THREE.Box3, pad = 0.06): THREE.Mesh | null => {
      if (box.isEmpty()) return null;
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.max(0.2, size.x + pad * 2),
          Math.max(0.2, size.y + pad * 2),
          Math.max(0.2, size.z + pad * 2)
        ),
        this.hitProxyMat
      );
      mesh.position.copy(center);
      return mesh;
    };

    this.houses.forEach((house, style) => {
      house.root.updateMatrixWorld(true);
      const itemProxies: ItemHitProxy[] = [];
      for (const item of house.items) {
        const box = new THREE.Box3();
        const targets = item.hitObjects.length > 0 ? item.hitObjects : [item.group];
        for (const obj of targets) {
          obj.updateWorldMatrix(true, true);
          box.expandByObject(obj);
        }
        const proxy = makeBoxProxy(box, 0.08);
        if (proxy) {
          this.hitProxyGroup.add(proxy);
          itemProxies.push({ mesh: proxy, item });
        }
      }
      this.itemHitProxies.set(style, itemProxies);

      // House-level proxy for street click-to-enter
      const houseBox = new THREE.Box3().setFromObject(house.root);
      const houseProxy = makeBoxProxy(houseBox, 0.0);
      if (houseProxy) {
        this.hitProxyGroup.add(houseProxy);
        this.houseHitProxies.push({ mesh: houseProxy, style });
      }
    });

    if (this.street) {
      this.street.lampGroups.forEach((lg, lampIndex) => {
        const box = new THREE.Box3().setFromObject(lg);
        const proxy = makeBoxProxy(box, 0.12);
        if (proxy) {
          this.hitProxyGroup.add(proxy);
          this.lampHitProxies.push({ mesh: proxy, lampIndex });
        }
      });

      this.street.carGroups.forEach((carGroup, carIndex) => {
        const box = new THREE.Box3(
          new THREE.Vector3(-1.85, 0.0, -0.85),
          new THREE.Vector3(1.85, 1.35, 0.85)
        );
        const mesh = makeBoxProxy(box, 0.05);
        if (mesh) {
          carGroup.add(mesh);
          this.carHitProxies.push({ mesh, carIndex, carGroup });
        }
      });
    }
  }

  /** Hide non-active houses while zoomed in + refresh pooled lights */
  private syncVisibilityAndLights(): void {
    const insideMode = this.viewMode === 'inside' || this.focusedId !== null;
    this.houses.forEach((house, style) => {
      const isActive = style === this.currentStyle;
      house.root.visible = insideMode ? isActive : true;
    });
    this.updateLightPool();
  }

  private rebuildItemHitProxies(style: HousingStyle): void {
    const house = this.houses.get(style);
    if (!house) return;
    const oldProxies = this.itemHitProxies.get(style) ?? [];
    for (const old of oldProxies) {
      this.hitProxyGroup.remove(old.mesh);
      old.mesh.geometry.dispose();
    }

    house.root.updateMatrixWorld(true);
    const nextProxies: ItemHitProxy[] = [];
    for (const item of house.items) {
      const box = new THREE.Box3();
      const targets = item.hitObjects.length > 0 ? item.hitObjects : [item.group];
      for (const obj of targets) {
        obj.updateWorldMatrix(true, true);
        box.expandByObject(obj);
      }
      if (box.isEmpty()) continue;
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.max(0.2, size.x + 0.16),
          Math.max(0.2, size.y + 0.16),
          Math.max(0.2, size.z + 0.16)
        ),
        this.hitProxyMat
      );
      mesh.position.copy(center);
      this.hitProxyGroup.add(mesh);
      nextProxies.push({ mesh, item });
    }
    this.itemHitProxies.set(style, nextProxies);
  }

  private ensureHouseModelsLoaded(style: HousingStyle): void {
    if (!IS_MOBILE || this.loadingHouses.has(style)) return;
    const house = this.houses.get(style);
    if (!house) return;
    this.loadingHouses.add(style);
    loadDeferredModelsIn(house.root)
      .then((didLoad) => {
        if (!this.disposed && didLoad) {
          this.rebuildItemHitProxies(style);
        }
      })
      .finally(() => {
        this.loadingHouses.delete(style);
      });
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private applyHDRI(): void {
    if (IS_MOBILE) return;
    loadHDRI('night', this.pmrem)
      .then((tex) => {
        if (!this.disposed) {
          this.scene.environment = tex;
        }
      })
      .catch((err) => console.warn('HDRI load failed:', err));
  }

  public setWeather(weather: WeatherType): void {
    this.weather = weather;
    this.houses.forEach((h) => h.setWindowBackdrop(this.timeOfDay, this.weather));
  }

  private applyLighting(): void {
    const p = TIME_PRESETS.night;
    this.ambientLight.color.set(p.ambientColor);
    this.ambientLight.intensity = p.ambientIntensity * 1.15;
    this.hemiLight.color.set(p.hemiSky);
    this.hemiLight.groundColor.set(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity * 1.1;
    this.keyLight.color.set(p.keyColor);
    this.keyLight.intensity = p.keyIntensity;
    this.fillLight.color.set(p.fillColor);
    this.fillLight.intensity = p.fillIntensity;
    this.renderer.toneMappingExposure = p.exposure;
    this.scene.environmentIntensity = 0.34;
    this.scene.background = new THREE.Color('#0c1428');
  }

  public focusItem(itemId: string): void {
    const active = this.getActiveRoom();
    if (!active) return;
    const handle = active.items.find((i) => i.meta.id === itemId);
    if (!handle) return;

    if (this.viewMode === 'street') {
      this.setViewMode('inside');
    } else {
      this.ensureHouseModelsLoaded(this.currentStyle);
    }

    this.clearHoverHighlight();
    this.hoveredId = null;
    this.callbacks.onHoverChange(null);

    const worldPos = localToWorld(this.currentStyle, handle.meta.cameraPos);
    const worldTarget = localToWorld(this.currentStyle, handle.meta.cameraTarget);
    this.focusedId = itemId;
    this.syncVisibilityAndLights();
    this.startCameraTransition(worldPos, worldTarget, 0.58);
    this.applyFocusConstraints();
    this.callbacks.onFocusChange(handle.meta);
  }

  public exitFocus(): void {
    if (!this.focusedId) return;
    this.focusedId = null;
    this.syncVisibilityAndLights();
    const goal = getCameraGoal(this.currentStyle, this.viewMode);
    this.startCameraTransition(goal.pos, goal.target, 0.58);
    this.applyOverviewConstraints();
    this.callbacks.onFocusChange(null);
  }

  public setInteriorZone(zone: InteriorZone): void {
    if (this.viewMode === 'street') {
      this.setViewMode('inside');
    } else {
      this.ensureHouseModelsLoaded(this.currentStyle);
    }
    this.clearHoverHighlight();
    this.hoveredId = null;
    this.callbacks.onHoverChange(null);
    if (this.focusedId) {
      this.focusedId = null;
      this.callbacks.onFocusChange(null);
    }
    this.syncVisibilityAndLights();
    const goal = getZoneCameraGoal(this.currentStyle, zone);
    this.startCameraTransition(goal.pos, goal.target, 0.6);
    this.applyOverviewConstraints();
  }

  public focusAdjacentItem(delta: 1 | -1): void {
    const active = this.getActiveRoom();
    if (!active || active.items.length === 0) return;
    const idx = this.focusedId
      ? active.items.findIndex((i) => i.meta.id === this.focusedId)
      : -1;
    const nextIdx =
      idx === -1
        ? delta === 1
          ? 0
          : active.items.length - 1
        : (idx + delta + active.items.length) % active.items.length;
    this.focusItem(active.items[nextIdx].meta.id);
  }

  public toggleItemActive(itemId: string): void {
    const active = this.getActiveRoom();
    if (!active) return;
    const handle = active.items.find((i) => i.meta.id === itemId);
    if (!handle) return;
    if (
      handle.meta.cycleCount &&
      handle.meta.cycleCount > 1 &&
      handle.meta.actionLabelOn === handle.meta.actionLabelOff
    ) {
      this.itemCycle[itemId] = ((this.itemCycle[itemId] ?? 0) + 1) % handle.meta.cycleCount;
    } else {
      this.itemActive[itemId] = !this.itemActive[itemId];
    }
    this.callbacks.onItemStateChange({ ...this.itemActive }, { ...this.itemCycle });
  }

  public cycleItemVariant(itemId: string): void {
    const active = this.getActiveRoom();
    if (!active) return;
    const handle = active.items.find((i) => i.meta.id === itemId);
    if (!handle || !handle.meta.cycleCount) return;
    this.itemCycle[itemId] = ((this.itemCycle[itemId] ?? 0) + 1) % handle.meta.cycleCount;
    this.callbacks.onItemStateChange({ ...this.itemActive }, { ...this.itemCycle });
  }

  private findItemUnderPointer(clientX: number, clientY: number) {
    const proxies = this.itemHitProxies.get(this.currentStyle);
    if (!proxies || proxies.length === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(
      proxies.map((p) => p.mesh),
      false
    );
    if (hits.length === 0) return null;
    const hitMesh = hits[0].object;
    return proxies.find((p) => p.mesh === hitMesh)?.item ?? null;
  }

  private applyHoverHighlight(group: THREE.Object3D): void {
    this.clearHoverHighlight();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        const m = obj.material;
        if (!this.originalEmissives.has(m)) {
          this.originalEmissives.set(m, {
            color: m.emissive.clone(),
            intensity: m.emissiveIntensity,
          });
          m.emissive.lerp(new THREE.Color('#ffd38a'), 0.28);
          m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.24);
        }
      }
    });
  }

  private clearHoverHighlight(): void {
    this.originalEmissives.forEach((orig, mat) => {
      mat.emissive.copy(orig.color);
      mat.emissiveIntensity = orig.intensity;
    });
    this.originalEmissives.clear();
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (this.focusedId) return;

    const now = performance.now();
    if (now - this.lastPointerMoveMs < POINTER_THROTTLE_MS) return;
    this.lastPointerMoveMs = now;

    if (this.viewMode === 'street') {
      if (this.street) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);

        let hitLamp: number | null = null;
        const lampHits = this.raycaster.intersectObjects(
          this.lampHitProxies.map((p) => p.mesh),
          false
        );
        if (lampHits.length > 0) {
          const found = this.lampHitProxies.find((p) => p.mesh === lampHits[0].object);
          if (found) hitLamp = found.lampIndex;
        }

        if (hitLamp !== null && hitLamp !== this.lastHoveredLamp) {
          this.callbacks.onLampFlash?.();
        }
        this.lastHoveredLamp = hitLamp;
        this.street.setHoveredLamp(hitLamp);

        // Show pointer cursor when hovering a streetlamp or active car proxy
        const activeCarMeshes = this.carHitProxies
          .filter((c) => c.carGroup.visible)
          .map((c) => c.mesh);
        const hoveringCar =
          activeCarMeshes.length > 0 &&
          this.raycaster.intersectObjects(activeCarMeshes, false).length > 0;
        this.renderer.domElement.style.cursor =
          hitLamp !== null || hoveringCar ? 'pointer' : '';
      }
      return;
    }

    this.lastHoveredLamp = null;
    this.street?.setHoveredLamp(null);
    this.renderer.domElement.style.cursor = '';

    const hit = this.findItemUnderPointer(e.clientX, e.clientY);
    if (hit) {
      if (this.hoveredId !== hit.meta.id) {
        this.hoveredId = hit.meta.id;
        this.applyHoverHighlight(hit.group);
      }
      this.callbacks.onHoverChange({ item: hit.meta, x: e.clientX, y: e.clientY });
    } else if (this.hoveredId) {
      this.hoveredId = null;
      this.clearHoverHighlight();
      this.callbacks.onHoverChange(null);
    }
  };

  private handlePointerLeave = (): void => {
    this.lastHoveredLamp = null;
    this.street?.setHoveredLamp(null);
    this.renderer.domElement.style.cursor = '';
    if (this.hoveredId) {
      this.hoveredId = null;
      this.clearHoverHighlight();
      this.callbacks.onHoverChange(null);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.activePointers.add(e.pointerId);
    if (this.activePointers.size > 1) {
      this.hadMultiTouch = true;
      return;
    }
    this.hadMultiTouch = false;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) {
      this.hadMultiTouch = false;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.hadMultiTouch) {
      if (this.activePointers.size === 0) {
        this.hadMultiTouch = false;
      }
      return;
    }

    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    const maxSlop = e.pointerType === 'touch' ? 16 : 6;
    if (Math.hypot(dx, dy) > maxSlop) return;

    if (this.viewMode === 'street') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      // 1. Check active passing cars first via 12-tri proxies
      const activeCarProxies = this.carHitProxies.filter((c) => c.carGroup.visible);
      if (this.street && activeCarProxies.length > 0) {
        const carHits = this.raycaster.intersectObjects(
          activeCarProxies.map((c) => c.mesh),
          false
        );
        if (carHits.length > 0) {
          const hitProxy = activeCarProxies.find((c) => c.mesh === carHits[0].object);
          if (hitProxy) {
            this.street.flashCarHonk(hitProxy.carIndex);
            this.callbacks.onCarBeep?.();
            return;
          }
        }
      }

      // 2. Tap-to-flash streetlamps (especially helpful on touch devices without hover)
      if (this.street && this.lampHitProxies.length > 0) {
        const lampHits = this.raycaster.intersectObjects(
          this.lampHitProxies.map((p) => p.mesh),
          false
        );
        if (lampHits.length > 0) {
          const found = this.lampHitProxies.find((p) => p.mesh === lampHits[0].object);
          if (found) {
            this.street.setHoveredLamp(found.lampIndex);
            this.callbacks.onLampFlash?.();
            if (this.lampFlashTimer !== null) window.clearTimeout(this.lampFlashTimer);
            this.lampFlashTimer = window.setTimeout(() => {
              this.lampFlashTimer = null;
              if (!this.disposed) this.street?.setHoveredLamp(null);
            }, 1400);
            return;
          }
        }
      }

      // 3. Raycast against the 8 lightweight house Box3 proxies
      const houseHits = this.raycaster.intersectObjects(
        this.houseHitProxies.map((p) => p.mesh),
        false
      );
      if (houseHits.length > 0) {
        const hitHouse = this.houseHitProxies.find((p) => p.mesh === houseHits[0].object);
        const closestStyle = hitHouse?.style ?? null;
        if (closestStyle) {
          if (closestStyle !== this.currentStyle) {
            this.setStyle(closestStyle, getStyleMeta(closestStyle).palettes[0]);
            this.callbacks.onStyleChange?.(closestStyle);
          }
          this.setViewMode('inside');
        }
      }
      return;
    }

    const hit = this.findItemUnderPointer(e.clientX, e.clientY);
    if (hit) {
      this.focusItem(hit.meta.id);
    } else if (this.focusedId) {
      this.exitFocus();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && this.focusedId) {
      this.exitFocus();
    }
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = computeResponsiveFov(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (!this.focusedId) {
      if (this.viewMode === 'street') this.applyStreetConstraints();
      else this.applyOverviewConstraints();
    }
  };

  private handleOrientationChange = (): void => {
    if (this.orientationTimer !== null) window.clearTimeout(this.orientationTimer);
    this.orientationTimer = window.setTimeout(() => {
      this.orientationTimer = null;
      if (!this.disposed) this.handleResize();
    }, 120);
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();
    const insideMode = this.viewMode === 'inside' || this.focusedId !== null;

    this.street?.update(
      elapsed,
      this.timeOfDay,
      this.weather,
      HOUSE_PLACEMENTS[this.currentStyle].x,
      insideMode
    );

    // Animate only the active house items for silky 60 FPS
    const activeHouse = this.houses.get(this.currentStyle);
    if (activeHouse) {
      activeHouse.update(dt, elapsed, this.timeOfDay, this.weather);
      for (const item of activeHouse.items) {
        item.update(
          dt,
          elapsed,
          Boolean(this.itemActive[item.meta.id]),
          this.focusedId === item.meta.id,
          this.itemCycle[item.meta.id] ?? 0,
          this.timeOfDay,
          this.weather
        );
      }
    }

    this.updateLightPool();

    if (this.isTransitioning) {
      this.camAnimT = Math.min(1, this.camAnimT + dt / this.camAnimDuration);
      // easeInOutCubic for smooth glide with zero jitter
      const t = this.camAnimT;
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(this.camStartPos, this.camGoalPos, e);
      this.controls.target.lerpVectors(this.camStartTarget, this.camGoalTarget, e);
      if (this.camAnimT >= 1) {
        this.isTransitioning = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // Throttled live perf stats callback (every 500ms)
    this.perfFrames++;
    const nowMs = performance.now();
    const dtMs = nowMs - this.perfLastReportMs;
    if (dtMs >= PERF_REPORT_MS) {
      const fps = Math.round((this.perfFrames * 1000) / dtMs);
      this.perfFrames = 0;
      this.perfLastReportMs = nowMs;
      this.callbacks.onPerfStats?.({
        fps,
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        lights: this.lightPool.length,
      });
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.lampFlashTimer !== null) {
      window.clearTimeout(this.lampFlashTimer);
      this.lampFlashTimer = null;
    }
    if (this.orientationTimer !== null) {
      window.clearTimeout(this.orientationTimer);
      this.orientationTimer = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.removeEventListener('keydown', this.handleKeyDown);
    const el = this.renderer.domElement;
    el.removeEventListener('pointermove', this.handlePointerMove);
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('pointerup', this.handlePointerUp);
    el.removeEventListener('pointercancel', this.handlePointerCancel);
    el.removeEventListener('pointerleave', this.handlePointerLeave);
    el.removeEventListener('webglcontextlost', this.handleContextLost, false);
    this.houses.forEach((h) => disposeObject(h.root));
    this.houses.clear();
    this.hitProxyGroup.clear();
    this.hitProxyMat.dispose();
    if (this.street) disposeObject(this.street.group);
    this.envRT.dispose();
    this.pmrem.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }
}
