'use strict';
const CONTROL_MODES = Object.freeze({
  simple: Object.freeze({
    id: 'simple',
    label: '簡易',
    description: '自動回正與協調轉向輔助，操控更柔和穩定',
    sensitivity: 0.68,
    deadzone: 0.14,
    keepBank: false,
    autoLevel: true,
    autoCoordination: true,
    attitudeAssist: true,
    expo: 0.62,
    maneuverScale: 0.85
  }),
  standard: Object.freeze({
    id: 'standard',
    label: '標準',
    description: '平衡手感與自動微幅回正，適合大多數飛行課目',
    sensitivity: 0.78,
    deadzone: 0.12,
    keepBank: false,
    autoLevel: true,
    autoCoordination: true,
    attitudeAssist: false,
    expo: 0.42,
    maneuverScale: 1.0
  }),
  pro: Object.freeze({
    id: 'pro',
    label: '專業',
    description: '完整手動滾轉與方向舵權限，關閉自動回正與協調輔助',
    sensitivity: 0.95,
    deadzone: 0.06,
    keepBank: true,
    autoLevel: false,
    autoCoordination: false,
    attitudeAssist: false,
    expo: 0.22,
    maneuverScale: 1.15
  })
});

function normalizeControlMode(mode){
  return Object.hasOwn(CONTROL_MODES, mode) ? mode : 'standard';
}

const defaultControls=Object.freeze({
  version:4,deadzone:.12,sensitivity:.78,invert:true,
  mouse:false,keepBank:false,throttleKeys:'KeyW,KeyS',mode:'standard'
});

function upgradeControls(saved){
  const controls={...defaultControls,...saved,version:4};
  // Apply the requested new pitch default once; later player choices stay saved.
  if(!saved?.version||saved.version<4) controls.invert=true;
  const gain=Number(controls.sensitivity);
  controls.sensitivity=Number.isFinite(gain)?Math.max(.2,Math.min(1,gain)):.55;
  if(!saved?.version||saved.version<3) controls.sensitivity=Math.min(.55,controls.sensitivity);
  const deadzone=Number(controls.deadzone);
  controls.deadzone=Number.isFinite(deadzone)?Math.max(0,Math.min(.35,deadzone)):.12;
  controls.mode=normalizeControlMode(controls.mode);
  return controls;
}

function applyModeProfile(controls, mode){
  const key = normalizeControlMode(mode);
  const preset = CONTROL_MODES[key];
  return {
    ...upgradeControls(controls),
    mode: key,
    sensitivity: preset.sensitivity,
    deadzone: preset.deadzone,
    keepBank: preset.keepBank
  };
}

function gamepadAxis(value,deadzone,expo){
  if(!Number.isFinite(value)) return 0;
  const dz=Number.isFinite(deadzone)?Math.max(0,Math.min(.45,deadzone)):.12;
  const magnitude=Math.max(0,Math.min(1,(Math.abs(value)-dz)/(1-dz)));
  const e=Number.isFinite(expo)?Math.max(0,Math.min(1,expo)):.65;
  return Math.sign(value)*((1-e)*magnitude+e*magnitude*magnitude);
}

function manualAxes(raw,controls){
  const bounded=value=>Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;
  return {
    pitch:bounded(raw?.pitch)*(controls?.invert?-1:1),
    roll:bounded(raw?.roll),
    rudder:bounded(raw?.rudder)
  };
}

function smoothControls(f,input,dt){
  if(!Number.isFinite(dt)||dt<=0) return {...input};
  const previous=f.manualControls??={pitch:0,roll:0,rudder:0};
  const heavy=(f.aircraft?.mass||1040)>20000;
  const fighter=f.aircraft?.role==='fighter'&&!f.ground&&!f.hold&&!f.gear&&!f.flaps;
  const modeFactor=input?.mode==='simple'?1.18:input?.mode==='pro'?.78:1;
  const rampPitch=((fighter?.12:heavy?.36:.14)*modeFactor)/Math.max(.2,input?.response||.55);
  const rampSteer=((f.ground?(heavy?.10:.06):(fighter?.06:heavy?.16:.08))*modeFactor)/Math.max(.35,input?.response||.78);
  const filtered={...input};
  for(const name of ['pitch','roll','rudder']){
    const target=Number.isFinite(input?.[name])?input[name]:0;
    const returning=Math.abs(target)<Math.abs(previous[name])&&Math.sign(target)===Math.sign(previous[name])||target===0;
    const ramp=name==='pitch'?rampPitch:rampSteer;
    const time=returning?ramp*.5:ramp;
    previous[name]+=(target-previous[name])*(1-Math.exp(-dt/time));
    if(Math.abs(previous[name])<.00001) previous[name]=0;
    filtered[name]=previous[name];
  }
  return filtered;
}

const controlsExports={
  defaultControls,upgradeControls,gamepadAxis,manualAxes,smoothControls,
  CONTROL_MODES,normalizeControlMode,applyModeProfile
};
if(typeof module!=='undefined') module.exports=controlsExports;
if(typeof window!=='undefined'){
  Object.assign(window,controlsExports);
  window.SkyboundControls=controlsExports;
}
