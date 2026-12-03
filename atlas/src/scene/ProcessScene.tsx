"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import { useStageStore } from "@/store/stageStore";
import {
  createCherryHalfGeometry,
  createCherryStemGeometry,
  createCoffeeBeanGeometry,
  createOrganicTextures,
  createParchmentHalfGeometry,
  disposeOrganicTextures,
} from "@/scene/geometry/coffeeAnatomy";
import {
  createMucilageUniforms,
  mucilageFragmentShader,
  mucilageVertexShader,
} from "@/scene/shaders/mucilageShader";
import {
  createDarkRoomUniforms,
  darkRoomFragmentShader,
  darkRoomVertexShader,
} from "@/scene/shaders/darkRoomShader";
import { VesselAndGasModule } from "@/scene/modules/VesselAndGasModule";
import { MicrobialParticlesModule } from "@/scene/modules/MicrobialParticlesModule";
import { ThermalFieldModule } from "@/scene/modules/ThermalFieldModule";

const PARTICLE_COUNT = 72;

export function ProcessScene() {
  const rootRef = useRef<THREE.Group>(null);
  const beanLeftRef = useRef<THREE.Mesh>(null);
  const beanRightRef = useRef<THREE.Mesh>(null);
  const parchmentLeftRef = useRef<THREE.Mesh>(null);
  const parchmentRightRef = useRef<THREE.Mesh>(null);
  const mucilageMeshRef = useRef<THREE.Mesh>(null);
  const skinLeftGroupRef = useRef<THREE.Group>(null);
  const skinRightGroupRef = useRef<THREE.Group>(null);
  const stemGroupRef = useRef<THREE.Group>(null);

  const skinMatLeftRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const skinMatRightRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const fleshMatLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const fleshMatRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const stemMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const calyxMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const parchmentMatLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const parchmentMatRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const beanMatLeftRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const beanMatRightRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const particlesRef = useRef<THREE.Points>(null);

  // Procedural anatomical geometries & organic bump textures (zero network requests)
  const geometries = useMemo(
    () => ({
      bean: createCoffeeBeanGeometry(),
      parchment: createParchmentHalfGeometry(),
      cherryLeft: createCherryHalfGeometry("left"),
      cherryRight: createCherryHalfGeometry("right"),
      stem: createCherryStemGeometry(),
    }),
    [],
  );
  const textures = useMemo(() => createOrganicTextures(), []);

  useEffect(() => {
    return () => {
      geometries.bean.dispose();
      geometries.parchment.dispose();
      geometries.cherryLeft.dispose();
      geometries.cherryRight.dispose();
      geometries.stem.dispose();
      disposeOrganicTextures(textures);
    };
  }, [geometries, textures]);

  const mucilageUniforms = useMemo(() => createMucilageUniforms(), []);
  const darkRoomUniforms = useMemo(() => createDarkRoomUniforms(), []);

  const particlePositions = useMemo(() => {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 * 3.1;
      const radius = 1.15 + (((i * 37) % 100) / 100) * 1.15;
      const y = (((i * 53) % 100) / 100 - 0.5) * 2.4;
      arr[i * 3] = Math.cos(angle) * radius;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(angle) * radius;
    }
    return arr;
  }, []);

  const targetColor = useMemo(() => new THREE.Color("#7b9374"), []);

  useFrame((state, delta) => {
    const { scene, processId, stageProgress, reducedMotion } =
      useStageStore.getState();
    const process = getProcessById(processId) ?? PROCESSES[0];
    const effectiveProgress = scene === "hero" ? 0.08 : stageProgress;
    const interp = interpolateProcessStage(process, effectiveProgress);

    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Gentle ambient life (disabled under reducedMotion); smoothly morphs out on Globe view
    if (rootRef.current) {
      const showCherry = scene === "hero" || scene === "process";
      const targetX = scene === "hero" ? 1.15 : 0;
      const targetScale = showCherry ? (scene === "hero" ? 1.05 : 1.0) : 0.001;
      easing.damp3(
        rootRef.current.position,
        [targetX, Math.sin(t * 0.9) * (reducedMotion ? 0 : 0.055), 0],
        0.18,
        dt,
      );
      easing.damp(rootRef.current.scale, "x", targetScale, 0.16, dt);
      easing.damp(rootRef.current.scale, "y", targetScale, 0.16, dt);
      easing.damp(rootRef.current.scale, "z", targetScale, 0.16, dt);
      rootRef.current.visible = rootRef.current.scale.x > 0.02;
      if (showCherry && !reducedMotion) {
        rootRef.current.rotation.y += dt * 0.22;
      }
    }

    // Outer cherry skin peel, botanical outward tilt & fade
    const peelSpread = (1 - interp.skinOpacity) * 0.72;
    const peelTilt = (1 - interp.skinOpacity) * 0.24;
    const showSkin = interp.skinOpacity > 0.02;

    if (skinLeftGroupRef.current && skinRightGroupRef.current) {
      easing.damp(skinLeftGroupRef.current.position, "x", -peelSpread, 0.16, dt);
      easing.damp(skinRightGroupRef.current.position, "x", peelSpread, 0.16, dt);
      easing.damp(skinLeftGroupRef.current.rotation, "z", peelTilt, 0.16, dt);
      easing.damp(skinRightGroupRef.current.rotation, "z", -peelTilt, 0.16, dt);
      skinLeftGroupRef.current.visible = showSkin;
      skinRightGroupRef.current.visible = showSkin;
    }

    if (
      skinMatLeftRef.current &&
      skinMatRightRef.current &&
      fleshMatLeftRef.current &&
      fleshMatRightRef.current
    ) {
      easing.damp(skinMatLeftRef.current, "opacity", interp.skinOpacity, 0.14, dt);
      easing.damp(skinMatRightRef.current, "opacity", interp.skinOpacity, 0.14, dt);
      easing.damp(fleshMatLeftRef.current, "opacity", interp.skinOpacity * 0.9, 0.14, dt);
      easing.damp(fleshMatRightRef.current, "opacity", interp.skinOpacity * 0.9, 0.14, dt);
    }

    // Stem & calyx lift away gently as cherry skin peels
    if (stemGroupRef.current && stemMatRef.current && calyxMatRef.current) {
      easing.damp(stemGroupRef.current.position, "y", (1 - interp.skinOpacity) * 0.35, 0.16, dt);
      easing.damp(stemMatRef.current, "opacity", interp.skinOpacity, 0.14, dt);
      easing.damp(calyxMatRef.current, "opacity", interp.skinOpacity, 0.14, dt);
      stemGroupRef.current.visible = showSkin;
    }

    // Mucilage shader uniforms
    mucilageUniforms.uTime.value = reducedMotion ? 0 : t;
    easing.damp(mucilageUniforms.uCoverage, "value", interp.mucilageCoverage, 0.15, dt);
    if (mucilageMeshRef.current) {
      mucilageMeshRef.current.visible = mucilageUniforms.uCoverage.value > 0.02;
    }

    // Snug fibrous parchment half-shells (part & fade during hulling)
    const parchmentSpread = 0.21 + (1 - interp.parchmentOpacity) * 0.28;
    const showParchment = interp.parchmentOpacity > 0.02;
    if (
      parchmentLeftRef.current &&
      parchmentRightRef.current &&
      parchmentMatLeftRef.current &&
      parchmentMatRightRef.current
    ) {
      easing.damp(parchmentLeftRef.current.position, "x", -parchmentSpread, 0.16, dt);
      easing.damp(parchmentRightRef.current.position, "x", parchmentSpread, 0.16, dt);
      easing.damp(parchmentMatLeftRef.current, "opacity", interp.parchmentOpacity * 0.88, 0.15, dt);
      easing.damp(parchmentMatRightRef.current, "opacity", interp.parchmentOpacity * 0.88, 0.15, dt);
      parchmentLeftRef.current.visible = showParchment;
      parchmentRightRef.current.visible = showParchment;
    }

    // Twin anatomical coffee beans: open outward like a botanical cutaway when hulled
    // so both the convex dorsal back and the iconic S-curved center-cut crease are clearly visible
    const beanExposed = 1 - interp.parchmentOpacity;
    const beanOffset = 0.2 + beanExposed * 0.24;
    const beanRevealYaw = beanExposed * 1.18;
    if (beanLeftRef.current && beanRightRef.current) {
      easing.damp(beanLeftRef.current.position, "x", -beanOffset, 0.18, dt);
      easing.damp(beanRightRef.current.position, "x", beanOffset, 0.18, dt);
      easing.damp(beanLeftRef.current.rotation, "y", -beanRevealYaw, 0.18, dt);
      easing.damp(beanRightRef.current.rotation, "y", Math.PI + beanRevealYaw, 0.18, dt);
    }

    // Twin green/dried/fermented beans color & waxy-cuticle roughness morph
    targetColor.set(interp.beanColorHex);
    const targetRoughness = 0.44 + (1 - interp.mucilageCoverage) * 0.18;
    if (beanMatLeftRef.current && beanMatRightRef.current) {
      easing.dampC(beanMatLeftRef.current.color, targetColor, 0.18, dt);
      easing.dampC(beanMatRightRef.current.color, targetColor, 0.18, dt);
      easing.damp(beanMatLeftRef.current, "roughness", targetRoughness, 0.18, dt);
      easing.damp(beanMatRightRef.current, "roughness", targetRoughness, 0.18, dt);
    }

    // Dark Room UV-zero & Anoxic chamber shader
    darkRoomUniforms.uTime.value = reducedMotion ? 0 : t;
    easing.damp(
      darkRoomUniforms.uDarkFactor,
      "value",
      scene === "process" ? interp.darkRoomFactor : 0,
      0.18,
      dt,
    );
    easing.damp(
      darkRoomUniforms.uAnoxicFactor,
      "value",
      scene === "process" ? interp.anoxicFactor : 0,
      0.18,
      dt,
    );

    // Floating fermentation / aromatic micro-particles
    if (particlesRef.current) {
      if (!reducedMotion) {
        particlesRef.current.rotation.y -= dt * 0.12;
      }
      const pMat = particlesRef.current.material as THREE.PointsMaterial;
      const targetOpacity =
        scene === "hero"
          ? 0.38
          : 0.22 + interp.anoxicFactor * 0.45 + interp.mucilageCoverage * 0.2;
      easing.damp(pMat, "opacity", targetOpacity, 0.2, dt);
    }
  });

  return (
    <group ref={rootRef}>
      {/* Twin Anatomically Sculpted Coffee Seeds (Convex Back + Flat Face + S-Curved Center Cut) */}
      <mesh
        ref={beanLeftRef}
        geometry={geometries.bean}
        position={[-0.19, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          ref={beanMatLeftRef}
          color="#7b9374"
          vertexColors
          bumpMap={textures.beanBump}
          bumpScale={0.018}
          roughness={0.5}
          metalness={0.04}
          clearcoat={0.22}
          clearcoatRoughness={0.42}
        />
      </mesh>
      <mesh
        ref={beanRightRef}
        geometry={geometries.bean}
        position={[0.19, 0, 0]}
        rotation={[0, Math.PI, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          ref={beanMatRightRef}
          color="#7b9374"
          vertexColors
          bumpMap={textures.beanBump}
          bumpScale={0.018}
          roughness={0.5}
          metalness={0.04}
          clearcoat={0.22}
          clearcoatRoughness={0.42}
        />
      </mesh>

      {/* Fibrous Papery Parchment (Endocarp) Twin Shells */}
      <mesh
        ref={parchmentLeftRef}
        geometry={geometries.parchment}
        position={[-0.21, 0, 0]}
      >
        <meshStandardMaterial
          ref={parchmentMatLeftRef}
          color="#e5d7b7"
          bumpMap={textures.parchmentBump}
          bumpScale={0.022}
          roughness={0.78}
          metalness={0.02}
          transparent
          opacity={0.85}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh
        ref={parchmentRightRef}
        geometry={geometries.parchment}
        position={[0.21, 0, 0]}
        rotation={[0, Math.PI, 0]}
      >
        <meshStandardMaterial
          ref={parchmentMatRightRef}
          color="#e5d7b7"
          bumpMap={textures.parchmentBump}
          bumpScale={0.022}
          roughness={0.78}
          metalness={0.02}
          transparent
          opacity={0.85}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Glossy Pectin Mucilage Layer (Multi-Octave Custom GLSL Shader) */}
      <mesh ref={mucilageMeshRef} scale={[0.88, 1.05, 0.84]}>
        <sphereGeometry args={[1.0, 48, 48]} />
        <shaderMaterial
          uniforms={mucilageUniforms}
          vertexShader={mucilageVertexShader}
          fragmentShader={mucilageFragmentShader}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Outer Crimson Cherry Exocarp + Inner Fleshy Mesocarp Pulp (Two Botanical Halves) */}
      <group ref={skinLeftGroupRef}>
        <mesh geometry={geometries.cherryLeft} castShadow>
          <meshPhysicalMaterial
            ref={skinMatLeftRef}
            color="#9e202a"
            bumpMap={textures.cherryBump}
            bumpScale={0.012}
            roughness={0.24}
            clearcoat={0.72}
            clearcoatRoughness={0.18}
            transparent
            opacity={1}
            side={THREE.FrontSide}
          />
        </mesh>
        <mesh geometry={geometries.cherryLeft} scale={[0.94, 0.95, 0.94]}>
          <meshStandardMaterial
            ref={fleshMatLeftRef}
            color="#e7a874"
            roughness={0.42}
            metalness={0.02}
            transparent
            opacity={0.9}
            side={THREE.BackSide}
          />
        </mesh>
      </group>

      <group ref={skinRightGroupRef}>
        <mesh geometry={geometries.cherryRight} castShadow>
          <meshPhysicalMaterial
            ref={skinMatRightRef}
            color="#8e1b24"
            bumpMap={textures.cherryBump}
            bumpScale={0.012}
            roughness={0.24}
            clearcoat={0.72}
            clearcoatRoughness={0.18}
            transparent
            opacity={1}
            side={THREE.FrontSide}
          />
        </mesh>
        <mesh geometry={geometries.cherryRight} scale={[0.94, 0.95, 0.94]}>
          <meshStandardMaterial
            ref={fleshMatRightRef}
            color="#e7a874"
            roughness={0.42}
            metalness={0.02}
            transparent
            opacity={0.9}
            side={THREE.BackSide}
          />
        </mesh>
      </group>

      {/* Botanical Pedicel Stem & Bottom Calyx Crown */}
      <group ref={stemGroupRef}>
        <mesh geometry={geometries.stem} castShadow>
          <meshStandardMaterial
            ref={stemMatRef}
            color="#5a6838"
            roughness={0.78}
            metalness={0.02}
            transparent
            opacity={1}
          />
        </mesh>
        <mesh position={[0, -1.07, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.095, 0.024, 8, 16]} />
          <meshStandardMaterial
            ref={calyxMatRef}
            color="#5c3624"
            roughness={0.85}
            transparent
            opacity={1}
          />
        </mesh>
      </group>

      {/* Dark Room / Anoxic Protective Chamber Shell */}
      <mesh scale={[1.75, 1.95, 1.75]}>
        <cylinderGeometry args={[1.05, 1.05, 1.65, 48, 1, true]} />
        <shaderMaterial
          uniforms={darkRoomUniforms}
          vertexShader={darkRoomVertexShader}
          fragmentShader={darkRoomFragmentShader}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Ambient Volatile Ester & Aromatic Particles (Soft Circular Sprite) */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particlePositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#c88d55"
          map={textures.particleSprite}
          alphaTest={0.02}
          size={0.075}
          transparent
          opacity={0.38}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Modular Process Rig Overlays (Vessel/Gas, Microbes/Liquid, Thermal Field) */}
      <VesselAndGasModule />
      <MicrobialParticlesModule />
      <ThermalFieldModule />
    </group>
  );
}
