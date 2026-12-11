import { Color, DoubleSide, type Material, MeshBasicMaterial, MeshStandardMaterial, type MeshStandardMaterialParameters, type Texture, Vector2 } from "three";
import { fabricTexture, leafTexture, woodGrainTexture } from "../core/textures";
import {
  aoBlobTexture,
  aoStripTexture,
  asphalt,
  concrete,
  grass,
  marble,
  oakPlanks,
  plaster,
  stucco,
  type SurfaceTextures,
  tiles,
  weave,
  woodGrain,
} from "./textures";

/**
 * Materials shared by every part of the house. Textured materials carry
 * `userData.uvScale` (metres per texture repeat): the builder maps their
 * UVs from world positions, so planks, tiles and plaster keep the same
 * scale on every wall and floor.
 */

export const yieldToMain = () =>
  new Promise<void>((resolve) => {
    const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    if (s?.yield) void s.yield().then(resolve);
    else setTimeout(resolve, 0);
  });

function std(params: MeshStandardMaterialParameters, uvScale?: number) {
  const m = new MeshStandardMaterial(params);
  if (uvScale) m.userData.uvScale = uvScale;
  return m;
}

function surface(t: SurfaceTextures, params: MeshStandardMaterialParameters, uvScale: number, normal = 1) {
  return std(
    {
      map: t.map,
      normalMap: t.normalMap ?? null,
      normalScale: new Vector2(normal, normal),
      ...params,
    },
    uvScale,
  );
}

export async function createHouseMaterials() {
  const textures: Texture[] = [];
  const keep = <T extends SurfaceTextures>(t: T) => {
    textures.push(t.map);
    if (t.normalMap) textures.push(t.normalMap);
    return t;
  };

  const oak = keep(oakPlanks());
  await yieldToMain();
  const porcelain = keep(
    tiles({ seed: 3, cols: 2, rows: 2, base: [226, 222, 214], vary: 0.05, grout: "#bdb7ad", groutWidth: 2, veins: 14, bevel: 2, normal: 2 }),
  );
  await yieldToMain();
  const slate = keep(tiles({ seed: 5, cols: 4, rows: 4, base: [92, 94, 96], vary: 0.14, grout: "#5b5c5d", groutWidth: 3, speck: 4000, bevel: 2, normal: 2.5 }));
  await yieldToMain();
  const subway = keep(
    tiles({ seed: 7, cols: 4, rows: 12, base: [240, 240, 236], vary: 0.04, grout: "#cfcac2", groutWidth: 2.4, offset: true, glaze: true, bevel: 3, normal: 3 }),
  );
  await yieldToMain();
  const bathWall = keep(
    tiles({ seed: 9, cols: 2, rows: 4, base: [222, 216, 206], vary: 0.06, grout: "#c4bcae", groutWidth: 2, glaze: true, veins: 8, bevel: 2, normal: 2 }),
  );
  await yieldToMain();
  const pavers = keep(
    tiles({ seed: 11, cols: 4, rows: 4, base: [186, 132, 98], vary: 0.16, grout: "#8a7b6c", groutWidth: 5, speck: 5000, bevel: 0, normal: 3.5, weather: 60 }),
  );
  await yieldToMain();
  const paint = keep(plaster());
  await yieldToMain();
  const render = keep(stucco());
  await yieldToMain();
  const crete = keep(concrete());
  await yieldToMain();
  const quartz = keep(marble());
  const lightWood = keep(woodGrain(13, [214, 178, 132], [160, 118, 78]));
  await yieldToMain();
  const lawn = keep(grass());
  const road = keep(asphalt());
  const walnutMap = woodGrainTexture();
  const cloth = fabricTexture();
  const rope = weave();
  const leaf = leafTexture();
  const strip = aoStripTexture();
  const blob = aoBlobTexture();
  textures.push(walnutMap, cloth, rope, leaf, strip, blob);

  const fabric = (color: string, roughness = 0.95) => std({ color, roughness, map: cloth }, 0.5);

  const mats = {
    // floors
    oak: surface(oak, { roughness: 0.52, color: "#ffffff" }, 1.44, 0.6),
    oakTread: surface(oak, { roughness: 0.48, color: "#f2e6d8" }, 1.44, 0.4),
    porcelain: surface(porcelain, { roughness: 0.22, metalness: 0, color: "#ffffff" }, 1.2, 0.7),
    slate: surface(slate, { roughness: 0.62, color: "#ffffff" }, 1.2, 0.8),
    pavers: surface(pavers, { roughness: 0.92, color: "#ffffff" }, 1.6, 1),
    // walls
    paintWhite: surface(paint, { color: "#f4f1ec", roughness: 0.94 }, 2.4, 0.35),
    paintWarm: surface(paint, { color: "#efe3d2", roughness: 0.94 }, 2.4, 0.35),
    paintSage: surface(paint, { color: "#a9b59c", roughness: 0.94 }, 2.4, 0.35),
    paintClay: surface(paint, { color: "#d9a88a", roughness: 0.94 }, 2.4, 0.35),
    paintNavy: surface(paint, { color: "#3a4a6b", roughness: 0.92 }, 2.4, 0.35),
    ceiling: surface(paint, { color: "#fbfaf7", roughness: 0.97 }, 2.4, 0.2),
    subway: surface(subway, { roughness: 0.18, color: "#ffffff" }, 0.6, 0.6),
    subwaySage: surface(subway, { roughness: 0.2, color: "#cfe0d0" }, 0.6, 0.6),
    bathWall: surface(bathWall, { roughness: 0.2, color: "#ffffff" }, 1.2, 0.6),
    exterior: surface(render, { color: "#f4ead8", roughness: 0.96 }, 2.0, 0.9),
    exteriorAccent: surface(render, { color: "#c9b89f", roughness: 0.96 }, 2.0, 0.9),
    concrete: surface(crete, { color: "#ffffff", roughness: 0.9 }, 2.0, 0.7),
    // wood
    walnut: std({ map: walnutMap, roughness: 0.55, color: "#ffffff" }, 1.1),
    lightWood: surface(lightWood, { roughness: 0.6, color: "#ffffff" }, 1.1),
    painted: std({ color: "#f3f0ea", roughness: 0.6 }),
    cabinetGreen: std({ color: "#55705f", roughness: 0.55 }),
    cabinetNavy: std({ color: "#2c3c5c", roughness: 0.55 }),
    // stone & metal
    quartz: surface(quartz, { roughness: 0.18, color: "#ffffff" }, 1.4),
    steel: std({ color: "#c9ccd0", roughness: 0.26, metalness: 0.9 }),
    brushed: std({ color: "#a9adb3", roughness: 0.38, metalness: 0.85 }),
    chrome: std({ color: "#eef1f5", roughness: 0.06, metalness: 1 }),
    brass: std({ color: "#c9a25c", roughness: 0.3, metalness: 0.95 }),
    blackMetal: std({ color: "#1d1f22", roughness: 0.45, metalness: 0.6 }),
    aluminium: std({ color: "#d3d7dc", roughness: 0.35, metalness: 0.8 }),
    mirror: std({ color: "#ffffff", roughness: 0.02, metalness: 1, envMapIntensity: 1.6 }),
    ceramic: std({ color: "#f7f7f5", roughness: 0.12 }),
    ceramicDark: std({ color: "#2b2d30", roughness: 0.25 }),
    blackGlass: std({ color: "#050608", roughness: 0.08, metalness: 0.2 }),
    plasticWhite: std({ color: "#eeeeea", roughness: 0.45 }),
    plasticBlack: std({ color: "#18191b", roughness: 0.5 }),
    rubber: std({ color: "#1b1b1c", roughness: 0.9 }),
    terracotta: std({ color: "#b8643f", roughness: 0.85 }),
    potWhite: std({ color: "#e9e5dd", roughness: 0.7 }),
    potCharcoal: std({ color: "#3b3c3e", roughness: 0.8 }),
    soil: std({ color: "#2b1c12", roughness: 1 }),
    paper: std({ color: "#f5f2ea", roughness: 0.9 }),
    // textiles
    linen: fabric("#f1ede6"),
    duvet: fabric("#e9e4da"),
    sofaWarm: fabric("#c9bba6"),
    sofaTeal: fabric("#3f6463"),
    cushionMustard: fabric("#d2a043"),
    cushionClay: fabric("#bb6a4b"),
    cushionNavy: fabric("#33456d"),
    curtain: std({ color: "#efe7da", roughness: 0.95, map: cloth, side: DoubleSide }, 0.5),
    outdoorFabric: fabric("#e7dccb"),
    towel: fabric("#cfd8d3"),
    rope: std({ map: rope, roughness: 0.95 }, 0.35),
    leaf: std({ map: leaf, alphaTest: 0.45, roughness: 0.75, side: DoubleSide, color: "#ffffff" }),
    leafSolid: std({ color: "#3f7a3c", roughness: 0.8 }),
    bark: std({ color: "#5a4636", roughness: 0.95 }),
    // outdoors
    grass: surface(lawn, { roughness: 1, color: "#ffffff" }, 4),
    asphalt: surface(road, { roughness: 0.95, color: "#ffffff" }, 3),
    neighbour: std({ vertexColors: true, roughness: 0.92 }),
    /** Small coloured props (books, fruit, jars) in one material; colour per vertex. */
    tinted: std({ vertexColors: true, roughness: 0.7 }),
    hedge: std({ color: "#3f6a33", roughness: 0.95 }),
    // glass
    glass: std({
      color: "#cfe2ee",
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      envMapIntensity: 1.4,
      side: DoubleSide,
    }),
    frosted: std({ color: "#e8eef2", roughness: 0.35, transparent: true, opacity: 0.72, envMapIntensity: 0.8 }),
    showerGlass: std({
      color: "#dfeef2",
      roughness: 0.05,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: DoubleSide,
      envMapIntensity: 1.2,
    }),
    water: std({ color: "#9fc6d8", roughness: 0.05, transparent: true, opacity: 0.55 }),
    // emissive
    bulb: new MeshBasicMaterial({ color: "#fff0d8", toneMapped: false }),
    screenOff: std({ color: "#08090b", roughness: 0.12, metalness: 0.3 }),
    fridgeLight: new MeshBasicMaterial({ color: "#f4f8ff" }),
    // ambient-occlusion decals (black, alpha from the gradient)
    aoStrip: new MeshBasicMaterial({
      color: "#000000",
      vertexColors: true,
      side: DoubleSide,
      alphaMap: strip,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    aoBlob: new MeshBasicMaterial({
      color: "#000000",
      vertexColors: true,
      side: DoubleSide,
      alphaMap: blob,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  };

  // vertex-coloured materials need a white base
  mats.neighbour.color = new Color("#ffffff");
  mats.aoStrip.userData.decal = true;
  mats.aoBlob.userData.decal = true;

  return {
    mats,
    dispose() {
      Object.values(mats).forEach((m: Material) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

export type HouseMaterials = Awaited<ReturnType<typeof createHouseMaterials>>["mats"];
