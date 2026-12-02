"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import type { StageVisualConfig } from "@/domain/types";
import { useStageStore } from "@/store/stageStore";

const MICROBE_COUNT = 96;

interface MicrobeStyle {
  color: string;
  opacity: number;
  size: number;
  haloScale: number;
  spinSpeed: number;
}

const MICROBE_STYLES: Record<StageVisualConfig["microbeOverlay"], MicrobeStyle> = {
  none: {
    color: "#c99352",
    opacity: 0,
    size: 0.045,
    haloScale: 1.0,
    spinSpeed: 0.1,
  },
  wild: {
    color: "#c99352",
    opacity: 0.62,
    size: 0.052,
    haloScale: 1.04,
    spinSpeed: 0.16,
  },
  "lab-lactic": {
    color: "#e2d39c",
    opacity: 0.68,
    size: 0.048,
    haloScale: 0.98,
    spinSpeed: 0.12,
  },
  yeast: {
    color: "#d97c4a",
    opacity: 0.66,
    size: 0.056,
    haloScale: 1.02,
    spinSpeed: 0.2,
  },
  "koji-mycelium": {
    color: "#ede9dc",
    opacity: 0.74,
    size: 0.062,
    haloScale: 0.92,
    spinSpeed: 0.08,
  },
};

interface LiquidStyle {
  color: string;
  opacity: number;
  meniscusOpacity: number;
  heightScale: number;
}

const LIQUID_STYLES: Record<StageVisualConfig["liquidMedium"], LiquidStyle> = {
  none: {
    color: "#9cc8d4",
    opacity: 0,
    meniscusOpacity: 0,
    heightScale: 0.85,
  },
  "clean-water": {
    color: "#9cc8d4",
    opacity: 0.14,
    meniscusOpacity: 0.42,
    heightScale: 0.92,
  },
  "hydro-submerged": {
    color: "#6ea5b8",
    opacity: 0.22,
    meniscusOpacity: 0.55,
    heightScale: 1.08,
  },
  mosto: {
    color: "#9c4a3c",
    opacity: 0.24,
    meniscusOpacity: 0.58,
    heightScale: 1.0,
  },
  "osmotic-syrup": {
    color: "#c88d3a",
    opacity: 0.22,
    meniscusOpacity: 0.56,
    heightScale: 0.96,
  },
};

export function MicrobialParticlesModule() {
  const haloRef = useRef<THREE.Points>(null);
  const haloMatRef = useRef<THREE.PointsMaterial>(null);
  const liquidGroupRef = useRef<THREE.Group>(null);
  const liquidMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const meniscusMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const particlePositions = useMemo(() => {
    const arr = new Float32Array(MICROBE_COUNT * 3);
    for (let i = 0; i < MICROBE_COUNT; i += 1) {
      // Fibonacci-like spherical distribution around the cherry
      const yNorm = 1 - (i / (MICROBE_COUNT - 1)) * 2;
      const ringRadius = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = i * 2.399963229728653; // Golden angle
      const radius = 1.12 + (((i * 29) % 100) / 100) * 0.44;
      arr[i * 3] = Math.cos(theta) * ringRadius * radius;
      arr[i * 3 + 1] = yNorm * radius * 0.92;
      arr[i * 3 + 2] = Math.sin(theta) * ringRadius * radius;
    }
    return arr;
  }, []);

  const targetMicrobeColor = useMemo(() => new THREE.Color(), []);
  const targetLiquidColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const { scene, processId, stageProgress, reducedMotion } =
      useStageStore.getState();
    const process = getProcessById(processId) ?? PROCESSES[0];
    const interp = interpolateProcessStage(process, stageProgress);
    const activeStage = interp.localT >= 0.5 ? interp.toStage : interp.fromStage;

    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const isProcess = scene === "process";

    const microbeStyle = isProcess
      ? MICROBE_STYLES[activeStage.visual.microbeOverlay]
      : MICROBE_STYLES.none;
    const liquidStyle = isProcess
      ? LIQUID_STYLES[activeStage.visual.liquidMedium]
      : LIQUID_STYLES.none;

    // Microbial particle halo
    if (haloRef.current && haloMatRef.current) {
      targetMicrobeColor.set(microbeStyle.color);
      easing.dampC(haloMatRef.current.color, targetMicrobeColor, 0.2, dt);
      easing.damp(haloMatRef.current, "opacity", microbeStyle.opacity, 0.18, dt);
      easing.damp(haloMatRef.current, "size", microbeStyle.size, 0.18, dt);

      const pulse = reducedMotion ? 0 : Math.sin(t * 1.1) * 0.025;
      const targetScale = microbeStyle.haloScale + pulse;
      easing.damp(haloRef.current.scale, "x", targetScale, 0.2, dt);
      easing.damp(haloRef.current.scale, "y", targetScale, 0.2, dt);
      easing.damp(haloRef.current.scale, "z", targetScale, 0.2, dt);

      haloRef.current.visible = haloMatRef.current.opacity > 0.01;
      if (haloRef.current.visible && !reducedMotion) {
        haloRef.current.rotation.y += dt * microbeStyle.spinSpeed;
        haloRef.current.rotation.z = Math.sin(t * 0.45) * 0.08;
      }
    }

    // Liquid substrate medium envelope
    if (liquidGroupRef.current && liquidMatRef.current && meniscusMatRef.current) {
      targetLiquidColor.set(liquidStyle.color);
      easing.dampC(liquidMatRef.current.color, targetLiquidColor, 0.2, dt);
      easing.dampC(meniscusMatRef.current.color, targetLiquidColor, 0.2, dt);
      easing.damp(liquidMatRef.current, "opacity", liquidStyle.opacity, 0.18, dt);
      easing.damp(
        meniscusMatRef.current,
        "opacity",
        liquidStyle.meniscusOpacity,
        0.18,
        dt,
      );

      const wave = reducedMotion ? 0 : Math.sin(t * 1.35) * 0.02;
      easing.damp(
        liquidGroupRef.current.scale,
        "y",
        liquidStyle.heightScale + wave,
        0.2,
        dt,
      );
      liquidGroupRef.current.visible = meniscusMatRef.current.opacity > 0.01;
    }
  });

  return (
    <group>
      {/* Organic Microbial & Substrate Particle Halo */}
      <points ref={haloRef} visible={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particlePositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          ref={haloMatRef}
          color="#c99352"
          size={0.052}
          transparent
          opacity={0}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Translucent Liquid Medium Bath & Meniscus */}
      <group ref={liquidGroupRef} position={[0, -0.32, 0]} visible={false}>
        <mesh>
          <cylinderGeometry args={[1.4, 1.4, 1.32, 32, 1, false]} />
          <meshStandardMaterial
            ref={liquidMatRef}
            color="#9cc8d4"
            roughness={0.22}
            metalness={0.05}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.4, 0.02, 10, 48]} />
          <meshStandardMaterial
            ref={meniscusMatRef}
            color="#9cc8d4"
            roughness={0.18}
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
