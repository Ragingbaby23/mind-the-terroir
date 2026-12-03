import * as THREE from "three";

export function createAtmosphereUniforms() {
  return {
    uRimColor: { value: new THREE.Color("#a8c4cd") },
    uGlowColor: { value: new THREE.Color("#f3e9d6") },
  };
}

export const atmosphereVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPosition.xyz);
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const atmosphereFragmentShader = /* glsl */ `
  uniform vec3 uRimColor;
  uniform vec3 uGlowColor;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 4.2);
    vec3 col = mix(uRimColor, uGlowColor, fresnel * 0.4);
    float alpha = clamp(fresnel * 0.36, 0.0, 0.34);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;
