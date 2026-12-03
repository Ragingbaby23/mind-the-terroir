import * as THREE from "three";

export function createMucilageUniforms() {
  return {
    uTime: { value: 0 },
    uCoverage: { value: 1.0 },
    uColor: { value: new THREE.Color("#e4aa52") },
    uDeepColor: { value: new THREE.Color("#b86b28") },
    uHighlight: { value: new THREE.Color("#fff7e6") },
  };
}

export const mucilageVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uCoverage;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vNoise;
  varying float vDrip;

  void main() {
    vec3 pos = position;
    float waveA = sin(pos.y * 5.8 + uTime * 1.35) * cos(pos.x * 4.8 - uTime * 1.05);
    float waveB = sin(pos.z * 8.4 - pos.y * 6.2 + uTime * 1.8) * 0.45;
    float drip = sin(pos.x * 9.0 + pos.z * 9.0) * smoothstep(0.6, -0.8, pos.y);
    float combined = waveA * 0.65 + waveB * 0.35;
    vNoise = combined * 0.5 + 0.5;
    vDrip = drip * 0.5 + 0.5;
    pos += normal * ((combined * 0.024 + drip * 0.012) * uCoverage);
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewPosition = -mvPosition.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const mucilageFragmentShader = /* glsl */ `
  uniform float uCoverage;
  uniform vec3 uColor;
  uniform vec3 uDeepColor;
  uniform vec3 uHighlight;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vNoise;
  varying float vDrip;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    vec3 lightDir = normalize(vec3(0.55, 0.72, 0.65));
    vec3 halfVec = normalize(lightDir + viewDir);

    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.3);
    float spec = pow(max(dot(normal, halfVec), 0.0), 34.0);
    float sheen = smoothstep(0.42, 0.88, vNoise) * 0.22;

    vec3 baseCol = mix(uDeepColor, uColor, clamp(vNoise * 0.7 + vDrip * 0.3, 0.0, 1.0));
    vec3 col = mix(baseCol, uHighlight, clamp(fresnel * 0.65 + spec * 0.85 + sheen, 0.0, 1.0));
    float alpha = clamp(uCoverage * (0.3 + fresnel * 0.52 + spec * 0.25), 0.0, 0.88);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;
