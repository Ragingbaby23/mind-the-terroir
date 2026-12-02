"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { TERROIRS } from "@/data/catalog";
import { filterTerroirsByRegion, latLngToVector3 } from "@/domain/geo";
import type { MicroTerroir } from "@/domain/types";
import { useStageStore } from "@/store/stageStore";

const GLOBE_RADIUS = 1.65;
const PIN_RADIUS = 1.69;
const DEG2RAD = Math.PI / 180;

const MIN_ANGULAR_SEPARATION_DEG = 3.5;
const MAX_DISPLACEMENT_DEG = 4.5;
const RELAXATION_ITERATIONS = 14;

const COLOR_TROPICAL = "#9e4b2b";
const COLOR_EDGE = "#2c5b46";
const COLOR_SELECTED = "#1c1815";

const Z_AXIS = new THREE.Vector3(0, 0, 1);

interface PinPlacement {
  terroir: MicroTerroir;
  position: [number, number, number];
  quaternion: THREE.Quaternion;
}

function wrapLng(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

function wrapLngDelta(delta: number): number {
  return ((((delta + 180) % 360) + 360) % 360) - 180;
}

/**
 * Deterministically spreads micro-terroir pins whose geographic coordinates
 * lie within MIN_ANGULAR_SEPARATION_DEG so dense clusters (East Africa Rift,
 * Central America, Indonesian archipelago) stay legible and easy to tap.
 */
function computeSpreadPinPlacements(terroirs: MicroTerroir[]): PinPlacement[] {
  const sorted = [...terroirs].sort((a, b) => a.id.localeCompare(b.id));
  const nodes = sorted.map((terroir) => ({
    terroir,
    lat0: terroir.coordinates.lat,
    lng0: terroir.coordinates.lng,
    lat: terroir.coordinates.lat,
    lng: terroir.coordinates.lng,
    isTier1: terroir.editorialTier === "tier-1-deep",
  }));

  for (let iter = 0; iter < RELAXATION_ITERATIONS; iter++) {
    let moved = false;

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];

        const dLat = a.lat - b.lat;
        const cosLat = Math.max(0.25, Math.cos(((a.lat + b.lat) * 0.5) * DEG2RAD));
        const dLngScaled = wrapLngDelta(a.lng - b.lng) * cosLat;
        const dist = Math.hypot(dLat, dLngScaled);

        if (dist < MIN_ANGULAR_SEPARATION_DEG) {
          moved = true;
          let ux: number;
          let uy: number;

          if (dist < 1e-4) {
            const angle = ((i * 137.508 + j * 47.3) % 360) * DEG2RAD;
            ux = Math.cos(angle);
            uy = Math.sin(angle);
          } else {
            ux = dLngScaled / dist;
            uy = dLat / dist;
          }

          const overlap = MIN_ANGULAR_SEPARATION_DEG - dist;
          // Anchor flagship tier-1 pins slightly closer to their true coordinates
          const weightA = a.isTier1 === b.isTier1 ? 0.5 : a.isTier1 ? 0.38 : 0.62;
          const weightB = 1 - weightA;

          a.lat += uy * overlap * weightA;
          a.lng = wrapLng(a.lng + (ux * overlap * weightA) / cosLat);
          b.lat -= uy * overlap * weightB;
          b.lng = wrapLng(b.lng - (ux * overlap * weightB) / cosLat);
        }
      }
    }

    // Clamp drift so clusters stay anchored to their real geographic region
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const cosLat0 = Math.max(0.25, Math.cos(n.lat0 * DEG2RAD));
      const offLat = n.lat - n.lat0;
      const offLngScaled = wrapLngDelta(n.lng - n.lng0) * cosLat0;
      const drift = Math.hypot(offLat, offLngScaled);

      if (drift > MAX_DISPLACEMENT_DEG) {
        const scale = MAX_DISPLACEMENT_DEG / drift;
        n.lat = n.lat0 + offLat * scale;
        n.lng = wrapLng(n.lng0 + (offLngScaled * scale) / cosLat0);
      }

      n.lat = Math.max(-85, Math.min(85, n.lat));
    }

    if (!moved) break;
  }

  return nodes.map((node) => {
    const pos = latLngToVector3(node.lat, node.lng, PIN_RADIUS);
    const normal = new THREE.Vector3(pos.x, pos.y, pos.z).normalize();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, normal);
    return {
      terroir: node.terroir,
      position: [pos.x, pos.y, pos.z],
      quaternion,
    };
  });
}

export function GlobeScene() {
  const groupRef = useRef<THREE.Group>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const pinGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const selectedHaloRef = useRef<THREE.Mesh | null>(null);

  const regionFilter = useStageStore((s) => s.regionFilter);
  const terroirId = useStageStore((s) => s.terroirId);
  const setTerroirId = useStageStore((s) => s.setTerroirId);

  const visibleTerroirs = useMemo(
    () => filterTerroirsByRegion(TERROIRS, regionFilter),
    [regionFilter],
  );

  // Compute deterministic spread over the full catalog once so pin positions
  // remain stable across region filter toggles, then filter to visible pins.
  const allPlacementsById = useMemo(() => {
    const placements = computeSpreadPinPlacements(TERROIRS);
    const map = new Map<string, PinPlacement>();
    for (const placement of placements) {
      map.set(placement.terroir.id, placement);
    }
    return map;
  }, []);

  const visiblePlacements = useMemo(
    () =>
      visibleTerroirs
        .map((t) => allPlacementsById.get(t.id))
        .filter((p): p is PinPlacement => Boolean(p)),
    [visibleTerroirs, allPlacementsById],
  );

  // Shared geometries across 45+ pins to keep mobile draw/memory overhead low
  const sharedGeos = useMemo(() => {
    return {
      tier1Sphere: new THREE.SphereGeometry(0.048, 16, 16),
      tier2Sphere: new THREE.SphereGeometry(0.033, 14, 14),
      tier1Ring: new THREE.RingGeometry(0.064, 0.078, 24),
      pulseHalo: new THREE.SphereGeometry(0.088, 16, 16),
      hitTarget: new THREE.SphereGeometry(0.082, 8, 8),
    };
  }, []);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
      sharedGeos.tier1Sphere.dispose();
      sharedGeos.tier2Sphere.dispose();
      sharedGeos.tier1Ring.dispose();
      sharedGeos.pulseHalo.dispose();
      sharedGeos.hitTarget.dispose();
    };
  }, [sharedGeos]);

  // Equatorial Coffee Belt band (-23.5°..+23.5°) and Subtropical Edge bands (23.5°..35° N/S)
  const coffeeBeltThetaStart = (90 - 23.5) * DEG2RAD;
  const coffeeBeltThetaLen = 47 * DEG2RAD;
  const northEdgeThetaStart = (90 - 35) * DEG2RAD;
  const northEdgeThetaLen = 11.5 * DEG2RAD;
  const southEdgeThetaStart = (90 + 23.5) * DEG2RAD;
  const southEdgeThetaLen = 11.5 * DEG2RAD;

  useFrame((state, delta) => {
    const {
      scene,
      terroirId: activeTerroirId,
      reducedMotion,
    } = useStageStore.getState();
    const dt = Math.min(delta, 0.05);
    const active = scene === "globe";

    if (groupRef.current) {
      const targetScale = active ? 1 : 0.001;
      if (reducedMotion) {
        groupRef.current.scale.setScalar(targetScale);
      } else {
        easing.damp(groupRef.current.scale, "x", targetScale, 0.16, dt);
        easing.damp(groupRef.current.scale, "y", targetScale, 0.16, dt);
        easing.damp(groupRef.current.scale, "z", targetScale, 0.16, dt);
      }
      groupRef.current.visible = groupRef.current.scale.x > 0.02;

      // Subtle ambient rotation only when no specific terroir pin is focused
      if (active && !activeTerroirId && !reducedMotion) {
        groupRef.current.rotation.y += dt * 0.06;
      } else if (activeTerroirId) {
        // Align globe rotation back to 0 so camera fly-to coordinates match pin world position
        if (reducedMotion) {
          groupRef.current.rotation.y = 0;
        } else {
          easing.damp(groupRef.current.rotation, "y", 0, 0.16, dt);
        }
      }
    }

    if (!active) return;

    // Smooth per-pin hover / selection scale without triggering React re-renders
    const hoveredId = hoveredIdRef.current;
    const refs = pinGroupRefs.current;
    for (const id in refs) {
      const pinGroup = refs[id];
      if (!pinGroup) continue;
      const targetPinScale =
        id === activeTerroirId ? 1.45 : id === hoveredId ? 1.24 : 1;
      if (reducedMotion) {
        pinGroup.scale.setScalar(targetPinScale);
      } else {
        easing.damp(pinGroup.scale, "x", targetPinScale, 0.12, dt);
        pinGroup.scale.y = pinGroup.scale.x;
        pinGroup.scale.z = pinGroup.scale.x;
      }
    }

    // Selected pin pulse halo
    if (selectedHaloRef.current) {
      const mat = selectedHaloRef.current.material as THREE.MeshBasicMaterial;
      if (reducedMotion) {
        selectedHaloRef.current.scale.setScalar(1.05);
        mat.opacity = 0.3;
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3.0);
        selectedHaloRef.current.scale.setScalar(0.95 + pulse * 0.35);
        mat.opacity = 0.38 - pulse * 0.22;
      }
    }
  });

  return (
    <group ref={groupRef} scale={[0.001, 0.001, 0.001]}>
      {/* Editorial Botanical Matte Globe Sphere */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 48, 48]} />
        <meshStandardMaterial
          color="#e5dccb"
          roughness={0.82}
          metalness={0.04}
        />
      </mesh>

      {/* Cartographic Graticule Wireframe */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS + 0.004, 24, 16]} />
        <meshBasicMaterial
          color="#9e8f7b"
          wireframe
          transparent
          opacity={0.18}
        />
      </mesh>

      {/* Coffee Belt Equatorial Band (23.5°S – 23.5°N) */}
      <mesh>
        <sphereGeometry
          args={[
            GLOBE_RADIUS + 0.008,
            48,
            24,
            0,
            Math.PI * 2,
            coffeeBeltThetaStart,
            coffeeBeltThetaLen,
          ]}
        />
        <meshBasicMaterial
          color={COLOR_TROPICAL}
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Subtropical Edge Bands (23.5°–35° N/S: California, Hawaii, Taiwan, Australia) */}
      <mesh>
        <sphereGeometry
          args={[
            GLOBE_RADIUS + 0.01,
            48,
            16,
            0,
            Math.PI * 2,
            northEdgeThetaStart,
            northEdgeThetaLen,
          ]}
        />
        <meshBasicMaterial
          color={COLOR_EDGE}
          transparent
          opacity={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <sphereGeometry
          args={[
            GLOBE_RADIUS + 0.01,
            48,
            16,
            0,
            Math.PI * 2,
            southEdgeThetaStart,
            southEdgeThetaLen,
          ]}
        />
        <meshBasicMaterial
          color={COLOR_EDGE}
          transparent
          opacity={0.16}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Interactive Micro-Terroir Pins (spread for cluster legibility) */}
      {visiblePlacements.map(({ terroir, position, quaternion }) => {
        const isSelected = terroirId === terroir.id;
        const isEdge = terroir.latitudeBand === "subtropical-edge";
        const isTier1 = terroir.editorialTier === "tier-1-deep";
        const beltColor = isEdge ? COLOR_EDGE : COLOR_TROPICAL;

        return (
          <group
            key={terroir.id}
            ref={(el) => {
              if (el) {
                pinGroupRefs.current[terroir.id] = el;
              } else {
                delete pinGroupRefs.current[terroir.id];
              }
            }}
            position={position}
            quaternion={quaternion}
          >
            {/* Generous invisible hit target for easy desktop & mobile tapping */}
            <mesh
              geometry={sharedGeos.hitTarget}
              onClick={(e) => {
                e.stopPropagation();
                setTerroirId(terroir.id);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                hoveredIdRef.current = terroir.id;
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                if (hoveredIdRef.current === terroir.id) {
                  hoveredIdRef.current = null;
                  document.body.style.cursor = "auto";
                }
              }}
            >
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Visible pin head: tier-1-deep flagship vs tier-2-summary compact */}
            <mesh
              geometry={
                isTier1 ? sharedGeos.tier1Sphere : sharedGeos.tier2Sphere
              }
            >
              <meshStandardMaterial
                color={isSelected ? COLOR_SELECTED : beltColor}
                emissive={isSelected ? beltColor : "#000000"}
                emissiveIntensity={isSelected ? 0.45 : 0}
                roughness={0.32}
                metalness={0.05}
              />
            </mesh>

            {/* Subtle tangent outer ring for tier-1-deep flagship terroirs */}
            {isTier1 && (
              <mesh
                geometry={sharedGeos.tier1Ring}
                position={[0, 0, -0.012]}
              >
                <meshBasicMaterial
                  color={isSelected ? COLOR_SELECTED : beltColor}
                  transparent
                  opacity={isSelected ? 0.78 : 0.52}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}

            {/* Animated pulse halo on selected pin */}
            {isSelected && (
              <mesh ref={selectedHaloRef} geometry={sharedGeos.pulseHalo}>
                <meshBasicMaterial
                  color={beltColor}
                  transparent
                  opacity={0.32}
                  depthWrite={false}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}
