// 程序化 WebAudio 音效合成：飛機渦扇/風切、汽車引擎轉速/換檔與雨聲（首次互動後自動解鎖）
import { clamp } from '../core/math.ts';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private muted = false;
  private volume = 0.7;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;
    master.connect(ctx.destination);
    this.master = master;

    // 引擎雙振盪器（車/機共用，依模式切換波形與頻帶）
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const eGain = ctx.createGain();
    eGain.gain.value = 0;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 72;
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 144;
    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(eGain);
    eGain.connect(master);
    osc1.start();
    osc2.start();
    this.engineOsc = osc1;
    this.engineSub = osc2;
    this.engineGain = eGain;

    // 白噪聲緩衝（風切 + 雨聲共用）
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 0.9;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    this.windFilter = windFilter;
    this.windGain = windGain;

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buf;
    rainSrc.loop = true;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 2400;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainHp);
    rainHp.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this.rainGain = rainGain;

    // 漂移輪胎嘯叫聲道（窄帶高 Q 濾波白噪聲）
    const tireSrc = ctx.createBufferSource();
    tireSrc.buffer = buf;
    tireSrc.loop = true;
    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = 'bandpass';
    tireFilter.frequency.value = 1380;
    tireFilter.Q.value = 6.5;
    const tireGain = ctx.createGain();
    tireGain.gain.value = 0;
    tireSrc.connect(tireFilter);
    tireFilter.connect(tireGain);
    tireGain.connect(master);
    tireSrc.start();
    this.tireFilter = tireFilter;
    this.tireGain = tireGain;
  }

  setVolume(v: number): void {
    this.volume = clamp(v, 0, 1);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.setVolume(this.volume);
  }

  isMuted(): boolean {
    return this.muted;
  }

  update(params: {
    mode: 'menu' | 'flight' | 'drive' | 'studio';
    throttle: number;
    speedMs: number;
    rpmRatio: number;
    rain: number;
    driftIntensity?: number;
  }): void {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineGain || !this.windGain || !this.windFilter || !this.rainGain) {
      return;
    }
    const t = this.ctx.currentTime;
    if (params.mode === 'menu' || params.mode === 'studio') {
      this.engineGain.gain.setTargetAtTime(0, t, 0.25);
      this.windGain.gain.setTargetAtTime(0.015, t, 0.3);
      this.rainGain.gain.setTargetAtTime(params.rain * 0.06, t, 0.3);
      this.tireGain?.gain.setTargetAtTime(0, t, 0.12);
      return;
    }
    if (params.mode === 'flight') {
      const f = 58 + params.throttle * 115;
      this.engineOsc.frequency.setTargetAtTime(f, t, 0.12);
      this.engineSub.frequency.setTargetAtTime(f * 2.5, t, 0.12);
      this.engineGain.gain.setTargetAtTime(0.04 + params.throttle * 0.09, t, 0.15);
      const air = clamp(params.speedMs / 160, 0, 1);
      this.windFilter.frequency.setTargetAtTime(360 + air * 920, t, 0.15);
      this.windGain.gain.setTargetAtTime(0.03 + air * 0.12, t, 0.15);
      this.tireGain?.gain.setTargetAtTime(0, t, 0.12);
    } else {
      const r = clamp(params.rpmRatio, 0, 1);
      const f = 46 + r * 145;
      this.engineOsc.frequency.setTargetAtTime(f, t, 0.06);
      this.engineSub.frequency.setTargetAtTime(f * 2.0, t, 0.06);
      this.engineGain.gain.setTargetAtTime(0.045 + r * 0.09 + params.throttle * 0.04, t, 0.08);
      const spd = clamp(params.speedMs / 60, 0, 1);
      this.windFilter.frequency.setTargetAtTime(420 + spd * 640, t, 0.15);
      this.windGain.gain.setTargetAtTime(0.012 + spd * 0.08, t, 0.12);
      const drift = clamp(params.driftIntensity ?? 0, 0, 1);
      if (this.tireFilter && this.tireGain) {
        this.tireFilter.frequency.setTargetAtTime(1180 + drift * 540, t, 0.08);
        this.tireGain.gain.setTargetAtTime(drift > 0.08 ? drift * 0.095 : 0, t, 0.07);
      }
    }
    this.rainGain.gain.setTargetAtTime(params.rain * 0.08, t, 0.25);
  }
}
