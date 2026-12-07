"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import {
  createOrganicTextures,
  disposeOrganicTextures,
} from "@/scene/geometry/coffeeAnatomy";
import { useStageStore } from "@/store/stageStore";

const CRYSTAL_COUNT = 22;
const COLD_MIST_COUNT = 20;
const VAPOR_WISP_COUNT = 24;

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
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.1);
    float waveA = sin(vUv.y * 14.0 - uTime * 2.1 + vUv.x * 6.2831);
    float waveB = sin(vUv.y * 22.0 - uTime * 3.0 - vUv.x * 12.5663);
    float shimmer = 0.5 + 0.5 * (waveA * 0.65 + waveB * 0.35);
    float verticalMask = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
    vec3 col = mix(uWarmLow, uWarmHigh, shimmer);
    float alpha = uIntensity * verticalMask * (0.1 + fresnel * 0.36) * (0.65 + 0.35 * shimmer);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function ThermalFieldModule() {
  const coldGroupRef = useRef<THREE.Group>(null);
  const coldRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coldRingOuterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const crystalsRef = useRef<THREE.InstancedMesh>(null);
  const crystalMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const coldMistRef = useRef<THREE.InstancedMesh>(null);
  const coldMistMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const warmGroupRef = useRef<THREE.Group>(null);
  const warmRingInnerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const warmRingOuterMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Raised African Drying Bed + Solar Beams + Rising Moisture Vapor Wisps (Stages 4-5)
  const dryingBedGroupRef = useRef<THREE.Group>(null);
  const dryingFrameMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const dryingTimberMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#785733",
        roughness: 0.86,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );
  const dryingMeshMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sunBeamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const vaporWispsRef = useRef<THREE.InstancedMesh>(null);
  const vaporWispMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const textures = useMemo(() => createOrganicTextures(), []);
  useEffect(() => {
    return () => {
      dryingTimberMat.dispose();
      disposeOrganicTextures(textures);
    };
  }, [dryingTimberMat, textures]);

  const shimmerUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uWarmLow: { value: new THREE.Color("#d98448") },
      uWarmHigh: { value: new THREE.Color("#f4c884") },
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
    const isProcess = scene === "process";
    const thermal = isProcess ? activeStage.visual.thermalState : "ambient";

    const isCryo = thermal === "cryo-ice";
    const isShockCold = thermal === "thermal-shock-cold";
    const isWarm = thermal === "warm-ferment";
    const isOpenAirDrying =
      isProcess &&
      activeStage.visual.vesselType === "open-air" &&
      activeStage.index >= 4;

    // 1. Multi-tier crystalline frost halo (Cryo-Maceration & Thermal Shock Cold)
    if (
      coldGroupRef.current &&
      coldRingMatRef.current &&
      coldRingOuterMatRef.current &&
      crystalMatRef.current &&
      crystalsRef.current
    ) {
      targetColdColor.set(isShockCold ? "#8ecae6" : "#c6e9fb");
      easing.dampC(coldRingMatRef.current.color, targetColdColor, 0.2, dt);
      easing.dampC(coldRingOuterMatRef.current.color, targetColdColor, 0.2, dt);
      easing.dampC(crystalMatRef.current.color, targetColdColor, 0.2, dt);

      const targetColdOpacity = isShockCold ? 0.74 : isCryo ? 0.64 : 0;
      easing.damp(coldRingMatRef.current, "opacity", targetColdOpacity * 0.72, 0.18, dt);
      easing.damp(coldRingOuterMatRef.current, "opacity", targetColdOpacity * 0.45, 0.18, dt);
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
          const tier = i % 2 === 0 ? 1 : -1;
          const theta = (i / CRYSTAL_COUNT) * Math.PI * 2 + orbitAngle * tier;
          const radius = tier === 1 ? 1.66 : 1.48;
          const yOffset = tier === 1 ? 0.22 : -0.24;
          const bob = reducedMotion ? 0 : Math.sin(t * 1.6 + i) * 0.07;
          dummy.position.set(
            Math.cos(theta) * radius,
            yOffset + bob,
            Math.sin(theta) * radius,
          );
          dummy.rotation.set(
            i * 0.5 + (reducedMotion ? 0 : t * 0.45),
            theta,
            i * 0.3,
          );
          const s = i % 3 === 0 ? 1.1 : 0.74;
          dummy.scale.set(s * 0.8, s * 1.35, s * 0.8);
          dummy.updateMatrix();
          crystalsRef.current.setMatrixAt(i, dummy.matrix);
        }
        crystalsRef.current.instanceMatrix.needsUpdate = true;

        // Sinking dense cold-air mist droplets (cryogenic convection)
        if (coldMistRef.current && coldMistMatRef.current) {
          easing.damp(coldMistMatRef.current, "opacity", targetColdOpacity * 0.42, 0.18, dt);
          for (let i = 0; i < COLD_MIST_COUNT; i += 1) {
            const p = ((i / COLD_MIST_COUNT) + (reducedMotion ? 0 : t * 0.24)) % 1;
            const theta = i * 2.1 + (reducedMotion ? 0 : t * 0.12);
            const r = 1.25 + ((i * 29) % 100) * 0.004;
            const y = 0.9 - p * 1.95; // sinks downward physically
            const s = (0.028 + ((i * 13) % 100) * 0.0004) * Math.sin(p * Math.PI);
            dummy.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(Math.max(0.001, s));
            dummy.updateMatrix();
            coldMistRef.current.setMatrixAt(i, dummy.matrix);
          }
          coldMistRef.current.instanceMatrix.needsUpdate = true;
        }
      }
    }

    // 2. Warm thermal shimmer field (Warm Fermentation / Thermal Shock Warm)
    shimmerUniforms.uTime.value = reducedMotion ? 0 : t;
    easing.damp(shimmerUniforms.uIntensity, "value", isWarm ? 1 : 0, 0.18, dt);

    if (
      warmGroupRef.current &&
      warmRingInnerMatRef.current &&
      warmRingOuterMatRef.current
    ) {
      const targetWarmOpacity = isWarm ? 0.52 : 0;
      easing.damp(warmRingInnerMatRef.current, "opacity", targetWarmOpacity, 0.18, dt);
      easing.damp(
        warmRingOuterMatRef.current,
        "opacity",
        targetWarmOpacity * 0.68,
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

    // 3. Raised Bamboo/Mesh Drying Bed, Solar Rays & Rising Moisture Evaporation Wisps (Stages 4-5)
    if (
      dryingBedGroupRef.current &&
      dryingFrameMatRef.current &&
      dryingMeshMatRef.current
    ) {
      easing.damp(dryingFrameMatRef.current, "opacity", isOpenAirDrying ? 0.86 : 0, 0.18, dt);
      easing.damp(dryingTimberMat, "opacity", isOpenAirDrying ? 0.78 : 0, 0.18, dt);
      easing.damp(dryingMeshMatRef.current, "opacity", isOpenAirDrying ? 0.68 : 0, 0.18, dt);
      const bedVisible = dryingFrameMatRef.current.opacity > 0.015;
      dryingBedGroupRef.current.visible = bedVisible;

      const isActiveSolarDry = isOpenAirDrying && activeStage.index === 4;
      if (sunBeamMatRef.current) {
        const beamPulse = reducedMotion ? 1 : 0.88 + Math.sin(t * 0.9) * 0.12;
        easing.damp(
          sunBeamMatRef.current,
          "opacity",
          isActiveSolarDry ? 0.11 * beamPulse : isOpenAirDrying ? 0.04 : 0,
          0.22,
          dt,
        );
      }

      if (vaporWispsRef.current && vaporWispMatRef.current) {
        const evaporationStrength = isActiveSolarDry
          ? THREE.MathUtils.clamp((interp.moisturePct - 10) / 38, 0.2, 0.55)
          : 0;
        easing.damp(vaporWispMatRef.current, "opacity", evaporationStrength, 0.2, dt);
        const showVapor = vaporWispMatRef.current.opacity > 0.015;
        vaporWispsRef.current.visible = showVapor;
        if (showVapor) {
          for (let i = 0; i < VAPOR_WISP_COUNT; i += 1) {
            const p = ((i / VAPOR_WISP_COUNT) + (reducedMotion ? 0 : t * 0.26)) % 1;
            const angle = i * 2.3999 + (reducedMotion ? 0 : t * 0.18);
            const r = 0.22 + ((i * 37) % 100) * 0.0082;
            const sway = reducedMotion ? 0 : Math.sin(t * 1.9 + i) * 0.06;
            const y = 0.25 + p * 2.15;
            const envelope = Math.sin(p * Math.PI);
            dummy.position.set(
              Math.cos(angle) * r + sway,
              y,
              Math.sin(angle) * r,
            );
            dummy.rotation.set(0, angle, sway * 1.8);
            dummy.scale.set(
              0.014 * envelope,
              (0.16 + p * 0.14) * envelope,
              0.014 * envelope,
            );
            dummy.updateMatrix();
            vaporWispsRef.current.setMatrixAt(i, dummy.matrix);
          }
          vaporWispsRef.current.instanceMatrix.needsUpdate = true;
        }
      }
    }
  });

  return (
    <group>
      {/* Dual-Tier Crystalline Cool Halo (Cryo-Maceration & Thermal Shock Cold) */}
      <group ref={coldGroupRef} rotation={[0.16, 0, -0.1]} visible={false}>
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.66, 0.022, 6, 40]} />
          <meshStandardMaterial
            ref={coldRingMatRef}
            color="#bfe4f7"
            roughness={0.2}
            metalness={0.2}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, -0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.48, 0.016, 6, 40]} />
          <meshStandardMaterial
            ref={coldRingOuterMatRef}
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
          <meshPhysicalMaterial
            ref={crystalMatRef}
            color="#bfe4f7"
            roughness={0.12}
            metalness={0.2}
            clearcoat={0.9}
            flatShading
            transparent
            opacity={0}
            depthWrite={false}
          />
        </instancedMesh>
        {/* Sinking Dense Cold-Air Condensation Mist */}
        <instancedMesh
          ref={coldMistRef}
          args={[undefined, undefined, COLD_MIST_COUNT]}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial
            ref={coldMistMatRef}
            color="#dff3fc"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </instancedMesh>
      </group>

      {/* Warm Thermal Shimmer Field (Warm Fermentation) */}
      <group ref={warmGroupRef} visible={false}>
        <mesh>
          <cylinderGeometry args={[1.58, 1.66, 1.85, 36, 1, true]} />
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
            roughness={0.38}
            metalness={0.12}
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
            roughness={0.38}
            metalness={0.12}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Raised African Solar Drying Bed (Natural, Honey & Parchment Drying Stages 4-5) */}
      <group ref={dryingBedGroupRef} position={[0, -1.16, 0]} visible={false}>
        {/* Bamboo / Timber Rim Frame */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.5, 0.048, 12, 48]} />
          <meshStandardMaterial
            ref={dryingFrameMatRef}
            color="#8e6a41"
            bumpMap={textures.woodBump}
            bumpScale={0.02}
            roughness={0.82}
            metalness={0.04}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
        {/* Woven Shade-Mesh Drying Screen */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.47, 40]} />
          <meshStandardMaterial
            ref={dryingMeshMatRef}
            color="#c4a678"
            bumpMap={textures.wovenMeshBump}
            bumpScale={0.032}
            roughness={0.88}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Cross-Support Timber Slats Underneath the Mesh */}
        {[0, Math.PI / 2].map((rotY) => (
          <mesh
            key={rotY}
            position={[0, -0.045, 0]}
            rotation={[0, rotY, 0]}
            material={dryingTimberMat}
          >
            <boxGeometry args={[2.86, 0.04, 0.06]} />
          </mesh>
        ))}
        {/* 4 Angled Timber Table Legs */}
        {[0, 1, 2, 3].map((idx) => {
          const theta = (idx / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <mesh
              key={`leg-${idx}`}
              position={[Math.cos(theta) * 1.24, -0.44, Math.sin(theta) * 1.24]}
              material={dryingTimberMat}
            >
              <cylinderGeometry args={[0.036, 0.028, 0.84, 8]} />
            </mesh>
          );
        })}
        {/* Soft Angled Golden Volumetric Sunbeam Shaft */}
        <mesh position={[0.35, 1.85, 0.18]} rotation={[0.08, 0, -0.22]}>
          <cylinderGeometry args={[0.68, 1.48, 3.3, 24, 1, true]} />
          <meshBasicMaterial
            ref={sunBeamMatRef}
            color="#f6d896"
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Rising Moisture Evaporation Wisps */}
        <instancedMesh
          ref={vaporWispsRef}
          args={[undefined, undefined, VAPOR_WISP_COUNT]}
          visible={false}
        >
          <cylinderGeometry args={[0.4, 1.0, 1, 6]} />
          <meshBasicMaterial
            ref={vaporWispMatRef}
            color="#f8f2e4"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </instancedMesh>
      </group>
    </group>
  );
}
