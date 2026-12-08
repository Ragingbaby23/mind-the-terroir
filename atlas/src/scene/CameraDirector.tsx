"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { easing } from "maath";
import { getTerroirById } from "@/data/catalog";
import {
  cameraPositionForLatLng,
  interpolateSphericalCameraPosition,
} from "@/domain/geo";
import { useStageStore } from "@/store/stageStore";

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Computes stage-aware camera framing for the 6 coffee processing stages so each
 * botanical layer, bioreactor rig, drying table, and center-cut reveal has optimal framing.
 */
function cameraPositionForProcessStage(
  stageIndex: 0 | 1 | 2 | 3 | 4 | 5,
): [number, number, number] {
  switch (stageIndex) {
    case 0:
      return [0, 0.22, 5.65]; // Harvest cherry + glossy Arabica leaf with clear TopNav headroom
    case 1:
      return [0, 0.2, 5.75]; // Depulping peel & flesh reveal
    case 2:
    case 3:
      return [0, 0.28, 6.45]; // Full bioreactor dome, pressure needle, valve & microbial swarm
    case 4:
      return [0, 0.72, 6.0]; // Elevated oblique view of raised bamboo drying table & vapor wisps
    case 5:
      return [0, 0.14, 5.1]; // Botanical macro cutaway for S-curved center-cut bean
  }
}

export function CameraDirector() {
  const { camera } = useThree();
  const isInteractingRef = useRef(false);
  const lastTargetKeyRef = useRef("");

  // Great-circle spherical flight state for smooth Globe transitions (zero React re-renders)
  const flightActiveRef = useRef(false);
  const flightElapsedRef = useRef(0);
  const flightDurationRef = useRef(1.15);
  const flightStartRef = useRef<[number, number, number]>([0, 0.3, 4.7]);
  const flightEndRef = useRef<[number, number, number]>([0, 0.3, 4.7]);

  useEffect(() => {
    const cancelAutoFlight = () => {
      flightActiveRef.current = false;
    };
    const onDown = () => {
      isInteractingRef.current = true;
      cancelAutoFlight();
    };
    const onUp = () => {
      isInteractingRef.current = false;
    };
    const onWheel = () => {
      cancelAutoFlight();
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  useFrame((_, delta) => {
    const {
      scene,
      terroirId,
      stageIndex,
      varietiesViewMode,
      selectedSpeciesId,
      reducedMotion,
    } = useStageStore.getState();
    const targetKey =
      scene === "globe"
        ? `globe:${terroirId ?? "overview"}`
        : scene === "process"
          ? `process:${stageIndex}`
          : scene === "varieties"
            ? `varieties:${varietiesViewMode}:${varietiesViewMode === "focus" ? selectedSpeciesId : "all"}`
            : "hero";

    // User always owns the camera during active pointer drag
    if (isInteractingRef.current) {
      lastTargetKeyRef.current = targetKey;
      return;
    }

    let desiredPos: [number, number, number] = [0, 0.3, 4.7];
    if (scene === "globe") {
      const selected = terroirId ? getTerroirById(terroirId) : undefined;
      if (selected) {
        desiredPos = cameraPositionForLatLng(
          selected.coordinates.lat,
          selected.coordinates.lng,
          4.1,
        );
      } else {
        desiredPos = [0.6, 0.9, 4.8];
      }
    } else if (scene === "process") {
      desiredPos = cameraPositionForProcessStage(stageIndex);
    } else if (scene === "varieties") {
      desiredPos =
        varietiesViewMode === "compare-all" ? [0, 0.68, 8.6] : [0, 0.44, 4.95];
    }

    const dt = Math.min(delta, 0.05);

    // Trigger a fresh transition whenever the semantic camera target changes
    if (lastTargetKeyRef.current !== targetKey) {
      if (reducedMotion) {
        camera.position.set(desiredPos[0], desiredPos[1], desiredPos[2]);
        camera.lookAt(0, 0, 0);
        flightActiveRef.current = false;
        lastTargetKeyRef.current = targetKey;
        return;
      }

      if (scene === "globe") {
        // Launch true great-circle spherical arc flight (never clips through Earth)
        flightStartRef.current = [
          camera.position.x,
          camera.position.y,
          camera.position.z,
        ];
        flightEndRef.current = desiredPos;
        flightElapsedRef.current = 0;

        // Scale duration organically by angular hop distance (0.65s short -> 1.35s cross-ocean)
        const r0 = Math.hypot(...flightStartRef.current) || 1;
        const r1 = Math.hypot(...desiredPos) || 1;
        const dot = Math.max(
          -1,
          Math.min(
            1,
            (flightStartRef.current[0] * desiredPos[0] +
              flightStartRef.current[1] * desiredPos[1] +
              flightStartRef.current[2] * desiredPos[2]) /
              (r0 * r1),
          ),
        );
        const angularFrac = Math.acos(dot) / Math.PI;
        flightDurationRef.current = 0.65 + angularFrac * 0.72;
        flightActiveRef.current = true;
        lastTargetKeyRef.current = targetKey;
      } else {
        // Smooth critically-damped glide for Hero & Process stages
        flightActiveRef.current = false;
        const dist = Math.hypot(
          camera.position.x - desiredPos[0],
          camera.position.y - desiredPos[1],
          camera.position.z - desiredPos[2],
        );
        easing.damp3(camera.position, desiredPos, 0.22, dt);
        camera.lookAt(0, 0, 0);
        if (dist < 0.03) {
          lastTargetKeyRef.current = targetKey;
        }
      }
      return;
    }

    // Advance active spherical great-circle flight over the Globe
    if (flightActiveRef.current && scene === "globe") {
      flightElapsedRef.current += dt;
      const rawT = Math.min(
        1,
        flightElapsedRef.current / Math.max(0.25, flightDurationRef.current),
      );
      const easedT = easeInOutCubic(rawT);
      const [nx, ny, nz] = interpolateSphericalCameraPosition(
        flightStartRef.current,
        flightEndRef.current,
        easedT,
        0.95,
      );
      camera.position.set(nx, ny, nz);
      camera.lookAt(0, 0, 0);
      if (rawT >= 1) {
        flightActiveRef.current = false;
      }
    }
  });

  return null;
}
