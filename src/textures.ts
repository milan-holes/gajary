import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTexture(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export type WallStyle = 'doubleWhite' | 'doubleBrown' | 'wideWhite' | 'wideBrown' | 'raisedWhite' | 'raisedBrown' | 'civic' | 'shop' | TownWall;
/** Walls of towns: curtain walls, large panes in a frame, ribbons of windows, and prefabricated blocks with a loggia in every third bay. */
export type TownWall = 'glass' | 'grid' | 'bands' | 'loggia' | 'frame';
/** Colours of balconies seen in Bratislava, paler than in the pictures: brick, orange, yellow, green, blue, rose, grey. Number 0 is none; scripts/place_looks.py counts the same way. */
export const ACCENTS = [0xffffff, 0xbd8272, 0xe2b48e, 0xe8d59c, 0xb4c7a5, 0xa9c0d4, 0xcf9a9c, 0x8f9499];
/** A wall of loggias keeps the number of its colour in whole steps of this in its texture coordinate, which the repeating picture does not see. */
export const ACCENT_STEP = 512;

export interface TextureBundle {
  asphaltSide: THREE.CanvasTexture;
  concretePlates: THREE.CanvasTexture;
  paverTan: THREE.CanvasTexture;
  paverGrey: THREE.CanvasTexture;
  zebraCrosswalk: THREE.CanvasTexture;
  gravel: THREE.CanvasTexture;
  grassBase: THREE.CanvasTexture;
  groundSpeckle: THREE.CanvasTexture;
  soccerPitch: THREE.CanvasTexture;
  roofTerracotta: THREE.CanvasTexture;
  roofSlate: THREE.CanvasTexture;
  churchFacade: THREE.CanvasTexture;
  /** One window bay of white plaster, tinted per building by vertex colour. */
  /** Windowed wall bays by style; `glow` masks the panes that light up at night. */
  walls: Record<WallStyle, { map: THREE.CanvasTexture; glow: THREE.CanvasTexture }>;
  wallPlain: THREE.CanvasTexture;
  /** Neutral tiles, tinted with the roof colour sampled from aerial imagery. */
  roofTiles: THREE.CanvasTexture;
  roofFelt: THREE.CanvasTexture;
  civicFacade: THREE.CanvasTexture;
  industrialFacade: THREE.CanvasTexture;
  shopFacade: THREE.CanvasTexture;
  bunkerConcrete: THREE.CanvasTexture;
  fenceConcrete: THREE.CanvasTexture;
  fenceWood: THREE.CanvasTexture;
  fenceCorrugated: THREE.CanvasTexture;
  createSignTexture: (title: string, subtitle: string, bg: string, fg: string, border?: string, size?: number) => THREE.CanvasTexture;
  createPlateTexture: (code: string) => THREE.CanvasTexture;
}

export function createTextureBundle(): TextureBundle {
  // 2. Unmarked sun-bleached light warm-grey residential street asphalt (all 13 residential streets!)
  const [cSide, ctxSide] = makeCanvas(256, 256);
  ctxSide.fillStyle = '#9c9992';
  ctxSide.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 146 + Math.floor(Math.random() * 20);
    ctxSide.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
    ctxSide.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Dusty/grass-stained road edges
  ctxSide.fillStyle = 'rgba(154, 146, 128, 0.38)';
  ctxSide.fillRect(0, 0, 10, 256);
  ctxSide.fillRect(246, 0, 10, 256);
  const asphaltSide = toTexture(cSide, 1, 1);

  // Large precast concrete slabs used on mapped access roads.
  const [cConcrete, ctxConcrete] = makeCanvas(128, 256);
  ctxConcrete.fillStyle = '#aaa8a0';
  ctxConcrete.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 64) {
    ctxConcrete.fillStyle = y % 128 === 0 ? '#b5b2aa' : '#a9a69f';
    ctxConcrete.fillRect(2, y + 2, 124, 60);
    ctxConcrete.strokeStyle = '#787970';
    ctxConcrete.strokeRect(1, y + 1, 126, 62);
  }
  const concretePlates = toTexture(cConcrete);

  // 3a. Sand/Tan Interlocking Concrete Pavers (#C4B79E — central Hlavná, Obecný úrad & Church park)
  const [cPaveT, ctxPaveT] = makeCanvas(128, 128);
  ctxPaveT.fillStyle = '#c4b79e';
  ctxPaveT.fillRect(0, 0, 128, 128);
  ctxPaveT.strokeStyle = 'rgba(95, 86, 70, 0.35)';
  ctxPaveT.lineWidth = 2;
  for (let y = 0; y < 128; y += 16) {
    const off = (y / 16) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 128; x += 32) {
      ctxPaveT.fillStyle = (x + y) % 48 === 0 ? '#cbbda3' : '#bdb096';
      ctxPaveT.fillRect(x + off + 1, y + 1, 30, 14);
      ctxPaveT.strokeRect(x + off, y, 32, 16);
    }
  }
  const paverTan = toTexture(cPaveT, 2, 2);

  // 3b. Grey Interlocking Zigzag Pavers (#9E9C96 — 1. mája north, Skuteckého north, Levárska, Gagarinova, Štefánikova)
  const [cPaveG, ctxPaveG] = makeCanvas(128, 128);
  ctxPaveG.fillStyle = '#9e9c96';
  ctxPaveG.fillRect(0, 0, 128, 128);
  ctxPaveG.strokeStyle = 'rgba(62, 62, 58, 0.38)';
  ctxPaveG.lineWidth = 2;
  for (let y = 0; y < 128; y += 16) {
    const off = (y / 16) % 2 === 0 ? 0 : 12;
    for (let x = -16; x < 128; x += 24) {
      ctxPaveG.fillStyle = (x + y) % 32 === 0 ? '#a8a6a0' : '#94928c';
      ctxPaveG.fillRect(x + off + 1, y + 1, 22, 14);
      ctxPaveG.strokeRect(x + off, y, 24, 16);
    }
  }
  const paverGrey = toTexture(cPaveG, 2, 2);

  // 3c. Zebra Crosswalk texture
  const [cZeb, ctxZeb] = makeCanvas(256, 128);
  ctxZeb.fillStyle = '#7e7c76';
  ctxZeb.fillRect(0, 0, 256, 128);
  ctxZeb.fillStyle = '#f1efe8';
  for (let x = 14; x < 246; x += 36) {
    ctxZeb.fillRect(x, 12, 20, 104);
  }
  const zebraCrosswalk = toTexture(cZeb, 1, 1);

  // 3d. Gravel / dirt track
  const [cGrav, ctxGrav] = makeCanvas(256, 256);
  ctxGrav.fillStyle = '#9b917d';
  ctxGrav.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 122 + Math.floor(Math.random() * 52);
    ctxGrav.fillStyle = `rgb(${v},${v - 8},${v - 20})`;
    ctxGrav.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const gravel = toTexture(cGrav, 1, 1);

  // 4. Záhorie meadow grass base (fine, non-pixelated crisp grass under satellite)
  const [cGrass, ctxGrass] = makeCanvas(512, 512);
  ctxGrass.fillStyle = '#6c8549';
  ctxGrass.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    const g = 112 + Math.floor(Math.random() * 34);
    ctxGrass.fillStyle = `rgb(${Math.floor(g * 0.78)},${g},${Math.floor(g * 0.52)})`;
    ctxGrass.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const grassBase = toTexture(cGrass, 210, 210);

  // 4b. Transparent dry-grass speckle that gives the blurry orthophoto detail at eye height
  const [cSpk, ctxSpk] = makeCanvas(512, 512);
  for (let i = 0; i < 26000; i++) {
    const t = Math.random();
    ctxSpk.fillStyle = t < 0.4 ? 'rgba(186,176,128,0.42)' : t < 0.75 ? 'rgba(112,130,72,0.42)' : 'rgba(70,72,48,0.32)';
    ctxSpk.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1 + Math.random() * 4);
  }
  const groundSpeckle = toTexture(cSpk, 620, 620);
  groundSpeckle.anisotropy = 2;

  // 5. ŠK Gajary Soccer Pitch texture
  const [cPitch, ctxPitch] = makeCanvas(512, 1024);
  for (let i = 0; i < 16; i++) {
    ctxPitch.fillStyle = i % 2 === 0 ? '#44752e' : '#4e7d34';
    ctxPitch.fillRect(0, i * 64, 512, 64);
  }
  ctxPitch.strokeStyle = 'rgba(255,255,255,0.92)';
  ctxPitch.lineWidth = 6;
  ctxPitch.strokeRect(28, 34, 456, 956);
  ctxPitch.beginPath();
  ctxPitch.moveTo(28, 512);
  ctxPitch.lineTo(484, 512);
  ctxPitch.stroke();
  ctxPitch.beginPath();
  ctxPitch.arc(256, 512, 68, 0, Math.PI * 2);
  ctxPitch.stroke();
  ctxPitch.strokeRect(116, 34, 280, 140);
  ctxPitch.strokeRect(184, 34, 144, 52);
  ctxPitch.strokeRect(116, 850, 280, 140);
  ctxPitch.strokeRect(184, 938, 144, 52);
  const soccerPitch = toTexture(cPitch, 1, 1);

  // 6. Terracotta Slovak clay roof tiles
  const [cRoofT, ctxRoofT] = makeCanvas(256, 256);
  ctxRoofT.fillStyle = '#a84d38';
  ctxRoofT.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctxRoofT.fillStyle = y % 32 === 0 ? '#b65842' : '#9c432f';
    ctxRoofT.fillRect(0, y, 256, 14);
    ctxRoofT.fillStyle = 'rgba(40, 12, 5, 0.35)';
    ctxRoofT.fillRect(0, y + 13, 256, 3);
    for (let x = y % 32 === 0 ? 0 : 12; x < 256; x += 24) {
      ctxRoofT.fillStyle = 'rgba(255,200,170,0.14)';
      ctxRoofT.fillRect(x, y, 2, 13);
    }
  }
  const roofTerracotta = toTexture(cRoofT, 2, 2);

  // 7. Dark slate / brown-charcoal & diamond eternit roof tiles
  const [cRoofS, ctxRoofS] = makeCanvas(256, 256);
  ctxRoofS.fillStyle = '#47423e';
  ctxRoofS.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctxRoofS.fillStyle = y % 32 === 0 ? '#524d49' : '#3e3a37';
    ctxRoofS.fillRect(0, y, 256, 14);
    ctxRoofS.fillStyle = 'rgba(0,0,0,0.35)';
    ctxRoofS.fillRect(0, y + 14, 256, 2);
  }
  const roofSlate = toTexture(cRoofS, 2, 2);

  // 8. Kostol Zvestovania Pána — real Street View butter-yellow ochre stucco (#DEC366) with crisp cream trim (#F2EFE6)
  const [cChurch, ctxChurch] = makeCanvas(512, 512);
  ctxChurch.fillStyle = '#dec366';
  ctxChurch.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2000; i++) {
    ctxChurch.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(130,90,20,0.06)';
    ctxChurch.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  ctxChurch.fillStyle = '#f2efe6';
  ctxChurch.fillRect(0, 445, 512, 67);
  ctxChurch.fillRect(0, 0, 512, 24);
  ctxChurch.fillRect(0, 240, 512, 14);
  for (let x = 24; x < 512; x += 128) {
    ctxChurch.fillStyle = '#f2efe6';
    ctxChurch.fillRect(x, 24, 24, 421);
    ctxChurch.fillStyle = 'rgba(0,0,0,0.12)';
    ctxChurch.fillRect(x + 24, 24, 5, 421);
  }
  for (let x = 68; x < 512; x += 128) {
    ctxChurch.fillStyle = '#f2efe6';
    ctxChurch.beginPath();
    ctxChurch.roundRect(x - 6, 74, 56, 128, [28, 28, 0, 0]);
    ctxChurch.fill();
    ctxChurch.fillStyle = '#2c2f33';
    ctxChurch.beginPath();
    ctxChurch.roundRect(x, 80, 44, 118, [22, 22, 0, 0]);
    ctxChurch.fill();
    ctxChurch.strokeStyle = '#e5e0d4';
    ctxChurch.lineWidth = 3;
    ctxChurch.beginPath();
    ctxChurch.moveTo(x + 22, 80);
    ctxChurch.lineTo(x + 22, 198);
    ctxChurch.moveTo(x, 138);
    ctxChurch.lineTo(x + 44, 138);
    ctxChurch.stroke();
  }
  const churchFacade = toTexture(cChurch, 2, 1);

  // 9. Village house walls: one 3.1 m bay, white so vertex colours give the plaster shade
  const plaster = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(120,110,95,0.045)' : 'rgba(60,55,50,0.04)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    // Rain streaks and splash dirt above the plinth
    const dirt = ctx.createLinearGradient(0, 380, 0, 452);
    dirt.addColorStop(0, 'rgba(90,80,66,0)');
    dirt.addColorStop(1, 'rgba(90,80,66,0.2)');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, 380, 512, 72);
    ctx.fillStyle = '#8f877e';
    ctx.fillRect(0, 452, 512, 60);
    ctx.fillStyle = 'rgba(40,36,32,0.35)';
    ctx.fillRect(0, 450, 512, 3);
  };
  /** Window `w` px wide split into `leaves`; the shutter box sits under the lintel on newer ones. */
  const makeWall = (frame: string, w: number, h: number, top: number, leaves: number[], shutter: boolean, raised = false) => {
    const [c, ctx] = makeCanvas(512, 512);
    const [cg, g] = makeCanvas(512, 512);
    g.fillStyle = '#000000';
    g.fillRect(0, 0, 512, 512);
    plaster(ctx);
    if (raised) {
      // Raised 1970s basement, masonry plinth and small cellar window as on 1. mája.
      ctx.fillStyle = '#9b8b80';
      ctx.fillRect(0, 381, 512, 131);
      ctx.strokeStyle = '#82766c';
      ctx.lineWidth = 2;
      for (let y = 389; y < 512; y += 14) ctx.strokeRect(0, y, 512, 13);
      ctx.fillStyle = '#c9c4b8';
      ctx.fillRect(202, 413, 108, 48);
      ctx.fillStyle = '#52606a';
      ctx.fillRect(209, 420, 94, 34);
      ctx.fillStyle = frame;
      ctx.fillRect(254, 420, 4, 34);
    }
    const x0 = 256 - w / 2;
    // Reveal shadow, frame, sill
    ctx.fillStyle = 'rgba(50,45,40,0.42)';
    ctx.fillRect(x0 - 7, top - 8, w + 14, h + 12);
    ctx.fillStyle = frame;
    ctx.fillRect(x0, top, w, h);
    if (shutter) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let y = top + 3; y < top + 26; y += 6) ctx.fillRect(x0 + 3, y, w - 6, 2);
    }
    const y0 = top + (shutter ? 32 : 9);
    const inner = w - 16 - (leaves.length - 1) * 11;
    let x = x0 + 8;
    for (const part of leaves) {
      const lw = inner * part;
      const lh = top + h - 9 - y0;
      const glass = ctx.createLinearGradient(x, y0, x + lw * 0.6, y0 + lh);
      // By day the panes mirror the sky; the street photos show them grey-blue, never black
      glass.addColorStop(0, '#b3c2cc');
      glass.addColorStop(0.45, '#71818c');
      glass.addColorStop(1, '#46535d');
      ctx.fillStyle = glass;
      ctx.fillRect(x, y0, lw, lh);
      // Net curtain
      ctx.fillStyle = 'rgba(238,236,228,0.42)';
      ctx.fillRect(x, y0, lw, lh * 0.62);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y0, lw, lh);
      const warm = g.createLinearGradient(0, y0, 0, y0 + lh);
      warm.addColorStop(0, '#ffd796');
      warm.addColorStop(1, '#c98a45');
      g.fillStyle = warm;
      g.fillRect(x + 2, y0 + 2, lw - 4, lh - 4);
      x += lw + 11;
    }
    ctx.fillStyle = '#c9c3b8';
    ctx.fillRect(x0 - 12, top + h + 1, w + 24, 10);
    ctx.fillStyle = 'rgba(40,36,32,0.25)';
    ctx.fillRect(x0 - 10, top + h + 11, w + 20, 5);
    return { map: toTexture(c), glow: toTexture(cg) };
  };
  /** One storey, and as many bays as the picture is wide. Proportions after Street View pictures of Bratislava (wiki/sources/street-view.md). */
  const townWall = (bays: number, paint: (ctx: CanvasRenderingContext2D, g: CanvasRenderingContext2D, pane: (x: number, y: number, w: number, h: number, lit?: boolean) => void) => void) => {
    const [c, ctx] = makeCanvas(bays * 256, 256);
    const [cg, g] = makeCanvas(bays * 256, 256);
    g.fillStyle = '#000000';
    g.fillRect(0, 0, bays * 256, 256);
    ctx.fillStyle = '#f4f4f1';
    ctx.fillRect(0, 0, bays * 256, 256);
    paint(ctx, g, (x, y, w, h, lit = true) => {
      const sky = ctx.createLinearGradient(x, y, x + w * 0.5, y + h);
      sky.addColorStop(0, '#a9b9c4');
      sky.addColorStop(0.5, '#6d7d89');
      sky.addColorStop(1, '#4c5962');
      ctx.fillStyle = sky;
      ctx.fillRect(x, y, w, h);
      if (!lit) return;
      g.fillStyle = '#d9a560';
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
    });
    return { map: toTexture(c), glow: toTexture(cg) };
  };
  const walls: TextureBundle['walls'] = {
    // Panes from edge to edge, a darker strip before the ceiling, thin light posts
    glass: townWall(1, (ctx, g) => {
      const sky = ctx.createLinearGradient(0, 0, 90, 256);
      sky.addColorStop(0, '#f2f7fa');
      sky.addColorStop(0.55, '#c3ced6');
      sky.addColorStop(1, '#a3b0ba');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(30,42,54,0.42)';
      ctx.fillRect(0, 196, 256, 60);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(0, 192, 256, 5);
      for (const x of [0, 128]) { ctx.fillStyle = 'rgba(25,34,44,0.55)'; ctx.fillRect(x, 0, 7, 256); }
      g.fillStyle = '#b9905c';
      g.fillRect(10, 10, 114, 176);
      g.fillRect(138, 10, 114, 176);
    }),
    grid: townWall(1, (ctx, g, pane) => {
      ctx.fillStyle = 'rgba(30,30,32,0.5)';
      ctx.fillRect(34, 26, 188, 196);
      pane(42, 36, 84, 178);
      pane(132, 36, 82, 178);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, 250, 256, 6);
    }),
    // A building never finished: floors and posts of bare concrete, and nothing behind them
    frame: townWall(1, (ctx) => {
      ctx.fillStyle = '#6b6964';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 26, 256, 70);
      ctx.fillStyle = '#b5b1a8';
      ctx.fillRect(0, 0, 256, 26);
      ctx.fillRect(0, 0, 32, 256);
      ctx.fillStyle = 'rgba(60,52,44,0.3)';
      for (const [x, y, w, h] of [[40, 4, 9, 22], [150, 8, 14, 18], [8, 60, 8, 130], [205, 2, 6, 24]]) ctx.fillRect(x, y, w, h);
    }),
    bands: townWall(1, (ctx, g, pane) => {
      ctx.fillStyle = 'rgba(30,30,32,0.55)';
      ctx.fillRect(0, 52, 256, 112);
      pane(4, 60, 120, 96);
      pane(132, 60, 120, 96);
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      ctx.fillRect(0, 164, 256, 7);
      ctx.fillRect(0, 44, 256, 4);
    }),
    loggia: townWall(3, (ctx, g, pane) => {
      // Joints of the panels
      ctx.fillStyle = 'rgba(70,64,58,0.22)';
      ctx.fillRect(0, 0, 768, 3);
      for (const x of [0, 256, 512]) ctx.fillRect(x, 0, 3, 256);
      for (const x of [58, 570]) {
        ctx.fillStyle = '#fdfdfb';
        ctx.fillRect(x - 6, 62, 152, 112);
        pane(x, 68, 62, 100);
        pane(x + 68, 68, 72, 100);
      }
      // The loggia: a shaded recess with a door and a window behind a parapet
      ctx.fillStyle = '#8d8b86';
      ctx.fillRect(270, 14, 216, 232);
      ctx.fillStyle = 'rgba(25,25,28,0.5)';
      ctx.fillRect(270, 14, 216, 34);
      ctx.fillRect(270, 14, 16, 232);
      pane(300, 54, 52, 160);
      pane(362, 54, 104, 100);
      ctx.fillStyle = '#cfccc4';
      ctx.fillRect(264, 142, 228, 106);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(264, 138, 228, 5);
      ctx.fillRect(264, 246, 228, 6);
      g.fillStyle = '#000000';
      g.fillRect(264, 138, 228, 118);
    }),
    // Shop windows: clothes, food, café, pharmacy, things, and a door. World/Shopfronts.ts says which is where
    shop: townWall(6, (ctx, g) => {
      const box = (c: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
      const disc = (c: string, x: number, y: number, rx: number, ry = rx) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
      box('#3a3d42', 0, 0, 1536, 256);
      for (let k = 0; k < 6; k++) {
        const x = k * 256, back = ctx.createLinearGradient(0, 44, 0, 232);
        back.addColorStop(0, ['#d8cfc2', '#e6e2d6', '#8d6a4c', '#e9f1ee', '#cfd6dd', '#b9b2a6'][k]);
        back.addColorStop(1, ['#9d9284', '#a9a294', '#4d3829', '#a9bdb5', '#8d99a5', '#6f6a62'][k]);
        ctx.fillStyle = back;
        ctx.fillRect(x + 9, 44, 238, k === 5 ? 212 : 184);
        g.fillStyle = ['#e0b070', '#d8c490', '#c98a45', '#b8d8c8', '#c0c8d0', '#c9a060'][k];
        g.fillRect(x + 12, 48, 232, k === 5 ? 200 : 178);
      }
      // Mannequins
      for (const [x, c, d] of [[56, '#8f2f3b', '#22262e'], [128, '#2c4a6e', '#c9b79a'], [200, '#d9c9a8', '#3c3f44']] as const) {
        disc('#e9ddcb', x, 82, 9, 12);
        box('#e9ddcb', x - 4, 92, 8, 10);
        box(c, x - 19, 100, 38, 58);
        box(c, x - 27, 102, 9, 48);
        box(c, x + 18, 102, 9, 48);
        box(d, x - 17, 158, 15, 62);
        box(d, x + 2, 158, 15, 62);
      }
      // Shelves full of goods
      const packs = ['#c8443a', '#d9a441', '#3b6ea8', '#4f8a4a', '#f0efe9', '#7a4a8a', '#e07a2c'];
      for (let r = 0; r < 4; r++) {
        box('#f4f4f0', 268, 92 + r * 38, 232, 4);
        for (let i = 0; i < 14; i++) box(packs[(i * 5 + r * 3) % 7], 272 + i * 16, 92 + r * 38 - 24 + ((i * 7 + r) % 3) * 4, 13, 24 - ((i * 7 + r) % 3) * 4);
      }
      box('#c8302c', 276, 150, 70, 52);
      box('#ffe25a', 284, 160, 54, 32);
      // Lamps, tables and chairs
      for (const x of [570, 640, 710]) { box('#2a2018', x - 1, 44, 2, 40); disc('#ffd996', x, 92, 15, 11); }
      for (const x of [590, 690]) { box('#e7dcc8', x - 30, 164, 60, 7); box('#2b211a', x - 3, 170, 6, 48); for (const s of [-44, 44]) { box('#3c2c20', x + s - 11, 142, 7, 76); box('#3c2c20', x + s - 11, 178, 26, 6); } }
      // White shelves and the green cross
      for (let r = 0; r < 4; r++) { box('#ffffff', 784, 104 + r * 34, 224, 4); for (let i = 0; i < 16; i++) box(['#ffffff', '#9fd0c0', '#4f9f86', '#d7e6f0'][(i + r) % 4], 788 + i * 14, 104 + r * 34 - 18, 10, 18); }
      box('#1f9a5a', 880, 58, 32, 88);
      box('#1f9a5a', 852, 86, 88, 32);
      // Books, bags, lamps on plinths
      for (const [x, h, c] of [[1056, 60, '#3b6ea8'], [1106, 92, '#b3402f'], [1156, 48, '#2f6f4f'], [1206, 76, '#d9a441']] as const) { box('#f2f2ee', x - 20, 222 - h, 40, h); box(c, x - 15, 222 - h - 34, 30, 34); box('rgba(255,255,255,0.5)', x - 10, 222 - h - 28, 20, 6); }
      box('#f6d84a', 1040, 56, 70, 24);
      // Two leaves of a glass door with their handles
      for (const x of [1320, 1409]) { box('#3a3d42', x - 4, 58, 92, 198); const pane = ctx.createLinearGradient(x, 64, x + 80, 250); pane.addColorStop(0, '#dfe6ea'); pane.addColorStop(1, '#8a949b'); ctx.fillStyle = pane; ctx.fillRect(x + 4, 64, 76, 186); }
      box('#d6d9dc', 1393, 128, 5, 56);
      box('#d6d9dc', 1418, 128, 5, 56);
      box('#c8302c', 1336, 96, 40, 22);
      box('#ffffff', 1342, 104, 28, 5);
      for (let k = 0; k < 6; k++) {
        const x = k * 256;
        // Reflection of the sky, frame, plinth and the strip for the name
        ctx.fillStyle = 'rgba(214,230,240,0.2)';
        ctx.beginPath();
        ctx.moveTo(x + 30, 44); ctx.lineTo(x + 110, 44); ctx.lineTo(x + 40, 228); ctx.lineTo(x + 9, 228); ctx.lineTo(x + 9, 100);
        ctx.fill();
        box('#26282c', x, 0, 9, 256);
        box('#26282c', x + 247, 0, 9, 256);
        box('#4a4e55', x, 0, 256, 38);
        box('#26282c', x, 38, 256, 7);
        if (k !== 5) box('#55504a', x, 230, 256, 26);
        else box('#26282c', x, 250, 256, 6);
      }
    }),
    doubleWhite: makeWall('#f6f6f2', 190, 200, 118, [0.5, 0.5], false),
    doubleBrown: makeWall('#6f4830', 176, 206, 116, [0.5, 0.5], false),
    wideWhite: makeWall('#f6f6f2', 316, 216, 106, [0.3, 0.4, 0.3], true),
    wideBrown: makeWall('#75492c', 300, 212, 106, [0.34, 0.66], true),
    raisedWhite: makeWall('#f6f6f2', 298, 186, 84, [0.3, 0.4, 0.3], false, true),
    raisedBrown: makeWall('#75492c', 298, 186, 84, [0.34, 0.66], false, true),
    civic: makeWall('#f2f2ee', 356, 270, 78, [0.33, 0.34, 0.33], false),
  };
  const [cPlain, ctxPlain] = makeCanvas(512, 512);
  plaster(ctxPlain);
  const wallPlain = toTexture(cPlain);

  // 9b. Neutral roof surfaces
  const [cTile, ctxTile] = makeCanvas(256, 256);
  ctxTile.fillStyle = '#f0f0f0';
  ctxTile.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const g = 224 + Math.floor(Math.random() * 31);
      ctxTile.fillStyle = `rgb(${g},${g},${g})`;
      ctxTile.fillRect(x + ((y / 32) % 2) * 16, y, 31, 28);
    }
    ctxTile.fillStyle = 'rgba(0,0,0,0.28)';
    ctxTile.fillRect(0, y + 28, 256, 4);
  }
  const roofTiles = toTexture(cTile, 0.5, 0.5);
  const [cFelt, ctxFelt] = makeCanvas(64, 64);
  ctxFelt.fillStyle = '#f4f4f4';
  ctxFelt.fillRect(0, 0, 64, 64);
  const roofFelt = toTexture(cFelt);

  // 10. Civic building facade
  const [cCiv, ctxCiv] = makeCanvas(256, 256);
  ctxCiv.fillStyle = '#ebe09a';
  ctxCiv.fillRect(0, 0, 256, 256);
  ctxCiv.fillStyle = '#a89f8d';
  ctxCiv.fillRect(0, 214, 256, 42);
  ctxCiv.fillStyle = '#f5f0dc';
  ctxCiv.fillRect(0, 118, 256, 10);
  for (let row = 0; row < 2; row++) {
    const wy = row === 0 ? 32 : 142;
    for (let wx = 20; wx < 236; wx += 58) {
      ctxCiv.fillStyle = '#f5f0dc';
      ctxCiv.fillRect(wx - 4, wy - 4, 44, 60);
      ctxCiv.fillStyle = '#2d4159';
      ctxCiv.fillRect(wx, wy, 36, 52);
      ctxCiv.fillStyle = 'rgba(180,215,245,0.28)';
      ctxCiv.fillRect(wx + 2, wy + 2, 32, 22);
      ctxCiv.fillStyle = '#4b3629';
      ctxCiv.fillRect(wx + 17, wy, 2, 52);
    }
  }
  const civicFacade = toTexture(cCiv, 2, 1);

  // 11. Shop / Commercial facade
  const [cShop, ctxShop] = makeCanvas(256, 256);
  ctxShop.fillStyle = '#efe3ce';
  ctxShop.fillRect(0, 0, 256, 256);
  ctxShop.fillStyle = '#c82829';
  ctxShop.fillRect(0, 72, 256, 22);
  ctxShop.fillStyle = '#1e2f42';
  ctxShop.fillRect(16, 110, 96, 120);
  ctxShop.fillRect(144, 110, 96, 120);
  ctxShop.fillStyle = 'rgba(255, 238, 195, 0.25)';
  ctxShop.fillRect(20, 114, 88, 112);
  ctxShop.fillRect(148, 114, 88, 112);
  const shopFacade = toTexture(cShop, 1, 1);

  // 12. Industrial facade (Kovian, halls)
  const [cInd, ctxInd] = makeCanvas(256, 256);
  ctxInd.fillStyle = '#525861';
  ctxInd.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 10) {
    ctxInd.fillStyle = x % 20 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
    ctxInd.fillRect(x, 0, 5, 256);
  }
  ctxInd.fillStyle = '#1f2937';
  ctxInd.fillRect(18, 34, 220, 44);
  const industrialFacade = toTexture(cInd, 2, 1);

  // 13. WWII Concrete Bunker texture
  const [cBunk, ctxBunk] = makeCanvas(256, 256);
  ctxBunk.fillStyle = '#73766e';
  ctxBunk.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    const v = 85 + Math.floor(Math.random() * 50);
    ctxBunk.fillStyle = `rgb(${v},${v + 2},${v - 3})`;
    ctxBunk.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  ctxBunk.fillStyle = 'rgba(65, 92, 50, 0.35)';
  ctxBunk.fillRect(0, 195, 256, 61);
  const bunkerConcrete = toTexture(cBunk, 1, 1);

  // 14. Street-Front Fence Textures (Prefab concrete, Wooden slats + stone plinth, Corrugated galvanized metal)
  const [cFConc, ctxFConc] = makeCanvas(128, 128);
  ctxFConc.fillStyle = '#b4b1aa';
  ctxFConc.fillRect(0, 0, 128, 128);
  ctxFConc.fillStyle = '#99968e';
  for (let y = 0; y < 128; y += 32) {
    ctxFConc.fillRect(0, y, 128, 4);
  }
  ctxFConc.fillStyle = '#c5c2ba';
  ctxFConc.fillRect(0, 0, 8, 128);
  ctxFConc.fillRect(120, 0, 8, 128);
  const fenceConcrete = toTexture(cFConc, 2, 1);

  const [cFWood, ctxFWood] = makeCanvas(128, 128);
  ctxFWood.fillStyle = '#9b958a'; // concrete plinth bottom
  ctxFWood.fillRect(0, 84, 128, 44);
  ctxFWood.fillStyle = '#4d3526'; // dark brown stained wood slats
  ctxFWood.fillRect(0, 0, 128, 84);
  ctxFWood.fillStyle = '#362318';
  for (let x = 0; x < 128; x += 12) {
    ctxFWood.fillRect(x, 0, 2, 84);
  }
  ctxFWood.fillStyle = '#b7afa2'; // stone piers
  ctxFWood.fillRect(0, 0, 10, 128);
  ctxFWood.fillRect(118, 0, 10, 128);
  const fenceWood = toTexture(cFWood, 2, 1);

  const [cFCorr, ctxFCorr] = makeCanvas(128, 128);
  ctxFCorr.fillStyle = '#9aa1a8';
  ctxFCorr.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 8) {
    ctxFCorr.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.16)';
    ctxFCorr.fillRect(x, 0, 4, 128);
  }
  const fenceCorrugated = toTexture(cFCorr, 3, 1);

  const createSignTexture = (
    title: string,
    subtitle: string,
    bg: string,
    fg: string,
    border = '#ffffff',
    size = 1
  ): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512 * size, 144 * size);
    ctx.scale(size, size);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 128);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 46px Barlow Condensed, sans-serif';
    ctx.fillText(title.toUpperCase(), 256, subtitle ? 56 : 74, 468);
    if (subtitle) {
      ctx.font = '600 24px Barlow Semi Condensed, sans-serif';
      ctx.globalAlpha = 0.88;
      ctx.fillText(subtitle, 256, 104, 468);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const createPlateTexture = (code: string): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(256, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#003399';
    ctx.fillRect(0, 0, 34, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SK', 17, 52);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(code, 145, 46);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    asphaltSide,
    concretePlates,
    paverTan,
    paverGrey,
    zebraCrosswalk,
    gravel,
    grassBase,
    groundSpeckle,
    soccerPitch,
    roofTerracotta,
    roofSlate,
    churchFacade,
    walls,
    wallPlain,
    roofTiles,
    roofFelt,
    civicFacade,
    industrialFacade,
    shopFacade,
    bunkerConcrete,
    fenceConcrete,
    fenceWood,
    fenceCorrugated,
    createSignTexture,
    createPlateTexture,
  };
}
