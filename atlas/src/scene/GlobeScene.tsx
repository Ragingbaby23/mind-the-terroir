"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import type { GeometryCollection, Topology } from "topojson-specification";
import { TERROIRS } from "@/data/catalog";
import { filterTerroirsByRegion, latLngToVector3 } from "@/domain/geo";
import type { Locale, MicroTerroir } from "@/domain/types";
import {
  buildCoffeeCountryBandMap,
  createCountryBorderGeometry,
  createGlobeAtlasTextures,
  disposeGlobeAtlasTextures,
  extractCountryPolygons,
  type CountryPolygonFeature,
  type GlobeAtlasTextures,
} from "@/scene/geometry/globeCartography";
import {
  atmosphereFragmentShader,
  atmosphereVertexShader,
  createAtmosphereUniforms,
} from "@/scene/shaders/atmosphereShader";
import { useStageStore } from "@/store/stageStore";

const GLOBE_RADIUS = 1.65;
const PIN_RADIUS = 1.7;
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
          const weightA = a.isTier1 === b.isTier1 ? 0.5 : a.isTier1 ? 0.38 : 0.62;
          const weightB = 1 - weightA;

          a.lat += uy * overlap * weightA;
          a.lng = wrapLng(a.lng + (ux * overlap * weightA) / cosLat);
          b.lat -= uy * overlap * weightB;
          b.lng = wrapLng(b.lng - (ux * overlap * weightB) / cosLat);
        }
      }
    }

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

interface CartographyState {
  countries: CountryPolygonFeature[];
  textures: GlobeAtlasTextures | null;
  worldBorderGeo: THREE.BufferGeometry;
  coffeeBorderGeo: THREE.BufferGeometry;
}

export function GlobeScene() {
  const pathname = usePathname();
  const locale: Locale = pathname?.startsWith("/id") ? "id" : "en";

  const groupRef = useRef<THREE.Group>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const pinGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const selectedHaloRef = useRef<THREE.Mesh | null>(null);

  const activeScene = useStageStore((s) => s.scene);
  const regionFilter = useStageStore((s) => s.regionFilter);
  const terroirId = useStageStore((s) => s.terroirId);
  const setTerroirId = useStageStore((s) => s.setTerroirId);

  // Discrete pointer hover state only (never updated inside useFrame)
  const [hoveredTerroirId, setHoveredTerroirId] = useState<string | null>(null);
  const [cartography, setCartography] = useState<CartographyState | null>(null);

  const atmosphereUniforms = useMemo(() => createAtmosphereUniforms(), []);
  const coffeeBands = useMemo(() => buildCoffeeCountryBandMap(TERROIRS), []);

  // Dynamically load Natural Earth 110m countries TopoJSON so Hero/Process First Load JS stays lean
  useEffect(() => {
    let cancelled = false;
    let built: CartographyState | null = null;

    import("world-atlas/countries-110m.json")
      .then((mod) => {
        if (cancelled) return;
        const topology = (mod.default ?? mod) as unknown as Topology<{
          countries: GeometryCollection<{ name?: string }>;
        }>;
        const countries = extractCountryPolygons(topology);
        const coffeeCountries = countries.filter(
          (c) => Boolean(c.alpha2 && coffeeBands[c.alpha2]),
        );

        const textures = createGlobeAtlasTextures(countries, coffeeBands);
        const worldBorderGeo = createCountryBorderGeometry(
          countries,
          GLOBE_RADIUS + 0.003,
        );
        const coffeeBorderGeo = createCountryBorderGeometry(
          coffeeCountries,
          GLOBE_RADIUS + 0.006,
        );

        built = {
          countries,
          textures,
          worldBorderGeo,
          coffeeBorderGeo,
        };
        setCartography(built);
      })
      .catch(() => {
        // Fallback smoothly to base editorial sphere if chunk fails
      });

    return () => {
      cancelled = true;
      if (built) {
        disposeGlobeAtlasTextures(built.textures);
        built.worldBorderGeo.dispose();
        built.coffeeBorderGeo.dispose();
      }
    };
  }, [coffeeBands]);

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

  // Highlighted 3D vector border of the currently focused or hovered country
  const focusTerroirId = hoveredTerroirId ?? terroirId;
  const focusedCountryCode = useMemo(() => {
    if (!focusTerroirId) return null;
    return allPlacementsById.get(focusTerroirId)?.terroir.countryCode ?? null;
  }, [focusTerroirId, allPlacementsById]);

  const selectedCountryBorderGeo = useMemo(() => {
    if (!cartography || !focusedCountryCode) return null;
    const matched = cartography.countries.filter(
      (c) => c.alpha2 === focusedCountryCode,
    );
    if (matched.length === 0) return null;
    return createCountryBorderGeometry(matched, GLOBE_RADIUS + 0.011);
  }, [cartography, focusedCountryCode]);

  useEffect(() => {
    return () => {
      selectedCountryBorderGeo?.dispose();
    };
  }, [selectedCountryBorderGeo]);

  // Shared geometries across 46 pins to keep mobile draw/memory overhead low
  const sharedGeos = useMemo(() => {
    return {
      tier1Head: new THREE.SphereGeometry(0.044, 18, 18),
      tier2Head: new THREE.SphereGeometry(0.031, 14, 14),
      pinStalk: new THREE.CylinderGeometry(0.007, 0.003, 0.056, 8),
      tier1Ring: new THREE.RingGeometry(0.058, 0.072, 24),
      pulseHalo: new THREE.SphereGeometry(0.088, 16, 16),
      hitTarget: new THREE.SphereGeometry(0.085, 8, 8),
    };
  }, []);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
      sharedGeos.tier1Head.dispose();
      sharedGeos.tier2Head.dispose();
      sharedGeos.pinStalk.dispose();
      sharedGeos.tier1Ring.dispose();
      sharedGeos.pulseHalo.dispose();
      sharedGeos.hitTarget.dispose();
    };
  }, [sharedGeos]);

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

      // Subtle ambient rotation only when no specific terroir pin is focused or hovered
      if (active && !activeTerroirId && !hoveredIdRef.current && !reducedMotion) {
        groupRef.current.rotation.y += dt * 0.05;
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
        id === activeTerroirId ? 1.42 : id === hoveredId ? 1.24 : 1;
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
      {/* Editorial Cartographic Earth Sphere (177 Sovereign Countries, Oceans, Tropics & Typography) */}
      <mesh receiveShadow>
        <sphereGeometry args={[GLOBE_RADIUS, 64, 64]} />
        <meshStandardMaterial
          key={cartography?.textures ? "cartographic-atlas" : "fallback-base"}
          color={cartography?.textures ? "#ffffff" : "#e5dccb"}
          map={cartography?.textures?.albedoMap ?? null}
          bumpMap={cartography?.textures?.bumpMap ?? null}
          bumpScale={0.022}
          roughnessMap={cartography?.textures?.roughnessMap ?? null}
          roughness={cartography?.textures ? 0.94 : 0.82}
          metalness={0.05}
        />
      </mesh>

      {/* Vector-Sharp 3D World Country Borders (All 177 Nations) */}
      {cartography && (
        <lineSegments geometry={cartography.worldBorderGeo}>
          <lineBasicMaterial
            color="#8e8271"
            transparent
            opacity={0.34}
            depthWrite={false}
          />
        </lineSegments>
      )}

      {/* Highlighted 3D Vector Borders for All 32 Coffee-Producing Nations */}
      {cartography && (
        <lineSegments geometry={cartography.coffeeBorderGeo}>
          <lineBasicMaterial
            color="#8a4024"
            transparent
            opacity={0.72}
            depthWrite={false}
          />
        </lineSegments>
      )}

      {/* Active Glowing 3D Vector Outline for Hovered or Selected Country */}
      {selectedCountryBorderGeo && (
        <lineSegments geometry={selectedCountryBorderGeo}>
          <lineBasicMaterial
            color="#1c1815"
            transparent
            opacity={0.95}
            depthWrite={false}
          />
        </lineSegments>
      )}

      {/* Soft Editorial Atmospheric Limb Glow */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS * 1.042, 48, 48]} />
        <shaderMaterial
          uniforms={atmosphereUniforms}
          vertexShader={atmosphereVertexShader}
          fragmentShader={atmosphereFragmentShader}
          transparent
          depthWrite={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Interactive Micro-Terroir Map-Tack Pins (46 Global Terroirs across 32 Countries) */}
      {visiblePlacements.map(({ terroir, position, quaternion }) => {
        const isSelected = terroirId === terroir.id;
        const isHovered = hoveredTerroirId === terroir.id;
        const isEdge = terroir.latitudeBand === "subtropical-edge";
        const isTier1 = terroir.editorialTier === "tier-1-deep";
        const beltColor = isEdge ? COLOR_EDGE : COLOR_TROPICAL;
        const showTooltip = activeScene === "globe" && (isHovered || isSelected);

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
                setHoveredTerroirId(terroir.id);
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                if (hoveredIdRef.current === terroir.id) {
                  hoveredIdRef.current = null;
                  setHoveredTerroirId(null);
                  document.body.style.cursor = "auto";
                }
              }}
            >
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Slender brass/espresso pin stalk anchored into the landmass */}
            <mesh
              geometry={sharedGeos.pinStalk}
              position={[0, 0, -0.028]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <meshStandardMaterial
                color={isSelected ? COLOR_SELECTED : "#5e4b3c"}
                roughness={0.35}
                metalness={0.65}
              />
            </mesh>

            {/* Glossy jewel pin head: tier-1-deep flagship vs tier-2-summary compact */}
            <mesh
              geometry={
                isTier1 ? sharedGeos.tier1Head : sharedGeos.tier2Head
              }
            >
              <meshPhysicalMaterial
                color={isSelected ? COLOR_SELECTED : beltColor}
                emissive={isSelected ? beltColor : "#000000"}
                emissiveIntensity={isSelected ? 0.45 : 0}
                roughness={0.24}
                metalness={0.08}
                clearcoat={0.75}
                clearcoatRoughness={0.18}
              />
            </mesh>

            {/* Crisp tangent anchor ring on the surface for tier-1-deep flagship terroirs */}
            {isTier1 && (
              <mesh
                geometry={sharedGeos.tier1Ring}
                position={[0, 0, -0.044]}
              >
                <meshBasicMaterial
                  color={isSelected ? COLOR_SELECTED : beltColor}
                  transparent
                  opacity={isSelected ? 0.85 : 0.62}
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

            {/* Crisp Editorial 3D Floating Label on Hover or Selection */}
            {showTooltip && (
              <Html
                position={[0, 0, 0.12]}
                center
                distanceFactor={5.2}
                style={{ pointerEvents: "none" }}
              >
                <div className="whitespace-nowrap rounded-full border border-[#2c2520]/20 bg-[#faf6ee]/95 px-2.5 py-1 shadow-md backdrop-blur-sm">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-tight text-[#1c1815]">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: beltColor }}
                    />
                    <span>{terroir.regionName[locale]}</span>
                    <span className="font-normal text-[#786a5c]">·</span>
                    <span className="font-medium text-[#5e5144]">
                      {terroir.countryName[locale]}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[9.5px] font-medium tracking-wide text-[#857566]">
                    {terroir.elevationMasl[0].toLocaleString()}–
                    {terroir.elevationMasl[1].toLocaleString()} masl ·{" "}
                    {terroir.countryCode}
                  </div>
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
