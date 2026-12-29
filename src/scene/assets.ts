import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type { TimeOfDay } from '../types';

const gltfLoader = new GLTFLoader();
const rgbeLoader = new RGBELoader();
const texLoader = new THREE.TextureLoader();

const modelCache = new Map<string, Promise<THREE.Group>>();
const hdriCache = new Map<string, Promise<THREE.Texture>>();

const BASE = './assets';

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
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material instanceof THREE.MeshStandardMaterial) {
                obj.material.envMapIntensity = 0.85;
              }
            }
          });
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

/**
 * Clones a real CC0 Poly Haven 3D model, normalizes its scale so its largest
 * requested dimension matches, and sits its bounding-box bottom flush at pos.y.
 * Attaches seamlessly into `parent` once loaded (works great with placeholder-free rooms).
 */
export function attachModel(id: string, opts: PlaceModelOptions = {}): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = `model_${id}`;
  if (opts.pos) wrapper.position.set(...opts.pos);
  if (opts.rotY) wrapper.rotation.y = opts.rotY;
  if (opts.parent) opts.parent.add(wrapper);

  loadModelPrototype(id)
    .then((proto) => {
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
      // Re-center X/Z and place bottom flush at y=0 in wrapper space
      clone.position.set(
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale
      );
      wrapper.add(clone);
    })
    .catch(() => {
      // Errors already logged in loadModelPrototype
    });

  return wrapper;
}

/** Load a real HDRI environment map and convert via PMREMGenerator */
export function loadHDRI(
  name: TimeOfDay | 'street' | 'forest' | 'mountain' | 'lake',
  pmrem: THREE.PMREMGenerator
): Promise<THREE.Texture> {
  if (!hdriCache.has(name)) {
    const promise = new Promise<THREE.Texture>((resolve, reject) => {
      rgbeLoader.load(
        `${BASE}/hdris/${name}.hdr`,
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
    hdriCache.set(name, promise);
  }
  return hdriCache.get(name)!;
}

/** Create a photorealistic PBR material from a downloaded Poly Haven texture folder */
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

  const configure = (url: string, srgb: boolean) => {
    const t = texLoader.load(url);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const map = configure(`${BASE}/textures/${id}/Diffuse.jpg`, true);
  const normalMap = configure(`${BASE}/textures/${id}/nor_gl.jpg`, false);
  const roughnessMap = configure(`${BASE}/textures/${id}/Rough.jpg`, false);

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
