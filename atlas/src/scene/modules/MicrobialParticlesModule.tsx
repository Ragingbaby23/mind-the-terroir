"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import type { StageVisualConfig } from "@/domain/types";
import {
  createOrganicTextures,
  disposeOrganicTextures,
} from "@/scene/geometry/coffeeAnatomy";
import { useStageStore } from "@/store/stageStore";

const MICROBE_COUNT = 108;
const CELL_COUNT = 32;
const HYPHAE_COUNT = 10;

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
    size: 0.065,
    haloScale: 1.0,
    spinSpeed: 0.1,
  },
  wild: {
    color: "#d49a55",
    opacity: 0.68,
    size: 0.082,
    haloScale: 1.04,
    spinSpeed: 0.16,
  },
  "lab-lactic": {
    color: "#e9da9e",
    opacity: 0.72,
    size: 0.076,
    haloScale: 0.98,
    spinSpeed: 0.12,
  },
  yeast: {
    color: "#e2804a",
    opacity: 0.72,
    size: 0.086,
    haloScale: 1.02,
    spinSpeed: 0.2,
  },
  "koji-mycelium": {
    color: "#f4f1e6",
    opacity: 0.78,
    size: 0.092,
    haloScale: 0.94,
    spinSpeed: 0.08,
  },
};

interface LiquidStyle {
  color: string;
  opacity: number;
  meniscusOpacity: number;
  surfaceOpacity: number;
  heightScale: number;
}

const LIQUID_STYLES: Record<StageVisualConfig["liquidMedium"], LiquidStyle> = {
  none: {
    color: "#9cc8d4",
    opacity: 0,
    meniscusOpacity: 0,
    surfaceOpacity: 0,
    heightScale: 0.85,
  },
  "clean-water": {
    color: "#93c6d6",
    opacity: 0.15,
    meniscusOpacity: 0.48,
    surfaceOpacity: 0.22,
    heightScale: 0.92,
  },
  "hydro-submerged": {
    color: "#67a4b9",
    opacity: 0.24,
    meniscusOpacity: 0.62,
    surfaceOpacity: 0.3,
    heightScale: 1.08,
  },
  mosto: {
    color: "#9e4338",
    opacity: 0.28,
    meniscusOpacity: 0.66,
    surfaceOpacity: 0.34,
    heightScale: 1.0,
  },
  "osmotic-syrup": {
    color: "#cf8f34",
    opacity: 0.26,
    meniscusOpacity: 0.64,
    surfaceOpacity: 0.32,
    heightScale: 0.96,
  },
};

interface CellSeed {
  theta: number;
  phi: number;
  radius: number;
  speed: number;
  scale: number;
}

export function MicrobialParticlesModule() {
  const haloRef = useRef<THREE.Points>(null);
  const haloMatRef = useRef<THREE.PointsMaterial>(null);

  // Distinct 3D biological structures
  const lacticRodsRef = useRef<THREE.InstancedMesh>(null);
  const lacticMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const yeastCellsRef = useRef<THREE.InstancedMesh>(null);
  const yeastMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const hyphaeGroupRef = useRef<THREE.Group>(null);
  const hyphaeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#f6f3ea",
        roughness: 0.62,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );

  // Liquid medium bath + translucent surface meniscus disc
  const liquidGroupRef = useRef<THREE.Group>(null);
  const liquidMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const meniscusMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const surfaceMatRef = useRef<THREE.MeshPhysicalMaterial>(null);

  const textures = useMemo(() => createOrganicTextures(), []);

  // Procedural filamentous Koji mycelium hyphae strands hugging the bean/parchment
  const hyphaeGeometries = useMemo(() => {
    const geos: THREE.TubeGeometry[] = [];
    for (let i = 0; i < HYPHAE_COUNT; i += 1) {
      const baseAngle = (i / HYPHAE_COUNT) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 7; s += 1) {
        const u = s / 7;
        const y = -0.82 + u * 1.64;
        const twist = baseAngle + u * 1.7 + Math.sin(u * Math.PI * 2 + i) * 0.35;
        const radialProfile = Math.sin(u * Math.PI * 0.85 + 0.22);
        const r = 0.72 + radialProfile * 0.34;
        pts.push(new THREE.Vector3(Math.cos(twist) * r, y, Math.sin(twist) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      geos.push(new THREE.TubeGeometry(curve, 24, 0.014, 6, false));
    }
    return geos;
  }, []);

  useEffect(() => {
    return () => {
      hyphaeGeometries.forEach((g) => g.dispose());
      hyphaeMaterial.dispose();
      disposeOrganicTextures(textures);
    };
  }, [hyphaeGeometries, hyphaeMaterial, textures]);

  const particlePositions = useMemo(() => {
    const arr = new Float32Array(MICROBE_COUNT * 3);
    for (let i = 0; i < MICROBE_COUNT; i += 1) {
      const yNorm = 1 - (i / (MICROBE_COUNT - 1)) * 2;
      const ringRadius = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = i * 2.399963229728653;
      const radius = 1.12 + (((i * 29) % 100) / 100) * 0.44;
      arr[i * 3] = Math.cos(theta) * ringRadius * radius;
      arr[i * 3 + 1] = yNorm * radius * 0.92;
      arr[i * 3 + 2] = Math.sin(theta) * ringRadius * radius;
    }
    return arr;
  }, []);

  const cellSeeds = useMemo<CellSeed[]>(() => {
    const seeds: CellSeed[] = [];
    for (let i = 0; i < CELL_COUNT; i += 1) {
      seeds.push({
        theta: i * 2.399963229728653,
        phi: (((i * 37) % 100) / 100 - 0.5) * 1.65,
        radius: 1.06 + (((i * 23) % 100) / 100) * 0.42,
        speed: 0.14 + (((i * 17) % 100) / 100) * 0.18,
        scale: 0.72 + (((i * 13) % 100) / 100) * 0.52,
      });
    }
    return seeds;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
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
    const overlay = isProcess ? activeStage.visual.microbeOverlay : "none";

    const microbeStyle = MICROBE_STYLES[overlay];
    const liquidStyle = isProcess
      ? LIQUID_STYLES[activeStage.visual.liquidMedium]
      : LIQUID_STYLES.none;

    // 1. Soft radial microbial particle halo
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

    // 2. Rod-shaped Lactic Acid Bacteria (LAB) capsules
    if (lacticRodsRef.current && lacticMatRef.current) {
      easing.damp(lacticMatRef.current, "opacity", overlay === "lab-lactic" ? 0.82 : 0, 0.18, dt);
      const visible = lacticMatRef.current.opacity > 0.015;
      lacticRodsRef.current.visible = visible;
      if (visible) {
        for (let i = 0; i < CELL_COUNT; i += 1) {
          const seed = cellSeeds[i];
          const a = seed.theta + (reducedMotion ? 0 : t * seed.speed);
          const y = seed.phi + (reducedMotion ? 0 : Math.sin(t * 0.9 + i) * 0.08);
          dummy.position.set(Math.cos(a) * seed.radius, y, Math.sin(a) * seed.radius);
          dummy.rotation.set(a * 0.7, a, Math.PI * 0.35 + i * 0.2);
          dummy.scale.setScalar(seed.scale);
          dummy.updateMatrix();
          lacticRodsRef.current.setMatrixAt(i, dummy.matrix);
        }
        lacticRodsRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 3. Budding Elliptical Yeast Cells
    if (yeastCellsRef.current && yeastMatRef.current) {
      easing.damp(yeastMatRef.current, "opacity", overlay === "yeast" ? 0.82 : 0, 0.18, dt);
      const visible = yeastMatRef.current.opacity > 0.015;
      yeastCellsRef.current.visible = visible;
      if (visible) {
        for (let i = 0; i < CELL_COUNT; i += 1) {
          const seed = cellSeeds[i];
          const a = seed.theta - (reducedMotion ? 0 : t * seed.speed * 1.15);
          const y = seed.phi + (reducedMotion ? 0 : Math.cos(t * 1.1 + i) * 0.09);
          const pulse = reducedMotion ? 1 : 0.9 + Math.sin(t * 2.2 + i) * 0.14;
          dummy.position.set(Math.cos(a) * seed.radius, y, Math.sin(a) * seed.radius);
          dummy.rotation.set(i * 0.4, a, i * 0.3);
          dummy.scale.set(seed.scale * 0.9 * pulse, seed.scale * 1.35 * pulse, seed.scale * 0.9 * pulse);
          dummy.updateMatrix();
          yeastCellsRef.current.setMatrixAt(i, dummy.matrix);
        }
        yeastCellsRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 4. Filamentous Koji Mycelium Hyphae Strands
    if (hyphaeGroupRef.current) {
      easing.damp(hyphaeMaterial, "opacity", overlay === "koji-mycelium" ? 0.78 : 0, 0.18, dt);
      hyphaeGroupRef.current.visible = hyphaeMaterial.opacity > 0.015;
      if (hyphaeGroupRef.current.visible && !reducedMotion) {
        hyphaeGroupRef.current.rotation.y += dt * 0.1;
      }
    }

    // 5. Liquid Substrate Bath & Shimmering Meniscus Surface
    if (
      liquidGroupRef.current &&
      liquidMatRef.current &&
      meniscusMatRef.current &&
      surfaceMatRef.current
    ) {
      targetLiquidColor.set(liquidStyle.color);
      easing.dampC(liquidMatRef.current.color, targetLiquidColor, 0.2, dt);
      easing.dampC(meniscusMatRef.current.color, targetLiquidColor, 0.2, dt);
      easing.dampC(surfaceMatRef.current.color, targetLiquidColor, 0.2, dt);

      easing.damp(liquidMatRef.current, "opacity", liquidStyle.opacity, 0.18, dt);
      easing.damp(meniscusMatRef.current, "opacity", liquidStyle.meniscusOpacity, 0.18, dt);
      easing.damp(surfaceMatRef.current, "opacity", liquidStyle.surfaceOpacity, 0.18, dt);

      const wave = reducedMotion ? 0 : Math.sin(t * 1.35) * 0.022;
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
      {/* Organic Microbial & Substrate Particle Halo (Soft Circular Sprite) */}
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
          map={textures.particleSprite}
          alphaTest={0.02}
          size={0.08}
          transparent
          opacity={0}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Lactic Acid Bacteria (LAB) Rod-Shaped Capsules */}
      <instancedMesh
        ref={lacticRodsRef}
        args={[undefined, undefined, CELL_COUNT]}
        visible={false}
      >
        <capsuleGeometry args={[0.018, 0.055, 6, 10]} />
        <meshStandardMaterial
          ref={lacticMatRef}
          color="#f0e2a8"
          roughness={0.35}
          metalness={0.05}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Budding Elliptical Wine/Coffee Yeast Cells */}
      <instancedMesh
        ref={yeastCellsRef}
        args={[undefined, undefined, CELL_COUNT]}
        visible={false}
      >
        <sphereGeometry args={[0.032, 12, 12]} />
        <meshPhysicalMaterial
          ref={yeastMatRef}
          color="#e4864f"
          roughness={0.25}
          clearcoat={0.6}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Filamentous Koji Mycelium Hyphae Web */}
      <group ref={hyphaeGroupRef} visible={false}>
        {hyphaeGeometries.map((geo, idx) => (
          <mesh key={idx} geometry={geo} material={hyphaeMaterial} />
        ))}
      </group>

      {/* Translucent Liquid Medium Bath, Surface Disc & Meniscus */}
      <group ref={liquidGroupRef} position={[0, -0.32, 0]} visible={false}>
        <mesh>
          <cylinderGeometry args={[1.4, 1.4, 1.32, 36, 1, true]} />
          <meshStandardMaterial
            ref={liquidMatRef}
            color="#9cc8d4"
            roughness={0.2}
            metalness={0.05}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Translucent glossy liquid surface meniscus disc */}
        <mesh position={[0, 0.66, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.39, 40]} />
          <meshPhysicalMaterial
            ref={surfaceMatRef}
            color="#9cc8d4"
            roughness={0.12}
            clearcoat={0.85}
            clearcoatRoughness={0.1}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.4, 0.022, 10, 48]} />
          <meshStandardMaterial
            ref={meniscusMatRef}
            color="#9cc8d4"
            roughness={0.16}
            metalness={0.12}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
