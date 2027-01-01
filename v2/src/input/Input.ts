// 統一輸入系統：鍵盤 + 觸控虛擬按鈕 + 標準 Gamepad 手柄與雙馬達震動回饋
import type { FlightInput } from '../vehicles/FlightModel.ts';
import type { CarInput } from '../vehicles/CarModel.ts';

export class InputManager {
  private readonly keys = new Set<string>();
  private prevPadButtons: boolean[] = [];
  private lastRumbleAt = 0;

  touch = {
    throttle: false,
    brake: false,
    reverse: false,
    left: false,
    right: false,
    pitchUp: false,
    pitchDown: false,
    boost: false
  };
  onCameraCycle: (() => void) | null = null;
  onPureRoamToggle: (() => void) | null = null;
  onAtmosphereCycle: (() => void) | null = null;
  onReset: (() => void) | null = null;
  onModeSwap: (() => void) | null = null;
  onHeadlightToggle: (() => void) | null = null;
  onGearToggle: (() => void) | null = null;
  onRadioCycle: (() => void) | null = null;
  onGuideToggle: (() => void) | null = null;
  onGarageToggle: (() => void) | null = null;

  constructor() {
    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      this.keys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (e.code === 'KeyC') this.onCameraCycle?.();
        else if (e.code === 'KeyV') this.onPureRoamToggle?.();
        else if (e.code === 'KeyL') this.onAtmosphereCycle?.();
        else if (e.code === 'KeyR') this.onReset?.();
        else if (e.code === 'Tab') this.onModeSwap?.();
        else if (e.code === 'KeyH') this.onHeadlightToggle?.();
        else if (e.code === 'KeyG') this.onGearToggle?.();
        else if (e.code === 'KeyM') this.onRadioCycle?.();
        else if (e.code === 'KeyN') this.onGuideToggle?.();
        else if (e.code === 'KeyT') this.onGarageToggle?.();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private down(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  private getActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) return pads[i]!;
    }
    return null;
  }

  /** 處理手柄邊緣按鍵事件（Y 切鏡頭、LB 切電台、Select 陸空換乘） */
  private pollGamepadEdges(pad: Gamepad): void {
    const cur = pad.buttons.map((b) => b.pressed);
    const pressedNow = (idx: number) => Boolean(cur[idx] && !this.prevPadButtons[idx]);
    if (pressedNow(3)) this.onCameraCycle?.(); // Y / Triangle
    if (pressedNow(4)) this.onRadioCycle?.(); // LB / L1
    if (pressedNow(8)) this.onModeSwap?.(); // Back / View
    this.prevPadButtons = cur;
  }

  /** 驅動標準手把雙馬達震動回饋（節流 90ms 避免瀏覽器緩衝擁塞） */
  rumble(strength: number): void {
    if (strength < 0.08) return;
    const now = performance.now();
    if (now - this.lastRumbleAt < 90) return;
    this.lastRumbleAt = now;
    const pad = this.getActiveGamepad();
    const act = (pad as unknown as {
      vibrationActuator?: {
        playEffect?: (type: string, params: Record<string, number>) => Promise<string>;
      };
    } | null)?.vibrationActuator;
    if (act && typeof act.playEffect === 'function') {
      void act
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: 110,
          weakMagnitude: Math.min(1, strength * 0.9),
          strongMagnitude: Math.min(1, strength * 0.65)
        })
        .catch(() => {});
    }
  }

  readFlight(): FlightInput {
    const pad = this.getActiveGamepad();
    if (pad) this.pollGamepadEdges(pad);
    const axX = pad && Math.abs(pad.axes[0] ?? 0) > 0.12 ? pad.axes[0] : 0;
    const axY = pad && Math.abs(pad.axes[1] ?? 0) > 0.12 ? pad.axes[1] : 0;
    const rt = pad ? (pad.buttons[7]?.value ?? 0) : 0;
    const lt = pad ? (pad.buttons[6]?.value ?? 0) : 0;

    const pitchUp = this.down('ArrowUp', 'KeyI') || this.touch.pitchUp;
    const pitchDown = this.down('ArrowDown', 'KeyK') || this.touch.pitchDown;
    const left = this.down('ArrowLeft', 'KeyA') || this.touch.left;
    const right = this.down('ArrowRight', 'KeyD') || this.touch.right;
    return {
      throttleUp: this.down('KeyW', 'ShiftLeft', 'ShiftRight') || this.touch.throttle || rt > 0.3,
      throttleDown: this.down('KeyS', 'ControlLeft') || this.touch.brake || lt > 0.3,
      pitch: Math.max(-1, Math.min(1, (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0) - axY)),
      roll: Math.max(-1, Math.min(1, (right ? 1 : 0) - (left ? 1 : 0) + axX)),
      yaw: (this.down('KeyE') ? 1 : 0) - (this.down('KeyQ') ? 1 : 0),
      brake: this.down('Space') || Boolean(pad?.buttons[1]?.pressed),
      autopilot: true
    };
  }

  readCar(): CarInput {
    const pad = this.getActiveGamepad();
    if (pad) this.pollGamepadEdges(pad);
    const axSteer = pad && Math.abs(pad.axes[0] ?? 0) > 0.1 ? pad.axes[0] : 0;
    const padThrottle = pad ? (pad.buttons[7]?.value ?? 0) : 0; // RT
    const padBrake = pad ? (pad.buttons[6]?.value ?? 0) : 0; // LT
    const padHandbrake = Boolean(pad?.buttons[0]?.pressed || pad?.buttons[5]?.pressed); // A / RB
    const padBoost = Boolean(pad?.buttons[2]?.pressed); // X

    const left = this.down('ArrowLeft', 'KeyA') || this.touch.left;
    const right = this.down('ArrowRight', 'KeyD') || this.touch.right;
    const keySteer = (right ? 1 : 0) - (left ? 1 : 0);
    const keyThrottle = this.down('KeyW', 'ArrowUp') || this.touch.throttle ? 1 : 0;
    const keyBrake = this.down('Space') || this.touch.brake ? 1 : 0;

    return {
      throttle: Math.max(keyThrottle, padThrottle),
      brake: Math.max(keyBrake, padBrake),
      reverse: this.down('KeyS', 'ArrowDown') || this.touch.reverse,
      steer: Math.max(-1, Math.min(1, keySteer + axSteer)),
      handbrake: this.down('KeyB') || padHandbrake,
      boost: this.down('ShiftLeft', 'ShiftRight') || this.touch.boost || padBoost
    };
  }
}
