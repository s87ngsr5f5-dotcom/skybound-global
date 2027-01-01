// 電影級運鏡系統：阻尼追尾、駕駛艙、高角航拍、前 3/4 追蹤、低位貼地 + 開局首屏動態風景鏡頭
import * as THREE from 'three';
import { damp, headingForward } from '../core/math.ts';
import type { FlightState } from '../vehicles/FlightModel.ts';
import type { CarState } from '../vehicles/CarModel.ts';
import type { AircraftSpec } from '../vehicles/catalog.ts';

export type CameraMode = 'chase' | 'cockpit' | 'aerial' | 'front34' | 'low';

export const CAMERA_MODES: { id: CameraMode; label: string }[] = [
  { id: 'chase', label: '阻尼追尾' },
  { id: 'aerial', label: '高角航拍' },
  { id: 'front34', label: '前 3/4 追蹤' },
  { id: 'low', label: '低位貼地' },
  { id: 'cockpit', label: '駕駛艙' }
];

export class CameraRig {
  mode: CameraMode = 'chase';
  private readonly targetPos = new THREE.Vector3();
  private readonly targetLook = new THREE.Vector3();
  private readonly curLook = new THREE.Vector3();
  private initialized = false;
  private elapsed = 0;

  reset(): void {
    this.initialized = false;
  }

  cycle(): CameraMode {
    const idx = CAMERA_MODES.findIndex((m) => m.id === this.mode);
    this.mode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length].id;
    return this.mode;
  }

  updateMenuBackdrop(
    cam: THREE.PerspectiveCamera,
    centerX: number,
    centerY: number,
    centerZ: number,
    radius: number,
    height: number,
    dt: number
  ): void {
    this.elapsed += dt;
    const a = this.elapsed * 0.085;
    cam.position.set(
      centerX + Math.cos(a) * radius,
      centerY + height + Math.sin(a * 0.7) * 6,
      centerZ + Math.sin(a) * radius
    );
    cam.lookAt(centerX, centerY + 6, centerZ);
    cam.fov = damp(cam.fov, 54, 4, dt);
    cam.updateProjectionMatrix();
  }

  updateFlight(
    cam: THREE.PerspectiveCamera,
    st: FlightState,
    spec: AircraftSpec,
    groundAt: (x: number, z: number) => number,
    dt: number
  ): void {
    const { fx, fz, rx, rz } = headingForward(st.heading);
    const speedFov = 58 + Math.min(12, st.speed * 0.032);

    if (this.mode === 'cockpit') {
      const off = spec.cockpitOffset;
      const eul = new THREE.Euler(st.pitch, -st.heading, -st.roll, 'YXZ');
      const pos = new THREE.Vector3(off.x, off.y, off.z).applyEuler(eul);
      cam.position.set(st.x + pos.x, st.y + pos.y, st.z + pos.z);
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(eul);
      cam.lookAt(cam.position.x + fwd.x * 120, cam.position.y + fwd.y * 120, cam.position.z + fwd.z * 120);
      cam.fov = damp(cam.fov, 64, 5, dt);
      cam.updateProjectionMatrix();
      return;
    }

    if (this.mode === 'aerial') {
      this.targetPos.set(st.x - fx * spec.chaseDist * 1.65 + rx * 28, st.y + spec.chaseHeight * 2.4, st.z - fz * spec.chaseDist * 1.65 + rz * 28);
      this.targetLook.set(st.x + fx * 18, st.y + 4, st.z + fz * 18);
    } else if (this.mode === 'front34') {
      this.targetPos.set(st.x + fx * spec.chaseDist * 0.95 + rx * 22, st.y + spec.chaseHeight * 0.65, st.z + fz * spec.chaseDist * 0.95 + rz * 22);
      this.targetLook.set(st.x, st.y + 4.5, st.z);
    } else if (this.mode === 'low') {
      this.targetPos.set(st.x - fx * spec.chaseDist * 0.85 + rx * 9, st.y + spec.chaseHeight * 0.38, st.z - fz * spec.chaseDist * 0.85 + rz * 9);
      this.targetLook.set(st.x + fx * 25, st.y + 4, st.z + fz * 25);
    } else {
      this.targetPos.set(st.x - fx * spec.chaseDist, st.y + spec.chaseHeight, st.z - fz * spec.chaseDist);
      this.targetLook.set(st.x + fx * 35, st.y + 5.5, st.z + fz * 35);
    }

    // 防止鏡頭穿入山體或跑道
    const floor = groundAt(this.targetPos.x, this.targetPos.z) + 2.2;
    if (this.targetPos.y < floor) this.targetPos.y = floor;

    if (!this.initialized) {
      cam.position.copy(this.targetPos);
      this.curLook.copy(this.targetLook);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-6.5 * dt);
      cam.position.lerp(this.targetPos, k);
      this.curLook.lerp(this.targetLook, k);
    }
    cam.lookAt(this.curLook);
    cam.fov = damp(cam.fov, speedFov, 4, dt);
    cam.updateProjectionMatrix();
  }

  updateCar(
    cam: THREE.PerspectiveCamera,
    st: CarState,
    groundAt: (x: number, z: number) => number,
    dt: number
  ): void {
    this.elapsed += dt;
    const { fx, fz, rx, rz } = headingForward(st.heading);
    const speedRatio = Math.min(1, Math.abs(st.speed) / 72);
    const nitroFov = st.boosting ? 7.5 : 0;
    const speedFov = 54 + speedRatio * 15.5 + nitroFov;

    if (this.mode === 'cockpit') {
      cam.position.set(st.x + fx * 0.28 + rx * 0.0, st.y + 1.18, st.z + fz * 0.28);
      cam.lookAt(st.x + fx * 45, st.y + 1.05 + Math.sin(st.pitch) * 45, st.z + fz * 45);
      cam.fov = damp(cam.fov, 64 + nitroFov * 0.5, 5, dt);
      cam.updateProjectionMatrix();
      return;
    }

    if (this.mode === 'aerial') {
      this.targetPos.set(st.x - fx * 22 + rx * 9, st.y + 13.5, st.z - fz * 22 + rz * 9);
      this.targetLook.set(st.x + fx * 10, st.y + 1.2, st.z + fz * 10);
    } else if (this.mode === 'front34') {
      // 台灣靠右行駛：前 3/4 追蹤鏡頭置於左前側路面內側，永不被右側護欄遮擋
      const sway = Math.sin(this.elapsed * 0.55) * 0.4;
      this.targetPos.set(st.x + fx * 6.4 - rx * (2.6 + sway), st.y + 1.52, st.z + fz * 6.4 - rz * (2.6 + sway));
      this.targetLook.set(st.x - fx * 0.6, st.y + 0.78, st.z - fz * 0.6);
    } else if (this.mode === 'low') {
      this.targetPos.set(st.x - fx * 5.2 + rx * 1.9, st.y + 0.92, st.z - fz * 5.2 + rz * 1.9);
      this.targetLook.set(st.x + fx * 14, st.y + 0.72, st.z + fz * 14);
    } else {
      // 地平線級電影追尾運鏡：高速動態拉遠、漂移時順著速度矢量甩尾展現性感車側、高速微震臨場感
      const driftSwing = Math.max(-1.85, Math.min(1.85, st.slipAngle * 4.2));
      const dist = 6.7 + speedRatio * 1.9 + (st.boosting ? 0.65 : 0);
      const shakeAmp = speedRatio > 0.55 ? (speedRatio - 0.55) * 0.055 + (st.boosting ? 0.035 : 0) : 0;
      const shakeX = Math.sin(this.elapsed * 37) * shakeAmp;
      const shakeY = Math.cos(this.elapsed * 43) * shakeAmp * 0.6;
      const lateralShift = -st.latG * 0.42 - driftSwing;
      this.targetPos.set(
        st.x - fx * dist + rx * lateralShift + shakeX,
        st.y + 2.38 - speedRatio * 0.14 + shakeY,
        st.z - fz * dist + rz * lateralShift
      );
      this.targetLook.set(
        st.x + fx * (10 + speedRatio * 4) - rx * driftSwing * 0.45,
        st.y + 1.02,
        st.z + fz * (10 + speedRatio * 4) - rz * driftSwing * 0.45
      );
    }

    const floor = groundAt(this.targetPos.x, this.targetPos.z) + 0.75;
    if (this.targetPos.y < floor) this.targetPos.y = floor;

    if (!this.initialized) {
      cam.position.copy(this.targetPos);
      this.curLook.copy(this.targetLook);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-8.0 * dt);
      cam.position.lerp(this.targetPos, k);
      this.curLook.lerp(this.targetLook, k);
    }
    cam.lookAt(this.curLook);
    cam.fov = damp(cam.fov, speedFov, 4, dt);
    cam.updateProjectionMatrix();
  }

  updateStudio(cam: THREE.PerspectiveCamera, yaw: number, pitch: number, dist: number, targetY: number): void {
    const r = Math.max(4, dist);
    cam.position.set(
      Math.sin(yaw) * Math.cos(pitch) * r,
      targetY + Math.sin(pitch) * r,
      Math.cos(yaw) * Math.cos(pitch) * r
    );
    cam.lookAt(0, targetY, 0);
    cam.fov = 44;
    cam.updateProjectionMatrix();
  }
}
