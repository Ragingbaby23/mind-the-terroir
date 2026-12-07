import * as THREE from "three";

export function createCloudLayerUniforms() {
  return {
    uTime: { value: 0 },
    uOpacity: { value: 0.16 },
    uColor: { value: new THREE.Color("#faf6ee") },
  };
}

export const cloudLayerVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPosition.xyz);
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const cloudLayerFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.07 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    if (uOpacity < 0.005) discard;
    // Gentle westward equatorial & subtropical trade-wind drift
    vec2 uv = vec2(vUv.x * 6.0 + uTime * 0.012, vUv.y * 3.2);
    float wisp = fbm(uv + vec2(fbm(uv * 0.8 - uTime * 0.006) * 0.55, 0.0));
    // Concentrate delicate cloud filaments near trade-wind & temperate belts, fading poles cleanly
    float latMask = smoothstep(0.08, 0.24, vUv.y) * smoothstep(0.92, 0.76, vUv.y);
    float band = smoothstep(0.56, 0.84, wisp) * latMask;
    float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    // Keep center extra clear so country typography remains crisp, richer wisps toward limbs
    float limbBias = 0.58 + 0.42 * pow(1.0 - ndotv, 1.4);
    float alpha = band * uOpacity * limbBias;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;
