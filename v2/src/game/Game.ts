// Skybound Air 2.0 主遊戲控制器：狀態機、物理固定步長、場景切換、QA 預設與遙測暴露
import { EngineRenderer } from '../engine/Renderer.ts';
import { AssetStore } from '../engine/Assets.ts';
import { SoundEngine } from '../engine/Audio.ts';
import { HorizonRadio } from '../engine/Radio.ts';
import { World } from '../world/World.ts';
import { StudioShowroom } from '../world/Studio.ts';
import { ATMOSPHERE_ORDER, type AtmosphereId } from '../world/presets.ts';
import type { LocationId } from '../world/locations/defs.ts';
import { getAircraftSpec, getCarSpec } from '../vehicles/catalog.ts';
import { createFlightState, stepFlight, type FlightState } from '../vehicles/FlightModel.ts';
import {
  CAR_FIXED_DT,
  createCarState,
  DEFAULT_CAR_TUNING,
  stepCar,
  type CarState,
  type CarTuning
} from '../vehicles/CarModel.ts';
import { AircraftVisual } from '../vehicles/Aircraft.ts';
import { CarVisual } from '../vehicles/Car.ts';
import { CameraRig } from '../camera/CameraRig.ts';
import { InputManager } from '../input/Input.ts';
import { GameUI, type AppMode } from '../ui/UI.ts';

declare global {
  interface Window {
    __sky?: Record<string, unknown>;
  }
}

export class Game {
  readonly renderer: EngineRenderer;
  readonly assets = new AssetStore();
  readonly audio = new SoundEngine();
  readonly radio = new HorizonRadio();
  readonly world: World;
  readonly studio: StudioShowroom;
  readonly cameraRig = new CameraRig();
  readonly input = new InputManager();
  readonly ui: GameUI;

  private aircraftVisual: AircraftVisual;
  private carVisual: CarVisual;
  private mode: AppMode = 'menu';
  private locationId: LocationId = 'taimali';
  private pureRoam = false;
  private atmoId: AtmosphereId = 'taimali_sunrise';

  private flightState: FlightState | null = null;
  private carState: CarState | null = null;
  private carTuning: CarTuning = { ...DEFAULT_CAR_TUNING };
  private carPaintMap: Record<string, { paintHex: string | null; rimHex: string | null }> = {};
  private carAccum = 0;
  private headlightsManual: boolean | null = null;
  private lastTime = performance.now();
  private readonly errors: string[] = [];

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.renderer = new EngineRenderer(canvas);
    this.world = new World(this.renderer);
    this.studio = new StudioShowroom(this.assets);
    this.renderer.scene.add(this.studio.group);

    this.aircraftVisual = new AircraftVisual(getAircraftSpec('a320neo'));
    this.carVisual = new CarVisual(getCarSpec('gt3rs'));
    this.aircraftVisual.group.visible = false;
    this.carVisual.group.visible = false;
    this.carVisual.fxGroup.visible = false;
    this.renderer.scene.add(this.aircraftVisual.group, this.carVisual.group, this.carVisual.fxGroup);

    this.ui = new GameUI(
      uiRoot,
      {
        startFlight: (id, atmo) => this.startFlight(id, atmo),
        startDrive: (loc, carId) => this.startDrive(loc, carId),
        hotSwapVehicle: (kind, id) => this.hotSwapVehicle(kind, id),
        swapAirGround: () => this.swapAirGround(),
        startFinalApproach: () => this.startFinalApproach(),
        setBrightness: (mult) => this.renderer.setUserBrightness(mult),
        openStudio: (kind) => this.openStudio(kind),
        selectStudioItem: (kind, id) => {
          if (kind === 'car') void this.studio.showCar(getCarSpec(id));
          else void this.studio.showAircraft(getAircraftSpec(id));
        },
        setAtmosphere: (id) => this.applyAtmosphere(id),
        cycleAtmosphere: () => this.cycleAtmosphere(),
        cycleCamera: () => this.cycleCamera(),
        togglePureRoam: () => this.togglePureRoam(),
        setQuality: (q) => {
          this.renderer.applyQuality(q);
          this.world.onQualityChanged();
        },
        toggleMute: () => {
          this.audio.unlock();
          const next = !this.audio.isMuted();
          this.audio.setMuted(next);
          this.radio.setMuted(next);
          return next;
        },
        backToMenu: () => this.enterMenu(),
        updateCarTuning: (tuning) => {
          const curCarId = this.ui.getSelectedCar();
          this.carPaintMap[curCarId] = { paintHex: tuning.paintHex, rimHex: tuning.rimHex };
          this.carTuning = { ...tuning };
          this.carVisual.applyTuning(this.carTuning);
          try {
            localStorage.setItem(
              'skybound_v2_tuning_v2',
              JSON.stringify({
                abs: tuning.abs,
                tcs: tuning.tcs,
                driftAssist: tuning.driftAssist,
                suspStiffness: tuning.suspStiffness,
                rideHeightOffset: tuning.rideHeightOffset,
                paints: this.carPaintMap
              })
            );
          } catch {
            // 忽略隱私模式存儲限制
          }
        },
        toggleGuideLine: () => {
          if (!this.world.horizon) return false;
          this.world.horizon.guideEnabled = !this.world.horizon.guideEnabled;
          return this.world.horizon.guideEnabled;
        },
        toggleCheckpointRace: () => {
          if (!this.world.horizon || !this.carState) return false;
          const started = this.world.horizon.toggleCheckpointRace(this.carState.x, this.carState.z);
          if (started) {
            this.ui.showHorizonBanner({
              kind: 'checkpoint',
              title: '環線檢查點計時賽開始！',
              value: '12 CHECKPOINTS',
              stars: 0,
              subtitle: '跟隨地面發光 GPS 導航線全速衝刺'
            });
          }
          return started;
        },
        cycleRadio: () => {
          this.audio.unlock();
          return this.radio.cycle();
        }
      },
      this.input
    );

    // 載入已保存的車輛改裝與分車獨立塗裝設定
    try {
      const saved = localStorage.getItem('skybound_v2_tuning_v2');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<CarTuning> & {
          paints?: Record<string, { paintHex: string | null; rimHex: string | null }>;
        };
        this.carPaintMap = parsed.paints ?? {};
        this.carTuning = {
          ...DEFAULT_CAR_TUNING,
          abs: parsed.abs ?? DEFAULT_CAR_TUNING.abs,
          tcs: parsed.tcs ?? DEFAULT_CAR_TUNING.tcs,
          driftAssist: parsed.driftAssist ?? DEFAULT_CAR_TUNING.driftAssist,
          suspStiffness: parsed.suspStiffness ?? DEFAULT_CAR_TUNING.suspStiffness,
          rideHeightOffset: parsed.rideHeightOffset ?? DEFAULT_CAR_TUNING.rideHeightOffset
        };
      }
    } catch {
      // 忽略異常快取
    }

    this.input.onCameraCycle = () => this.cycleCamera();
    this.input.onPureRoamToggle = () => {
      if (this.mode === 'flight' || this.mode === 'drive') this.togglePureRoam();
    };
    this.input.onAtmosphereCycle = () => this.cycleAtmosphere();
    this.input.onModeSwap = () => {
      if (this.mode === 'flight' || this.mode === 'drive') this.swapAirGround();
    };
    this.input.onHeadlightToggle = () => {
      if (this.mode === 'drive') {
        const cur = this.headlightsManual ?? this.world.atmosphere.getPreset().carLights;
        this.headlightsManual = !cur;
      }
    };
    this.input.onGearToggle = () => {
      if (this.mode === 'flight' && this.flightState && !this.flightState.onGround) {
        this.flightState.gearDown = !this.flightState.gearDown;
      }
    };
    this.input.onReset = () => {
      if (this.mode === 'flight') this.startFlight(this.ui.getSelectedAircraft(), this.atmoId);
      else if (this.mode === 'drive') this.startDrive(this.locationId, this.ui.getSelectedCar());
    };
    this.input.onRadioCycle = () => {
      if (this.mode === 'flight' || this.mode === 'drive') {
        this.audio.unlock();
        this.ui.showRadioToast(this.radio.cycle());
      }
    };
    this.input.onGuideToggle = () => {
      if (this.mode === 'drive' && this.world.horizon) {
        this.world.horizon.guideEnabled = !this.world.horizon.guideEnabled;
      }
    };
    this.input.onGarageToggle = () => {
      if (this.mode === 'drive') this.ui.toggleDrawer('garage');
    };

    // 攝影棚拖拽環視
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (this.mode === 'studio') {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging || this.mode !== 'studio') return;
      this.studio.drag(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => (dragging = false));
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.mode === 'studio') {
          e.preventDefault();
          this.studio.zoom(e.deltaY);
        }
      },
      { passive: false }
    );

    window.addEventListener('error', (ev) => this.errors.push(String(ev.message)));
    window.addEventListener('unhandledrejection', (ev) => this.errors.push(String(ev.reason)));

    // 處理 QA 預設參數或進入開局首屏
    const qa = new URLSearchParams(window.location.search).get('qa');
    this.applyQaPreset(qa);

    this.exposeTelemetry();
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  private applyQaPreset(qa: string | null): void {
    switch (qa) {
      case 'takeoff':
        this.startFlight('a320neo', 'taimali_sunrise');
        if (this.flightState) {
          this.flightState.throttle = 1.0;
          this.flightState.speed = 54;
        }
        break;
      case 'climb':
        this.startFlight('a320neo', 'wuling_dusk');
        if (this.flightState) {
          // 爬升至 320m 俯瞰松山機場跑道/滑行道（零樹木）、密密麻麻真實 3D 台北建築群與信義 101 摩天樓天際線
          this.flightState.x = -80;
          this.flightState.y = 325;
          this.flightState.z = 260;
          this.flightState.heading = Math.PI * 0.85;
          this.flightState.pitch = 0.04;
          this.flightState.roll = 0.12;
          this.flightState.speed = 118;
          this.flightState.throttle = 0.85;
          this.flightState.onGround = false;
          this.flightState.gearDown = false;
          this.flightState.agl = 320;
        }
        this.cameraRig.mode = 'chase';
        this.ui.updateCameraLabel('chase');
        break;
      case 'taipei_drive':
        this.startDrive('songshan', 'tw_taxi', 'wuling_dusk');
        if (this.carState && this.world.road) {
          const sp = this.world.road.pointAt(this.world.road.totalLength * 0.78);
          const rx = Math.cos(sp.heading);
          const rz = Math.sin(sp.heading);
          this.carState = createCarState(sp.x + rx * 2.6, sp.z + rz * 2.6, sp.heading, (x, z) =>
            this.world.surface.sample(x, z)
          );
          this.carVisual.sync(this.carState, true);
          this.cameraRig.reset();
        }
        break;
      case 'beiyi':
        this.startDrive('beiyi', 'supra', 'taimali_sunrise');
        break;
      case 'suhua':
        this.startDrive('suhua', 'ferrari_296', 'taimali_sunrise');
        break;
      case 'tw136':
        this.startDrive('tw136', 'civic_r', 'wuling_dusk');
        break;
      case 'tw7b':
        this.startDrive('tw7b', 'gt3rs', 'wuling_dusk');
        break;
      case 'wuling':
        this.startDrive('wuling', 'ferrari_296', 'wuling_dusk');
        break;
      case 'jiufen':
        this.startDrive('jiufen', 'supra', 'jiufen_rain_night');
        break;
      case 'taimali':
        this.startDrive('taimali', 'ferrari_296', 'taimali_sunrise');
        this.cameraRig.mode = 'aerial';
        this.ui.updateCameraLabel('aerial');
        break;
      case 'pure':
        this.startDrive('wuling', 'ferrari_296', 'wuling_dusk');
        this.pureRoam = true;
        this.cameraRig.mode = 'front34';
        this.ui.updateCameraLabel('front34');
        this.ui.setMode('drive', 'wuling', true);
        break;
      case 'studio':
        this.openStudio('car');
        break;
      default:
        this.enterMenu();
    }
  }

  enterMenu(): void {
    this.mode = 'menu';
    this.pureRoam = false;
    this.locationId = 'taimali';
    this.studio.exit();
    this.world.root.visible = true;
    this.world.atmosphere.group.visible = true;
    this.aircraftVisual.group.visible = false;
    const sp = this.world.load('taimali', 'taimali_sunrise');
    this.atmoId = 'taimali_sunrise';
    // 在海岸大道右車道上擺放一台超跑作為首屏即時 3D 風景焦點
    const rightX = sp.spawnX + Math.cos(sp.heading) * 2.2;
    const rightZ = sp.spawnZ + Math.sin(sp.heading) * 2.2;
    this.carState = createCarState(rightX, rightZ, sp.heading, (x, z) => this.world.surface.sample(x, z));
    void this.carVisual.loadSpec(getCarSpec('ferrari_296'), this.assets);
    this.carVisual.group.visible = true;
    this.carVisual.sync(this.carState, false);
    this.ui.updateAtmosphereLabel(this.atmoId);
    this.ui.setMode('menu', this.locationId, false);
  }

  startFlight(aircraftId: string, atmo?: AtmosphereId): void {
    this.audio.unlock();
    this.mode = 'flight';
    this.pureRoam = false;
    this.locationId = 'songshan';
    this.studio.exit();
    this.world.root.visible = true;
    this.world.atmosphere.group.visible = true;

    const useAtmo = atmo ?? 'taimali_sunrise';
    this.atmoId = useAtmo;
    const sp = this.world.load('songshan', useAtmo);
    const spec = getAircraftSpec(aircraftId);
    this.flightState = createFlightState(sp.spawnX, sp.spawnY, sp.spawnZ, sp.heading);
    this.carVisual.group.visible = false;
    this.carVisual.fxGroup.visible = false;
    this.aircraftVisual.group.visible = true;
    void this.aircraftVisual.loadSpec(spec, this.assets);
    this.aircraftVisual.sync(this.flightState);

    this.cameraRig.mode = 'chase';
    this.cameraRig.reset();
    this.ui.updateCameraLabel('chase');
    this.ui.updateAtmosphereLabel(useAtmo);
    this.ui.setMode('flight', 'songshan', false);
  }

  startDrive(locationId: LocationId, carId: string, atmo?: AtmosphereId): void {
    this.audio.unlock();
    this.mode = 'drive';
    this.pureRoam = false;
    this.locationId = locationId;
    this.studio.exit();
    this.world.root.visible = true;
    this.world.atmosphere.group.visible = true;

    const sp = this.world.load(locationId, atmo, 'road');
    this.atmoId = this.world.atmosphere.getPreset().id;
    const spec = getCarSpec(carId);
    // 台灣靠右行駛：出生點沿路面右法線偏移 2.15m，不騎雙黃線
    const rx = Math.cos(sp.heading);
    const rz = Math.sin(sp.heading);
    this.carState = createCarState(sp.spawnX + rx * 2.15, sp.spawnZ + rz * 2.15, sp.heading, (x, z) =>
      this.world.surface.sample(x, z, this.world.atmosphere.getPreset().wetness)
    );
    this.headlightsManual = null;
    this.carAccum = 0;
    this.aircraftVisual.group.visible = false;
    this.carVisual.group.visible = true;
    this.carVisual.fxGroup.visible = true;
    this.syncTuningForCar(carId);
    void this.carVisual.loadSpec(spec, this.assets);
    this.carVisual.sync(this.carState, this.world.atmosphere.getPreset().carLights);

    this.cameraRig.mode = 'chase';
    this.cameraRig.reset();
    this.ui.updateCameraLabel('chase');
    this.ui.updateAtmosphereLabel(this.atmoId);
    this.ui.setMode('drive', locationId, false);
  }

  openStudio(kind: 'car' | 'aircraft'): void {
    this.mode = 'studio';
    this.pureRoam = false;
    this.world.root.visible = false;
    this.world.atmosphere.group.visible = false;
    this.aircraftVisual.group.visible = false;
    this.carVisual.group.visible = false;
    this.carVisual.fxGroup.visible = false;
    this.studio.enter(this.renderer.scene, this.renderer.pmrem);
    this.renderer.setExposure(0.8);
    this.renderer.setBloom(0.03, 1.55);
    if (kind === 'car') void this.studio.showCar(getCarSpec(this.ui.getSelectedCar()));
    else void this.studio.showAircraft(getAircraftSpec(this.ui.getSelectedAircraft()));
    this.ui.setMode('studio', this.locationId, false);
  }

  applyAtmosphere(id: AtmosphereId): void {
    this.atmoId = id;
    if (this.mode !== 'studio') this.world.applyAtmosphere(id);
    this.ui.updateAtmosphereLabel(id);
  }

  cycleAtmosphere(): void {
    const idx = ATMOSPHERE_ORDER.indexOf(this.atmoId);
    const next = ATMOSPHERE_ORDER[(idx + 1) % ATMOSPHERE_ORDER.length];
    this.applyAtmosphere(next);
  }

  cycleCamera(): void {
    const mode = this.cameraRig.cycle();
    this.ui.updateCameraLabel(mode);
  }

  togglePureRoam(): void {
    this.pureRoam = !this.pureRoam;
    this.ui.setMode(this.mode, this.locationId, this.pureRoam);
  }

  private syncTuningForCar(carId: string): void {
    const paint = this.carPaintMap[carId] ?? { paintHex: null, rimHex: null };
    this.carTuning = {
      ...this.carTuning,
      paintHex: paint.paintHex,
      rimHex: paint.rimHex
    };
    this.ui.setCarTuning(this.carTuning);
    this.carVisual.applyTuning(this.carTuning);
  }

  /** 遊玩中無縫秒換座駕或機型（保留當前位置、朝向與速度，無需退回選單） */
  hotSwapVehicle(kind: 'car' | 'aircraft', id: string): void {
    if (kind === 'car' && this.mode === 'drive') {
      this.syncTuningForCar(id);
      void this.carVisual.loadSpec(getCarSpec(id), this.assets);
    } else if (kind === 'aircraft' && this.mode === 'flight') {
      void this.aircraftVisual.loadSpec(getAircraftSpec(id), this.assets);
    }
  }

  /** 陸空無縫一鍵換乘（Tab 鍵）：開車時原地升空駕駛直升機俯瞰環線，飛行時隨時落地換乘跑車馳騁 */
  swapAirGround(): void {
    this.audio.unlock();
    if (this.mode === 'drive' && this.carState) {
      const cx = this.carState.x;
      const cy = this.carState.y;
      const cz = this.carState.z;
      const hdg = this.carState.heading;
      this.mode = 'flight';
      this.pureRoam = false;
      this.ui.setSelectedAircraft('h145');
      const spec = getAircraftSpec('h145');
      this.flightState = createFlightState(cx, cy + 48, cz, hdg);
      this.flightState.onGround = false;
      this.flightState.throttle = 0.56;
      this.flightState.speed = 32;
      this.flightState.agl = 48;
      this.carVisual.group.visible = false;
      this.carVisual.fxGroup.visible = false;
      this.aircraftVisual.group.visible = true;
      void this.aircraftVisual.loadSpec(spec, this.assets);
      this.aircraftVisual.sync(this.flightState);
      this.cameraRig.mode = 'chase';
      this.cameraRig.reset();
      this.ui.updateCameraLabel('chase');
      this.ui.setMode('flight', this.locationId, false);
    } else if (this.mode === 'flight' && this.flightState) {
      let tx = this.flightState.x;
      let tz = this.flightState.z;
      let th = this.flightState.heading;
      if (this.world.road) {
        const near = this.world.road.queryNearest(tx, tz, 24000);
        if (near) {
          const pt = this.world.road.pointAt(near.s);
          tx = pt.x + Math.cos(pt.heading) * 2.2;
          tz = pt.z + Math.sin(pt.heading) * 2.2;
          th = pt.heading;
        }
      }
      this.mode = 'drive';
      this.pureRoam = false;
      this.headlightsManual = null;
      const spec = getCarSpec(this.ui.getSelectedCar());
      this.carState = createCarState(tx, tz, th, (x, z) =>
        this.world.surface.sample(x, z, this.world.atmosphere.getPreset().wetness)
      );
      this.carState.speed = 18;
      this.aircraftVisual.group.visible = false;
      this.carVisual.group.visible = true;
      this.carVisual.fxGroup.visible = true;
      this.syncTuningForCar(spec.id);
      void this.carVisual.loadSpec(spec, this.assets);
      this.carVisual.sync(this.carState, this.world.atmosphere.getPreset().carLights);
      this.cameraRig.mode = 'chase';
      this.cameraRig.reset();
      this.ui.updateCameraLabel('chase');
      this.ui.setMode('drive', this.locationId, false);
    }
  }

  /** 一鍵對準松山機場 10 跑道五邊進近降落下滑道 */
  startFinalApproach(): void {
    if (this.locationId !== 'songshan') {
      this.startFlight(this.ui.getSelectedAircraft(), this.atmoId);
    }
    const rw = this.world.def.runway;
    if (!rw || !this.flightState) return;
    const fx = Math.sin(rw.heading);
    const fz = -Math.cos(rw.heading);
    this.flightState.x = rw.centerX - fx * 2650;
    this.flightState.z = rw.centerZ - fz * 2650;
    this.flightState.y = rw.elevation + 165;
    this.flightState.heading = rw.heading;
    this.flightState.pitch = -0.045;
    this.flightState.roll = 0;
    this.flightState.speed = 72;
    this.flightState.vy = -3.4;
    this.flightState.throttle = 0.36;
    this.flightState.onGround = false;
    this.flightState.gearDown = true;
    this.flightState.agl = 165;
    this.cameraRig.mode = 'chase';
    this.cameraRig.reset();
    this.ui.updateCameraLabel('chase');
  }

  private frame(now: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.mode === 'menu' && this.carState) {
      this.cameraRig.updateMenuBackdrop(
        this.renderer.camera,
        this.carState.x,
        this.carState.y,
        this.carState.z,
        15.5,
        4.6,
        dt
      );
      this.world.update(this.carState.x, this.carState.y, this.carState.z, 6, dt);
      this.renderer.setSpeedEffect(0, 0);
      this.ui.updateHorizonHUD(null);
      this.audio.update({
        mode: 'menu',
        throttle: 0,
        speedMs: 0,
        rpmRatio: 0,
        rain: this.world.atmosphere.getPreset().rain
      });
    } else if (this.mode === 'flight' && this.flightState) {
      const fIn = this.input.readFlight();
      const spec = getAircraftSpec(this.ui.getSelectedAircraft());
      stepFlight(
        this.flightState,
        spec,
        fIn,
        (x, z) => this.world.surface.sample(x, z).y,
        dt
      );
      this.aircraftVisual.sync(this.flightState);
      this.cameraRig.updateFlight(
        this.renderer.camera,
        this.flightState,
        spec,
        (x, z) => this.world.surface.sample(x, z).y,
        dt
      );
      this.world.update(this.flightState.x, this.flightState.y, this.flightState.z, this.flightState.agl, dt);
      const airBlur = Math.max(0, Math.min(0.45, (this.flightState.speed - 95) / 170));
      this.renderer.setSpeedEffect(airBlur, 0);
      this.ui.updateHorizonHUD(null);
      this.ui.updateFlightHUD(
        this.flightState.speed,
        this.flightState.agl,
        this.flightState.heading,
        this.flightState.pitch,
        this.flightState.roll,
        this.flightState.throttle,
        this.flightState.gearDown
      );
      this.ui.updateMinimap(
        this.flightState.x,
        this.flightState.z,
        this.flightState.heading,
        this.world.road,
        this.world.def.runway,
        this.world.rivers
      );
      this.audio.update({
        mode: 'flight',
        throttle: this.flightState.throttle,
        speedMs: this.flightState.speed,
        rpmRatio: this.flightState.throttle,
        rain: this.world.atmosphere.getPreset().rain
      });
    } else if (this.mode === 'drive' && this.carState) {
      const cIn = this.input.readCar();
      const spec = getCarSpec(this.ui.getSelectedCar());
      const wetness = this.world.atmosphere.getPreset().wetness;
      this.carAccum = Math.min(0.08, this.carAccum + dt);
      while (this.carAccum >= CAR_FIXED_DT) {
        stepCar(
          this.carState,
          spec,
          cIn,
          (x, z) => this.world.surface.sample(x, z, wetness),
          CAR_FIXED_DT,
          this.carTuning
        );
        this.carAccum -= CAR_FIXED_DT;
      }
      this.input.rumble(this.carState.rumbleStrength);

      const lightsOn = this.headlightsManual ?? this.world.atmosphere.getPreset().carLights;
      this.carVisual.sync(this.carState, lightsOn, dt);
      this.cameraRig.updateCar(
        this.renderer.camera,
        this.carState,
        (x, z) => this.world.surface.sample(x, z).y,
        dt
      );
      this.world.update(this.carState.x, this.carState.y, this.carState.z, 2, dt);

      const kmh = Math.abs(this.carState.speed) * 3.6;
      const speedBlur = Math.max(0, Math.min(1, (kmh - 105) / 165)) + (this.carState.boosting ? 0.28 : 0);
      this.renderer.setSpeedEffect(speedBlur, this.carState.boosting ? 0.85 : 0);

      const hSnap = this.world.horizon
        ? this.world.horizon.update(
            this.carState.x,
            this.carState.z,
            this.carState.heading,
            this.carState.speed,
            this.carState.drifting,
            this.carState.driftAngleDeg,
            dt,
            (n) => this.ui.showHorizonBanner(n)
          )
        : null;
      this.ui.updateHorizonHUD(hSnap);

      this.ui.updateDriveHUD(
        this.carState.speed,
        this.carState.gear,
        this.carState.roadName,
        this.carState.rpm,
        this.carState.distanceM,
        this.carState.boosting,
        {
          absOn: this.carTuning.abs,
          absLit: this.carState.absActive,
          tcsOn: this.carTuning.tcs,
          tcsLit: this.carState.tcsActive,
          drifting: this.carState.drifting
        }
      );
      this.ui.updateMinimap(
        this.carState.x,
        this.carState.z,
        this.carState.heading,
        this.world.road,
        this.world.def.runway,
        this.world.rivers,
        this.world.horizon
          ? {
              traps: this.world.horizon.traps,
              driftZones: this.world.horizon.driftZones,
              checkpoint: hSnap?.checkpoint
            }
          : undefined
      );
      this.audio.update({
        mode: 'drive',
        throttle: cIn.throttle,
        speedMs: Math.abs(this.carState.speed),
        rpmRatio: (this.carState.rpm - 1100) / 7000,
        rain: this.world.atmosphere.getPreset().rain,
        driftIntensity: this.carState.driftIntensity
      });
    } else if (this.mode === 'studio') {
      this.renderer.setSpeedEffect(0, 0);
      this.ui.updateHorizonHUD(null);
      this.studio.update(dt);
      this.cameraRig.updateStudio(
        this.renderer.camera,
        this.studio.yaw,
        this.studio.pitch,
        this.studio.distance,
        this.studio.targetY
      );
    }

    this.renderer.render(dt);
    requestAnimationFrame((t) => this.frame(t));
  }

  private exposeTelemetry(): void {
    const self = this;
    window.__sky = {
      get mode() { return self.mode; },
      get location() { return self.locationId; },
      get atmosphere() { return self.atmoId; },
      get pureRoam() { return self.pureRoam; },
      get fps() { return self.renderer.getFps(); },
      get draw() { return self.renderer.getDrawStats(); },
      get agl() { return self.flightState ? Number(self.flightState.agl.toFixed(1)) : 0; },
      get speedKmh() {
        return self.mode === 'drive' && self.carState
          ? Math.round(Math.abs(self.carState.speed) * 3.6)
          : self.flightState
            ? Math.round(self.flightState.speed * 3.6)
            : 0;
      },
      get wheelGap() { return self.carState ? self.carState.wheelGap : 0; },
      get onRoad() { return self.carState ? self.carState.onRoad : false; },
      get cityTiles() { return self.world.getCityTileCount(); },
      get errors() { return self.errors.slice(); },
      // 供 QA 測試調用的便捷介面
      go: (qa: string) => self.applyQaPreset(qa),
      setCam: (m: 'chase' | 'cockpit' | 'aerial' | 'front34' | 'low') => {
        self.cameraRig.mode = m;
        self.ui.updateCameraLabel(m);
      }
    };
  }
}
