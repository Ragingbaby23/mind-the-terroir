"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import { useStageStore } from "@/store/stageStore";
import { CameraDirector } from "@/scene/CameraDirector";
import { GlobeScene } from "@/scene/GlobeScene";
import { PerfMonitor } from "@/scene/PerfMonitor";
import { ProcessScene } from "@/scene/ProcessScene";
import { SpeciesSpecimenScene } from "@/scene/SpeciesSpecimenScene";

export function isWebGLAvailable(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    if (!gl) {
      return false;
    }
    if ("getExtension" in gl) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    return true;
  } catch {
    return false;
  }
}

function SceneLighting() {
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const desiredKey = useMemo(() => new THREE.Vector3(4.5, 6.5, 5.5), []);
  const desiredRim = useMemo(() => new THREE.Vector3(-4.5, 1.5, -3.5), []);
  const camDir = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((state, delta) => {
    const { scene } = useStageStore.getState();
    const dt = Math.min(delta, 0.05);

    if (scene === "globe") {
      // Gently align editorial daylight key ~26° off the active camera hemisphere so
      // Indonesia, Colombia, Ethiopia, Hawaii, and Australia are always crisply sunlit
      camDir.copy(state.camera.position).normalize();
      rightVec.crossVectors(upVec, camDir).normalize();
      desiredKey
        .copy(camDir)
        .multiplyScalar(6.5)
        .addScaledVector(rightVec, 2.8)
        .addScaledVector(upVec, 3.6);
      desiredRim
        .copy(camDir)
        .multiplyScalar(-4.2)
        .addScaledVector(rightVec, -3.5)
        .addScaledVector(upVec, 1.8);
    } else {
      desiredKey.set(4.5, 6.5, 5.5);
      desiredRim.set(-4.5, 1.5, -3.5);
    }

    if (keyLightRef.current) {
      easing.damp3(keyLightRef.current.position, desiredKey, 0.2, dt);
    }
    if (rimLightRef.current) {
      easing.damp3(rimLightRef.current.position, desiredRim, 0.2, dt);
    }
  });

  return (
    <>
      <hemisphereLight args={["#fff8ee", "#7c6c5c", 0.82]} />
      <directionalLight
        ref={keyLightRef}
        position={[4.5, 6.5, 5.5]}
        intensity={1.55}
        color="#fff7ea"
      />
      <directionalLight
        ref={rimLightRef}
        position={[-4.5, 1.5, -3.5]}
        intensity={0.68}
        color="#9bc9ba"
      />
      <pointLight position={[0, -3.2, 2.2]} intensity={0.42} color="#e8c391" />
    </>
  );
}

function SceneAtmosphere() {
  const lightBg = useMemo(() => new THREE.Color("#f5f0e6"), []);
  const darkBg = useMemo(() => new THREE.Color("#16151f"), []);
  const targetBg = useMemo(() => new THREE.Color("#f5f0e6"), []);

  useFrame((state, delta) => {
    const { scene, processId, stageProgress } = useStageStore.getState();
    const process = getProcessById(processId) ?? PROCESSES[0];
    const interp = interpolateProcessStage(process, stageProgress);
    const darkMix = scene === "process" ? interp.darkRoomFactor * 0.92 : 0;

    targetBg.copy(lightBg).lerp(darkBg, darkMix);
    if (!state.scene.background) {
      state.scene.background = targetBg.clone();
    } else if (state.scene.background instanceof THREE.Color) {
      easing.dampC(state.scene.background, targetBg, 0.22, Math.min(delta, 0.05));
    }
  });

  return null;
}

export function PersistentStageCanvas() {
  const renderTier = useStageStore((s) => s.renderTier);
  const setReducedMotion = useStageStore((s) => s.setReducedMotion);
  const setRenderTier = useStageStore((s) => s.setRenderTier);
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [setReducedMotion]);

  useEffect(() => {
    if (renderTier === "lite-2d" || webglReady) return;
    if (!isWebGLAvailable()) {
      setRenderTier("lite-2d");
      return;
    }
    setWebglReady(true);
  }, [renderTier, webglReady, setRenderTier]);

  if (renderTier === "lite-2d") {
    return (
      <div
        className="fixed inset-0 z-0 bg-[#f5f0e6] pointer-events-none"
        data-render-tier="lite-2d"
      />
    );
  }

  if (!webglReady) {
    return (
      <div
        className="fixed inset-0 z-0 bg-[#f5f0e6] pointer-events-none"
        data-persistent-stage="true"
        data-render-tier={renderTier}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-0"
      data-persistent-stage="true"
      data-render-tier={renderTier}
      aria-hidden="true"
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.3, 4.7], fov: 38 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            setRenderTier("lite-2d");
          });
        }}
      >
        <PerfMonitor />
        <SceneAtmosphere />
        <CameraDirector />
        <SceneLighting />
        <ProcessScene />
        <GlobeScene />
        <SpeciesSpecimenScene />
        <OrbitControls
          enablePan={false}
          enableZoom
          minDistance={2.8}
          maxDistance={10.5}
          enableDamping
          dampingFactor={0.08}
        />
      </Canvas>
    </div>
  );
}
