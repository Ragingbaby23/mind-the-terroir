"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import type { StageVisualConfig } from "@/domain/types";
import { useStageStore } from "@/store/stageStore";

const BUBBLE_COUNT = 28;

interface VesselStyle {
  color: string;
  rimColor: string;
  shellOpacity: number;
  rimOpacity: number;
  roughness: number;
  metalness: number;
  scale: [number, number, number];
}

const VESSEL_STYLES: Record<StageVisualConfig["vesselType"], VesselStyle> = {
  "open-air": {
    color: "#a9a295",
    rimColor: "#a9a295",
    shellOpacity: 0,
    rimOpacity: 0,
    roughness: 0.8,
    metalness: 0.05,
    scale: [1, 1, 1],
  },
  "concrete-tank": {
    color: "#a9a295",
    rimColor: "#c7bfb1",
    shellOpacity: 0.16,
    rimOpacity: 0.52,
    roughness: 0.86,
    metalness: 0.05,
    scale: [1, 1, 1],
  },
  "sealed-steel": {
    color: "#b4c1ca",
    rimColor: "#dce5eb",
    shellOpacity: 0.18,
    rimOpacity: 0.65,
    roughness: 0.28,
    metalness: 0.78,
    scale: [0.98, 1.04, 0.98],
  },
  barrel: {
    color: "#8b5d3b",
    rimColor: "#b58458",
    shellOpacity: 0.22,
    rimOpacity: 0.6,
    roughness: 0.74,
    metalness: 0.08,
    scale: [1.06, 0.95, 1.06],
  },
  "dark-chamber": {
    color: "#2b2d3b",
    rimColor: "#6e9e86",
    shellOpacity: 0.15,
    rimOpacity: 0.48,
    roughness: 0.65,
    metalness: 0.25,
    scale: [1.04, 1.06, 1.04],
  },
};

interface GasStyle {
  color: string;
  opacity: number;
  speed: number;
}

const GAS_STYLES: Record<StageVisualConfig["gasMode"], GasStyle> = {
  "o2-ambient": { color: "#b6d0e2", opacity: 0, speed: 0.2 },
  "anoxic-sealed": { color: "#8cb5a4", opacity: 0.42, speed: 0.26 },
  "co2-flush": { color: "#dce8df", opacity: 0.58, speed: 0.54 },
  "n2-flush": { color: "#b6d0e2", opacity: 0.48, speed: 0.4 },
};

interface BubbleSeed {
  angle: number;
  radius: number;
  phase: number;
  scale: number;
  wobble: number;
}

export function VesselAndGasModule() {
  const vesselGroupRef = useRef<THREE.Group>(null);
  const shellMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rimTopMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rimBotMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);
  const bubbleMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const bubbleSeeds = useMemo<BubbleSeed[]>(() => {
    const seeds: BubbleSeed[] = [];
    for (let i = 0; i < BUBBLE_COUNT; i += 1) {
      seeds.push({
        angle: (i / BUBBLE_COUNT) * Math.PI * 2 * 2.35,
        radius: 1.12 + (((i * 31) % 100) / 100) * 0.34,
        phase: ((i * 47) % 100) / 100,
        scale: 0.024 + (((i * 19) % 100) / 100) * 0.028,
        wobble: 0.03 + (((i * 13) % 100) / 100) * 0.04,
      });
    }
    return seeds;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const targetShellColor = useMemo(() => new THREE.Color(), []);
  const targetRimColor = useMemo(() => new THREE.Color(), []);
  const targetGasColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const { scene, processId, stageProgress, reducedMotion } =
      useStageStore.getState();
    const process = getProcessById(processId) ?? PROCESSES[0];
    const interp = interpolateProcessStage(process, stageProgress);
    const activeStage = interp.localT >= 0.5 ? interp.toStage : interp.fromStage;

    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const isProcess = scene === "process";

    const vesselStyle = isProcess
      ? VESSEL_STYLES[activeStage.visual.vesselType]
      : VESSEL_STYLES["open-air"];
    const gasStyle = isProcess
      ? GAS_STYLES[activeStage.visual.gasMode]
      : GAS_STYLES["o2-ambient"];

    // Smoothly morph vessel shell & rim
    if (vesselGroupRef.current) {
      easing.damp3(vesselGroupRef.current.scale, vesselStyle.scale, 0.2, dt);
    }

    if (shellMatRef.current) {
      targetShellColor.set(vesselStyle.color);
      easing.dampC(shellMatRef.current.color, targetShellColor, 0.2, dt);
      easing.damp(shellMatRef.current, "opacity", vesselStyle.shellOpacity, 0.18, dt);
      easing.damp(shellMatRef.current, "roughness", vesselStyle.roughness, 0.2, dt);
      easing.damp(shellMatRef.current, "metalness", vesselStyle.metalness, 0.2, dt);
    }

    if (rimTopMatRef.current && rimBotMatRef.current) {
      targetRimColor.set(vesselStyle.rimColor);
      easing.dampC(rimTopMatRef.current.color, targetRimColor, 0.2, dt);
      easing.dampC(rimBotMatRef.current.color, targetRimColor, 0.2, dt);
      easing.damp(rimTopMatRef.current, "opacity", vesselStyle.rimOpacity, 0.18, dt);
      easing.damp(rimBotMatRef.current, "opacity", vesselStyle.rimOpacity, 0.18, dt);
    }

    if (vesselGroupRef.current && rimTopMatRef.current) {
      vesselGroupRef.current.visible = rimTopMatRef.current.opacity > 0.01;
    }

    // Smoothly morph and animate rising gas bubbles
    if (bubbleMatRef.current && bubblesRef.current) {
      targetGasColor.set(gasStyle.color);
      easing.dampC(bubbleMatRef.current.color, targetGasColor, 0.2, dt);
      easing.damp(bubbleMatRef.current, "opacity", gasStyle.opacity, 0.18, dt);

      const visible = bubbleMatRef.current.opacity > 0.01;
      bubblesRef.current.visible = visible;

      if (visible) {
        const motionTime = reducedMotion ? 0 : t * gasStyle.speed;
        for (let i = 0; i < BUBBLE_COUNT; i += 1) {
          const seed = bubbleSeeds[i];
          const progress = (seed.phase + motionTime) % 1;
          const y = -1.1 + progress * 2.2;
          const sway = reducedMotion
            ? 0
            : Math.sin(t * 1.4 + seed.angle * 2) * seed.wobble;
          const r = seed.radius + sway;
          const edgeFade = Math.sin(progress * Math.PI);
          const s = seed.scale * (0.45 + 0.55 * edgeFade);

          dummy.position.set(
            Math.cos(seed.angle + (reducedMotion ? 0 : t * 0.12)) * r,
            y,
            Math.sin(seed.angle + (reducedMotion ? 0 : t * 0.12)) * r,
          );
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          bubblesRef.current.setMatrixAt(i, dummy.matrix);
        }
        bubblesRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* Translucent Vessel Shell & Rim */}
      <group ref={vesselGroupRef} visible={false}>
        <mesh>
          <cylinderGeometry args={[1.52, 1.52, 2.3, 36, 1, true]} />
          <meshStandardMaterial
            ref={shellMatRef}
            color="#a9a295"
            roughness={0.86}
            metalness={0.05}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 1.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.52, 0.026, 10, 48]} />
          <meshStandardMaterial
            ref={rimTopMatRef}
            color="#c7bfb1"
            roughness={0.45}
            metalness={0.35}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, -1.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.52, 0.026, 10, 48]} />
          <meshStandardMaterial
            ref={rimBotMatRef}
            color="#c7bfb1"
            roughness={0.45}
            metalness={0.35}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Instanced Rising Gas Bubbles */}
      <instancedMesh
        ref={bubblesRef}
        args={[undefined, undefined, BUBBLE_COUNT]}
        visible={false}
      >
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          ref={bubbleMatRef}
          color="#8cb5a4"
          roughness={0.2}
          metalness={0.1}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
