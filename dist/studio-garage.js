'use strict';
/**
 * SKYBOUND AIR — 3D Automotive Photography Studio Garage (`window.SkyboundStudioGarage`)
 * Dedicated studio showroom with cyclorama lighting, clamped drag/pinch orbit,
 * confirm-before-save paint preview, "使用這台車" selection, and automatic 2D spec fallback
 * when WebGL is unavailable.
 */
(function (root) {
  const SELECTED_CAR_KEY = 'skybound.selectedCar';
  const PAINT_KEY_PREFIX = 'skybound.carPaint.';

  const PAINT_SWATCHES = Object.freeze([
    { id: 'stock', label: '原廠塗裝', hex: null },
    { id: 'arctic_white', label: '極地白', hex: '#E8EEF5' },
    { id: 'graphite_slate', label: '航空石墨灰', hex: '#384657' },
    { id: 'taiwan_sky', label: '晴空藍', hex: '#3D8BC9' },
    { id: 'crimson_sport', label: '競速紅', hex: '#C63637' },
    { id: 'sunburst_amber', label: '琥珀金', hex: '#D99B38' },
    { id: 'emerald_gt', label: '山林深綠', hex: '#1F5C48' }
  ]);

  const DEFAULT_CARS = [
    { id: 'gt3rs', name: 'Porsche 911 GT3 RS (992)', category: '賽道跑車', topSpeedKmh: 296, zeroToHundredS: 3.2, drivetrain: 'RR 後驅', powerHp: 518, defaultColor: '#D6DEE8' },
    { id: 'tw_police', name: '國道紅斑馬警車 (BMW 530i)', category: '國道巡邏車', topSpeedKmh: 250, zeroToHundredS: 6.1, drivetrain: 'RWD 後驅', powerHp: 252, defaultColor: '#E9EEF4' },
    { id: 'ranger_raptor', name: 'Ford Ranger Raptor 越野皮卡', category: '全地形皮卡', topSpeedKmh: 180, zeroToHundredS: 7.4, drivetrain: '4WD 四驅', powerHp: 292, defaultColor: '#C9632B' },
    { id: 'skyline_gtr', name: '日系雙門 GT 跑車', category: '街道性能車', topSpeedKmh: 278, zeroToHundredS: 3.9, drivetrain: 'AWD 四驅', powerHp: 480, defaultColor: '#2B6CB0' },
    { id: 'ev_sedan', name: '純電性能房車', category: '都會純電', topSpeedKmh: 240, zeroToHundredS: 3.5, drivetrain: 'AWD 雙馬達', powerHp: 460, defaultColor: '#364556' }
  ];

  const state = {
    open: false,
    cars: [],
    index: 0,
    previewPaintId: 'stock',
    savedPaintId: 'stock',
    use2DFallback: false,
    renderer: null,
    scene: null,
    camera: null,
    carGroup: null,
    bodyMat: null,
    rafId: 0,
    orbit: { yaw: 2.52, pitch: 0.18, distance: 6.35, targetY: 0.66 },
    dragging: false,
    lastX: 0,
    lastY: 0,
    pinchDist: 0,
    lastFocused: null
  };

  function readLS(key, fallback) {
    try { return root.localStorage?.getItem(key) || fallback; } catch (_) { return fallback; }
  }
  function writeLS(key, value) {
    try { root.localStorage?.setItem(key, String(value)); } catch (_) {}
  }

  function getCatalog() {
    const raw = root.SkyboundGroundExplorer?.REAL_CARS;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((c, idx) => ({
        id: c.id || `car_${idx}`,
        name: c.name || c.label || c.id || `車輛 ${idx + 1}`,
        category: c.category || c.role || '公路載具',
        topSpeedKmh: Number(c.topSpeedKmh || c.maxSpeedKmh || Math.round((c.maxSpeed || 62) * 3.6)),
        zeroToHundredS: Number(c.zeroToHundredS || 5.2),
        drivetrain: c.drivetrain || 'RWD / AWD',
        powerHp: Number(c.powerHp || 320),
        defaultColor: typeof c.color === 'number'
          ? '#' + c.color.toString(16).padStart(6, '0')
          : (c.defaultColor || '#CBD5E1')
      }));
    }
    return DEFAULT_CARS.slice();
  }

  function getCurrentCar() {
    return state.cars[state.index] || state.cars[0] || DEFAULT_CARS[0];
  }

  function resolvePaintHex(car, paintId) {
    const sw = PAINT_SWATCHES.find((s) => s.id === paintId);
    if (sw && sw.hex) return sw.hex;
    return car?.defaultColor || '#CBD5E1';
  }

  function ensureStyles() {
    if (typeof document === 'undefined' || document.getElementById('skyboundStudioGarageCss')) return;
    const style = document.createElement('style');
    style.id = 'skyboundStudioGarageCss';
    style.textContent = `
      #skyboundStudioGarage {
        position: fixed; inset: 0; z-index: 9500;
        display: flex; align-items: center; justify-content: center;
        background: rgba(5, 10, 18, 0.86);
        backdrop-filter: blur(12px);
        color: #EDF3FA;
        font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei UI", system-ui, sans-serif;
      }
      #skyboundStudioGarage[hidden] { display: none !important; }
      .sg-shell {
        width: min(1120px, calc(100vw - 24px));
        height: min(680px, calc(100vh - 24px));
        background: #080E18;
        border: 1px solid #263549;
        border-radius: 16px;
        display: grid;
        grid-template-rows: auto minmax(0, 1fr) auto;
        overflow: hidden;
        box-shadow: 0 24px 64px rgba(0,0,0,0.65);
      }
      .sg-top {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 12px 18px; border-bottom: 1px solid #263549; background: #101B2B;
      }
      .sg-top-title { font-size: 16px; font-weight: 700; display: flex; align-items: center; gap: 10px; }
      .sg-badge {
        font-size: 11.5px; padding: 3px 9px; border-radius: 999px;
        background: rgba(115, 204, 242, 0.14); border: 1px solid rgba(115, 204, 242, 0.35); color: #73CCF2;
      }
      .sg-main {
        display: grid; grid-template-columns: minmax(0, 1fr) 310px; min-height: 0;
      }
      .sg-viewport {
        position: relative; background: radial-gradient(circle at 50% 38%, #1B293D 0%, #090F1A 75%);
        overflow: hidden; touch-action: none; cursor: grab;
      }
      .sg-viewport:active { cursor: grabbing; }
      .sg-viewport canvas { width: 100%; height: 100%; display: block; }
      .sg-viewport-hint {
        position: absolute; left: 14px; bottom: 12px;
        font-size: 12px; color: #9BACBF;
        background: rgba(8,14,24,0.72); border: 1px solid #263549; border-radius: 8px; padding: 5px 10px;
        pointer-events: none;
      }
      .sg-2d-fallback {
        width: 100%; height: 100%; display: flex; flex-direction: column;
        align-items: center; justify-content: center; gap: 14px; padding: 24px; text-align: center;
      }
      .sg-sidebar {
        padding: 16px; border-left: 1px solid #263549; background: #101B2B;
        display: flex; flex-direction: column; gap: 14px; overflow-y: auto;
      }
      .sg-car-name { font-size: 17px; font-weight: 700; margin: 0; }
      .sg-car-cat { font-size: 12px; color: #73CCF2; }
      .sg-specs {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
      }
      .sg-spec-box {
        background: #080E18; border: 1px solid #263549; border-radius: 8px; padding: 8px 10px;
      }
      .sg-spec-box span { display: block; font-size: 11px; color: #9BACBF; }
      .sg-spec-box strong { font-size: 14px; font-variant-numeric: tabular-nums; }
      .sg-swatches { display: flex; flex-wrap: wrap; gap: 8px; }
      .sg-swatch {
        width: 30px; height: 30px; border-radius: 50%; border: 2px solid #263549; cursor: pointer;
        position: relative;
      }
      .sg-swatch.is-selected { border-color: #F2B658; box-shadow: 0 0 0 2px rgba(242,182,88,0.35); }
      .sg-paint-note { font-size: 12px; color: #9BACBF; line-height: 1.45; }
      .sg-bottom {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 12px 18px; border-top: 1px solid #263549; background: #0B1320; flex-wrap: wrap;
      }
      .sg-btn {
        min-height: 38px; padding: 0 14px; border-radius: 8px; border: 1px solid #263549;
        background: #142236; color: #EDF3FA; font-size: 13px; font-weight: 600; cursor: pointer;
      }
      .sg-btn-primary { background: #F2B658; border-color: #F2B658; color: #080E18; font-weight: 700; }
      .sg-btn-accent { background: rgba(115,204,242,0.16); border-color: #73CCF2; color: #EDF3FA; }
      @media (max-width: 540px) {
        .sg-top {flex-wrap:wrap;gap:8px;padding:9px 12px;}
        .sg-top-title {font-size:14px;}
        .sg-top .sg-btn,.sg-bottom .sg-btn {font-size:12px;padding:0 9px;white-space:nowrap;}
        .sg-viewport-hint {font-size:10px;}
      }
      @media (max-width: 820px) {
        .sg-main { grid-template-columns: 1fr; grid-template-rows: 260px minmax(0, 1fr); }
        .sg-sidebar { border-left: 0; border-top: 1px solid #263549; }
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function buildProceduralCarMesh(THREE, car, paintHex) {
    const group = new THREE.Group();
    const isPickup = /raptor|truck|suv/i.test(car.id + ' ' + car.category);
    const isSports = /gt3|gtr|ferrari|sport/i.test(car.id + ' ' + car.category);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(paintHex),
      roughness: 0.24,
      metalness: 0.52
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x162433,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.72
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x181c20,
      roughness: 0.88,
      metalness: 0.04
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xd0d8e0,
      roughness: 0.25,
      metalness: 0.82
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1b222c,
      roughness: 0.62,
      metalness: 0.18
    });
    const headLightMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff });
    const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

    const wheelRadius = isPickup ? 0.42 : 0.34;
    const bodyW = isPickup ? 2.02 : 1.92;
    const bodyL = isPickup ? 5.15 : 4.52;
    const chassisY = wheelRadius + (isPickup ? 0.34 : 0.22);

    // Lower body
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(bodyW, isPickup ? 0.66 : 0.52, bodyL), bodyMat);
    lowerBody.position.set(0, chassisY + 0.14, 0);
    lowerBody.castShadow = true;
    group.add(lowerBody);

    // Front splitter / bumper trim
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.96, 0.12, 0.22), trimMat);
    frontLip.position.set(0, chassisY - 0.1, bodyL * 0.5);
    group.add(frontLip);

    // Greenhouse cabin
    const cabinL = isPickup ? 2.15 : 2.18;
    const cabinH = isPickup ? 0.62 : (isSports ? 0.44 : 0.54);
    const cabinZ = isPickup ? 0.28 : -0.18;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.84, cabinH, cabinL), glassMat);
    cabin.position.set(0, chassisY + 0.4 + cabinH * 0.45, cabinZ);
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.82, 0.08, cabinL * 0.92), bodyMat);
    roof.position.set(0, chassisY + 0.4 + cabinH * 0.92, cabinZ);
    group.add(roof);

    // Sports rear wing
    if (isSports) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.92, 0.05, 0.28), trimMat);
      wing.position.set(0, chassisY + 0.62, -bodyL * 0.44);
      group.add(wing);
      for (const sx of [-0.52, 0.52]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.18), trimMat);
        strut.position.set(sx, chassisY + 0.48, -bodyL * 0.44);
        group.add(strut);
      }
    }

    // Headlights & taillights
    for (const sx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.06), headLightMat);
      hl.position.set(sx, chassisY + 0.18, bodyL * 0.5 + 0.01);
      group.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.06), tailLightMat);
      tl.position.set(sx, chassisY + 0.2, -bodyL * 0.5 - 0.01);
      group.add(tl);
    }

    // 4 wheels strictly flush to y = 0
    const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 24);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.64, wheelRadius * 0.64, 0.29, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const zAxle = bodyL * 0.31;
    const xAxle = bodyW * 0.47;
    for (const wx of [-xAxle, xAxle]) {
      for (const wz of [-zAxle, zAxle]) {
        const tire = new THREE.Mesh(wheelGeo, rubberMat);
        tire.position.set(wx, wheelRadius, wz);
        tire.castShadow = true;
        group.add(tire);
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.position.set(wx, wheelRadius, wz);
        group.add(rim);
      }
    }

    state.bodyMat = bodyMat;
    return group;
  }

  function initStudio3D(viewportEl) {
    disposeStudio3D();
    const THREE = root.THREE;
    const forceNoWebgl = (() => {
      try { return new URLSearchParams(root.location?.search || '').get('qaForceNoWebgl') === '1'; } catch (_) { return false; }
    })();
    if (!THREE || forceNoWebgl) {
      state.use2DFallback = true;
      render2DFallback(viewportEl);
      return;
    }

    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      renderer.setSize(viewportEl.clientWidth || 640, viewportEl.clientHeight || 420, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      if (renderer.outputColorSpace !== undefined && THREE.SRGBColorSpace) {
        renderer.outputColorSpace = THREE.SRGBColorSpace;
      }

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0c1320);

      // 生成商业汽车棚拍灯箱 PMREM 环境反射贴图，让 Clearcoat 金属漆拥有真实展厅柔光带反射
      if (THREE.PMREMGenerator) {
        try {
          const envScene = new THREE.Scene();
          envScene.background = new THREE.Color(0x131c2b);
          const overheadStripL = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 2.2),
            new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
          );
          overheadStripL.position.set(-3.2, 6.2, 0);
          overheadStripL.rotation.set(Math.PI / 2, 0, 0);
          envScene.add(overheadStripL);
          const overheadStripR = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 2.2),
            new THREE.MeshBasicMaterial({ color: 0xe6f2ff, side: THREE.DoubleSide })
          );
          overheadStripR.position.set(3.2, 6.2, 0);
          overheadStripR.rotation.set(Math.PI / 2, 0, 0);
          envScene.add(overheadStripR);
          const sideWarm = new THREE.Mesh(
            new THREE.PlaneGeometry(12, 3.2),
            new THREE.MeshBasicMaterial({ color: 0xffd7a8, side: THREE.DoubleSide })
          );
          sideWarm.position.set(8.0, 2.2, -2.0);
          sideWarm.rotation.y = -Math.PI / 2;
          envScene.add(sideWarm);
          const sideCool = new THREE.Mesh(
            new THREE.PlaneGeometry(12, 3.2),
            new THREE.MeshBasicMaterial({ color: 0x9bd0ff, side: THREE.DoubleSide })
          );
          sideCool.position.set(-8.0, 2.2, 2.0);
          sideCool.rotation.y = Math.PI / 2;
          envScene.add(sideCool);
          const pmrem = new THREE.PMREMGenerator(renderer);
          state.studioEnv = pmrem.fromScene(envScene, 0.04);
          scene.environment = state.studioEnv.texture;
          envScene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
          pmrem.dispose();
        } catch (_) {}
      }

      const camera = new THREE.PerspectiveCamera(
        36,
        Math.max(1, viewportEl.clientWidth || 640) / Math.max(1, viewportEl.clientHeight || 420),
        0.1,
        120
      );

      // Seamless curved sweep with a broad rear pool of reflected light.
      const profile=[new THREE.Vector2(.001,0),new THREE.Vector2(6,0)];
      for(let n=1;n<=24;n++){
        const a=n*Math.PI/48;
        profile.push(new THREE.Vector2(6+3*Math.sin(a),3-3*Math.cos(a)));
      }
      profile.push(new THREE.Vector2(9,19));
      const floor=new THREE.Mesh(new THREE.LatheGeometry(profile,96),
        new THREE.MeshStandardMaterial({color:0x515964,roughness:.56,metalness:.08,side:THREE.DoubleSide,envMapIntensity:.48}));
      scene.add(floor);
      const pool=new THREE.SpotLight(0xffead4,65,20,.89,.94,1.6);
      pool.position.set(-2,5,0);pool.target.position.set(0,1,7);
      scene.add(pool,pool.target);
      state.contact=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,
        vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec2 st;
        void main(){
          vec2 p=abs(st*2.-1.);
          float d=length(p*p);
          float soft=1.-smoothstep(.18,.97,d);
          float tire=1.-smoothstep(.01,.16,length((p-vec2(.61,.435))*vec2(1.,1.7)));
          gl_FragColor=vec4(.006,.009,.015,min(.97,soft*.79+tire*.46));
        }`
      }));
      state.contact.rotation.x=-Math.PI/2;
      state.contact.position.y=.009;
      scene.add(state.contact);
      // 商业汽车展厅三点布光
      scene.add(new THREE.HemisphereLight(0xe4edff, 0x493e38, .85));
      const keyLight = new THREE.DirectionalLight(0xfff7ec, 2.25);
      keyLight.position.set(5.5, 8.2, 6.0);
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0xbad8ff, .64);
      fillLight.position.set(-6.5, 4.5, 4.0);
      scene.add(fillLight);
      const rimLight = new THREE.DirectionalLight(0xffdfb5, 1.65);
      rimLight.position.set(0, 4.2, -7.5);
      scene.add(rimLight);

      viewportEl.innerHTML = '';
      viewportEl.appendChild(renderer.domElement);
      const hint = document.createElement('div');
      hint.className = 'sg-viewport-hint';
      hint.textContent = '拖曳旋轉 · 雙指縮放 · 全螢幕時雙擊返回';
      viewportEl.appendChild(hint);

      state.renderer = renderer;
      state.scene = scene;
      state.camera = camera;
      state.use2DFallback = false;

      rebuildCar3D();
      if(root.ResizeObserver){
        state.resizeObserver=new ResizeObserver(()=>{
          const w=viewportEl.clientWidth,h=viewportEl.clientHeight;
          if(!w||!h||state.renderer!==renderer)return;
          renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
        });
        state.resizeObserver.observe(viewportEl);
      }
      startStudioLoop();
    } catch (_) {
      state.use2DFallback = true;
      render2DFallback(viewportEl);
    }
  }

  function render2DFallback(viewportEl) {
    if (!viewportEl) return;
    const car = getCurrentCar();
    const hex = resolvePaintHex(car, state.previewPaintId);
    viewportEl.innerHTML = `
      <div class="sg-2d-fallback">
        <div style="width:180px;height:68px;border-radius:24px 36px 14px 14px;background:${hex};border:2px solid #73CCF2;box-shadow:0 12px 28px rgba(0,0,0,0.45);"></div>
        <div style="font-size:15px;font-weight:700;">${car.name}</div>
        <div style="font-size:12.5px;color:#9BACBF;max-width:360px;line-height:1.5;">
          目前環境未啟用 WebGL 3D，已自動切換為 2D 規格與烤漆預覽模式。您仍可正常切換車輛、預覽烤漆並點選「使用這台車」。
        </div>
      </div>`;
  }

  function rebuildCar3D() {
    const car = getCurrentCar();
    const hex = resolvePaintHex(car, state.previewPaintId);
    if (state.use2DFallback || !state.scene || !root.THREE) {
      const vp = document.getElementById('sgViewport');
      if (vp) render2DFallback(vp);
      return;
    }
    if (state.carGroup) {
      releaseStudioCar();
      state.carGroup = null;
    }
    state.carGroup = buildProceduralCarMesh(root.THREE, car, hex);
    if (!state.carGroup.userData) state.carGroup.userData = {};
    state.carGroup.userData.livePaintColor = hex;
    if (root.SkyboundVehicles && typeof root.SkyboundVehicles.attachGlbSupercarUpgrade === 'function') {
      root.SkyboundVehicles.attachGlbSupercarUpgrade(root.THREE, state.carGroup, {
        ...car,
        color: hex
      });
    }
    state.scene.add(state.carGroup);
    state.fitDone=false;
    const size=new root.THREE.Box3().setFromObject(state.carGroup).getSize(new root.THREE.Vector3());
    state.contact.scale.set(Math.max(1,size.x)*1.43,Math.max(2,size.z)*1.38,1);
  }

  function updateStudioCamera() {
    if (!state.camera) return;
    const { yaw, pitch, distance, targetY } = state.orbit;
    const framing=Math.max(1,1.51/state.camera.aspect);
    const x = Math.sin(yaw) * Math.cos(pitch) * distance*framing;
    const y = targetY + Math.sin(pitch) * distance*framing;
    const z = Math.cos(yaw) * Math.cos(pitch) * distance*framing;
    state.camera.position.set(x, Math.max(0.55, y), z);
    state.camera.lookAt(0, targetY, 0);
  }

  function startStudioLoop() {
    if (state.rafId) cancelAnimationFrame(state.rafId);
    const tick = () => {
      if (!state.open || !state.renderer || !state.scene || !state.camera) return;
      if(!state.fitDone&&state.carGroup?.userData.glbLoaded){
        const size=new root.THREE.Box3().setFromObject(state.carGroup.userData.suspensionBody,true).getSize(new root.THREE.Vector3());
        state.contact.scale.set(size.x*1.41,size.z*1.35,1);
        state.fitDone=true;
      }
      if (!state.dragging) {
        state.orbit.yaw += 0.0022;
      }
      updateStudioCamera();
      state.renderer.render(state.scene, state.camera);
      state.rafId = requestAnimationFrame(tick);
    };
    state.rafId = requestAnimationFrame(tick);
  }

  function releaseStudioCar(){
    if(!state.carGroup)return;
    const group=state.carGroup;
    group.userData.retiredStudioCar=true;
    const resources=new Set();
    for(const child of group.children){
      const shared=child.name.startsWith('GLB_Vehicle_');
      child.traverse(o=>{
        if(!shared&&o.geometry)resources.add(o.geometry);
        if(o.material)for(const m of [].concat(o.material))resources.add(m);
      });
    }
    group.removeFromParent();
    for(const resource of resources)resource.dispose?.();
    state.carGroup=null;
  }
  function disposeStudio3D() {
    releaseStudioCar();
    state.resizeObserver?.disconnect();
    state.resizeObserver=null;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    state.studioEnv?.dispose();
    state.studioEnv=null;
    state.scene?.traverse(o=>{
      if(!o.isMesh||o.parent!==state.scene)return;
      o.geometry?.dispose();o.material?.dispose?.();
    });
    state.contact=null;
    if (state.renderer) {
      try { state.renderer.dispose(); } catch (_) {}
      state.renderer = null;
    }
    state.scene = null;
    state.camera = null;
    state.carGroup = null;
    state.bodyMat = null;
  }

  function syncSidebar() {
    const car = getCurrentCar();
    const nameEl = document.getElementById('sgCarName');
    const catEl = document.getElementById('sgCarCat');
    const specsEl = document.getElementById('sgSpecs');
    const swatchesEl = document.getElementById('sgSwatches');
    const noteEl = document.getElementById('sgPaintNote');
    const counterEl = document.getElementById('sgCarCounter');

    if (nameEl) nameEl.textContent = car.name;
    if (catEl) catEl.textContent = car.category;
    if (counterEl) counterEl.textContent = `${state.index + 1} / ${state.cars.length}`;
    if (specsEl) {
      specsEl.innerHTML = `
        <div class="sg-spec-box"><span>極速</span><strong>${car.topSpeedKmh} km/h</strong></div>
        <div class="sg-spec-box"><span>0-100 km/h</span><strong>${car.zeroToHundredS.toFixed(1)} s</strong></div>
        <div class="sg-spec-box"><span>驅動配置</span><strong>${car.drivetrain}</strong></div>
        <div class="sg-spec-box"><span>馬力輸出</span><strong>${car.powerHp} HP</strong></div>`;
    }
    if (swatchesEl) {
      swatchesEl.innerHTML = PAINT_SWATCHES.map((sw) => {
        const fill = sw.hex || car.defaultColor || '#CBD5E1';
        const sel = sw.id === state.previewPaintId ? ' is-selected' : '';
        return `<button type="button" class="sg-swatch${sel}" data-sg-paint="${sw.id}" title="${sw.label}" aria-label="${sw.label}" style="background:${fill};"></button>`;
      }).join('');
    }
    if (noteEl) {
      const sw = PAINT_SWATCHES.find((s) => s.id === state.previewPaintId) || PAINT_SWATCHES[0];
      const unsaved = state.previewPaintId !== state.savedPaintId;
      noteEl.textContent = unsaved
        ? `目前預覽：${sw.label}（尚未寫入存檔，請按「套用烤漆」或「使用這台車」確認）`
        : `已套用烤漆：${sw.label}`;
    }
  }

  function selectCarByIndex(nextIdx) {
    if (!state.cars.length) return;
    state.index = ((nextIdx % state.cars.length) + state.cars.length) % state.cars.length;
    const car = getCurrentCar();
    state.savedPaintId = readLS(PAINT_KEY_PREFIX + car.id, 'stock');
    state.previewPaintId = state.savedPaintId;
    rebuildCar3D();
    syncSidebar();
  }

  function previewPaint(paintId) {
    state.previewPaintId = paintId;
    const car = getCurrentCar();
    const hex = resolvePaintHex(car, paintId);
    if (state.carGroup && state.carGroup.userData) {
      state.carGroup.userData.livePaintColor = hex;
      if (Array.isArray(state.carGroup.userData.glbPaintMats)) {
        state.carGroup.userData.glbPaintMats.forEach((m) => {
          if (m && m.color) m.color.set(hex);
        });
      }
    }
    if (state.bodyMat && root.THREE) {
      state.bodyMat.color.set(hex);
    } else if (state.use2DFallback) {
      render2DFallback(document.getElementById('sgViewport'));
    }
    syncSidebar();
  }

  function commitPaint() {
    const car = getCurrentCar();
    state.savedPaintId = state.previewPaintId;
    writeLS(PAINT_KEY_PREFIX + car.id, state.savedPaintId);
    syncSidebar();
  }

  function confirmUseCar() {
    const car = getCurrentCar();
    commitPaint();
    writeLS(SELECTED_CAR_KEY, car.id);
    const carSel = document.getElementById('hqDriveCarSelect') || document.getElementById('ow20WorldCar');
    if (carSel && [...carSel.options].some((o) => o.value === car.id)) {
      carSel.value = car.id;
    }
    close();
  }

  function resetCamera() {
    state.orbit = { yaw: 2.52, pitch: 0.18, distance: 6.35, targetY: 0.66 };
    updateStudioCamera();
  }

  function setCinemaStage(enabled) {
    const modal = document.getElementById('skyboundStudioGarage');
    const vp = document.getElementById('sgViewport');
    if (!modal || !vp) return false;
    const hide = Boolean(enabled);
    state.cinema=hide;
    vp.style.height=hide?'100vh':'';
    modal.querySelector('.sg-shell').style.gridTemplateRows=hide?'1fr':'';
    modal.querySelectorAll('.sg-top, .sg-sidebar, .sg-viewport-hint, .sg-bottom').forEach((el) => {
      el.style.display = hide ? 'none' : '';
    });
    const shell = modal.querySelector('.sg-shell');
    const body = modal.querySelector('.sg-main');
    if (shell) {
      shell.style.width = hide ? '100vw' : '';
      shell.style.height = hide ? '100vh' : '';
      shell.style.maxWidth = hide ? '100vw' : '';
      shell.style.maxHeight = hide ? '100vh' : '';
      shell.style.borderRadius = hide ? '0' : '';
      shell.style.border = hide ? 'none' : '';
    }
    if (body) {
      body.style.gridTemplateRows=hide?'1fr':'';
      body.style.gridTemplateColumns = hide ? '1fr' : '';
      body.style.height = hide ? '100%' : '';
    }
    if (state.renderer && state.camera) {
      const w = hide ? window.innerWidth : (vp.clientWidth || 640);
      const h = hide ? window.innerHeight : (vp.clientHeight || 420);
      state.renderer.setSize(w, h, false);
      state.camera.aspect = w / Math.max(1, h);
      state.camera.updateProjectionMatrix();
      updateStudioCamera();
      state.renderer.render(state.scene, state.camera);
    }
    return true;
  }

  function setOrbit(patch = {}) {
    if (Number.isFinite(patch.yaw)) state.orbit.yaw = patch.yaw;
    if (Number.isFinite(patch.pitch)) state.orbit.pitch = patch.pitch;
    if (Number.isFinite(patch.distance)) state.orbit.distance = patch.distance;
    if (Number.isFinite(patch.targetY)) state.orbit.targetY = patch.targetY;
    if (typeof patch.autoSpin === 'boolean') state.dragging = !patch.autoSpin;
    updateStudioCamera();
    if (state.renderer && state.scene && state.camera) {
      state.renderer.render(state.scene, state.camera);
    }
  }

  function ensureModal() {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById('skyboundStudioGarage');
    if (el) return el;
    ensureStyles();
    el = document.createElement('div');
    el.id = 'skyboundStudioGarage';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '3D 汽車攝影棚車庫');
    el.innerHTML = `
      <div class="sg-shell">
        <div class="sg-top">
          <div class="sg-top-title">
            <span>3D 汽車攝影棚車庫</span>
            <span class="sg-badge" id="sgCarCounter">1 / 5</span>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="sg-btn" id="sgFilmBtn" title="雙擊畫面或按 Esc 返回">全螢幕攝影</button>
            <button type="button" class="sg-btn" id="sgResetCamBtn">重設鏡頭</button>
            <button type="button" class="sg-btn" id="sgCloseBtn">返回總部</button>
          </div>
        </div>
        <div class="sg-main">
          <div class="sg-viewport" id="sgViewport"></div>
          <aside class="sg-sidebar">
            <div>
              <span class="sg-car-cat" id="sgCarCat">賽道跑車</span>
              <h2 class="sg-car-name" id="sgCarName">Porsche 911 GT3 RS</h2>
            </div>
            <div class="sg-specs" id="sgSpecs"></div>
            <div>
              <div style="font-size:12.5px;font-weight:600;margin-bottom:8px;">烤漆預覽（確認後才寫入）</div>
              <div class="sg-swatches" id="sgSwatches"></div>
              <p class="sg-paint-note" id="sgPaintNote"></p>
              <button type="button" class="sg-btn sg-btn-accent" id="sgApplyPaintBtn" style="width:100%;">套用烤漆</button>
            </div>
          </aside>
        </div>
        <div class="sg-bottom">
          <div style="display:flex;gap:8px;">
            <button type="button" class="sg-btn" id="sgPrevBtn">← 上一台</button>
            <button type="button" class="sg-btn" id="sgNextBtn">下一台 →</button>
          </div>
          <button type="button" class="sg-btn sg-btn-primary" id="sgUseCarBtn">使用這台車</button>
        </div>
      </div>`;
    document.body.appendChild(el);

    document.getElementById('sgFilmBtn').onclick=()=>setCinemaStage(true);
    const stage=el.querySelector('#sgViewport');
    stage.addEventListener('dblclick',()=>{if(state.cinema)setCinemaStage(false);});
    let tap=0;
    stage.addEventListener('touchend',()=>{const now=performance.now();if(state.cinema&&tap&&now-tap<320)setCinemaStage(false);tap=now;});
    window.addEventListener('keydown',e=>{
      if(state.open&&state.cinema&&e.key==='Escape'){e.stopImmediatePropagation();setCinemaStage(false);}
    },true);
    document.getElementById('sgCloseBtn')?.addEventListener('click', close);
    document.getElementById('sgResetCamBtn')?.addEventListener('click', resetCamera);
    document.getElementById('sgPrevBtn')?.addEventListener('click', () => selectCarByIndex(state.index - 1));
    document.getElementById('sgNextBtn')?.addEventListener('click', () => selectCarByIndex(state.index + 1));
    document.getElementById('sgApplyPaintBtn')?.addEventListener('click', commitPaint);
    document.getElementById('sgUseCarBtn')?.addEventListener('click', confirmUseCar);
    document.getElementById('sgSwatches')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sg-paint]');
      if (btn) previewPaint(btn.dataset.sgPaint);
    });

    const vp = document.getElementById('sgViewport');
    vp?.addEventListener('pointerdown', (e) => {
      state.dragging = true;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      try { vp.setPointerCapture(e.pointerId); } catch (_) {}
    });
    vp?.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.orbit.yaw -= dx * 0.008;
      state.orbit.pitch = Math.max(0.16, Math.min(1.25, state.orbit.pitch + dy * 0.006));
    });
    const endDrag = () => { state.dragging = false; };
    vp?.addEventListener('pointerup', endDrag);
    vp?.addEventListener('pointercancel', endDrag);
    vp?.addEventListener('wheel', (e) => {
      e.preventDefault();
      state.orbit.distance = Math.max(4.0, Math.min(9.5, state.orbit.distance + e.deltaY * 0.005));
    }, { passive: false });

    return el;
  }

  function open(opts = {}) {
    const modal = ensureModal();
    if (!modal) return false;
    state.lastFocused = typeof document !== 'undefined' ? document.activeElement : null;
    state.cars = getCatalog();
    const targetId = opts.carId || readLS(SELECTED_CAR_KEY, state.cars[0]?.id || 'gt3rs');
    const foundIdx = state.cars.findIndex((c) => c.id === targetId);
    state.index = foundIdx >= 0 ? foundIdx : 0;
    const car = getCurrentCar();
    state.savedPaintId = readLS(PAINT_KEY_PREFIX + car.id, 'stock');
    state.previewPaintId = state.savedPaintId;
    state.open = true;
    modal.hidden = false;
    resetCamera();
    syncSidebar();
    const vp = document.getElementById('sgViewport');
    if (vp) initStudio3D(vp);
    return true;
  }

  function close() {
    if(state.cinema)setCinemaStage(false);
    state.open = false;
    disposeStudio3D();
    const modal = document.getElementById('skyboundStudioGarage');
    if (modal) modal.hidden = true;
    if (state.lastFocused && typeof state.lastFocused.focus === 'function') {
      try { state.lastFocused.focus(); } catch (_) {}
    }
    state.lastFocused = null;
  }

  const api = {
    open,
    close,
    isOpen: () => state.open,
    nextCar: () => selectCarByIndex(state.index + 1),
    prevCar: () => selectCarByIndex(state.index - 1),
    previewPaint,
    commitPaint,
    confirmUseCar,
    resetCamera,
    setCinemaStage,
    setOrbit,
    getCanvas: () => state.renderer?.domElement || null,
    getState: () => ({
      open: state.open,
      car: getCurrentCar(),
      previewPaintId: state.previewPaintId,
      savedPaintId: state.savedPaintId,
      use2DFallback: state.use2DFallback
    }),
    PAINT_SWATCHES
  };

  root.SkyboundStudioGarage = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
