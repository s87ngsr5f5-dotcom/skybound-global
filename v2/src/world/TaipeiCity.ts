// 真實大台北 3D 立體城市引擎：
// 串流 177 塊 OSM 瓦片（97,340 棟真實多邊形立體建築 + 4 套台灣本土立面 PBR 材質 + 立體斜頂/女兒牆/退台塔冠/頂樓加蓋 +
// 19,335 條真實台北街道與跨河高架橋 + 15 座大台北地標精模 + RCSS 松山機場真實滑行道與 5 大停機坪 + 街頭動態車流）
import * as THREE from 'three';
import { DEG2RAD, clamp } from '../core/math.ts';
import type { Heightfield } from './heightfield.ts';
import type { RoadPath } from './roadPath.ts';
import type { RunwayDef } from './locations/defs.ts';
import { isPointInRivers } from './riverPath.ts';
import {
  SpatialExclusionMask,
  isInsideAirfieldPerimeter,
  runwayFrameToWorld,
  worldToRunwayLocal
} from './exclusion.ts';

const ORIGIN_LAT = 25 + (4 + 10.535 / 60) / 60;
const ORIGIN_LON = 121 + (33 + 9.085 / 60) / 60;
const METERS_PER_LON = 111319.49 * Math.cos(ORIGIN_LAT * DEG2RAD);
const METERS_PER_LAT = 110772;

function geoToWorld(lat: number, lon: number): { x: number; z: number } {
  return {
    x: (lon - ORIGIN_LON) * METERS_PER_LON,
    z: (ORIGIN_LAT - lat) * METERS_PER_LAT
  };
}

function hash2City(x: number, z: number, s: number): number {
  let n =
    Math.imul(Math.round(x * 13.7) | 0, 374761393) ^
    Math.imul(Math.round(z * 17.3) | 0, 668265263) ^
    Math.imul(s | 0, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function makePrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function repeatTex(canvas: HTMLCanvasElement, srgb = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface FacadeTexSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

function createCanvasTriple(): {
  dayC: HTMLCanvasElement;
  bumpC: HTMLCanvasElement;
  nightC: HTMLCanvasElement;
  d: CanvasRenderingContext2D;
  b: CanvasRenderingContext2D;
  n: CanvasRenderingContext2D;
} {
  const dayC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const nightC = document.createElement('canvas');
  dayC.width = dayC.height = 256;
  bumpC.width = bumpC.height = 256;
  nightC.width = nightC.height = 256;
  const d = dayC.getContext('2d')!;
  const b = bumpC.getContext('2d')!;
  const n = nightC.getContext('2d')!;
  b.fillStyle = '#808080';
  b.fillRect(0, 0, 256, 256);
  n.fillStyle = '#000000';
  n.fillRect(0, 0, 256, 256);
  return { dayC, bumpC, nightC, d, b, n };
}

/** Style 0：台灣經典磁磚步登公寓與華廈（馬賽克磁磚、內凹陽台、鐵窗、分離式冷氣機、一樓騎樓與彩色招牌） */
function makeTaipeiAptTextures(): FacadeTexSet {
  const { dayC, bumpC, nightC, d, b, n } = createCanvasTriple();
  const rnd = makePrng(104729);
  d.fillStyle = '#ebe7df';
  d.fillRect(0, 0, 256, 256);

  for (let ty = 0; ty < 256; ty += 8) {
    const off = (ty / 8) % 2 ? 6 : 0;
    for (let tx = -6; tx < 256; tx += 12) {
      const v = 224 + Math.floor(rnd() * 24);
      d.fillStyle = `rgb(${v + 2},${v},${v - 4})`;
      d.fillRect(tx + off + 1, ty + 1, 11, 7);
    }
    b.fillStyle = '#707070';
    b.fillRect(0, ty, 256, 1);
  }
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    d.fillStyle = '#f6f4ef';
    d.fillRect(0, y, 256, 3);
    d.fillStyle = 'rgba(46,43,38,0.36)';
    d.fillRect(0, y + 3, 256, 3);
    b.fillStyle = '#b4b4b4';
    b.fillRect(0, y, 256, 3);
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const bx = col * 64;
      const by = row * 64;
      const isBalcony = (row + col) % 2 === 0;
      if (isBalcony) {
        d.fillStyle = '#484f56';
        d.fillRect(bx + 5, by + 8, 54, 49);
        b.fillStyle = '#3c3c3c';
        b.fillRect(bx + 5, by + 8, 54, 49);
        d.fillStyle = '#2d4252';
        d.fillRect(bx + 9, by + 11, 34, 34);
        d.strokeStyle = '#d8dee4';
        d.lineWidth = 1.5;
        d.strokeRect(bx + 9.5, by + 11.5, 33, 33);
        // 陽台女兒牆與白鋼欄杆
        d.fillStyle = '#dedbd4';
        d.fillRect(bx + 5, by + 47, 54, 10);
        b.fillStyle = '#a8a8a8';
        b.fillRect(bx + 5, by + 47, 54, 10);
        d.fillStyle = '#e8edf2';
        d.fillRect(bx + 5, by + 35, 54, 2.5);
        for (let rx = bx + 9; rx < bx + 56; rx += 6) d.fillRect(rx, by + 36, 1.6, 11);
        // 室外冷氣主機
        d.fillStyle = '#e3e6ea';
        d.fillRect(bx + 44, by + 23, 13, 10);
        d.fillStyle = '#363d44';
        d.beginPath();
        d.arc(bx + 49, by + 28, 3.4, 0, Math.PI * 2);
        d.fill();
        if ((row * 3 + col * 5) % 7 < 3) {
          n.fillStyle = (row + col) % 3 ? '#ffd694' : '#d6eeff';
          n.fillRect(bx + 11, by + 13, 30, 22);
        }
      } else {
        d.fillStyle = '#353d45';
        d.fillRect(bx + 9, by + 13, 46, 32);
        b.fillStyle = '#484848';
        b.fillRect(bx + 9, by + 13, 46, 32);
        d.fillStyle = '#4a687a';
        d.fillRect(bx + 11, by + 15, 20, 28);
        d.fillStyle = '#364d5c';
        d.fillRect(bx + 33, by + 15, 20, 28);
        d.fillStyle = '#f2f0ea';
        d.fillRect(bx + 7, by + 45, 50, 3.5);
        if ((row * 5 + col * 3) % 6 < 3) {
          n.fillStyle = (row + col) % 2 ? '#ffd898' : '#cfeaff';
          n.fillRect(bx + 11, by + 15, 42, 28);
        }
      }
    }
  }
  // 一樓台灣騎樓柱廊與店面招牌
  for (let col = 0; col < 4; col++) {
    const bx = col * 64;
    const by = 192;
    d.fillStyle = '#e0ddd5';
    d.fillRect(bx, by + 4, 8, 60);
    d.fillRect(bx + 56, by + 4, 8, 60);
    b.fillStyle = '#bcbcbc';
    b.fillRect(bx, by + 4, 8, 60);
    b.fillRect(bx + 56, by + 4, 8, 60);
    d.fillStyle = ['#c44536', '#1f7a5c', '#2563eb', '#d97706'][col];
    d.fillRect(bx + 9, by + 6, 46, 10);
    d.fillStyle = '#9a7b56';
    d.fillRect(bx + 9, by + 20, 46, 40);
    if (col !== 2) {
      n.fillStyle = '#ffd996';
      n.fillRect(bx + 10, by + 22, 44, 36);
    }
  }
  return {
    map: repeatTex(dayC, true),
    bumpMap: repeatTex(bumpC),
    emissiveMap: repeatTex(nightC)
  };
}

/** Style 1：信義／敦北現代玻璃帷幕摩天大樓 */
function makeTaipeiGlassTextures(): FacadeTexSet {
  const { dayC, bumpC, nightC, d, b, n } = createCanvasTriple();
  d.fillStyle = '#24303a';
  d.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const bx = col * 64;
      const by = row * 64;
      d.fillStyle = '#6f8290';
      d.fillRect(bx + 2, by + 1, 60, 13);
      b.fillStyle = '#a8a8a8';
      b.fillRect(bx + 2, by + 1, 60, 13);
      const gg = d.createLinearGradient(bx + 2, by + 16, bx + 62, by + 62);
      gg.addColorStop(0, ['#b8d8e8', '#cce6f4', '#a4c8dc', '#c2e0ef'][(row + col) % 4]);
      gg.addColorStop(0.5, '#638ca4');
      gg.addColorStop(1, '#dff0fa');
      d.fillStyle = gg;
      d.fillRect(bx + 2, by + 16, 60, 46);
      b.fillStyle = '#686868';
      b.fillRect(bx + 2, by + 16, 60, 46);
      d.fillStyle = '#26323c';
      d.fillRect(bx + 31, by + 1, 2.2, 62);
      if ((row * 7 + col * 5) % 9 < 5) {
        const cool = (row + col) % 3 === 0;
        n.fillStyle = cool ? '#d2ecff' : '#ffe3b2';
        n.fillRect(bx + 4, by + 18, 56, 42);
        n.fillStyle = 'rgba(0,0,0,0.6)';
        n.fillRect(bx + 31, by + 18, 2.4, 42);
      }
    }
  }
  return {
    map: repeatTex(dayC, true),
    bumpMap: repeatTex(bumpC),
    emissiveMap: repeatTex(nightC)
  };
}

/** Style 2：紅磚與洗石子傳統街屋 */
function makeTaipeiBrickTextures(): FacadeTexSet {
  const { dayC, bumpC, nightC, d, b, n } = createCanvasTriple();
  const rnd = makePrng(229937);
  d.fillStyle = '#b8afa4';
  d.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 32; row++) {
    const y = row * 8;
    const off = (row % 2) * 8;
    for (let x = -8; x < 256; x += 16) {
      const shade = 210 + Math.floor(rnd() * 34);
      d.fillStyle = `rgb(${Math.min(255, shade + 8)},${shade},${Math.max(0, shade - 10)})`;
      d.fillRect(x + off + 1, y + 1, 14.4, 6.4);
    }
    b.fillStyle = '#6e6e6e';
    b.fillRect(0, y, 256, 1);
  }
  for (let row = 0; row < 4; row++) {
    const by = row * 64;
    d.fillStyle = '#f2ede4';
    d.fillRect(0, by, 256, 5);
    b.fillStyle = '#b2b2b2';
    b.fillRect(0, by, 256, 5);
    for (let col = 0; col < 4; col++) {
      const bx = col * 64;
      d.fillStyle = '#36414a';
      d.fillRect(bx + 15, by + 14, 34, 36);
      d.fillStyle = '#5e7988';
      d.fillRect(bx + 17, by + 16, 14, 32);
      d.fillStyle = '#e6dfd3';
      d.fillRect(bx + 12, by + 50, 40, 4);
      if ((row * 5 + col * 3) % 7 < 3) {
        n.fillStyle = '#ffd184';
        n.fillRect(bx + 18, by + 17, 28, 30);
      }
    }
  }
  return {
    map: repeatTex(dayC, true),
    bumpMap: repeatTex(bumpC),
    emissiveMap: repeatTex(nightC)
  };
}

/** Style 3：現代花崗石材住宅大樓與深挑玻璃欄杆陽台 */
function makeTaipeiCondoTextures(): FacadeTexSet {
  const { dayC, bumpC, nightC, d, b, n } = createCanvasTriple();
  const rnd = makePrng(311911);
  d.fillStyle = '#edECE7';
  d.fillRect(0, 0, 256, 256);
  for (let py = 0; py < 256; py += 32) {
    for (let px = 0; px < 256; px += 32) {
      const v = 226 + Math.floor(rnd() * 18);
      d.fillStyle = `rgb(${v + 1},${v},${v - 2})`;
      d.fillRect(px + 1, py + 1, 30.5, 30.5);
    }
  }
  for (let row = 0; row < 4; row++) {
    const by = row * 64;
    d.fillStyle = '#f7f7f4';
    d.fillRect(0, by, 256, 9);
    d.fillStyle = 'rgba(30,36,44,0.42)';
    d.fillRect(0, by + 9, 256, 4);
    b.fillStyle = '#bdbdbd';
    b.fillRect(0, by, 256, 9);
    for (let col = 0; col < 4; col++) {
      const bx = col * 64;
      d.fillStyle = '#f2f1ed';
      d.fillRect(bx, by + 9, 7, 55);
      d.fillStyle = '#334654';
      d.fillRect(bx + 10, by + 13, 50, 47);
      d.fillStyle = 'rgba(186,216,234,0.55)';
      d.fillRect(bx + 10, by + 40, 50, 20);
      if ((row * 5 + col * 7) % 8 < 4) {
        n.fillStyle = '#ffe1ad';
        n.fillRect(bx + 12, by + 15, 46, 25);
      }
    }
  }
  return {
    map: repeatTex(dayC, true),
    bumpMap: repeatTex(bumpC),
    emissiveMap: repeatTex(nightC)
  };
}

function makeFlatRoofTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const d = c.getContext('2d')!;
  const rnd = makePrng(409913);
  d.fillStyle = '#dce0dd';
  d.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const v = 212 + Math.floor(rnd() * 24);
      d.fillStyle = `rgb(${v},${v + 2},${v})`;
      d.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  // 台灣標誌性不鏽鋼圓柱水塔與冷卻空調機組
  for (const [tx, ty, tr] of [
    [48, 54, 11],
    [74, 56, 9],
    [192, 188, 12],
    [166, 192, 9]
  ]) {
    d.fillStyle = 'rgba(28,34,40,0.35)';
    d.beginPath();
    d.arc(tx + 4, ty + 4, tr, 0, Math.PI * 2);
    d.fill();
    const tg = d.createRadialGradient(tx - tr * 0.3, ty - tr * 0.3, 1, tx, ty, tr);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.55, '#d2dae2');
    tg.addColorStop(1, '#8c97a2');
    d.fillStyle = tg;
    d.beginPath();
    d.arc(tx, ty, tr, 0, Math.PI * 2);
    d.fill();
  }
  for (const [ax, ay, aw, ah] of [
    [146, 38, 34, 18],
    [42, 164, 30, 22]
  ]) {
    d.fillStyle = '#e4e8ec';
    d.fillRect(ax, ay, aw, ah);
    d.fillStyle = '#47505a';
    d.beginPath();
    d.arc(ax + aw * 0.5, ay + ah * 0.5, 6, 0, Math.PI * 2);
    d.fill();
  }
  return repeatTex(c, true);
}

function makePitchedRoofTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const d = c.getContext('2d')!;
  d.fillStyle = '#e4e5e3';
  d.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    d.fillStyle = '#f7f7f5';
    d.fillRect(x, 0, 2, 256);
    d.fillStyle = '#dbdcdd';
    d.fillRect(x + 2, 0, 3, 256);
    d.fillStyle = '#a8aeb4';
    d.fillRect(x + 5, 0, 2, 256);
  }
  for (let y = 0; y < 256; y += 32) {
    d.fillStyle = 'rgba(48,52,58,0.28)';
    d.fillRect(0, y, 256, 2);
  }
  return repeatTex(c, true);
}

function makeCityRoadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const d = c.getContext('2d')!;
  d.fillStyle = '#8b8f94';
  d.fillRect(0, 0, 256, 256);
  d.fillStyle = '#2d3137';
  d.fillRect(12, 0, 232, 256);
  for (let i = 0; i < 2400; i++) {
    const px = 12 + ((i * 173) % 232);
    const py = (i * 311) % 256;
    d.fillStyle = i % 2 === 0 ? '#363b42' : '#25292e';
    d.fillRect(px, py, 2, 2);
  }
  d.fillStyle = '#e5e7eb';
  d.fillRect(17, 0, 3, 256);
  d.fillRect(236, 0, 3, 256);
  d.fillStyle = '#eab308';
  d.fillRect(124, 0, 2.5, 256);
  d.fillRect(129.5, 0, 2.5, 256);
  d.fillStyle = '#e5e7eb';
  for (let y = 10; y < 256; y += 64) {
    d.fillRect(71, y, 2.5, 34);
    d.fillRect(182, y, 2.5, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

interface GeomBuf {
  p: number[];
  n: number[];
  uv: number[];
  c: number[];
}

function createBuf(): GeomBuf {
  return { p: [], n: [], uv: [], c: [] };
}

function triFlat(
  out: GeomBuf,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  cr: number,
  cg: number,
  cb: number,
  nx: number,
  ny: number,
  nz: number,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  u2: number,
  v2: number
): void {
  out.p.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  out.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  out.uv.push(u0, v0, u1, v1, u2, v2);
  out.c.push(cr, cg, cb, cr, cg, cb, cr, cg, cb);
}

function emitUpTri(
  out: GeomBuf,
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  y: number,
  cr: number,
  cg: number,
  cb: number,
  uvScale = 0.055
): void {
  if ((p1[1] - p0[1]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[1] - p0[1]) > 0) {
    triFlat(
      out,
      p0[0], y, p0[1], p1[0], y, p1[1], p2[0], y, p2[1],
      cr, cg, cb, 0, 1, 0,
      p0[0] * uvScale, p0[1] * uvScale, p1[0] * uvScale, p1[1] * uvScale, p2[0] * uvScale, p2[1] * uvScale
    );
  } else {
    triFlat(
      out,
      p0[0], y, p0[1], p2[0], y, p2[1], p1[0], y, p1[1],
      cr, cg, cb, 0, 1, 0,
      p0[0] * uvScale, p0[1] * uvScale, p2[0] * uvScale, p2[1] * uvScale, p1[0] * uvScale, p1[1] * uvScale
    );
  }
}

function emitSlopedTri(
  out: GeomBuf,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  cr: number,
  cg: number,
  cb: number,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  u2: number,
  v2: number
): void {
  const e1x = bx - ax;
  const e1y = by - ay;
  const e1z = bz - az;
  const e2x = cx - ax;
  const e2y = cy - ay;
  const e2z = cz - az;
  let nx = e1y * e2z - e1z * e2y;
  let ny = e1z * e2x - e1x * e2z;
  let nz = e1x * e2y - e1y * e2x;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-5) return;
  nx /= len;
  ny /= len;
  nz /= len;
  if (ny < 0) {
    triFlat(out, ax, ay, az, cx, cy, cz, bx, by, bz, cr, cg, cb, -nx, -ny, -nz, u0, v0, u2, v2, u1, v1);
  } else {
    triFlat(out, ax, ay, az, bx, by, bz, cx, cy, cz, cr, cg, cb, nx, ny, nz, u0, v0, u1, v1, u2, v2);
  }
}

function emitPolygon(out: GeomBuf, points: [number, number][], y: number, color: THREE.Color, uvScale = 0.055): void {
  const n = points.length;
  const cr = color.r;
  const cg = color.g;
  const cb = color.b;
  if (n < 3) return;
  if (n === 3) {
    emitUpTri(out, points[0], points[1], points[2], y, cr, cg, cb, uvScale);
    return;
  }
  const contour = points.map((p) => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  for (let i = 0; i < tris.length; i++) {
    const ids = tris[i];
    emitUpTri(out, points[ids[0]], points[ids[1]], points[ids[2]], y, cr, cg, cb, uvScale);
  }
}

function extrudeWalls(
  out: GeomBuf,
  points: [number, number][],
  y0: number,
  y1: number,
  cr: number,
  cg: number,
  cb: number,
  nSign: number,
  uScale: number,
  vScale: number,
  uOff: number
): void {
  const v = (y1 - y0) / vScale;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const nx = (nSign * dz) / len;
    const nz = (-nSign * dx) / len;
    const u1 = uOff + len / uScale;
    triFlat(out, a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], cr, cg, cb, nx, 0, nz, uOff, 0, u1, 0, u1, v);
    triFlat(out, a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1], cr, cg, cb, nx, 0, nz, uOff, 0, u1, v, uOff, v);
  }
}

function emitHippedRoof(
  out: GeomBuf,
  points: [number, number][],
  y0: number,
  ridgeH: number,
  cx: number,
  cz: number,
  cr: number,
  cg: number,
  cb: number
): void {
  const yTop = y0 + ridgeH;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const eLen = Math.hypot(b[0] - a[0], b[1] - a[1]) / 4.5;
    const sV = Math.max(0.5, Math.hypot((a[0] + b[0]) * 0.5 - cx, (a[1] + b[1]) * 0.5 - cz, ridgeH) / 4.5);
    emitSlopedTri(out, a[0], y0, a[1], b[0], y0, b[1], cx, yTop, cz, cr, cg, cb, 0, 0, eLen, 0, eLen * 0.5, sV);
  }
}

function polyInfo(points: [number, number][]): { signedArea: number; area: number; cx: number; cz: number; convex: boolean } {
  const n = points.length;
  let area2 = 0;
  let cx = 0;
  let cz = 0;
  let pos = 0;
  let neg = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const c = points[(i + 2) % n];
    cx += a[0];
    cz += a[1];
    area2 += a[0] * b[1] - b[0] * a[1];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (cr > 1e-4) pos++;
    else if (cr < -1e-4) neg++;
  }
  const area = Math.abs(area2) * 0.5;
  return {
    signedArea: area2 * 0.5,
    area,
    cx: cx / n,
    cz: cz / n,
    convex: (pos === 0 || neg === 0) && area >= 12
  };
}

function addBufMesh(group: THREE.Group, buf: GeomBuf, mat: THREE.Material, name: string, castShadow = false): void {
  if (!buf.p.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(buf.c, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = name;
  m.receiveShadow = true;
  m.castShadow = castShadow;
  group.add(m);
}

interface OsmTileEntry {
  key: string;
  cx: number;
  cz: number;
  count: number;
}

interface OsmTilePayload {
  b: Array<[number, number, number, number, number, number[]]>;
  r: Array<[number, number, number[]]>;
  w: number[][];
}

interface RcssPavementPayload {
  taxiways: Array<[number, string, number, boolean, Array<[number, number]>]>;
  aprons: Array<[number, Array<[number, number]>]>;
}

interface LandmarkSite {
  name: string;
  lat: number;
  lon: number;
  radius: number;
  height: number;
  type: string;
  x?: number;
  z?: number;
}

const TAIPEI_LANDMARK_SITES: LandmarkSite[] = [
  { name: '臺北101', lat: 25.03396, lon: 121.5645, radius: 62, height: 508, type: '101' },
  { name: '臺北南山廣場', lat: 25.0354, lon: 121.5663, radius: 56, height: 272, type: 'nanshan' },
  { name: '富邦信義A25', lat: 25.0392, lon: 121.5675, radius: 48, height: 266, type: 'fubon' },
  { name: '國泰置地廣場', lat: 25.0407, lon: 121.5668, radius: 48, height: 212, type: 'cathay' },
  { name: '陶朱隱園', lat: 25.0378, lon: 121.5714, radius: 44, height: 100, type: 'taozhu' },
  { name: '臺北大巨蛋', lat: 25.04242, lon: 121.5594, radius: 154, height: 74.5, type: 'dome' },
  { name: '臺北小巨蛋', lat: 25.0519, lon: 121.55074, radius: 115, height: 42, type: 'arena' },
  { name: '圓山大飯店', lat: 25.07846, lon: 121.52648, radius: 86, height: 87, type: 'hotel' },
  { name: '美麗華摩天輪', lat: 25.0833, lon: 121.5574, radius: 68, height: 100, type: 'miramar' },
  { name: '新光摩天大樓', lat: 25.04625, lon: 121.5152, radius: 46, height: 245, type: 'tower' },
  { name: '臺北車站', lat: 25.0478, lon: 121.517, radius: 118, height: 49, type: 'station' },
  { name: '中正紀念堂', lat: 25.0346, lon: 121.5219, radius: 62, height: 70, type: 'memorial' },
  { name: '台北流行音樂中心', lat: 25.0519, lon: 121.5975, radius: 68, height: 45, type: 'tmc' }
];

export class TaipeiCitySystem {
  readonly group = new THREE.Group();
  readonly mask = new SpatialExclusionMask(96);

  private readonly hf: Heightfield;
  private readonly runway: RunwayDef;
  private readonly mainRoad: RoadPath | null;

  private readonly wallMats: THREE.MeshStandardMaterial[];
  private readonly roofFlatMat: THREE.MeshStandardMaterial;
  private readonly roofPitchedMat: THREE.MeshStandardMaterial;
  private readonly streetMat: THREE.MeshStandardMaterial;
  private readonly curbMat: THREE.MeshStandardMaterial;
  private readonly stripeMat: THREE.MeshStandardMaterial;
  private readonly riverMat: THREE.MeshStandardMaterial;
  private readonly glowMats: THREE.MeshStandardMaterial[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];

  private readonly tilesGroup = new THREE.Group();
  private readonly landmarksGroup = new THREE.Group();
  private readonly airportPavementGroup = new THREE.Group();
  private ferrisWheelRotor: THREE.Group | null = null;

  private tileManifest: OsmTileEntry[] | null = null;
  private readonly loadedTiles = new Map<string, THREE.Group>();
  private readonly pendingKeys = new Set<string>();
  private readonly buildQueue: Array<{ key: string; cx: number; cz: number; started: boolean; gen: Generator<void, THREE.Group, unknown> }> = [];
  private readonly trafficRoutes: Array<{ pts: number[]; segLens: number[]; totalLen: number; width: number; bridge: number }> = [];

  private trafficCars: THREE.InstancedMesh | null = null;
  private trafficHeads: THREE.InstancedMesh | null = null;
  private trafficTails: THREE.InstancedMesh | null = null;
  private readonly carAgents: Array<{ routeIdx: number; t: number; speed: number; laneSign: number }> = [];

  private viewRadius = 7200;
  private scanTimer = 0;
  private curFocusX = 0;
  private curFocusZ = 600;
  private lastScanX = Number.NaN;
  private lastScanZ = Number.NaN;
  private disposed = false;

  constructor(
    hf: Heightfield,
    runway: RunwayDef,
    mainRoad: RoadPath | null,
    tileRadiusTier: number,
    initFocusX = 0,
    initFocusZ = 600
  ) {
    this.hf = hf;
    this.runway = runway;
    this.mainRoad = mainRoad;
    this.curFocusX = initFocusX;
    this.curFocusZ = initFocusZ;
    this.viewRadius = tileRadiusTier >= 3 ? 8800 : tileRadiusTier === 2 ? 7200 : 4800;

    this.group.name = 'TaipeiTrue3DCity';
    this.tilesGroup.name = 'TaipeiOsmTiles';
    this.landmarksGroup.name = 'TaipeiMajorLandmarks';
    this.airportPavementGroup.name = 'SongshanRealTaxiwaysAndAprons';
    this.group.add(this.airportPavementGroup, this.tilesGroup, this.landmarksGroup);

    const apt = makeTaipeiAptTextures();
    const gls = makeTaipeiGlassTextures();
    const brk = makeTaipeiBrickTextures();
    const cnd = makeTaipeiCondoTextures();
    const roofFlatTex = makeFlatRoofTexture();
    const roofPitchTex = makePitchedRoofTexture();
    const roadTex = makeCityRoadTexture();

    this.disposables.push(
      apt.map, apt.bumpMap, apt.emissiveMap,
      gls.map, gls.bumpMap, gls.emissiveMap,
      brk.map, brk.bumpMap, brk.emissiveMap,
      cnd.map, cnd.bumpMap, cnd.emissiveMap,
      roofFlatTex, roofPitchTex, roadTex
    );

    const matApt = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: apt.map,
      bumpMap: apt.bumpMap,
      bumpScale: 0.12,
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.05,
      emissiveMap: apt.emissiveMap,
      emissive: 0xffd89e,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide
    });
    const matGlass = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gls.map,
      bumpMap: gls.bumpMap,
      bumpScale: 0.06,
      vertexColors: true,
      roughness: 0.22,
      metalness: 0.62,
      envMapIntensity: 1.25,
      emissiveMap: gls.emissiveMap,
      emissive: 0xffe4b8,
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide
    });
    const matBrick = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: brk.map,
      bumpMap: brk.bumpMap,
      bumpScale: 0.14,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.03,
      emissiveMap: brk.emissiveMap,
      emissive: 0xffca80,
      emissiveIntensity: 0.24,
      side: THREE.DoubleSide
    });
    const matCondo = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cnd.map,
      bumpMap: cnd.bumpMap,
      bumpScale: 0.1,
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.16,
      envMapIntensity: 0.85,
      emissiveMap: cnd.emissiveMap,
      emissive: 0xffdfad,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide
    });

    this.wallMats = [matApt, matGlass, matBrick, matCondo];
    this.glowMats.push(matApt, matGlass, matBrick, matCondo);

    this.roofFlatMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofFlatTex,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.1
    });
    this.roofPitchedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofPitchTex,
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.26,
      side: THREE.DoubleSide
    });
    this.streetMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      roughness: 0.82,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.04
    });
    this.stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f1de,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      side: THREE.DoubleSide
    });
    this.riverMat = new THREE.MeshStandardMaterial({
      color: 0x26586e,
      roughness: 0.2,
      metalness: 0.25,
      envMapIntensity: 1.1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide
    });

    this.disposables.push(
      ...this.wallMats,
      this.roofFlatMat,
      this.roofPitchedMat,
      this.streetMat,
      this.curbMat,
      this.stripeMat,
      this.riverMat
    );

    this.buildMajorLandmarks();
    this.initTrafficInstancing();
    void this.loadRcssRealPavement();
    void this.loadManifestAndPrime();
  }

  setNightGlow(glow: number): void {
    // 日出／黃昏保持低自發光以消除帷幕大樓泛白，星空與雨夜才溫潤點亮萬家燈火
    const cityEmissive = glow <= 1.0 ? clamp(glow * 0.09, 0.02, 0.1) : clamp(glow * 0.36, 0.15, 0.72);
    for (const m of this.glowMats) {
      m.emissiveIntensity = cityEmissive;
    }
  }

  setQualityRadius(tileRadiusTier: number): void {
    this.viewRadius = tileRadiusTier >= 3 ? 8800 : tileRadiusTier === 2 ? 7200 : 4800;
  }

  /** 建構松山機場真實 OSM 37 條平行滑行道、5 大混凝土停機坪與藍色滑行道邊燈 */
  private async loadRcssRealPavement(): Promise<void> {
    try {
      const res = await fetch('./models/airport-pavement/RCSS.json');
      if (!res.ok || this.disposed) return;
      const data = (await res.json()) as RcssPavementPayload;
      if (this.disposed) return;

      const apronBuf = createBuf();
      const taxiBuf = createBuf();
      const lineBuf = createBuf();
      const apronColor = new THREE.Color(0x9ca4ae);
      const taxiColor = new THREE.Color(0x4a515b);
      const yellowColor = new THREE.Color(0xebb838);
      const yApron = this.runway.elevation + 0.012;
      const yTaxi = this.runway.elevation + 0.022;
      const yLine = this.runway.elevation + 0.032;

      for (const [, ring] of data.aprons) {
        const pts: [number, number][] = ring.map(([px, pz]) => {
          const w = runwayFrameToWorld(px, pz, this.runway);
          return [w.x, w.z];
        });
        if (pts.length >= 4) {
          pts.pop();
          emitPolygon(apronBuf, pts, yApron, apronColor, 0.04);
        }
      }

      const blueLampPts: Array<{ x: number; z: number }> = [];

      for (const [, , width, , poly] of data.taxiways) {
        const hw = Math.max(7, width * 0.5);
        for (let i = 1; i < poly.length; i++) {
          const a = runwayFrameToWorld(poly[i - 1][0], poly[i - 1][1], this.runway);
          const b = runwayFrameToWorld(poly[i][0], poly[i][1], this.runway);
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const len = Math.hypot(dx, dz);
          if (len < 0.2) continue;
          const nx = -dz / len;
          const nz = dx / len;

          const lx0 = a.x - nx * hw;
          const lz0 = a.z - nz * hw;
          const rx0 = a.x + nx * hw;
          const rz0 = a.z + nz * hw;
          const lx1 = b.x - nx * hw;
          const lz1 = b.z - nz * hw;
          const rx1 = b.x + nx * hw;
          const rz1 = b.z + nz * hw;

          triFlat(taxiBuf, lx0, yTaxi, lz0, rx0, yTaxi, rz0, rx1, yTaxi, rz1, taxiColor.r, taxiColor.g, taxiColor.b, 0, 1, 0, 0, 0, 1, 0, 1, 1);
          triFlat(taxiBuf, lx0, yTaxi, lz0, rx1, yTaxi, rz1, lx1, yTaxi, lz1, taxiColor.r, taxiColor.g, taxiColor.b, 0, 1, 0, 0, 0, 1, 1, 0, 1);

          // 黃色滑行中心引導線
          const lw = 0.28;
          triFlat(lineBuf, a.x - nx * lw, yLine, a.z - nz * lw, a.x + nx * lw, yLine, a.z + nz * lw, b.x + nx * lw, yLine, b.z + nz * lw, yellowColor.r, yellowColor.g, yellowColor.b, 0, 1, 0, 0, 0, 1, 0, 1, 1);
          triFlat(lineBuf, a.x - nx * lw, yLine, a.z - nz * lw, b.x + nx * lw, yLine, b.z + nz * lw, b.x - nx * lw, yLine, b.z - nz * lw, yellowColor.r, yellowColor.g, yellowColor.b, 0, 1, 0, 0, 0, 1, 1, 0, 1);

          if (len > 18 && i % 2 === 0) {
            blueLampPts.push({ x: lx0 - nx * 0.8, z: lz0 - nz * 0.8 });
            blueLampPts.push({ x: rx0 + nx * 0.8, z: rz0 + nz * 0.8 });
          }
        }
      }

      const concreteMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.84,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const yellowLineMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.65,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      this.disposables.push(concreteMat, yellowLineMat);

      addBufMesh(this.airportPavementGroup, apronBuf, concreteMat, 'RCSS_Aprons');
      addBufMesh(this.airportPavementGroup, taxiBuf, concreteMat, 'RCSS_Taxiways');
      addBufMesh(this.airportPavementGroup, lineBuf, yellowLineMat, 'RCSS_TaxiCenterlines');

      if (blueLampPts.length) {
        const lampGeo = new THREE.SphereGeometry(0.26, 6, 5);
        const lampMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
        const inst = new THREE.InstancedMesh(lampGeo, lampMat, blueLampPts.length);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < blueLampPts.length; i++) {
          dummy.position.set(blueLampPts[i].x, this.runway.elevation + 0.25, blueLampPts[i].z);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        this.airportPavementGroup.add(inst);
        this.disposables.push(lampGeo, lampMat);
      }
    } catch {
      // 靜默容錯，不阻塞主渲染
    }
  }

  /** 建構 14 座大台北真實經緯度 3D 地標建築 + 基隆河大直斜張橋 + 信義／敦北立體霓虹商業招牌廊帶 */
  private buildMajorLandmarks(): void {
    const makeSkyscraperCurtainTex = (baseHex: string, mullionHex: string) => {
      const dayC = document.createElement('canvas');
      const emC = document.createElement('canvas');
      dayC.width = emC.width = 256;
      dayC.height = emC.height = 512;
      const d = dayC.getContext('2d')!;
      const e = emC.getContext('2d')!;
      d.fillStyle = baseHex;
      d.fillRect(0, 0, 256, 512);
      e.fillStyle = '#050a10';
      e.fillRect(0, 0, 256, 512);
      const rnd = makePrng(778899);
      const cols = 16;
      const rows = 32;
      const cw = 256 / cols;
      const ch = 512 / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const y = r * ch;
          const g = d.createLinearGradient(x, y, x + cw, y + ch);
          g.addColorStop(0, rnd() > 0.4 ? 'rgba(210,242,255,0.42)' : 'rgba(140,196,220,0.28)');
          g.addColorStop(1, 'rgba(28,56,74,0.45)');
          d.fillStyle = g;
          d.fillRect(x + 1.5, y + 2, cw - 3, ch - 3.5);
          if (rnd() > 0.42) {
            e.fillStyle = rnd() > 0.3 ? '#ffe4b5' : '#cbe8ff';
            e.fillRect(x + 2, y + 3, cw - 4, ch - 5);
          }
        }
        d.fillStyle = mullionHex;
        d.fillRect(0, r * ch, 256, 2.2);
      }
      for (let c = 0; c < cols; c++) {
        d.fillStyle = mullionHex;
        d.fillRect(c * cw, 0, 1.5, 512);
      }
      const map = repeatTex(dayC, true);
      map.repeat.set(3, 5);
      const emissiveMap = repeatTex(emC, true);
      emissiveMap.repeat.set(3, 5);
      this.disposables.push(map, emissiveMap);
      return { map, emissiveMap };
    };

    const tex101 = makeSkyscraperCurtainTex('#3f7f8f', '#89abb8');
    const texOffice = makeSkyscraperCurtainTex('#2b526e', '#6d8aa0');

    const glass101 = new THREE.MeshPhysicalMaterial({
      color: 0xd9f2f7,
      map: tex101.map,
      emissiveMap: tex101.emissiveMap,
      roughness: 0.16,
      metalness: 0.54,
      clearcoat: 0.92,
      emissive: 0xffe4b8,
      emissiveIntensity: 0.28,
      envMapIntensity: 1.2
    });
    const officeGlass = new THREE.MeshPhysicalMaterial({
      color: 0xd2e8f8,
      map: texOffice.map,
      emissiveMap: texOffice.emissiveMap,
      roughness: 0.18,
      metalness: 0.58,
      clearcoat: 0.95,
      emissive: 0xffdfad,
      emissiveIntensity: 0.24,
      envMapIntensity: 1.35
    });
    const stone = new THREE.MeshStandardMaterial({ color: 0xc8c6ba, roughness: 0.78 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xb6c0c8, roughness: 0.34, metalness: 0.55 });
    const whiteFrame = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.22 });
    const palaceRed = new THREE.MeshStandardMaterial({ color: 0xa8382b, roughness: 0.7 });
    const palaceGold = new THREE.MeshStandardMaterial({ color: 0xdca842, roughness: 0.45, metalness: 0.3 });
    const memorialBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.2 });
    const gardenGreen = new THREE.MeshStandardMaterial({ color: 0x3b7a42, roughness: 0.85 });
    const ferrisMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.8,
      roughness: 0.3
    });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });

    this.glowMats.push(glass101, officeGlass, ferrisMat);
    this.disposables.push(
      glass101, officeGlass, stone, metal, whiteFrame,
      palaceRed, palaceGold, memorialBlue, gardenGreen, ferrisMat, beaconMat
    );

    const addBox = (parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    for (const site of TAIPEI_LANDMARK_SITES) {
      const p = geoToWorld(site.lat, site.lon);
      site.x = p.x;
      site.z = p.z;
      this.mask.addRect(p.x - site.radius, p.z - site.radius, p.x + site.radius, p.z + site.radius);

      const baseY = this.hf.sample(p.x, p.z);
      const g = new THREE.Group();
      g.name = `Landmark_${site.name}`;
      g.position.set(p.x, baseY, p.z);

      if (site.type === '101') {
        // 台北 101 購物中心裙樓 + 經典 8 節倒梯形竹節 + 如意轉角飾徽 + 508m 尖塔
        addBox(g, stone, 138, 26, 112, -18, 13, -18);
        addBox(g, glass101, 64, 72, 64, 0, 36, 0);
        for (let tier = 0; tier < 8; tier++) {
          const y = 72 + tier * 43;
          const seg = new THREE.Mesh(new THREE.CylinderGeometry(38, 30, 43, 4, 1, false, Math.PI / 4), glass101);
          seg.position.y = y + 21.5;
          seg.castShadow = true;
          g.add(seg);
          addBox(g, metal, 56, 1.4, 56, 0, y + 42.5, 0);
          // 四面古錢／如意祥雲立體雕飾
          for (const side of [-1, 1]) {
            const coinX = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.75, 8, 16), metal);
            coinX.position.set(side * 26.5, y + 38, 0);
            coinX.rotation.y = Math.PI / 2;
            const coinZ = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.75, 8, 16), metal);
            coinZ.position.set(0, y + 38, side * 26.5);
            g.add(coinX, coinZ);
          }
        }
        addBox(g, glass101, 34, 28, 34, 0, 430, 0);
        addBox(g, metal, 21, 14, 21, 0, 451, 0);
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 4.2, 52, 12), metal);
        spire.position.y = 484;
        g.add(spire);
        addBox(g, beaconMat, 2.8, 2.8, 2.8, 0, 510, 0);
      } else if (site.type === 'nanshan') {
        addBox(g, stone, 74, 34, 60, 0, 17, 0);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(24, 32, 210, 5), officeGlass);
        body.position.y = 135;
        body.castShadow = true;
        const crown = new THREE.Mesh(new THREE.ConeGeometry(24, 34, 5), officeGlass);
        crown.position.y = 257;
        g.add(body, crown);
        addBox(g, beaconMat, 2.4, 2.4, 2.4, 0, 274, 0);
      } else if (site.type === 'fubon') {
        addBox(g, officeGlass, 46, 246, 34, 0, 123, 0);
        for (const sx of [-23.5, 23.5]) {
          for (const sz of [-17.5, 17.5]) addBox(g, whiteFrame, 2.6, 256, 2.6, sx, 128, sz);
        }
        for (let f = 1; f <= 5; f++) addBox(g, whiteFrame, 49, 2.2, 37, 0, f * 48, 0);
        addBox(g, beaconMat, 2.2, 2.2, 2.2, 0, 266, 0);
      } else if (site.type === 'cathay') {
        addBox(g, stone, 72, 32, 56, 0, 16, 0);
        addBox(g, officeGlass, 48, 176, 36, 0, 120, 0);
        addBox(g, metal, 50, 4, 38, 0, 210, 0);
      } else if (site.type === 'taozhu') {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 96, 16), officeGlass);
        core.position.y = 48;
        g.add(core);
        for (let lv = 0; lv < 20; lv++) {
          const y = 8 + lv * 4.4;
          const ang = lv * (Math.PI / 38);
          const wing = addBox(g, whiteFrame, 44, 2.8, 14, 0, y, 0);
          wing.rotation.y = ang;
          const treeBand = addBox(g, gardenGreen, 42, 1.2, 13, 0, y + 1.8, 0);
          treeBand.rotation.y = ang;
        }
      } else if (site.type === 'dome' || site.type === 'arena') {
        const big = site.type === 'dome';
        const w = big ? 256 : 172;
        const d = big ? 204 : 134;
        const h = big ? 72 : 42;
        addBox(g, stone, w, 20, d, 0, 10, 0);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), metal);
        dome.scale.set(w * 0.52, h - 20, d * 0.52);
        dome.position.y = 20;
        dome.castShadow = true;
        g.add(dome);
      } else if (site.type === 'hotel') {
        // 圓山大飯店：朱紅宮殿柱廊與金瓦重簷歇山頂
        addBox(g, stone, 122, 62, 54, 0, 31, 0);
        for (let fl = 0; fl < 11; fl++) addBox(g, palaceRed, 128, 1.4, 59, 0, 6 + fl * 5.2, 0);
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(42, 78, 18, 4, 1, false, Math.PI / 4), palaceGold);
        roof.scale.z = 0.58;
        roof.position.y = 74;
        g.add(roof);
      } else if (site.type === 'miramar') {
        addBox(g, stone, 92, 28, 68, 0, 14, 0);
        addBox(g, whiteFrame, 3.2, 40, 3.2, -16, 46, 0);
        addBox(g, whiteFrame, 3.2, 40, 3.2, 16, 46, 0);
        const wheel = new THREE.Group();
        wheel.position.set(0, 65, 0);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(34, 1.2, 10, 32), ferrisMat);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(22, 0.8, 8, 28), whiteFrame);
        wheel.add(rim, inner);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(34, 0.7, 0.7), whiteFrame);
          spoke.position.set(Math.cos(a) * 17, Math.sin(a) * 17, 0);
          spoke.rotation.z = a;
          const pod = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 3.2), ferrisMat);
          pod.position.set(Math.cos(a) * 34, Math.sin(a) * 34, 0);
          wheel.add(spoke, pod);
        }
        g.add(wheel);
        this.ferrisWheelRotor = wheel;
      } else if (site.type === 'tower') {
        addBox(g, stone, 66, 26, 66, 0, 13, 0);
        addBox(g, officeGlass, 50, 184, 48, 0, 118, 0);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(12, 28, 28, 4, 1, false, Math.PI / 4), palaceRed);
        cap.position.y = 224;
        g.add(cap);
      } else if (site.type === 'station') {
        addBox(g, stone, 188, 28, 128, 0, 14, 0);
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(56, 82, 15, 4, 1, false, Math.PI / 4), palaceRed);
        roof.scale.set(1.75, 1, 1.18);
        roof.position.y = 35;
        g.add(roof);
      } else if (site.type === 'memorial') {
        addBox(g, whiteFrame, 84, 12, 84, 0, 6, 0);
        addBox(g, whiteFrame, 50, 36, 50, 0, 30, 0);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(34, 22, 8), memorialBlue);
        roof.position.y = 59;
        g.add(roof);
      } else {
        addBox(g, stone, 96, 18, 72, 0, 9, 0);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(28, 28, 6), metal);
        cone.position.y = 32;
        g.add(cone);
      }

      this.landmarksGroup.add(g);
    }

    // 大直橋（位於松山機場跑道西北側跨越基隆河，白色釣魚竿不對稱斜張橋塔與鋼索）
    const dazhiPos = geoToWorld(25.0779, 121.5445);
    const dazhiGroup = new THREE.Group();
    dazhiGroup.position.set(dazhiPos.x, this.hf.sample(dazhiPos.x, dazhiPos.z), dazhiPos.z);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(24, 2.4, 480), stone);
    deck.position.y = 14;
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.2, 88, 12), whiteFrame);
    pylon.position.set(11, 52, -30);
    pylon.rotation.z = -0.22;
    pylon.rotation.x = 0.12;
    dazhiGroup.add(deck, pylon);
    const cableMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0 });
    this.disposables.push(cableMat);
    for (let i = 0; i < 10; i++) {
      const zTarget = -210 + i * 42;
      const pts = [new THREE.Vector3(2, 88, -22), new THREE.Vector3(10, 15, zTarget)];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat);
      dazhiGroup.add(line);
    }
    this.landmarksGroup.add(dazhiGroup);

    // 台北都會大道兩側台灣街頭靈魂立體發光垂直商業霓虹招牌群
    if (this.mainRoad) {
      const neonBrands: Array<[string, string, string]> = [
        ['誠品生活', '#0f3d2e', '#f8fafc'],
        ['鼎泰豐', '#991b1b', '#fef08a'],
        ['台灣牛肉麵', '#7c2d12', '#fde68a'],
        ['珍珠奶茶', '#1e3a8a', '#f8fafc'],
        ['信義新天地', '#312e81', '#fde047'],
        ['星巴克咖啡', '#065f46', '#ffffff'],
        ['7-ELEVEN', '#14532d', '#fb923c'],
        ['康是美藥妝', '#be123c', '#ffffff'],
        ['永和豆漿', '#b45309', '#fffbeb'],
        ['微風信義', '#1e293b', '#facc15']
      ];
      const neonMats = neonBrands.map(([title, bg, fg]) => {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 320;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 128, 320);
        ctx.strokeStyle = fg;
        ctx.lineWidth = 6;
        ctx.strokeRect(6, 6, 116, 308);
        ctx.fillStyle = fg;
        ctx.font = 'bold 34px "Noto Sans TC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const chars = [...title];
        const stepY = 260 / Math.max(1, chars.length);
        chars.forEach((ch, idx) => {
          ctx.fillText(ch, 64, 38 + stepY * (idx + 0.5));
        });
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xffffff,
          emissiveIntensity: 0.52,
          roughness: 0.34
        });
        this.glowMats.push(m);
        this.disposables.push(tex, m);
        return m;
      });
      const signGeo = new THREE.BoxGeometry(1.4, 5.0, 0.34);
      const bracketGeo = new THREE.BoxGeometry(1.15, 0.16, 0.16);
      this.disposables.push(signGeo, bracketGeo);
      const totalLen = this.mainRoad.totalLength;
      let sIdx = 0;
      for (let frac = 0.54; frac <= 0.96; frac += 0.009) {
        const pt = this.mainRoad.pointAt(totalLen * frac);
        if (pt.elevated) continue;
        const rx = Math.cos(pt.heading);
        const rz = Math.sin(pt.heading);
        for (const side of [-1, 1]) {
          const sx = pt.x + rx * side * (this.mainRoad.halfWidth + 4.4);
          const sz = pt.z + rz * side * (this.mainRoad.halfWidth + 4.4);
          const hY = pt.y + 6.4 + ((sIdx * 3) % 5) * 1.8;
          const sign = new THREE.Mesh(signGeo, neonMats[sIdx % neonMats.length]);
          sign.position.set(sx, hY, sz);
          sign.rotation.y = -pt.heading;
          const arm = new THREE.Mesh(bracketGeo, metal);
          arm.position.set(sx + rx * side * 0.85, hY + 1.3, sz + rz * side * 0.85);
          arm.rotation.y = -pt.heading;
          this.landmarksGroup.add(sign, arm);
          sIdx++;
        }
      }
    }
  }

  private initTrafficInstancing(): void {
    const count = 72;
    // 組裝帶前後斜擋風玻璃座艙與下輪拱的流線三廂轎車輪廓（徹底告別單一方塊車流）
    const pos: number[] = [];
    const nor: number[] = [];
    const pushQuad = (
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number,
      dx: number, dy: number, dz: number
    ) => {
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz);
      for (let k = 0; k < 6; k++) nor.push(nx, ny, nz);
    };
    const addHullPart = (wBot: number, wTop: number, y0: number, y1: number, zF0: number, zF1: number, zR0: number, zR1: number) => {
      const xB = wBot * 0.5, xT = wTop * 0.5;
      // 頂面與底面
      pushQuad(-xT, y1, zR1, xT, y1, zR1, xT, y1, zF1, -xT, y1, zF1);
      pushQuad(-xB, y0, zF0, xB, y0, zF0, xB, y0, zR0, -xB, y0, zR0);
      // 前斜面 (+Z) 與後斜面 (-Z)
      pushQuad(-xB, y0, zF0, -xT, y1, zF1, xT, y1, zF1, xB, y0, zF0);
      pushQuad(xB, y0, zR0, xT, y1, zR1, -xT, y1, zR1, -xB, y0, zR0);
      // 左右側面
      pushQuad(xB, y0, zF0, xT, y1, zF1, xT, y1, zR1, xB, y0, zR0);
      pushQuad(-xB, y0, zR0, -xT, y1, zR1, -xT, y1, zF1, -xB, y0, zF0);
    };
    // 下車身 (-0.38..+0.22) 與斜擋風流線座艙 (+0.22..+0.74)
    addHullPart(1.82, 1.78, -0.36, 0.22, 2.22, 2.12, -2.22, -2.16);
    addHullPart(1.66, 1.38, 0.22, 0.74, 0.92, 0.35, -1.25, -0.78);
    const bodyGeo = new THREE.BufferGeometry();
    bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bodyGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.42,
      clearcoat: 0.9
    });
    const lampGeo = new THREE.BoxGeometry(1.5, 0.26, 0.18);
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3c8 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2824 });

    this.trafficCars = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
    this.trafficHeads = new THREE.InstancedMesh(lampGeo, headMat, count);
    this.trafficTails = new THREE.InstancedMesh(lampGeo, tailMat, count);
    this.trafficCars.count = 0;
    this.trafficHeads.count = 0;
    this.trafficTails.count = 0;
    this.trafficCars.frustumCulled = false;
    this.trafficHeads.frustumCulled = false;
    this.trafficTails.frustumCulled = false;

    const palette = [0xf5be18, 0xf1f5f9, 0x334155, 0xf5be18, 0xcbd5e1, 0x991b1b, 0x1e40af];
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      col.setHex(palette[i % palette.length]);
      this.trafficCars.setColorAt(i, col);
      this.carAgents.push({
        routeIdx: i,
        t: (i * 0.137) % 1,
        speed: 11 + (i % 7) * 1.8,
        laneSign: i % 2 === 0 ? 1 : -1
      });
    }
    if (this.trafficCars.instanceColor) this.trafficCars.instanceColor.needsUpdate = true;
    this.group.add(this.trafficCars, this.trafficHeads, this.trafficTails);
    this.disposables.push(bodyGeo, bodyMat, lampGeo, headMat, tailMat);
  }

  private async loadManifestAndPrime(): Promise<void> {
    try {
      const res = await fetch('./taipei-city/index.json');
      if (!res.ok || this.disposed) return;
      const json = (await res.json()) as { tiles: Array<[string, number, number, number]> };
      if (this.disposed) return;
      this.tileManifest = json.tiles.map(([key, cx, cz, count]) => ({ key, cx, cz, count }));
      // 立即圍繞玩家當前真實座標掃描並優先建構最近街區 3D 建築瓦片
      this.scanTiles(this.curFocusX, this.curFocusZ);
    } catch {
      // 靜默容錯
    }
  }

  private shouldSkipBuilding(x: number, z: number): boolean {
    if (isInsideAirfieldPerimeter(x, z, this.runway, 26)) return true;
    const { along, across } = worldToRunwayLocal(x, z, this.runway);
    // 跑道兩端近距起降進近走廊（避免高樓直接擋在跑道頭）
    if (Math.abs(along) <= this.runway.length * 0.5 + 480 && Math.abs(across) <= 105) return true;

    for (const s of TAIPEI_LANDMARK_SITES) {
      if (s.x !== undefined && s.z !== undefined) {
        if (Math.abs(x - s.x) < s.radius && Math.abs(z - s.z) < s.radius) return true;
      }
    }
    if (this.mainRoad) {
      const hit = this.mainRoad.queryNearest(x, z, this.mainRoad.halfWidth + 14);
      if (hit && Math.abs(hit.lateral) < this.mainRoad.halfWidth + 11) return true;
    }
    // 基隆河與淡水河水域與堤岸 26m 內禁止生成建築，保持清晰開闊河道
    if (this.hf.rivers.length > 0 && isPointInRivers(x, z, this.hf.rivers, 26)) return true;
    return false;
  }

  private *buildTileGenerator(key: string, data: OsmTilePayload): Generator<void, THREE.Group, unknown> {
    const group = new THREE.Group();
    group.name = `TaipeiTile_${key}`;

    const wallBufs = [createBuf(), createBuf(), createBuf(), createBuf()];
    const roofFlatBuf = createBuf();
    const roofPitchBuf = createBuf();
    const streetBuf = createBuf();
    const curbBuf = createBuf();
    const stripeBuf = createBuf();
    const riverBuf = createBuf();

    const stylePalettes = [
      ['#efe5d0', '#e6d7bd', '#cc8266', '#d8a490', '#b8cbb8', '#bccbd6', '#d5b686', '#e0dfd9'].map((c) => new THREE.Color(c)),
      ['#4c82ad', '#3f7f76', '#9bb9cd', '#a8947a', '#3d5e7a', '#528e92', '#5b6d7d', '#7daac9'].map((c) => new THREE.Color(c)),
      ['#b65c49', '#c87153', '#ca8e56', '#dfd0b8', '#d28b77', '#cfa75e', '#a15e54', '#d6c8b2'].map((c) => new THREE.Color(c)),
      ['#eef0f2', '#b8aea3', '#70767e', '#d9cdb9', '#7d90a4', '#a19587', '#e5dcc8', '#7a746d'].map((c) => new THREE.Color(c))
    ];
    const roofFlatPalette = ['#4d8562', '#3d7a6e', '#a85042', '#466c8c', '#9fa3a6', '#586069', '#b58c58', '#b8c0c8'].map((c) => new THREE.Color(c));
    const roofPitchPalette = ['#a85042', '#3d7a6e', '#466c8c', '#b58c58', '#525a63', '#4d8562'].map((c) => new THREE.Color(c));
    const wallUVScale: Array<[number, number]> = [
      [12.4, 12.4],
      [12.8, 15.2],
      [11.6, 12.8],
      [13.6, 13.6]
    ];

    const tmpWall = new THREE.Color();
    const tmpRoof = new THREE.Color();
    const tmpCrown = new THREE.Color();
    const white = new THREE.Color(0xffffff);

    // 1. 擠壓真實多邊形立體建築、女兒牆、斜屋頂、頂樓加蓋與摩天樓退台塔冠
    for (let bIdx = 0; bIdx < data.b.length; bIdx++) {
      const [x, z, rawH, tone, kind, coords] = data.b[bIdx];
      if (this.shouldSkipBuilding(x, z)) continue;

      const { along, across } = worldToRunwayLocal(x, z, this.runway);
      let h = rawH;
      // 跑道起降航道中遠段實施真實機場建築限高包絡線
      if (Math.abs(along) <= this.runway.length * 0.5 + 1150 && Math.abs(across) <= 165) {
        const distFromEnd = Math.max(0, Math.abs(along) - this.runway.length * 0.5);
        h = Math.min(h, Math.max(7, distFromEnd * 0.045));
      }

      const points: [number, number][] = [];
      let minX = 1e9;
      let minZ = 1e9;
      let maxX = -1e9;
      let maxZ = -1e9;
      for (let i = 0; i < coords.length; i += 2) {
        const px = x + coords[i];
        const pz = z + coords[i + 1];
        points.push([px, pz]);
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      if (points.length < 3) continue;

      // 多邊形頂點與包圍盒級道路淨空檢查：杜絕大型百貨或辦公大樓外牆伸入敦化／信義大道
      if (this.mainRoad) {
        const margin = this.mainRoad.halfWidth + 8.5;
        let touchesMainRoad = false;
        for (let pIdx = 0; pIdx < points.length; pIdx++) {
          const hitP = this.mainRoad.queryNearest(points[pIdx][0], points[pIdx][1], margin + 2);
          if (hitP && Math.abs(hitP.lateral) < margin) {
            touchesMainRoad = true;
            break;
          }
        }
        if (!touchesMainRoad) {
          const hitMid = this.mainRoad.queryNearest((minX + maxX) * 0.5, (minZ + maxZ) * 0.5, margin + Math.hypot(maxX - minX, maxZ - minZ) * 0.55);
          if (hitMid && hitMid.dist < margin + Math.max(maxX - minX, maxZ - minZ) * 0.48) {
            touchesMainRoad = true;
          }
        }
        if (touchesMainRoad) continue;
      }

      this.mask.addRect(minX - 2, minZ - 2, maxX + 2, maxZ + 2);

      const centerGround = this.hf.sample(x, z);
      const base = centerGround - 0.45;
      const top = centerGround + h;
      const info = polyInfo(points);
      const nSign = info.signedArea >= 0 ? 1 : -1;

      const hStyle = hash2City(x, z, 11 + (tone | 0) * 3 + (kind | 0) * 7);
      const hCol = hash2City(x, z, 29 + bIdx);
      const hRoof = hash2City(x, z, 53 + bIdx);
      const hRoof2 = hash2City(x, z, 79 + bIdx);
      const hCrown = hash2City(x, z, 101 + bIdx);

      let style = 0;
      if (h >= 34) style = hStyle < 0.6 ? 1 : hStyle < 0.94 ? 3 : 0;
      else if (h >= 15) style = hStyle < 0.46 ? 0 : hStyle < 0.72 ? 3 : hStyle < 0.86 ? 2 : 1;
      else style = hStyle < 0.36 ? 2 : hStyle < 0.78 ? 0 : 3;

      const pal = stylePalettes[style];
      tmpWall
        .copy(pal[Math.floor(hCol * pal.length) % pal.length])
        .offsetHSL((hash2City(x, z, 157) - 0.5) * 0.04, (hash2City(x, z, 179) - 0.5) * 0.12, (hash2City(x, z, 199) - 0.5) * 0.1);

      const [uScale, vScale] = wallUVScale[style];
      const uOff = Math.floor(hash2City(x, z, 223) * 4) * 0.25;
      extrudeWalls(wallBufs[style], points, base, top, tmpWall.r, tmpWall.g, tmpWall.b, nSign, uScale, vScale, uOff);

      if (h <= 14 && hRoof < 0.44 && info.convex && points.length <= 10) {
        const ridgeH = 1.8 + hRoof2 * 1.4;
        tmpRoof.copy(roofPitchPalette[Math.floor(hRoof2 * roofPitchPalette.length) % roofPitchPalette.length]);
        emitHippedRoof(roofPitchBuf, points, top, ridgeH, info.cx, info.cz, tmpRoof.r, tmpRoof.g, tmpRoof.b);
      } else {
        tmpRoof.copy(roofFlatPalette[Math.floor(hRoof2 * roofFlatPalette.length) % roofFlatPalette.length]);
        emitPolygon(roofFlatBuf, points, top, tmpRoof, 0.055);

        // 中高樓立體退台塔冠或頂樓電梯機房（告別單調平頂）
        if (h >= 18 && hRoof < 0.56 && info.convex && info.area >= 28) {
          const inset = h >= 46 ? 0.66 : 0.48 + hCrown * 0.12;
          const capH = h >= 46 ? Math.min(16, h * 0.11) : 2.8 + hRoof2 * 3.0;
          const capPts: [number, number][] = points.map((p) => [
            info.cx + (p[0] - info.cx) * inset,
            info.cz + (p[1] - info.cz) * inset
          ]);
          tmpCrown.copy(tmpWall).offsetHSL(0, 0, -0.05);
          extrudeWalls(wallBufs[style], capPts, top, top + capH, tmpCrown.r, tmpCrown.g, tmpCrown.b, nSign, uScale, vScale, uOff);
          emitPolygon(roofFlatBuf, capPts, top + capH, tmpRoof, 0.055);
        }
      }

      if ((bIdx & 127) === 127) yield;
    }

    // 2. 基隆河與淡水河真實 OSM 水域多邊形
    for (let wIdx = 0; wIdx < data.w.length; wIdx++) {
      const coords = data.w[wIdx];
      const pts: [number, number][] = [];
      let minG = 4.0;
      for (let i = 0; i < coords.length; i += 2) {
        pts.push([coords[i], coords[i + 1]]);
        minG = Math.min(minG, this.hf.sample(coords[i], coords[i + 1]));
      }
      if (pts.length >= 3) {
        emitPolygon(riverBuf, pts, Math.max(0.25, minG + 0.35), white, 0.02);
      }
    }

    // 3. 真實台北街道網、高架快速道路箱梁與橋墩、斑馬線
    const bridgeCol = new THREE.Color(0xb8bec4);
    const pierCol = new THREE.Color(0x8e959d);

    for (let rIdx = 0; rIdx < data.r.length; rIdx++) {
      const [width, bridge, coords] = data.r[rIdx];
      let cumDist = 0;

      if (width >= 12 && coords.length >= 6 && this.trafficRoutes.length < 320) {
        const segLens: number[] = [];
        let total = 0;
        let overlapsMain = false;
        for (let k = 2; k < coords.length; k += 2) {
          const sl = Math.hypot(coords[k] - coords[k - 2], coords[k + 1] - coords[k - 1]);
          segLens.push(sl);
          total += sl;
          if (this.mainRoad && !overlapsMain) {
            const hit = this.mainRoad.queryNearest(coords[k], coords[k + 1], this.mainRoad.halfWidth + 12);
            if (hit && Math.abs(hit.lateral) < this.mainRoad.halfWidth + 9) overlapsMain = true;
          }
        }
        if (total > 80 && !overlapsMain) {
          this.trafficRoutes.push({ pts: coords, segLens, totalLen: total, width, bridge });
        }
      }

      for (let i = 2; i < coords.length; i += 2) {
        const ax = coords[i - 2];
        const az = coords[i - 1];
        const bx = coords[i];
        const bz = coords[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.2) continue;

        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        if (isInsideAirfieldPerimeter(mx, mz, this.runway, 14)) continue;
        if (this.mainRoad) {
          const hit = this.mainRoad.queryNearest(mx, mz, this.mainRoad.halfWidth + width * 0.5 + 4);
          if (hit && Math.abs(hit.lateral) < this.mainRoad.halfWidth + width * 0.5 + 3) continue;
        }

        const nx = -dz / len;
        const nz = dx / len;
        const half = width * 0.5;
        const lift = bridge ? 8.2 : 0;
        const v0 = cumDist / 24;
        const v1 = (cumDist + len) / 24;
        cumDist += len;

        const yA = this.hf.sample(ax, az) + 0.22 + lift;
        const yB = this.hf.sample(bx, bz) + 0.22 + lift;

        const lx1 = ax + nx * half;
        const lz1 = az + nz * half;
        const rx1 = ax - nx * half;
        const rz1 = az - nz * half;
        const lx2 = bx + nx * half;
        const lz2 = bz + nz * half;
        const rx2 = bx - nx * half;
        const rz2 = bz - nz * half;

        triFlat(streetBuf, lx1, yA, lz1, rx1, yA, rz1, rx2, yB, rz2, 1, 1, 1, 0, 1, 0, 0, v0, 1, v0, 1, v1);
        triFlat(streetBuf, lx1, yA, lz1, rx2, yB, rz2, lx2, yB, lz2, 1, 1, 1, 0, 1, 0, 0, v0, 1, v1, 0, v1);

        if (bridge) {
          // 高架橋護欄與橋墩
          for (const s of [-1, 1]) {
            const pxA = ax + nx * s * half;
            const pzA = az + nz * s * half;
            const pxB = bx + nx * s * half;
            const pzB = bz + nz * s * half;
            triFlat(curbBuf, pxA, yA - 0.9, pzA, pxB, yB - 0.9, pzB, pxB, yB + 0.95, pzB, bridgeCol.r, bridgeCol.g, bridgeCol.b, nx * s, 0, nz * s, 0, 0, 1, 0, 1, 1);
            triFlat(curbBuf, pxA, yA - 0.9, pzA, pxB, yB + 0.95, pzB, pxA, yA + 0.95, pzA, bridgeCol.r, bridgeCol.g, bridgeCol.b, nx * s, 0, nz * s, 0, 0, 1, 1, 0, 1);
          }
          if (len > 16) {
            const gm = this.hf.sample(mx, mz);
            const pw = Math.min(2.2, width * 0.14);
            triFlat(curbBuf, mx - pw, gm - 0.5, mz - pw, mx + pw, gm - 0.5, mz - pw, mx + pw, (yA + yB) * 0.5, mz - pw, pierCol.r, pierCol.g, pierCol.b, 0, 0, -1, 0, 0, 1, 0, 1, 1);
            triFlat(curbBuf, mx - pw, gm - 0.5, mz - pw, mx + pw, (yA + yB) * 0.5, mz - pw, mx - pw, (yA + yB) * 0.5, mz - pw, pierCol.r, pierCol.g, pierCol.b, 0, 0, -1, 0, 0, 1, 1, 0, 1);
          }
        } else if (i === 2 && width >= 13 && len >= 14) {
          // 主幹道路口行人斑馬線
          const cxA = ax + (dx / len) * 1.5;
          const czA = az + (dz / len) * 1.5;
          const cxB = ax + (dx / len) * 4.5;
          const czB = az + (dz / len) * 4.5;
          const yZ = yA + 0.03;
          for (let bar = -width * 0.38; bar <= width * 0.38; bar += 1.8) {
            const a1x = cxA + nx * bar;
            const a1z = czA + nz * bar;
            const a2x = cxA + nx * (bar + 0.85);
            const a2z = czA + nz * (bar + 0.85);
            const b1x = cxB + nx * bar;
            const b1z = czB + nz * bar;
            const b2x = cxB + nx * (bar + 0.85);
            const b2z = czB + nz * (bar + 0.85);
            triFlat(stripeBuf, a1x, yZ, a1z, a2x, yZ, a2z, b2x, yZ, b2z, 1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1);
            triFlat(stripeBuf, a1x, yZ, a1z, b2x, yZ, b2z, b1x, yZ, b1z, 1, 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 1);
          }
        }
      }
      if ((rIdx & 31) === 31) yield;
    }

    for (let s = 0; s < 4; s++) {
      addBufMesh(group, wallBufs[s], this.wallMats[s], `TaipeiWall_${s}`, true);
    }
    addBufMesh(group, roofFlatBuf, this.roofFlatMat, 'TaipeiFlatRoofs');
    addBufMesh(group, roofPitchBuf, this.roofPitchedMat, 'TaipeiPitchedRoofs');
    addBufMesh(group, streetBuf, this.streetMat, 'TaipeiStreets');
    addBufMesh(group, curbBuf, this.curbMat, 'TaipeiViaducts');
    addBufMesh(group, stripeBuf, this.stripeMat, 'TaipeiCrosswalks');
    addBufMesh(group, riverBuf, this.riverMat, 'TaipeiRivers');

    return group;
  }

  private sortBuildQueue(focusX: number, focusZ: number): void {
    if (this.buildQueue.length <= 1) return;
    const head = this.buildQueue[0];
    if (head.started) {
      const rest = this.buildQueue.slice(1);
      rest.sort((a, b) => Math.hypot(a.cx - focusX, a.cz - focusZ) - Math.hypot(b.cx - focusX, b.cz - focusZ));
      this.buildQueue.splice(1, rest.length, ...rest);
    } else {
      this.buildQueue.sort((a, b) => Math.hypot(a.cx - focusX, a.cz - focusZ) - Math.hypot(b.cx - focusX, b.cz - focusZ));
    }
  }

  private scanTiles(focusX: number, focusZ: number): void {
    if (!this.tileManifest) return;
    this.lastScanX = focusX;
    this.lastScanZ = focusZ;
    const maxR = this.viewRadius;

    // 卸載超出範圍過遠的瓦片
    for (const [key, grp] of this.loadedTiles) {
      const entry = this.tileManifest.find((t) => t.key === key);
      if (entry && Math.hypot(entry.cx - focusX, entry.cz - focusZ) > maxR + 2200) {
        grp.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        this.tilesGroup.remove(grp);
        this.loadedTiles.delete(key);
      }
    }

    // 依距離由近到遠排隊載入新瓦片
    const candidates: Array<{ entry: OsmTileEntry; dist: number }> = [];
    for (const entry of this.tileManifest) {
      if (entry.count === 0) continue;
      if (this.loadedTiles.has(entry.key) || this.pendingKeys.has(entry.key)) continue;
      const dist = Math.hypot(entry.cx - focusX, entry.cz - focusZ);
      if (dist <= maxR) candidates.push({ entry, dist });
    }
    candidates.sort((a, b) => a.dist - b.dist);

    const fetchBudget = Math.min(10, candidates.length);
    for (let i = 0; i < fetchBudget; i++) {
      const { key, cx, cz } = candidates[i].entry;
      this.pendingKeys.add(key);
      fetch(`./taipei-city/${key}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<OsmTilePayload>) : Promise.reject(new Error('tile 404'))))
        .then((payload) => {
          if (this.disposed) return;
          this.buildQueue.push({ key, cx, cz, started: false, gen: this.buildTileGenerator(key, payload) });
          this.sortBuildQueue(this.curFocusX, this.curFocusZ);
        })
        .catch(() => {
          this.pendingKeys.delete(key);
        });
    }
    this.sortBuildQueue(focusX, focusZ);
  }

  update(focusX: number, focusZ: number, dt: number): void {
    this.curFocusX = focusX;
    this.curFocusZ = focusZ;

    if (this.ferrisWheelRotor) {
      this.ferrisWheelRotor.rotation.z += dt * 0.14;
    }

    this.scanTimer += dt;
    const movedFar =
      Number.isNaN(this.lastScanX) || Math.hypot(focusX - this.lastScanX, focusZ - this.lastScanZ) > 200;
    if (movedFar || this.scanTimer >= 0.45) {
      this.scanTimer = 0;
      this.scanTiles(focusX, focusZ);
    }

    // 每幀切片建構城市幾何（近身未滿 8 塊瓦片時給予 14ms 瞬時預熱預算，確保街道兩旁 3D 建築秒速拔地而起）
    if (this.buildQueue.length) {
      const budgetMs = this.loadedTiles.size < 8 ? 14.0 : 6.5;
      const deadline = performance.now() + budgetMs;
      while (this.buildQueue.length && performance.now() < deadline) {
        const job = this.buildQueue[0];
        job.started = true;
        const res = job.gen.next();
        if (res.done) {
          this.buildQueue.shift();
          this.pendingKeys.delete(job.key);
          this.loadedTiles.set(job.key, res.value);
          this.tilesGroup.add(res.value);
        }
      }
    }

    this.updateTraffic(dt);
  }

  private updateTraffic(dt: number): void {
    if (!this.trafficCars || !this.trafficHeads || !this.trafficTails) return;
    const routes = this.trafficRoutes;
    if (!routes.length) return;

    const activeCount = Math.min(this.carAgents.length, routes.length * 2);
    this.trafficCars.count = activeCount;
    this.trafficHeads.count = activeCount;
    this.trafficTails.count = activeCount;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < activeCount; i++) {
      const ag = this.carAgents[i];
      const rt = routes[ag.routeIdx % routes.length];
      ag.t += (ag.speed * dt) / Math.max(10, rt.totalLen);
      if (ag.t >= 1) ag.t -= 1;

      const targetDist = (ag.laneSign > 0 ? ag.t : 1 - ag.t) * rt.totalLen;
      let acc = 0;
      let segIdx = 0;
      while (segIdx < rt.segLens.length - 1 && acc + rt.segLens[segIdx] < targetDist) {
        acc += rt.segLens[segIdx];
        segIdx++;
      }
      const segLen = Math.max(0.1, rt.segLens[segIdx]);
      const f = clamp((targetDist - acc) / segLen, 0, 1);
      const ax = rt.pts[segIdx * 2];
      const az = rt.pts[segIdx * 2 + 1];
      const bx = rt.pts[segIdx * 2 + 2];
      const bz = rt.pts[segIdx * 2 + 3];
      const dx = (bx - ax) * ag.laneSign;
      const dz = (bz - az) * ag.laneSign;
      const inv = 1 / Math.max(0.01, Math.hypot(dx, dz));
      const ux = dx * inv;
      const uz = dz * inv;
      const rx = -uz;
      const rz = ux;

      const laneOff = Math.min(3.2, rt.width * 0.22);
      const cx = ax + (bx - ax) * f + rx * laneOff;
      const cz = az + (bz - az) * f + rz * laneOff;
      const cy = this.hf.sample(cx, cz) + (rt.bridge ? 8.4 : 0.22);
      const yaw = Math.atan2(ux, uz) + Math.PI;

      dummy.position.set(cx, cy + 0.68, cz);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      this.trafficCars.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cx + ux * 2.22, cy + 0.65, cz + uz * 2.22);
      dummy.updateMatrix();
      this.trafficHeads.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cx - ux * 2.22, cy + 0.72, cz - uz * 2.22);
      dummy.updateMatrix();
      this.trafficTails.setMatrixAt(i, dummy.matrix);
    }

    this.trafficCars.instanceMatrix.needsUpdate = true;
    this.trafficHeads.instanceMatrix.needsUpdate = true;
    this.trafficTails.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.disposed = true;
    this.buildQueue.length = 0;
    for (const grp of this.loadedTiles.values()) {
      grp.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    this.loadedTiles.clear();
    this.landmarksGroup.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.airportPavementGroup.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    for (const d of this.disposables) d.dispose();
    this.mask.clear();
  }
}
