'use strict';
const flightLogKey='skybound.flightLog.v2';
function readFlightLog(){
  try {
    const rows=JSON.parse(localStorage.getItem(flightLogKey)||'[]');
    return Array.isArray(rows)?rows.filter(row=>row&&typeof row==='object'):[];
  }catch{return [];}
}
const careerKey='skybound.career.v1';
function readCareer(){
  try{
    const saved=JSON.parse(localStorage.getItem(careerKey)||'null');
    if(saved&&typeof saved==='object'&&Number.isFinite(saved.money)&&saved.receipts&&
      typeof saved.receipts==='object') return saved;
    return {money:Math.max(0,Number(localStorage.getItem('skybound.money'))||0),active:null,receipts:{}};
  }catch{return {money:0,active:null,receipts:{}};}
}
function readMoney(){return readCareer().money;}
const hangarPrices={sa380:420000,b773:290000,b38m:155000,b763er:215000};
const liveryPrice=6000;
function purchaseHangar(aircraft,item){
  const career=readCareer();
  const collection=item==='livery'?'liveries':'owned';
  const price=item==='livery'?liveryPrice:hangarPrices[aircraft.id];
  if(!price) return false;
  const inventory=career[collection]??={};
  if(inventory[aircraft.id]) return true;
  if(career.money<price) return false;
  career.money-=price;
  inventory[aircraft.id]=true;
  try{localStorage.setItem(careerKey,JSON.stringify(career));return true;}catch{return false;}
}
const minimumDispatchCondition=60;
function hangarCondition(career,id){
  return career.condition?.[id]??100;
}
function maintenanceQuote(career,aircraft){
  const id=aircraft.id;
  const condition=hangarCondition(career,id);
  const cost=(100-condition)*Math.round((hangarPrices[id]||0)/1000);
  return {condition,cost,owned:Boolean(career.owned?.[id]),busy:passengerCheckpoints(career).some(f=>f.aircraft.id===id)};
}
function serviceHangar(aircraft){
  const career=readCareer();
  const quote=maintenanceQuote(career,aircraft);
  if(!quote.owned||quote.busy||!quote.cost||career.money<quote.cost) return false;
  career.money-=quote.cost;
  (career.condition??={})[aircraft.id]=100;
  try{localStorage.setItem(careerKey,JSON.stringify(career));return true;}catch{return false;}
}
function passengerCheckpoints(career=readCareer()){
  const saves={...career.passengerSaves};
  if(career.active?.service?.id) saves[career.active.service.id]=career.active;
  return Object.values(saves).filter(f=>!f.finished&&!career.receipts[f.service.id]);
}
function savePassenger(f){
  const career=readCareer();
  if(f.finished||career.receipts[f.service.id]) return;
  career.passengerSaves=Object.fromEntries(passengerCheckpoints(career).map(saved=>[saved.service.id,saved]));
  career.passengerSaves[f.service.id]=f;
  career.active=f;
  try{localStorage.setItem(careerKey,JSON.stringify(career));}catch{}
}
const missionSaveKey='skybound.missionCheckpoint.v1';
function missionCheckpoints(){
  try{
    const stored=JSON.parse(localStorage.getItem(missionSaveKey)||'null');
    const saves=stored?.flight?[stored]:Array.isArray(stored)?stored:[];
    const receipts=readCareer().receipts;
    return saves.filter(saved=>saved?.flight?.checkpointId&&!saved.flight.finished&&saved.options&&Array.isArray(saved.frames)&&
      !(saved.flight.contract&&receipts[saved.flight.contract.id]));
  }catch{return [];}
}
function readMissionCheckpoint(id){
  const saves=missionCheckpoints();
  return (id?saves.find(saved=>saved.flight.checkpointId===id):saves[0])??null;
}
function writeMissionCheckpoint(f,options,frames=[],replaces){
  if(f.finished||!f.checkpointId||f.contract&&readCareer().receipts[f.contract.id]) return false;
  const saves=missionCheckpoints().filter(saved=>![f.checkpointId,replaces].includes(saved.flight.checkpointId));
  try{
    localStorage.setItem(missionSaveKey,JSON.stringify([{flight:f,options,frames},...saves]));
    return true;
  }catch{return false;}
}
function clearMissionCheckpoint(id){
  try{
    const saves=missionCheckpoints();
    const remaining=saves.filter(saved=>saved.flight.checkpointId!==id);
    if(remaining.length) localStorage.setItem(missionSaveKey,JSON.stringify(remaining));
    else localStorage.removeItem(missionSaveKey);
    return true;
  }catch{return false;}
}
function passengerBrief(aircraft,departure,destination){
  const passengers=aircraft.passengers??320;
  const route=(departure.code==='RCTP'&&destination.code==='RJAA'&&typeof cargoVoyageRoute!=='undefined')?cargoVoyageRoute:
    departure.code==='RCTP'?benchmarkRoute('passenger',departure,destination):regionalRoute(departure,destination);
  const gcKm=typeof haversineKm==='function'&&departure&&destination?haversineKm(departure,destination):0;
  const planarNm=route.reduce((sum,point,i)=>{
    const previous=i?route[i-1]:departure;
    return sum+Math.hypot(point.x-previous.x,point.z-previous.z)/1852;
  },0);
  const distance=gcKm>400?Math.max(gcKm/1.852,planarNm*0.65):planarNm;
  const hourlyFuel=((aircraft.fuelIdle??.30)+(aircraft.fuelPower??3.3)*.61)*3600;
  const cruiseKnots=aircraft.cruiseMach?Math.max(380,Math.round(aircraft.cruiseMach*573)):destination.code==='RJAA'?450:Math.max(195,aircraft.cruise||220);
  const enrouteHours=distance/cruiseKnots+.22;
  const estimated=Math.ceil(hourlyFuel*enrouteHours/100)*100;
  const reserve=Math.ceil(hourlyFuel*.45/100)*100;
  const capacity=Math.max(aircraft.missionFuel??56000,estimated+reserve+6000);
  return {passengers,distance,estimated,reserve,hourlyFuel,capacity,
    schedule:Math.ceil((enrouteHours+.53)*60),base:Math.round(passengers*(180+Math.min(620,distance*0.14))),route};
}
function makePassengerFlight(departure,destination,aircraft,wind,fuel,weather,time){
  const career=readCareer();
  const owned=Boolean(career.owned?.[aircraft.id]);
  if(owned&&hangarCondition(career,aircraft.id)<minimumDispatchCondition){
    throw new Error('自有客機機況低於 '+minimumDispatchCondition+'%，請先在機庫維修。');
  }
  const brief=passengerBrief(aircraft,departure,destination);
  if(!Number.isFinite(fuel)||fuel<brief.estimated+brief.reserve||fuel>brief.capacity){
    throw new Error('請選擇足夠的航程及備用燃油，並符合本航班的加油上限。');
  }
  const f=makeRegionalFlight(departure,destination,aircraft,'cold',wind,brief.route);
  const rent=hangarPrices[aircraft.id]&&!owned?4500:0;
  return Object.assign(f,{mission:'passenger',lesson:'airline',fuel:0,fuelStart:fuel,passengers:brief.passengers,
    service:{id:crypto.randomUUID(),rent,owned,targetFuel:fuel,referencePayload:brief.capacity+brief.passengers*95,
      boarded:0,delivered:0,door:false,pushed:false,pushing:0,progress:0,
      mode:null,seatBelts:true,cabinLights:true,comfort:100,groundcrewUpgrade:typeof FleetCommerce!=='undefined'&&FleetCommerce.kitOwned('groundcrew'),comfortUpgrade:typeof FleetCommerce!=='undefined'&&FleetCommerce.kitOwned('comfort'),weather,time,brief}});
}
function runwayTowReady(f){
  if(!f.regional||!f.ground||f.airborne||f.finished||f.tow||f.power>.08||
      Math.hypot(f.vx,f.vz)>1.2||f.bridge||f.service?.door||f.service?.pumping||
      f.service?.pushing||f.noseDoor||f.sideDoor) return false;
  if(f.service&&(f.service.boarded!==f.passengers||f.fuel<f.service.targetFuel)) return false;
  if(f.mission==='cargo'&&(!f.pallets.some(Boolean)||cargoBalance(f).problems.length)) return false;
  const frame=runwayCoordinates(f.x,f.z,f.departure);
  return Math.abs(frame.along)<=f.departure.length/2+450&&Math.abs(frame.cross)<=750;
}
function requestRunwayTow(f){
  if(!runwayTowReady(f)) return false;
  const airport=f.departure;
  const frame=runwayCoordinates(f.x,f.z,airport);
  const threshold=-airport.length/2+135;
  const pavedAlong=limit(frame.along,-airport.length/2+100,airport.length/2-100);
  const points=airport.shortField?[
    airportPoint(airport,airport.parkingAlong,0),
    airportPoint(airport,threshold-40,0)
  ]:[
    airportPoint(airport,pavedAlong,airport.apron),
    airportPoint(airport,threshold,airport.apron),
    airportPoint(airport,threshold,0),
    airportPoint(airport,threshold+48,0)
  ];
  f.tow={index:0,points};
  f.parkingBrake=true;
  f.phase='taxi';
  f.hold=null;
  return true;
}
function arrivalTowReady(f){
  return Boolean((f.service||f.mission==='cargo')&&f.arrivalTaxi&&f.ground&&f.landed&&!f.ended&&!f.finished&&!f.tow&&!f.awaitingService&&
    Math.hypot(f.vx,f.vz)<1.2);
}
function requestGateTow(f){
  if(!arrivalTowReady(f)) return false;
  const airport=f.destination;
  const {along,cross}=runwayCoordinates(f.x,f.z,airport);
  const exit=limit(Math.max(440,along+100),-airport.length/2+100,airport.length/2-90);
  const onRunway=Math.abs(cross)<airport.width/2+10;
  f.tow={index:0,arrival:true,points:[
    ...(onRunway?[airportPoint(airport,exit,0)]:[]),
    airportPoint(airport,onRunway?exit:limit(along,-airport.length/2+100,airport.length/2-90),airport.apron),
    parkingPoint(airport)
  ]};
  f.parkingBrake=true;
  f.power=0;
  stopNavigation(f);
  return true;
}
function finishRunwayTow(f){
  if(!f.tow) return false;
  const arrival=Boolean(f.tow.arrival),airport=arrival?f.destination:f.departure;
  const target=f.tow.points[f.tow.points.length-1];
  f.x=target.x;f.z=target.z;
  f.y=airport.elevation+f.aircraft.gearHeight;
  f.heading=arrival?wrapAngle(airport.heading+Math.PI):airport.heading;
  f.vx=f.vy=f.vz=f.vs=f.speed=0;
  f.pitch=f.bank=f.pitchRate=f.bankRate=f.yawRate=0;
  f.tow=null;
  f.parkingBrake=true;
  if(arrival){
    f.phase='arrival';
    f.taxiIndex=f.arrivalTaxi.length-1;
    f.awaitingService=true;
    return true;
  }
  f.taxiIndex=f.taxi.length;
  f.start='runway';f.phase='takeoff';
  if(f.service){f.service.pushed=true;f.service.pushing=0;}
  return true;
}
function stepRunwayTow(f,dt){
  const tow=f.tow,airport=tow.arrival?f.destination:f.departure;
  f.parkingBrake=true;
  const target=tow.points[tow.index];
  const dx=target.x-f.x,dz=target.z-f.z;
  const distance=Math.hypot(dx,dz);
  const speed=Math.min(12,Math.max(2,distance*.75));
  f.elapsed+=dt;
  if(distance>.025){
    const heading=Math.atan2(dx,-dz);
    const turn=wrapAngle(heading-f.heading);
    f.heading=wrapAngle(f.heading+limit(turn,-.95*dt,.95*dt));
    const step=Math.abs(turn)<.10?Math.min(distance,speed*dt):0;
    f.vx=dx/distance*step/dt;f.vz=dz/distance*step/dt;
    f.x+=f.vx*dt;f.z+=f.vz*dt;
  }else{
    f.x=target.x;f.z=target.z;f.vx=f.vz=0;
    tow.index++;
    if(tow.index===tow.points.length){finishRunwayTow(f);return;}
  }
  f.y=airport.elevation+f.aircraft.gearHeight;
  f.pitch=f.bank=f.pitchRate=f.bankRate=f.yawRate=f.vy=f.vs=0;
  f.speed=Math.hypot(f.vx,f.vz);
}
const passengerBridgeSeconds=4;
function setPassengerDoor(f,open){
  if(!groundServiceAllowed(f)||!f.bridge||f.finished) return;
  const service=f.service;
  service.door=open;
  service.bridgeElapsed=0;
  service.progress=0;
  service.bridgeDelay=open?passengerBridgeSeconds:0;
  service.mode=open?(f.awaitingService?'exit':'board'):null;
}
function updatePassengerService(f,dt){
  const service=f.service;
  if(!service||f.finished) return;
  if(service.pumping&&groundServiceAllowed(f)){
    f.fuel=Math.min(service.targetFuel,f.fuel+110*dt);
    if(f.fuel>=service.targetFuel) service.pumping=false;
  }
  if(service.mode&&service.door&&f.bridge&&groundServiceAllowed(f)){
    const previous=service.bridgeElapsed||0;
    service.bridgeElapsed=previous+dt;
    const delay=Math.min(service.bridgeDelay??passengerBridgeSeconds,passengerBridgeSeconds);
    service.progress+=6*(service.groundcrewUpgrade?1.3:1)*(Math.max(0,service.bridgeElapsed-delay)-Math.max(0,previous-delay));
    const count=Math.floor(service.progress);
    if(count){
      service.progress-=count;
      if(service.mode==='board') service.boarded=Math.min(f.passengers,service.boarded+count);
      else{
        const exiting=Math.min(service.boarded,count);
        service.boarded-=exiting;
        service.delivered+=exiting;
      }
    }
  }
  if(service.pushing>0){
    const distance=Math.min(service.pushing,2*dt);
    f.x-=Math.sin(f.heading)*distance;
    f.z+=Math.cos(f.heading)*distance;
    service.pushing-=distance;
    if(service.pushing===0){service.pushed=true;f.parkingBrake=true;}
  }
  if(!f.ground){
    const motion=Math.max(0,Math.abs(f.bank)-.30)+Math.max(0,Math.abs(f.pitchRate)-.10);
    if(motion>0){
      service.comfort=Math.max(0,service.comfort-motion*dt*.9*(service.comfortUpgrade?.75:1));
      service.roughPhase=f.phase==='approach'?'進場':'飛行中';
    }
  }
  if(f.touchdown&&!service.landingScored){
    service.landingScored=true;
    service.landingPenalty=Math.round(Math.max(0,-f.touchdown.verticalSpeed-1.3)*9);
    service.comfort=Math.max(0,service.comfort-service.landingPenalty);
  }
}
function settlePassenger(f,result){
  const career=readCareer();
  const service=f.service;
  const id=service?.id;
  if(id&&career.receipts[id]) return career.receipts[id];
  const success=result==='任務完成';
  const base=success?Math.round(f.passengers*180*(service?.diverted?.55:1)):0;
  const punctual=success&&service&&!service.diverted&&f.elapsed<=service.brief.schedule*60?Math.round(base*.12):0;
  const fuel=Math.round(Math.max(0,f.fuelStart-f.fuel)*.8);
  const handling=service?1200:0;
  const rent=service?.rent??0;
  const owned=service?.owned??Boolean(service&&!rent&&career.owned?.[f.aircraft.id]);
  const maintenance=service&&!owned?(success?(service.landingPenalty||0)*110:3500):0;
  const net=base+punctual-fuel-handling-maintenance-rent;
  const receipt={base,punctual,fuel,handling,maintenance,rent,net,comfort:Math.round(service?.comfort??100)};
  if(owned&&(f.airborne||f.touchdown||success)){
    const airborneWear=2+Math.min(8,Math.floor(f.elapsed/3600));
    const impactWear=f.ended&&!success&&f.touchdown?12:Math.ceil((service.landingPenalty||0)/4);
    const oldCondition=hangarCondition(career,f.aircraft.id);
    const condition=Math.max(0,oldCondition-airborneWear-impactWear);
    (career.condition??={})[f.aircraft.id]=condition;
    Object.assign(receipt,{condition,wear:oldCondition-condition});
  }
  career.money+=net;
  if(id){
    career.receipts[id]=receipt;
    if(career.passengerSaves) delete career.passengerSaves[id];
    if(career.active?.service.id===id) career.active=passengerCheckpoints(career).at(-1)??null;
  }
  try{localStorage.setItem(careerKey,JSON.stringify(career));return receipt;}catch{return null;}
}
const regionalContracts={
  sightseeing:{label:'臺北觀光 · 松山返場',from:'RCSS',to:'RCSS',base:4200},
  ferry:{label:'飛機調度 · 松山至花蓮',from:'RCSS',to:'RCYU',base:5700},
  islandMedevac:{label:'離島醫療包機 · 松山至澎湖',from:'RCSS',to:'RCQC',base:9800},
  asiaCargo:{label:'國際急件貨運 · 桃園至香港',from:'RCTP',to:'VHHH',base:18500},
  globalExpress:{label:'跨國包機調度 · 桃園至東京成田',from:'RCTP',to:'RJAA',base:32000}
};
function regionalContractPlan(kind){
  const contract=regionalContracts[kind];
  const departure=allAirports.find(a=>a.code===contract.from)||taiwanAirports[0];
  const destination=allAirports.find(a=>a.code===contract.to)||taiwanAirports[1];
  const route=kind==='sightseeing'?[
    {name:'臺北東側爬升',...airportPoint(departure,8500,0)},
    {name:'北海岸轉向',...geoPoint(25.23,121.62)},
    {name:'淡水河口觀景',...geoPoint(25.185,121.408)},
    ...regionalRoute(departure,destination).slice(-2)
  ]:regionalRoute(departure,destination);
  return {departure,destination,route};
}
function attachContract(f,kind,base){
  f.contract={id:crypto.randomUUID(),kind,base};
  return f;
}
function makeRegionalContract(kind,wind){
  const {departure,destination,route}=regionalContractPlan(kind);
  const sightseeing=kind==='sightseeing';
  const aircraft=fleet.find(a=>a.id==='a223');
  const f=makeRegionalFlight(departure,destination,aircraft,'cold',wind,route);
  const fuel=sightseeing?3000:4500;
  Object.assign(f,{lesson:kind,fuel,fuelStart:fuel,passengers:sightseeing?2:0});
  return attachContract(f,kind,regionalContracts[kind].base);
}
function settleContract(f){
  const career=readCareer();
  const {id,kind,base,cargoAtTakeoff}=f.contract;
  if(career.receipts[id]) return career.receipts[id];
  const gross=kind==='cargo'?base+Math.round((cargoAtTakeoff||0)*.28):base;
  const fuel=Number.isFinite(f.fuelStart)?Math.round(Math.max(0,f.fuelStart-f.fuel)*.8):0;
  const receipt={base:gross,fuel,net:Math.max(0,gross-fuel)};
  career.money+=receipt.net;
  career.receipts[id]=receipt;
  try{localStorage.setItem(careerKey,JSON.stringify(career));return receipt;}catch{return null;}
}
function recordFlight(f,result){
  if(f.contract&&result==='任務完成'&&!f.rewardPaid){
    f.receipt=settleContract(f);
    if(f.receipt){f.reward=f.receipt.net;f.rewardPaid=true;}
  }
  if(f.mission==='passenger'&&!f.rewardPaid&&(f.service||result==='任務完成')){
    f.receipt=settlePassenger(f,result);
    if(f.receipt){f.reward=f.receipt.net;f.rewardPaid=true;}
  }
  const row={aircraft:f.aircraft.name,departure:f.departure.code,destination:f.destination.code,
    reward:f.reward||0,passengers:f.passengers||0,seconds:Math.round(f.elapsed),date:new Date().toISOString(),result};
  try {localStorage.setItem(flightLogKey,JSON.stringify([row,...readFlightLog()].slice(0,50)));}
  catch {return false;}
  return true;
}
function makeRegionalFlight(departure,destination,aircraft,start,wind,waypoints){
  const air=start==='air', cold=start==='cold';
  const position=cold?parkingPoint(departure):airportPoint(departure,air?1700:-departure.length/2+95,0);
  const heading=cold?wrapAngle(departure.heading+Math.PI):departure.heading;
  const speed=air?aircraft.approach*.66:0;
  const threshold=-departure.length/2+95;
  const first=airportPoint(departure,departure.parkingAlong??threshold+40,departure.shortField?0:departure.apron);
  const holding=airportPoint(departure,departure.shortField?threshold:threshold+40,0);
  const flight={
    ...position,heading,pitch:0,bank:0,pitchRate:0,bankRate:0,yawRate:0,
    y:air?950:departure.elevation+aircraft.gearHeight,
    vx:Math.sin(heading)*speed,vy:0,vz:-Math.cos(heading)*speed,
    trim:0,power:air?.58:0,flaps:0,ground:!air,landed:false,ended:false,
    stall:false,speed,vs:0,wind,elapsed:0,airborne:air,touchdown:null,
    aircraft,departure,destination,start,regional:true,
    battery:!cold,engines:Array(aircraft.geometry[4]).fill(!cold),
    lights:false,parkingBrake:cold,gear:!air||!aircraft.retract,reverse:false,spoilers:false,
    route:waypoints,waypoint:0,pallets:[0,0,0],noseDoor:false,boost:aircraft.role==='fighter',bridge:false,awaitingService:false,
    taxi:[{name:departure.shortField?'從機坪滑入跑道':'滑行至跑道端',...first},
      {name:departure.shortField?'沿跑道滑至起飛端':'轉入跑道',...holding}],
    taxiIndex:0,arrivalTaxi:null,phase:cold?'cold':air?'cruise':'takeoff',recorded:false,finished:false
  };
  const finalFlight=aircraft.helicopter?configureHelicopterFlight(flight):flight;
  if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.initFlight){
    SkyboundMissionSM.initFlight(finalFlight);
  }
  return finalFlight;
}
function makeCruiseTrial(departure,destination,aircraft,tailwind,fast=false,indicated=false){
  const heading=Math.atan2(destination.x-departure.x,departure.z-destination.z);
  const altitude=indicated?2500:35000*.3048;
  const along=distance=>({x:departure.x+distance*Math.sin(heading)-(indicated?38000:0),z:departure.z-distance*Math.cos(heading)});
  const route=[{...along(350000),name:'巡航驗證終點'}];
  const flight=makeRegionalFlight(departure,destination,aircraft,'air',0,route);
  flight.fastCruise=fast;
  flight.iasTrial=indicated;
  flight.y=altitude;
  const air=atmosphere(altitude);
  const tas=(flight.fastCruise?cruiseMachTarget(flight)*(indicated?.86:1):.80)*air.sound;
  const wind=tailwind/knotsPerMps;
  const speed=tas+wind;
  const pitch=(aircraft.mass*9.80665/(.5*air.density*tas*tas*aircraft.wingArea)-.27)/5.05-.036;
  return Object.assign(flight,along(15000),{
    heading,y:altitude,pitch,trim:pitch-.015,
    vx:Math.sin(heading)*speed,vz:-Math.cos(heading)*speed,
    windVector:{x:Math.sin(heading)*wind,z:-Math.cos(heading)*wind},
    speed:tas,power:.72,fuel:45000,fuelStart:45000,cruiseTrial:true,
    hold:{heading,altitude,mach:cruiseMachTarget(flight)}
  });
}
function makeClimbLesson(airport,aircraft,tailwind){
  const route=[{...airportPoint(airport,300000,0),name:'05L 延伸航向 · 巡航練習'}];
  const f=makeRegionalFlight(airport,airport,aircraft,'runway',0,route);
  const wind=tailwind/knotsPerMps;
  return Object.assign(f,{lesson:'climbLesson',climbLesson:{stable:0},
    fuel:45000,fuelStart:45000,
    windVector:{x:Math.sin(f.heading)*wind,z:-Math.cos(f.heading)*wind}
  });
}
function climbReady(f){
  return !f.ground&&f.battery&&!f.flaps&&!f.gear&&!f.spoilers&&f.engines.every(Boolean)&&f.fuel!==0&&
    f.y>f.departure.elevation+150&&flightSpeeds(f).ias*knotsPerMps>f.aircraft.rotation+15;
}
function updateClimbLesson(f,save){
  const lesson=f.climbLesson;
  if(f.ended||f.landed||f.fuel<=0){
    f.finished=true;
    f.awaitingService=false;
    lesson.failed=true;
    const reason=f.fuel<=0?'巡航練習失敗 · 燃油耗盡':'巡航練習失敗 · 中途接地';
    f.failReason=reason;
    f.recorded=save(f,reason);
    if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.fail) SkyboundMissionSM.fail(f,reason);
    return;
  }
  if(!f.airborne){
    if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.step) SkyboundMissionSM.step(f);
    return;
  }
  const speeds=flightSpeeds(f);
  const stable=Math.abs(f.y-35000*.3048)<60&&Math.abs(f.vy)<2&&
    Math.abs(speeds.mach-cruiseMachTarget(f))<.015&&!f.gear&&!f.flaps&&!f.spoilers;
  lesson.stable=stable?lesson.stable+simTick:0;
  if(lesson.stable<60){
    if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.step) SkyboundMissionSM.step(f);
    return;
  }
  f.finished=true;
  f.awaitingService=false;
  const result='巡航練習完成 · Mach '+speeds.mach.toFixed(3)+' · GS '+
    displayKmh(speeds.gs)+' km/h · 耗油 '+Math.round(f.fuelStart-f.fuel)+' kg';
  f.recorded=save(f,result);
  if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.complete) SkyboundMissionSM.complete(f,result);
}
function startEngine(f,index){
  if(f.engines[index]){
    f.engines[index]=false;
    return true;
  }
  if(f.service&&!f.airborne&&(!f.service.pushed||f.service.boarded!==f.passengers||f.fuel<=0)) return false;
  if(!f.battery || f.noseDoor || f.sideDoor || (f.mission==='cargo'&&f.phase==='cold'&&!f.pallets.some(Boolean)) || (f.aircraft.cargoLimit&&cargoBalance(f).problems.length)) return false;
  f.engines[index]=true;
  return true;
}
function updateRegionalFlight(f,save=recordFlight){
  if(f.aircraft.helicopter){
    updateHelicopterFlight(f,save);
    if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.step) SkyboundMissionSM.step(f);
    return;
  }
  const syncSM=()=>{if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.step) SkyboundMissionSM.step(f);};
  if(f.finished){
    f.awaitingService=false;
    syncSM();
    return;
  }
  if(f.tow){syncSM();return;}
  if(f.climbLesson){updateClimbLesson(f,save);return;}
  if(f.ended){
    f.finished=true;
    f.awaitingService=false;
    const reason=f.failReason||(f.crashedBuilding?'碰撞建築物墜毀':f.fuel<=0?'燃油耗盡':'落地失敗');
    f.failReason=reason;
    f.recorded=save(f,'落地失敗');
    if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.fail) SkyboundMissionSM.fail(f,reason);
    return;
  }
  if(f.landed){
    if(f.approach&&f.lesson==='free'&&Math.hypot(f.vx,f.vz)<1&&f.parkingBrake){
      f.finished=true;
      f.awaitingService=false;
      f.recorded=save(f,'降落練習完成');
      if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.complete) SkyboundMissionSM.complete(f,'降落練習完成');
      return;
    }
    if(!f.arrivalTaxi){
      const end=f.destination.parkingAlong??(f.touchdown.along<40?440:Math.min(f.destination.length/2-90,950));
      f.arrivalTaxi=[
        {name:'滑行至跑道出口',...airportPoint(f.destination,end,0)},
        {name:'滑出跑道',...airportPoint(f.destination,end,f.destination.apron)},
        {name:'滑至停機位',...parkingPoint(f.destination)}
      ];
      f.taxiIndex=0;
    }
    f.phase='arrival';
    const target=f.arrivalTaxi[f.taxiIndex];
    if(Math.hypot(f.x-target.x,f.z-target.z)<(f.taxiIndex===2?22:16)){
      if(f.taxiIndex<2) f.taxiIndex++;
      else if(Math.hypot(f.vx,f.vz)<1 && f.parkingBrake){
        if(f.mission==='passenger'||f.mission==='cargo'){
          f.awaitingService=true;
          const done=!f.engines.some(Boolean)&&(f.mission==='passenger'?(f.service?f.service.delivered===f.passengers&&!f.service.door&&!f.bridge:f.bridge):f.loadedAtDeparture&&!f.pallets.some(Boolean)&&!f.noseDoor&&!f.sideDoor);
          if(!done){syncSM();return;}
        }
        f.finished=true;
        f.awaitingService=false;
        const completedRoute=f.waypoint===f.route.length-1;
        const contractReady=completedRoute&&(!f.range||f.range.hit)&&(f.contract?.kind!=='cargo'||f.contract.cargoAtTakeoff>0);
        const result=f.contract?(contractReady?'任務完成':'航段或貨運條件未完成'):f.mission?'任務完成':'已落地並停妥';
        if(f.contract) f.contract.result=result;
        f.recorded=save(f,result);
        if(typeof SkyboundMissionSM!=='undefined'&&SkyboundMissionSM.complete) SkyboundMissionSM.complete(f,result);
        return;
      }
    }
    syncSM();
    return;
  }
  if(f.airborne){
    if(f.contract?.kind==='cargo'&&f.contract.cargoAtTakeoff===undefined){
      f.contract.cargoAtTakeoff=cargoBalance(f).mass;
    }
    f.phase=!f.cruiseTrial&&f.waypoint>=f.route.length-1?'approach':'cruise';
    if(f.mission==='fighter'&&f.waypoint===0&&f.y<610){syncSM();return;}
    const target=f.route[f.waypoint];
    if(f.waypoint<f.route.length-1&&Math.hypot(f.x-target.x,f.z-target.z)<(f.waypoint===f.route.length-2?1100:1900)) f.waypoint++;
    syncSM();
    return;
  }
  if(f.start!=='cold'){syncSM();return;}
  if(!f.engines.some(Boolean)){f.phase='cold';syncSM();return;}
  if(f.taxiIndex>=f.taxi.length){f.phase='takeoff';syncSM();return;}
  f.phase='taxi';
  const target=f.taxi[f.taxiIndex];
  if(Math.hypot(f.x-target.x,f.z-target.z)<16){ f.taxiIndex++; if(f.taxiIndex===f.taxi.length) f.phase="takeoff"; }
  syncSM();
}
function stopNavigation(f){
  if(f.hold?.speedBrake) f.spoilers=false;
  if(f.hold?.autoReverse) f.reverse=false;
  f.hold=null;
}
function navigationControls(f,target){
  const hold=f.hold, runway=f.destination;
  if(f.landed){
    hold.stage='rollout';
    const gs=Math.hypot(f.vx,f.vz);
    if(f.aircraft.jet&&!f.spoilers&&gs>18){f.spoilers=true;hold.speedBrake=true;}
    if((f.aircraft.jet||f.aircraft.reverse)&&gs>24){f.reverse=true;hold.autoReverse=true;}
    else if(hold.autoReverse&&gs<18){f.reverse=false;hold.autoReverse=false;}
    if(gs<.8){f.parkingBrake=true;stopNavigation(f);}
    return {roll:0,pitch:-.25,throttle:-.8,brake:true,
      rudder:limit(wrapAngle(runway.heading-f.heading)*2.2,-.42,.42)};
  }
  const frame=runwayCoordinates(f.x,f.z,runway);
  const threshold=runwayThresholdAlong(runway);
  const distance=threshold-frame.along;
  const approachLeg=f.waypoint>=f.route.length-2;
  const finalDistance=hold.finalDistance??limit((hold.altitude-runway.elevation)/.046,12500,65000);
  const intercept=airportPoint(runway,threshold-finalDistance,0);
  const remaining=Math.hypot(f.x-intercept.x,f.z-intercept.z);
  const speeds=flightSpeeds(f);
  const ias=speeds.ias*knotsPerMps;
  hold.cruiseIAS??=limit(ias,f.aircraft.approach+65,320);
  const crossGate=hold.forceApproach?2200:850;
  const hdgGate=hold.forceApproach?1.05:.70;
  const capture=distance>150&&distance<finalDistance+2500&&Math.abs(frame.cross)<crossGate&&
    Math.abs(wrapAngle(runway.heading-f.heading))<hdgGate;
  const descentRange=Math.max(38000,(hold.altitude-runway.elevation)/.0524-finalDistance+28000)
    +(f.fastCruise?Math.max(0,speeds.gs-250)*650:0);
  if((approachLeg||hold.forceApproach)&&capture) hold.stage='final';
  else if(hold.stage!=='final'&&hold.stage!=='descent'){
    hold.stage=(approachLeg||hold.forceApproach)&&remaining<descentRange?'descent':'route';
  }
  const final=hold.stage==='final';
  const approach=final||hold.stage==='descent';
  if(approach) hold.finalDistance=finalDistance;
  if(final&&distance<200&&(Math.abs(frame.cross)>runway.width*.42||
      f.y-runway.elevation-f.aircraft.gearHeight>42||ias>f.aircraft.approach+30)){
    stopNavigation(f);
    f.navMessage='進場未穩定 · 自動導航已退出，請加油門重飛';
    return {roll:0,pitch:.35,throttle:.7};
  }
  if(approachLeg||hold.forceApproach){
    if(remaining<4600) hold.interceptPassed=true;
    target=final?airportPoint(runway,frame.along+1800,0):
      hold.interceptPassed?airportPoint(runway,threshold-5200,0):intercept;
  }
  const dx=target.x-f.x,dz=target.z-f.z;
  const distToTarget=Math.hypot(dx,dz);
  const wind=flightWind(f);
  const crosswind=wind.x*Math.cos(runway.heading)+wind.z*Math.sin(runway.heading);
  const height=f.y-runway.elevation-f.aircraft.gearHeight;
  const flare=final&&distance<0&&height<(f.aircraft.jet?12:3.6);
  // Smooth decrab in the last 6m AGL for runway-aligned touchdown
  const decrabScale=flare&&height<6?limit(height/6,0,1):1;
  const crab=Math.atan2(crosswind,Math.max(30,speeds.tas))*decrabScale;
  // Cross-track derivative damping in final locks ILS centerline without S-turn oscillation
  const crossRate=f.vx*Math.cos(runway.heading)+f.vz*Math.sin(runway.heading);
  const locCorrection=limit((frame.cross+crossRate*3.2)/420,-.32,.32);
  let desired=final?runway.heading-crab-locCorrection:Math.atan2(dx,-dz);
  // LNAV Lead-Turn Anticipation on en-route waypoints (stays inside the 1900m waypoint sequencing radius)
  if(!approach&&!approachLeg&&f.route&&f.waypoint<f.route.length-1){
    const nextWp=f.route[f.waypoint+1];
    if(nextWp){
      const leg1=Math.atan2(dx,-dz);
      const leg2=Math.atan2(nextWp.x-target.x,-(nextWp.z-target.z));
      const turnDelta=Math.abs(wrapAngle(leg2-leg1));
      const turnRadius=limit((speeds.gs*speeds.gs)/(9.80665*0.46),450,2400);
      const leadDist=limit(turnRadius*Math.tan(Math.min(1.0,turnDelta*0.45)),450,2350);
      if(distToTarget<leadDist&&turnDelta>0.10){
        const blend=limit(1-distToTarget/leadDist,0,0.45);
        desired=leg1+wrapAngle(leg2-leg1)*blend;
      }
    }
  }
  const track=Math.atan2(f.vx,-f.vz);
  const heading=desired+limit(wrapAngle(desired-track)*.55,-.22,.22);
  const tas=Math.max(24,speeds.tas);
  const q=.5*1.225*Math.exp(-Math.max(0,f.y)/8500)*tas**2;
  let altitude=hold.altitude, feedForward=0;
  let targetIAS=Number.isFinite(hold.userIAS)?Math.max(f.aircraft.approach+18,hold.userIAS):hold.cruiseIAS;
  let terrainClearance=0;
  if(!final){
    const bearing=Math.atan2(dx,-dz);
    const directionX=Math.sin(bearing),directionZ=-Math.cos(bearing);
    // Speed-scaled GPWS look-ahead (15 km..34 km) prevents mountain clipping at high speeds
    const lookHorizon=limit(speeds.gs*52,15000,34000);
    const horizon=Math.min(lookHorizon,Math.max(distToTarget,15000));
    const margin=approach?300:340;
    for(const fraction of [.10,.25,.45,.68,.88,1]){
      const lookAhead=horizon*fraction;
      terrainClearance=Math.max(terrainClearance,regionalHeight(f.x+directionX*lookAhead,f.z+directionZ*lookAhead)+margin);
    }
    hold.terrainActive=terrainClearance>altitude+5;
    altitude=Math.max(altitude,terrainClearance);
  }else{
    hold.terrainActive=false;
  }
  if(approach){
    const alongDistance=final?Math.max(0,distance+(f.aircraft.jet?350:125)):hold.interceptPassed?
      Math.max(5200,distance):finalDistance+remaining;
    const glide=runway.elevation+f.aircraft.gearHeight+alongDistance*.0524;
    altitude=final?glide:Math.max(Math.min(hold.altitude,glide),terrainClearance);
    if(final||glide<altitude+1&&altitude<hold.altitude) feedForward=-Math.min(final?6:12,speeds.gs*.0524);
    targetIAS=final?f.aircraft.approach+5:Math.min(targetIAS,f.aircraft.approach+19+remaining/500);
    if(final){
      f.gear=true;
      if(ias<f.aircraft.approach+31) f.flaps=2;
      else if(ias<f.aircraft.approach+49) f.flaps=1;
    }
  }
  if(hold.speedBrake&&(!approach||height<140||ias<targetIAS+12)){
    f.spoilers=false;
    hold.speedBrake=false;
  }else if(approach&&f.aircraft.jet&&!f.spoilers&&height>220&&ias>targetIAS+26){
    f.spoilers=true;
    hold.speedBrake=true;
  }
  const vsCap=Number.isFinite(hold.userVS)&&!final?limit(Math.abs(hold.userVS),2,18):null;
  const maxClimbVS=vsCap??6;
  const maxDescVS=vsCap?-vsCap:(final?-8:-13);
  const desiredVS=flare?-.75:limit(feedForward+(altitude-f.y)*(final?.29:.095),maxDescVS,maxClimbVS);
  const lift=flightMass(f)*(9.80665+limit((desiredVS-f.vy)*1.2,-4,4))/(q*f.aircraft.wingArea*Math.max(.72,Math.cos(f.bank)));
  const fastQ=.5*atmosphere(f.y,f.temperatureOffset).density*tas**2;
  const attitude=f.fastCruise&&fastQ>14000?fastLevelPitch(f,fastQ,tas,desiredVS):
    Math.atan2(f.vy,tas)+(lift-.27-f.aircraft.flapLift[f.flaps])/5.05-.036;
  // Route navigation commands full power unless user engaged SPD Autothrottle; speed control takes over for landing.
  const approachPower=flare?0:limit(f.aircraft.jet?.23+f.flaps*.065+(targetIAS-ias)*.016:
    .40+f.flaps*.105+(targetIAS-ias)*.025,.12,1);
  let throttle=approach?limit((approachPower-f.power)*2.6,-.8,.8):1;
  if(!approach&&Number.isFinite(hold.userIAS)){
    const alphaFloor=ias<f.aircraft.approach+12;
    const cruisePower=alphaFloor?1:limit((f.aircraft.jet?.46:.54)+(targetIAS-ias)*.018,.18,1);
    throttle=limit((cruisePower-f.power)*2.4,-.75,.75);
  }
  const maxBank=final?.31:(f.aircraft.role==='fighter'?.65:f.aircraft.role==='trainer'?.45:.52);
  return {roll:limit(wrapAngle(heading-f.heading)*(final?3:2.4)-f.bank*.45,-maxBank,maxBank),
    pitch:limit((attitude-.015-f.trim-f.flaps*.008)/.24,-.80,.82),
    throttle,airBrake:f.fastCruise&&approach&&ias>targetIAS+55};
}
function autopilotControls(f){
  const hold=f.hold;
  if(!hold) return null;
  if(hold.nav) return navigationControls(f,activeTarget(f));
  if(hold.mach||f.fastCruise){
    const roll=limit(wrapAngle((hold.heading??f.heading)-f.heading)*2-f.bank*.35,-.45,.45);
    const {pitch,throttle}=hold.climb?climbCruiseControls(f):cruiseControls(f);
    return {roll,pitch,throttle};
  }
  const speeds=flightSpeeds(f);
  const ias=speeds.ias*knotsPerMps;
  const tas=Math.max(24,speeds.tas);
  const q=.5*1.225*Math.exp(-Math.max(0,f.y)/8500)*tas**2;
  const isToga=hold.mode==='toga';
  if(isToga){
    f.spoilers=false;
    if(f.flaps>1) f.flaps=1;
    if(f.y>=(hold.altitude??f.y+600)-60){
      hold.mode='hdg';
      f.navMessage='TO/GA 爬升完成 · 已轉入高度保持 (ALT HOLD)';
    }
  }
  const targetHdg=hold.heading??f.heading;
  // GPWS terrain floor protection in HDG/ALT mode
  let targetAlt=hold.altitude??f.y;
  const dirX=Math.sin(f.heading),dirZ=-Math.cos(f.heading);
  const lookDist=limit(speeds.gs*38,6000,22000);
  let terrainFloor=0;
  for(const frac of [.15,.45,.75,1]){
    terrainFloor=Math.max(terrainFloor,regionalHeight(f.x+dirX*lookDist*frac,f.z+dirZ*lookDist*frac)+260);
  }
  hold.terrainActive=terrainFloor>targetAlt+5;
  targetAlt=Math.max(targetAlt,terrainFloor);

  const maxVS=isToga?8.5:(Number.isFinite(hold.userVS)?limit(Math.abs(hold.userVS),2,14):6.5);
  const desiredVS=isToga?limit((targetAlt-f.y)*.16,4.5,8.5):limit((targetAlt-f.y)*.12,-maxVS,maxVS);
  const lift=flightMass(f)*(9.80665+limit((desiredVS-f.vy)*1.15,-3.8,3.8))/(q*f.aircraft.wingArea*Math.max(.72,Math.cos(f.bank)));
  const attitude=Math.atan2(f.vy,tas)+(lift-.27-f.aircraft.flapLift[f.flaps])/5.05-.036;
  const pitch=limit((attitude-.015-f.trim-f.flaps*.008)/.24,-.72,.82);
  const maxBank=isToga?.18:(f.aircraft.role==='fighter'?.55:.44);
  const roll=limit(wrapAngle(targetHdg-f.heading)*2.1-f.bank*.45,-maxBank,maxBank);

  let throttle=1;
  if(!isToga&&Number.isFinite(hold.userIAS)){
    const minSafe=f.aircraft.approach+16;
    const tgtIAS=Math.max(minSafe,hold.userIAS);
    const alphaFloor=ias<minSafe-4;
    const targetPower=alphaFloor?1:limit((f.aircraft.jet?.44:.52)+f.flaps*.07+(tgtIAS-ias)*.018,.15,1);
    throttle=limit((targetPower-f.power)*2.5,-.75,.75);
  }
  return {roll,pitch,throttle};
}
function computeAutopilotFMA(f){
  if(!f?.hold) return {active:false,ap:'AP OFF',lat:'MANUAL',vert:'MANUAL',thr:'MAN THR',detail:'手動操控'};
  const h=f.hold;
  if(h.mode==='toga'){
    return {active:true,ap:'AP ON',lat:'GA TRK',vert:'TO/GA '+Math.round(h.altitude||0)+'m',thr:'TOGA MAX',detail:'重飛爬升中',mode:'toga'};
  }
  if(h.nav){
    const st=h.stage||'route';
    const lat=st==='final'?'LOC ★':st==='rollout'?'ROLLOUT':'LNAV';
    const vert=h.terrainActive?'GPWS ↑':st==='final'?'G/S ★':st==='descent'?'VNAV DES':st==='rollout'?'FLARE/BRK':'VNAV '+Math.round(h.altitude||0)+'m';
    const thr=st==='rollout'?'REV/IDLE':(st==='final'||st==='descent')?'A/T APP':Number.isFinite(h.userIAS)?'A/T '+Math.round(h.userIAS)+'kt':'THR CLB/CRZ';
    const detail=st==='final'?'ILS 自動進場降落':st==='descent'?'自動下降進場':st==='rollout'?'接地減速煞停':'LNAV 航路導航';
    return {active:true,ap:'AP ON',lat,vert,thr,detail,stage:st,mode:'nav'};
  }
  const hdgDeg=Math.round(((h.heading??f.heading)*180/Math.PI%360+360)%360);
  const lat='HDG '+String(hdgDeg).padStart(3,'0')+'°';
  const vert=h.terrainActive?'GPWS ↑':h.climb?'CLB '+Math.round(h.altitude||0)+'m':'ALT '+Math.round(h.altitude||0)+'m';
  const thr=h.mach?'MACH '+h.mach.toFixed(2):Number.isFinite(h.userIAS)?'A/T '+Math.round(h.userIAS)+'kt':'THR MAX';
  return {active:true,ap:'AP ON',lat,vert,thr,detail:'航向／高度保持',mode:'hdg'};
}
function rangeShot(f){
  const range=f.range;
  if(!range||f.finished||f.ground||range.hit||!range.rounds) return false;
  range.rounds--;
  const dx=range.x-f.x,dz=range.z-f.z;
  const distance=Math.hypot(dx,dz);
  const yaw=Math.abs(wrapAngle(Math.atan2(dx,-dz)-f.heading));
  const pitch=Math.abs(Math.atan2(range.y-f.y,distance)-f.pitch);
  range.hit=distance>250&&distance<2600&&yaw<.105&&pitch<.12;
  range.message=range.hit?'命中訓練靶 · 返回機場':range.rounds?'未命中 · 調整機鼻後再射擊':'彈藥用盡 · 可重飛';
  return range.hit;
}
function activeTarget(f){
  if(f.tow) return {...f.tow.points[f.tow.index],name:f.tow.arrival?'拖車牽引至停機位':'拖車牽引至跑道'};
  if(f.phase==='arrival') return f.arrivalTaxi[f.taxiIndex];
  if(f.phase==='taxi'||f.phase==='cold') return f.taxi[f.taxiIndex];
  return f.route[f.waypoint];
}
if(typeof module!=='undefined') Object.assign(globalThis,{makeRegionalFlight,startEngine,updateRegionalFlight,activeTarget,readFlightLog,makeCruiseTrial,makeClimbLesson,climbReady,navigationControls,autopilotControls,computeAutopilotFMA,stopNavigation,rangeShot,makeRegionalContract,attachContract,makePassengerFlight,updatePassengerService,savePassenger,readCareer,recordFlight,passengerBrief});



// One parking coordinate is shared by guidance, the yellow map marker and towing.
function arrivalParkingTarget(f){
 if(!f?.destination||!f.ground||!f.landed||f.finished)return null;
 return {...parkingPoint(f.destination),y:f.destination.elevation,code:f.destination.code+' A1',name:'指定停機位 A1'};
}

// Airport dimensions are advisory: passenger type is a mission rule, not a runway-size lock.
function canDispatchPassenger(aircraft,from,to){return Boolean(aircraft?.role==='passenger'&&from&&to);}
function airportRunwayLabel(r){return r.name+' '+r.length+' × '+r.width+' m'+(r.gameExpanded?'（遊戲擴建）':'');}
// Refresh only the expanded airport in old browser checkpoints, keeping money and service state intact.
function refreshExpandedAirportReferences(f){
 if(!f)return;
 let departureChanged=false;
 const oldDeparture=f.departure;
 for(const key of ['departure','destination'])if(f[key]?.code==='RCSS'){
  const current=allAirports.find(a=>a.code==='RCSS');
  if(current&&(f[key].length!==current.length||f[key].apron!==current.apron)){
   f[key]={...f[key],...current};if(key==='departure')departureChanged=true;
   if(key==='destination'&&f.arrivalTaxi&&!f.tow){f.arrivalTaxi=null;f.taxiIndex=0;}
  }
 }
 if(departureChanged&&!f.tow&&f.ground&&!f.airborne){
  const a=f.departure,threshold=-a.length/2+95;
  f.taxi=[{name:'滑行至跑道端',...airportPoint(a,threshold+40,a.apron)},{name:'轉入跑道',...airportPoint(a,threshold+40,0)}];f.taxiIndex=0;
  if(f.parkingBrake&&!f.engines?.some(Boolean)){
   const oldStand=parkingPoint(oldDeparture);
   if(Math.hypot(f.x-oldStand.x,f.z-oldStand.z)<80)Object.assign(f,parkingPoint(a),{y:a.elevation+f.aircraft.gearHeight});
  }
 }
}
