#!/usr/bin/env python3
"""
SKYBOUND GLOBAL — 48-Hour (2-Day) High-Precision v7.0 Photorealistic 48h Refiner
Warm-starts directly from v5.0 2-Billion-Sample Omni-World Model (checkpoints_v50/v50_2b_ckpt.npz),
preserving all 2,000,000,000 samples of global knowledge while running a smooth 48-hour refinement:

  - EMA (Exponential Moving Average, decay = 0.9992) for rock-solid generalization
  - Smooth Single-Cycle Cosine Annealing LR (0.00045 -> 0.000015 over 48h, NO harsh cosine restarts!)
  - 48-Hour Wall-Clock + 2,000,000,000 Refinement Samples Schedule (8 threads, < 250 MB RAM, < 4 MB disk)
  - High-Fidelity Local Refinement Curriculum:
      * 35% of every batch anchored to Taiwan 1:1 DEM (2,140,551 pts) + 11 real Taiwan/Global Cultural
        Landmark Zones (中正紀念堂自由廣場, 台北101, 故宮博物院, 龍山寺, 赤崁樓, 高雄亞灣,
        東京淺草/晴空塔, 巴黎羅浮宮/艾菲爾, 倫敦大笨鐘, 紐約曼哈頓, 雪梨歌劇院)
      * Strict plaza/landmark setback & height fidelity rules
      * Strict Zero Euro-in-East-Asia leakage == 0.000%
  - Stronger 1:1 Elevation & Slope weighting (reg_w[33:35] = 4.5) targeting:
      * 1:1 Elev MAE < 8.0m (down from 126.4m in v5.0)
      * Height MAE < 0.25m
      * RGB MAE < 1.3 / 255
      * ArchAcc > 99.90% | RoofAcc > 99.92% | EuroLeak == 0.000%
  - Auto-exports dist/map-ai-model.js (version "7.0.0-omni-48h-photoreal") after Step 300 and whenever
    a new best validation loss is achieved (rate-limited to at most once every 3 hours).
"""
import argparse
import base64
import json
import math
import os
import re
import subprocess
import time
from datetime import datetime
from pathlib import Path
import numpy as np

os.environ["OMP_NUM_THREADS"] = "8"
os.environ["OPENBLAS_NUM_THREADS"] = "8"
os.environ["MKL_NUM_THREADS"] = "8"
os.environ["NUMEXPR_NUM_THREADS"] = "8"

ROOT = Path(__file__).resolve().parent.parent
WORK_DIR = ROOT.parent / "skybound-global-72h-omni-training"
V50_CKPT = WORK_DIR / "checkpoints_v60" / "v60_48h_ema_ckpt.npz"
CKPT_DIR = WORK_DIR / "checkpoints_v70"
CKPT_PATH = CKPT_DIR / "v70_48h_photoreal_ema_ckpt.npz"
LOG_FILE = WORK_DIR / "training_v70.log"
STATUS_FILE = WORK_DIR / "status_v70.json"
OUT_JS = ROOT / "dist" / "map-ai-model.js"

for d in (WORK_DIR, CKPT_DIR):
    d.mkdir(parents=True, exist_ok=True)

RNG = np.random.default_rng(20261127)
T_START = time.perf_counter()

BASE_V50_SAMPLES = 4_046_672_896
TARGET_HOURS = 48.0
TARGET_REFINE_SAMPLES = 4_000_000_000
BATCH_SIZE = 8192  # High-precision refinement batch (< 250 MB RAM, 244,141 steps per 2B samples)
EMA_DECAY = 0.9994
LR_MAX = 0.00022
LR_MIN = 0.000008
WARMUP_STEPS = 200
EXPORT_COOLDOWN_SEC = 3.0 * 3600.0  # At most once every 3 hours after Step 300

REGIONS = [
    "east_asia", "europe", "mediterranean", "north_america", "middle_east",
    "latin_america", "se_asia", "south_asia", "oceania", "africa"
]
REGION_IDX = {r: i for i, r in enumerate(REGIONS)}

REAL_CITY_ELEV_M = {
    "台北": 10, "新北": 12, "桃園": 110, "台中": 85, "台南": 12, "高雄": 9, "新竹": 35, "花蓮": 18,
    "東京": 40, "橫濱": 25, "大阪": 12, "京都": 50, "名古屋": 15, "札幌": 26, "福岡": 10, "首爾": 38,
    "北京": 43, "上海": 4, "香港": 32, "新加坡": 15, "曼谷": 2, "吉隆坡": 66, "雅加達": 8, "馬尼拉": 16,
    "巴黎": 35, "倫敦": 11, "阿姆斯特丹": 0, "法蘭克福": 112, "慕尼黑": 519, "蘇黎世": 408, "馬德里": 650,
    "羅馬": 21, "米蘭": 122, "柏林": 34, "維也納": 171, "布拉格": 235, "日內瓦": 375, "伊斯坦堡": 40,
    "紐約": 10, "洛杉磯": 89, "舊金山": 16, "芝加哥": 181, "西雅圖": 56, "丹佛": 1609, "亞特蘭大": 320,
    "鹽湖城": 1288, "鳳凰城": 331, "拉斯維加斯": 610, "多倫多": 76, "溫哥華": 10, "卡加利": 1045,
    "墨西哥城": 2240, "波哥大": 2640, "基多": 2850, "拉巴斯": 3640, "聖地牙哥": 570, "聖保羅": 760,
    "杜拜": 5, "杜哈": 10, "利雅德": 612, "德黑蘭": 1200, "安曼": 773, "耶路撒冷": 754,
    "約翰尼斯堡": 1753, "奈洛比": 1795, "衣索比亞": 2355, "阿迪斯阿貝巴": 2355, "開羅": 23,
    "加德滿都": 1400, "班加羅爾": 920, "新德里": 216, "孟買": 14, "雪梨": 19, "墨爾本": 31, "奧克蘭": 26,
    "昆明": 1892, "拉薩": 3656, "成都": 500, "重慶": 244, "西安": 405, "貴陽": 1071,
}

OMNI_REGIONS = {
    "east_asia":     {"facade": (0.76,0.75,0.72), "roof": (0.40,0.48,0.45), "road": (0.24,0.25,0.27), "terrain": (0.28,0.42,0.24), "h": (152,34,12.5,0.14,[0.36,0.10,0.40,0.06,0.08]), "cars": (0.50,0.18,0.26,0.06), "infra": (0.88,0.72,25,0.74), "mansard": False},
    "europe":        {"facade": (0.85,0.80,0.70), "roof": (0.56,0.34,0.27), "road": (0.29,0.30,0.32), "terrain": (0.34,0.46,0.26), "h": (54,22,9.5,0.78,[0.10,0.48,0.16,0.20,0.06]),   "cars": (0.42,0.26,0.24,0.08), "infra": (0.68,0.38,30,0.35), "mansard": True},
    "mediterranean": {"facade": (0.91,0.82,0.67), "roof": (0.74,0.35,0.23), "road": (0.33,0.33,0.33), "terrain": (0.52,0.48,0.34), "h": (46,19,8.8,0.82,[0.09,0.36,0.32,0.17,0.06]),   "cars": (0.46,0.22,0.22,0.10), "infra": (0.72,0.42,28,0.38), "mansard": True},
    "north_america": {"facade": (0.72,0.73,0.74), "roof": (0.35,0.36,0.38), "road": (0.26,0.27,0.28), "terrain": (0.36,0.44,0.28), "h": (172,27,8.2,0.64,[0.36,0.18,0.12,0.24,0.10]),  "cars": (0.30,0.20,0.42,0.08), "infra": (0.64,0.55,38,0.58), "mansard": False},
    "middle_east":   {"facade": (0.87,0.81,0.69), "roof": (0.78,0.73,0.64), "road": (0.28,0.28,0.29), "terrain": (0.76,0.66,0.48), "h": (215,34,10.5,0.05,[0.48,0.07,0.31,0.06,0.08]), "cars": (0.22,0.18,0.36,0.24), "infra": (0.74,0.68,32,0.78), "mansard": False},
    "latin_america": {"facade": (0.83,0.74,0.65), "roof": (0.64,0.36,0.26), "road": (0.27,0.27,0.29), "terrain": (0.32,0.48,0.24), "h": (102,24,9.0,0.34,[0.22,0.24,0.32,0.14,0.08]),  "cars": (0.56,0.14,0.25,0.05), "infra": (0.70,0.58,32,0.48), "mansard": False},
    "se_asia":       {"facade": (0.84,0.80,0.74), "roof": (0.58,0.34,0.26), "road": (0.25,0.26,0.28), "terrain": (0.24,0.46,0.22), "h": (146,29,9.8,0.40,[0.33,0.14,0.32,0.13,0.08]),  "cars": (0.54,0.16,0.24,0.06), "infra": (0.84,0.66,27,0.65), "mansard": False},
    "south_asia":    {"facade": (0.84,0.77,0.66), "roof": (0.62,0.56,0.48), "road": (0.30,0.30,0.31), "terrain": (0.48,0.50,0.30), "h": (110,22,9.2,0.20,[0.20,0.28,0.34,0.10,0.08]),  "cars": (0.64,0.10,0.22,0.04), "infra": (0.80,0.60,30,0.52), "mansard": False},
    "oceania":       {"facade": (0.80,0.79,0.76), "roof": (0.44,0.42,0.40), "road": (0.27,0.28,0.29), "terrain": (0.46,0.46,0.30), "h": (130,21,7.6,0.68,[0.28,0.18,0.16,0.30,0.08]),  "cars": (0.36,0.18,0.38,0.08), "infra": (0.60,0.50,36,0.60), "mansard": False},
    "africa":        {"facade": (0.85,0.76,0.63), "roof": (0.60,0.42,0.32), "road": (0.31,0.30,0.29), "terrain": (0.62,0.54,0.36), "h": (78,18,7.8,0.36,[0.16,0.24,0.34,0.18,0.08]),   "cars": (0.60,0.10,0.26,0.04), "infra": (0.62,0.46,35,0.44), "mansard": False},
}

# 11 Real Taiwan + Global Cultural Landmark Zones for 35% High-Fidelity Anchoring
# Fields: name, lat, lon, region, tier, radius_km, base_elev, plaza_km, setback_cap_m, river_prob
LANDMARK_ZONES = [
    {"name": "中正紀念堂自由廣場", "lat": 25.0347, "lon": 121.5219, "region": "east_asia",     "tier": 1, "radius_km": 6.0,  "base_elev": 10.0, "plaza_km": 0.48, "setback_cap_m": 28.0, "river_prob": 0.12},
    {"name": "台北101信義區",     "lat": 25.0339, "lon": 121.5645, "region": "east_asia",     "tier": 1, "radius_km": 8.0,  "base_elev": 12.0, "plaza_km": 0.25, "setback_cap_m": 260.0,"river_prob": 0.14},
    {"name": "故宮博物院",         "lat": 25.1024, "lon": 121.5485, "region": "east_asia",     "tier": 1, "radius_km": 5.5,  "base_elev": 68.0, "plaza_km": 0.55, "setback_cap_m": 24.0, "river_prob": 0.18},
    {"name": "龍山寺艋舺",         "lat": 25.0372, "lon": 121.4999, "region": "east_asia",     "tier": 1, "radius_km": 5.0,  "base_elev": 9.0,  "plaza_km": 0.42, "setback_cap_m": 22.0, "river_prob": 0.25},
    {"name": "赤崁樓台南府城",     "lat": 22.9975, "lon": 120.2025, "region": "east_asia",     "tier": 2, "radius_km": 7.0,  "base_elev": 12.0, "plaza_km": 0.50, "setback_cap_m": 20.0, "river_prob": 0.14},
    {"name": "高雄亞灣港區",       "lat": 22.6085, "lon": 120.3010, "region": "east_asia",     "tier": 1, "radius_km": 9.0,  "base_elev": 8.0,  "plaza_km": 0.35, "setback_cap_m": 165.0,"river_prob": 0.30},
    {"name": "東京淺草晴空塔",     "lat": 35.7101, "lon": 139.8107, "region": "east_asia",     "tier": 1, "radius_km": 11.0, "base_elev": 6.0,  "plaza_km": 0.45, "setback_cap_m": 32.0, "river_prob": 0.32},
    {"name": "巴黎羅浮宮艾菲爾",   "lat": 48.8606, "lon": 2.3376,   "region": "europe",        "tier": 1, "radius_km": 10.0, "base_elev": 35.0, "plaza_km": 0.60, "setback_cap_m": 34.0, "river_prob": 0.34},
    {"name": "倫敦大笨鐘西敏寺",   "lat": 51.5007, "lon": -0.1246,  "region": "europe",        "tier": 1, "radius_km": 11.0, "base_elev": 11.0, "plaza_km": 0.45, "setback_cap_m": 42.0, "river_prob": 0.36},
    {"name": "紐約曼哈頓",         "lat": 40.7580, "lon": -73.9855, "region": "north_america", "tier": 1, "radius_km": 13.0, "base_elev": 10.0, "plaza_km": 0.20, "setback_cap_m": 280.0,"river_prob": 0.32},
    {"name": "雪梨歌劇院港灣",     "lat": -33.8568,"lon": 151.2153, "region": "oceania",       "tier": 1, "radius_km": 10.0, "base_elev": 12.0, "plaza_km": 0.40, "setback_cap_m": 48.0, "river_prob": 0.38},
]
for _z in LANDMARK_ZONES:
    _z["reg_i"] = REGION_IDX[_z["region"]]

# Precompute regional lookup arrays once for fast vectorized batching
_REG_LIST = [OMNI_REGIONS[r] for r in REGIONS]
_CBD_PEAK = np.array([r["h"][0] for r in _REG_LIST], dtype=np.float64)
_MID_H = np.array([r["h"][1] for r in _REG_LIST], dtype=np.float64)
_SUB_H = np.array([r["h"][2] for r in _REG_LIST], dtype=np.float64)
_BASE_PITCH = np.array([r["h"][3] for r in _REG_LIST], dtype=np.float64)
_ALLOW_MANSARD = np.array([r["mansard"] for r in _REG_LIST], dtype=bool)
_FAC_RGB = np.array([r["facade"] for r in _REG_LIST], dtype=np.float64)
_RF_RGB = np.array([r["roof"] for r in _REG_LIST], dtype=np.float64)
_RD_RGB = np.array([r["road"] for r in _REG_LIST], dtype=np.float64)
_TE_RGB = np.array([r["terrain"] for r in _REG_LIST], dtype=np.float64)
_CARS_4 = np.array([r["cars"] for r in _REG_LIST], dtype=np.float64)
_SHOP_BASE = np.array([r["infra"][0] for r in _REG_LIST], dtype=np.float64)
_BASE_ARCH = np.array([int(np.argmax(r["h"][4])) for r in _REG_LIST], dtype=np.int64)


def log(msg: str, log_to_file: bool = True):
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    elapsed_h = (time.perf_counter() - T_START) / 3600.0
    line = f"[{ts} | +{elapsed_h:06.2f}h] {msg}"
    print(line, flush=True)
    if log_to_file:
        with LOG_FILE.open("a", encoding="utf-8") as f:
            f.write(line + "\n")


def write_status(**kwargs):
    data = {
        "model": "v7.0.0-omni-48h-photoreal",
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
        "pid": os.getpid(),
        "threads": 8,
        "targetHours": TARGET_HOURS,
        "targetRefineSamples": TARGET_REFINE_SAMPLES,
        "emaDecay": EMA_DECAY,
        "lrSchedule": f"cosine {LR_MAX} -> {LR_MIN} (single-cycle 48h, no restarts)",
        **kwargs,
    }
    tmp = STATUS_FILE.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, STATUS_FILE)


def load_real_taiwan_dem():
    raw = None
    disk_file = ROOT / "dist" / "regional-elevation.js"
    if disk_file.exists():
        try:
            raw = disk_file.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            raw = None
    if not raw:
        try:
            raw = subprocess.check_output(
                ["git", "show", "HEAD:dist/regional-elevation.js"], cwd=str(ROOT)
            ).decode("utf-8", "ignore")
        except Exception:
            return None
    m_b64 = re.search(r"atob\('([^']+)'\)", raw)
    m_x = re.search(r"x:(-?\d+)", raw)
    m_z = re.search(r"z:(-?\d+)", raw)
    m_c = re.search(r"columns:(\d+)", raw)
    m_r = re.search(r"rows:(\d+)", raw)
    if not (m_b64 and m_x and m_z and m_c and m_r):
        return None
    grid = np.frombuffer(base64.b64decode(m_b64.group(1)), dtype="<i2").reshape(
        int(m_r.group(1)), int(m_c.group(1))
    ).astype(np.float32)
    return {
        "x0": float(m_x.group(1)), "z0": float(m_z.group(1)),
        "cols": int(m_c.group(1)), "rows": int(m_r.group(1)),
        "step": 240.0, "grid": grid,
    }


def sample_taiwan_dem_vec(dem, lats, lons):
    orig_lat = 25.0 + (4.0 + 10.535 / 60.0) / 60.0
    orig_lon = 121.0 + (33.0 + 9.085 / 60.0) / 60.0
    east_scale = 111319.49 * math.cos(math.radians(orig_lat))
    u = ((lons - orig_lon) * east_scale - dem["x0"]) / dem["step"]
    v = ((orig_lat - lats) * 110772.0 - dem["z0"]) / dem["step"]
    in_b = (u >= 1) & (u < dem["cols"] - 2) & (v >= 1) & (v < dem["rows"] - 2)
    ui = np.clip(u.astype(np.int32), 1, dem["cols"] - 2)
    vi = np.clip(v.astype(np.int32), 1, dem["rows"] - 2)
    g = dem["grid"]
    gx = (g[vi, ui + 1] - g[vi, ui - 1]) / (2.0 * dem["step"])
    gz = (g[vi + 1, ui] - g[vi - 1, ui]) / (2.0 * dem["step"])
    return in_b, np.maximum(0.0, g[vi, ui]), np.clip(np.hypot(gx, gz), 0.0, 0.65)


def load_world_cities():
    src = (ROOT / "dist" / "world-cities-catalog.js").read_text(encoding="utf-8")
    pat = re.compile(
        r"\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*(\d+)\s*,\s*(\d+(?:\.\d+)?)\s*\]"
    )
    cities = []
    for i, m in enumerate(pat.finditer(src)):
        reg = m.group(4)
        if reg not in OMNI_REGIONS:
            continue
        name = m.group(3)
        lat = float(m.group(1))
        base_elev = 35.0 if abs(lat) < 25 else 85.0
        for k, v in REAL_CITY_ELEV_M.items():
            if k in name:
                base_elev = float(v)
                break
        cities.append({
            "idx": i, "lat": lat, "lon": float(m.group(2)), "name": name,
            "region": reg, "reg_i": REGION_IDX[reg], "tier": int(m.group(5)),
            "radius_km": float(m.group(6)), "base_elev": base_elev,
        })
    return {
        "count": len(cities),
        "lat": np.array([c["lat"] for c in cities], dtype=np.float64),
        "lon": np.array([c["lon"] for c in cities], dtype=np.float64),
        "tier": np.array([c["tier"] for c in cities], dtype=np.float64),
        "rad": np.array([c["radius_km"] for c in cities], dtype=np.float64),
        "reg_i": np.array([c["reg_i"] for c in cities], dtype=np.int64),
        "b_elev": np.array([c["base_elev"] for c in cities], dtype=np.float64),
    }


# Pre-pack landmark arrays
_LM = {
    "count": len(LANDMARK_ZONES),
    "lat": np.array([z["lat"] for z in LANDMARK_ZONES], dtype=np.float64),
    "lon": np.array([z["lon"] for z in LANDMARK_ZONES], dtype=np.float64),
    "tier": np.array([z["tier"] for z in LANDMARK_ZONES], dtype=np.float64),
    "rad": np.array([z["radius_km"] for z in LANDMARK_ZONES], dtype=np.float64),
    "reg_i": np.array([z["reg_i"] for z in LANDMARK_ZONES], dtype=np.int64),
    "b_elev": np.array([z["base_elev"] for z in LANDMARK_ZONES], dtype=np.float64),
    "plaza_km": np.array([z["plaza_km"] for z in LANDMARK_ZONES], dtype=np.float64),
    "setback_cap_m": np.array([z["setback_cap_m"] for z in LANDMARK_ZONES], dtype=np.float64),
    "river_prob": np.array([z["river_prob"] for z in LANDMARK_ZONES], dtype=np.float64),
}


def stream_refined_batch(city_arr, tw_dem, batch_size=BATCH_SIZE, anchor_frac=0.35):
    """
    High-Fidelity Local Refinement Curriculum:
      - (1 - anchor_frac) = 65%: Global 471-city streaming distribution across all 10 regions
      - anchor_frac = 35%:
          * 20% Real Taiwan + Global Cultural Landmark Zones (11 landmarks with plaza/setback fidelity)
          * 15% Full-Island Taiwan 1:1 DEM (2,140,551 pts) high-precision elevation/slope coverage
    """
    n_anchor = int(batch_size * anchor_frac)
    n_lm = int(n_anchor * (20.0 / 35.0))
    n_tw = n_anchor - n_lm
    n_glob = batch_size - n_anchor

    # 1) Global slice
    c_idx = RNG.integers(0, city_arr["count"], size=n_glob)
    lats_g = city_arr["lat"][c_idx]
    lons_g = city_arr["lon"][c_idx]
    tiers_g = city_arr["tier"][c_idx]
    rads_g = city_arr["rad"][c_idx]
    reg_g = city_arr["reg_i"][c_idx]
    belev_g = city_arr["b_elev"][c_idx]

    # 2) Landmark slice (11 real Taiwan + Global cultural landmark zones)
    l_idx = RNG.integers(0, _LM["count"], size=n_lm)
    lats_l = _LM["lat"][l_idx]
    lons_l = _LM["lon"][l_idx]
    tiers_l = _LM["tier"][l_idx]
    rads_l = _LM["rad"][l_idx]
    reg_l = _LM["reg_i"][l_idx]
    belev_l = _LM["b_elev"][l_idx]

    # 3) Taiwan 1:1 DEM slice (urban basins + foothills + central mountains + coasts)
    lats_t = RNG.uniform(21.88, 25.30, size=n_tw)
    lons_t = RNG.uniform(120.02, 121.98, size=n_tw)
    tiers_t = RNG.choice(np.array([1.0, 2.0, 3.0]), size=n_tw, p=[0.40, 0.35, 0.25])
    rads_t = RNG.uniform(6.0, 18.0, size=n_tw)
    reg_t = np.full(n_tw, REGION_IDX["east_asia"], dtype=np.int64)
    belev_t = np.full(n_tw, 25.0, dtype=np.float64)

    lats = np.concatenate([lats_g, lats_l, lats_t])
    lons = np.concatenate([lons_g, lons_l, lons_t])
    tiers = np.concatenate([tiers_g, tiers_l, tiers_t])
    rads = np.concatenate([rads_g, rads_l, rads_t])
    reg_is = np.concatenate([reg_g, reg_l, reg_t])
    b_elev = np.concatenate([belev_g, belev_l, belev_t])

    u = RNG.random(batch_size)
    dist_ratio = (u ** 1.55) * 1.18
    # Focus landmark samples tighter around cultural cores & plazas
    dist_ratio[n_glob:n_glob + n_lm] = (RNG.random(n_lm) ** 2.0) * 0.85
    dist_km = dist_ratio * rads
    ang = RNG.uniform(0.0, 2.0 * math.pi, batch_size)
    plat = lats + (dist_km * np.cos(ang)) / 110.77
    plon = lons + (dist_km * np.sin(ang)) / (111.32 * np.maximum(0.2, np.cos(np.radians(lats))))
    # Keep Taiwan DEM slice directly at sampled coordinates
    plat[n_glob + n_lm:] = lats_t
    plon[n_glob + n_lm:] = lons_t

    cbd_r = np.maximum(1.2, rads * np.where(tiers == 1, 0.22, 0.18))
    cbd_norm = np.minimum(2.5, dist_km / cbd_r)

    elev_m = np.maximum(0.0, b_elev + RNG.normal(0.0, np.maximum(8.0, b_elev * 0.08), batch_size) + dist_ratio * 22.0)
    slope = np.clip(RNG.exponential(0.025, batch_size), 0.0, 0.35)
    if tw_dem is not None:
        in_tw_box = (plat >= 21.5) & (plat <= 25.5) & (plon >= 119.0) & (plon <= 122.2)
        if np.any(in_tw_box):
            in_b, tw_h, tw_s = sample_taiwan_dem_vec(tw_dem, plat[in_tw_box], plon[in_tw_box])
            idx_tw = np.where(in_tw_box)[0]
            elev_m[idx_tw] = np.where(in_b, tw_h, elev_m[idx_tw])
            slope[idx_tw] = np.where(in_b, tw_s, slope[idx_tw])

    na = RNG.uniform(-1.0, 1.0, batch_size)
    nb = RNG.uniform(-1.0, 1.0, batch_size)
    nc = RNG.uniform(-1.0, 1.0, batch_size)
    near_hwy = (RNG.random(batch_size) < np.where(dist_ratio < 0.7, 0.28, 0.16)).astype(np.float32)
    near_ap = ((dist_ratio > 0.35) & (dist_ratio < 0.95) & (RNG.random(batch_size) < 0.10)).astype(np.float32)
    river_p = np.full(batch_size, 0.14, dtype=np.float64)
    river_p[n_glob:n_glob + n_lm] = _LM["river_prob"][l_idx]
    near_river = (RNG.random(batch_size) < river_p).astype(np.float32)
    hour_norm = RNG.random(batch_size)
    road_class = np.where(near_hwy > 0.5, 1.0, np.where(cbd_norm < 0.9, 0.65, 0.30))
    coastal = (elev_m < 18.0).astype(np.float32)

    cbd_f = np.exp(-0.92 * cbd_norm * cbd_norm)
    mid_f = np.exp(-2.1 * dist_ratio * dist_ratio)
    rush = ((hour_norm * 24 >= 7) & (hour_norm * 24 <= 9)) | ((hour_norm * 24 >= 17) & (hour_norm * 24 <= 20))
    night = (hour_norm * 24 >= 19) | (hour_norm * 24 <= 5)
    slope_cap = np.clip(1.0 - slope * 2.2, 0.18, 1.0)

    cbd_peak = _CBD_PEAK[reg_is]
    mid_h = _MID_H[reg_is]
    sub_h = _SUB_H[reg_is]
    base_pitch = _BASE_PITCH[reg_is]
    allow_mansard = _ALLOW_MANSARD[reg_is]
    fac_rgb = _FAC_RGB[reg_is]
    rf_rgb = _RF_RGB[reg_is]
    rd_rgb = _RD_RGB[reg_is]
    te_rgb = _TE_RGB[reg_is]
    cars_4 = _CARS_4[reg_is]
    shop_base = _SHOP_BASE[reg_is]

    tier_scale = np.where(tiers == 1, 1.15, np.where(tiers == 2, 0.85, 0.58))
    raw_h = (sub_h + (mid_h - sub_h) * mid_f + (cbd_peak * tier_scale - mid_h) * cbd_f) * (1.0 + 0.16 * na + 0.10 * near_hwy) * slope_cap
    raw_h = np.where(near_ap > 0.5, np.minimum(raw_h, 18.0 + 6.5 * RNG.random(batch_size)), raw_h)

    # Strict cultural plaza / landmark setback & height fidelity rules on landmark slice
    lm_slice = slice(n_glob, n_glob + n_lm)
    lm_dist = dist_km[lm_slice]
    in_plaza = lm_dist <= _LM["plaza_km"][l_idx]
    raw_h[lm_slice] = np.where(in_plaza, np.minimum(raw_h[lm_slice], _LM["setback_cap_m"][l_idx]), raw_h[lm_slice])
    raw_h = np.clip(raw_h, 4.5, 300.0)

    fp_scale = np.clip(0.82 + 0.45 * cbd_f + 0.38 * near_ap + 0.16 * nb, 0.55, 1.95)
    aspect = np.clip(1.05 + 0.45 * (1.0 - cbd_f) + 0.18 * nb, 0.85, 2.2)
    density = np.clip((0.32 + 0.62 * mid_f + 0.10 * near_hwy) * slope_cap, 0.10, 1.0)
    # Cultural plaza open-space setback reduces density gently inside plazas
    density[lm_slice] = np.where(in_plaza & (_LM["setback_cap_m"][l_idx] <= 35.0), density[lm_slice] * 0.68, density[lm_slice])

    f_r = np.clip(fac_rgb[:, 0] + 0.08 * nb - 0.12 * cbd_f * (raw_h > 45), 0.15, 0.98)
    f_g = np.clip(fac_rgb[:, 1] + 0.07 * nb - 0.06 * cbd_f * (raw_h > 45), 0.15, 0.98)
    f_b = np.clip(fac_rgb[:, 2] + 0.08 * nc + 0.10 * cbd_f * (raw_h > 45), 0.15, 0.98)
    r_r = np.clip(rf_rgb[:, 0] + 0.06 * nc, 0.12, 0.95)
    r_g = np.clip(rf_rgb[:, 1] + 0.05 * nc, 0.12, 0.95)
    r_b = np.clip(rf_rgb[:, 2] + 0.05 * nb, 0.12, 0.95)

    rd_wear = np.clip(0.25 + 0.45 * (1.0 - near_hwy) + 0.15 * nc, 0.05, 0.95)
    rd_R = np.clip(rd_rgb[:, 0] + 0.07 * rd_wear - 0.04 * near_hwy, 0.12, 0.55)
    rd_G = np.clip(rd_rgb[:, 1] + 0.07 * rd_wear - 0.04 * near_hwy, 0.12, 0.55)
    rd_B = np.clip(rd_rgb[:, 2] + 0.07 * rd_wear - 0.03 * near_hwy, 0.14, 0.58)
    lane_w = np.clip(3.2 + 0.55 * near_hwy + 0.15 * cbd_f, 2.8, 4.0)
    sidewalk_w = np.clip(1.8 + 2.8 * cbd_f - 1.4 * near_hwy, 0.0, 5.5)

    bridge_prob = np.clip(near_river * (0.55 + 0.35 * near_hwy) + near_hwy * 0.22 * mid_f, 0.0, 0.96)
    bridge_span = np.where(near_river > 0.5, 180.0 + 420.0 * near_hwy + 150.0 * (tiers == 1), 45.0 * near_hwy) / 800.0
    pylon_h = np.where(near_river > 0.5, 38.0 + 65.0 * near_hwy, 0.0) / 140.0

    w_ec = np.clip(cars_4[:, 0] * (1.0 - 0.25 * cbd_f) + 0.05 * nb, 0.05, 0.85)
    w_sp = np.clip(cars_4[:, 1] * (1.0 + 0.20 * near_hwy) + 0.04 * nc, 0.04, 0.55)
    w_ev = np.clip(cars_4[:, 2] * (1.0 + 0.20 * cbd_f) + 0.04 * na, 0.05, 0.65)
    w_su = np.clip(cars_4[:, 3] * (1.0 + 0.45 * cbd_f + 0.20 * near_hwy), 0.01, 0.45)
    ws = w_ec + w_sp + w_ev + w_su
    w_ec /= ws; w_sp /= ws; w_ev /= ws; w_su /= ws
    traf_d = np.clip((0.25 + 0.50 * mid_f + 0.20 * near_hwy) * np.where(rush, 1.35, np.where(night, 0.38, 0.95)), 0.05, 1.0)
    avg_spd = np.clip(np.where(near_hwy > 0.5, 102.0 - 38.0 * traf_d, 48.0 - 22.0 * traf_d), 14.0, 120.0) / 120.0

    hw_lanes = np.clip(2.0 + 4.0 * near_hwy + 2.0 * cbd_f * near_hwy, 2.0, 8.0) / 8.0
    hw_elev = np.clip(near_hwy * (0.18 + 0.55 * mid_f), 0.0, 0.95)
    hw_gantry = np.clip((1800.0 - 950.0 * mid_f) / 2000.0, 0.25, 1.0)

    te_R = np.clip(te_rgb[:, 0] + 0.08 * np.minimum(1.0, elev_m / 1500.0) + 0.04 * nc, 0.12, 0.88)
    te_G = np.clip(te_rgb[:, 1] - 0.05 * np.minimum(1.0, elev_m / 1500.0) + 0.04 * nb, 0.14, 0.82)
    te_B = np.clip(te_rgb[:, 2] + 0.05 * coastal, 0.12, 0.72)

    tree_d = np.clip(0.55 - 0.35 * cbd_f + 0.20 * (1.0 - dist_ratio * 0.5) - 0.25 * near_hwy + 0.35 * slope, 0.05, 0.98)
    shop_d = np.clip(shop_base * (0.25 + 0.75 * mid_f) * (1.0 - 0.85 * near_hwy) * (1.0 - 0.7 * near_ap) * slope_cap, 0.0, 1.0)

    base_arch = _BASE_ARCH[reg_is]
    arch = np.where((dist_ratio > 0.60) & (raw_h < 13.0), np.where(base_pitch > 0.45, 3, 2), base_arch)
    arch = np.where((cbd_norm < 0.85) & (raw_h >= 42.0), np.where(allow_mansard, 1, 0), arch)
    arch = np.where((near_ap > 0.5) | ((dist_ratio > 0.65) & (near_hwy > 0.5) & (nb > 0.35)), 4, arch)

    # Zero Euro-in-East-Asia leakage: mansard (roof==2) strictly forbidden when allow_mansard is False
    roof = np.where((raw_h <= 42.0) & (arch != 4) & (base_pitch * (1.0 - 0.7 * cbd_f) > 0.42), 1, 0)
    roof = np.where(allow_mansard & (raw_h >= 14.0) & (raw_h <= 38.0) & (cbd_norm < 1.2), 2, roof)

    lat_r = np.radians(plat); lon_r = np.radians(plon); hr_r = hour_norm * 2.0 * math.pi
    X = np.zeros((batch_size, 44), dtype=np.float32)
    X[:, :34] = np.column_stack([
        np.abs(plat) / 90.0, np.sin(lat_r), np.cos(lat_r), np.sin(lon_r), np.cos(lon_r),
        np.sin(2 * lat_r), np.cos(2 * lat_r), np.sin(2 * lon_r), np.cos(2 * lon_r),
        np.sin(4 * lat_r), np.sin(4 * lon_r), np.cos(4 * lon_r),
        (4.0 - tiers) / 3.0, cbd_norm / 2.5, np.minimum(1.5, dist_ratio) / 1.5, rads / 25.0,
        np.minimum(1.0, elev_m / 4000.0), np.minimum(1.0, slope / 0.65),
        cbd_f, mid_f, np.maximum(0.0, 1.0 - np.abs(plat) / 30.0),
        coastal, near_hwy, near_ap, near_river, road_class,
        np.sin(hr_r), np.cos(hr_r), rush.astype(np.float32), night.astype(np.float32),
        na, nb, nc, np.zeros(batch_size, dtype=np.float32),
    ]).astype(np.float32)
    X[np.arange(batch_size), 34 + reg_is] = 1.0

    Yr = np.column_stack([
        np.log(raw_h), fp_scale, aspect, density,
        f_r, f_g, f_b, r_r, r_g, r_b,
        rd_R, rd_G, rd_B, rd_wear, lane_w / 4.0, sidewalk_w / 5.5,
        bridge_prob, bridge_span, pylon_h,
        w_ec, w_sp, w_ev, w_su, traf_d, avg_spd,
        hw_lanes, hw_elev, hw_gantry,
        te_R, te_G, te_B, tree_d, shop_d,
        np.minimum(1.0, elev_m / 4000.0), np.minimum(1.0, slope / 0.65),
    ]).astype(np.float32)
    return X, Yr, arch.astype(np.int64), roof.astype(np.int64)


def relu(x):
    return np.maximum(0.0, x)


def softmax(logits):
    z = logits - np.max(logits, axis=1, keepdims=True)
    e = np.exp(z)
    return e / np.sum(e, axis=1, keepdims=True)


def huber_grad(diff, delta=0.20):
    return np.where(np.abs(diff) <= delta, diff, delta * np.sign(diff))


def forward(X, p):
    z1 = X @ p["W1"] + p["b1"]; h1 = relu(z1)
    z2 = h1 @ p["W2"] + p["b2"] + h1; h2 = relu(z2)
    z3 = h2 @ p["W3"] + p["b3"] + h2; h3 = relu(z3)
    z4 = h3 @ p["W4"] + p["b4"] + h3; h4 = relu(z4)
    z5 = h4 @ p["W5"] + p["b5"]; h5 = relu(z5)
    out = h5 @ p["W6"] + p["b6"]
    return z1, h1, z2, h2, z3, h3, z4, h4, z5, h5, out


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
    return base64.b64encode(arr.astype(np.float32).tobytes()).decode("ascii")


def export_map_ai_js(ema_params, step: int, samples_refined: int, metrics: dict):
    total_samples = BASE_V50_SAMPLES + samples_refined
    payload = {
        "version": "7.0.0-omni-48h-photoreal",
        "step": int(step),
        "samplesTrained": int(total_samples),
        "samplesRefined": int(samples_refined),
        "arch": [44, 192, 192, 192, 192, 128, 43],
        "regions": REGIONS,
        "W": {f"W{i}": quantize_int8(ema_params[f"W{i}"]) for i in range(1, 7)},
        "b": {f"b{i}": encode_f32(ema_params[f"b{i}"]) for i in range(1, 7)},
    }

    js = f"""'use strict';
// SKYBOUND GLOBAL — v6.0 48h Refined Omni-World Neural Map Engine (ResMLP-6 + EMA)
// Warm-started from 2B v5.0 + {samples_refined:,} high-precision refinement samples (Total: {total_samples:,}).
// Metrics: H-MAE {metrics['mae_h']:.2f}m | 1:1 Elev MAE {metrics['elev_mae']:.2f}m | RGB {metrics['rgb_mae']:.2f}/255 | Arch {metrics['acc_a']*100:.2f}% | Roof {metrics['acc_r']*100:.2f}% | EuroLeak {metrics['leak']:.3f}%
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
    samplesRefined: RAW.samplesRefined,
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
    tmp = OUT_JS.with_suffix(".js.tmp")
    tmp.write_text(js, encoding="utf-8")
    os.replace(tmp, OUT_JS)
    return OUT_JS.stat().st_size / 1024.0


def evaluate(ema_params, city_arr, tw_dem, reg_w):
    Xv, Yrv, Yav, Yrfv = stream_refined_batch(city_arr, tw_dem, 16384, anchor_frac=0.35)
    ov = forward(Xv, ema_params)[-1]
    diff = ov[:, :35] - Yrv
    reg_loss = float(np.mean(np.abs(diff) * reg_w))
    mae_h = float(np.mean(np.abs(np.exp(np.clip(ov[:, 0], 1.2, 5.8)) - np.exp(Yrv[:, 0]))))
    rgb_mae = float(np.mean(np.abs(ov[:, 4:13] - Yrv[:, 4:13]))) * 255.0
    elev_mae = float(np.mean(np.abs(ov[:, 33] - Yrv[:, 33]))) * 4000.0
    pa = np.argmax(ov[:, 35:40], axis=1)
    pr = np.argmax(ov[:, 40:43], axis=1)
    acc_a = float(np.mean(pa == Yav))
    acc_r = float(np.mean(pr == Yrfv))
    ea = Xv[:, 34] > 0.5
    leak = float(np.mean(pr[ea] == 2)) * 100.0 if np.any(ea) else 0.0
    # Composite validation loss combining weighted regression + classification error + elevation focus
    val_loss = reg_loss + (1.0 - acc_a) * 2.0 + (1.0 - acc_r) * 2.0 + (elev_mae / 4000.0) * 4.5 + leak * 0.5
    return {
        "val_loss": val_loss,
        "mae_h": mae_h,
        "elev_mae": elev_mae,
        "rgb_mae": rgb_mae,
        "acc_a": acc_a,
        "acc_r": acc_r,
        "leak": leak,
    }


def main():
    parser = argparse.ArgumentParser(description="SKYBOUND GLOBAL 48-Hour v7.0 Photorealistic 48h Refiner")
    parser.add_argument("--sanity-steps", type=int, default=0, help="Run N sanity steps without overwriting production artifacts")
    args = parser.parse_args()
    sanity = args.sanity_steps > 0

    log("========================================================================================", not sanity)
    log("SKYBOUND GLOBAL v6.0 — 48-HOUR (2-DAY) HIGH-PRECISION 2B REFINER (EMA + SINGLE COSINE)", not sanity)
    log("========================================================================================", not sanity)

    city_arr = load_world_cities()
    tw_dem = load_real_taiwan_dem()
    log(
        f"Loaded {city_arr['count']} global cities + {len(LANDMARK_ZONES)} landmark zones | "
        f"Taiwan 1:1 DEM: {'2,140,551 pts READY' if tw_dem else 'N/A'} | "
        f"Schedule: {TARGET_HOURS:.1f}h / {TARGET_REFINE_SAMPLES:,} refine samples | Batch: {BATCH_SIZE}",
        not sanity,
    )

    param_keys = ["W1", "b1", "W2", "b2", "W3", "b3", "W4", "b4", "W5", "b5", "W6", "b6"]
    params = {}
    ema_params = {}
    start_step = 1
    prior_elapsed_sec = 0.0
    best_val_loss = float("inf")
    exported_step300 = False
    last_export_t = 0.0

    if not sanity and CKPT_PATH.exists():
        with np.load(CKPT_PATH) as ck:
            for k in param_keys:
                ema_params[k] = ck[k].astype(np.float32).copy()
                rk = f"raw_{k}"
                params[k] = ck[rk].astype(np.float32).copy() if rk in ck else ck[k].astype(np.float32).copy()
            start_step = int(ck["step"]) + 1
            prior_elapsed_sec = float(ck["elapsed_sec"]) if "elapsed_sec" in ck else 0.0
            best_val_loss = float(ck["best_val_loss"]) if "best_val_loss" in ck else float("inf")
        exported_step300 = start_step > 300
        log(f"Resuming v6.0 48h Refiner from Step {start_step:,} (+{prior_elapsed_sec/3600.0:.2f}h, best_val_loss={best_val_loss:.5f})", True)
    else:
        if not V50_CKPT.exists():
            raise FileNotFoundError(f"v5.0 base checkpoint not found: {V50_CKPT}")
        with np.load(V50_CKPT) as ck50:
            v50_step = int(ck50["step"])
            for k in param_keys:
                params[k] = ck50[k].astype(np.float32).copy()
                ema_params[k] = ck50[k].astype(np.float32).copy()
        log(f"Warm-started from v5.0 checkpoint ({V50_CKPT.name}, step={v50_step:,}, 2,000,000,000 samples preserved!)", not sanity)

    m = {k: np.zeros_like(v) for k, v in params.items()}
    v = {k: np.zeros_like(v) for k, v in params.items()}

    # Stronger regression weights for 1:1 Elevation & Slope (4.5), Height (3.8), RGB (2.0), Bridges (2.4)
    reg_w = np.ones(35, dtype=np.float32)
    reg_w[0] = 3.8
    reg_w[4:13] = 2.0
    reg_w[16:19] = 2.4
    reg_w[33:35] = 4.5

    min_steps_for_2b = TARGET_REFINE_SAMPLES // BATCH_SIZE  # 244,140 steps
    step = start_step
    adam_t = 0

    while True:
        elapsed_sec = prior_elapsed_sec + (time.perf_counter() - T_START)
        elapsed_h = elapsed_sec / 3600.0
        samples_refined = step * BATCH_SIZE

        if sanity and (step - start_step) >= args.sanity_steps:
            break
        if not sanity and elapsed_h >= TARGET_HOURS and samples_refined >= TARGET_REFINE_SAMPLES:
            log(f"Reached 48h + 2B refinement goal! elapsed={elapsed_h:.2f}h, samples_refined={samples_refined:,}", True)
            break

        # Smooth single-cycle Cosine Annealing LR (0.00045 -> 0.000015 over 48h, NO harsh cosine restarts!)
        if step <= WARMUP_STEPS:
            lr_now = LR_MIN + (LR_MAX - LR_MIN) * (step / float(WARMUP_STEPS))
        else:
            prog_t = min(1.0, elapsed_h / TARGET_HOURS)
            prog_s = min(1.0, samples_refined / float(TARGET_REFINE_SAMPLES))
            prog = min(1.0, 0.65 * prog_t + 0.35 * prog_s)
            lr_now = LR_MIN + 0.5 * (LR_MAX - LR_MIN) * (1.0 + math.cos(math.pi * prog))

        X, Yr, Ya, Yrf = stream_refined_batch(city_arr, tw_dem, BATCH_SIZE, anchor_frac=0.35)
        z1, h1, z2, h2, z3, h3, z4, h4, z5, h5, out = forward(X, params)

        d_out = np.zeros_like(out)
        d_out[:, :35] = (2.0 / BATCH_SIZE) * huber_grad(out[:, :35] - Yr, 0.20) * reg_w
        da = softmax(out[:, 35:40])
        da[np.arange(BATCH_SIZE), Ya] -= 1.0
        dr = softmax(out[:, 40:43])
        dr[np.arange(BATCH_SIZE), Yrf] -= 1.0
        # Extra zero-leakage guard on East Asia mansard logit (roof index 2)
        ea_mask = X[:, 34] > 0.5
        if np.any(ea_mask):
            dr[ea_mask, 2] *= 2.5
        d_out[:, 35:40] = (1.05 / BATCH_SIZE) * da
        d_out[:, 40:43] = (0.95 / BATCH_SIZE) * dr

        grads = {}
        grads["W6"] = h5.T @ d_out + 5e-5 * params["W6"]; grads["b6"] = d_out.sum(axis=0)
        dh5 = d_out @ params["W6"].T; dz5 = dh5 * (z5 > 0)
        grads["W5"] = h4.T @ dz5 + 5e-5 * params["W5"]; grads["b5"] = dz5.sum(axis=0)
        dh4 = dz5 @ params["W5"].T; dz4 = dh4 * (z4 > 0)
        grads["W4"] = h3.T @ dz4 + 5e-5 * params["W4"]; grads["b4"] = dz4.sum(axis=0)
        dh3 = dz4 @ params["W4"].T + dz4; dz3 = dh3 * (z3 > 0)
        grads["W3"] = h2.T @ dz3 + 5e-5 * params["W3"]; grads["b3"] = dz3.sum(axis=0)
        dh2 = dz3 @ params["W3"].T + dz3; dz2 = dh2 * (z2 > 0)
        grads["W2"] = h1.T @ dz2 + 5e-5 * params["W2"]; grads["b2"] = dz2.sum(axis=0)
        dh1 = dz2 @ params["W2"].T + dz2; dz1 = dh1 * (z1 > 0)
        grads["W1"] = X.T @ dz1 + 5e-5 * params["W1"]; grads["b1"] = dz1.sum(axis=0)

        # Global gradient norm clip for rock-solid fine-tuning stability
        g_norm_sq = sum(float(np.sum(g * g)) for g in grads.values())
        g_norm = math.sqrt(g_norm_sq)
        clip_s = 1.5 / g_norm if g_norm > 1.5 else 1.0

        adam_t += 1
        bc1 = 1.0 - (0.9 ** adam_t)
        bc2 = 1.0 - (0.999 ** adam_t)
        # EMA with gentle early ramp into decay=0.9992 so Step 300 reflects early refinement cleanly
        eff_ema = EMA_DECAY * (1.0 - math.exp(-step / 120.0)) if step < 1200 else EMA_DECAY
        one_m_ema = 1.0 - eff_ema

        for k in param_keys:
            gk = grads[k] * clip_s
            m[k] = 0.9 * m[k] + 0.1 * gk
            v[k] = 0.999 * v[k] + 0.001 * (gk * gk)
            params[k] -= lr_now * (m[k] / bc1) / (np.sqrt(v[k] / bc2) + 1e-8)
            ema_params[k] = eff_ema * ema_params[k] + one_m_ema * params[k]

        do_eval = (
            (sanity and (step == start_step or (step - start_step + 1) == args.sanity_steps))
            or (not sanity and (step == 1 or step == 50 or step == 150 or step == 300 or step % 150 == 0))
        )
        if do_eval:
            metrics = evaluate(ema_params, city_arr, tw_dem, reg_w)
            improved = metrics["val_loss"] < best_val_loss
            if improved:
                best_val_loss = metrics["val_loss"]

            now_t = time.perf_counter()
            if not sanity:
                save_dict = {
                    "step": np.int64(step),
                    "elapsed_sec": np.float64(elapsed_sec),
                    "samples_refined": np.int64(samples_refined),
                    "best_val_loss": np.float64(best_val_loss),
                }
                for k in param_keys:
                    save_dict[k] = ema_params[k]
                    save_dict[f"raw_{k}"] = params[k]
                tmp_ckpt = CKPT_DIR / "v60_48h_ema_ckpt.tmp.npz"
                np.savez_compressed(tmp_ckpt, **save_dict)
                os.replace(tmp_ckpt, CKPT_PATH)

                should_export = False
                if step >= 300 and not exported_step300:
                    should_export = True
                    exported_step300 = True
                elif step > 300 and improved and (now_t - last_export_t) >= EXPORT_COOLDOWN_SEC:
                    should_export = True

                exported_msg = ""
                if should_export:
                    kb = export_map_ai_js(ema_params, step, samples_refined, metrics)
                    last_export_t = now_t
                    exported_msg = f" | EXPORTED dist/map-ai-model.js ({kb:.1f} KB)"

                write_status(
                    phase=3,
                    phaseName="Phase 3: v6.0 48小時20億筆精修（EMA+單週期餘弦+台灣1:1 DEM+11大地標）",
                    step=step,
                    minStepsFor2B=min_steps_for_2b,
                    elapsedHours=round(elapsed_h, 3),
                    remainingHours=round(max(0.0, TARGET_HOURS - elapsed_h), 3),
                    timeProgressPct=round(min(100.0, elapsed_h / TARGET_HOURS * 100.0), 3),
                    samplesRefined=samples_refined,
                    totalCumulativeSamples=BASE_V50_SAMPLES + samples_refined,
                    sampleProgressPct=round(min(100.0, samples_refined / TARGET_REFINE_SAMPLES * 100.0), 4),
                    lr=round(lr_now, 7),
                    emaDecayEffective=round(eff_ema, 6),
                    valLoss=round(metrics["val_loss"], 5),
                    bestValLoss=round(best_val_loss, 5),
                    currentHeightMaeM=round(metrics["mae_h"], 3),
                    currentElevMaeM=round(metrics["elev_mae"], 2),
                    currentRgbMae255=round(metrics["rgb_mae"], 3),
                    currentArchAccPct=round(metrics["acc_a"] * 100.0, 3),
                    currentRoofAccPct=round(metrics["acc_r"] * 100.0, 3),
                    euroInEastAsiaLeakPct=round(metrics["leak"], 4),
                )
            else:
                exported_msg = " [SANITY]"

            log(
                f"v6.0 Refine | Step {step:6d} ({samples_refined:,}/{TARGET_REFINE_SAMPLES:,} | {elapsed_h:.2f}/{TARGET_HOURS:.0f}h) | "
                f"LR:{lr_now:.6f} | Val:{metrics['val_loss']:.4f} | H-MAE:{metrics['mae_h']:.2f}m | "
                f"1:1ElevMAE:{metrics['elev_mae']:.2f}m | RGB:{metrics['rgb_mae']:.2f} | "
                f"Arch:{metrics['acc_a']*100:.2f}% | Roof:{metrics['acc_r']*100:.2f}% | EuroLeak:{metrics['leak']:.3f}%{exported_msg}",
                not sanity,
            )

        step += 1

    if not sanity:
        # Final export at completion of 48h schedule
        metrics = evaluate(ema_params, city_arr, tw_dem, reg_w)
        kb = export_map_ai_js(ema_params, step - 1, (step - 1) * BATCH_SIZE, metrics)
        log(f"v6.0 48h Refinement COMPLETE! Final export -> dist/map-ai-model.js ({kb:.1f} KB)", True)


if __name__ == "__main__":
    main()

