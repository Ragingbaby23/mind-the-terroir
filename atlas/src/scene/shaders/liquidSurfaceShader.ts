import * as THREE from "three";

export function createLiquidSurfaceUniforms() {
  return {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uAgitation: { value: 0.45 },
    uColor: { value: new THREE.Color("#9cc8d4") },
    uHighlight: { value: new THREE.Color("#f7fbff") },
  };
}

export const liquidSurfaceVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uAgitation;
  varying vec2 vUv;
  varying float vRipple;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec2 centered = (uv - 0.5) * 2.0;
    float r = length(centered);
    float ringA = sin(r * 16.0 - uTime * (1.8 + uAgitation * 1.4));
    float ringB = cos(centered.x * 9.0 + centered.y * 8.0 - uTime * 1.45);
    float edgeDamp = 1.0 - smoothstep(0.75, 1.0, r);
    float ripple = (ringA * 0.65 + ringB * 0.35) * edgeDamp;
    vRipple = ripple;

    vec3 pos = position;
    pos.z += ripple * (0.018 + uAgitation * 0.022);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    vNormal = normalize(normalMatrix * normalize(vec3(-centered.x * ripple * 0.35, -centered.y * ripple * 0.35, 1.0)));
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const liquidSurfaceFragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform vec3 uHighlight;
  varying vec2 vUv;
  varying float vRipple;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r > 1.0) discard;

    float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.4);
    float caustic = smoothstep(0.25, 0.9, vRipple * 0.5 + 0.5);
    float rimMeniscus = smoothstep(0.84, 1.0, r);

    vec3 col = mix(uColor, uHighlight, clamp(fresnel * 0.45 + caustic * 0.28 + rimMeniscus * 0.35, 0.0, 1.0));
    float alpha = clamp(uOpacity * (0.72 + caustic * 0.28 + rimMeniscus * 0.4), 0.0, 0.85);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;
