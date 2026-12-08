"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import type { GeometryCollection, Topology } from "topojson-specification";
import { TERROIRS } from "@/data/catalog";
import {
  computeGeodesicArcSamples,
  elevationToPinStalkLength,
  filterTerroirsByRegion,
  latLngToVector3,
  type Vec3Tuple,
} from "@/domain/geo";
import type { Locale, MicroTerroir } from "@/domain/types";
import {
  buildCoffeeCountryBandMap,
  createCountryBorderGeometry,
  createGeodesicArcGeometry,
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
import {
  cloudLayerFragmentShader,
  cloudLayerVertexShader,
  createCloudLayerUniforms,
} from "@/scene/shaders/cloudLayerShader";
import { useStageStore } from "@/store/stageStore";

const GLOBE_RADIUS = 1.65;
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
  lat: number;
  lng: number;
  stalkLength: number;
  surfacePosition: [number, number, number];
  quaternion: THREE.Quaternion;
}

interface GeodesicArcRenderItem {
  key: string;
  geometry: THREE.BufferGeometry;
  samples: Vec3Tuple[];
  isPrimaryFlight: boolean;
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
    const pos = latLngToVector3(node.lat, node.lng, GLOBE_RADIUS + 0.004);
    const normal = new THREE.Vector3(pos.x, pos.y, pos.z).normalize();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, normal);
    return {
      terroir: node.terroir,
      lat: node.lat,
      lng: node.lng,
      stalkLength: elevationToPinStalkLength(node.terroir.elevationMasl),
      surfacePosition: [pos.x, pos.y, pos.z],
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
  const { gl } = useThree();

  const groupRef = useRef<THREE.Group>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const pinGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const selectedHaloRef = useRef<THREE.Mesh | null>(null);
  const rippleRingARef = useRef<THREE.Mesh | null>(null);
  const rippleRingBRef = useRef<THREE.Mesh | null>(null);
  const selectedBorderMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const arcPulseRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tooltipAnchorRef = useRef<THREE.Group | null>(null);

  const activeScene = useStageStore((s) => s.scene);
  const regionFilter = useStageStore((s) => s.regionFilter);
  const terroirId = useStageStore((s) => s.terroirId);
  const previousTerroirId = useStageStore((s) => s.previousTerroirId);
  const globeShowArcs = useStageStore((s) => s.globeShowArcs);
  const setTerroirId = useStageStore((s) => s.setTerroirId);

  // Discrete pointer hover state only (never updated inside useFrame)
  const [hoveredTerroirId, setHoveredTerroirId] = useState<string | null>(null);
  const [cartography, setCartography] = useState<CartographyState | null>(null);

  const atmosphereUniforms = useMemo(() => createAtmosphereUniforms(), []);
  const cloudUniforms = useMemo(() => createCloudLayerUniforms(), []);
  const coffeeBands = useMemo(() => buildCoffeeCountryBandMap(TERROIRS), []);

  // Dynamically load Natural Earth 50m (241 territories, crisp archipelagos & islands)
  // only when Globe mounts so Hero/Process First Load JS stays lean
  useEffect(() => {
    let cancelled = false;
    let built: CartographyState | null = null;
    const maxTexSize = gl?.capabilities?.maxTextureSize ?? 2048;

    import("world-atlas/countries-50m.json")
      .then((mod) => {
        if (cancelled) return;
        const topology = (mod.default ?? mod) as unknown as Topology<{
          countries: GeometryCollection<{ name?: string }>;
        }>;
        const countries = extractCountryPolygons(topology);
        const coffeeCountries = countries.filter(
          (c) => Boolean(c.alpha2 && coffeeBands[c.alpha2]),
        );

        const textures = createGlobeAtlasTextures(countries, coffeeBands, maxTexSize);
        const worldBorderGeo = createCountryBorderGeometry(
          countries,
          GLOBE_RADIUS + 0.003,
          0.35,
        );
        const coffeeBorderGeo = createCountryBorderGeometry(
          coffeeCountries,
          GLOBE_RADIUS + 0.0065,
          0.15,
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
  }, [coffeeBands, gl]);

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

  // Highlighted 3D vector border & persistent single-portal tooltip target
  const focusTerroirId = hoveredTerroirId ?? terroirId;
  const focusedPlacement = useMemo(
    () => (focusTerroirId ? allPlacementsById.get(focusTerroirId) ?? null : null),
    [focusTerroirId, allPlacementsById],
  );
  const focusedCountryCode = focusedPlacement?.terroir.countryCode ?? null;
  const tooltipWorldPosition = useMemo<[number, number, number]>(() => {
    if (!focusedPlacement) return [0, 0, GLOBE_RADIUS + 0.25];
    const tip = latLngToVector3(
      focusedPlacement.lat,
      focusedPlacement.lng,
      GLOBE_RADIUS + focusedPlacement.stalkLength + 0.14,
    );
    return [tip.x, tip.y, tip.z];
  }, [focusedPlacement]);

  const selectedCountryBorderGeo = useMemo(() => {
    if (!cartography || !focusedCountryCode) return null;
    const matched = cartography.countries.filter(
      (c) => c.alpha2 === focusedCountryCode,
    );
    if (matched.length === 0) return null;
    return createCountryBorderGeometry(matched, GLOBE_RADIUS + 0.0115, 0.08);
  }, [cartography, focusedCountryCode]);

  useEffect(() => {
    return () => {
      selectedCountryBorderGeo?.dispose();
    };
  }, [selectedCountryBorderGeo]);

  // Build 3D Geodesic Great-Circle Arcs connecting the active terroir to:
  // 1) Hovered target or previously visited origin (primary golden flight arc), and
  // 2) Up to 3 cross-regional peer terroirs sharing a signature coffee process!
  const geodesicArcs = useMemo<GeodesicArcRenderItem[]>(() => {
    if (!globeShowArcs) return [];
    const anchorId = terroirId ?? hoveredTerroirId;
    if (!anchorId) return [];
    const anchor = allPlacementsById.get(anchorId);
    if (!anchor) return [];

    const items: GeodesicArcRenderItem[] = [];
    const seenTargets = new Set<string>([anchorId]);

    const addArc = (targetId: string, isPrimaryFlight: boolean) => {
      if (seenTargets.has(targetId)) return;
      const target = allPlacementsById.get(targetId);
      if (!target) return;
      seenTargets.add(targetId);
      const samples = computeGeodesicArcSamples(
        { lat: anchor.lat, lng: anchor.lng },
        { lat: target.lat, lng: target.lng },
        GLOBE_RADIUS + 0.014,
        44,
        isPrimaryFlight ? 0.56 : 0.44,
      );
      items.push({
        key: `${anchorId}->${targetId}`,
        geometry: createGeodesicArcGeometry(samples),
        samples,
        isPrimaryFlight,
      });
    };

    if (terroirId && hoveredTerroirId && hoveredTerroirId !== terroirId) {
      addArc(hoveredTerroirId, true);
    } else if (terroirId && previousTerroirId && previousTerroirId !== terroirId) {
      addArc(previousTerroirId, true);
    }

    // Add up to 3 cross-origin peers sharing a signature process
    const anchorProcs = new Set(anchor.terroir.signatureProcessIds);
    const peers = TERROIRS.filter(
      (t) =>
        !seenTargets.has(t.id) &&
        t.countryCode !== anchor.terroir.countryCode &&
        t.signatureProcessIds.some((pid) => anchorProcs.has(pid)),
    );
    // Prefer diverse macro-regions for visual storytelling across the Coffee Belt
    const pickedRegions = new Set<string>([anchor.terroir.macroRegion]);
    const orderedPeers = [
      ...peers.filter((p) => !pickedRegions.has(p.macroRegion)),
      ...peers.filter((p) => pickedRegions.has(p.macroRegion)),
    ];
    for (const peer of orderedPeers) {
      if (items.length >= 4) break;
      addArc(peer.id, false);
    }

    return items;
  }, [allPlacementsById, globeShowArcs, hoveredTerroirId, previousTerroirId, terroirId]);

  useEffect(() => {
    return () => {
      geodesicArcs.forEach((arc) => arc.geometry.dispose());
    };
  }, [geodesicArcs]);

  // Shared geometries across 46 pins to keep mobile draw/memory overhead low
  const sharedGeos = useMemo(() => {
    return {
      tier1Head: new THREE.SphereGeometry(0.043, 18, 18),
      tier2Head: new THREE.SphereGeometry(0.03, 14, 14),
      // Unit-length cylinder scaled along Y by each terroir's elevation stalkLength
      pinStalkUnit: new THREE.CylinderGeometry(0.0068, 0.0028, 1, 8),
      tier1Ring: new THREE.RingGeometry(0.056, 0.072, 24),
      rippleRing: new THREE.RingGeometry(0.052, 0.064, 32),
      pulseHalo: new THREE.SphereGeometry(0.084, 16, 16),
      hitTarget: new THREE.SphereGeometry(0.09, 8, 8),
      arcBead: new THREE.SphereGeometry(0.024, 12, 12),
    };
  }, []);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
      sharedGeos.tier1Head.dispose();
      sharedGeos.tier2Head.dispose();
      sharedGeos.pinStalkUnit.dispose();
      sharedGeos.tier1Ring.dispose();
      sharedGeos.rippleRing.dispose();
      sharedGeos.pulseHalo.dispose();
      sharedGeos.hitTarget.dispose();
      sharedGeos.arcBead.dispose();
    };
  }, [sharedGeos]);

  useFrame((state, delta) => {
    const {
      scene,
      terroirId: activeTerroirId,
      globeAutoRotate,
      globeShowClouds,
      reducedMotion,
    } = useStageStore.getState();
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const active = scene === "globe";

    // Update subtle trade-wind cloud layer
    cloudUniforms.uTime.value = reducedMotion ? 0 : t;
    easing.damp(
      cloudUniforms.uOpacity,
      "value",
      active && globeShowClouds ? 0.15 : 0,
      0.22,
      dt,
    );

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

      // Subtle ambient rotation only when auto-rotate is enabled and no pin is focused/hovered
      if (
        active &&
        globeAutoRotate &&
        !activeTerroirId &&
        !hoveredIdRef.current &&
        !reducedMotion
      ) {
        groupRef.current.rotation.y += dt * 0.055;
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

    // Gentle luminous pulse on active country 3D border
    if (selectedBorderMatRef.current) {
      selectedBorderMatRef.current.opacity = reducedMotion
        ? 0.92
        : 0.78 + 0.2 * (0.5 + 0.5 * Math.sin(t * 2.8));
    }

    // Smooth per-pin hover / selection scale without triggering React re-renders
    const hoveredId = hoveredIdRef.current;
    const refs = pinGroupRefs.current;
    for (const id in refs) {
      const pinGroup = refs[id];
      if (!pinGroup) continue;
      const targetPinScale =
        id === activeTerroirId ? 1.32 : id === hoveredId ? 1.18 : 1;
      if (reducedMotion) {
        pinGroup.scale.setScalar(targetPinScale);
      } else {
        easing.damp(pinGroup.scale, "x", targetPinScale, 0.12, dt);
        pinGroup.scale.y = pinGroup.scale.x;
        pinGroup.scale.z = pinGroup.scale.x;
      }
    }

    // Selected pin jewel halo + staggered surface radar ripple rings
    if (selectedHaloRef.current) {
      const mat = selectedHaloRef.current.material as THREE.MeshBasicMaterial;
      if (reducedMotion) {
        selectedHaloRef.current.scale.setScalar(1.05);
        mat.opacity = 0.28;
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.0);
        selectedHaloRef.current.scale.setScalar(0.95 + pulse * 0.34);
        mat.opacity = 0.36 - pulse * 0.2;
      }
    }

    const animateRipple = (mesh: THREE.Mesh | null, phaseOffset: number) => {
      if (!mesh) return;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      if (reducedMotion) {
        mesh.scale.setScalar(1.45);
        mat.opacity = 0.38;
        return;
      }
      const p = (t * 0.52 + phaseOffset) % 1;
      mesh.scale.setScalar(0.85 + p * 2.55);
      mat.opacity = (1 - p) * (1 - p) * 0.65;
    };
    animateRipple(rippleRingARef.current, 0);
    animateRipple(rippleRingBRef.current, 0.5);

    // Animate golden light-pulse beads gliding smoothly along each geodesic arc
    for (let i = 0; i < geodesicArcs.length; i += 1) {
      const bead = arcPulseRefs.current[i];
      const arc = geodesicArcs[i];
      if (!bead || !arc || arc.samples.length < 2) continue;

      const speed = arc.isPrimaryFlight ? 0.36 : 0.24;
      const u = reducedMotion ? 0.5 : (t * speed + i * 0.27) % 1;
      const exactIdx = u * (arc.samples.length - 1);
      const lo = Math.floor(exactIdx);
      const hi = Math.min(arc.samples.length - 1, lo + 1);
      const frac = exactIdx - lo;
      const p0 = arc.samples[lo];
      const p1 = arc.samples[hi];

      bead.position.set(
        p0.x + (p1.x - p0.x) * frac,
        p0.y + (p1.y - p0.y) * frac,
        p0.z + (p1.z - p0.z) * frac,
      );
      const env = Math.sin(u * Math.PI);
      bead.scale.setScalar((arc.isPrimaryFlight ? 1.15 : 0.82) * (0.45 + 0.65 * env));
    }
  });

  return (
    <group ref={groupRef} scale={[0.001, 0.001, 0.001]}>
      {/* Editorial Cartographic Earth Sphere (Natural Earth 50m, 241 Territories, Highland Relief & Bathymetry) */}
      <mesh receiveShadow>
        <sphereGeometry args={[GLOBE_RADIUS, 72, 72]} />
        <meshStandardMaterial
          key={cartography?.textures ? "cartographic-atlas-50m" : "fallback-base"}
          color={cartography?.textures ? "#ffffff" : "#e5dccb"}
          map={cartography?.textures?.albedoMap ?? null}
          bumpMap={cartography?.textures?.bumpMap ?? null}
          bumpScale={0.028}
          roughnessMap={cartography?.textures?.roughnessMap ?? null}
          roughness={cartography?.textures ? 0.94 : 0.82}
          metalness={0.05}
        />
      </mesh>

      {/* Vector-Sharp 3D World Country Borders (All 241 Territories) */}
      {cartography && (
        <lineSegments geometry={cartography.worldBorderGeo}>
          <lineBasicMaterial
            color="#8a7e6e"
            transparent
            opacity={0.32}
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
            opacity={0.74}
            depthWrite={false}
          />
        </lineSegments>
      )}

      {/* Active Glowing 3D Vector Outline for Hovered or Selected Country */}
      {selectedCountryBorderGeo && (
        <lineSegments geometry={selectedCountryBorderGeo}>
          <lineBasicMaterial
            ref={selectedBorderMatRef}
            color="#1c1815"
            transparent
            opacity={0.94}
            depthWrite={false}
          />
        </lineSegments>
      )}

      {/* Subtle Procedural Trade-Wind Cloud Layer (Toggleable, Legibility-Preserving) */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS * 1.015, 48, 48]} />
        <shaderMaterial
          uniforms={cloudUniforms}
          vertexShader={cloudLayerVertexShader}
          fragmentShader={cloudLayerFragmentShader}
          transparent
          depthWrite={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Soft Editorial Directional Atmospheric Limb Glow */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS * 1.045, 48, 48]} />
        <shaderMaterial
          uniforms={atmosphereUniforms}
          vertexShader={atmosphereVertexShader}
          fragmentShader={atmosphereFragmentShader}
          transparent
          depthWrite={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Elevated 3D Geodesic Origin Arcs & Animated Light-Pulse Beads */}
      {geodesicArcs.map((arc, idx) => (
        <group key={arc.key}>
          <lineSegments geometry={arc.geometry}>
            <lineBasicMaterial
              color={arc.isPrimaryFlight ? "#b55228" : "#2c5b46"}
              transparent
              opacity={arc.isPrimaryFlight ? 0.78 : 0.44}
              depthWrite={false}
            />
          </lineSegments>
          <mesh
            ref={(el) => {
              arcPulseRefs.current[idx] = el;
            }}
            geometry={sharedGeos.arcBead}
          >
            <meshBasicMaterial
              color={arc.isPrimaryFlight ? "#e5a04d" : "#78b79a"}
              transparent
              opacity={0.92}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      {/* Interactive Micro-Terroir Map-Tack Pins (46 Global Terroirs with Elevation-Scaled Stems) */}
      {visiblePlacements.map(({ terroir, surfacePosition, stalkLength, quaternion }) => {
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
            position={surfacePosition}
            quaternion={quaternion}
          >
            {/* Generous invisible hit target centered on the pin head */}
            <mesh
              geometry={sharedGeos.hitTarget}
              position={[0, 0, stalkLength]}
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

            {/* Elevation-Proportional Brass/Espresso Pin Stalk Anchored at Surface */}
            <mesh
              geometry={sharedGeos.pinStalkUnit}
              position={[0, 0, stalkLength * 0.5]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[1, stalkLength, 1]}
            >
              <meshStandardMaterial
                color={isSelected ? COLOR_SELECTED : "#695240"}
                roughness={0.32}
                metalness={0.68}
              />
            </mesh>

            {/* Glossy Jewel Pin Head atop Elevation Spire */}
            <mesh
              geometry={isTier1 ? sharedGeos.tier1Head : sharedGeos.tier2Head}
              position={[0, 0, stalkLength]}
            >
              <meshPhysicalMaterial
                color={isSelected ? COLOR_SELECTED : beltColor}
                emissive={isSelected ? beltColor : "#000000"}
                emissiveIntensity={isSelected ? 0.5 : 0}
                roughness={0.22}
                metalness={0.08}
                clearcoat={0.78}
                clearcoatRoughness={0.16}
              />
            </mesh>

            {/* Crisp Tangent Anchor Ring on the Globe Surface for Flagship Tier-1 Terroirs */}
            {isTier1 && (
              <mesh geometry={sharedGeos.tier1Ring} position={[0, 0, 0.004]}>
                <meshBasicMaterial
                  color={isSelected ? COLOR_SELECTED : beltColor}
                  transparent
                  opacity={isSelected ? 0.88 : 0.62}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}

            {/* Animated Dual Expanding Surface Ripples & Jewel Halo on Selected Pin */}
            {isSelected && (
              <>
                <mesh
                  ref={selectedHaloRef}
                  geometry={sharedGeos.pulseHalo}
                  position={[0, 0, stalkLength]}
                >
                  <meshBasicMaterial
                    color={beltColor}
                    transparent
                    opacity={0.32}
                    depthWrite={false}
                  />
                </mesh>
                <mesh
                  ref={rippleRingARef}
                  geometry={sharedGeos.rippleRing}
                  position={[0, 0, 0.006]}
                >
                  <meshBasicMaterial
                    color={beltColor}
                    transparent
                    opacity={0.55}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
                <mesh
                  ref={rippleRingBRef}
                  geometry={sharedGeos.rippleRing}
                  position={[0, 0, 0.006]}
                >
                  <meshBasicMaterial
                    color={beltColor}
                    transparent
                    opacity={0.45}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Single Persistent Crisp-Pixel Floating Pin Callout (never unmounts, zero React 19 portal races) */}
      <group ref={tooltipAnchorRef} position={tooltipWorldPosition}>
        <Html
          center
          zIndexRange={[15, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`-translate-y-4 whitespace-nowrap rounded-full border border-[#2c2520]/20 bg-[#faf6ee]/95 px-2.5 py-1 shadow-md backdrop-blur-sm transition-opacity duration-150 ease-out ${
              activeScene === "globe" && focusedPlacement
                ? "opacity-100"
                : "opacity-0"
            }`}
          >
            {focusedPlacement ? (
              <>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-tight text-[#1c1815]">
                  <span
                    className="inline-block h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        focusedPlacement.terroir.latitudeBand === "subtropical-edge"
                          ? COLOR_EDGE
                          : COLOR_TROPICAL,
                    }}
                  />
                  <span>{focusedPlacement.terroir.regionName[locale]}</span>
                  <span className="font-normal text-[#786a5c]">·</span>
                  <span className="font-medium text-[#5e5144]">
                    {focusedPlacement.terroir.countryName[locale]}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[9.5px] font-medium tracking-wide text-[#756657] tabular-nums">
                  {focusedPlacement.terroir.elevationMasl[0].toLocaleString()}–
                  {focusedPlacement.terroir.elevationMasl[1].toLocaleString()} masl ·{" "}
                  {Math.abs(focusedPlacement.terroir.coordinates.lat).toFixed(1)}°
                  {focusedPlacement.terroir.coordinates.lat >= 0 ? "N" : "S"} ·{" "}
                  {focusedPlacement.terroir.countryCode}
                </div>
              </>
            ) : null}
          </div>
        </Html>
      </group>
    </group>
  );
}
