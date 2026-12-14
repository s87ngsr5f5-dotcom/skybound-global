'use strict';
const byId = id => document.getElementById(id);
const airports=allAirports;
const rad = Math.PI / 180;
const clamp = (value,low,high) => Math.max(low,Math.min(high,value));
let pillTimer = null;
function showPill(text){
  const radioPill = byId('mpRadioPill'), radioPillText = byId('mpRadioPillText');
  if(!radioPill || !radioPillText) return;
  radioPillText.textContent = text;
  radioPill.hidden = false;
  clearTimeout(pillTimer);
  pillTimer = setTimeout(()=>{ if(radioPill) radioPill.hidden = true; }, 5000);
}
let seed = 682;
function random(){
  seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
  return seed / 4294967296;
}
let renderer;
const rendererOptions=[
  {antialias:true,powerPreference:'high-performance'},
  {antialias:true},
  {antialias:false,powerPreference:'high-performance'},
  {antialias:false,powerPreference:'default'},
  {antialias:false,powerPreference:'low-power',precision:'mediump'}
];
const requestedInstruments=new URLSearchParams(location.search).get('mode')==='2d';
const forceNoWebglTest=new URLSearchParams(location.search).get('qaForceNoWebgl')==='1';
for(const options of (requestedInstruments||forceNoWebglTest)?[]:rendererOptions){
  // Three creates a new canvas for each attempt, including after context failure.
  try{renderer=new THREE.WebGLRenderer(options);break;}catch{}
}
let autoStart2DRunway=false;
if(!renderer){
  const start2D=byId('start2D');
  const launch2DFallback=()=>{
    renderer=createInstrumentRenderer();
    if(!renderer){
      byId('startupMessage').textContent='瀏覽器無法建立 2D 畫布。請重新載入。';
      return;
    }
    if(start2D) start2D.hidden=true;
    document.body.classList.add('instrument-flight');
    if(typeof window!=='undefined'){
      window.SkyboundPerf?.setRenderOverride?.({
        activeRenderPath:'2D Canvas 儀表相容路徑',
        effectiveQuality:'2d',
        fallbackReason:requestedInstruments?'網址指定 2D 儀表相容模式':'裝置或瀏覽器無法建立 WebGL，已回退 2D 儀表模式',
        errorCode:requestedInstruments?'':'WEBGL_UNAVAILABLE'
      });
    }
    const notice=byId('startupNotice');
    if(notice){notice.style.display='none';notice.hidden=true;}
    autoStart2DRunway=true;
    initialize();
  };
  if(requestedInstruments){
    launch2DFallback();
  }else{
    if(start2D){
      start2D.hidden=false;
      start2D.onclick=launch2DFallback;
    }
    if(typeof window!=='undefined'&&window.SkyboundBoot){
      window.SkyboundBoot.init?.({
        onStart2D:launch2DFallback,
        onSafeMode:()=>{
          try{localStorage.setItem('skybound-quality','low');}catch{}
          location.reload();
        }
      });
      window.SkyboundBoot.markFailed?.('無法建立 3D WebGL 渲染器，按一下「進入 2D 儀表飛行」即可直接進入跑道遊玩。',{stage:'core',code:'WEBGL_UNAVAILABLE'});
    }
    byId('startupMessage').textContent = '無法建立 WebGL 3D · 按一下「進入 2D 儀表飛行」可直接進跑道起飛。';
    byId('retryStartup').hidden=false;
  }
}
if(renderer&&!autoStart2DRunway) initialize();
function initialize(){
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#85bfe6');
  const parkingBeacon=new THREE.Group();
  const parkingGold=new THREE.MeshBasicMaterial({color:0xffd24c,transparent:true,opacity:.85,depthWrite:false});
  const parkingRing=new THREE.Mesh(new THREE.RingGeometry(8,11,40),parkingGold);parkingRing.rotation.x=-Math.PI/2;parkingRing.position.y=.35;
  const parkingArrow=new THREE.Mesh(new THREE.ConeGeometry(4,9,4),parkingGold);parkingArrow.rotation.z=Math.PI;parkingArrow.position.y=19;
  parkingBeacon.add(parkingRing,parkingArrow);parkingBeacon.visible=false;scene.add(parkingBeacon);
  scene.fog = new THREE.FogExp2('#85bfe6',0.000026);
  const camera = new THREE.PerspectiveCamera(64,1,.6,155000);
  let taiwanOverview, overviewTerrain, distantOverviewTerrain, pendingOverviewView, overviewActive=false;
  const overviewToggle=byId('taiwanOverview'),overviewScale=byId('overviewScale');
  const mapButton=byId('flightBar').querySelector('[data-panel="nav"]');
  const ovModeBtn=byId('ovViewModeBtn'), ovZoomIn=byId('ovZoomInBtn'), ovZoomOut=byId('ovZoomOutBtn'), ovReset=byId('ovResetBtn');
  function syncOverviewScale(scalePx){
    if(typeof scalePx==='number'&&isFinite(scalePx)) byId('scaleBar').style.width=Math.max(24,Math.round(scalePx))+'px';
  }
  function updateOverviewView(update){
    if(taiwanOverview) update(taiwanOverview);
    else pendingOverviewView=update;
  }
  function setOverview(active){
    if(active&&!taiwanOverview){
      overviewTerrain??=createTaiwanOverviewTerrain();
      taiwanOverview=createTaiwanOverview(overviewTerrain);
      pendingOverviewView?.(taiwanOverview);
      pendingOverviewView=null;
    }
    overviewActive=active;
    overviewToggle.setAttribute('aria-pressed',String(active));
    overviewToggle.textContent=active?'回飛行視角':'全台俯瞰';
    overviewScale.hidden=!active;
    mapButton.textContent=active?'回飛行':'地圖';
    document.body.classList.toggle('overview-active',active);
    if(active&&taiwanOverview) resizeOverview();
  }
  overviewToggle.onclick=()=>{
    if(!overviewToggle.hidden){
      setOverview(!overviewActive);
      setMobilePanel('');
    }
  };
  if(ovModeBtn){
    ovModeBtn.onclick=()=>{
      if(!taiwanOverview?.setViewMode) return;
      const next=taiwanOverview.viewState?.mode==='3d'?'top':'3d';
      taiwanOverview.setViewMode(next);
      ovModeBtn.setAttribute('aria-pressed',String(next==='3d'));
      ovModeBtn.textContent=next==='3d'?'📐 3D斜視':'🗺 俯視';
    };
  }
  if(ovZoomIn){
    ovZoomIn.onclick=()=>{if(taiwanOverview?.zoomBy) syncOverviewScale(taiwanOverview.zoomBy(1.32).scalePx);};
  }
  if(ovZoomOut){
    ovZoomOut.onclick=()=>{if(taiwanOverview?.zoomBy) syncOverviewScale(taiwanOverview.zoomBy(1/1.32).scalePx);};
  }
  if(ovReset){
    ovReset.onclick=()=>{if(taiwanOverview?.resetView) syncOverviewScale(taiwanOverview.resetView().scalePx);};
  }
  // Allow wheel zoom and drag pan directly on the 3D overview canvas
  renderer.domElement.addEventListener('wheel',e=>{
    if(!overviewActive||!taiwanOverview?.zoomBy) return;
    e.preventDefault();
    const factor=e.deltaY<0?1.16:1/1.16;
    syncOverviewScale(taiwanOverview.zoomBy(factor).scalePx);
  },{passive:false});
  let ovDrag=null;
  renderer.domElement.addEventListener('pointerdown',e=>{
    if(!overviewActive||!taiwanOverview?.panBy) return;
    ovDrag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  renderer.domElement.addEventListener('pointermove',e=>{
    if(!overviewActive||!ovDrag||ovDrag.id!==e.pointerId||!taiwanOverview?.panBy) return;
    taiwanOverview.panBy(e.clientX-ovDrag.x,e.clientY-ovDrag.y);
    ovDrag.x=e.clientX;ovDrag.y=e.clientY;
  });
  addEventListener('pointerup',e=>{if(ovDrag&&ovDrag.id===e.pointerId) ovDrag=null;});
  addEventListener('pointercancel',()=>{ovDrag=null;});
  function updateTaiwanOverview(f){
    const visible=!renderer.instrumentOnly&&Boolean(f)&&!f.tactical&&!replay;
    const farView=!renderer.instrumentOnly&&f?.y>2200&&
      f.x>-300000&&f.x<100000&&f.z>-90000&&f.z<450000;
    if(farView&&!distantOverviewTerrain){
      overviewTerrain??=createTaiwanOverviewTerrain();
      distantOverviewTerrain=overviewTerrain.clone();
      distantOverviewTerrain.position.y=-40;
      scene.add(distantOverviewTerrain);
    }
    if(distantOverviewTerrain) distantOverviewTerrain.visible=Boolean(farView);
    overviewToggle.hidden=!visible;
    if(!visible&&overviewActive) setOverview(false);
    if(overviewActive) byId('overviewAltitude').textContent=Math.round(f.y).toLocaleString();
    const far=farView?430000:Math.min(430000,Math.max(195000,165000+(f?.y||0)*14));
    if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix();}
  }
  function getViewportSize(){
    const vv=typeof window!=='undefined'?window.visualViewport:null;
    const w=Math.max(1,Math.round(vv?.width||document.documentElement?.clientWidth||innerWidth));
    const h=Math.max(1,Math.round(vv?.height||document.documentElement?.clientHeight||innerHeight));
    return {w,h};
  }
  function resizeOverview(){
    const {w,h}=getViewportSize();
    if(taiwanOverview) syncOverviewScale(taiwanOverview.resize(w,h));
  }
  renderer.domElement.className = 'world';
  document.body.prepend(renderer.domElement);
  const ambient=new THREE.HemisphereLight(0x6d97cc,0x4a4134,.66);
  scene.add(ambient);
  const sunlight = new THREE.DirectionalLight(0xffe4bd,2.85);
  sunlight.position.set(-500,800,-360);
  const sunDirection=sunlight.position.clone();
  scene.add(sunlight,sunlight.target);
  renderer.shadowMap.enabled=!renderer.instrumentOnly;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  sunlight.castShadow=true;
  sunlight.shadow.mapSize.set(2048,2048);
  Object.assign(sunlight.shadow.camera,{left:-420,right:420,top:420,bottom:-420,near:10,far:2100});
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.normalBias=.08;
  sunlight.shadow.bias=-0.00018;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  const sky=document.createElement('canvas');sky.width=1024;sky.height=512;
  const skyInk=sky.getContext('2d'),skyFade=skyInk.createLinearGradient(0,0,0,512);
  skyFade.addColorStop(0,'#2e78c2');skyFade.addColorStop(.28,'#68b2ec');skyFade.addColorStop(.47,'#e8f4fc');
  skyFade.addColorStop(.50,'#fff6e8');skyFade.addColorStop(.54,'#7a9484');skyFade.addColorStop(1,'#3d564d');
  skyInk.fillStyle=skyFade;skyInk.fillRect(0,0,1024,512);
  const sunGlow=skyInk.createRadialGradient(280,185,6,280,185,150);
  sunGlow.addColorStop(0,'rgba(255,252,235,0.92)');sunGlow.addColorStop(.35,'rgba(255,236,195,0.38)');sunGlow.addColorStop(1,'rgba(255,236,195,0)');
  skyInk.fillStyle=sunGlow;skyInk.fillRect(0,0,1024,512);
  const environment=new THREE.CanvasTexture(sky);
  environment.mapping=THREE.EquirectangularReflectionMapping;
  environment.colorSpace=THREE.SRGBColorSpace;
  scene.environment=environment;

  function material(color){return new THREE.MeshStandardMaterial({color,roughness:.86});}
  function box(parent,mat,w,h,d,x,y,z){
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function terrainHeight(x,z){
    const natural=regionalHeight(x,z);
    for(const airport of nearbyRunwayAirports(x,z)){
      const half=airport.length/2;
      if(Math.abs(x-airport.x)>half+1150||Math.abs(z-airport.z)>half+1150) continue;
      const {along,cross}=runwayCoordinates(x,z,airport);
      if(airport.shortField){
        // A 120 m terrain triangle can span the runway even when its vertices are outside the strip.
        const blend=shortFieldBlend(airport,along,cross,natural>airport.elevation?210:90);
        if(blend>0) return natural+(airport.elevation-natural)*blend;
        continue;
      }
      // Clear a wide terrain-grid margin around paved surfaces and terminals so coarse triangles
      // never poke through a flat runway threshold, taxiway, or apron.
      const apronLimit=Math.sign(airport.apron)*cross>0?Math.abs(airport.apron)+185:airport.width/2+36;
      const edge=Math.max(Math.abs(along)-half-420,Math.abs(cross)-apronLimit-420);
      const blend=1-clamp(edge/220,0,1);
      if(blend>0){
        const flattened=natural+(airport.elevation-natural)*blend;
        return additionalRunwayTerrain(x,z,flattened)??flattened;
      }
    }
    return natural;
  }
  let treeCover=()=>0;
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 1024;
  const paint = atlas.getContext('2d');
  paint.fillStyle = '#5d674a';
  paint.fillRect(0,0,1024,1024);
  for(let scale=128;scale>=2;scale/=2){
    for(let y=0;y<1024;y+=scale)for(let x=0;x<1024;x+=scale){
      const shade=64+Math.floor(random()*68);
      paint.fillStyle='rgba('+(shade+6)+','+(shade+8)+','+(shade-14)+','+(scale>16?.085:.04)+')';
      paint.fillRect(x,y,scale,scale);
    }
  }
  const landTexture = new THREE.CanvasTexture(atlas);
  landTexture.colorSpace = THREE.SRGBColorSpace;
  landTexture.wrapS = landTexture.wrapT = THREE.RepeatWrapping;
  landTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const terrainMaterial=new THREE.MeshStandardMaterial({map:landTexture,roughness:1,vertexColors:true});
  const taipeiImage={value:landTexture}, taipeiImageReady={value:0};
  const atlasImage={value:landTexture},atlasReady={value:0};
  const atlasBounds={value:new THREE.Vector4(...taiwanSatelliteData.overview)};
  const isLowMemFlight=typeof navigator!=='undefined'&&(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent||'')||(navigator.deviceMemory&&navigator.deviceMemory<=4));
  let webglContextLost=false,pausedBeforeLoss=false,recoveryProfile=false;
  function handleContextLost(){
    if(webglContextLost)return;
    pausedBeforeLoss=paused;
    webglContextLost=true;
    paused=true;
    releaseFlightInputs?.();
    if(!(typeof window!=='undefined'&&window.SkyboundPerf?.attachRenderer)){
      const notice=byId('startupNotice'), msg=byId('startupMessage'), retry=byId('retryStartup'), start2D=byId('start2D');
      if(notice&&msg){
        notice.style.display='';notice.hidden=false;
        msg.textContent='WebGL 顯示裝置已中斷，正在嘗試自動恢復…也可點擊重新載入或切換 2D 儀表。';
        if(retry) retry.hidden=false;
        if(start2D) start2D.hidden=false;
      }
    }
  }
  function handleContextRestored(){
    webglContextLost=false;
    paused=pausedBeforeLoss;
    recoveryProfile=true;
    qualitySelect.value=flightQuality.value='low';
    // Three recreates GPU resources on first use. Avoid invalidating every
    // off-screen material and rebuilding the reflection convolution on recovery.
    scene.environment=null;
    last=performance.now();
    if(!(typeof window!=='undefined'&&window.SkyboundPerf?.attachRenderer)){
      const notice=byId('startupNotice');
      if(notice&&!byId('startupMessage')?.dataset?.failedAsset){notice.style.display='none';notice.hidden=true;}
    }
    if(typeof resize==='function') resize();
  }
  if(typeof window!=='undefined'&&window.SkyboundPerf?.attachRenderer&&!renderer.instrumentOnly){
    window.SkyboundPerf.attachRenderer(renderer,{
      onContextLost:handleContextLost,
      onContextRestored:handleContextRestored,
      onSafeMode:()=>{
        const q=byId('quality');
        if(q){q.value='low';q.onchange?.();}
      },
      onFallback2D:()=>{
        const u=new URL(location.href);u.searchParams.set('mode','2d');location.replace(u.href);
      }
    });
  }else if(renderer.domElement&&typeof renderer.domElement.addEventListener==='function'){
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();handleContextLost();},false);
    renderer.domElement.addEventListener('webglcontextrestored',handleContextRestored,false);
  }
  const detailImage={value:landTexture}, detailImageReady={value:0}, detailBounds={value:new THREE.Vector4(0,0,1000,1000)};
  const midDetailImage={value:landTexture}, midDetailReady={value:0}, midDetailBounds={value:new THREE.Vector4(0,0,4800,4800)};
  const terrainMicroTextures=(typeof TerrainMicroDetail!=='undefined'&&!renderer.instrumentOnly)?TerrainMicroDetail.createTextures(THREE,renderer):null;
  const atmosphericSky=createAtmosphericSky(scene);
  const seaRayUniforms={rtEnabled:{value:1},sunDir:{value:new THREE.Vector3(0,1,0)},dayRatio:{value:1},clearFill:{value:0},skyTime:{value:0}};
  const fieldAxis={value:new THREE.Vector4()},fieldSize={value:new THREE.Vector2()};
  const terrainHorizonUniforms={
    camXZ:{value:new THREE.Vector2(0,0)},
    fade:{value:new THREE.Vector2(53200,85800)},
    color:{value:new THREE.Color('#85bfe6')}
  };
  // Continuous 440 km infinite Physical Ocean horizon skirt seamlessly matched to near-field ocean shader
  const horizonSkirtMat=new THREE.MeshBasicMaterial({color:0x154470,fog:true});
  horizonSkirtMat.customProgramCacheKey=()=>'horizonOceanV4';
  horizonSkirtMat.onBeforeCompile=shader=>{
    shader.uniforms.uCamXZ=terrainHorizonUniforms.camXZ;
    shader.uniforms.uHorizonFade=terrainHorizonUniforms.fade;
    shader.uniforms.uHorizonColor=terrainHorizonUniforms.color;
    shader.uniforms.uSeaTime=seaRayUniforms.skyTime;
    shader.uniforms.uSeaSunDir=seaRayUniforms.sunDir;
    shader.uniforms.uSeaDay=seaRayUniforms.dayRatio;
    Object.assign(shader.uniforms,atmosphericSky.oceanCloudUniforms);
    shader.vertexShader='varying vec2 skirtXZ;\nvarying vec3 skirtWP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n skirtWP=(modelMatrix*vec4(transformed,1.0)).xyz;\n skirtXZ=skirtWP.xz;');
    shader.fragmentShader='varying vec2 skirtXZ;\nvarying vec3 skirtWP;\nuniform vec2 uCamXZ,uHorizonFade;\nuniform vec3 uHorizonColor,uSeaSunDir;\nuniform float uSeaTime,uSeaDay;\n'+atmosphericSky.oceanCloudReflection+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        {
          vec2 sw=skirtXZ*0.0014;
          float s1=sin(sw.x*1.4+sw.y*1.1+uSeaTime*0.32)*cos(sw.y*1.3-sw.x*0.8-uSeaTime*0.24);
          vec3 abyss=vec3(0.015,0.048,0.105);
          vec3 pelagic=vec3(0.028,0.088,0.168);
          vec3 baseCol=mix(abyss,pelagic,clamp(s1*0.28+0.55,0.0,1.0))*max(0.14,uSeaDay);
          vec3 vVec=normalize(cameraPosition-skirtWP);
          float dFade=1.0-smoothstep(4000.0,36000.0,length(cameraPosition.xz-skirtXZ));
          vec3 wN=normalize(vec3(cos(sw.x*1.4+uSeaTime*0.35)*0.028*dFade,1.0,sin(sw.y*1.3-uSeaTime*0.30)*0.028*dFade));
          float fres=0.02+0.98*pow(1.0-max(0.0,dot(wN,vVec)),5.0);
          vec3 rDir=reflect(-vVec,wN);
          vec3 skyRef=mix(vec3(.09,.17,.32),vec3(.28,.40,.58),1.-clamp(rDir.y*1.35,0.,1.));
          skyRef+=vec3(.22,.24,.27)*cloudReflection(skirtWP,rDir)*uSeaDay;
          baseCol=mix(baseCol,skyRef*max(0.04,uSeaDay),clamp(fres*.78+.12,0.,.86));
          float gDot=max(0.0,dot(rDir,normalize(uSeaSunDir)));
          baseCol+=vec3(1.0,0.94,0.80)*(pow(gDot,42.0)*0.45+pow(gDot,220.0)*1.4)*uSeaDay;
          diffuseColor.rgb=baseCol;
        }
      `).replace('#include <fog_fragment>',`#include <fog_fragment>
        {
          float hDist=length(skirtXZ-uCamXZ);
          float edgeDissolve=smoothstep(uHorizonFade.x,uHorizonFade.y,hDist);
          #ifdef USE_FOG
            gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,edgeDissolve*edgeDissolve);
          #else
            gl_FragColor.rgb=mix(gl_FragColor.rgb,uHorizonColor,edgeDissolve*edgeDissolve);
          #endif
        }
      `);
  };
  const horizonSkirt=new THREE.Mesh(new THREE.CircleGeometry(440000,64),horizonSkirtMat);
  horizonSkirt.rotation.x=-Math.PI/2;
  horizonSkirt.position.y=-1.2;
  horizonSkirt.frustumCulled=false;
  horizonSkirt.renderOrder=-1;
  if(!renderer.instrumentOnly) scene.add(horizonSkirt);
  function terrainPhoto(shader,tile){
    shader.uniforms.taipeiImage=taipeiImage;
    shader.uniforms.taipeiImageReady=taipeiImageReady;
    shader.uniforms.regionalImage=tile?.image??{value:landTexture};
    shader.uniforms.regionalImageReady=tile?.ready??{value:0};
    shader.uniforms.regionalImageOrigin=tile?.origin??{value:new THREE.Vector2()};
    shader.uniforms.outerPhoto=taiwanSatellite?.outerUniforms?.image??{value:landTexture};
    shader.uniforms.outerReady=taiwanSatellite?.outerUniforms?.ready??{value:0};
    shader.uniforms.outerBounds=taiwanSatellite?.outerUniforms?.bounds??{value:new THREE.Vector4(0,0,1,1)};
    shader.uniforms.midDetailImage=midDetailImage;
    shader.uniforms.midDetailReady=midDetailReady;
    shader.uniforms.midDetailBounds=midDetailBounds;
    shader.uniforms.detailImage=detailImage;
    shader.uniforms.detailImageReady=detailImageReady;
    shader.uniforms.detailBounds=detailBounds;
    shader.uniforms.atlasImage=atlasImage;
    shader.uniforms.atlasReady=atlasReady;
    shader.uniforms.atlasBounds=atlasBounds;
    shader.uniforms.seaRtEnabled=seaRayUniforms.rtEnabled;
    shader.uniforms.seaSunDir=seaRayUniforms.sunDir;
    shader.uniforms.seaDayRatio=seaRayUniforms.dayRatio;
    shader.uniforms.clearFill=seaRayUniforms.clearFill;
    shader.uniforms.fieldAxis=fieldAxis;
    shader.uniforms.fieldSize=fieldSize;
    shader.uniforms.seaSkyTime=seaRayUniforms.skyTime;
    Object.assign(shader.uniforms,atmosphericSky.oceanCloudUniforms);
    shader.uniforms.uCamXZ=terrainHorizonUniforms.camXZ;
    shader.uniforms.uHorizonFade=terrainHorizonUniforms.fade;
    shader.uniforms.uHorizonColor=terrainHorizonUniforms.color;
    shader.vertexShader='varying vec2 terrainXZ;\nvarying vec3 terrainWorldPos;\nvarying float vWaveCrest;\nvarying float vBaseY;\nuniform float seaSkyTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 _wp0=(modelMatrix * vec4(transformed,1.0)).xyz;
       vBaseY=_wp0.y;
       vWaveCrest=0.0;
       if(_wp0.y<0.22){
         float _seaMask=1.0-smoothstep(-0.08,0.22,_wp0.y);
         float _camDist=length(cameraPosition.xz-_wp0.xz);
         float _lodW=1.0-smoothstep(4500.0,26000.0,_camDist);
         vec2 _p=_wp0.xz;
         float _ph1=dot(_p,vec2(0.022,0.015))+seaSkyTime*1.15;
         float _ph2=dot(_p,vec2(-0.031,0.026))-seaSkyTime*0.92;
         float _ph3=dot(_p,vec2(0.058,-0.044))+seaSkyTime*1.65;
         float _ph4=dot(_p,vec2(-0.095,-0.072))-seaSkyTime*2.10;
         float _dy=(sin(_ph1)*0.55+sin(_ph2)*0.35+sin(_ph3)*0.16+sin(_ph4)*0.08)*_seaMask*_lodW;
         transformed.y+=_dy;
         transformed.x+=(cos(_ph1)*0.22-cos(_ph2)*0.14)*_seaMask*_lodW;
         transformed.z+=(cos(_ph1)*0.16+cos(_ph2)*0.12)*_seaMask*_lodW;
         vWaveCrest=clamp((_dy+0.55)/1.25,0.0,1.0)*_seaMask;
       }
       terrainWorldPos=(modelMatrix * vec4(transformed,1.0)).xyz;
       terrainXZ=terrainWorldPos.xz;`);
    shader.fragmentShader='varying vec2 terrainXZ;\nvarying vec3 terrainWorldPos;\nvarying float vWaveCrest;\nvarying float vBaseY;\nuniform sampler2D outerPhoto,taipeiImage,regionalImage,midDetailImage,detailImage,atlasImage;\n'+
      'uniform float outerReady,taipeiImageReady,regionalImageReady,midDetailReady,detailImageReady,atlasReady,seaRtEnabled,seaDayRatio,seaSkyTime,clearFill;\nuniform vec2 regionalImageOrigin,uCamXZ,uHorizonFade;\nuniform vec3 seaSunDir,uHorizonColor;\nuniform vec4 outerBounds,atlasBounds,midDetailBounds,detailBounds,fieldAxis;uniform vec2 fieldSize;\n'+atmosphericSky.oceanCloudReflection+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 waterRadiance=vec3(-1.);
        // Front-to-back coverage: avoid fetching coarser layers under opaque photos.
        vec3 imagery=vec3(0.);
        float remainingPhoto=1.;
        if(remainingPhoto>.001 && detailImageReady>0.5){
          vec2 dUV=(terrainXZ-detailBounds.xy)/detailBounds.zw;
          float dEdge=min(min(dUV.x,dUV.y),1.0-max(dUV.x,dUV.y));
          if(dEdge>0.0){
            vec4 det=texture2D(detailImage,vec2(dUV.x,1.0-dUV.y),-0.35);
            float dMask=smoothstep(0.0,0.12,dEdge)*det.a*smoothstep(.0006,.002,max(det.r,max(det.g,det.b)))*mix(0.42,1.0,smoothstep(-0.35,0.45,terrainWorldPos.y));
            float weight=remainingPhoto*(dMask);
            imagery+=(det.rgb*0.94)*weight;
            remainingPhoto-=weight;
          }
        }
        if(remainingPhoto>.001 && midDetailReady>0.5){
          vec2 mUV=(terrainXZ-midDetailBounds.xy)/midDetailBounds.zw;
          float mEdge=min(min(mUV.x,mUV.y),1.0-max(mUV.x,mUV.y));
          if(mEdge>0.0){
            vec4 mid=texture2D(midDetailImage,vec2(mUV.x,1.0-mUV.y),-0.35);
            float mMask=smoothstep(0.0,0.10,mEdge)*mid.a*smoothstep(.0006,.002,max(mid.r,max(mid.g,mid.b)))*mix(0.42,1.0,smoothstep(-0.35,0.45,terrainWorldPos.y));
            float weight=remainingPhoto*(mMask);
            imagery+=(mid.rgb*0.94)*weight;
            remainingPhoto-=weight;
          }
        }
        if(remainingPhoto>.001 && outerReady>0.5){
          vec2 uvFar=(terrainXZ-outerBounds.xy)/outerBounds.zw;
          float edgeFar=min(min(uvFar.x,uvFar.y),1.-max(uvFar.x,uvFar.y));

          if(edgeFar>0.){
            vec4 farSample=texture2D(outerPhoto,vec2(uvFar.x,1.-uvFar.y),-.25);
            float farMask=smoothstep(0.,.14,edgeFar)*farSample.a*smoothstep(.0006,.002,max(farSample.r,max(farSample.g,farSample.b)));
            float weight=remainingPhoto*(farMask);
            imagery+=(farSample.rgb*.94)*weight;
            remainingPhoto-=weight;
          }
        }
        vec2 imageUV=(terrainXZ-vec2(-20000.0,-18000.0))/vec2(39000.0,33500.0);
        float imageEdge=min(min(imageUV.x,imageUV.y),1.0-max(imageUV.x,imageUV.y));
        if(remainingPhoto>.001 && taipeiImageReady>0.5 && imageEdge>0.0){
          vec3 photo=texture2D(taipeiImage,vec2(imageUV.x,1.0-imageUV.y),-0.35).rgb;
          float weight=remainingPhoto*(smoothstep(0.0,0.035,imageEdge));
          imagery+=(photo*0.94)*weight;
          remainingPhoto-=weight;
        }
        if(remainingPhoto>.001 && regionalImageReady>0.5){
          vec2 tileUV=clamp((terrainXZ-regionalImageOrigin)/11520.0,0.0,1.0);
          vec4 regional=texture2D(regionalImage,vec2(tileUV.x,1.0-tileUV.y),-0.35);
          float landMask=smoothstep(-0.35,0.45,terrainWorldPos.y);
          float visiblePhoto=regional.a*smoothstep(.0006,.002,max(regional.r,max(regional.g,regional.b)))*mix(0.35,1.0,landMask);
          float weight=remainingPhoto*(visiblePhoto);
          imagery+=(regional.rgb*0.94)*weight;
          remainingPhoto-=weight;
        }
        vec2 atlasUV=(terrainXZ-atlasBounds.xy)/atlasBounds.zw;
        if(remainingPhoto>.001 && atlasReady>0.5&&all(greaterThanEqual(atlasUV,vec2(0.0)))&&all(lessThanEqual(atlasUV,vec2(1.0)))){
          vec4 atlas=texture2D(atlasImage,vec2(atlasUV.x,1.0-atlasUV.y));
          float weight=remainingPhoto*(atlas.a);
          imagery+=(atlas.rgb*0.94)*weight;
          remainingPhoto-=weight;
        }
        diffuseColor.rgb=imagery+diffuseColor.rgb*remainingPhoto;
        // Ground only. Preserve mapped pavement and fade into the aerial imagery.
        vec2 rel=terrainXZ-fieldAxis.xy;
        vec2 strip=vec2(dot(rel,fieldAxis.zw),dot(rel,vec2(-fieldAxis.w,fieldAxis.z)));
        float footprint=max(fwidth(strip.x),fwidth(strip.y));
        float verge=abs(strip.x)-fieldSize.x;
        // Preserve fine local contrast at approach distance without sharpening open water.
        float approach=1.-smoothstep(1100.,3200.,length(terrainXZ-cameraPosition.xz));
        if(fieldSize.y>0.&&terrainWorldPos.y>.24&&approach>0.){
          float localY=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          float gain=clamp((localY-.19)*.54,-.085,.135);
          diffuseColor.rgb*=1.+gain*approach;
        }
        if(fieldSize.y>0.&&terrainWorldPos.y>.24&&verge>4.&&verge<85.&&abs(strip.y)<fieldSize.y){
          float fade=(1.-smoothstep(30.,85.,verge))*(1.-smoothstep(fieldSize.y-70.,fieldSize.y,abs(strip.y)));
          float mowing=sin(strip.x*.87)*.053*(1.-smoothstep(1.,5.,footprint));
          float grain=fract(52.982*fract(dot(floor(strip*5.),vec2(.06711,.005837))))-.5;
          float mottling=.06*sin(strip.y*.22+sin(strip.x*.37))+.055*cos(strip.x*.33+strip.y*.07);
          vec3 turf=vec3(.177,.202,.092)*(1.+mowing+mottling+grain*.42*(1.-smoothstep(.08,.45,footprint)));
          diffuseColor.rgb=mix(diffuseColor.rgb,turf,.88*fade);
        }
        if(terrainWorldPos.y>0.28&&terrainWorldPos.y<3050.0&&diffuseColor.b<=diffuseColor.r*1.32){
          // Clean natural daylight terrain color grading (lifted shadows, balanced saturation)
          float luma=dot(diffuseColor.rgb,vec3(0.299,0.587,0.114));
          vec3 graded=mix(vec3(luma),diffuseColor.rgb,1.16);
          graded*=vec3(1.02,1.03,0.95);
          graded=pow(max(graded,vec3(0.002)),vec3(0.92-clearFill*(.08+.06*(1.-smoothstep(.02,.28,luma)))));
          diffuseColor.rgb=clamp(graded,0.0,1.0);
        }
        float closeFade=1.0-smoothstep(2800.0,28500.0,length(vViewPosition));
        if(closeFade>0.005){
          float hasRealPhoto=max(step(0.5,detailImageReady),max(step(0.5,regionalImageReady),step(0.5,taipeiImageReady)));
          vec2 parcel=abs(fract(terrainXZ*0.0075)-0.5)*2.0;
          vec2 blockGrid=abs(fract(terrainXZ*0.022)-0.5)*2.0;
          float parcelEdge=smoothstep(0.84,0.98,max(parcel.x,parcel.y))*(1.0-hasRealPhoto);
          float blockEdge=smoothstep(0.86,0.98,max(blockGrid.x,blockGrid.y))*(1.0-hasRealPhoto);
          float fine=sin(terrainXZ.x*0.18)*cos(terrainXZ.y*0.18)*0.55
            +sin((terrainXZ.x*0.43-terrainXZ.y*0.37))*0.30
            +cos((terrainXZ.x+terrainXZ.y)*0.85)*0.15;
          float coarsePatch=sin(terrainXZ.x*0.029+cos(terrainXZ.y*0.021)*2.0)*cos(terrainXZ.y*0.031);
          float fieldQuilt=terrainWorldPos.y<180.0?smoothstep(0.15,0.85,sin(terrainXZ.x*0.0042)*cos(terrainXZ.y*0.0038)*0.5+0.5)*0.07*(1.0-hasRealPhoto):0.0;
          float ridgeStrata=terrainWorldPos.y>160.0?sin(terrainWorldPos.y*0.095+sin(terrainXZ.x*0.012)*2.4)*0.055:0.0;
          float detailGain=1.0+closeFade*(fine*(hasRealPhoto>0.5?0.055:0.14)+coarsePatch*(hasRealPhoto>0.5?0.03:0.10)+fieldQuilt+ridgeStrata-parcelEdge*0.068-blockEdge*0.052);
          diffuseColor.rgb=clamp(diffuseColor.rgb*detailGain,0.0,1.0);
        }
        if(vBaseY>0.12&&vBaseY<4.5&&diffuseColor.b<=diffuseColor.r*1.38){
          float beachMix=1.0-smoothstep(0.35,4.2,vBaseY);
          float surfPhase=vBaseY*2.6-seaSkyTime*2.15+sin(terrainXZ.x*0.035+terrainXZ.y*0.028)*1.8;
          float surfLine=vBaseY<1.85?smoothstep(0.55,0.95,sin(surfPhase)*0.5+0.5)*(1.0-smoothstep(0.6,1.85,vBaseY)):0.0;
          vec3 wetSand=mix(vec3(0.52,0.47,0.38),vec3(0.84,0.79,0.66),smoothstep(0.15,1.6,vBaseY));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(wetSand,vec3(0.95,0.98,1.0),surfLine*0.72),beachMix*0.64);
        }
        if(vBaseY>3050.0){
          float snowMix=smoothstep(3050.0,3480.0,vBaseY+sin(terrainXZ.x*0.008)*85.0);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.95,0.97,1.0),snowMix*0.88);
        }
        if((diffuseColor.b>diffuseColor.r*1.40&&diffuseColor.b>0.30)||(vBaseY<0.24&&diffuseColor.b>diffuseColor.r*1.12)||vBaseY<0.04){
          float camDistW=length(cameraPosition-terrainWorldPos);
          float microFade=1.0-smoothstep(340.0,2800.0,camDistW);
          float rippleFade=1.0-smoothstep(180.0,2200.0,camDistW);
          float midFade=1.0-smoothstep(900.0,7500.0,camDistW);
          vec2 pW=terrainXZ;
          vec2 swellWarp=vec2(sin(pW.y*.0073+pW.x*.0017),cos(pW.x*.0089-pW.y*.0027));
          vec2 crossWarp=vec2(cos(pW.y*.029-pW.x*.019),sin(pW.x*.034+pW.y*.022));
          vec2 waves=pW+swellWarp*32.+crossWarp*9.;
          // 6-octave directional Gerstner swells + cross-sea + wind chop + capillary ripples
          float ph1=dot(waves,vec2(0.022,0.015))+seaSkyTime*1.15;
          float ph2=dot(waves,vec2(-0.031,0.026))-seaSkyTime*0.92;
          float ph3=dot(waves,vec2(0.068,-0.052))+seaSkyTime*1.65;
          float ph4=dot(waves,vec2(-0.145,0.118))-seaSkyTime*2.15;
          float ph5=dot(waves,vec2(0.34,0.27))+seaSkyTime*2.95;
          float ph6=dot(waves,vec2(-0.62,0.48))-seaSkyTime*3.60;
          float swell=sin(ph1)*0.52+sin(ph2)*0.34+sin(ph3)*0.14;
          float chop=(sin(ph4)*0.55+sin(ph5)*0.45)*0.5+0.5;
          float cap=(sin(ph6)*cos(ph5*1.3))*0.5+0.5;
          // Seamless physical ocean unified with horizonSkirtMat (zero open-ocean seam or moire tiling)
          vec3 abyssSea=vec3(0.015,0.048,0.105);
          vec3 deepSea=vec3(0.028,0.088,0.168);
          vec3 shallowSea=vec3(0.055,0.26,0.32);
          float nearCoast=smoothstep(0.03,0.20,vBaseY)*(1.0-smoothstep(0.20,0.32,vBaseY));
          float shelfPattern=clamp(0.45+0.35*sin(pW.x*0.00024+cos(pW.y*0.00021)*1.5),0.0,1.0);
          vec3 waterBase=mix(abyssSea,deepSea,clamp(swell*0.26+0.55,0.0,1.0))*max(0.14,seaDayRatio);
          waterBase=mix(waterBase,shallowSea*max(0.18,seaDayRatio),nearCoast*clamp(.35+shelfPattern*.15,0.,.55));
          vec3 viewVec=normalize(cameraPosition-terrainWorldPos);
          vec3 sunN=normalize(seaSunDir);
          // Smooth distance-antialiased multi-octave ocean normal (eliminates dark moire grid)
          float farFade=1.0-smoothstep(1800.0,14000.0,camDistW);
          float nx=(cos(ph1)*.024-cos(ph2)*.018)*farFade+cos(ph3)*.014*midFade+cos(ph4)*.009*rippleFade;
          float nz=(cos(ph1)*.018+cos(ph2)*.016)*farFade-cos(ph3)*.012*midFade+cos(ph5)*.008*rippleFade;
          vec3 waveN=normalize(vec3(nx,1.0,nz));
          // Subtle emerald-blue subsurface scatter on sunlit crests
          float sssFactor=pow(clamp(dot(viewVec,-sunN+waveN*0.45),0.0,1.0),3.5)*clamp(vWaveCrest*0.7+swell*0.3+0.3,0.0,1.0);
          waterBase+=vec3(.025,.11,.15)*sssFactor*seaDayRatio*.20*farFade;
          // True Schlick Fresnel reflection matched to horizonSkirtMat
          float ndotv=max(0.0,dot(waveN,viewVec));
          float fresnel=0.02+0.98*pow(1.0-ndotv,5.0);
          vec3 zenithSky=vec3(.09,.17,.32);
          vec3 horizSky=vec3(.28,.40,.58);
          vec3 reflDir=reflect(-viewVec,waveN);
          vec3 skyRefl=mix(horizSky,zenithSky,clamp(reflDir.y*1.35,0.0,1.0));
          float cloudRefl=cloudReflection(terrainWorldPos,reflDir)*seaDayRatio;
          skyRefl+=vec3(.22,.24,.27)*cloudRefl;
          diffuseColor.rgb=mix(waterBase,skyRefl*max(.04,seaDayRatio),clamp(fresnel*.78+.12,0.,.86));
          // Subtle wind whitecaps + coastal foam
          float whitecap=smoothstep(.84,1.04,swell*.40+chop*.34+cap*.22+vWaveCrest*.28);
          float coastFoam=nearCoast*smoothstep(0.50,0.90,sin(pW.x*0.045+pW.y*0.040-seaSkyTime*2.0)*0.5+0.5)*0.48;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.94,0.98,1.0)*seaDayRatio,clamp(whitecap*.045*rippleFade+coastFoam*microFade,0.0,0.52));
          if(seaRtEnabled>0.5){
            float glintDot=max(0.0,dot(reflDir,sunN));
            float sunTrail=pow(glintDot,42.0)*.45+pow(glintDot,220.0)*1.40;
            diffuseColor.rgb+=vec3(1.0,0.94,0.80)*sunTrail*seaDayRatio;
            vec3 moonDir=normalize(vec3(-sunN.x,abs(sunN.y)+0.35,sunN.z));
            float moonTrail=pow(max(0.0,dot(reflDir,moonDir)),36.0)*0.68+pow(max(0.0,dot(reflDir,moonDir)),160.0)*1.35;
            diffuseColor.rgb+=vec3(0.46,0.60,0.84)*moonTrail*(1.0-seaDayRatio);
          }
          waterRadiance=diffuseColor.rgb;
        }
      `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float nightRatio=clamp(1.0-seaDayRatio*1.12,0.0,1.0);
        if(nightRatio>0.01&&terrainWorldPos.y>0.25&&terrainWorldPos.y<190.0){
          float urbanHue=smoothstep(0.0,0.16,(diffuseColor.r+diffuseColor.b)-diffuseColor.g*1.58)*smoothstep(0.18,0.46,diffuseColor.r);
          float altMask=1.0-smoothstep(95.0,185.0,terrainWorldPos.y);
          float urbanWeight=urbanHue*altMask;
          if(urbanWeight>0.01){
            vec2 g1=abs(fract(terrainXZ*0.0085)-0.5);
            vec2 g2=abs(fract(terrainXZ*0.038)-0.5);
            float arterial=smoothstep(0.455,0.498,max(g1.x,g1.y));
            float streetDot=smoothstep(0.38,0.495,min(sin(terrainXZ.x*0.29)*cos(terrainXZ.y*0.29),1.0));
            float winSpark=smoothstep(0.62,0.98,fract(sin(dot(floor(terrainXZ*0.11),vec2(127.1,311.7)))*43758.5453));
            float gridNet=smoothstep(0.42,0.495,max(g2.x,g2.y));
            vec3 cityCol=vec3(1.0,0.72,0.34)*(arterial*0.72+gridNet*0.26+streetDot*0.35)+vec3(1.0,0.88,0.68)*winSpark*0.42;
            totalEmissiveRadiance+=cityCol*urbanWeight*nightRatio*0.82;
          }
        }
      `).replace('#include <opaque_fragment>',`
        if(waterRadiance.r>=0.) outgoingLight=waterRadiance;
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>',`#include <fog_fragment>
        {
          float hDist=length(terrainXZ-uCamXZ);
          float edgeDissolve=smoothstep(uHorizonFade.x,uHorizonFade.y,hDist);
          #ifdef USE_FOG
            gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,edgeDissolve*edgeDissolve);
          #else
            gl_FragColor.rgb=mix(gl_FragColor.rgb,uHorizonColor,edgeDissolve*edgeDissolve);
          #endif
        }
      `);
    if(terrainMicroTextures&&typeof TerrainMicroDetail!=='undefined'){
      TerrainMicroDetail.inject(shader,terrainMicroTextures,seaRayUniforms.sunDir);
    }
  }
  terrainMaterial.customProgramCacheKey=()=>'terrainPhotoV7';
  terrainMaterial.onBeforeCompile=shader=>terrainPhoto(shader);
  const satelliteCredit=byId('satelliteCredit');
  if(!renderer.instrumentOnly) loadTaiwanAtlas().then(texture=>{
    atlasImage.value=texture;
    atlasReady.value=1;
    if(!flight) drawPlan();
  }).catch(()=>{});
  const taiwanSatellite=renderer.instrumentOnly?null:createTaiwanSatellite(tile=>{
    const material=terrainMaterial.clone();
    material.customProgramCacheKey=()=>'terrainPhotoV7';
    tile.image.value=landTexture;
    material.onBeforeCompile=shader=>terrainPhoto(shader,tile);
    return material;
  },renderer,()=>{satelliteCredit.hidden=false;});
  if(taiwanSatellite?.outerUniforms) taiwanSatellite.outerUniforms.image.value=landTexture;
  if(taiwanSatellite?.detailUniforms){
    taiwanSatellite.detailUniforms.image=detailImage;
    taiwanSatellite.detailUniforms.ready=detailImageReady;
    taiwanSatellite.detailUniforms.bounds=detailBounds;
  }
  if(taiwanSatellite?.midDetailUniforms){
    taiwanSatellite.midDetailUniforms.image=midDetailImage;
    taiwanSatellite.midDetailUniforms.ready=midDetailReady;
    taiwanSatellite.midDetailUniforms.bounds=midDetailBounds;
  }
  const terrainChunks=new Map();
  const span=11520;
  const terrainHeights=new Map();
  let previousChunk='',terrainQueue=[],terrainBuild=null,terrainColorRevision=0;
  let demRefreshTimer=0, lastDemPrefetchKey='';
  if(typeof WorldAtlas!=='undefined'&&typeof WorldAtlas.onDemLoad==='function'){
    WorldAtlas.onDemLoad(()=>{
      if(demRefreshTimer) clearTimeout(demRefreshTimer);
      demRefreshTimer=setTimeout(()=>{
        demRefreshTimer=0;
        terrainHeights.clear();
        terrainColorRevision++;
      },2400);
    });
  }
  const terrainStep=(col,row)=>col>=-1&&col<=0&&row>=-1&&row<=0?120:240;
  let mountainLayerRequested=false;
  let taipeiImageRequested='';
  function loadTaipeiImagery(x,z){
    if(Math.abs(x)>55000||Math.abs(z)>55000){
      taipeiImageRequested='';
      if(taipeiImageReady.value){
        taipeiImage.value.dispose();
        taipeiImage.value=landTexture;
        taipeiImageReady.value=0;
      }
      return;
    }
    const mobile=byId('quality').value==='low'||renderer.capabilities.maxTextureSize<4096;
    const file=mobile?'taipei-sentinel-mobile.webp':'taipei-sentinel.webp';
    if(taipeiImageRequested===file) return;
    taipeiImageRequested=file;
    new THREE.TextureLoader().load(file+'?v=airbrake25',texture=>{
      if(taipeiImageRequested!==file){texture.dispose();return;}
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      if(taipeiImageReady.value) taipeiImage.value.dispose();
      taipeiImage.value=texture;
      taipeiImageReady.value=1;
      satelliteCredit.hidden=false;
    });
  }
  let kinmenLayerRequested=false,islandLayerRequested=false,naritaLayerRequested=false;
  function loadLazyScript(src,onDone){
    const script=document.createElement('script');
    script.src=src;
    script.onload=onDone;
    document.head.appendChild(script);
  }
  function loadMountainTerrain(col,row){
    if(!mountainLayerRequested&&col>=-18&&col<=6&&row>=-1&&row<=27){
      mountainLayerRequested=true;
      loadLazyScript('central-mountains.js?v=terrain24',()=>{terrainHeights.clear();terrainColorRevision++;});
    }
    if(!kinmenLayerRequested&&col<=-16){
      kinmenLayerRequested=true;
      loadLazyScript('kinmen-elevation.js',()=>{terrainHeights.clear();terrainColorRevision++;});
    }
    if(!naritaLayerRequested&&col>=105){
      naritaLayerRequested=true;
      loadLazyScript('narita-elevation.js',()=>{terrainHeights.clear();terrainColorRevision++;});
    }
    if(!islandLayerRequested&&(col<-9||col>7||row<-9||row>14)){
      islandLayerRequested=true;
      loadLazyScript('island-elevation.js',()=>{terrainHeights.clear();terrainColorRevision++;});
    }
  }
  const terrainLookDir=new THREE.Vector3(0,0,-1);
  function terrainVertex(x,z){
    const key=x+':'+z;
    let height=terrainHeights.get(key);
    if(height===undefined){
      height=terrainHeight(x,z);
      if(terrainHeights.size>=180000) terrainHeights.clear();
      terrainHeights.set(key,height);
    }
    return height;
  }
  function stitchedHeight(x,z,step){
    // Fine tiles share the adjacent coarser LOD edge profile (120->240->480->960->1920) so no cracks ever appear to the horizon.
    const dbl=step*2;
    if(step<=960){
      if(x%span===0&&z%dbl!==0) return (terrainVertex(x,z-step)+terrainVertex(x,z+step))/2;
      if(z%span===0&&x%dbl!==0) return (terrainVertex(x-step,z)+terrainVertex(x+step,z))/2;
    }
    return terrainVertex(x,z);
  }
  function updateTerrain(x,z){
    if(renderer.instrumentOnly) return;
    horizonSkirt.position.set(x,horizonSkirt.position.y,z);
    loadTaipeiImagery(x,z);
    camera.getWorldDirection(terrainLookDir);
    const lookX=terrainLookDir.x, lookZ=terrainLookDir.z;
    const lookLen=Math.hypot(lookX,lookZ)||1;
    const lx=lookX/lookLen, lz=lookZ/lookLen;
    const q=byId('quality').value;
    // Memory-safe horizon streaming: +-8 chunks (~95 km radius) on desktop, +-5 (~60 km) on mobile/low-mem so zero OOM crashes!
    const hRad=isLowMemFlight?(q==='low'?4:5):(q==='low'?5:8);
    const fadeEnd=(hRad-0.55)*span;
    terrainHorizonUniforms.fade.value.set(fadeEnd*0.62,fadeEnd);
    const cx=Math.floor(x/span),cz=Math.floor(z/span),id=cx+':'+cz+':'+terrainColorRevision+':'+hRad;
    if((Math.abs(x)>120000||Math.abs(z)>220000)&&typeof WorldAtlas!=='undefined'&&typeof WorldAtlas.prefetchDEM==='function'){
      const pKey=cx+':'+cz;
      if(pKey!==lastDemPrefetchKey){
        lastDemPrefetchKey=pKey;
        const ll=latLon(x,z);
        WorldAtlas.prefetchDEM(ll.lon,ll.lat);
      }
    }
    taiwanSatellite.update(cx,cz,q,lx,lz);
    taiwanSatellite.updateDetailClipmap?.(x,z,q);
    for(const [k,patch] of terrainChunks){
      const pc=patch.userData.col,pr=patch.userData.row;
      if(pc===undefined)continue;
      const satMat=taiwanSatellite.material(pc,pr)??terrainMaterial;
      if(patch.material!==satMat) patch.material=satMat;
    }
    loadMountainTerrain(cx,cz);
    if(id!==previousChunk){
      previousChunk=id;
      const visible=new Set();
      terrainQueue=[];
      for(let row=cz-hRad;row<=cz+hRad;row++){
        for(let col=cx-hRad;col<=cx+hRad;col++){
          const dx=col-cx, dz=row-cz;
          if(dx*dx+dz*dz>hRad*hRad+4) continue;
          const key=col+':'+row;
          visible.add(key);
          const mountain=Boolean(centralMountainTile(col,row));
          const cheb=Math.max(Math.abs(dx),Math.abs(dz));
          const step=cheb<=1?120:cheb<=2?240:cheb<=4?480:cheb<=6?960:1920;
          const old=terrainChunks.get(key)?.userData;
          if(old?.colorRevision!==terrainColorRevision||old.step!==step){
            const d2=(x/span-col-.5)**2+(z/span-row-.5)**2;
            const d=Math.sqrt(d2)||1;
            const ahead=((col+.5-x/span)*lx+(row+.5-z/span)*lz)/d;
            // Prioritize nearest 120m chunks & forward line-of-sight patches first!
            const priority=d2*(ahead>0?(1-0.45*ahead):(1+0.35*Math.abs(ahead)));
            terrainQueue.push({col,row,key,step,mountain,distance:priority});
          }
        }
      }
      terrainQueue.sort((a,b)=>a.distance-b.distance);
      const centerIdx=terrainQueue.findIndex(item=>item.col===cx&&item.row===cz);
      if(centerIdx>0){
        const [centerItem]=terrainQueue.splice(centerIdx,1);
        terrainQueue.unshift(centerItem);
      }
      const fastCovers=[];
      for(const item of terrainQueue){
        if((item.col!==cx||item.row!==cz)&&item.step<480&&!terrainChunks.has(item.key)&&item.distance<1.35){
          // Cover adjacent surrounding chunks while the full-resolution center chunk builds first.
          fastCovers.push({...item,step:480});
        }
      }
      if(fastCovers.length){
        const insertAt=(terrainQueue[0]&&terrainQueue[0].col===cx&&terrainQueue[0].row===cz)?1:0;
        terrainQueue.splice(insertAt,0,...fastCovers);
      }
      if(terrainBuild){
        terrainBuild.mesh.dispose();
        terrainBuild=null;
      }
      for(const [key,patch] of terrainChunks){
        if(visible.has(key)) continue;
        scene.remove(patch);
        patch.geometry.dispose();
        terrainChunks.delete(key);
      }
    }
    // Build the nearest patches first; when the center chunk under the camera is missing, coarse, or stale, build full-res synchronously.
    const centerKey=cx+':'+cz;
    const centerPatch=terrainChunks.get(centerKey);
    const missingCenter=!centerPatch||centerPatch.userData?.colorRevision!==terrainColorRevision||(centerPatch.userData?.step??999)>120;
    const batchSize=missingCenter?1800:64;
    const t0=performance.now();
    const deadline=t0+(missingCenter?20:2.2);
    while(terrainBuild||terrainQueue.length){
      if(!terrainBuild){
        const {col,row,key,step,mountain}=terrainQueue.shift();
        const mesh=new THREE.PlaneGeometry(span,span,span/step,span/step);
        mesh.rotateX(-Math.PI/2);
        const px=(col+.5)*span, pz=(row+.5)*span;
        const chunkHubs=airports.filter(a=>!a.shortField&&!a.carrier&&Math.abs(px-a.x)<26000&&Math.abs(pz-a.z)<26000);
        let chunkCity=null;
        if(typeof WorldCitiesCatalog!=='undefined'&&typeof WorldCitiesCatalog.nearestCity==='function'){
          const nearInfo=WorldCitiesCatalog.nearestCity(px,pz,42000);
          if(nearInfo?.city){
            const cObj=nearInfo.city;
            const radM=Math.max(4500,Math.min(28000,cObj.radiusM||11000));
            if(nearInfo.dist<radM+span) chunkCity={x:cObj.x,z:cObj.z,r2:radM*radM};
          }
        }
        terrainBuild={key,col,row,mesh,step,mountain,px,pz,chunkHubs,chunkCity,lowAirfields:chunkHubs.filter(a=>a.elevation<0),index:0,
          colors:new THREE.BufferAttribute(new Float32Array(mesh.attributes.position.count*3),3)};
      }
      const {key,col,row,mesh,step,mountain,px,pz,chunkHubs,chunkCity,lowAirfields,colors}=terrainBuild,pos=mesh.attributes.position;
      const end=Math.min(pos.count,terrainBuild.index+batchSize);
      for(let i=terrainBuild.index;i<end;i++){
        const worldX=px+pos.getX(i),worldZ=pz+Math.round(pos.getZ(i));
        const height=stitchedHeight(worldX,worldZ,step);
        pos.setY(i,height-.24);
        const forest=height>=1.5&&height<=3500?(treeCover(worldX,worldZ)||0):0;
        const nearHubUrban=height<190&&chunkHubs.length>0&&chunkHubs.some(a=>Math.abs(worldX-a.x)<20000&&Math.abs(worldZ-a.z)<20000);
        const nearCatalogCity=height<240&&chunkCity!==null&&((worldX-chunkCity.x)**2+(worldZ-chunkCity.z)**2<chunkCity.r2);
        const urban=nearHubUrban||nearCatalogCity||(height<160&&worldX>-9000&&worldX<11000&&worldZ>-4500&&worldZ<9500);
        const isGlobalLand=height>=0.7&&(Math.abs(worldX)>120000||Math.abs(worldZ)>220000);
        const ll=isGlobalLand&&typeof latLon==='function'?latLon(worldX,worldZ):null;
        const cInfo=ll&&typeof WorldAtlas!=='undefined'&&typeof WorldAtlas.countryAt==='function'?WorldAtlas.countryAt(ll.lon,ll.lat):null;
        const cBiome=cInfo?.biome||null;
        const microVar=(Math.sin(worldX*0.00065+worldZ*0.00042)*Math.cos(worldZ*0.00058-worldX*0.00031))*0.055;
        const highLatSnow=ll&&Math.abs(ll.lat)>46?2150:3150;
        const belowSeaAirfield=height<.7&&lowAirfields.some(a=>
          Math.abs(worldX-a.x)<9000&&Math.abs(worldZ-a.z)<9000)&&
          (height<-.15||inMappedAirportPavement(worldX,worldZ));
        if(belowSeaAirfield) colors.setXYZ(i,.56+microVar*.6,.60+microVar*.6,.44+microVar*.4);
        else if(height<.7) colors.setXYZ(i,.13,.38,.74);
        else if(height>highLatSnow){
          const snow=clamp((height-highLatSnow)/420,0,1);
          colors.setXYZ(i,.56+.34*snow,.55+.36*snow,.51+.42*snow);
        }else if(nearCatalogCity&&height<240){
          colors.setXYZ(i,.52+microVar*.32,.51+microVar*.32,.49+microVar*.32);
        }else if(cBiome==='arid'){
          const canyon=clamp((height-180)/650,0,1)*0.12;
          colors.setXYZ(i,.68+microVar-canyon*.3,.56+microVar-canyon*.5,.39+microVar*.6-canyon*.4);
        }else if(cBiome==='mediterranean'){
          colors.setXYZ(i,.56+microVar,.58+microVar*.8,.41+microVar*.5);
        }else if(cBiome==='tropical'){
          colors.setXYZ(i,.34+microVar*.5,.54+microVar*.7,.31+microVar*.4);
        }else if(mountain&&height>350){
          const slope=Math.hypot(terrainVertex(worldX+120,worldZ)-height,terrainVertex(worldX,worldZ+120)-height)/120;
          const rock=Math.max(clamp((height-2650)/1100,0,1)*.68,clamp((slope-.68)/1.05,0,.88));
          const canopy=height<3150?Math.max(forest,.54):.25;
          const r=.48-.24*canopy,g=.58-.27*canopy,b=.38-.19*canopy;
          colors.setXYZ(i,r+(.50-r)*rock,g+(.48-g)*rock,b+(.43-b)*rock);
        }else if(forest>.08) colors.setXYZ(i,.52-.26*forest,.61-.28*forest,.41-.22*forest);
        else if(height>850){
          const alpine=clamp((height-850)/1400,0,1);
          colors.setXYZ(i,.48+.05*alpine+microVar*.4,.52-.05*alpine+microVar*.4,.42-.03*alpine+microVar*.4);
        }else if(urban) colors.setXYZ(i,.51,.51,.49);
        else if(cBiome==='boreal') colors.setXYZ(i,.38+microVar*.5,.49+microVar*.6,.37+microVar*.4);
        else if(isGlobalLand) colors.setXYZ(i,.54+microVar,.61+microVar*.8,.43+microVar*.5);
        else colors.setXYZ(i,.56+microVar*.7,.63+microVar*.7,.44+microVar*.5);
      }
      terrainBuild.index=end;
      if(end===pos.count){
        mesh.setAttribute('color',colors);
        mesh.computeVertexNormals();
        const patch=new THREE.Mesh(mesh,taiwanSatellite.material(col,row)??terrainMaterial);
        patch.receiveShadow=true;
        patch.position.set(px,0,pz);
        patch.userData.colorRevision=terrainColorRevision;
        patch.userData.step=step;
        patch.userData.col=col;
        patch.userData.row=row;
        patch.userData.terrainTile=true;
        const old=terrainChunks.get(key);
        if(old){scene.remove(old);old.geometry.dispose();}
        terrainChunks.set(key,patch);
        scene.add(patch);
        terrainBuild=null;
      }
      const buildingCenter=(terrainBuild&&terrainBuild.key===centerKey)||(!terrainBuild&&terrainQueue[0]?.key===centerKey&&terrainQueue[0]?.step<=120);
      if(!buildingCenter&&performance.now()>=deadline) break;
    }
  }
  landTexture.repeat.set(9,9);
  const asphalt = material('#41464b'), concrete = material('#898d8c'), white = material('#f6f6e8');
  function pavementTexture(concreteSurface){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=concreteSurface?'#93968f':'#5a5955';ctx.fillRect(0,0,512,512);
    for(let i=0;i<17000;i++){
      const v=concreteSurface?130+Math.floor(random()*40):65+Math.floor(random()*29);
      ctx.fillStyle='rgba('+v+','+v+','+v+',.36)';ctx.fillRect(random()*512,random()*512,1+random()*2,1);
    }
    if(concreteSurface){
      ctx.strokeStyle='#5d635d55';ctx.lineWidth=1;
      for(let x=0;x<=512;x+=128){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,512);ctx.stroke();}
      for(let y=0;y<=512;y+=128){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke();}
    }else{
      // Irregular sealed repairs, painted into the existing mipmapped surface.
      ctx.fillStyle='#34353725';ctx.fillRect(55,155,106,37);ctx.fillRect(296,348,81,29);
      ctx.strokeStyle='#30323182';ctx.lineWidth=1.8;
      for(const points of [
        [[26,100],[57,108],[85,111],[74,130],[106,132],[121,155]],
        [[146,192],[162,208],[192,211],[184,225],[210,240]],
        [[305,348],[302,322],[288,310],[306,295],[296,268]],
        [[376,363],[403,375],[419,366],[441,386],[470,391]]
      ]){
        ctx.beginPath();ctx.moveTo(...points[0]);
        for(const point of points.slice(1))ctx.lineTo(...point);
        ctx.stroke();
      }
    }
    ctx.fillStyle='#20282c16';for(let i=0;i<16;i++)ctx.fillRect(170+random()*160,random()*512,2,25+random()*70);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    // Instance coordinates are metres. Four slab joints per 20 m tile.
    texture.repeat.set(concreteSurface?1/20:1/16,concreteSurface?1/20:1/32);
    texture.anisotropy=renderer.capabilities.getMaxAnisotropy();return texture;
  }
  asphalt.map=pavementTexture(false);concrete.map=pavementTexture(true);
  function airportSurfaceUV(shader){
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 deck=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 deckUV=vec3(deck.x,-deck.z,1.);
        #ifdef USE_MAP
          vMapUv=(mapTransform*deckUV).xy;
        #endif
        #ifdef USE_BUMPMAP
          vBumpMapUv=(bumpMapTransform*deckUV).xy;
        #endif
      #endif
    `);
  }
  asphalt.onBeforeCompile=concrete.onBeforeCompile=airportSurfaceUV;
  asphalt.bumpMap=asphalt.map;asphalt.bumpScale=.019;
  concrete.bumpMap=concrete.map;concrete.bumpScale=.014;
  asphalt.color.set('#d3d7d7');concrete.color.set('#d4d6d1');
  asphalt.polygonOffset=true;asphalt.polygonOffsetFactor=-1;asphalt.polygonOffsetUnits=-2;
  concrete.polygonOffset=true;concrete.polygonOffsetFactor=-1;concrete.polygonOffsetUnits=-1;
  white.polygonOffset=true;white.polygonOffsetFactor=-2;white.polygonOffsetUnits=-4;
  const glass = material('#53758b'), roof = material('#a4afac');
  const airportGroups=[],airportDetails=[],jetwayWalls=new Map();
  const jetwayPaint=material('#b4c0c7'), jetwayDark=material('#36464d');
  const jetwayGlass=new THREE.MeshStandardMaterial({color:0x527f99,roughness:.25,transparent:true,opacity:.37,depthWrite:false});
  function makeJetway(){
    const root=new THREE.Group(), tunnel=new THREE.Group();
    root.add(tunnel);
    box(tunnel,jetwayPaint,3.3,.22,1,0,-.13,0);
    box(tunnel,jetwayPaint,3.45,.21,1,0,2.48,0);
    for(const side of [-1,1]){
      box(tunnel,jetwayPaint,.11,.73,1,side*1.61,.36,0);
      box(tunnel,jetwayGlass,.12,1.42,1,side*1.62,1.45,0);
      box(tunnel,jetwayPaint,.14,.21,1,side*1.62,2.24,0);
      for(let i=-3;i<=3;i++) box(tunnel,jetwayPaint,.15,1.62,.011,side*1.63,1.48,i/7);
    }
    const cabin=new THREE.Group();root.add(cabin);
    box(cabin,jetwayPaint,3.50,.23,2.25,0,-.12,0);
    box(cabin,jetwayPaint,3.50,.22,2.25,0,2.45,0);
    for(const side of [-1,1]){
      box(cabin,jetwayGlass,.13,1.65,2.25,side*1.69,1.36,0);
      box(cabin,jetwayPaint,.15,.56,2.25,side*1.69,.28,0);
      box(cabin,jetwayDark,.34,2.38,.15,side*1.36,1.18,1.15);
    }
    const support=new THREE.Group(),legs=new THREE.Group(),bogie=new THREE.Group();
    root.add(support);support.add(legs,bogie);
    for(const x of [-.84,.84]){
      box(legs,jetwayPaint,.48,1,.48,x,-.5,0);
      box(bogie,jetwayPaint,.62,.65,.62,x,.94,0);
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.44,16),jetwayDark);
      wheel.rotation.z=Math.PI/2;
      wheel.position.set(x,.34,0);
      bogie.add(wheel);
    }
    box(bogie,jetwayDark,2.39,.22,.88,0,.71,0);
    return {root,tunnel,cabin,support,legs,bogie};
  }
  function placeJetway(model,terminal,door,ground){
    const length=terminal.distanceTo(door);
    model.root.position.copy(terminal);
    model.root.lookAt(door);
    model.tunnel.scale.z=Math.max(.5,length-1.6);
    model.tunnel.position.z=model.tunnel.scale.z/2;
    model.cabin.position.z=length-1.2;
    // Cancel the tunnel pitch for vertical legs and a level gate cabin.
    const pitch=Math.atan2(door.y-terminal.y,Math.hypot(door.x-terminal.x,door.z-terminal.z));
    model.support.rotation.x=model.cabin.rotation.x=pitch;
    model.support.position.z=length*.72;
    const clearance=terminal.y+(door.y-terminal.y)*.72-ground;
    model.legs.scale.y=Math.max(.1,clearance-.78);
    model.bogie.position.y=-clearance;
  }
  function labelTexture(label,foreground,background){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
    const ink=canvas.getContext('2d');
    if(background){ink.fillStyle=background;ink.fillRect(0,0,256,128);}
    ink.font='900 '+(label.length<4?102:70)+'px Arial, sans-serif';
    ink.textAlign='center';ink.textBaseline='middle';ink.fillStyle=foreground;
    ink.fillText(label,128,68,244);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  }
  function airportSign(group,label,x,z,w,h,color='#651b1b'){
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({
      map:labelTexture(label,'#ffffff',color),side:THREE.DoubleSide
    }));
    sign.position.set(x,h/2+.36,z);
    sign.rotation.y=Math.PI/2;
    group.add(sign);
    box(group,roof,.44,.36,w,x,.18,z);
  }

  const lampMaterial=new THREE.MeshBasicMaterial({color:0xd7eaff});
  const taxiEdgeMat=new THREE.MeshBasicMaterial({color:0x44aaff});
  // Two shared masks. Paired tyres feather out as wheel speed catches up.
  function touchdownRubber(seed){
    const c=document.createElement('canvas');c.width=256;c.height=1024;
    const g=c.getContext('2d');
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<125;i++){
      const x=36+(rnd()+rnd()+rnd())*55,drift=(rnd()-.5)*13;
      const y=20+rnd()*445,length=85+rnd()*Math.min(510,975-y);
      const opacity=.07+rnd()*.26;
      const fade=g.createLinearGradient(0,y,0,y+length);
      for(const [t,k] of [[0,0],[.08,.85],[.18,1],[.49,.48],[1,0]])
        fade.addColorStop(t,'rgba(255,255,255,'+(opacity*k)+')');
      g.strokeStyle=fade;g.lineWidth=2+rnd()*4;
      for(const offset of [0,9]){
        g.beginPath();g.moveTo(x+offset,y);
        g.quadraticCurveTo(x+offset+drift*.25,y+length*.5,x+offset+drift,y+length);
        g.stroke();
      }
    }
    const map=new THREE.CanvasTexture(c);
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return new THREE.MeshBasicMaterial({map,color:0x191716,transparent:true,opacity:.56,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
  }
  const skidMats=[touchdownRubber(73),touchdownRubber(197)];
  // Shared 3D Glowing Approach Glideslope Tunnel (8 emerald guide gates + chasing white Rabbit approach strobes!)
  const approachTunnelGroup=new THREE.Group();
  approachTunnelGroup.name='ApproachGlideslopeTunnel';
  approachTunnelGroup.visible=false;
  const apGateMat=new THREE.MeshBasicMaterial({color:0x34f5a8,transparent:true,opacity:0.46,side:THREE.DoubleSide,depthWrite:false});
  const apGateNextMat=new THREE.MeshBasicMaterial({color:0x7cf8ff,transparent:true,opacity:0.78,side:THREE.DoubleSide,depthWrite:false});
  const apGateDists=[480,1050,1750,2550,3500,4600,5900,7400];
  const apGateMeshes=[];
  for(let gi=0;gi<apGateDists.length;gi++){
    const d=apGateDists[gi];
    const gw=46+gi*8, gh=24+gi*4.2, bar=1.5+gi*0.25;
    const frame=new THREE.Group();
    const mTop=new THREE.Mesh(new THREE.BoxGeometry(gw,bar,bar),apGateMat); mTop.position.y=gh*0.5;
    const mBot=new THREE.Mesh(new THREE.BoxGeometry(gw,bar,bar),apGateMat); mBot.position.y=-gh*0.5;
    const mL=new THREE.Mesh(new THREE.BoxGeometry(bar,gh,bar),apGateMat); mL.position.x=-gw*0.5;
    const mR=new THREE.Mesh(new THREE.BoxGeometry(bar,gh,bar),apGateMat); mR.position.x=gw*0.5;
    frame.add(mTop,mBot,mL,mR);
    frame.userData={dist:d,bars:[mTop,mBot,mL,mR]};
    approachTunnelGroup.add(frame);
    apGateMeshes.push(frame);
  }
  const rabbitStrobeMat=new THREE.MeshBasicMaterial({color:0xffffff});
  const rabbitStrobe=new THREE.Mesh(new THREE.SphereGeometry(2.6,10,8),rabbitStrobeMat);
  approachTunnelGroup.add(rabbitStrobe);
  scene.add(approachTunnelGroup);
  function batchAirportBoxes(group){
    const byMaterial=new Map();
    for(const child of group.children){
      if(child.geometry?.type!=='BoxGeometry') continue;
      const batch=byMaterial.get(child.material)||[];
      batch.push(child);byMaterial.set(child.material,batch);
    }
    const transform=new THREE.Object3D();
    for(const [mat,batch] of byMaterial){
      const instances=new THREE.InstancedMesh(new THREE.BoxGeometry(),mat,batch.length);
      batch.forEach((mesh,i)=>{
        const {width,height,depth}=mesh.geometry.parameters;
        transform.position.copy(mesh.position);
        transform.quaternion.copy(mesh.quaternion);
        transform.scale.set(width,height,depth).multiply(mesh.scale);
        transform.updateMatrix();
        instances.setMatrixAt(i,transform.matrix);
        group.remove(mesh);
        mesh.geometry.dispose();
      });
      group.add(instances);
    }
  }
  function thresholdLayout(width){
    const pairs=width>=60?8:width>=45?6:width>=30?4:width>=23?3:2;
    const pitch=Math.min(3.2,Math.max(.25,(width/2-3)/(pairs+.25)));
    return {pairs,pitch,stripe:Math.min(1.8,pitch*.58)};
  }
  function addRunwayMarkings(group,airport,local,sideOfApron,approachLights=true){
    const half=airport.length/2, width=airport.width;
    const thresholdZ=end=>-runwayThresholdAlong(airport,end);
    const usableLength=Math.abs(thresholdZ(1)-thresholdZ(-1));
    for(const side of [-1,1]){
      box(group,white,1.05,.035,airport.length-38,side*(width/2-2),.08,0);
      for(const end of [-1,1]){
        if(!local&&usableLength>=680) box(group,white,Math.min(8,width*.13),.035,48,side*width*.22,.086,thresholdZ(end)-end*315);
        // Leave the centreline and aiming blocks legible.
        if(!local&&!airport.carrier&&usableLength>=780){
          const band=Math.min(12,width*.175);
          const skid=new THREE.Mesh(new THREE.PlaneGeometry(band,210),skidMats[side*end>0?1:0]);
          skid.rotation.x=-Math.PI/2;
          if(end>0) skid.rotation.z=Math.PI;
          skid.position.set(side*band*.56,.074,thresholdZ(end)-end*285);
          group.add(skid);
        }
        const tdz=local?[[145,1]]:airport.length>=2400?[[150,3],[450,2],[600,2],[750,1],[900,1]]:
          airport.length>=1500?[[150,3],[450,2],[600,1]]:[[145,1]];
        for(const [distance,stripes] of tdz){
          if(distance+11>usableLength/2) continue;
          for(let s=0;s<stripes;s++) box(group,white,1.9,.035,21,side*width*(.25+s*.08),.086,thresholdZ(end)-end*distance);
        }
      }
      const {pairs,pitch,stripe}=thresholdLayout(width);
      for(let i=0;i<pairs;i++){
        for(const end of [-1,1]) box(group,white,stripe,.03,30,side*((i+1)*pitch),.085,thresholdZ(end)-end*40);
      }
      for(let z=-half+38;z<half;z+=60) box(group,lampMaterial,.31,.13,.31,side*(width/2+.45),.09,z);
    }
    for(let z=thresholdZ(-1)+160;z<thresholdZ(1)-155;z+=65) box(group,white,1.18,.035,34,0,.08,z);
    for(let z=-half+50;z<half-50;z+=30) box(group,lampMaterial,.28,.04,.28,0,.088,z);
    if(approachLights&&!local&&!airport.carrier){
      for(const end of [-1,1]){
        for(let i=1;i<=14;i++) box(group,lampMaterial,.34,.16,.34,0,.1,end*(half+10+i*30));
        for(let k=-6;k<=6;k++) if(k) box(group,lampMaterial,.34,.16,.34,k*1.5,.1,end*(half+10+10*30));
      }
    }
    const papiDark=material('#262a2e');
    const papiWhite=new THREE.MeshBasicMaterial({color:0xffffff});
    const papiRed=new THREE.MeshBasicMaterial({color:0xff2222});
    const thresholdGreen=new THREE.MeshBasicMaterial({color:0x6dffc0});
    for(const end of [-1,1]){
      const papiZ=thresholdZ(end)-end*320;
      for(let p=0;p<4;p++){
        const px=-sideOfApron*(width/2+12+p*4.2);
        box(group,papiDark,1.1,.55,1.1,px,.28,papiZ);
        box(group,p<2?papiWhite:papiRed,.65,.22,.15,px,.38,papiZ-end*.48);
      }
    }
    for(const [direction,text] of [[1,airport.designator],[-1,airport.reciprocal]]){
      const threshold=thresholdZ(direction);
      const displacement=half-direction*threshold;
      if(displacement>20){
        box(group,white,width-4,.035,1.6,0,.087,threshold);
        for(let approach=28;approach<displacement-12;approach+=65){
          const z=threshold+direction*approach;
          box(group,white,.72,.035,13,0,.087,z);
          for(const side of [-1,1]){
            const head=box(group,white,.9,.035,6.2,side*1.55,.087,z-direction*5);
            head.rotation.y=side*direction*.56;
          }
        }
      }
      const marking=new THREE.Mesh(new THREE.PlaneGeometry(width*.67,24),new THREE.MeshBasicMaterial({
        map:labelTexture(text,'#ffffff'),transparent:true,depthWrite:false
      }));
      marking.rotation.x=-Math.PI/2;
      if(direction<0) marking.rotateZ(Math.PI);
      marking.position.set(0,.11,threshold-direction*106);
      group.add(marking);
      for(let x=-width/2;x<=width/2;x+=4){
        box(group,thresholdGreen,.29,.15,.35,x,.105,threshold);
        if(displacement>20)box(group,papiRed,.29,.15,.35,x,.105,direction*(half-1));
      }
    }
  }
  function addAdditionalRunways(group,airport){
    for(const [index,runway] of (airport.additionalRunways||[]).entries()){
      const strip=new THREE.Group();
      strip.name='Runway '+runway.designator+'/'+runway.reciprocal;
      const {along,cross}=runwayCoordinates(runway.x,runway.z,airport);
      // Raise layers by millimetres at shared pavement intersections.
      strip.position.set(cross,runway.elevation-airport.elevation+.012*(index+1),-along);
      strip.rotation.y=airport.heading-runway.heading;
      box(strip,concrete,runway.width+15,.08,runway.length+28,0,-.008,0);
      box(strip,runway.concrete?concrete:asphalt,runway.width,.12,runway.length,0,0,0);
      addRunwayMarkings(strip,runway,false,-1,false);
      batchAirportBoxes(strip);
      group.add(strip);
    }
  }
  for(const airport of airports){
    const half=airport.length/2, width=airport.width, apron=airport.apron, sideOfApron=Math.sign(apron);
    const local=airport.shortField, apronZ=local?-airport.parkingAlong:-65;
    const large=(!local&&airport.length>=3400)||['RCSS','RCTP','RJAA','RCKH','RJTT','VHHH','ROAH','RKSI','WSSS','RPLL'].includes(airport.code);
    const gates=local?1:large?8:['RCSS','RCMQ'].includes(airport.code)?6:4;
    const gatePitch=local?27:large?73:51, apronLength=gates*gatePitch+(local?55:80);
    const terminalWidth=local?18:large?88:60;
    const terminalX=apron+sideOfApron*((local?14.5:large?82.5:68)+terminalWidth/2);
    const gateWall=terminalX-sideOfApron*terminalWidth/2;
    jetwayWalls.set(airport.code,gateWall);
    const group = new THREE.Group();
    group.position.set(airport.x,airport.elevation,airport.z);
    group.rotation.y = -airport.heading;
    scene.add(group);
    const airportLayout={terminalX,terminalWidth,height:local?5:large?15:10,buildingLength:gates*gatePitch+(local?13:25),apronZ,gateWall};
    const shell=new THREE.Group();
    group.add(shell);
    const towerShell=new THREE.Group();
    group.add(towerShell);
    const airportGroup={group,shell,towerShell,airport,local,layout:airportLayout,surroundingsBuilt:false};
    airportGroups.push(airportGroup);
    box(group,concrete,width+15,.08,airport.length+28,0,-.008,0);
    box(group,airport.code==='RCLY'?concrete:asphalt,width,.12,airport.length,0,0,0);
    if(!local) box(group,concrete,24,.10,airport.length-180,apron,0,0);
    box(group,concrete,local?34:large?150:113,.11,apronLength,apron+(local?0:sideOfApron*30),0,apronZ);
    const lane=material('#dbad49');
    lane.polygonOffset=true;lane.polygonOffsetFactor=-2;lane.polygonOffsetUnits=-4;
    if(!local){
      box(group,lane,.26,.03,airport.length-190,apron,.07,0);
      for(let z=-half+120;z<half-120;z+=70) box(group,taxiEdgeMat,.24,.16,.24,apron-sideOfApron*12,.1,z);
    }
    for(const z of local?[apronZ]:[half-135,-440,-950]){
      // Stop connectors at the runway edge instead of drawing overlapping decks.
      const connectorLength=Math.abs(apron)-width/2;
      if(connectorLength>0)box(group,concrete,connectorLength,.10,18,apron/2+sideOfApron*width/4,0,z);
      box(group,lane,Math.abs(apron)-width/2,.025,.42,apron/2+sideOfApron*width/4,.07,z);
      const hold=sideOfApron*(width/2+(local?8:32));
      for(let i=0;i<4;i++){
        if(i<2) box(group,lane,.34,.025,14,hold+i*.78*sideOfApron,.081,z);
        else for(let m=-6;m<=6;m+=2) box(group,lane,.34,.025,1.12,hold+i*.78*sideOfApron,.081,z+m);
      }
      airportSign(group,airport.designator+'-'+airport.reciprocal,hold+sideOfApron*6,z-12,8,1.40);
    }
    addRunwayMarkings(group,airport,local,sideOfApron);
    const buildingLength=gates*gatePitch+(local?13:25);
    const height=local?6:large?20:14;
    box(shell,roof,terminalWidth,height,buildingLength,terminalX,height/2,apronZ);
    box(shell,glass,terminalWidth+.12,height*.44,buildingLength-3,terminalX,height*.55,apronZ);
    box(shell,roof,terminalWidth+5,.86,buildingLength+4,terminalX,height+.35,apronZ);
    const bridgeBatches=new Map();
    for(let gate=0;gate<gates;gate++){
      const z=apronZ+(gate-Math.floor(gates/2))*gatePitch;
      box(group,roof,9,.34,gatePitch*.76,gateWall-sideOfApron*4,height*.69,z);
      for(let offset=-18;offset<=18;offset+=6) box(group,roof,.27,height*.52,.29,gateWall-sideOfApron*.18,height*.53,z+offset);
      box(group,lane,large?29:21,.029,.33,apron+sideOfApron*26,.091,z);
      box(group,lane,.35,.029,5,apron+sideOfApron*17,.091,z);
      airportSign(group,'G'+String(gate+1).padStart(2,'0'),gateWall-sideOfApron*2,z+9,3.8,1.12,'#15354b');
      if(gate!==Math.floor(gates/2)&&typeof collectBridge==='function'){
        collectBridge(bridgeBatches,new THREE.Vector3(gateWall,4.5,z-7),new THREE.Vector3(gateWall-sideOfApron*23,3.7,z+3));
      }
    }
    const towerZ=apronZ-buildingLength/2-(local?10:56);
    airportLayout.towerX=terminalX+sideOfApron*(local?2:15);
    airportLayout.towerZ=towerZ;
    const towerHeight=local?8:large?38:28;
    box(towerShell,roof,8,towerHeight,8,0,towerHeight/2,0);
    box(towerShell,glass,local?9:14,local?2.5:6,local?9:14,0,towerHeight+(local?1.25:3),0);
    if(!local) box(towerShell,roof,15.5,.92,15.5,0,towerHeight+6.2,0);
    airportGroup.towerShellHeight=towerHeight+(local?2.5:6.66);
    placeAirportTowerShell(airportGroup,airportLayout.towerX,towerZ,airportGroup.towerShellHeight);
    const terminalLabel=new THREE.Mesh(new THREE.PlaneGeometry(local?13:22,local?3:6),new THREE.MeshBasicMaterial({
      map:labelTexture(airport.code,'#ffffff','#15354b'),side:THREE.DoubleSide
    }));
    terminalLabel.rotation.y=-sideOfApron*Math.PI/2;
    terminalLabel.position.set(gateWall-sideOfApron*.15,height*.78,apronZ);
    shell.add(terminalLabel);
    airportGroup.shellHeight=height+.8;
    if(typeof registerAirportShell==='function') registerAirportShell(airportGroup);
    batchAirportBoxes(group);
    if(typeof addFixedBridges==='function') addFixedBridges(group,bridgeBatches);

    group.traverse(object=>{
      if(object.isMesh&&object.material?.isMeshStandardMaterial){
        object.receiveShadow=true;
        // Thin coplanar paving and paint receive aircraft shadows only.
        object.castShadow=![asphalt,concrete,white,lane].includes(object.material);
      }
    });
  }
  if(typeof SkyboundInteractiveLandmarks!=='undefined'&&SkyboundInteractiveLandmarks.ensureCoords){
    SkyboundInteractiveLandmarks.ensureCoords((lon,lat)=>geoPoint(lat,lon));
  }
  const prepareCityTile=object=>prepareSceneShaders?.(object,15000);
  const taipeiCity=typeof createTaipeiCity==='function'?createTaipeiCity(scene,renderedGround,airports,prepareCityTile):
    {root:new THREE.Group(),inside:()=>false,update(){}};
  const taiwanCity=typeof createTaiwanCity==='function'?createTaiwanCity(scene,renderedGround,airports,prepareCityTile):
    {root:new THREE.Group(),inside:()=>false,blocked:()=>false,stats:{ready:false,maskRevision:0},update(){}};
  const worldCity=typeof createWorldCity==='function'?createWorldCity(scene,renderedGround,airports):
    {root:new THREE.Group(),inside:()=>false,blocked:()=>false,stats:{ready:false,maskRevision:0},update(){}};
  const globalScenery=typeof createGlobalScenery==='function'?createGlobalScenery(scene,renderedGround,airports):
    {root:new THREE.Group(),update(){}};
  const groundDetail=typeof createGroundDetailRing==='function'?createGroundDetailRing(scene,renderedGround,airports):
    {root:new THREE.Group(),update(){}};
  const realWorldCorridors=typeof createRealWorld100kmCorridors==='function'?createRealWorld100kmCorridors(scene,renderedGround,airports):
    {root:new THREE.Group(),update(){}};
  const buildingGeo = new THREE.BoxGeometry();
  const cityWallTexCanvas=document.createElement('canvas');
  cityWallTexCanvas.width=cityWallTexCanvas.height=128;
  const cwCtx=cityWallTexCanvas.getContext('2d');
  cwCtx.fillStyle='#f3efe8';cwCtx.fillRect(0,0,128,128);
  cwCtx.fillStyle='#ded8ce';
  for(let y=0;y<128;y+=21) cwCtx.fillRect(0,y+18,128,2);
  for(let row=0;row<6;row++){
    const wy=3+row*21;
    for(let col=0;col<5;col++){
      const wx=5+col*24;
      cwCtx.fillStyle='#2a343d';cwCtx.fillRect(wx,wy,16,13);
      cwCtx.fillStyle=(row*3+col*5)%4===0?'#6a8da3':'#48667a';
      cwCtx.fillRect(wx+2,wy+2,5,9);cwCtx.fillRect(wx+9,wy+2,5,9);
      cwCtx.fillStyle='#d4dce2';cwCtx.fillRect(wx,wy+12,16,2);
    }
  }
  const cityWallTex=new THREE.CanvasTexture(cityWallTexCanvas);
  cityWallTex.colorSpace=THREE.SRGBColorSpace;
  const windows=document.createElement('canvas');
  windows.width=windows.height=128;
  const windowInk=windows.getContext('2d');
  windowInk.fillStyle='#000';windowInk.fillRect(0,0,128,128);
  for(let row=0;row<6;row++) for(let col=0;col<5;col++){
    if((row*3+col*7)%5<2) continue;
    windowInk.fillStyle=(row+col)%3===0?'#ffda88':(row+col)%2===0?'#f6e5be':'#97b8cc';
    windowInk.fillRect(7+col*24,5+row*21,12,9);
  }
  const cityWindows=new THREE.CanvasTexture(windows);
  cityWindows.colorSpace=THREE.SRGBColorSpace;
  const cityWall=new THREE.MeshStandardMaterial({color:0xffffff,map:cityWallTex,roughness:.76,metalness:.08,emissive:0xffdb9d,emissiveMap:cityWindows,emissiveIntensity:0});
  const liteRoofCanvas=document.createElement('canvas');liteRoofCanvas.width=liteRoofCanvas.height=64;
  const lrc=liteRoofCanvas.getContext('2d');
  lrc.fillStyle='#8b9398';lrc.fillRect(0,0,64,64);
  lrc.fillStyle='#5c5750';
  lrc.fillRect(0,0,64,4);lrc.fillRect(0,60,64,4);lrc.fillRect(0,0,4,64);lrc.fillRect(60,0,4,64);
  lrc.fillStyle='#ccd2d8';lrc.beginPath();lrc.arc(20,22,7,0,Math.PI*2);lrc.fill();
  lrc.fillStyle='#ffffff';lrc.beginPath();lrc.arc(18,20,3,0,Math.PI*2);lrc.fill();
  const cityRoofTexture=new THREE.CanvasTexture(liteRoofCanvas);
  cityRoofTexture.colorSpace=THREE.SRGBColorSpace;
  const cityRoof=new THREE.MeshStandardMaterial({color:0xffffff,map:cityRoofTexture,roughness:.82});
  const blocks=new THREE.InstancedMesh(buildingGeo,[cityWall,cityWall,cityRoof,cityRoof,cityWall,cityWall],cityLiteVolumes.length);
  blocks.name='Lightweight airport cities';
  const dummy = new THREE.Object3D();
  const cityTones=[
    0xf2e8d5,0xd98a6c,0xc86a52,0xe6d4b5,0x7da4be,0xb9ccb9,0xdca872,0xe9ecee,
    0xc47d64,0x8ea6b8,0xd6bc8b,0xb45e4c,0xcfd8d0,0x648399,0xe4c6a8,0x8b969e,
    0xd39482,0x587f85,0xe7d9aa,0xa48e78
  ];
  blocks.count=0;
  for(const [lat,lon,width,depth,height,tone] of cityLiteVolumes){
    if(taipeiCity.inside(lat,lon)||taiwanCity.inside?.(lat,lon)||worldCity.inside?.(lat,lon))continue;
    const {x,z}=geoPoint(lat,lon),ground=renderedGround(x,z);
    if(ground<.8||inMappedAirportPavement(x,z)||airports.some(a=>{
      const reach=a.length/2+Math.max(width,depth)+460;
      if(Math.abs(a.x-x)>reach||Math.abs(a.z-z)>reach) return false;
      const {along,cross}=runwayCoordinates(x,z,a);
      return Math.abs(along)<reach&&Math.abs(cross)<Math.abs(a.apron)+340;
    })) continue;
    dummy.position.set(x,ground+height/2-1.5,z);
    dummy.scale.set(width,height+3,depth);
    dummy.updateMatrix();
    blocks.setMatrixAt(blocks.count,dummy.matrix);
    const hHash=Math.abs(Math.imul(Math.floor(lat*10000),73856093)^Math.imul(Math.floor(lon*10000),19349663));
    const c=new THREE.Color(cityTones[(hHash+(tone|0))%cityTones.length]);
    c.offsetHSL(((hHash&31)/31-0.5)*0.04,(((hHash>>5)&31)/31-0.5)*0.10,(((hHash>>10)&31)/31-0.5)*0.10);
    blocks.setColorAt(blocks.count++,c);
  }
  scene.add(blocks);
  function renderedGround(x,z){
    const col=Math.floor(x/span),row=Math.floor(z/span);
    const step=terrainChunks.get(col+':'+row)?.userData.step??terrainStep(col,row);
    const cx=Math.floor(x/step)*step,cz=Math.floor(z/step)*step;
    const u=(x-cx)/step,v=(z-cz)/step;
    const a=stitchedHeight(cx,cz,step),b=stitchedHeight(cx+step,cz,step);
    const c=stitchedHeight(cx,cz+step,step),d=stitchedHeight(cx+step,cz+step,step);
    return (u+v<=1?a*(1-u-v)+b*u+c*v:d*(u+v-1)+b*(1-v)+c*(1-u))-.14;
  }
  if(typeof window!=='undefined') window.__skyboundRenderedGround=renderedGround;
  // Keep the city dataset off the mobile startup path. Failed optional
  // layers must not prevent loading the runway and flight controls.
  const sceneryLayers=new THREE.Group();
  scene.add(sceneryLayers);
  let detailedScenery,sceneryBuild,loadingScenery=false;
  const renderingQuality=()=>byId('quality').value==='satellite'?'low':byId('quality').value;
  function syncSceneryMode(){
    if(renderer.instrumentOnly) return;
    const detailed=touchControls.mode.value==='desktop'||renderingQuality()!=='low';
    sceneryLayers.visible=detailed&&Boolean(detailedScenery);
    if(!detailed||loadingScenery) return;
    loadingScenery=true;
    const assets=['taipei-data.js','forest-cover.js?v=1',
      'vegetation.js?v=scene28','taiwan-highways.js?v=1','airport-city-data.js?v=2','regional-scenery.js?v=city27&arch=098'];
    Promise.all(assets.map(src=>new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=src;
      script.onload=resolve;
      script.onerror=()=>reject(new Error('Scenery asset unavailable: '+src));
      document.head.appendChild(script);
    }))).then(()=>{sceneryBuild=buildScenery();}).catch(sceneryUnavailable);
  }
  function* buildScenery(){
    const cover=createTreeCover(worldCoverTrees);
    yield;
    const taipei={update(){}}; // Taipei geometry now streams in all device modes.
    const region=yield* buildRegionalScenery(sceneryLayers,renderedGround,airports,taiwanHighways,airportCityVolumes,taipeiData.bounds);
    const plants=yield* buildVegetation(sceneryLayers,renderedGround,airports,taipeiData,cover,taiwanHighways,(x,z)=>Boolean(taipeiCity.blocked?.(x,z)||taiwanCity.blocked?.(x,z)||worldCity.blocked?.(x,z)));
    detailedScenery={taipei,region,plants};
    treeCover=cover;
    terrainColorRevision++;
    syncSceneryMode();
  }
  function sceneryUnavailable(error){
    sceneryBuild=null;
    sceneryLayers.clear();
    console.warn('Continuing with base scenery:',error);
  }
  touchControls.mode.addEventListener('change',syncSceneryMode);

  if(typeof window!=='undefined'&&window.SkyboundGTA6Visuals?.init){
    window.SkyboundGTA6Visuals.init({
      THREE,renderer,scene,sunlight,ambient,
      onPresetChange:()=>{activeDay=setEnvironment();}
    });
  }
  if(typeof window!=='undefined'&&window.SkyboundRoadUnfolds?.init){
    window.SkyboundRoadUnfolds.init({
      THREE,scene,
      ctx:{
        renderedGround,
        lonLatToWorld:(lon,lat)=>geoPoint(lat,lon),
        worldToLonLat:(x,z)=>latLon(x,z),
        syncExplorerFocus:(x,y,z)=>{if(typeof syncExplorerFocus==='function') syncExplorerFocus(x,y,z);}
      }
    });
  }
  if(typeof window!=='undefined'&&window.SkyboundGroundExplorer){
    window.SkyboundGroundExplorer.init({
      scene,camera,renderer,renderedGround,
      getFlight:()=>flight,
      getAirports:()=>airports,
      getCurrentAirport:()=>flight?.departure||flight?.destination||selectedAirport('departure'),
      getAircraftPos:()=>flight?{x:flight.x,y:flight.y,z:flight.z,heading:flight.heading}:null,
      getTaiwanHighways:()=>typeof taiwanHighways!=='undefined'?taiwanHighways:null,
      lonLatToWorld:(lon,lat)=>geoPoint(lat,lon),
      worldToLonLat:(x,z)=>latLon(x,z),
      isNight:()=>activeDay<.35,
      startWorld:(opts={})=>{
        if(flight&&!opts?.forceRestart) return true;
        if(inspectionMode) closeInspection();
        if(byId('lesson')) byId('lesson').value='free';
        if(byId('aircraft')){
          if(typeof planeCategory!=='undefined'&&planeCategory) planeCategory.value='all';
          const reqPlane=opts?.aircraftId&&fleet.find(a=>a.id===opts.aircraftId&&aircraftUnlocked(a));
          const chosen=reqPlane||fleet.find(a=>aircraftUnlocked(a))||fleet[0];
          if(chosen){
            if(typeof populateAircraft==='function') populateAircraft(chosen.id);
            byId('aircraft').value=chosen.id;
          }
        }
        const reqAp=opts?.airportCode&&airports.find(a=>a.code===opts.airportCode);
        const depCode=reqAp?reqAp.code:'RCSS';
        const dstCode=depCode==='RCSS'?'RCTP':'RCSS';
        if(typeof regionFilterEl!=='undefined'&&regionFilterEl) regionFilterEl.value='all';
        if(typeof searchFilterEl!=='undefined'&&searchFilterEl) searchFilterEl.value='';
        if(typeof populateAirportSelects==='function') populateAirportSelects(depCode,dstCode);
        if(byId('departure')) byId('departure').value=depCode;
        if(byId('destination')) byId('destination').value=dstCode;
        if(byId('startType')) byId('startType').value=opts?.startType||'runway';
        if(byId('weather')) byId('weather').value='0';
        if(byId('waypoints')) byId('waypoints').value='';
        start(false);
        return Boolean(flight);
      },
      startFlightAt:(aircraftId,target={})=>{
        if(inspectionMode) closeInspection();
        if(byId('lesson')) byId('lesson').value='free';
        if(byId('weather')) byId('weather').value='0';
        if(byId('waypoints')) byId('waypoints').value='';
        if(byId('aircraft')){
          if(typeof planeCategory!=='undefined'&&planeCategory) planeCategory.value='all';
          const req=aircraftId&&fleet.find(a=>a.id===aircraftId);
          const chosen=(req&&aircraftUnlocked(req))?req:(fleet.find(a=>aircraftUnlocked(a))||fleet[0]);
          if(chosen){
            if(typeof populateAircraft==='function') populateAircraft(chosen.id);
            byId('aircraft').value=chosen.id;
          }
        }
        const apHit=target?.airportCode&&airports.find(a=>a.code===target.airportCode);
        let depAp=apHit||airports.find(a=>a.code==='RCSS')||airports[0];
        if(!apHit&&Number.isFinite(target?.lat)&&Number.isFinite(target?.lon)){
          const tp=geoPoint(target.lat,target.lon);
          let bestD2=Infinity;
          for(const a of airports){
            const d2=(a.x-tp.x)**2+(a.z-tp.z)**2;
            if(d2<bestD2){bestD2=d2;depAp=a;}
          }
        }
        const dstAp=airports.find(a=>a.code!==depAp.code&&(a.region||'tw')===(depAp.region||'tw'))||airports.find(a=>a.code!==depAp.code)||depAp;
        if(typeof regionFilterEl!=='undefined'&&regionFilterEl) regionFilterEl.value='all';
        if(typeof searchFilterEl!=='undefined'&&searchFilterEl) searchFilterEl.value='';
        if(typeof populateAirportSelects==='function') populateAirportSelects(depAp.code,dstAp.code);
        if(byId('departure')) byId('departure').value=depAp.code;
        if(byId('destination')) byId('destination').value=dstAp.code;
        const airborneTarget=!apHit&&Number.isFinite(target?.lat)&&Number.isFinite(target?.lon);
        if(byId('startType')) byId('startType').value=airborneTarget?'air':'runway';
        start(false);
        if(flight&&airborneTarget){
          const p=geoPoint(target.lat,target.lon);
          if(typeof updateTerrain==='function') updateTerrain(p.x,p.z);
          const gY=Math.max(0,renderedGround(p.x,p.z),terrainHeight(p.x,p.z));
          const alt=Math.max(gY+450,600);
          const hdg=Number.isFinite(target.headingDeg)?target.headingDeg*rad:(flight.heading||0);
          const spd=flight.aircraft.helicopter?42:Math.max(85,flight.speed||105);
          Object.assign(flight,{
            x:p.x,y:alt,z:p.z,heading:hdg,speed:spd,
            vx:Math.sin(hdg)*spd,vy:0,vz:-Math.cos(hdg)*spd,
            ground:false,airborne:true,gear:false,parkingBrake:false,
            power:flight.aircraft.helicopter?.55:.68
          });
          if(typeof previousPose!=='undefined'){
            previousPose.x=flight.x;previousPose.y=flight.y;previousPose.z=flight.z;
            previousPose.heading=flight.heading;previousPose.pitch=flight.pitch;previousPose.bank=flight.bank;
          }
          chaseHeading=null;
        }
        return Boolean(flight);
      },
      setFlightPaused:(v)=>{paused=Boolean(v);},
      syncExplorerFocus:(x,y,z)=>{if(typeof updateTerrain==='function')updateTerrain(x,z);}
    });
  }

  const skinBump=typeof AeroCraft!=='undefined'?AeroCraft.getPanelBumpTexture(THREE):null;
  const fuselage = new THREE.MeshPhysicalMaterial({color:0xe9eef2,roughness:.43,metalness:.08,clearcoat:.28,clearcoatRoughness:.34,envMapIntensity:.88,bumpMap:skinBump,bumpScale:.013});
  const trim = new THREE.MeshPhysicalMaterial({color:0x185378,roughness:.42,clearcoat:.30,clearcoatRoughness:.35,envMapIntensity:.90,bumpMap:skinBump,bumpScale:.010});
  const windowMat = new THREE.MeshPhysicalMaterial({color:0x132732,roughness:.18,metalness:.12,clearcoat:.58,clearcoatRoughness:.18,envMapIntensity:1.22});
  function makeAircraft(profile,index){
    const [length,radius,span,wingHeight,count,sweep]=profile.geometry;
    const group=new THREE.Group(), gear=new THREE.Group(), blades=[], surfaces=[], navLights=[];
    const accent=material(['#185378','#9f5433','#16817b','#6a4b9b','#88404b','#354d66'][index%6]);
    const trimDark=material('#1f2830',.58,.35);
    const chrome=material('#c5ced3',.22,.75);
    const body=typeof AeroCraft!=='undefined'
      ?new THREE.Mesh(AeroCraft.buildFuselageLoft([
        {z:-length*(profile.jet?.96:.92),rx:radius*(profile.jet?.10:.18),ryTop:radius*(profile.jet?.09:.16),ryBot:radius*(profile.jet?.09:.16),y:0,power:2},
        {z:-length*.78,rx:radius*(profile.jet?.46:.66),ryTop:radius*(profile.jet?.38:.52),ryBot:radius*(profile.jet?.42:.56),y:-radius*.04,pTop:2.1,pBot:2.2},
        {z:-length*.50,rx:radius*.92,ryTop:radius*.72,ryBot:radius*.78,y:0,pTop:2.2,pBot:2.3},
        {z:-length*.26,rx:radius,ryTop:radius*.96,ryBot:radius*.86,y:radius*.06,pTop:2.2,pBot:2.4},
        {z:length*.16,rx:radius*.96,ryTop:radius*.90,ryBot:radius*.82,y:radius*.04,pTop:2.1,pBot:2.2},
        {z:length*.56,rx:radius*.58,ryTop:radius*.58,ryBot:radius*.52,y:radius*.10,power:2},
        {z:length*.88,rx:radius*.22,ryTop:radius*.26,ryBot:radius*.22,y:radius*.16,power:2},
        {z:length*.98,rx:radius*.07,ryTop:radius*.09,ryBot:radius*.08,y:radius*.18,power:2}
      ],28),fuselage)
      :new THREE.Mesh(new THREE.SphereGeometry(1,26,16),fuselage);
    if(typeof AeroCraft==='undefined')body.scale.set(radius,radius*.96,length);
    group.add(body,gear);
    const glassGeo=typeof AeroCraft!=='undefined'
      ?(count>=2&&!profile.jet&&length>6.5
        ?AeroCraft.buildCanopyGeometry(length*.24,radius*1.18,radius*.23,14,20,{streamlined:true})
        :AeroCraft.buildCanopyGeometry(length*(profile.jet?.42:.36),radius*(profile.jet?1.24:1.30),radius*(profile.jet?.38:.34),14,20,{streamlined:true}))
      :new THREE.SphereGeometry(1,16,10);
    const glass=new THREE.Mesh(glassGeo,windowMat);
    if(typeof AeroCraft!=='undefined'){
      if(count>=2&&!profile.jet&&length>6.5){glass.position.set(0,radius*.38,-length*.41);glass.rotation.x=-.14;}
      else if(profile.jet){glass.position.set(0,radius*.46,-length*.34);glass.rotation.x=-.05;}
      else{glass.position.set(0,radius*.42,-length*.34);glass.rotation.x=-.11;}
    }else{glass.position.set(0,radius*.63,-length*.37);glass.scale.set(radius*.92,radius*.59,length*.23);}
    group.add(glass);
    const sideWinCount=profile.jet?(length>10?6:4):((count>=2&&length>6.5)?4:2);
    for(let i=0;i<sideWinCount;i++){
      for(const side of [-1,1]){
        const wz=profile.jet?(-length*.16+i*(length*.36/Math.max(1,sideWinCount-1))):(-length*.06+i*length*.11);
        const taper=wz>length*.20?Math.max(.55,1-(wz-length*.20)/(length*.80)*.52):1;
        const win=new THREE.Mesh(new THREE.CapsuleGeometry(radius*.064,length*.036,4,10),windowMat);
        win.name='Cabin side window';
        win.rotation.x=Math.PI/2;win.position.set(side*radius*.92*taper,radius*.20,wz);
        group.add(win);
      }
    }
    const wingMat=fuselage.clone();wingMat.side=THREE.DoubleSide;
    const flapMat=accent.clone();flapMat.side=THREE.DoubleSide;
    const leadRoot=-length*.40,rootChord=length*.55,tipChord=rootChord*(profile.wingTipRatio??.35);
    const highWing=wingHeight>radius*.25;
    const wStations=[
      {x:radius*.62,leadZ:leadRoot,chord:rootChord,y:wingHeight,thick:.13,camber:.032,twist:.03},
      {x:span*.45,leadZ:leadRoot+sweep*.42,chord:rootChord*.74+tipChord*.26,y:wingHeight+(profile.dihedral??(highWing?.04:.14)),thick:.115,camber:.028,twist:.01},
      {x:span,leadZ:leadRoot+sweep,chord:tipChord,y:wingHeight+(profile.dihedral??(highWing?.12:.34)),thick:.095,camber:.020,twist:-.03,tipCurlY:.08}
    ];
    const wingAt=absX=>{
      const [s0,s1,s2]=wStations;
      const [a,b]=absX<=s1.x?[s0,s1]:[s1,s2];
      const t=Math.max(0,Math.min(1,(absX-a.x)/Math.max(.01,b.x-a.x)));
      return {leadZ:a.leadZ+(b.leadZ-a.leadZ)*t,chord:a.chord+(b.chord-a.chord)*t,y:a.y+(b.y-a.y)*t};
    };
    const pantY=-profile.gearHeight+radius*.24;
    const nPantY=-profile.gearHeight+radius*.21;
    for(const side of [-1,1]){
      if(typeof AeroCraft!=='undefined'){
        // True cambered NACA-2412 swept tapered main wing + washout twist
        const wGeo=AeroCraft.buildWingLoft(wStations,{slices:28,capTip:true,mirror:side<0});
        group.add(new THREE.Mesh(wGeo,wingMat));
        // Aerodynamic horizontal stabilizer (camber 0 NACA-0010 tailplane)
        const hTailY=profile.tTail?radius*2.18:profile.jet?radius*1.58:radius*.24;
        const hGeo=AeroCraft.buildWingLoft([
          {x:radius*.12,leadZ:length*.59,chord:length*.28,y:hTailY,thick:.10,camber:0,twist:0},
          {x:span*.35,leadZ:length*.69,chord:length*.14,y:hTailY+(profile.jet?0:.04),thick:.085,camber:0,twist:0}
        ],{slices:18,capTip:true,mirror:side<0});
        group.add(new THREE.Mesh(hGeo,wingMat));
        // Contoured airfoil aileron / flap hinge surface aligned symmetrically to left/right wing trailing edge
        const wIn=wingAt(span*.48),wOut=wingAt(span*.82);
        const hinge=new THREE.Group();
        hinge.position.set(side*span*.48,wIn.y,wIn.leadZ+wIn.chord*.82);
        const fGeo=AeroCraft.buildWingLoft([
          {x:0,leadZ:0,chord:wIn.chord*.19,y:0,thick:.085,camber:.012},
          {x:span*.34,leadZ:(wOut.leadZ+wOut.chord*.82)-(wIn.leadZ+wIn.chord*.82),chord:wOut.chord*.19,y:wOut.y-wIn.y,thick:.075,camber:.012}
        ],{slices:12,capTip:false,mirror:side<0});
        hinge.add(new THREE.Mesh(fGeo,flapMat));
        group.add(hinge);surfaces.push(hinge);
        // Contoured diagonal wing strut fairing connecting fuselage belly to high-wing underside
        if(highWing&&profile.struts!==false){
          const wS=wingAt(span*.44);
          const dx=side*(span*.44-radius*.62), dy=(wS.y-.04)-(-radius*.38), sLen=Math.hypot(dx,dy);
          const strutGeo=new THREE.CylinderGeometry(radius*.045,radius*.055,sLen,10);
          strutGeo.scale(1.5,1,.62);
          const strut=new THREE.Mesh(strutGeo,trimDark);
          strut.position.set(side*radius*.62+dx*.5,-radius*.38+dy*.5,wS.leadZ+wS.chord*.35);
          strut.rotation.z=Math.atan2(-dx,dy);
          group.add(strut);
        }
        // Aerodynamic main gear leg anchored inside lower fuselage down to wheel pant hub
        const gTopX=side*radius*.52,gTopY=-radius*.36,gBotX=side*span*.23;
        const gdx=gBotX-gTopX, gdy=pantY-gTopY, gdz=length*.09-length*.08, gLen=Math.hypot(gdx,gdy,gdz);
        const leg=new THREE.Mesh(new THREE.CylinderGeometry(radius*.06,radius*.05,gLen,10),chrome);
        leg.position.set(gTopX+gdx*.5,gTopY+gdy*.5,length*.08+gdz*.5);
        leg.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),new THREE.Vector3(gdx,gdy,gdz).normalize());
        gear.add(leg);
        const pant=new THREE.Mesh(AeroCraft.buildWheelPantGeometry(radius*.34,radius*.20),accent);
        pant.position.set(gBotX,pantY,length*.09);gear.add(pant);
      }else{
        const geo=new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute([0,wingHeight,leadRoot,side*span,wingHeight+.20,leadRoot+sweep,side*span,wingHeight+.20,leadRoot+sweep+tipChord,0,wingHeight,leadRoot+rootChord],3));
        geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();group.add(new THREE.Mesh(geo,wingMat));
      }
      const nav=new THREE.Mesh(new THREE.SphereGeometry(.10,10,8),new THREE.MeshBasicMaterial({color:side<0?0xdc3934:0x35dba0}));
      nav.position.set(side*span,wStations[2].y,leadRoot+sweep+tipChord*.22);
      group.add(nav);navLights.push(nav);
    }
    if(profile.winglets&&typeof AeroCraft!=='undefined'){
      for(const side of [-1,1]){
        const tip=wStations[2],height=Math.min(span*.085,.85);
        const wl=new THREE.Mesh(AeroCraft.buildBlendedWinglet(tip.chord*.8,height,height*.38,.26,side<0),accent);
        wl.position.set(side*span,tip.y,tip.leadZ);wl.name=profile.id+' winglet';group.add(wl);
      }
    }
    if(profile.bellyPod&&typeof AeroCraft!=='undefined'){
      const pod=new THREE.Mesh(AeroCraft.buildCanoeGeometry(length*.95,radius*.60,radius*.40),fuselage);
      pod.position.set(0,-radius*.91,0);pod.name=profile.id+' belly cargo pod';group.add(pod);
    }
    // Swept NACA-0010 vertical fin with curved dorsal fillet
    if(typeof AeroCraft!=='undefined'){
      const vFin=new THREE.Mesh(AeroCraft.buildVerticalFoilLoft([
        {y:radius*.16,leadZ:length*.28,chord:length*.66,thick:.085},
        {y:radius*.72,leadZ:length*.53,chord:length*.38,thick:.095},
        {y:radius*2.35,leadZ:length*.72,chord:length*.16,thick:.085}
      ],{slices:24,capTip:true}),accent);
      group.add(vFin);
      if(!highWing){
        for(const s of [-1,1]){
          const fillet=new THREE.Mesh(AeroCraft.buildCanoeGeometry(rootChord*1.12,radius*.24,radius*.16),fuselage);
          fillet.position.set(s*radius*.72,wingHeight+.02,leadRoot+rootChord*.42);
          group.add(fillet);
        }
      }
      const finBeacon=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.045,radius*.075),10,8),new THREE.MeshBasicMaterial({color:0xff2824}));
      finBeacon.position.set(0,radius*2.38,length*.80);
      group.add(finBeacon);navLights.push(finBeacon);
      if(typeof AeroCraft.addAirframeExternalDetails==='function'){
        AeroCraft.addAirframeExternalDetails(THREE,group,profile,{surface:fuselage,metal:chrome,dark:trimDark});
      }
      const nTopY=-radius*.32,nTopZ=-length*.48,nBotZ=-length*.56,ndy=nPantY-nTopY,ndz=nBotZ-nTopZ;
      const nLeg=new THREE.Mesh(new THREE.CylinderGeometry(radius*.055,radius*.045,Math.hypot(ndy,ndz),10),chrome);
      nLeg.position.set(0,nTopY+ndy*.5,nTopZ+ndz*.5);
      nLeg.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),new THREE.Vector3(0,ndy,ndz).normalize());
      gear.add(nLeg);
      const nPant=new THREE.Mesh(AeroCraft.buildWheelPantGeometry(radius*.30,radius*.18),accent);
      nPant.position.set(0,nPantY,nBotZ);gear.add(nPant);
    }else{
      const tail=new THREE.Shape();tail.moveTo(0,0);tail.lineTo(length*.43,0);tail.lineTo(length*.32,radius*2.2);tail.lineTo(length*.18,radius*2.2);tail.closePath();
      const fin=new THREE.Mesh(new THREE.ExtrudeGeometry(tail,{depth:.14,bevelEnabled:false}),accent);
      fin.rotation.y=-Math.PI/2;fin.position.set(0,radius*.34,length*.56);group.add(fin);
    }
    const propDiscs=[];
    const propBlurMat=typeof AeroCraft!=='undefined'
      ?new THREE.MeshBasicMaterial({map:AeroCraft.getPropBlurTexture(THREE),transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide})
      :null;
    for(let i=0;i<count;i++){
      const x=count===1?0:(count===4?[-.65,-.33,.33,.65][i]:(i===0?-.34:.34))*span*(profile.jet?.62:1);
      const wE=count>=2&&!profile.jet?wingAt(Math.abs(x)):null;
      const y=profile.jet?.34:count===1?-.02:(wE?wE.y-.04:wingHeight-.04);
      const z=profile.jet?length*.48:count===1?-length*.96:(wE?wE.leadZ-length*.06:-length*.36);
      if(profile.jet&&typeof AeroCraft!=='undefined'){
        const nac=AeroCraft.buildTurbofanNacelle(THREE,radius*.52,.78,{surface:accent,metal:chrome,dark:trimDark},{chevron:false});
        nac.group.scale.setScalar(.85);nac.group.position.set(x,y,z);group.add(nac.group);
        if(nac.fanGroup) blades.push(nac.fanGroup);
        if(Math.abs(x)>radius*.55){
          const pLen=Math.abs(x)-radius*.42;
          const pylon=new THREE.Mesh(new THREE.BoxGeometry(pLen,radius*.16,length*.14),accent);
          pylon.position.set(Math.sign(x)*(radius*.42+pLen*.5),y,z+length*.04);
          group.add(pylon);
        }
      }else if(count>=2){
        const nacBody=new THREE.Mesh(new THREE.CapsuleGeometry(radius*.36,length*.22,6,14),accent);
        nacBody.rotation.x=Math.PI/2;nacBody.position.set(x,wE?wE.y:wingHeight,z+length*.16);group.add(nacBody);
      }
      if(!profile.jet){
        const propGroup=new THREE.Group();propGroup.position.set(x,y,z);
        const cone=new THREE.Mesh(new THREE.ConeGeometry(radius*.22,radius*.48,18),chrome);
        cone.rotation.x=-Math.PI/2;propGroup.add(cone);
        const bladeCount=profile.propBlades??(count===1?2:3);
        const maxSafePropR=Math.max(radius*.65,y+profile.gearHeight-.22);
        const bRadius=Math.min(span*(count===1?.23:.18),maxSafePropR);
        const bladeGeo=typeof AeroCraft!=='undefined'
          ?AeroCraft.buildTwistedBlade(bRadius,radius*.16,radius*.07,.38)
          :new THREE.BoxGeometry(bRadius,.09,.09);
        for(let b=0;b<bladeCount;b++){
          const blade=new THREE.Mesh(bladeGeo,trimDark);
          blade.rotation.z=(b/bladeCount)*Math.PI*2;
          blade.rotation.x=.22;
          propGroup.add(blade);
        }
        group.add(propGroup);blades.push(propGroup);
        if(propBlurMat){
          const disc=new THREE.Mesh(new THREE.CircleGeometry(bRadius*.96,32),propBlurMat);
          disc.position.set(x,y,z);
          group.add(disc);
          propDiscs.push(disc);
        }
      }
    }
    // Detailed GA / light-aircraft interior flight deck (cabin-synced so it stays visible when outer shell hides)
    const gaCockpit=new THREE.Group();
    const gZ=-length*.40, gY=radius*.64;
    const panelDarkMat=new THREE.MeshStandardMaterial({color:0x151c22,roughness:.74});
    const glare=new THREE.Mesh(new THREE.BoxGeometry(radius*1.58,.06,length*.14),panelDarkMat);
    glare.position.set(0,gY+radius*.17,gZ+length*.01);
    gaCockpit.add(glare);
    const dashHousing=new THREE.Mesh(new THREE.BoxGeometry(radius*1.50,radius*.42,length*.09),panelDarkMat);
    dashHousing.position.set(0,gY-radius*.03,gZ-length*.015);
    gaCockpit.add(dashHousing);
    // Forward engine cowling & roof brow framing the windscreen
    const cowlHood=new THREE.Mesh(new THREE.BoxGeometry(radius*1.16,radius*.18,length*.24),trimDark);
    cowlHood.position.set(0,gY-radius*.02,gZ-length*.15);cowlHood.rotation.x=-.08;
    gaCockpit.add(cowlHood);
    const roofBrow=new THREE.Mesh(new THREE.BoxGeometry(radius*1.52,.07,length*.12),panelDarkMat);
    roofBrow.position.set(0,gY+radius*.64,gZ+length*.09);
    gaCockpit.add(roofBrow);
    for(const s of [-1,1]){
      const apillar=new THREE.Mesh(new THREE.BoxGeometry(.034,radius*.66,.042),panelDarkMat);
      apillar.position.set(s*radius*.68,gY+radius*.40,gZ+length*.04);
      apillar.rotation.x=.38;apillar.rotation.z=-s*.14;
      gaCockpit.add(apillar);
    }
    const gaPropDisc=new THREE.Mesh(
      new THREE.CircleGeometry(radius*1.48,28),
      new THREE.MeshBasicMaterial({map:typeof AeroCraft!=='undefined'?AeroCraft.getPropBlurTexture(THREE):null,
        transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide})
    );
    gaPropDisc.position.set(0,gY-radius*.10,gZ-length*.29);
    gaCockpit.add(gaPropDisc);
    const pfdCanvas=document.createElement('canvas');pfdCanvas.width=640;pfdCanvas.height=256;
    const pfdCtx=pfdCanvas.getContext('2d');
    const pfdTex=new THREE.CanvasTexture(pfdCanvas);pfdTex.colorSpace=THREE.SRGBColorSpace;
    const pfdScreen=new THREE.Mesh(new THREE.PlaneGeometry(radius*1.38,radius*.34),new THREE.MeshBasicMaterial({map:pfdTex}));
    pfdScreen.position.set(0,gY-radius*.02,gZ+length*.036);pfdScreen.rotation.x=-.08;
    gaCockpit.add(pfdScreen);
    const gaYokePivot=new THREE.Group();
    gaYokePivot.position.set(0,gY-radius*.14,gZ+length*.075);
    const gaStem=new THREE.Mesh(new THREE.CylinderGeometry(.022,.026,.18,10),trimDark);
    gaStem.rotation.x=Math.PI/2;gaYokePivot.add(gaStem);
    const gaWheel=new THREE.Mesh(new THREE.TorusGeometry(radius*.165,.023,8,24,Math.PI*1.35),panelDarkMat);
    gaWheel.rotation.z=Math.PI*.825;gaWheel.position.z=.08;gaYokePivot.add(gaWheel);
    gaCockpit.add(gaYokePivot);
    const gaThrPivot=new THREE.Group();
    gaThrPivot.position.set(radius*.28,gY-radius*.17,gZ+length*.06);
    const thrShaft=new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,.13,8),chrome);
    thrShaft.rotation.x=Math.PI/2;gaThrPivot.add(thrShaft);
    const thrKnob=new THREE.Mesh(new THREE.SphereGeometry(.030,10,8),accent);
    thrKnob.position.z=.07;gaThrPivot.add(thrKnob);
    gaCockpit.add(gaThrPivot);
    gaCockpit.visible=false;
    scene.add(gaCockpit);
    let lastPfd=-1;
    function updateGaCockpit(f,dt,now,inside){
      gaCockpit.visible=Boolean(inside);
      if(glass) glass.visible=!inside;
      if(!inside||!f) return;
      gaCockpit.position.copy(group.position);
      gaCockpit.quaternion.copy(group.quaternion);
      gaPropDisc.visible=!f.aircraft?.jet&&Boolean(f.engines?.some(Boolean));
      gaPropDisc.rotation.z+=(dt||.016)*(8+(f.power||0)*26);
      const roll=f.manualControls?.roll??0,pitch=f.manualControls?.pitch??0;
      const lerp=Math.min(1,(dt||.016)*14);
      gaWheel.rotation.z+=(Math.PI*.825-roll*.75-gaWheel.rotation.z)*lerp;
      gaYokePivot.position.z+=(gZ+length*.075+pitch*.055-gaYokePivot.position.z)*lerp;
      gaThrPivot.position.z+=(gZ+length*.06-(f.power??0)*.07-gaThrPivot.position.z)*lerp;
      if(now-lastPfd<90) return;
      lastPfd=now;
      const live=Boolean(f.battery);
      pfdCtx.fillStyle='#0a1218';pfdCtx.fillRect(0,0,640,256);
      if(!live) return;
      for(let d=0;d<2;d++){
        const ox=18+d*312;
        pfdCtx.fillStyle='#081c24';pfdCtx.fillRect(ox,14,292,228);
        pfdCtx.strokeStyle='#39738a';pfdCtx.strokeRect(ox,14,292,228);
        if(d===0){
          pfdCtx.save();pfdCtx.beginPath();pfdCtx.rect(ox+58,28,176,162);pfdCtx.clip();
          pfdCtx.translate(ox+146,109);pfdCtx.rotate(-(f.bank||0));pfdCtx.translate(0,(f.pitch||0)*140);
          pfdCtx.fillStyle='#2a73aa';pfdCtx.fillRect(-200,-220,400,220);
          pfdCtx.fillStyle='#785a32';pfdCtx.fillRect(-200,0,400,220);
          pfdCtx.strokeStyle='#ffffff';pfdCtx.lineWidth=2;pfdCtx.beginPath();pfdCtx.moveTo(-160,0);pfdCtx.lineTo(160,0);pfdCtx.stroke();
          pfdCtx.restore();
          const ias=Math.round((f.speed||0)*1.94384),alt=Math.round((f.y||0)*3.28084);
          pfdCtx.fillStyle='#e6f9ff';pfdCtx.font='bold 22px monospace';
          pfdCtx.fillText(ias+' KT',ox+12,226);
          pfdCtx.fillText(alt+' FT',ox+185,226);
        }else{
          const hdg=Math.round(((f.heading||0)*180/Math.PI+360)%360);
          pfdCtx.strokeStyle='#48c4d8';pfdCtx.lineWidth=2;
          pfdCtx.beginPath();pfdCtx.arc(ox+146,120,68,0,Math.PI*2);pfdCtx.stroke();
          pfdCtx.fillStyle='#8ef2c5';pfdCtx.font='bold 20px monospace';
          pfdCtx.fillText('HDG '+String(hdg).padStart(3,'0')+'°',ox+16,44);
          pfdCtx.fillText('THR '+Math.round((f.power||0)*100)+'%',ox+168,44);
          pfdCtx.fillStyle='#ffd27a';pfdCtx.fillText('NAV · TAIWAN',ox+78,226);
        }
      }
      pfdTex.needsUpdate=true;
    }
    group.userData={gear,blades,surfaces,navLights,half:length,radius,wheels:[],flaps:surfaces,palletMeshes:[],propDiscs,propBlurMat,cockpitCanopy:glass,cabin:gaCockpit,updateGaCockpit};
    scene.add(group);
    return group;
  }

  function createCrashVFX(scene){
    const group=new THREE.Group();
    group.name='Crash VFX System';
    scene.add(group);
    let active=false,startTime=0,impactScale=1,origin=new THREE.Vector3();
    const blastLight=new THREE.PointLight(0xff9b38,0,340,1.3);
    group.add(blastLight);
    const scorchMat=new THREE.MeshBasicMaterial({color:0x0b0b0c,transparent:true,opacity:0,depthWrite:false});
    const scorch=new THREE.Mesh(new THREE.CircleGeometry(24,28),scorchMat);
    scorch.rotation.x=-Math.PI/2;
    scorch.visible=false;
    group.add(scorch);
    const craterMat=new THREE.MeshBasicMaterial({color:0xff4d0a,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    const crater=new THREE.Mesh(new THREE.CircleGeometry(9,24),craterMat);
    crater.rotation.x=-Math.PI/2;
    crater.visible=false;
    group.add(crater);
    const flashMat=new THREE.MeshBasicMaterial({color:0xfff6d1,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    const flash=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),flashMat);
    flash.visible=false;
    group.add(flash);
    const fireMat=new THREE.MeshBasicMaterial({color:0xff5500,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    const fireInnerMat=new THREE.MeshBasicMaterial({color:0xffe488,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    const fireGroup=new THREE.Group();
    const firePuffs=[];
    for(let i=0;i<18;i++){
      const inner=i<6;
      const s=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),inner?fireInnerMat:fireMat);
      const bx=(Math.random()-.5)*(inner?1.4:3.6),by=Math.random()*(inner?1.2:2.8),bz=(Math.random()-.5)*(inner?1.4:3.6);
      s.position.set(bx,by,bz);
      const rScale=(inner?0.75:1.05)+Math.random()*0.6;
      s.scale.setScalar(rScale);
      fireGroup.add(s);
      firePuffs.push({mesh:s,bx,by,bz,vx:(Math.random()-.5)*6,vy:4+Math.random()*11,vz:(Math.random()-.5)*6,rScale});
    }
    group.add(fireGroup);
    const waveMat=new THREE.MeshBasicMaterial({color:0xffe9cc,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    const wave=new THREE.Mesh(new THREE.RingGeometry(0.85,1.25,40),waveMat);
    wave.rotation.x=-Math.PI/2;
    group.add(wave);
    const wave2Mat=new THREE.MeshBasicMaterial({color:0xff9a44,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    const wave2=new THREE.Mesh(new THREE.RingGeometry(0.9,1.22,36),wave2Mat);
    wave2.rotation.set(-Math.PI*0.36,0.28,0);
    group.add(wave2);
    const debrisGeo=new THREE.BoxGeometry(.55,.35,.75);
    const sparkGeo=new THREE.BoxGeometry(.22,.22,1.1);
    const debrisMat=new THREE.MeshBasicMaterial({color:0xffaa33,toneMapped:false});
    const sparkMat=new THREE.MeshBasicMaterial({color:0xfff0a0,blending:THREE.AdditiveBlending,toneMapped:false});
    const debrisList=[];
    for(let i=0;i<60;i++){
      const isSpark=i%2===0;
      const d=new THREE.Mesh(isSpark?sparkGeo:debrisGeo,isSpark?sparkMat:debrisMat);
      d.visible=false;
      group.add(d);
      debrisList.push({mesh:d,pos:new THREE.Vector3(),vel:new THREE.Vector3(),rot:new THREE.Vector3(),isSpark});
    }
    const smokeMats=[
      new THREE.MeshBasicMaterial({color:0x1b1c1f,transparent:true,opacity:0,depthWrite:false}),
      new THREE.MeshBasicMaterial({color:0x2f2822,transparent:true,opacity:0,depthWrite:false}),
      new THREE.MeshBasicMaterial({color:0x3c3d42,transparent:true,opacity:0,depthWrite:false})
    ];
    const smokeList=[];
    for(let i=0;i<44;i++){
      const sm=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),smokeMats[i%smokeMats.length]);
      sm.visible=false;
      group.add(sm);
      smokeList.push({mesh:sm,pos:new THREE.Vector3(),vel:new THREE.Vector3(),life:0,maxLife:4.5,scale:2});
    }

    function trigger(x,y,z,vx=0,vz=0,speed=50){
      active=true;
      startTime=performance.now();
      impactScale=clamp((speed||55)/55,0.85,1.85);
      origin.set(x,y,z);
      blastLight.position.set(x,y+6,z);
      blastLight.intensity=22*impactScale;
      scorch.position.set(x,y+0.1,z);
      scorch.scale.setScalar(impactScale);
      scorch.visible=true;
      scorchMat.opacity=0.92;
      crater.position.set(x,y+0.14,z);
      crater.scale.setScalar(impactScale);
      crater.visible=true;
      craterMat.opacity=0.95;
      flash.position.set(x,y+2.5,z);
      flash.scale.setScalar(2);
      flash.visible=true;
      flashMat.opacity=1;
      fireGroup.position.set(x,y+1.2,z);
      fireGroup.scale.set(1,1,1);
      fireGroup.visible=true;
      fireMat.opacity=0.96;
      fireInnerMat.opacity=0.98;
      firePuffs.forEach(p=>p.mesh.position.set(p.bx,p.by,p.bz));
      wave.position.set(x,y+0.45,z);
      wave.scale.set(1,1,1);
      wave.visible=true;
      waveMat.opacity=0.92;
      wave2.position.set(x,y+2.2,z);
      wave2.scale.set(1,1,1);
      wave2.visible=true;
      wave2Mat.opacity=0.8;
      debrisMat.color.setHex(0xff9922);
      debrisList.forEach((d,i)=>{
        d.pos.set(x+(Math.random()-.5)*3.5,y+1.2+Math.random()*2,z+(Math.random()-.5)*3.5);
        const angle=(i/debrisList.length)*Math.PI*2+(Math.random()-.5)*.45;
        const hspeed=(d.isSpark?22:14)+Math.random()*42+(speed||55)*0.32;
        d.vel.set(Math.cos(angle)*hspeed+vx*0.25,(12+Math.random()*32)*impactScale,Math.sin(angle)*hspeed+vz*0.25);
        d.rot.set(Math.random()*11,Math.random()*11,Math.random()*11);
        d.mesh.position.copy(d.pos);
        d.mesh.visible=true;
      });
      smokeList.forEach((s,i)=>{
        s.life=-i*0.07;
        s.maxLife=4.2+Math.random()*2.4;
        const cap=i<22;
        s.pos.set(x+(Math.random()-.5)*(cap?6:3),y+(cap?4:0.8),z+(Math.random()-.5)*(cap?6:3));
        s.vel.set((Math.random()-.5)*(cap?11:4),(cap?14:7)+Math.random()*11,(Math.random()-.5)*(cap?11:4));
        s.scale=(2.8+Math.random()*3.2)*impactScale;
        s.mesh.visible=false;
      });
    }

    function update(dt,groundFn){
      if(!active) return;
      const elapsed=(performance.now()-startTime)/1000;
      if(elapsed>22){active=false;blastLight.intensity=0;return;}
      if(elapsed<0.45){
        flash.visible=true;
        const flScale=(3+elapsed*68)*impactScale;
        flash.scale.setScalar(flScale);
        flashMat.opacity=Math.max(0,1-elapsed/0.45);
      }else{
        flash.visible=false;
      }
      blastLight.intensity=elapsed<0.35?(24*impactScale*(1-elapsed*0.9)):elapsed<4.5?Math.max(0,10*impactScale*(1-elapsed/4.5)*(0.75+0.25*Math.sin(elapsed*22))):0;
      if(elapsed<3.8){
        const bloom=elapsed<1.1?(1+elapsed*24):(27.4+(elapsed-1.1)*6.5);
        fireGroup.scale.setScalar(bloom*impactScale);
        fireGroup.position.y=origin.y+Math.min(18,elapsed*9.5)*impactScale;
        fireMat.opacity=Math.max(0,0.96*(1-elapsed/3.8));
        fireInnerMat.opacity=Math.max(0,0.98*(1-elapsed/1.8));
        firePuffs.forEach(p=>{
          p.mesh.position.set(p.bx+p.vx*elapsed*0.09,p.by+p.vy*elapsed*0.08,p.bz+p.vz*elapsed*0.09);
        });
        if(elapsed<0.32) fireMat.color.setHex(0xfff1a8);
        else if(elapsed<0.95) fireMat.color.setHex(0xff6b1a);
        else if(elapsed<2.1) fireMat.color.setHex(0xd93812);
        else fireMat.color.setHex(0x6e140a);
      }else{
        fireGroup.visible=false;
      }
      if(elapsed<1.8){
        const wScale=(1+elapsed*74)*impactScale;
        wave.scale.set(wScale,wScale,1);
        waveMat.opacity=Math.max(0,0.9*(1-elapsed/1.8));
        const w2Scale=(1+elapsed*52)*impactScale;
        wave2.scale.set(w2Scale,w2Scale,1);
        wave2Mat.opacity=Math.max(0,0.75*(1-elapsed/1.5));
      }else{
        wave.visible=false;
        wave2.visible=false;
      }
      craterMat.opacity=elapsed<9?Math.max(0,0.88*(1-elapsed/9)*(0.7+0.3*Math.sin(elapsed*11))):0;
      crater.visible=craterMat.opacity>0.01;
      debrisMat.color.setHex(elapsed<2.5?0xffaa33:0x443322);
      debrisList.forEach(d=>{
        if(!d.mesh.visible) return;
        d.vel.y-=30*dt;
        d.pos.addScaledVector(d.vel,dt);
        const gy=groundFn?groundFn(d.pos.x,d.pos.z):origin.y;
        if(d.pos.y<=gy+0.25){
          d.pos.y=gy+0.25;
          d.vel.y=-d.vel.y*(d.isSpark?0.22:0.36);
          d.vel.x*=0.62;d.vel.z*=0.62;
        }
        d.mesh.position.copy(d.pos);
        d.mesh.rotation.x+=d.rot.x*dt;
        d.mesh.rotation.y+=d.rot.y*dt;
        if(elapsed>(d.isSpark?4.2:10)) d.mesh.visible=false;
      });
      const smokeFade=elapsed>14?Math.max(0,1-(elapsed-14)/8):1;
      smokeMats[0].opacity=0.68*smokeFade;
      smokeMats[1].opacity=0.52*smokeFade;
      smokeMats[2].opacity=0.40*smokeFade;
      smokeList.forEach(s=>{
        s.life+=dt;
        if(s.life>0&&s.life<s.maxLife){
          s.mesh.visible=true;
          s.pos.addScaledVector(s.vel,dt);
          s.vel.x*=(1-0.25*dt);
          s.vel.z*=(1-0.25*dt);
          s.mesh.position.copy(s.pos);
          const progress=s.life/s.maxLife;
          const currentScale=s.scale*(0.8+progress*6.8);
          s.mesh.scale.set(currentScale,currentScale*1.15,currentScale);
        }else if(s.life>=s.maxLife&&elapsed<15){
          s.life=0;
          s.pos.set(origin.x+(Math.random()-.5)*6,origin.y+1,origin.z+(Math.random()-.5)*6);
          s.vel.set((Math.random()-.5)*5,8+Math.random()*10,(Math.random()-.5)*5);
        }else{
          s.mesh.visible=false;
        }
      });
      if(elapsed>12){
        scorchMat.opacity=Math.max(0,0.92*(1-(elapsed-12)/10));
      }
    }
    function reset(){
      active=false;
      blastLight.intensity=0;
      scorch.visible=false;
      crater.visible=false;
      flash.visible=false;
      fireGroup.visible=false;
      wave.visible=false;
      wave2.visible=false;
      debrisList.forEach(d=>{d.mesh.visible=false;});
      smokeList.forEach(s=>{s.mesh.visible=false;s.life=0;});
    }
    return {trigger,update,reset};
  }

  function createContrailSystem(scene){
    const group=new THREE.Group();
    group.name='Engine Contrails';
    scene.add(group);
    const count=90;
    const puffGeo=new THREE.SphereGeometry(1,8,6);
    const puffMat=new THREE.MeshBasicMaterial({color:0xf5f8fb,transparent:true,opacity:0.35,depthWrite:false});
    const puffs=[];
    for(let i=0;i<count;i++){
      const m=new THREE.Mesh(puffGeo,puffMat);
      m.visible=false;
      group.add(m);
      puffs.push({mesh:m,pos:new THREE.Vector3(),age:0,life:6.0,scale:1});
    }
    let nextEmit=0,emitIndex=0;
    function update(f,dt,now){
      const highAlt=f.airborne&&f.y>7200&&f.engines?.some(Boolean)&&f.fuel>0;
      if(highAlt&&now>=nextEmit){
        nextEmit=now+65;
        const span=f.aircraft.geometry[2];
        const half=f.aircraft.geometry[0];
        const rad=f.aircraft.geometry[1];
        const count=f.aircraft.geometry[4]||2;
        const rot=new THREE.Euler(f.pitch,-f.heading,f.bank,'YXZ');
        const quat=new THREE.Quaternion().setFromEuler(rot);
        for(let e=0;e<(count===4?4:2);e++){
          const factor=count===4?[-0.65,-0.33,0.33,0.65][e]:[-0.38,0.38][e];
          const localOffset=new THREE.Vector3(factor*span,-rad*0.45,half*0.4);
          localOffset.applyQuaternion(quat);
          const p=puffs[emitIndex%puffs.length];
          emitIndex++;
          p.pos.set(f.x+localOffset.x,f.y+localOffset.y,f.z+localOffset.z);
          p.age=0;
          p.scale=1.6;
          p.mesh.position.copy(p.pos);
          p.mesh.scale.set(p.scale,p.scale,p.scale);
          p.mesh.visible=true;
        }
      }
      puffs.forEach(p=>{
        if(!p.mesh.visible) return;
        p.age+=dt;
        if(p.age>=p.life){
          p.mesh.visible=false;
        }else{
          const frac=p.age/p.life;
          const sc=p.scale*(1+frac*8.5);
          p.mesh.scale.set(sc,sc,sc);
          p.mesh.position.y+=dt*0.4;
        }
      });
    }
    function reset(){
      nextEmit=0;
      puffs.forEach(p=>{p.mesh.visible=false;p.age=0;});
    }
    return {update,reset};
  }

  const crashVFX=createCrashVFX(scene);
  const contrailVFX=createContrailSystem(scene);
  const transonicVFX=typeof visualFX!=='undefined'?visualFX.createTransonicVFX(THREE,scene):{update:()=>{}};
  const cumulusField=typeof visualFX!=='undefined'&&visualFX.createVolumetricCumulusField?visualFX.createVolumetricCumulusField(THREE,scene):{update:()=>{}};
  let crashShake=0;
  let stormRainMesh=null;
  function createTouchdownSmokeAndVortex(scene){
    const grp=new THREE.Group();grp.name='Tire Smoke & Vortices';scene.add(grp);
    const puffGeo=new THREE.SphereGeometry(1,8,6);
    const puffMat=new THREE.MeshBasicMaterial({color:0xebf2f7,transparent:true,opacity:.32,depthWrite:false});
    const puffs=[];
    for(let i=0;i<36;i++){
      const m=new THREE.Mesh(puffGeo,puffMat);m.visible=false;grp.add(m);
      puffs.push({m,life:0,max:1,vx:0,vy:0,vz:0,s0:.4});
    }
    let cursor=0;
    function spawn(x,y,z,vx,vy,vz,s0,maxLife){
      const p=puffs[cursor];cursor=(cursor+1)%puffs.length;
      p.m.position.set(x,y,z);p.m.scale.setScalar(s0);p.m.visible=true;
      p.vx=vx;p.vy=vy;p.vz=vz;p.s0=s0;p.life=0;p.max=maxLife;
    }
    function update(dt){
      for(const p of puffs){
        if(!p.m.visible) continue;
        p.life+=dt;
        if(p.life>=p.max){p.m.visible=false;continue;}
        p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.m.position.z+=p.vz*dt;
        const t=p.life/p.max;
        p.m.scale.setScalar(p.s0*(1+t*2.8));
      }
    }
    function reset(){
      for(const p of puffs){p.m.visible=false;p.life=0;}
    }
    return {spawn,update,reset};
  }
  const aeroFX=createTouchdownSmokeAndVortex(scene);
  const models=new Map(),airlinerDetails={};
  const highDefScripts={
    b773:{src:'b773-highdef.js?v=73',ready:()=>typeof buildB773Airframe==='function'},
    sf748:{src:'b748f-highdef.js?v=74',ready:()=>typeof buildB748FAirframe==='function'},
    an124:{src:'an124-highdef.js?v=4',ready:()=>typeof buildAn124Airframe==='function'},
    sf16:{src:'f16-highdef.js?v=1',ready:()=>typeof buildF16Airframe==='function'},
    f16v:{src:'f16-highdef.js?v=1',ready:()=>typeof buildF16Airframe==='function'},
    f14b:{src:'f14-highdef.js?v=1',ready:()=>typeof buildF14Airframe==='function'},
    fa18c:{src:'fa18-highdef.js?v=2',ready:()=>typeof buildFa18Airframe==='function'}
  };
  const highDefLoading=new Set();
  function disposeCachedModel(id,old){
    if(!old)return;
    if(old.userData)old.userData.disposed=true;
    const geos=new Set(),mats=new Set(),texs=new Set();
    const sharedBump=typeof AeroCraft!=='undefined'&&AeroCraft.getPanelBumpTexture?AeroCraft.getPanelBumpTexture(THREE):null;
    for(const root of [old,old.userData?.cabin,old.userData?.downloaded])if(root){root.removeFromParent();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){mats.add(m);for(const k of ['map','emissiveMap','roughnessMap','metalnessMap','normalMap','bumpMap','alphaMap']){if(m[k]&&m[k]!==environment&&m[k]!==landTexture&&m[k]!==sharedBump)texs.add(m[k]);}}});}
    texs.forEach(t=>t.dispose?.());geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());
    aircraftSkins.releaseProfile?.(id);
    models.delete(id);delete airlinerDetails[id];
  }
  function aircraftModel(profile){
    const hd=highDefScripts[profile.id];
    if(hd&&!hd.ready()&&!highDefLoading.has(hd.src)){
      highDefLoading.add(hd.src);
      loadLazyScript(hd.src,()=>{
        for(const [id,spec] of Object.entries(highDefScripts)){
          if(spec.src===hd.src&&models.has(id))disposeCachedModel(id,models.get(id));
        }
      });
    }
    if(models.has(profile.id))return models.get(profile.id);
    if(models.size>=4){
      const victim=[...models.keys()].find(id=>id!==flight?.aircraft.id);
      if(victim)disposeCachedModel(victim,models.get(victim));
    }
    const model=profile.helicopter?buildHelicopter(profile,scene):profile.role?buildBenchmarkAirframe(profile,scene):makeAircraft(profile,fleet.indexOf(profile));
    if(profile.role==='fighter'&&!model.userData.skipGenericFighterRefinement)refineFighter(model,profile);
    if(typeof aircraftSkins!=='undefined') aircraftSkins.applyLivery(model,profile,THREE);
    model.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});
    if(profile.role==='passenger'||profile.role==='cargo'){
      airlinerDetails[profile.id]=(profile.id==='b773'&&typeof refineB773FlightDeck==='function')?
        refineB773FlightDeck(model,profile):
        (profile.id==='sf748'&&typeof refineB748FFlightDeck==='function')?
        refineB748FFlightDeck(model,profile):
        (profile.id==='an124'&&typeof refineAn124FlightDeck==='function')?
        refineAn124FlightDeck(model,profile):
        refineAirliner(model,{twin:(profile.geometry[4]??2)===2});
    }
    if(typeof cockpitEnhancements!=='undefined') cockpitEnhancements.enhanceCockpit(model,profile,THREE);
    if(typeof cockpitElectrical!=='undefined'&&model.userData&&model.userData.cabin){
      cockpitElectrical.buildSwitchPanel(THREE,model.userData.cabin,profile.role==='fighter',profile);
    }
    models.set(profile.id,model);
    return model;
  }
  let lookClickBlockUntil=0;
  const raycaster=new THREE.Raycaster();
  addEventListener('click',event=>{
    if(performance.now()<lookClickBlockUntil)return;
    if(event.target.closest('button,input,select,textarea,details,a'))return;
    if(!flight||!airlinerDetails[flight.aircraft.id]||cameraMode!==1||flight.cabinView||replay)return;
    const mouse=new THREE.Vector2(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
    raycaster.setFromCamera(mouse,camera);
    const hit=raycaster.intersectObjects(airlinerDetails[flight.aircraft.id].switches)[0];
    if(!hit)return;
    const label=hit.object.userData.action;
    for(const button of byId('switches').children)if(button.textContent===label){button.click();break;}
  });
  let inspectionMode=false,hangarMode=false;
  let hangarStage,planPreviewAirport;
  let flight=null, cameraMode=0, last=performance.now(), accumulator=0, paused=false, previousFlightRate=1;
  let nextNavDraw=0,nextInstrumentDraw=0,nextHudDraw=0;
  const attitudeCanvas=byId('adiCanvas'), attitudeToggle=byId('attitudeMode');
  const attitude=new FlightAttitudeIndicator(attitudeCanvas);
  const attitudePanel=byId('attitudePanel');
  const glassCanvas=byId('glassReadouts'),glassReadouts=makeGlassReadouts(glassCanvas);
  const waypointChip=byId('waypointChip');
  const flightBar=byId('flightBar'),flightAircraft=byId('flightAircraft');
  const glideButton=byId('touchGlide'),helpGlide=byId('helpGlide'),touchAssist=byId('touchAssist');
  const attitudeModes=['clear','hud','pfd'];
  const instrumentLabels={clear:'姿態儀：隱藏',hud:'姿態儀：抬頭',pfd:'姿態儀：面板'};
  let attitudeMode='clear';
  try{
    const saved=localStorage.getItem('skybound.attitudeMode');
    if(attitudeModes.includes(saved)) attitudeMode=saved;
  }catch{}
  let glideEnabled=false;
  const helpInstruments=byId('helpInstruments');
  function applyAttitudeMode(){
    attitudePanel.dataset.mode=attitudeMode;
    attitudeCanvas.hidden=attitudeMode==='clear';
    helpInstruments.textContent=instrumentLabels[attitudeMode];
  }
  applyAttitudeMode();
  function toggleAttitude(){
    attitudeMode=attitudeModes[(attitudeModes.indexOf(attitudeMode)+1)%attitudeModes.length];
    applyAttitudeMode();
    try{localStorage.setItem('skybound.attitudeMode',attitudeMode);}catch{}
  }
  attitudeToggle.onclick=()=>{toggleAttitude();attitudeToggle.blur();};
  helpInstruments.onclick=()=>{
    toggleAttitude();
    setMobilePanel('');
  };
  function setGlide(enabled){
    if(glideEnabled!==enabled) gateProgress=null;
    glideEnabled=enabled;
    for(const button of [glideButton,helpGlide]) button.setAttribute('aria-pressed',String(enabled));
  }
  glideButton.onclick=helpGlide.onclick=()=>setGlide(!glideEnabled);
  let savedControls={};
  try{savedControls=JSON.parse(localStorage.getItem('skybound.controls.v2')||'{}')||{};}catch{}
  let settings=(typeof window!=='undefined'&&window.SkyboundInput?.getSettings)?window.SkyboundInput.getSettings():upgradeControls(savedControls);
  const persistControls=()=>{
    try{localStorage.setItem('skybound.controls.v2',JSON.stringify(settings));}catch{}
    if(typeof window!=='undefined'&&window.SkyboundInput){
      window.SkyboundInput.updateSettings?.(settings);
      window.SkyboundInput.syncKeyHints?.(document);
    }
  };
  function syncControlInputsFromSettings(){
    for(const [name,value] of Object.entries(settings)){
      const field=byId(name);
      if(!field) continue;
      if(typeof value==='boolean') field.checked=value;else field.value=value;
    }
  }
  function showControlDirections(){
    byId('gainValue').textContent=Math.round(settings.sensitivity*100)+'%';
    const pitch=settings.invert?'↑ 壓低 · ↓ 拉升':'↑ 拉升 · ↓ 壓低';
    const roll='← 左轉 · → 右轉';
    byId('controlDirections').textContent=touchControls.mode.value==='mobile'?
      '拖動搖桿 · '+(settings.invert?'向上壓低、向下拉升':'向上拉升、向下壓低')+'，左右轉向':pitch+' · '+roll;
    byId('quickControls').querySelector('summary').textContent='操控設定 · '+Math.round(settings.sensitivity*100)+'%';
  }
  persistControls();showControlDirections();
  touchControls.mode.addEventListener('change',showControlDirections);
  for(const [name,value] of Object.entries(settings)){
    const input=byId(name);
    if(!input) continue;
    if(typeof value==='boolean') input.checked=value;else input.value=value;
    input.onchange=()=>{
      settings[name]=input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value;
      persistControls();showControlDirections();input.blur();
    };
  }
  byId('sensitivity').oninput=()=>{
    settings.sensitivity=Number(byId('sensitivity').value);
    persistControls();showControlDirections();
  };
  byId('resetControls').onclick=()=>{
    settings={...settings,...defaultControls};
    for(const [name,value] of Object.entries(defaultControls)){
      const field=byId(name);
      if(!field) continue;
      if(typeof value==='boolean') field.checked=value;else field.value=value;
    }
    if(flight) flight.manualControls={pitch:0,roll:0,rudder:0};
    persistControls();showControlDirections();
    byId('resetControls').blur();
  };
  const legacyRoute=[worldRunway(2400,0),worldRunway(2700,2100),worldRunway(-3600,2100),worldRunway(-4000,0),worldRunway(-900,0)];
  const keys=new Set(), pointer={x:0,y:0,active:false};
  const cockpitView={preset:0,yaw:0,pitch:0,zoom:0,drag:null};
  const cockpitEye=new THREE.Vector3(), cockpitAim=new THREE.Vector3();
  const cockpitOrientation=new THREE.Quaternion(), lookRotation=new THREE.Quaternion();
  const cockpitAngles=new THREE.Euler(0,0,0,'YXZ');
  const visualPosition=new THREE.Vector3(),visualForward=new THREE.Vector3();
  const previousPose={};
  let poseFlight=null,chaseHeading=null,chaseHeight=0,chasePitch=0,chaseGHead=0,wasGround=true;
  function rememberPose(f){
    previousPose.x=f.x;previousPose.y=f.y;previousPose.z=f.z;
    previousPose.heading=f.heading;previousPose.pitch=f.pitch;previousPose.bank=f.bank;
  }
  const cockpitActive=()=>Boolean(flight&&(renderer.instrumentOnly||cameraMode===1)&&!flight.cabinView);
  const twoSeats=profile=>['passenger','cargo'].includes(profile?.role);
  function resetLook(){
    Object.assign(cockpitView,{yaw:0,pitch:0,zoom:0,drag:null});
  }
  function cycleCockpitView(){
    if(!cockpitActive()) return;
    cockpitView.preset=(cockpitView.preset+1)%(twoSeats(flight.aircraft)?3:2);
    resetLook();
    changeView();
  }
  const controls=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Numpad4','Numpad6','Numpad8','Numpad2','Numpad0','NumpadEnter','NumpadDecimal','Space','KeyC','KeyF','KeyR','KeyQ','KeyE','KeyX','KeyZ','KeyP','KeyB','KeyI','KeyL','KeyG','KeyV','KeyN','Home','KeyJ','KeyM','KeyH','KeyK','KeyO','KeyT']);
  document.addEventListener('change',e=>{if(flight&&e.target instanceof HTMLSelectElement) e.target.blur();});
  document.addEventListener('click',e=>{if(flight&&e.target instanceof HTMLElement){const btn=e.target.closest('button');if(btn&&btn.closest('#hud,header,.quick-controls')) btn.blur();}});
  const radar=byId('radar').getContext('2d');
  const planMap=byId('planMap').getContext('2d');
  const flightRate=byId('flightRate'),flightRateStatus=byId('flightRateStatus');
  const touchThrottle=byId('touchThrottle'),touchThrottleValue=byId('touchThrottleValue');
  flightRate.onchange=()=>{
    byId('voyageRate').value=flightRate.value;
    if(flight) saveCurrentMission(flight);
  };
  touchThrottle.oninput=()=>{
    if(!flight||replay||paused||flight.finished||flight.tow||!byId('gateGuide').hidden) return;
    if(flight.hold) stopNavigation(flight);
    if(flight.aircraft.helicopter)flight.hover=null;
    flight.power=Number(touchThrottle.value)/100;
  };
  const switches=byId('switches');
  const special=byId('special');
  let voyageFrames=[], replay=null;
  const replaySeek=byId('replaySeek');
  const replayControls=byId('replayControls');
  function updateReplayButton(){byId('playVoyage').hidden=!loadVoyage();}
  byId('replaySeek').oninput=()=>{
    if(!replay) return;
    replay.time=Number(replaySeek.value);
    trail.length=0;
  };
  byId('replayToggle').onclick=()=>{
    if(!replay) return;
    if(replay.time>=replay.duration) replay.time=0;
    replay.paused=!replay.paused;
    showTouchPause(replay.paused);
    byId('replayToggle').textContent=replay.paused?'播放回放':'暫停回放';
  };
  byId('replayRate').onclick=()=>{
    if(!replay) return;
    replay.rate=replay.rate===60?12:replay.rate===12?1:60;
    byId('replayRate').textContent='倍率 '+replay.rate+'×';
  };
  byId('playVoyage').onclick=()=>{
    const data=loadVoyage();
    if(!data) return;
    byId('aircraft').value='sf748';
    byId('lesson').value='naritaCargo';
    byId('time').value=data.time||'21:00';
    flight=makeCargoVoyage(airports.find(a=>a.code==='RCTP'),selectedAircraft(),data.node||'load',data.wind||0);
    replay={...data,time:0,duration:data.frames.at(-1)[0],rate:60,paused:false};
    beginFlight();
    replaySeek.max=replay.duration;replaySeek.value=0;
    byId('replayToggle').textContent='暫停回放';
    byId('replayRate').textContent='倍率 60×';
    replayControls.hidden=false;
    for(const control of [...switches.children,...special.querySelectorAll('input')]) control.disabled=true;
  };
  const flightAudio=makeFlightAudio();
  let audioEnabled=true, previousTouchdown=null;
  try{audioEnabled=localStorage.getItem('skybound-audio')!=='off';}catch{}
  const volume=byId('flightVolume'),volumeValue=byId('volumeValue');
  try{volume.value=localStorage.getItem('skybound-volume')??'85';}catch{}
  function syncVolume(){
    const vol=Number(volume.value)/100;
    flightAudio.volume(vol);
    if(typeof window!=='undefined') window.SkyboundVehicleAudio?.setVolume?.(vol);
    volumeValue.textContent=volume.value+'%';
  }
  volume.oninput=()=>{
    syncVolume();
    try{localStorage.setItem('skybound-volume',volume.value);}catch{}
  };
  syncVolume();
  const unlockAudio=()=>{
    if(audioEnabled){
      flightAudio.start();
      if(typeof window!=='undefined') window.SkyboundVehicleAudio?.unlockAudio?.();
    }
  };
  addEventListener('keydown',unlockAudio,{once:true});
  addEventListener('pointerdown',unlockAudio,{once:true});
  const soundButtons=[byId('sound'),byId('mobileSound')];
  function updateAudioButtons(){
    for(const button of soundButtons){
      button.setAttribute('aria-pressed',String(audioEnabled));
      button.textContent=audioEnabled?'靜音':'開音效';
    }
  }
  for(const button of soundButtons){
    button.onclick=()=>{
      audioEnabled=!audioEnabled&&flightAudio.start();
      if(typeof window!=='undefined'){
        window.SkyboundVehicleAudio?.setMuted?.(!audioEnabled);
        if(audioEnabled) window.SkyboundVehicleAudio?.unlockAudio?.();
      }
      try{localStorage.setItem('skybound-audio',audioEnabled?'on':'off');}catch{}
      updateAudioButtons();
      button.blur();
    };
  }
  updateAudioButtons();
  const statLabels=['IAS km/h','高度 m','升降 FT/M','航向','功率','襟翼／配平','地速 GS km/h','真空速 TAS km/h','Mach'];
  byId('stats').insertAdjacentHTML('afterbegin',statLabels.map(label=>'<div class="stat"><small>'+label+'</small><b></b></div>').join(''));
  const statValues=Array.from(byId('stats').querySelectorAll('b'));
  const regionTag={tw:'台灣',ea:'東亞',sea:'東南亞',me:'中東',eu:'歐洲',na:'北美',oc:'大洋洲',sa:'南美／非洲'};
  const labelAirport=r=>r.code+' '+r.name+(r.region&&r.region!=='tw'?' ['+(regionTag[r.region]||r.region)+']':'')+' · '+r.designator;
  let planMapViewMode='auto';
  const regionFilterEl=byId('airportRegion'),searchFilterEl=byId('airportSearch');
  if(regionFilterEl&&typeof AIRPORT_REGIONS!=='undefined'){
    for(const reg of AIRPORT_REGIONS) regionFilterEl.add(new Option(reg.label,reg.id));
  }
  const airportAliasMap={
    RCSS:'tsa taipei songshan 台北松山 松山機場',
    RCTP:'tpe taoyuan taipei cks 桃園國際 台北桃園',
    RCKH:'khh kaohsiung siaogang 高雄小港',
    RCYU:'hun hualien 花蓮機場',
    RCBS:'knh kinmen shangyi 金門尚義',
    RCQC:'mzg penghu makung magong 澎湖馬公',
    RCFN:'ttt taitung fengnian 台東豐年 臺東',
    RCGI:'gni green island lyudao ludao 綠島',
    RCLY:'kyd orchid island lanyu 蘭嶼',
    RCMQ:'rmq taichung chingchuankang 台中清泉崗 臺中',
    RCNN:'tnn tainan 台南機場 臺南',
    RJAA:'nrt tokyo narita 東京成田 日本',
    RJTT:'hnd tokyo haneda 東京羽田 日本',
    RJBB:'kix osaka kansai 大阪關西 日本',
    VHHH:'hkg hong kong chek lap kok 香港赤鱲角',
    ROAH:'oka okinawa naha 沖繩那霸',
    RKSI:'icn seoul incheon 首爾仁川 韓國',
    WSSS:'sin singapore changi 新加坡樟宜',
    RPLL:'mnl manila ninoy aquino 馬尼拉 菲律賓',
    VTBS:'bkk bangkok suvarnabhumi 曼谷 泰國',
    EGLL:'lhr london heathrow 倫敦希斯洛 英國',
    KJFK:'jfk new york kennedy 紐約甘迺迪 美國',
    KLAX:'lax los angeles 洛杉磯 美國',
    KSFO:'sfo san francisco 舊金山 美國',
    OMDB:'dxb dubai 杜拜 阿聯'
  };
  const normSearchText=s=>String(s||'').toLowerCase().replace(/臺/g,'台');
  function populateAirportSelects(preserveDep='RCSS',preserveDst='RCYU'){
    const regVal=regionFilterEl?.value||'all';
    const q=normSearchText((searchFilterEl?.value||'').trim());
    const depVal=byId('departure').value||preserveDep;
    const dstVal=byId('destination').value||preserveDst;
    const matches=airports.filter(r=>{
      const okReg=regVal==='all'||(r.region||'tw')===regVal;
      const alias=normSearchText((airportAliasMap[r.code]||'')+' '+(r.en||'')+' '+(r.city||''));
      const okQ=!q||r.code.toLowerCase().includes(q)||normSearchText(r.name).includes(q)||normSearchText(regionTag[r.region]||'').includes(q)||alias.includes(q);
      return okReg&&okQ;
    });
    const build=(selVal)=>{
      const list=matches.some(r=>r.code===selVal)?matches:[...matches,...airports.filter(r=>r.code===selVal)];
      return list.map(r=>new Option(labelAirport(r),r.code));
    };
    byId('departure').replaceChildren(...build(depVal));
    byId('destination').replaceChildren(...build(dstVal));
    byId('departure').value=airports.some(r=>r.code===depVal)?depVal:'RCSS';
    byId('destination').value=airports.some(r=>r.code===dstVal)?dstVal:'RCYU';
  }
  populateAirportSelects('RCSS','RCYU');
  if(regionFilterEl) regionFilterEl.addEventListener('change',()=>populateAirportSelects());
  if(searchFilterEl) searchFilterEl.addEventListener('input',()=>populateAirportSelects());
  byId('planMapModeBar')?.addEventListener('click',e=>{
    const btn=e.target.closest('[data-plan-map]');
    if(!btn) return;
    planMapViewMode=btn.dataset.planMap||'auto';
    byId('planMapModeBar').querySelectorAll('[data-plan-map]').forEach(b=>b.classList.toggle('active',b===btn));
    drawPlan();
  });
  const planeCategory=byId('aircraftCategory');
  for(const [value,label] of Object.entries(fleetCategories))planeCategory.add(new Option(label,value));
  function populateAircraft(selected){
    const cat=planeCategory.value||'all';
    const matching=fleet.filter(p=>fleetMatches(p,cat));
    const others=cat==='all'?[]:fleet.filter(p=>!fleetMatches(p,cat));
    const ordered=[...matching,...others];
    byId('aircraft').replaceChildren(...ordered.map(p=>{
      const inCat=fleetMatches(p,cat);
      const prefix=!inCat?'[其他] ':'';
      const o=new Option(prefix+p.name+(aircraftUnlocked(p)?'':' 🔒'),p.id);
      o.hidden=!inCat;
      return o;
    }));
    if(matching.some(p=>p.id===selected))byId('aircraft').value=selected;
    else if(matching.length)byId('aircraft').value=(matching.find(aircraftUnlocked)||matching[0]).id;
  }
  populateAircraft('a223');
  planeCategory.onchange=()=>{populateAircraft(byId('aircraft').value);drawPlan();};
  byId('aircraft').value='a223';
  const selectedAircraft=()=>fleet.find(m=>m.id===byId('aircraft').value)||fleet[0];
  const selectedAirport=name=>airports.find(r=>r.code===byId(name).value);
  function parsePlan(custom=true){
    const departure=selectedAirport('departure'), destination=selectedAirport('destination');
    const auto=regionalRoute(departure,destination);
    const lines=custom?byId('waypoints').value.trim().split(/\r?\n/).filter(Boolean):[];
    const route=lines.length?lines.map((line,i)=>{
      const match=line.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if(!match) throw new Error('航點 '+(i+1)+' 請輸入「緯度,經度」。');
      const lat=Number(match[1]), lon=Number(match[2]);
      if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-85||lat>85||lon<-180||lon>180)
        throw new Error('航點 '+(i+1)+' 經緯度範圍無效。');
      const point=geoPoint(lat,lon);
      const domestic=(departure.region||'tw')==='tw'&&(destination.region||'tw')==='tw';
      const [left,top,width,height]=taiwanSatelliteData.overview;
      if(domestic&&(point.x<left||point.x>left+width||point.z<top||point.z>top+height))
        throw new Error('國內航線航點 '+(i+1)+' 超出台灣地景範圍。');
      return {name:'自訂航點 '+(i+1),lat,lon,...point};
    }).concat(auto.slice(-2)):auto;
    return {departure,destination,route};
  }
  function mapPath(context,points,project,color,width=2){
    context.strokeStyle=color;
    context.lineWidth=width;
    context.beginPath();
    points.forEach((point,i)=>i===0?context.moveTo(...project(point)):context.lineTo(...project(point)));
    context.stroke();
  }
  const airlineRoute=()=>{
    const to=byId('airlineRoute').value;
    const from=['RCQC','RCBS'].includes(to)?'RCSS':'RCTP';
    return [from,to].map(code=>airports.find(a=>a.code===code));
  };
  const compatibleAirline=canDispatchPassenger;
  const shortRunwayNote=(plane,from,to)=>!plane.regionalGates&&[from,to].some(r=>r.length<3000||r.width<55)?
    ' · 提示：此機場跑道偏短或偏窄，仍可自行選擇':'';
  let lastBriefPlane;
  let hangarLiveries={};
  function updateHangar(){
    const career=readCareer(),aircraft=selectedAircraft();
    hangarLiveries=career.liveries??{};
    const available=Boolean(aircraft.role),owned=career.owned?.[aircraft.id];
    byId('hangarShop').hidden=false;
    byId('buyLivery').hidden=!available;
    byId('buyPlane').hidden=!available;
    byId('buyLivery').disabled=Boolean(hangarLiveries[aircraft.id]);
    byId('buyPlane').disabled=!hangarPrices[aircraft.id]||Boolean(owned);
    byId('shopInfo').textContent=available?('海灣青塗裝 '+(hangarLiveries[aircraft.id]?'已購買':liveryPrice.toLocaleString()+' 金幣')+
      (hangarPrices[aircraft.id]?' · '+(owned?'已擁有':'買機 '+hangarPrices[aircraft.id].toLocaleString()+' 金幣 · 未購買時每個載客航班租金 4,500'):'')):'全機型皆可免費切換上方「機身塗裝貼膜」主題';
    const quote=maintenanceQuote(career,aircraft);
    const maintenance=byId('servicePlane');
    maintenance.hidden=byId('maintenanceInfo').hidden=!quote.owned;
    maintenance.disabled=quote.busy||!quote.cost||career.money<quote.cost;
    maintenance.textContent='維修至 100% · '+quote.cost.toLocaleString()+' 金幣';
    byId('maintenanceInfo').textContent='機況 '+quote.condition+'%'+(quote.busy?' · 航班進行中':
      quote.condition<minimumDispatchCondition?' · 需維修後才能接定期航班':' · 可執飛定期航班');
  }
  const liveryThemeSelect=byId('liveryThemeSelect'), hangarLiverySelect=byId('hangarLiverySelect');
  let pendingHangarLivery=null;
  function previewHangarLiveryUI(themeId){
    pendingHangarLivery=themeId||null;
    if(typeof FleetCommerce!=='undefined'&&FleetCommerce.preview){
      FleetCommerce.preview(displayedAircraft()?.id,pendingHangarLivery);
    }
    const targetProfile=hangarMode?displayedAircraft():selectedAircraft();
    if(targetProfile&&models.has(targetProfile.id)&&typeof aircraftSkins!=='undefined'&&aircraftSkins.reapplyLivery){
      aircraftSkins.reapplyLivery(models.get(targetProfile.id),targetProfile,THREE,themeId||'default');
    }
    const infoEl=byId('hangarInfo');
    if(infoEl&&themeId){
      const owned=typeof FleetCommerce==='undefined'||FleetCommerce.paintOwned(themeId);
      infoEl.dataset.liveryPreview=themeId;
      if(!infoEl.textContent.includes('預覽塗裝')) infoEl.textContent+=' · 預覽塗裝中（點「確認套用塗裝」後才儲存'+(owned?'':'，商店塗裝需先購買')+'）';
    }
  }
  function syncLiveryThemeUI(themeId){
    pendingHangarLivery=null;
    if(typeof FleetCommerce!=='undefined'&&FleetCommerce.clearPreview) FleetCommerce.clearPreview();
    if(typeof aircraftSkins!=='undefined'&&aircraftSkins.setSelectedTheme&&themeId){
      aircraftSkins.setSelectedTheme(themeId);
    }
    const current=typeof aircraftSkins!=='undefined'&&aircraftSkins.getSelectedTheme?aircraftSkins.getSelectedTheme():(themeId||'default');
    if(liveryThemeSelect) liveryThemeSelect.value=current;
    if(hangarLiverySelect) hangarLiverySelect.value=current;
    const targetProfile=flight?.aircraft||(hangarMode?displayedAircraft():selectedAircraft());
    if(targetProfile&&models.has(targetProfile.id)&&typeof aircraftSkins!=='undefined'&&aircraftSkins.reapplyLivery){
      aircraftSkins.reapplyLivery(models.get(targetProfile.id),targetProfile,THREE,current);
    }
  }
  if(liveryThemeSelect){
    liveryThemeSelect.addEventListener('change',()=>syncLiveryThemeUI(liveryThemeSelect.value));
  }
  if(hangarLiverySelect){
    hangarLiverySelect.addEventListener('change',()=>previewHangarLiveryUI(hangarLiverySelect.value));
  }
  const hangarApplyLiveryBtn=byId('hangarApplyLivery');
  if(hangarApplyLiveryBtn){
    hangarApplyLiveryBtn.addEventListener('click',()=>{
      const chosen=hangarLiverySelect?.value||'default';
      if(typeof FleetCommerce!=='undefined'&&!FleetCommerce.paintOwned(chosen)){
        const r=FleetCommerce.purchase('paint',chosen);
        if(!r.ok){if(byId('hangarInfo')) byId('hangarInfo').textContent=r.message;return;}
      }
      syncLiveryThemeUI(chosen);
      if(byId('hangarInfo')) byId('hangarInfo').textContent='已確認套用並儲存塗裝。';
    });
  }
  syncLiveryThemeUI();
  for(const [id,item] of [['buyLivery','livery'],['buyPlane','plane']]){
    byId(id).onclick=()=>{
      const ok=purchaseHangar(selectedAircraft(),item);
      byId('shopMessage').textContent=ok?'已購買':'餘額不足或無法儲存';
      updateAirlinePlan();
      if(ok) window.SkyboundCampaign?.refreshCareerUI?.();
    };
  }
  byId('servicePlane').onclick=()=>{
    const ok=serviceHangar(selectedAircraft());
    byId('shopMessage').textContent=ok?'維修完成，機況已恢復至 100%':'目前無法維修';
    updateAirlinePlan();
    if(ok) window.SkyboundCampaign?.refreshCareerUI?.();
  };
  function updateAirlinePlan(){
    updateHangar();
    const active=byId('lesson').value==='airline';
    byId('airlinePlan').hidden=!active;
    const career=readCareer();
    byId('wallet').textContent='帳戶資金 $'+career.money.toLocaleString()+'（與故事／改裝共用 · 存在目前瀏覽器）';
    const passengers=passengerCheckpoints(career);
    const missions=missionCheckpoints();
    function fillSaved(select,flights,id){
      const previous=select.value;
      select.replaceChildren(...flights.map(f=>new Option(
        f.aircraft.name+' · '+f.departure.code+' → '+f.destination.code+' · '+Math.floor(f.elapsed/60)+' 分',id(f))));
      if([...select.options].some(option=>option.value===previous)) select.value=previous;
      select.hidden=flights.length===0;
    }
    fillSaved(byId('savedAirline'),passengers,f=>f.service.id);
    fillSaved(byId('savedMission'),missions.map(checkpoint=>checkpoint.flight),f=>f.checkpointId);
    byId('resumeAirline').hidden=!passengers.length;
    byId('resumeMission').hidden=byId('discardMission').hidden=!missions.length;
    byId('planResumes').hidden=!passengers.length&&!missions.length;
    if(!active) return;
    const aircraft=selectedAircraft();
    const field=byId('airlineFuel');
    const [from,to]=airlineRoute();
    if(!compatibleAirline(aircraft,from,to)){
      byId('passengerBrief').textContent='載客任務請選擇客機；機場不限制機型尺寸。離島航線建議 A220-300。';
      byId('fuelPreview').textContent='';
      field.disabled=true;
      return;
    }
    const quote=maintenanceQuote(career,aircraft);
    if(quote.owned&&quote.condition<minimumDispatchCondition){
      byId('passengerBrief').textContent='自有客機機況 '+quote.condition+'%，請先在機庫工坊維修。';
      byId('fuelPreview').textContent='';
      field.disabled=true;
      return;
    }
    const brief=passengerBrief(aircraft,from,to);
    field.disabled=false;
    field.min=brief.estimated+brief.reserve;field.max=brief.capacity;
    const briefKey=aircraft.id+to.code;
    if(lastBriefPlane!==briefKey||!field.value) field.value=Math.min(Number(field.min),Number(field.max));
    lastBriefPlane=briefKey;
    const fuel=Number(field.value);
    const weight=aircraft.mass+fuel-brief.capacity;
    byId('passengerBrief').textContent=from.name+' → '+to.name+' · '+(brief.distance*1.852).toFixed(0)+' km · 班表 '+brief.schedule+
      ' 分鐘 · '+byId('weather').selectedOptions[0].text+' · '+brief.passengers+' 人／'+brief.passengers+' 座 · 行李 '+
      (brief.passengers*15).toLocaleString()+' kg · 基本報酬 '+brief.base.toLocaleString()+' 金幣'+shortRunwayNote(aircraft,from,to);
    byId('fuelPreview').textContent='預估航程耗油 '+brief.estimated+' kg · 備降及備用 '+brief.reserve+
      ' kg · 估計起飛重量 '+weight.toLocaleString()+' kg · 估計可用 '+Math.round(60*fuel/brief.hourlyFuel)+
      ' 分鐘 · 估計用油費 '+Math.round(brief.estimated*.8).toLocaleString()+' 金幣';
  }
  byId('airlineFuel').oninput=updateAirlinePlan;
  byId('airlineRoute').onchange=drawPlan;
  byId('weather').addEventListener('change',updateAirlinePlan);
  byId('quickAirline').onclick=()=>{
    byId('aircraft').value='a320neo';
    byId('lesson').value='airline';
    byId('airlineRoute').value='RCKH';
    drawPlan();
    start(false);
  };
  byId('resumeAirline').onclick=()=>{
    const saved=passengerCheckpoints().find(f=>f.service.id===byId('savedAirline').value);
    if(!saved) return;
    const aircraft=fleet.find(a=>a.id===saved.aircraft.id);
    if(!aircraft){byId('message').textContent='此存檔的機型目前無法載入。';return;}
    saved.aircraft=aircraft;
    byId('aircraft').value=aircraft.id;byId('lesson').value='airline';
    byId('weather').value=saved.service.weather;byId('time').value=saved.service.time;
    flight=saved;
    beginFlight();
  };
  byId('resumeMission').onclick=()=>{
    const checkpoint=readMissionCheckpoint(byId('savedMission').value);
    if(!checkpoint) return;
    const {flight:saved,options,frames}=checkpoint;
    const aircraft=fleet.find(a=>a.id===saved.aircraft.id);
    if(!aircraft){byId('message').textContent='此存檔的機型目前無法載入。';return;}
    saved.aircraft=aircraft;
    byId('aircraft').value=aircraft.id;
    byId('lesson').value=options.lesson;
    byId('weather').value=options.weather;
    byId('time').value=options.time;
    if([...byId('voyageRate').options].some(option=>option.value===options.rate)) byId('voyageRate').value=options.rate;
    if(saved.voyage){
      byId('voyageNode').value=saved.node;
      byId('voyageGuided').checked=options.guided;
    }
    byId('cruiseWind').value=options.cruiseWind;
    replay=null;
    replayControls.hidden=true;
    voyageFrames=saved.voyage?frames:[];
    flight=saved;
    beginFlight();
    cameraMode=options.camera===1?1:0;
    const savedView=options.cockpitView;
    if(savedView){
      cockpitView.preset=clamp(Math.trunc(savedView.preset)||0,0,twoSeats(aircraft)?2:1);
      cockpitView.yaw=wrapAngle(Number(savedView.yaw)||0);
      cockpitView.pitch=clamp(Number(savedView.pitch)||0,-58*rad,65*rad);
      cockpitView.zoom=clamp(Number(savedView.zoom)||0,-14,22);
    }
    changeView();
    paused=true;
    nextCheckpoint=performance.now()+15000;
  };
  byId('discardMission').onclick=()=>{
    const checkpoint=readMissionCheckpoint(byId('savedMission').value);
    if(!checkpoint||!confirm('刪除尚未完成的任務進度與其未完成的回放？')) return;
    if(clearMissionCheckpoint(checkpoint.flight.checkpointId)) drawPlan();
  };
  const planModes=Array.from(document.querySelectorAll('[data-plan-mode]'));
  const terrainPreview=document.createElement('canvas');
  terrainPreview.width=430;terrainPreview.height=440;
  const terrainPreviewInk=terrainPreview.getContext('2d');
  terrainPreviewInk.fillStyle='#12364d';terrainPreviewInk.fillRect(0,0,430,440);
  for(let y=0;y<440;y+=2){
    for(let x=0;x<430;x+=2){
      const h=regionalHeight((x-290)*900,(y-43)*900);
      if(h<.8) continue;
      terrainPreviewInk.fillStyle=h>1900?'#afb7a1':h>550?'#5d805f':'#426d56';
      terrainPreviewInk.fillRect(x,y,2,2);
    }
  }
  const overseasLandPolygons=[
    // Japan Honshu Kanto & Tokyo Bay + Boso & Izu Peninsula
    {fill:'#355f4c',pts:[[34.62,138.32],[35.12,138.52],[35.28,139.15],[35.15,139.62],[35.32,139.74],[35.62,139.77],[35.66,139.98],[35.42,139.96],[35.18,139.82],[34.92,139.88],[35.18,140.38],[35.74,140.86],[36.45,140.68],[36.48,138.55]].map(([a,o])=>geoPoint(a,o))},
    // Mt. Fuji & Hakone highland contour
    {fill:'#6f8576',pts:[[35.22,138.56],[35.49,138.60],[35.52,138.92],[35.20,138.94]].map(([a,o])=>geoPoint(a,o))},
    {fill:'#dce7ec',pts:[[35.32,138.68],[35.40,138.69],[35.40,138.77],[35.32,138.77]].map(([a,o])=>geoPoint(a,o))},
    // Japan Kansai / Osaka Bay, Kobe Mt. Rokko, Kyoto & Awaji Island (RJBB)
    {fill:'#355f4c',pts:[[34.18,135.08],[34.34,135.22],[34.58,135.45],[34.72,135.42],[34.66,135.12],[34.62,134.85],[35.18,134.88],[35.22,136.05],[34.20,135.95]].map(([a,o])=>geoPoint(a,o))},
    {fill:'#577861',pts:[[34.70,135.12],[34.84,135.16],[34.86,135.38],[34.72,135.35]].map(([a,o])=>geoPoint(a,o))},
    {fill:'#3f6c56',pts:[[34.24,134.72],[34.60,134.98],[34.56,135.04],[34.22,134.84]].map(([a,o])=>geoPoint(a,o))},
    // Okinawa Main Island + Yanbaru Highland
    {fill:'#3a6852',pts:[[26.07,127.66],[26.24,127.67],[26.46,127.82],[26.72,128.12],[26.86,128.28],[26.74,128.33],[26.42,128.01],[26.14,127.79]].map(([a,o])=>geoPoint(a,o))},
    {fill:'#567c64',pts:[[26.52,127.98],[26.78,128.18],[26.72,128.26],[26.48,128.04]].map(([a,o])=>geoPoint(a,o))},
    // Hong Kong: Lantau Island + Chek Lap Kok
    {fill:'#396650',pts:[[22.20,113.85],[22.31,113.90],[22.33,113.95],[22.29,114.05],[22.22,114.01]].map(([a,o])=>geoPoint(a,o))},
    // Hong Kong: Kowloon Peninsula & New Territories + HK Island
    {fill:'#36624d',pts:[[22.30,114.13],[22.48,114.02],[22.54,114.22],[22.36,114.32],[22.29,114.24]].map(([a,o])=>geoPoint(a,o))},
    {fill:'#426e57',pts:[[22.24,114.13],[22.285,114.14],[22.282,114.23],[22.22,114.22]].map(([a,o])=>geoPoint(a,o))},
    // South Korea: Incheon Yeongjong Island & Seoul / Gyeonggi Peninsula + Bukhansan
    {fill:'#3b6852',pts:[[37.41,126.37],[37.51,126.39],[37.52,126.55],[37.42,126.54]].map(([a,o])=>geoPoint(a,o))},
    {fill:'#355f4b',pts:[[37.26,126.62],[37.55,126.61],[37.77,126.72],[37.78,127.20],[37.26,127.20]].map(([a,o])=>geoPoint(a,o))},
    {fill:'#5a7c66',pts:[[37.60,126.93],[37.72,126.95],[37.71,127.08],[37.59,127.06]].map(([a,o])=>geoPoint(a,o))},
    // Singapore Main Island + Sentosa & Batam
    {fill:'#3a6a53',pts:[[1.24,103.62],[1.42,103.68],[1.46,103.84],[1.40,104.04],[1.31,104.02],[1.25,103.82]].map(([a,o])=>geoPoint(a,o))},
    // Philippines: Luzon Manila Bay, Metro Manila & Bataan Peninsula
    {fill:'#3b6750',pts:[[14.42,120.38],[14.84,120.36],[14.86,120.62],[14.44,120.60]].map(([a,o])=>geoPoint(a,o))},
    {fill:'#35604b',pts:[[14.24,120.96],[14.62,120.97],[14.86,120.88],[14.88,121.35],[14.24,121.35]].map(([a,o])=>geoPoint(a,o))},
    // Thailand: Bangkok Chao Phraya Delta & Upper Gulf of Thailand (VTBS)
    {fill:'#37634e',pts:[[13.48,100.12],[14.18,100.15],[14.22,101.18],[13.32,101.12],[13.52,100.78],[13.55,100.56]].map(([a,o])=>geoPoint(a,o))}
  ];
  let radarSatMode='y';
  function drawTaiwanMap(context,project,opts={}){
    const [p0x,p0y]=project({x:0,z:0}),[p1x,p1y]=project({x:10000,z:10000});
    const scaleX=(p1x-p0x)/10000,scaleZ=(p1y-p0y)/10000;
    const dprVal=Math.min(window.devicePixelRatio||1,2);
    const cw=opts.width||context.canvas?.clientWidth||Math.round((context.canvas?.width||326)/dprVal)||326;
    const ch=opts.height||context.canvas?.clientHeight||Math.round((context.canvas?.height||201)/dprVal)||201;
    if(!opts.skipWorldBase&&typeof WorldAtlas!=='undefined'&&typeof WorldAtlas.drawVectorWorld==='function'&&Math.abs(scaleX)>1e-9&&Math.abs(scaleZ)>1e-9){
      const wx0=-p0x/scaleX,wz0=-p0y/scaleZ,wx1=(cw-p0x)/scaleX,wz1=(ch-p0y)/scaleZ;
      const llA=latLon(Math.min(wx0,wx1),Math.max(wz0,wz1));
      const llB=latLon(Math.max(wx0,wx1),Math.min(wz0,wz1));
      const boundsLonLat={
        minLon:Math.min(llA.lon,llB.lon),
        maxLon:Math.max(llA.lon,llB.lon),
        minLat:Math.max(-82,Math.min(llA.lat,llB.lat)),
        maxLat:Math.min(84,Math.max(llA.lat,llB.lat))
      };
      WorldAtlas.drawVectorWorld(context,(lon,lat)=>project(geoPoint(lat,lon)),cw,ch,{
        boundsLonLat,
        satMode:radarSatMode,
        showLabels:!opts.mini,
        onTileLoad:()=>{nextNavDraw=0;if(!flight)requestAnimationFrame(drawPlan);}
      });
    }
    const [x,z,width,height]=atlasReady.value?taiwanSatelliteData.overview:[-290*900,-43*900,430*900,440*900];
    const image=atlasReady.value?atlasImage.value.image:terrainPreview;
    const [left,top]=project({x,z}),[right,bottom]=project({x:x+width,z:z+height});
    if(right>-cw*2&&left<cw*3&&bottom>-ch*2&&top<ch*3){
      context.drawImage(image,left,top,right-left,bottom-top);
    }
    context.save();
    context.strokeStyle='rgba(110, 215, 242, 0.48)';
    context.lineWidth=1.15;
    for(const poly of overseasLandPolygons){
      const pts=poly.pts.map(p=>project(p));
      context.fillStyle=poly.fill;
      context.beginPath();
      pts.forEach(([px,py],idx)=>idx?context.lineTo(px,py):context.moveTo(px,py));
      context.closePath();
      context.fill();
      context.stroke();
    }
    // Render international urban zones, rivers, cross-sea bridges & landmark star pins
    if(typeof internationalRegions!=='undefined'&&Array.isArray(internationalRegions)){
      const [p0x]=project({x:0,z:0}),[p1x]=project({x:10000,z:0});
      const pxPer10km=Math.abs(p1x-p0x);
      for(const reg of internationalRegions){
        if(reg.id==='TW') continue;
        if(Array.isArray(reg.urbanZones)&&pxPer10km>1.2){
          for(const uz of reg.urbanZones){
            const [ux,uy]=project(uz);
            const ur=Math.max(3,uz.r*(pxPer10km/10000));
            if(ux+ur<-20||ux-ur>1200||uy+ur<-20||uy-ur>1000) continue;
            context.fillStyle='rgba(255, 214, 128, 0.16)';
            context.strokeStyle='rgba(255, 214, 128, 0.36)';
            context.lineWidth=1;
            context.beginPath();context.arc(ux,uy,ur,0,Math.PI*2);context.fill();context.stroke();
          }
        }
        if(Array.isArray(reg.rivers)&&pxPer10km>2.5){
          context.strokeStyle='rgba(76, 198, 245, 0.78)';
          context.lineWidth=Math.max(1.4,Math.min(4.2,pxPer10km*0.09));
          for(const rv of reg.rivers){
            const pts=Array.isArray(rv)?rv:rv?.pts;
            if(!Array.isArray(pts)||pts.length<2) continue;
            context.beginPath();
            pts.forEach((pt,i)=>{const [rx,ry]=project(pt);i?context.lineTo(rx,ry):context.moveTo(rx,ry);});
            context.stroke();
          }
        }
        if(Array.isArray(reg.bridges)&&pxPer10km>4){
          context.save();
          context.strokeStyle='rgba(255, 195, 77, 0.85)';
          context.lineWidth=1.8;
          context.setLineDash([3,2]);
          for(const br of reg.bridges){
            const pts=Array.isArray(br)?br:br?.pts;
            if(!Array.isArray(pts)||pts.length<2) continue;
            context.beginPath();
            pts.forEach((pt,i)=>{const [bx,by]=project(pt);i?context.lineTo(bx,by):context.moveTo(bx,by);});
            context.stroke();
          }
          context.restore();
        }
        if(Array.isArray(reg.landmarks)&&pxPer10km>10){
          context.font='bold 10px system-ui';
          context.textBaseline='middle';
          for(const lm of reg.landmarks){
            const [lx,ly]=project(lm);
            if(lx<10||lx>900||ly<10||ly>700) continue;
            context.fillStyle='#ffd166';
            context.fillText('★',lx-4,ly);
            if(pxPer10km>18){
              context.strokeStyle='rgba(9, 24, 36, 0.9)';
              context.lineWidth=2.5;
              context.strokeText(lm.name,lx+6,ly);
              context.fillStyle='#ffe8a3';
              context.fillText(lm.name,lx+6,ly);
            }
          }
        }
      }
    }
    context.restore();
  }
  // Shared 2D canvas label collision-avoidance helper for #planMap & #radar
  function placeCanvasLabel(placed, ax, ay, w, h, maxW, maxH, pad=3){
    const offsets=[[7,0],[-(w+7),0],[-w/2,-h-6],[-w/2,8]];
    for(const [ox,oy] of offsets){
      const x1=ax+ox, y1=ay+oy-h/2, x2=x1+w, y2=y1+h;
      if(x1<4||x2>maxW-4||y1<4||y2>maxH-4) continue;
      if(!placed.some(b=>x1<b.x2+pad&&x2>b.x1-pad&&y1<b.y2+pad&&y2>b.y1-pad)){
        const box={x1,y1,x2,y2};
        placed.push(box);
        return {x:x1,y:y1+h/2};
      }
    }
    return null;
  }
  for(const button of planModes) button.onclick=()=>{
    byId('lesson').value=button.dataset.planMode;
    if(button.dataset.planMode==='multiplayer'){
      const mps=byId('multiplayerSection');
      if(mps) mps.open=true;
    }
    drawPlan();
  };
  function drawPlan(){
    const lesson=byId('lesson').value;
    const isCircuit=['circuit','crosswind'].includes(lesson);
    if(isCircuit) byId('aircraft').value='a223';
    const isTactical=lesson==='tactical';
    byId('tacticalSetup').hidden=!isTactical;
    if(isTactical&&selectedAircraft().role!=='fighter') byId('aircraft').value='sf16';
    for(const option of byId('aircraft').options){
      const p=fleet.find(plane=>plane.id===option.value);
      option.disabled=!aircraftUnlocked(p)||(isTactical&&p?.role!=='fighter');
    }
    const isVoyage=lesson==='naritaCargo';
    if(isVoyage) byId('aircraft').value='sf748';
    const isClimb=lesson==='climbLesson';
    if(isClimb) byId('aircraft').value='b773';
    const isMultiplayer=lesson==='multiplayer';
    const isCruise=isClimb||lesson==='cruiseTrial';
    const rangeLesson=lesson==='range';
    if(rangeLesson) byId('aircraft').value='sf16';
    const contract=regionalContracts[lesson];
    if(contract) byId('aircraft').value='a223';
    if(lesson==='airline'&&selectedAircraft().role!=='passenger') byId('aircraft').value='a223';
    byId('aircraft').disabled=isVoyage||isClimb||isCircuit||rangeLesson||Boolean(contract);
    const custom=['free','cold','taxi','benchmark','multiplayer'].includes(lesson);
    byId('planRouteFields').hidden=!custom;
    byId('waypoints').closest('label').hidden=!custom;
    byId('startType').closest('label').hidden=lesson!=='free'&&lesson!=='route'&&!isMultiplayer;
    byId('approach').hidden=isTactical||isCruise||lesson==='airline'||Boolean(contract)||lesson==='benchmark'||rangeLesson||isMultiplayer;
    for(const button of planModes) button.setAttribute('aria-pressed',String(button.dataset.planMode===lesson));
    byId('cruiseWeather').hidden=!isCruise;
    byId('voyageOptions').hidden=!isVoyage;
    const mpCard=byId('multiplayerSection');
    if(mpCard){
      if(isMultiplayer){
        mpCard.hidden=false;
        mpCard.open=true;
        mpCard.classList.add('mp-card-highlight');
        byId('fly').textContent='🌐 開始多人連線飛行 →';
        byId('fly').classList.add('mp-btn-primary');
      }else if(lesson==='free'){
        mpCard.hidden=false;
        mpCard.open=false;
        mpCard.classList.remove('mp-card-highlight');
        byId('fly').textContent='開始飛行 →';
        byId('fly').classList.remove('mp-btn-primary');
      }else{
        mpCard.hidden=true;
        mpCard.classList.remove('mp-card-highlight');
        byId('fly').textContent='開始飛行 →';
        byId('fly').classList.remove('mp-btn-primary');
      }
    }
    updateAirlinePlan();
    const model=selectedAircraft();
    try{
      let {departure,destination,route}=contract?regionalContractPlan(lesson):parsePlan(custom);
      if(isCircuit){
        departure=destination=airports.find(a=>a.code==='RCSS');
        route=trainingRoute(departure);
      }
      const mission=lesson==='benchmark'?benchmarkMissions[model.role]:null;
      if(lesson==='route'){
        departure=airports.find(a=>a.code==='RCSS');
        destination=airports.find(a=>a.code==='RCYU');
        route=regionalRoute(departure,destination);
      }
      if(isTactical){
        departure=destination=airports.find(a=>a.code==='RCMQ');
        route=tacticalRoute(departure,tacticalSelection);
      }
      if(lesson==='airline'){
        [departure,destination]=airlineRoute();
        route=passengerBrief(model,departure,destination).route;
      }
      if(isCruise){
        departure=airports.find(a=>a.code==='RCTP');
        destination=airports.find(a=>a.code==='RCKH');
        const profile=isClimb?fleet.find(a=>a.id==='b773'):model;
        const wind=Number(byId('cruiseWind').value);
        route=isClimb?makeClimbLesson(departure,profile,wind).route:makeCruiseTrial(departure,destination,profile,wind).route;
        if(isClimb) destination=departure;
      }
      if(rangeLesson){
        departure=destination=airports.find(a=>a.code==='RCMQ');
        route=trainingRoute(departure);
      }
      if(isVoyage){
        departure=airports.find(a=>a.code==='RCTP');
        destination=naritaAirport;
        route=cargoVoyageRoute;
      }
      if(mission){
        departure=airports.find(a=>a.code===mission.from);
        destination=airports.find(a=>a.code===mission.to);
        route=benchmarkRoute(model.role,departure,destination);
      }
      planPreviewAirport=departure;
      const points=isClimb?[departure,...route]:[departure,...route,destination];
      const overseas=isVoyage||[departure,destination].some(a=>a&&(a.region||'tw')!=='tw');
      const useWorldView=planMapViewMode==='world'||(planMapViewMode!=='taiwan'&&overseas);
      const planCanvas=planMap.canvas;
      const planDpr=Math.min(window.devicePixelRatio||1,2);
      const planW=430,planH=440;
      if(planCanvas.width!==Math.round(planW*planDpr)||planCanvas.height!==Math.round(planH*planDpr)){
        planCanvas.width=Math.round(planW*planDpr);
        planCanvas.height=Math.round(planH*planDpr);
      }
      planMap.save();
      planMap.scale(planDpr,planDpr);
      planMap.fillStyle='#0c2538';planMap.fillRect(0,0,planW,planH);
      const mercY=latDeg=>{const r=clamp(latDeg,-80,80)*Math.PI/180;return Math.log(Math.tan(Math.PI/4+r/2));};
      const pointLL=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)?{lat:p.lat,lon:p.lon}:latLon(p.x,p.z);
      let projectLonLat, project, projectAtlas, atlasBounds;
      if(planMapViewMode==='world'){
        projectLonLat=(lon,lat)=>[12+((lon+180)/360)*(planW-24), 48+((mercY(75)-mercY(lat))/(mercY(75)-mercY(-58)))*(planH-76)];
        project=p=>{const ll=pointLL(p);return projectLonLat(ll.lon,ll.lat);};
      }else if(useWorldView){
        const lls=points.map(pointLL);
        const refLon=lls[0].lon;
        const unwrapLon=lon=>{let d=lon-refLon;while(d>180)d-=360;while(d<-180)d+=360;return refLon+d;};
        const uLons=lls.map(l=>unwrapLon(l.lon)), mYs=lls.map(l=>mercY(l.lat));
        const minLon=Math.min(...uLons),maxLon=Math.max(...uLons),minMy=Math.min(...mYs),maxMy=Math.max(...mYs);
        const padLon=Math.max(6,(maxLon-minLon)*0.22),padMy=Math.max(0.1,(maxMy-minMy)*0.24);
        const spanLon=Math.max(12,maxLon-minLon+padLon*2),spanMy=Math.max(0.2,maxMy-minMy+padMy*2);
        const midLon=(minLon+maxLon)/2, midMy=(minMy+maxMy)/2;
        const degSpan=Math.max(spanLon,spanMy*180/Math.PI);
        const xScale=(planW-56)/degSpan, yScale=(planH-92)/(degSpan*Math.PI/180);
        const invMercY=y=>Math.atan(Math.sinh(y))*180/Math.PI;
        projectAtlas=(lon,lat)=>[planW/2+(lon-midLon)*xScale,planH/2-(mercY(lat)-midMy)*yScale];
        atlasBounds={
          minLon:midLon-planW/(2*xScale),maxLon:midLon+planW/(2*xScale),
          minLat:invMercY(midMy-planH/(2*yScale)),maxLat:invMercY(midMy+planH/(2*yScale))
        };
        projectLonLat=(lon,lat)=>projectAtlas(unwrapLon(lon),lat);
        project=p=>{const ll=pointLL(p);return projectLonLat(ll.lon,ll.lat);};
      }else{
        // Aviation Graticule Grid lines
        planMap.strokeStyle='rgba(100, 185, 230, 0.14)';
        planMap.lineWidth=1;
        for(let gx=40;gx<planW;gx+=45){planMap.beginPath();planMap.moveTo(gx,0);planMap.lineTo(gx,planH);planMap.stroke();}
        for(let gy=40;gy<planH;gy+=45){planMap.beginPath();planMap.moveTo(0,gy);planMap.lineTo(planW,gy);planMap.stroke();}
        const [left,top,mapWidth,mapHeight]=taiwanSatelliteData.overview;
        const scale=Math.min(400/mapWidth,418/mapHeight);
        project=(p=>[215+(p.x-left-mapWidth/2)*scale,220+(p.z-top-mapHeight/2)*scale]);
        projectLonLat=(lon,lat)=>project(geoPoint(lat,lon));
      }
      if(useWorldView&&typeof WorldAtlas!=='undefined'){
        WorldAtlas.drawVectorWorld(planMap,projectAtlas||projectLonLat,planW,planH,{boundsLonLat:atlasBounds,showLabels:planMapViewMode==='world',onTileLoad:()=>{if(!flight)requestAnimationFrame(drawPlan);}});
      }
      if(!useWorldView||planMapViewMode!=='world'){
        drawTaiwanMap(planMap,project,{skipWorldBase:useWorldView,width:planW,height:planH});
      }
      const placedPlanBoxes=[
        {x1:planW-166,y1:4,x2:planW-2,y2:54}, // top-right telemetry box
        {x1:4,y1:planH-24,x2:235,y2:planH}    // bottom hint bar
      ];
      if(useWorldView&&typeof WorldAtlas!=='undefined'&&departure&&destination&&departure!==destination){
        const arcPts=WorldAtlas.greatCircleGeoPoints(pointLL(departure),pointLL(destination),28);
        planMap.save();
        planMap.strokeStyle='#6ceaff';
        planMap.lineWidth=2.2;
        planMap.beginPath();
        let prevX=null;
        for(let i=0;i<arcPts.length;i++){
          const [ax,ay]=projectLonLat(arcPts[i].lon,arcPts[i].lat);
          if(i===0||(prevX!==null&&Math.abs(ax-prevX)>planW*0.55)) planMap.moveTo(ax,ay);
          else planMap.lineTo(ax,ay);
          prevX=ax;
        }
        planMap.stroke();
        planMap.restore();
      }else{
        mapPath(planMap,points,project,'#6ceaff');
      }
      planMap.font='bold 12px system-ui, sans-serif';
      const hitTargets=[];
      const rawAirports=useWorldView?airports.filter(a=>{
        if(a===departure||a===destination) return true;
        const [px,py]=project(a);
        return px>=8&&px<=planW-8&&py>=10&&py<=planH-10;
      }):taiwanAirports;
      const majorSet=new Set(['RCTP','RCSS','RCMQ','RCKH','RCYU','RJAA','RJTT','RJBB','VHHH','RKSI','WSSS','VTBS','OMDB','EGLL','LFPG','EDDF','KJFK','KLAX','KSFO','PANC','YSSY','SBGR']);
      const sortedAirports=[...rawAirports].sort((a,b)=>{
        const pa=a===destination?4:a===departure?3:majorSet.has(a.code)?2:1;
        const pb=b===destination?4:b===departure?3:majorSet.has(b.code)?2:1;
        return pb-pa;
      });
      for(const r of sortedAirports){
        const [x,y]=project(r);
        hitTargets.push({airport:r,x,y});
        const isDep=r===departure,isDest=r===destination;
        planMap.fillStyle=isDest?'#ffd700':isDep?'#7affbe':'#6ceaff';
        planMap.beginPath();
        planMap.arc(x,y,isDest||isDep?5.5:4,0,Math.PI*2);
        planMap.fill();
        if(isDest||isDep){
          planMap.strokeStyle='#091926';
          planMap.lineWidth=1.5;
          planMap.stroke();
        }
        const tw=planMap.measureText(r.code).width+4;
        const slot=placeCanvasLabel(placedPlanBoxes,x,y,tw,14,planW,planH,4);
        if(slot||isDep||isDest){
          const tx=slot?slot.x:clamp(x+8,4,planW-tw-4);
          const ty=slot?slot.y:clamp(y,10,planH-10);
          planMap.save();
          planMap.textBaseline='middle';
          planMap.fillStyle='#ffffff';
          planMap.strokeStyle='#0a1e2e';
          planMap.lineWidth=3;
          planMap.strokeText(r.code,tx,ty);
          planMap.fillText(r.code,tx,ty);
          planMap.restore();
        }
      }
      // Draw VOR Stations Overlay after prioritizing airports
      if(typeof airwaysNav!=='undefined'&&typeof airwaysNav.getVORStations==='function'){
        airwaysNav.ensureVORCoordinates?.(geoPoint);
        const vors=(typeof airwaysNav.getAllVORStations==='function'?airwaysNav.getAllVORStations():airwaysNav.getVORStations())||[];
        planMap.save();
        planMap.font='bold 9px monospace';
        planMap.textBaseline='middle';
        for(const v of vors){
          if(!Number.isFinite(v.x)||!Number.isFinite(v.z)) continue;
          const [vx,vy]=project(v);
          if(vx<10||vx>planW-10||vy<10||vy>planH-12) continue;
          planMap.strokeStyle='rgba(0, 229, 163, 0.72)';
          planMap.lineWidth=1.2;
          planMap.beginPath();
          planMap.moveTo(vx,vy-4);planMap.lineTo(vx+4,vy+3);planMap.lineTo(vx-4,vy+3);planMap.closePath();
          planMap.stroke();
          const vw=planMap.measureText(v.id).width+4;
          const vSlot=placeCanvasLabel(placedPlanBoxes,vx,vy,vw,12,planW,planH,3);
          if(vSlot){
            planMap.fillStyle='rgba(122, 255, 190, 0.84)';
            planMap.fillText(v.id,vSlot.x,vSlot.y);
          }
        }
        planMap.restore();
      }
      planMap.canvas._hitTargets=hitTargets;
      // Leg Distance & Track labels + Total Route Summary
      let totalDistMeters=0;
      if(points.length>1){
        planMap.font='10px system-ui, monospace';
        planMap.fillStyle='rgba(255, 255, 255, 0.85)';
        for(let i=0;i<points.length-1;i++){
          const pA=points[i],pB=points[i+1];
          const [ax,ay]=project(pA),[bx,by]=project(pB);
          const mx=(ax+bx)/2,my=(ay+by)/2;
          const legDist=overseas&&typeof haversineKm==='function'
            ?haversineKm(pointLL(pA),pointLL(pB))*1000
            :Math.hypot(pB.x-pA.x,pB.z-pA.z);
          totalDistMeters+=legDist;
          const legNm=Math.round(legDist/1852);
          const legDeg=Math.round((Math.atan2(pB.x-pA.x,pA.z-pB.z)/rad+360)%360);
          const legTxt=legDeg+'° · '+legNm+' NM';
          if(Math.hypot(bx-ax,by-ay)>52&&Math.abs(bx-ax)<planW*0.55){
            const lw=planMap.measureText(legTxt).width+4;
            const lSlot=placeCanvasLabel(placedPlanBoxes,mx,my,lw,12,planW,planH,2);
            if(lSlot) planMap.fillText(legTxt,lSlot.x,lSlot.y);
          }
        }
      }
      // Route Summary Telemetry Box on Top-Right of Plan Map
      const totalKm=Math.round(totalDistMeters/1000);
      const totalNm=Math.round(totalDistMeters/1852);
      const cruiseMps=(selectedAircraft().cruiseMach?selectedAircraft().cruiseMach*295:selectedAircraft().power?75:140);
      const eteMin=Math.max(1,Math.round(totalDistMeters/Math.max(45,cruiseMps)/60));
      planMap.fillStyle='rgba(8, 22, 34, 0.84)';
      planMap.strokeStyle='rgba(108, 234, 255, 0.5)';
      planMap.lineWidth=1;
      planMap.fillRect(planW-162,8,154,42);
      planMap.strokeRect(planW-162,8,154,42);
      planMap.fillStyle='#6ceaff';
      planMap.font='bold 11px monospace';
      planMap.fillText(`DIST ${totalKm} km / ${totalNm} NM`,planW-154,25);
      planMap.fillStyle='#ffd700';
      planMap.fillText(`EST ETE ~${eteMin} MIN`,planW-154,42);
      planMap.fillStyle='rgba(170, 224, 250, 0.8)';
      planMap.font='10px system-ui';
      planMap.fillText('點擊地圖機場快速設為目的地',10,planH-10);
      planMap.restore();
      byId('routePreview').textContent=isClimb?'777-300ER · 桃園 05L 起飛 · 35,000 ft 巡航練習':`${departure.name} → ${destination.name} (${totalKm}km · 約${eteMin}分) · ${route.map(p=>p.name).join(' → ')}`;
      let runwayInfo=byId('runwayPlanInfo');if(!runwayInfo){runwayInfo=document.createElement('p');runwayInfo.id='runwayPlanInfo';runwayInfo.style.cssText='font-size:12px;line-height:1.5;color:#c7dbe6;margin:6px 0';byId('routePreview').after(runwayInfo);}
      runwayInfo.textContent='跑道：'+airportRunwayLabel(departure)+' → '+airportRunwayLabel(destination)+' · 機型自由選擇';
      byId('message').textContent=contract?'基本報酬 '+contract.base+' 金幣':'';
      if(isTactical) byId('message').textContent='虛構訓練空域 · '+tacticalScenarios[tacticalSelection].brief+
        (touchControls.mode.value==='mobile'?' · 點「發射」':' · M 發射');
      if(typeof window!=='undefined'&&window.SkyboundUnifiedMap?.setRoute){
        window.SkyboundUnifiedMap.setRoute(departure,destination,route);
      }
    }catch(error){byId('message').textContent=error.message;}
  }
  if(planMap.canvas){
    planMap.canvas.style.cursor='pointer';
    planMap.canvas.addEventListener('click',e=>{
      const targets=planMap.canvas._hitTargets;
      if(!targets||!targets.length) return;
      const rect=planMap.canvas.getBoundingClientRect();
      const cx=(e.clientX-rect.left)*(430/Math.max(1,rect.width));
      const cy=(e.clientY-rect.top)*(440/Math.max(1,rect.height));
      let best=null,bestDist=24;
      for(const t of targets){
        const d=Math.hypot(cx-t.x,cy-t.y);
        if(d<bestDist){bestDist=d;best=t.airport;}
      }
      if(!best) return;
      const destSelect=byId('destination');
      if(destSelect&&!destSelect.disabled&&best.code!==byId('departure')?.value){
        destSelect.value=best.code;
        drawPlan();
      }
    });
  }
  for(const name of ['aircraft','departure','destination','waypoints','lesson','cruiseWind']) byId(name).addEventListener('change',drawPlan);
  function showLog(){
    const rows=readFlightLog();
    byId('log').replaceChildren();
    for(const row of rows.slice(0,12)){
      const item=document.createElement('p');
      const time=new Date(row.date).toLocaleString('zh-TW');
      item.textContent=time+' · '+row.aircraft+' · '+row.departure+' → '+row.destination+' · '+Math.round(row.seconds/60)+' 分鐘 · '+row.result+(row.reward?' · '+row.reward+' 金幣':'');
      byId('log').append(item);
    }
    if(!rows.length) byId('log').textContent='尚無飛行紀錄';
    const progress=document.createElement('p');
    try{
      const names={cold:'冷艙',taxi:'滑行',circuit:'起落航線',crosswind:'側風進場',route:'跨機場導航'};
      progress.textContent='已完成課程 · '+(Object.keys(names).filter(k=>localStorage.getItem('skybound.lesson.'+k)).map(k=>names[k]).join('、')||'尚無');
      byId('log').append(progress);
    }catch{}
  }
  function changeView(){
    chaseHeading=null;chasePitch=0;
    const heli=Boolean(flight?.aircraft.helicopter),keysHelp=document.querySelector('#hud .keys');
    if(keysHelp){
      keysHelp.dataset.fixedHelp??=keysHelp.textContent;
      keysHelp.textContent=heli?'W / S 總距升降 · ↑/↓ 前飛／後退 · ←/→ 側飛 · Q/E 轉機頭 · J 懸停 · C 視角 · B 停機煞車':keysHelp.dataset.fixedHelp;
    }
    byId('touchStick').setAttribute('aria-label',heli?'直升機搖桿，向前推前飛、後拉後退、左右側飛':'飛行搖桿，上拉升、下壓低、左右轉向');
    const cockpit=cockpitActive();
    byId('cockpit').hidden=byId('struts').hidden=!cockpit||!renderer.instrumentOnly||Boolean(flight?.aircraft.role||flight?.aircraft.helicopter);
    byId('systems').hidden=!flight?.regional;
    byId('reticle').hidden=!cockpit||Boolean(flight?.aircraft.role||flight?.aircraft.helicopter);
    document.body.classList.toggle('cockpit-active',cockpit);
    document.body.classList.toggle('cockpit-panel-view',
      cockpit&&cockpitView.preset===(twoSeats(flight.aircraft)?2:1));
    document.body.dataset.panel=flight?.aircraft?.glass?'glass':'analog';
    const mobile=touchControls.mode.value==='mobile';
    byId('view').textContent=(cockpit?'追蹤視角':'駕駛艙')+(mobile?'':' C');
    byId('cockpitViews').hidden=!cockpit;
    if(cockpit){
      const views=twoSeats(flight.aircraft)?['左座','右座','儀表近看']:['正前方','儀表近看'];
      byId('cockpitPreset').textContent=views[cockpitView.preset]+(mobile?'':' · N');
    }
  }
  function setEnvironment(){
    const [hours,minutes]=byId('time').value.split(':').map(Number);
    const hour=(hours||0)+(minutes||0)/60;
    const angle=(hour-6)/12*Math.PI;
    const elevation=Math.sin(angle);
    const day=clamp((elevation+.13)/.53,0,1);
    const weather=byId('weather').value;
    const wet=weather==='wet'||weather==='storm';
    const storm=weather==='storm';
    const strength=storm?.24:weather==='fog'?.42:wet?.62:weather==='clouds'?.85:1;
    const warmth=clamp(1-Math.min(Math.abs(hour-6),Math.abs(hour-18))/1.45,0,1);
    const rtInput=byId('rtLighting');
    const rtOn=rtInput?rtInput.checked:true;
    const moonTint=clamp(1-day*4,0,1);
    sunlight.intensity=(.22*moonTint+.07*(1-moonTint))+day*(rtOn?3.05:2.58)*strength;
    sunlight.color.set(storm?'#d2e4fa':'#fff3df').lerp(new THREE.Color('#ffad71'),warmth*(storm?0.3:1)).lerp(new THREE.Color('#8bb4ea'),moonTint*.85);
    ambient.intensity=(.28*(1-moonTint)+.19*moonTint)+day*(rtOn?.94:.88)*(storm?1.08:weather==='fog'?1.03:1);
    ambient.color.set(storm?'#9eb8d6':'#e6f4ff').lerp(new THREE.Color('#304c78'),moonTint*.8);
    ambient.groundColor.set(storm?'#4b5866':'#777068').lerp(new THREE.Color('#1a1c26'),moonTint*.85);
    renderer.toneMappingExposure=rtOn?(1.06-day*.07):(1.00-day*.03);
    sunDirection.set(Math.cos(angle)*760,elevation*820,-280);
    seaRayUniforms.rtEnabled.value=rtOn?1:0;
    seaRayUniforms.dayRatio.value=day;
    // Lift shaded land and facades without changing sky exposure or night lighting.
    const clearFill=weather==='0'?day*clamp((elevation-.02)/.42,0,1):0;
    seaRayUniforms.clearFill.value=clearFill;
    let environmentDay=day;
    seaRayUniforms.sunDir.value.copy(sunDirection).normalize();
    atmosphericSky.setWeather(hour,day,weather,sunDirection,rtOn);
    atmosphericSky.updateEnvironment(sky,environment,sunDirection,day,warmth,weather,rtOn);
    if(elevation<-.05) sunDirection.set(-Math.cos(angle)*640,Math.max(240,-elevation*720),240);
    scene.background.set(storm?'#070c14':'#050914').lerp(new THREE.Color(storm?'#22354a':weather==='fog'?'#c6d4de':wet?'#9bb5c8':'#85bfe6'),day);
    scene.fog.color.copy(scene.background);
    terrainHorizonUniforms.color.value.copy(scene.fog.color);
    horizonSkirtMat.color.set(storm?'#070f1a':'#091322').lerp(new THREE.Color(storm?'#1a2b3d':weather==='fog'?'#6d8599':wet?'#2d4d66':'#245074'),day);
    scene.fog.density=storm?.00035:weather==='fog'?.00064:wet?.000065:.000030;
    lampMaterial.color.set(day>.07?0xc5d7e2:0xeffaff);
    asphalt.roughness=wet?.48:.90;asphalt.metalness=0;
    concrete.roughness=wet?.56:.92;concrete.metalness=0;
    fuselage.envMapIntensity=rtOn?.88:.62;
    trim.envMapIntensity=rtOn?.90:.64;
    windowMat.envMapIntensity=rtOn?1.22:.82;
    asphalt.envMapIntensity=wet&&rtOn?.72:.28;
    concrete.envMapIntensity=wet&&rtOn?.60:.24;
    setMappedPavementWeather(wet,rtOn);
    if(typeof window!=='undefined'&&window.SkyboundGTA6Visuals?.applyEnvironment){
      const gtaRes=window.SkyboundGTA6Visuals.applyEnvironment({
        THREE,renderer,scene,sunlight,ambient,sunDirection,
        atmosphericSky,seaRayUniforms,terrainHorizonUniforms,horizonSkirtMat,
        hour,weather,rtOn,
        materials:{fuselage,trim,windowMat,asphalt,concrete}
      });
      if(gtaRes&&typeof gtaRes.dayRatio==='number') environmentDay=gtaRes.dayRatio;
    }
    // Apply after the visual preset, which replaces both light intensities.
    sunlight.intensity*=1+.34*clearFill;
    ambient.intensity+=.85*clearFill;
    asphalt.color.set('#d3d7d7').multiplyScalar(1+.98*clearFill);
    return environmentDay;
  }
  let activeDay=1,previewNight=false;
  let nextCheckpoint=0;
  function saveCurrentMission(f,replaces){
    if(!f||replay) return;
    if(f.service){savePassenger(f);return;}
    if(!f.checkpointId||f.finished) return;
    const options={lesson:byId('lesson').value,weather:byId('weather').value,time:byId('time').value,
      rate:byId('voyageRate').value,guided:byId('voyageGuided').checked,cruiseWind:byId('cruiseWind').value,camera:cameraMode,
      cockpitView:{preset:cockpitView.preset,yaw:cockpitView.yaw,pitch:cockpitView.pitch,zoom:cockpitView.zoom}};
    f.checkpointFailed=!writeMissionCheckpoint(f,options,f.voyage?voyageFrames:[],replaces);
    nextCheckpoint=performance.now()+15000;
  }
  function setBattery(f,on){
    f.battery=on;
    saveCurrentMission(f);
  }
  addEventListener('pagehide',()=>saveCurrentMission(flight));
  function callRunwayTow(f,skip=false){
    if(!paused&&!replay&&(f.tow?skip:f.landed?requestGateTow(f):requestRunwayTow(f))){
      f.towMessage='';
      if(skip) finishRunwayTow(f);
      if(f.cabinView){f.cabinView=false;changeView();}
      if(skip) saveCurrentMission(f);
      return;
    }
    if(!f.tow) f.towMessage=f.landed?'請先煞停，再呼叫拖車。':'請停穩、收油並關閉艙門。載客與貨運任務須先完成裝載。';
  }
  byId('skipRunwayTow').onclick=byId('gateSkipTow').onclick=()=>{
    if(flight) callRunwayTow(flight,true);
  };
  byId('startGateTow').onclick=()=>{if(flight) callRunwayTow(flight);};
  function addPassengerSystems(f,entries){
    const service=f.service;
    const atGate=()=>!f.finished&&groundServiceAllowed(f)&&!service.pushing&&(!service.pushed||f.awaitingService);
    const fuel=()=>{if(atGate()&&!f.awaitingService) service.pumping=f.fuel<service.targetFuel&&!service.pumping;};
    const bridge=()=>{if(atGate()&&!service.door) f.bridge=!f.bridge;};
    const door=()=>{if(atGate()) setPassengerDoor(f,!service.door);};
    const aisle=()=>{f.cabinView=f.cabinView==='aisle'?false:'aisle';changeView();};
    byId('gateStep').onclick=()=>{
      if(!f.parkingBrake&&f.ground&&Math.hypot(f.vx,f.vz)<.8){f.parkingBrake=true;return;}
      if(f.ground&&f.parkingBrake&&Math.hypot(f.vx,f.vz)<.8&&f.engines.some(Boolean)){
        f.engines.forEach((running,index)=>{if(running) startEngine(f,index);});
        return;
      }
      if(atGate()&&!f.awaitingService&&!f.battery){setBattery(f,true);return;}
      const complete=f.awaitingService?service.delivered===f.passengers:service.boarded===f.passengers;
      if(!f.awaitingService&&complete&&!f.bridge&&f.fuel>=service.targetFuel){callRunwayTow(f);return;}
      if(f.bridge&&(service.door||!complete)) door();
      else bridge();
    };
    byId('gateFuel').onclick=fuel;
    byId('gateView').onclick=aisle;
    entries.push(
      ['客艙廣播',()=>false,()=>{
        const message=f.awaitingService?'已抵達，請依序下機。':f.ground?'歡迎登機，請就座並繫好安全帶。':'請繫好安全帶。';
        service.announcement=message;
        if(!audioEnabled||!window.speechSynthesis) return;
        const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('zh'));
        if(voice){
          const audio=new SpeechSynthesisUtterance(message);
          audio.voice=voice;speechSynthesis.speak(audio);
        }
      }],
      ['加油',()=>Boolean(service.pumping),fuel],
      ['連接空橋',()=>f.bridge,bridge],
      ['客艙門',()=>service.door,door],
      ['客艙走道',()=>f.cabinView==='aisle',aisle],
      ['乘客窗景',()=>f.cabinView==='window',()=>{f.cabinView=f.cabinView==='window'?false:'window';changeView();}],
      ['客艙照明',()=>service.cabinLights,()=>{service.cabinLights=!service.cabinLights;}],
      ['安全帶燈',()=>service.seatBelts,()=>{service.seatBelts=!service.seatBelts;}]
    );
    const output=document.createElement('p');
    output.id='passengerStatus';
    special.append(output);
    const alternate=document.createElement('button');
    alternate.textContent='備降臺中';
    alternate.onclick=()=>{
      if(f.ground||f.landed||f.finished||service.diverted) return;
      const airport=airports.find(a=>a.code==='RCMQ');
      if(!reachableAlternate(f,airport)) return;
      f.destination=airport;
      f.route=regionalRoute(f.departure,airport);
      f.waypoint=0;service.diverted=true;
      savePassenger(f);
    };
    alternate.id='passengerAlternate';
    const goAround=document.createElement('button');
    goAround.textContent='重新進場';
    goAround.id='passengerGoAround';
    goAround.onclick=()=>{
      if(f.ground||f.finished||f.phase!=='approach') return;
      const runway=f.destination;
      const frame=runwayCoordinates(f.x,f.z,runway);
      const departureLeg=airportPoint(runway,Math.max(3500,frame.along+2500),0);
      f.route=[{...departureLeg,name:'重飛爬升'},...regionalRoute(f.departure,runway)];
      f.waypoint=0;f.hold=null;
    };
    const cancel=document.createElement('button');
    cancel.textContent='結束本次任務';
    cancel.onclick=()=>{
      if(f.finished) return;
      f.finished=true;f.ended=true;
      f.recorded=recordFlight(f,'任務取消');
    };
    special.append(alternate,goAround,cancel);
  }
  function reachableAlternate(f,airport){
    const distance=Math.hypot(airport.x-f.x,airport.z-f.z);
    const hourly=((f.aircraft.fuelIdle??.30)+.61*(f.aircraft.fuelPower??3.3))*3600;
    return f.fuel>hourly*(distance/1852/195+.25);
  }
  function drawPassengerStatus(f){
    const service=f.service;
    drawGateGuide(f);
    const output=byId('passengerStatus');
    byId('passengerAlternate').disabled=f.ground||f.finished||service.diverted||!reachableAlternate(f,airports.find(a=>a.code==='RCMQ'));
    byId('passengerGoAround').disabled=f.ground||f.finished||f.phase!=='approach';
    if(f.receipt){
      const r=f.receipt;
      output.textContent='基本 '+r.base+' · 準點獎金 '+r.punctual+' · 燃油費 '+r.fuel+
        ' · 地勤 '+r.handling+' · 維修 '+r.maintenance+' · 租賃 '+(r.rent||0)+' · 淨額 '+r.net+' 金幣 · 滿意度 '+r.comfort+
        '%'+(r.condition!==undefined?' · 機況 '+r.condition+'%（磨耗 '+r.wear+'）':'')+(service.roughPhase?' · 不平穩階段 '+service.roughPhase:'')+(service.landingPenalty?' · 接地扣分 '+service.landingPenalty:'');
      return;
    }
    output.textContent='登機 '+service.boarded+'/'+f.passengers+' · 空位 '+(f.passengers-service.boarded)+
      ' · 已下機 '+service.delivered+' · 行李 '+service.boarded*15+' kg · 燃油 '+Math.round(f.fuel)+'/'+service.targetFuel+
      ' kg · '+(f.fuelFlow||0).toFixed(2)+' kg/s · 重量 '+Math.round(flightMass(f)).toLocaleString()+
      ' kg · '+(service.seatBelts?'請繫安全帶':'安全帶燈已關閉')+
      (f.airborne&&f.fuel<service.brief.reserve?' · 低油量，請檢查備降':'')+
      (service.door&&service.mode&&(service.bridgeElapsed||0)<(service.bridgeDelay||0)?' · 旅客正在通過空橋':'')+
      (service.announcement?' · 廣播：'+service.announcement:'');
  }
  function drawGateGuide(f){
    const service=f.service;
    const guide=byId('gateGuide');
    guide.hidden=f.finished||!f.ground||service.pushing>0||Boolean(f.tow)||(f.landed||service.pushed)&&!f.awaitingService;
    if(guide.hidden) return;
    const arriving=f.awaitingService;
    const complete=arriving?service.delivered===f.passengers:service.boarded===f.passengers;
    const available=groundServiceAllowed(f);
    const count=arriving?service.delivered:service.boarded;
    const activity=arriving?'下機':'登機';
    let prompt, next;
    if(!f.parkingBrake){prompt='停妥後拉上停機煞車。';next='停機煞車';}
    else if(f.engines.some(Boolean)){prompt='請關閉引擎，才能使用空橋。';next='關閉引擎';}
    else if(!available){prompt='請在機位停妥後開始地勤作業。';}
    else if(!arriving&&!f.battery){prompt='先開電瓶，供電後再準備登機。';next='開電瓶';}
    else if(!f.bridge&&!complete){prompt='接上空橋，準備'+activity+'。';next='接上空橋';}
    else if(!service.door&&!complete){prompt='開門後，旅客會自動'+activity+'。';next='開艙門';}
    else if(!complete){prompt='旅客正在'+activity+'，請保持艙門開啟。';}
    else if(service.door){prompt=activity+'完成，可以關門。';next='關艙門';}
    else if(f.bridge){prompt='艙門已關閉，可以收回空橋。';next='收回空橋';}
    else if(arriving) prompt='地勤作業完成。';
    else if(f.fuel<service.targetFuel) prompt='登機完成，請完成加油。';
    else {prompt='登機與加油完成，可以呼叫拖車。';next='拖車牽引至跑道';}
    const message=activity+' '+count+'/'+f.passengers+' 人 · '+prompt;
    const caption=byId('gateCaption');
    if(caption.textContent!==message) caption.textContent=message;
    const step=byId('gateStep'), fuel=byId('gateFuel');
    step.hidden=!next;
    const skip=byId('gateSkipTow');
    skip.hidden=next!=='拖車牽引至跑道';
    skip.disabled=Math.hypot(f.vx,f.vz)>=.8||paused;
    if(next&&step.textContent!==next) step.textContent=next;
    step.disabled=paused||Boolean(replay)||Math.hypot(f.vx,f.vz)>=.8;
    fuel.hidden=arriving||!f.battery||f.fuel>=service.targetFuel;
    fuel.disabled=!available||f.fuel>=service.targetFuel;
    const fuelLabel=service.pumping?'停止加油':f.fuel>=service.targetFuel?'加油完成':'開始加油';
    if(fuel.textContent!==fuelLabel) fuel.textContent=fuelLabel;
  }
  function jetwayEndpoints(f,model){
    const airport=f.awaitingService?f.destination:f.departure;
    const {radius,half}=model.userData;
    const door=new THREE.Vector3(-radius*.94-.12,-.72,-half*.58);
    door.applyQuaternion(model.quaternion).add(model.position);
    const gate=airportPoint(airport,65,jetwayWalls.get(airport.code));
    return {terminal:new THREE.Vector3(gate.x,airport.elevation+4.5,gate.z),door,airport};
  }
  function showSystems(f){
    switches.replaceChildren();special.replaceChildren();
    const entries=[
      ['電瓶',()=>f.battery,()=>setBattery(f,!f.battery)],
      ...f.engines.map((_,i)=>['引擎 '+(i+1),()=>f.engines[i],()=>startEngine(f,i)]),
      ['停機煞車',()=>f.parkingBrake,()=>f.parkingBrake=!f.parkingBrake],
      ['燈光',()=>f.lights,()=>{if(f.battery) f.lights=!f.lights;}],
      ...(!f.aircraft.helicopter?[['襟翼',()=>f.flaps>0,()=>f.flaps=(f.flaps+1)%3]]:[])
    ];
    if(f.aircraft.retract) entries.push(['起落架',()=>f.gear,()=>{if(!f.ground&&f.battery) f.gear=!f.gear;}]);
    if(f.aircraft.reverse){
      if(!f.aircraft.jet) entries.push(['螺旋槳低轉速',()=>f.propLow,()=>f.propLow=!f.propLow]);
      entries.push(['反推',()=>f.reverse,()=>{if(f.ground) f.reverse=!f.reverse;}]);
    }
    if(f.aircraft.jet){
      entries.push(['擾流板',()=>f.spoilers,()=>f.spoilers=!f.spoilers]);
      entries.push(['高速遊戲 · '+aircraftFastKmh(f.aircraft)+' km/h IAS',()=>Boolean(f.fastCruise),()=>{
        f.fastCruise=!f.fastCruise;
        if(f.hold?.mach) f.hold.mach=cruiseMachTarget(f);
      }]);
      entries.push(['爬升／巡航 35,000 ft',()=>Boolean(f.hold?.climb),()=>{
        if(f.hold?.climb){f.hold=null;return;}
        if(climbReady(f)){
          f.hold={heading:f.heading,altitude:35000*.3048,mach:cruiseMachTarget(f),climb:true};
        }
      }]);
      entries.push(['航向／高度保持',()=>Boolean(f.hold),()=>{f.hold=f.hold?null:!f.ground&&f.battery?{heading:f.heading,altitude:f.y,mach:f.y>7000&&!f.flaps&&!f.gear?cruiseMachTarget(f):null}:null;}]);
    }
    if(f.aircraft.helicopter)entries.push(['懸停輔助',()=>Boolean(f.hover),()=>toggleHelicopterHover(f)]);
    else entries.push(['自動導航',()=>Boolean(f.hold?.nav),()=>toggleNavigation(f)]);
    if(f.range) entries.push(['射擊訓練靶 M',()=>f.range.hit,()=>{if(!paused&&!replay) rangeShot(f);}]);
    if(f.aircraft.role==='fighter') entries.push(['加力待命',()=>f.boost,()=>{if(f.engines[0]) f.boost=!f.boost;}]);
    if(!f.aircraft.helicopter)entries.push(['拖車牽引至跑道',()=>Boolean(f.tow),()=>callRunwayTow(f)]);
    if(f.service) addPassengerSystems(f,entries);
    if(f.aircraft.role==='passenger'&&!f.service) entries.push(['連接空橋',()=>f.bridge,()=>{
      if(f.awaitingService&&groundServiceAllowed(f)) f.bridge=!f.bridge;
    }]);
    if(f.aircraft.role==='cargo'){
      if(!f.aircraft.sideCargo) entries.push([f.aircraft.tailCargo?'尾部裝載坡道':'機鼻貨門',()=>f.noseDoor,()=>{if(groundServiceAllowed(f)) f.noseDoor=!f.noseDoor;}]);
      if(f.voyage||f.aircraft.sideCargo) entries.push(['側貨門',()=>f.sideDoor,()=>{if(groundServiceAllowed(f)) f.sideDoor=!f.sideDoor;}]);
      entries.push(['主貨艙檢視',()=>f.cabinView,()=>{if(f.ground) f.cabinView=!f.cabinView;}]);
      const sheet=document.createElement('details');
      const summary=document.createElement('summary');
      summary.textContent='貨物與重心';
      sheet.append(summary);
      for(const [index,slot] of palletStations.entries()){
        const row=document.createElement('label'),mass=document.createElement('input');
        mass.type='number';mass.min=0;mass.max=f.aircraft.cargoSlotLimit??38000;mass.step=1000;mass.value=f.pallets[index];
        mass.dataset.pallet=String(index);
        mass.style.width='85px';
        row.append(slot.name+' · '+slot.size+' · kg ',mass);
        mass.onchange=()=>{
          if(setPallet(f,index,Number(mass.value))&&f.phase==='cold'&&f.pallets.some(Boolean)) f.loadedAtDeparture=true;
          mass.value=f.pallets[index];
          if(f.voyage) captureVoyage(f,voyageFrames,true);
        };
        sheet.append(row);
      }
      const output=document.createElement('p');output.id='cargoBalance';
      sheet.append(output);special.append(sheet);
    }
    for(const [label,get,toggle] of entries){
      const b=document.createElement('button');
      b.textContent=label;
      b.update=()=>{
        b.setAttribute('aria-pressed',String(Boolean(get())));
        if(label==='爬升／巡航 35,000 ft'){
          b.disabled=!get()&&!climbReady(f);
          b.title='離地至少 500 呎，收起落架、襟翼與擾流板，並加速至抬輪速度以上 28 km/h';
        }
      };
      b.onclick=()=>{
        const before=get();
        toggle();b.update();b.blur();
        if(f.voyage&&before!==get()) captureVoyage(f,voyageFrames,true);
        if(audioEnabled&&before!==get()) flightAudio.effect(label.startsWith('引擎')?110:62,.04);
      };
      b.update();switches.append(b);
    }
    const items=['電瓶開啟',f.engines.length===2?'兩具引擎啟動':'啟動引擎',f.aircraft.reverse?'確認扭矩及螺旋槳轉速':'確認油門及儀表',
      '滑行前鬆開停機煞車','起飛前襟翼確認','進場 '+knotsToKmh(f.aircraft.approach)+' km/h'+(f.aircraft.retract?'，放下起落架':''),'停妥後拉停機煞車'];
    byId('checklist').replaceChildren(...items.map(label=>{
      const row=document.createElement('label'),box=document.createElement('input');
      box.type='checkbox';row.append(box,' '+label);return row;
    }));
  }
  function cleanupFlightSession(){
    clearTimeout(pillTimer);
    pillTimer=null;
    const radioPill=byId('mpRadioPill');
    if(radioPill) radioPill.hidden=true;
    clearMpProjectiles();
    crashVFX?.reset?.();
    contrailVFX?.reset?.();
    aeroFX?.reset?.();
    carrierOps?.reset?.();
    airRefueling?.reset?.();
    if(typeof flightRecorder!=='undefined') flightRecorder.reset();
    if(stormRainMesh) stormRainMesh.visible=false;
    approachGates.visible=false;
    missionSkyGatesGroup.visible=false;
    parkingBeacon.visible=false;
    gateProgress=null;
    trail.length=0;
    trailFrame=0;
    crashShake=0;
    poseFlight=null;
    chaseHeading=null;
    chaseHeight=0;
    chasePitch=0;
    chaseGHead=0;
    wasGround=true;
    previousTouchdown=null;
    shownLanding=null;
    previousCalloutHeight=null;
    sinkWarning=false;
    activeFollowPeerId=null;
    lockedPeerId=null;
    radarDragStart=null;
    radarMoved=false;
    lastThrottleWarnAt=0;
    for(const id of ['landingCard','gateGuide','windshearAlert','aarPdiHud','approachCoach','tacticalReport','tacticalGuide','tacticalPanel','hudLeaderboard','hudFormationChip','cockpitRainCanvas','cockpit','struts']){
      const el=byId(id);
      if(el) el.hidden=true;
    }
    const fn=byId('flightNext');
    if(fn){fn.classList.remove('ow20-action-highlight');fn.style.boxShadow='';fn.style.outline='';}
  }
  function beginFlight(){
    cleanupFlightSession();
    refreshExpandedAirportReferences(flight);
    // Unlock the audio graph in the same tap that starts or resumes a flight.
    if(audioEnabled&&!flightAudio.start()){
      audioEnabled=false;
      updateAudioButtons();
    }
    setOverview(false);
    setGlide(Boolean(flight.approach&&!flight.voyage));
    setMobilePanel('');
    tacticalView.start(flight);
    byId('tacticalPanel').open=false;
    touchControls.reset();
    showTouchPause(false);
    cockpitView.preset=0;
    resetLook();
    if(flight.regional) showSystems(flight);
    activeDay=setEnvironment();paused=false;accumulator=0;previousFlightRate=1;nextNavDraw=nextInstrumentDraw=nextHudDraw=0;
    flightRate.value=byId('voyageRate').value||'1';
    releaseFlightInputs();
    byId('plan').hidden=byId('edition').hidden=true;
    byId('hud').hidden=byId('menu').hidden=false;
    flightBar.hidden=flightAircraft.hidden=false;
    flightAircraft.textContent=flight.aircraft.name.split(' · ')[0]+(flight.missionLoaner&&typeof FleetCommerce!=='undefined'&&!FleetCommerce.owned(flight.aircraft.id)?' · 任務借用':'');
    document.body.classList.add('flight-ui');
    if(typeof window!=='undefined'){
      const upgMods=window.SkyboundCampaign?.getUpgradeModifiers?.();
      if(upgMods&&flight?.aircraft){
        const baseAc=fleet.find(a=>a.id===flight.aircraft.id)||flight.aircraft;
        const hasJetThrust=Number.isFinite(baseAc.thrust)&&baseAc.thrust>0;
        const upgradedAc={
          ...baseAc,
          boostThrust:baseAc.boostThrust?Math.round(baseAc.boostThrust*upgMods.thrustMult):baseAc.boostThrust,
          wingArea:(baseAc.wingArea||16.2)*upgMods.liftMult,
          inertia:Array.isArray(baseAc.inertia)?baseAc.inertia.map(v=>v/upgMods.agilityMult):baseAc.inertia,
          stallAngle:(baseAc.stallAngle||0.28)*(1+(upgMods.agilityMult-1)*0.4),
          fuelIdle:baseAc.fuelIdle?baseAc.fuelIdle*upgMods.fuelBurnMult:baseAc.fuelIdle,
          fuelPower:baseAc.fuelPower?baseAc.fuelPower*upgMods.fuelBurnMult:baseAc.fuelPower
        };
        if(hasJetThrust){
          upgradedAc.thrust=Math.round(baseAc.thrust*upgMods.thrustMult);
        }else{
          delete upgradedAc.thrust;
          if(!baseAc.helicopter){
            upgradedAc.power=Math.round((baseAc.power||119000)*upgMods.thrustMult);
          }
        }
        flight.aircraft=upgradedAc;
        if(typeof flight.fuel==='number'&&!flight._upgFuelApplied){
          flight.fuel=Math.round(flight.fuel*upgMods.fuelCapMult);
          flight._upgFuelApplied=true;
        }
        flight.upgradeMods=upgMods;
      }
      window.__skyboundFlight=flight;
      window.SkyboundCampaign?.closeHub?.();
      window.SkyboundInput?.onFlightStart?.(flight);
      window.SkyboundMissionSM?.initFlight?.(flight,{onRetry:()=>start(flight?.approach||false,true)});
      if(window.SkyboundUnifiedMap?.setRoute&&flight){
        window.SkyboundUnifiedMap.setRoute(flight.departure,flight.destination,flight.route);
      }
      if(window.SkyboundOW20UI?.setVehicleContext){
        const ctxName=window.SkyboundOW20UI.detectVehicleContext?.(flight,window.SkyboundGroundExplorer?.getMode?.());
        if(ctxName) window.SkyboundOW20UI.setVehicleContext(ctxName);
      }
    }
    if(typeof multiplayer!=='undefined'){
      const wantsOnline = byId('lesson')?.value === 'multiplayer' || Boolean(window.SkyboundCampaign?.isOnlineFlight?.()) || multiplayer.isConnected();
      if(wantsOnline){
        const r=byId('mpRoomInput')?.value||'8888';
        const c=byId('mpCallsignInput')?.value||('SKY-'+Math.floor(100+Math.random()*900));
        if(!multiplayer.isConnected()){
          multiplayer.joinRoom(r,c);
        }else if(multiplayer.getRoomId()!==r.toUpperCase()){
          multiplayer.switchRoom(r,c);
        }
      }
      const isOnlineNow = multiplayer.isConnected();
      const roomLabel = isOnlineNow
        ? `🌐 房間 ${multiplayer.getRoomId()} (${multiplayer.getPeers().length}機)`
        : '🔒 單人離線（點選切換連線）';
      const headerMp=byId('headerMpBtn');
      if(headerMp){
        headerMp.hidden=false;
        const text=byId('headerMpText');
        if(text) text.textContent = isOnlineNow
          ? `🌐 ${multiplayer.getRoomId()} (${multiplayer.getPeers().length}機)`
          : '🔒 單人離線';
      }
      const mobMp=byId('mobileMultiplayer');
      if(mobMp) mobMp.textContent=roomLabel;
      const quickMp=byId('quickMpRoomBtn');
      if(quickMp) quickMp.textContent=roomLabel;
    }
    if(typeof resize==='function') resize();
    const isFighterOrCombat = flight?.aircraft?.role === 'fighter' || Boolean(flight?.tactical) || byId('lesson')?.value === 'multiplayer';
    const combatPill = byId('hudCombatPill');
    const touchCombat = byId('touchCombatBar');
    if (combatPill) combatPill.hidden = !isFighterOrCombat;
    if (touchCombat) touchCombat.hidden = !isFighterOrCombat;
    if (typeof multiplayer !== 'undefined') multiplayer.setCombatMode(isFighterOrCombat);
    changeView();
  }
  function start(approach,restart=false,preset=restart?flight?.quickPreset:null){
    try{
      const loaner=window.SkyboundCampaign?.getPendingLoanerAircraft?.()||(restart?flight?.missionLoaner:null);
      if(!aircraftUnlocked(selectedAircraft())&&loaner!==selectedAircraft().id)throw new Error(aircraftLockText(selectedAircraft()));
      const lesson=byId('lesson').value;
      if(lesson==='airline')updateAirlinePlan();
      const shortMission=window.SkyboundCampaign?.getPendingLocalMission?.()||(restart?flight?.shortMission:null);
      const selection=regionalContracts[lesson]?regionalContractPlan(lesson):
        parsePlan(['free','cold','taxi','benchmark'].includes(lesson));
      const weather=byId('weather').value;
      const savesMission=Boolean(regionalContracts[lesson]||lesson==='climbLesson'||lesson==='naritaCargo'||
        (lesson==='benchmark'&&['fighter','cargo'].includes(selectedAircraft().role)||lesson==='range'));
      const replacedId=restart?flight?.checkpointId:undefined;
      const wind=lesson==='crosswind'?5.144:['fog','wet','clouds','storm'].includes(weather)?0:Number(weather);
      replay=null;replayControls.hidden=true;
      if(lesson==='tactical'){
        if(approach) throw new Error('請按「開始飛行」載入戰術任務。');
        const tacDep=airports.find(a=>a.code===byId('departure')?.value)||airports.find(a=>a.code==='RCMQ');
        flight=makeTacticalFlight(tacDep,selectedAircraft(),tacticalSelection,wind,
          byId('tacticalGuided').value==='guided',byId('tacticalDifficulty').value==='advanced');
      }else if(lesson==='range'){
        if(approach) throw new Error('靶場訓練由臺中跑道開始。');
        const airport=airports.find(a=>a.code==='RCMQ');
        const fighter=fleet.find(a=>a.id==='sf16');
        byId('aircraft').value=fighter.id;
        flight=makeRegionalFlight(airport,airport,fighter,'runway',wind,trainingRoute(airport));
        flight.mission='fighter';
        flight.lesson='range';
        const target=airportPoint(airport,13200,0);
        flight.range={...target,y:terrainHeight(target.x,target.z)+5,rounds:8,hit:false,message:''};
        attachContract(flight,'fighter',8200);
      }else if(regionalContracts[lesson]){
        if(approach) throw new Error('請從機位開始任務。');
        flight=makeRegionalContract(lesson,wind);
        byId('aircraft').value=flight.aircraft.id;
      }else if(lesson==='airline'){
        if(approach) throw new Error('載客任務請從機位開始。');
        const profile=selectedAircraft();
        const [from,to]=airlineRoute();
        if(!compatibleAirline(profile,from,to)) throw new Error('載客任務請選擇客機。');
        flight=makePassengerFlight(from,to,profile,wind,Number(byId('airlineFuel').value),weather,byId('time').value);
        savePassenger(flight);
      }else if(lesson==='climbLesson'){
        if(approach) throw new Error('請按開始飛行，從桃園跑道開始練習。');
        const profile=fleet.find(a=>a.id==='b773');
        byId('aircraft').value=profile.id;
        flight=makeClimbLesson(airports.find(a=>a.code==='RCTP'),profile,Number(byId('cruiseWind').value));
      }else if(lesson==='cruiseTrial'){
        if(approach) throw new Error('請按開始飛行進入巡航驗證。');
        const profile=selectedAircraft();
        flight=makeCruiseTrial(airports.find(a=>a.code==='RCTP'),airports.find(a=>a.code==='RCKH'),profile,Number(byId('cruiseWind').value),byId('speedProfile').value==='fast',preset==='ias');
      }else if(lesson==='naritaCargo'){
        if(approach) byId('voyageNode').value='approach';
        const profile=fleet.find(m=>m.id==='sf748');
        byId('aircraft').value=profile.id;
        flight=makeCargoVoyage(airports.find(a=>a.code==='RCTP'),profile,byId('voyageNode').value,wind);
        flight.approach=approach;
        if(flight.node==='load'){
          flight.fuelStart=flight.fuel;
          attachContract(flight,'cargo',40000);
        }
        flight.voyageTime=byId('time').value;
        if(Number(flight.voyageTime.slice(0,2))>=6&&Number(flight.voyageTime.slice(0,2))<19) flight.voyageTime='21:00';
        byId('time').value=flight.voyageTime;
        voyageFrames=[];captureVoyage(flight,voyageFrames,true);
      }else{
        const circuit=lesson==='circuit'||lesson==='crosswind';
        if(circuit) byId('aircraft').value='a223';
        const chosen=selectedAircraft();
        const mission=lesson==='benchmark'?benchmarkMissions[chosen.role]:null;
        if(lesson==='benchmark'&&!mission) throw new Error('請在機庫選擇有基準任務的機型。');
        if(mission&&approach) throw new Error('基準任務請使用「開始飛行」從冷艙開始。');
        const departure=circuit?airports.find(a=>a.code==='RCSS'):
          mission?airports.find(a=>a.code===mission.from):lesson==='route'?airports[0]:selection.departure;
        const destination=circuit?departure:
          mission?airports.find(a=>a.code===mission.to):lesson==='route'?airports[1]:selection.destination;
        if(departure===destination&&!shortMission&&!mission&&!circuit&&!chosen.helicopter&&lesson!=='multiplayer') throw new Error('請選不同的起降機場，或使用松山起落航線訓練。');
        const mode=circuit?'runway':mission||['cold','taxi'].includes(lesson)?'cold':byId('startType').value;
        const route=shortMission?[...shortMission.gates.map(g=>({...g,name:g.name})),{x:departure.x,z:departure.z,y:departure.elevation+80,name:'返場'}]:circuit?trainingRoute(departure):mission?(chosen.role==='fighter'||!byId('waypoints').value.trim()?
          benchmarkRoute(chosen.role,departure,destination):[...selection.route.slice(0,-2),...regionalRoute(departure,destination).slice(-2)]):
          lesson==='route'?regionalRoute(departure,destination):selection.route;
        flight=makeRegionalFlight(departure,destination,chosen,mode,wind,route);
        flight.shortMission=shortMission;
        flight.approach=approach||lesson==='crosswind';flight.lesson=lesson;flight.mission=mission?chosen.role:null;
        if(['cargo','fighter'].includes(flight.mission)){
          attachContract(flight,flight.mission,flight.mission==='cargo'?9500:6500);
          if(flight.mission==='cargo') Object.assign(flight,{fuel:18000,fuelStart:18000});
        }
        if(flight.mission==='passenger'){
          const fuel=chosen.missionFuel??56000;
          Object.assign(flight,{passengers:chosen.passengers??320,fuel,fuelStart:fuel});
        }
        if(preset==='mountains'){
          const position=geoPoint(24.16,121.67),heading=275*rad,speed=160;
          const altitude=4600;
          Object.assign(flight,{...position,y:altitude,heading,speed,vx:Math.sin(heading)*speed,vz:-Math.cos(heading)*speed,
            power:.66,hold:{heading,altitude},ground:false,airborne:true,gear:false,parkingBrake:false,battery:true});
          flight.engines?.fill(true);
        }
        if(preset==='taipei'){
          const position=geoPoint(25.0225,121.5490),heading=55*rad,speed=99;
          Object.assign(flight,{...position,y:1050,heading,speed,vx:Math.sin(heading)*speed,vz:-Math.cos(heading)*speed,
            pitch:.08,trim:.06,power:.43,ground:false,airborne:true,gear:false,parkingBrake:false,battery:true});
          flight.engines?.fill(true);
        }
        if(flight.approach){
          const distance=preset==='landing'?9100:3700-destination.length/2;
          const p=airportPoint(destination,runwayThresholdAlong(destination)-distance,0);
          const speed=flight.aircraft.approach/knotsPerMps;
          Object.assign(flight,{...p,heading:destination.heading,
            y:destination.elevation+(preset==='landing'?15+distance*Math.tan(Math.PI/60):123),
            vx:Math.sin(destination.heading)*speed,vz:-Math.cos(destination.heading)*speed,
            vy:preset==='landing'?-speed*Math.tan(Math.PI/60):-1.5,
            speed,ground:false,airborne:true,flaps:2,gear:true,power:.23,parkingBrake:false,
            battery:true,phase:'approach',waypoint:route.length-1});
          flight.engines.fill(true);
        }
      }
      if(!Number.isFinite(flight.fuel)){
        const aircraft=flight.aircraft;
        flight.fuel=aircraft.missionFuel??(aircraft.role==='fighter'?2700:aircraft.jet?18000:Math.round(aircraft.mass*.10));
        flight.fuelStart=flight.fuel;
      }
      flight.quickPreset=preset;
      flight.easyLanding=true;
      flight.fastCruise=!flight.aircraft.helicopter&&byId('speedProfile').value==='fast';
      if(preset==='helipad'&&flight.aircraft.helicopter){
        const p=airportPoint(flight.departure,385,flight.departure.apron+46);
        Object.assign(flight,p,{y:flight.departure.elevation+flight.aircraft.gearHeight,parkingBrake:flight.start==='cold',power:flight.start==='cold'?0:.44,battery:flight.start!=='cold',rotorRPM:flight.start==='cold'?0:1});
        if(flight.start!=='cold') flight.engines?.fill(true);
      }else if(flight.aircraft.helicopter&&flight.ground&&flight.start!=='cold'){
        flight.parkingBrake=false;
        flight.battery=true;
        flight.rotorRPM=1;
        flight.engines?.fill(true);
        flight.power=.44;
      }
      if(preset==='carrierCatapult'&&typeof carrierOps!=='undefined'){
        const carrier=carrierOps.getCarrierData();
        const p=carrierOps.getDeckPoint(carrier.catapults[0].along, carrier.catapults[0].cross, carrier.deckElevation+flight.aircraft.gearHeight);
        Object.assign(flight,p,{
          heading: carrier.heading,
          speed: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          power: 0,
          parkingBrake: true,
          battery: true,
          ground: true,
          airborne: false,
          tailhook: false
        });
        flight.engines?.fill(true);
      }else if(preset==='carrierTrap'&&typeof carrierOps!=='undefined'){
        const carrier=carrierOps.getCarrierData();
        const p=carrierOps.getDeckPoint(carrier.wires[2].along + 4200, carrier.wires[2].cross, carrier.deckElevation + 256);
        const approachSpeed = 68; // ~132 kts
        Object.assign(flight,p,{
          heading: carrier.heading + carrier.angledHeading,
          speed: approachSpeed,
          vx: Math.sin(carrier.heading + carrier.angledHeading)*approachSpeed,
          vy: -4.1,
          vz: -Math.cos(carrier.heading + carrier.angledHeading)*approachSpeed,
          power: 0.62,
          gear: true,
          flaps: 3,
          tailhook: true,
          ground: false,
          airborne: true,
          battery: true,
          parkingBrake: false
        });
        flight.engines?.fill(true);
      }else if(preset==='stormApproach'){
        const rctp=airports.find(a=>a.code==='RCTP')||airports[0];
        const rway=rctp.heading;
        const appDist=8200;
        const appX=rctp.x-Math.sin(rway)*appDist;
        const appZ=rctp.z+Math.cos(rway)*appDist;
        const appY=rctp.elevation+440;
        const approachSpeed=70;
        Object.assign(flight,{
          x:appX,y:appY,z:appZ,heading:rway,speed:approachSpeed,
          vx:Math.sin(rway)*approachSpeed,vy:-3.6,vz:-Math.cos(rway)*approachSpeed,
          power:0.65,gear:true,flaps:3,tailhook:false,ground:false,airborne:true,battery:true,parkingBrake:false
        });
        flight.engines?.fill(true);
        if(typeof weatherStorm!=='undefined'){
          weatherStorm.state.microburst.center={
            x:rctp.x-Math.sin(rway)*4200,
            y:220,
            z:rctp.z+Math.cos(rway)*4200
          };
        }
      }else if(preset==='refueling'&&typeof airRefueling!=='undefined'){
        const distBehind=260;
        const sinH=Math.sin(airRefueling.tanker.heading);
        const cosH=Math.cos(airRefueling.tanker.heading);
        const posX=airRefueling.tanker.x-sinH*distBehind;
        const posZ=airRefueling.tanker.z+cosH*distBehind;
        const posY=airRefueling.tanker.y-12;
        const targetSpeed=airRefueling.tanker.speed+6;
        Object.assign(flight,{
          x:posX,y:posY,z:posZ,
          heading:airRefueling.tanker.heading,
          speed:targetSpeed,
          vx:Math.sin(airRefueling.tanker.heading)*targetSpeed,
          vy:0,
          vz:-Math.cos(airRefueling.tanker.heading)*targetSpeed,
          power:0.65,fuel:2200,gear:false,flaps:0,tailhook:false,ground:false,airborne:true,battery:true,parkingBrake:false
        });
        flight.engines?.fill(true);
      }else if(preset==='goldenGatePass'&&typeof geoPoint==='function'){
        const gg=geoPoint(37.8199,-122.4783);
        const hdg=-0.22; // North-northwest parallel along Golden Gate Bridge
        const spd=195;
        Object.assign(flight,{
          x:gg.x-Math.sin(hdg)*1850-55,
          y:135,
          z:gg.z+Math.cos(hdg)*1850,
          heading:hdg,speed:spd,
          vx:Math.sin(hdg)*spd,vy:0,vz:-Math.cos(hdg)*spd,
          power:0.78,gear:false,flaps:0,tailhook:false,ground:false,airborne:true,battery:true,parkingBrake:false
        });
        flight.engines?.fill(true);
      }
      flight.missionLoaner=loaner;
      beginFlight();
      if(typeof window!=='undefined'&&window.SkyboundSaveMigration?.recordLastSession){
        try{
          window.SkyboundSaveMigration.recordLastSession({
            mode:savesMission?'mission':'flight',
            vehicleId:flight.aircraft?.id||'a223',
            vehicleName:flight.aircraft?.name||'A220-300',
            locationId:flight.departure?.code||'RCSS',
            locationLabel:(flight.departure?.code||'RCSS')+' '+(flight.departure?.name||'')
          });
        }catch{}
      }
      if(savesMission){
        flight.checkpointId=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():'m_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10);
        saveCurrentMission(flight,replacedId);
      }
    }catch(error){
      byId('plan').hidden=false;
      byId('message').textContent=error.message;
      byId('message').setAttribute('role','alert');
      byId('message').scrollIntoView({block:'center'});
    }
  }
  function menu(){
    flightAudio.stopSpeech();
    setMobilePanel('');
    setOverview(false);
    tacticalView.clear();
    touchControls.reset();
    touchControls.stopMotion();
    saveCurrentMission(flight);
    replay=null;replayControls.hidden=true;updateReplayButton();
    voyageFrames=[];
    flight=null;cameraMode=0;cockpitView.preset=0;resetLook();
    paused=false;accumulator=0;
    pointer.active=false;keys.clear();
    if(typeof window!=='undefined'){
      window.__skyboundFlight=null;
      window.SkyboundInput?.onMenuReturn?.();
      window.SkyboundMissionSM?.hideBanner?.();
      if(window.SkyboundTutorial?.getState?.()?.active){window.SkyboundTutorial.stop();}
      window.SkyboundGroundExplorer?.setVisibleBar?.(false);
      window.SkyboundVehicleAudio?.setActive?.(false);
    }
    cleanupFlightSession();
    if(terrainHeights.size>100000) terrainHeights.clear();
    const headerMp=byId('headerMpBtn');
    if(headerMp) headerMp.hidden=true;
    const hudMp=byId('hudMpDropdown');
    if(hudMp) hudMp.hidden=true;
    const combatPill=byId('hudCombatPill');
    if(combatPill) combatPill.hidden=true;
    const touchCombat=byId('touchCombatBar');
    if(touchCombat) touchCombat.hidden=true;
    const hudKillFeed=byId('hudKillFeed');
    if(hudKillFeed) hudKillFeed.innerHTML='';
    byId('hud').hidden=byId('menu').hidden=true;
    flightBar.hidden=flightAircraft.hidden=true;
    document.body.classList.remove('flight-ui');
    byId('plan').hidden=byId('edition').hidden=false;
    showLog();drawPlan();changeView();
    render.menuWarmDone=0;
    if(typeof window!=='undefined'){
      window.SkyboundOW20UI?.syncFromLegacy?.();
    }
  }
  function toggleNavigation(f){
    if(f.aircraft.helicopter){toggleHelicopterHover(f);return;}
    if(f.iasTrial&&!f.ground&&!f.finished&&f.battery){
      f.hold=f.hold?null:{heading:f.heading,altitude:f.y,mach:cruiseMachTarget(f)};
      return;
    }
    if(f.hold?.nav){stopNavigation(f);return;}
    if(f.regional&&!f.ground&&f.battery&&!f.finished&&!f.tactical&&!f.climbLesson&&!f.cruiseTrial){
      f.navMessage='';
      f.hold={nav:true,altitude:f.mission==='cargo'&&f.waypoint===0?
        Math.max(f.y,f.departure.elevation+1800):f.y};
    }
  }
  function showTouchPause(isPaused){
    const button=byId('mobilePause');
    button.textContent=isPaused?'繼續':'暫停';
    button.setAttribute('aria-pressed',String(isPaused));
  }
  function action(code){
    if(code==='KeyH'&&!attitudePanel.hidden){toggleAttitude();return;}
    if(replay&&!['KeyC','KeyP','KeyN','Home'].includes(code)) return;
    if(replay&&code==='KeyP'){byId('replayToggle').click();return;}
    if(code==='KeyJ') toggleNavigation(flight);
    if(code==='KeyM'&&!paused){
      if(flight.tactical) {
        tacticalView.command('fire');
        if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate([20,15,30]);
      }
      else if(flight.range) {
        rangeShot(flight);
        if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate([20,15,30]);
      }
      else if(flight.aircraft?.role==='fighter'||(typeof multiplayer!=='undefined'&&multiplayer.isCombatMode?.())) {
        byId('touchCombatMissile')?.click();
      }
      else {
        const hud=byId('hud');
        setMobilePanel(hud.dataset.mobilePanel==='nav'?'':'nav');
      }
    }
    if(code==='KeyK'&&!paused) {
      if(flight.tactical) {
        tacticalView.command('gun');
        if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate(18);
      } else {
        byId('touchCombatGun')?.click();
      }
    }
    if(code==='KeyX'&&!paused&&(flight.aircraft?.role==='fighter'||(typeof multiplayer!=='undefined'&&multiplayer.isCombatMode?.()))) {
      byId('touchCombatFlare')?.click();
    }
    if(code==='KeyV'){flight.bankCommand=0;flight.levelWings=true;}
    if(code==='KeyN') cycleCockpitView();
    if(code==='Home'){
      cockpitView.preset=0;
      resetLook();
      changeView();
      window.SkyboundTutorial?.recordCameraChange?.(cameraMode);
    }
    if(code==='KeyC'){
      pointer.active=false;pointer.x=pointer.y=0;
      if(flight.cabinView) flight.cabinView=false;else cameraMode=1-cameraMode;
      changeView();
      window.SkyboundTutorial?.recordCameraChange?.(cameraMode);
    }
    if(code==='KeyP'){
      paused=!paused;accumulator=0;last=performance.now();
      window.SkyboundInput?.setPaused?.(paused);
      releaseFlightInputs();touchControls.reset();showTouchPause(paused);
    }
    if(code==='KeyF') {
      flight.flaps=(flight.flaps+1)%3;
      if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate(25);
    }
    if(code==='KeyO'&&!paused) {
      flight.tailhook=!flight.tailhook;
      showPill(flight.tailhook?'🪝 尾鉤已放下 (HOOK DOWN)':'🪝 尾鉤已收起 (HOOK UP)');
      if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate(22);
    }
    if(code==='KeyT'&&!paused) {
      if(flight.tactical) {
        tacticalView.command('next');
      } else if((flight.aircraft?.role==='fighter'||(typeof multiplayer!=='undefined'&&multiplayer.isCombatMode?.()))&&!['storm','wet'].includes(byId('weather')?.value)) {
        byId('touchCombatLock')?.click();
      } else {
        const m=typeof weatherStorm!=='undefined'?weatherStorm.cycleWipers():0;
        const names=['關閉 (OFF)','慢速 (LO)','快速 (HI)'];
        showPill('🌧️ 擋風玻璃雨刷：'+names[m]);
        if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate(20);
      }
    }
    if(code==='KeyR'&&!flight.service) start(flight.approach,true);
    if(!flight.regional) return;
    if(code==='KeyB'&&!flight.tow) flight.parkingBrake=!flight.parkingBrake;
    if(code==='KeyI') startEngine(flight,0);
    if(code==='KeyL'&&flight.battery) flight.lights=!flight.lights;
    if(code==='KeyG'&&flight.aircraft.retract&&!flight.ground&&flight.battery) {
      flight.gear=!flight.gear;
      if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate(35);
    }
  }
  function throttleKeys(){return settings.throttleKeys.split(',').map(s=>s.trim());}
  const bindingLabels={ArrowUp:'抬頭',ArrowDown:'低頭',ArrowLeft:'左坡度',ArrowRight:'右坡度',KeyQ:'左舵',KeyE:'右舵',KeyX:'抬頭配平',KeyZ:'低頭配平',Space:'煞車',KeyC:'切換視角',KeyF:'襟翼',KeyG:'起落架',KeyP:'暫停',KeyR:'重飛',KeyB:'停機煞車',KeyI:'引擎 1',KeyL:'燈光',KeyV:'回正坡度'};
  const bindings=byId('bindings');
  function drawBindings(){
    bindings.replaceChildren();
    for(const [code,label] of Object.entries(bindingLabels)){
      const b=document.createElement('button');
      b.textContent=label+' · '+(settings.bindings?.[code]||code);
      let binding=false;
      b.onclick=()=>{
        b.focus();
        binding=true;
        b.textContent=label+' · 按下新按鍵';
      };
      b.onblur=()=>{binding=false;b.textContent=label+' · '+(settings.bindings?.[code]||code);};
      b.onkeydown=event=>{
        if(!binding||event.code==='Tab') return;
        event.preventDefault();
        if(event.code==='Escape'){b.blur();return;}
        const assigned=settings.bindings||{};
        const clash=Object.keys(bindingLabels).some(other=>other!==code&&(assigned[other]||other)===event.code)||throttleKeys().includes(event.code);
        if(clash){b.textContent=label+' · 按鍵已使用';return;}
        settings.bindings={...assigned,[code]:event.code};
        keys.clear();
        window.SkyboundInput?.setBinding?.(code,event.code);
        persistControls();
        drawBindings();
      };
      bindings.append(b);
    }
  }
  function boundCode(physical){
    return Object.keys(bindingLabels).find(code=>(settings.bindings?.[code]||code)===physical)||
      (Object.hasOwn(bindingLabels,physical)?null:physical);
  }
  drawBindings();
  const isGroundExplorerActive=()=>Boolean(typeof window!=='undefined'&&window.SkyboundGroundExplorer?.getMode&&window.SkyboundGroundExplorer.getMode()!=='flight');
  const isTypingTarget=el=>Boolean(el&&(el.closest?.('input,select,textarea,[contenteditable],#quickControls[open]')||el.isContentEditable));
  function handleDigitThrottleKey(eventCode){
    if(!flight||paused||flight.tow) return;
    const num=parseInt(eventCode.slice(5),10);
    flight.power=num/10;
    if(flight.power>0&&flight.battery&&!flight.noseDoor&&!flight.sideDoor&&typeof startEngine==='function'){
      for(let i=0;i<flight.engines.length;i++){if(!flight.engines[i]) startEngine(flight,i);}
    }
    if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate(20);
  }
  if(typeof window!=='undefined'&&window.SkyboundInput){
    window.SkyboundInput.attachWindowListeners?.({manageKeyboard:false});
    window.SkyboundInput.setActionHandler?.((code,meta)=>{
      if(!flight||isGroundExplorerActive()) return;
      if(/^Digit[0-9]$/.test(code)){handleDigitThrottleKey(code);return;}
      if(code==='KeyX'&&meta?.kind!=='oneshot'&&!(flight.aircraft?.role==='fighter'||(typeof multiplayer!=='undefined'&&multiplayer.isCombatMode?.()))) return;
      action(code);
    });
    window.SkyboundInput.onModeChange?.((_mode,nextSettings)=>{
      if(nextSettings){
        settings=nextSettings;
        syncControlInputsFromSettings();
        showControlDirections();
        drawBindings();
      }
    });
    window.SkyboundInput.syncKeyHints?.(document);
  }
  addEventListener('keydown',event=>{
    if(event.code==='Escape'&&byId('hud').dataset.mobilePanel){
      event.preventDefault();setMobilePanel('');mapButton.focus();return;
    }
    if(isGroundExplorerActive()) return;
    if(isTypingTarget(event.target)) return;
    if(event.target instanceof HTMLSelectElement) event.target.blur();
    if(typeof window!=='undefined'&&window.SkyboundInput?.handleKeyDown){
      if(!flight) return;
      if(event.target instanceof HTMLButtonElement&&boundCode(event.code)==='Space') return;
      if(window.SkyboundInput.handleKeyDown(event)) event.preventDefault();
      return;
    }
    if(/^Digit[0-9]$/.test(event.code)&&flight&&!paused&&!flight.tow){
      if(event.repeat) return;
      event.preventDefault();
      handleDigitThrottleKey(event.code);
      return;
    }
    const code=boundCode(event.code);
    if(!flight||(!controls.has(code)&&!throttleKeys().includes(event.code))) return;
    if(event.target instanceof HTMLInputElement&&event.target.type!=='range'||event.target instanceof HTMLTextAreaElement) return;
    if(event.target instanceof HTMLButtonElement&&code==='Space') return;
    event.preventDefault();if(code) keys.add(code);if(throttleKeys().includes(event.code)) keys.add(event.code);
    if(!event.repeat) action(code);
  });
  addEventListener('keyup',event=>{
    window.SkyboundInput?.handleKeyUp?.(event);
    keys.delete(event.code);keys.delete(boundCode(event.code));
  });
  function releaseFlightInputs(){
    keys.clear();pointer.active=false;cockpitView.drag=null;
    touchControls?.reset?.();
    window.SkyboundInput?.clearHeld?.('release');
    if(flight){
      flight.bankCommand=0;
      flight.airBrake=false;
      if(flight.manualControls) flight.manualControls={pitch:0,roll:0,rudder:0};
    }
  }
  addEventListener('blur',releaseFlightInputs);
  addEventListener('orientationchange',releaseFlightInputs);
  document.addEventListener('visibilitychange',()=>{
    releaseFlightInputs();
    accumulator=0;
    last=performance.now();
  });
  touchControls.mode.addEventListener('change',releaseFlightInputs);
  const lookSurface=document.createElement('div');
  lookSurface.id='flightLookSurface';lookSurface.setAttribute('aria-hidden','true');
  byId('hud').prepend(lookSurface);
  let lastLookTap=null;
  const overControls=target=>target?.closest?.('button,details,input,select,textarea,[contenteditable],a,.systems,.right,header,#touchStick,#touchRudderControl,#touchThrottleControl,#touchQuick,#mobileExtras,#tacticalGuide,#tacticalReport,#hudMpDropdown,#hudLeaderboard,#geHud,#geTouchPad,#geModeBar,#autopilotMcp,#landingCard,#storyDebrief,#storyObjectiveHud,#titleHub,#owMapEntry,#ow20MenuOverlay,#ow20ModalBackdrop,#ow20UnifiedMapDrawer,#ow20PerfPanel,#ow20TutorialCard');
  addEventListener('contextmenu',event=>{
    if(flight&&!isGroundExplorerActive()&&!overControls(event.target)) event.preventDefault();
  });
  addEventListener('wheel',event=>{
    if(!flight||isGroundExplorerActive()||flight.cabinView||overControls(event.target)) return;
    event.preventDefault();
    cockpitView.zoom=clamp(cockpitView.zoom+Math.sign(event.deltaY)*4,-14,22);
  },{passive:false});
  addEventListener('pointerdown',event=>{
    if(!flight||isGroundExplorerActive()||overControls(event.target)) return;
    if(touchControls.isActivePointer?.(event.pointerId)) return;
    if(event.button===1&&settings.mouse){
      event.preventDefault();
      pointer.x=pointer.y=0;
      pointer.left=event.clientX;pointer.top=event.clientY;
      return;
    }
    if((event.button===2||event.pointerType==='touch')&&!flight.cabinView&&!cockpitView.drag){
      event.preventDefault();
      pointer.active=false;
      cockpitView.drag={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,distance:0,touch:event.pointerType==='touch',started:performance.now(),target:event.target};
      try{event.target.setPointerCapture(event.pointerId);}catch{}
      return;
    }
    if(event.button!==0||event.pointerType==='touch'||!settings.mouse||cockpitView.drag) return;
    pointer.active=true;pointer.id=event.pointerId;pointer.x=0;pointer.y=0;
    pointer.left=event.clientX;pointer.top=event.clientY;
  });
  addEventListener('pointermove',event=>{
    const drag=cockpitView.drag;
    if(drag?.id===event.pointerId){
      cockpitView.yaw=wrapAngle(cockpitView.yaw-(event.clientX-drag.x)*.005);
      drag.distance+=Math.hypot(event.clientX-drag.x,event.clientY-drag.y);
      cockpitView.pitch=clamp(cockpitView.pitch-(event.clientY-drag.y)*.004,-58*rad,65*rad);
      drag.x=event.clientX;
      drag.y=event.clientY;
      return;
    }
    if(!pointer.active||pointer.id!==event.pointerId) return;
    pointer.x=clamp((event.clientX-pointer.left)/130,-1,1);
    pointer.y=clamp((pointer.top-event.clientY)/130,-1,1);
  });
  addEventListener('pointercancel',event=>{
    if(event.pointerId===pointer.id) pointer.active=false;
    if(event.pointerId===cockpitView.drag?.id) cockpitView.drag=null;
  });
  addEventListener('pointerup',event=>{
    if(event.pointerId===cockpitView.drag?.id){
      const drag=cockpitView.drag;
      if(drag.distance>=8)lookClickBlockUntil=performance.now()+400;
      if(drag.touch&&drag.distance<8&&performance.now()-drag.started<350){
        if(lastLookTap&&performance.now()-lastLookTap.time<320&&Math.hypot(event.clientX-lastLookTap.x,event.clientY-lastLookTap.y)<32){resetLook();lastLookTap=null;}
        else lastLookTap={time:performance.now(),x:event.clientX,y:event.clientY};
      }else lastLookTap=null;
      cockpitView.drag=null;
      try{drag.target.releasePointerCapture(event.pointerId);}catch{}
    }
    if(event.button===0&&event.pointerId===pointer.id) pointer.active=false;
    if(event.target instanceof HTMLInputElement&&event.target.type==='range'&&event.target.closest('#quickControls')) event.target.blur();
  });
  const hangarAircraft=byId('hangarAircraft'),hangarView=byId('hangarView'),hangarFilter=byId('hangarFilter');
  const hangarControls=byId('hangarControls'),hangarOptions=byId('hangarOptions');
  const hangarPointers=new Map();
  let hangarYaw=null,hangarElevation=.59,hangarZoom=1;
  const displayedAircraft=()=>fleet.find(a=>a.id===hangarAircraft.value);
  let hangarSearchQ='';
  function ensureHangarQuickPanel(){
    if(!hangarOptions||byId('hangarQuickPanel')) return;
    // Always-visible compact top dock above #hangarOptions (works even when collapsed on mobile!)
    if(!byId('hangarTopDock')&&hangarControls){
      const dock=document.createElement('div');
      dock.id='hangarTopDock';
      dock.className='hangar-top-dock';
      dock.innerHTML=`
        <div class="hangar-dock-nav">
          <button type="button" id="hangarDockPrev" title="上一架飛機">◀ 上架</button>
          <strong id="hangarActiveName">—</strong>
          <button type="button" id="hangarDockNext" title="下一架飛機">下架 ▶</button>
        </div>
        <div class="hangar-dock-views" id="hangarDockViews">
          <button type="button" data-hview="orbit">環視</button>
          <button type="button" data-hview="side">側面</button>
          <button type="button" data-hview="nose">機首</button>
          <button type="button" data-hview="tail">機尾</button>
          <button type="button" data-hview="panel">座艙</button>
          <button type="button" data-hview="night">夜景</button>
          <button type="button" data-hview="mechanism">機構</button>
          <button type="button" id="hangarZoomIn" title="放大">＋</button>
          <button type="button" id="hangarZoomOut" title="縮小">－</button>
          <button type="button" id="hangarZoomReset" title="重置視角">⌖</button>
        </div>
      `;
      hangarOptions.before(dock);
      byId('hangarDockPrev')?.addEventListener('click',()=>byId('hangarPrev')?.click());
      byId('hangarDockNext')?.addEventListener('click',()=>byId('hangarNext')?.click());
      byId('hangarZoomIn')?.addEventListener('click',()=>{hangarZoom=clamp(hangarZoom*0.82,.65,1.8);});
      byId('hangarZoomOut')?.addEventListener('click',()=>{hangarZoom=clamp(hangarZoom*1.22,.65,1.8);});
      byId('hangarZoomReset')?.addEventListener('click',()=>{hangarZoom=1;hangarYaw=null;hangarElevation=.59;hangarView.value='orbit';});
      byId('hangarDockViews')?.addEventListener('click',e=>{
        const vb=e.target.closest('[data-hview]');
        if(!vb) return;
        const opt=[...hangarView.options].find(o=>o.value===vb.dataset.hview);
        if(opt&&!opt.disabled){
          hangarView.value=vb.dataset.hview;
          hangarView.onchange();
          updateHangarInfo();
        }
      });
    }
    // Add direct "✈ 立即起飛" button right next to "用這架飛機" so players don't need 3 extra clicks!
    const flyBtn=byId('hangarFly');
    if(flyBtn&&!byId('hangarDirectFly')){
      const launchNow=document.createElement('button');
      launchNow.type='button';
      launchNow.id='hangarDirectFly';
      launchNow.className='primary';
      launchNow.textContent='✈ 立即起飛 →';
      flyBtn.textContent='✓ 僅選用此機';
      flyBtn.classList.remove('primary');
      flyBtn.after(launchNow);
      launchNow.addEventListener('click',()=>{
        const plane=displayedAircraft();
        if(!plane||!aircraftUnlocked(plane)) return;
        byId('aircraft').value=plane.id;
        byId('lesson').value='free';
        if(byId('startType').value==='cold') byId('startType').value='runway';
        closeInspection();
        window.SkyboundCampaign?.closeHub?.();
        drawPlan();
        start(false);
      });
    }
    const qp=document.createElement('div');
    qp.id='hangarQuickPanel';
    qp.className='hangar-quick-panel';
    const quickCats=[
      ['all','🌟 全部'],['tw_fleet','🇹🇼 台灣'],['airliner_wide','✈️ 廣體客機'],['airliner_narrow','🛫 窄體客機'],
      ['fighter_stealth','🦅 五代重戰'],['fighter_multi','⚔️ 多用途戰機'],['cargo','📦 貨機'],
      ['business','💼 商務'],['prop','🌀 渦槳'],['trainer','🛩 教練'],['helicopter','🚁 直升機'],['special','🏆 獎勵']
    ];
    qp.innerHTML=`
      <div class="hangar-cat-chips" id="hangarCatChips">${quickCats.map(([k,lbl])=>`<button type="button" class="mp-chip" data-hangar-cat="${k}">${lbl}</button>`).join('')}</div>
      <input type="search" id="hangarSearchInput" placeholder="🔍 搜尋機型名稱（如 F-18、F-16、777、A350、黑鷹）" style="width:100%;margin:4px 0;padding:5px 9px;font-size:12px;">
      <div class="hangar-plane-pills" id="hangarPlanePills"></div>
    `;
    hangarFilter.closest('label')?.before(qp);
    qp.addEventListener('click',e=>{
      const catBtn=e.target.closest('[data-hangar-cat]');
      if(catBtn){
        hangarFilter.value=catBtn.dataset.hangarCat;
        populateHangar(hangarAircraft.value);
        return;
      }
      const plBtn=e.target.closest('[data-hangar-plane]');
      if(plBtn){
        hangarAircraft.value=plBtn.dataset.hangarPlane;
        updateHangarInfo();
      }
    });
    const sInp=byId('hangarSearchInput');
    if(sInp){
      sInp.oninput=()=>{hangarSearchQ=(sInp.value||'').trim().toLowerCase();populateHangar(hangarAircraft.value);};
    }
  }
  function populateHangar(selected){
    ensureHangarQuickPanel();
    const matching=fleet.filter(plane=>{
      const okCat=fleetMatches(plane,hangarFilter.value);
      const okQ=!hangarSearchQ||plane.name.toLowerCase().includes(hangarSearchQ)||plane.id.toLowerCase().includes(hangarSearchQ)||(plane.type||'').toLowerCase().includes(hangarSearchQ);
      return okCat&&okQ;
    });
    const list=matching.length?matching:fleet.filter(plane=>fleetMatches(plane,hangarFilter.value));
    hangarAircraft.replaceChildren(...list.map(plane=>new Option(plane.name+(aircraftUnlocked(plane)?'':' 🔒'),plane.id)));
    if(list.some(plane=>plane.id===selected)) hangarAircraft.value=selected;
    byId('hangarCatChips')?.querySelectorAll('[data-hangar-cat]')?.forEach(b=>b.classList.toggle('active',b.dataset.hangarCat===hangarFilter.value));
    updateHangarInfo();
  }
  function updateHangarInfo(){
    const plane=displayedAircraft()||fleet[0];
    const pillsBox=byId('hangarPlanePills');
    if(pillsBox){
      const curOpts=[...hangarAircraft.options];
      pillsBox.innerHTML=curOpts.slice(0,24).map(o=>`<button type="button" class="mp-chip${o.value===plane.id?' active':''}" data-hangar-plane="${o.value}" style="font-size:11px;padding:3px 8px;">${o.textContent.split(' · ')[0]}</button>`).join('');
    }
    const parts=[
      '外觀：'+(plane.modelStatus||'近似模型'),
      '座艙：'+(plane.cockpitStatus||'共用座艙'),
      '動畫：'+(plane.animStatus||'基礎連動'),
      '性能：'+(plane.performanceStatus||'待逐型校準'),
      '任務：'+(plane.missionStatus||'共用任務')
    ];
    byId('hangarInfo').textContent=plane.type+' · 機長 '+(plane.geometry[0]*2).toFixed(1)+
      ' m · 翼展 '+(plane.geometry[2]*2).toFixed(1)+' m · '+aircraftLockText(plane)+' ｜ '+parts.join(' · ');
    byId('hangarFly').disabled=!aircraftUnlocked(plane);
    const directFly=byId('hangarDirectFly');
    if(directFly) directFly.disabled=!aircraftUnlocked(plane);
    const activeNameEl=byId('hangarActiveName');
    if(activeNameEl) activeNameEl.textContent=plane.name.split(' · ')[0]+(aircraftUnlocked(plane)?'':' 🔒');
    byId('hangarDockViews')?.querySelectorAll('[data-hview]')?.forEach(vb=>{
      const opt=[...hangarView.options].find(o=>o.value===vb.dataset.hview);
      vb.disabled=Boolean(opt?.disabled);
      vb.classList.toggle('active',hangarView.value===vb.dataset.hview);
    });
    byId('hangarUnlock').hidden=!plane.unlock||aircraftUnlocked(plane);
    byId('hangarUnlock').textContent=plane.unlock?'前往 '+plane.unlock.label:'';
    if(typeof FleetCommerce!=='undefined')renderHangarCommerce(plane);
    for(const option of hangarView.options){
      option.disabled=(option.value==='cabin'&&plane.role==='fighter')||
        (option.value==='cargoDoor'&&plane.role!=='cargo')||
        (option.value==='mechanism'&&!['f14b','fa18c'].includes(plane.id));
    }
    if(hangarView.selectedOptions[0]?.disabled) hangarView.value='orbit';
  }
  hangarFilter.replaceChildren(...Object.entries(fleetCategories).map(([v,t])=>new Option(t,v)));
  byId('hangarUnlock').onclick=()=>{
    const plane=displayedAircraft();if(!plane?.unlock)return;
    closeInspection();
    window.dispatchEvent(new CustomEvent('skybound:unlock-mission',{detail:{chapter:plane.unlock.chapter}}));
  };
  hangarAircraft.onchange=updateHangarInfo;
  function renderHangarCommerce(plane){
    let panel=byId('hangarCommerce');if(!panel){panel=document.createElement('div');panel.id='hangarCommerce';byId('hangarInfo').after(panel);}
    const preview=FleetCommerce.paintDisplay(),paint=FleetCommerce.paints.find(p=>p.id===preview);
    panel.innerHTML=`${plane.purchasePrice?`<p>${plane.purchasePrice.toLocaleString()} 金幣 · ${FleetCommerce.owned(plane.id)?'已擁有':'未購買'}</p><button data-store-kind="plane" data-store-id="${plane.id}" ${FleetCommerce.owned(plane.id)||readMoney()<plane.purchasePrice?'disabled':''}>購買這架飛機</button><button data-store-trial="${plane.id}">任務試飛</button>`:''}${paint?`<p>預覽：${paint.name} · ${paint.price.toLocaleString()} 金幣</p><button data-store-kind="paint" data-store-id="${paint.id}" ${FleetCommerce.paintOwned(paint.id)||readMoney()<paint.price?'disabled':''}>購買塗裝</button>${FleetCommerce.paintOwned(paint.id)?`<button data-store-equip="${paint.id}">套用塗裝</button>`:''}`:''}<p id="commerceFeedback" role="status"></p>`;
  }
  window.addEventListener('skybound:shop-preview',event=>{
    if(flight)return;
    byId('aircraft').value=event.detail.planeId;
    window.SkyboundCampaign?.closeHub();openInspection(true);
    hangarAircraft.value=event.detail.planeId;updateHangarInfo();
  });
  window.addEventListener('skybound:trial-aircraft',()=>{if(hangarMode)closeInspection();});
  window.addEventListener('skybound:commerce-change',()=>{populateAircraft(selectedAircraft().id);updateAirlinePlan();if(hangarMode)updateHangarInfo();});
  if(typeof FleetCommerce!=='undefined')for(const select of [liveryThemeSelect,hangarLiverySelect])if(select)for(const paint of FleetCommerce.paints)select.add(new Option(paint.name+' · 商店塗裝',paint.id));
  syncLiveryThemeUI();

  for(const [id,step] of [['hangarPrev',-1],['hangarNext',1]]){
    byId(id).onclick=()=>{
      const count=hangarAircraft.options.length;
      if(!count)return;
      hangarAircraft.selectedIndex=(hangarAircraft.selectedIndex+step+count)%count;
      hangarAircraft.dispatchEvent(new Event('change'));
    };
  }
  hangarFilter.onchange=()=>populateHangar(hangarAircraft.value);
  hangarView.onchange=()=>{hangarZoom=1;hangarYaw=null;hangarElevation=.59;};
  byId('hangarControlsToggle').onclick=()=>{
    hangarOptions.hidden=!hangarOptions.hidden;
    byId('hangarControlsToggle').textContent=hangarOptions.hidden?'展開選單':'收合選單';
    byId('hangarControlsToggle').setAttribute('aria-expanded',String(!hangarOptions.hidden));
  };
  const pointerDistance=()=>{
    const [a,b]=hangarPointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  addEventListener('pointerdown',event=>{
    if(!hangarMode||event.button!==0||overControls(event.target)||hangarControls.contains(event.target)) return;
    if(hangarPointers.size<2) hangarPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  });
  addEventListener('pointermove',event=>{
    const previous=hangarPointers.get(event.pointerId);
    if(!hangarMode||!previous) return;
    const distance=hangarPointers.size===2?pointerDistance():0;
    hangarPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(distance>0){
      hangarZoom=clamp(hangarZoom*pointerDistance()/distance,.65,1.8);
    }else{
      if(hangarView.value!=='orbit') hangarView.value='orbit';
      hangarYaw=(hangarYaw??performance.now()*.00038)-(event.clientX-previous.x)*.009;
      hangarElevation=clamp(hangarElevation+(event.clientY-previous.y)*.01,.14,1.85);
    }
  });
  for(const type of ['pointerup','pointercancel']) addEventListener(type,event=>hangarPointers.delete(event.pointerId));
  addEventListener('blur',()=>hangarPointers.clear());
  addEventListener('wheel',event=>{
    if(!hangarMode||hangarControls.contains(event.target)||overControls(event.target)) return;
    event.preventDefault();
    hangarZoom=clamp(hangarZoom*Math.exp(-event.deltaY*.0015),.65,1.8);
  },{passive:false});
  function openInspection(inHangar,view='orbit'){
    if(inHangar){
      if(!hangarStage){hangarStage=createHangar(box,material);scene.add(hangarStage);}
      hangarView.value=view;
      hangarView.onchange();
      hangarFilter.value='all';
      populateHangar(byId('aircraft').value);
      if(hangarOptions.hidden!==(touchControls.mode.value==='mobile')) byId('hangarControlsToggle').click();
    }
    inspectionMode=true;hangarMode=inHangar;
    document.body.classList.toggle('hangar-active',inHangar);
    byId('plan').hidden=true;byId('exitInspection').hidden=false;
    byId('exitInspection').textContent=inHangar?'返回飛行計畫':'結束巡覽';
    byId('hangarControls').hidden=!inHangar;
    if(inHangar) resize();
  }
  function closeInspection(){
    const wasHangar=hangarMode;
    if(typeof FleetCommerce!=='undefined')FleetCommerce.clearPreview();
    inspectionMode=hangarMode=false;
    hangarPointers.clear();
    document.body.classList.remove('hangar-active');
    byId('plan').hidden=false;byId('exitInspection').hidden=byId('hangarControls').hidden=true;
    if(wasHangar) resize();
  }
  byId('openHangar').onclick=()=>openInspection(true);
  byId('viewScene').onclick=()=>{
    if(byId('inspect').value==='tour-landside')planPreviewAirport=airports.find(a=>a.code==='RCSS');
    openInspection(false);
  };
  byId('exitInspection').onclick=closeInspection;
  byId('hangarFly').onclick=()=>{
    if(!aircraftUnlocked(displayedAircraft()))return;
    planeCategory.value='all';populateAircraft(hangarAircraft.value);
    byId('aircraft').value=hangarAircraft.value;
    byId('lesson').value='free';
    closeInspection();drawPlan();byId('fly').focus();
  };
  byId('view').onclick=()=>{if(flight) action('KeyC');};
  byId('cockpitPreset').onclick=cycleCockpitView;
  byId('resetLook').onclick=()=>action('Home');
  const backlightSlider=byId('cockpitBacklight');
  if(backlightSlider) backlightSlider.oninput=()=>{
    const pct=Number(backlightSlider.value), v=pct/100;
    const id=flight?.aircraft?.id||displayedAircraft()?.id;
    if(id){
      airlinerDetails[id]?.setBacklight?.(v);
      models.get(id)?.userData?.setCockpitBacklight?.(pct);
    }
  };
  byId('fly').onclick=()=>{byId('fly').blur();start(false);};
  byId('quickMountains').onclick=()=>{
    byId('lesson').value='free';
    byId('aircraft').value='fck1';
    byId('departure').value='RCSS';
    byId('destination').value='RCYU';
    byId('startType').value='air';
    byId('weather').value='0';
    byId('time').value='14:00';
    byId('waypoints').value='';
    drawPlan();
    start(false,false,'mountains');
  };
  byId('quickTaipei').onclick=()=>{
    byId('lesson').value='free';
    byId('aircraft').value='a223';
    byId('departure').value='RCSS';
    byId('destination').value='RCYU';
    byId('startType').value='air';
    byId('weather').value='0';
    byId('time').value='13:00';
    byId('waypoints').value='';
    drawPlan();
    start(false,false,'taipei');
  };
  byId('quickHelicopter').onclick=()=>{
    byId('lesson').value='free';byId('aircraft').value='sh6';
    byId('departure').value=byId('destination').value='RCSS';
    byId('startType').value='runway';drawPlan();start(false,false,'helipad');
  };
  for(const button of document.querySelectorAll('[data-island-departure]')){
    button.onclick=()=>{
      const island=button.dataset.islandDeparture;
      byId('lesson').value='free';
      byId('aircraft').value='c172s';
      byId('departure').value=island;
      byId('destination').value=island==='RCGI'?'RCLY':'RCGI';
      byId('startType').value='runway';
      byId('waypoints').value='';
      drawPlan();
      start(false);
    };
  }
  byId('quickFlights').onclick=async event=>{
    const button=event.target.closest('[data-quick]');
    if(!button) return;
    const preset=button.dataset.quick;
    if(preset==='duel'||preset==='multiplayer'){
      const dialog=byId('sortiePicker'), list=byId('sortieAircraft');
      if(dialog.open)return;
      const eligible=fleet.filter(p=>preset==='multiplayer'||p.role==='fighter');
      list.replaceChildren(...eligible.map(p=>{
        const unlocked=aircraftUnlocked(p);
        const option=new Option(p.name+(unlocked?'':' 🔒'),p.id);
        option.disabled=!unlocked;
        return option;
      }));
      const current=byId('aircraft').value;
      list.value=[current,'f16v',...eligible.map(p=>p.id)].find(id=>eligible.some(p=>p.id===id&&aircraftUnlocked(p)));
      dialog.returnValue='';
      const closed=new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
      dialog.showModal();
      await closed;
      if(dialog.returnValue!=='launch'||!list.selectedOptions.length||list.selectedOptions[0].disabled)return;
      byId('aircraft').value=list.value;
    }
    if(preset==='carrierCatapult'||preset==='carrierTrap'){
      const cvn=airports.find(a=>a.code==='CVN78')||airports[0];
      byId('lesson').value='free';
      byId('aircraft').value='f16v';
      byId('departure').value=cvn.code;
      byId('destination').value='RCSS';
      byId('startType').value='runway';
      byId('time').value='16:00';
      byId('weather').value='0';
      byId('waypoints').value='';
      drawPlan();
      start(false,false,preset);
      button.blur();
      return;
    }
    if(preset==='stormApproach'){
      byId('lesson').value='free';
      byId('aircraft').value='a320neo';
      byId('departure').value='RCTP';
      byId('destination').value='RCTP';
      byId('startType').value='air';
      byId('time').value='17:15';
      byId('weather').value='storm';
      byId('waypoints').value='';
      drawPlan();
      start(true,false,'stormApproach');
      button.blur();
      return;
    }
    if(preset==='refueling'){
      byId('lesson').value='free';
      byId('aircraft').value='f16v';
      byId('departure').value='RCSS';
      byId('destination').value='RCSS';
      byId('startType').value='air';
      byId('time').value='14:30';
      byId('weather').value='0';
      byId('waypoints').value='';
      drawPlan();
      start(false,false,'refueling');
      button.blur();
      return;
    }
    if(preset==='goldenGatePass'){
      byId('lesson').value='free';
      byId('aircraft').value=fleet.some(a=>a.id==='fa18c')?'fa18c':'f16v';
      byId('departure').value='KSFO';
      byId('destination').value='KSFO';
      byId('startType').value='air';
      byId('time').value='14:00';
      byId('weather').value='clouds';
      byId('waypoints').value='';
      drawPlan();
      start(false,false,'goldenGatePass');
      button.blur();
      return;
    }
    if(preset==='multiplayer'){
      byId('lesson').value='multiplayer';
      const needsWideStand=['passenger','cargo'].includes(selectedAircraft().role)&&!selectedAircraft().regionalGates;
      byId('departure').value=needsWideStand?'RCTP':'RCSS';
      byId('destination').value=needsWideStand?'RCKH':'RCTP';
      byId('startType').value='air';
      byId('time').value='15:00';
      byId('weather').value='0';
      byId('waypoints').value='';
      drawPlan();
      start(false,false,'multiplayer');
      button.blur();
      return;
    }
    byId('lesson').value=preset==='duel'?'tactical':preset==='sunset'?'circuit':'free';
    if(preset!=='duel'||selectedAircraft().role!=='fighter') byId('aircraft').value=preset==='duel'?'f16v':preset==='mirage'?'m2000':'a223';
    byId('departure').value=preset==='mirage'?'RCTP':'RCSS';
    byId('destination').value=preset==='mirage'?'RCKH':'RCTP';
    byId('startType').value='runway';
    if(preset==='mirage') byId('speedProfile').value='fast';
    byId('time').value=preset==='sunset'?'17:45':'12:00';
    byId('weather').value='0';
    byId('waypoints').value='';
    if(preset==='duel'){
      tacticalSelection='duel';
      byId('tacticalGuided').value='guided';
      byId('tacticalDifficulty').value='normal';
      for(const card of byId('tacticalCards').children) card.setAttribute('aria-pressed',String(card.dataset.scenario==='duel'));
    }
    drawPlan();
    start(preset==='landing',false,preset);
    button.blur();
  };
  function quickCruise(preset){
    byId('lesson').value='cruiseTrial';
    byId('speedProfile').value='fast';
    byId('cruiseWind').value='0';
    drawPlan();
    start(false,false,preset);
  }
  byId('quickFastCruise').onclick=()=>quickCruise('ias');
  byId('quickHighCruise').onclick=()=>quickCruise('high');
  byId('approach').onclick=()=>{byId('approach').blur();start(true);};
  byId('menu').onclick=menu;
  const mobilePanels=Array.from(document.querySelectorAll('#flightBar [data-panel],#mobileExtras [data-panel]'));
  function setMobilePanel(name){
    // The overview hides cockpit panels. Leave it before opening any menu.
    if(name&&overviewActive)setOverview(false);
    if(name){
      releaseFlightInputs();touchControls.reset();
      const hudMp=byId('hudMpDropdown');
      if(hudMp) hudMp.hidden=true;
    }
    byId('hud').dataset.mobilePanel=name;
    byId('openFlightRadar').hidden=!flight?.tactical;
    document.body.classList.toggle('flight-panel-open',Boolean(name));
    byId('tacticalPanel').open=name==='radar'&&Boolean(flight?.tactical);
    for(const button of mobilePanels){
      button.setAttribute('aria-expanded',String(button.dataset.panel===name));
    }
    byId('quickControls').open=false;
  }
  // A consistent exit remains reachable even on short phone screens.
  for(const id of ['flightNavigation','systems','mobileExtras','quickControls']){
    const close=document.createElement('button');close.type='button';
    close.className='flight-panel-close';close.textContent='關閉 ×';
    close.setAttribute('aria-label','關閉選單');
    close.onclick=()=>{setMobilePanel('');mapButton.focus();};
    const panel=byId(id);
    if(id==='quickControls')panel.querySelector('summary').after(close);
    else panel.prepend(close);
  }
  byId('quickControls').addEventListener('toggle',()=>{
    if(!byId('quickControls').open&&byId('hud').dataset.mobilePanel==='settings')setMobilePanel('');
  });
  byId('tacticalPanel').addEventListener('toggle',()=>{
    if(!byId('tacticalPanel').open&&flight?.tactical&&byId('hud').dataset.mobilePanel==='radar')setMobilePanel('');
  });
  for(const button of mobilePanels){
    button.onclick=()=>{
      if(overviewActive&&button===mapButton){setOverview(false);setMobilePanel('');return;}
      setMobilePanel(byId('hud').dataset.mobilePanel===button.dataset.panel?'':button.dataset.panel);
    };
  }
  byId('expandMini').onclick=()=>setMobilePanel('nav');
  byId('openFlightRadar').onclick=()=>setMobilePanel('radar');
  byId('touchSettings').onclick=()=>{
    setMobilePanel('settings');
    byId('quickControls').open=true;
  };
  byId('mobilePause').onclick=()=>{if(flight) action('KeyP');};
  byId('helpRetry').onclick=()=>{if(flight) action('KeyR');};
  byId('helpCenter').onclick=()=>{
    if(!flight) return;
    touchControls.reset();
    action('KeyV');
    setMobilePanel('');
  };
  touchControls.mode.addEventListener('change',()=>{
    setMobilePanel('');
    changeView();
    if(!flight) drawPlan();
  });
  touchControls.panel.addEventListener('click',event=>{
    const button=event.target.closest('[data-action]');
    if(flight&&button) action(button.dataset.action);
  });
  const qualitySelect=byId('quality');
  const defaultQuality='balanced';
  let savedQuality;
  try{savedQuality=localStorage.getItem('skybound-quality');}catch{}
  qualitySelect.value=savedQuality||defaultQuality;
  if(!qualitySelect.value)qualitySelect.value=defaultQuality;
  const flightQuality=byId('flightQuality');
  flightQuality.replaceChildren(...Array.from(qualitySelect.options,option=>option.cloneNode(true)));
  flightQuality.value=qualitySelect.value;
  qualitySelect.onchange=()=>{
    recoveryProfile=false;
    flightQuality.value=qualitySelect.value;
    try{localStorage.setItem('skybound-quality',qualitySelect.value);}catch{}
    resize();
    syncSceneryMode();
  };
  flightQuality.onchange=()=>{
    qualitySelect.value=flightQuality.value;
    qualitySelect.onchange();
  };
  let resolutionScale=1,basePixelRatio=1,nextResolutionReview=0;
  let measuredFrameTime=0,measuredFrames=0;
  function resize(){
    const {w,h}=getViewportSize();
    const mobile=touchControls.mode.value==='mobile';
    const perfProf=(typeof window!=='undefined'&&window.SkyboundPerf?.getQualityProfile)?window.SkyboundPerf.getQualityProfile(qualitySelect.value,mobile):null;
    const ultra=qualitySelect.value==='ultra';
    const scale={low:.75,balanced:1.5,high:2}[renderingQuality()]||1.5;
    basePixelRatio=perfProf?Math.min(devicePixelRatio,perfProf.effectivePixelRatioCap,ultra?Math.sqrt(6500000/(w*h)):4):
      (ultra?Math.min(Math.max(1.5,devicePixelRatio),mobile?1.5:1.75,Math.sqrt(6500000/(w*h))):
      Math.min(devicePixelRatio,scale,mobile?1.5:1.75));
    if(hangarMode) basePixelRatio=Math.max(basePixelRatio,Math.min(devicePixelRatio,1.5));
    const pixelBudget=recoveryProfile?1200000:isLowMemFlight?2100000:6500000;
    basePixelRatio=Math.min(basePixelRatio,mobile?1.5:2.0,Math.sqrt(pixelBudget/Math.max(1,w*h)));
    resolutionScale=1;
    window.SkyboundPerf?.setResolutionScale?.(resolutionScale);
    measuredFrameTime=measuredFrames=0;
    nextResolutionReview=performance.now()+2600;
    if(!renderer.setDrawingBufferSize)renderer.setPixelRatio(basePixelRatio);
    const isHigh=qualitySelect.value==='high';
    const isBalanced=qualitySelect.value!=='low'&&!isLowMemFlight;
    renderer.shadowMap.enabled=perfProf?Boolean(perfProf.shadowsEnabled&&(ultra||isHigh||isBalanced)):(ultra||isHigh||isBalanced);
    if(renderer.shadowMap.enabled){
      renderer.shadowMap.autoUpdate=false;
      const targetShadow=perfProf?perfProf.effectiveShadowMapSize:(mobile?1024:(ultra||isHigh)?2048:1024);
      if(sunlight.shadow.mapSize.x!==targetShadow){
        sunlight.shadow.mapSize.set(targetShadow,targetShadow);
        if(sunlight.shadow.map){sunlight.shadow.map.dispose();sunlight.shadow.map=null;}
      }
      renderer.shadowMap.needsUpdate=true;
    }
    if(renderer.setDrawingBufferSize)renderer.setDrawingBufferSize(w,h,basePixelRatio);
    else renderer.setSize(w,h,false);
    renderer.domElement.style.width='100%';
    renderer.domElement.style.height='100%';
    camera.aspect=w/h;camera.updateProjectionMatrix();
    if(typeof rainCanvas!=='undefined'&&rainCanvas){
      rainCanvas.width=w;rainCanvas.height=h;
    }
    resizeOverview();
    const hdr=document.querySelector('header');
    if(hdr){
      const hdrBottom=Math.ceil(hdr.getBoundingClientRect().bottom);
      const hb=Math.max(46,hdrBottom+6);
      document.documentElement.style.setProperty('--hdr-h',hb+'px');
      document.documentElement.style.setProperty('--hub-top',Math.max(44,hdrBottom)+'px');
    }
    if(typeof supermaneuverGforce!=='undefined'&&supermaneuverGforce.resizeOverlay){
      supermaneuverGforce.resizeOverlay();
    }
    if(document.body.classList.contains('flight-ui')&&typeof scrollTo==='function'){
      try{scrollTo(0,0);}catch{}
    }
  }
  let orientationResizeTimers=[];
  function scheduleOrientationResize(){
    for(const t of orientationResizeTimers) clearTimeout(t);
    orientationResizeTimers=[];
    resize();
    orientationResizeTimers.push(setTimeout(resize,120),setTimeout(resize,350));
  }
  function adjustResolution(now,seconds){
    if(!['balanced','high','ultra'].includes(qualitySelect.value)) return;
    measuredFrameTime+=seconds;
    measuredFrames++;
    if(now<nextResolutionReview) return;
    const average=measuredFrameTime/measuredFrames;
    const target=average>.036?Math.max(.88,resolutionScale-.06):
      average<.022?Math.min(1,resolutionScale+.05):resolutionScale;
    if(target!==resolutionScale){
      resolutionScale=target;
      window.SkyboundPerf?.setResolutionScale?.(resolutionScale);
      renderer.setPixelRatio(basePixelRatio*target);
    }
    measuredFrameTime=measuredFrames=0;
    nextResolutionReview=now+1200;
  }
  addEventListener('resize',resize);
  addEventListener('orientationchange',scheduleOrientationResize);
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize',resize);
  }
  resize();
  touchControls.mode.addEventListener('change',resize);

  let activeFollowPeerId=null;
  let lockedPeerId=null;
  const mpProjectiles=[];
  let respawnTimer=null;
  function clearMpProjectiles(){
    if(!mpProjectiles.length) return;
    const geos=new Set(),mats=new Set();
    for(const p of mpProjectiles){
      if(p.mesh){
        scene?.remove?.(p.mesh);
        if(p.mesh.geometry) geos.add(p.mesh.geometry);
        if(p.mesh.material) mats.add(p.mesh.material);
      }
    }
    geos.forEach(g=>g.dispose?.());
    mats.forEach(m=>m.dispose?.());
    mpProjectiles.length=0;
  }

  function setFollowLeader(peer){
    const chip=byId('hudFormationChip'), text=byId('hudFormationText');
    if(!peer){
      activeFollowPeerId=null;
      if(chip) chip.hidden=true;
      return;
    }
    activeFollowPeerId=peer.id;
    if(chip&&text){
      const d=flight?Math.round(Math.hypot((peer.state?.x||0)-flight.x,(peer.state?.z||0)-flight.z)):0;
      text.textContent=`✈ 自動伴飛 [${peer.callsign}] · ${d} m`;
      chip.hidden=false;
    }
  }

  function spawnMpEffect(kind,origin,dirVec,targetId,isOwn){
    if(!scene||!origin) return;
    const basePos=new THREE.Vector3(origin.x||0,origin.y||0,origin.z||0);
    const dir=(dirVec?new THREE.Vector3(dirVec.x,dirVec.y,dirVec.z):new THREE.Vector3(0,0,-1)).normalize();
    if(kind==='flare'){
      const flareMat=new THREE.MeshBasicMaterial({color:0xffb84d});
      const flareGeo=new THREE.SphereGeometry(0.65,6,6);
      for(let i=0;i<4;i++){
        const m=new THREE.Mesh(flareGeo,flareMat);
        m.position.copy(basePos);
        scene.add(m);
        mpProjectiles.push({
          mesh:m,kind:'flare',isOwn:false,life:2.2,
          vx:(Math.random()-0.5)*18-dir.x*22,
          vy:-10-Math.random()*12,
          vz:(Math.random()-0.5)*18-dir.z*22
        });
      }
      return;
    }
    const isMissile=kind==='fire_missile';
    const geo=isMissile?new THREE.CylinderGeometry(0.18,0.22,3.4,8):new THREE.CylinderGeometry(0.12,0.12,4.5,6);
    geo.rotateX(Math.PI/2);
    const mat=new THREE.MeshBasicMaterial({color:isMissile?0xff7b3a:0xffe46b});
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.copy(basePos).addScaledVector(dir,12);
    mesh.lookAt(mesh.position.clone().add(dir));
    scene.add(mesh);
    const speed=isMissile?420:760;
    mpProjectiles.push({
      mesh,kind,targetId:targetId||null,isOwn:Boolean(isOwn),
      life:isMissile?7.0:1.6,speed,
      vx:dir.x*speed,vy:dir.y*speed,vz:dir.z*speed
    });
  }

  function updateMpProjectiles(dt,f){
    if(!mpProjectiles.length) return;
    const peers=(typeof multiplayer!=='undefined'&&multiplayer.isConnected())?multiplayer.getPeers():[];
    const weapMult=f?.upgradeMods?.weaponMult||1;
    for(let i=mpProjectiles.length-1;i>=0;i--){
      const p=mpProjectiles[i];
      p.life-=dt;
      if(p.kind==='flare'){
        p.vy-=12*dt;
      }else if(p.kind==='fire_missile'&&p.targetId){
        const target=peers.find(peer=>peer.id===p.targetId&&peer.state);
        if(target){
          const toTarget=new THREE.Vector3(target.state.x-p.mesh.position.x,target.state.y-p.mesh.position.y,target.state.z-p.mesh.position.z);
          if(toTarget.lengthSq()>1){
            toTarget.normalize().multiplyScalar(p.speed);
            const turnRate=Math.min(1,dt*4.5*weapMult);
            p.vx=THREE.MathUtils.lerp(p.vx,toTarget.x,turnRate);
            p.vy=THREE.MathUtils.lerp(p.vy,toTarget.y,turnRate);
            p.vz=THREE.MathUtils.lerp(p.vz,toTarget.z,turnRate);
            p.mesh.lookAt(p.mesh.position.x+p.vx,p.mesh.position.y+p.vy,p.mesh.position.z+p.vz);
          }
        }
      }
      p.mesh.position.x+=p.vx*dt;
      p.mesh.position.y+=p.vy*dt;
      p.mesh.position.z+=p.vz*dt;
      let hit=false;
      if(p.isOwn&&p.kind!=='flare'){
        const hitRadius=(p.kind==='fire_missile'?58:42)*weapMult;
        for(const peer of peers){
          if(!peer.state) continue;
          const dist=Math.hypot(peer.state.x-p.mesh.position.x,peer.state.y-p.mesh.position.y,peer.state.z-p.mesh.position.z);
          if(dist<=hitRadius){
            multiplayer.sendCombatEvent('hit',{
              targetId:peer.id,
              damage:Math.round((p.kind==='fire_missile'?35:14)*weapMult),
              weapon:p.kind==='fire_missile'?'AIM-9X':'20mm 機砲'
            });
            hit=true;
            break;
          }
        }
      }
      if(hit||p.life<=0||p.mesh.position.y<-20){
        scene.remove(p.mesh);
        if(p.mesh.geometry) p.mesh.geometry.dispose();
        if(p.mesh.material) p.mesh.material.dispose();
        mpProjectiles.splice(i,1);
      }
    }
  }

  function setupMultiplayerUI(){
    const joinBtn=byId('mpJoinBtn'), leaveBtn=byId('mpLeaveBtn');
    const roomInput=byId('mpRoomInput'), callsignInput=byId('mpCallsignInput');
    const badge=byId('mpStatusBadge'), statusText=byId('mpStatusText');
    const peerBox=byId('mpPeerBox'), peerList=byId('mpPeerList'), peerCount=byId('mpPeerCount');

    if(callsignInput&&!callsignInput.value){
      callsignInput.value='SKY-'+Math.floor(100+Math.random()*900);
    }

    const roomChips=document.querySelectorAll('#mpRoomChips .mp-chip');
    function setActiveChip(roomId){
      roomChips.forEach(c=>{
        c.classList.toggle('active',c.dataset.room===roomId);
      });
    }
    roomChips.forEach(chip=>{
      chip.onclick=()=>{
        const target=chip.dataset.room;
        if(roomInput) roomInput.value=target;
        setActiveChip(target);
        if(typeof multiplayer!=='undefined'&&multiplayer.isConnected()){
          const c=callsignInput?.value||multiplayer.getCallsign();
          multiplayer.switchRoom(target,c);
          showPill?.('已切換至房間 '+target);
        }
      };
    });

    const customRoomBtn=byId('mpCustomRoomBtn');
    if(customRoomBtn){
      customRoomBtn.onclick=()=>{
        const customId=typeof multiplayer!=='undefined'?multiplayer.generateCustomRoomId():('SKY-'+Math.floor(100+Math.random()*900));
        if(roomInput) roomInput.value=customId;
        setActiveChip('');
        const feed=byId('mpFeedbackMsg');
        if(feed) feed.textContent=`✨ 已建立專屬房號 ${customId}，點擊「複製邀請連結」發送給好友！`;
        if(typeof multiplayer!=='undefined'&&multiplayer.isConnected()){
          const c=callsignInput?.value||multiplayer.getCallsign();
          multiplayer.switchRoom(customId,c);
          showPill?.('已進入自建專屬房間 '+customId);
        }
      };
    }

    const copyUrlBtn=byId('mpCopyUrlBtn');
    if(copyUrlBtn){
      copyUrlBtn.onclick=async()=>{
        const r=roomInput?.value||(typeof multiplayer!=='undefined'?multiplayer.getRoomId():'8888')||'8888';
        const url=typeof multiplayer!=='undefined'?multiplayer.getRoomUrl(r):location.href;
        try{
          if(navigator.clipboard) await navigator.clipboard.writeText(url);
        }catch{}
        const feed=byId('mpFeedbackMsg');
        if(feed) feed.textContent=`🔗 已複製邀請連結：${url}`;
        showPill?.('🔗 已複製房間 '+r+' 邀請連結至剪貼簿！');
      };
    }

    const urlRoom=typeof multiplayer!=='undefined'?multiplayer.parseUrlRoom():'';
    if(urlRoom){
      if(roomInput) roomInput.value=urlRoom;
      setActiveChip(urlRoom);
      const quickMp=byId('quickMultiplayer');
      if(quickMp) quickMp.textContent=`🌐 進入房間 ${urlRoom}`;
      const feed=byId('mpFeedbackMsg');
      if(feed) feed.textContent=`🎯 已由邀請連結設定房間：${urlRoom}`;
    }

    if(joinBtn){
      joinBtn.onclick=()=>{
        const r=roomInput.value||'8888';
        const c=callsignInput.value||('SKY-'+Math.floor(100+Math.random()*900));
        multiplayer.joinRoom(r,c);
      };
    }

    if(leaveBtn){
      leaveBtn.onclick=()=>multiplayer.leaveRoom();
    }

    document.querySelectorAll('.mp-radio-btn').forEach(btn=>{
      btn.onclick=()=>multiplayer.sendRadio(btn.dataset.radio);
    });

    const touchRadio=byId('touchRadio');
    const quickCalls=['🛫 已進入跑道起飛','🛬 五邊進場，準備降落','✈ 編隊飛行跟隨中','👋 向你致敬 (Wing Wave)'];
    let quickCallIdx=0;
    if(touchRadio){
      touchRadio.onclick=()=>{
        if(typeof multiplayer!=='undefined'){
          if(!multiplayer.isConnected()) multiplayer.joinRoom('8888',callsignInput?.value);
          const msg=quickCalls[quickCallIdx%quickCalls.length];
          quickCallIdx++;
          multiplayer.sendRadio(msg);
        }
      };
    }

    const mobileMpBtn=byId('mobileMultiplayer');
    if(mobileMpBtn){
      mobileMpBtn.onclick=()=>{
        if(document.body.classList.contains('flight-ui')){
          toggleHudMpDropdown();
          return;
        }
        const mpSection=byId('multiplayerSection');
        if(mpSection){
          mpSection.open=true;
          mpSection.scrollIntoView({behavior:'smooth'});
        }
      };
    }

    const quickControlsEl=byId('quickControls');
    if(quickControlsEl&&!byId('quickMpRoomBtn')){
      const qBtn=document.createElement('button');
      qBtn.type='button';
      qBtn.id='quickMpRoomBtn';
      qBtn.className='secondary';
      qBtn.textContent='🔒 單人離線（點選切換連線）';
      qBtn.onclick=()=>toggleHudMpDropdown();
      quickControlsEl.prepend(qBtn);
    }

    const touchHook=byId('touchHook');
    if(touchHook){
      touchHook.onclick=()=>action('KeyO');
    }
    const touchWipers=byId('touchWipers');
    if(touchWipers){
      touchWipers.onclick=()=>action('KeyT');
    }

    const sendCustomBtn=byId('mpSendCustomBtn'), customInput=byId('mpCustomMsg');
    if(sendCustomBtn&&customInput){
      sendCustomBtn.onclick=()=>{
        if(customInput.value.trim()){
          multiplayer.sendRadio(customInput.value.trim());
          customInput.value='';
        }
      };
      customInput.onkeydown=e=>{
        if(e.key==='Enter'&&customInput.value.trim()){
          multiplayer.sendRadio(customInput.value.trim());
          customInput.value='';
        }
      };
    }

    const headerMp=byId('headerMpBtn'), hudMpDropdown=byId('hudMpDropdown');
    const hudMpClose=byId('hudMpClose'), headerMpUnread=byId('headerMpUnread');
    let unreadRadioCount=0;
    function updateUnreadBadge(){
      if(!headerMpUnread) return;
      headerMpUnread.hidden=unreadRadioCount<=0;
      headerMpUnread.textContent=unreadRadioCount>9?'9+':String(unreadRadioCount);
    }
    function toggleHudMpDropdown(forceOpen){
      if(!hudMpDropdown) return;
      const nextOpen=typeof forceOpen==='boolean'?forceOpen:hudMpDropdown.hidden;
      if(nextOpen){
        // Close mobile overlay drawer before opening multiplayer radio dropdown so they never collide.
        setMobilePanel('');
      }
      hudMpDropdown.hidden=!nextOpen;
      if(!hudMpDropdown.hidden){
        unreadRadioCount=0;
        updateUnreadBadge();
        renderPeerList();
      }
    }
    if(headerMp&&hudMpDropdown){
      headerMp.onclick=()=>toggleHudMpDropdown();
    }
    if(hudMpClose&&hudMpDropdown){
      hudMpClose.onclick=()=>toggleHudMpDropdown(false);
    }

    const hudCopyBtn=byId('hudMpCopyUrlBtn');
    if(hudCopyBtn){
      hudCopyBtn.onclick=async()=>{
        const r=typeof multiplayer!=='undefined'?multiplayer.getRoomId()||'8888':'8888';
        const url=typeof multiplayer!=='undefined'?multiplayer.getRoomUrl(r):location.href;
        try{
          if(navigator.clipboard) await navigator.clipboard.writeText(url);
        }catch{}
        showPill?.(`🔗 已複製房間 ${r} 邀請連結！`);
      };
    }

    const hudSwitchBtn=byId('hudMpSwitchBtn'), hudSwitchInput=byId('hudMpSwitchInput');
    if(hudSwitchBtn&&hudSwitchInput){
      const doSwitch=()=>{
        const nextRoom=hudSwitchInput.value.trim().toUpperCase();
        if(nextRoom&&typeof multiplayer!=='undefined'){
          const c=multiplayer.getCallsign();
          multiplayer.switchRoom(nextRoom,c);
          if(roomInput) roomInput.value=nextRoom;
          setActiveChip(nextRoom);
          hudSwitchInput.value='';
          showPill?.(`已切換至房間 ${nextRoom}`);
        }
      };
      hudSwitchBtn.onclick=doSwitch;
      hudSwitchInput.onkeydown=e=>{if(e.key==='Enter')doSwitch();};
    }
    const hudLeaderboard=byId('hudLeaderboard');
    const hudLbClose=byId('hudLbClose');
    const hudLbBody=byId('hudLbBody');

    function renderLeaderboard(){
      if(!hudLbBody||typeof multiplayer==='undefined') return;
      const list=multiplayer.getLeaderboard();
      const selfCallsign=multiplayer.getCallsign();
      hudLbBody.replaceChildren();
      if(list.length===0){
        const row=document.createElement('tr');
        row.innerHTML='<td colspan="5" style="text-align:center;color:#78919b;padding:12px;">尚無空戰擊墜記錄</td>';
        hudLbBody.appendChild(row);
        return;
      }
      list.forEach((item,idx)=>{
        const row=document.createElement('tr');
        if(idx===0&&item.kills>0) row.classList.add('top-ace');
        if(item.callsign===selfCallsign) row.classList.add('is-self');
        row.innerHTML=`<td class="rank">${item.rank}</td><td>${item.callsign}</td><td>${item.kills}</td><td>${item.deaths}</td><td>${item.kd}</td>`;
        hudLbBody.appendChild(row);
      });
    }

    if(hudLbClose&&hudLeaderboard){
      hudLbClose.onclick=()=>{hudLeaderboard.hidden=true;};
    }

    if(typeof multiplayer!=='undefined'){
      multiplayer.addListener(type=>{
        if(type==='leaderboard'||type==='kill_feed'||type==='player_scored_kill'||type==='player_killed'){
          renderLeaderboard();
        }
      });
    }

    addEventListener('keydown',e=>{
      if(isGroundExplorerActive()||isTypingTarget(e.target)) return;
      if(e.code==='KeyU'&&!e.repeat){
        if(hudMpDropdown&&flight){
          toggleHudMpDropdown();
        }
      }
      if(e.code==='Tab'&&!e.repeat){
        if(hudLeaderboard&&flight){
          e.preventDefault();
          hudLeaderboard.hidden=!hudLeaderboard.hidden;
          if(!hudLeaderboard.hidden) renderLeaderboard();
        }
      }
      if(e.code==='KeyK'&&e.shiftKey&&!e.repeat){
        if(typeof cockpitElectrical!=='undefined'&&flight){
          const isCold=!cockpitElectrical.state.coldAndDark;
          cockpitElectrical.setColdAndDark(isCold);
        }
      }
      if(e.code==='KeyG'&&!e.repeat){
        if(typeof supermaneuverGforce!=='undefined'&&flight&&flight.aircraft?.role==='fighter'){
          supermaneuverGforce.toggleCobraArmed(flight);
        }
      }
    });

    document.querySelectorAll('.mp-hud-radio').forEach(btn=>{
      btn.onclick=()=>multiplayer.sendRadio(btn.dataset.radio);
    });

    const hudMpSend=byId('hudMpSend'), hudMpInput=byId('hudMpInput');
    if(hudMpSend&&hudMpInput){
      hudMpSend.onclick=()=>{
        if(hudMpInput.value.trim()){
          multiplayer.sendRadio(hudMpInput.value.trim());
          hudMpInput.value='';
        }
      };
      hudMpInput.onkeydown=e=>{
        if(e.key==='Enter'&&hudMpInput.value.trim()){
          multiplayer.sendRadio(hudMpInput.value.trim());
          hudMpInput.value='';
        }
      };
    }

    function rendezvousWithPeer(peer){
      if(!flight||!peer||typeof multiplayer==='undefined') return;
      const targetPos=multiplayer.computeFormationRendezvous?.(peer,600,90);
      if(!targetPos) return;
      Object.assign(flight,{
        x:targetPos.x,
        y:targetPos.y,
        z:targetPos.z,
        heading:targetPos.heading,
        speed:targetPos.speed,
        vx:targetPos.vx,
        vy:targetPos.vy,
        vz:targetPos.vz,
        pitch:0,
        bank:0,
        ground:false,
        airborne:true,
        landed:false,
        gear:false,
        parkingBrake:false,
        power:Math.max(flight.power||0.65,0.68)
      });
      if(Array.isArray(flight.engines)) flight.engines=flight.engines.map(()=>true);
      toggleHudMpDropdown(false);
      showPill(`✈ 已進入 [${peer.callsign}] 600 m 右後翼編隊會合點！`);
      multiplayer.sendRadio(`已飛往 ${peer.callsign} 身側編隊會合！`);
    }

    const radioHistoryEntries=[];
    function appendRadioHistory(sender,text){
      const box=byId('hudMpRadioHistory');
      if(!box) return;
      const stamp=new Date().toLocaleTimeString('zh-TW',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});
      radioHistoryEntries.push({sender,text,stamp});
      if(radioHistoryEntries.length>20) radioHistoryEntries.shift();
      box.replaceChildren();
      for(const entry of radioHistoryEntries){
        const line=document.createElement('div');
        line.className='mp-radio-line';
        const strong=document.createElement('strong');
        strong.textContent=`[${entry.stamp}] ${entry.sender}:`;
        const span=document.createElement('span');
        span.textContent=entry.text;
        line.append(strong,span);
        box.appendChild(line);
      }
      box.scrollTop=box.scrollHeight;
      if(hudMpDropdown&&hudMpDropdown.hidden){
        unreadRadioCount++;
        updateUnreadBadge();
      }
    }

    function renderPeerList(){
      if(!peerList||!peerCount||typeof multiplayer==='undefined') return;
      const peers=multiplayer.getPeers();
      peerCount.textContent=peers.length;
      peerList.replaceChildren();
      const isOnlineNow=typeof multiplayer!=='undefined'&&multiplayer.isConnected();
      const headerText=byId('headerMpText');
      if(headerText&&typeof multiplayer!=='undefined'){
        headerText.textContent=isOnlineNow
          ?`🌐 ${multiplayer.getRoomId()||'8888'} (${peers.length}機)`
          :'🔒 單人離線';
      }
      const menuRoomLabel=isOnlineNow
        ?`🌐 房間 ${multiplayer.getRoomId()||'8888'} (${peers.length}機)`
        :'🔒 單人離線（點選切換連線）';
      const mobMp=byId('mobileMultiplayer');
      if(mobMp) mobMp.textContent=menuRoomLabel;
      const quickMpRoom=byId('quickMpRoomBtn');
      if(quickMpRoom) quickMpRoom.textContent=menuRoomLabel;
      const roomDisp=byId('hudMpRoomDisplay'), callDisp=byId('hudMpCallsignDisplay'), countDisp=byId('hudMpPeerCountDisplay');
      if(roomDisp&&typeof multiplayer!=='undefined') roomDisp.textContent=isOnlineNow?(multiplayer.getRoomId()||'--'):'單人離線';
      if(callDisp&&typeof multiplayer!=='undefined') callDisp.textContent=multiplayer.getCallsign()||'--';
      if(countDisp) countDisp.textContent=peers.length;
      const hudPeerList=byId('hudMpPeerListDisplay');
      if(hudPeerList){
        hudPeerList.replaceChildren();
        if(peers.length===0){
          const empty=document.createElement('div');
          empty.style.color='#78919b';
          empty.style.fontSize='11px';
          empty.textContent='空域暫無其他機長';
          hudPeerList.appendChild(empty);
        }else{
          peers.forEach(p=>{
            const row=document.createElement('div');
            row.className='hud-mp-peer-row';
            const meta=document.createElement('div');
            meta.className='hud-mp-peer-meta';
            const dist=flight?Math.hypot((p.state?.x||0)-flight.x,(p.state?.z||0)-flight.z)/1000:0;
            const altDiff=flight?Math.round((p.state?.y||0)-flight.y):Math.round(p.state?.y||0);
            const altStr=(altDiff>=0?'+':'')+altDiff+'m';
            const titleEl=document.createElement('span');
            titleEl.style.color='#7affbe';
            titleEl.style.fontWeight='bold';
            titleEl.textContent=`✈ ${p.callsign}`;
            const subEl=document.createElement('span');
            subEl.style.color='#97aeb2';
            subEl.textContent=`${(p.aircraftId||'').toUpperCase()} · ${dist>0?dist.toFixed(1)+'km':'--'} · ${flight?altStr:(Math.round(p.state?.y||0)+'m')}`;
            meta.append(titleEl,subEl);
            const actionsWrap=document.createElement('div');
            actionsWrap.className='hud-mp-peer-actions';
            const btn=document.createElement('button');
            btn.type='button';
            btn.className='mp-rendezvous-btn';
            btn.textContent='✈ 編隊';
            btn.title='傳送至該機長 600 m 右後翼編隊會合';
            btn.onclick=()=>rendezvousWithPeer(p);
            const followBtn=document.createElement('button');
            followBtn.type='button';
            followBtn.className='mp-follow-btn'+(activeFollowPeerId===p.id?' active':'');
            followBtn.textContent=activeFollowPeerId===p.id?'✕ 取消':'🤝 伴飛';
            followBtn.title='自動駕駛跟飛該長機右後翼編隊';
            followBtn.onclick=()=>{
              if(activeFollowPeerId===p.id){
                setFollowLeader(null);
                showPill('✋ 已結束自動伴飛');
              }else{
                setFollowLeader(p);
                toggleHudMpDropdown(false);
                showPill(`🤝 啟動自動伴飛 [${p.callsign}]`);
              }
              renderPeerList();
            };
            actionsWrap.append(btn,followBtn);
            row.append(meta,actionsWrap);
            hudPeerList.appendChild(row);
          });
        }
      }
      if(peers.length===0){
        const empty=document.createElement('div');
        empty.style.color='#97aeb2';
        empty.style.fontSize='12px';
        empty.textContent='房間內暫無其他連線機長（等待其他玩家加入中…）';
        peerList.appendChild(empty);
        return;
      }
      peers.forEach(p=>{
        const item=document.createElement('div');
        item.className='mp-peer-item';
        const dist=flight?Math.hypot((p.state?.x||0)-flight.x,(p.state?.z||0)-flight.z)/1000:0;
        const labelSpan=document.createElement('span');
        labelSpan.className='callsign';
        labelSpan.textContent=`✈ ${p.callsign}`;
        const detailSpan=document.createElement('span');
        detailSpan.className='details';
        detailSpan.textContent=`${(p.aircraftId||'').toUpperCase()} · ${Math.round(p.state?.y||0)}m · ${dist>0?dist.toFixed(1)+'km':'--'}`;
        item.append(labelSpan,detailSpan);
        peerList.appendChild(item);
      });
    }

    function updateCombatPill() {
      const fill=byId('hudCombatHpFill');
      const text=byId('hudCombatHpText');
      if(fill&&text&&typeof multiplayer!=='undefined'){
        const hp=multiplayer.getLocalHp();
        fill.style.width=hp+'%';
        text.textContent=hp+'%';
        if(hp<=30) fill.style.background='#ff4d4f';
        else if(hp<=70) fill.style.background='#ffcf5e';
        else fill.style.background='linear-gradient(90deg, #ff4d4f, #52c41a)';
      }
    }

    function renderKillFeed(feed) {
      const box=byId('hudKillFeed');
      if(!box) return;
      box.innerHTML='';
      for(const item of (feed||[]).slice(0,4)){
        const div=document.createElement('div');
        div.className='kill-feed-item';
        div.innerHTML=`<span class="kill-feed-killer">${item.killer}</span><span class="kill-feed-weapon">${item.weapon}</span><span class="kill-feed-victim">${item.victim}</span>`;
        box.appendChild(div);
      }
    }

    const formationCancelBtn=byId('hudFormationCancel');
    if(formationCancelBtn){
      formationCancelBtn.onclick=()=>{
        setFollowLeader(null);
        renderPeerList();
        showPill('✋ 已退出自動伴飛');
      };
    }

    // Touch & multiplayer 3D combat action button bindings
    function getAimDirection(f){
      if(!f) return {x:0,y:0,z:-1};
      const cosP=Math.cos(f.pitch||0);
      return {
        x:Math.sin(f.heading||0)*cosP,
        y:Math.sin(f.pitch||0),
        z:-Math.cos(f.heading||0)*cosP
      };
    }
    const btnMissile=byId('touchCombatMissile');
    const btnGun=byId('touchCombatGun');
    const btnLock=byId('touchCombatLock');
    const btnFlare=byId('touchCombatFlare');
    if(btnMissile) btnMissile.onclick=()=>{
      if(flight?.tactical) tacticalView.command('fire');
      else if(flight){
        const peers=typeof multiplayer!=='undefined'&&multiplayer.isConnected()?multiplayer.getPeers():[];
        let target=peers.find(p=>p.id===lockedPeerId);
        if(!target&&typeof multiplayer!=='undefined'&&multiplayer.getNearestPeer){
          target=multiplayer.getNearestPeer(flight)?.peer||null;
        }
        const origin={x:flight.x,y:flight.y,z:flight.z};
        const dir=getAimDirection(flight);
        spawnMpEffect('fire_missile',origin,dir,target?.id||null,true);
        if(typeof multiplayer!=='undefined'&&multiplayer.isConnected()){
          multiplayer.sendCombatEvent('fire_missile',{origin,dir,targetId:target?.id||null});
        }
        showPill(target?`🚀 Fox-2! 飛彈鎖定 [${target.callsign}] 發射`:'🚀 發射 AIM-9X 響尾蛇飛彈');
      }
      if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate([20,15,30]);
    };
    if(btnGun) btnGun.onclick=()=>{
      if(flight?.tactical) tacticalView.command('gun');
      else if(flight){
        const origin={x:flight.x,y:flight.y,z:flight.z};
        const dir=getAimDirection(flight);
        spawnMpEffect('fire_gun',origin,dir,null,true);
        if(typeof multiplayer!=='undefined'&&multiplayer.isConnected()){
          multiplayer.sendCombatEvent('fire_gun',{origin,dir});
        }
        showPill('💥 20mm 機砲曳光彈短射');
      }
      if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate(18);
    };
    if(btnLock) btnLock.onclick=()=>{
      if(flight?.tactical) tacticalView.command('next');
      else if(typeof multiplayer!=='undefined'){
        const peers=multiplayer.getPeers();
        if(!peers.length){
          lockedPeerId=null;
          showPill('🎯 空域無可鎖定機友');
        }else{
          const idx=peers.findIndex(p=>p.id===lockedPeerId);
          const next=peers[(idx+1)%peers.length];
          lockedPeerId=next.id;
          const distKm=flight?(Math.hypot((next.state?.x||0)-flight.x,(next.state?.z||0)-flight.z)/1000).toFixed(1):'--';
          showPill(`🎯 鎖定 [${next.callsign}] (${distKm} km)`);
        }
      }
    };
    if(btnFlare) btnFlare.onclick=()=>{
      const origin={x:flight?.x||0,y:flight?.y||0,z:flight?.z||0};
      const dir=getAimDirection(flight);
      spawnMpEffect('flare',origin,dir,null,false);
      if(typeof multiplayer!=='undefined'&&multiplayer.isConnected()){
        multiplayer.sendCombatEvent('flare',{origin,dir});
      }
      showPill('✨ 已投放熱焰彈');
      if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate([15,10,15]);
    };

    if(typeof multiplayer!=='undefined'){
      multiplayer.addListener((event,data)=>{
        if(event==='connecting'){
          if(badge){badge.classList.add('offline');statusText.textContent=`連線中 (${data.roomId})…`;}
          const headerText=byId('headerMpText');
          if(headerText) headerText.textContent=`⏳ ${data.roomId} 連線中…`;
        }else if(event==='reconnecting'){
          if(badge){badge.classList.add('offline');statusText.textContent=`重連中 (${data.attempt})…`;}
          const headerText=byId('headerMpText');
          if(headerText) headerText.textContent=`🔄 重連中 (${data.attempt})`;
        }else if(event==='connection_error'){
          if(badge){badge.classList.add('offline');statusText.textContent=`連線異常 (${data.reason||'重試中'})`;}
        }else if(event==='latency'){
          if(multiplayer.isConnected()){
            const headerText=byId('headerMpText');
            if(headerText) headerText.textContent=`🌐 ${multiplayer.getRoomId()} (${multiplayer.getPeers().length}機 · ${data.rttMs}ms)`;
          }
        }else if(event==='connect'){
          if(badge){badge.classList.remove('offline');statusText.textContent=`已連線 (${data.roomId})`;}
          if(joinBtn) joinBtn.hidden=true;
          if(leaveBtn) leaveBtn.hidden=false;
          if(peerBox) peerBox.hidden=false;
          const headerText=byId('headerMpText');
          if(headerText) headerText.textContent=`🌐 ${data.roomId} (${multiplayer.getPeers().length}機)`;
          showPill(`🟢 已進入房間 [${data.roomId}] 呼號 ${data.callsign}`);
          renderPeerList();
        }else if(event==='disconnect'){
          setFollowLeader(null);
          lockedPeerId=null;
          if(badge){badge.classList.add('offline');statusText.textContent='未連線';}
          if(joinBtn) joinBtn.hidden=false;
          if(leaveBtn) leaveBtn.hidden=true;
          if(peerBox) peerBox.hidden=true;
          const headerText=byId('headerMpText');
          if(headerText) headerText.textContent='未連線';
          showPill('⚪ 已退出連線房間');
          renderPeerList();
        }else if(event==='peer_joined'){
          showPill(`✈ 機長 [${data.callsign}] 加入了房間！`);
          appendRadioHistory('系統',`✈ ${data.callsign} 加入了房間`);
          renderPeerList();
        }else if(event==='peer_left'){
          if(activeFollowPeerId===data.id){
            setFollowLeader(null);
            showPill(`✋ [${data.callsign}] 已離開，自動伴飛結束`);
          }
          if(lockedPeerId===data.id) lockedPeerId=null;
          showPill(`✈ 機長 [${data.callsign}] 離開了房間。`);
          appendRadioHistory('系統',`✈ ${data.callsign} 離開了房間`);
          renderPeerList();
        }else if(event==='radio'){
          showPill(`📻 [${data.sender}]: ${data.text}`);
          appendRadioHistory(data.sender,data.text);
        }else if(event==='kill_feed'){
          renderKillFeed(data);
        }else if(event==='damage_received'){
          updateCombatPill();
          showPill(`⚠️ 遭到 [${data.attacker}] 攻擊！受到 ${data.damage}% 損傷！`);
          if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate([40,20,60]);
        }else if(event==='player_scored_kill'){
          showPill(`🎯 成功擊落目標 [${data.victim}]！獲得空戰賞金 $3,500`);
          window.SkyboundCampaign?.addCash?.(3500,'線上空戰擊墜賞金');
          if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate([30,30,30,30,60]);
        }else if(event==='player_killed'){
          updateCombatPill();
          showPill(`💥 被 [${data.killer}] 擊落！3 秒後重生...`);
          clearTimeout(respawnTimer);
          respawnTimer=setTimeout(()=>{
            respawnTimer=null;
            if(!flight) return;
            multiplayer.resetCombatStats();
            updateCombatPill();
            showPill('🛡️ 戰機已重生修復！');
          },3000);
        }else if(event==='enemy_fire_missile'){
          if(data?.origin) spawnMpEffect('fire_missile',data.origin,data.dir,data.targetId,false);
          if(data?.targetId===multiplayer.getLocalId()) showPill(`🚨 警報！[${data.callsign}] 向你發射飛彈！`);
        }else if(event==='enemy_fire_gun'){
          if(data?.origin) spawnMpEffect('fire_gun',data.origin,data.dir,null,false);
        }else if(event==='enemy_flare'){
          if(data?.origin) spawnMpEffect('flare',data.origin,data.dir,null,false);
          showPill(`✨ [${data.callsign}] 投放了熱焰干擾彈`);
        }
      });
    }

    setInterval(()=>{
      if(typeof multiplayer==='undefined') return;
      if(!multiplayer.isConnected()&&!flight&&!byId('multiplayerSection')?.open) return;
      renderPeerList();
    },2500);
  }
  setupMultiplayerUI();
  const forward=heading=>new THREE.Vector3(Math.sin(heading),0,-Math.cos(heading));
  const axis=(positive,negative)=>Number(keys.has(positive))-Number(keys.has(negative));
  const padAxis=value=>gamepadAxis(value,settings.deadzone);
  let previousButtons=[];
  let lastThrottleWarnAt=0;
  function maybeShowColdLockHint(f,throttleCmd){
    if(!f||!f.ground||f.tow||f.finished||f.ended||f.awaitingService||f.landed) return false;
    if(!(throttleCmd>0.05||f.power>0.12)) return false;
    const onCatapult=f.quickPreset==='carrierCatapult'&&typeof carrierOps!=='undefined'&&carrierOps.isOnDeck?.(f.x,f.z);
    if(onCatapult&&f.battery&&f.engines?.every(Boolean)){
      const now=performance.now();
      if(now-lastThrottleWarnAt>3500){
        lastThrottleWarnAt=now;
        showPill('⚓ 航艦彈射待命中：將油門推至 100% 維持 1.2 秒自動彈射！');
      }
      return false;
    }
    let msg='';
    if(!f.battery) msg='⚡ 電力未開啟：請點擊上方「開電瓶」按鈕開啟電源';
    else if(f.noseDoor||f.sideDoor) msg='🚪 貨門開啟中：請先關閉貨門後再啟動引擎與滑行';
    else if(!f.engines?.every(Boolean)) msg='🔑 引擎尚未啟動：請按 I 鍵或點擊「啟動引擎」';
    else if(f.parkingBrake) msg='🅿 停機煞車鎖定中：按 B 鍵或點擊「鬆開停機煞車」即可移動！';
    if(!msg) return false;
    const now=performance.now();
    if(now-lastThrottleWarnAt>2800){
      lastThrottleWarnAt=now;
      showPill(msg);
    }
    return true;
  }
  function inputs(f){
    if(isGroundExplorerActive()){
      return {autoLevel:true,response:settings.sensitivity,yokeDamping:false,maneuver:1,pitch:0,roll:0,rudder:0,throttle:0,trim:0,brake:false};
    }
    const useInputMgr=typeof window!=='undefined'&&window.SkyboundInput?.sampleAxes;
    let sampled=null;
    let pad,buttons=[];
    let roll=0,pitch=0,manual={pitch:0,roll:0,rudder:0},throttle=0,assistedRudder;
    if(useInputMgr){
      Object.assign(window.SkyboundInput.pointer,pointer);
      sampled=window.SkyboundInput.sampleAxes(f,{disableModeAssist:Boolean(f.hold||f.tactical?.aimAssist)});
      manual=sampled.manual;
      roll=sampled.roll;
      pitch=sampled.pitch;
      throttle=sampled.throttle;
    }else{
      try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);}catch{}
      buttons=pad?.buttons||[];
      for(const [i,code] of [[2,'KeyF'],[3,'KeyC'],[8,'KeyB'],[9,'KeyP']]){
        if(buttons[i]?.pressed&&!previousButtons[i]) action(code);
      }
      previousButtons=Array.from(buttons,button=>button.pressed);
      const [up,down]=throttleKeys();
      const touch=touchControls.input,touchAxes=touchControls.axes();
      const controlAxes=touchAxes!==touch&&byId('hud').dataset.mobilePanel?touch:touchAxes;
      const touchGain=Math.min(1.25,.80+settings.sensitivity*.45);
      const kbRoll=axis('ArrowRight','ArrowLeft')+axis('Numpad6','Numpad4')+(throttleKeys().includes('KeyA')?0:axis('KeyD','KeyA'));
      const kbPitch=axis('ArrowUp','ArrowDown')+axis('Numpad8','Numpad2');
      const kbRudder=axis('KeyE','KeyQ')+axis('NumpadEnter','Numpad0');
      const kbBoost=.65+.35*(Number(settings.sensitivity)||.55);
      const rawRoll=kbRoll*kbBoost+padAxis(pad?.axes[0])+(pointer.active?padAxis(pointer.x):0)+gamepadAxis(controlAxes.roll,.06)*touchGain;
      const rawPitch=kbPitch*kbBoost-padAxis(pad?.axes[1])+(pointer.active?padAxis(pointer.y):0)+gamepadAxis(controlAxes.pitch,.06)*touchGain;
      manual=manualAxes({pitch:rawPitch,roll:rawRoll,
        rudder:kbRudder*kbBoost+padAxis(pad?.axes[2])+gamepadAxis(touch.rudder,.06)*touchGain},settings);
      const precisionAxis=v=>v*(.58+.42*Math.abs(v));
      manual.roll=precisionAxis(manual.roll);manual.pitch=precisionAxis(manual.pitch);manual.rudder=precisionAxis(manual.rudder);
      roll=manual.roll;pitch=manual.pitch;
      const auxThrottleUp=keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('PageUp')||keys.has('NumpadAdd');
      const auxThrottleDown=keys.has('ControlLeft')||keys.has('ControlRight')||keys.has('PageDown')||keys.has('NumpadSubtract');
      throttle=clamp((axis(up,down)+Number(auxThrottleUp)-Number(auxThrottleDown)+Number(Boolean(buttons[5]?.pressed))-Number(Boolean(buttons[4]?.pressed)))*.52,-.52,.52);
    }
    if(f.hold&&(!f.battery||f.ended||(f.ground&&!(f.hold.nav&&f.landed)))) stopNavigation(f);
    if(f.hold?.climb&&(f.ground||!f.battery||f.flaps||f.gear||f.spoilers||!f.engines.every(Boolean)||f.fuel===0)){
      f.hold=null;
    }
    // Holding bank must not latch the last aileron input into an endless roll.
    f.bankCommand=0;
    if(Math.abs(roll)>.04)f.levelWings=false;
    if(f.hold){
      const manualThrottle=throttle;
      if(Math.abs(roll)+Math.abs(pitch)+Math.abs(manual.rudder)+(!f.hold.climb?Math.abs(throttle):0)>.15) stopNavigation(f);
      else {
        if(!f.hold.nav){
          if(typeof autopilotControls==='function'){
            const apOut=autopilotControls(f);
            if(apOut){
              roll=apOut.roll;
              pitch=apOut.pitch;
              throttle=apOut.throttle;
            }
          }else{
            roll=clamp(wrapAngle(f.hold.heading-f.heading)*2,-.45,.45);
            const desiredVS=clamp((f.hold.altitude-f.y)*.14,-5,5);
            pitch=clamp(.36+(desiredVS-f.vy)*.11,-.7,.85);
            throttle=1;
            if(f.hold.mach||f.fastCruise) ({pitch,throttle}=f.hold.climb?climbCruiseControls(f):cruiseControls(f));
          }
          if(f.hold.climb&&manualThrottle) throttle=manualThrottle;
        }
      }
    }
    if(f.tactical?.aimAssist){
      const assist=tacticalAssistControls(f);
      if(!assist||Math.abs(manual.pitch)+Math.abs(manual.roll)+Math.abs(manual.rudder)>.15){
        f.tactical.aimAssist=false;
        f.tactical.notice='手動接管';
      }else ({roll,pitch,rudder:assistedRudder}=assist);
    }else if(activeFollowPeerId&&!f.ground&&typeof multiplayer!=='undefined'&&multiplayer.isConnected()){
      const leader=multiplayer.getPeers().find(p=>p.id===activeFollowPeerId);
      if(!leader){
        setFollowLeader(null);
      }else if(Math.abs(manual.pitch)+Math.abs(manual.roll)+Math.abs(manual.rudder)>.22){
        setFollowLeader(null);
        showPill('✋ 已手動接管，結束自動伴飛');
      }else{
        const guidance=multiplayer.computeFormationGuidance?.(f,leader);
        if(guidance){
          roll=guidance.roll;
          pitch=guidance.pitch;
          throttle=guidance.throttle;
          const formText=byId('hudFormationText');
          if(formText) formText.textContent=`✈ 自動伴飛 [${leader.callsign}] · 距離 ${Math.round(guidance.slotDist)} m`;
        }
      }
    }
    maybeShowColdLockHint(f,throttle);
    if(sampled){
      return {
        ...sampled,
        pitch:clamp(pitch,-1,1),
        roll:clamp(roll,-1,1),
        rudder:assistedRudder??sampled.rudder,
        throttle
      };
    }
    const turnCoordRudder=f.ground?roll:(Math.abs(manual.rudder)<.05&&Math.cos(f.bank||0)>.15?roll*.22*Math.cos(f.bank||0):0);
    return {autoLevel:!settings.keepBank||Boolean(f.levelWings),response:settings.sensitivity,yokeDamping:settings.mouse&&!f.hold&&!f.tactical?.aimAssist&&Math.abs(manual.pitch)<.07,maneuver:f.hold?1:(f.ground?1:1.20-.38*clamp((f.speed-100)/200,0,1)),pitch:clamp(pitch,-1,1),roll:clamp(roll,-1,1),
      rudder:assistedRudder??clamp(manual.rudder+turnCoordRudder,-1,1),
      throttle,
      trim:axis('KeyX','KeyZ')*.22,brake:touchControls.input.brake||keys.has('Space')||keys.has('NumpadDecimal')||Boolean(buttons[0]?.pressed)};
  }
  const trail=[];
  let trailFrame=0;
  const radarZoomModes=['auto',15000,45000,120000];
  let radarZoomIdx=0;
  let radarCustomRange=0;
  let radarPanX=0,radarPanZ=0;
  let radarDragStart=null,radarMoved=false;
  let radarHitAirports=[];
  let radarLastScale=0.01;

  function setDirectToAirport(ap){
    if(!ap||!flight) return;
    flight.destination=ap;
    flight.route=regionalRoute(flight.departure||ap,ap);
    flight.waypoint=0;
    const code=ap.code||ap.id;
    const destSelect=byId('destination');
    if(destSelect) destSelect.value=code;
    const directSel=byId('radarDirectSelect');
    if(directSel) directSel.value=code;
    showPill(`🧭 GPS 即時導航：直飛 ${ap.name} (${code})`);
  }

  function setupRadarToolbar(){
    const navPanel=byId('flightNavigation');
    if(!navPanel||!radar?.canvas||byId('radarMapToolbar')) return;
    const bar=document.createElement('div');
    bar.id='radarMapToolbar';
    bar.className='radar-map-toolbar';
    bar.innerHTML=`
      <div class="radar-zoom-btns">
        <button type="button" id="radarZoomInBtn" title="放大導航地圖 (Zoom In)">＋ 放大</button>
        <button type="button" id="radarZoomOutBtn" title="縮小導航地圖 (Zoom Out)">－ 縮小</button>
        <button type="button" id="radarCenterBtn" title="回到飛機位置並恢復自動縮放">⌖ 置中</button>
        <button type="button" id="radarWorldBtn" title="跨國航線全覽">🌏 跨國</button>
        <button type="button" id="radarSatBtn" title="切換 Google 衛星／地形／航圖圖層">🛰 衛星</button>
        <button type="button" id="radar3dBtn" title="切換 3D 戰術空域俯瞰圖">🗺 3D</button>
        <button type="button" id="radarUnifiedMapBtn" title="開啟統一全功能航圖">🌐 全圖</button>
      </div>
      <div class="radar-direct-row">
        <span>🧭 直飛</span>
        <select id="radarDirectSelect" aria-label="GPS 即時直飛導航目的地"></select>
        <span>🌍 區域</span>
        <select id="radarRegionSelect" aria-label="地圖國家區域快速切換">
          <option value="auto">📍 飛機位置</option>
          <optgroup label="🌏 全球七大洲別分類">
            <option value="REGION_tw">🇹🇼 台灣與離島 (11)</option>
            <option value="REGION_ea">🇯🇵🇰🇷🇨🇳 東亞 · 日韓中港澳 (16)</option>
            <option value="REGION_sea">🌴 東南亞／南亞 (9)</option>
            <option value="REGION_me">🏜 中東 · 杜拜卡達土耳其 (3)</option>
            <option value="REGION_eu">🏰 歐洲 · 英法德荷瑞義西 (7)</option>
            <option value="REGION_na">🗽 北美 · 美加夏威夷阿拉斯加 (9)</option>
            <option value="REGION_oc">🦘 大洋洲 · 澳洲紐西蘭 (3)</option>
            <option value="REGION_sa">🌎 中南美／非洲 (5)</option>
          </optgroup>
          <optgroup label="🏙 熱門都會戰區快速聚焦">
            <option value="TW">🇹🇼 台灣全景</option>
            <option value="JP_TYO">🇯🇵 東京關東</option>
            <option value="JP_KIX">🇯🇵 大阪關西</option>
            <option value="JP_OKA">🇯🇵 沖繩那霸</option>
            <option value="HK_HKG">🇭🇰 香港維港</option>
            <option value="KR_ICN">🇰🇷 首爾仁川</option>
            <option value="SG_SIN">🇸🇬 新加坡</option>
            <option value="PH_MNL">🇵🇭 馬尼拉灣</option>
            <option value="TH_BKK">🇹🇭 曼谷湄南河</option>
            <option value="MY_KUL">馬來西亞 · 吉隆坡試作區</option>
            <option value="ID_CGK">印尼 · 雅加達試作區</option>
            <option value="WORLD">🌏 全球全覽</option>
          </optgroup>
        </select>
      </div>
    `;
    navPanel.insertBefore(bar,radar.canvas);
    const sel=byId('radarDirectSelect');
    function rebuildRadarDirectOptions(regionFilter='all'){
      if(!sel) return;
      const curVal=sel.value||flight?.destination?.code||'RCSS';
      sel.replaceChildren();
      const regs=typeof AIRPORT_REGIONS!=='undefined'?AIRPORT_REGIONS.filter(r=>r.id!=='all'):[{id:'tw',label:'🇹🇼 台灣與離島'}];
      const orderedRegs=regionFilter&&regionFilter!=='all'
        ?[...regs.filter(r=>r.id===regionFilter),...regs.filter(r=>r.id!==regionFilter)]
        :regs;
      for(const rg of orderedRegs){
        const list=airports.filter(a=>(a.region||'tw')===rg.id);
        if(!list.length) continue;
        const grp=document.createElement('optgroup');
        grp.label=(rg.id===regionFilter?'★ ':'')+rg.label+` (${list.length})`;
        for(const ap of list){
          const code=ap.code||ap.id;
          const opt=document.createElement('option');
          opt.value=code;
          opt.textContent=`${ap.name} (${code})`;
          grp.appendChild(opt);
        }
        sel.appendChild(grp);
      }
      if(airports.some(a=>(a.code||a.id)===curVal)) sel.value=curVal;
    }
    rebuildRadarDirectOptions('all');
    if(sel){
      sel.onchange=()=>{
        const ap=airports.find(a=>(a.code||a.id)===sel.value);
        if(ap) setDirectToAirport(ap);
      };
    }
    const regSel=byId('radarRegionSelect');
    if(regSel){
      regSel.onchange=()=>{
        const val=regSel.value;
        nextNavDraw=0;
        if(val==='auto'){
          radarCustomRange=0;radarPanX=0;radarPanZ=0;radarZoomIdx=0;
          rebuildRadarDirectOptions('all');
          updateOverviewView(overview=>overview.resetView());
          return;
        }
        if(val==='WORLD'){
          radarCustomRange=4200000;radarPanX=0;radarPanZ=0;
          rebuildRadarDirectOptions('all');
          updateOverviewView(overview=>overview.centerOnCoords(0,0,0.58));
          return;
        }
        if(val.startsWith('REGION_')){
          const rgId=val.slice(7);
          rebuildRadarDirectOptions(rgId);
          const rgAirports=airports.filter(a=>!a.carrier&&(a.region||'tw')===rgId);
          if(rgAirports.length){
            const xs=rgAirports.map(a=>a.x),zs=rgAirports.map(a=>a.z);
            const cx=(Math.min(...xs)+Math.max(...xs))*0.5,cz=(Math.min(...zs)+Math.max(...zs))*0.5;
            const span=Math.max(180000,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs));
            const fX=flight?.x||0,fZ=flight?.z||0;
            radarCustomRange=clamp(Math.round(span*0.62),85000,4500000);
            radarPanX=cx-fX;radarPanZ=cz-fZ;
            updateOverviewView(overview=>overview.centerOnCoords(cx,cz,0.95));
          }
          return;
        }
        const reg=(typeof internationalRegions!=='undefined'&&Array.isArray(internationalRegions))?internationalRegions.find(r=>r.id===val):null;
        if(reg){
          const fX=flight?.x||0,fZ=flight?.z||0;
          radarCustomRange=Math.round((reg.bounds?.[2]||95000)*0.52);
          radarPanX=reg.center.x-fX;
          radarPanZ=reg.center.z-fZ;
          updateOverviewView(overview=>overview.centerOnCoords(reg.center.x,reg.center.z,1.35));
        }
      };
    }
    const satBtn=byId('radarSatBtn');
    if(satBtn){
      const satModes=[['y','🛰 衛星'],['s','🌎 純衛'],['p','⛰ 地形'],['m','🗺 街道'],['','🧭 航圖']];
      satBtn.addEventListener('click',()=>{
        const idx=satModes.findIndex(m=>m[0]===radarSatMode);
        const next=satModes[(idx+1)%satModes.length];
        radarSatMode=next[0];
        satBtn.textContent=next[1];
        nextNavDraw=0;
      });
    }
    const stepZoom=factor=>{
      const base=radarCustomRange>0?radarCustomRange:(typeof radarZoomModes[radarZoomIdx]==='number'?radarZoomModes[radarZoomIdx]:30000);
      radarCustomRange=clamp(Math.round(base*factor),800,2800000);
    };
    byId('radarZoomInBtn')?.addEventListener('click',()=>stepZoom(0.62));
    byId('radarZoomOutBtn')?.addEventListener('click',()=>stepZoom(1.6));
    byId('radarCenterBtn')?.addEventListener('click',()=>{
      radarCustomRange=0;
      radarPanX=0;
      radarPanZ=0;
      radarZoomIdx=0;
    });
    byId('radarWorldBtn')?.addEventListener('click',()=>{
      radarCustomRange=1600000;
      radarPanX=0;
      radarPanZ=0;
    });
    byId('radar3dBtn')?.addEventListener('click',()=>{
      if(flight) toggleNavigation(flight);
    });
    byId('radarUnifiedMapBtn')?.addEventListener('click',()=>{
      if(typeof window!=='undefined'&&window.SkyboundUnifiedMap?.open){
        window.SkyboundUnifiedMap.open('satellite');
      }
    });
  }
  setupRadarToolbar();

  if(radar?.canvas){
    radar.canvas.style.cursor='pointer';
    radar.canvas.title='滾輪或按鈕放大縮小 · 拖曳平移 · 點擊機場立即設定 GPS 直飛導航';
    radar.canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      const base=radarCustomRange>0?radarCustomRange:(typeof radarZoomModes[radarZoomIdx]==='number'?radarZoomModes[radarZoomIdx]:30000);
      radarCustomRange=clamp(Math.round(base*(e.deltaY>0?1.32:0.75)),800,2800000);
    },{passive:false});
    radar.canvas.addEventListener('pointerdown',e=>{
      radarDragStart={x:e.clientX,y:e.clientY,panX:radarPanX,panZ:radarPanZ};
      radarMoved=false;
    });
    window.addEventListener('pointermove',e=>{
      if(!radarDragStart) return;
      const dx=e.clientX-radarDragStart.x,dy=e.clientY-radarDragStart.y;
      if(Math.hypot(dx,dy)>5) radarMoved=true;
      if(radarMoved&&radarLastScale>0){
        radarPanX=radarDragStart.panX-dx/radarLastScale;
        radarPanZ=radarDragStart.panZ-dy/radarLastScale;
      }
    });
    window.addEventListener('pointerup',()=>{radarDragStart=null;});
    radar.canvas.addEventListener('click',e=>{
      if(radarMoved){radarMoved=false;return;}
      const rect=radar.canvas.getBoundingClientRect();
      const cx=e.clientX-rect.left,cy=e.clientY-rect.top;
      const hit=radarHitAirports.find(h=>Math.hypot(h.x-cx,h.y-cy)<18);
      if(hit?.ap){
        setDirectToAirport(hit.ap);
        return;
      }
      radarCustomRange=0;
      radarPanX=0;
      radarPanZ=0;
      radarZoomIdx=(radarZoomIdx+1)%radarZoomModes.length;
    });
  }
  function drawNav(f,target){
    const parkingGoal=arrivalParkingTarget(f);if(parkingGoal)target=parkingGoal;
    const panel=byId('hud').dataset.mobilePanel;
    const mini=!panel&&document.body.classList.contains('mobile-mode')&&!overviewActive;
    if(panel!=='nav'&&!mini) return;
    const canvas=radar.canvas;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const displayW=canvas.clientWidth||326;
    const displayH=canvas.clientHeight||201;
    if(canvas.width!==Math.round(displayW*dpr)||canvas.height!==Math.round(displayH*dpr)){
      canvas.width=Math.round(displayW*dpr);
      canvas.height=Math.round(displayH*dpr);
    }
    const directSel=byId('radarDirectSelect');
    const destCode=f.destination?.code||f.destination?.id;
    if(directSel&&destCode&&directSel.value!==destCode&&document.activeElement!==directSel){
      directSel.value=destCode;
    }
    radar.save();
    radar.scale(dpr,dpr);
    const width=displayW,height=displayH;
    radar.fillStyle='#12364d';radar.fillRect(0,0,width,height);
    if(f.regional&&!f.battery&&!mini){
      byId('speedDetails').textContent='';byId('nav').textContent='航電未供電';byId('coords').textContent='';
      radar.restore();
      return;
    }
    if(mini){
      const goal=parkingGoal||f.destination||target;
      const dx=goal.x-f.x,dz=goal.z-f.z,range=Math.max(parkingGoal?160:2500,Math.abs(dx),Math.abs(dz));
      const scale=Math.min(width-46,height-48)/range;
      const project=p=>[width/2+(p.x-(f.x+goal.x)/2)*scale,height/2+(p.z-(f.z+goal.z)/2)*scale];
      drawTaiwanMap(radar,project,{mini:true,width,height});
      if(parkingGoal){const ap=f.destination;mapPath(radar,[airportPoint(ap,-ap.length/2,0),airportPoint(ap,ap.length/2,0)],project,'#cad5da',5);}
      mapPath(radar,[f,goal],project,'#ffd27a',3);
      const [gx,gy]=project(goal),[px,py]=project(f);
      radar.fillStyle='#ffd27a';radar.beginPath();radar.arc(gx,gy,parkingGoal?7:5,0,Math.PI*2);radar.fill();if(parkingGoal){radar.strokeStyle='#fff6bc';radar.lineWidth=2;radar.stroke();}
      radar.save();radar.translate(px,py);radar.rotate(f.heading);radar.fillStyle='#ffffff';
      radar.beginPath();radar.moveTo(0,-9);radar.lineTo(6,7);radar.lineTo(0,4);radar.lineTo(-6,7);radar.closePath();radar.fill();radar.restore();
      radar.fillStyle='#0b202dee';radar.fillRect(0,height-23,width,23);
      radar.fillStyle='#ffffff';radar.font='600 12px system-ui';radar.textAlign='left';
      radar.fillText((parkingGoal?'停機位 A1':goal.code||goal.name||'目的地').slice(0,9)+' · '+(parkingGoal&&Math.hypot(dx,dz)<1000?Math.round(Math.hypot(dx,dz))+' m':(Math.hypot(dx,dz)/1000).toFixed(1)+' km'),7,height-8,width-14);
      radar.font='bold 11px system-ui';radar.fillText('北 ↑',7,15);
      radar.restore();return;
    }
    const destination=f.destination;
    const destinationDistance=destination?Math.hypot(destination.x-f.x,destination.z-f.z):Infinity;
    const visiblePoints=!f.ground&&destinationDistance<120000?[f,target,destination]:[f,target];
    const distance=Math.hypot(target.x-f.x,target.z-f.z);
    const speeds=flightSpeeds(f);
    const closing=distance>0?((target.x-f.x)*f.vx+(target.z-f.z)*f.vz)/distance:0;
    byId('speedDetails').textContent='TAS '+displayKmh(speeds.tas)+' km/h · GS '+displayKmh(speeds.gs)+
      ' km/h · Mach '+speeds.mach.toFixed(2)+(closing>5&&!f.ground?' · 航點 ETA '+(distance/closing/60).toFixed(1)+' 分':'');
    const xs=visiblePoints.map(p=>p.x),zs=visiblePoints.map(p=>p.z);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    const zoomRange=radarCustomRange>0?radarCustomRange:(f.ground?'auto':radarZoomModes[radarZoomIdx]);
    const centerX=(zoomRange==='auto'?(minX+maxX)/2:f.x)+radarPanX;
    const centerZ=(zoomRange==='auto'?(minZ+maxZ)/2:f.z)+radarPanZ;
    const scale=zoomRange==='auto'
      ?Math.min(f.ground?.11:.018,width*.72/Math.max(1,maxX-minX),height*.64/Math.max(1,maxZ-minZ))
      :Math.min(width,height)*0.44/zoomRange;
    radarLastScale=scale;
    const project=p=>[width/2+(p.x-centerX)*scale,height/2+(p.z-centerZ)*scale];
    drawTaiwanMap(radar,project,{width,height});
    if(f.ground) {
      // Airport Surface Map elements overlaid on real satellite imagery
      for(const ap of airports){
        if(Math.hypot(ap.x-f.x,ap.z-f.z)<9000){
          const t1=airportPoint(ap,-ap.length/2,ap.apron||65);
          const t2=airportPoint(ap,ap.length/2,ap.apron||65);
          mapPath(radar,[t1,t2],project,'rgba(56, 86, 74, 0.85)',7);
          mapPath(radar,[airportPoint(ap,-ap.length/2,0),airportPoint(ap,ap.length/2,0)],project,'#e8f2f5',5);
        }
      }
    }
    const nextLegs=f.ground?[]:f.route?.slice((f.waypoint??0)+1)||[];
    radar.lineWidth=2;
    if(trail.length>1) mapPath(radar,trail,project,'#dcb771');
    radar.setLineDash([5,4]);
    mapPath(radar,[target,...nextLegs],project,'#9ae6fc');
    radar.setLineDash([]);
    mapPath(radar,[f,target],project,'#80dcff');
    if(parkingGoal){const [gx,gy]=project(parkingGoal);radar.fillStyle='#ffdc56';radar.strokeStyle='#111b25';radar.lineWidth=2;radar.beginPath();radar.arc(gx,gy,7,0,Math.PI*2);radar.fill();radar.stroke();radar.font='bold 13px system-ui';radar.fillText('停機位 A1',gx+10,gy-8);}
    const [ownX,ownY]=project(f);
    // Extended Runway Centerline + ILS Localizer Feather Cone & TOD Marker
    if(destination&&!f.ground){
      const extLen=15000;
      const threshold=runwayThresholdAlong(destination);
      const thr=airportPoint(destination,threshold,0);
      const p1=airportPoint(destination,threshold-extLen,0);
      const p2=airportPoint(destination,destination.length/2+extLen,0);
      const fLeft=airportPoint(destination,threshold-extLen,-1150);
      const fRight=airportPoint(destination,threshold-extLen,1150);
      const [tx,ty]=project(thr);
      const [flx,fly]=project(fLeft);
      const [frx,fry]=project(fRight);
      const [x1,y1]=project(p1);
      const [x2,y2]=project(p2);
      radar.save();
      // ILS Localizer Feather Cone
      radar.fillStyle=f.hold?.stage==='final'?'rgba(52, 211, 153, 0.24)':'rgba(101, 220, 255, 0.14)';
      radar.strokeStyle=f.hold?.stage==='final'?'rgba(52, 211, 153, 0.72)':'rgba(101, 220, 255, 0.42)';
      radar.lineWidth=1;
      radar.beginPath();radar.moveTo(tx,ty);radar.lineTo(flx,fly);radar.lineTo(frx,fry);radar.closePath();
      radar.fill();radar.stroke();
      radar.strokeStyle='rgba(255, 207, 94, 0.45)';
      radar.lineWidth=1.5;
      radar.setLineDash([4,4]);
      radar.beginPath();radar.moveTo(x1,y1);radar.lineTo(x2,y2);radar.stroke();
      const r1=airportPoint(destination,-destination.length/2,0);
      const r2=airportPoint(destination,destination.length/2,0);
      const [rx1,ry1]=project(r1);
      const [rx2,ry2]=project(r2);
      radar.strokeStyle='#ffd700';radar.lineWidth=3.5;radar.setLineDash([]);
      radar.beginPath();radar.moveTo(rx1,ry1);radar.lineTo(rx2,ry2);radar.stroke();
      // Top-of-Descent (TOD) ring along approach axis
      const todDist=clamp((f.y-destination.elevation)/.0524,8000,75000);
      if(f.y-destination.elevation>450&&destinationDistance>todDist*0.75){
        const todPt=airportPoint(destination,threshold-todDist,0);
        const [tdx,tdy]=project(todPt);
        if(tdx>10&&tdx<width-10&&tdy>10&&tdy<height-14){
          radar.strokeStyle='#38bdf8';radar.lineWidth=1.6;
          radar.beginPath();radar.arc(tdx,tdy,4.2,0,Math.PI*2);radar.stroke();
          radar.fillStyle='#bae6fd';radar.font='700 9px monospace';radar.textAlign='left';
          radar.fillText('T/D',tdx+6,tdy+3);
        }
      }
      radar.restore();
    }
    // Autopilot Target Heading Bug (when HDG/TOGA hold is active)
    if(!f.ground&&f.hold&&!f.hold.nav&&Number.isFinite(f.hold.heading)){
      const bugDist=Math.max(80,f.speed||80)*55;
      const [bx,by]=project({x:f.x+Math.sin(f.hold.heading)*bugDist,z:f.z-Math.cos(f.hold.heading)*bugDist});
      radar.save();
      radar.strokeStyle='rgba(244, 114, 182, 0.85)';
      radar.lineWidth=1.6;
      radar.setLineDash([5,3]);
      radar.beginPath();radar.moveTo(ownX,ownY);radar.lineTo(bx,by);radar.stroke();
      radar.setLineDash([]);
      radar.fillStyle='#f472b6';
      radar.beginPath();radar.arc(bx,by,3,0,Math.PI*2);radar.fill();
      radar.restore();
    }
    // Concentric Range Rings (5km, 15km, 30km)
    if(!f.ground){
      radar.save();
      radar.strokeStyle='rgba(120, 205, 255, 0.22)';
      radar.lineWidth=1;
      radar.setLineDash([3,4]);
      radar.font='bold 9px system-ui';
      radar.fillStyle='rgba(120, 205, 255, 0.65)';
      radar.textBaseline='bottom';
      for(const r of [5000, 15000, 30000]){
        const rPx=r*scale;
        if(rPx>16&&rPx<Math.max(width,height)*0.95){
          radar.beginPath();radar.arc(ownX,ownY,rPx,0,Math.PI*2);radar.stroke();
          radar.fillText((r/1000)+' km',ownX+rPx+2,ownY);
        }
      }
      radar.restore();
    }
    const placedRadarBoxes=[
      {x1:2,y1:2,x2:60,y2:28},               // top-left zoom pill
      {x1:width-38,y1:2,x2:width,y2:28},     // top-right north badge
      {x1:2,y1:height-30,x2:84,y2:height},   // bottom-left scale bar
      {x1:ownX-10,y1:ownY-10,x2:ownX+10,y2:ownY+10}
    ];
    const mapAirports=[...new Set([destination,f.departure,...airports].filter(Boolean))];
    radarHitAirports=[];
    radar.font='bold 12px system-ui';
    for(const airport of mapAirports){
      const [x,y]=project(airport);
      if(x<11||x>width-11||y<14||y>height-18) continue;
      radarHitAirports.push({x,y,ap:airport});
      const active=airport===destination&&!f.ground;
      radar.fillStyle=active?'#78effe':'#e6f4f9';
      if(f.ground){
        for(const runway of [airport,...(airport.additionalRunways||[])]){
          mapPath(radar,[airportPoint(runway,-runway.length/2,0),airportPoint(runway,runway.length/2,0)],project,'#d9e2e5',4);
        }
      }else{
        radar.fillRect(x-3,y-3,6,6);
      }
      const name=active?'目的地 '+airport.name:airport.name;
      const labelWidth=radar.measureText(name).width+4;
      const slot=placeCanvasLabel(placedRadarBoxes,x,y,labelWidth,15,width,height,4);
      if(!slot&&!active) continue;
      radar.textBaseline='middle';
      const labelX=slot?slot.x:clamp(x+9,4,width-labelWidth-5);
      const labelY=slot?slot.y:y;
      radar.strokeStyle='#122b31';radar.lineWidth=3;
      radar.strokeText(name,labelX,labelY);
      radar.fillText(name,labelX,labelY);
    }
    // VOR Stations overlay on airborne radar (placed after airports to prevent overlap)
    if(!f.ground&&typeof airwaysNav!=='undefined'){
      airwaysNav.ensureVORCoordinates(geoPoint);
      const baseVors=typeof airwaysNav.getVORStations==='function'?airwaysNav.getVORStations():(airwaysNav.taiwanVORStations||[]);
      const vors=airwaysNav.internationalVORStations?[...baseVors,...airwaysNav.internationalVORStations]:baseVors;
      radar.save();
      radar.font='bold 9px monospace';
      radar.textAlign='left';
      radar.textBaseline='middle';
      for(const vor of vors){
        if(!Number.isFinite(vor.x)||!Number.isFinite(vor.z)) continue;
        const [vx,vy]=project(vor);
        if(vx<10||vx>width-10||vy<10||vy>height-14) continue;
        radar.strokeStyle='#65dcff';radar.lineWidth=1.1;
        radar.fillStyle='rgba(10,32,48,0.8)';
        radar.beginPath();
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          const hx=vx+4.2*Math.cos(a),hy=vy+4.2*Math.sin(a);
          if(i===0) radar.moveTo(hx,hy);else radar.lineTo(hx,hy);
        }
        radar.closePath();radar.fill();radar.stroke();
        const vw=radar.measureText(vor.id).width+4;
        const vSlot=placeCanvasLabel(placedRadarBoxes,vx,vy,vw,12,width,height,3);
        if(vSlot){
          radar.fillStyle='#a8ecff';
          radar.fillText(vor.id,vSlot.x,vSlot.y);
        }
      }
      radar.restore();
    }
    // Real-World 3D Iconic Landmarks overlay on #radar (synchronized with 3D GPS landmarks)
    if(!f.ground&&typeof GlobalScenery!=='undefined'&&typeof GlobalScenery.getLandmarks==='function'&&typeof geoPoint==='function'){
      radar.save();
      radar.font='bold 10px system-ui';
      radar.textAlign='left';
      radar.textBaseline='middle';
      for(const lm of GlobalScenery.getLandmarks()){
        const pt=geoPoint(lm.lat,lm.lon);
        const [lx,ly]=project(pt);
        if(lx<10||lx>width-10||ly<10||ly>height-14) continue;
        radar.fillStyle='#fbbf24';
        radar.strokeStyle='#091926';
        radar.lineWidth=1.5;
        radar.beginPath();radar.arc(lx,ly,3.6,0,Math.PI*2);radar.fill();radar.stroke();
        const tag='★ '+lm.name;
        const lw=radar.measureText(tag).width+4;
        const slot=placeCanvasLabel(placedRadarBoxes,lx,ly,lw,13,width,height,3);
        if(slot){
          radar.strokeStyle='#091926';radar.lineWidth=2.8;
          radar.strokeText(tag,slot.x,slot.y);
          radar.fillStyle='#fde68a';
          radar.fillText(tag,slot.x,slot.y);
        }
      }
      radar.restore();
    }
    // Active Mission Sky Gates overlay on #radar
    if(typeof window!=='undefined'&&Array.isArray(window.__skyboundActiveMissionGates)&&window.__skyboundActiveMissionGates.length){
      radar.save();
      radar.font='bold 10px system-ui';
      radar.textAlign='left';
      radar.textBaseline='middle';
      const gates=window.__skyboundActiveMissionGates;
      const nextGate=gates.find(g=>!g.passed);
      if(nextGate){
        const [gx,gy]=project(nextGate);
        radar.strokeStyle='rgba(255, 209, 102, 0.72)';
        radar.lineWidth=1.6;
        radar.setLineDash([4,3]);
        radar.beginPath();radar.moveTo(ownX,ownY);radar.lineTo(gx,gy);radar.stroke();
        radar.setLineDash([]);
      }
      for(const gate of gates){
        const [gx,gy]=project(gate);
        if(gx<8||gx>width-8||gy<8||gy>height-12) continue;
        const isNext=gate===nextGate;
        radar.strokeStyle=gate.passed?'#34d399':isNext?'#ffd166':'#6ee7ff';
        radar.lineWidth=isNext?2.2:1.4;
        radar.beginPath();radar.arc(gx,gy,isNext?5.5:4,0,Math.PI*2);radar.stroke();
        if(!gate.passed){
          const gLabel=(isNext?'◎ ':'')+gate.name;
          const gw=radar.measureText(gLabel).width+4;
          const gSlot=placeCanvasLabel(placedRadarBoxes,gx,gy,gw,13,width,height,3);
          if(gSlot){
            radar.fillStyle=isNext?'#ffd166':'#bae6fd';
            radar.fillText(gLabel,gSlot.x,gSlot.y);
          }
        }
      }
      radar.restore();
    }
    // Ownship 45-second heading predictor vector
    if(!f.ground){
      const leadDist=Math.max(45,f.speed||60)*45;
      const [lx,ly]=project({x:f.x+Math.sin(f.heading)*leadDist,z:f.z-Math.cos(f.heading)*leadDist});
      radar.save();
      radar.strokeStyle='rgba(255,207,94,0.72)';
      radar.lineWidth=1.5;
      radar.setLineDash([4,3]);
      radar.beginPath();radar.moveTo(ownX,ownY);radar.lineTo(lx,ly);radar.stroke();
      radar.setLineDash([]);
      radar.fillStyle='#ffcf5e';
      radar.beginPath();radar.arc(lx,ly,2.3,0,Math.PI*2);radar.fill();
      radar.restore();
    }
    radar.save();radar.translate(ownX,ownY);radar.rotate(f.heading);
    radar.beginPath();radar.moveTo(0,-9);radar.lineTo(6,7);radar.lineTo(0,4);radar.lineTo(-6,7);radar.closePath();
    radar.fillStyle='#ffcf5e';radar.fill();radar.strokeStyle='#122b31';radar.lineWidth=1.5;radar.stroke();radar.restore();
    if(typeof multiplayer!=='undefined'&&multiplayer.isConnected()){
      for(const peer of multiplayer.getPeers()){
        if(!peer.state) continue;
        const [px,py]=project(peer.state);
        if(px<-15||px>width+15||py<-15||py>height+15) continue;
        const pDist=Math.hypot(peer.state.x-f.x,peer.state.z-f.z);
        const pAltDiff=Math.round((peer.state.y||0)-f.y);
        const pDistStr=pDist>=1000?(pDist/1000).toFixed(1)+'k':Math.round(pDist)+'m';
        const pAltStr=(pAltDiff>=0?'+':'')+pAltDiff+'m';
        radar.save();radar.translate(px,py);radar.rotate(peer.state.heading||0);
        radar.beginPath();radar.moveTo(0,-7);radar.lineTo(5,5);radar.lineTo(0,3);radar.lineTo(-5,5);radar.closePath();
        radar.fillStyle='#00e5ff';radar.fill();radar.strokeStyle='#0b1a24';radar.lineWidth=1.2;radar.stroke();radar.restore();
        radar.font='bold 10px system-ui';radar.fillStyle='#7affbe';
        radar.fillText(peer.callsign+' '+pDistStr+' '+pAltStr,clamp(px+7,4,width-95),clamp(py-3,12,height-28));
      }
    }
    radar.font='bold 11px system-ui';radar.textBaseline='middle';
    const zoomLabel=zoomRange==='auto'?'AUTO':(zoomRange/1000)+'km';
    radar.fillStyle='rgba(16,38,56,0.88)';radar.fillRect(6,5,48,19);
    radar.strokeStyle='rgba(101,220,255,0.45)';radar.lineWidth=1;radar.strokeRect(6,5,48,19);
    radar.fillStyle='#78effe';radar.fillText(zoomLabel,11,15);
    radar.font='bold 12px system-ui';
    radar.fillStyle='#102638';radar.fillRect(width-32,5,26,21);
    radar.fillStyle='#eef9ff';radar.fillText('北 ↑',width-31,16);
    const scaleDistance=([100,250,500,1000,2000,5000,10000,25000,50000,100000,250000,500000].find(n=>n*scale>=32)||1000000);
    radar.fillStyle='#102638';radar.fillRect(5,height-26,Math.max(53,scaleDistance*scale+12),20);
    radar.fillStyle='#eef9ff';
    radar.fillRect(10,height-12,scaleDistance*scale,2);
    radar.fillText(scaleDistance>=1000?(scaleDistance/1000)+' km':scaleDistance+' m',10,height-19);
    const bearing=(Math.atan2(target.x-f.x,f.z-target.z)/rad+360)%360;
    const direction=['北','東北','東','東南','南','西南','西','西北'][Math.round(bearing/45)%8];
    byId('nav').textContent='下一站 '+(target.name||'松山跑道')+'\n往'+direction+' '+Math.round(bearing)+'° · '+(f.ground?Math.round(distance)+' m':(distance/1000).toFixed(1)+' km');
    const geo=latLon(f.x,f.z);
    const activeRegion=typeof WorldAtlas!=='undefined'&&WorldAtlas.countryAt?WorldAtlas.countryAt(geo.lon,geo.lat):null;
    const latStr=Math.abs(geo.lat).toFixed(4)+'°'+(geo.lat>=0?'N':'S');
    const lonStr=Math.abs(geo.lon).toFixed(4)+'°'+(geo.lon>=0?'E':'W');
    byId('coords').textContent=(activeRegion?activeRegion.zh+' · ':'公海空域 · ')+latStr+' · '+lonStr;
    if(activeRegion){
      radar.font='600 10px system-ui';
      const cTag=activeRegion.zh;
      const cw=radar.measureText(cTag).width+10;
      radar.fillStyle='rgba(10,30,46,0.85)';radar.fillRect(58,5,cw,19);
      radar.strokeStyle='rgba(122,255,190,0.45)';radar.lineWidth=1;radar.strokeRect(58,5,cw,19);
      radar.fillStyle='#a7f3d0';radar.fillText(cTag,63,15);
    }
    radar.restore();
  }
  function drawWaypointChip(f){
    const airport=f.destination;
    waypointChip.hidden=!airport||f.ground||f.tactical||f.finished||Boolean(f.cabinView)||Boolean(replay);
    if(waypointChip.hidden) return;
    const distance=Math.hypot(airport.x-f.x,airport.z-f.z);
    if(distance<2600){waypointChip.hidden=true;return;}
    const bearing=(Math.atan2(airport.x-f.x,f.z-airport.z)/rad+360)%360;
    waypointChip.textContent='✈ '+airport.code+' '+airport.name+' · '+(distance/1000).toFixed(distance<10?1:0)+' km · '+
      String(Math.round(bearing)%360).padStart(3,'0')+'°';
  }
  function takeoffCoach(f,knots,mobile){
    if(f.start!=='runway'||!['free','circuit'].includes(f.lesson)||f.approach||f.landed) return '';
    if(!f.airborne){
      if(f.parkingBrake) return '起飛 1/4 · 鬆開停機煞車';
      if(knots<f.aircraft.rotation&&f.pitch>8*rad) return '起飛警告 · 速度未達抬輪門檻，先放低機鼻';
      if(knots>f.aircraft.rotation+45) return '起飛警告 · 滑跑速度過高，確認可安全起飛或收油煞停';
      if(f.power<.55&&knots<10) return '起飛 1/4 · '+(mobile?'將油門滑桿推到 100%':'按住 W 加油門');
      if(knots<f.aircraft.rotation) return '起飛 2/4 · 保持跑道中線 · '+knotsToKmh(knots)+' / '+knotsToKmh(f.aircraft.rotation)+' km/h IAS';
      const rotate=mobile?(settings.invert?'輕推搖桿向下':'輕推搖桿向上'):(settings.invert?'輕按 ↓':'輕按 ↑');
      return '起飛 3/4 · '+rotate+'，緩慢抬起機鼻';
    }
    if(f.y-f.departure.elevation<110&&f.phase!=='approach'){
      if(f.pitch>20*rad&&f.vy<5) return '起飛警告 · 仰角過高，放低機鼻以維持空速';
      return '起飛 4/4 · 保持正爬升'+(f.gear&&f.aircraft.retract?'，確認離地後收起落架':'');
    }
    return '';
  }
  const yoke=byId('mouseYoke'), yokeLine=byId('mouseYokeLine'), yokeDot=byId('mouseYokeDot');
  const mouseDeadzone=byId('mouseDeadzone');
  function drawMouseYoke(){
    const hidden=!pointer.active||!settings.mouse||paused||Boolean(replay);
    yoke.toggleAttribute('hidden',hidden);
    if(hidden) return;
    mouseDeadzone.setAttribute('r',String(92*settings.deadzone));
    const x=String(105+pointer.x*92),y=String(105-pointer.y*92);
    yokeLine.setAttribute('x2',x);yokeLine.setAttribute('y2',y);
    yokeDot.setAttribute('cx',x);yokeDot.setAttribute('cy',y);
  }
  const landingCard=byId('landingCard'), landingGrade=byId('landingGrade'), landingDetails=byId('landingDetails');
  let shownLanding=null, previousCalloutHeight=null, sinkWarning=false, activeFdrTab='alt';
  const calloutHeights=[500,200,100,50,30,10];
  const calloutNames=['Five hundred','Two hundred','One hundred','Fifty','Thirty','Ten'];
  byId('closeLanding').onclick=()=>{landingCard.hidden=true;};
  byId('retryLanding').onclick=()=>start(true,true);
  const exportFdrBtn=byId('exportFdrBtn');
  if(exportFdrBtn){
    exportFdrBtn.onclick=()=>{
      if(typeof flightRecorder!=='undefined') flightRecorder.downloadCSV(flight);
    };
  }
  const fdrTabBtns=document.querySelectorAll('.fdr-tab-btn');
  fdrTabBtns.forEach(btn=>{
    btn.onclick=()=>{
      fdrTabBtns.forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      activeFdrTab=btn.dataset.chart;
      const canvas=byId('fdrChartCanvas');
      if(canvas&&typeof flightRecorder!=='undefined'){
        flightRecorder.drawChart(canvas,activeFdrTab);
      }
    };
  });
  function drawLandingCard(f,speeds){
    const touchdown=f.touchdown;
    if(!f.approach||f.voyage||replay||!touchdown||shownLanding===touchdown||(!f.ended&&speeds.gs>40/knotsPerMps)) return;
    shownLanding=touchdown;
    if(typeof flightRecorder!=='undefined'){
      const res=flightRecorder.evaluateLanding(touchdown,f.ended);
      if(res){
        landingGrade.textContent=res.grade;
        landingGrade.style.color=res.color;
        landingDetails.textContent=res.desc;
        const vsEl=byId('fdrTouchVs'); if(vsEl) vsEl.textContent='-'+res.vsi+' ft/min';
        const crossEl=byId('fdrTouchCross'); if(crossEl) crossEl.textContent=res.cross+' m';
        const gEl=byId('fdrTouchG'); if(gEl) gEl.textContent=res.impactG+' G';
        const pitchEl=byId('fdrTouchPitch'); if(pitchEl) pitchEl.textContent=res.pitchDeg+'°';
        const canvas=byId('fdrChartCanvas');
        if(canvas) flightRecorder.drawChart(canvas,activeFdrTab);
      }
    } else {
      const descent=Math.round(-touchdown.verticalSpeed*196.85), offset=Math.abs(touchdown.cross);
      const impact=1+touchdown.verticalSpeed**2/(2*.45*9.80665);
      const grade=descent<180&&offset<5?'S 級 · ★★★':descent<240&&offset<5?'A 級 · ★★★':
        descent<460&&offset<14?'B 級 · ★★':'C 級 · ★';
      landingGrade.textContent=f.ended?'降落失敗':grade;
      landingDetails.textContent='接地 '+descent+' ft/min · 中線偏差 '+offset.toFixed(1)+' m · 接地推算 '+impact.toFixed(2)+' G';
    }
    landingCard.hidden=false;
  }
  function approachCallouts(f){
    if(!audioEnabled||paused||replay||f.ground||f.ended||f.tactical||f.phase!=='approach'){
      previousCalloutHeight=null;sinkWarning=false;
      return;
    }
    const airport=f.destination;
    if(!airport||f.y-airport.elevation>250||Math.hypot(f.x-airport.x,f.z-airport.z)>15000) return;
    const height=(f.y-terrainHeight(f.x,f.z)-f.aircraft.gearHeight)*3.28084;
    const unsafe=height>12&&height<350&&f.vy*196.85<-1200;
    if(unsafe&&!sinkWarning) flightAudio.callout(height<130?'Pull up':'Sink rate',true);
    else if(!unsafe&&f.vy<0&&previousCalloutHeight!==null){
      const index=calloutHeights.findIndex(value=>previousCalloutHeight>value&&height<=value);
      if(index>=0) flightAudio.callout(calloutNames[index]);
    }
    sinkWarning=unsafe;
    previousCalloutHeight=height;
  }
  function status(f,knots,target){
    if(f.aircraft.helicopter){
      if(f.ended)return '接地過重 · 重新練習';
      if(f.finished)return '直升機飛行已儲存';
      if(!f.battery)return '開電瓶，再啟動引擎';
      if(!f.engines.some(Boolean))return '啟動引擎 · 右側總距控制升降';
      if(f.rotorRPM<.9)return '旋翼加速中 · NR '+Math.round(f.rotorRPM*100)+'%';
      if(f.ground)return f.parkingBrake?'按 W 拉高總距超過 60% 自動離地（或 B 鬆煞車）':'按 W 推高總距至 60%+ 即可爬升（約 55% 懸停）';
      return f.hover?'懸停輔助 · 搖桿或總距輸入可接管':'搖桿控制前後左右 · 右側方向舵轉機頭 · 總距控制升降';
    }
    const mobile=touchControls.mode.value==='mobile';
    const retry=mobile?'':' · R 重飛';
    if(replay) return '貨運回放 · '+Math.floor(replay.time/60)+' 分鐘 · '+f.phase;
    if(paused) return touchControls.mode.value==='mobile'?'已暫停 · 點「繼續」':'已暫停 · P 繼續';
    if(f.tow) return f.tow.arrival?(f.mission==='cargo'?'拖往貨運機位':'拖往下客機位'):'拖往跑道';
    if(f.ground&&f.towMessage) return f.towMessage;
    if(f.approach&&!f.voyage&&f.touchdown&&(f.finished||f.ended)){
      const {cross,verticalSpeed}=f.touchdown;
      const impact=Math.round(-verticalSpeed*196.85);
      const score=f.ended?'降落失敗':impact<240&&Math.abs(cross)<5?'降落 ★★★':impact<460&&Math.abs(cross)<14?'降落 ★★':'降落 ★';
      return score+' · 接地 '+impact+' ft/min · 偏離中線 '+Math.round(Math.abs(cross))+' m'+retry;
    }
    if(f.approach&&f.lesson==='free'&&f.landed&&!f.hold?.nav){
      return '已接地 · 收油煞停，再拉上停機煞車查看成績';
    }
    if(!f.finished&&!f.ended&&!f.hold){
      const coach=takeoffCoach(f,knots,mobile);
      if(coach) return coach;
    }
    if(f.ground&&!f.landed&&f.start==='runway'&&f.parkingBrake&&f.taxiIndex>=f.taxi.length)
      return '已對正跑道 · '+(!f.battery?'請開電瓶':f.engines.every(Boolean)?'可鬆開停機煞車':'請啟動引擎');
    if(f.checkpointFailed&&!f.finished) return '任務存檔未更新 · 請檢查瀏覽器儲存空間或其他分頁';
    if(f.contract&&f.finished){
      const receipt=f.receipt;
      const payout=receipt?' · 收入 '+receipt.base+' − 燃油 '+receipt.fuel+' = '+receipt.net+' 金幣':'';
      return (f.ended?'落地失敗':f.contract.result)+payout+' · '+(f.recorded?'已儲存':'未能儲存')+
        (f.replaySaved?' · 回放已儲存':'')+retry;
    }
    if(f.voyage){
      if(f.finished) return (f.landed?'成田貨運任務完成':'落地失敗')+' · '+(f.replaySaved?'回放已儲存':'回放未儲存')+retry;
      if(f.noseDoor||f.sideDoor) return '貨門警告 · 關門前禁止滑行及啟動引擎';
      if(!byId('voyageGuided').checked&&!paused) return '貨運任務 · '+Math.round(f.fuel)+' kg 燃油';
    }
    if(f.climbLesson){
      if(f.finished){
        if(f.climbLesson.failed) return '巡航練習失敗'+retry;
        const {gs,mach}=flightSpeeds(f);
        return '巡航練習完成 · Mach '+mach.toFixed(3)+' · GS '+displayKmh(gs)+' km/h · '+
          (f.recorded?'已儲存紀錄':'未能儲存')+retry;
      }
      if(f.ground) return knots<f.aircraft.rotation?'桃園 05L · 增加油門，達到 '+knotsToKmh(f.aircraft.rotation)+' km/h IAS 再抬頭':'抬頭離地 · 正爬升後收起落架';
      if(f.stall) return '失速 · 放低機鼻';
      if(f.hold?.climb||f.climbLesson.stable>0) return '自動油門 · 目標 35,000 ft · Mach '+cruiseMachTarget(f).toFixed(2)+' · 穩定 '+Math.floor(f.climbLesson.stable)+'/60 秒 · 剩油 '+Math.round(f.fuel)+' kg';
      if(f.gear||f.flaps||f.spoilers) return '保持正爬升 · 收起落架、襟翼及擾流板';
      return climbReady(f)?'接通「爬升／巡航 35,000 ft」':'保持正爬升 · 離地約 500 呎且至少 304 km/h IAS 後接通爬升';
    }
    if(f.finished&&f.service) return '載客航班已結算 · 請查看地勤面板';
    if(f.finished) return (f.ended?(f.crashedBuilding?'撞擊建築物爆炸墜毀':'落地失敗'):f.mission?'任務完成'+(f.rewardPaid?' · 獎金 $'+f.reward.toLocaleString():''):'已落地並停妥')+' · '+(f.recorded?'已儲存紀錄':'未能儲存')+retry;
    if(f.ended) return (f.crashedBuilding?'撞擊建築物爆炸墜毀':'落地失敗')+retry;
    if(f.hold?.nav){
      const phase={route:'沿航線飛行',descent:'自動下降至進場定位點',final:'對正跑道並自動降落',rollout:'接地後自動煞停'}[f.hold.stage]||'準備接入航線';
      return '自動導航 · '+phase+' · 油門 '+Math.round(f.power*100)+'%';
    }
    if(f.navMessage&&!f.ground) return f.navMessage;
    const machLimit=fastCruiseActive(f)?cruiseMachTarget(f)+.07:f.aircraft.maxMach;
    if(machLimit&&flightSpeeds(f).mach>machLimit) return '超速 · 請降低油門';
    if(f.range&&!f.range.hit&&!f.ground){
      const d=Math.hypot(f.range.x-f.x,f.range.z-f.z);
      return (f.range.message||'對準橘色地面靶，距離 250–2600 m '+(mobile?'點「訓練射擊」':'按 M'))+' · '+Math.round(d)+' m · '+f.range.rounds+' 發';
    }
    if(f.airBrake) return '空中減速板已展開';
    if(f.cruiseTrial) return (f.fastCruise?'高速試飛 · 目標 IAS '+aircraftFastKmh(f.aircraft)+' km/h':'寫實巡航')+' · '+Math.floor(f.elapsed/60)+' 分 '+Math.floor(f.elapsed%60)+' 秒';
    if(!f.regional){
      if(f.landed) return '已接地 · 收油並煞車'+retry;
      if(f.ground) return knots>=51?(mobile?(settings.invert?'向下拉搖桿抬頭':'向上推搖桿抬頭'):(settings.invert?'按 ↓ 抬頭':'按 ↑ 抬頭')):(mobile?'調高油門':'按住 W')+' 加速至約 94 km/h';
      return f.stall?'失速 · 放低機鼻':'松山起落航線 · 依地圖飛行';
    }
    if(f.service){
      const service=f.service;
      if(f.awaitingService) return service.delivered===f.passengers?'下機完成 · 關艙門並收回空橋':'關閉引擎 · 接空橋、開艙門讓旅客下機';
      if(f.landed){const gate=arrivalParkingTarget(f);const metres=gate?Math.round(Math.hypot(f.x-gate.x,f.z-gate.z)):0;return '指定停機位 A1 · '+metres+' m · 地圖黃點'+(arrivalTowReady(f)?' · 可請拖車到機位':' · 煞停後可請拖車');}
      if(!service.pushed) return service.pushing?'地勤推離中':service.boarded===f.passengers&&f.fuel>=service.targetFuel?
        '關艙門、收空橋，再按「拖車牽引至跑道」':'停妥後接空橋並開艙門，同時加油';
    }
    if(arrivalTowReady(f)&&f.mission==='cargo') return '已停穩 · 選擇前往貨運機位的方式';
    if(f.awaitingService) return f.mission==='cargo'?'關閉引擎 · 開貨門卸貨，卸完關門':'關閉引擎 · 連接空橋';
    if(f.phase==='cold'){
      if(!f.battery) return '冷艙 · 請開電瓶';
      if(f.mission==='cargo'&&!f.pallets.some(Boolean)) return '開貨門，裝載貨盤後關門';
      return '電瓶已供電 · 請啟動引擎';
    }
    if(f.phase==='taxi'||f.phase==='arrival'){
      if(f.parkingBrake) return '停機煞車已拉上 · '+(mobile?'點「停機煞車」鬆開':'B 鬆開');
      return target.name+' · '+(mobile?'停妥後點「停機煞車」':'停妥按 B');
    }
    if(f.ground) return knots>=f.aircraft.rotation?(mobile?(settings.invert?'向下拉搖桿抬頭':'向上推搖桿抬頭'):(settings.invert?'按 ↓ 抬頭':'按 ↑ 抬頭')):
      '對正跑道 · '+(mobile?'調高油門，加速至 ':'加速至 ')+knotsToKmh(f.aircraft.rotation)+' km/h';
    if(f.stall) return '失速 · 放低機鼻';
    return f.phase==='approach'?'最後進場 · 目標 '+knotsToKmh(f.aircraft.approach)+' km/h':target.name+' · 依導航轉向';
  }
  const flightNext=byId('flightNext');
  const touchQuick=byId('touchQuick');
  const touchBrake=touchQuick.querySelector('[data-hold="brake"]');
  const touchFlaps=touchQuick.querySelector('[data-action="KeyF"]');
  const touchGear=touchQuick.querySelector('[data-action="KeyG"]');
  const touchParking=touchQuick.querySelector('[data-action="KeyB"]');
  let nextFlightAction;
  flightNext.onclick=()=>{
    const run=nextFlightAction;
    nextFlightAction=undefined;
    run?.();
  };
  function drawFlightNext(f){
    let label='',run;
    if(paused){label='繼續';run=()=>action('KeyP');}
    else if(!replay&&(f.finished||f.ended)&&!f.tactical){
      label=f.service?'返回飛行計畫':'重飛';
      run=f.service?menu:()=>action('KeyR');
    }
    else if(!replay&&!f.finished&&!f.ended&&!f.tow&&byId('gateGuide').hidden&&!(typeof window!=='undefined'&&window.SkyboundTutorial?.getState?.()?.active)){
      if(f.aircraft.helicopter){
        if(!f.battery){label='開電瓶';run=()=>setBattery(f,true);}
        else if(!f.engines.some(Boolean)){label='啟動引擎';run=()=>startEngine(f,0);}
        else if(f.ground&&f.parkingBrake){label='鬆開停機煞車';run=()=>action('KeyB');}
        else if(!f.ground){label=f.hover?'接回手動':'懸停輔助';run=()=>toggleHelicopterHover(f);}
      }
      else if(f.hold?.nav){label='接回手動';run=()=>toggleNavigation(f);}
      else if(f.climbLesson&&!f.hold?.climb&&climbReady(f)){
        label='自動爬升';
        run=()=>{f.hold={heading:f.heading,altitude:35000*.3048,mach:cruiseMachTarget(f),climb:true};};
      }
      else if(!f.ground&&!f.tactical&&!f.climbLesson&&!f.cruiseTrial){
        label='自動導航與降落';run=()=>toggleNavigation(f);
        if(!f.battery) label='';
      }else if(f.ground&&!f.awaitingService&&!f.landed&&!f.battery){
        label='開電瓶';run=()=>setBattery(f,true);
      }else if(f.ground&&f.mission==='cargo'&&(f.awaitingService||f.phase==='cold')){
        ({label,run}=cargoNextAction(f));
      }else if(f.ground&&!f.awaitingService&&!(f.landed&&f.service)){
        if(!f.engines.every(Boolean)){
          const engine=f.engines.findIndex(running=>!running);
          label='啟動引擎 '+(engine+1);run=()=>startEngine(f,engine);
        }else if(f.start==='cold'&&runwayTowReady(f)){label='跳至跑道';run=()=>callRunwayTow(f,true);}
        else if(f.parkingBrake){label='鬆開停機煞車';run=()=>action('KeyB');}
      }
    }
    nextFlightAction=run;
    flightNext.classList.toggle('flight-assist-duplicate',label==='自動導航與降落'||label==='接回手動');
    const highlightColdLock=Boolean(f.ground&&!f.tow&&!f.finished&&!f.ended&&!f.awaitingService&&!f.landed&&f.power>0.12&&(!f.battery||!f.engines?.every(Boolean)||f.parkingBrake||f.noseDoor||f.sideDoor)&&!(f.quickPreset==='carrierCatapult'&&typeof carrierOps!=='undefined'&&carrierOps.isOnDeck?.(f.x,f.z)));
    flightNext.classList.toggle('ow20-action-highlight',highlightColdLock);
    if(highlightColdLock){
      flightNext.style.boxShadow='0 0 0 2px #f8c751, 0 0 18px rgba(248,199,81,0.55)';
      flightNext.style.outline='2px solid #ffd976';
    }else{
      flightNext.style.boxShadow='';
      flightNext.style.outline='';
    }
    flightNext.hidden=!label;
    if(flightNext.textContent!==label) flightNext.textContent=label;
    touchQuick.hidden=Boolean(f.tow)||!byId('gateGuide').hidden||f.finished;
    const brakeLabel=f.ground?'煞車':'空中煞車';
    if(touchBrake.textContent!==brakeLabel) touchBrake.textContent=brakeLabel;
    touchBrake.setAttribute('aria-pressed',String(Boolean(f.airBrake)));
    touchGear.hidden=!f.aircraft.retract;
    touchFlaps.hidden=Boolean(f.aircraft.helicopter);
    touchGlide.hidden=Boolean(f.aircraft.helicopter);
    touchAssist.textContent=f.aircraft.helicopter?(f.hover?'手動':'懸停'):'輔助';
    touchThrottle.setAttribute('aria-label',f.aircraft.helicopter?'總距（控制升降）':'油門');
    touchGear.disabled=f.ground||!f.battery||Boolean(replay);
    touchParking.hidden=!f.ground;
    touchParking.setAttribute('aria-pressed',String(f.parkingBrake));
    const flapLabel='襟翼 '+f.flaps;
    if(touchFlaps.textContent!==flapLabel) touchFlaps.textContent=flapLabel;
    const gearLabel=f.gear?'收起落架':'放起落架';
    touchGear.setAttribute('aria-label',gearLabel);
    touchGear.setAttribute('aria-pressed',String(f.gear));
    touchAssist.disabled=f.ground||!f.battery||Boolean(f.tactical)||Boolean(replay)||(f.cruiseTrial&&!f.iasTrial)||Boolean(f.climbLesson);
    touchAssist.setAttribute('aria-pressed',String(Boolean(f.hold?.nav||f.iasTrial&&f.hold)));
    glideButton.disabled=f.ground||Boolean(f.tactical)||Boolean(replay)||!f.destination;
    helpGlide.disabled=glideButton.disabled;
  }
  function cargoNextAction(f){
    const hasCargo=f.pallets.some(Boolean);
    const door=f.aircraft.sideCargo?'sideDoor':'noseDoor';
    const doorOpen=f.noseDoor||f.sideDoor;
    const standardCargo=f.aircraft.antonov?[24000,30000,20000]:[9000,12000,8000];
    const setDoor=open=>{
      if(!groundServiceAllowed(f)) return;
      if(open) f[door]=true;
      else f.noseDoor=f.sideDoor=false;
      saveCurrentMission(f);
    };
    const load=masses=>{
      if(!setCargoManifest(f,masses)) return;
      for(const field of special.querySelectorAll('[data-pallet]')) field.value=f.pallets[Number(field.dataset.pallet)];
      if(f.voyage) captureVoyage(f,voyageFrames,true);
      saveCurrentMission(f);
    };
    if(!f.parkingBrake) return {label:'拉上停機煞車',run:()=>action('KeyB')};
    if(f.awaitingService){
      if(f.engines.some(Boolean)) return {label:'關閉引擎',run:()=>{f.power=0;f.engines.fill(false);saveCurrentMission(f);}};
      if(hasCargo&&!doorOpen) return {label:'開啟貨門卸貨',run:()=>setDoor(true)};
      if(hasCargo) return {label:'卸下所有貨盤',run:()=>load([0,0,0])};
      if(doorOpen) return {label:'關閉貨門並結算',run:()=>setDoor(false)};
    }else if(!hasCargo||doorOpen){
      if(f.engines.some(Boolean)) return {label:'關閉引擎以裝貨',run:()=>{f.power=0;f.engines.fill(false);saveCurrentMission(f);}};
      if(!doorOpen) return {label:'開啟貨門裝載',run:()=>setDoor(true)};
      if(!hasCargo) return {label:'裝載標準貨盤',run:()=>load(standardCargo)};
      if(cargoBalance(f).problems.length) return {label:'恢復標準貨盤',run:()=>load(standardCargo)};
      return {label:'關閉貨門',run:()=>setDoor(false)};
    }else if(runwayTowReady(f)) return {label:'跳至跑道',run:()=>callRunwayTow(f,true)};
    else if(!f.engines.some(Boolean)) return {label:'開啟貨門檢查配載',run:()=>setDoor(true)};
    return {label:'',run:null};
  }
  function completeLesson(f){
    const done=f.lesson==='cold'?f.engines?.every(Boolean):
      f.lesson==='taxi'?f.phase==='takeoff':
      f.lesson==='circuit'||f.lesson==='crosswind'?f.landed&&Math.hypot(f.vx,f.vz)<1:
      f.lesson==='route'?f.finished&&f.landed:false;
    if(!done||f.lessonSaved) return;
    f.lessonSaved=true;
    try{localStorage.setItem('skybound.lesson.'+f.lesson,'完成');}catch{}
  }
  const rangeMarker=new THREE.Mesh(new THREE.OctahedronGeometry(26),new THREE.MeshBasicMaterial({color:0xff7928}));
  rangeMarker.visible=false;
  scene.add(rangeMarker);
  const activeJetway=makeJetway(),bridgeMesh=activeJetway.root;
  scene.add(bridgeMesh);
  bridgeMesh.visible=false;
  // Two local ground decals avoid a second full scenery render for shadows.
  function groundShadow(paint){
    const image=document.createElement('canvas');
    image.width=image.height=128;
    const ink=image.getContext('2d');
    ink.fillStyle='#16202c';
    ink.filter='blur(3px)';
    paint(ink);
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
      map:new THREE.CanvasTexture(image),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
    }));
    mesh.visible=false;
    scene.add(mesh);
    return mesh;
  }
  const aircraftShadow=groundShadow(ink=>{
    ink.beginPath();ink.ellipse(64,64,7,56,0,0,Math.PI*2);ink.fill();
    ink.beginPath();
    for(const [x,y] of [[64,48],[120,79],[119,86],[64,70],[9,86],[8,79]]) ink.lineTo(x,y);
    ink.fill();
    ink.fillRect(43,101,42,7);
  });
  const jetwayShadow=groundShadow(ink=>ink.fillRect(28,6,72,116));
  function placeGroundShadow(mesh,x,z,y,heading,width,length,height){
    const light=sunDirection;
    const projection=height/Math.max(230,light.y);
    mesh.position.set(x-light.x*projection,y+.16,z-light.z*projection);
    mesh.rotation.set(-Math.PI/2,0,-heading);
    mesh.scale.set(width,length,1);
    mesh.material.opacity=(.25+.28*clamp(sunlight.intensity/2.3,0,1))*activeDay;
    mesh.visible=mesh.material.opacity>.02;
  }
  const bridgeQueue=new THREE.Group();
  const skin=new THREE.MeshStandardMaterial({color:0xc99c78});
  const queuePeople=Array.from({length:9},(_,i)=>{
    const person=new THREE.Group();
    box(person,skin,.18,.22,.17,0,.78,0);
    box(person,material([0x547694,0x9b6557,0x69795c][i%3]),.32,.44,.20,0,.45,0);
    box(person,material(0x263540),.12,.42,.14,-.083,.04,0);
    box(person,material(0x263540),.12,.42,.14,.083,.04,0);
    bridgeQueue.add(person);
    return person;
  });
  scene.add(bridgeQueue);
  function makeFuelTanker(){
    const vehicle=new THREE.Group(),paint=material('#f1eeea'),wheel=material('#252932');
    const length=6.2;
    box(vehicle,paint,2.3,.58,length,0,.58,0);
    box(vehicle,paint,2.05,1.68,1.6,0,1.55,-length*.31);
    box(vehicle,material('#405d76'),1.72,.35,.08,0,2,-length*.44);
    for(const side of [-1,1]) for(const end of [-1,1]){
      const tire=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.24,12),wheel);
      tire.rotation.z=Math.PI/2;
      tire.position.set(side*1.11,.34,end*length*.30);
      vehicle.add(tire);
    }
    const tank=new THREE.Mesh(new THREE.CylinderGeometry(.84,.84,3.7,16),material('#ccd8df'));
    tank.rotation.x=Math.PI/2;tank.position.set(0,1.35,.96);vehicle.add(tank);
    vehicle.visible=false;scene.add(vehicle);
    return vehicle;
  }
  const tug=new THREE.Group(),towbar=new THREE.Group(),tugWheels=[];
  tug.name='Airport tug';
  towbar.name='Aircraft towbar';
  const tugPaint=material('#ffbd30'),tugTrim=material('#293039'),tugHub=material('#b3c0ca');
  const tugGlass=new THREE.MeshStandardMaterial({color:0x354f60,roughness:.22,metalness:.22});
  const tugLight=new THREE.MeshBasicMaterial({color:0xfff3d5});
  const tugTailLight=new THREE.MeshBasicMaterial({color:0xdb3127});
  const tugBeacon=new THREE.MeshBasicMaterial({color:0xffaf37});
  const towbarLength=5.5,tugWheelRadius=.43,tugHitchZ=2.52,tugHitchHeight=.48;
  box(tug,tugTrim,2.9,.23,4.9,0,.47,0);
  box(tug,tugPaint,2.75,.61,4.55,0,.80,0);
  box(tug,tugTrim,2.91,.31,.23,0,.65,-2.41);
  box(tug,tugTrim,2.91,.31,.23,0,.65,2.41);
  box(tug,tugPaint,2.58,.25,1.66,0,1.22,.68);
  box(tug,tugTrim,1.3,.035,.77,0,1.36,.68);
  for(let i=0;i<5;i++) box(tug,tugHub,1.18,.012,.035,0,1.382,.40+i*.14);
  box(tug,tugPaint,1.53,1.12,1.59,-.46,1.55,-1.13);
  box(tug,tugPaint,1.67,.12,1.68,-.46,2.16,-1.13);
  box(tug,tugGlass,1.29,.53,.035,-.46,1.75,-1.94);
  box(tug,tugGlass,1.29,.53,.035,-.46,1.75,-.32);
  box(tug,tugTrim,.26,.13,.26,.09,2.26,-1.49);
  box(tug,tugBeacon,.18,.13,.18,.09,2.38,-1.49);
  for(const side of [-1,1]){
    box(tug,tugGlass,.04,.53,1.21,-.46+side*.776,1.75,-1.13);
    box(tug,tugTrim,.09,.10,.29,-.46+side*.80,1.38,-1.22);
    box(tug,tugTrim,.31,.10,.67,-.46+side*.88,.53,-1.11);
    box(tug,tugLight,.29,.15,.042,side*1.10,.81,-2.54);
    box(tug,tugTailLight,.23,.14,.042,side*1.12,.82,2.54);
    for(let i=0;i<3;i++){
      box(tug,tugPaint,.20,.16,.015,side*(.68-i*.25),.64,-2.535).rotation.z=side*.56;
      box(tug,tugPaint,.20,.16,.015,side*(.68-i*.25),.64,2.535).rotation.z=-side*.56;
    }
    for(const axle of [-1.53,1.52]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(tugWheelRadius,tugWheelRadius,.37,16),tugTrim);
      wheel.position.set(side*1.29,tugWheelRadius,axle);
      wheel.rotation.z=Math.PI/2;
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.055,12),tugHub);
      hub.position.y=-side*.19;
      wheel.add(hub);
      box(wheel,tugTrim,.12,.014,.062,.10,-side*.22,.03);
      tug.add(wheel);
      tugWheels.push(wheel);
    }
  }
  box(tug,tugHub,.28,.20,.21,0,tugHitchHeight,tugHitchZ);
  box(towbar,tugPaint,.18,1,.18,0,.5,0);
  const towEye=new THREE.Mesh(new THREE.TorusGeometry(.15,.035,8,14),tugHub);
  towEye.rotation.x=Math.PI/2;
  towbar.add(towEye);
  const tugShadow=groundShadow(ink=>ink.fillRect(16,6,96,116));
  const tugHitch=new THREE.Vector3(),noseHitch=new THREE.Vector3(),towSpan=new THREE.Vector3();
  const towbarAxis=new THREE.Vector3(0,1,0);
  scene.add(tug,towbar);
  const tanker=makeFuelTanker();
  const cargoLoader=new THREE.Group();
  const loaderPaint=material('#ebad35'), loaderMetal=material('#667480');
  box(cargoLoader,loaderPaint,4.2,.65,6,0,0,0);
  box(cargoLoader,loaderMetal,3.5,.38,6.5,0,4.3,0);
  for(const side of [-1,1]){
    box(cargoLoader,loaderPaint,.24,4,.24,side*1.60,2,1.8);
    box(cargoLoader,loaderPaint,.24,4,.24,side*1.60,2,-1.8);
  }
  const serviceLamp=new THREE.PointLight(0xffecce,0,95,1.2);
  scene.add(cargoLoader,serviceLamp);
  const taxiLamp=new THREE.SpotLight(0xffebc9,0,240,.40,.62,1.35);
  scene.add(taxiLamp,taxiLamp.target);
  function drawInstruments(f,profile,speeds,knots,live){
    const fuelLabel=Number.isFinite(f.fuel)?Math.round(f.fuel).toLocaleString()+' kg':'—';
    const occupants=f.service?f.service.boarded:f.passengers??0;
    const loadStatus=byId('flightLoad');
    const loadText='燃油 '+fuelLabel+' · 旅客 '+occupants+(f.service?'/'+f.passengers:'')+' 人';
    if(loadStatus.textContent!==loadText) loadStatus.textContent=loadText;
    const values=[displayKmh(speeds.ias),Math.round(f.y),Math.round(f.vs*196.85),String(Math.round(((f.heading/rad)%360+360)%360)%360).padStart(3,'0')+'°',Math.round(f.power*100)+'%',f.flaps+' / '+Math.round(f.trim/rad)+'°',displayKmh(speeds.gs),displayKmh(speeds.tas),speeds.mach.toFixed(2)];
    values.forEach((value,i)=>{
      const text=live?String(value):'—';
      if(statValues[i].textContent!==text) statValues[i].textContent=text;
    });
    byId('attitudeReadout').textContent=live?
      '俯仰 '+Math.round(f.pitch/rad)+'° · 坡度 '+Math.round(f.bank/rad)+'°':'';
    if(f.regional){
      for(const b of switches.children) b.update();
      const hold=f.hold;
      const autoStatus=hold?.nav&&['descent','final','rollout'].includes(hold.stage)?'自動導航接通 · 進場控速':
        hold?.climb&&!hold.levelOff?'自動爬升至 35,000 ft · 全油門':
        hold?.climb?'自動油門／巡航保持 · 全油門':
        hold?.nav?'自動導航接通 · 全油門':hold?'航向／高度保持 · 全油門':'';
      byId('instrumentType').textContent=live?
        f.aircraft.type+' · '+f.engines.map((running,i)=>'ENG '+(i+1)+' '+(running?Math.round(f.power*100)+'%':'OFF')).join(' / ')+
        (f.aircraft.reverse?' · 扭矩 '+(f.engines[0]?Math.round(f.power*100):0)+'%':'')+
        (autoStatus?' · '+autoStatus:''):'航電未供電';
      if(profile.role&&live){
        const guide=approachGuidance(f);
        byId('instrumentType').textContent+=' · VAPP '+knotsToKmh(profile.approach)+' km/h'+(f.boost&&f.power>.89?' · 加力':'');
        if(guide.valid) byId('instrumentType').textContent+=' · 下滑偏差 '+Math.round(guide.height)+' m · 航向道 '+Math.round(guide.cross)+' m';
      }
      if(profile.role==='cargo'){
        const balance=cargoBalance(f);
        byId('cargoBalance').textContent='貨重 '+balance.mass.toLocaleString()+' kg · CG '+balance.shift.toFixed(2)+' m'+(f.voyage?' · 燃油 '+Math.round(f.fuel).toLocaleString()+' kg':'')+
          (balance.problems.length?' · 超限：'+balance.problems.join('、'):'');
      }
      byId('cockpit').style.filter=activeDay<.15&&!f.lights?'brightness(.40)':'none';
    }
    if(f.contract&&Number.isFinite(f.fuel)){
      byId('instrumentType').textContent+=' · 燃油 '+Math.round(f.fuel)+' kg'+(f.passengers?' · '+f.passengers+' 名旅客':'');
    }
    if(f.mission==='passenger') byId('instrumentType').textContent='旅客 '+f.passengers+' 人 · 燃油 '+Math.round(f.fuel).toLocaleString()+' kg · 餘額 $'+readMoney().toLocaleString();
    updateAutopilotMcp(f,speeds);
  }
  let apMcpLastUpdate=0;
  function setupAutopilotMcp(){
    const hudEl=byId('hud');
    if(!hudEl||byId('autopilotMcp')) return;
    const wrap=document.createElement('div');
    wrap.id='autopilotMcp';
    wrap.className='ap-mcp-wrap';
    wrap.innerHTML=`
      <button type="button" id="apFmaStrip" class="ap-fma-strip" aria-expanded="false" title="點擊展開／收合自動駕駛 MCP 面板">
        <span class="ap-fma-badge" id="apFmaAp">AP OFF</span>
        <span class="ap-fma-cell" id="apFmaLat">MANUAL</span>
        <span class="ap-fma-cell" id="apFmaVert">MANUAL</span>
        <span class="ap-fma-cell" id="apFmaThr">MAN THR</span>
        <span class="ap-fma-caret">▾</span>
      </button>
      <div id="apMcpDrawer" class="ap-mcp-drawer" hidden>
        <div class="ap-mcp-modes">
          <button type="button" data-ap-mode="nav">🧭 LNAV/自動降落</button>
          <button type="button" data-ap-mode="hdg">🎯 HDG/ALT</button>
          <button type="button" data-ap-mode="apr">📡 APR ILS</button>
          <button type="button" data-ap-mode="toga">🚀 TO/GA</button>
          <button type="button" data-ap-mode="off" class="ap-btn-off">✕ 斷開</button>
        </div>
        <div class="ap-mcp-knobs">
          <div class="ap-knob-row"><span>ALT</span><button type="button" data-ap-alt="-500">-500</button><b id="apValAlt">--- m</b><button type="button" data-ap-alt="500">+500</button><button type="button" data-ap-alt="sync">同步</button></div>
          <div class="ap-knob-row"><span>HDG</span><button type="button" data-ap-hdg="-15">-15°</button><b id="apValHdg">---°</b><button type="button" data-ap-hdg="15">+15°</button><button type="button" data-ap-hdg="sync">同步</button></div>
          <div class="ap-knob-row"><span>SPD</span><button type="button" data-ap-spd="-20">-20</button><b id="apValSpd">AUTO</b><button type="button" data-ap-spd="20">+20</button><button type="button" data-ap-spd="auto">自動</button></div>
        </div>
      </div>
    `;
    hudEl.appendChild(wrap);
    const strip=byId('apFmaStrip'), drawer=byId('apMcpDrawer');
    strip?.addEventListener('click',()=>{
      const open=!drawer.hidden;
      drawer.hidden=open;
      strip.setAttribute('aria-expanded',String(!open));
    });
    const deck=byId('desktopControlDeck');
    if(deck&&!byId('deckApMcpBtn')){
      const btn=document.createElement('button');
      btn.type='button';btn.id='deckApMcpBtn';btn.textContent='✈ AP 面板';
      btn.addEventListener('click',()=>strip?.click());
      deck.insertBefore(btn,deck.querySelector('.deck-sep'));
    }
    const triggerEasyAutoLand=()=>{
      if(!flight||flight.finished) return;
      if(flight.ground){ showPill('✈ 已在地面上，起飛後可隨時按「自動降落」返場！'); return; }
      if(!flight.battery){ flight.battery=true; flight.engines.fill(true); }
      if(flight.aircraft?.helicopter){ toggleHelicopterHover(flight); return; }
      // Pick destination if within 65km, otherwise nearest suitable runway!
      let targetAp=flight.destination;
      if(!targetAp||Math.hypot(flight.x-targetAp.x,flight.z-targetAp.z)>65000){
        let best=null, bestD=Infinity;
        for(const ap of airports){
          if(ap.shortField&&!flight.aircraft.shortField) continue;
          const d=Math.hypot(flight.x-ap.x,flight.z-ap.z);
          if(d<bestD){ bestD=d; best=ap; }
        }
        if(best) targetAp=best;
      }
      if(targetAp){
        flight.destination=targetAp;
        flight.route=regionalRoute(flight.departure||targetAp,targetAp);
        flight.waypoint=Math.max(0,flight.route.length-2);
      }
      flight.easyLanding=true;
      flight.navMessage='';
      flight.hold={nav:true,forceApproach:true,altitude:Math.round(flight.y)};
      showPill('🛬 一鍵自動降落已接通 → 鎖定 '+(targetAp?.name||targetAp?.code||'最近跑道')+' 自動對準與柔和落地！');
      apMcpLastUpdate=0;
    };
    if(deck&&!byId('deckAutoLandBtn')){
      const landBtn=document.createElement('button');
      landBtn.type='button';landBtn.id='deckAutoLandBtn';landBtn.className='deck-autoland-btn';
      landBtn.textContent='🛬 自動降落';
      landBtn.addEventListener('click',()=>{ triggerEasyAutoLand(); landBtn.blur(); });
      deck.insertBefore(landBtn,deck.querySelector('.deck-sep'));
      const softBtn=document.createElement('button');
      softBtn.type='button';softBtn.id='deckEasyLandBtn';softBtn.setAttribute('aria-pressed','true');
      softBtn.textContent='🛡 柔和降落';
      softBtn.title='開啟／關閉低空拉平緩衝與寬容接地輔助';
      softBtn.addEventListener('click',()=>{
        if(!flight) return;
        flight.easyLanding=!flight.easyLanding;
        softBtn.setAttribute('aria-pressed',String(flight.easyLanding));
        showPill(flight.easyLanding?'🛡 柔和降落輔助已開啟（低空自動拉平緩衝＋強化煞車）':'⚠ 柔和降落輔助已關閉（擬真硬核接地模式）');
        softBtn.blur();
      });
      deck.insertBefore(softBtn,deck.querySelector('.deck-sep'));
    }
    const mobileQuick=byId('touchQuick');
    if(mobileQuick&&!byId('touchAutoLandBtn')){
      const mLand=document.createElement('button');
      mLand.type='button';mLand.id='touchAutoLandBtn';mLand.textContent='🛬 自動降落';
      mLand.addEventListener('click',triggerEasyAutoLand);
      mobileQuick.insertBefore(mLand,mobileQuick.firstChild);
    }
    // Floating Real-Time Approach Guidance Coach Ribbon
    let coachEl=byId('approachCoach');
    if(!coachEl){
      coachEl=document.createElement('div');
      coachEl.id='approachCoach';
      coachEl.className='approach-coach-ribbon';
      coachEl.hidden=true;
      hud.appendChild(coachEl);
    }
    const ensureEditableHold=()=>{
      if(!flight||flight.ground||!flight.battery||flight.finished||flight.aircraft?.helicopter) return null;
      if(!flight.hold) flight.hold={mode:'hdg',heading:flight.heading,altitude:Math.round(flight.y)};
      return flight.hold;
    };
    wrap.addEventListener('click',e=>{
      const mBtn=e.target.closest('[data-ap-mode]');
      if(mBtn&&flight){
        const m=mBtn.dataset.apMode;
        if(m==='off'){stopNavigation(flight);showPill('✈ 自動駕駛已斷開 (AP OFF)');}
        else if(flight.ground||!flight.battery||flight.finished){showPill('⚠ 需於空中且航電供電時啟用自動駕駛');}
        else if(flight.aircraft?.helicopter){toggleHelicopterHover(flight);}
        else if(m==='nav'){
          flight.navMessage='';
          flight.hold={nav:true,altitude:Math.max(Math.round(flight.y),flight.destination?.elevation?flight.destination.elevation+600:1200)};
          showPill('🧭 自動駕駛：LNAV / VNAV 自動導航與降落接通');
        }else if(m==='apr'){
          flight.navMessage='';
          flight.hold={nav:true,forceApproach:true,altitude:Math.round(flight.y)};
          showPill('📡 自動駕駛：ILS 盲降進場模式 (APR) 已待命');
        }else if(m==='hdg'){
          flight.navMessage='';
          flight.hold={mode:'hdg',heading:flight.heading,altitude:Math.round(flight.y)};
          showPill('🎯 自動駕駛：航向／高度保持 (HDG / ALT HOLD)');
        }else if(m==='toga'){
          flight.navMessage='';
          const safeAlt=Math.max(Math.round(flight.y)+450,(flight.destination?.elevation||0)+900);
          flight.hold={mode:'toga',heading:flight.destination?.heading??flight.heading,altitude:safeAlt};
          showPill('🚀 TO/GA 重飛模式：全油門爬升至 '+safeAlt+' m');
        }
        apMcpLastUpdate=0;
        return;
      }
      const altBtn=e.target.closest('[data-ap-alt]');
      if(altBtn){
        const h=ensureEditableHold();if(!h) return;
        const v=altBtn.dataset.apAlt;
        h.altitude=v==='sync'?Math.round(flight.y):clamp((h.altitude??Math.round(flight.y))+Number(v),300,15000);
        apMcpLastUpdate=0;return;
      }
      const hdgBtn=e.target.closest('[data-ap-hdg]');
      if(hdgBtn){
        const h=ensureEditableHold();if(!h) return;
        if(h.nav){delete h.nav;delete h.stage;h.mode='hdg';h.heading=flight.heading;}
        const v=hdgBtn.dataset.apHdg;
        h.heading=v==='sync'?flight.heading:wrapAngle((h.heading??flight.heading)+Number(v)*rad);
        apMcpLastUpdate=0;return;
      }
      const spdBtn=e.target.closest('[data-ap-spd]');
      if(spdBtn){
        const h=ensureEditableHold();if(!h) return;
        const v=spdBtn.dataset.apSpd;
        if(v==='auto'){delete h.userIAS;}
        else{
          const cur=Number.isFinite(h.userIAS)?h.userIAS:Math.round(flightSpeeds(flight).ias*knotsPerMps);
          h.userIAS=clamp(cur+Number(v),Math.round((flight.aircraft?.approach||110)+20),420);
        }
        apMcpLastUpdate=0;
      }
    });
  }
  function updateAutopilotMcp(f,speeds){
    const wrap=byId('autopilotMcp');
    if(!wrap) return;
    const hide=!f||f.tactical||f.finished||Boolean(replay)||overviewActive;
    wrap.hidden=hide;
    if(hide) return;
    const now=performance.now();
    if(now-apMcpLastUpdate<180) return;
    apMcpLastUpdate=now;
    const fma=typeof computeAutopilotFMA==='function'?computeAutopilotFMA(f):{active:Boolean(f.hold),ap:f.hold?'AP ON':'AP OFF',lat:'—',vert:'—',thr:'—'};
    const apEl=byId('apFmaAp');
    if(apEl){
      apEl.textContent=fma.ap;
      apEl.classList.toggle('active',Boolean(fma.active));
    }
    const latEl=byId('apFmaLat'),vertEl=byId('apFmaVert'),thrEl=byId('apFmaThr');
    if(latEl) latEl.textContent=fma.lat;
    if(vertEl) vertEl.textContent=fma.vert;
    if(thrEl) thrEl.textContent=fma.thr;
    const h=f.hold;
    const valAlt=byId('apValAlt'),valHdg=byId('apValHdg'),valSpd=byId('apValSpd');
    if(valAlt) valAlt.textContent=Math.round(h?.altitude??f.y)+' m';
    if(valHdg){
      const deg=Math.round((((h?.heading??f.heading)*180/Math.PI)%360+360)%360);
      valHdg.textContent=String(deg).padStart(3,'0')+'°';
    }
    if(valSpd) valSpd.textContent=Number.isFinite(h?.userIAS)?Math.round(h.userIAS)+' kt':'AUTO';
    for(const b of wrap.querySelectorAll('[data-ap-mode]')){
      const m=b.dataset.apMode;
      const isAct=(m==='nav'&&h?.nav&&!h?.forceApproach)||(m==='apr'&&h?.nav&&h?.forceApproach)||(m==='hdg'&&h&&!h.nav&&h.mode!=='toga')||(m==='toga'&&h?.mode==='toga');
      b.classList.toggle('active',Boolean(isAct));
    }
  }
  setupAutopilotMcp();
  const approachGateGeometry=new THREE.BufferGeometry();
  approachGateGeometry.setAttribute('position',new THREE.Float32BufferAttribute(
    [-27,-12,0,27,-12,0,27,12,0,-27,12,0],3));
  const nextGateMaterial=new THREE.LineBasicMaterial({color:0x76ffd4,transparent:true,opacity:.90,depthWrite:false});
  const laterGateMaterial=new THREE.LineBasicMaterial({color:0x8bcaff,transparent:true,opacity:.40,depthWrite:false});
  const gateFlashMaterial=nextGateMaterial.clone();
  const approachGates=new THREE.Group();
  let gateProgress=null;
  const approachGateDistances=[4.5,3.9,3.3,2.7,2.1,1.5,.9,.3].map(nm=>nm*1852);
  for(const distance of approachGateDistances){
    const gate=new THREE.LineLoop(approachGateGeometry,laterGateMaterial);
    gate.userData.distance=distance;
    approachGates.add(gate);
  }
  scene.add(approachGates);
  const labelCanvas=document.createElement('canvas');
  labelCanvas.width=384;labelCanvas.height=84;
  const labelInk=labelCanvas.getContext('2d');
  const airportLabelTexture=new THREE.CanvasTexture(labelCanvas);
  airportLabelTexture.colorSpace=THREE.SRGBColorSpace;
  const airportLabel=new THREE.Sprite(new THREE.SpriteMaterial({
    map:airportLabelTexture,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false,fog:false,toneMapped:false
  }));
  airportLabel.scale.set(.34,.0744,1);
  airportLabel.renderOrder=20;
  const runwayMarker=new THREE.Mesh(new THREE.RingGeometry(.70,1,32),new THREE.MeshBasicMaterial({
    color:0x71e9ff,transparent:true,depthWrite:false,side:THREE.DoubleSide
  }));
  runwayMarker.rotation.x=-Math.PI/2;
  const markerStem=new THREE.Line(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(),new THREE.Vector3(0,1,0)
  ]),new THREE.LineBasicMaterial({color:0x71e9ff,transparent:true,depthWrite:false}));
  scene.add(airportLabel,runwayMarker,markerStem);
  if(typeof carrierOps!=='undefined') carrierOps.buildCarrier3D(scene);
  if(typeof airRefueling!=='undefined') airRefueling.buildTanker3D(THREE, scene);
  const airportPals=[];
  if(typeof airwaysNav!=='undefined'){
    airwaysNav.ensureVORCoordinates(geoPoint);
    const allLandAirports=(Array.isArray(airports)&&airports.length)?airports:(typeof taiwanAirports!=='undefined'?taiwanAirports:[]);
    for(const ap of allLandAirports){
      if(!ap||ap.carrier) continue;
      const pals=airwaysNav.buildPrecisionLighting(THREE,scene,ap);
      if(pals) airportPals.push(pals);
    }
  }
  if(typeof airportInfrastructure!=='undefined'){
    const vorList=typeof airwaysNav!=='undefined'?(typeof airwaysNav.getVORStations==='function'?airwaysNav.getVORStations():(airwaysNav.taiwanVORStations||[])):[];
    airportInfrastructure.init(scene,THREE,airports,vorList,geoPoint);
  }
  if(typeof SkyboundWorldBridges!=='undefined'){
    SkyboundWorldBridges.init(scene,THREE,geoPoint,groundHeight);
  }
  if(typeof cockpitElectrical!=='undefined'){
    cockpitElectrical.initInteraction(renderer.domElement,camera,THREE);
  }
  if(typeof supermaneuverGforce!=='undefined'){
    supermaneuverGforce.initOverlay();
  }
  let lastAirportLabel='';
  function drawAirportLabel(f){
    const r=f?.destination;
    const distance=r?Math.hypot(f.x-r.x,f.z-r.z):Infinity;
    const range=byId('weather').value==='fog'?6500:65000;
    const visible=!renderer.instrumentOnly&&f&&!f.ground&&!f.tactical&&!f.finished&&!replay&&!overviewActive&&
      distance>2600&&distance<range;
    airportLabel.visible=runwayMarker.visible=markerStem.visible=Boolean(visible);
    if(!visible) return;
    const alpha=clamp(Math.min((distance-2600)/1800,(range-distance)/1600),0,1);
    const height=90+distance*.021,radius=clamp(distance*.012,40,390);
    airportLabel.material.opacity=alpha;
    runwayMarker.material.opacity=markerStem.material.opacity=.78*alpha;
    airportLabel.position.set(r.x,r.elevation+height+6,r.z);
    runwayMarker.position.set(r.x,r.elevation+6,r.z);
    runwayMarker.scale.set(radius,radius,1);
    markerStem.position.copy(runwayMarker.position);
    markerStem.scale.y=height;
    const name=r.name+' '+r.designator+' 跑道 · '+(distance/1000).toFixed(1)+' km';
    if(name!==lastAirportLabel){
      lastAirportLabel=name;
      labelInk.clearRect(0,0,384,84);
      labelInk.fillStyle='#132f43ed';labelInk.fillRect(12,8,360,68);
      labelInk.strokeStyle='#8ccfe5';labelInk.lineWidth=2;labelInk.strokeRect(12,8,360,68);
      labelInk.fillStyle='#f1fcff';labelInk.font='700 30px system-ui';
      labelInk.textAlign='center';labelInk.textBaseline='middle';labelInk.fillText(name,192,42);
      airportLabelTexture.needsUpdate=true;
    }
  }
  function drawApproachGates(f){
    const departure=f?.quickPreset==='sunset'&&!f.approach&&f.waypoint<2;
    const arrival=f?.regional&&glideEnabled&&!f.tactical&&f.destination;
    approachGates.visible=Boolean((departure||arrival)&&!replay&&!f.ground&&!f.ended);
    if(!approachGates.visible) return;
    const runway=departure?f.departure:f.destination;
    const {along,cross}=runwayCoordinates(f.x,f.z,runway);
    if(gateProgress?.runway!==runway||gateProgress?.departure!==departure){
      gateProgress={runway,departure,along,cross,y:f.y,combo:0,flashUntil:0};
      approachGates.children.forEach((gate,i)=>{
        const distance=gate.userData.distance;
        const at=departure?runway.length/2+240+i*550:runwayThresholdAlong(runway)-distance;
        const {x,z}=airportPoint(runway,at,0);
        gate.position.set(x,runway.elevation+(departure?48+i*30:15+distance*Math.tan(Math.PI/60)),z);
        gate.rotation.y=-runway.heading;
        Object.assign(gate.userData,{at,passed:false,flash:0});
      });
    }
    const progress=gateProgress;
    let first=true;
    for(let i=0;i<approachGates.children.length;i++){
      const gate=approachGates.children[i],data=gate.userData;
      if(!paused&&!data.passed&&(!departure||i<3)&&progress.along<data.at&&along>=data.at){
        const blend=(data.at-progress.along)/(along-progress.along);
        const offset=THREE.MathUtils.lerp(progress.cross,cross,blend);
        const height=THREE.MathUtils.lerp(progress.y,f.y,blend)-gate.position.y;
        data.passed=true;
        if(Math.abs(offset)<=27*1.35&&Math.abs(height)<=12*1.35){
          data.flash=f.elapsed+.55;
          progress.combo++;
          progress.flashUntil=f.elapsed+1.5;
          if(audioEnabled) flightAudio.gateChime();
        }else progress.combo=0;
      }
      const flash=Math.max(0,data.flash-f.elapsed);
      gate.visible=(!departure||i<3)&&(data.at>along||flash>0);
      if(!gate.visible) continue;
      gate.scale.setScalar(1+(flash>0?(.55-flash)*1.6:0));
      if(flash>0) gateFlashMaterial.opacity=flash/.55;
      gate.material=flash>0?gateFlashMaterial:first?nextGateMaterial:laterGateMaterial;
      first=false;
    }
    Object.assign(progress,{along,cross,y:f.y});
  }
  // 3D Mission Sky Gates Corridor (Story & Challenge Checkpoints)
  const missionSkyGatesGroup=new THREE.Group();
  scene.add(missionSkyGatesGroup);
  const skyGateRingGeo=new THREE.TorusGeometry(62,2.6,8,12);
  const skyGateInnerGeo=new THREE.RingGeometry(52,55.5,8);
  const skyGateBeamGeo=new THREE.CylinderGeometry(2.2,6.5,580,8);
  const skyGateNextMat=new THREE.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:0.9,toneMapped:false,side:THREE.DoubleSide});
  const skyGateLaterMat=new THREE.MeshBasicMaterial({color:0x6ee7ff,transparent:true,opacity:0.46,toneMapped:false,side:THREE.DoubleSide});
  const skyGateBeamMat=new THREE.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:0.22,toneMapped:false,depthWrite:false});
  const skyGatePool=[];
  for(let i=0;i<8;i++){
    const g=new THREE.Group();
    const torus=new THREE.Mesh(skyGateRingGeo,skyGateLaterMat);
    const inner=new THREE.Mesh(skyGateInnerGeo,skyGateLaterMat);
    const beam=new THREE.Mesh(skyGateBeamGeo,skyGateBeamMat);
    beam.position.y=-290;
    g.add(torus,inner,beam);
    g.userData={torus,inner,beam};
    g.visible=false;
    missionSkyGatesGroup.add(g);
    skyGatePool.push(g);
  }
  function drawMissionSkyGates(f,now){
    const gates=(typeof window!=='undefined'&&Array.isArray(window.__skyboundActiveMissionGates))?window.__skyboundActiveMissionGates:[];
    if(!f||f.ended||f.finished||replay||overviewActive||!gates.length){
      missionSkyGatesGroup.visible=false;
      return;
    }
    missionSkyGatesGroup.visible=true;
    const nextGate=gates.find(g=>!g.passed);
    for(let i=0;i<skyGatePool.length;i++){
      const meshGroup=skyGatePool[i];
      const gate=gates[i];
      if(!gate||gate.passed){
        meshGroup.visible=false;
        continue;
      }
      const dist=Math.hypot(gate.x-f.x,gate.z-f.z);
      if(dist>85000){
        meshGroup.visible=false;
        continue;
      }
      meshGroup.visible=true;
      const gY=Math.max(gate.y||280,(typeof regionalHeight==='function'?Math.max(0,regionalHeight(gate.x,gate.z)):0)+140);
      meshGroup.position.set(gate.x,gY,gate.z);
      meshGroup.lookAt(f.x,gY,f.z);
      const isNext=gate===nextGate;
      const pulse=isNext?1+0.08*Math.sin((now||0)*0.005):1;
      meshGroup.scale.setScalar(pulse*clamp(dist/2400,0.85,3.2));
      meshGroup.userData.inner.rotation.z=(now||0)*0.0012*(isNext?1.6:0.7);
      meshGroup.userData.torus.material=isNext?skyGateNextMat:skyGateLaterMat;
      meshGroup.userData.inner.material=isNext?skyGateNextMat:skyGateLaterMat;
      meshGroup.userData.beam.visible=isNext;
    }
  }
  function animateCargoDoors(data,noseOpen,sideOpen,dt){
    const blend=Math.min(1,dt*2.8);
    if(data.sideDoor) data.sideDoor.rotation.z+=(Number(sideOpen)*-1.33-data.sideDoor.rotation.z)*blend;
    if(data.noseDoor) data.noseDoor.rotation.x+=(Number(noseOpen)*(data.tailCargo?-.35:1.37)-data.noseDoor.rotation.x)*blend;
    if(data.cargoRamp&&data.noseDoor){
      const extension=clamp((data.noseDoor.rotation.x-.31)/.98,0,1);
      data.cargoRamp.visible=extension>.025;
      data.cargoRamp.rotation.x=THREE.MathUtils.lerp(1.45,-.19,extension);
    }
    data.updateCargoDoors?.(noseOpen,sideOpen,dt);
  }
  const _rVecA=new THREE.Vector3(),_rVecB=new THREE.Vector3(),_rVecC=new THREE.Vector3();
  const _rColorA=new THREE.Color();
  const prepareSceneShaders=renderer.extensions?.has('KHR_parallel_shader_compile')&&typeof renderer.compile==='function'
    ? async (object,timeout=2000)=>{
      const context=renderer.getContext();
      const extension=renderer.extensions.get('KHR_parallel_shader_compile');
      const materials=renderer.compile(object,camera,scene);
      const programs=new Set();
      for(const material of materials){
        for(const compiled of renderer.properties.get(material).programs?.values()??[]) programs.add(compiled);
      }
      await new Promise(resolve=>{
        const deadline=performance.now()+timeout;
        function checkPrograms(now){
          if(webglContextLost||context.isContextLost()||now>=deadline){
            resolve();
            return;
          }
          for(const compiled of programs){
            if(compiled.program&&!context.getProgramParameter(compiled.program,extension.COMPLETION_STATUS_KHR)){
              requestAnimationFrame(checkPrograms);
              return;
            }
          }
          resolve();
        }
        requestAnimationFrame(checkPrograms);
      });
    }
    : null;
  let nextNearRefreshAt=0,lastNearRefreshX=1e12,lastNearRefreshZ=1e12;
  function render(now){
    requestAnimationFrame(render);
    if(document.hidden||webglContextLost||renderer.getContext?.()?.isContextLost?.()){last=now;return;}
    const noticeEl=byId('startupNotice');
    if(noticeEl&&!noticeEl.hidden){last=now;return;}
    const geActiveInit=typeof window!=='undefined'&&window.SkyboundGroundExplorer?.getMode&&window.SkyboundGroundExplorer.getMode()!=='flight';
    if(typeof window!=='undefined'&&(window.SkyboundStudioGarage?.isOpen?.()||window.SkyboundPhotoMode?.isBlockingMainLoop?.())){
      last=now;return;
    }
    const inMenuIdle=!flight&&!hangarMode&&!inspectionMode&&!geActiveInit;
    if(inMenuIdle){
      const menuShell=byId('ow20MenuShell');
      const planEl=byId('plan');
      const isMobileOrReduced=touchControls.mode.value==='mobile'||(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
      if(menuShell||(planEl&&!planEl.hidden)){
        if(isMobileOrReduced&&(render.menuWarmDone||0)>=1){last=now;return;}
        if((render.menuWarmDone||0)>=2&&(now-(render.lastMenuDraw||0))<220){last=now;return;}
      }
      render.lastMenuDraw=now;
      render.menuWarmDone=(render.menuWarmDone||0)+1;
    }
    const frameSeconds=clamp((now-last)/1000,0,1);
    const dt=Math.min(.25,frameSeconds);last=now;
    adjustResolution(now,frameSeconds);
    const profile=flight?.aircraft||(hangarMode?displayedAircraft():selectedAircraft());
    const previewInspection=hangarMode?hangarView.value:inspectionMode?byId('inspect').value:'orbit';
    if(hangarStage) hangarStage.visible=hangarMode;
    const model=aircraftModel(profile);
    const themeForView=hangarMode&&typeof FleetCommerce!=='undefined'&&FleetCommerce.paintDisplay()||(typeof aircraftSkins!=='undefined'?aircraftSkins.getSelectedTheme():'default');
    if(typeof aircraftSkins!=='undefined'&&aircraftSkins.getSelectedTheme&&aircraftSkins.reapplyLivery&&model.userData?.skinTheme!==themeForView){
      aircraftSkins.reapplyLivery(model,profile,THREE,themeForView);
    }
    const livery=hangarLiveries[profile.id]||!flight&&byId('liveryPreview').checked;
    if(!renderer.instrumentOnly){
      const closeRange=Math.max(100,profile.geometry[2]*18);
      const showCloseExterior=!flight || (cameraMode===0 && !flight.cabinView &&
        camera.position.distanceToSquared(model.position)<closeRange*closeRange);
      updateDownloadedAircraft(model,profile,flight,livery,renderer.capabilities.getMaxAnisotropy(),previewInspection,showCloseExterior,dt,paused||Boolean(replay),prepareSceneShaders);
    }
    model.userData.setLivery?.(livery);
    for(const other of models.values()){
      other.visible=other===model&&(!flight||cameraMode===0)&&!flight?.cabinView;
      if(other.userData.cabin) other.userData.cabin.visible=false;
    }
    rangeMarker.visible=Boolean(flight?.range&&!flight.range.hit);
    if(rangeMarker.visible) rangeMarker.position.set(flight.range.x,flight.range.y+12,flight.range.z);
    bridgeMesh.visible=false;
    aircraftShadow.visible=jetwayShadow.visible=tugShadow.visible=false;
    towbar.visible=false;
    bridgeQueue.visible=tug.visible=tanker.visible=false;
    cargoLoader.visible=false;
    serviceLamp.intensity=0;
    if(flight){
      const f=flight,input=replay?{roll:0}:inputs(f);
      if(poseFlight!==f){
        poseFlight=f;
        rememberPose(f);
        chaseHeading=null;chasePitch=0;
      }
      if(replay){
        if(!replay.paused) replay.time=Math.min(replay.duration,replay.time+dt*replay.rate);
        applyVoyageFrame(f,replay.frames,replay.time);
        replaySeek.value=replay.time;
        if(replay.time>=replay.duration){
          replay.paused=true;showTouchPause(true);byId('replayToggle').textContent='重新播放';
        }
        special.querySelectorAll('input').forEach((field,i)=>field.value=f.pallets[i]);
      }else{
        const rate=Number(flightRate.value)||1;
        if(rate<previousFlightRate) accumulator*=rate/previousFlightRate;
        if(!paused&&!f.finished) accumulator=Math.min(accumulator+Math.min(frameSeconds,.1)*rate,Math.max(.1,rate*.1));
        // Catch up gradually after a long frame so fast-forward cannot stall rendering.
        const simDeadline=performance.now()+12;
        let autopilotInput;
        for(let ticks=0;!paused&&!f.finished&&!document.hidden&&accumulator+1e-10>=simTick&&
            ticks<96&&performance.now()<simDeadline;ticks++){
          rememberPose(f);
          if(f.tow) stepRunwayTow(f,simTick);
          else{
            if(!f.hold?.nav) autopilotInput=null;
            else if(!autopilotInput||ticks%4===0){
              const guidance=navigationControls(f,activeTarget(f));
              autopilotInput={...input,...guidance,brake:input.brake||guidance.brake};
            }
            if(typeof window!=='undefined') window.__skyboundFlight=f;
            let preBuildingHit=null;
            if(!f.ended&&!f.finished&&typeof BuildingCollision!=='undefined'){
              const hitRadius=Math.min(4.8,Math.max(1.8,(f.aircraft?.geometry?.[1]||1.6)*1.05));
              preBuildingHit=typeof BuildingCollision.aircraftHit==='function'?BuildingCollision.aircraftHit(f,simTick,hitRadius):BuildingCollision.test?.(f.x,f.y,f.z,hitRadius);
              if(preBuildingHit){
                f.crashedBuilding=preBuildingHit;
                f.crashSpeed=Math.max(f.speed||0,Math.hypot(f.vx||0,f.vz||0),55);
                f.crashVx=f.vx||0;f.crashVz=f.vz||0;
                f.vx*=0.06;f.vy=Math.min(0,f.vy*0.08);f.vz*=0.06;f.speed=0;
                f.ended=true;f.finished=true;
              }
            }
            if(!preBuildingHit){
              stepTrainer(f,smoothControls(f,autopilotInput||input,simTick));
              if(f.loopWrapped) rememberPose(f);
            }
            if(typeof carrierOps!=='undefined'){
              carrierOps.stepCatapult(f,simTick,showPill);
              carrierOps.stepArrestor(f,simTick,showPill);
            }
            if(typeof weatherStorm!=='undefined'&&byId('weather').value==='storm'){
              const mbResult=weatherStorm.calculateMicroburst({x:f.x,y:f.y,z:f.z},{vx:f.vx,vy:f.vy,vz:f.vz},simTick);
              f.windVector=mbResult.wind;
              const wsEl=byId('windshearAlert');
              if(wsEl) wsEl.hidden=!mbResult.warning;
              if(mbResult.warning) weatherStorm.playWindshearAlert();
            } else {
              const wsEl=byId('windshearAlert');
              if(wsEl&&!wsEl.hidden) wsEl.hidden=true;
            }
            if(typeof flightRecorder!=='undefined') flightRecorder.step(f,simTick);

            if(typeof airRefueling!=='undefined'){
              airRefueling.stepRefueling(f,simTick,showPill);
              const pdiHud=byId('aarPdiHud');
              if(pdiHud){
                const nearTanker=Math.hypot(f.x-airRefueling.tanker.x,f.z-airRefueling.tanker.z)<1800;
                pdiHud.hidden=!nearTanker;
                if(nearTanker){
                  const g=airRefueling.state.guidance;
                  const rngEl=byId('aarRangeText'); if(rngEl) rngEl.textContent=g.range+'m';
                  const clsEl=byId('aarClosureText'); if(clsEl) clsEl.textContent=(g.closureRate>=0?'+':'')+g.closureRate+' m/s';
                  const badge=byId('aarStatusBadge');
                  if(badge){
                    if(airRefueling.state.connected){
                      badge.className='aar-badge-contact';
                      badge.textContent='CONTACT';
                    } else {
                      badge.className='aar-badge-ready';
                      badge.textContent='READY';
                    }
                  }
                  const pdiUp=byId('pdiUp'),pdiLevel=byId('pdiLevel'),pdiDown=byId('pdiDown');
                  if(pdiUp&&pdiLevel&&pdiDown){
                    pdiUp.className='pdi-indicator'+(airRefueling.state.lights.up?' alert':'');
                    pdiDown.className='pdi-indicator'+(airRefueling.state.lights.down?' alert':'');
                    pdiLevel.className='pdi-indicator'+(!airRefueling.state.lights.up&&!airRefueling.state.lights.down?' active':'');
                  }
                  const pdiFore=byId('pdiFore'),pdiCenter=byId('pdiCenter'),pdiAft=byId('pdiAft');
                  if(pdiFore&&pdiCenter&&pdiAft){
                    pdiFore.className='pdi-indicator'+(airRefueling.state.lights.fore?' alert':'');
                    pdiAft.className='pdi-indicator'+(airRefueling.state.lights.aft?' alert':'');
                    pdiCenter.className='pdi-indicator'+(!airRefueling.state.lights.fore&&!airRefueling.state.lights.aft?' active':'');
                  }
                  const fill=byId('aarFuelFill');
                  if(fill){
                    const pct=Math.min(100,Math.round((f.fuel/(f.fuelCapacity||f.fuelStart||8000))*100));
                    fill.style.width=pct+'%';
                  }
                }
              }
            }
          }
          if(f.service) updatePassengerService(f,simTick);
          if(f.tactical) stepTactical(f,simTick);
          else if(f.regional) updateRegionalFlight(f);
          if(f.ended&&!f.crashTriggered){
            f.crashTriggered=true;
            window.SkyboundMissionSM?.fail?.(f,f.crashedBuilding?'撞擊建築物爆炸墜毀':(Number.isFinite(f.fuel)&&f.fuel<=0?'燃油耗盡':f.failReason));
            flightAudio.crashExplosion?.();
            const impactY=f.crashedBuilding?Math.max(renderedGround(f.x,f.z)+0.8,Math.min(f.y,f.crashedBuilding.top-0.5)):f.y;
            crashVFX.trigger(f.x,impactY,f.z,f.crashVx??f.vx,f.crashVz??f.vz,f.crashSpeed??f.speed);
            crashShake=f.crashedBuilding?2.15:1.65;
            if(f.crashedBuilding&&typeof showPill==='function') showPill('撞擊建築物 · 發生劇烈爆炸！');
            if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate([120,50,180,50,240]);
          }
          window.SkyboundMissionSM?.step?.(f);
          if(f.voyage) captureVoyage(f,voyageFrames,f.finished);
          accumulator-=simTick;
          if(f.finished){
            if(f.voyage) f.replaySaved=storeVoyage(voyageFrames,f);
            if(f.checkpointId) clearMissionCheckpoint(f.checkpointId);
            accumulator=0;break;
          }
        }
        accumulator=Math.min(accumulator,rate);
        previousFlightRate=rate;
        const rateText=rate===1?'':'目前 '+rate+'×';
        if(flightRateStatus.textContent!==rateText) flightRateStatus.textContent=rateText;
      }
      byId('flightTimeControls').hidden=Boolean(replay)||f.finished;
      touchThrottle.disabled=paused||Boolean(replay)||f.finished||Boolean(f.tow)||!byId('gateGuide').hidden;
      const powerPercent=Math.round(f.power*100);
      if(Number(touchThrottle.value)!==powerPercent) touchThrottle.value=powerPercent;
      if(touchThrottleValue.textContent!==powerPercent+'%'){
        touchThrottleValue.textContent=powerPercent+'%';
        touchThrottle.style.setProperty('--throttle-level',powerPercent+'%');
      }
      if(f.checkpointId&&!replay&&!f.finished&&!paused&&now>=nextCheckpoint) saveCurrentMission(f);
      if(f.service){
        if(Math.floor(f.elapsed/5)!==f.service.checkpoint){
          f.service.checkpoint=Math.floor(f.elapsed/5);
          savePassenger(f);
        }
        drawPassengerStatus(f);
      }
      completeLesson(f);
      drawApproachGates(f);
      if(f.touchdown&&previousTouchdown!==f.touchdown){
        if(audioEnabled&&!replay) flightAudio.touchdown(f.touchdown.verticalSpeed);
        if(typeof navigator!=='undefined'&&navigator.vibrate) navigator.vibrate([40,30,60]);
        previousTouchdown=f.touchdown;
      }
      const continuous=Math.hypot(f.x-previousPose.x,f.y-previousPose.y,f.z-previousPose.z)<30;
      const blend=replay||paused||f.finished||!continuous?1:clamp(accumulator/simTick,0,1);
      const heading=previousPose.heading+wrapAngle(f.heading-previousPose.heading)*blend;
      const pitch=THREE.MathUtils.lerp(previousPose.pitch,f.pitch,blend);
      const bank=previousPose.bank+wrapAngle(f.bank-previousPose.bank)*blend;
      const pos=visualPosition.set(
        THREE.MathUtils.lerp(previousPose.x,f.x,blend),
        THREE.MathUtils.lerp(previousPose.y,f.y,blend),
        THREE.MathUtils.lerp(previousPose.z,f.z,blend));
      if(!f.ended){
        const gBelow=renderedGround(pos.x,pos.z);
        const pitchPad=f.ground?Math.sin(Math.abs(pitch))*(profile.geometry[0]*0.32):0;
        const bankPad=(f.ground||pos.y-gBelow<profile.gearHeight+4.5)?Math.sin(Math.abs(bank))*(profile.geometry[2]*0.55):0;
        const minGroundY=gBelow+profile.gearHeight+0.05+pitchPad+bankPad;
        if(pos.y<minGroundY) pos.y=minGroundY;
      }
      const dir=visualForward.set(Math.sin(heading),0,-Math.cos(heading));
      if(!(typeof window!=='undefined'&&window.SkyboundGroundExplorer?.getMode&&window.SkyboundGroundExplorer.getMode()!=='flight')) updateTerrain(f.x,f.z);
      taxiLamp.intensity=f.voyage&&f.ground&&f.battery&&f.lights?470:0;
      taxiLamp.position.copy(pos).addScaledVector(dir,14);
      taxiLamp.target.position.copy(pos).addScaledVector(dir,62);
      taxiLamp.target.position.y=f.y-5;
      model.position.copy(pos);model.rotation.set(pitch,-heading,-bank,'YXZ');
      if(typeof multiplayer!=='undefined'){
        multiplayer.broadcastFlight(f,profile);
        multiplayer.updatePeers3D(dt,now,f,scene,camera);
        if(!paused) updateMpProjectiles(dt,f);
      }
      const airport=f.landed?f.destination:f.departure;
      if(f.ground&&airport&&Math.hypot(f.x-airport.x,f.z-airport.z)<airport.length*.5+450){
        placeGroundShadow(aircraftShadow,f.x,f.z,airport.elevation,f.heading,
          profile.geometry[2]*2.22,profile.geometry[0]*2.24,profile.gearHeight*.8);
      }
      if(f.ground){
        if(f.tow||f.service?.pushing){
          const noseWheel=model.userData.wheels?.[0];
          const noseOffset=noseWheel?.position.z??-profile.geometry[0]*.55;
          noseHitch.set(0,noseWheel?.position.y??(-profile.gearHeight+.25),noseOffset)
            .applyQuaternion(model.quaternion).add(pos);
          tug.position.copy(noseHitch).addScaledVector(dir,towbarLength+tugHitchZ);
          tug.position.y=terrainHeight(tug.position.x,tug.position.z);
          tug.rotation.y=-heading;
          tugHitch.copy(tug.position).addScaledVector(dir,-tugHitchZ);
          tugHitch.y+=tugHitchHeight;
          towSpan.subVectors(noseHitch,tugHitch);
          towbar.position.copy(tugHitch);
          towbar.scale.y=towSpan.length();
          towbar.quaternion.setFromUnitVectors(towbarAxis,towSpan.normalize());
          if(!paused){
            const travel=f.service?.pushing?-2:Math.hypot(f.vx,f.vz);
            for(const wheel of tugWheels) wheel.rotateY(travel*dt/tugWheelRadius);
          }
          tugBeacon.color.setHex(activeDay<.6&&now%1000<360?0xffe2aa:0xe5891d);
          placeGroundShadow(tugShadow,tug.position.x,tug.position.z,tug.position.y,f.heading,3.35,5.4,.7);
          tug.visible=towbar.visible=true;
        }
        if(f.service?.pumping){
          _rVecA.set(Math.cos(f.heading),0,Math.sin(f.heading));
          tanker.position.copy(pos).addScaledVector(_rVecA,profile.geometry[1]+4);
          tanker.position.y=terrainHeight(tanker.position.x,tanker.position.z);
          tanker.rotation.y=-f.heading;tanker.visible=true;
        }
      }
      const gear=model.userData.gear;
      const gearTarget=f.gear===false?0:1;
      if(model.userData.updateGear){
        model.userData.updateGear(gearTarget,dt,f,paused);
      }else{
        let gProg=gear.userData.progress??(gear.visible?1:0);
        if(!paused) gProg+=(gearTarget-gProg)*Math.min(1,dt*4);
        gear.userData.progress=gProg;
        gear.position.y=(1-gProg)*profile.gearHeight*.58;
        gear.scale.setScalar(.35+.65*gProg);
        gear.visible=gProg>.12;
      }
      model.userData.blades?.forEach((blade,i)=>{if(!paused&&(f.engines?.[i]??true)) blade.rotation.z+=dt*(9+f.power*135)*(f.propLow?.72:1);});
      if(model.userData.propBlurMat){
        const spinning=f.engines?.some(Boolean)??true;
        const rpmBlur=spinning?clamp(0.16+f.power*0.44,0,0.60):0;
        model.userData.propBlurMat.opacity=rpmBlur;
        if(model.userData.propDiscs) model.userData.propDiscs.forEach(d=>d.visible=rpmBlur>0.05);
      }
      if(model.userData.cockpitGlassMats){
        const gAlpha=cockpitActive()&&!f.cabinView?0.15:0.88;
        model.userData.cockpitGlassMats.forEach(m=>{if(m.opacity!==gAlpha)m.opacity=gAlpha;});
      }
      model.userData.updateGaCockpit?.(f,dt,now,cockpitActive()&&!f.cabinView);
      airlinerDetails[profile.id]?.animateControls?.(f,dt);
      if(!paused){
        if(!wasGround&&f.ground&&Math.hypot(f.vx,f.vz)>12){
          const sideVecX=Math.cos(f.heading),sideVecZ=Math.sin(f.heading);
          const wheelSpan=Math.max(1.2,profile.geometry[2]*0.14);
          for(const s of [-1,1]){
            for(let k=0;k<3;k++){
              aeroFX.spawn(pos.x+sideVecX*s*wheelSpan+(Math.random()-.5),pos.y-profile.gearHeight+.35,pos.z+sideVecZ*s*wheelSpan+(Math.random()-.5),
                (Math.random()-.5)*4,1.2+Math.random()*2,(Math.random()-.5)*4,0.6+Math.random()*0.5,1.1+Math.random()*0.4);
            }
          }
        }
        wasGround=Boolean(f.ground);
        // Airborne puff spheres removed: retain compact tire smoke only.

      }
      model.userData.navLights.forEach(lamp=>lamp.visible=Boolean(f.battery&&f.lights));
      if(model.userData.strobes){
        const strobeFlash=Boolean(f.battery&&f.lights&&((now%1200<50)||(now%1200>130&&now%1200<180)));
        model.userData.strobes.forEach(s=>s.visible=strobeFlash);
      }
      if(model.userData.beacons){
        const beaconOn=Boolean(f.battery&&(f.engines?.some(Boolean)||f.lights)&&(now%1100<240));
        model.userData.beacons.forEach(b=>b.visible=beaconOn);
      }
      model.userData.updateHelicopter?.(f,dt,now,cameraMode===1,paused||Boolean(replay));
      model.userData.inFirstPersonCockpit=cockpitActive();
      model.userData.updateFighterDeck?.(f,now);
      if(profile.role){
        const data=model.userData;
        if(data.updateAeroSurfaces){
          data.updateAeroSurfaces(f,dt,now,paused);
        }else{
          data.flaps.forEach(part=>part.rotation.x=-f.flaps*.21);
          data.airBrakes?.forEach(part=>{
            part.rotation.x+=(Number(Boolean(f.airBrake||f.spoilers))*(-.85)-part.rotation.x)*Math.min(1,dt*9);
          });
          data.exhaustPlumes?.forEach((plume,i)=>{
            plume.visible=Boolean(f.engines?.[i]&&f.fuel!==0&&f.power>.88&&(f.boost||f.fastCruise));
            plume.scale.z=.68+(f.power-.88)*4.5+.10*Math.sin(now*.038+i*1.4);
          });
        }
        const wheelTravel=paused?0:Math.hypot(f.vx,f.vz)*dt;
        data.wheels.forEach(wheel=>wheel.rotateY(wheelTravel/wheel.userData.radius));
        if(f.voyage&&!data.articulatedGear){
          data.gear.position.y=f.ground?Math.max(0,.13-Math.hypot(f.vx,f.vz)*.001):0;
        }
        if(profile.role==='cargo'){
          if(f.ground&&(f.noseDoor||f.sideDoor)&&!f.cabinView&&!profile.antonov){
            const loaderFloorOffset=profile.id==='sf748'?-profile.gearHeight-0.65:-profile.gearHeight+.5;
            _rVecA.set(f.sideDoor?-data.radius-5:0,loaderFloorOffset,f.sideDoor?data.sideDoor.position.z:profile.tailCargo?data.half+4:-data.half-4);
            cargoLoader.position.copy(pos).add(_rVecA.applyQuaternion(model.quaternion));
            cargoLoader.rotation.y=model.rotation.y+(f.sideDoor?Math.PI/2:0);
            cargoLoader.visible=true;
            serviceLamp.position.copy(cargoLoader.position);
            serviceLamp.position.y+=13;
            serviceLamp.intensity=f.lights?750:170;
          }else if(f.ground&&f.noseDoor&&!f.cabinView&&profile.antonov){
            _rVecA.set(0,11,-data.half-4).applyQuaternion(model.quaternion);
            serviceLamp.position.copy(pos).add(_rVecA);
            serviceLamp.intensity=f.lights?750:170;
          }
        }
        animateCargoDoors(data,Boolean(f.noseDoor),Boolean(f.sideDoor),dt);
        data.syncExteriorCargo?.(f,dt);
        data.cabin.position.copy(pos);data.cabin.quaternion.copy(model.quaternion);
        data.cabin.visible=cameraMode===1||Boolean(f.cabinView);
        data.setCabinHoldVisible?.(Boolean(f.cabinView));
        if(!data.an124HighDef) data.palletMeshes?.forEach((pallet,index)=>{
          const loaded=f.pallets[index]>0;
          const entry=profile.sideCargo?data.sideDoor.position.z:profile.tailCargo?data.half+4:-data.half-4;
          const station=palletStations[index].arm;
          const doorOpen=f.noseDoor||f.sideDoor;
          const desired=loaded?station:entry;
          if(pallet.userData.flight!==f||!doorOpen) pallet.position.z=desired;
          pallet.userData.flight=f;
          pallet.position.z+=(desired-pallet.position.z)*Math.min(1,dt*.95);
          pallet.visible=loaded||doorOpen&&Math.abs(pallet.position.z-entry)>.2;
          if(loaded) pallet.scale.y=.45+f.pallets[index]/42000;
        });
        data.passengerCabin?.update(f,dt);
        if(f.bridge){
          const {terminal,door,airport}=jetwayEndpoints(f,model);
          placeJetway(activeJetway,terminal,door,airport.elevation);
          bridgeMesh.visible=true;
          placeGroundShadow(jetwayShadow,(terminal.x+door.x)/2,(terminal.z+door.z)/2,
            airport.elevation,Math.atan2(door.x-terminal.x,terminal.z-door.z),4.2,
            Math.hypot(door.x-terminal.x,door.z-terminal.z)*1.1,3.8);
          if(f.service?.door){
            const exit=f.service.mode==='exit';
            const waiting=exit?f.service.boarded:f.passengers-f.service.boarded;
            bridgeQueue.position.copy(bridgeMesh.position);
            bridgeQueue.quaternion.copy(bridgeMesh.quaternion);
            bridgeQueue.visible=waiting>0;
            const distance=bridgeMesh.position.distanceTo(door);
            queuePeople.forEach((person,index)=>{
              const seconds=Math.min(f.service.bridgeDelay??passengerBridgeSeconds,passengerBridgeSeconds)||passengerBridgeSeconds;
              const travel=(f.service.bridgeElapsed||0)/seconds-index/queuePeople.length;
              person.visible=index<waiting&&travel>=0;
              const moving=(travel%1)*Math.max(0,distance-.5);
              person.position.set(index%2?.34:-.34,Math.sin(moving*8)*.035,exit?distance-.25-moving:moving+.25);
              person.rotation.y=exit?Math.PI:0;
            });
          }
        }
      }
      const aileron=replay||f.tow?0:(f.manualControls?.roll??0);
      if(!model.userData.updateAeroSurfaces){
        model.userData.surfaces.forEach((part,i)=>part.rotation.x=-f.flaps*.16+aileron*(i===0?-.22:.22));
      }
      if(cameraMode===0||f.ended){
        camera.up.set(0,1,0);
        if(tug.visible){
          chaseHeading=null;chasePitch=0;
          camera.position.copy(tug.position).addScaledVector(dir,5);
          camera.position.x+=Math.cos(f.heading)*15;
          camera.position.z+=Math.sin(f.heading)*15;
          camera.position.y+=5.8;
          camera.lookAt(tug.position.x-dir.x*4,tug.position.y+1.7,tug.position.z-dir.z*4);
        }else if(f.ended){
          const crashDist=profile.geometry[0]*2.8+18;
          const cx=pos.x-Math.sin(chaseHeading??heading)*crashDist;
          const cz=pos.z+Math.cos(chaseHeading??heading)*crashDist;
          const groundAtCam=renderedGround(cx,cz);
          camera.position.set(cx,Math.max(pos.y+8.5,groundAtCam+4.8),cz);
          camera.lookAt(pos.x,pos.y+1.5,pos.z);
        }else{
          if(chaseHeading===null||!continuous){chaseHeading=heading;chaseHeight=pos.y;chasePitch=pitch;}
          else {
            chaseHeading+=wrapAngle(heading-chaseHeading)*(1-Math.exp(-dt*12));
            chaseHeight+=(pos.y-chaseHeight)*(1-Math.exp(-dt*14));
            chasePitch+=(pitch-chasePitch)*(1-Math.exp(-dt*9));
          }
          if(f.ground){chaseHeight=pos.y;chasePitch=Math.max(0,pitch);}
          const orbitHeading=chaseHeading+cockpitView.yaw;
          const camPitch=clamp(cockpitView.pitch-chasePitch*0.72,-68*rad,68*rad);
          const fwdX=Math.sin(orbitHeading),fwdZ=-Math.cos(orbitHeading);
          const speedBoost=clamp(((f.speed||0)-25)/220,0,1);
          const baseDistance=profile.geometry[0]*(profile.helicopter?3.1:(profile.id==='b773'||profile.id==='sf748'||profile.id==='an124')?2.7:5)*(1+speedBoost*0.09);
          const distance=clamp(baseDistance+cockpitView.zoom,8,240);
          const elevOffset=profile.helicopter?profile.gearHeight*2.55:profile.gearHeight*3.6;
          camera.position.set(
            pos.x-fwdX*distance*Math.cos(camPitch),
            chaseHeight+elevOffset+Math.sin(camPitch)*distance,
            pos.z-fwdZ*distance*Math.cos(camPitch)
          );
          const lookAhead=profile.helicopter?11:16;
          const lookBaseY=profile.helicopter?1.1:.65;
          camera.lookAt(
            pos.x+Math.sin(chaseHeading)*lookAhead,
            chaseHeight+lookBaseY+Math.sin(chasePitch)*lookAhead*0.72,
            pos.z-Math.cos(chaseHeading)*lookAhead
          );
        }
      }else{
        const airliner=twoSeats(profile);
        const panel=cockpitView.preset===(airliner?2:1);
        const half=profile.geometry[0],radius=profile.geometry[1];
        const seat=airliner?(cockpitView.preset===1?.56:-.56):0;
        const height=profile.role?(airliner?radius*.17+.80:.68):radius*.90;
        const setback=airliner?(profile.id==='b773'?.72:.52):0;
        const gTarget=0;
        chaseGHead+=(gTarget-chaseGHead)*(1-Math.exp(-dt*8));
        cockpitEye.set(panel&&airliner?-.28:seat,height+chaseGHead-(panel?.08:0),
          -half*(profile.role?.56:.22)+setback+(panel?.26:0));
        if(profile.helicopter)cockpitEye.set(.42,.60+chaseGHead,panel?-.92:-.65);
        if(model.userData.cockpitEye){
          const eye=(panel&&model.userData.cockpitPanelEye)?model.userData.cockpitPanelEye:model.userData.cockpitEye;
          cockpitEye.set(eye.x,eye.y+chaseGHead,eye.z);
        }
        camera.position.copy(cockpitEye.applyQuaternion(model.quaternion).add(pos));
        const turnAntic=0;
        cockpitAngles.set(cockpitView.pitch-(panel?(airliner?.24:.31):0),cockpitView.yaw+turnAntic,0);
        lookRotation.setFromEuler(cockpitAngles);
        cockpitOrientation.copy(model.quaternion).multiply(lookRotation);
        cockpitAim.set(0,1,0).applyQuaternion(cockpitOrientation);
        camera.up.copy(cockpitAim);
        cockpitAim.set(0,0,-1).applyQuaternion(cockpitOrientation).add(camera.position);
        camera.lookAt(cockpitAim);
      }
      if(cameraMode!==0&&crashShake>0.005){
        const s=crashShake*3.8;
        camera.position.x+=(Math.random()-.5)*s;
        camera.position.y+=(Math.random()-.5)*s;
        camera.position.z+=(Math.random()-.5)*s;
      }
      crashShake*=Math.exp(-dt*2.8);
      const watchingCargo=cargoLoader.visible||(profile.antonov&&f.noseDoor&&f.ground&&!f.cabinView);
      if(cameraMode===0&&watchingCargo){
        const door=_rVecA.set(f.sideDoor?-model.userData.radius:0,2,
          f.sideDoor?model.userData.sideDoor.position.z:-model.userData.half*.78);
        const candidates=f.sideDoor
          ?[[-24,9,7],[-16,7,14],[24,11,7]]
          :[[24,9,-20],[-24,9,-20],[16,7,-34]];
        const hasBC=typeof BuildingCollision!=='undefined'&&BuildingCollision.test;
        let chosenEye=null;
        for(const [ox,oy,oz] of candidates){
          const candidate=_rVecB.copy(door).add(_rVecC.set(ox,oy,oz)).applyQuaternion(model.quaternion).add(pos);
          if(!hasBC||!BuildingCollision.test(candidate.x,candidate.y,candidate.z,3.0)){chosenEye=candidate;break;}
        }
        camera.position.copy(chosenEye||_rVecB.copy(door).add(_rVecC.set(candidates[0][0],candidates[0][1],candidates[0][2])).applyQuaternion(model.quaternion).add(pos));
        camera.lookAt(_rVecC.copy(door).applyQuaternion(model.quaternion).add(pos));
      }
      if(f.service&&f.cabinView){
        const window=f.cabinView==='window';
        const eye=model.userData.b773HighDef
          ?_rVecA.set(window?-2.65:-1.06,window?.65:.66,window?-2.5:-6.5)
          :_rVecA.set(window?profile.geometry[1]-.4:profile.centerSeats?.89:0,.68,2);
        const look=model.userData.b773HighDef
          ?(window?_rVecB.set(-22,-1.8,-1.5):_rVecB.set(-.35,.34,-20.5))
          :(window?_rVecB.set(30,-1,0):_rVecB.set(0,.2,-profile.geometry[0]*.55));
        camera.position.copy(eye.applyQuaternion(model.quaternion).add(pos));
        camera.up.set(0,1,0);
        camera.lookAt(look.applyQuaternion(model.quaternion).add(pos));
      }else if(profile.role&&f.cabinView&&f.ground){
        const eye=(model.userData.an124HighDef?_rVecA.set(.35,-.15,12.5):model.userData.b748fHighDef?_rVecA.set(.45,.72,19.5):_rVecA.set(.23,.92,18)).applyQuaternion(model.quaternion).add(pos);
        camera.position.copy(eye);camera.up.set(0,1,0);
        if(model.userData.an124HighDef) camera.lookAt(_rVecB.set(0,-1.55,-25.5).applyQuaternion(model.quaternion).add(pos));
        else if(model.userData.b748fHighDef) camera.lookAt(_rVecB.set(0,.15,-24.0).applyQuaternion(model.quaternion).add(pos));
        else camera.lookAt(_rVecB.copy(pos).addScaledVector(dir,11).setY(_rVecB.y+.44));
      }
      if(cameraMode===0||f.ended){
        const camFloor=renderedGround(camera.position.x,camera.position.z)+2.2;
        const camHit=(typeof BuildingCollision!=='undefined'&&BuildingCollision.test)?BuildingCollision.test(camera.position.x,camera.position.y,camera.position.z,2.5):null;
        const camRoof=camHit?camHit.top+2.2:-1e9;
        camera.position.y=Math.max(camera.position.y,camFloor,camRoof);
      }
      if(typeof window!=='undefined'&&window.SkyboundGroundExplorer){
        window.SkyboundGroundExplorer.setVisibleBar(true);
        window.SkyboundGroundExplorer.update(dt);
      }
      if(typeof window!=='undefined'&&window.SkyboundTutorial?.getState?.()?.active){
        window.SkyboundTutorial.evaluate(f,dt,{input,cameraMode,groundHeight:terrainHeight});
      }
      const speeds=flightSpeeds(f);
      const knots=Math.round(speeds.ias*knotsPerMps), live=!f.regional||f.battery;
      if(now>=nextInstrumentDraw){
        nextInstrumentDraw=now+80;
        drawInstruments(f,profile,speeds,knots,live);
        approachCallouts(f);
        drawLandingCard(f,speeds);
        drawWaypointChip(f);
        if(typeof window!=='undefined'&&window.SkyboundUnifiedMap?.getState?.()?.isOpen){
          window.SkyboundUnifiedMap.updateFlight(f);
        }
      }
      const geModeActive=typeof window!=='undefined'&&window.SkyboundGroundExplorer?.getMode&&window.SkyboundGroundExplorer.getMode()!=='flight';
      attitudePanel.hidden=geModeActive||!live||Boolean(f.cabinView)||Boolean(f.tow);
      glassCanvas.hidden=attitudePanel.hidden;
      if(!f.regional&&!f.ground&&f.waypoint<4&&Math.hypot(legacyRoute[f.waypoint].x-f.x,legacyRoute[f.waypoint].z-f.z)<420) f.waypoint++;
      const target=f.regional?activeTarget(f):legacyRoute[f.waypoint];
      const park=arrivalParkingTarget(f);parkingBeacon.visible=Boolean(park)&&!overviewActive;
      if(park){parkingBeacon.position.set(park.x,park.y,park.z);if(!f.parkingHinted){f.parkingHinted=true;showPill(f.destination.code+' 抵達 · 前往停機位 A1（地圖黃點）');}}
      if(!paused&&++trailFrame%60===0){trail.push({x:f.x,z:f.z});if(trail.length>140) trail.shift();}
      if(now>=nextHudDraw){
        nextHudDraw=now+33;
        if(!attitudePanel.hidden){
          if(attitudeMode!=='clear') attitude.draw(f,pitch,bank,heading,attitudeCanvas.clientWidth,attitudeMode);
          glassReadouts.draw(f,speeds,cockpitActive()?'駕駛艙':'追蹤視角');
        }
        if(typeof window!=='undefined'&&window.SkyboundOW20UI){
          const nextCtx=window.SkyboundOW20UI.detectVehicleContext?.(f,window.SkyboundGroundExplorer?.getMode?.());
          if(nextCtx&&nextCtx!==f._ow20VehicleCtx){
            f._ow20VehicleCtx=nextCtx;
            window.SkyboundOW20UI.setVehicleContext?.(nextCtx);
          }
          window.SkyboundOW20UI.updateFlightTelemetry?.(f,speeds);
        }
        const statusBox=byId('status');
        const tutActiveNow=Boolean(typeof window!=='undefined'&&window.SkyboundTutorial?.getState?.()?.active&&!paused);
        statusBox.hidden=tutActiveNow||Boolean(f.tactical&&!paused)||!byId('gateGuide').hidden&&!paused&&!f.towMessage;
        const hint=status(f,knots,target);
        const statusText=!paused&&approachGates.visible&&gateProgress.flashUntil>f.elapsed?
          hint+' · +100 分 ×'+gateProgress.combo:hint;
        if(statusBox.textContent!==statusText) statusBox.textContent=statusText;
        statusBox.classList.toggle('practice-status',statusText.startsWith('起飛 ')||Boolean(f.approach&&!f.voyage));
        statusBox.classList.toggle('coach-warning',statusText.startsWith('起飛警告'));
        const readyToTowIn=!f.aircraft.helicopter&&arrivalTowReady(f);
        byId('towControls').hidden=!f.tow&&!readyToTowIn;
        byId('startGateTow').hidden=!readyToTowIn;
        byId('startGateTow').disabled=paused||Boolean(replay);
        const cargo=f.mission==='cargo';
        const towLabel=cargo?'拖往貨運機位':'拖往機位';
        if(byId('startGateTow').textContent!==towLabel) byId('startGateTow').textContent=towLabel;
        const skipTowLabel=f.tow?.arrival||readyToTowIn?(cargo?'跳至貨運機位':'跳至機位'):'跳至跑道';
        if(byId('skipRunwayTow').textContent!==skipTowLabel) byId('skipRunwayTow').textContent=skipTowLabel;
        byId('skipRunwayTow').disabled=paused||Boolean(replay);
        drawFlightNext(f);
      }
      if(now>=nextNavDraw){drawNav(f,target);nextNavDraw=now+(byId('hud').dataset.mobilePanel==='nav'?100:400);}
    }else{
      if(typeof window!=='undefined'&&window.SkyboundGroundExplorer) window.SkyboundGroundExplorer.setVisibleBar(false);
      approachGates.visible=false;
      taxiLamp.intensity=0;
      const airport=planPreviewAirport||selectedAirport('departure');
      model.userData.passengerCabin?.update(null,dt);
      const p=profile.role?airportPoint(airport,230,0):parkingPoint(airport);
      if(!hangarMode) updateTerrain(airport.x,airport.z);
      model.userData.gear.scale.y=1;model.userData.gear.visible=true;
      model.position.set(p.x,airport.elevation+profile.gearHeight+(hangarMode?.12:0),p.z);
      if(hangarMode) hangarStage.position.set(p.x,airport.elevation,p.z);
      model.rotation.set(0,now*.00045,0);
      camera.up.set(0,1,0);
      camera.position.set(p.x-21,airport.elevation+8,p.z+16);
      camera.lookAt(p.x,airport.elevation+profile.gearHeight,p.z);
      const inspection=previewInspection;
      if(profile.helicopter){
        model.userData.updateHelicopter(null,dt,now,['panel','night','cabin'].includes(inspection),false);
        if(['panel','night','cabin'].includes(inspection)){
          model.visible=false;model.rotation.set(0,0,0);
          const data=model.userData;data.cabin.quaternion.identity();
          camera.position.copy(model.position).add(_rVecA.set(.42,.60,-.65));
          camera.lookAt(camera.position.x,camera.position.y-.1,camera.position.z-10);
        }else if(hangarMode){
          model.rotation.set(0,0,0);
          const station={nose:[0,3,-18],side:[19,4,0],tail:[0,4,18],belly:[0,-9,4]}[inspection];
          const angle=hangarYaw??now*.0003;
          const offset=station?_rVecA.set(station[0],station[1],station[2]):_rVecA.set(Math.sin(angle)*18,18*hangarElevation,Math.cos(angle)*18);
          camera.position.copy(model.position).addScaledVector(offset,hangarZoom);camera.lookAt(model.position);
        }
      }
      if(profile.role){
        const data=model.userData;
        data.inFirstPersonCockpit=(inspection==='panel'||inspection==='night');
        data.updateFighterDeck?.(null,now);
        const h=data.half;
        const showCargo=hangarMode&&inspection==='cargoDoor';
        const showMechanism=hangarMode&&inspection==='mechanism';
        animateCargoDoors(data,showCargo&&!profile.sideCargo,showCargo&&Boolean(profile.sideCargo),dt);
        data.setCabinHoldVisible?.(inspection==='cabin');
        data.syncExteriorCargo?.((showCargo||inspection==='cabin')?{noseDoor:showCargo,pallets:[24000,30000,20000]}:{noseDoor:false,pallets:[0,0,0]},dt);
        if(data.f14HighDef||data.fa18HighDef){
          data.updateAeroSurfaces?.({
            aileron:0,elevator:0,rudder:0,flaps:0,spoilers:0,throttle:0,
            airborne:false,speed:0,mach:0,gearExtension:1,
            tailhook:showMechanism&&(Math.sin(now*0.0022)>0),
            mechanismDemo:showMechanism,
            engines:[false,false]
          },dt);
        }
        const station={nose:[0,3,-2.9],side:[2.8,3,0],tail:[0,3,2.9],belly:[.3,-9,2.6]}[inspection];
        if(inspection==='orbit'){
          if(hangarMode){
            const angle=hangarYaw??now*.00038;
            model.rotation.set(0,0,0);
            camera.position.set(p.x+Math.sin(angle)*h*2.32,model.position.y+h*hangarElevation,p.z+Math.cos(angle)*h*2.32);
          }else camera.position.set(p.x-h*1.62,model.position.y+h*.64,p.z+h*1.42);
          camera.lookAt(model.position);
        }else if(showMechanism){
          model.rotation.set(0,0,0);
          camera.position.set(p.x-h*1.75,model.position.y+h*0.88,p.z+h*1.45);
          camera.lookAt(model.position);
        }else if(showCargo){
          model.rotation.set(0,0,0);
          const doorZ=p.z+(profile.sideCargo?(data.sideDoor?.position?.z??0):-h*.82);
          camera.position.set(p.x-25,model.position.y+9,doorZ-(profile.sideCargo?6:19));
          camera.lookAt(p.x,model.position.y-1,doorZ);
        }else{
          model.rotation.set(0,0,0);
          if(inspection==='belly'){
            model.position.y+=16;
            camera.lookAt(model.position);
          }
          if(station) camera.position.set(p.x+station[0]*h,model.position.y+station[1]*(inspection==='belly'?1:h*.10),p.z+station[2]*h);
          if(station) camera.lookAt(model.position);
          if(['panel','night','cabin'].includes(inspection)){
            model.visible=false;data.cabin.visible=true;
            data.cabin.position.copy(model.position);data.cabin.quaternion.identity();
            const interior=inspection==='cabin'&&profile.role!=='fighter';
            camera.position.copy(model.position).add(_rVecA.set(.20,interior?.88:profile.role==='fighter'?.68:data.radius*.17+.62,interior?h*.39:-h*.56));
            if(data.cockpitEye){const eye=data.cockpitEye;camera.position.copy(model.position).add(_rVecA.set(eye.x,eye.y,eye.z));}
            camera.lookAt(p.x,model.position.y+(interior?.45:.20),interior?p.z-h*.44:p.z-h*.72);
            if(data.b773HighDef){
              if(interior){
                camera.position.set(p.x-1.06,model.position.y+.65,p.z-6.5);
                camera.lookAt(p.x-.35,model.position.y+.32,p.z-20.5);
              }else{
                camera.position.set(p.x-.42,model.position.y+1.52,p.z-28.98);
                camera.lookAt(p.x-.05,model.position.y+.88,p.z-31.28);
              }
            }else if(data.b748fHighDef){
              if(interior){
                camera.position.set(p.x+.45,model.position.y+.72,p.z+19.5);
                camera.lookAt(p.x,model.position.y+.15,p.z-24.0);
              }else{
                camera.position.set(p.x-.34,model.position.y+2.74,p.z-29.58);
                camera.lookAt(p.x-.02,model.position.y+2.40,p.z-31.18);
              }
            }else if(data.an124HighDef){
              if(interior){
                camera.position.set(p.x+.35,model.position.y-.15,p.z+7.5);
                camera.lookAt(p.x,model.position.y-1.05,p.z-25.2);
              }else{
                camera.position.set(p.x-.38,model.position.y+2.68,p.z-23.38);
                camera.lookAt(p.x-.02,model.position.y+2.16,p.z-24.85);
              }
            }else if(data.f16HighDef){
              camera.position.set(p.x,model.position.y+.84,p.z-h*.420);
              camera.lookAt(p.x,model.position.y+.54,p.z-h*.422-.72);
            }else if(data.f14HighDef){
              camera.position.set(p.x,model.position.y+.96,p.z-5.20);
              camera.lookAt(p.x,model.position.y+.70,p.z-6.50);
            }else if(data.fa18HighDef){
              camera.position.set(p.x,model.position.y+.90,p.z-4.81);
              camera.lookAt(p.x,model.position.y+.66,p.z-6.10);
            }else if(profile.id==='b773'&&!interior){
              camera.position.set(p.x-.72,model.position.y+data.radius*.17+.60,p.z-h*.56+1.20);
              camera.lookAt(p.x-.38,model.position.y+data.radius*.17+.14,p.z-h*.56-1.31);
            }
          }
        }
      }
      const night=profile.role&&inspection==='night';
      if(night){
        ambient.intensity=.05;sunlight.intensity=.012;
        scene.environment=null;scene.background.setHex(0x030812);
      }else if(previewNight){
        scene.environment=(typeof window!=='undefined'&&window.SkyboundGTA6Visuals?.getActiveEnvMap?.())||environment;
        activeDay=setEnvironment();
      }
      previewNight=Boolean(night);
      if(hangarMode&&model.visible&&inspection!=='belly'){
        placeGroundShadow(aircraftShadow,p.x,p.z,airport.elevation,0,
          profile.geometry[2]*2.12,profile.geometry[0]*2.15,0);
      }
    }
    const px=flight?.x??0,pz=flight?.z??0;
    const airportQuality=renderingQuality();
    const surroundingsRange=airportQuality==='ultra'?10000:airportQuality==='high'?7000:4300;
    let closestUnbuilt=null;
    let closestUnbuiltDistance=surroundingsRange;
    let fieldDistance=6500;
    fieldSize.value.set(0,0);
    for(const item of airportGroups){
      const {group,airport,local}=item;
      const vis=!hangarMode&&(Math.hypot(px-airport.x,pz-airport.z)<24000||!flight&&planPreviewAirport===airport);
      group.visible=vis;
      if(!vis){
        if(!hangarMode){
          if(typeof releaseAirportSurroundings==='function')releaseAirportSurroundings(item,airportDetails);
          releaseMappedPavement(item);
          if(typeof releaseAirportModel==='function')releaseAirportModel(item);
        }
        continue;
      }
      if(renderer.instrumentOnly) continue;
      if(!item.runwaysBuilt){
        addAdditionalRunways(group,airport);
        item.runwaysBuilt=true;
      }
      const distance=Math.hypot(camera.position.x-airport.x,camera.position.y-airport.elevation,camera.position.z-airport.z);
      if(!airport.carrier&&!local&&distance<fieldDistance){
        fieldDistance=distance;
        fieldAxis.value.set(airport.x,airport.z,Math.cos(airport.heading),Math.sin(airport.heading));
        fieldSize.value.set(airport.width*.5,airport.length*.5);
      }
      if(distance>surroundingsRange+1800&&typeof releaseAirportSurroundings==='function')releaseAirportSurroundings(item,airportDetails);
      updateAirportModel(item,distance,airportQuality,camera.position,activeDay);
      updateMappedPavement(item,distance,airportQuality,camera.position,terrainHeight);
      if(!local && !item.surroundingsBuilt && distance<closestUnbuiltDistance){
        closestUnbuilt=item;
        closestUnbuiltDistance=distance;
      }
    }
    if(closestUnbuilt && typeof createAirportSurroundings==='function' && typeof naturalTreeCrown==='function'){
      const item=closestUnbuilt;
      item.surroundingsBuilt=true;
      item.surroundings=createAirportSurroundings(item.group,item.airport,item.layout);
      item.surroundings.terminalDetails.visible=!item.closeModel?.visible&&!item.mappedTerminals;
      item.surroundings.towerDetails.visible=!item.closeModel?.visible&&!item.towerReferenced;
      airportDetails.push(item.surroundings);
    }
    // 3D Glowing Approach Glideslope Tunnel (8 emerald guide gates + chasing Rabbit strobe) & Live Approach Coach
    const coachEl=byId('approachCoach');
    if(flight&&!flight.ground&&!hangarMode&&!flight.finished&&!flight.aircraft?.helicopter){
      // Pick destination if within 18km, else nearest airport within 16km when below 2600m AGL
      let apTarget=flight.destination;
      let apDist=apTarget?Math.hypot(px-apTarget.x,pz-apTarget.z):Infinity;
      if(apDist>18000){
        for(const cand of airports){
          if(cand.shortField&&!flight.aircraft.shortField) continue;
          const d=Math.hypot(px-cand.x,pz-cand.z);
          if(d<apDist){ apDist=d; apTarget=cand; }
        }
      }
      if(apTarget&&apDist<18000&&!apTarget.carrier){
        const frame=runwayCoordinates(px,pz,apTarget);
        const halfLen=apTarget.length*0.5;
        // Choose approach end based on which side of the runway the aircraft is approaching from
        const signEnd=frame.along>0?1:-1;
        const distToThresh=Math.max(0,Math.abs(frame.along)-halfLen);
        const onApproachSide=distToThresh<14500&&Math.abs(frame.cross)<5200;
        approachTunnelGroup.visible=onApproachSide;
        if(onApproachSide){
          approachTunnelGroup.position.set(apTarget.x,apTarget.elevation,apTarget.z);
          approachTunnelGroup.rotation.y=-apTarget.heading;
          const slopeTan=Math.tan(3.1*Math.PI/180);
          let highlighted=false;
          for(let gi=0;gi<apGateMeshes.length;gi++){
            const gm=apGateMeshes[gi], gd=gm.userData.dist;
            const zLocal=-signEnd*(halfLen+gd);
            const yLocal=14+gd*slopeTan;
            gm.position.set(0,yLocal,zLocal);
            gm.visible=gd>distToThresh-260;
            const isNext=!highlighted&&gm.visible;
            if(isNext) highlighted=true;
            const useMat=isNext?apGateNextMat:apGateMat;
            for(const b of gm.userData.bars) b.material=useMat;
          }
          // Chasing white Rabbit approach strobe racing toward runway threshold!
          const rabbitFrac=1-((performance.now()*0.0014)%1);
          const rDist=60+rabbitFrac*480;
          rabbitStrobe.position.set(0,2.2,-signEnd*(halfLen+rDist));
          rabbitStrobe.visible=true;
        }
        if(coachEl){
          const showCoach=distToThresh<11500&&Math.abs(frame.cross)<3200&&(flight.y-apTarget.elevation)<1500;
          coachEl.hidden=!showCoach;
          if(showCoach){
            const idealAlt=Math.round(apTarget.elevation+14+distToThresh*Math.tan(3.1*Math.PI/180));
            const curAlt=Math.round(flight.y);
            const altDiff=curAlt-idealAlt;
            const targetKts=Math.round(flight.aircraft.approach||135);
            const curKts=Math.round((flight.speed||0)*knotsPerMps);
            let cue='✅ 完美下滑道 · 保持柔和接地';
            let tone='good';
            if(distToThresh<4500&&flight.gear===false){ cue='⚠ 請按 G 放下起落架！'; tone='warn'; }
            else if(curKts>targetKts+32){ cue='⬇ 速度偏快 · 收油門／按空白減速'; tone='warn'; }
            else if(altDiff>85){ cue='⬇ 高度偏高 · 壓鼻緩降對準綠框'; tone='high'; }
            else if(altDiff<-55&&distToThresh>400){ cue='⬆ 高度偏低 · 補油門拉升回綠框'; tone='warn'; }
            else if(Math.abs(frame.cross)>85){ cue=(frame.cross*signEnd>0?'⬅ 略偏右':'➡ 略偏左')+' · 微調對準中線'; tone='high'; }
            const txt=`🛬 進場 ${apTarget.name||apTarget.code} · 距跑道 ${(distToThresh/1000).toFixed(1)} km · 建議高 ${idealAlt}m / 速 ${targetKts}kt · ${cue}`;
            if(coachEl.textContent!==txt){
              coachEl.textContent=txt;
              coachEl.dataset.tone=tone;
            }
          }
        }
      }else{
        approachTunnelGroup.visible=false;
        if(coachEl) coachEl.hidden=true;
      }
    }else{
      approachTunnelGroup.visible=false;
      if(coachEl) coachEl.hidden=true;
    }
    if(!flight&&previewInspection.startsWith('tour-')){
      models.forEach(model=>{model.visible=false;if(model.userData.cabin)model.userData.cabin.visible=false;});
      const tour=previewInspection;
      const airport=planPreviewAirport||selectedAirport('departure');
      if(tour==='tour-terminal'||tour==='tour-runway'||tour==='tour-landside'){
        const apron=airport.apron, half=airport.length/2;
        const terminal=tour==='tour-terminal';
        const landside=tour==='tour-landside';
        const eye=landside?airportPoint(airport,155,apron+Math.sign(apron)*210):
          terminal?airportPoint(airport,-122,apron*.62):airportPoint(airport,-half+14,0);
        const target=landside?airportPoint(airport,25,apron+Math.sign(apron)*98):
          terminal?airportPoint(airport,65,jetwayWalls.get(airport.code)):airportPoint(airport,-half+300,0);
        camera.position.set(eye.x,airport.elevation+(landside?32:terminal?27:21),eye.z);
        camera.up.set(0,1,0);
        camera.lookAt(target.x,airport.elevation+(landside?4:terminal?5:0),target.z);
      }else{
        const tours={
          'tour-apron':[25.0652,121.5507,28,25.0646,121.5527,10],
          'tour-river':[25.0787,121.5531,280,25.0742,121.5475,12],
          'tour-city':[25.0262,121.5534,650,25.0351,121.5649,190],
          'tour-glass':[25.0377,121.5622,160,25.0396,121.5642,95],
          'tour-downtown':[25.0401,121.5047,550,25.0470,121.5160,85],
          'tour-kualalumpur':[3.148,101.697,750,3.158,101.710,130],
          'tour-jakarta':[-6.187,106.813,650,-6.173,106.826,90],
          'tour-woods':[25.1122,121.5770,34,25.1132,121.5777,12]
        };
        const t=tours[tour],eye=geoPoint(t[0],t[1]),target=geoPoint(t[3],t[4]);
        camera.position.set(eye.x,terrainHeight(eye.x,eye.z)+t[2],eye.z);
        camera.up.set(0,1,0);
        camera.lookAt(target.x,terrainHeight(target.x,target.z)+t[5],target.z);
        if(tour==='tour-kualalumpur'||tour==='tour-jakarta')updateTerrain(eye.x,eye.z);
      }
    }
    const viewerX=flight?.x??selectedAirport('departure').x;
    const viewerZ=flight?.z??selectedAirport('departure').z;
    for(const detail of airportDetails)detail.update(camera.position.x,camera.position.z,activeDay,renderingQuality());
    taipeiCity.root.visible=!hangarMode;
    if(!renderer.instrumentOnly&&!hangarMode&&(!inMenuIdle||render.menuWarmDone<=1))taipeiCity.update(dt,camera.position.x,camera.position.z,
      renderingQuality(),activeDay,byId('weather').value==='wet'||byId('weather').value==='storm',paused||Boolean(replay));
    taiwanCity.root.visible=!hangarMode;
    if(!renderer.instrumentOnly&&!hangarMode&&(!inMenuIdle||render.menuWarmDone<=1))taiwanCity.update(dt,camera.position.x,camera.position.z,
      renderingQuality(),activeDay,byId('weather').value==='wet'||byId('weather').value==='storm');
    groundDetail.root.visible=!hangarMode;
    if(!renderer.instrumentOnly&&!hangarMode)groundDetail.update(camera.position.x,camera.position.y,camera.position.z,activeDay,renderingQuality());
    realWorldCorridors.root.visible=!hangarMode;
    if(!renderer.instrumentOnly&&!hangarMode)realWorldCorridors.update(camera.position.x,camera.position.z,dt,activeDay,renderingQuality());
    worldCity.root.visible=!hangarMode;
    if(!renderer.instrumentOnly&&!hangarMode)worldCity.update(dt,camera.position.x,camera.position.z,
      renderingQuality(),activeDay,byId('weather').value==='wet'||byId('weather').value==='storm');
    globalScenery.root.visible=!hangarMode;
    if(!renderer.instrumentOnly&&!hangarMode)globalScenery.update(camera.position.x,camera.position.z,renderingQuality(),activeDay,dt);
    blocks.visible=!(detailedScenery&&sceneryLayers.visible)&&!(taiwanCity.stats?.ready||worldCity.stats?.ready);
    cityWall.emissiveIntensity=(1-activeDay)*.85;
    sunlight.target.position.set(viewerX,model.position.y,viewerZ);
    sunlight.position.copy(sunlight.target.position).add(sunDirection);
    if(renderer.shadowMap.enabled&&activeDay>.18&&!hangarMode) aircraftShadow.visible=false;
    if(sceneryBuild&&(touchControls.mode.value==='desktop'||renderingQuality()!=='low')){
      const budget=performance.now()+1.8;
      try{
        do {
          if(sceneryBuild.next().done){sceneryBuild=null;break;}
        }while(performance.now()<budget);
      }catch(error){sceneryUnavailable(error);}
    }
    if(detailedScenery&&sceneryLayers.visible&&!hangarMode&&(!inMenuIdle||render.menuWarmDone<=1)){
      const {x,y,z}=camera.position;
      const heightAboveGround=y-renderedGround(x,z);
      const groundTraffic=heightAboveGround<1500;
      detailedScenery.plants.update(x,z,renderingQuality(),heightAboveGround<3200,(taipeiCity.stats?.maskRevision??0)+(taiwanCity.stats?.maskRevision??0)+(worldCity.stats?.maskRevision??0));
      detailedScenery.region.update(x,z,renderingQuality(),dt,activeDay,groundTraffic);
      detailedScenery.taipei.update(dt,viewerX,viewerZ,activeDay,byId('weather').value==='wet',
        paused||Boolean(replay),renderingQuality(),groundTraffic);
    }
    airlinerDetails[profile.id]?.update(flight,now,flight?activeDay:previewInspection==='night'?0:1);
    flightAudio.update(flight,cameraMode===1,audioEnabled&&!paused);
    glassCanvas.style.opacity=cockpitActive()&&profile.role==='fighter'?'0':'1';
    const panelView=cockpitActive()&&cockpitView.preset===(twoSeats(profile)?2:1);
    const speedWarp=flight&&!cockpitActive()&&!hangarMode?clamp(((flight.speed||0)-32)/240,0,1)*9.5+(flight.boost&&flight.power>.88?2.5:0):0;
    let viewFov=cockpitActive()?clamp((panelView?54:70)+cockpitView.zoom,34,88):
      !flight&&['panel','night'].includes(previewInspection)?82:63+speedWarp;
    if(hangarMode&&model.visible&&previewInspection!=='cargoDoor'){
      const [half,,span]=profile.geometry;
      const halfWidth=['nose','tail'].includes(previewInspection)?span:Math.max(half,span);
      const distance=camera.position.distanceTo(model.position);
      viewFov=clamp(2*Math.atan(halfWidth/(distance*camera.aspect*.67))/rad,24,104);
    }
    if(hangarMode) viewFov=clamp(2*Math.atan(Math.tan(viewFov*rad/2)/hangarZoom)/rad,19,115);
    if(model.userData.closeDetails){
      const distance=Math.max(1,camera.position.distanceTo(model.position));
      const apparentSize=innerHeight*model.userData.half/(distance*Math.tan(viewFov*rad/2));
      model.userData.closeDetails.visible=hangarMode||apparentSize>145;
    }
    const targetNear=cockpitActive()||(!flight&&['panel','night','cabin'].includes(previewInspection))?0.14:0.6;
    if(Math.abs(camera.fov-viewFov)>0.02||camera.near!==targetNear){camera.fov=viewFov;camera.near=targetNear;camera.updateProjectionMatrix();}
    drawMouseYoke();
    updateTaiwanOverview(flight);
    drawAirportLabel(flight);
    drawMissionSkyGates(flight,now);
    const weather=byId('weather').value;
    scene.fog.density=weather==='storm'?.00035:weather==='fog'?.00064:weather==='wet'?.000065:
      THREE.MathUtils.lerp(.000030,.0000055,clamp(((flight?.y||0)-2000)/6200,0,1));
    terrainHorizonUniforms.camXZ.value.set(camera.position.x,camera.position.z);
    terrainHorizonUniforms.color.value.copy(scene.fog.color);
    if(!flight) horizonSkirt.position.set(camera.position.x,horizonSkirt.position.y,camera.position.z);
    seaRayUniforms.skyTime.value+=dt;
    if(renderer.instrumentOnly&&flight){
      camera.position.set(flight.x,flight.y+1.4,flight.z);
      camera.rotation.set(flight.pitch,-flight.heading,-flight.bank,'YXZ');
      renderer.draw(flight,camera,approachGates,activeDay);
    }else if(!renderer.instrumentOnly){
      atmosphericSky.update(camera,dt,renderingQuality());
      cumulusField.update(camera.position,dt,activeDay,weather,!hangarMode&&!overviewActive&&renderingQuality()!=='low');
      if(typeof window!=='undefined'&&window.SkyboundGTA6Visuals?.update){
        const geModeNow=Boolean(window.SkyboundGroundExplorer?.getMode&&window.SkyboundGroundExplorer.getMode()!=='flight');
        window.SkyboundGTA6Visuals.update({
          renderer,camera,sunlight,sunDirection,scene,flight,dt,weather,
          quality:renderingQuality(),hangarMode,overviewActive,
          geActive:geModeNow,viewerX,viewerY:model.position.y,viewerZ
        });
        if(window.SkyboundRoadUnfolds?.update){
          const camX=geModeNow?camera.position.x:viewerX;
          const camY=geModeNow?camera.position.y:model.position.y;
          const camZ=geModeNow?camera.position.z:viewerZ;
          const groundYNow=renderedGround(camX,camZ);
          window.SkyboundRoadUnfolds.update({
            dt,geActive:geModeNow,
            agl:Math.max(0,camY-groundYNow),
            viewerX:camX,viewerY:camY,viewerZ:camZ,weather
          });
        }
      }
    }
    crashVFX.update(dt,renderedGround);
    aeroFX.update(dt);
    if(flight) contrailVFX.update(flight,dt,now);
    if(flight&&typeof transonicVFX!=='undefined') transonicVFX.update(flight,dt,flightSpeeds(flight));
    tacticalView.render(flight,dt,now,qualitySelect.value==='low'||touchControls.mode.value==='mobile');
    if(typeof weatherStorm!=='undefined'){
      if(!stormRainMesh&&typeof THREE!=='undefined'){
        stormRainMesh=weatherStorm.createRainMesh(THREE);
        if(stormRainMesh) scene.add(stormRainMesh);
      }
      const inRain=(weather==='storm'||weather==='wet')&&!renderer.instrumentOnly&&!hangarMode;
      if(stormRainMesh){
        stormRainMesh.visible=inRain;
        if(inRain) weatherStorm.updateRainMesh(stormRainMesh,camera.position,dt,flight?.speed||0,{vx:flight?.vx||0,vy:flight?.vy||0,vz:flight?.vz||0,windX:flight?.wind?.x||0,windZ:flight?.wind?.z||0,intensity:weather==='storm'?1.0:0.48});
      }
      if(weather==='storm'){
        weatherStorm.stepLightning(dt,camera.position);
        if(weatherStorm.state.lightning.flashActive){
          ambient.intensity+=weatherStorm.state.lightning.flashIntensity*1.8;
          scene.background.set('#0b141e').lerp(_rColorA.setHex(0xd0e4ff),weatherStorm.state.lightning.flashIntensity*.88);
        }
      }
      const rainCanvas=byId('cockpitRainCanvas');
      if(rainCanvas){
        const showRainCanvas=cockpitActive()&&(weather==='storm'||weather==='wet');
        rainCanvas.hidden=!showRainCanvas;
        if(showRainCanvas){
          if(rainCanvas.width!==window.innerWidth||rainCanvas.height!==window.innerHeight){
            rainCanvas.width=window.innerWidth;
            rainCanvas.height=window.innerHeight;
          }
          weatherStorm.stepWipers(dt);
          weatherStorm.renderCockpitWindshield(rainCanvas,flight?flightSpeeds(flight).ias*1.94384:0,dt);
        }
      }
      if(typeof cockpitEnhancements!=='undefined'&&model){
        cockpitEnhancements.updateCockpitLighting(model,activeDay,time);
      }
      if(typeof airportInfrastructure!=='undefined'){
        airportInfrastructure.update(camera.position,activeDay<.35,dt,airportQuality,!hangarMode);
      }
      if(typeof SkyboundWorldBridges!=='undefined'){
        SkyboundWorldBridges.update(camera.position,activeDay<.35,!hangarMode);
      }
      if(typeof carrierOps!=='undefined'){
        carrierOps.updateVisibility?.(camera.position,!hangarMode);
      }
      const geActiveNow=typeof window!=='undefined'&&window.SkyboundGroundExplorer&&window.SkyboundGroundExplorer.getMode&&window.SkyboundGroundExplorer.getMode()!=='flight';
      if(!hangarMode&&(flight||geActiveNow||inspectionMode)&&Math.abs(camera.position.x)<320000&&Math.abs(camera.position.z)<420000&&(camera.position.y<3200||(camera.position.y-renderedGround(camera.position.x,camera.position.z))<2200)){
        const twLonLat=(lon,lat)=>geoPoint(lat,lon);
        const geActive=typeof window!=='undefined'&&window.SkyboundGroundExplorer&&window.SkyboundGroundExplorer.getMode&&window.SkyboundGroundExplorer.getMode()!=='flight';
        const movedNear=((camera.position.x-lastNearRefreshX)**2+(camera.position.z-lastNearRefreshZ)**2)>120*120;
        const doNearRefresh=now>=nextNearRefreshAt||movedNear;
        if(doNearRefresh){
          nextNearRefreshAt=now+300;
          lastNearRefreshX=camera.position.x;
          lastNearRefreshZ=camera.position.z;
        }
        if(typeof SkyboundTaiwanN1Freeway!=='undefined'&&camera.position.y<2600){
          if(doNearRefresh)SkyboundTaiwanN1Freeway.refreshNear(scene,camera.position.x,camera.position.z,twLonLat,renderedGround,prepareCityTile);
          if(!geActive)SkyboundTaiwanN1Freeway.updateTraffic(dt,camera.position.x,camera.position.z);
        }
        if(doNearRefresh&&typeof SkyboundTaiwanRoads!=='undefined'){
          SkyboundTaiwanRoads.ensureNlscLoaded?.(twLonLat,renderedGround);
          SkyboundTaiwanRoads.refreshNear(scene,camera.position.x,camera.position.z,twLonLat,renderedGround);
        }
        if(typeof SkyboundTaiwanScenic!=='undefined'){
          if(doNearRefresh)SkyboundTaiwanScenic.refreshNear(scene,camera.position.x,camera.position.z,twLonLat,renderedGround,activeDay<.35);
          if(!geActive)SkyboundTaiwanScenic.updateEffects(dt,null);
        }
        if(doNearRefresh&&typeof SkyboundInteractiveLandmarks!=='undefined'){
          SkyboundInteractiveLandmarks.refreshNear(scene,camera.position.x,camera.position.z,twLonLat,renderedGround);
        }
      }
      if(typeof cockpitElectrical!=='undefined'){
        cockpitElectrical.update(dt,flight);
      }
      if(typeof supermaneuverGforce!=='undefined'){
        supermaneuverGforce.update(flight,dt);
      }
    }
    for(const {palsGroup,updateRabbit} of airportPals){
      palsGroup.visible=!hangarMode && camera.position.distanceToSquared(palsGroup.position)<18000**2;
      if(palsGroup.visible)updateRabbit(flight?.elapsed??0);
    }
    updateDownloadedCarrierParts(model);
    if(overviewActive) taiwanOverview.draw(renderer,flight);
    else if(recoveryProfile){
      // Keep the runway, terrain and active aircraft; defer surrounding scenery.
      const saved=[];
      function skip(o){if(o?.visible){saved.push(o);o.visible=false;}}
      skip(sceneryLayers);
      skip(blocks);
      for(const item of airportGroups){
        if(!item.group.visible)continue;
        if(Math.hypot(item.airport.x-camera.position.x,item.airport.z-camera.position.z)>8500)skip(item.group);
        else skip(item.surroundings?.root);
      }
      const env=scene.environment;
      scene.environment=null;
      try{renderer.render(scene,camera);}
      finally{scene.environment=env;for(const o of saved)o.visible=true;}
    }else renderer.render(scene,camera);
    if(!renderer.instrumentOnly){
      window.SkyboundPerf?.recordFrame?.(renderer,dt*1000,now,qualitySelect.value);
    }
  }
  let tacticalSelection='radar';
  for(const [id,mission] of Object.entries(tacticalScenarios)){
    const card=document.createElement('button');
    const name=document.createElement('strong'), details=document.createElement('small'), brief=document.createElement('small');
    name.textContent=mission.name;
    details.textContent=mission.difficulty+' · '+mission.minutes+' 分 · '+mission.base+' 金幣';
    brief.textContent=(id==='intercept'?'跑道起飛':'空中開始')+' · '+mission.brief;
    card.type='button';
    card.dataset.scenario=id;
    card.setAttribute('aria-pressed',String(id===tacticalSelection));
    card.append(name,details,brief);
    card.onclick=()=>{
      tacticalSelection=id;
      for(const option of byId('tacticalCards').children) option.setAttribute('aria-pressed',String(option===card));
      drawPlan();
    };
    byId('tacticalCards').append(card);
  }
  const tacticalView=createTacticalView(scene,camera,{
    paused:()=>paused,
    retry:()=>start(false,true),
    menu,
    activateAudio:()=>{if(audioEnabled) flightAudio.start();},
    sound:frequency=>{if(audioEnabled) flightAudio.effect(frequency,.18);},
    radarSound:phase=>{if(audioEnabled) flightAudio.radarTone(phase);},
    replayPlane:([x,y,z,heading,pitch,bank],inside)=>{
      const model=aircraftModel(flight.aircraft);
      model.visible=!inside;
      model.position.set(x,y,z);
      model.rotation.set(pitch,-heading,-bank,'YXZ');
    }
  });
  const rtToggle=byId('rtLighting');
  if(rtToggle){
    try{const savedRt=localStorage.getItem('skybound.rtLighting');rtToggle.checked=savedRt!=='0';}catch{rtToggle.checked=true;}
    rtToggle.addEventListener('change',()=>{
      try{localStorage.setItem('skybound.rtLighting',rtToggle.checked?'1':'0');}catch{}
      activeDay=setEnvironment();
      rtToggle.blur();
    });
  }
  const deckTimeBtn=byId('deckTimeBtn'),deckKeysBtn=byId('deckKeysBtn'),deckKeyDrawer=byId('desktopKeyDrawer');
  const deckEl=byId('desktopControlDeck');
  if(deckEl){
    deckEl.addEventListener('click',e=>{
      const btn=e.target.closest('button[data-code]');
      if(btn){
        dispatchEvent(new KeyboardEvent('keydown',{code:btn.dataset.code,bubbles:true}));
        setTimeout(()=>dispatchEvent(new KeyboardEvent('keyup',{code:btn.dataset.code,bubbles:true})),90);
        btn.blur();
      }
    });
    if(deckTimeBtn){
      const cycle=['13:00','17:45','21:30'],labels=['☀ 日間','🌅 黃昏','🌙 夜航'];
      deckTimeBtn.addEventListener('click',()=>{
        const cur=byId('time').value||'13:00';
        const idx=(cycle.findIndex(t=>t.slice(0,2)===cur.slice(0,2))+1)%cycle.length;
        byId('time').value=cycle[idx];
        activeDay=setEnvironment();
        deckTimeBtn.textContent=labels[idx];
        deckTimeBtn.setAttribute('aria-pressed',String(idx===2));
        deckTimeBtn.blur();
      });
    }
    if(deckKeysBtn&&deckKeyDrawer){
      deckKeysBtn.addEventListener('click',()=>{
        deckKeyDrawer.hidden=!deckKeyDrawer.hidden;
        deckKeysBtn.setAttribute('aria-pressed',String(!deckKeyDrawer.hidden));
        deckKeysBtn.blur();
      });
    }
  }
  drawPlan();showLog();updateReplayButton();activeDay=setEnvironment();
  if(typeof window!=='undefined'){
    window.__skyboundSyncWallet=updateAirlinePlan;
    window.__skyboundEndFlight=menu;
    window.__skyboundStartFlight=start;
    window.SkyboundUnifiedMap?.setCallbacks?.({
      onWaypointsChange:wps=>{
        const wpEl=byId('waypoints');
        if(wpEl){
          wpEl.value=(wps||[]).map(w=>Number(w.lat).toFixed(4)+','+Number(w.lon).toFixed(4)).join('\n');
          if(!flight) drawPlan();
        }
        if(flight&&Array.isArray(wps)&&wps.length){
          const dest=flight.destination||selectedAirport('destination');
          flight.route=[...wps.map((w,idx)=>({x:w.x??geoPoint(w.lat,w.lon).x,z:w.z??geoPoint(w.lat,w.lon).z,y:(dest?.elevation||0)+800,name:w.name||('WP'+(idx+1))})),...(dest?regionalRoute(flight.departure||dest,dest).slice(-2):[])];
          flight.waypoint=0;
        }
      },
      onSelectAirport:ap=>{
        if(!ap) return;
        if(flight){setDirectToAirport(ap);}
        else if(byId('destination')){byId('destination').value=ap.code;drawPlan();}
      }
    });
    window.SkyboundTutorial?.addListener?.((ev,tutState)=>{
      if(ev==='stage_started'){
        if(byId('lesson')) byId('lesson').value='free';
        const acEl=byId('aircraft');
        if(acEl&&(!acEl.value||selectedAircraft()?.role==='fighter'||!aircraftUnlocked(selectedAircraft()))){
          if([...acEl.options].some(o=>o.value==='c172s')) acEl.value='c172s';
        }
        if(byId('startType')) byId('startType').value=tutState?.recommendedStart||'runway';
        if(byId('departure')&&!byId('departure').value) byId('departure').value='RCSS';
        if(byId('destination')&&!byId('destination').value) byId('destination').value='RCTP';
        start(false);
      }
    });
    const recoverViewportNoBlackScreen=()=>{
      render.menuWarmDone=0;
      scheduleOrientationResize();
      const geOpen=window.SkyboundGroundExplorer?.getMode?.()&&window.SkyboundGroundExplorer.getMode()!=='flight';
      if(!flight&&!hangarMode&&!inspectionMode&&!geOpen&&byId('plan')&&byId('plan').hidden){
        byId('plan').hidden=false;
      }
    };
    addEventListener('fullscreenchange',recoverViewportNoBlackScreen);
    addEventListener('webkitfullscreenchange',recoverViewportNoBlackScreen);
    addEventListener('popstate',()=>{
      if(window.SkyboundPhotoMode?.isActive?.()){window.SkyboundPhotoMode.close();return;}
      if(window.SkyboundStudioGarage?.isOpen?.()){window.SkyboundStudioGarage.close();return;}
      if(hangarMode||inspectionMode){closeInspection();recoverViewportNoBlackScreen();return;}
      if(window.SkyboundOW20UI?.getState?.()?.drawerTab){window.SkyboundOW20UI.closeDrawer();return;}
      recoverViewportNoBlackScreen();
    });
    window.__skyboundSceneContext={
      get scene(){return scene;},
      get camera(){return camera;},
      get renderer(){return renderer;},
      get flight(){return flight;},
      isPaused:()=>paused,
      setPaused:v=>{paused=Boolean(v);showTouchPause(paused);},
      setEnvironment:()=>{activeDay=setEnvironment();return activeDay;},
      openHangar:()=>openInspection(true),
      closeInspection
    };
    window.__skyboundGlassReadouts=glassReadouts;
    const syncOw20Ui=()=>{
      window.SkyboundOW20UI?.init?.({glassReadouts});
      window.SkyboundOW20UI?.syncFromLegacy?.();
    };
    syncOw20Ui();
    if(typeof document!=='undefined'&&document.readyState==='loading'){
      document.addEventListener('DOMContentLoaded',syncOw20Ui,{once:true});
    }
    if(typeof setTimeout==='function') setTimeout(syncOw20Ui,0);
    window.SkyboundBoot?.init?.({
      onSafeMode:()=>{qualitySelect.value='low';qualitySelect.onchange?.();},
      onStart2D:()=>{const u=new URL(location.href);u.searchParams.set('mode','2d');location.replace(u.href);}
    });
  }
  byId('time').addEventListener('change',()=>{activeDay=setEnvironment();});
  byId('weather').addEventListener('change',()=>{activeDay=setEnvironment();});
  requestAnimationFrame(render);
  if(typeof window!=='undefined'&&window.SkyboundBoot?.markReady){
    window.SkyboundBoot.markReady();
  }else{
    byId('startupNotice').style.display='none';
    byId('startupNotice').hidden=true;
  }
  syncSceneryMode();
  if(autoStart2DRunway&&!flight){
    if(byId('lesson')) byId('lesson').value='free';
    if(byId('startType')) byId('startType').value='runway';
    start(false);
  }
  if(typeof window!=='undefined'&&window.SkyboundQAPresets?.checkUrlAutoRun){
    setTimeout(()=>window.SkyboundQAPresets.checkUrlAutoRun(),120);
  }
}









