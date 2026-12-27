import * as THREE from 'three';

/**
 * Volumetric-inspired cozy YouTube-fireplace flame shader.
 * Layered FBM turbulence with realistic blue base, molten white-gold core,
 * rich amber tongues, and flickering crimson tips.
 */
export function createFlameMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uSeed;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uTime * 2.4 + uSeed;
        float lick = sin(t * 2.8 + uv.y * 5.2) * 0.075 * uv.y;
        float curl = cos(t * 4.3 + uv.y * 7.6 + uv.x * 3.0) * 0.042 * uv.y;
        pos.x += (lick + curl) * uIntensity;
        pos.z += sin(t * 3.1 + uv.y * 4.4) * 0.03 * uv.y * uIntensity;
        pos.y *= (0.86 + 0.24 * sin(t * 3.7 + uv.x * 2.5)) * max(0.18, uIntensity);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uSeed;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.06;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float t = uTime + uSeed;

        vec2 q = vec2(uv.x * 3.6, uv.y * 2.9 - t * 2.25);
        float n1 = fbm(q);
        float n2 = fbm(q * 1.9 + vec2(4.2, -t * 1.4));
        float turb = n1 * 0.65 + n2 * 0.35;

        float dx = abs(uv.x - 0.5) * 2.0;
        float taper = pow(max(1.0 - uv.y, 0.0), 0.72);
        float shape = taper * 1.28 - dx * (0.72 + uv.y * 0.95);
        float flame = shape + (turb - 0.36) * 0.85;

        float baseMask = smoothstep(0.0, 0.12, uv.y);
        float alpha = smoothstep(0.14, 0.42, flame) * baseMask * uIntensity;
        if (alpha < 0.015) discard;

        // Realistic blackbody flame ramp: crimson tip -> amber -> molten gold -> white-hot core
        vec3 crimson = vec3(0.95, 0.16, 0.03);
        vec3 amber = vec3(1.0, 0.44, 0.06);
        vec3 gold = vec3(1.0, 0.78, 0.25);
        vec3 hotCore = vec3(1.0, 0.97, 0.82);
        vec3 blueBase = vec3(0.28, 0.56, 1.0);

        vec3 col = mix(crimson, amber, smoothstep(0.16, 0.42, flame));
        col = mix(col, gold, smoothstep(0.42, 0.68, flame));
        col = mix(col, hotCore, smoothstep(0.68, 0.95, flame));

        // Subtle blue combustion near very bottom center
        float blueZone = (1.0 - smoothstep(0.0, 0.26, uv.y)) * (1.0 - smoothstep(0.0, 0.45, dx));
        col = mix(col, blueBase, blueZone * 0.38);

        gl_FragColor = vec4(col * (1.28 + 0.42 * turb), alpha * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/** Pulsing red-orange glowing charcoal / ash bed shader beneath the fireplace logs */
export function createEmberBedMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float dist = length(vUv - 0.5) * 2.0;
        float n = noise(vUv * 12.0 + vec2(0.0, uTime * 0.25)) * 0.6 +
                  noise(vUv * 24.0 - uTime * 0.35) * 0.4;
        float pulse = 0.72 + 0.28 * sin(uTime * 3.8 + n * 5.0);
        float glow = smoothstep(0.32, 0.92, n * (1.15 - dist * 0.7)) * pulse * uIntensity;

        vec3 ash = vec3(0.09, 0.07, 0.07);
        vec3 red = vec3(1.15, 0.22, 0.02);
        vec3 orange = vec3(1.55, 0.68, 0.14);

        vec3 col = mix(ash, red, smoothstep(0.05, 0.5, glow));
        col = mix(col, orange, smoothstep(0.5, 0.92, glow));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** Realistic animated thermal water / koi pond / fountain shader with ripples & caustics */
export function createWaterMaterial(deepHex = '#1d5c63', shallowHex = '#59a8a8'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(deepHex) },
      uShallow: { value: new THREE.Color(shallowHex) },
      uSkyTint: { value: new THREE.Color('#c8e4ff') },
      uOpacity: { value: 0.88 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 5.2 + uTime * 2.1) * cos(pos.y * 4.4 + uTime * 1.7) * 0.016;
        float w2 = sin((pos.x + pos.y) * 8.0 - uTime * 2.8) * 0.008;
        pos.z += w1 + w2;
        vNormal = normalize(vec3(cos(pos.x * 5.2 + uTime * 2.1) * 0.14, sin(pos.y * 4.4 + uTime * 1.7) * 0.14, 1.0));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSkyTint;
      uniform float uOpacity;

      void main() {
        vec2 p = vUv * 6.0;
        float c1 = sin(p.x * 2.2 + uTime * 1.4 + sin(p.y * 2.0 - uTime));
        float c2 = cos(p.y * 2.6 - uTime * 1.2 + cos(p.x * 2.1 + uTime));
        float caustics = pow(max(0.0, (c1 + c2) * 0.5 + 0.3), 3.0);

        float edge = length(vUv - 0.5) * 2.0;
        vec3 base = mix(uDeep, uShallow, smoothstep(0.25, 0.95, edge));
        base += vec3(0.55, 0.82, 0.85) * caustics * 0.24;

        float spec = pow(max(dot(normalize(vNormal), normalize(vec3(0.4, 0.5, 1.0))), 0.0), 18.0);
        vec3 col = mix(base, uSkyTint, 0.24 + spec * 0.52);

        // Subtle ripple rings
        float ring = sin(edge * 22.0 - uTime * 3.0) * 0.5 + 0.5;
        col += vec3(0.9, 0.97, 1.0) * smoothstep(0.9, 1.0, ring) * 0.1 * (1.0 - edge * 0.5);

        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/** Soft curling steam / mist / incense plume shader */
export function createSteamMaterial(tintHex = '#eef4ff'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.42 },
      uColor: { value: new THREE.Color(tintHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.x += sin(uTime * 1.8 + uv.y * 5.2) * 0.11 * uv.y;
        pos.z += cos(uTime * 1.4 + uv.y * 4.2) * 0.06 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      void main() {
        float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float wisp = 0.5 + 0.5 * sin(vUv.y * 9.0 - uTime * 2.2 + vUv.x * 3.8);
        float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float alpha = pow(max(edge, 0.0), 1.85) * fade * (0.48 + 0.52 * wisp) * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** Sky gradient shader used inside the exterior window/backdrop */
export function createSkyGradientMaterial(topHex: string, bottomHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uBottom: { value: new THREE.Color(bottomHex) },
      uTime: { value: 0 },
      uStars: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform float uTime;
      uniform float uStars;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }

      void main() {
        vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
        if (uStars > 0.05) {
          vec2 cell = floor(vUv * vec2(32.0, 18.0));
          float r = hash(cell);
          if (r > 0.965 && vUv.y > 0.32) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 3.0 + r * 60.0);
            col += vec3(0.95, 0.92, 0.85) * uStars * twinkle * 0.9;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}
