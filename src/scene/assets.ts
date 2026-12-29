import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type { TimeOfDay } from '../types';

const gltfLoader = new GLTFLoader();
const rgbeLoader = new RGBELoader();
const texLoader = new THREE.TextureLoader();

const modelCache = new Map<string, Promise<THREE.Group>>();
const resolvedModels = new Map<string, THREE.Group>();
const hdriCache = new Map<string, Promise<THREE.Texture>>();

const BASE = './assets';

/** All CC0 Poly Haven model IDs used across the 4 two-story houses and neighborhood street */
export const PRELOAD_MODEL_IDS: readonly string[] = [
  'alarm_clock_01',
  'antique_ceramic_vase_01',
  'ArmChair_01',
  'boombox',
  'brass_candleholders',
  'brass_pot_01',
  'brass_vase_01',
  'brass_vase_02',
  'calathea_orbifolia_01',
  'cassette_player',
  'ceramic_vase_01',
  'ceramic_vase_02',
  'ceramic_vase_03',
  'ceramic_vase_04',
  'chinese_armchair',
  'chinese_cabinet',
  'chinese_console_table',
  'chinese_screen_panels',
  'chinese_stool',
  'chinese_tea_table',
  'desk_lamp_arm_01',
  'drawer_cabinet',
  'fern_02',
  'GothicBed_01',
  'Lantern_01',
  'lantern_chandelier_01',
  'mantel_clock_01',
  'mid_century_lounge_chair',
  'modern_coffee_table_01',
  'modern_wooden_cabinet',
  'outdoor_table_chair_set_01',
  'painted_wooden_bench',
  'planter_box_01',
  'potted_plant_04',
  'Rockingchair_01',
  'rock_moss_set_01',
  'rock_moss_set_02',
  'shrub_03',
  'side_table_01',
  'sofa_03',
  'stone_fire_pit',
  'street_lamp_01',
  'tea_set_01',
  'vintage_grandfather_clock_01',
  'vintage_oil_lamp',
  'wall_clock',
  'wine_barrel_01',
  'wooden_bookshelf_worn',
  'wooden_bowl_01',
  'wooden_bowl_02',
  'wooden_bucket_01',
  'wooden_lantern_01',
  'wooden_stool_01',
] as const;

/** Load and cache a Poly Haven GLTF model prototype */
function loadModelPrototype(id: string): Promise<THREE.Group> {
  if (!modelCache.has(id)) {
    const promise = new Promise<THREE.Group>((resolve, reject) => {
      gltfLoader.load(
        `${BASE}/models/${id}/${id}.gltf`,
        (gltf) => {
          const root = gltf.scene;
          root.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = false;
              obj.receiveShadow = true;
              if (obj.material instanceof THREE.MeshStandardMaterial) {
                obj.material.envMapIntensity = 0.85;
              }
            }
          });
          resolvedModels.set(id, root);
          resolve(root);
        },
        undefined,
        (err) => {
          console.warn(`Failed to load GLTF ${id}:`, err);
          reject(err);
        }
      );
    });
    modelCache.set(id, promise);
  }
  return modelCache.get(id)!;
}

export interface PlaceModelOptions {
  /** Target height in world units (preserves aspect ratio) */
  targetHeight?: number;
  /** Target max horizontal span (width/depth) in world units */
  targetSpan?: number;
  /** World position of the bottom-center of the model */
  pos?: [number, number, number];
  /** Rotation in radians around Y axis */
  rotY?: number;
  /** Optional parent group to attach the loaded model to immediately */
  parent?: THREE.Object3D;
}

function mountClone(proto: THREE.Group, wrapper: THREE.Group, opts: PlaceModelOptions): void {
  const clone = proto.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let scale = 1;
  if (opts.targetHeight && size.y > 0.0001) {
    scale = opts.targetHeight / size.y;
  } else if (opts.targetSpan) {
    const horiz = Math.max(size.x, size.z);
    if (horiz > 0.0001) scale = opts.targetSpan / horiz;
  }

  clone.scale.setScalar(scale);
  clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  wrapper.add(clone);
}

/**
 * Clones a real CC0 Poly Haven 3D model, normalizes its scale so its largest
 * requested dimension matches, and sits its bounding-box bottom flush at pos.y.
 * If already preloaded in `resolvedModels`, mounts synchronously with zero pop-in.
 */
export function attachModel(id: string, opts: PlaceModelOptions = {}): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = `model_${id}`;
  if (opts.pos) wrapper.position.set(...opts.pos);
  if (opts.rotY) wrapper.rotation.y = opts.rotY;
  if (opts.parent) opts.parent.add(wrapper);

  const cached = resolvedModels.get(id);
  if (cached) {
    mountClone(cached, wrapper, opts);
    return wrapper;
  }

  loadModelPrototype(id)
    .then((proto) => mountClone(proto, wrapper, opts))
    .catch(() => {
      // Errors already logged in loadModelPrototype
    });

  return wrapper;
}

/** Preload all GLTF models and night HDRI in parallel batches before rendering the street */
export async function preloadAllAssets(
  pmrem: THREE.PMREMGenerator,
  onProgress?: (loaded: number, total: number, label: string) => void
): Promise<void> {
  const total = PRELOAD_MODEL_IDS.length + 1;
  let loaded = 0;

  const tick = (label: string) => {
    loaded++;
    onProgress?.(loaded, total, label);
  };

  // Start night HDRI immediately
  const hdriPromise = loadHDRI('night', pmrem)
    .catch(() => undefined)
    .finally(() => tick('night sky'));

  // Batch GLTFs in groups of 6 for fast parallel loading without saturating browser sockets
  for (let i = 0; i < PRELOAD_MODEL_IDS.length; i += 6) {
    const batch = PRELOAD_MODEL_IDS.slice(i, i + 6);
    await Promise.all(
      batch.map((id) =>
        loadModelPrototype(id)
          .catch(() => undefined)
          .finally(() => tick(id.replace(/_/g, ' ')))
      )
    );
  }

  await hdriPromise;
}

/** Load the default night HDRI environment map and convert via PMREMGenerator */
export function loadHDRI(
  _name: TimeOfDay | 'night',
  pmrem: THREE.PMREMGenerator
): Promise<THREE.Texture> {
  const key = 'night';
  if (!hdriCache.has(key)) {
    const promise = new Promise<THREE.Texture>((resolve, reject) => {
      rgbeLoader.load(
        `${BASE}/hdris/night.hdr`,
        (hdr) => {
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          const envRT = pmrem.fromEquirectangular(hdr);
          hdr.dispose();
          resolve(envRT.texture);
        },
        undefined,
        reject
      );
    });
    hdriCache.set(key, promise);
  }
  return hdriCache.get(key)!;
}

const rawTextureCache = new Map<string, THREE.Texture>();
const repeatTextureCache = new Map<string, THREE.Texture>();

function getCachedTexture(
  id: string,
  channel: 'Diffuse' | 'nor_gl' | 'Rough',
  rx: number,
  ry: number,
  srgb: boolean
): THREE.Texture {
  const repeatKey = `${id}:${channel}:${rx}:${ry}`;
  const existingRepeat = repeatTextureCache.get(repeatKey);
  if (existingRepeat) return existingRepeat;

  const rawKey = `${id}:${channel}`;
  let base = rawTextureCache.get(rawKey);
  if (!base) {
    base = texLoader.load(`${BASE}/textures/${id}/${channel}.jpg`);
    base.wrapS = THREE.RepeatWrapping;
    base.wrapT = THREE.RepeatWrapping;
    base.anisotropy = 4;
    if (srgb) base.colorSpace = THREE.SRGBColorSpace;
    rawTextureCache.set(rawKey, base);
  }

  const tex = base.repeat.x === rx && base.repeat.y === ry ? base : base.clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  repeatTextureCache.set(repeatKey, tex);
  return tex;
}

/** Create a photorealistic PBR material from a downloaded Poly Haven texture folder (texture-cached) */
export function createPolyHavenPBR(
  id:
    | 'wood_floor_deck'
    | 'herringbone_parquet'
    | 'red_brick_03'
    | 'concrete_floor_worn_001'
    | 'clay_plaster'
    | 'asphalt'
    | 'roof_tiles'
    | 'sidewalk',
  options: {
    repeatX?: number;
    repeatY?: number;
    colorTint?: string;
    normalScale?: number;
    roughness?: number;
  } = {}
): THREE.MeshStandardMaterial {
  const rx = options.repeatX ?? 2;
  const ry = options.repeatY ?? 2;

  const map = getCachedTexture(id, 'Diffuse', rx, ry, true);
  const normalMap = getCachedTexture(id, 'nor_gl', rx, ry, false);
  const roughnessMap = getCachedTexture(id, 'Rough', rx, ry, false);

  return new THREE.MeshStandardMaterial({
    color: options.colorTint ? new THREE.Color(options.colorTint) : new THREE.Color('#ffffff'),
    map,
    normalMap,
    normalScale: new THREE.Vector2(options.normalScale ?? 1.0, options.normalScale ?? 1.0),
    roughnessMap,
    roughness: options.roughness ?? 1.0,
    metalness: 0.02,
  });
}
