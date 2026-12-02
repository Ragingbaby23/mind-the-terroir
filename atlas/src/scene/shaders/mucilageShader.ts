import * as THREE from "three";

export function createMucilageUniforms() {
  return {
    uTime: { value: 0 },
    uCoverage: { value: 1.0 },
    uColor: { value: new THREE.Color("#e8b86d") },
    uHighlight: { value: new THREE.Color("#fff5e0") },
  };
}

export const mucilageVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uCoverage;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vNoise;

  void main() {
    vec3 pos = position;
    float wave = sin(pos.y * 5.0 + uTime * 1.4) * cos(pos.x * 4.5 - uTime * 1.1);
    vNoise = wave * 0.5 + 0.5;
    pos += normal * (wave * 0.025 * uCoverage);
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewPosition = -mvPosition.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const mucilageFragmentShader = /* glsl */ `
  uniform float uCoverage;
  uniform vec3 uColor;
  uniform vec3 uHighlight;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vNoise;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4);
    vec3 col = mix(uColor, uHighlight, fresnel * 0.72 + vNoise * 0.12);
    float alpha = clamp(uCoverage * (0.28 + fresnel * 0.55), 0.0, 0.85);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;
