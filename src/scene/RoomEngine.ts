import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { getStyleMeta, TIME_PRESETS } from '../data/styles';
import type {
  BackgroundPreset,
  HousingStyle,
  InteractiveItemHandle,
  InteractiveItemMeta,
  PalettePreset,
  RoomBuildResult,
  TimeOfDay,
  ViewMode,
  WeatherType,
} from '../types';
import { loadHDRI } from './assets';
import { disposeObject } from './helpers';
import { createStreetEnvironment, type StreetEnvironmentHandle } from './street';
import { buildAmericanRoom } from './rooms/american';
import { buildChineseRoom } from './rooms/chinese';
import { buildEuropeanRoom } from './rooms/european';
import { buildJapaneseRoom } from './rooms/japanese';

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
}

// Street view framing looking at the full 4-wall house & garden from across the road
const STREET_POS = new THREE.Vector3(2.8, 3.8, 16.5);
const STREET_TARGET = new THREE.Vector3(0.0, 1.85, 0.2);

// Wider overview framing showcasing the full house roofline, indoor & outdoor sectors
const OVERVIEW_POS = new THREE.Vector3(7.2, 7.4, 14.0);
const OVERVIEW_TARGET = new THREE.Vector3(0.0, 1.3, 0.0);

export class RoomEngine {
  private container: HTMLElement;
  private callbacks: RoomEngineCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private controls: OrbitControls;

  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;

  private room: RoomBuildResult | null = null;
  private street: StreetEnvironmentHandle;
  private currentStyle: HousingStyle = 'japanese';
  private timeOfDay: TimeOfDay = 'sunset';
  private weather: WeatherType = 'clear';
  private backgroundPreset: BackgroundPreset = 'street';
  private viewMode: ViewMode = 'street';
  private palette: PalettePreset;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hoveredId: string | null = null;
  private focusedId: string | null = null;

  private itemActive: Record<string, boolean> = {};
  private itemCycle: Record<string, number> = {};

  private camGoalPos = OVERVIEW_POS.clone();
  private camGoalTarget = OVERVIEW_TARGET.clone();
  private isTransitioning = false;
  private roomScale = 1;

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
    this.palette = getStyleMeta(initialStyle).palettes[0];

    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    this.camera.position.copy(STREET_POS);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = TIME_PRESETS.sunset.exposure;
    this.container.appendChild(this.renderer.domElement);

    // Subtle fallback IBL until real Poly Haven .hdr loads
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    this.applyHDRI(this.timeOfDay);

    // Post-processing pipeline with selective warm UnrealBloom for flames, lanterns & embers
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.38, // subtle cozy glow strength
      0.52, // soft radius
      0.86  // high threshold so only flames/bulbs/embers bloom
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.target.copy(STREET_TARGET);
    this.applyStreetConstraints();

    this.controls.addEventListener('start', () => {
      if (!this.focusedId) this.isTransitioning = false;
    });

    // Studio lighting rig sized for the 10.2 × 5.8 indoor + outdoor diorama
    this.ambientLight = new THREE.AmbientLight('#fff8ec', 0.45);
    this.hemiLight = new THREE.HemisphereLight('#c8e4ff', '#5e493b', 0.65);
    this.keyLight = new THREE.DirectionalLight('#ffd19e', 1.9);
    this.keyLight.position.set(9.5, 9.5, 7.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 38;
    const d = 8.4;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;

    this.fillLight = new THREE.DirectionalLight('#7b8cde', 0.55);
    this.fillLight.position.set(-8, 6, 7);

    this.scene.add(this.ambientLight, this.hemiLight, this.keyLight, this.fillLight);

    this.street = createStreetEnvironment();
    this.scene.add(this.street.group);

    this.applyLighting();
    this.loadRoom(initialStyle, this.palette);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    const el = this.renderer.domElement;
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointerleave', this.handlePointerLeave);

    this.animate();
  }

  private applyStreetConstraints(): void {
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minAzimuthAngle = -0.95;
    this.controls.maxAzimuthAngle = 0.95;
    this.controls.minDistance = 6.0;
    this.controls.maxDistance = 26.0;
  }

  private applyOverviewConstraints(): void {
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minAzimuthAngle = -0.58;
    this.controls.maxAzimuthAngle = 0.92;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 22.0;
  }

  private applyFocusConstraints(): void {
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.14;
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minDistance = 0.7;
    this.controls.maxDistance = 9.0;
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

  private loadRoom(style: HousingStyle, palette: PalettePreset): void {
    this.clearHoverHighlight();
    if (this.room) {
      this.scene.remove(this.room.root);
      disposeObject(this.room.root);
    }

    this.currentStyle = style;
    this.palette = palette;
    this.focusedId = null;
    this.hoveredId = null;
    this.callbacks.onHoverChange(null);
    this.callbacks.onFocusChange(null);

    this.room = this.buildRoomByStyle(style, palette);
    this.room.setWindowBackdrop(this.timeOfDay, this.weather);
    this.room.setViewMode?.(this.viewMode);
    this.roomScale = 0.92;
    this.room.root.scale.setScalar(this.roomScale);
    this.scene.add(this.room.root);

    this.itemActive = {};
    this.itemCycle = {};
    this.room.items.forEach((it) => {
      this.itemActive[it.meta.id] = it.meta.defaultActive;
      this.itemCycle[it.meta.id] = 0;
    });

    this.callbacks.onItemsChanged(this.room.items.map((i) => i.meta));
    this.callbacks.onItemStateChange({ ...this.itemActive }, { ...this.itemCycle });

    if (this.viewMode === 'street') {
      this.camGoalPos.copy(STREET_POS);
      this.camGoalTarget.copy(STREET_TARGET);
      this.applyStreetConstraints();
    } else {
      this.camGoalPos.copy(OVERVIEW_POS);
      this.camGoalTarget.copy(OVERVIEW_TARGET);
      this.applyOverviewConstraints();
    }
    this.isTransitioning = true;
  }

  public setViewMode(mode: ViewMode): void {
    this.viewMode = mode;
    this.clearHoverHighlight();
    this.hoveredId = null;
    this.callbacks.onHoverChange(null);

    if (mode === 'street') {
      this.focusedId = null;
      this.callbacks.onFocusChange(null);
      this.room?.setViewMode?.('street');
      this.camGoalPos.copy(STREET_POS);
      this.camGoalTarget.copy(STREET_TARGET);
      this.applyStreetConstraints();
    } else {
      this.room?.setViewMode?.('inside');
      if (!this.focusedId) {
        this.camGoalPos.copy(OVERVIEW_POS);
        this.camGoalTarget.copy(OVERVIEW_TARGET);
        this.applyOverviewConstraints();
      }
    }
    this.isTransitioning = true;
    this.callbacks.onViewModeChange?.(mode);
  }

  public setStyle(style: HousingStyle, palette?: PalettePreset): void {
    if (style === this.currentStyle && !palette) return;
    const p = palette ?? getStyleMeta(style).palettes[0];
    this.loadRoom(style, p);
  }

  public setPalette(palette: PalettePreset): void {
    this.palette = palette;
    this.room?.applyPalette(palette);
  }

  public setTimeOfDay(time: TimeOfDay): void {
    this.timeOfDay = time;
    this.applyLighting();
    this.applyHDRI(time);
    this.room?.setWindowBackdrop(this.timeOfDay, this.weather);
  }

  public setBackgroundPreset(preset: BackgroundPreset): void {
    this.backgroundPreset = preset;
    this.applyLighting();
    this.applyHDRI(this.timeOfDay);
  }

  private applyHDRI(time: TimeOfDay): void {
    const bgName = this.backgroundPreset === 'default' ? time : this.backgroundPreset;
    loadHDRI(bgName, this.pmrem)
      .then((tex) => {
        if (!this.disposed && this.timeOfDay === time) {
          this.scene.background = tex;
        }
      })
      .catch((err) => console.warn('Background HDRI load failed:', err));

    loadHDRI(time, this.pmrem)
      .then((tex) => {
        if (!this.disposed && this.timeOfDay === time) {
          this.scene.environment = tex;
        }
      })
      .catch((err) => console.warn('HDRI load failed:', err));
  }

  public setWeather(weather: WeatherType): void {
    this.weather = weather;
    this.room?.setWindowBackdrop(this.timeOfDay, this.weather);
  }

  private applyLighting(): void {
    const p = TIME_PRESETS[this.timeOfDay];
    this.ambientLight.color.set(p.ambientColor);
    this.ambientLight.intensity = p.ambientIntensity * 0.72;
    this.hemiLight.color.set(p.hemiSky);
    this.hemiLight.groundColor.set(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity * 0.78;
    this.keyLight.color.set(p.keyColor);
    this.keyLight.intensity = p.keyIntensity;
    this.keyLight.position.set(...p.keyPos);
    this.fillLight.color.set(p.fillColor);
    this.fillLight.intensity = p.fillIntensity;
    this.renderer.toneMappingExposure = p.exposure;
    this.scene.environmentIntensity =
      this.timeOfDay === 'night' ? 0.22 : this.timeOfDay === 'sunset' ? 0.42 : 0.62;
    this.scene.backgroundBlurriness = this.backgroundPreset === 'default' ? 0.28 : 0.06;
    this.scene.backgroundIntensity =
      this.timeOfDay === 'night' ? 0.52 : this.timeOfDay === 'sunset' ? 0.85 : 0.92;
    this.bloomPass.strength =
      this.timeOfDay === 'night' ? 0.56 : this.timeOfDay === 'sunset' ? 0.42 : 0.26;
  }

  public focusItem(itemId: string): void {
    if (!this.room) return;
    const handle = this.room.items.find((i) => i.meta.id === itemId);
    if (!handle) return;

    if (this.viewMode === 'street') {
      this.setViewMode('inside');
    }

    this.clearHoverHighlight();
    this.hoveredId = null;
    this.callbacks.onHoverChange(null);

    this.focusedId = itemId;
    this.camGoalPos.set(...handle.meta.cameraPos);
    this.camGoalTarget.set(...handle.meta.cameraTarget);
    this.applyFocusConstraints();
    this.isTransitioning = true;
    this.callbacks.onFocusChange(handle.meta);
  }

  public exitFocus(): void {
    if (!this.focusedId) return;
    this.focusedId = null;
    this.camGoalPos.copy(OVERVIEW_POS);
    this.camGoalTarget.copy(OVERVIEW_TARGET);
    this.applyOverviewConstraints();
    this.isTransitioning = true;
    this.callbacks.onFocusChange(null);
  }

  public toggleItemActive(itemId: string): void {
    if (!this.room) return;
    const handle = this.room.items.find((i) => i.meta.id === itemId);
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
    if (!this.room) return;
    const handle = this.room.items.find((i) => i.meta.id === itemId);
    if (!handle || !handle.meta.cycleCount) return;
    this.itemCycle[itemId] = ((this.itemCycle[itemId] ?? 0) + 1) % handle.meta.cycleCount;
    this.callbacks.onItemStateChange({ ...this.itemActive }, { ...this.itemCycle });
  }

  private findItemUnderPointer(clientX: number, clientY: number) {
    if (!this.room) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    let closest: { item: InteractiveItemHandle; distance: number } | null = null;
    for (const item of this.room.items) {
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
    if (this.focusedId || this.viewMode === 'street') return;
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

    if (this.viewMode === 'street' && this.room) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObject(this.room.root, true);
      if (hits.length > 0) {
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
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.street.update(elapsed, this.timeOfDay);

    if (this.room) {
      if (this.roomScale < 0.999) {
        this.roomScale += (1 - this.roomScale) * Math.min(1, dt * 10);
        this.room.root.scale.setScalar(this.roomScale);
      }
      this.room.update(dt, elapsed, this.timeOfDay, this.weather);
      for (const item of this.room.items) {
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
      const alpha = Math.min(1, dt * 5.2);
      this.camera.position.lerp(this.camGoalPos, alpha);
      this.controls.target.lerp(this.camGoalTarget, alpha);
      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.02 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.02
      ) {
        this.isTransitioning = false;
      }
    }

    this.controls.update();
    this.composer.render();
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
    if (this.room) disposeObject(this.room.root);
    this.envRT.dispose();
    this.pmrem.dispose();
    this.composer.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }
}
