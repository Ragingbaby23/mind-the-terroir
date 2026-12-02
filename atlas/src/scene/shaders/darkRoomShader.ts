import * as THREE from "three";

export function createDarkRoomUniforms() {
  return {
    uTime: { value: 0 },
    uDarkFactor: { value: 0.0 },
    uAnoxicFactor: { value: 0.0 },
    uBaseColor: { value: new THREE.Color("#1f1d2b") },
    uRimColor: { value: new THREE.Color("#6e9e86") },
  };
}

export const darkRoomVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const darkRoomFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uDarkFactor;
  uniform float uAnoxicFactor;
  uniform vec3 uBaseColor;
  uniform vec3 uRimColor;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
    float pulse = 0.5 + 0.5 * sin(vUv.y * 12.0 - uTime * 1.2);
    vec3 col = mix(uBaseColor, uRimColor, fresnel * (0.45 + 0.35 * uAnoxicFactor) + pulse * 0.08);
    float alpha = clamp(uDarkFactor * (0.14 + fresnel * 0.55), 0.0, 0.72);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;
