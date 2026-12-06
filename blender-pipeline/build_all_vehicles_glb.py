#!/usr/bin/env python3
"""
SKYBOUND GLOBAL — Production 44-Vehicle Blender PBR GLB Pipeline
=================================================================

Generates realistic, game-ready 1:1 3D `.glb` models for all 44 vehicles in
SKYBOUND GLOBAL (26 sports/supercars/hypercars + 8 Taiwan everyday cars +
6 Taiwan street icons + 4 Central Mountain Range 4x4 off-roaders) using pure
Blender `bmesh` geometry.

Coordinate System & Engine Conventions (`dist/taiwan-vehicles-catalog.js` & `dist/studio-garage.js`):
  - Scale: 1 Blender unit = 1 real-world meter.
  - Blender build axes: +Y = Front (Headlights), -Y = Rear (Taillights),
    +X = Right (Starboard), +Z = Up, Lowest tire contact at Z = 0.0.
  - Exported with `export_yup=True`, mapping cleanly to Three.js:
      * Front faces -Z (rotY = 0)
      * Up faces +Y
      * Right faces +X
      * Ground contact sits at Y = 0.0
  - Separate wheel objects (`Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`, or
    `Wheel_F`, `Wheel_R` for scooter) with origins at each axle center so
    Three.js wheel spin works cleanly without wobble.
  - Standardized PBR material names for live paint tinting & brake-light flare:
      * `Body_Paint` (live-tintable clearcoat metallic paint)
      * `Body_Accent`, `Body_Stripe`, `Glass_Windows`, `Headlight_Emissive`,
        `Taillight_Emissive`, `Chrome_Trim`, `Tire_Rubber`, `Rim_Alloy`,
        `Brake_Caliper`, `Brake_Disc`, `Interior_Dark`

Compatibility:
  - Blender 3.6 LTS through Blender 5.3+

Usage:
  blender --background --python blender-pipeline/build_all_vehicles_glb.py
  SKYBOUND_VEHICLES=gt3rs,tw_police,taipei_bus blender --background --python blender-pipeline/build_all_vehicles_glb.py
"""

from __future__ import annotations

import math
import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

try:
    import bpy
    import bmesh
    from mathutils import Euler, Matrix, Vector
    HAS_BPY = True
except ImportError:
    bpy = None  # type: ignore[assignment]
    bmesh = None  # type: ignore[assignment]
    Euler = Matrix = Vector = None  # type: ignore[assignment]
    HAS_BPY = False


# =============================================================================
# 1. COLOR & PBR MATERIAL HELPERS
# =============================================================================

def hex_to_linear_rgb(hex_val: int) -> Tuple[float, float, float]:
    r = ((hex_val >> 16) & 0xFF) / 255.0
    g = ((hex_val >> 8) & 0xFF) / 255.0
    b = (hex_val & 0xFF) / 255.0

    def to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (to_lin(r), to_lin(g), to_lin(b))


def set_bsdf_input(bsdf: Any, names: Sequence[str], value: Any) -> None:
    for name in names:
        if name in bsdf.inputs:
            bsdf.inputs[name].default_value = value
            return


def make_pbr_mat(
    name: str,
    hex_color: int,
    metallic: float = 0.0,
    roughness: float = 0.4,
    clearcoat: float = 0.0,
    clearcoat_roughness: float = 0.1,
    alpha: float = 1.0,
    emission_hex: Optional[int] = None,
    emission_strength: float = 0.0,
) -> Any:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    r, g, b = hex_to_linear_rgb(hex_color)
    set_bsdf_input(bsdf, ("Base Color",), (r, g, b, 1.0))
    set_bsdf_input(bsdf, ("Metallic",), metallic)
    set_bsdf_input(bsdf, ("Roughness",), roughness)
    if clearcoat > 0.0:
        set_bsdf_input(bsdf, ("Coat Weight", "Clearcoat"), clearcoat)
        set_bsdf_input(bsdf, ("Coat Roughness", "Clearcoat Roughness"), clearcoat_roughness)
    if alpha < 0.999:
        set_bsdf_input(bsdf, ("Alpha",), alpha)
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_hex is not None and emission_strength > 0.0:
        er, eg, eb = hex_to_linear_rgb(emission_hex)
        set_bsdf_input(bsdf, ("Emission Color", "Emission"), (er, eg, eb, 1.0))
        set_bsdf_input(bsdf, ("Emission Strength",), emission_strength)
    return mat


def create_vehicle_materials(spec: Dict[str, Any]) -> Dict[str, Any]:
    paint_hex = spec["color"]
    accent_hex = spec["accent"]
    caliper_hex = spec.get("caliper", 0xDC2626)
    is_matte = spec.get("matte", False)
    return {
        "paint": make_pbr_mat(
            "Body_Paint",
            paint_hex,
            metallic=0.35 if is_matte else 0.72,
            roughness=0.45 if is_matte else 0.16,
            clearcoat=0.15 if is_matte else 0.95,
            clearcoat_roughness=0.06,
        ),
        "accent": make_pbr_mat(
            "Body_Accent",
            accent_hex,
            metallic=0.32,
            roughness=0.32,
            clearcoat=0.35,
        ),
        "stripe": make_pbr_mat(
            "Body_Stripe",
            spec.get("stripe_color", accent_hex),
            metallic=0.45,
            roughness=0.22,
            clearcoat=0.80,
        ),
        "glass": make_pbr_mat(
            "Glass_Windows",
            0x0B1522,
            metallic=0.18,
            roughness=0.04,
            clearcoat=1.0,
            clearcoat_roughness=0.02,
            alpha=0.72,
        ),
        "headlight": make_pbr_mat(
            "Headlight_Emissive",
            0xF8FAFC,
            metallic=0.1,
            roughness=0.08,
            emission_hex=0xFFF8E7,
            emission_strength=3.6,
        ),
        "taillight": make_pbr_mat(
            "Taillight_Emissive",
            0xB91C1C,
            metallic=0.1,
            roughness=0.10,
            emission_hex=0xFF1A28,
            emission_strength=3.2,
        ),
        "amber": make_pbr_mat(
            "Signal_Amber",
            0xF59E0B,
            metallic=0.1,
            roughness=0.15,
            emission_hex=0xF59E0B,
            emission_strength=1.8,
        ),
        "chrome": make_pbr_mat(
            "Chrome_Trim",
            0xE2E8F0,
            metallic=0.96,
            roughness=0.10,
        ),
        "tire": make_pbr_mat(
            "Tire_Rubber",
            0x14171C,
            metallic=0.02,
            roughness=0.86,
        ),
        "rim": make_pbr_mat(
            "Rim_Alloy",
            spec.get("rim_color", 0xCBD5E1),
            metallic=0.90,
            roughness=0.20,
        ),
        "caliper": make_pbr_mat(
            "Brake_Caliper",
            caliper_hex,
            metallic=0.40,
            roughness=0.28,
            clearcoat=0.6,
        ),
        "disc": make_pbr_mat(
            "Brake_Disc",
            0x94A3B8,
            metallic=0.88,
            roughness=0.34,
        ),
        "dark": make_pbr_mat(
            "Interior_Dark",
            0x0D1016,
            metallic=0.08,
            roughness=0.78,
        ),
        "police_red": make_pbr_mat(
            "Police_Red",
            0xEF4444,
            roughness=0.12,
            emission_hex=0xFF1744,
            emission_strength=4.2,
        ),
        "police_blue": make_pbr_mat(
            "Police_Blue",
            0x3B82F6,
            roughness=0.12,
            emission_hex=0x2563EB,
            emission_strength=3.8,
        ),
        "taxi_sign": make_pbr_mat(
            "Taxi_Sign",
            0xFACC15,
            roughness=0.18,
            emission_hex=0xFBBF24,
            emission_strength=2.6,
        ),
        "bus_led": make_pbr_mat(
            "Bus_LED",
            0xF59E0B,
            roughness=0.20,
            emission_hex=0xFFB300,
            emission_strength=2.8,
        ),
    }


# =============================================================================
# 2. COMPLETE 44-VEHICLE MASTER CATALOG (EXACT SPECS FROM GAME)
# =============================================================================

VEHICLE_CATALOG: List[Dict[str, Any]] = [
    # --- 26 Sports Cars, Supercars & Hypercars (ground-explorer.js) ---
    dict(id="altis", name="Toyota Corolla Altis", arch="sedan", L=4.63, W=1.78, H=1.43, wb=2.70,
         color=0xE8EDF2, accent=0x222933, caliper=0x606B75, grille="wide_slat", head="sharp", tail="bar_split", wing="none", exhaust="single"),
    dict(id="civic_typer", name="Honda Civic Type R (FL5)", arch="hatch", L=4.59, W=1.89, H=1.41, wb=2.735,
         color=0xF4F5F0, accent=0xC62828, caliper=0xD32F2F, grille="mesh_sport", head="sharp", tail="c_blade", wing="swan_neck", exhaust="triple_center", rim_color=0x1E2229),
    dict(id="supra", name="Toyota GR Supra 3.0", arch="coupe", L=4.38, W=1.85, H=1.29, wb=2.47,
         color=0xD32F2F, accent=0x1A1E24, caliper=0xE53935, grille="triple_intake", head="swept", tail="slim_led", wing="ducktail", exhaust="dual_wide"),
    dict(id="model3p", name="Tesla Model 3 Performance", arch="ev_sedan", L=4.724, W=1.850, H=1.431, wb=2.875,
         color=0x263238, accent=0x11161B, caliper=0xD50000, grille="ev_smooth", head="slim_ev", tail="c_blade", wing="lip", exhaust="none", rim_color=0x2D333B),
    dict(id="m4comp", name="BMW M4 Competition", arch="coupe", L=4.79, W=1.89, H=1.39, wb=2.857,
         color=0x1B5E43, accent=0x12161B, caliper=0xFBC02D, grille="bmw_kidney", head="angel_eye", tail="slim_led", wing="lip", exhaust="quad_sport", rim_color=0x22262D),
    dict(id="amg_g63", name="Mercedes-AMG G 63", arch="boxy_4x4", L=4.87, W=1.98, H=1.97, wb=2.89,
         color=0x1C2026, accent=0x9AA4B0, caliper=0xD32F2F, grille="panamericana", head="round", tail="rect_low", wing="none", exhaust="side_dual", spare=True, rim_color=0x252A32),
    dict(id="gtr_r35", name="Nissan GT-R Nismo (R35)", arch="coupe", L=4.69, W=1.89, H=1.37, wb=2.78,
         color=0xCFD8DC, accent=0xC62828, caliper=0xF9A825, grille="v_motion", head="swept", tail="quad_round", wing="gt_high", exhaust="quad_sport", rim_color=0x1E2228),
    dict(id="gt3rs", name="Porsche 911 GT3 RS (992)", arch="porsche_911", L=4.572, W=1.900, H=1.322, wb=2.457,
         color=0xF5F7FA, accent=0xD32F2F, caliper=0xFFD600, grille="porsche_lower", head="round_oval", tail="lightbar", wing="swan_neck", exhaust="dual_center", rim_color=0xD32F2F),
    dict(id="mclaren750s", name="McLaren 750S", arch="supercar", L=4.57, W=1.93, H=1.20, wb=2.67,
         color=0xFF6D00, accent=0x16191E, caliper=0xFF9100, grille="mclaren_eye", head="blade_eye", tail="slim_led", wing="active_wing", exhaust="center_oval", rim_color=0x262B33),
    dict(id="sf90", name="Ferrari SF90 Stradale", arch="supercar", L=4.71, W=1.97, H=1.19, wb=2.65,
         color=0xD50000, accent=0x15181C, caliper=0xFFD600, grille="ferrari_wide", head="c_sharp", tail="quad_square", wing="lip", exhaust="dual_high", rim_color=0xCBD5E1),
    dict(id="revuelto", name="Lamborghini Revuelto", arch="hypercar", L=4.95, W=2.03, H=1.16, wb=2.779,
         color=0xFFB300, accent=0x14171C, caliper=0xFF6F00, grille="lambo_hex", head="y_drl", tail="y_tail", wing="active_wing", exhaust="dual_hex_high", rim_color=0x1C2026),
    dict(id="chiron", name="Bugatti Chiron Super Sport", arch="hypercar", L=4.79, W=2.04, H=1.21, wb=2.711,
         color=0x0D47A1, accent=0x11151C, caliper=0x29B6F6, grille="horseshoe", head="quad_led", tail="lightbar", wing="active_wing", exhaust="quad_sport", rim_color=0xCBD5E1),
    dict(id="rx7_fd", name="Mazda RX-7 Spirit R (FD3S)", arch="coupe", L=4.28, W=1.76, H=1.23, wb=2.425,
         color=0x1565C0, accent=0x12161B, caliper=0xD32F2F, grille="oval_smile", head="sleek_low", tail="bar_split", wing="gt_high", exhaust="dual_wide", rim_color=0xB0B8C4),
    dict(id="nsx_na2", name="Honda NSX-R (NA2)", arch="supercar", L=4.43, W=1.81, H=1.17, wb=2.53,
         color=0xF6F4EE, accent=0x15181C, caliper=0xB71C1C, grille="nsx_low", head="fixed_clear", tail="lightbar", wing="f40", exhaust="dual_wide", rim_color=0xF1F5F9),
    dict(id="skyline_r34", name="Nissan Skyline GT-R V-Spec II (R34)", arch="jdm_box_coupe", L=4.60, W=1.78, H=1.36, wb=2.665,
         color=0x1E66C8, accent=0x12161B, caliper=0xD4A017, grille="r34_rect", head="rect_sharp", tail="quad_round", wing="gt_high", exhaust="single_big", rim_color=0xB89742),
    dict(id="lexus_lfa", name="Lexus LFA Nürburgring", arch="supercar", L=4.50, W=1.89, H=1.22, wb=2.605,
         color=0xF97316, accent=0x14171C, caliper=0xDC2626, grille="spindle", head="sharp", tail="triangular", wing="gt_high", exhaust="triple_center", rim_color=0x1F242B),
    dict(id="aston_vantage", name="Aston Martin Vantage F1", arch="coupe", L=4.46, W=1.94, H=1.27, wb=2.704,
         color=0x0F4C3A, accent=0x161A1F, caliper=0xD9F99D, grille="aston_wide", head="swept", tail="lightbar", wing="swan_neck", exhaust="quad_sport", rim_color=0x232830),
    dict(id="audi_r8_v10", name="Audi R8 V10 Performance", arch="supercar", L=4.43, W=1.94, H=1.24, wb=2.65,
         color=0x64748B, accent=0x11151B, caliper=0xEF4444, grille="audi_hex", head="sharp", tail="slim_led", wing="gt_high", exhaust="dual_oval", rim_color=0x1F242B),
    dict(id="corvette_z06", name="Chevrolet Corvette Z06 (C8)", arch="supercar", L=4.69, W=2.02, H=1.23, wb=2.722,
         color=0xEAB308, accent=0x14171C, caliper=0xEA580C, grille="c8_angular", head="sharp", tail="quad_square", wing="swan_neck", exhaust="quad_center", rim_color=0x1E222A),
    dict(id="amg_gt_bs", name="Mercedes-AMG GT Black Series", arch="gt_longnose", L=4.54, W=1.99, H=1.26, wb=2.63,
         color=0xF97316, accent=0x111419, caliper=0xFACC15, grille="panamericana", head="swept", tail="slim_led", wing="swan_neck", exhaust="quad_sport", rim_color=0x1A1E24),
    dict(id="ferrari_f40", name="Ferrari F40", arch="wedge_supercar", L=4.36, W=1.97, H=1.12, wb=2.45,
         color=0xDC0000, accent=0x151515, caliper=0xB91C1C, grille="f40_low", head="fixed_clear", tail="quad_round", wing="f40", exhaust="triple_center", rim_color=0xD8DCE2),
    dict(id="ferrari_296", name="Ferrari 296 GTB", arch="supercar", L=4.56, W=1.96, H=1.19, wb=2.60,
         color=0xB91C1C, accent=0xFACC15, caliper=0xFBBF24, grille="ferrari_wide", head="swept", tail="quad_square", wing="lip", exhaust="center_oval", rim_color=0xCBD5E1),
    dict(id="huracan_sto", name="Lamborghini Huracán STO", arch="supercar", L=4.55, W=1.94, H=1.22, wb=2.62,
         color=0x0284C7, accent=0xF97316, caliper=0xF97316, grille="lambo_hex", head="y_drl", tail="y_tail", wing="swan_neck", exhaust="dual_high", rim_color=0x1E2228),
    dict(id="taycan_turbo_gt", name="Porsche Taycan Turbo GT", arch="ev_coupe", L=4.97, W=1.99, H=1.38, wb=2.90,
         color=0x6D28D9, accent=0x14171C, caliper=0x22C55E, grille="ev_smooth", head="quad_led", tail="lightbar", wing="swan_neck", exhaust="none", rim_color=0x252A32),
    dict(id="pagani_utopia", name="Pagani Utopia", arch="hypercar", L=4.67, W=2.04, H=1.16, wb=2.796,
         color=0xD6D3D1, accent=0x1C1917, caliper=0xEF4444, grille="oval_wide", head="twin_round", tail="quad_round", wing="lip", exhaust="pagani_quad", rim_color=0xD4AF37),
    dict(id="koenigsegg_jesko", name="Koenigsegg Jesko Absolut", arch="hypercar", L=4.61, W=2.03, H=1.21, wb=2.70,
         color=0x334155, accent=0xF97316, caliper=0xF97316, grille="koenig_low", head="sharp", tail="slim_led", wing="swan_neck", exhaust="center_oval", rim_color=0x1A1E24),

    # --- 8 Taiwan Everyday Cars (taiwan-vehicles-catalog.js) ---
    dict(id="corolla_cross", name="Toyota Corolla Cross 休旅神車", arch="suv", L=4.46, W=1.825, H=1.62, wb=2.64,
         color=0xF1F5F9, accent=0x1E242B, caliper=0x64748B, grille="trapezoid", head="sharp", tail="bar_split", wing="roof_lip", exhaust="single"),
    dict(id="rav4", name="Toyota RAV4 Hybrid", arch="suv", L=4.60, W=1.855, H=1.685, wb=2.69,
         color=0x475569, accent=0x181D24, caliper=0x2563EB, grille="trapezoid", head="sharp", tail="bar_split", wing="roof_lip", exhaust="dual_wide"),
    dict(id="camry", name="Toyota Camry Hybrid", arch="sedan", L=4.885, W=1.84, H=1.445, wb=2.825,
         color=0x111827, accent=0x94A3B8, caliper=0x475569, grille="wide_slat", head="sharp", tail="slim_led", wing="none", exhaust="dual_wide"),
    dict(id="yaris", name="Toyota Yaris 小鴨", arch="hatch", L=4.145, W=1.73, H=1.50, wb=2.55,
         color=0xDC2626, accent=0x1F2937, caliper=0x64748B, grille="wide_slat", head="swept", tail="c_blade", wing="roof_lip", exhaust="single"),
    dict(id="crv", name="Honda CR-V", arch="suv", L=4.69, W=1.865, H=1.68, wb=2.70,
         color=0xCBD5E1, accent=0x1A202C, caliper=0x64748B, grille="mesh_sport", head="sharp", tail="l_vertical", wing="roof_lip", exhaust="dual_wide"),
    dict(id="mazda3", name="Mazda 3 5D", arch="hatch", L=4.46, W=1.795, H=1.435, wb=2.725,
         color=0x991B1B, accent=0x14171C, caliper=0x64748B, grille="kodo_shield", head="sharp", tail="quad_round", wing="roof_lip", exhaust="dual_wide"),
    dict(id="focus_stline", name="Ford Focus ST-Line", arch="hatch", L=4.39, W=1.825, H=1.46, wb=2.70,
         color=0x1D4ED8, accent=0x11151C, caliper=0xDC2626, grille="aston_wide", head="sharp", tail="slim_led", wing="roof_lip", exhaust="dual_wide"),
    dict(id="alphard", name="Toyota Alphard 豪華保母車", arch="mpv", L=5.01, W=1.85, H=1.95, wb=3.00,
         color=0x0F131A, accent=0xD4D8E0, caliper=0x64748B, grille="alphard_chrome", head="sharp", tail="bar_split", wing="roof_lip", exhaust="single", rim_color=0xDCE2EA),

    # --- 6 Taiwan Street Icons ---
    dict(id="tw_taxi", name="台灣小黃計程車 (Wish/Altis)", arch="sedan", L=4.65, W=1.78, H=1.52, wb=2.70,
         color=0xFACC15, accent=0x181C22, caliper=0x64748B, grille="wide_slat", head="sharp", tail="bar_split", wing="none", exhaust="single", special="taxi"),
    dict(id="tw_police", name="國道紅斑馬警車 (BMW 530i)", arch="sedan", L=4.96, W=1.868, H=1.48, wb=2.975,
         color=0xF8FAFC, accent=0xDC2626, stripe_color=0xDC2626, caliper=0x2563EB, grille="bmw_kidney", head="angel_eye", tail="slim_led", wing="none", exhaust="dual_wide", special="police"),
    dict(id="veryca", name="中華菱利 Veryca 藍色小發財車", arch="kei_truck", L=4.16, W=1.57, H=1.84, wb=2.61,
         color=0x1D4ED8, accent=0x262B33, caliper=0x64748B, special="flatbed_truck"),
    dict(id="delica_4x4", name="中華得利卡 Delica 4x4 登山露營車", arch="van_4x4", L=4.68, W=1.695, H=2.02, wb=2.80,
         color=0x2F4F4F, accent=0x1C1F24, caliper=0xB91C1C, special="camper_4x4"),
    dict(id="taipei_bus", name="台北低底盤公車", arch="bus", L=11.4, W=2.50, H=3.15, wb=5.85,
         color=0xF8FAFC, accent=0x16A34A, stripe_color=0x16A34A, caliper=0x475569, special="city_bus"),
    dict(id="gogoro_moto", name="台灣街頭機車 / Gogoro 電動車", arch="scooter", L=1.88, W=0.72, H=1.12, wb=1.30,
         color=0xE2E8F0, accent=0x0EA5E9, caliper=0x38BDF8, special="scooter"),

    # --- 4 Central Mountain Range 4x4 Off-Roaders ---
    dict(id="jimny", name="Suzuki Jimny JB74", arch="boxy_4x4", L=3.645, W=1.645, H=1.72, wb=2.25,
         color=0x84A93C, accent=0x181C20, caliper=0x64748B, grille="five_slot", head="round", tail="rect_low", wing="none", exhaust="single", spare=True, rim_color=0x272C34),
    dict(id="wrangler_392", name="Jeep Wrangler Rubicon 392", arch="boxy_4x4", L=4.785, W=1.894, H=1.87, wb=3.008,
         color=0xB91C1C, accent=0x181B20, caliper=0xB45309, grille="seven_slot", head="round", tail="rect_low", wing="none", exhaust="quad_sport", spare=True, rim_color=0x2B2F36),
    dict(id="defender_110", name="Land Rover Defender 110", arch="boxy_4x4", L=5.018, W=2.008, H=1.967, wb=3.022,
         color=0x4D6B57, accent=0x1A1E24, caliper=0xDC2626, grille="defender_bar", head="round", tail="quad_square", wing="none", exhaust="dual_wide", spare=True, rack=True, rim_color=0x262B33),
    dict(id="ranger_raptor", name="Ford Ranger Raptor 越野皮卡", arch="pickup_4x4", L=5.38, W=2.028, H=1.922, wb=3.27,
         color=0xEA580C, accent=0x16191F, caliper=0xDC2626, grille="raptor_bold", head="c_sharp", tail="l_vertical", exhaust="dual_wide", rim_color=0x1D222A),
]

VEHICLE_BY_ID: Dict[str, Dict[str, Any]] = {v["id"]: v for v in VEHICLE_CATALOG}


# =============================================================================
# 3. BMESH GEOMETRY PRIMITIVES & SMOOTH LOFTING UTILITIES
# =============================================================================

def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth_object(obj: Any, auto_angle_deg: float = 38.0) -> None:
    mesh = obj.data
    if not hasattr(mesh, "polygons"):
        return
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    if hasattr(mesh, "use_auto_smooth"):
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(auto_angle_deg)
    mesh.update()


def add_bm_object(
    bm: Any,
    name: str,
    mat: Any,
    location: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    smooth: bool = True,
) -> Any:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth:
        set_smooth_object(obj)
    return obj


def make_box(
    name: str,
    sx: float,
    sy: float,
    sz: float,
    mat: Any,
    loc: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    rot: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.0,
    segments: int = 2,
    smooth: bool = True,
) -> Any:
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0.0:
        max_b = min(sx, sy, sz) * 0.35
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=min(bevel, max_b),
            segments=segments,
            affect="EDGES",
            clamp_overlap=True,
        )
    if any(abs(a) > 1e-6 for a in rot):
        rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=rot_m, verts=bm.verts)
    return add_bm_object(bm, name, mat, location=loc, smooth=smooth)


def make_cylinder(
    name: str,
    radius: float,
    depth: float,
    mat: Any,
    loc: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    rot: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    segs: int = 24,
    bevel: float = 0.0,
) -> Any:
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    if bevel > 0.0:
        cap_edges = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        if cap_edges:
            bmesh.ops.bevel(bm, geom=cap_edges, offset=min(bevel, radius * 0.3, depth * 0.3), segments=2, affect="EDGES", clamp_overlap=True)
    if any(abs(a) > 1e-6 for a in rot):
        rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=rot_m, verts=bm.verts)
    return add_bm_object(bm, name, mat, location=loc, smooth=True)


def loft_cross_sections(
    name: str,
    sections: Sequence[Tuple[float, Sequence[Tuple[float, float]]]],
    mat: Any,
    cap_ends: bool = True,
) -> Any:
    """
    Loft a closed multi-station 3D shell along Y.
    `sections`: list of (y_coord, ring_xz) where `ring_xz` is a closed CCW list of (x, z) points,
    all rings having the same number of points.
    """
    bm = bmesh.new()
    rings: List[List[Any]] = []
    for y_val, pts in sections:
        ring = [bm.verts.new((x, y_val, z)) for (x, z) in pts]
        rings.append(ring)
    n = len(rings[0])
    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    if cap_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(list(rings[-1]))
    return add_bm_object(bm, name, mat, smooth=True)


def make_rounded_rect_ring(
    hw: float,
    z_bot: float,
    z_top: float,
    top_taper: float = 0.90,
    bot_taper: float = 0.92,
    shoulder_frac: float = 0.68,
    crown: float = 0.03,
) -> List[Tuple[float, float]]:
    """
    Create a 12-point symmetric cross-section ring (x, z) for sleek automotive body lofting.
    """
    h = max(0.05, z_top - z_bot)
    zm = z_bot + h * shoulder_frac
    z_low = z_bot + h * 0.16
    z_hi = z_top - h * 0.12
    w_bot = hw * bot_taper
    w_mid = hw
    w_sh = hw * (0.5 * (1.0 + top_taper))
    w_top = hw * top_taper
    return [
        (-w_bot * 0.65, z_bot),
        (w_bot * 0.65, z_bot),
        (w_bot, z_low),
        (w_mid, zm),
        (w_sh, z_hi),
        (w_top * 0.60, z_top),
        (0.0, z_top + crown),
        (-w_top * 0.60, z_top),
        (-w_sh, z_hi),
        (-w_mid, zm),
        (-w_bot, z_low),
        (-w_bot * 0.99, z_low * 0.999),  # subtle sill crease
    ]


def build_sculpted_wheel(
    name: str,
    radius: float,
    width: float,
    axle_loc: Tuple[float, float, float],
    is_right: bool,
    mats: Dict[str, Any],
    spokes: int = 5,
    offroad: bool = False,
) -> Any:
    """
    Build a complete wheel assembly (tire + alloy rim + spokes + hub) centered at (0,0,0)
    and placed at `axle_loc`, plus a separate stationary brake disc & caliper inboard.
    """
    side = 1.0 if is_right else -1.0
    parts: List[Any] = []

    # Tire outer shell (beveled cylinder rotated 90 deg around Y so axis is along X)
    bm_tire = bmesh.new()
    bmesh.ops.create_cone(
        bm_tire,
        cap_ends=True,
        cap_tris=False,
        segments=28,
        radius1=radius,
        radius2=radius,
        depth=width,
    )
    cap_edges = [e for e in bm_tire.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
    bmesh.ops.bevel(
        bm_tire,
        geom=cap_edges,
        offset=min(width * 0.18, radius * (0.14 if offroad else 0.10)),
        segments=3,
        affect="EDGES",
        clamp_overlap=True,
    )
    bmesh.ops.transform(bm_tire, matrix=Euler((0.0, math.pi * 0.5, 0.0), "XYZ").to_matrix().to_4x4(), verts=bm_tire.verts)
    tire_obj = add_bm_object(bm_tire, f"{name}_Tire", mats["tire"], smooth=True)
    parts.append(tire_obj)

    # Alloy Rim Barrel & Spokes
    rim_r = radius * (0.62 if offroad else 0.72)
    bm_rim = bmesh.new()
    bmesh.ops.create_cone(
        bm_rim,
        cap_ends=True,
        cap_tris=False,
        segments=24,
        radius1=rim_r,
        radius2=rim_r,
        depth=width * 0.86,
    )
    bmesh.ops.transform(bm_rim, matrix=Euler((0.0, math.pi * 0.5, 0.0), "XYZ").to_matrix().to_4x4(), verts=bm_rim.verts)

    # Center hub cap protruding slightly outward
    bm_hub = bmesh.new()
    bmesh.ops.create_cone(
        bm_hub,
        cap_ends=True,
        cap_tris=False,
        segments=16,
        radius1=rim_r * 0.24,
        radius2=rim_r * 0.20,
        depth=width * 0.16,
    )
    bmesh.ops.transform(
        bm_hub,
        matrix=Matrix.Translation((side * width * 0.42, 0.0, 0.0)) @ Euler((0.0, math.pi * 0.5, 0.0), "XYZ").to_matrix().to_4x4(),
        verts=bm_hub.verts,
    )

    # Spokes arranged radially on outer face
    spoke_objs = []
    for k in range(spokes):
        ang = (2.0 * math.pi * k) / spokes
        bm_sp = bmesh.new()
        bmesh.ops.create_cube(bm_sp, size=1.0)
        bmesh.ops.scale(bm_sp, vec=(width * 0.10, rim_r * 0.15, rim_r * 0.88), verts=bm_sp.verts)
        m_sp = (
            Matrix.Translation((side * width * 0.41, math.sin(ang) * rim_r * 0.46, math.cos(ang) * rim_r * 0.46))
            @ Euler((-ang, 0.0, 0.0), "XYZ").to_matrix().to_4x4()
        )
        bmesh.ops.transform(bm_sp, matrix=m_sp, verts=bm_sp.verts)
        spoke_objs.append(add_bm_object(bm_sp, f"{name}_Spoke_{k}", mats["rim"], smooth=True))

    rim_obj = add_bm_object(bm_rim, f"{name}_Rim", mats["rim"], smooth=True)
    hub_obj = add_bm_object(bm_hub, f"{name}_Hub", mats["chrome"], smooth=True)
    parts.extend([rim_obj, hub_obj] + spoke_objs)

    # Join wheel parts into single object with origin at (0,0,0), then move to axle_loc
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = tire_obj
    bpy.ops.object.join()
    wheel = bpy.context.view_layer.objects.active
    wheel.name = name
    wheel.location = axle_loc

    # Stationary brake disc & caliper (slightly inboard of wheel center)
    disc_x = axle_loc[0] - side * width * 0.14
    make_cylinder(
        f"{name}_BrakeDisc",
        radius=rim_r * 0.80,
        depth=0.032,
        mat=mats["disc"],
        loc=(disc_x, axle_loc[1], axle_loc[2]),
        rot=(0.0, math.pi * 0.5, 0.0),
        segs=20,
    )
    make_box(
        f"{name}_BrakeCaliper",
        sx=0.07,
        sy=rim_r * 0.34,
        sz=rim_r * 0.56,
        mat=mats["caliper"],
        loc=(disc_x + side * 0.02, axle_loc[1] + rim_r * 0.52, axle_loc[2] + rim_r * 0.18),
        bevel=0.014,
    )
    return wheel


# =============================================================================
# 4. PASSENGER / SPORTS / SUPERCAR / SUV / MPV / BOXY 4x4 BUILDER
# =============================================================================

def get_arch_profile(spec: Dict[str, Any]) -> Dict[str, Any]:
    arch = spec["arch"]
    L, W, H = spec["L"], spec["W"], spec["H"]
    wb = spec.get("wb", L * 0.59)
    hw = W * 0.5

    # Default proportions
    p: Dict[str, Any] = dict(
        wheel_r=min(H * 0.255, 0.365),
        wheel_w=0.255,
        ground_clr=0.145,
        belt_frac=0.58,
        hood_y=L * 0.20,
        ws_top_y=L * 0.06,
        roof_rear_y=-L * 0.22,
        trunk_y=-L * 0.39,
        nose_z_frac=0.40,
        rear_z_frac=0.58,
        cabin_w_frac=0.78,
        roof_w_frac=0.66,
        spokes=5,
        offroad=False,
        fender_bulge=0.035,
    )

    if arch in ("hypercar", "supercar", "wedge_supercar"):
        p.update(
            wheel_r=min(H * 0.295, 0.355),
            wheel_w=0.31,
            ground_clr=0.105,
            belt_frac=0.63,
            hood_y=L * 0.22,
            ws_top_y=L * 0.04,
            roof_rear_y=-L * 0.12,
            trunk_y=-L * 0.44,
            nose_z_frac=0.36,
            rear_z_frac=0.68,
            cabin_w_frac=0.72,
            roof_w_frac=0.58,
            spokes=7 if arch == "hypercar" else 5,
            fender_bulge=0.055,
        )
        if arch == "wedge_supercar":  # F40
            p.update(nose_z_frac=0.32, rear_z_frac=0.66, roof_rear_y=-L * 0.08, trunk_y=-L * 0.46)
    elif arch == "porsche_911":
        p.update(
            wheel_r=0.345,
            wheel_w=0.30,
            ground_clr=0.11,
            belt_frac=0.58,
            hood_y=L * 0.20,
            ws_top_y=L * 0.05,
            roof_rear_y=-L * 0.14,
            trunk_y=-L * 0.45,
            nose_z_frac=0.38,
            rear_z_frac=0.64,
            cabin_w_frac=0.74,
            roof_w_frac=0.56,
            spokes=7,
            fender_bulge=0.055,
        )
    elif arch in ("coupe", "gt_longnose", "jdm_box_coupe", "ev_coupe"):
        p.update(
            wheel_r=0.345,
            wheel_w=0.28,
            ground_clr=0.125,
            belt_frac=0.58,
            hood_y=L * 0.16 if arch != "gt_longnose" else L * 0.10,
            ws_top_y=L * 0.02 if arch != "gt_longnose" else -L * 0.02,
            roof_rear_y=-L * 0.20,
            trunk_y=-L * 0.41,
            nose_z_frac=0.41,
            rear_z_frac=0.60,
            cabin_w_frac=0.76,
            roof_w_frac=0.62,
            spokes=6,
            fender_bulge=0.045,
        )
    elif arch == "hatch":
        p.update(
            wheel_r=0.33,
            wheel_w=0.245,
            ground_clr=0.135,
            belt_frac=0.57,
            hood_y=L * 0.21,
            ws_top_y=L * 0.08,
            roof_rear_y=-L * 0.33,
            trunk_y=-L * 0.45,
            nose_z_frac=0.42,
            rear_z_frac=0.60,
            cabin_w_frac=0.80,
            roof_w_frac=0.68,
            spokes=5,
        )
    elif arch == "ev_sedan":
        p.update(
            wheel_r=0.34,
            wheel_w=0.255,
            ground_clr=0.135,
            belt_frac=0.56,
            hood_y=L * 0.21,
            ws_top_y=L * 0.07,
            roof_rear_y=-L * 0.23,
            trunk_y=-L * 0.43,
            nose_z_frac=0.40,
            rear_z_frac=0.60,
            cabin_w_frac=0.80,
            roof_w_frac=0.66,
            spokes=6,
        )
    elif arch == "suv":
        p.update(
            wheel_r=0.375,
            wheel_w=0.255,
            ground_clr=0.20,
            belt_frac=0.59,
            hood_y=L * 0.22,
            ws_top_y=L * 0.09,
            roof_rear_y=-L * 0.34,
            trunk_y=-L * 0.46,
            nose_z_frac=0.47,
            rear_z_frac=0.61,
            cabin_w_frac=0.84,
            roof_w_frac=0.73,
            spokes=5,
        )
    elif arch == "mpv":
        p.update(
            wheel_r=0.365,
            wheel_w=0.245,
            ground_clr=0.165,
            belt_frac=0.53,
            hood_y=L * 0.30,
            ws_top_y=L * 0.17,
            roof_rear_y=-L * 0.40,
            trunk_y=-L * 0.48,
            nose_z_frac=0.48,
            rear_z_frac=0.55,
            cabin_w_frac=0.89,
            roof_w_frac=0.80,
            spokes=7,
        )
    elif arch == "boxy_4x4":
        p.update(
            wheel_r=min(H * 0.23, 0.41),
            wheel_w=0.295,
            ground_clr=0.25,
            belt_frac=0.58,
            hood_y=L * 0.20,
            ws_top_y=L * 0.12,
            roof_rear_y=-L * 0.41,
            trunk_y=-L * 0.47,
            nose_z_frac=0.54,
            rear_z_frac=0.58,
            cabin_w_frac=0.86,
            roof_w_frac=0.80,
            spokes=5,
            offroad=True,
            fender_bulge=0.06,
        )

    p["front_axle_y"] = wb * 0.50 + L * 0.015
    p["rear_axle_y"] = -wb * 0.50 + L * 0.015
    p["hw"] = hw
    return p


def add_grille_and_lights(spec: Dict[str, Any], p: Dict[str, Any], mats: Dict[str, Any]) -> None:
    L, W, H = spec["L"], spec["W"], spec["H"]
    hw = W * 0.5
    y_front = L * 0.495
    y_rear = -L * 0.495
    z_nose = H * p["nose_z_frac"]
    z_rear = H * p["rear_z_frac"]
    g_style = spec.get("grille", "wide_slat")
    h_style = spec.get("head", "sharp")
    t_style = spec.get("tail", "bar_split")

    # Front Grille
    if g_style == "bmw_kidney":
        for sx in (-1.0, 1.0):
            make_box(f"Grille_Kidney_{sx}", W * 0.16, 0.05, H * 0.18, mats["dark"],
                     loc=(sx * W * 0.10, y_front, z_nose * 0.82), bevel=0.015)
            make_box(f"Grille_KidneyRim_{sx}", W * 0.175, 0.03, H * 0.195, mats["chrome"],
                     loc=(sx * W * 0.10, y_front - 0.015, z_nose * 0.82), bevel=0.015)
    elif g_style == "horseshoe":
        make_cylinder("Grille_Horseshoe", W * 0.13, 0.06, mats["dark"],
                      loc=(0.0, y_front, z_nose * 0.72), rot=(math.pi * 0.5, 0.0, 0.0), segs=20)
        make_cylinder("Grille_HorseshoeRim", W * 0.145, 0.04, mats["chrome"],
                      loc=(0.0, y_front - 0.012, z_nose * 0.72), rot=(math.pi * 0.5, 0.0, 0.0), segs=20)
    elif g_style == "seven_slot":
        make_box("Grille_Base", W * 0.56, 0.05, H * 0.18, mats["accent"], loc=(0.0, y_front - 0.01, z_nose * 0.86), bevel=0.01)
        for i in range(-3, 4):
            make_box(f"Grille_Slot_{i}", 0.055, 0.06, H * 0.14, mats["dark"],
                     loc=(i * W * 0.072, y_front + 0.005, z_nose * 0.86), bevel=0.01)
    elif g_style == "five_slot":
        make_box("Grille_Base", W * 0.54, 0.05, H * 0.16, mats["dark"], loc=(0.0, y_front, z_nose * 0.86), bevel=0.01)
        for i in range(-2, 3):
            make_box(f"Grille_Slot_{i}", 0.06, 0.06, H * 0.12, mats["accent"],
                     loc=(i * W * 0.095, y_front + 0.005, z_nose * 0.86), bevel=0.008)
    elif g_style == "alphard_chrome":
        make_box("Grille_Alphard", W * 0.62, 0.07, H * 0.30, mats["dark"], loc=(0.0, y_front, z_nose * 0.72), bevel=0.02)
        for i in range(-4, 5):
            make_box(f"Grille_Slat_{i}", 0.028, 0.08, H * 0.28, mats["chrome"],
                     loc=(i * W * 0.068, y_front + 0.01, z_nose * 0.72), bevel=0.006)
    elif g_style == "panamericana":
        make_box("Grille_AMG", W * 0.48, 0.06, H * 0.16, mats["dark"], loc=(0.0, y_front, z_nose * 0.80), bevel=0.015)
        for i in range(-4, 5):
            make_box(f"Grille_Vert_{i}", 0.018, 0.07, H * 0.14, mats["chrome"],
                     loc=(i * W * 0.052, y_front + 0.006, z_nose * 0.80))
    elif g_style == "ev_smooth":
        make_box("Grille_LowerIntake", W * 0.52, 0.05, H * 0.08, mats["dark"],
                 loc=(0.0, y_front - 0.01, p["ground_clr"] + 0.12), bevel=0.012)
    else:
        make_box("Grille_Main", W * 0.56, 0.06, H * 0.14, mats["dark"],
                 loc=(0.0, y_front - 0.01, z_nose * 0.76), bevel=0.015)
        make_box("Grille_Bar", W * 0.54, 0.065, 0.024, mats["chrome"],
                 loc=(0.0, y_front, z_nose * 0.80), bevel=0.005)

    # Front Splitter / Bumper Lower Lip
    make_box("Front_Splitter", W * 0.92, 0.24, 0.045, mats["accent"],
             loc=(0.0, y_front - 0.08, p["ground_clr"] + 0.025), bevel=0.012)

    # Headlights
    hl_x = hw * 0.72
    hl_z = z_nose * 0.92
    for sx in (-1.0, 1.0):
        tag = "R" if sx > 0 else "L"
        if h_style in ("round", "round_oval"):
            make_cylinder(
                f"Headlight_{tag}",
                radius=min(W * 0.085, 0.12),
                depth=0.06,
                mat=mats["headlight"],
                loc=(sx * hl_x, y_front - 0.03, hl_z),
                rot=(math.pi * 0.5 - (0.28 if h_style == "round_oval" else 0.0), 0.0, sx * 0.14),
                segs=20,
            )
        elif h_style == "twin_round":
            for ox in (-0.075, 0.075):
                make_cylinder(
                    f"Headlight_{tag}_{ox:.2f}",
                    radius=0.055,
                    depth=0.05,
                    mat=mats["headlight"],
                    loc=(sx * (hl_x + ox), y_front - 0.04, hl_z),
                    rot=(math.pi * 0.5, 0.0, sx * 0.12),
                    segs=16,
                )
        elif h_style == "y_drl":
            make_box(f"Headlight_{tag}_A", W * 0.16, 0.07, 0.035, mats["headlight"],
                     loc=(sx * hl_x, y_front - 0.03, hl_z), rot=(0.0, sx * -0.18, sx * -0.22), bevel=0.008)
            make_box(f"Headlight_{tag}_B", W * 0.11, 0.07, 0.032, mats["headlight"],
                     loc=(sx * (hl_x + 0.04), y_front - 0.04, hl_z + 0.045), rot=(0.0, sx * 0.45, sx * -0.20), bevel=0.008)
        else:
            make_box(f"Headlight_{tag}", W * 0.21, 0.10, 0.068, mats["headlight"],
                     loc=(sx * hl_x, y_front - 0.04, hl_z), rot=(0.0, sx * -0.06, sx * -0.18), bevel=0.018)

    # Taillights
    tl_x = hw * 0.70
    tl_z = z_rear * 0.90
    if t_style == "lightbar":
        make_box("Taillight_FullBar", W * 0.84, 0.06, 0.055, mats["taillight"],
                 loc=(0.0, y_rear + 0.02, tl_z), bevel=0.015)
    elif t_style == "quad_round":
        for sx in (-1.0, 1.0):
            for idx, ox in enumerate((-0.095, 0.095)):
                make_cylinder(
                    f"Taillight_{sx}_{idx}",
                    radius=0.068 if idx == 1 else 0.058,
                    depth=0.055,
                    mat=mats["taillight"],
                    loc=(sx * (tl_x * 0.92 + ox), y_rear + 0.02, tl_z),
                    rot=(math.pi * 0.5, 0.0, 0.0),
                    segs=18,
                )
    elif t_style == "l_vertical":
        for sx in (-1.0, 1.0):
            make_box(f"Taillight_{sx}", 0.11, 0.08, H * 0.26, mats["taillight"],
                     loc=(sx * hw * 0.84, y_rear + 0.03, tl_z + 0.08), bevel=0.02)
    else:
        for sx in (-1.0, 1.0):
            make_box(f"Taillight_{sx}", W * 0.24, 0.08, 0.075, mats["taillight"],
                     loc=(sx * tl_x, y_rear + 0.025, tl_z), rot=(0.0, 0.0, sx * 0.12), bevel=0.018)

    # Rear Diffuser & Fins
    diff_z = p["ground_clr"] + 0.07
    make_box("Rear_Diffuser", W * 0.82, 0.18, 0.13, mats["accent"], loc=(0.0, y_rear + 0.08, diff_z), bevel=0.018)
    for fx in (-0.28, -0.14, 0.14, 0.28):
        make_box(f"Diffuser_Fin_{fx:.2f}", 0.018, 0.20, 0.12, mats["dark"],
                 loc=(fx * W, y_rear + 0.06, diff_z - 0.01), bevel=0.004)

    # Exhaust Tips
    ex_style = spec.get("exhaust", "dual_wide")
    ex_z = p["ground_clr"] + 0.08
    ex_y = y_rear + 0.02
    if ex_style == "pagani_quad":
        for ox, oz in ((-0.055, 0.055), (0.055, 0.055), (-0.055, -0.055), (0.055, -0.055)):
            make_cylinder(f"Exhaust_{ox}_{oz}", 0.038, 0.12, mats["chrome"],
                          loc=(ox, ex_y, tl_z - 0.06 + oz), rot=(math.pi * 0.5, 0.0, 0.0), segs=16)
    elif ex_style == "triple_center":
        for ox in (-0.085, 0.0, 0.085):
            make_cylinder(f"Exhaust_{ox}", 0.038, 0.12, mats["chrome"],
                          loc=(ox, ex_y, ex_z + 0.03), rot=(math.pi * 0.5, 0.0, 0.0), segs=16)
    elif ex_style in ("quad_sport", "quad_center"):
        offsets = (-0.16, -0.06, 0.06, 0.16) if ex_style == "quad_center" else (-hw * 0.62, -hw * 0.50, hw * 0.50, hw * 0.62)
        for ox in offsets:
            make_cylinder(f"Exhaust_{ox:.2f}", 0.042, 0.12, mats["chrome"],
                          loc=(ox, ex_y, ex_z), rot=(math.pi * 0.5, 0.0, 0.0), segs=16)
    elif ex_style in ("dual_wide", "dual_center", "dual_high", "dual_hex_high", "dual_oval"):
        x_off = 0.10 if ex_style in ("dual_center", "dual_high", "dual_hex_high") else hw * 0.56
        ez = tl_z - 0.04 if "high" in ex_style else ex_z
        for sx in (-1.0, 1.0):
            make_cylinder(f"Exhaust_{sx}", 0.046, 0.12, mats["chrome"],
                          loc=(sx * x_off, ex_y, ez), rot=(math.pi * 0.5, 0.0, 0.0), segs=16)
    elif ex_style == "center_oval":
        make_box("Exhaust_Center", 0.24, 0.10, 0.085, mats["chrome"], loc=(0.0, ex_y, tl_z - 0.10), bevel=0.03)
    elif ex_style in ("single", "single_big"):
        make_cylinder("Exhaust_Single", 0.055 if ex_style == "single_big" else 0.038, 0.12, mats["chrome"],
                      loc=(hw * 0.56, ex_y, ex_z), rot=(math.pi * 0.5, 0.0, 0.0), segs=16)
    elif ex_style == "side_dual":
        for sx in (-1.0, 1.0):
            for oy in (-0.10, 0.04):
                make_cylinder(f"Exhaust_Side_{sx}_{oy}", 0.038, 0.12, mats["chrome"],
                              loc=(sx * (hw + 0.01), p["rear_axle_y"] + 0.62 + oy, p["ground_clr"] + 0.06),
                              rot=(0.0, math.pi * 0.5, 0.0), segs=14)


def add_rear_wing(spec: Dict[str, Any], p: Dict[str, Any], mats: Dict[str, Any]) -> None:
    wing = spec.get("wing", "none")
    if wing == "none":
        return
    L, W, H = spec["L"], spec["W"], spec["H"]
    y_rear = -L * 0.44
    z_deck = H * p["rear_z_frac"]

    if wing == "swan_neck":
        wing_z = min(H * 0.98, z_deck + 0.34)
        make_box("Wing_MainBlade", W * 0.94, 0.28, 0.036, mats["accent"],
                 loc=(0.0, y_rear - 0.03, wing_z), rot=(0.10, 0.0, 0.0), bevel=0.010)
        for sx in (-1.0, 1.0):
            make_box(f"Wing_Pylon_{sx}", 0.032, 0.14, wing_z - z_deck + 0.04, mats["accent"],
                     loc=(sx * W * 0.22, y_rear + 0.03, (wing_z + z_deck) * 0.5), rot=(-0.22, 0.0, 0.0), bevel=0.006)
            make_box(f"Wing_Endplate_{sx}", 0.025, 0.34, 0.22, mats["paint"],
                     loc=(sx * W * 0.47, y_rear - 0.03, wing_z - 0.02), bevel=0.006)
    elif wing == "gt_high":
        wing_z = z_deck + 0.24
        make_box("Wing_GTBlade", W * 0.88, 0.24, 0.032, mats["accent"],
                 loc=(0.0, y_rear - 0.01, wing_z), rot=(0.08, 0.0, 0.0), bevel=0.008)
        for sx in (-1.0, 1.0):
            make_box(f"Wing_Strut_{sx}", 0.03, 0.11, wing_z - z_deck + 0.03, mats["accent"],
                     loc=(sx * W * 0.28, y_rear, (wing_z + z_deck) * 0.5), bevel=0.005)
            make_box(f"Wing_End_{sx}", 0.022, 0.28, 0.16, mats["accent"],
                     loc=(sx * W * 0.44, y_rear - 0.01, wing_z), bevel=0.005)
    elif wing == "f40":
        wing_z = z_deck + 0.24
        make_box("Wing_F40Top", W * 0.96, 0.25, 0.045, mats["paint"],
                 loc=(0.0, y_rear - 0.01, wing_z), bevel=0.012)
        for sx in (-1.0, 1.0):
            make_box(f"Wing_F40Side_{sx}", 0.055, 0.28, 0.28, mats["paint"],
                     loc=(sx * W * 0.46, y_rear - 0.01, z_deck + 0.11), bevel=0.012)
    elif wing in ("active_wing", "ducktail", "lip"):
        make_box("Wing_Lip", W * 0.78, 0.14 if wing == "active_wing" else 0.10, 0.032, mats["accent"],
                 loc=(0.0, y_rear - 0.02, z_deck + (0.08 if wing == "active_wing" else 0.02)), rot=(0.16, 0.0, 0.0), bevel=0.008)
    elif wing == "roof_lip":
        make_box("Wing_RoofSpoiler", W * 0.74, 0.16, 0.04, mats["paint"],
                 loc=(0.0, p["roof_rear_y"] - 0.06, H * 0.965), rot=(0.10, 0.0, 0.0), bevel=0.010)


def build_standard_car(spec: Dict[str, Any], mats: Dict[str, Any]) -> None:
    L, W, H = spec["L"], spec["W"], spec["H"]
    p = get_arch_profile(spec)
    hw = p["hw"]
    z0 = p["ground_clr"]
    z_belt = H * p["belt_frac"]
    z_nose = H * p["nose_z_frac"]
    z_rear = H * p["rear_z_frac"]
    fa_y = p["front_axle_y"]
    ra_y = p["rear_axle_y"]
    bulge = p["fender_bulge"]

    # 1. Sculpted Multi-Station Lower Body Hull
    body_stations = [
        (-L * 0.50, make_rounded_rect_ring(hw * 0.84, z0 + 0.12, z_rear * 0.86, 0.88, 0.84, 0.60, 0.01)),
        (-L * 0.46, make_rounded_rect_ring(hw * 0.95, z0 + 0.04, z_rear, 0.90, 0.92, 0.65, 0.02)),
        (ra_y,      make_rounded_rect_ring(hw + bulge, z0, z_belt * 1.03, 0.89, 0.95, 0.68, 0.03)),
        (0.0,       make_rounded_rect_ring(hw * 0.97, z0, z_belt, 0.90, 0.94, 0.68, 0.025)),
        (p["hood_y"], make_rounded_rect_ring(hw * 0.98, z0, z_belt * 0.98, 0.89, 0.94, 0.66, 0.03)),
        (fa_y,      make_rounded_rect_ring(hw + bulge * 0.85, z0, z_belt * 0.92, 0.87, 0.94, 0.64, 0.03)),
        (L * 0.44,  make_rounded_rect_ring(hw * 0.92, z0 + 0.03, z_nose, 0.86, 0.90, 0.58, 0.02)),
        (L * 0.50,  make_rounded_rect_ring(hw * 0.78, z0 + 0.09, z_nose * 0.82, 0.82, 0.82, 0.55, 0.01)),
    ]
    loft_cross_sections("Body_LowerHull", body_stations, mats["paint"], cap_ends=True)

    # 2. Sculpted Greenhouse / Cabin (Glass core + Painted Roof Cap & Pillars)
    cw = hw * p["cabin_w_frac"]
    rw = hw * p["roof_w_frac"]
    z_cab_bot = z_belt - 0.05
    z_roof = H - 0.03
    cabin_stations = [
        (p["trunk_y"],      make_rounded_rect_ring(cw * 0.88, z_cab_bot, z_cab_bot + 0.08, 0.86, 0.94, 0.5, 0.01)),
        (p["roof_rear_y"],  make_rounded_rect_ring(cw * 0.96, z_cab_bot, z_roof - 0.02, rw / cw, 0.98, 0.55, 0.03)),
        (p["ws_top_y"],     make_rounded_rect_ring(cw * 0.98, z_cab_bot, z_roof, rw / cw, 0.98, 0.55, 0.035)),
        (p["hood_y"],       make_rounded_rect_ring(cw * 0.92, z_cab_bot, z_cab_bot + 0.08, 0.86, 0.96, 0.5, 0.01)),
    ]
    loft_cross_sections("Cabin_Greenhouse", cabin_stations, mats["glass"], cap_ends=True)

    # Painted Roof Panel (except EV glass roof stays tinted)
    roof_mat = mats["glass"] if spec["arch"] in ("ev_sedan", "ev_coupe") else mats["paint"]
    roof_len = max(0.35, p["ws_top_y"] - p["roof_rear_y"])
    roof_mid_y = 0.5 * (p["ws_top_y"] + p["roof_rear_y"])
    make_box("Roof_Panel", rw * 1.92, roof_len, 0.055, roof_mat,
             loc=(0.0, roof_mid_y, z_roof + 0.005), bevel=0.022)

    # Side Skirts & Dark Wheel-Well Liners
    for sx in (-1.0, 1.0):
        make_box(f"Side_Skirt_{sx}", 0.07, max(0.8, fa_y - ra_y - p["wheel_r"] * 2.1), 0.11, mats["accent"],
                 loc=(sx * (hw - 0.02), 0.5 * (fa_y + ra_y), z0 + 0.055), bevel=0.015)
        # Side mirrors
        make_box(f"Mirror_{sx}", 0.17, 0.11, 0.085, mats["paint"],
                 loc=(sx * (hw + 0.06), p["hood_y"] - 0.12, z_belt + 0.08), rot=(0.0, 0.0, sx * -0.15), bevel=0.025)
        # Fender arch flares for offroad / boxy 4x4
        if p["offroad"]:
            for ay in (fa_y, ra_y):
                make_box(f"FenderFlare_{sx}_{ay:.1f}", 0.13, p["wheel_r"] * 2.25, 0.12, mats["accent"],
                         loc=(sx * (hw + 0.04), ay, p["wheel_r"] * 1.98), bevel=0.025)

    # 3. Grille, Headlights, Taillights, Diffuser, Exhausts, Rear Wing
    add_grille_and_lights(spec, p, mats)
    add_rear_wing(spec, p, mats)

    # 4. Special Equipment (Police Zebra Stripes & Lightbar / Taxi Sign / Off-Road Spare & Roof Rack)
    special = spec.get("special")
    if special == "police":
        # Red Zebra stripes across hood & doors
        make_box("Police_HoodStripe", W * 0.72, L * 0.24, 0.03, mats["stripe"],
                 loc=(0.0, L * 0.30, z_belt * 0.95), rot=(-0.10, 0.0, 0.0), bevel=0.008)
        for sx in (-1.0, 1.0):
            make_box(f"Police_DoorStripe_{sx}", 0.03, L * 0.42, 0.16, mats["stripe"],
                     loc=(sx * (hw + 0.008), 0.0, z_belt * 0.72), bevel=0.005)
        # Roof Police Strobe Lightbar
        make_box("Police_BarBase", W * 0.58, 0.22, 0.035, mats["dark"], loc=(0.0, roof_mid_y + 0.08, H + 0.015), bevel=0.008)
        make_box("Police_BarRed", W * 0.23, 0.20, 0.085, mats["police_red"], loc=(-W * 0.18, roof_mid_y + 0.08, H + 0.06), bevel=0.015)
        make_box("Police_BarBlue", W * 0.23, 0.20, 0.085, mats["police_blue"], loc=(W * 0.18, roof_mid_y + 0.08, H + 0.06), bevel=0.015)
        make_box("Police_BarWhite", W * 0.12, 0.19, 0.080, mats["headlight"], loc=(0.0, roof_mid_y + 0.08, H + 0.06), bevel=0.015)
    elif special == "taxi":
        make_box("Taxi_RoofSign", 0.48, 0.20, 0.14, mats["taxi_sign"], loc=(0.0, roof_mid_y + 0.05, H + 0.065), bevel=0.025)

    if spec.get("spare"):
        make_cylinder("Spare_Tire", radius=p["wheel_r"] * 0.92, depth=p["wheel_w"] * 0.90, mat=mats["tire"],
                      loc=(0.0, -L * 0.50 - p["wheel_w"] * 0.42, z_belt * 0.94), rot=(math.pi * 0.5, 0.0, 0.0), segs=22, bevel=0.03)
        make_cylinder("Spare_Cover", radius=p["wheel_r"] * 0.68, depth=0.05, mat=mats["paint"],
                      loc=(0.0, -L * 0.50 - p["wheel_w"] * 0.86, z_belt * 0.94), rot=(math.pi * 0.5, 0.0, 0.0), segs=20)
    if spec.get("rack"):
        make_box("Roof_Rack", rw * 1.78, roof_len * 0.92, 0.055, mats["accent"], loc=(0.0, roof_mid_y, H + 0.045), bevel=0.012)

    # 5. Four Spinning Wheels + Brakes (Z = wheel_r so tire bottom touches Z = 0.0)
    wr = p["wheel_r"]
    ww = p["wheel_w"]
    tx = hw - ww * 0.42 + (0.03 if p["offroad"] else 0.01)
    build_sculpted_wheel("Wheel_FL", wr, ww, (-tx, fa_y, wr), False, mats, spokes=p["spokes"], offroad=p["offroad"])
    build_sculpted_wheel("Wheel_FR", wr, ww, (tx, fa_y, wr), True, mats, spokes=p["spokes"], offroad=p["offroad"])
    build_sculpted_wheel("Wheel_RL", wr, ww, (-tx, ra_y, wr), False, mats, spokes=p["spokes"], offroad=p["offroad"])
    build_sculpted_wheel("Wheel_RR", wr, ww, (tx, ra_y, wr), True, mats, spokes=p["spokes"], offroad=p["offroad"])


# =============================================================================
# 5. SPECIALIZED BUILDERS (BUS, KEI TRUCK, DELICA 4x4, RAPTOR PICKUP, SCOOTER)
# =============================================================================

def build_pickup_4x4(spec: Dict[str, Any], mats: Dict[str, Any]) -> None:
    L, W, H = spec["L"], spec["W"], spec["H"]
    hw = W * 0.5
    wr, ww = 0.44, 0.32
    z0 = 0.28
    z_belt = H * 0.58
    fa_y = L * 0.31
    ra_y = -L * 0.30

    # Front hood + Crew Cab + Pickup Bed walls
    make_box("Body_Hood", W * 0.94, L * 0.28, z_belt - z0, mats["paint"], loc=(0.0, L * 0.34, (z0 + z_belt) * 0.5), bevel=0.06)
    make_box("Body_CabLower", W * 0.96, L * 0.36, z_belt - z0, mats["paint"], loc=(0.0, L * 0.03, (z0 + z_belt) * 0.5), bevel=0.05)
    make_box("Cab_Glass", W * 0.84, L * 0.33, H - z_belt, mats["glass"], loc=(0.0, L * 0.02, (z_belt + H) * 0.5), bevel=0.06)
    make_box("Cab_Roof", W * 0.80, L * 0.28, 0.07, mats["paint"], loc=(0.0, L * 0.01, H - 0.02), bevel=0.025)

    # Open Cargo Bed (Floor + Left/Right/Tailgate walls + Dark Bedliner)
    bed_y = -L * 0.32
    bed_l = L * 0.35
    make_box("Bed_Floor", W * 0.92, bed_l, 0.26, mats["dark"], loc=(0.0, bed_y, z0 + 0.14), bevel=0.02)
    for sx in (-1.0, 1.0):
        make_box(f"Bed_Side_{sx}", 0.14, bed_l, z_belt - z0, mats["paint"], loc=(sx * (hw - 0.08), bed_y, (z0 + z_belt) * 0.5), bevel=0.03)
        make_box(f"FenderFlare_{sx}_F", 0.16, wr * 2.3, 0.14, mats["accent"], loc=(sx * (hw + 0.03), fa_y, wr * 1.98), bevel=0.03)
        make_box(f"FenderFlare_{sx}_R", 0.16, wr * 2.3, 0.14, mats["accent"], loc=(sx * (hw + 0.03), ra_y, wr * 1.98), bevel=0.03)
        make_box(f"StepBar_{sx}", 0.14, L * 0.34, 0.06, mats["accent"], loc=(sx * (hw + 0.02), L * 0.03, z0 + 0.02), bevel=0.015)
        make_box(f"Mirror_{sx}", 0.20, 0.12, 0.12, mats["accent"], loc=(sx * (hw + 0.07), L * 0.14, z_belt + 0.12), bevel=0.02)
    make_box("Bed_Tailgate", W * 0.92, 0.10, z_belt - z0 - 0.06, mats["paint"], loc=(0.0, -L * 0.49, (z0 + z_belt) * 0.5), bevel=0.025)

    # Sport Roll Bar in Bed
    for sx in (-1.0, 1.0):
        make_cylinder(f"RollBar_Post_{sx}", 0.038, H - z_belt + 0.05, mats["accent"],
                      loc=(sx * (hw - 0.16), -L * 0.17, (z_belt + H) * 0.5), segs=14)
    make_cylinder("RollBar_Top", 0.038, W * 0.80, mats["accent"],
                  loc=(0.0, -L * 0.17, H - 0.04), rot=(0.0, math.pi * 0.5, 0.0), segs=14)

    # Raptor Grille, Skid Plate, Headlights & Taillights
    make_box("Grille_Raptor", W * 0.70, 0.08, 0.32, mats["dark"], loc=(0.0, L * 0.49, z_belt * 0.80), bevel=0.02)
    make_box("Skid_Plate", W * 0.62, 0.24, 0.14, mats["chrome"], loc=(0.0, L * 0.46, z0 + 0.06), rot=(0.35, 0.0, 0.0), bevel=0.02)
    for sx in (-1.0, 1.0):
        make_box(f"Headlight_{sx}", 0.24, 0.08, 0.24, mats["headlight"], loc=(sx * hw * 0.78, L * 0.49, z_belt * 0.82), bevel=0.02)
        make_box(f"Taillight_{sx}", 0.13, 0.08, 0.34, mats["taillight"], loc=(sx * hw * 0.86, -L * 0.495, z_belt * 0.78), bevel=0.02)
        make_cylinder(f"Exhaust_{sx}", 0.052, 0.14, mats["chrome"], loc=(sx * hw * 0.56, -L * 0.49, z0 + 0.08), rot=(math.pi * 0.5, 0.0, 0.0), segs=14)

    tx = hw - ww * 0.36
    build_sculpted_wheel("Wheel_FL", wr, ww, (-tx, fa_y, wr), False, mats, spokes=6, offroad=True)
    build_sculpted_wheel("Wheel_FR", wr, ww, (tx, fa_y, wr), True, mats, spokes=6, offroad=True)
    build_sculpted_wheel("Wheel_RL", wr, ww, (-tx, ra_y, wr), False, mats, spokes=6, offroad=True)
    build_sculpted_wheel("Wheel_RR", wr, ww, (tx, ra_y, wr), True, mats, spokes=6, offroad=True)


def build_kei_truck(spec: Dict[str, Any], mats: Dict[str, Any]) -> None:
    """中華菱利 Veryca 藍色小發財車"""
    L, W, H = spec["L"], spec["W"], spec["H"]
    hw = W * 0.5
    wr, ww = 0.29, 0.19
    z0 = 0.22
    fa_y = L * 0.32
    ra_y = -L * 0.29

    # Forward Cab
    cab_y = L * 0.27
    cab_l = L * 0.42
    make_box("Cab_Lower", W * 0.94, cab_l, 0.82, mats["paint"], loc=(0.0, cab_y, z0 + 0.42), bevel=0.05)
    make_box("Cab_UpperGlass", W * 0.88, cab_l * 0.88, H - (z0 + 0.84), mats["glass"],
             loc=(0.0, cab_y - 0.04, z0 + 0.82 + (H - z0 - 0.84) * 0.5), bevel=0.05)
    make_box("Cab_Roof", W * 0.86, cab_l * 0.84, 0.06, mats["paint"], loc=(0.0, cab_y - 0.05, H - 0.02), bevel=0.02)

    # Rear Drop-Side Cargo Flatbed
    bed_y = -L * 0.22
    bed_l = L * 0.54
    bed_z = z0 + 0.44
    make_box("Flatbed_Deck", W * 0.98, bed_l, 0.10, mats["dark"], loc=(0.0, bed_y, bed_z), bevel=0.015)
    make_box("Flatbed_Headboard", W * 0.96, 0.06, 0.62, mats["paint"], loc=(0.0, bed_y + bed_l * 0.48, bed_z + 0.34), bevel=0.015)
    for sx in (-1.0, 1.0):
        make_box(f"Flatbed_Side_{sx}", 0.055, bed_l, 0.36, mats["paint"], loc=(sx * (hw - 0.03), bed_y, bed_z + 0.22), bevel=0.012)
        make_box(f"Mirror_{sx}", 0.14, 0.08, 0.16, mats["accent"], loc=(sx * (hw + 0.06), L * 0.44, z0 + 0.96), bevel=0.015)
    make_box("Flatbed_Tailgate", W * 0.96, 0.055, 0.36, mats["paint"], loc=(0.0, -L * 0.49, bed_z + 0.22), bevel=0.012)

    # Bumpers & Lights
    make_box("Bumper_Front", W * 0.96, 0.14, 0.22, mats["accent"], loc=(0.0, L * 0.48, z0 + 0.14), bevel=0.025)
    for sx in (-1.0, 1.0):
        make_box(f"Headlight_{sx}", 0.22, 0.06, 0.14, mats["headlight"], loc=(sx * hw * 0.72, L * 0.485, z0 + 0.46), bevel=0.015)
        make_box(f"Taillight_{sx}", 0.20, 0.06, 0.10, mats["taillight"], loc=(sx * hw * 0.72, -L * 0.495, bed_z - 0.08), bevel=0.012)

    tx = hw - ww * 0.45
    build_sculpted_wheel("Wheel_FL", wr, ww, (-tx, fa_y, wr), False, mats, spokes=4)
    build_sculpted_wheel("Wheel_FR", wr, ww, (tx, fa_y, wr), True, mats, spokes=4)
    build_sculpted_wheel("Wheel_RL", wr, ww, (-tx, ra_y, wr), False, mats, spokes=4)
    build_sculpted_wheel("Wheel_RR", wr, ww, (tx, ra_y, wr), True, mats, spokes=4)


def build_van_4x4(spec: Dict[str, Any], mats: Dict[str, Any]) -> None:
    """中華得利卡 Delica 4x4 登山露營車"""
    L, W, H = spec["L"], spec["W"], spec["H"]
    hw = W * 0.5
    wr, ww = 0.38, 0.26
    z0 = 0.28
    z_belt = H * 0.54
    fa_y = L * 0.30
    ra_y = -L * 0.30

    # Boxy Lifted 4x4 Van Hull
    make_box("Van_Lower", W * 0.96, L * 0.96, z_belt - z0, mats["paint"], loc=(0.0, 0.0, (z0 + z_belt) * 0.5), bevel=0.07)
    make_box("Van_Greenhouse", W * 0.90, L * 0.90, H - z_belt - 0.06, mats["glass"], loc=(0.0, -0.04, (z_belt + H - 0.06) * 0.5), bevel=0.06)
    make_box("Van_Roof", W * 0.88, L * 0.88, 0.08, mats["paint"], loc=(0.0, -0.04, H - 0.04), bevel=0.025)

    # Expedition Roof Rack, Side Awning, Front Bullbar, Rear Ladder
    make_box("Roof_Rack", W * 0.82, L * 0.74, 0.08, mats["accent"], loc=(0.0, -0.08, H + 0.05), bevel=0.015)
    make_box("Side_Awning", 0.14, L * 0.62, 0.14, mats["accent"], loc=(hw * 0.94, -0.10, H + 0.02), bevel=0.02)
    make_box("Front_Bullbar", W * 0.78, 0.14, 0.36, mats["accent"], loc=(0.0, L * 0.50, z0 + 0.28), bevel=0.025)
    make_box("Rear_Ladder", 0.36, 0.08, H * 0.68, mats["accent"], loc=(hw * 0.46, -L * 0.50, z0 + H * 0.38), bevel=0.01)

    for sx in (-1.0, 1.0):
        make_box(f"Headlight_{sx}", 0.24, 0.06, 0.16, mats["headlight"], loc=(sx * hw * 0.72, L * 0.485, z_belt * 0.78), bevel=0.018)
        make_box(f"Taillight_{sx}", 0.16, 0.06, 0.28, mats["taillight"], loc=(sx * hw * 0.82, -L * 0.485, z_belt * 0.80), bevel=0.018)
        make_box(f"Mirror_{sx}", 0.16, 0.09, 0.18, mats["accent"], loc=(sx * (hw + 0.06), L * 0.40, z_belt + 0.16), bevel=0.015)

    tx = hw - ww * 0.38
    build_sculpted_wheel("Wheel_FL", wr, ww, (-tx, fa_y, wr), False, mats, spokes=5, offroad=True)
    build_sculpted_wheel("Wheel_FR", wr, ww, (tx, fa_y, wr), True, mats, spokes=5, offroad=True)
    build_sculpted_wheel("Wheel_RL", wr, ww, (-tx, ra_y, wr), False, mats, spokes=5, offroad=True)
    build_sculpted_wheel("Wheel_RR", wr, ww, (tx, ra_y, wr), True, mats, spokes=5, offroad=True)


def build_taipei_bus(spec: Dict[str, Any], mats: Dict[str, Any]) -> None:
    """台北低底盤公車 (11.4m)"""
    L, W, H = spec["L"], spec["W"], spec["H"]
    hw = W * 0.5
    wr, ww = 0.50, 0.30
    z0 = 0.26
    z_belt = 1.28
    fa_y = L * 0.28
    ra_y = -L * 0.24

    # Main Lower Body + Green Taipei Livery Stripe + Panoramic Windows + Roof
    make_box("Bus_LowerBody", W, L, z_belt - z0, mats["paint"], loc=(0.0, 0.0, (z0 + z_belt) * 0.5), bevel=0.08)
    make_box("Bus_GreenStripe", W + 0.02, L * 0.98, 0.26, mats["stripe"], loc=(0.0, 0.0, z0 + 0.34), bevel=0.02)
    make_box("Bus_WindowBand", W * 0.98, L * 0.98, H - z_belt - 0.36, mats["glass"],
             loc=(0.0, 0.0, z_belt + (H - z_belt - 0.36) * 0.5), bevel=0.05)
    make_box("Bus_Roof", W * 0.98, L * 0.99, 0.34, mats["paint"], loc=(0.0, 0.0, H - 0.18), bevel=0.08)

    # Rooftop AC Pod & LED Route Display
    make_box("Bus_ACPod", W * 0.68, L * 0.38, 0.28, mats["paint"], loc=(0.0, -L * 0.04, H + 0.11), bevel=0.06)
    make_box("Bus_FrontLED", W * 0.66, 0.06, 0.24, mats["bus_led"], loc=(0.0, L * 0.50, H - 0.42), bevel=0.015)

    # Lights & Mirrors
    for sx in (-1.0, 1.0):
        make_box(f"Headlight_{sx}", 0.32, 0.08, 0.18, mats["headlight"], loc=(sx * hw * 0.74, L * 0.50, z0 + 0.44), bevel=0.02)
        make_box(f"Taillight_{sx}", 0.22, 0.08, 0.46, mats["taillight"], loc=(sx * hw * 0.80, -L * 0.50, z0 + 0.64), bevel=0.02)
        make_box(f"Mirror_{sx}", 0.16, 0.12, 0.34, mats["accent"], loc=(sx * (hw + 0.14), L * 0.48, z_belt + 0.62), bevel=0.02)

    tx = hw - ww * 0.55
    build_sculpted_wheel("Wheel_FL", wr, ww, (-tx, fa_y, wr), False, mats, spokes=6)
    build_sculpted_wheel("Wheel_FR", wr, ww, (tx, fa_y, wr), True, mats, spokes=6)
    build_sculpted_wheel("Wheel_RL", wr, ww, (-tx, ra_y, wr), False, mats, spokes=6)
    build_sculpted_wheel("Wheel_RR", wr, ww, (tx, ra_y, wr), True, mats, spokes=6)


def build_scooter(spec: Dict[str, Any], mats: Dict[str, Any]) -> None:
    """台灣街頭機車 / Gogoro 電動車"""
    L, W, H = spec["L"], spec["W"], spec["H"]
    wr, ww = 0.25, 0.11
    fy = L * 0.34
    ry = -L * 0.34

    # Sculpted Front Apron / Leg Shield
    make_box("Scooter_FrontApron", W * 0.64, 0.32, 0.68, mats["paint"],
             loc=(0.0, L * 0.26, 0.62), rot=(-0.22, 0.0, 0.0), bevel=0.08)
    # Footboard & Underbody
    make_box("Scooter_Floor", W * 0.58, 0.58, 0.14, mats["accent"], loc=(0.0, 0.02, 0.26), bevel=0.03)
    # Rear Rounded Side Body (Gogoro signature capsule silhouette)
    make_box("Scooter_RearBody", W * 0.68, 0.84, 0.42, mats["paint"], loc=(0.0, -L * 0.22, 0.54), bevel=0.14)
    # Contoured Saddle Seat
    make_box("Scooter_Seat", W * 0.52, 0.72, 0.14, mats["dark"], loc=(0.0, -L * 0.18, 0.80), bevel=0.05)
    # Handlebar, Steering Column, Digital Dash & Twin Mirrors
    make_cylinder("Scooter_Fork", 0.036, 0.68, mats["chrome"], loc=(0.0, fy - 0.04, 0.56), rot=(-0.26, 0.0, 0.0), segs=12)
    make_cylinder("Scooter_Handlebar", 0.022, W * 0.98, mats["accent"], loc=(0.0, L * 0.22, 0.98), rot=(0.0, math.pi * 0.5, 0.0), segs=12)
    make_box("Scooter_Dash", 0.22, 0.12, 0.07, mats["glass"], loc=(0.0, L * 0.25, 1.02), rot=(-0.35, 0.0, 0.0), bevel=0.02)
    for sx in (-1.0, 1.0):
        make_cylinder(f"Mirror_Stem_{sx}", 0.008, 0.14, mats["accent"], loc=(sx * W * 0.34, L * 0.23, 1.05), segs=8)
        make_cylinder(f"Mirror_Head_{sx}", 0.055, 0.022, mats["chrome"], loc=(sx * W * 0.38, L * 0.23, 1.12), rot=(math.pi * 0.5, 0.0, 0.0), segs=14)
    # Iconic Round Halo LED Headlight & Capsule Taillight
    make_cylinder("Headlight_Halo", 0.088, 0.05, mats["headlight"], loc=(0.0, L * 0.41, 0.74), rot=(math.pi * 0.5, 0.0, 0.0), segs=20)
    make_box("Taillight_Capsule", 0.20, 0.05, 0.075, mats["taillight"], loc=(0.0, -L * 0.45, 0.64), bevel=0.028)

    build_sculpted_wheel("Wheel_F", wr, ww, (0.0, fy, wr), True, mats, spokes=5)
    build_sculpted_wheel("Wheel_R", wr, ww, (0.0, ry, wr), True, mats, spokes=5)


# =============================================================================
# 6. BUILD & EXPORT DRIVER
# =============================================================================

def build_and_export_vehicle(spec: Dict[str, Any], out_dir: Path) -> Path:
    clear_scene()
    mats = create_vehicle_materials(spec)
    arch = spec["arch"]

    if arch == "bus":
        build_taipei_bus(spec, mats)
    elif arch == "kei_truck":
        build_kei_truck(spec, mats)
    elif arch == "van_4x4":
        build_van_4x4(spec, mats)
    elif arch == "pickup_4x4":
        build_pickup_4x4(spec, mats)
    elif arch == "scooter":
        build_scooter(spec, mats)
    else:
        build_standard_car(spec, mats)

    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{spec['id']}.glb"

    export_kwargs: Dict[str, Any] = dict(
        filepath=str(out_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    # Only pass parameters supported by the installed Blender glTF exporter
    op_props = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    filtered_kwargs = {k: v for k, v in export_kwargs.items() if k in op_props}
    bpy.ops.export_scene.gltf(**filtered_kwargs)
    return out_path


def resolve_targets(selector: str) -> List[Dict[str, Any]]:
    raw = selector.strip()
    if not raw or raw.upper() == "ALL":
        return list(VEHICLE_CATALOG)
    chosen: List[Dict[str, Any]] = []
    for tok in raw.split(","):
        vid = tok.strip().lower()
        if not vid:
            continue
        if vid not in VEHICLE_BY_ID:
            raise ValueError(f"Unknown SKYBOUND_VEHICLES id: {vid}")
        chosen.append(VEHICLE_BY_ID[vid])
    return chosen


def main() -> int:
    if not HAS_BPY:
        print(f"Run inside Blender! Catalog contains {len(VEHICLE_CATALOG)} vehicles.", file=sys.stderr)
        return 1

    selector = os.environ.get("SKYBOUND_VEHICLES", "ALL")
    targets = resolve_targets(selector)
    script_dir = Path(__file__).resolve().parent
    default_out = script_dir.parent / "dist" / "models" / "vehicles"
    out_dir = Path(os.environ.get("SKYBOUND_VEHICLES_OUT_DIR", str(default_out))).resolve()

    print("=" * 72)
    print(f"SKYBOUND GLOBAL 44-Vehicle Blender Pipeline | Blender {bpy.app.version_string}")
    print(f"Exporting {len(targets)} / {len(VEHICLE_CATALOG)} vehicles -> {out_dir}")
    print("=" * 72)

    for idx, spec in enumerate(targets, 1):
        out_path = build_and_export_vehicle(spec, out_dir)
        size_kb = out_path.stat().st_size / 1024.0
        print(f"[{idx:02d}/{len(targets):02d}] {spec['id']:18s} -> {out_path.name:24s} ({size_kb:6.1f} KB)")

    print("=" * 72)
    print(f"SUCCESS: Exported {len(targets)} vehicle GLB models.")
    print("=" * 72)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
