import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getStyleMeta, STYLE_LIST, TIME_PRESETS } from '../data/styles';
import type {
  HousingStyle,
  InteractiveItemHandle,
  InteractiveItemMeta,
  PalettePreset,
  RoomBuildResult,
  TimeOfDay,
  ViewMode,
  WeatherType,
} from '../types';
import { loadHDRI, preloadAllAssets } from './assets';
import { disposeObject, HOUSE_X } from './helpers';
import { buildAmericanRoom } from './rooms/american';
import { buildChineseRoom } from './rooms/chinese';
import { buildEuropeanRoom } from './rooms/european';
import { buildJapaneseRoom } from './rooms/japanese';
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
  onReady?: () => void;
  onCarBeep?: () => void;
}

function getCameraGoal(style: HousingStyle, mode: ViewMode): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const hx = HOUSE_X[style];
  if (mode === 'street') {
    return {
      pos: new THREE.Vector3(hx + 1.8, 5.2, 20.5),
      target: new THREE.Vector3(hx, 2.8, 0.2),
    };
  }
  return {
    pos: new THREE.Vector3(hx + 6.8, 7.6, 15.6),
    target: new THREE.Vector3(hx, 2.5, 0.0),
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
  private currentStyle: HousingStyle = 'japanese';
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
  private originalEmissives = new Map<
    THREE.MeshStandardMaterial,
    { color: THREE.Color; intensity: number }
  >();

  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;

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
    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 300);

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
    this.keyLight.shadow.mapSize.set(1024, 1024);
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

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    const el = this.renderer.domElement;
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointerleave', this.handlePointerLeave);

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

    // Build all 4 two-story houses synchronously (assets already cached!)
    for (const s of STYLE_LIST) {
      const built = this.buildRoomByStyle(s.id, s.palettes[0]);
      built.root.position.x = HOUSE_X[s.id];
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

    // Store base intensities on all PointLights so we NEVER toggle .visible (zero shader recompile!)
    this.houses.forEach((house) => {
      house.root.traverse((obj) => {
        if (obj instanceof THREE.PointLight) {
          obj.userData.baseIntensity = obj.intensity;
          obj.visible = true;
        }
      });
    });

    // Pre-warm ALL interior GLTF textures & PBR shaders while loading screen is still up
    this.callbacks.onLoadProgress?.(98, 'compiling shaders');
    this.houses.forEach((house) => {
      house.root.visible = true;
      house.setViewMode?.('inside');
    });
    this.renderer.compile(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.houses.forEach((house) => {
      house.setViewMode?.('street');
    });

    this.syncVisibilityAndLights();
    this.refreshShadows();

    const activeHouse = this.houses.get(initialStyle);
    if (activeHouse) {
      this.callbacks.onItemsChanged(activeHouse.items.map((i) => i.meta));
    }
    this.callbacks.onItemStateChange({ ...this.itemActive }, { ...this.itemCycle });

    this.clock.start();
    this.callbacks.onReady?.();
    this.animate();
  }

  private updateKeyLightForHouse(style: HousingStyle): void {
    const hx = HOUSE_X[style];
    const p = TIME_PRESETS[this.timeOfDay];
    this.keyLight.position.set(hx + p.keyPos[0], p.keyPos[1] + 4.0, p.keyPos[2] + 3.0);
    this.keyLight.target.position.set(hx, 2.0, 0);
    this.keyLight.target.updateMatrixWorld();
  }

  private getActiveRoom(): RoomBuildResult | undefined {
    return this.houses.get(this.currentStyle);
  }

  private applyStreetConstraints(): void {
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minAzimuthAngle = -1.05;
    this.controls.maxAzimuthAngle = 1.05;
    this.controls.minDistance = 8.0;
    this.controls.maxDistance = 36.0;
  }

  private applyOverviewConstraints(): void {
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minAzimuthAngle = -0.75;
    this.controls.maxAzimuthAngle = 0.95;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 26.0;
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
      case 'chinese':
        return buildChineseRoom(palette);
      case 'european':
        return buildEuropeanRoom(palette);
      case 'american':
        return buildAmericanRoom(palette);
      case 'japanese':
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

  /** Hide non-active houses while zoomed in + zero inactive PointLight intensity (no shader recompile!) */
  private syncVisibilityAndLights(): void {
    const insideMode = this.viewMode === 'inside' || this.focusedId !== null;
    this.houses.forEach((house, style) => {
      const isActive = style === this.currentStyle;
      house.root.visible = insideMode ? isActive : true;

      const lights: THREE.PointLight[] = [];
      house.root.traverse((obj) => {
        if (obj instanceof THREE.PointLight) {
          lights.push(obj);
        }
      });

      if (!isActive) {
        lights.forEach((l) => {
          l.intensity = 0;
        });
      } else {
        // Restore at most the 3 brightest PointLights on the active house
        const ranked = lights
          .map((l) => ({ l, base: (l.userData.baseIntensity as number | undefined) ?? l.intensity }))
          .sort((a, b) => b.base - a.base);
        ranked.forEach(({ l, base }, idx) => {
          l.intensity = idx < 3 ? base : 0;
        });
      }
    });
  }

  private applyHDRI(): void {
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
    }

    this.clearHoverHighlight();
    this.hoveredId = null;
    this.callbacks.onHoverChange(null);

    const hx = HOUSE_X[this.currentStyle];
    this.focusedId = itemId;
    this.syncVisibilityAndLights();
    this.startCameraTransition(
      new THREE.Vector3(
        handle.meta.cameraPos[0] + hx,
        handle.meta.cameraPos[1],
        handle.meta.cameraPos[2]
      ),
      new THREE.Vector3(
        handle.meta.cameraTarget[0] + hx,
        handle.meta.cameraTarget[1],
        handle.meta.cameraTarget[2]
      ),
      0.58
    );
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
    const active = this.getActiveRoom();
    if (!active) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    let closest: { item: InteractiveItemHandle; distance: number } | null = null;
    for (const item of active.items) {
      const hits = this.raycaster.intersectObjects(item.hitObjects, true);
      if (hits.length > 0 && (!closest || hits[0].distance < closest.distance)) {
        closest = { item, distance: hits[0].distance };
      }
    }
    return closest?.item ?? null;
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
    if (this.focusedId) return;

    if (this.viewMode === 'street') {
      if (this.street) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);

        let hitLamp: number | null = null;
        for (let i = 0; i < this.street.lampGroups.length; i++) {
          const hits = this.raycaster.intersectObject(this.street.lampGroups[i], true);
          if (hits.length > 0) {
            hitLamp = i;
            break;
          }
        }
        this.street.setHoveredLamp(hitLamp);

        // Show pointer cursor when hovering a streetlamp or active car
        const activeCars = this.street.carGroups.filter((c) => c.visible);
        const hoveringCar =
          activeCars.length > 0 && this.raycaster.intersectObjects(activeCars, true).length > 0;
        this.renderer.domElement.style.cursor =
          hitLamp !== null || hoveringCar ? 'pointer' : '';
      }
      return;
    }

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
    this.street?.setHoveredLamp(null);
    this.renderer.domElement.style.cursor = '';
    if (this.hoveredId) {
      this.hoveredId = null;
      this.clearHoverHighlight();
      this.callbacks.onHoverChange(null);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    if (this.viewMode === 'street') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      // 1. Check active passing cars first: clicking a car plays "beep-beep!" + flashes headlights
      if (this.street) {
        for (let i = 0; i < this.street.carGroups.length; i++) {
          const car = this.street.carGroups[i];
          if (!car.visible) continue;
          const carHits = this.raycaster.intersectObject(car, true);
          if (carHits.length > 0) {
            this.street.flashCarHonk(i);
            this.callbacks.onCarBeep?.();
            return;
          }
        }
      }

      // 2. Raycast across ALL 4 houses on the street
      let closestStyle: HousingStyle | null = null;
      let closestDist = Infinity;
      this.houses.forEach((house, style) => {
        const hits = this.raycaster.intersectObject(house.root, true);
        if (hits.length > 0 && hits[0].distance < closestDist) {
          closestDist = hits[0].distance;
          closestStyle = style;
        }
      });

      if (closestStyle) {
        if (closestStyle !== this.currentStyle) {
          this.setStyle(closestStyle, getStyleMeta(closestStyle).palettes[0]);
          this.callbacks.onStyleChange?.(closestStyle);
        }
        this.setViewMode('inside');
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
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();
    const insideMode = this.viewMode === 'inside' || this.focusedId !== null;

    this.street?.update(elapsed, this.timeOfDay, this.weather, HOUSE_X[this.currentStyle], insideMode);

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
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    const el = this.renderer.domElement;
    el.removeEventListener('pointermove', this.handlePointerMove);
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('pointerup', this.handlePointerUp);
    el.removeEventListener('pointerleave', this.handlePointerLeave);
    this.houses.forEach((h) => disposeObject(h.root));
    this.houses.clear();
    if (this.street) disposeObject(this.street.group);
    this.envRT.dispose();
    this.pmrem.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }
}
