"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { easing } from "maath";
import { getTerroirById } from "@/data/catalog";
import { cameraPositionForLatLng } from "@/domain/geo";
import { useStageStore } from "@/store/stageStore";

export function CameraDirector() {
  const { camera } = useThree();
  const isInteractingRef = useRef(false);
  const lastTargetKeyRef = useRef("");

  useEffect(() => {
    const onDown = () => {
      isInteractingRef.current = true;
    };
    const onUp = () => {
      isInteractingRef.current = false;
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  useFrame((_, delta) => {
    const { scene, terroirId, reducedMotion } = useStageStore.getState();
    const targetKey = `${scene}:${terroirId ?? "none"}`;

    // Only auto-fly when route/terroir changes and the user isn't dragging
    if (isInteractingRef.current) return;

    let desiredPos: [number, number, number] = [0, 0.3, 4.7];
    if (scene === "globe") {
      const selected = terroirId ? getTerroirById(terroirId) : undefined;
      if (selected) {
        desiredPos = cameraPositionForLatLng(
          selected.coordinates.lat,
          selected.coordinates.lng,
          4.15,
        );
      } else {
        desiredPos = [0.6, 0.9, 4.8];
      }
    } else if (scene === "process") {
      desiredPos = [0, 0.28, 5.45];
    }

    const dt = Math.min(delta, 0.05);
    if (reducedMotion && lastTargetKeyRef.current !== targetKey) {
      camera.position.set(desiredPos[0], desiredPos[1], desiredPos[2]);
      camera.lookAt(0, 0, 0);
      lastTargetKeyRef.current = targetKey;
      return;
    }

    if (lastTargetKeyRef.current !== targetKey) {
      const dist = camera.position.distanceTo({
        x: desiredPos[0],
        y: desiredPos[1],
        z: desiredPos[2],
      } as never);
      easing.damp3(camera.position, desiredPos, 0.16, dt);
      camera.lookAt(0, 0, 0);
      if (dist < 0.04) {
        lastTargetKeyRef.current = targetKey;
      }
    }
  });

  return null;
}
