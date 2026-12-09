import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import type { OrganicTextures } from "@/scene/geometry/coffeeAnatomy";

export const BOTANICAL_GLB_URL = "/models/coffee-botanical-kit.glb";
export const VESSELS_GLB_URL = "/models/process-vessels-kit.glb";

export const EXPECTED_BOTANICAL_NODES = [
  "CoffeeBean_Sculpt",
  "ParchmentHalf_Sculpt",
  "CherryHalf_Left",
  "CherryHalf_Right",
  "CherryStem_Pedicel",
  "CherryCalyx_Crown",
  "CoffeeLeaf_Sculpt",
] as const;

export const EXPECTED_VESSEL_NODES = [
  "Vessel_Bioreactor",
  "Vessel_OakBarrel",
  "Vessel_ConcreteTank",
  "Vessel_DarkRoom",
  "Vessel_DryingBed",
] as const;

export interface ClonedPbrSubtree {
  group: THREE.Object3D;
  materials: THREE.MeshStandardMaterial[];
  baseOpacities: number[];
  baseDepthWrites: boolean[];
  clonedGeometries: THREE.BufferGeometry[];
}

/**
 * Extracts a single BufferGeometry from a named Blender GLB node so R3F scenes
 * can bind dynamic stage-interpolated materials directly onto sculpted meshes.
 */
export function extractBlenderGeometry(
  sceneRoot: THREE.Object3D,
  nodeName: string,
): THREE.BufferGeometry | null {
  const target = sceneRoot.getObjectByName(nodeName);
  if (!target) return null;
  if (target instanceof THREE.Mesh && target.geometry) {
    return target.geometry;
  }
  let found: THREE.BufferGeometry | null = null;
  target.traverse((child) => {
    if (!found && child instanceof THREE.Mesh && child.geometry) {
      found = child.geometry;
    }
  });
  return found;
}

/**
 * Clones a multi-material Blender GLB subtree with isolated material instances,
 * optional micro-bump texture enrichment, and zero-allocation opacity control.
 */
export function cloneBlenderSubtree(
  sceneRoot: THREE.Object3D,
  nodeName: string,
  textures?: OrganicTextures,
): ClonedPbrSubtree | null {
  const source = sceneRoot.getObjectByName(nodeName);
  if (!source) return null;

  const group = source.clone(true);
  group.position.set(0, 0, 0);
  group.rotation.set(0, 0, 0);
  group.scale.set(1, 1, 1);

  const materials: THREE.MeshStandardMaterial[] = [];
  const baseOpacities: number[] = [];
  const baseDepthWrites: boolean[] = [];
  const clonedGeometries: THREE.BufferGeometry[] = [];

  group.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;

    const handleMaterial = (orig: THREE.Material): THREE.Material => {
      const cloned = orig.clone();
      if (cloned instanceof THREE.MeshStandardMaterial) {
        const name = cloned.name || "";
        const isTranslucent = cloned.transparent || cloned.opacity < 0.95;
        const baseOpacity = cloned.opacity;
        const baseDepthWrite = !isTranslucent;

        cloned.transparent = true;
        cloned.depthWrite = baseDepthWrite;
        if (isTranslucent) {
          cloned.side = THREE.DoubleSide;
        }

        // Subtle tactile micro-bump enrichment on Blender PBR surfaces
        if (textures) {
          if (name.includes("BrushedSteel") || name.includes("BioreactorDome")) {
            cloned.bumpMap = textures.steelBump;
            cloned.bumpScale = 0.008;
          } else if (
            name.includes("Oak") ||
            name.includes("Timber") ||
            name.includes("Bamboo")
          ) {
            cloned.bumpMap = textures.woodBump;
            cloned.bumpScale = 0.022;
          } else if (name.includes("WovenScreen")) {
            cloned.bumpMap = textures.wovenMeshBump;
            cloned.bumpScale = 0.028;
          } else if (name.includes("CherrySkin")) {
            // Unify left & right crimson exocarp albedo so intact cherry halves meet seamlessly
            cloned.color.set("#941b26");
            cloned.roughness = 0.2;
            cloned.bumpMap = textures.cherryBump;
            cloned.bumpScale = 0.01;
            if (cloned instanceof THREE.MeshPhysicalMaterial) {
              cloned.clearcoat = 0.88;
              cloned.clearcoatRoughness = 0.14;
            }
            // Smooth outer exocarp seam normals along X=0 so closed halves reflect light continuously
            const posAttr = child.geometry.attributes.position;
            const normAttr = child.geometry.attributes.normal;
            if (posAttr && normAttr) {
              const g = child.geometry.clone();
              const gp = g.attributes.position as THREE.BufferAttribute;
              const gn = g.attributes.normal as THREE.BufferAttribute;
              const tmp = new THREE.Vector3();
              for (let vi = 0; vi < gp.count; vi += 1) {
                const vx = gp.getX(vi);
                if (Math.abs(vx) < 0.045) {
                  const vy = gp.getY(vi);
                  const vz = gp.getZ(vi);
                  tmp.set(0, vy / 1.12, vz / 0.94).normalize();
                  gn.setXYZ(vi, tmp.x, tmp.y, tmp.z);
                }
              }
              gn.needsUpdate = true;
              child.geometry = g;
              clonedGeometries.push(g);
            }
          }
        }

        materials.push(cloned);
        baseOpacities.push(baseOpacity);
        baseDepthWrites.push(baseDepthWrite);
      }
      return cloned;
    };

    if (Array.isArray(child.material)) {
      child.material = child.material.map(handleMaterial);
    } else if (child.material) {
      child.material = handleMaterial(child.material);
    }
  });

  return { group, materials, baseOpacities, baseDepthWrites, clonedGeometries };
}

/**
 * Smoothly modulates all materials inside a cloned Blender subtree without allocating objects.
 */
export function applySubtreeOpacity(
  subtree: ClonedPbrSubtree | null,
  factor: number,
): void {
  if (!subtree) return;
  const clamped = Math.max(0, Math.min(1, factor));
  const mats = subtree.materials;
  const baseOps = subtree.baseOpacities;
  const baseDW = subtree.baseDepthWrites;
  for (let i = 0; i < mats.length; i += 1) {
    const targetOp = baseOps[i] * clamped;
    mats[i].opacity = targetOp;
    mats[i].depthWrite = baseDW[i] && clamped > 0.92;
  }
}

export function disposeClonedSubtree(subtree: ClonedPbrSubtree | null): void {
  if (!subtree) return;
  for (const mat of subtree.materials) {
    mat.dispose();
  }
  for (const geo of subtree.clonedGeometries) {
    geo.dispose();
  }
}

export function preloadBlenderAssets(): void {
  if (typeof window === "undefined") return;
  useGLTF.preload(BOTANICAL_GLB_URL);
  useGLTF.preload(VESSELS_GLB_URL);
}
