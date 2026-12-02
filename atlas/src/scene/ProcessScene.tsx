"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import { useStageStore } from "@/store/stageStore";
import {
  createMucilageUniforms,
  mucilageFragmentShader,
  mucilageVertexShader,
} from "@/scene/shaders/mucilageShader";
import {
  createDarkRoomUniforms,
  darkRoomFragmentShader,
  darkRoomVertexShader,
} from "@/scene/shaders/darkRoomShader";
import { VesselAndGasModule } from "@/scene/modules/VesselAndGasModule";
import { MicrobialParticlesModule } from "@/scene/modules/MicrobialParticlesModule";
import { ThermalFieldModule } from "@/scene/modules/ThermalFieldModule";

const PARTICLE_COUNT = 64;

export function ProcessScene() {
  const rootRef = useRef<THREE.Group>(null);
  const skinLeftRef = useRef<THREE.Mesh>(null);
  const skinRightRef = useRef<THREE.Mesh>(null);
  const skinMatLeftRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const skinMatRightRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const parchmentMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beanMatLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const beanMatRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const mucilageUniforms = useMemo(() => createMucilageUniforms(), []);
  const darkRoomUniforms = useMemo(() => createDarkRoomUniforms(), []);

  const particlePositions = useMemo(() => {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 * 3.1;
      const radius = 1.15 + ((i * 37) % 100) / 100 * 1.15;
      const y = (((i * 53) % 100) / 100 - 0.5) * 2.4;
      arr[i * 3] = Math.cos(angle) * radius;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(angle) * radius;
    }
    return arr;
  }, []);

  const targetColor = useMemo(() => new THREE.Color("#7b9374"), []);

  useFrame((state, delta) => {
    const { scene, processId, stageProgress, reducedMotion } =
      useStageStore.getState();
    const process = getProcessById(processId) ?? PROCESSES[0];
    const effectiveProgress = scene === "hero" ? 0.08 : stageProgress;
    const interp = interpolateProcessStage(process, effectiveProgress);

    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Gentle ambient life (disabled under reducedMotion); smoothly morphs out on Globe view
    if (rootRef.current) {
      const showCherry = scene === "hero" || scene === "process";
      const targetX = scene === "hero" ? 1.15 : 0;
      const targetScale = showCherry ? (scene === "hero" ? 1.05 : 1.0) : 0.001;
      easing.damp3(
        rootRef.current.position,
        [targetX, Math.sin(t * 0.9) * (reducedMotion ? 0 : 0.06), 0],
        0.18,
        dt,
      );
      easing.damp(rootRef.current.scale, "x", targetScale, 0.16, dt);
      easing.damp(rootRef.current.scale, "y", targetScale, 0.16, dt);
      easing.damp(rootRef.current.scale, "z", targetScale, 0.16, dt);
      rootRef.current.visible = rootRef.current.scale.x > 0.02;
      if (showCherry && !reducedMotion) {
        rootRef.current.rotation.y += dt * 0.22;
      }
    }

    // Outer cherry skin peel & fade
    const peelSpread = (1 - interp.skinOpacity) * 0.7;
    if (skinLeftRef.current && skinRightRef.current) {
      easing.damp(skinLeftRef.current.position, "x", -peelSpread, 0.16, dt);
      easing.damp(skinRightRef.current.position, "x", peelSpread, 0.16, dt);
      skinLeftRef.current.visible = interp.skinOpacity > 0.02;
      skinRightRef.current.visible = interp.skinOpacity > 0.02;
    }
    if (skinMatLeftRef.current && skinMatRightRef.current) {
      easing.damp(skinMatLeftRef.current, "opacity", interp.skinOpacity, 0.14, dt);
      easing.damp(skinMatRightRef.current, "opacity", interp.skinOpacity, 0.14, dt);
    }

    // Mucilage shader uniforms
    mucilageUniforms.uTime.value = reducedMotion ? 0 : t;
    easing.damp(mucilageUniforms.uCoverage, "value", interp.mucilageCoverage, 0.15, dt);

    // Parchment shell opacity
    if (parchmentMatRef.current) {
      easing.damp(parchmentMatRef.current, "opacity", interp.parchmentOpacity * 0.88, 0.15, dt);
    }

    // Twin green beans color morph
    targetColor.set(interp.beanColorHex);
    if (beanMatLeftRef.current && beanMatRightRef.current) {
      easing.dampC(beanMatLeftRef.current.color, targetColor, 0.18, dt);
      easing.dampC(beanMatRightRef.current.color, targetColor, 0.18, dt);
    }

    // Dark Room UV-zero & Anoxic chamber shader
    darkRoomUniforms.uTime.value = reducedMotion ? 0 : t;
    easing.damp(darkRoomUniforms.uDarkFactor, "value", scene === "process" ? interp.darkRoomFactor : 0, 0.18, dt);
    easing.damp(darkRoomUniforms.uAnoxicFactor, "value", scene === "process" ? interp.anoxicFactor : 0, 0.18, dt);

    // Floating fermentation / aromatic micro-particles
    if (particlesRef.current) {
      if (!reducedMotion) {
        particlesRef.current.rotation.y -= dt * 0.12;
      }
      const pMat = particlesRef.current.material as THREE.PointsMaterial;
      const targetOpacity =
        scene === "hero"
          ? 0.35
          : 0.2 + interp.anoxicFactor * 0.45 + interp.mucilageCoverage * 0.2;
      easing.damp(pMat, "opacity", targetOpacity, 0.2, dt);
    }
  });

  return (
    <group ref={rootRef}>
      {/* Twin Coffee Seeds (Endosperm / Green Beans) */}
      <mesh position={[-0.23, 0, 0]} scale={[0.42, 0.78, 0.52]} castShadow>
        <sphereGeometry args={[0.92, 32, 32]} />
        <meshStandardMaterial
          ref={beanMatLeftRef}
          color="#7b9374"
          roughness={0.55}
          metalness={0.05}
        />
      </mesh>
      <mesh position={[0.23, 0, 0]} scale={[0.42, 0.78, 0.52]} castShadow>
        <sphereGeometry args={[0.92, 32, 32]} />
        <meshStandardMaterial
          ref={beanMatRightRef}
          color="#7b9374"
          roughness={0.55}
          metalness={0.05}
        />
      </mesh>

      {/* Parchment Endocarp Shell */}
      <mesh scale={[0.76, 0.96, 0.72]}>
        <sphereGeometry args={[0.98, 36, 36]} />
        <meshStandardMaterial
          ref={parchmentMatRef}
          color="#e4d6b8"
          roughness={0.72}
          metalness={0.02}
          transparent
          opacity={0.85}
          depthWrite={false}
        />
      </mesh>

      {/* Glossy Mucilage Layer (Custom GLSL Shader) */}
      <mesh scale={[0.88, 1.06, 0.84]}>
        <sphereGeometry args={[1.0, 48, 48]} />
        <shaderMaterial
          uniforms={mucilageUniforms}
          vertexShader={mucilageVertexShader}
          fragmentShader={mucilageFragmentShader}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Outer Crimson Cherry Skin (Two anatomical halves that peel open on depulping) */}
      <mesh ref={skinLeftRef} scale={[0.96, 1.12, 0.94]} castShadow>
        <sphereGeometry args={[1.02, 40, 40, Math.PI * 0.5, Math.PI]} />
        <meshPhysicalMaterial
          ref={skinMatLeftRef}
          color="#9e232b"
          roughness={0.28}
          clearcoat={0.55}
          clearcoatRoughness={0.22}
          transparent
          opacity={1}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={skinRightRef} scale={[0.96, 1.12, 0.94]} castShadow>
        <sphereGeometry args={[1.02, 40, 40, -Math.PI * 0.5, Math.PI]} />
        <meshPhysicalMaterial
          ref={skinMatRightRef}
          color="#8f1e26"
          roughness={0.28}
          clearcoat={0.55}
          clearcoatRoughness={0.22}
          transparent
          opacity={1}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Dark Room / Anoxic Protective Chamber Shell */}
      <mesh scale={[1.75, 1.95, 1.75]}>
        <cylinderGeometry args={[1.05, 1.05, 1.65, 48, 1, true]} />
        <shaderMaterial
          uniforms={darkRoomUniforms}
          vertexShader={darkRoomVertexShader}
          fragmentShader={darkRoomFragmentShader}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Ambient Microbial & Volatile Ester Particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particlePositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#c88d55"
          size={0.045}
          transparent
          opacity={0.35}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Modular Process Rig Overlays (Vessel/Gas, Microbes/Liquid, Thermal Field) */}
      <VesselAndGasModule />
      <MicrobialParticlesModule />
      <ThermalFieldModule />
    </group>
  );
}
