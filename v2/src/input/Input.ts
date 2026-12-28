// 統一輸入系統：鍵盤 + 觸控虛擬按鈕狀態
import type { FlightInput } from '../vehicles/FlightModel.ts';
import type { CarInput } from '../vehicles/CarModel.ts';

export class InputManager {
  private readonly keys = new Set<string>();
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
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private down(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  readFlight(): FlightInput {
    const pitchUp = this.down('ArrowUp', 'KeyI') || this.touch.pitchUp;
    const pitchDown = this.down('ArrowDown', 'KeyK') || this.touch.pitchDown;
    const left = this.down('ArrowLeft', 'KeyA') || this.touch.left;
    const right = this.down('ArrowRight', 'KeyD') || this.touch.right;
    return {
      throttleUp: this.down('KeyW', 'ShiftLeft', 'ShiftRight') || this.touch.throttle,
      throttleDown: this.down('KeyS', 'ControlLeft') || this.touch.brake,
      pitch: (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0),
      roll: (right ? 1 : 0) - (left ? 1 : 0),
      yaw: (this.down('KeyE') ? 1 : 0) - (this.down('KeyQ') ? 1 : 0),
      brake: this.down('Space'),
      autopilot: true
    };
  }

  readCar(): CarInput {
    const left = this.down('ArrowLeft', 'KeyA') || this.touch.left;
    const right = this.down('ArrowRight', 'KeyD') || this.touch.right;
    return {
      throttle: this.down('KeyW', 'ArrowUp') || this.touch.throttle ? 1 : 0,
      brake: this.down('Space') || this.touch.brake ? 1 : 0,
      reverse: this.down('KeyS', 'ArrowDown') || this.touch.reverse,
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      handbrake: this.down('KeyB'),
      boost: this.down('ShiftLeft', 'ShiftRight') || this.touch.boost
    };
  }
}
