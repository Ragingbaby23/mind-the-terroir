"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import type { StageVisualConfig } from "@/domain/types";
import {
  createOrganicTextures,
  disposeOrganicTextures,
} from "@/scene/geometry/coffeeAnatomy";
import {
  applySubtreeOpacity,
  cloneBlenderSubtree,
  disposeClonedSubtree,
  VESSELS_GLB_URL,
} from "@/scene/models/blenderAssets";
import { useStageStore } from "@/store/stageStore";

const BUBBLE_COUNT = 56;
const VENT_PLUME_COUNT = 14;

interface GasStyle {
  color: string;
  opacity: number;
  speed: number;
  spargeOpacity: number;
}

const GAS_STYLES: Record<StageVisualConfig["gasMode"], GasStyle> = {
  "o2-ambient": { color: "#b6d0e2", opacity: 0, speed: 0.2, spargeOpacity: 0 },
  "anoxic-sealed": { color: "#8cb5a4", opacity: 0.45, speed: 0.25, spargeOpacity: 0.35 },
  "co2-flush": { color: "#e4f0e7", opacity: 0.65, speed: 0.56, spargeOpacity: 0.65 },
  "n2-flush": { color: "#b6d8ee", opacity: 0.54, speed: 0.42, spargeOpacity: 0.52 },
};

interface BubbleSeed {
  angle: number;
  radius: number;
  phase: number;
  scale: number;
  wobble: number;
}

export function VesselAndGasModule() {
  // Architectural vessel groups
  const steelGroupRef = useRef<THREE.Group>(null);
  const barrelGroupRef = useRef<THREE.Group>(null);
  const concreteGroupRef = useRef<THREE.Group>(null);
  const darkChamberGroupRef = useRef<THREE.Group>(null);

  // Gas bubbles, airlock venting plume & bottom diffuser ring
  const bubblesRef = useRef<THREE.InstancedMesh>(null);
  const bubbleMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const ventPlumeRef = useRef<THREE.InstancedMesh>(null);
  const ventPlumeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const spargeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const gaugeNeedleRef = useRef<THREE.Group>(null);
  const darkScanRingRef = useRef<THREE.Mesh>(null);
  const darkScanMatRef = useRef<THREE.MeshBasicMaterial>(null);

  // Opacity smoothers stored in refs (zero React re-renders)
  const vesselOpacities = useRef({
    steel: 0,
    barrel: 0,
    concrete: 0,
    dark: 0,
  });

  const vesselsGltf = useGLTF(VESSELS_GLB_URL);
  const textures = useMemo(() => createOrganicTextures(), []);

  // Clone Blender-modeled industrial & artisanal coffee vessels with isolated PBR materials
  const blenderVessels = useMemo(
    () => ({
      steel: cloneBlenderSubtree(vesselsGltf.scene, "Vessel_Bioreactor", textures),
      barrel: cloneBlenderSubtree(vesselsGltf.scene, "Vessel_OakBarrel", textures),
      concrete: cloneBlenderSubtree(vesselsGltf.scene, "Vessel_ConcreteTank", textures),
      dark: cloneBlenderSubtree(vesselsGltf.scene, "Vessel_DarkRoom", textures),
    }),
    [vesselsGltf.scene, textures],
  );

  useEffect(() => {
    return () => {
      disposeClonedSubtree(blenderVessels.steel);
      disposeClonedSubtree(blenderVessels.barrel);
      disposeClonedSubtree(blenderVessels.concrete);
      disposeClonedSubtree(blenderVessels.dark);
      disposeOrganicTextures(textures);
    };
  }, [blenderVessels, textures]);

  const bubbleSeeds = useMemo<BubbleSeed[]>(() => {
    const seeds: BubbleSeed[] = [];
    for (let i = 0; i < BUBBLE_COUNT; i += 1) {
      seeds.push({
        angle: (i / BUBBLE_COUNT) * Math.PI * 2 * 3.15,
        radius: 1.04 + (((i * 31) % 100) / 100) * 0.42,
        phase: ((i * 47) % 100) / 100,
        scale: 0.018 + (((i * 19) % 100) / 100) * 0.03,
        wobble: 0.025 + (((i * 13) % 100) / 100) * 0.045,
      });
    }
    return seeds;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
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
    const vesselType = isProcess ? activeStage.visual.vesselType : "open-air";

    // Smoothly transition each architectural vessel's presence
    easing.damp(vesselOpacities.current, "steel", vesselType === "sealed-steel" ? 1 : 0, 0.16, dt);
    easing.damp(vesselOpacities.current, "barrel", vesselType === "barrel" ? 1 : 0, 0.16, dt);
    easing.damp(vesselOpacities.current, "concrete", vesselType === "concrete-tank" ? 1 : 0, 0.16, dt);
    easing.damp(vesselOpacities.current, "dark", vesselType === "dark-chamber" ? 1 : 0, 0.16, dt);

    applyGroupPresence(steelGroupRef.current, vesselOpacities.current.steel);
    applyGroupPresence(barrelGroupRef.current, vesselOpacities.current.barrel);
    applyGroupPresence(concreteGroupRef.current, vesselOpacities.current.concrete);
    applyGroupPresence(darkChamberGroupRef.current, vesselOpacities.current.dark);

    applySubtreeOpacity(blenderVessels.steel, vesselOpacities.current.steel);
    applySubtreeOpacity(blenderVessels.barrel, vesselOpacities.current.barrel);
    applySubtreeOpacity(blenderVessels.concrete, vesselOpacities.current.concrete);
    applySubtreeOpacity(blenderVessels.dark, vesselOpacities.current.dark);

    // Rising CO2 / N2 / Anoxic gas bubbles & bottom diffuser sparge ring
    const gasStyle = isProcess
      ? GAS_STYLES[activeStage.visual.gasMode]
      : GAS_STYLES["o2-ambient"];

    // Animate bioreactor live pressure gauge needle based on active gas pressure
    if (gaugeNeedleRef.current) {
      const baseAngle =
        activeStage.visual.gasMode === "co2-flush"
          ? -0.95
          : activeStage.visual.gasMode === "n2-flush"
            ? -0.6
            : activeStage.visual.gasMode === "anoxic-sealed"
              ? -0.25
              : 0.75;
      const tremor =
        reducedMotion || activeStage.visual.gasMode === "o2-ambient"
          ? 0
          : Math.sin(t * 4.2) * 0.08 + Math.sin(t * 7.5) * 0.03;
      easing.damp(gaugeNeedleRef.current.rotation, "x", baseAngle + tremor, 0.2, dt);
    }

    // Dark Room optical telemetry scan-ring gliding silently along the 4 light-baffle pillars
    if (darkScanRingRef.current && darkScanMatRef.current) {
      const darkVisible = vesselOpacities.current.dark > 0.05;
      darkScanRingRef.current.visible = darkVisible;
      if (darkVisible) {
        const scanY = reducedMotion ? 0 : Math.sin(t * 0.72) * 0.96;
        darkScanRingRef.current.position.y = scanY;
        darkScanMatRef.current.opacity =
          vesselOpacities.current.dark * (0.28 + (reducedMotion ? 0.1 : 0.14 * Math.cos(t * 1.44)));
      }
    }

    // Periodic micro-venting CO2/N2 vapor plume above bioreactor airlock valve
    if (ventPlumeRef.current && ventPlumeMatRef.current) {
      const isVenting =
        isProcess &&
        vesselType === "sealed-steel" &&
        (activeStage.visual.gasMode === "co2-flush" ||
          activeStage.visual.gasMode === "n2-flush");
      easing.damp(ventPlumeMatRef.current, "opacity", isVenting ? 0.42 : 0, 0.2, dt);
      const showVent = ventPlumeMatRef.current.opacity > 0.015;
      ventPlumeRef.current.visible = showVent;
      if (showVent) {
        for (let i = 0; i < VENT_PLUME_COUNT; i += 1) {
          const p = ((i / VENT_PLUME_COUNT) + (reducedMotion ? 0 : t * 0.45)) % 1;
          const swirl = i * 1.7 + (reducedMotion ? 0 : t * 1.4);
          const spread = 0.02 + p * 0.14;
          const s = (0.015 + p * 0.048) * Math.sin(p * Math.PI);
          dummy.position.set(
            Math.cos(swirl) * spread,
            1.68 + p * 0.62,
            Math.sin(swirl) * spread,
          );
          dummy.scale.setScalar(Math.max(0.001, s));
          dummy.updateMatrix();
          ventPlumeRef.current.setMatrixAt(i, dummy.matrix);
        }
        ventPlumeRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (spargeMatRef.current) {
      targetGasColor.set(gasStyle.color);
      easing.dampC(spargeMatRef.current.color, targetGasColor, 0.2, dt);
      easing.damp(spargeMatRef.current, "opacity", gasStyle.spargeOpacity, 0.18, dt);
    }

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
          // Gentle buoyancy acceleration near upper fermentation zone
          const easedY = progress * 0.82 + progress * progress * 0.18;
          const y = -1.12 + easedY * 2.24;
          const sway = reducedMotion
            ? 0
            : Math.sin(t * 1.8 + seed.angle * 2) * seed.wobble +
              Math.cos(t * 2.9 + i) * (seed.wobble * 0.45);
          const r = seed.radius + sway;
          const edgeFade = Math.sin(progress * Math.PI);
          const s = seed.scale * (0.42 + 0.68 * edgeFade);
          const spin = reducedMotion ? 0 : t * 0.2 + easedY * 0.45;

          dummy.position.set(
            Math.cos(seed.angle + spin) * r,
            y,
            Math.sin(seed.angle + spin) * r,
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
      {/* 1. Blender-Modeled Sealed Stainless Steel Bioreactor + Live Pressure Needle & CO2 Plume */}
      <group ref={steelGroupRef} visible={false}>
        {blenderVessels.steel && <primitive object={blenderVessels.steel.group} />}
        {/* Live Animated Pressure Gauge Needle aligned onto the Blender Gauge Dial Face */}
        <group ref={gaugeNeedleRef} position={[0.456, 1.6, 0]}>
          <mesh position={[0, 0.036, 0]}>
            <boxGeometry args={[0.008, 0.075, 0.012]} />
            <meshStandardMaterial color="#9e2a2b" roughness={0.3} metalness={0.2} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.016, 0.016, 0.014, 12]} />
            <meshStandardMaterial color="#2a2f35" roughness={0.35} metalness={0.8} />
          </mesh>
        </group>
        {/* Airlock Micro-Venting CO2/N2 Plume */}
        <instancedMesh
          ref={ventPlumeRef}
          args={[undefined, undefined, VENT_PLUME_COUNT]}
          visible={false}
        >
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial
            ref={ventPlumeMatRef}
            color="#eef6f1"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </instancedMesh>
      </group>

      {/* 2. Blender-Modeled Artisanal 24-Stave Oak Aging Barrel + Riveted Forged-Iron Hoops */}
      <group ref={barrelGroupRef} visible={false}>
        {blenderVessels.barrel && <primitive object={blenderVessels.barrel.group} />}
      </group>

      {/* 3. Blender-Modeled Octagonal Tiled Concrete Fermentation Tank + Cast-Bronze Sluice Valve */}
      <group ref={concreteGroupRef} visible={false}>
        {blenderVessels.concrete && <primitive object={blenderVessels.concrete.group} />}
      </group>

      {/* 4. Blender-Modeled Dark Room UV-Zero Anoxic Telemetry Chamber + Live Optical Scan Ring */}
      <group ref={darkChamberGroupRef} visible={false}>
        {blenderVessels.dark && <primitive object={blenderVessels.dark.group} />}
        {/* Live Sweeping UV-Zero Telemetry Scan Ring */}
        <mesh ref={darkScanRingRef} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <torusGeometry args={[1.57, 0.012, 8, 48]} />
          <meshBasicMaterial
            ref={darkScanMatRef}
            color="#8fd0b5"
            transparent
            opacity={0.3}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Bottom Gas-Sparge Diffuser Ring */}
      <mesh position={[0, -1.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.22, 0.018, 8, 40]} />
        <meshStandardMaterial
          ref={spargeMatRef}
          color="#dce8df"
          roughness={0.25}
          metalness={0.3}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {/* Instanced Rising Iridescent Gas Bubbles */}
      <instancedMesh
        ref={bubblesRef}
        args={[undefined, undefined, BUBBLE_COUNT]}
        visible={false}
      >
        <sphereGeometry args={[1, 12, 12]} />
        <meshPhysicalMaterial
          ref={bubbleMatRef}
          color="#8cb5a4"
          roughness={0.1}
          metalness={0.05}
          clearcoat={0.9}
          clearcoatRoughness={0.08}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Scales a vessel group smoothly between hidden and full architectural scale
 * without allocating objects inside useFrame.
 */
function applyGroupPresence(group: THREE.Group | null, presence: number): void {
  if (!group) return;
  const visible = presence > 0.015;
  group.visible = visible;
  if (visible) {
    const s = 0.88 + presence * 0.12;
    group.scale.set(s, s, s);
  }
}
