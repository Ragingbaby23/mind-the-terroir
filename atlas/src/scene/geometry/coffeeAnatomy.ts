import * as THREE from "three";

/**
 * Deterministic pseudo-noise helper for organic botanical micro-relief.
 */
function organicNoise(x: number, y: number, z: number): number {
  return (
    Math.sin(x * 7.3 + y * 5.1) * Math.cos(z * 6.7 - y * 4.3) * 0.5 +
    Math.sin(x * 15.1 - z * 13.7 + y * 9.2) * 0.25 +
    Math.cos(y * 21.3 + x * 11.9) * 0.15
  );
}

/**
 * Creates an anatomically sculpted Coffea arabica seed (half-ovoid green/roasted bean):
 * - Rounded convex dorsal back (-X)
 * - Flattened ventral inner face (+X)
 * - Iconic S-curved center-cut crease (longitudinal fissure) down the ventral face
 * - Raised rounded lips flanking the crease + subtle silverskin vertex-color shading
 */
export function createCoffeeBeanGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 56, 44);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const v = new THREE.Vector3();

  for (let i = 0; i < count; i += 1) {
    v.fromBufferAttribute(pos, i);

    // Base elongated coffee-seed proportions:
    // Y = length, Z = width, X = thickness (+X is flat ventral face, -X is convex back)
    const nx = v.x;
    const ny = v.y;
    const nz = v.z;

    let x = nx * 0.44;
    // Slight tapering toward top & bottom poles for realistic seed silhouette
    const poleTaper = 1 - 0.12 * ny * ny;
    let y = ny * 0.86;
    let z = nz * 0.58 * poleTaper;

    // Subtle longitudinal arch (bean curves very gently inward)
    x += (1 - ny * ny) * 0.03;

    // Flatten the ventral inner face (+X) and carve the S-curved center-cut fissure
    let creaseFactor = 0;
    let lipHighlight = 0;

    if (nx > 0) {
      // Smoothly flatten +X hemisphere into the characteristic flat inner face
      const flatBlend = Math.pow(nx, 0.72);
      const flattenedX = 0.09 + 0.11 * (1 - flatBlend * 0.72);
      x = THREE.MathUtils.lerp(x, flattenedX, smoothstep(0.05, 0.45, nx));

      // S-shaped center-cut curve along the length (Y)
      const sCurveZ = 0.068 * Math.sin(ny * Math.PI * 1.15) * (1 - 0.35 * ny * ny);
      const distFromCrease = Math.abs(z - sCurveZ);

      // Taper crease depth near the top and bottom poles
      const poleMask = smoothstep(0.96, 0.62, Math.abs(ny));
      const faceMask = smoothstep(0.18, 0.65, nx);

      // Deep narrow V/U fissure down the center
      const grooveWidth = 0.088;
      const groove = Math.exp(-Math.pow(distFromCrease / grooveWidth, 2.0));
      creaseFactor = groove * poleMask * faceMask;

      // Subtle rounded lip ridges immediately flanking the crease
      const lipDist = Math.abs(distFromCrease - 0.115);
      const lip = Math.exp(-Math.pow(lipDist / 0.065, 2.0)) * poleMask * faceMask;
      lipHighlight = lip;

      x -= creaseFactor * 0.165;
      x += lip * 0.024;
    } else {
      // Convex dorsal back with gentle organic crown
      const backRound = Math.abs(nx);
      x -= Math.pow(backRound, 1.4) * 0.045;
    }

    // Fine organic micro-undulation across seed surface
    const relief = organicNoise(nx, ny, nz) * 0.0085;
    x += nx * relief;
    y += ny * relief;
    z += nz * relief;

    pos.setXYZ(i, x, y, z);

    // Vertex color modulation (multiplied with material.color in Three.js):
    // - Inside center-cut crease: slightly darker warm-tan shadow (silverskin/chaff depth)
    // - Crease lips & dorsal crown: bright clean highlight
    const shadow = 1 - creaseFactor * 0.56;
    const warmR = Math.min(1, shadow * (1 + creaseFactor * 0.18 + lipHighlight * 0.05));
    const warmG = Math.min(1, shadow * (1 + creaseFactor * 0.08 + lipHighlight * 0.04));
    const warmB = Math.min(1, shadow * (1 - creaseFactor * 0.12 + lipHighlight * 0.02));

    colors[i * 3] = warmR;
    colors[i * 3 + 1] = warmG;
    colors[i * 3 + 2] = warmB;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a snug papery parchment (endocarp) half-hull wrapping one bean.
 */
export function createParchmentHalfGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 36, 30);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x;
    const ny = v.y;
    const nz = v.z;

    let x = nx * 0.52;
    const poleTaper = 1 - 0.1 * ny * ny;
    let y = ny * 0.94;
    let z = nz * 0.66 * poleTaper;

    if (nx > 0) {
      x = THREE.MathUtils.lerp(x, 0.13, smoothstep(0.08, 0.5, nx));
    }

    // Subtle papery crinkle
    const crinkle = organicNoise(nx * 1.4, ny * 1.4, nz * 1.4) * 0.012;
    pos.setXYZ(i, x + nx * crinkle, y + ny * crinkle, z + nz * crinkle);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates one anatomical half of the coffee cherry exocarp (outer crimson skin)
 * with realistic ovoid taper, apical stem dimple, and bottom calyx navel.
 */
export function createCherryHalfGeometry(side: "left" | "right"): THREE.BufferGeometry {
  const phiStart = side === "left" ? Math.PI * 0.5 : -Math.PI * 0.5;
  const geo = new THREE.SphereGeometry(1.0, 44, 36, phiStart, Math.PI);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x;
    const ny = v.y;
    const nz = v.z;

    // Slight egg-like botanical cherry silhouette (fuller near upper-middle, gently tapered bottom)
    const radialScale = 1 + 0.04 * Math.sin(ny * Math.PI * 0.65);
    let x = nx * 0.96 * radialScale;
    let y = ny * 1.12;
    let z = nz * 0.94 * radialScale;

    // Apical stem dimple at top pole (+Y)
    const topDist = Math.hypot(nx, nz);
    if (ny > 0.72) {
      const dimple = Math.exp(-Math.pow(topDist / 0.24, 2)) * smoothstep(0.72, 0.98, ny);
      y -= dimple * 0.11;
    }

    // Bottom botanical calyx navel at -Y
    if (ny < -0.78) {
      const navel = Math.exp(-Math.pow(topDist / 0.18, 2)) * smoothstep(-0.78, -0.98, ny);
      y += navel * 0.07;
    }

    // Subtle organic fruit dimpling
    const dimpleNoise = organicNoise(nx * 1.1, ny * 1.1, nz * 1.1) * 0.008;
    pos.setXYZ(i, x + nx * dimpleNoise, y + ny * dimpleNoise, z + nz * dimpleNoise);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a curved woody pedicel stem emerging from the top of the coffee cherry.
 */
export function createCherryStemGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.0, 0),
    new THREE.Vector3(0.02, 1.16, 0.01),
    new THREE.Vector3(0.09, 1.32, -0.02),
    new THREE.Vector3(0.18, 1.44, -0.05),
  ]);
  return new THREE.TubeGeometry(curve, 16, 0.036, 10, false);
}

/**
 * Creates a sculpted glossy Coffea arabica botanical leaf emerging from the pedicel node:
 * - Elliptical blade with acuminate (drip-tip) apex
 * - Gentle longitudinal arch & cupped midrib valley
 * - Subtle wavy botanical leaf margin
 */
export function createCoffeeLeafGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.46, 0.88, 18, 28);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    // Normalize u in [-1, 1] across width, t in [0, 1] from petiole base to drip-tip
    const u = v.x / 0.23;
    const t = (v.y + 0.44) / 0.88;

    // Classic Coffea arabica elliptical profile with elongated acuminate drip-tip
    const profile =
      Math.sin(Math.pow(t, 0.78) * Math.PI) *
      (1 - 0.24 * Math.pow(Math.max(0, t - 0.65) / 0.35, 1.4));
    const x = u * 0.26 * Math.max(0.015, profile);
    const y = t * 0.84;

    // Natural outward droop arch + concave V-cup along central midrib + undulating margin
    const archZ = -Math.pow(t, 1.65) * 0.24 + Math.sin(t * Math.PI) * 0.05;
    const midribCup = Math.abs(u) * 0.055 * profile;
    const marginWave =
      Math.sin(t * Math.PI * 5.0) * Math.pow(Math.abs(u), 1.6) * 0.018 * profile;

    pos.setXYZ(i, x, y, archZ + midribCup + marginWave);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a delicate translucent silverskin (spermoderm) half-veil nested between
 * the parchment endocarp and green coffee seed.
 */
export function createSilverskinVeilGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 32, 26);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x;
    const ny = v.y;
    const nz = v.z;

    let x = nx * 0.475;
    const poleTaper = 1 - 0.11 * ny * ny;
    const y = ny * 0.895;
    const z = nz * 0.615 * poleTaper;

    if (nx > 0) {
      x = THREE.MathUtils.lerp(x, 0.11, smoothstep(0.08, 0.5, nx));
    }

    const flutter = organicNoise(nx * 2.1, ny * 2.1, nz * 2.1) * 0.008;
    pos.setXYZ(i, x + nx * flutter, y + ny * flutter, z + nz * flutter);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Computes realistic botanical dehydration scale factor as coffee moisture drops
 * from ~65% (ripe cherry) down to ~11% (export green bean).
 */
export function computeDehydrationScale(moisturePct: number): number {
  const clamped = THREE.MathUtils.clamp(moisturePct, 10, 68);
  const t = (clamped - 11) / (65 - 11);
  return 0.88 + THREE.MathUtils.clamp(t, 0, 1) * 0.12;
}

/**
 * Creates a curved oak barrel hull using LatheGeometry (authentic bulging staves).
 */
export function createBarrelLatheGeometry(): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps; // 0 bottom to 1 top
    const y = (t - 0.5) * 2.24;
    // Bulge outward at the bilge (middle) and taper at the heads
    const bulge = Math.sin(t * Math.PI);
    const r = 1.38 + bulge * 0.24;
    points.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(points, 36);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export interface OrganicTextures {
  beanBump: THREE.CanvasTexture | null;
  parchmentBump: THREE.CanvasTexture | null;
  cherryBump: THREE.CanvasTexture | null;
  leafBump: THREE.CanvasTexture | null;
  woodBump: THREE.CanvasTexture | null;
  wovenMeshBump: THREE.CanvasTexture | null;
  steelBump: THREE.CanvasTexture | null;
  particleSprite: THREE.CanvasTexture | null;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeat = 1,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates lightweight procedural bump maps & soft particle sprite in memory
 * (zero network assets, deterministic across renders).
 */
export function createOrganicTextures(): OrganicTextures {
  // 1. Coffee bean micro-cellular bump texture
  const beanBump = makeCanvasTexture(
    256,
    (ctx, s) => {
      const rand = seededRand(101);
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, s, s);
      // Subtle longitudinal organic fiber streaks
      for (let i = 0; i < 420; i += 1) {
        const x = rand() * s;
        const y = rand() * s;
        const h = 10 + rand() * 34;
        const shade = Math.floor(110 + rand() * 40);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.32)`;
        ctx.fillRect(x, y, 1.5, h);
      }
      // Fine cellular pores
      for (let i = 0; i < 900; i += 1) {
        const x = rand() * s;
        const y = rand() * s;
        const r = 0.7 + rand() * 1.8;
        const shade = rand() > 0.5 ? 160 : 95;
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.28)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    2,
  );

  // 2. Parchment fibrous papery bump texture
  const parchmentBump = makeCanvasTexture(
    256,
    (ctx, s) => {
      const rand = seededRand(202);
      ctx.fillStyle = "#888888";
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 520; i += 1) {
        const x = rand() * s;
        const y = rand() * s;
        const len = 14 + rand() * 44;
        const angle = (rand() - 0.5) * 0.9;
        const shade = Math.floor(90 + rand() * 85);
        ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.35)`;
        ctx.lineWidth = 0.8 + rand() * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
        ctx.stroke();
      }
    },
    2,
  );

  // 3. Cherry waxy lenticel bump texture
  const cherryBump = makeCanvasTexture(
    256,
    (ctx, s) => {
      const rand = seededRand(303);
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 600; i += 1) {
        const x = rand() * s;
        const y = rand() * s;
        const r = 1 + rand() * 2.5;
        const shade = rand() > 0.45 ? 142 : 112;
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.22)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    2,
  );

  // 3b. Coffea arabica pinnate leaf vein bump texture
  const leafBump = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, s, s);
      // Central midrib ridge
      ctx.strokeStyle = "rgba(215,215,215,0.85)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(s * 0.5, 0);
      ctx.lineTo(s * 0.5, s);
      ctx.stroke();
      // Symmetrical pinnate lateral veins curving toward leaf apex
      ctx.strokeStyle = "rgba(182,182,182,0.58)";
      ctx.lineWidth = 2.0;
      for (let i = 1; i <= 9; i += 1) {
        const y = (i / 10) * s;
        ctx.beginPath();
        ctx.moveTo(s * 0.5, y);
        ctx.quadraticCurveTo(s * 0.72, y - 10, s * 0.94, y - 24);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(s * 0.5, y);
        ctx.quadraticCurveTo(s * 0.28, y - 10, s * 0.06, y - 24);
        ctx.stroke();
      }
    },
    1,
  );

  // 4. Oak barrel vertical stave grain bump texture
  const woodBump = makeCanvasTexture(
    256,
    (ctx, s) => {
      const rand = seededRand(404);
      ctx.fillStyle = "#7c7c7c";
      ctx.fillRect(0, 0, s, s);
      // Vertical stave seams
      const staveCount = 16;
      const staveW = s / staveCount;
      for (let i = 0; i < staveCount; i += 1) {
        const x = i * staveW;
        ctx.fillStyle = "rgba(42,42,42,0.75)";
        ctx.fillRect(x, 0, 2, s);
        // Wood grain fibers inside each stave
        for (let g = 0; g < 18; g += 1) {
          const gx = x + 2 + rand() * (staveW - 4);
          const shade = Math.floor(100 + rand() * 55);
          ctx.fillStyle = `rgba(${shade},${shade},${shade},0.3)`;
          ctx.fillRect(gx, 0, 1, s);
        }
      }
    },
    1,
  );

  // 4b. Woven African raised drying bed mesh bump texture
  const wovenMeshBump = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = "#525252";
      ctx.fillRect(0, 0, s, s);
      const step = 16;
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          const odd = ((x / step + y / step) & 1) === 1;
          ctx.fillStyle = odd ? "#bcbcbc" : "#969696";
          ctx.fillRect(x + 2, y + 4, step - 4, 4);
          ctx.fillStyle = odd ? "#969696" : "#bcbcbc";
          ctx.fillRect(x + 4, y + 2, 4, step - 4);
        }
      }
    },
    6,
  );

  // 5. Brushed stainless steel horizontal grain bump texture
  const steelBump = makeCanvasTexture(
    256,
    (ctx, s) => {
      const rand = seededRand(505);
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        const shade = Math.floor(112 + rand() * 34);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.45)`;
        ctx.fillRect(0, y, s, 1);
      }
    },
    2,
  );

  // 6. Soft circular radial sprite for microbes & aroma particles (eliminates harsh squares)
  const particleSprite = makeCanvasTexture(64, (ctx, s) => {
    const half = s / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.85)");
    grad.addColorStop(0.7, "rgba(255,255,255,0.28)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });

  return {
    beanBump,
    parchmentBump,
    cherryBump,
    leafBump,
    woodBump,
    wovenMeshBump,
    steelBump,
    particleSprite,
  };
}

export function disposeOrganicTextures(textures: OrganicTextures): void {
  Object.values(textures).forEach((tex) => {
    if (tex) tex.dispose();
  });
}
