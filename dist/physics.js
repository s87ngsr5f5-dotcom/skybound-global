'use strict';
const trainer = Object.freeze({
  mass: 1040, wingArea: 16.2, power: 119000, inertia: [1650,2450,2850],
  cgOffset: .045, flapLift: [0,.17,.33], flapDrag: [0,.022,.057],
  gearHeight: 1.75, stallAngle: .28
});
const runway10 = Object.freeze({
  lat: 25+(4+10.535/60)/60, lon: 121+(33+9.085/60)/60,
  heading: 92.22*Math.PI/180, length:4000, width:90, elevation:4.11,
  referenceLength:2605, referenceWidth:60
});
const simTick = 1/120;
const knotsPerMps = 3600/1852;
const fastCruiseKmh = 2000; // Legacy fallback for unconfigured game aircraft.
const finite = (n, fallback=0) => Number.isFinite(n) ? n : fallback;
const isJetAircraft = (aircraft=trainer) => Boolean(aircraft && (aircraft.jet || (aircraft.thrust && !(Number.isFinite(aircraft.power) && aircraft.power > 0))));
function safeTerrainHeight(terrainFn, x, z, f){
  const sx = finite(x,0), sz = finite(z,0);
  let h = runway10.elevation;
  try {
    const raw = terrainFn(sx, sz);
    if (Number.isFinite(raw)) h = raw;
  } catch {}
  try {
    const visFn = typeof globalThis !== 'undefined' ? globalThis.__skyboundRenderedGround : null;
    if (typeof visFn === 'function' && !f?.skipRenderedGround) {
      const vis = visFn(sx, sz);
      if (Number.isFinite(vis)) {
        // Prevent wheels/belly from ever sinking beneath the rendered terrain triangles,
        // while keeping flat airport runway elevations exact within <= 0.02m.
        const apt = f?.ground ? (f.departure || f.destination) : null;
        if (apt && Math.abs(sx - apt.x) < (apt.length || 2400) * 0.65 && Math.abs(sz - apt.z) < (apt.length || 2400) * 0.65) {
          h = Math.max(h, Math.min(vis + 0.14, h + 0.35));
        } else {
          h = Math.max(h, vis + 0.04);
        }
      }
    }
  } catch {}
  return h;
}
function aircraftCruiseKmh(aircraft=trainer){
  if(aircraft.helicopter)return aircraft.cruiseKmh||Math.round((aircraft.rotation||60)*1.852*1.6);
  if(aircraft.cruiseKmh)return aircraft.cruiseKmh;
  if(isJetAircraft(aircraft))return Math.round((aircraft.cruiseMach||.78)*1062);
  return Math.round((aircraft.rotation||55)*1.852*(aircraft.retract?2.65:2.15));
}
function aircraftFastKmh(aircraft=trainer){
  if(aircraft.id==='c172s')return 800;
  if(aircraft.fastMaxKmh)return aircraft.fastMaxKmh;
  if(['sf16','f16v','fck1','m2000'].includes(aircraft.id))return 2000;
  if(aircraft.role==='fighter')return Math.round(Math.max(1600,(aircraft.maxMach||1.8)*1062)/10)*10;
  return Math.round(aircraftCruiseKmh(aircraft)*(isJetAircraft(aircraft)?1.7:1.5)/10)*10;
}
const displayKmh = mps => Math.round(mps*3.6);
const knotsToKmh = knots => Math.round(knots*1.852);
function atmosphere(height,temperatureOffset=0){
  const altitude=limit(height,0,20000);
  const standardTemperature=288.15-.0065*Math.min(altitude,11000);
  const pressure=101325*Math.pow(standardTemperature/288.15,5.25588)*
    Math.exp(-Math.max(0,altitude-11000)/6341.6);
  const temperature=standardTemperature+temperatureOffset;
  return {pressure,density:pressure/(287.05*temperature),sound:Math.sqrt(1.4*287.05*temperature)};
}
function flightWind(f){
  if(f.climbLesson){
    const strength=limit((f.y-1500)/7500,0,1);
    return {x:f.windVector.x*strength,z:f.windVector.z*strength};
  }
  return f.windVector||(f.departure?airportPoint({...f.departure,x:0,z:0},0,f.wind):worldRunway(0,f.wind));
}
function flightSpeeds(f){
  const wind=flightWind(f);
  const air=atmosphere(f.y,f.temperatureOffset);
  const tas=Math.hypot(f.vx-wind.x,f.vy-(wind.y||0),f.vz-wind.z);
  const mach=tas/air.sound;
  // Ideal pitot indication for subsonic flow. Use a dynamic-pressure approximation above Mach 1.
  const impact=air.pressure*(Math.pow(1+.2*mach*mach,3.5)-1);
  const ias=mach<=1?340.294*Math.sqrt(5*(Math.pow(1+impact/101325,2/7)-1)):
    tas*Math.sqrt(air.density/1.225);
  return {tas,ias,mach,gs:Math.hypot(f.vx,f.vz)};
}
// Game-only C172 IAS envelope. Rescale air-relative motion, preserving wind and direction.
function applyTrainerSpeedEnvelope(f){
  if(!f.fastCruise||f.ground||f.aircraft?.id!=='c172s')return null;
  const air=atmosphere(f.y,f.temperatureOffset),ias=800/3.6;
  const impact=101325*(Math.pow(1+.2*(ias/340.294)**2,3.5)-1);
  const mach=Math.sqrt(5*(Math.pow(1+impact/air.pressure,2/7)-1));
  const maxTas=mach<=1?mach*air.sound:ias/Math.sqrt(air.density/1.225);
  const wind=flightWind(f),x=f.vx-wind.x,y=f.vy-(wind.y||0),z=f.vz-wind.z,tas=Math.hypot(x,y,z);
  f.speedLimited=tas>maxTas;
  if(f.speedLimited){const r=maxTas/tas;f.vx=wind.x+x*r;f.vy=(wind.y||0)+y*r;f.vz=wind.z+z*r;return maxTas;}
  return null;
}
function cruiseMachTarget(f){
  if(f.fastCruise){
    const air=atmosphere(f.y,f.temperatureOffset);
    return (aircraftFastKmh(f.aircraft)+12)/(3.6*air.sound*Math.sqrt(air.density/1.225));
  }
  return f.aircraft.cruiseMach??.85;
}
function fastCruiseActive(f){
  return f.fastCruise&&!f.ground&&!f.spoilers&&(!f.hold?.climb||f.hold.levelOff)&&
    !['descent','final','rollout'].includes(f.hold?.stage);
}
// Game mode uses augmented pitch trim. Limit the effective CG
// pitching moment as dynamic pressure rises to retain pitch stability.
const fastTrimAuthority=q=>18000/Math.max(18000,q);
const pitchResponse=q=>limit(q/420,.22,1.8);
function fastLevelPitch(f,q,tas,verticalSpeed,pitchGain=1){
  const aircraft=f.aircraft;
  const weight=flightMass(f)*9.80665;
  const verticalThrust=(f.engineThrust||0)*Math.sin(f.pitch);
  const lift=(weight-verticalThrust)/Math.max(.55,Math.cos(f.bank));
  const cg=aircraft.cgOffset+(f.cargoState?.shift||0)*.18;
  const cgTrim=lift*cg*fastTrimAuthority(q)/(14500*pitchResponse(q)*pitchGain*aircraft.inertia[0]/1650);
  const path=Math.atan2(f.vy,Math.max(tas,1));
  return (lift/(Math.max(q,1)*aircraft.wingArea)-.27-aircraft.flapLift[f.flaps])/5.05-.036-cgTrim+
    path*.25+limit((verticalSpeed-f.vy)*.00055,-.045,.045);
}
function cruiseControls(f){
  const air=atmosphere(f.y,f.temperatureOffset);
  const {tas}=flightSpeeds(f);
  const aircraft=f.aircraft,hold=f.hold;
  const q=.5*air.density*Math.max(tas*tas,1);
  const weight=flightMass(f)*9.80665;
  const levelCl=weight/(q*aircraft.wingArea);
  if(f.fastCruise&&q>12500){
    const desiredVS=limit((hold.altitude-f.y)*.09,-22,22);
    const pitch=fastLevelPitch(f,q,tas,desiredVS);
    return {pitch:limit((pitch-.015-f.trim-f.flaps*.008)/.24,-.8,.8),throttle:1};
  }
  const levelPitch=(levelCl-.27)/5.05-.036;
  const desiredVS=limit((hold.altitude-f.y)*.07,-9,9);
  return {
    pitch:limit((levelPitch-.015-f.trim)/.24+(desiredVS-f.vy)*.042,-.8,.8),
    throttle:1
  };
}
function climbCruiseControls(f){
  const hold=f.hold;
  const remaining=hold.altitude-f.y;
  if(remaining<150 && !hold.levelOff) hold.levelOff=true;
  if(hold.levelOff) return cruiseControls(f);
  const air=atmosphere(f.y,f.temperatureOffset);
  const {tas,ias,mach}=flightSpeeds(f);
  const aircraft=f.aircraft;
  // Accelerate before climbing and ease into the cruise Mach target as density falls.
  const climbIAS=limit(aircraft.rotation+45+(f.y-500)*.035,aircraft.rotation+45,245)
    +40*limit((f.y-3048)/1100,0,1);
  const speedError=Math.max((ias-climbIAS/knotsPerMps)*1.45,(mach-hold.mach)*air.sound);
  const desiredVS=limit(speedError*.85+5,-3,Math.min(18,remaining*.045));
  const blend=limit((f.y-2500)/5500,0,1);
  const density=1.225*Math.exp(-Math.max(0,f.y)/8500)*(1-blend)+air.density*blend;
  const q=.5*density*Math.max(tas*tas,1);
  const liftPitch=(flightMass(f)*9.80665/(q*aircraft.wingArea)-.27)/5.05-.036;
  const path=Math.atan2(f.vy,Math.max(tas,1));
  const pitch=liftPitch+path+(desiredVS-f.vy)*.022;
  return {pitch:limit((pitch-.015-f.trim)/.24,-.7,.65),throttle:1};
}
function flightMass(f){
  const aircraft=f.aircraft||trainer;
  return aircraft.mass+(f.cargoState?.mass||0)+(f.voyage?f.fuel-56000:0)+
    (f.service?f.fuel+f.service.boarded*95-f.service.referencePayload:0)+
    (f.cruiseTrial||f.climbLesson||(!f.voyage&&f.contract?.kind==='cargo')?f.fuel-f.fuelStart:0)+
    (['sightseeing','ferry'].includes(f.contract?.kind)?f.fuel-f.fuelStart+f.passengers*82:0);
}
const limit = (n,a,b)=>Math.min(b,Math.max(a,n));
const wrapAngle = angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
function localRunway(x,z){
  const {heading}=runway10, s=Math.sin(heading), c=Math.cos(heading);
  return {along:x*s-z*c, cross:x*c+z*s};
}
function worldRunway(along,cross){
  const {heading}=runway10, s=Math.sin(heading), c=Math.cos(heading);
  return {x:along*s+cross*c,z:-along*c+cross*s};
}
function groundHeight(x,z){
  const {along,cross}=localRunway(x,z);
  const u=limit((x+18000)/120,0,299.9999), v=limit((z+18000)/120,0,299.9999);
  const ix=Math.floor(u), iz=Math.floor(v), a=u-ix,b=v-iz;
  const i=iz*301+ix;
  const raw=(elevationGrid[i]*(1-a)+elevationGrid[i+1]*a)*(1-b)
    +(elevationGrid[i+301]*(1-a)+elevationGrid[i+302]*a)*b;
  const blend=limit(Math.max((Math.abs(along)-(runway10.length/2+78))/240,(Math.abs(cross)-300)/170),0,1);
  return runway10.elevation*(1-blend)+raw*blend;
}
function createTrainer(approach,wind){
  const point=worldRunway(approach?-runway10.length/2-2037.5:-runway10.length/2+92.5,0);
  const speed=approach?33:0;
  return {
    ...point,y:approach?116:runway10.elevation+trainer.gearHeight,
    vx:speed*Math.sin(runway10.heading),vy:approach?-1.6:0,vz:-speed*Math.cos(runway10.heading),
    heading:runway10.heading,pitch:approach?.045:0,bank:0,
    pitchRate:0,bankRate:0,yawRate:0,trim:0,power:approach?.22:0,
    flaps:approach?2:0,ground:!approach,landed:false,ended:false,
    stall:false,speed,vs:0,wind,elapsed:0,airborne:false,touchdown:null
  };
}
function calculateUpdraft(f, terrain, wind){
  if(!f || f.ground) return 0;
  let updraft=0;
  // 1. Ridge lift (山坡地形迎風升力)
  if(terrain && wind && (Math.abs(wind.x)>0.2 || Math.abs(wind.z)>0.2)){
    const step=100;
    const h0=terrain(f.x,f.z);
    const hx=terrain(f.x+step,f.z);
    const hz=terrain(f.x,f.z+step);
    const slopeX=(hx-h0)/step;
    const slopeZ=(hz-h0)/step;
    const slopeLift=-(wind.x*slopeX + wind.z*slopeZ);
    const agl=Math.max(1,f.y-h0);
    const heightAtten=Math.exp(-agl/750);
    updraft+=limit(slopeLift*0.85*heightAtten,-4.0,5.0);
  }
  // 2. Thermal updrafts (熱對流上升氣流)
  if(f.enableThermals){
    const cellX=Math.sin(f.x*0.00035+1.2);
    const cellZ=Math.cos(f.z*0.00035+0.8);
    const core=Math.max(0,cellX*cellZ);
    if(core>0.35 && f.y<3200){
      const strength=(core-0.35)*3.8;
      const heightProfile=Math.sin(limit(f.y/3000,0,1)*Math.PI);
      updraft+=strength*heightProfile;
    }
  }
  return updraft;
}
function stepTrainer(f, input, dt=simTick){
  if(!f || f.ended) return;
  if(!Number.isFinite(dt) || dt<=0) return;
  dt=limit(dt,0,0.1);
  if(f.aircraft?.helicopter)return stepHelicopter(f,input,dt);
  const rawAircraft=f.aircraft||trainer;
  const aircraft={
    ...trainer,
    ...rawAircraft,
    mass:Math.max(100,finite(rawAircraft.mass,trainer.mass)),
    wingArea:Math.max(1,finite(rawAircraft.wingArea,trainer.wingArea)),
    gearHeight:Math.max(0.2,finite(rawAircraft.gearHeight,trainer.gearHeight)),
    stallAngle:Math.max(0.1,finite(rawAircraft.stallAngle,trainer.stallAngle)),
    cgOffset:finite(rawAircraft.cgOffset,trainer.cgOffset),
    inertia:Array.isArray(rawAircraft.inertia)&&rawAircraft.inertia.length>=3
      ? rawAircraft.inertia.map((v,idx)=>Math.max(100,finite(v,trainer.inertia[idx])))
      : trainer.inertia,
    flapLift:Array.isArray(rawAircraft.flapLift)&&rawAircraft.flapLift.length>=3?rawAircraft.flapLift:trainer.flapLift,
    flapDrag:Array.isArray(rawAircraft.flapDrag)&&rawAircraft.flapDrag.length>=3?rawAircraft.flapDrag:trainer.flapDrag
  };
  const terrain=f.regional?regionalHeight:groundHeight;
  const initFloor=safeTerrainHeight(terrain,f.x,f.z,f)+aircraft.gearHeight;
  f.x=finite(f.x,0); f.z=finite(f.z,0); f.y=finite(f.y,initFloor);
  f.vx=limit(finite(f.vx,0),-1500,1500);
  f.vy=limit(finite(f.vy,0),-1500,1500);
  f.vz=limit(finite(f.vz,0),-1500,1500);
  f.heading=finite(f.heading,runway10.heading);
  f.pitch=limit(finite(f.pitch,0),-Math.PI*.5,Math.PI*.5);
  f.bank=wrapAngle(finite(f.bank,0));
  f.pitchRate=finite(f.pitchRate,0);
  f.bankRate=finite(f.bankRate,0);
  f.yawRate=finite(f.yawRate,0);
  f.power=limit(finite(f.power,0),0,1);
  f.trim=limit(finite(f.trim,0),-.12,.15);
  f.elapsed=finite(f.elapsed,0);
  f.flaps=limit(Math.round(finite(f.flaps,0)),0,2);
  const safeIn=input||{};
  const inThrottle=limit(finite(safeIn.throttle,0),-1,1);
  const inTrim=limit(finite(safeIn.trim,0),-1,1);
  const inPitch=limit(finite(safeIn.pitch,0),-1,1);
  const inRoll=limit(finite(safeIn.roll,0),-1,1);
  const inRudder=limit(finite(safeIn.rudder,0),-1,1);
  input={...safeIn,throttle:inThrottle,trim:inTrim,pitch:inPitch,roll:inRoll,rudder:inRudder};
  const payload=rawAircraft.cargoLimit?(f.cargoState??=cargoBalance(f)):null;
  const mass=Math.max(100,flightMass(f));
  f.elapsed+=dt;
  f.power=limit(f.power+inThrottle*dt*.55,0,1);
  f.trim=limit(f.trim+inTrim*dt*.08,-.12,.15);
  const wind=flightWind(f)||{x:0,z:0};
  const windX=finite(wind.x,0), windY=finite(wind.y,0), windZ=finite(wind.z,0);
  const updraft=finite(calculateUpdraft(f,terrain,{x:windX,z:windZ}),0);
  f.updraft=updraft;
  const airX=f.vx-windX, airY=f.vy-windY-updraft, airZ=f.vz-windZ;
  const speed=Math.hypot(airX,airY,airZ);
  const track=Math.atan2(airX,-airZ);
  const horizSpeed=Math.hypot(airX,airZ);
  const pathAngle=Math.atan2(airY,horizSpeed);
  const forwardSpeed=airX*Math.sin(f.heading)-airZ*Math.cos(f.heading);
  const attitudeAssist=Boolean(f.hold||f.tactical?.aimAssist||input.attitudeAssist);
  const aerobaticManual=!f.ground&&!attitudeAssist&&input.response!==undefined;
  const manualDirect=!f.hold&&!attitudeAssist&&input.response!==undefined;
  const bankCos=Math.cos(f.bank), bankSin=Math.sin(f.bank);
  const loopVertical=aerobaticManual&&forwardSpeed<0&&(Math.abs(f.pitch)>.62||Math.abs(airY)>horizSpeed*.75);
  const signedPathAngle=loopVertical?Math.atan2(airY,-horizSpeed):pathAngle;
  const alphaLimit=(aircraft.role==='fighter'&&f.cobraActive)?1.95:.65;
  const rawPitchDiff=aerobaticManual?wrapAngle(f.pitch-signedPathAngle):(f.pitch-pathAngle);
  const alpha=limit(rawPitchDiff*(aerobaticManual?bankCos:1)+.036,-.65,alphaLimit);
  const lateralSlip=speed>5?Math.asin(limit((airX*Math.cos(f.heading)+airZ*Math.sin(f.heading))/speed,-1,1)):0;
  const beta=speed>5?(aerobaticManual&&(loopVertical||Math.abs(f.pitch)>.50)?lateralSlip:wrapAngle(track-f.heading)):0;
  const air=atmosphere(f.y,f.temperatureOffset);
  const fastCruise=fastCruiseActive(f);
  const gameAirborne=f.fastCruise&&!f.ground;
  const cruiseBlend=gameAirborne?1:aircraft.cruiseMach?limit((f.y-2500)/5500,0,1):0;
  const rho=1.225*Math.exp(-Math.max(0,f.y)/8500)*(1-cruiseBlend)+air.density*cruiseBlend;
  const mach=speed/air.sound;
  const q=.5*rho*speed*speed;
  const stallAngle=aircraft.stallAngle+.02*f.flaps;
  const liftSlope=5.05;
  const postStallFloor=aircraft.role==='fighter'?.31:.46, postStallSlope=aircraft.role==='fighter'?2.9:1.6;
  let cl=(.27+liftSlope*limit(alpha,-stallAngle,stallAngle)+aircraft.flapLift[f.flaps])*
    Math.max(postStallFloor,1-Math.max(0,Math.abs(alpha)-stallAngle)*postStallSlope);
  if(aircraft.role==='fighter'&&alpha>stallAngle&&alpha<1.55){
    const extraAlpha=alpha-stallAngle;
    cl+=Math.sin(extraAlpha*2.2)*1.75*(aircraft.vortexFactor||1.15);
  }
  f.stall=!f.ground && (alpha>stallAngle || forwardSpeed<12) && !f.cobraActive;

  // Ground effect model (Wieselsberger induced drag reduction & cushion lift)
  const span=aircraft.wingSpan||(aircraft.geometry?aircraft.geometry[2]*2:Math.sqrt(aircraft.wingArea*7.5));
  const floorPos=safeTerrainHeight(terrain,f.x,f.z,f)+aircraft.gearHeight;
  const agl=Math.max(0.05, f.y-floorPos);
  const eta=limit(agl/span, 0.05, 5.0);
  const groundEffectActive=!f.ground && eta<1.0;
  const phiGe=groundEffectActive ? (16*eta*eta)/(1+16*eta*eta) : 1.0;
  const cushionLift=groundEffectActive ? (1+0.08/(1+14*eta*eta)) : 1.0;
  f.groundEffect={eta,inducedFactor:phiGe,cushionLift,active:groundEffectActive};

  const lift=q*aircraft.wingArea*cl*cushionLift;
  const cleanDrag=.031+((aircraft.cleanDrag??.031)-.031)*cruiseBlend;
  const waveReference=gameAirborne?cruiseMachTarget(f):aircraft.cruiseMach;
  const waveDrag=waveReference ? .55*Math.pow(Math.max(0,mach-waveReference+.012),2):0;
  const inducedDrag=.052*cl*cl*phiGe;
  let cobraDragMultiplier=1.0;
  if(aircraft.role==='fighter'&&(f.cobraActive||alpha>0.45)){
    cobraDragMultiplier=1.0+3.8*Math.sin(Math.min(Math.PI*0.5,Math.abs(alpha)))*Math.sin(Math.min(Math.PI*0.5,Math.abs(alpha)));
  }
  const drag=q*aircraft.wingArea*(cleanDrag+waveDrag+inducedDrag+aircraft.flapDrag[f.flaps]+.11*Math.abs(beta))*cobraDragMultiplier;
  // The lever can stay at full power while the cruise Mach envelope limits thrust.
  const cruiseProtection=waveReference&&(gameAirborne||!f.gear&&!f.flaps)?
    cruiseBlend*limit((mach-waveReference+.03)*24,0,.85):0;
  const enginePower=f.power*(1-cruiseProtection);
  const engines=f.engines||[true];
  let running=engines.filter(Boolean).length/engines.length;
  const useJet=isJetAircraft(aircraft);
  if(Number.isFinite(f.fuel)){
    const idle=aircraft.fuelIdle??(useJet?.30:.002);
    const powerFlow=aircraft.fuelPower??(useJet?3.3:.009);
    f.fuelFlow=running*(idle+enginePower*powerFlow);
    f.fuel=Math.max(0,f.fuel-dt*f.fuelFlow);
    if(f.fuel===0) f.fuelFlow=0;
    if(f.fuel===0) running=0;
  }
  const fastJet=f.boost&&aircraft.role==='fighter'&&!f.gear&&!f.flaps;
  const inletSpeed=fastJet?(aircraft.id==='sf16'?520:460):255+cruiseBlend*115;
  // Game mode budgets thrust from wing area so each airframe can sustain the
  // selected speed without changing the measured ground motion.
  // Prop/turboprop aircraft (!jet && power > 0) ALWAYS compute propeller thrust from power
  // so an accidentally injected fallback thrust never starves them.
  const hasPower=Number.isFinite(aircraft.power)&&aircraft.power>0;
  const normalThrust=useJet?
    (aircraft.thrust+(f.boost&&f.power>.89?aircraft.boostThrust||0:0))*Math.pow(rho/1.225,.75)/(1+Math.pow(speed/inletSpeed,2)):
    (hasPower?Math.min(2700*aircraft.power/119000,aircraft.power*.78/Math.max(18,forwardSpeed)):0);
  f.airBrake=!f.ground&&Boolean(input.brake||input.airBrake);
  const boostBlend=fastCruise&&!f.airBrake?limit(q/7500,.05,1):0;
  const boostedThrust=.5*1.225*aircraft.wingArea*((aircraftFastKmh(f.aircraft)+12)/3.6)**2*(.064+2*aircraft.flapDrag[f.flaps]);
  const available=normalThrust+boostBlend*Math.max(0,boostedThrust-normalThrust);
  const engineThrust=enginePower*running*(f.propLow?.82:1)*available;
  const thrust=boostBlend>0?Math.min(engineThrust,drag+mass*15):engineThrust;
  if(gameAirborne) f.engineThrust=thrust;
  const left=engines.slice(0,engines.length/2).filter(Boolean).length;
  const right=engines.slice(engines.length/2).filter(Boolean).length;
  const asymmetricYaw=engines.length>1?.26*f.power*(left-right)/engines.length:0;
  const g=9.80665;
  const fighterAirborne=aircraft.role==='fighter'&&!f.ground;
  const fighterManual=fighterAirborne&&!f.hold&&!f.gear&&!f.flaps;
  const maneuver=input.maneuver??1;
  const highSpeedAuthority=gameAirborne?limit(1.65-mach*.65,.40,1):1;

  // Propeller P-Factor & Torque yaw (C172S etc. single-engine propeller at high alpha/power)
  const isPropeller=!useJet && hasPower;
  const propPfactor=(isPropeller && !attitudeAssist && !f.ground && !f.hold) ?
    -0.12*limit(alpha,-0.15,0.35)*f.power*limit((aircraft.power/119000)*(1040/Math.max(1040,aircraft.mass)),0,2)*(Math.abs(f.pitch)>.40?.08:1) : 0;
  f.pFactor=propPfactor;

  // Feed in part of the additional lift needed for a steep turn.
  const turnComp=(attitudeAssist||fighterManual||!f.ground)&&bankCos>.20&&(attitudeAssist?Math.abs(input.roll)<.35:true)?
    limit(mass*g/(Math.max(q,1)*aircraft.wingArea*liftSlope)*(1/Math.max(.32,bankCos)-1),0,.16)*(1-Math.abs(input.pitch))*(fighterManual?1:.72):0;
  const turnLift=turnComp;
  const trimBlend=gameAirborne&&!f.hold?limit((q-9000)/12000,0,1):0;
  const normalPitch=.015+f.trim+f.flaps*.008+turnLift;
  const centerPitch=trimBlend>0?normalPitch+trimBlend*(fastLevelPitch(f,q,speed,0,fighterManual?1.4:1)+f.trim*.25-normalPitch):normalPitch;
  const bankPitchFactor=attitudeAssist?1:(Math.sign(bankCos||1)*Math.max(.68,Math.abs(bankCos)));
  const speedBlend=limit((q*aircraft.wingArea/(mass*g)-.75)/1.2,0,1);
  const manualGain=f.ground||attitudeAssist?1:(manualDirect?.82:.45)+(manualDirect?.18:.55)*speedBlend*speedBlend*(3-2*speedBlend);
  // Keep a sustained rotation pull in attitude control until stick release.
  if(f.ground) f.rotationPull=input.pitch>.18;
  else if(input.pitch<=.18) f.rotationPull=false;
  const rotating=f.ground||f.rotationPull;
  const pitchTarget=limit(centerPitch+input.pitch*manualGain*bankPitchFactor*(fighterManual?.50*highSpeedAuthority:(aircraft.id==='c172s'&&!attitudeAssist?.16:.24)*maneuver*(f.hold?1:highSpeedAuthority)),
    fighterManual?-.48:-.36,rotating?.26:(fighterManual?.54:.38));
  const bankTarget=input.roll*(fighterManual?1.25*highSpeedAuthority:.57*maneuver);
  f.commandPitch=pitchTarget;
  f.commandBank=bankTarget;
  const response=pitchResponse(q);
  const pitchDamping=((fighterManual?9200:7800)+(input.yokeDamping?2100:0))*(aircraft.id==='c172s'&&!attitudeAssist?1.35:1);
  const cgMoment=lift*(aircraft.cgOffset+(payload?.shift||0)*.18)*(gameAirborne?fastTrimAuthority(q):1);
  const pitchMoment=(pitchTarget-f.pitch)*14500*response*(fighterManual?1.4:1)*aircraft.inertia[0]/1650-f.pitchRate*pitchDamping*aircraft.inertia[0]/1650+cgMoment;
  const bankMoment=wrapAngle(bankTarget-f.bank)*14000*response*(fighterManual?2.2:1)*aircraft.inertia[1]/2450-f.bankRate*(fighterManual?9500:5300)*aircraft.inertia[1]/2450;
  // Manual ailerons command a roll rate, not a limited bank-angle target.
  // Assisted navigation retains its bank-angle controller for stable approaches.
  if(!f.ground&&!attitudeAssist){
    const maxRollRate=aircraft.rollRate??(aircraft.role==='fighter'?3.05:aircraft.id==='c172s'?(manualDirect?.92:.75):aircraft.mass>20000?(manualDirect?.90:.72):(manualDirect?1.75:1.72));
    const authority=limit(q/(manualDirect?420:600),(manualDirect?.14:.08),1)*highSpeedAuthority;
    let rate=input.roll*manualGain*maxRollRate*authority;
    if(input.autoLevel&&Math.abs(input.roll)<.035)rate=limit(-wrapAngle(f.bank)*1.7,-maxRollRate*.60,maxRollRate*.60);
    const responseTime=aircraft.role==='fighter'?(manualDirect?.11:.13):aircraft.mass>20000?(manualDirect?.22:.48):aircraft.id==='c172s'?(manualDirect?.20:.32):(manualDirect?.18:.22);
    const settling=Math.abs(rate)<Math.abs(f.bankRate)&&rate*f.bankRate>=0;
    f.bankRate+=(rate-f.bankRate)*(1-Math.exp(-dt/(responseTime*(settling?.42:1))));
  }else f.bankRate+=bankMoment/aircraft.inertia[1]*dt;
  // Actual lateral lift stays finite at 90 degrees; tan(bank) does not.
  const coordinatedYaw=attitudeAssist?Math.tan(limit(f.bank,-1.2,1.2))*g/Math.max(20,speed):
    limit((bankCos<-.15?Math.abs(lift):Math.max(lift,mass*g*.85))*bankSin/(mass*Math.max(20,speed))*(aerobaticManual&&!gameAirborne?1.65:(manualDirect?1.15:1)),-1.3,1.3);
  const rollTurnAssist=(aerobaticManual&&!gameAirborne&&bankCos>-.10)?input.roll*(fighterManual?.36:(manualDirect?.34:.28))*Math.max(.35,bankCos):0;
  const bankedPullTurn=(aerobaticManual&&!gameAirborne&&Math.abs(bankSin)>.12&&Math.abs(input.pitch)>.12)?
    input.pitch*bankSin*(fighterManual?.44:.32)*highSpeedAuthority:0;
  const groundRollSteer=Math.abs(input.rudder)>0.05?input.roll*0.35:input.roll*0.92;
  const groundSteerCmd=manualDirect?limit(input.rudder+groundRollSteer,-1,1):input.rudder;
  const groundSpeedTaper=limit(1.0-Math.max(0,forwardSpeed-24)/50,0.48,1.0);
  const groundYawAuth=manualDirect?((aircraft.role&&aircraft.role!=='fighter'?.68:.80)*groundSpeedTaper):(aircraft.role&&aircraft.role!=='fighter'?.34:.45);
  const targetYaw=(f.ground?groundSteerCmd*groundYawAuth:
    coordinatedYaw+manualGain*(rollTurnAssist+bankedPullTurn)+manualGain*input.rudder*(fighterManual?.37:(manualDirect?.30:.25))*(attitudeAssist?1:bankCos)+beta*.35) + propPfactor;
  const yawMoment=(targetYaw+asymmetricYaw-f.yawRate)*8800*(aerobaticManual?1.85:1)*aircraft.inertia[2]/2850;
  const loopMode=!rotating&&aerobaticManual&&!f.cobraActive&&(Math.abs(input.pitch)>.32||Math.abs(f.pitch)>=.42||bankCos<=-.20);
  if(loopMode){
    const maxPitchRate=aircraft.role==='fighter'?1.18:aircraft.mass>20000?.75:.98;
    const pitchAuth=limit(q/450,.22,1)*highSpeedAuthority;
    const bankPitchSign=bankCos>=0?Math.max(.45,bankCos):Math.min(-.45,bankCos);
    let desiredPitchRate;
    if(Math.abs(input.pitch)>.035){
      desiredPitchRate=input.pitch*manualGain*maxPitchRate*pitchAuth*bankPitchSign;
    }else if(bankCos<=-.20){
      const invTrimTarget=-.012;
      desiredPitchRate=limit((invTrimTarget-f.pitch)*2.2,-.55,.55);
    }else if(Math.abs(f.pitch)<.65){
      desiredPitchRate=limit((centerPitch-f.pitch)*2.4,-.75,.75);
    }else{
      desiredPitchRate=0;
    }
    const pitchTau=aircraft.role==='fighter'?.12:aircraft.mass>20000?.28:.17;
    f.pitchRate+=(desiredPitchRate-f.pitchRate)*(1-Math.exp(-dt/pitchTau));
  }else if(aircraft.id==='c172s'&&gameAirborne&&q>9000){
    // Gentle game-mode attitude stabilization for the lightweight trainer at high IAS.
    const targetRate=limit((pitchTarget-f.pitch)*2.8,-.65,.65);
    f.pitchRate+=(targetRate-f.pitchRate)*(1-Math.exp(-dt/.24));
  }else{
    f.pitchRate+=pitchMoment/aircraft.inertia[0]*dt;
  }
  if(rotating) f.pitchRate=Math.min(f.pitchRate,.11);
  f.yawRate+=yawMoment/aircraft.inertia[2]*dt;
  const pitchMin=(aircraft.role==='fighter'&&f.cobraActive)?-0.85:-.62;
  const pitchMax=(aircraft.role==='fighter'&&f.cobraActive)?1.92:.66;
  f.loopWrapped=false;
  if(loopMode){
    f.pitch+=f.pitchRate*dt;
    if(f.pitch>Math.PI*.5){
      f.pitch=Math.PI-f.pitch;
      f.heading=wrapAngle(f.heading+Math.PI);
      f.bank=wrapAngle(f.bank+Math.PI);
      f.pitchRate=-f.pitchRate;
      f.loopWrapped=true;
    }else if(f.pitch<-Math.PI*.5){
      f.pitch=-Math.PI-f.pitch;
      f.heading=wrapAngle(f.heading+Math.PI);
      f.bank=wrapAngle(f.bank+Math.PI);
      f.pitchRate=-f.pitchRate;
      f.loopWrapped=true;
    }
  }else{
    f.pitch=limit(f.pitch+f.pitchRate*dt,pitchMin,pitchMax);
    if((f.pitch===pitchMin&&f.pitchRate<0)||(f.pitch===pitchMax&&f.pitchRate>0)) f.pitchRate=0;
  }
  f.bank=wrapAngle(f.bank+f.bankRate*dt);

  // Lift/drag still model stall; remove artificial attitude jitter for a steady view.
  f.buffet=0;

  const _gs = Math.hypot(f.vx, f.vz);
  f.heading=wrapAngle(f.heading+f.yawRate*dt*(f.ground?(manualDirect?(_gs>0.25?limit(0.32+_gs/2.2,0.32,1):0):limit(_gs/3.5,0,1)):1));
  if(f.ground){
    f.lateralAcceleration=0;
    f.bank=f.bankRate=0;
    f.pitch=Math.max(0,f.pitch);
    f.gForce=1.0;
    f.maxG=Math.max(f.maxG??1.0, 1.0);
    f.minG=Math.min(f.minG??1.0, 1.0);
    const rollSpeed=Math.hypot(f.vx,f.vz);
    const autoRollBrake=Boolean(f.easyLanding&&f.landed&&f.power<0.22&&rollSpeed>2);
    const braking=input.brake||autoRollBrake||f.parkingBrake||f.noseDoor||f.sideDoor||f.service?.door||f.service?.pushing||Boolean(payload?.problems.length);
    const brakeScale=(f.easyLanding&&braking&&!f.parkingBrake)?1.75:1;
    const force=(f.reverse?-thrust*.40:thrust)-drag-(braking?((aircraft.brakeForce||5900)+((payload?.mass||0)*4.8))*brakeScale:(aircraft.rollingResistance||170));
    const spoilerDrag=f.spoilers?(f.easyLanding?3800:1200):0;
    const next=limit(rollSpeed+(force-spoilerDrag)/mass*dt,0,useJet?122:105);
    f.vx=next*Math.sin(f.heading); f.vz=-next*Math.cos(f.heading);
    const minRotationSpeed=aircraft.rotation?aircraft.rotation/1.94384*.87:23;
    if(lift+Math.sin(f.pitch)*thrust>mass*g*1.005 && f.pitch>.055 && !f.service?.door && !f.service?.pushing && forwardSpeed>minRotationSpeed && speed>12 && !f.parkingBrake){
      f.ground=false;f.airborne=true;f.landed=false;
      f.vy=.5;
    }
  }else{
    const s=Math.sin(f.heading), c=Math.cos(f.heading);
    const crosswindScale=finite(aircraft.crosswindResponse,1);
    const side=lift*Math.sin(f.bank)-q*aircraft.wingArea*.19*crosswindScale*Math.sin(beta);
    const vertical=lift*Math.cos(f.bank)*Math.cos(signedPathAngle);
    const effThrustPitch=(aerobaticManual&&bankCos<-.25&&input.pitch>=-.05)?Math.min(0,f.pitch):f.pitch;
    const axial=thrust*Math.cos(effThrustPitch)-lift*Math.cos(f.bank)*Math.sin(signedPathAngle);
    const airBrakeCoeff=f.easyLanding?.48:.24;
    const airBrakeDrag=f.airBrake?Math.min(q*aircraft.wingArea*airBrakeCoeff,mass*(f.easyLanding?26:17)):0;
    const d=(drag+airBrakeDrag+(f.spoilers?q*aircraft.wingArea*(f.easyLanding?.22:.10):0))/Math.max(1,speed);
    f.vx+=(s*axial+c*side-airX*d)/mass*dt;
    const upForce=vertical+thrust*Math.sin(effThrustPitch)-airY*d;
    const rightForce=side-(airX*c+airZ*s)*d;
    f.lateralAcceleration=(rightForce*Math.cos(f.bank)-upForce*Math.sin(f.bank))/mass;
    const loadG=limit((vertical*Math.cos(f.bank)+thrust*Math.sin(effThrustPitch))/(mass*g),-4.0,10.0);
    f.gForce=loadG;
    f.maxG=Math.max(f.maxG??1.0, loadG);
    f.minG=Math.min(f.minG??1.0, loadG);
    f.vy+=(upForce/mass-g)*dt;
    f.vz+=(-c*axial+s*side-airZ*d)/mass*dt;
    // Active Soft-Touchdown Landing Cushion & Wing Leveler when Easy Landing is enabled
    if(f.easyLanding&&f.gear!==false&&agl<52&&f.pitch>-0.28&&!f.cobraActive){
      const flareFloor=Math.max(-3.0,-1.1-agl*0.045);
      if(f.vy<flareFloor){
        const cushionBlend=Math.min(1,dt*(2.8+(52-agl)*0.16));
        f.vy+=(flareFloor-f.vy)*cushionBlend;
      }
      if(agl<28&&Math.abs(input.roll||0)<0.04){
        f.bank*=Math.max(0,1-dt*3.2);
      }
      if(agl<18&&f.pitch<0.04&&Math.abs(input.pitch||0)<0.12){
        f.pitch+=(0.055-f.pitch)*Math.min(1,dt*2.4);
      }
    }
    if(aerobaticManual&&!gameAirborne&&(Math.abs(f.pitch)>.38||Math.abs(input.pitch)>.35&&Math.abs(f.pitchRate)>.25)){
      const loopBlend=Math.min(1,dt*(1.9+Math.abs(f.pitchRate)*2.2));
      const aoaOffset=limit(input.pitch*.09,-.12,.12)*bankCos;
      const vecPitch=f.pitch-aoaOffset;
      const minLoopSpeed=Math.max(30,(aircraft.rotation||52)/1.94384*1.08);
      const curAirSpeed=Math.max(Math.hypot(f.vx-windX,f.vy-windY,f.vz-windZ),
        f.power>.45?minLoopSpeed:18);
      const targetVx=windX+s*Math.cos(vecPitch)*curAirSpeed;
      const targetVy=windY+Math.sin(vecPitch)*curAirSpeed;
      const targetVz=windZ-c*Math.cos(vecPitch)*curAirSpeed;
      f.vx+=(targetVx-f.vx)*loopBlend;
      f.vy+=(targetVy-f.vy)*loopBlend;
      f.vz+=(targetVz-f.vz)*loopBlend;
    }else if(aerobaticManual&&!gameAirborne&&(Math.abs(f.yawRate)>.03||Math.abs(bankSin)>.15)){
      const curHoriz=Math.hypot(f.vx-windX,f.vz-windZ);
      if(curHoriz>12){
        const turnTrackBlend=Math.min(1,dt*(2.0+Math.abs(f.yawRate)*2.4));
        const targetVx=windX+s*curHoriz;
        const targetVz=windZ-c*curHoriz;
        f.vx+=(targetVx-f.vx)*turnTrackBlend;
        f.vz+=(targetVz-f.vz)*turnTrackBlend;
      }
    }
  }
  const limitedTrainerSpeed=applyTrainerSpeedEnvelope(f);
  f.vx=limit(finite(f.vx,0),-1500,1500);
  f.vy=limit(finite(f.vy,0),-1500,1500);
  f.vz=limit(finite(f.vz,0),-1500,1500);
  f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;
  const floorCenter=safeTerrainHeight(terrain,f.x,f.z,f);
  const floorFwd=Math.sin(f.heading), floorCos=Math.cos(f.heading);
  const floorHalfL=(aircraft.geometry?.[0]||6)*0.42, floorHalfW=(aircraft.geometry?.[2]||5)*0.32;
  const floorEnv=f.ground||f.y<floorCenter+aircraft.gearHeight+8?Math.max(
    floorCenter,
    safeTerrainHeight(terrain,f.x+floorFwd*floorHalfL,f.z-floorCos*floorHalfL,f),
    safeTerrainHeight(terrain,f.x-floorCos*floorHalfW,f.z-floorFwd*floorHalfW,f),
    safeTerrainHeight(terrain,f.x+floorCos*floorHalfW,f.z+floorFwd*floorHalfW,f)
  ):floorCenter;
  const floor=floorEnv+aircraft.gearHeight;
  if(!Number.isFinite(f.y)) f.y=floor;
  if(f.ground || f.y<=floor){
    if(!f.ground){
      const runway=f.destination||runway10;
      const {along,cross}=f.regional?runwayCoordinates(f.x,f.z,runway):localRunway(f.x,f.z);
      f.touchdown={along,cross,verticalSpeed:f.vy,speed,pitch:f.pitch,bank:f.bank,time:f.elapsed};
      const training=Boolean(f.shortMission?.assistedLanding);
      const forgiving=training||Boolean(f.easyLanding);
      const sinkMult=f.crashSinkMult||1;
      const runwayTouchOk=(rw,al,cr)=>{
        const hErr=Math.min(Math.abs(wrapAngle(f.heading-rw.heading)),Math.abs(wrapAngle(f.heading-rw.heading-Math.PI)));
        return Math.abs(al)<=rw.length/2+(forgiving?160:90) && Math.abs(cr)<=rw.width/2+(forgiving?34:18) && f.gear!==false &&
          f.vy>(forgiving?-13.5:-5.5)*sinkMult && Math.abs(f.bank)<(forgiving?.68:.48) && hErr<(forgiving?.82:.58);
      };
      f.landed=runwayTouchOk(runway,along,cross);
      const findTouchdownRunway=field=>{
        for(const strip of [field,...(field.additionalRunways||[])]){
          if(Math.abs(strip.x-f.x)>3500 || Math.abs(strip.z-f.z)>3500) continue;
          const frame=runwayCoordinates(f.x,f.z,strip);
          if(runwayTouchOk(strip,frame.along,frame.cross))return frame;
        }
        return null;
      };
      if(!f.landed && f.regional && runway.additionalRunways?.length){
        const contact=findTouchdownRunway(runway);
        if(contact){
          f.landed=true;
          Object.assign(f.touchdown,contact);
        }
      }
      let safeTouch=f.landed;
      if(!safeTouch && f.regional && f.departure && f.departure!==runway){
        safeTouch=Boolean(findTouchdownRunway(f.departure));
      }
      // Easy Landing also accepts a different airport's active strip.
      if(!safeTouch && f.easyLanding && f.regional && typeof allAirports!=='undefined'){
        for(const field of allAirports){
          if(Math.abs(field.x-f.x)>10000 || Math.abs(field.z-f.z)>10000) continue;
          const contact=findTouchdownRunway(field);
          if(contact){
            safeTouch=true;
            f.landed=true;
            Object.assign(f.touchdown,contact);
            break;
          }
        }
      }
      if(safeTouch && f.easyLanding){
        f.spoilers=true;
      }
      const severeCrash=f.vy<=(forgiving?-18.0:-5.5)*sinkMult || Math.abs(f.bank)>=(forgiving?.95:.75) ||
        (f.pitch<=(forgiving?-.48:-.38) && speed>45) || (f.gear===false && f.vy<=(forgiving?-9.0:-5.5));
      f.ended=!safeTouch && severeCrash;
    }
    f.ground=true;f.y=floor;f.vy=0;
  }
  f.speed=finite(limitedTrainerSpeed??speed,0);
  f.vs=finite(f.vy,0);
}
const physicsModule = {
  trainer,runway10,simTick,localRunway,worldRunway,groundHeight,createTrainer,stepTrainer,
  wrapAngle,flightSpeeds,atmosphere,cruiseControls,climbCruiseControls,flightMass,knotsPerMps,
  calculateUpdraft,aircraftCruiseKmh,aircraftFastKmh,isJetAircraft
};
if(typeof module!=='undefined') module.exports=physicsModule;
if(typeof window!=='undefined'){
  Object.assign(window, physicsModule);
  window.physicsModule = physicsModule;
}
if(typeof global!=='undefined'){
  Object.assign(global, physicsModule);
}

