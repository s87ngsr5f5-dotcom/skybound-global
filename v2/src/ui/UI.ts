// 全新現代 UI / HUD：主選單、即時 GPS 環線雷達圖、一鍵陸空無縫換乘抽屜、飛行抬頭顯示、駕駛轉速里程儀表、3D 機庫車庫與手機觸控
import gsap from 'gsap';
import { ATMOSPHERES, ATMOSPHERE_ORDER, type AtmosphereId } from '../world/presets.ts';
import { LOCATIONS, LOCATION_ORDER, type LocationId, type RunwayDef } from '../world/locations/defs.ts';
import type { RoadPath } from '../world/roadPath.ts';
import type { RiverPath } from '../world/riverPath.ts';
import type {
  HorizonEventNotification,
  HorizonHudSnapshot,
  SpeedTrapDef,
  DriftZoneDef
} from '../world/HorizonEvents.ts';
import type { RadioStation } from '../engine/Radio.ts';
import { AIRCRAFT_LIST, CAR_LIST } from '../vehicles/catalog.ts';
import { DEFAULT_CAR_TUNING, type CarTuning } from '../vehicles/CarModel.ts';
import { CAMERA_MODES, type CameraMode } from '../camera/CameraRig.ts';
import { probeCapabilities, type QualityId } from '../engine/quality.ts';
import type { InputManager } from '../input/Input.ts';
import { ICONS } from './Icons.ts';

export type AppMode = 'menu' | 'flight' | 'drive' | 'studio';

export interface UICallbacks {
  startFlight(aircraftId: string, atmo?: AtmosphereId): void;
  startDrive(locationId: LocationId, carId: string): void;
  hotSwapVehicle(kind: 'car' | 'aircraft', id: string): void;
  swapAirGround(): void;
  startFinalApproach(): void;
  setBrightness(mult: number): void;
  openStudio(kind: 'car' | 'aircraft'): void;
  selectStudioItem(kind: 'car' | 'aircraft', id: string): void;
  setAtmosphere(id: AtmosphereId): void;
  cycleAtmosphere(): void;
  cycleCamera(): void;
  togglePureRoam(): void;
  setQuality(id: QualityId): void;
  toggleMute(): boolean;
  backToMenu(): void;
  updateCarTuning(tuning: CarTuning): void;
  toggleGuideLine(): boolean;
  toggleCheckpointRace(): boolean;
  cycleRadio(): RadioStation;
}

export class GameUI {
  private readonly root: HTMLElement;
  private readonly cb: UICallbacks;
  private readonly input: InputManager;

  private menuEl!: HTMLElement;
  private subPanelEl!: HTMLElement;
  private topLeftEl!: HTMLElement;
  private topCapsuleEl!: HTMLElement;
  private flightHudEl!: HTMLElement;
  private driveHudEl!: HTMLElement;
  private subtitleEl!: HTMLElement;
  private studioBarEl!: HTMLElement;
  private touchPadEl!: HTMLElement;
  private keyHintEl!: HTMLElement;
  private cornerMetaEl!: HTMLElement;
  private minimapCardEl!: HTMLElement;
  private minimapCanvas!: HTMLCanvasElement;
  private minimapInfoEl!: HTMLElement;
  private quickDrawerEl!: HTMLElement;
  private quickBtn!: HTMLButtonElement;
  private garageBtn!: HTMLButtonElement;
  private radioBtn!: HTMLButtonElement;
  private bannerEl!: HTMLElement;
  private driftCardEl!: HTMLElement;
  private driftScoreEl!: HTMLElement;
  private driftComboEl!: HTMLElement;
  private driftNameEl!: HTMLElement;
  private cpCardEl!: HTMLElement;
  private cpValEl!: HTMLElement;
  private cpSubEl!: HTMLElement;
  private radioToastEl!: HTMLElement;

  // 高頻更新節點
  private svgHorizon!: SVGGElement;
  private spdEl!: HTMLElement;
  private altEl!: HTMLElement;
  private hdgEl!: HTMLElement;
  private gearBadgeEl!: HTMLElement;
  private thrFill!: HTMLElement;
  private ringArc!: SVGCircleElement;
  private carSpdEl!: HTMLElement;
  private carGearEl!: HTMLElement;
  private carOdoEl!: HTMLElement;
  private carNitroEl!: HTMLElement;
  private rpmFillEl!: HTMLElement;
  private carRoadEl!: HTMLElement;
  private absPillEl!: HTMLElement;
  private tcsPillEl!: HTMLElement;
  private driftPillEl!: HTMLElement;
  private atmoBtn!: HTMLButtonElement;
  private camBtn!: HTMLButtonElement;
  private pureBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private modeLabelEl!: HTMLElement;

  private selectedAircraft = 'a320neo';
  private selectedCar = 'ferrari_296';
  private activeQuality: QualityId = 'auto';
  private activeSub: 'none' | 'roads' | 'settings' = 'none';
  private studioTab: 'car' | 'aircraft' = 'car';
  private currentMode: AppMode = 'menu';
  private currentLoc: LocationId = 'taimali';
  private drawerMode: 'none' | 'quick' | 'garage' = 'none';
  private brightnessPct = 100;
  private carTuning: CarTuning = { ...DEFAULT_CAR_TUNING };
  private guideEnabled = true;
  private cpRaceActive = false;
  private bannerTl: gsap.core.Timeline | null = null;
  private radioTl: gsap.core.Timeline | null = null;

  constructor(container: HTMLElement, cb: UICallbacks, input: InputManager) {
    this.root = container;
    this.cb = cb;
    this.input = input;
    this.mount();
  }

  private mount(): void {
    const cap = probeCapabilities();

    this.root.innerHTML = `
      <div class="menu-wrap" id="v2Menu">
        <div class="menu-rail glass interactive">
          <div>
            <div class="brand-eyebrow">SKYBOUND AIR · 2.0</div>
            <h1 class="brand-title">台灣陸空<br/>開放世界</h1>
            <p class="brand-sub">全新次世代渲染管線。從松山起飛俯瞰 101，或駛入武嶺黃昏、九份雨夜與太麻里日出海岸。</p>
          </div>
          <nav class="menu-nav">
            <button type="button" class="menu-item lead" data-act="flight">
              <span><strong>開始飛行</strong><small>松山機場 RCSS · A320neo / F-16V / H145</small></span>
              <span class="chev">→</span>
            </button>
            <button type="button" class="menu-item" data-act="roads">
              <span><strong>台灣環線公路漫遊</strong><small>台北 20km・武嶺 16km・九份 14.5km・太麻里 17.5km</small></span>
              <span class="chev">▾</span>
            </button>
            <button type="button" class="menu-item" data-act="studio">
              <span><strong>3D 機庫與車庫</strong><small>攝影棚環視 4 架飛機與 6 款名車</small></span>
              <span class="chev">→</span>
            </button>
            <button type="button" class="menu-item" data-act="settings">
              <span><strong>畫質與控制</strong><small>自適應畫質・光影氛圍・操作說明</small></span>
              <span class="chev">▾</span>
            </button>
          </nav>
          <div class="sub-panel hidden" id="v2SubPanel"></div>
          <p class="disclosure">${cap.disclosure}</p>
        </div>
      </div>

      <div class="corner-meta" id="v2CornerMeta">THREE.JS WEBG2 PBR · 120 HZ</div>

      <div class="top-left-chip glass interactive hidden" id="v2TopLeft">
        <button type="button" data-act="menu">← 選單</button>
        <span id="v2ModeLabel">松山機場</span>
      </div>

      <div class="top-capsule glass interactive hidden" id="v2TopCapsule">
        <button type="button" id="v2QuickBtn">${ICONS.swap(13)} 換乘</button>
        <button type="button" id="v2GarageBtn">${ICONS.tuning(13)} 改裝</button>
        <button type="button" id="v2RadioBtn" title="自由漫遊電台 (M)">${ICONS.radio(13)} 電台</button>
        <button type="button" id="v2CamBtn">阻尼追尾</button>
        <button type="button" id="v2AtmoBtn">🌅 日出</button>
        <button type="button" id="v2PureBtn">純淨</button>
        <button type="button" id="v2MuteBtn" title="靜音">🔊</button>
      </div>

      <div class="horizon-live-stack" id="v2LiveStack">
        <div class="live-pill glass hidden" id="v2DriftCard">
          <span>${ICONS.drift(18)}</span>
          <div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="lp-val" id="v2DriftScore">0</span>
              <span class="lp-combo" id="v2DriftCombo">x1.0</span>
            </div>
            <div class="lp-sub" id="v2DriftName">漂移區間</div>
          </div>
        </div>
        <div class="live-pill glass hidden" id="v2CpCard">
          <span>${ICONS.checkpoint(17)}</span>
          <div>
            <div class="lp-val" id="v2CpVal" style="color:#67e8f9">CP 1/12</div>
            <div class="lp-sub" id="v2CpSub">距離 450 m · 0.0s</div>
          </div>
        </div>
      </div>

      <div class="horizon-banner" id="v2HorizonBanner"></div>
      <div class="radio-toast glass" id="v2RadioToast"></div>

      <div class="minimap-card glass hidden" id="v2MinimapCard">
        <canvas id="v2Minimap" width="160" height="160"></canvas>
        <div class="minimap-caption">
          <span>GPS 環線</span>
          <span id="v2MinimapInfo">17.5 km</span>
        </div>
      </div>

      <div class="quick-drawer glass interactive hidden" id="v2QuickDrawer"></div>

      <div class="flight-hud hidden" id="v2FlightHud">
        <svg class="attitude-svg" viewBox="-120 -90 240 180">
          <g id="v2Horizon">
            <line x1="-68" y1="0" x2="-22" y2="0" stroke="rgba(255,255,255,0.75)" stroke-width="1.6"/>
            <line x1="22" y1="0" x2="68" y2="0" stroke="rgba(255,255,255,0.75)" stroke-width="1.6"/>
            <line x1="-28" y1="-26" x2="28" y2="-26" stroke="rgba(255,255,255,0.42)" stroke-width="1.2"/>
            <line x1="-28" y1="26" x2="28" y2="26" stroke="rgba(255,255,255,0.42)" stroke-width="1.2"/>
          </g>
          <path d="M-20 0 H-7 L0 7 L7 0 H20" fill="none" stroke="#f6c968" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <div class="flight-strip glass">
          <div class="metric"><span>SPD kt</span><strong id="v2Spd">0</strong></div>
          <div class="metric"><span>ALT m</span><strong id="v2Alt">0</strong></div>
          <div class="metric"><span>HDG</span><strong id="v2Hdg">090°</strong></div>
          <div class="metric"><span>GEAR</span><strong id="v2GearBadge" style="font-size:13px;color:#86efac">DN</strong></div>
          <div class="metric">
            <span>THR</span>
            <div class="throttle-bar"><div class="throttle-fill" id="v2Thr"></div></div>
          </div>
        </div>
      </div>

      <div class="drive-hud glass hidden" id="v2DriveHud">
        <div class="speed-ring">
          <svg viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="4.5"/>
            <circle id="v2RingArc" cx="32" cy="32" r="28" fill="none" stroke="#f6c968" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="176" stroke-dashoffset="176"/>
          </svg>
          <div style="text-align:center">
            <div class="speed-val" id="v2CarSpd">0</div>
            <div class="speed-unit">km/h</div>
          </div>
        </div>
        <div class="drive-meta">
          <div class="drive-gear-row">
            <span class="drive-gear" id="v2CarGear">GEAR 1</span>
            <span class="drive-odo" id="v2CarOdo">0.0 km</span>
            <span class="nitro-badge hidden" id="v2CarNitro">NITRO</span>
          </div>
          <div class="rpm-track"><div class="rpm-fill" id="v2RpmFill"></div></div>
          <div class="assist-pill-row">
            <span class="assist-pill on" id="v2AbsPill">ABS</span>
            <span class="assist-pill on" id="v2TcsPill">TCS</span>
            <span class="assist-pill" id="v2DriftPill">DRIFT</span>
          </div>
          <div class="drive-road" id="v2CarRoad">台14甲線 合歡山・武嶺</div>
        </div>
      </div>

      <div class="cinema-subtitle hidden" id="v2Subtitle"></div>

      <div class="studio-bar glass interactive hidden" id="v2StudioBar">
        <div class="studio-row" id="v2StudioTabs">
          <button type="button" class="active" data-studio-tab="car">名車庫（6）</button>
          <button type="button" data-studio-tab="aircraft">飛機庫（4）</button>
          <span style="flex:1"></span>
          <button type="button" class="primary" id="v2StudioGo">以此載具出發 →</button>
        </div>
        <div class="studio-row" id="v2StudioItems"></div>
        <div class="studio-desc" id="v2StudioDesc">拖拽畫面環視・滾輪縮放</div>
      </div>

      <div class="key-hint hidden" id="v2KeyHint">W/S 駕駛 · B 漂移 · Shift 氮氣 · T 改裝 · M 電台 · N 引導 · Tab 換乘 · C 鏡頭</div>

      <div class="touch-pad hidden" id="v2TouchPad">
        <div class="touch-group">
          <button type="button" class="touch-btn" data-touch="left">◀</button>
          <button type="button" class="touch-btn" data-touch="right">▶</button>
        </div>
        <div class="touch-group" id="v2TouchRight"></div>
      </div>
    `;

    this.menuEl = this.q('#v2Menu');
    this.subPanelEl = this.q('#v2SubPanel');
    this.topLeftEl = this.q('#v2TopLeft');
    this.topCapsuleEl = this.q('#v2TopCapsule');
    this.flightHudEl = this.q('#v2FlightHud');
    this.driveHudEl = this.q('#v2DriveHud');
    this.subtitleEl = this.q('#v2Subtitle');
    this.studioBarEl = this.q('#v2StudioBar');
    this.touchPadEl = this.q('#v2TouchPad');
    this.keyHintEl = this.q('#v2KeyHint');
    this.cornerMetaEl = this.q('#v2CornerMeta');
    this.minimapCardEl = this.q('#v2MinimapCard');
    this.minimapCanvas = this.q('#v2Minimap') as HTMLCanvasElement;
    this.minimapInfoEl = this.q('#v2MinimapInfo');
    this.quickDrawerEl = this.q('#v2QuickDrawer');
    this.quickBtn = this.q('#v2QuickBtn') as HTMLButtonElement;
    this.garageBtn = this.q('#v2GarageBtn') as HTMLButtonElement;
    this.radioBtn = this.q('#v2RadioBtn') as HTMLButtonElement;
    this.bannerEl = this.q('#v2HorizonBanner');
    this.driftCardEl = this.q('#v2DriftCard');
    this.driftScoreEl = this.q('#v2DriftScore');
    this.driftComboEl = this.q('#v2DriftCombo');
    this.driftNameEl = this.q('#v2DriftName');
    this.cpCardEl = this.q('#v2CpCard');
    this.cpValEl = this.q('#v2CpVal');
    this.cpSubEl = this.q('#v2CpSub');
    this.radioToastEl = this.q('#v2RadioToast');
    this.cornerMetaEl.textContent = 'THREE.JS WEBGL2 4X MSAA PBR · 120 HZ';

    this.svgHorizon = this.q('#v2Horizon') as unknown as SVGGElement;
    this.spdEl = this.q('#v2Spd');
    this.altEl = this.q('#v2Alt');
    this.hdgEl = this.q('#v2Hdg');
    this.gearBadgeEl = this.q('#v2GearBadge');
    this.thrFill = this.q('#v2Thr');
    this.ringArc = this.q('#v2RingArc') as unknown as SVGCircleElement;
    this.carSpdEl = this.q('#v2CarSpd');
    this.carGearEl = this.q('#v2CarGear');
    this.carOdoEl = this.q('#v2CarOdo');
    this.carNitroEl = this.q('#v2CarNitro');
    this.rpmFillEl = this.q('#v2RpmFill');
    this.carRoadEl = this.q('#v2CarRoad');
    this.absPillEl = this.q('#v2AbsPill');
    this.tcsPillEl = this.q('#v2TcsPill');
    this.driftPillEl = this.q('#v2DriftPill');
    this.atmoBtn = this.q('#v2AtmoBtn') as HTMLButtonElement;
    this.camBtn = this.q('#v2CamBtn') as HTMLButtonElement;
    this.pureBtn = this.q('#v2PureBtn') as HTMLButtonElement;
    this.muteBtn = this.q('#v2MuteBtn') as HTMLButtonElement;
    this.modeLabelEl = this.q('#v2ModeLabel');

    this.bindEvents();
  }

  private q(sel: string): HTMLElement {
    return this.root.querySelector(sel) as HTMLElement;
  }

  private bindEvents(): void {
    this.menuEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'flight') this.cb.startFlight(this.selectedAircraft);
      else if (act === 'roads') this.toggleSub('roads');
      else if (act === 'studio') this.cb.openStudio('car');
      else if (act === 'settings') this.toggleSub('settings');
    });

    this.topLeftEl.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-act="menu"]')) this.cb.backToMenu();
    });

    this.quickBtn.addEventListener('click', () => this.toggleDrawer('quick'));
    this.garageBtn.addEventListener('click', () => this.toggleDrawer('garage'));
    this.radioBtn.addEventListener('click', () => {
      const st = this.cb.cycleRadio();
      this.showRadioToast(st);
    });
    this.camBtn.addEventListener('click', () => this.cb.cycleCamera());
    this.atmoBtn.addEventListener('click', () => this.cb.cycleAtmosphere());
    this.pureBtn.addEventListener('click', () => this.cb.togglePureRoam());
    this.muteBtn.addEventListener('click', () => {
      const muted = this.cb.toggleMute();
      this.muteBtn.textContent = muted ? '🔇' : '🔊';
    });

    // 攝影棚頁籤
    const tabsEl = this.q('#v2StudioTabs');
    tabsEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-studio-tab]');
      if (!btn) return;
      this.studioTab = btn.dataset.studioTab as 'car' | 'aircraft';
      tabsEl.querySelectorAll('[data-studio-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      this.cb.openStudio(this.studioTab);
    });
    this.q('#v2StudioGo').addEventListener('click', () => {
      if (this.studioTab === 'aircraft') this.cb.startFlight(this.selectedAircraft);
      else this.cb.startDrive('wuling', this.selectedCar);
    });

    // 觸控墊長按綁定
    this.touchPadEl.addEventListener('pointerdown', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-touch]');
      if (!btn) return;
      e.preventDefault();
      this.setTouchFlag(btn.dataset.touch!, true);
    });
    const clearTouch = () => {
      this.input.touch.left = false;
      this.input.touch.right = false;
      this.input.touch.throttle = false;
      this.input.touch.brake = false;
      this.input.touch.reverse = false;
      this.input.touch.pitchUp = false;
      this.input.touch.pitchDown = false;
    };
    window.addEventListener('pointerup', clearTouch);
    window.addEventListener('pointercancel', clearTouch);
  }

  private setTouchFlag(name: string, val: boolean): void {
    const t = this.input.touch as Record<string, boolean>;
    if (name in t) t[name] = val;
  }

  private toggleSub(which: 'roads' | 'settings'): void {
    if (this.activeSub === which) {
      this.activeSub = 'none';
      this.subPanelEl.classList.add('hidden');
      return;
    }
    this.activeSub = which;
    this.subPanelEl.classList.remove('hidden');

    if (which === 'roads') {
      const roadLocs = LOCATION_ORDER.filter((id) => Boolean(LOCATIONS[id].road));
      this.subPanelEl.innerHTML = `
        <div class="chip-grid">
          ${roadLocs
            .map((id) => {
              const l = LOCATIONS[id];
              return `<button type="button" class="chip" data-loc="${id}"><strong>${l.name}</strong><small>${l.badge}</small></button>`;
            })
            .join('')}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${CAR_LIST
            .map(
              (c) =>
                `<button type="button" class="chip ${c.id === this.selectedCar ? 'active' : ''}" data-car="${c.id}" style="padding:5px 9px;font-size:11.5px;">${c.id === 'tw_taxi' ? '台灣小黃' : c.name.split(' ').slice(0, 2).join(' ')}</button>`
            )
            .join('')}
        </div>
      `;
      this.subPanelEl.querySelectorAll<HTMLButtonElement>('[data-car]').forEach((b) => {
        b.onclick = () => {
          this.selectedCar = b.dataset.car!;
          this.subPanelEl.querySelectorAll('[data-car]').forEach((x) => x.classList.toggle('active', x === b));
        };
      });
      this.subPanelEl.querySelectorAll<HTMLButtonElement>('[data-loc]').forEach((b) => {
        b.onclick = () => this.cb.startDrive(b.dataset.loc as LocationId, this.selectedCar);
      });
    } else {
      const tiers: { id: QualityId; label: string }[] = [
        { id: 'auto', label: '自動' },
        { id: 'low', label: '流暢' },
        { id: 'high', label: '高畫質' },
        { id: 'ultra', label: '極致' }
      ];
      this.subPanelEl.innerHTML = `
        <div style="font-size:11.5px;color:var(--muted)">畫質分檔</div>
        <div class="chip-grid" style="grid-template-columns:repeat(4,1fr)">
          ${tiers.map((t) => `<button type="button" class="chip ${t.id === this.activeQuality ? 'active' : ''}" data-q="${t.id}" style="text-align:center">${t.label}</button>`).join('')}
        </div>
        <div style="font-size:11.5px;color:var(--muted)">太陽／螢幕柔和亮度</div>
        <div class="qd-slider-row">
          <span>☀</span>
          <input type="range" min="60" max="135" value="${this.brightnessPct}" id="v2MenuBright" />
          <span id="v2MenuBrightVal">${this.brightnessPct}%</span>
        </div>
        <div style="font-size:11.5px;color:var(--muted)">光影氛圍</div>
        <div class="chip-grid">
          ${ATMOSPHERE_ORDER.map((id) => {
            const p = ATMOSPHERES[id];
            return `<button type="button" class="chip" data-atmo="${id}">${p.icon} ${p.name}</button>`;
          }).join('')}
        </div>
      `;
      this.subPanelEl.querySelectorAll<HTMLButtonElement>('[data-q]').forEach((b) => {
        b.onclick = () => {
          this.activeQuality = b.dataset.q as QualityId;
          this.cb.setQuality(this.activeQuality);
          this.subPanelEl.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b));
        };
      });
      this.subPanelEl.querySelectorAll<HTMLButtonElement>('[data-atmo]').forEach((b) => {
        b.onclick = () => this.cb.setAtmosphere(b.dataset.atmo as AtmosphereId);
      });
      const brSlider = this.subPanelEl.querySelector<HTMLInputElement>('#v2MenuBright');
      const brVal = this.subPanelEl.querySelector<HTMLElement>('#v2MenuBrightVal');
      if (brSlider && brVal) {
        brSlider.oninput = () => {
          this.brightnessPct = Number(brSlider.value);
          brVal.textContent = `${this.brightnessPct}%`;
          this.cb.setBrightness(this.brightnessPct / 100);
        };
      }
    }
  }

  toggleDrawer(mode: 'quick' | 'garage' | 'none'): void {
    const next = mode === 'none' || this.drawerMode === mode ? 'none' : mode;
    this.drawerMode = next;
    this.quickBtn.classList.toggle('active', next === 'quick');
    this.garageBtn.classList.toggle('active', next === 'garage');
    const visible = next !== 'none';
    this.quickDrawerEl.classList.toggle('hidden', !visible);
    if (next === 'quick') {
      this.renderQuickDrawer();
      gsap.fromTo(this.quickDrawerEl, { y: -10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, ease: 'power2.out' });
    } else if (next === 'garage') {
      this.renderGarageDrawer();
      gsap.fromTo(this.quickDrawerEl, { y: -10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, ease: 'power2.out' });
    }
  }

  private renderGarageDrawer(): void {
    const t = this.carTuning;
    const paintPresets: Array<{ label: string; hex: string | null; css: string }> = [
      { label: '原廠', hex: null, css: 'linear-gradient(135deg,#94a3b8,#475569)' },
      { label: '法拉利紅', hex: '#c81d25', css: '#c81d25' },
      { label: '午夜藍', hex: '#1d4ed8', css: '#1d4ed8' },
      { label: '珍珠白', hex: '#f1f5f9', css: '#f1f5f9' },
      { label: '極光黃', hex: '#eab308', css: '#eab308' },
      { label: '翡翠綠', hex: '#15803d', css: '#15803d' },
      { label: '炭影黑', hex: '#1f242c', css: '#1f242c' },
      { label: '星辰紫', hex: '#7c3aed', css: '#7c3aed' }
    ];
    const rimPresets: Array<{ label: string; hex: string | null; css: string }> = [
      { label: '原廠銀', hex: null, css: '#cbd5e1' },
      { label: '鍛造金', hex: '#d4af37', css: '#d4af37' },
      { label: '槍灰', hex: '#525b66', css: '#525b66' },
      { label: '古銅', hex: '#9a653a', css: '#9a653a' },
      { label: '亮黑', hex: '#181c22', css: '#181c22' }
    ];
    const rideMm = Math.round(t.rideHeightOffset * 1000);
    const stiffPct = Math.round(t.suspStiffness * 100);

    this.quickDrawerEl.innerHTML = `
      <div class="qd-title">
        <span>${ICONS.tuning(13)} 車庫改裝・調校・地平線賽事</span>
        <button type="button" data-gd-close="1" style="padding:2px 8px;font-size:11px">✕</button>
      </div>
      <div style="font-size:11px;color:var(--muted)">電控輔助與操控風格</div>
      <div class="qd-chips">
        <button type="button" class="${t.abs ? 'active' : ''}" data-gd-toggle="abs">ABS 防抱死 ${t.abs ? '開' : '關'}</button>
        <button type="button" class="${t.tcs ? 'active' : ''}" data-gd-toggle="tcs">TCS 循跡 ${t.tcs ? '開' : '關'}</button>
        <button type="button" class="${t.driftAssist ? 'active' : ''}" data-gd-toggle="driftAssist">漂移輔助 ${t.driftAssist ? '開' : '關'}</button>
      </div>
      <div class="qd-slider-row">
        <span>懸掛剛度</span>
        <input type="range" min="70" max="140" value="${stiffPct}" id="v2GdStiff" />
        <span id="v2GdStiffVal">${stiffPct}%</span>
      </div>
      <div class="qd-slider-row">
        <span>底盤高低</span>
        <input type="range" min="-45" max="75" value="${rideMm}" id="v2GdRide" />
        <span id="v2GdRideVal">${rideMm >= 0 ? `+${rideMm}` : rideMm}mm</span>
      </div>
      <div style="font-size:11px;color:var(--muted)">金屬清漆改色</div>
      <div class="swatch-row">
        ${paintPresets
          .map(
            (p) =>
              `<button type="button" class="swatch-btn ${t.paintHex === p.hex ? 'active' : ''}" title="${p.label}" data-gd-paint="${p.hex ?? ''}" style="background:${p.css}"></button>`
          )
          .join('')}
      </div>
      <div style="font-size:11px;color:var(--muted)">鍛造輪框配色</div>
      <div class="swatch-row">
        ${rimPresets
          .map(
            (r) =>
              `<button type="button" class="swatch-btn ${t.rimHex === r.hex ? 'active' : ''}" title="${r.label}" data-gd-rim="${r.hex ?? ''}" style="background:${r.css}"></button>`
          )
          .join('')}
      </div>
      <div style="font-size:11px;color:var(--muted)">開放世界賽事與導航</div>
      <div class="qd-chips">
        <button type="button" class="${this.guideEnabled ? 'active' : ''}" data-gd-guide="1">${ICONS.guide(12)} 地面 GPS 引導線 ${this.guideEnabled ? '開' : '關'}</button>
        <button type="button" class="${this.cpRaceActive ? 'active' : ''}" data-gd-race="1">${ICONS.checkpoint(12)} ${this.cpRaceActive ? '結束環線計時賽' : '啟動環線檢查點賽'}</button>
      </div>
    `;

    this.quickDrawerEl.querySelector<HTMLElement>('[data-gd-close]')!.onclick = () => this.toggleDrawer('none');
    this.quickDrawerEl.querySelectorAll<HTMLButtonElement>('[data-gd-toggle]').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.gdToggle as 'abs' | 'tcs' | 'driftAssist';
        this.carTuning = { ...this.carTuning, [key]: !this.carTuning[key] };
        this.cb.updateCarTuning(this.carTuning);
        this.renderGarageDrawer();
      };
    });
    const stiffEl = this.quickDrawerEl.querySelector<HTMLInputElement>('#v2GdStiff')!;
    const stiffVal = this.quickDrawerEl.querySelector<HTMLElement>('#v2GdStiffVal')!;
    stiffEl.oninput = () => {
      const v = Number(stiffEl.value);
      stiffVal.textContent = `${v}%`;
      this.carTuning = { ...this.carTuning, suspStiffness: v / 100 };
      this.cb.updateCarTuning(this.carTuning);
    };
    const rideEl = this.quickDrawerEl.querySelector<HTMLInputElement>('#v2GdRide')!;
    const rideVal = this.quickDrawerEl.querySelector<HTMLElement>('#v2GdRideVal')!;
    rideEl.oninput = () => {
      const mm = Number(rideEl.value);
      rideVal.textContent = `${mm >= 0 ? `+${mm}` : mm}mm`;
      this.carTuning = { ...this.carTuning, rideHeightOffset: mm / 1000 };
      this.cb.updateCarTuning(this.carTuning);
    };
    this.quickDrawerEl.querySelectorAll<HTMLButtonElement>('[data-gd-paint]').forEach((b) => {
      b.onclick = () => {
        const hex = b.dataset.gdPaint || null;
        this.carTuning = { ...this.carTuning, paintHex: hex };
        this.cb.updateCarTuning(this.carTuning);
        this.renderGarageDrawer();
      };
    });
    this.quickDrawerEl.querySelectorAll<HTMLButtonElement>('[data-gd-rim]').forEach((b) => {
      b.onclick = () => {
        const hex = b.dataset.gdRim || null;
        this.carTuning = { ...this.carTuning, rimHex: hex };
        this.cb.updateCarTuning(this.carTuning);
        this.renderGarageDrawer();
      };
    });
    this.quickDrawerEl.querySelector<HTMLElement>('[data-gd-guide]')!.onclick = () => {
      this.guideEnabled = this.cb.toggleGuideLine();
      this.renderGarageDrawer();
    };
    this.quickDrawerEl.querySelector<HTMLElement>('[data-gd-race]')!.onclick = () => {
      this.cpRaceActive = this.cb.toggleCheckpointRace();
      if (this.cpRaceActive) this.toggleDrawer('none');
      else this.renderGarageDrawer();
    };
  }

  /** 使用 GSAP Timeline 呈現測速照相 / 漂移結算 / 檢查點彈出橫幅 */
  showHorizonBanner(n: HorizonEventNotification): void {
    const icon =
      n.kind === 'speed_trap'
        ? ICONS.speedTrap(14)
        : n.kind === 'drift_finish'
          ? ICONS.drift(14)
          : ICONS.checkpoint(14);
    const starsHtml =
      n.stars > 0
        ? `<div class="hb-stars">${'★'.repeat(n.stars)}${'☆'.repeat(3 - n.stars)}</div>`
        : '';
    this.bannerEl.innerHTML = `
      <div class="hb-kicker">${icon} ${n.title}</div>
      <div class="hb-value">${n.value}</div>
      ${starsHtml}
      <div class="hb-sub">${n.subtitle}</div>
    `;
    this.bannerTl?.kill();
    this.bannerTl = gsap
      .timeline()
      .fromTo(
        this.bannerEl,
        { autoAlpha: 0, y: -24, scale: 0.9 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.34, ease: 'back.out(1.6)' }
      )
      .to(this.bannerEl, { autoAlpha: 0, y: -12, duration: 0.38, delay: 2.7, ease: 'power2.in' });
  }

  /** 使用 GSAP 呈現自由漫遊電台切歌浮卡 */
  showRadioToast(station: RadioStation): void {
    this.radioBtn.classList.toggle('active', station.id !== 'off');
    this.radioToastEl.style.borderLeftColor = station.accent;
    this.radioToastEl.innerHTML = `
      <span style="color:${station.accent}">${ICONS.radio(17)}</span>
      <div>
        <div class="rt-name" style="color:${station.accent}">${station.name}</div>
        <div class="rt-track">${station.track}</div>
      </div>
    `;
    this.radioTl?.kill();
    this.radioTl = gsap
      .timeline()
      .fromTo(
        this.radioToastEl,
        { autoAlpha: 0, x: 28 },
        { autoAlpha: 1, x: 0, duration: 0.28, ease: 'power3.out' }
      )
      .to(this.radioToastEl, { autoAlpha: 0, x: 18, duration: 0.34, delay: 2.8, ease: 'power2.in' });
  }

  updateHorizonHUD(snap: HorizonHudSnapshot | null): void {
    const isDrive = this.currentMode === 'drive' && !this.pureBtn.classList.contains('active');
    if (!snap || !isDrive) {
      this.driftCardEl.classList.add('hidden');
      this.cpCardEl.classList.add('hidden');
      return;
    }
    this.guideEnabled = snap.guideEnabled;
    this.cpRaceActive = snap.checkpoint.active;

    this.driftCardEl.classList.toggle('hidden', !snap.inDriftZone);
    if (snap.inDriftZone) {
      this.driftScoreEl.textContent = snap.driftScore.toLocaleString();
      this.driftComboEl.textContent = `x${snap.driftCombo.toFixed(1)}`;
      this.driftNameEl.textContent = snap.driftZoneName;
    }

    this.cpCardEl.classList.toggle('hidden', !snap.checkpoint.active);
    if (snap.checkpoint.active) {
      this.cpValEl.textContent = `CP ${snap.checkpoint.index + 1}/${snap.checkpoint.total}`;
      this.cpSubEl.textContent = `距離 ${snap.checkpoint.distM} m · ${snap.checkpoint.elapsedSec.toFixed(1)}s`;
    }
  }

  setCarTuning(tuning: CarTuning): void {
    this.carTuning = { ...tuning };
  }

  private renderQuickDrawer(): void {
    const isFlight = this.currentMode === 'flight';
    const vehList = isFlight ? AIRCRAFT_LIST : CAR_LIST;
    const curVeh = isFlight ? this.selectedAircraft : this.selectedCar;
    const swapLabel = isFlight
      ? '🚗 落地換乘跑車漫遊公路 (Tab)'
      : '🚁 原地升空切換直升機／戰機 (Tab)';

    this.quickDrawerEl.innerHTML = `
      <div class="qd-title">
        <span>即時換乘與環線導航</span>
        <button type="button" data-qd-close="1" style="padding:2px 8px;font-size:11px">✕</button>
      </div>
      <button type="button" class="qd-swap-btn" data-qd-swap="1">${swapLabel}</button>
      ${
        isFlight
          ? `<button type="button" class="chip" data-qd-ils="1" style="text-align:center;border-color:rgba(134,239,172,0.5);color:#bbf7d0">🛬 一鍵對準松山 10 跑道五邊進近降落</button>`
          : ''
      }
      <div style="font-size:11px;color:var(--muted)">原地秒換${isFlight ? '機型' : '座駕'}</div>
      <div class="qd-chips">
        ${vehList
          .map(
            (v) =>
              `<button type="button" class="${v.id === curVeh ? 'active' : ''}" data-qd-veh="${v.id}">${v.id === 'tw_taxi' ? '台灣小黃' : v.name.split(' ').slice(0, 2).join(' ')}</button>`
          )
          .join('')}
      </div>
      <div style="font-size:11px;color:var(--muted)">瞬移台灣四大環線景點</div>
      <div class="qd-chips">
        ${LOCATION_ORDER.map(
          (id) =>
            `<button type="button" class="${!isFlight && id === this.currentLoc ? 'active' : ''}" data-qd-loc="${id}">${LOCATIONS[id].name}</button>`
        ).join('')}
      </div>
      <div class="qd-slider-row">
        <span>☀ 亮度</span>
        <input type="range" min="60" max="135" value="${this.brightnessPct}" id="v2QdBright" />
        <span id="v2QdBrightVal">${this.brightnessPct}%</span>
      </div>
    `;

    this.quickDrawerEl.querySelector<HTMLElement>('[data-qd-close]')!.onclick = () => this.toggleDrawer('none');
    this.quickDrawerEl.querySelector<HTMLElement>('[data-qd-swap]')!.onclick = () => {
      this.toggleDrawer('none');
      this.cb.swapAirGround();
    };
    const ilsBtn = this.quickDrawerEl.querySelector<HTMLElement>('[data-qd-ils]');
    if (ilsBtn) {
      ilsBtn.onclick = () => {
        this.toggleDrawer('none');
        this.cb.startFinalApproach();
      };
    }
    this.quickDrawerEl.querySelectorAll<HTMLButtonElement>('[data-qd-veh]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.qdVeh!;
        if (isFlight) {
          this.selectedAircraft = id;
          this.cb.hotSwapVehicle('aircraft', id);
        } else {
          this.selectedCar = id;
          this.cb.hotSwapVehicle('car', id);
        }
        this.renderQuickDrawer();
      };
    });
    this.quickDrawerEl.querySelectorAll<HTMLButtonElement>('[data-qd-loc]').forEach((b) => {
      b.onclick = () => {
        const loc = b.dataset.qdLoc as LocationId;
        this.toggleDrawer('none');
        this.cb.startDrive(loc, this.selectedCar);
      };
    });
    const slider = this.quickDrawerEl.querySelector<HTMLInputElement>('#v2QdBright')!;
    const valEl = this.quickDrawerEl.querySelector<HTMLElement>('#v2QdBrightVal')!;
    slider.oninput = () => {
      this.brightnessPct = Number(slider.value);
      valEl.textContent = `${this.brightnessPct}%`;
      this.cb.setBrightness(this.brightnessPct / 100);
    };
  }

  renderStudioItems(kind: 'car' | 'aircraft'): void {
    const itemsEl = this.q('#v2StudioItems');
    const descEl = this.q('#v2StudioDesc');
    const list = kind === 'car' ? CAR_LIST : AIRCRAFT_LIST;
    const cur = kind === 'car' ? this.selectedCar : this.selectedAircraft;
    itemsEl.innerHTML = list
      .map(
        (it) =>
          `<button type="button" class="${it.id === cur ? 'active' : ''}" data-sid="${it.id}">${it.name}</button>`
      )
      .join('');
    const found = list.find((it) => it.id === cur) ?? list[0];
    descEl.textContent = `${found.description}｜拖拽環視・滾輪縮放`;
    itemsEl.querySelectorAll<HTMLButtonElement>('[data-sid]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.sid!;
        if (kind === 'car') this.selectedCar = id;
        else this.selectedAircraft = id;
        itemsEl.querySelectorAll('[data-sid]').forEach((x) => x.classList.toggle('active', x === b));
        const info = list.find((it) => it.id === id);
        if (info) descEl.textContent = `${info.description}｜拖拽環視・滾輪縮放`;
        this.cb.selectStudioItem(kind, id);
      };
    });
  }

  setMode(mode: AppMode, locationId: LocationId, pureRoam: boolean): void {
    this.currentMode = mode;
    this.currentLoc = locationId;
    const isMenu = mode === 'menu';
    const isStudio = mode === 'studio';
    const isFlight = mode === 'flight';
    const isDrive = mode === 'drive';

    this.toggleDrawer('none');
    this.menuEl.classList.toggle('hidden', !isMenu);
    this.cornerMetaEl.classList.toggle('hidden', !isMenu);
    this.topLeftEl.classList.toggle('hidden', isMenu || pureRoam);
    this.topCapsuleEl.classList.toggle('hidden', isMenu || isStudio);
    this.garageBtn.classList.toggle('hidden', !isDrive);
    this.minimapCardEl.classList.toggle('hidden', !(isFlight || isDrive) || pureRoam);
    this.flightHudEl.classList.toggle('hidden', !isFlight || pureRoam);
    this.driveHudEl.classList.toggle('hidden', !isDrive || pureRoam);
    this.studioBarEl.classList.toggle('hidden', !isStudio);
    this.keyHintEl.classList.toggle('hidden', isMenu || isStudio || pureRoam);
    this.touchPadEl.classList.toggle('hidden', !(isFlight || isDrive) || pureRoam);

    this.modeLabelEl.textContent = isStudio ? '3D 機庫與車庫' : LOCATIONS[locationId].name;
    this.pureBtn.classList.toggle('active', pureRoam);
    this.pureBtn.textContent = pureRoam ? '退出' : '純淨';

    // 依飛行/駕駛更新手機右側觸控按鈕
    const rightEl = this.q('#v2TouchRight');
    if (isFlight) {
      rightEl.innerHTML = `
        <button type="button" class="touch-btn" data-touch="pitchDown">↓</button>
        <button type="button" class="touch-btn" data-touch="pitchUp">↑</button>
        <button type="button" class="touch-btn tall go" data-touch="throttle">推力</button>
      `;
    } else if (isDrive) {
      rightEl.innerHTML = `
        <button type="button" class="touch-btn" data-touch="brake">煞車</button>
        <button type="button" class="touch-btn tall go" data-touch="throttle">油門</button>
      `;
    }

    // 純淨漫遊左下電影地名字幕
    if (pureRoam && (isDrive || isFlight)) {
      const l = LOCATIONS[locationId];
      this.subtitleEl.innerHTML = `<div class="line">— ${l.subtitle}</div><div class="meta">${l.region}</div>`;
      this.subtitleEl.classList.remove('hidden', 'fade');
    } else {
      this.subtitleEl.classList.add('hidden');
    }

    if (isStudio) {
      this.topLeftEl.classList.remove('hidden');
      this.renderStudioItems(this.studioTab);
    }
  }

  updateAtmosphereLabel(id: AtmosphereId): void {
    const p = ATMOSPHERES[id];
    this.atmoBtn.textContent = `${p.icon} ${p.shortName}`;
  }

  updateCameraLabel(mode: CameraMode): void {
    const label = CAMERA_MODES.find((m) => m.id === mode)?.label ?? '追尾';
    this.camBtn.textContent = label;
  }

  updateFlightHUD(
    speedMs: number,
    altM: number,
    headingRad: number,
    pitchRad: number,
    rollRad: number,
    throttle: number,
    gearDown = true
  ): void {
    if (this.currentMode !== 'flight') return;
    this.spdEl.textContent = String(Math.round(speedMs * 1.94384));
    this.altEl.textContent = String(Math.round(altM));
    const hdg = ((Math.round((headingRad * 180) / Math.PI) % 360) + 360) % 360;
    this.hdgEl.textContent = `${String(hdg).padStart(3, '0')}°`;
    this.gearBadgeEl.textContent = gearDown ? 'DN' : 'UP';
    this.gearBadgeEl.style.color = gearDown ? '#86efac' : '#93c5fd';
    this.thrFill.style.width = `${Math.round(throttle * 100)}%`;
    const pitchPx = Math.max(-52, Math.min(52, pitchRad * 110));
    const rollDeg = -(rollRad * 180) / Math.PI;
    this.svgHorizon.setAttribute('transform', `rotate(${rollDeg.toFixed(1)}) translate(0 ${pitchPx.toFixed(1)})`);
  }

  updateDriveHUD(
    speedMs: number,
    gear: number,
    roadName: string,
    rpm = 1200,
    distanceM = 0,
    boosting = false,
    assists?: { absOn: boolean; absLit: boolean; tcsOn: boolean; tcsLit: boolean; drifting: boolean }
  ): void {
    if (this.currentMode !== 'drive') return;
    const kmh = Math.round(Math.abs(speedMs) * 3.6);
    this.carSpdEl.textContent = String(kmh);
    this.carGearEl.textContent = gear < 0 ? 'GEAR R' : `GEAR ${gear}`;
    this.carOdoEl.textContent = `${(distanceM / 1000).toFixed(1)} km`;
    this.carNitroEl.classList.toggle('hidden', !boosting);
    this.ringArc.setAttribute('stroke', boosting ? '#fb923c' : '#f6c968');
    const rpmFrac = Math.max(0.08, Math.min(1, (rpm - 900) / 7000));
    this.rpmFillEl.style.width = `${Math.round(rpmFrac * 100)}%`;
    if (assists) {
      this.absPillEl.className = `assist-pill ${assists.absLit ? 'lit' : assists.absOn ? 'on' : ''}`;
      this.tcsPillEl.className = `assist-pill ${assists.tcsLit ? 'lit' : assists.tcsOn ? 'on' : ''}`;
      this.driftPillEl.className = `assist-pill ${assists.drifting ? 'drift-lit' : ''}`;
    }
    this.carRoadEl.textContent = roadName;
    const frac = Math.min(1, kmh / 280);
    this.ringArc.setAttribute('stroke-dashoffset', String((176 * (1 - frac)).toFixed(1)));
  }

  /** 即時繪製右上角 GPS 環線全景雷達小地圖（清晰呈現完整 14~20km 閉合環線、水系、測速照相、漂移區間與檢查點） */
  updateMinimap(
    px: number,
    pz: number,
    headingRad: number,
    road: RoadPath | null,
    runway?: RunwayDef,
    rivers?: ReadonlyArray<RiverPath>,
    markers?: {
      traps?: ReadonlyArray<SpeedTrapDef>;
      driftZones?: ReadonlyArray<DriftZoneDef>;
      checkpoint?: { active: boolean; nextX: number; nextZ: number };
    }
  ): void {
    if (this.minimapCardEl.classList.contains('hidden')) return;
    const ctx = this.minimapCanvas.getContext('2d');
    if (!ctx) return;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    ctx.clearRect(0, 0, W, H);

    // 雷達極暗海藍底與同心距離環
    ctx.fillStyle = 'rgba(7, 13, 24, 0.86)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (const r of [28, 56]) {
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 計算全局環線包圍盒：完整顯示整條 15~20km 閉合大環線，讓玩家直觀看到整圈環島級路網
    let cx = px;
    let cz = pz;
    let span = this.currentMode === 'flight' ? 9500 : 4800;
    if (road && road.points.length > 2) {
      const b = road.bounds;
      cx = (b.minX + b.maxX) * 0.5;
      cz = (b.minZ + b.maxZ) * 0.5;
      span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.54;
      this.minimapInfoEl.textContent = `${(road.totalLength / 1000).toFixed(1)} km 環線`;
    } else {
      this.minimapInfoEl.textContent = 'RCSS 空域';
    }
    const scale = (W * 0.43) / Math.max(400, span);
    const toX = (wx: number) => W * 0.5 + (wx - cx) * scale;
    const toY = (wz: number) => H * 0.5 + (wz - cz) * scale;

    // 繪製河流與溪流水系（柔和半透明亮藍，呈現基隆河／淡水河／山谷溪流脈絡）
    if (rivers && rivers.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const rv of rivers) {
        if (rv.samples.length < 2) continue;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
        ctx.lineWidth = Math.max(2.4, Math.min(8.5, rv.def.width * scale * 1.15));
        ctx.beginPath();
        for (let i = 0; i < rv.samples.length; i += 2) {
          const sp = rv.samples[i];
          const sx = toX(sp.x);
          const sy = toY(sp.z);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 繪製松山機場跑道
    if (runway) {
      const dx = Math.sin(runway.heading) * runway.length * 0.5;
      const dz = -Math.cos(runway.heading) * runway.length * 0.5;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(toX(runway.centerX - dx), toY(runway.centerZ - dz));
      ctx.lineTo(toX(runway.centerX + dx), toY(runway.centerZ + dz));
      ctx.stroke();
    }

    // 繪製完整閉合大環線公路（跨海高架段顯示亮青色，陸地段顯示暖金色）
    if (road && road.points.length > 2) {
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(246, 201, 104, 0.85)';
      ctx.beginPath();
      for (let i = 0; i < road.points.length; i += 2) {
        const pt = road.points[i];
        const sx = toX(pt.x);
        const sy = toY(pt.z);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      if (road.closed) ctx.closePath();
      ctx.stroke();
    }

    // 繪製測速照相機（桃紅亮點）、漂移區間（琥珀菱形）與檢查點目標（青光圈）
    if (markers?.traps) {
      ctx.fillStyle = '#fb7185';
      for (const tr of markers.traps) {
        ctx.beginPath();
        ctx.arc(toX(tr.x), toY(tr.z), 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (markers?.driftZones) {
      ctx.fillStyle = '#fbbf24';
      for (const dz of markers.driftZones) {
        const dx = toX(dz.x);
        const dy = toY(dz.z);
        ctx.fillRect(dx - 2.5, dy - 2.5, 5, 5);
      }
    }
    if (markers?.checkpoint?.active) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toX(markers.checkpoint.nextX), toY(markers.checkpoint.nextZ), 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 繪製玩家位置與朝向發光箭頭
    const ux = Math.max(10, Math.min(W - 10, toX(px)));
    const uy = Math.max(10, Math.min(H - 10, toY(pz)));
    ctx.save();
    ctx.translate(ux, uy);
    ctx.rotate(headingRad);
    ctx.fillStyle = '#34d399';
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(5.5, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  setSelectedCar(id: string): void {
    this.selectedCar = id;
  }

  setSelectedAircraft(id: string): void {
    this.selectedAircraft = id;
  }

  getSelectedAircraft(): string {
    return this.selectedAircraft;
  }

  getSelectedCar(): string {
    return this.selectedCar;
  }
}
