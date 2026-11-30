#!/usr/bin/env python3
"""
Skybound Global v8.0 — Local CPU Multimodal Trainer (6-DOF + TreeGuard + PBR Render)
Resumes seamlessly from Google Colab T4 GPU checkpoints (`skybound_v8_render_treeguard_best.pt`).
"""
import os
import sys
import time
import shutil
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

# Limit CPU threads to keep system responsive (4C/8T laptop)
torch.set_num_threads(2)
torch.set_num_interop_threads(1)

STATE_DIM = 24
ACTION_DIM = 4
WORLD_TARGET_DIM = 14

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODELS_DIR, exist_ok=True)

BEST_CKPT = os.path.join(MODELS_DIR, "skybound_v8_render_treeguard_best.pt")
LATEST_CKPT = os.path.join(MODELS_DIR, "skybound_v8_render_treeguard_latest.pt")

CFG = {
    "num_envs": 16,
    "img_h": 128,
    "img_w": 128,
    "ring_capacity": 4096,
    "batch_size": 64,
    "updates_per_step": 1,
    "lr": 3e-4,
    "total_steps": 100000,
    "ckpt_every": 50,
    "log_every": 10,
}


def sample_height_only(x: np.ndarray, z: np.ndarray) -> np.ndarray:
    hill = 180.0 * np.sin(x * 0.00045) * np.cos(z * 0.00045) + 65.0 * np.cos(x * 0.0013 + 0.7) * np.sin(z * 0.0011)
    return np.maximum(hill + 45.0, 0.0)


def sample_skybound_world(x: np.ndarray, z: np.ndarray):
    terrain_h = sample_height_only(x, z)
    hx = sample_height_only(x + 12.0, z)
    hz = sample_height_only(x, z + 12.0)
    slope = (np.abs(hx - terrain_h) + np.abs(hz - terrain_h)) / 12.0

    river_band = np.abs(np.sin(x * 0.00035 + np.sin(z * 0.00025) * 0.8))
    is_water = (terrain_h <= 1.2) | ((terrain_h < 24.0) & (river_band < 0.035))

    road_wave_x = np.abs(x - 420.0 * np.sin(z * 0.0004)) % 1800.0
    road_wave_z = np.abs(z - 360.0 * np.cos(x * 0.00035)) % 1800.0
    on_highway = (~is_water) & ((road_wave_x < 26.0) | (road_wave_z < 24.0))

    gx = np.floor(x * 0.012).astype(np.int64)
    gz = np.floor(z * 0.012).astype(np.int64)
    h_val = ((gx * 73856093) ^ (gz * 19349663)) & 255
    h_norm = h_val.astype(np.float32) / 255.0

    is_urban = (~is_water) & (~on_highway) & (terrain_h < 65.0) & (slope < 0.25) & (h_norm > 0.62)
    building_h = np.where(is_urban, 12.0 + (h_norm - 0.62) * 260.0, 0.0).astype(np.float32)

    can_grow_tree = (~is_water) & (~on_highway) & (~is_urban) & (slope < 0.85) & (terrain_h > 2.5)
    tree_allowed = can_grow_tree.astype(np.float32)
    tree_noise = np.clip(np.sin(x * 0.018) * np.cos(z * 0.018) * 0.5 + 0.5, 0.0, 1.0)
    tree_density = np.where(can_grow_tree, np.clip(0.25 + 0.75 * tree_noise, 0.0, 1.0), 0.0).astype(np.float32)

    r = np.full_like(terrain_h, 106.0, dtype=np.float32)
    g = np.full_like(terrain_h, 100.0, dtype=np.float32)
    b = np.full_like(terrain_h, 90.0, dtype=np.float32)
    rough = np.full_like(terrain_h, 0.95, dtype=np.float32)

    forest_mask = (~is_water) & (~on_highway) & (~is_urban) & (terrain_h < 220.0)
    r[forest_mask] = 52.0
    g[forest_mask] = 76.0 + tree_density[forest_mask] * 24.0
    b[forest_mask] = 48.0
    rough[forest_mask] = 0.92

    r[is_urban] = 132.0
    g[is_urban] = 136.0
    b[is_urban] = 142.0
    rough[is_urban] = 0.78

    r[on_highway] = 48.0
    g[on_highway] = 52.0
    b[on_highway] = 58.0
    rough[on_highway] = 0.55

    r[is_water] = 24.0
    g[is_water] = 58.0
    b[is_water] = 86.0
    rough[is_water] = 0.08

    return {
        "terrain_h": terrain_h.astype(np.float32),
        "building_h": building_h,
        "r": r,
        "g": g,
        "b": b,
        "tree_allowed": tree_allowed,
        "tree_density": tree_density,
        "is_road": on_highway.astype(np.float32),
        "is_water": is_water.astype(np.float32),
        "roughness": rough,
        "slope": np.clip(slope, 0.0, 3.0).astype(np.float32),
    }


class FlightEnv6DOFVec:
    """Vectorized NumPy 6-DOF Flight Simulator + FPV Renderer matching Rust skybound_sim_rs."""

    def __init__(self, num_envs: int, img_h: int = 128, img_w: int = 128, dt: float = 0.05, seed: int = 42):
        self.n = num_envs
        self.img_h = img_h
        self.img_w = img_w
        self.dt = dt
        self.rng = np.random.default_rng(seed)

        self.pos = np.zeros((num_envs, 3), dtype=np.float32)
        self.vel_body = np.zeros((num_envs, 3), dtype=np.float32)
        self.euler = np.zeros((num_envs, 3), dtype=np.float32)
        self.omega = np.zeros((num_envs, 3), dtype=np.float32)
        self.wind_world = np.zeros((num_envs, 3), dtype=np.float32)

        self.alpha = np.zeros(num_envs, dtype=np.float32)
        self.beta = np.zeros(num_envs, dtype=np.float32)
        self.airspeed = np.full(num_envs, 68.0, dtype=np.float32)
        self.agl = np.full(num_envs, 350.0, dtype=np.float32)
        self.gear_comp = np.zeros(num_envs, dtype=np.float32)
        self.stalled = np.zeros(num_envs, dtype=np.float32)
        self.throttle = np.full(num_envs, 0.65, dtype=np.float32)
        self.step_count = np.zeros(num_envs, dtype=np.int32)

        # Precompute pixel normalized grids for fast vectorized rendering
        y_idx = np.arange(img_h, dtype=np.float32)
        x_idx = np.arange(img_w, dtype=np.float32)
        ny = 1.0 - 2.0 * (y_idx + 0.5) / img_h
        nx = 2.0 * (x_idx + 0.5) / img_w - 1.0
        self.grid_ny, self.grid_nx = np.meshgrid(ny, nx, indexing="ij")  # (H, W)

        self.reset(np.ones(num_envs, dtype=bool))

    def reset(self, mask: np.ndarray):
        k = int(mask.sum())
        if k == 0:
            return
        self.pos[mask, 0] = self.rng.uniform(-8000.0, 8000.0, k)
        self.pos[mask, 1] = self.rng.uniform(220.0, 950.0, k)
        self.pos[mask, 2] = self.rng.uniform(-8000.0, 8000.0, k)
        ws = sample_skybound_world(self.pos[mask, 0], self.pos[mask, 2])
        self.pos[mask, 1] = np.maximum(self.pos[mask, 1], ws["terrain_h"] + ws["building_h"] + 120.0)

        self.vel_body[mask, 0] = self.rng.uniform(55.0, 95.0, k)
        self.vel_body[mask, 1] = 0.0
        self.vel_body[mask, 2] = 0.0

        self.euler[mask, 0] = self.rng.uniform(-0.18, 0.18, k)
        self.euler[mask, 1] = self.rng.uniform(-0.08, 0.12, k)
        self.euler[mask, 2] = self.rng.uniform(-np.pi, np.pi, k)

        self.omega[mask] = 0.0
        self.throttle[mask] = 0.65
        self.gear_comp[mask] = 0.0
        self.stalled[mask] = 0.0
        self.step_count[mask] = 0
        self.wind_world[mask, 0] = self.rng.uniform(-8.0, 8.0, k)
        self.wind_world[mask, 1] = self.rng.uniform(-1.5, 1.5, k)
        self.wind_world[mask, 2] = self.rng.uniform(-8.0, 8.0, k)
        self.agl[mask] = self.pos[mask, 1] - (ws["terrain_h"] + ws["building_h"])

    def step_batch(self, actions: np.ndarray):
        aileron = np.clip(actions[:, 0], -1.0, 1.0)
        elevator = np.clip(actions[:, 1], -1.0, 1.0)
        rudder = np.clip(actions[:, 2], -1.0, 1.0)
        target_thr = np.clip(actions[:, 3], 0.0, 1.0)

        self.throttle += (target_thr - self.throttle) * min(self.dt * 3.0, 1.0)

        MASS = 1650.0
        WING_AREA = 16.2
        WING_SPAN = 11.0
        CHORD = 1.48
        MAX_THRUST = 12500.0
        G = 9.80665
        IXX, IYY, IZZ = 1285.0, 1824.0, 2666.0
        ALPHA_STALL = 0.28
        GEAR_LEN = 1.8

        gust_scale = np.where(self.agl < 80.0, 1.4, 0.8)
        self.wind_world[:, 0] = np.clip(self.wind_world[:, 0] + self.rng.uniform(-0.6, 0.6, self.n) * gust_scale, -18.0, 18.0)
        self.wind_world[:, 1] = np.clip(self.wind_world[:, 1] + self.rng.uniform(-0.25, 0.25, self.n) * gust_scale, -4.0, 4.0)
        self.wind_world[:, 2] = np.clip(self.wind_world[:, 2] + self.rng.uniform(-0.6, 0.6, self.n) * gust_scale, -18.0, 18.0)

        substeps = 4
        sub_dt = self.dt / substeps
        crashed = np.zeros(self.n, dtype=bool)

        for _ in range(substeps):
            phi, theta, psi = self.euler[:, 0], self.euler[:, 1], self.euler[:, 2]
            s_phi, c_phi = np.sin(phi), np.cos(phi)
            s_th, c_th = np.sin(theta), np.cos(theta)
            s_psi, c_psi = np.sin(psi), np.cos(psi)

            rel_u = self.vel_body[:, 0] - (self.wind_world[:, 0] * c_psi + self.wind_world[:, 2] * s_psi) * 0.5
            rel_v = self.vel_body[:, 1] - (-self.wind_world[:, 0] * s_psi + self.wind_world[:, 2] * c_psi) * 0.5
            rel_w = self.vel_body[:, 2] + self.wind_world[:, 1] * 0.5

            v_sq = np.maximum(rel_u * rel_u + rel_v * rel_v + rel_w * rel_w, 1.0)
            airspeed = np.sqrt(v_sq)
            alpha = np.arctan2(rel_w, np.maximum(rel_u, 1.0))
            beta = np.arcsin(np.clip(rel_v / airspeed, -1.0, 1.0))

            self.airspeed = airspeed
            self.alpha = alpha
            self.beta = beta

            rho = 1.225 * np.exp(-np.maximum(self.pos[:, 1], 0.0) / 8500.0)
            q_bar = 0.5 * rho * v_sq

            ws = sample_skybound_world(self.pos[:, 0], self.pos[:, 2])
            building_h = ws["building_h"]
            agl = self.pos[:, 1] - (ws["terrain_h"] + building_h)
            self.agl = agl

            ge_ratio = np.clip(agl / WING_SPAN, 0.05, 1.0)
            ge_drag = np.where(agl < WING_SPAN, (16.0 * ge_ratio**2) / (1.0 + 16.0 * ge_ratio**2), 1.0)
            ge_lift = np.where(agl < WING_SPAN, 1.0 + 0.14 * (1.0 - ge_ratio), 1.0)

            cl_linear = 0.28 + 4.8 * alpha
            in_stall = np.abs(alpha) > ALPHA_STALL
            self.stalled = np.where(in_stall, np.clip((np.abs(alpha) - ALPHA_STALL) / 0.25, 0.0, 1.0), 0.0)
            post_stall = np.sin(2.0 * alpha) * 1.05
            cl = np.where(in_stall, cl_linear * (1.0 - self.stalled) + post_stall * self.stalled, cl_linear) * ge_lift

            cd = 0.028 + 0.055 * cl * cl * ge_drag + 0.45 * self.stalled
            cy = -0.65 * beta + 0.18 * rudder

            s_a, c_a = np.sin(alpha), np.cos(alpha)
            lift = q_bar * WING_AREA * cl
            drag = q_bar * WING_AREA * cd
            side_f = q_bar * WING_AREA * cy

            fx = self.throttle * MAX_THRUST + lift * s_a - drag * c_a - MASS * G * s_th
            fy = side_f + MASS * G * c_th * s_phi
            fz = -lift * c_a - drag * s_a + MASS * G * c_th * c_phi

            gear_hit = agl < GEAR_LEN
            if np.any(gear_hit):
                comp = np.maximum(GEAR_LEN - agl, 0.0)
                self.gear_comp = np.where(gear_hit, np.minimum(comp / GEAR_LEN, 1.5), 0.0)
                v_vert = -self.vel_body[:, 0] * s_th + self.vel_body[:, 2] * c_th
                norm_f = np.maximum(45000.0 * comp + 9500.0 * np.maximum(v_vert, 0.0), 0.0)
                fz = np.where(gear_hit, fz - norm_f, fz)
                fx = np.where(gear_hit, fx - norm_f * 0.04 * np.sign(self.vel_body[:, 0]), fx)
                crashed |= gear_hit & ((agl < -0.5) | (v_vert > 8.5) | ((building_h > 1.0) & (agl < 1.0)))
            else:
                self.gear_comp[:] = 0.0

            stall_buf = np.where(self.stalled > 0.0, self.rng.uniform(-1.0, 1.0, self.n) * 1800.0 * self.stalled, 0.0)
            mx = q_bar * WING_AREA * WING_SPAN * (0.14 * aileron - 0.42 * self.omega[:, 0] * WING_SPAN / (2.0 * airspeed)) + stall_buf
            my = q_bar * WING_AREA * CHORD * (0.35 * elevator - 0.85 * alpha - 1.2 * self.omega[:, 1] * CHORD / (2.0 * airspeed))
            mz = q_bar * WING_AREA * WING_SPAN * (0.10 * rudder + 0.12 * beta - 0.35 * self.omega[:, 2] * WING_SPAN / (2.0 * airspeed))

            self.vel_body[:, 0] = np.clip(self.vel_body[:, 0] + (fx / MASS) * sub_dt, 5.0, 260.0)
            self.vel_body[:, 1] = np.clip(self.vel_body[:, 1] + (fy / MASS) * sub_dt, -80.0, 80.0)
            self.vel_body[:, 2] = np.clip(self.vel_body[:, 2] + (fz / MASS) * sub_dt, -80.0, 80.0)

            self.omega[:, 0] = np.clip(self.omega[:, 0] + (mx / IXX) * sub_dt, -3.5, 3.5)
            self.omega[:, 1] = np.clip(self.omega[:, 1] + (my / IYY) * sub_dt, -2.5, 2.5)
            self.omega[:, 2] = np.clip(self.omega[:, 2] + (mz / IZZ) * sub_dt, -2.0, 2.0)

            self.euler[:, 0] = (self.euler[:, 0] + self.omega[:, 0] * sub_dt + np.pi) % (2.0 * np.pi) - np.pi
            self.euler[:, 1] = np.clip(self.euler[:, 1] + self.omega[:, 1] * sub_dt, -1.35, 1.35)
            self.euler[:, 2] = (self.euler[:, 2] + self.omega[:, 2] * sub_dt + np.pi) % (2.0 * np.pi) - np.pi

            vx_w = self.vel_body[:, 0] * c_th * c_psi
            vy_w = self.vel_body[:, 0] * s_th - self.vel_body[:, 2] * c_th
            vz_w = self.vel_body[:, 0] * c_th * s_psi

            self.pos[:, 0] += vx_w * sub_dt
            self.pos[:, 1] = np.clip(self.pos[:, 1] + vy_w * sub_dt, 0.0, 12000.0)
            self.pos[:, 2] += vz_w * sub_dt

        self.step_count += 1
        done = crashed | (self.step_count >= 1024)

        speed_r = 1.0 - np.minimum(np.abs(self.airspeed - 75.0) / 60.0, 1.0)
        level_r = 1.0 - np.minimum(np.abs(self.euler[:, 0]) + np.abs(self.euler[:, 1]), 1.0)
        reward = np.where(crashed, -10.0, 0.5 * speed_r + 0.5 * level_r - 2.0 * self.stalled).astype(np.float32)

        self.reset(done)

        states = self._get_states()
        world_t = self._get_world_targets()
        frames = self._render_fpv()
        meta = np.stack([reward, done.astype(np.float32)], axis=1)
        return frames, states, world_t, meta

    def _get_states(self) -> np.ndarray:
        out = np.zeros((self.n, STATE_DIM), dtype=np.float32)
        out[:, 0] = self.pos[:, 0] * 0.0001
        out[:, 1] = self.pos[:, 1] * 0.001
        out[:, 2] = self.pos[:, 2] * 0.0001
        out[:, 3:6] = self.vel_body * 0.01
        out[:, 6], out[:, 7] = np.sin(self.euler[:, 0]), np.cos(self.euler[:, 0])
        out[:, 8], out[:, 9] = np.sin(self.euler[:, 1]), np.cos(self.euler[:, 1])
        out[:, 10], out[:, 11] = np.sin(self.euler[:, 2]), np.cos(self.euler[:, 2])
        out[:, 12:15] = self.omega
        out[:, 15] = self.alpha
        out[:, 16] = self.beta
        out[:, 17] = self.airspeed * 0.01
        out[:, 18] = np.clip(self.agl * 0.001, -0.1, 5.0)
        out[:, 19] = self.gear_comp
        out[:, 20] = self.stalled
        out[:, 21] = self.wind_world[:, 0] * 0.05
        out[:, 22] = self.wind_world[:, 2] * 0.05
        out[:, 23] = self.throttle
        return out

    def _get_world_targets(self) -> np.ndarray:
        ws = sample_skybound_world(self.pos[:, 0], self.pos[:, 2])
        out = np.zeros((self.n, WORLD_TARGET_DIM), dtype=np.float32)
        out[:, 0] = ws["terrain_h"] * 0.001
        out[:, 1] = ws["building_h"] * 0.01
        out[:, 2] = (ws["building_h"] > 1.0).astype(np.float32)
        out[:, 3] = ws["r"] / 255.0
        out[:, 4] = ws["g"] / 255.0
        out[:, 5] = ws["b"] / 255.0
        out[:, 6] = np.clip(self.agl * 0.001, 0.0, 5.0)
        out[:, 7] = self.stalled
        out[:, 8] = ws["tree_allowed"]
        out[:, 9] = ws["tree_density"]
        out[:, 10] = ws["is_road"]
        out[:, 11] = ws["is_water"]
        out[:, 12] = ws["roughness"]
        out[:, 13] = ws["slope"] * 0.33
        return out

    def _render_fpv(self) -> np.ndarray:
        s_roll = np.sin(self.euler[:, 0])[:, None, None]
        c_roll = np.cos(self.euler[:, 0])[:, None, None]
        pitch_shift = np.clip(self.euler[:, 1] / (np.pi * 0.35), -1.0, 1.0)[:, None, None]
        s_yaw = np.sin(self.euler[:, 2])[:, None, None]
        c_yaw = np.cos(self.euler[:, 2])[:, None, None]

        ny = self.grid_ny[None, :, :]
        nx = self.grid_nx[None, :, :]

        ry = ny * c_roll - nx * s_roll + pitch_shift
        rx = nx * c_roll + ny * s_roll

        sky_mask = ry >= 0.0
        t = np.minimum(np.maximum(ry, 0.0), 1.0)
        sky_r = 232.0 * (1.0 - t) + 42.0 * t
        sky_g = 186.0 * (1.0 - t) + 92.0 * t
        sky_b = 148.0 * (1.0 - t) + 184.0 * t

        dist = np.minimum(np.maximum(self.agl[:, None, None], 15.0) / np.maximum(-ry, 0.04), 4500.0)
        wx = self.pos[:, 0:1, None] + dist * (c_yaw - rx * 0.7 * s_yaw)
        wz = self.pos[:, 2:3, None] + dist * (s_yaw + rx * 0.7 * c_yaw)
        ws = sample_skybound_world(wx, wz)

        fog = np.minimum((dist / 4500.0) ** 1.4, 0.85)
        gr, gg, gb = ws["r"], ws["g"], ws["b"]

        water_m = ws["is_water"] > 0.5
        gr = np.where(water_m, gr * 0.65 + 78.0 * 0.35, gr)
        gg = np.where(water_m, gg * 0.65 + 118.0 * 0.35, gg)
        gb = np.where(water_m, gb * 0.65 + 158.0 * 0.35, gb)

        bld_m = (~water_m) & (ws["building_h"] > 1.0)
        gr = np.where(bld_m, gr * 1.12, gr)
        gg = np.where(bld_m, gg * 1.10, gg)
        gb = np.where(bld_m, gb * 1.06, gb)

        tree_m = (~water_m) & (~bld_m) & (ws["tree_allowed"] > 0.5) & (ws["tree_density"] > 0.45)
        gr = np.where(tree_m, gr * 0.84, gr)
        gg = np.where(tree_m, gg * 1.06, gg)
        gb = np.where(tree_m, gb * 0.80, gb)

        gr = np.minimum(gr, 255.0) * (1.0 - fog) + 208.0 * fog
        gg = np.minimum(gg, 255.0) * (1.0 - fog) + 184.0 * fog
        gb = np.minimum(gb, 255.0) * (1.0 - fog) + 166.0 * fog

        out_r = np.where(sky_mask, sky_r, gr)
        out_g = np.where(sky_mask, sky_g, gg)
        out_b = np.where(sky_mask, sky_b, gb)

        return np.stack([out_r, out_g, out_b], axis=1).astype(np.uint8)


class CompactMultimodalBuffer:
    def __init__(self, cap: int, h: int, w: int):
        self.cap, self.ptr, self.size = cap, 0, 0
        self.frames = np.zeros((cap, 3, h, w), dtype=np.uint8)
        self.states = np.zeros((cap, STATE_DIM), dtype=np.float32)
        self.actions = np.zeros((cap, ACTION_DIM), dtype=np.float32)
        self.world_targets = np.zeros((cap, WORLD_TARGET_DIM), dtype=np.float32)
        self.rewards = np.zeros((cap, 1), dtype=np.float32)

    def add_batch(self, f, s, a, w, r):
        n = f.shape[0]
        idx = (np.arange(n) + self.ptr) % self.cap
        self.frames[idx], self.states[idx], self.actions[idx], self.world_targets[idx], self.rewards[idx] = f, s, a, w, r
        self.ptr = (self.ptr + n) % self.cap
        self.size = min(self.size + n, self.cap)

    def sample(self, bs: int):
        idx = np.random.randint(0, self.size, size=bs)
        return (
            torch.from_numpy(self.frames[idx]).float() / 255.0,
            torch.from_numpy(self.states[idx]),
            torch.from_numpy(self.actions[idx]),
            torch.from_numpy(self.world_targets[idx]),
            torch.from_numpy(self.rewards[idx]),
        )


class ResBlock(nn.Module):
    def __init__(self, ch: int):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(ch, ch, 3, padding=1, bias=False), nn.BatchNorm2d(ch), nn.SiLU(inplace=True),
            nn.Conv2d(ch, ch, 3, padding=1, bias=False), nn.BatchNorm2d(ch),
        )

    def forward(self, x):
        return F.silu(x + self.net(x), inplace=True)


class SkyboundHDWorldFlightNet(nn.Module):
    def __init__(self, state_dim: int, action_dim: int, world_dim: int):
        super().__init__()
        self.vis_encoder = nn.Sequential(
            nn.Conv2d(3, 32, 4, 2, 1, bias=False), nn.BatchNorm2d(32), nn.SiLU(inplace=True),
            nn.Conv2d(32, 64, 4, 2, 1, bias=False), nn.BatchNorm2d(64), nn.SiLU(inplace=True),
            ResBlock(64),
            nn.Conv2d(64, 128, 4, 2, 1, bias=False), nn.BatchNorm2d(128), nn.SiLU(inplace=True),
            ResBlock(128),
            nn.Conv2d(128, 256, 4, 2, 1, bias=False), nn.BatchNorm2d(256), nn.SiLU(inplace=True),
            nn.AdaptiveAvgPool2d((4, 4)), nn.Flatten(),
            nn.Linear(256 * 16, 512), nn.LayerNorm(512), nn.SiLU(inplace=True),
        )
        self.state_encoder = nn.Sequential(
            nn.Linear(state_dim, 256), nn.LayerNorm(256), nn.SiLU(inplace=True),
            nn.Linear(256, 256), nn.LayerNorm(256), nn.SiLU(inplace=True),
        )
        self.fusion = nn.Sequential(
            nn.Linear(768, 512), nn.LayerNorm(512), nn.SiLU(inplace=True),
            nn.Linear(512, 512), nn.LayerNorm(512), nn.SiLU(inplace=True),
        )
        self.world_head = nn.Linear(512, world_dim)
        self.policy_head = nn.Linear(512, action_dim)

    def forward(self, frames, states):
        h = self.fusion(torch.cat([self.vis_encoder(frames), self.state_encoder(states)], dim=-1))
        raw = self.policy_head(h)
        return self.world_head(h), torch.cat([torch.tanh(raw[:, :3]), torch.sigmoid(raw[:, 3:4])], dim=-1)


def main():
    device = torch.device("cpu")
    sim = FlightEnv6DOFVec(CFG["num_envs"], CFG["img_h"], CFG["img_w"])
    buf = CompactMultimodalBuffer(CFG["ring_capacity"], CFG["img_h"], CFG["img_w"])
    model = SkyboundHDWorldFlightNet(STATE_DIM, ACTION_DIM, WORLD_TARGET_DIM).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=CFG["lr"], weight_decay=1e-4)

    start_step = 0
    best_loss = float("inf")

    resume_path = LATEST_CKPT if os.path.exists(LATEST_CKPT) else (BEST_CKPT if os.path.exists(BEST_CKPT) else None)
    if resume_path:
        ck = torch.load(resume_path, map_location="cpu", weights_only=False)
        model.load_state_dict(ck["model"])
        if "optimizer" in ck:
            try:
                optimizer.load_state_dict(ck["optimizer"])
            except Exception as e:
                print(f"[Warn] Optimizer state skipped: {e}")
        start_step = int(ck.get("step", 0)) + 1
        best_loss = float(ck.get("best_loss", float("inf")))
        print(f"[Resume] Loaded {os.path.basename(resume_path)} | Resuming from Step {start_step} | BestLoss={best_loss:.4f}")
        del ck
    else:
        print("[Init] Starting fresh local CPU training")

    cur_actions = np.zeros((CFG["num_envs"], ACTION_DIM), dtype=np.float32)
    cur_actions[:, 3] = 0.65
    t0 = time.time()

    for step in range(start_step, CFG["total_steps"]):
        frames_u8, states_f32, world_f32, meta_f32 = sim.step_batch(cur_actions)
        buf.add_batch(frames_u8, states_f32, cur_actions, world_f32, meta_f32[:, 0:1])

        model.eval()
        with torch.no_grad():
            fg = torch.from_numpy(frames_u8).float() / 255.0
            sg = torch.from_numpy(states_f32)
            _, na = model(fg, sg)
            cur_actions = na.numpy()
            cur_actions[:, :3] = np.clip(cur_actions[:, :3] + np.random.normal(0, 0.08, (CFG["num_envs"], 3)), -1, 1)
            cur_actions[:, 3] = np.clip(cur_actions[:, 3] + np.random.normal(0, 0.04, (CFG["num_envs"],)), 0, 1)

        if buf.size < CFG["batch_size"] * 2:
            continue

        model.train()
        last_loss = 0.0
        last_tree_acc = 0.0
        for _ in range(CFG["updates_per_step"]):
            optimizer.zero_grad(set_to_none=True)
            bf, bs, ba, bw, br = buf.sample(CFG["batch_size"])
            wp, ap = model(bf, bs)
            world_loss = F.smooth_l1_loss(wp[:, :8], bw[:, :8]) + 2.0 * F.smooth_l1_loss(wp[:, 8:], bw[:, 8:])
            policy_loss = (torch.clamp(br + 1.0, 0.1, 2.0) * F.mse_loss(ap, ba, reduction="none")).mean()
            loss = world_loss + 0.25 * policy_loss
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            last_loss = float(loss.item())
            with torch.no_grad():
                tree_pred = (wp[:, 8] > 0.5).float()
                tree_true = (bw[:, 8] > 0.5).float()
                last_tree_acc = float((tree_pred == tree_true).float().mean().item()) * 100.0

        if step % CFG["log_every"] == 0:
            sps = (CFG["num_envs"] * CFG["log_every"]) / max(time.time() - t0, 1e-3)
            t0 = time.time()
            print(
                f"Step {step:05d} | Loss={last_loss:.4f} | Best={best_loss:.4f} | "
                f"TreeGuardAcc={last_tree_acc:.1f}% | SimSPS={sps:.1f}",
                flush=True,
            )

        if step > start_step and step % CFG["ckpt_every"] == 0:
            tmp = LATEST_CKPT + ".tmp"
            torch.save(
                {
                    "step": step,
                    "best_loss": min(best_loss, last_loss),
                    "model": model.state_dict(),
                    "optimizer": optimizer.state_dict(),
                },
                tmp,
            )
            os.replace(tmp, LATEST_CKPT)
            if last_loss < best_loss:
                best_loss = last_loss
                shutil.copy2(LATEST_CKPT, BEST_CKPT)
                print(f"[Saved BEST] Step {step:05d} | New BestLoss={best_loss:.4f}", flush=True)


if __name__ == "__main__":
    main()
