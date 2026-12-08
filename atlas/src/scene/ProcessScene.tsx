"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { getProcessById, PROCESSES } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import { useStageStore } from "@/store/stageStore";
import {
  computeDehydrationScale,
  createCherryHalfGeometry,
  createCherryStemGeometry,
  createCoffeeBeanGeometry,
  createCoffeeLeafGeometry,
  createOrganicTextures,
  createParchmentHalfGeometry,
  createSilverskinVeilGeometry,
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
  const beanPairGroupRef = useRef<THREE.Group>(null);
  const beanLeftRef = useRef<THREE.Mesh>(null);
  const beanRightRef = useRef<THREE.Mesh>(null);
  const silverskinLeftRef = useRef<THREE.Mesh>(null);
  const silverskinRightRef = useRef<THREE.Mesh>(null);
  const parchmentLeftRef = useRef<THREE.Mesh>(null);
  const parchmentRightRef = useRef<THREE.Mesh>(null);
  const mucilageMeshRef = useRef<THREE.Mesh>(null);
  const skinLeftGroupRef = useRef<THREE.Group>(null);
  const skinRightGroupRef = useRef<THREE.Group>(null);
  const stemGroupRef = useRef<THREE.Group>(null);
  const leafMeshRef = useRef<THREE.Mesh>(null);

  const skinMatLeftRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const skinMatRightRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const fleshMatLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const fleshMatRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const stemMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const leafMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const calyxMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const parchmentMatLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const parchmentMatRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const silverskinMatLeftRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const silverskinMatRightRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const beanMatLeftRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const beanMatRightRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const particlesRef = useRef<THREE.Points>(null);

  // Procedural anatomical geometries & organic bump textures (zero network requests)
  const geometries = useMemo(
    () => ({
      bean: createCoffeeBeanGeometry(),
      silverskin: createSilverskinVeilGeometry(),
      parchment: createParchmentHalfGeometry(),
      cherryLeft: createCherryHalfGeometry("left"),
      cherryRight: createCherryHalfGeometry("right"),
      stem: createCherryStemGeometry(),
      leaf: createCoffeeLeafGeometry(),
    }),
    [],
  );
  const textures = useMemo(() => createOrganicTextures(), []);

  useEffect(() => {
    return () => {
      geometries.bean.dispose();
      geometries.silverskin.dispose();
      geometries.parchment.dispose();
      geometries.cherryLeft.dispose();
      geometries.cherryRight.dispose();
      geometries.stem.dispose();
      geometries.leaf.dispose();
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
      // Subtle agitation micro-buoyancy during pressurized/fermenting stages
      const agitationAmp = reducedMotion
        ? 0
        : 0.055 + interp.anoxicFactor * 0.025 + interp.mucilageCoverage * 0.015;
      const bobY = Math.sin(t * (0.9 + interp.anoxicFactor * 0.45)) * agitationAmp;
      const swayZ = reducedMotion
        ? 0
        : Math.sin(t * 0.65) * (0.04 + interp.anoxicFactor * 0.028);

      easing.damp3(
        rootRef.current.position,
        [targetX, bobY, 0],
        0.18,
        dt,
      );
      easing.damp(rootRef.current.rotation, "z", swayZ, 0.24, dt);
      easing.damp(rootRef.current.scale, "x", targetScale, 0.16, dt);
      easing.damp(rootRef.current.scale, "y", targetScale, 0.16, dt);
      easing.damp(rootRef.current.scale, "z", targetScale, 0.16, dt);
      rootRef.current.visible = rootRef.current.scale.x > 0.02;
      if (showCherry && !reducedMotion) {
        // Slower contemplation spin during Stage 6 hulled center-cut reveal
        const spinRate = scene === "hero" ? 0.24 : 0.2 - (1 - interp.parchmentOpacity) * 0.07;
        rootRef.current.rotation.y += dt * spinRate;
      }
    }

    // Outer cherry skin peel, botanical outward tilt & fade
    const peelProgress = 1 - interp.skinOpacity;
    const peelSpread = peelProgress * 0.78;
    const peelTilt = peelProgress * 0.3;
    const peelPitch = peelProgress * 0.12;
    const showSkin = interp.skinOpacity > 0.02;

    if (skinLeftGroupRef.current && skinRightGroupRef.current) {
      easing.damp(skinLeftGroupRef.current.position, "x", -peelSpread, 0.16, dt);
      easing.damp(skinRightGroupRef.current.position, "x", peelSpread, 0.16, dt);
      easing.damp(skinLeftGroupRef.current.rotation, "z", peelTilt, 0.16, dt);
      easing.damp(skinRightGroupRef.current.rotation, "z", -peelTilt, 0.16, dt);
      easing.damp(skinLeftGroupRef.current.rotation, "x", peelPitch, 0.16, dt);
      easing.damp(skinRightGroupRef.current.rotation, "x", -peelPitch, 0.16, dt);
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

    // Stem, botanical Arabica leaf & calyx lift and tilt away gently as cherry skin peels
    if (
      stemGroupRef.current &&
      stemMatRef.current &&
      calyxMatRef.current &&
      leafMatRef.current
    ) {
      easing.damp(stemGroupRef.current.position, "y", peelProgress * 0.42, 0.16, dt);
      easing.damp(stemGroupRef.current.rotation, "z", -peelProgress * 0.24, 0.16, dt);
      easing.damp(stemMatRef.current, "opacity", interp.skinOpacity, 0.14, dt);
      easing.damp(leafMatRef.current, "opacity", interp.skinOpacity, 0.14, dt);
      easing.damp(calyxMatRef.current, "opacity", interp.skinOpacity, 0.14, dt);
      stemGroupRef.current.visible = showSkin;
    }
    if (leafMeshRef.current && !reducedMotion) {
      leafMeshRef.current.rotation.x = 0.45 + Math.sin(t * 1.4) * 0.045;
    }

    // Mucilage shader uniforms
    mucilageUniforms.uTime.value = reducedMotion ? 0 : t;
    easing.damp(mucilageUniforms.uCoverage, "value", interp.mucilageCoverage, 0.15, dt);
    if (mucilageMeshRef.current) {
      mucilageMeshRef.current.visible = mucilageUniforms.uCoverage.value > 0.02;
    }

    // Snug fibrous parchment half-shells (choreographed crack, hinge tilt & fade during hulling)
    const hullProgress = 1 - interp.parchmentOpacity;
    const parchmentSpread = 0.21 + hullProgress * 0.36;
    const parchmentTilt = hullProgress * 0.26;
    const showParchment = interp.parchmentOpacity > 0.02;
    if (
      parchmentLeftRef.current &&
      parchmentRightRef.current &&
      parchmentMatLeftRef.current &&
      parchmentMatRightRef.current
    ) {
      easing.damp(parchmentLeftRef.current.position, "x", -parchmentSpread, 0.16, dt);
      easing.damp(parchmentRightRef.current.position, "x", parchmentSpread, 0.16, dt);
      easing.damp(parchmentLeftRef.current.rotation, "z", parchmentTilt, 0.16, dt);
      easing.damp(parchmentRightRef.current.rotation, "z", -parchmentTilt, 0.16, dt);
      easing.damp(parchmentMatLeftRef.current, "opacity", interp.parchmentOpacity * 0.9, 0.15, dt);
      easing.damp(parchmentMatRightRef.current, "opacity", interp.parchmentOpacity * 0.9, 0.15, dt);
      parchmentLeftRef.current.visible = showParchment;
      parchmentRightRef.current.visible = showParchment;
    }

    // Translucent silverskin (spermoderm) veil peaks as parchment parts, then flakes away cleanly
    const silverskinTargetOpacity =
      scene === "process"
        ? Math.sin(hullProgress * Math.PI) * 0.56 + (hullProgress > 0.7 ? (1 - hullProgress) * 0.4 : 0)
        : 0;
    const silverskinSpread = 0.2 + hullProgress * 0.34;
    if (
      silverskinLeftRef.current &&
      silverskinRightRef.current &&
      silverskinMatLeftRef.current &&
      silverskinMatRightRef.current
    ) {
      easing.damp(silverskinLeftRef.current.position, "x", -silverskinSpread, 0.16, dt);
      easing.damp(silverskinRightRef.current.position, "x", silverskinSpread, 0.16, dt);
      easing.damp(silverskinLeftRef.current.rotation, "z", hullProgress * 0.16, 0.16, dt);
      easing.damp(silverskinRightRef.current.rotation, "z", -hullProgress * 0.16, 0.16, dt);
      easing.damp(silverskinMatLeftRef.current, "opacity", silverskinTargetOpacity, 0.15, dt);
      easing.damp(silverskinMatRightRef.current, "opacity", silverskinTargetOpacity, 0.15, dt);
      const showSilver = silverskinMatLeftRef.current.opacity > 0.015;
      silverskinLeftRef.current.visible = showSilver;
      silverskinRightRef.current.visible = showSilver;
    }

    // Physical dehydration shrinkage as moisture falls from ~65% cherry to ~11% export green seed
    const dehydrationScale = computeDehydrationScale(interp.moisturePct);
    if (beanPairGroupRef.current) {
      easing.damp(beanPairGroupRef.current.scale, "x", dehydrationScale, 0.2, dt);
      easing.damp(beanPairGroupRef.current.scale, "y", dehydrationScale, 0.2, dt);
      easing.damp(beanPairGroupRef.current.scale, "z", dehydrationScale, 0.2, dt);
    }

    // Twin anatomical coffee beans: open outward like a botanical cutaway when hulled
    // so both the convex dorsal back and the iconic S-curved center-cut crease are clearly visible
    const beanExposed = hullProgress;
    const beanOffset = 0.2 + beanExposed * 0.25;
    const beanRevealYaw = beanExposed * 1.22;
    const beanPitch = beanExposed * 0.08;
    if (beanLeftRef.current && beanRightRef.current) {
      easing.damp(beanLeftRef.current.position, "x", -beanOffset, 0.18, dt);
      easing.damp(beanRightRef.current.position, "x", beanOffset, 0.18, dt);
      easing.damp(beanLeftRef.current.rotation, "y", -beanRevealYaw, 0.18, dt);
      easing.damp(beanRightRef.current.rotation, "y", Math.PI + beanRevealYaw, 0.18, dt);
      easing.damp(beanLeftRef.current.rotation, "x", beanPitch, 0.18, dt);
      easing.damp(beanRightRef.current.rotation, "x", -beanPitch, 0.18, dt);
    }

    // Twin green/dried/fermented beans color & waxy-cuticle roughness/clearcoat morph
    targetColor.set(interp.beanColorHex);
    const targetRoughness = 0.4 + (1 - interp.mucilageCoverage) * 0.2;
    const targetClearcoat = 0.18 + interp.mucilageCoverage * 0.34;
    if (beanMatLeftRef.current && beanMatRightRef.current) {
      easing.dampC(beanMatLeftRef.current.color, targetColor, 0.18, dt);
      easing.dampC(beanMatRightRef.current.color, targetColor, 0.18, dt);
      easing.damp(beanMatLeftRef.current, "roughness", targetRoughness, 0.18, dt);
      easing.damp(beanMatRightRef.current, "roughness", targetRoughness, 0.18, dt);
      easing.damp(beanMatLeftRef.current, "clearcoat", targetClearcoat, 0.18, dt);
      easing.damp(beanMatRightRef.current, "clearcoat", targetClearcoat, 0.18, dt);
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
      <group ref={beanPairGroupRef}>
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

        {/* Translucent Silverskin (Spermoderm) Iridescent Chaff Veil */}
        <mesh
          ref={silverskinLeftRef}
          geometry={geometries.silverskin}
          position={[-0.2, 0, 0]}
          visible={false}
        >
          <meshPhysicalMaterial
            ref={silverskinMatLeftRef}
            color="#efe6d4"
            roughness={0.36}
            metalness={0.18}
            clearcoat={0.42}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh
          ref={silverskinRightRef}
          geometry={geometries.silverskin}
          position={[0.2, 0, 0]}
          rotation={[0, Math.PI, 0]}
          visible={false}
        >
          <meshPhysicalMaterial
            ref={silverskinMatRightRef}
            color="#efe6d4"
            roughness={0.36}
            metalness={0.18}
            clearcoat={0.42}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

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

      {/* Botanical Pedicel Stem, Glossy Arabica Leaf & Bottom Calyx Crown */}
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
        {/* Sculpted Coffea arabica Botanical Leaf gracefully draped off the upper pedicel */}
        <mesh
          ref={leafMeshRef}
          geometry={geometries.leaf}
          position={[0.08, 1.16, 0.03]}
          rotation={[0.45, 0.28, -1.06]}
          scale={0.82}
          castShadow
        >
          <meshPhysicalMaterial
            ref={leafMatRef}
            color="#2b573b"
            bumpMap={textures.leafBump}
            bumpScale={0.016}
            roughness={0.32}
            metalness={0.04}
            clearcoat={0.52}
            clearcoatRoughness={0.26}
            transparent
            opacity={1}
            side={THREE.DoubleSide}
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
