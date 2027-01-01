// 自由漫遊程式化合成電台（零外部音訊依賴：Horizon Pulse 合成波 / 台北夜未眠 Lo-Fi / 武嶺雲海氛圍 / 關閉）
export type RadioStationId = 'off' | 'pulse' | 'lofi' | 'ambient';

export interface RadioStation {
  id: RadioStationId;
  name: string;
  track: string;
  bpm: number;
  accent: string;
}

export const RADIO_STATIONS: RadioStation[] = [
  { id: 'off', name: '電台關閉', track: '純享引擎聲浪與風切', bpm: 0, accent: '#94a3b8' },
  { id: 'pulse', name: 'HORIZON PULSE', track: 'Pacific Sunset Drive (Synthwave)', bpm: 120, accent: '#f472b6' },
  { id: 'lofi', name: 'TAIPEI LO-FI FM', track: 'Xinyi Neon Rain 101 (Chillhop)', bpm: 84, accent: '#38bdf8' },
  { id: 'ambient', name: 'WULING CLOUD', track: '3275m Sea of Clouds (Ambient)', bpm: 64, accent: '#fbbf24' }
];

export class HorizonRadio {
  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private stationIdx = 0;
  private timer: number | null = null;
  private step = 0;
  private muted = false;

  getCurrent(): RadioStation {
    return RADIO_STATIONS[this.stationIdx];
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.outGain && this.ctx) {
      this.outGain.gain.setTargetAtTime(muted ? 0 : 0.16, this.ctx.currentTime, 0.08);
    }
  }

  cycle(): RadioStation {
    this.stationIdx = (this.stationIdx + 1) % RADIO_STATIONS.length;
    this.applyStation();
    return this.getCurrent();
  }

  setStation(id: RadioStationId): RadioStation {
    const idx = RADIO_STATIONS.findIndex((s) => s.id === id);
    if (idx >= 0) {
      this.stationIdx = idx;
      this.applyStation();
    }
    return this.getCurrent();
  }

  private ensureAudio(): boolean {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.outGain = this.ctx.createGain();
    this.outGain.gain.value = this.muted ? 0 : 0.16;
    this.outGain.connect(this.ctx.destination);
    return true;
  }

  private applyStation(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.step = 0;
    const st = this.getCurrent();
    if (st.id === 'off' || st.bpm <= 0) return;
    if (!this.ensureAudio()) return;

    const stepMs = Math.round((60 / st.bpm / 2) * 1000); // 八分音符步進
    this.tick(st.id);
    this.timer = window.setInterval(() => this.tick(st.id), stepMs);
  }

  private playTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    cutoff = 1600,
    attack = 0.015
  ): void {
    if (!this.ctx || !this.outGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.outGain);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private tick(id: RadioStationId): void {
    const s = this.step++;
    if (id === 'pulse') {
      // 合成波八分音符貝斯線 + 明亮琶音 + 簡潔底鼓
      const bassNotes = [110, 110, 130.81, 130.81, 87.31, 87.31, 98.0, 98.0];
      const bar = Math.floor(s / 8) % bassNotes.length;
      this.playTone(bassNotes[bar], 0.24, 'sawtooth', 0.28, 520, 0.008);
      const arp = [220, 261.63, 329.63, 392.0, 329.63, 261.63, 440, 392.0];
      this.playTone(arp[s % arp.length] * (bar % 2 === 0 ? 1 : 0.89), 0.22, 'triangle', 0.22, 2200, 0.01);
      if (s % 2 === 0) {
        this.playTone(58, 0.14, 'sine', 0.42, 160, 0.004);
      }
    } else if (id === 'lofi') {
      // 台北雨夜爵士七和弦電鋼 + 輕柔慢拍
      const chords = [
        [261.63, 329.63, 392.0, 493.88],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0]
      ];
      if (s % 8 === 0) {
        const ch = chords[Math.floor(s / 8) % chords.length];
        for (const f of ch) this.playTone(f, 1.9, 'triangle', 0.11, 920, 0.06);
      }
      if (s % 4 === 0) this.playTone(62, 0.18, 'sine', 0.28, 140, 0.008);
      if (s % 4 === 2) this.playTone(520, 0.07, 'sine', 0.08, 1200, 0.005);
    } else if (id === 'ambient') {
      // 合歡山雲海慢速空靈長音鋪底
      const pads = [
        [196.0, 293.66, 392.0, 493.88],
        [164.81, 246.94, 329.63, 493.88],
        [146.83, 220.0, 293.66, 440.0]
      ];
      if (s % 8 === 0) {
        const p = pads[Math.floor(s / 8) % pads.length];
        for (const f of p) this.playTone(f, 3.6, 'sine', 0.1, 780, 0.45);
      }
    }
  }

  dispose(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.outGain = null;
    }
  }
}
