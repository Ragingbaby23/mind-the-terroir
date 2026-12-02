"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import { useStageStore } from "@/store/stageStore";

const CRYSTAL_COUNT = 12;

const thermalShimmerVertexShader = /* glsl */ `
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

const thermalShimmerFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uWarmLow;
  uniform vec3 uWarmHigh;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.2);
    float waveA = sin(vUv.y * 14.0 - uTime * 2.1 + vUv.x * 6.2831);
    float waveB = sin(vUv.y * 22.0 - uTime * 3.0 - vUv.x * 12.5663);
    float shimmer = 0.5 + 0.5 * (waveA * 0.65 + waveB * 0.35);
    float verticalMask = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
    vec3 col = mix(uWarmLow, uWarmHigh, shimmer);
    float alpha = uIntensity * verticalMask * (0.08 + fresnel * 0.34) * (0.65 + 0.35 * shimmer);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function ThermalFieldModule() {
  const coldGroupRef = useRef<THREE.Group>(null);
  const coldRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const crystalsRef = useRef<THREE.InstancedMesh>(null);
  const crystalMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const warmGroupRef = useRef<THREE.Group>(null);
  const warmRingInnerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const warmRingOuterMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const shimmerUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uWarmLow: { value: new THREE.Color("#d98448") },
      uWarmHigh: { value: new THREE.Color("#f0be7a") },
    }),
    [],
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const targetColdColor = useMemo(() => new THREE.Color("#bfe4f7"), []);

  useFrame((state, delta) => {
    const { scene, processId, stageProgress, reducedMotion } =
      useStageStore.getState();
    const process = getProcessById(processId) ?? PROCESSES[0];
    const interp = interpolateProcessStage(process, stageProgress);
    const activeStage = interp.localT >= 0.5 ? interp.toStage : interp.fromStage;

    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const thermal = scene === "process" ? activeStage.visual.thermalState : "ambient";

    const isCryo = thermal === "cryo-ice";
    const isShockCold = thermal === "thermal-shock-cold";
    const isWarm = thermal === "warm-ferment";

    // Cool crystalline ring (cryo-ice & thermal-shock-cold)
    if (
      coldGroupRef.current &&
      coldRingMatRef.current &&
      crystalMatRef.current &&
      crystalsRef.current
    ) {
      targetColdColor.set(isShockCold ? "#8ecae6" : "#bfe4f7");
      easing.dampC(coldRingMatRef.current.color, targetColdColor, 0.2, dt);
      easing.dampC(crystalMatRef.current.color, targetColdColor, 0.2, dt);

      const targetColdOpacity = isShockCold ? 0.68 : isCryo ? 0.58 : 0;
      easing.damp(coldRingMatRef.current, "opacity", targetColdOpacity * 0.72, 0.18, dt);
      easing.damp(crystalMatRef.current, "opacity", targetColdOpacity, 0.18, dt);

      const coldPulse =
        isShockCold && !reducedMotion ? 0.96 + Math.sin(t * 2.8) * 0.04 : 1.0;
      easing.damp(coldGroupRef.current.scale, "x", coldPulse, 0.18, dt);
      easing.damp(coldGroupRef.current.scale, "y", coldPulse, 0.18, dt);
      easing.damp(coldGroupRef.current.scale, "z", coldPulse, 0.18, dt);

      const showCold = crystalMatRef.current.opacity > 0.01;
      coldGroupRef.current.visible = showCold;

      if (showCold) {
        const orbitAngle = reducedMotion ? 0 : t * (isShockCold ? 0.34 : 0.18);
        for (let i = 0; i < CRYSTAL_COUNT; i += 1) {
          const theta = (i / CRYSTAL_COUNT) * Math.PI * 2 + orbitAngle;
          const bob = reducedMotion ? 0 : Math.sin(t * 1.6 + i) * 0.06;
          dummy.position.set(
            Math.cos(theta) * 1.66,
            bob,
            Math.sin(theta) * 1.66,
          );
          dummy.rotation.set(
            i * 0.5 + (reducedMotion ? 0 : t * 0.4),
            theta,
            i * 0.3,
          );
          const s = i % 2 === 0 ? 1.0 : 0.72;
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          crystalsRef.current.setMatrixAt(i, dummy.matrix);
        }
        crystalsRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // Warm thermal shimmer field (warm-ferment)
    shimmerUniforms.uTime.value = reducedMotion ? 0 : t;
    easing.damp(shimmerUniforms.uIntensity, "value", isWarm ? 1 : 0, 0.18, dt);

    if (
      warmGroupRef.current &&
      warmRingInnerMatRef.current &&
      warmRingOuterMatRef.current
    ) {
      const targetWarmOpacity = isWarm ? 0.48 : 0;
      easing.damp(warmRingInnerMatRef.current, "opacity", targetWarmOpacity, 0.18, dt);
      easing.damp(
        warmRingOuterMatRef.current,
        "opacity",
        targetWarmOpacity * 0.65,
        0.18,
        dt,
      );

      const shimmerScale =
        isWarm && !reducedMotion ? 1.0 + Math.sin(t * 1.9) * 0.025 : 1.0;
      easing.damp(warmGroupRef.current.scale, "x", shimmerScale, 0.2, dt);
      easing.damp(warmGroupRef.current.scale, "z", shimmerScale, 0.2, dt);

      warmGroupRef.current.visible =
        shimmerUniforms.uIntensity.value > 0.01 ||
        warmRingInnerMatRef.current.opacity > 0.01;
    }
  });

  return (
    <group>
      {/* Crystalline Cool Ring (Cryo-Maceration & Thermal Shock Cold) */}
      <group ref={coldGroupRef} rotation={[0.18, 0, -0.1]} visible={false}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.66, 0.024, 6, 36]} />
          <meshStandardMaterial
            ref={coldRingMatRef}
            color="#bfe4f7"
            roughness={0.22}
            metalness={0.18}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
        <instancedMesh
          ref={crystalsRef}
          args={[undefined, undefined, CRYSTAL_COUNT]}
        >
          <octahedronGeometry args={[0.068, 0]} />
          <meshStandardMaterial
            ref={crystalMatRef}
            color="#bfe4f7"
            roughness={0.15}
            metalness={0.25}
            flatShading
            transparent
            opacity={0}
            depthWrite={false}
          />
        </instancedMesh>
      </group>

      {/* Warm Thermal Shimmer Field (Warm Fermentation) */}
      <group ref={warmGroupRef} visible={false}>
        <mesh>
          <cylinderGeometry args={[1.58, 1.66, 1.85, 32, 1, true]} />
          <shaderMaterial
            uniforms={shimmerUniforms}
            vertexShader={thermalShimmerVertexShader}
            fragmentShader={thermalShimmerFragmentShader}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.62, 0.018, 10, 48]} />
          <meshStandardMaterial
            ref={warmRingInnerMatRef}
            color="#e39a56"
            roughness={0.4}
            metalness={0.1}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.72, 0.014, 10, 48]} />
          <meshStandardMaterial
            ref={warmRingOuterMatRef}
            color="#f0be7a"
            roughness={0.4}
            metalness={0.1}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
