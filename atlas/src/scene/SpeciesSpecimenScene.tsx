"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import { COFFEE_SPECIES } from "@/data/catalog";
import type { CoffeeSpeciesId } from "@/domain/types";
import {
  createCherryHalfGeometry,
  createCherryStemGeometry,
  createCoffeeBeanGeometry,
  createCoffeeLeafGeometry,
  createOrganicTextures,
  disposeOrganicTextures,
} from "@/scene/geometry/coffeeAnatomy";
import {
  BOTANICAL_GLB_URL,
  extractBlenderGeometry,
} from "@/scene/models/blenderAssets";
import { useStageStore } from "@/store/stageStore";

// Ordered by botanical seed/leaf scale from smallest coastal diploid to giant-leaf Excelsa & giant-seed Liberica
const SPECIES_LINEUP_ORDER: CoffeeSpeciesId[] = [
  "coffea-racemosa",
  "coffea-eugenioides",
  "coffea-arabica",
  "coffea-canephora",
  "coffea-dewevrei",
  "coffea-liberica",
];

const LINEUP_X_SLOTS: Record<CoffeeSpeciesId, number> = {
  "coffea-racemosa": -3.15,
  "coffea-eugenioides": -1.89,
  "coffea-arabica": -0.63,
  "coffea-canephora": 0.63,
  "coffea-dewevrei": 1.89,
  "coffea-liberica": 3.15,
};

const SPECIES_ROOT_NODE_MAP: Record<CoffeeSpeciesId, string> = {
  "coffea-arabica": "sp-arabica",
  "coffea-canephora": "sp-canephora",
  "coffea-liberica": "sp-liberica",
  "coffea-dewevrei": "sp-dewevrei",
  "coffea-eugenioides": "sp-eugenioides",
  "coffea-racemosa": "sp-racemosa",
};

/**
 * Museum-grade 3D Botanical Morphology Specimen Stage mounted inside PersistentStageCanvas.
 * Compares real relative seed, cherry, and leaf proportions across C. racemosa, C. eugenioides,
 * C. arabica, C. canephora (Robusta), C. dewevrei (Excelsa), and C. liberica without creating a second WebGL context.
 */
export function SpeciesSpecimenScene() {
  const rootRef = useRef<THREE.Group>(null);
  const specimenRefs = useRef<Record<string, THREE.Group | null>>({});
  const ringMatRefs = useRef<Record<string, THREE.MeshBasicMaterial | null>>({});
  const beanSpinRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const scaleBarRef = useRef<THREE.Group>(null);

  const orderedSpecies = useMemo(
    () =>
      SPECIES_LINEUP_ORDER.map((id) =>
        COFFEE_SPECIES.find((sp) => sp.id === id),
      ).filter((sp): sp is (typeof COFFEE_SPECIES)[number] => Boolean(sp)),
    [],
  );

  const botanicalGltf = useGLTF(BOTANICAL_GLB_URL);

  const { geometries, fallbackDisposables } = useMemo(() => {
    const disposables: THREE.BufferGeometry[] = [];
    const pick = (nodeName: string, fallbackFn: () => THREE.BufferGeometry) => {
      const fromBlender = extractBlenderGeometry(botanicalGltf.scene, nodeName);
      if (fromBlender) return fromBlender;
      const fb = fallbackFn();
      disposables.push(fb);
      return fb;
    };
    const cherryLeft = createCherryHalfGeometry("left");
    const cherryRight = createCherryHalfGeometry("right");
    disposables.push(cherryLeft, cherryRight);
    return {
      geometries: {
        bean: pick("CoffeeBean_Sculpt", createCoffeeBeanGeometry),
        cherryLeft,
        cherryRight,
        stem: pick("CherryStem_Pedicel", createCherryStemGeometry),
        leaf: pick("CoffeeLeaf_Sculpt", createCoffeeLeafGeometry),
      },
      fallbackDisposables: disposables,
    };
  }, [botanicalGltf.scene]);
  const textures = useMemo(() => createOrganicTextures(), []);

  useEffect(() => {
    return () => {
      for (const geo of fallbackDisposables) {
        geo.dispose();
      }
      disposeOrganicTextures(textures);
    };
  }, [fallbackDisposables, textures]);

  useFrame((state, delta) => {
    const {
      scene,
      selectedSpeciesId,
      varietiesViewMode,
      reducedMotion,
    } = useStageStore.getState();

    const active = scene === "varieties";
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (rootRef.current) {
      const targetScale = active ? 1 : 0.001;
      if (reducedMotion) {
        rootRef.current.scale.setScalar(targetScale);
      } else {
        easing.damp(rootRef.current.scale, "x", targetScale, 0.16, dt);
        easing.damp(rootRef.current.scale, "y", targetScale, 0.16, dt);
        easing.damp(rootRef.current.scale, "z", targetScale, 0.16, dt);
      }
      rootRef.current.visible = rootRef.current.scale.x > 0.02;
    }

    if (!active) return;

    const isCompare = varietiesViewMode === "compare-all";

    if (scaleBarRef.current) {
      const targetBarScale = isCompare ? 1 : 0.001;
      easing.damp(scaleBarRef.current.scale, "x", targetBarScale, 0.18, dt);
      easing.damp(scaleBarRef.current.scale, "y", targetBarScale, 0.18, dt);
      easing.damp(scaleBarRef.current.scale, "z", targetBarScale, 0.18, dt);
      scaleBarRef.current.visible = scaleBarRef.current.scale.x > 0.03;
    }

    for (let i = 0; i < orderedSpecies.length; i += 1) {
      const sp = orderedSpecies[i];
      const grp = specimenRefs.current[sp.id];
      const ringMat = ringMatRefs.current[sp.id];
      const beanMesh = beanSpinRefs.current[sp.id];
      if (!grp) continue;

      const isSelected = sp.id === selectedSpeciesId;
      const targetX = isCompare ? LINEUP_X_SLOTS[sp.id] : 0;
      const bob = reducedMotion
        ? 0
        : Math.sin(t * 1.05 + i * 1.1) * (isSelected ? 0.055 : 0.03);
      // Lift active species gently so all 6 specimens + brass bar sit in clear air between top card and bottom selector strip
      const targetY = (isCompare ? (isSelected ? 0.54 : 0.42) : 0.58) + bob;
      const targetZ = isCompare ? (isSelected ? 0.32 : -0.14) : 0;
      const targetScale = isCompare
        ? isSelected
          ? 0.68
          : 0.56
        : isSelected
          ? 1.08
          : 0.001;

      if (reducedMotion) {
        grp.position.set(targetX, targetY, targetZ);
        grp.scale.setScalar(targetScale);
      } else {
        easing.damp3(grp.position, [targetX, targetY, targetZ], 0.16, dt);
        easing.damp(grp.scale, "x", targetScale, 0.16, dt);
        easing.damp(grp.scale, "y", targetScale, 0.16, dt);
        easing.damp(grp.scale, "z", targetScale, 0.16, dt);
      }
      grp.visible = grp.scale.x > 0.025;

      // Gentle botanical turntable presentation
      if (grp.visible && !reducedMotion) {
        grp.rotation.y = Math.sin(t * 0.42 + i * 0.8) * (isSelected ? 0.38 : 0.2);
      }
      if (beanMesh && grp.visible && !reducedMotion) {
        beanMesh.rotation.y = -0.75 + Math.sin(t * 0.65 + i) * 0.32;
      }
      if (ringMat) {
        easing.damp(ringMat, "opacity", isSelected ? 0.82 : isCompare ? 0.28 : 0, 0.18, dt);
      }
    }
  });

  return (
    <group ref={rootRef} scale={[0.001, 0.001, 0.001]} visible={false}>
      {/* Brushed-Brass Botanical Reference Bar under the 6-Species Lineup */}
      <group ref={scaleBarRef} position={[0, -0.34, -0.1]}>
        <mesh>
          <boxGeometry args={[7.2, 0.02, 0.04]} />
          <meshStandardMaterial
            color="#9e825a"
            roughness={0.35}
            metalness={0.72}
            transparent
            opacity={0.72}
          />
        </mesh>
        {SPECIES_LINEUP_ORDER.map((sid) => {
          const tx = LINEUP_X_SLOTS[sid];
          return (
            <mesh key={sid} position={[tx, 0.03, 0]}>
              <boxGeometry args={[0.016, 0.08, 0.04]} />
              <meshStandardMaterial color="#876b44" roughness={0.35} metalness={0.72} />
            </mesh>
          );
        })}
      </group>

      {orderedSpecies.map((sp) => {
        const m = sp.morphology3D;
        return (
          <group
            key={sp.id}
            ref={(el) => {
              specimenRefs.current[sp.id] = el;
            }}
            position={[LINEUP_X_SLOTS[sp.id], 0.4, 0]}
            onClick={(e) => {
              e.stopPropagation();
              useStageStore.getState().setSelectedSpeciesId(sp.id);
              useStageStore
                .getState()
                .setSelectedVarietyNodeId(SPECIES_ROOT_NODE_MAP[sp.id], sp.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "auto";
            }}
          >
            {/* 1. Sculpted Green Coffee Bean (rotated to showcase S-curve / convex crease proportions) */}
            <mesh
              ref={(el) => {
                beanSpinRefs.current[sp.id] = el;
              }}
              geometry={geometries.bean}
              position={[-0.36, -0.08, 0.24]}
              rotation={[0.08, -0.75, 0.06]}
              scale={[
                m.beanScale[0] * 0.62,
                m.beanScale[1] * 0.62,
                m.beanScale[2] * 0.62,
              ]}
              castShadow
              receiveShadow
            >
              <meshPhysicalMaterial
                color={m.beanColorHex}
                vertexColors
                bumpMap={textures.beanBump}
                bumpScale={0.016}
                roughness={0.48}
                metalness={0.04}
                clearcoat={0.26}
                clearcoatRoughness={0.38}
              />
            </mesh>

            {/* 2. Proportionally Scaled Ripe Cherry + Pedicel Stem */}
            <group
              position={[0.24, -0.1, 0.08]}
              scale={[
                m.cherryScale[0] * 0.46,
                m.cherryScale[1] * 0.46,
                m.cherryScale[2] * 0.46,
              ]}
            >
              <mesh geometry={geometries.cherryLeft} castShadow>
                <meshPhysicalMaterial
                  color={m.cherryColorHex}
                  bumpMap={textures.cherryBump}
                  bumpScale={0.01}
                  roughness={0.24}
                  clearcoat={0.76}
                  clearcoatRoughness={0.16}
                />
              </mesh>
              <mesh geometry={geometries.cherryRight} castShadow>
                <meshPhysicalMaterial
                  color={m.cherryColorHex}
                  bumpMap={textures.cherryBump}
                  bumpScale={0.01}
                  roughness={0.24}
                  clearcoat={0.76}
                  clearcoatRoughness={0.16}
                />
              </mesh>
              <mesh geometry={geometries.stem}>
                <meshStandardMaterial color="#586737" roughness={0.78} />
              </mesh>
            </group>

            {/* 3. Proportionally Scaled Botanical Coffea Leaf (Robusta massive vs Racemosa tiny!) */}
            <mesh
              geometry={geometries.leaf}
              position={[0.04, 0.06, -0.22]}
              rotation={[0.28, -0.2, -0.42]}
              scale={[
                m.leafScale[0] * 1.15,
                m.leafScale[1] * 1.15,
                m.leafScale[2] * 1.15,
              ]}
              castShadow
            >
              <meshPhysicalMaterial
                color={m.leafColorHex}
                bumpMap={textures.leafBump}
                bumpScale={0.018}
                roughness={0.32}
                metalness={0.04}
                clearcoat={0.5}
                clearcoatRoughness={0.26}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Brass Caliper Accent Halo Ring beneath each species specimen */}
            <mesh position={[0, -0.68, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.52, 0.565, 36]} />
              <meshBasicMaterial
                ref={(el) => {
                  ringMatRefs.current[sp.id] = el;
                }}
                color={sp.accentHex}
                transparent
                opacity={0.3}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
