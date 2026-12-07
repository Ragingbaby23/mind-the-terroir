import * as THREE from "three";

export function createAtmosphereUniforms() {
  return {
    uRimColor: { value: new THREE.Color("#9bc0cc") },
    uSunRimColor: { value: new THREE.Color("#f7e7c8") },
    uLightDir: { value: new THREE.Vector3(0.52, 0.65, 0.56).normalize() },
  };
}

export const atmosphereVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPosition.xyz);
    vNormal = normalize(normalMatrix * normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const atmosphereFragmentShader = /* glsl */ `
  uniform vec3 uRimColor;
  uniform vec3 uSunRimColor;
  uniform vec3 uLightDir;
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.8);
    float sunAlign = clamp(dot(normalize(vWorldNormal), normalize(uLightDir)) * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uRimColor, uSunRimColor, pow(sunAlign, 1.6) * 0.65);
    float alpha = clamp(fresnel * (0.28 + sunAlign * 0.2), 0.0, 0.44);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;
