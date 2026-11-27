#!/usr/bin/env python3
"""
Export SKYBOUND GLOBAL v5.0 2-Billion-Sample Streaming World Model (checkpoints_v50/v50_2b_ckpt.npz)
into compact browser-ready dist/map-ai-model.js (Int8 per-tensor quantized weights + FP32 biases).
Preserves 100% backward-compatible SkyboundMapAI.predict(...) API while adding predictOmni(...)
returning all 43 trained global outputs (building height, facade/roof/road/terrain RGB, bridge
geometry, 12-car fleet mix, highway lanes, tree/shop density, 1:1 elevation, arch & roof classes).
"""
import base64
import json
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
CKPT = ROOT.parent / "skybound-global-72h-omni-training" / "checkpoints_v50" / "v50_2b_ckpt.npz"
OUT_JS = ROOT / "dist" / "map-ai-model.js"

REGIONS = [
    "east_asia", "europe", "mediterranean", "north_america", "middle_east",
    "latin_america", "se_asia", "south_asia", "oceania", "africa"
]


def quantize_int8(arr: np.ndarray):
    arr32 = arr.astype(np.float32)
    max_abs = float(np.max(np.abs(arr32)))
    scale = max_abs / 127.0 if max_abs > 1e-8 else 1.0
    q = np.clip(np.round(arr32 / scale), -127, 127).astype(np.int8)
    return {
        "shape": list(arr32.shape),
        "scale": round(scale, 8),
        "b64": base64.b64encode(q.tobytes()).decode("ascii"),
    }


def encode_f32(arr: np.ndarray):
    arr32 = arr.astype(np.float32)
    return base64.b64encode(arr32.tobytes()).decode("ascii")


def main():
    if not CKPT.exists():
        raise FileNotFoundError(f"Checkpoint not found: {CKPT}")
    ck = np.load(CKPT)
    step = int(ck["step"])
    samples = step * 16384

    payload = {
        "version": "5.0.0-omni-2B",
        "step": step,
        "samplesTrained": samples,
        "arch": [44, 192, 192, 192, 192, 128, 43],
        "regions": REGIONS,
        "W": {f"W{i}": quantize_int8(ck[f"W{i}"]) for i in range(1, 7)},
        "b": {f"b{i}": encode_f32(ck[f"b{i}"]) for i in range(1, 7)},
    }

    js = f"""'use strict';
// SKYBOUND GLOBAL — v5.0 2-Billion-Sample Omni-World Neural Map Engine (ResMLP-6)
// Trained on {samples:,} global samples across 471 cities, 10 architectural regions,
// 2,140,551-pt Taiwan 1:1 DEM, 27 real global bridges, road asphalt & car fleet distributions.
// Architecture: 44 -> 192 -> 192 (Res) -> 192 (Res) -> 192 (Res) -> 128 -> 43 (Int8 quantized).
(function(root){{
  const RAW = {json.dumps(payload, separators=(',', ':'))};
  const REGION_IDX = Object.create(null);
  for (let i = 0; i < RAW.regions.length; i++) REGION_IDX[RAW.regions[i]] = i;

  function decodeI8(spec) {{
    const bin = typeof atob === 'function' ? atob(spec.b64) : Buffer.from(spec.b64, 'base64').toString('binary');
    const n = bin.length;
    const out = new Float32Array(n);
    const sc = spec.scale;
    for (let i = 0; i < n; i++) {{
      let v = bin.charCodeAt(i);
      if (v > 127) v -= 256;
      out[i] = v * sc;
    }}
    return out;
  }}

  function decodeF32(b64) {{
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Float32Array(bytes.buffer);
  }}

  const W1 = decodeI8(RAW.W.W1), b1 = decodeF32(RAW.b.b1);
  const W2 = decodeI8(RAW.W.W2), b2 = decodeF32(RAW.b.b2);
  const W3 = decodeI8(RAW.W.W3), b3 = decodeF32(RAW.b.b3);
  const W4 = decodeI8(RAW.W.W4), b4 = decodeF32(RAW.b.b4);
  const W5 = decodeI8(RAW.W.W5), b5 = decodeF32(RAW.b.b5);
  const W6 = decodeI8(RAW.W.W6), b6 = decodeF32(RAW.b.b6);

  const X = new Float32Array(44);
  const H1 = new Float32Array(192);
  const H2 = new Float32Array(192);
  const H3 = new Float32Array(192);
  const H4 = new Float32Array(192);
  const H5 = new Float32Array(128);
  const OUT = new Float32Array(43);

  function denseRelu(inp, inLen, W, b, out, outLen, residual) {{
    for (let j = 0; j < outLen; j++) out[j] = b[j] + (residual ? inp[j] : 0);
    for (let i = 0; i < inLen; i++) {{
      const xi = inp[i];
      if (xi === 0) continue;
      const row = i * outLen;
      for (let j = 0; j < outLen; j++) out[j] += xi * W[row + j];
    }}
    for (let j = 0; j < outLen; j++) if (out[j] < 0) out[j] = 0;
  }}

  function denseLinear(inp, inLen, W, b, out, outLen) {{
    for (let j = 0; j < outLen; j++) out[j] = b[j];
    for (let i = 0; i < inLen; i++) {{
      const xi = inp[i];
      if (xi === 0) continue;
      const row = i * outLen;
      for (let j = 0; j < outLen; j++) out[j] += xi * W[row + j];
    }}
  }}

  function clamp(v, lo, hi) {{ return v < lo ? lo : (v > hi ? hi : v); }}

  function inferRegion(lat, lon, regionHint) {{
    if (regionHint && REGION_IDX[regionHint] !== undefined) return REGION_IDX[regionHint];
    if (lat >= 18 && lat <= 55 && lon >= 100 && lon <= 150) return REGION_IDX.east_asia;
    if (lat >= 35 && lat <= 68 && lon >= -12 && lon <= 42) return lat < 44 ? REGION_IDX.mediterranean : REGION_IDX.europe;
    if (lat >= 15 && lat <= 70 && lon >= -170 && lon <= -50) return REGION_IDX.north_america;
    if (lat >= 12 && lat <= 42 && lon >= 32 && lon <= 65) return REGION_IDX.middle_east;
    if (lat < 15 && lon >= -110 && lon <= -30) return REGION_IDX.latin_america;
    if (lat >= -12 && lat < 22 && lon >= 92 && lon <= 142) return REGION_IDX.se_asia;
    if (lat >= 5 && lat <= 36 && lon >= 65 && lon < 95) return REGION_IDX.south_asia;
    if (lat < -10 && lon >= 110 && lon <= 180) return REGION_IDX.oceania;
    return REGION_IDX.africa;
  }}

  function forward44(opts) {{
    const lat = Number.isFinite(opts.lat) ? opts.lat : 25.03;
    const lon = Number.isFinite(opts.lon) ? opts.lon : 121.56;
    const tier = Number.isFinite(opts.tier) ? opts.tier : 2;
    const cbdNorm = clamp(Number.isFinite(opts.cbdNorm) ? opts.cbdNorm : 1.0, 0, 2.5);
    const distRatio = clamp(Number.isFinite(opts.distRatio) ? opts.distRatio : 0.6, 0, 1.5);
    const radiusKm = clamp(Number.isFinite(opts.radiusKm) ? opts.radiusKm : 14, 2, 40);
    const elevM = Math.max(0, Number.isFinite(opts.elevM) ? opts.elevM : 35);
    const slope = clamp(Number.isFinite(opts.slope) ? opts.slope : 0.02, 0, 0.65);
    const nearHwy = opts.nearHwy ? 1 : 0;
    const nearAp = opts.nearAp ? 1 : 0;
    const nearRiver = opts.nearRiver ? 1 : 0;
    const hourNorm = Number.isFinite(opts.hourNorm) ? (opts.hourNorm % 1 + 1) % 1 : 0.45;
    const na = clamp(Number.isFinite(opts.noiseA) ? opts.noiseA : 0, -1, 1);
    const nb = clamp(Number.isFinite(opts.noiseB) ? opts.noiseB : 0, -1, 1);
    const nc = clamp(Number.isFinite(opts.noiseC) ? opts.noiseC : 0, -1, 1);

    const latR = lat * Math.PI / 180;
    const lonR = lon * Math.PI / 180;
    const hrR = hourNorm * Math.PI * 2;
    const cbdF = Math.exp(-0.92 * cbdNorm * cbdNorm);
    const midF = Math.exp(-2.1 * distRatio * distRatio);
    const hr24 = hourNorm * 24;
    const rush = ((hr24 >= 7 && hr24 <= 9) || (hr24 >= 17 && hr24 <= 20)) ? 1 : 0;
    const night = (hr24 >= 19 || hr24 <= 5) ? 1 : 0;
    const roadClass = nearHwy > 0.5 ? 1.0 : (cbdNorm < 0.9 ? 0.65 : 0.30);

    X.fill(0);
    X[0] = Math.abs(lat) / 90.0;
    X[1] = Math.sin(latR); X[2] = Math.cos(latR);
    X[3] = Math.sin(lonR); X[4] = Math.cos(lonR);
    X[5] = Math.sin(2 * latR); X[6] = Math.cos(2 * latR);
    X[7] = Math.sin(2 * lonR); X[8] = Math.cos(2 * lonR);
    X[9] = Math.sin(4 * latR); X[10] = Math.sin(4 * lonR); X[11] = Math.cos(4 * lonR);
    X[12] = (4.0 - tier) / 3.0;
    X[13] = cbdNorm / 2.5;
    X[14] = distRatio / 1.5;
    X[15] = radiusKm / 25.0;
    X[16] = Math.min(1.0, elevM / 4000.0);
    X[17] = Math.min(1.0, slope / 0.65);
    X[18] = cbdF;
    X[19] = midF;
    X[20] = Math.max(0.0, 1.0 - Math.abs(lat) / 30.0);
    X[21] = elevM < 18.0 ? 1.0 : 0.0;
    X[22] = nearHwy;
    X[23] = nearAp;
    X[24] = nearRiver;
    X[25] = roadClass;
    X[26] = Math.sin(hrR);
    X[27] = Math.cos(hrR);
    X[28] = rush;
    X[29] = night;
    X[30] = na;
    X[31] = nb;
    X[32] = nc;
    X[33] = 0;
    X[34 + inferRegion(lat, lon, opts.region)] = 1.0;

    denseRelu(X, 44, W1, b1, H1, 192, false);
    denseRelu(H1, 192, W2, b2, H2, 192, true);
    denseRelu(H2, 192, W3, b3, H3, 192, true);
    denseRelu(H3, 192, W4, b4, H4, 192, true);
    denseRelu(H4, 192, W5, b5, H5, 128, false);
    denseLinear(H5, 128, W6, b6, OUT, 43);
    return OUT;
  }}

  function argmax(arr, start, count) {{
    let best = 0, bestV = arr[start];
    for (let i = 1; i < count; i++) {{
      if (arr[start + i] > bestV) {{ bestV = arr[start + i]; best = i; }}
    }}
    return best;
  }}

  function predictOmni(opts) {{
    const o = forward44(opts || {{}});
    const heightM = clamp(Math.exp(clamp(o[0], 1.2, 5.8)), 4.5, 320.0);
    const archIdx = argmax(o, 35, 5);
    const roofIdx = argmax(o, 40, 3);
    const archNames = ['glass_tower', 'masonry_urban', 'east_asian_tile', 'pitched_villa', 'industrial'];
    const roofNames = ['flat', 'pitched', 'mansard'];
    return {{
      heightM,
      footprintScale: clamp(o[1], 0.55, 1.95),
      aspectRatio: clamp(o[2], 0.85, 2.2),
      density: clamp(o[3], 0.1, 1.0),
      facadeRgb: [clamp(o[4], 0.12, 0.98), clamp(o[5], 0.12, 0.98), clamp(o[6], 0.12, 0.98)],
      roofRgb: [clamp(o[7], 0.12, 0.95), clamp(o[8], 0.12, 0.95), clamp(o[9], 0.12, 0.95)],
      roadRgb: [clamp(o[10], 0.12, 0.55), clamp(o[11], 0.12, 0.55), clamp(o[12], 0.14, 0.58)],
      roadWear: clamp(o[13], 0.05, 0.95),
      laneWidthM: clamp(o[14] * 4.0, 2.8, 4.0),
      sidewalkWidthM: clamp(o[15] * 5.5, 0.0, 5.5),
      bridgeProb: clamp(o[16], 0.0, 0.98),
      bridgeSpanM: clamp(o[17] * 800.0, 0.0, 900.0),
      pylonHeightM: clamp(o[18] * 140.0, 0.0, 180.0),
      carMix: {{ economy: clamp(o[19], 0, 1), sport: clamp(o[20], 0, 1), ev: clamp(o[21], 0, 1), supercar: clamp(o[22], 0, 1) }},
      trafficDensity: clamp(o[23], 0.05, 1.0),
      avgSpeedKmh: clamp(o[24] * 120.0, 14.0, 120.0),
      highwayLanes: Math.round(clamp(o[25] * 8.0, 2.0, 8.0)),
      highwayElevatedProb: clamp(o[26], 0.0, 0.95),
      highwayGantryM: clamp(o[27] * 2000.0, 500.0, 2000.0),
      terrainRgb: [clamp(o[28], 0.12, 0.88), clamp(o[29], 0.14, 0.82), clamp(o[30], 0.12, 0.72)],
      treeDensity: clamp(o[31], 0.05, 0.98),
      shopDensity: clamp(o[32], 0.0, 1.0),
      elevPredM: clamp(o[33] * 4000.0, 0.0, 4000.0),
      slopePred: clamp(o[34] * 0.65, 0.0, 0.65),
      archIdx,
      archStyle: archNames[archIdx],
      roofIdx,
      roofStyle: roofNames[roofIdx],
    }};
  }}

  // Backward-compatible signature used by dist/global-scenery.js & tests
  function predict(lat, lon, cbdDistRatio, subDistRatio, tier, historic, coastal, tropical, arid, noiseA, noiseB, regionHint) {{
    const omni = predictOmni({{
      lat,
      lon,
      cbdNorm: Number.isFinite(cbdDistRatio) ? cbdDistRatio * 2.5 : 1.0,
      distRatio: Number.isFinite(subDistRatio) ? subDistRatio : 0.5,
      tier: Number.isFinite(tier) ? tier : 2,
      elevM: coastal ? 8 : 45,
      noiseA: Number.isFinite(noiseA) ? noiseA : 0,
      noiseB: Number.isFinite(noiseB) ? noiseB : 0,
      region: regionHint,
    }});
    const isPitched = omni.roofIdx === 1 || omni.roofIdx === 2;
    return {{
      heightM: omni.heightM,
      footprintScale: omni.footprintScale,
      density: omni.density,
      glassProb: omni.archIdx === 0 ? 0.85 : 0.18,
      pitchedProb: isPitched ? 0.82 : 0.12,
      courtyardProb: omni.archIdx === 1 ? 0.55 : 0.18,
      warmTone: clamp((omni.facadeRgb[0] - omni.facadeRgb[2]) * 2.5 + 0.5, 0, 1),
      roofWarmth: clamp((omni.roofRgb[0] - omni.roofRgb[2]) * 2.5 + 0.5, 0, 1),
      industrialProb: omni.archIdx === 4 ? 0.82 : 0.10,
      facadeRgb: omni.facadeRgb,
      roofRgb: omni.roofRgb,
      roadRgb: omni.roadRgb,
      roadWear: omni.roadWear,
      treeDensity: omni.treeDensity,
      shopDensity: omni.shopDensity,
      archIdx: omni.archIdx,
      roofIdx: omni.roofIdx,
    }};
  }}

  // High-level parcel API called by dist/global-scenery.js for every 3D city block worldwide
  function predictParcel(lat, lon, hubInfo, distKm, elevM, noiseA, nearHwy, nearAp) {{
    const hub = hubInfo || {{}};
    const cbdKm = Math.max(1.2, (hub.cbdRadius || 2600) / 1000);
    const urbKm = Math.max(8.0, (hub.urbanRadius || 16000) / 1000);
    const dKm = Number.isFinite(distKm) ? distKm : 2.0;
    const omni = predictOmni({{
      lat,
      lon,
      tier: hub.tier || 2,
      cbdNorm: clamp(dKm / cbdKm, 0, 2.5),
      distRatio: clamp(dKm / urbKm, 0, 1.5),
      radiusKm: urbKm,
      elevM: Number.isFinite(elevM) ? elevM : 35,
      noiseA: Number.isFinite(noiseA) ? noiseA : 0,
      nearHwy: Boolean(nearHwy),
      nearAp: Boolean(nearAp),
      region: hub.region,
    }});
    const roofPitch = omni.roofIdx === 1 ? 0.85 : (omni.roofIdx === 2 ? 0.72 : 0.12);
    return {{
      heightM: omni.heightM,
      footprintScale: omni.footprintScale,
      density: omni.density,
      archetype: omni.archIdx,
      roofPitch,
      facadeRgb: omni.facadeRgb,
      roofRgb: omni.roofRgb,
      roadRgb: omni.roadRgb,
      treeDensity: omni.treeDensity,
      shopDensity: omni.shopDensity,
    }};
  }}

  const api = {{
    version: RAW.version,
    samplesTrained: RAW.samplesTrained,
    step: RAW.step,
    arch: RAW.arch,
    regions: RAW.regions,
    predict,
    predictOmni,
    predictParcel,
  }};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SkyboundMapAI = api;
}})(typeof window !== 'undefined' ? window : globalThis);
"""
    OUT_JS.write_text(js, encoding="utf-8")
    size_kb = OUT_JS.stat().st_size / 1024.0
    print(f"Exported v5.0 2B model ({samples:,} samples, step {step:,}) -> {OUT_JS} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
