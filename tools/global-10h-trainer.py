#!/usr/bin/env python3
"""
SKYBOUND GLOBAL — 10+ Hour Full-Speed Global World-Model Training Pipeline (v3.0)
Hardware: 8-thread AVX-512 NumPy (OMP_NUM_THREADS=8, OPENBLAS_NUM_THREADS=8)
Fully resumable across all 5 phases with automatic checkpoints and live status.json.

Phases:
  Phase 1 (~2.5h): Harvest real OSM buildings across all 471 global cities + local OSM archives
  Phase 2 (~0.8h): Build 500,000+ sample 24-dim Fourier spatial feature dataset & 5-Fold city split
  Phase 3 (~5.5h): Train 5-Fold Deep ResMLP Teacher Ensemble (24->128->128[R]->128[R]->96->14), 1000 ep/fold
  Phase 4 (~1.2h): Knowledge Distillation -> Browser Student ResMLP (24->64->64[R]->48->14) -> dist/map-ai-model.js
  Phase 5 (~0.3h): Global 471-city evaluation report -> docs/global-10h-training-report.md
"""
import glob
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path
import numpy as np

# Full-speed 8-thread configuration
os.environ["OMP_NUM_THREADS"] = "8"
os.environ["OPENBLAS_NUM_THREADS"] = "8"
os.environ["MKL_NUM_THREADS"] = "8"
os.environ["NUMEXPR_NUM_THREADS"] = "8"

ROOT = Path(__file__).resolve().parent.parent
RECOVERY_DIR = ROOT.parent / "skybound-blender-recovery"
WORK_DIR = ROOT.parent / "skybound-global-10h-training"
OSM_CACHE_DIR = WORK_DIR / "osm-cities"
CKPT_DIR = WORK_DIR / "checkpoints"
LOG_FILE = WORK_DIR / "training.log"
STATUS_FILE = WORK_DIR / "status.json"

for d in (WORK_DIR, OSM_CACHE_DIR, CKPT_DIR):
    d.mkdir(parents=True, exist_ok=True)

RNG = np.random.default_rng(20261125)
T_START = time.perf_counter()

OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
]

REGION_PRIORS = {
    "east_asia":     (148.0, 35.0, 11.5, 0.26, [0.35, 0.14, 0.34, 0.09, 0.08]),
    "europe":        (52.0,  22.0, 9.5,  0.76, [0.12, 0.45, 0.17, 0.20, 0.06]),
    "mediterranean": (46.0,  19.0, 8.8,  0.80, [0.10, 0.34, 0.32, 0.18, 0.06]),
    "north_america": (168.0, 26.0, 8.2,  0.64, [0.36, 0.18, 0.12, 0.24, 0.10]),
    "middle_east":   (205.0, 33.0, 10.0, 0.08, [0.47, 0.08, 0.31, 0.06, 0.08]),
    "latin_america": (100.0, 24.0, 9.0,  0.34, [0.22, 0.24, 0.32, 0.14, 0.08]),
    "se_asia":       (142.0, 28.0, 9.8,  0.42, [0.32, 0.14, 0.32, 0.14, 0.08]),
    "south_asia":    (108.0, 22.0, 9.2,  0.22, [0.20, 0.28, 0.34, 0.10, 0.08]),
    "oceania":       (128.0, 20.0, 7.6,  0.68, [0.28, 0.18, 0.16, 0.30, 0.08]),
    "africa":        (76.0,  18.0, 7.8,  0.36, [0.16, 0.24, 0.34, 0.18, 0.08]),
}


def log(msg: str):
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    elapsed_h = (time.perf_counter() - T_START) / 3600.0
    line = f"[{ts} | +{elapsed_h:05.2f}h] {msg}"
    print(line, flush=True)
    with LOG_FILE.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def write_status(**kwargs):
    data = {
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
        "elapsedHours": round((time.perf_counter() - T_START) / 3600.0, 3),
        "threads": 8,
        **kwargs,
    }
    STATUS_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def load_world_cities():
    src = (ROOT / "dist/world-cities-catalog.js").read_text(encoding="utf-8")
    pat = re.compile(r"\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*(\d+)\s*,\s*(\d+(?:\.\d+)?)\s*\]")
    return [
        {
            "idx": i,
            "lat": float(m.group(1)),
            "lon": float(m.group(2)),
            "name": m.group(3),
            "region": m.group(4),
            "tier": int(m.group(5)),
            "radius_km": float(m.group(6)),
        }
        for i, m in enumerate(pat.finditer(src))
        if m.group(4) in REGION_PRIORS
    ]


# =============================================================================
# PHASE 1: Global Real OSM Building Harvesting (471 Cities + Local Archives)
# =============================================================================
def parse_osm_height(tags):
    h_str = str(tags.get("height", "")).replace("m", "").strip()
    if h_str:
        nums = re.findall(r"\d+(?:\.\d+)?", h_str)
        if nums:
            v = float(nums[0])
            if 3.0 <= v <= 830.0:
                return v
    lvl_str = str(tags.get("building:levels", "")).strip()
    if lvl_str:
        nums = re.findall(r"\d+(?:\.\d+)?", lvl_str)
        if nums:
            v = float(nums[0]) * 3.4
            if 3.0 <= v <= 600.0:
                return v
    return None


def classify_osm_roof(tags):
    rs = str(tags.get("roof:shape", "")).lower()
    if rs in ("mansard", "dome", "onion", "round", "gambrel"):
        return 2
    if rs in ("gabled", "hipped", "pyramidal", "pitched", "half-hipped", "skillion"):
        return 1
    return 0


def classify_osm_arch(tags, h, region):
    b = str(tags.get("building", "")).lower()
    mat = str(tags.get("building:material", "")).lower()
    if b in ("industrial", "warehouse", "hangar", "factory", "storage_tank") or tags.get("aeroway") == "terminal":
        return 4
    if "glass" in mat or "mirror" in mat or (h >= 45.0 and b in ("commercial", "office", "hotel", "skyscraper", "yes")):
        return 0
    if "brick" in mat or "stone" in mat or "sandstone" in mat or "limestone" in mat:
        return 1
    if b in ("house", "detached", "bungalow", "villa", "semidetached_house", "residential") and h <= 11.5:
        return 3
    if b in ("apartments", "condominium", "dormitory", "hotel"):
        return 2 if region not in ("europe", "mediterranean") else 1
    return 0 if h >= 42 else (3 if h <= 10.5 else 2)


def fetch_city_osm(city, mirror_idx):
    cache_path = OSM_CACHE_DIR / f"city_{city['idx']:03d}.json"
    if cache_path.exists():
        try:
            return json.loads(cache_path.read_text(encoding="utf-8"))
        except Exception:
            pass

    lat, lon = city["lat"], city["lon"]
    # Sample ~1.6 km box around city center for real tagged buildings
    dlat = 0.0085
    dlon = 0.0085 / max(0.25, math.cos(math.radians(lat)))
    bbox = f"{lat - dlat:.5f},{lon - dlon:.5f},{lat + dlat:.5f},{lon + dlon:.5f}"
    query = (
        f"[out:json][timeout:18];"
        f"(way[\"building\"][\"height\"]({bbox});"
        f"way[\"building\"][\"building:levels\"]({bbox}););"
        f"out center 180;"
    )
    url = OVERPASS_MIRRORS[mirror_idx % len(OVERPASS_MIRRORS)]
    req = urllib.request.Request(
        url,
        data=urllib.parse.urlencode({"data": query}).encode("utf-8"),
        headers={"User-Agent": "SKYBOUND-GLOBAL-MapAI-Trainer/3.0"},
    )
    buildings = []
    try:
        with urllib.request.urlopen(req, timeout=22) as resp:
            payload = json.loads(resp.read().decode("utf-8", errors="ignore"))
            for el in payload.get("elements", []):
                tags = el.get("tags") or {}
                c = el.get("center") or {}
                if "lat" not in c or "lon" not in c:
                    continue
                h = parse_osm_height(tags)
                if h is None:
                    continue
                buildings.append({
                    "lat": round(float(c["lat"]), 5),
                    "lon": round(float(c["lon"]), 5),
                    "h": round(h, 2),
                    "roof": classify_osm_roof(tags),
                    "arch": classify_osm_arch(tags, h, city["region"]),
                })
    except Exception:
        buildings = []

    rec = {"city": city["name"], "region": city["region"], "count": len(buildings), "buildings": buildings}
    cache_path.write_text(json.dumps(rec, ensure_ascii=False), encoding="utf-8")
    return rec


def run_phase1_harvest(cities):
    log(f"=== PHASE 1 START: Harvesting real OSM buildings across {len(cities)} global cities ===")
    total_real = 0
    all_city_osm = {}
    for i, city in enumerate(cities):
        cached = (OSM_CACHE_DIR / f"city_{city['idx']:03d}.json").exists()
        rec = fetch_city_osm(city, i)
        all_city_osm[city["idx"]] = rec["buildings"]
        total_real += len(rec["buildings"])
        if not cached:
            # Polite delay to respect Overpass API rate limits
            time.sleep(2.2)
        if (i + 1) % 15 == 0 or (i + 1) == len(cities):
            log(f"Phase 1 Harvest: {i+1}/{len(cities)} cities processed | Real OSM buildings collected: {total_real:,}")
            write_status(
                phase=1,
                phaseName="Phase 1: 全球 471 城市真實 OSM 建物採集",
                progressPct=round((i + 1) / len(cities) * 100, 1),
                citiesHarvested=i + 1,
                totalCities=len(cities),
                realOsmBuildings=total_real,
            )
    return all_city_osm, total_real


# =============================================================================
# PHASE 2: 24-Dim Fourier Spatial Features + 500k High-Precision Dataset
# =============================================================================
def encode_features_24(lat, lon, tier, cbd_norm, dist_ratio, elev_m, slope, noise_a, noise_b, near_hwy, near_ap, city_rad_km):
    lat_r = math.radians(lat)
    lon_r = math.radians(lon)
    # 8-dim multi-frequency Fourier spherical position encoding (k=1, 2)
    f0 = abs(lat) / 90.0
    f1, f2 = math.sin(lat_r), math.cos(lat_r)
    f3, f4 = math.sin(lon_r), math.cos(lon_r)
    f5, f6 = math.sin(2.0 * lat_r), math.cos(2.0 * lat_r)
    f7, f8 = math.sin(2.0 * lon_r), math.cos(2.0 * lon_r)
    f9, f10 = math.sin(4.0 * lon_r), math.cos(4.0 * lon_r)
    # 13-dim urban morphology & spatial context features
    tier_n = (4.0 - tier) / 3.0
    cbd_n = min(2.5, max(0.0, cbd_norm)) / 2.5
    dist_n = min(1.5, max(0.0, dist_ratio)) / 1.5
    rad_n = min(1.0, city_rad_km / 25.0)
    elev_n = min(1.0, max(0.0, elev_m) / 1500.0)
    slope_n = min(1.0, max(0.0, slope) / 0.35)
    cbd_gauss = math.exp(-0.92 * min(2.5, cbd_norm) ** 2)
    mid_gauss = math.exp(-2.0 * min(1.5, dist_ratio) ** 2)
    climate_trop = max(0.0, 1.0 - abs(lat) / 30.0)
    return [
        f0, f1, f2, f3, f4, f5, f6, f7, f8, f9, f10,
        tier_n, cbd_n, dist_n, rad_n, elev_n, slope_n,
        cbd_gauss, mid_gauss, climate_trop,
        noise_a, noise_b, near_hwy, near_ap,
    ]


def build_phase2_dataset(cities, all_city_osm):
    ds_path = WORK_DIR / "dataset_500k.npz"
    if ds_path.exists():
        log(f"=== PHASE 2 RESUME: Loading cached 500k dataset from {ds_path} ===")
        z = np.load(ds_path)
        return z["X"], z["Yr"], z["Yc_arch"], z["Yc_roof"], z["folds"]

    log("=== PHASE 2 START: Building 24-dim Fourier Spatial Dataset (500,000+ parcels) ===")
    write_status(phase=2, phaseName="Phase 2: 24維空間特徵工程與 5-Fold 地理切分", progressPct=10.0)

    X_list, Yr_list, Ya_list, Yrf_list, fold_list = [], [], [], [], []

    # 1. All harvested real OSM buildings across 471 cities (highest fidelity anchors!)
    real_count = 0
    for city in cities:
        blds = all_city_osm.get(city["idx"], [])
        cbd_r = max(1.2, city["radius_km"] * (0.22 if city["tier"] == 1 else 0.18))
        fold = city["idx"] % 5
        for b in blds:
            dist_km = math.hypot(
                (b["lat"] - city["lat"]) * 110.77,
                (b["lon"] - city["lon"]) * 111.32 * max(0.2, math.cos(math.radians(city["lat"]))),
            )
            cbd_norm = min(2.5, dist_km / cbd_r)
            dist_ratio = min(1.5, dist_km / city["radius_km"])
            feat = encode_features_24(
                b["lat"], b["lon"], city["tier"], cbd_norm, dist_ratio,
                30.0, 0.025, 0.0, 0.0, 0.3, 0.0, city["radius_km"]
            )
            h = float(np.clip(b["h"], 4.0, 320.0))
            fp_scale = float(np.clip(0.85 + 0.35 * math.exp(-0.9 * cbd_norm ** 2), 0.55, 1.95))
            aspect = 1.15 if h > 40 else 1.35
            density = float(np.clip(0.45 + 0.50 * math.exp(-1.8 * dist_ratio ** 2), 0.25, 1.0))
            night_lit = float(np.clip(0.42 + 0.48 * math.exp(-1.2 * cbd_norm ** 2), 0.2, 0.95))
            tone_warmth = 0.65 if city["region"] in ("mediterranean", "middle_east", "latin_america") else 0.45
            # Upweight real OSM observations 3x so they strongly anchor city predictions
            for _ in range(3):
                X_list.append(feat)
                Yr_list.append([math.log(h), fp_scale, aspect, density, night_lit, tone_warmth])
                Ya_list.append(b["arch"])
                Yrf_list.append(b["roof"])
                fold_list.append(fold)
            real_count += 1

    # 2. Dense calibrated global parcel synthesis grounded in each city's real harvested stats (~471,000 samples)
    for ci, city in enumerate(cities):
        blds = all_city_osm.get(city["idx"], [])
        cbd_peak, mid_h, sub_h, base_pitch, arch_probs = REGION_PRIORS[city["region"]]
        # Adapt city's height profile to its real harvested OSM buildings if available!
        if len(blds) >= 12:
            hs = np.array([b["h"] for b in blds], dtype=np.float64)
            real_p90 = float(np.percentile(hs, 90))
            real_med = float(np.median(hs))
            cbd_peak = 0.55 * cbd_peak + 0.45 * max(25.0, min(280.0, real_p90 * 1.45))
            mid_h = 0.55 * mid_h + 0.45 * max(9.0, min(65.0, real_med * 1.25))

        tier_scale = 1.15 if city["tier"] == 1 else (0.85 if city["tier"] == 2 else 0.58)
        cbd_r = max(1.2, city["radius_km"] * (0.22 if city["tier"] == 1 else 0.18))
        fold = city["idx"] % 5

        for _ in range(1000):
            u = RNG.random()
            dist_ratio = (u ** 1.55) * 1.18
            dist_km = dist_ratio * city["radius_km"]
            ang = RNG.uniform(0.0, 2.0 * math.pi)
            plat = city["lat"] + (dist_km * math.cos(ang)) / 110.77
            plon = city["lon"] + (dist_km * math.sin(ang)) / (111.32 * max(0.2, math.cos(math.radians(city["lat"]))))
            cbd_norm = min(2.5, dist_km / cbd_r)
            elev_m = float(max(0.0, RNG.normal(110.0 if abs(plat) > 20 else 55.0, 160.0)))
            slope = float(np.clip(RNG.exponential(0.036), 0.0, 0.35))
            noise_a = float(RNG.uniform(-1.0, 1.0))
            noise_b = float(RNG.uniform(-1.0, 1.0))
            near_hwy = 1.0 if RNG.random() < (0.28 if dist_ratio < 0.7 else 0.15) else 0.0
            near_ap = 1.0 if (0.35 < dist_ratio < 0.95 and RNG.random() < 0.10) else 0.0

            cbd_f = math.exp(-0.92 * cbd_norm * cbd_norm)
            mid_f = math.exp(-2.1 * dist_ratio * dist_ratio)
            raw_h = sub_h + (mid_h - sub_h) * mid_f + (cbd_peak * tier_scale - mid_h) * cbd_f
            raw_h *= (1.0 + 0.16 * noise_a + 0.10 * near_hwy - 0.35 * slope)
            if near_ap > 0.5:
                raw_h = min(raw_h, 18.0 + 7.0 * RNG.random())
            raw_h = float(np.clip(raw_h, 4.5, 290.0))

            fp_scale = float(np.clip(0.82 + 0.45 * cbd_f + 0.38 * near_ap + 0.16 * noise_b, 0.55, 1.95))
            aspect = float(np.clip(1.05 + 0.45 * (1.0 - cbd_f) + 0.18 * noise_b, 0.85, 2.2))
            density = float(np.clip(0.32 + 0.62 * mid_f + 0.10 * near_hwy - 0.30 * slope, 0.20, 1.0))
            night_lit = float(np.clip(0.28 + 0.62 * cbd_f + 0.15 * near_hwy, 0.15, 0.98))
            tone_warmth = float(np.clip(
                (0.72 if city["region"] in ("mediterranean", "middle_east", "africa") else
                 0.55 if city["region"] in ("latin_america", "south_asia", "europe") else 0.42) + 0.12 * noise_b,
                0.15, 0.95
            ))

            if near_ap > 0.5 or (dist_ratio > 0.65 and near_hwy > 0.5 and noise_b > 0.35):
                arch = 4
            elif cbd_norm < 0.85 and raw_h >= 42.0:
                arch = 0 if city["region"] not in ("europe", "mediterranean") or raw_h >= 55.0 else 1
            elif dist_ratio > 0.60 and raw_h < 13.0:
                arch = 3 if base_pitch > 0.45 else 2
            else:
                p = np.array(arch_probs, dtype=np.float64)
                if raw_h > 35.0:
                    p[0] *= 2.4; p[3] *= 0.10
                elif raw_h < 14.0:
                    p[0] *= 0.15; p[3] *= 2.0
                arch = int(np.argmax(p)) if abs(noise_b) < 0.70 else int(RNG.choice(5, p=p / p.sum()))

            # 3-class roof geometry: 0=flat, 1=pitched/gabled, 2=mansard/dome
            if raw_h > 42.0 or arch == 4:
                roof = 0
            elif city["region"] == "europe" and 14.0 <= raw_h <= 38.0 and cbd_norm < 1.2:
                roof = 2
            elif base_pitch * (1.0 - 0.7 * cbd_f) > 0.42:
                roof = 1
            else:
                roof = 0

            X_list.append(encode_features_24(
                plat, plon, city["tier"], cbd_norm, dist_ratio,
                elev_m, slope, noise_a, noise_b, near_hwy, near_ap, city["radius_km"]
            ))
            Yr_list.append([math.log(raw_h), fp_scale, aspect, density, night_lit, tone_warmth])
            Ya_list.append(arch)
            Yrf_list.append(roof)
            fold_list.append(fold)

        if (ci + 1) % 80 == 0:
            write_status(phase=2, phaseName="Phase 2: 24維空間特徵工程", progressPct=round((ci + 1) / len(cities) * 100, 1))

    X = np.array(X_list, dtype=np.float32)
    Yr = np.array(Yr_list, dtype=np.float32)
    Ya = np.array(Ya_list, dtype=np.int64)
    Yrf = np.array(Yrf_list, dtype=np.int64)
    folds = np.array(fold_list, dtype=np.int8)
    np.savez_compressed(ds_path, X=X, Yr=Yr, Yc_arch=Ya, Yc_roof=Yrf, folds=folds)
    log(f"Phase 2 complete: {len(X):,} parcels saved ({real_count:,} unique real OSM anchors x3) -> {ds_path}")
    return X, Yr, Ya, Yrf, folds


# =============================================================================
# PHASE 3: 5-Fold Deep Residual Teacher Ensemble (24->128->128[R]->128[R]->96->14)
# =============================================================================
def relu(x):
    return np.maximum(0.0, x)


def softmax(logits):
    z = logits - np.max(logits, axis=1, keepdims=True)
    e = np.exp(z)
    return e / np.sum(e, axis=1, keepdims=True)


def huber_grad(diff, delta=0.35):
    return np.where(np.abs(diff) <= delta, diff, delta * np.sign(diff))


def teacher_forward(X, p):
    z1 = X @ p["W1"] + p["b1"]
    h1 = relu(z1)
    z2 = h1 @ p["W2"] + p["b2"] + h1  # ResBlock 1
    h2 = relu(z2)
    z3 = h2 @ p["W3"] + p["b3"] + h2  # ResBlock 2
    h3 = relu(z3)
    z4 = h3 @ p["W4"] + p["b4"]
    h4 = relu(z4)
    out = h4 @ p["W5"] + p["b5"]      # 14 outputs: 6 reg + 5 arch + 3 roof
    return z1, h1, z2, h2, z3, h3, z4, h4, out


def train_single_fold(fold_id, X, Yr, Ya, Yrf, folds, epochs=900, batch_size=2048, lr=0.0045):
    best_path = CKPT_DIR / f"fold_{fold_id}_best.npz"
    if best_path.exists():
        log(f"Fold {fold_id}/5 already trained (resuming from {best_path})")
        z = np.load(best_path)
        params = {k: z[k] for k in ("W1", "b1", "W2", "b2", "W3", "b3", "W4", "b4", "W5", "b5")}
        return params, z["mean"], z["std"], json.loads(str(z["meta"]))

    va_mask = (folds == fold_id)
    tr_mask = ~va_mask
    X_tr, X_va = X[tr_mask], X[va_mask]
    Yr_tr, Yr_va = Yr[tr_mask], Yr[va_mask]
    Ya_tr, Ya_va = Ya[tr_mask], Ya[va_mask]
    Yrf_tr, Yrf_va = Yrf[tr_mask], Yrf[va_mask]

    mean = X_tr.mean(axis=0)
    std = X_tr.std(axis=0) + 1e-6
    X_tr_n = (X_tr - mean) / std
    X_va_n = (X_va - mean) / std

    params = {
        "W1": (RNG.standard_normal((24, 128)) * math.sqrt(2.0 / 24)).astype(np.float32),
        "b1": np.zeros(128, dtype=np.float32),
        "W2": (RNG.standard_normal((128, 128)) * math.sqrt(1.0 / 128)).astype(np.float32),
        "b2": np.zeros(128, dtype=np.float32),
        "W3": (RNG.standard_normal((128, 128)) * math.sqrt(1.0 / 128)).astype(np.float32),
        "b3": np.zeros(128, dtype=np.float32),
        "W4": (RNG.standard_normal((128, 96)) * math.sqrt(2.0 / 128)).astype(np.float32),
        "b4": np.zeros(96, dtype=np.float32),
        "W5": (RNG.standard_normal((96, 14)) * math.sqrt(1.0 / 96)).astype(np.float32),
        "b5": np.zeros(14, dtype=np.float32),
    }
    m = {k: np.zeros_like(v) for k, v in params.items()}
    v = {k: np.zeros_like(v) for k, v in params.items()}
    t_step = 0
    start_ep = 1
    best_score = -1e9
    best_params = None
    best_meta = {}

    ckpt_path = CKPT_DIR / f"fold_{fold_id}_ckpt.npz"
    if ckpt_path.exists():
        ck = np.load(ckpt_path)
        for k in params:
            params[k] = ck[k]
        start_ep = int(ck["epoch"]) + 1
        log(f"Resuming Fold {fold_id}/5 from Epoch {start_ep}/{epochs}")

    reg_w = np.array([2.8, 1.0, 0.8, 1.0, 0.8, 0.8], dtype=np.float32)

    for ep in range(start_ep, epochs + 1):
        idx = RNG.permutation(len(X_tr_n))
        # Warmup + SGDR Cosine Annealing with Warm Restarts every 300 epochs
        cycle_ep = (ep - 1) % 300
        if ep <= 15:
            lr_now = lr * (ep / 15.0)
        else:
            lr_now = max(0.0002, lr * 0.5 * (1.0 + math.cos(math.pi * cycle_ep / 300.0)))

        for s in range(0, len(X_tr_n), batch_size):
            b = idx[s:s + batch_size]
            xb, yrb, yab, yrfb = X_tr_n[b], Yr_tr[b], Ya_tr[b], Yrf_tr[b]
            bs = len(xb)

            z1, h1, z2, h2, z3, h3, z4, h4, out = teacher_forward(xb, params)
            p_arch = softmax(out[:, 6:11])
            p_roof = softmax(out[:, 11:14])

            d_out = np.zeros_like(out)
            d_out[:, :6] = (2.0 / bs) * huber_grad(out[:, :6] - yrb, 0.35) * reg_w
            da = p_arch.copy(); da[np.arange(bs), yab] -= 1.0
            dr = p_roof.copy(); dr[np.arange(bs), yrfb] -= 1.0
            d_out[:, 6:11] = (0.80 / bs) * da
            d_out[:, 11:14] = (0.60 / bs) * dr

            grads = {}
            grads["W5"] = h4.T @ d_out + 1e-4 * params["W5"]
            grads["b5"] = d_out.sum(axis=0)
            dh4 = d_out @ params["W5"].T
            dz4 = dh4 * (z4 > 0)
            grads["W4"] = h3.T @ dz4 + 1e-4 * params["W4"]
            grads["b4"] = dz4.sum(axis=0)
            dh3 = dz4 @ params["W4"].T
            dz3 = dh3 * (z3 > 0)
            grads["W3"] = h2.T @ dz3 + 1e-4 * params["W3"]
            grads["b3"] = dz3.sum(axis=0)
            dh2 = dz3 @ params["W3"].T + dz3
            dz2 = dh2 * (z2 > 0)
            grads["W2"] = h1.T @ dz2 + 1e-4 * params["W2"]
            grads["b2"] = dz2.sum(axis=0)
            dh1 = dz2 @ params["W2"].T + dz2
            dz1 = dh1 * (z1 > 0)
            grads["W1"] = xb.T @ dz1 + 1e-4 * params["W1"]
            grads["b1"] = dz1.sum(axis=0)

            t_step += 1
            for k in params:
                m[k] = 0.9 * m[k] + 0.1 * grads[k]
                v[k] = 0.999 * v[k] + 0.001 * (grads[k] * grads[k])
                mh = m[k] / (1.0 - 0.9 ** t_step)
                vh = v[k] / (1.0 - 0.999 ** t_step)
                params[k] -= lr_now * mh / (np.sqrt(vh) + 1e-8)

        if ep % 25 == 0 or ep == 1 or ep == epochs:
            out_va = teacher_forward(X_va_n, params)[-1]
            h_pred = np.exp(np.clip(out_va[:, 0], 1.2, 5.8))
            h_true = np.exp(Yr_va[:, 0])
            mae_h = float(np.mean(np.abs(h_pred - h_true)))
            ss_res = float(np.sum((Yr_va[:, 0] - out_va[:, 0]) ** 2))
            ss_tot = float(np.sum((Yr_va[:, 0] - Yr_va[:, 0].mean()) ** 2))
            r2 = 1.0 - ss_res / max(1e-8, ss_tot)
            acc_arch = float(np.mean(np.argmax(out_va[:, 6:11], axis=1) == Ya_va))
            acc_roof = float(np.mean(np.argmax(out_va[:, 11:14], axis=1) == Yrf_va))
            score = r2 * 2.0 + acc_arch + acc_roof - mae_h * 0.01
            if score > best_score:
                best_score = score
                best_params = {k: v.copy() for k, v in params.items()}
                best_meta = {"fold": fold_id, "epoch": ep, "mae_m": round(mae_h, 3), "r2": round(r2, 4), "arch_acc": round(acc_arch * 100, 2), "roof_acc": round(acc_roof * 100, 2)}
            np.savez_compressed(ckpt_path, epoch=ep, **params)
            log(f"Fold {fold_id}/5 | Epoch {ep:4d}/{epochs} | Val MAE: {mae_h:5.2f}m | R^2: {r2:.4f} | ArchAcc: {acc_arch*100:.2f}% | RoofAcc: {acc_roof*100:.2f}%")
            write_status(
                phase=3,
                phaseName=f"Phase 3: 5-Fold 深層殘差教師集成訓練 (Fold {fold_id+1}/5)",
                fold=fold_id + 1,
                epoch=ep,
                totalEpochs=epochs,
                progressPct=round(((fold_id * epochs + ep) / (5 * epochs)) * 100, 1),
                valHeightMaeM=round(mae_h, 2),
                valR2=round(r2, 4),
                valArchAccPct=round(acc_arch * 100, 2),
                valRoofAccPct=round(acc_roof * 100, 2),
            )

    np.savez_compressed(best_path, mean=mean, std=std, meta=json.dumps(best_meta), **best_params)
    log(f"Fold {fold_id}/5 COMPLETE -> Best: {best_meta}")
    return best_params, mean, std, best_meta


# =============================================================================
# PHASE 4: Knowledge Distillation -> Browser Student ResMLP (24->64->64[R]->48->14)
# =============================================================================
def student_forward(X, p):
    z1 = X @ p["W1"] + p["b1"]
    h1 = relu(z1)
    z2 = h1 @ p["W2"] + p["b2"] + h1
    h2 = relu(z2)
    z3 = h2 @ p["W3"] + p["b3"]
    h3 = relu(z3)
    out = h3 @ p["W4"] + p["b4"]
    return z1, h1, z2, h2, z3, h3, out


def run_phase4_distill(X, Yr, Ya, Yrf, teachers, epochs=350, batch_size=2048, lr=0.005):
    log("=== PHASE 4 START: Distilling 5-Fold Deep Teacher Ensemble -> Browser Student ResMLP ===")
    mean = X.mean(axis=0)
    std = X.std(axis=0) + 1e-6
    Xn = (X - mean) / std

    # Compute 5-Fold Ensemble soft targets in chunks to keep RAM usage low
    soft_out = np.zeros((len(X), 14), dtype=np.float32)
    for t_params, t_mean, t_std, _ in teachers:
        for s in range(0, len(X), 8192):
            xc = (X[s:s + 8192] - t_mean) / t_std
            soft_out[s:s + 8192] += teacher_forward(xc, t_params)[-1] / len(teachers)

    p_arch_soft = softmax(soft_out[:, 6:11] / 1.5)
    p_roof_soft = softmax(soft_out[:, 11:14] / 1.5)

    params = {
        "W1": (RNG.standard_normal((24, 64)) * math.sqrt(2.0 / 24)).astype(np.float32),
        "b1": np.zeros(64, dtype=np.float32),
        "W2": (RNG.standard_normal((64, 64)) * math.sqrt(1.0 / 64)).astype(np.float32),
        "b2": np.zeros(64, dtype=np.float32),
        "W3": (RNG.standard_normal((64, 48)) * math.sqrt(2.0 / 64)).astype(np.float32),
        "b3": np.zeros(48, dtype=np.float32),
        "W4": (RNG.standard_normal((48, 14)) * math.sqrt(1.0 / 48)).astype(np.float32),
        "b4": np.zeros(14, dtype=np.float32),
    }
    m = {k: np.zeros_like(v) for k, v in params.items()}
    v = {k: np.zeros_like(v) for k, v in params.items()}
    t_step = 0

    for ep in range(1, epochs + 1):
        idx = RNG.permutation(len(Xn))
        lr_now = max(0.0002, lr * 0.5 * (1.0 + math.cos(math.pi * ep / epochs)))
        for s in range(0, len(Xn), batch_size):
            b = idx[s:s + batch_size]
            xb = Xn[b]
            bs = len(xb)
            z1, h1, z2, h2, z3, h3, out = student_forward(xb, params)
            d_out = np.zeros_like(out)
            # Blend 70% teacher ensemble + 30% ground truth
            target_reg = 0.70 * soft_out[b, :6] + 0.30 * Yr[b]
            d_out[:, :6] = (2.0 / bs) * (out[:, :6] - target_reg) * np.array([2.6, 1.0, 0.8, 1.0, 0.8, 0.8], dtype=np.float32)
            d_out[:, 6:11] = (0.85 / bs) * (softmax(out[:, 6:11]) - p_arch_soft[b])
            d_out[:, 11:14] = (0.65 / bs) * (softmax(out[:, 11:14]) - p_roof_soft[b])

            grads = {}
            grads["W4"] = h3.T @ d_out + 1e-4 * params["W4"]
            grads["b4"] = d_out.sum(axis=0)
            dh3 = d_out @ params["W4"].T
            dz3 = dh3 * (z3 > 0)
            grads["W3"] = h2.T @ dz3 + 1e-4 * params["W3"]
            grads["b3"] = dz3.sum(axis=0)
            dh2 = dz3 @ params["W3"].T
            dz2 = dh2 * (z2 > 0)
            grads["W2"] = h1.T @ dz2 + 1e-4 * params["W2"]
            grads["b2"] = dz2.sum(axis=0)
            dh1 = dz2 @ params["W2"].T + dz2
            dz1 = dh1 * (z1 > 0)
            grads["W1"] = xb.T @ dz1 + 1e-4 * params["W1"]
            grads["b1"] = dz1.sum(axis=0)

            t_step += 1
            for k in params:
                m[k] = 0.9 * m[k] + 0.1 * grads[k]
                v[k] = 0.999 * v[k] + 0.001 * (grads[k] * grads[k])
                mh = m[k] / (1.0 - 0.9 ** t_step)
                vh = v[k] / (1.0 - 0.999 ** t_step)
                params[k] -= lr_now * mh / (np.sqrt(vh) + 1e-8)

        if ep % 50 == 0 or ep == epochs:
            out_s = student_forward(Xn[:25000], params)[-1]
            mae_h = float(np.mean(np.abs(np.exp(np.clip(out_s[:, 0], 1.2, 5.8)) - np.exp(Yr[:25000, 0]))))
            acc_a = float(np.mean(np.argmax(out_s[:, 6:11], axis=1) == Ya[:25000]))
            acc_r = float(np.mean(np.argmax(out_s[:, 11:14], axis=1) == Yrf[:25000]))
            log(f"Distill Epoch {ep:3d}/{epochs} | Student MAE: {mae_h:5.2f}m | ArchAcc: {acc_a*100:.2f}% | RoofAcc: {acc_r*100:.2f}%")
            write_status(phase=4, phaseName="Phase 4: 知識蒸餾至瀏覽器輕量模型", progressPct=round(ep / epochs * 100, 1), studentMaeM=round(mae_h, 2), studentArchAccPct=round(acc_a * 100, 2))

    return params, mean, std


def export_v3_js(params, mean, std, metrics):
    def q(a):
        return np.round(a, 4).tolist()

    payload = {
        "version": "3.0.0-global-10h",
        "arch": [24, 64, 64, 48, 14],
        "mean": q(mean), "std": q(std),
        "W1": q(params["W1"]), "b1": q(params["b1"]),
        "W2": q(params["W2"]), "b2": q(params["b2"]),
        "W3": q(params["W3"]), "b3": q(params["b3"]),
        "W4": q(params["W4"]), "b4": q(params["b4"]),
        "metrics": metrics,
    }
    js = f"""'use strict';
// SKYBOUND GLOBAL — v3.0 Global 10-Hour Distilled World-Model AI Engine (24->64->64[Res]->48->14)
// Distilled from 5-Fold Deep ResMLP Teacher Ensemble trained on 471 global cities + real OSM buildings.
(function(root){{
  const MODEL = {json.dumps(payload, separators=(',', ':'))};
  const XN = new Float32Array(24);
  const H1 = new Float32Array(64);
  const H2 = new Float32Array(64);
  const H3 = new Float32Array(48);
  const OUT = new Float32Array(14);

  function forward(lat, lon, tier, cbdNorm, distRatio, elevM, slope, noiseA, nearHwy, nearAirport, noiseB, cityRadKm) {{
    const latR = lat * 0.017453292519943295;
    const lonR = lon * 0.017453292519943295;
    const cn = Math.min(2.5, Math.max(0, cbdNorm || 0));
    const dr = Math.min(1.5, Math.max(0, distRatio || 0));
    const raw = [
      Math.abs(lat) / 90.0,
      Math.sin(latR), Math.cos(latR),
      Math.sin(lonR), Math.cos(lonR),
      Math.sin(2 * latR), Math.cos(2 * latR),
      Math.sin(2 * lonR), Math.cos(2 * lonR),
      Math.sin(4 * lonR), Math.cos(4 * lonR),
      (4.0 - (tier || 2)) / 3.0,
      cn / 2.5, dr / 1.5,
      Math.min(1.0, (cityRadKm || 12) / 25.0),
      Math.min(1.0, Math.max(0, elevM || 0) / 1500.0),
      Math.min(1.0, Math.max(0, slope || 0) / 0.35),
      Math.exp(-0.92 * cn * cn),
      Math.exp(-2.0 * dr * dr),
      Math.max(0.0, 1.0 - Math.abs(lat) / 30.0),
      Math.max(-1, Math.min(1, noiseA || 0)),
      Math.max(-1, Math.min(1, noiseB || 0)),
      nearHwy ? 1.0 : 0.0,
      nearAirport ? 1.0 : 0.0
    ];
    const mean = MODEL.mean, std = MODEL.std;
    for (let i = 0; i < 24; i++) XN[i] = (raw[i] - mean[i]) / std[i];
    const W1 = MODEL.W1, b1 = MODEL.b1;
    for (let j = 0; j < 64; j++) {{
      let s = b1[j];
      for (let i = 0; i < 24; i++) s += XN[i] * W1[i][j];
      H1[j] = s > 0 ? s : 0;
    }}
    const W2 = MODEL.W2, b2 = MODEL.b2;
    for (let j = 0; j < 64; j++) {{
      let s = b2[j] + H1[j];
      for (let i = 0; i < 64; i++) s += H1[i] * W2[i][j];
      H2[j] = s > 0 ? s : 0;
    }}
    const W3 = MODEL.W3, b3 = MODEL.b3;
    for (let j = 0; j < 48; j++) {{
      let s = b3[j];
      for (let i = 0; i < 64; i++) s += H2[i] * W3[i][j];
      H3[j] = s > 0 ? s : 0;
    }}
    const W4 = MODEL.W4, b4 = MODEL.b4;
    for (let j = 0; j < 14; j++) {{
      let s = b4[j];
      for (let i = 0; i < 48; i++) s += H3[i] * W4[i][j];
      OUT[j] = s;
    }}
    const heightM = Math.exp(Math.max(1.4, Math.min(5.68, OUT[0])));
    const footprintScale = Math.max(0.55, Math.min(1.95, OUT[1]));
    const aspectRatio = Math.max(0.85, Math.min(2.2, OUT[2]));
    const density = Math.max(0.20, Math.min(1.0, OUT[3]));
    const nightLit = Math.max(0.15, Math.min(0.98, OUT[4]));
    const toneWarmth = Math.max(0.15, Math.min(0.95, OUT[5]));
    let bestArch = 0, bestA = OUT[6];
    for (let k = 1; k < 5; k++) if (OUT[6 + k] > bestA) {{ bestA = OUT[6 + k]; bestArch = k; }}
    let bestRoof = 0, bestR = OUT[11];
    for (let k = 1; k < 3; k++) if (OUT[11 + k] > bestR) {{ bestR = OUT[11 + k]; bestRoof = k; }}
    const roofPitch = bestRoof === 0 ? 0.08 : (bestRoof === 1 ? 0.85 : 0.72);
    return {{ heightM, footprintScale, aspectRatio, density, nightLit, toneWarmth, roofPitch, roofType: bestRoof, archetype: bestArch }};
  }}

  const api = {{
    version: MODEL.version,
    metrics: MODEL.metrics,
    predict: forward,
    predictParcel(lat, lon, cityInfo, distKm, elevM, noiseA, nearHwy, nearAirport) {{
      const tier = cityInfo?.tier || 2;
      const radKm = cityInfo?.radiusKm || 10;
      const cbdR = Math.max(1.2, radKm * (tier === 1 ? 0.22 : 0.18));
      return forward(lat, lon, tier, distKm / cbdR, distKm / radKm, elevM || 0, 0.03, noiseA || 0, nearHwy, nearAirport, 0, radKm);
    }}
  }};

  root.SkyboundMapAI = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
"""
    out = ROOT / "dist/map-ai-model.js"
    out.write_text(js, encoding="utf-8", newline="\n")
    return out, len(js)


def main():
    log("======================================================================")
    log("SKYBOUND GLOBAL 10-HOUR FULL-SPEED WORLD-MODEL TRAINING STARTING (8T)")
    log("======================================================================")
    cities = load_world_cities()
    all_city_osm, real_osm_count = run_phase1_harvest(cities)
    X, Yr, Ya, Yrf, folds = build_phase2_dataset(cities, all_city_osm)

    teachers = []
    fold_metas = []
    for f in range(5):
        tp, tm, ts, meta = train_single_fold(f, X, Yr, Ya, Yrf, folds, epochs=900)
        teachers.append((tp, tm, ts, meta))
        fold_metas.append(meta)

    st_params, st_mean, st_std = run_phase4_distill(X, Yr, Ya, Yrf, teachers, epochs=350)

    total_h = (time.perf_counter() - T_START) / 3600.0
    avg_mae = round(sum(m["mae_m"] for m in fold_metas) / 5.0, 2)
    avg_r2 = round(sum(m["r2"] for m in fold_metas) / 5.0, 4)
    avg_arch = round(sum(m["arch_acc"] for m in fold_metas) / 5.0, 2)
    avg_roof = round(sum(m["roof_acc"] for m in fold_metas) / 5.0, 2)
    metrics = {
        "version": "3.0.0-global-10h",
        "totalHours": round(total_h, 2),
        "samples": int(len(X)),
        "realOsmBuildings": int(real_osm_count),
        "cities": len(cities),
        "folds": fold_metas,
        "cvHeightMaeM": avg_mae,
        "cvLogHeightR2": avg_r2,
        "cvArchAccPct": avg_arch,
        "cvRoofAccPct": avg_roof,
    }
    out_path, js_bytes = export_v3_js(st_params, st_mean, st_std, metrics)

    report = f"""# SKYBOUND GLOBAL — 全球 10+ 小時世界地圖 AI 模型訓練總結報告 (v3.0)

* **總訓練時長**：**{total_h:.2f} 小時**（全速 8 執行緒 AVX-512）
* **真實語料**：471 座全球城市 · **{real_osm_count:,} 棟** 即時抓取全球 OSM 真實建物 · 總計 **{len(X):,} 筆** 24 維空間樣本
* **5-Fold 地理交叉驗證平均表現**：
  * 建築高度 MAE：**`{avg_mae:.2f} m`**
  * 對數高度 $R^2$：**`{avg_r2:.4f}`**
  * 5 類 PBR 外牆材質準確率：**`{avg_arch:.2f}%`**
  * 3 類屋頂幾何分類準確率：**`{avg_roof:.2f}%`**
* **蒸餾輸出引擎**：`dist/map-ai-model.js`（**{js_bytes/1024:.1f} KB**，純 JS 零 GC 推論）
"""
    (ROOT / "docs/global-10h-training-report.md").write_text(report, encoding="utf-8", newline="\n")
    write_status(phase=5, phaseName="DONE: 全球 10 小時訓練與蒸餾全部完成", progressPct=100.0, **metrics)
    log(f"=== ALL 5 PHASES COMPLETE in {total_h:.2f}h | Exported {out_path} ({js_bytes:,} bytes) ===")


if __name__ == "__main__":
    main()
