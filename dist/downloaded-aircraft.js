const downloadedAirframes={
  sf15:{file:'f15.glb',length:19.46,yaw:Math.PI,integratedGear:true},
  sa380:{
    file:'ac_a380-c4bd029f.glb',length:72.57,span:79.75,
    // Airbus A380 Aircraft Characteristics, sections 2-2 and 2-9.
    // Longitudinal stations are approximated to fit this airframe mesh.
    gearStations:[
      [0,5.6,[0],.53],
      [-6.23,37.5,[-.85,.85],.67],[6.23,37.5,[-.85,.85],.67],
      [-2.63,42,[-1.65,0,1.65],.67],[2.63,42,[-1.65,0,1.65],.67]
    ]
  },
  a223:{file:'ac_a220-22f0e703.glb',centerHeight:3.5}
};

const calibratedTurbofanAirframes = {
  sa380:{file:'aircraft/sa380.glb?materials=123&widebody=124&footprint=138',generated:true,integratedGear:true},
  sf748:{file:'aircraft/sf748.glb?materials=123&widebody=124&footprint=140',generated:true,integratedGear:true},
  a223:{file:'aircraft/a223.glb?materials=123&a223=174&cargo=175',generated:true,integratedGear:true}
};

function addAirframeDetails(object){
  object.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(object);
  const length=bounds.max.z-bounds.min.z;
  const ray=new THREE.Raycaster();
  const down=new THREE.Vector3(0,-1,0);
  const trim=new THREE.MeshStandardMaterial({color:0xb7c5cc,roughness:.34,metalness:.48});
  const beaconMaterial=new THREE.MeshStandardMaterial({color:0xa31d23,emissive:0x62030a,roughness:.25});
  const details=new THREE.Group();
  for(const [fraction,height,width] of [[.27,.26,.08],[.46,.18,.18],[.65,.24,.07]]){
    ray.set(new THREE.Vector3(0,bounds.max.y+1,bounds.min.z+length*fraction),down);
    const hit=ray.intersectObject(object,true)[0];
    if(!hit) continue;
    const beacon=fraction===.46;
    const geometry=beacon?new THREE.SphereGeometry(.11,20,12):new THREE.BoxGeometry(width,height,.35);
    const part=new THREE.Mesh(geometry,beacon?beaconMaterial:trim);
    part.position.copy(object.worldToLocal(hit.point.clone()));
    part.position.y+=beacon?.035:height*.45;
    if(beacon) part.scale.y=.48;
    else part.rotation.x=.26;
    part.castShadow=true;
    details.add(part);
  }
  object.add(details);
}

function updateDownloadedCarrierParts(model){
  const data=model.userData;
  const parts=data.downloadCarrierParts;
  if(!parts||!data.downloaded.visible)return;
  if(data.f14HighDef){
    const angle=THREE.MathUtils.degToRad((data.currentSweepDeg??20)-20);
    parts.left.rotation.y=angle;
    parts.right.rotation.y=-angle;
  }else if(data.fa18HighDef){
    const angle=THREE.MathUtils.degToRad(data.wingFoldAngleDeg??0);
    parts.left.rotation.z=-angle;
    parts.right.rotation.z=angle;
  }
  if(parts.hook&&parts.legacyHook)parts.hook.rotation.x=parts.legacyHook.rotation.x;
}

function updateDownloadedAircraft(model,profile,flight,livery,anisotropy,inspection='orbit',showCloseExterior=true,dt=0,rotorsPaused=false,prepareShaders=null){
  const data=model.userData;
  const referenceAsset=data.referenceAssetFailed?null:downloadedAirframes[profile.id];
  const calibratedAsset=data.calibratedAssetFailed?null:calibratedTurbofanAirframes[profile.id];
  const asset=calibratedAsset||referenceAsset||data.blenderAsset;
  if(!asset){
    if(showCloseExterior && !data.checkedBlenderAsset && typeof getSkyboundGlbManifest==='function'){
      data.checkedBlenderAsset=true;
      getSkyboundGlbManifest().then(manifest=>{
        if(manifest.aircraft?.includes(profile.id)){
          const profileRevision=profile.id==='c172s'?'&planform=5':profile.id==='c182'?'&planform=4':profile.id==='c152'?'&planform=3':
            ['f35a','pc12','c208','p2006t'].includes(profile.id)?'&planform=1':'';
          data.blenderAsset={file:'aircraft/'+profile.id+'.glb?materials=123&widebody=124&neo=128&cfm56=129&cf6=130&a340=132&footprint=145&a330=149&bcf=150&pf=152&rb211=153&e2=156&trent800=168&n1=169&nacelle=173&a223=174&cargo=175'+profileRevision,generated:true,integratedGear:true};
        }
      });
    }
    return;
  }
  if(asset.generated && !showCloseExterior && !data.downloadStarted)return;
  if(!data.downloadStarted){
    data.downloadStarted=true;
    data.activeProfileId=profile.id;
    new THREE.GLTFLoader().load('models/'+asset.file,gltf=>{
      if(data.disposed||data.activeProfileId!==profile.id){
        gltf?.scene?.traverse?.(o=>{if(o.geometry)o.geometry.dispose?.();});
        return;
      }
      const legacy=new THREE.Group();
      for(const child of [...model.children]){
        legacy.add(child);
      }
      model.add(legacy);
      const object=new THREE.Group();
      const airframe=new THREE.Group();
      airframe.add(gltf.scene);
      object.add(airframe);
      // Measure & position GLB strictly in local space BEFORE model.add(object) so airport elevation / altitude never corrupts Box3!
      if(asset.integratedGear){
        object.rotation.y=asset.yaw ?? 0;
        object.updateMatrixWorld(true);
        const bounds=new THREE.Box3().setFromObject(object);
        const size=bounds.getSize(new THREE.Vector3());
        const scale=asset.generated?1:asset.length/Math.max(.1,size.z);
        object.scale.setScalar(scale);
        object.updateMatrixWorld(true);
        const sb=new THREE.Box3().setFromObject(object);
        object.position.y=-profile.gearHeight-sb.min.y;
      }else{
        object.updateMatrixWorld(true);
        if(asset.span){
          const size=new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
          airframe.scale.set(asset.span/size.x,1,asset.length/size.z);
          object.updateMatrixWorld(true);
        }
        const bounds=new THREE.Box3().setFromObject(object);
        const clearance=asset.gearStations?1.15:.52;
        if(Number.isFinite(bounds.min.y)) object.position.y=-profile.gearHeight+clearance-bounds.min.y;
        object.updateMatrixWorld(true);
        addAirframeDetails(object);
      }
      object.visible=false;
      data.downloadLegacy=legacy;
      data.downloaded=object;
      data.downloadGear=[];
      data.downloadRotors=[];
      data.downloadFlaps=[airframe.getObjectByName("Flap_L"),airframe.getObjectByName("Flap_R")].filter(Boolean);
      if(asset.generated&&(data.f14HighDef||data.fa18HighDef)){
        const left=airframe.getObjectByName('Wing_Fold_Outer_L');
        const right=airframe.getObjectByName('Wing_Fold_Outer_R');
        const hook=airframe.getObjectByName('Tailhook');
        const legacyHook=legacy.getObjectByName(data.f14HighDef?'f14 tailhook':'fa18ArrestorHook');
        if(left&&right)data.downloadCarrierParts={left,right,hook,legacyHook};
      }
      object.traverse(part=>{
        if(part.isMesh){
          part.castShadow=part.receiveShadow=true;
          for(const material of Array.isArray(part.material)?part.material:[part.material]){
            if(asset.generated && /^(?:Mat_Primary|Mat_Secondary|Mat_Accent|Mat_Belly|Mat_Radome)$/.test(material.name)){
              material.roughness=Math.max(.42,material.roughness);
              material.metalness=Math.min(.20,material.metalness);
              material.envMapIntensity=.82;
              if(material.isMeshPhysicalMaterial){
                material.clearcoat=Math.min(.3,material.clearcoat);
                material.clearcoatRoughness=Math.max(.32,material.clearcoatRoughness);
              }
            }
            for(const key of ['map','normalMap','roughnessMap','metalnessMap']){
              if(material[key]) material[key].anisotropy=anisotropy;
            }
          }
        }
        if(/Landing_Gear|Tires/.test(part.name)) data.downloadGear.push(part);
        if(asset.generated){
          const engine=/^(?:Fan_Blades|Propeller_Hub)_(\d+)$/.exec(part.name);
          if(engine)data.downloadRotors.push({part,axis:'z',engine:Number(engine[1])-1});
          if(part.name==='Main_Rotor_Hub'||part.name==='Tail_Rotor'){
            data.downloadRotors.push({part,axis:part.name==='Main_Rotor_Hub'?'y':'x',engine:null});
          }
        }
      });
      if(!asset.integratedGear&&THREE.Raycaster){
        // Attach clean gear struts & tires strictly between -profile.gearHeight and GLB underside
        object.updateMatrixWorld(true);
        const wb=new THREE.Box3().setFromObject(object);
        const len=Math.max(1,wb.max.z-wb.min.z), cz=(wb.min.z+wb.max.z)*.5;
        const hs=(wb.max.x-wb.min.x)*.5, radius=profile.geometry?.[1]??2.0;
        const ray=new THREE.Raycaster(), up=new THREE.Vector3(0,1,0);
        const metal=new THREE.MeshStandardMaterial({color:0x8a959d,roughness:.35,metalness:.68});
        const tireMat=new THREE.MeshStandardMaterial({color:0x1b2026,roughness:.82});
        const tireR=Math.min(.52,Math.max(.34,radius*.22));
        const attachStrut=(gx,gz,axles,radius=tireR,pair=true)=>{
          ray.set(new THREE.Vector3(gx,-profile.gearHeight-1,gz),up);
          const hit=ray.intersectObject(airframe,true)[0];
          if(!hit) return;
          const localTop=object.worldToLocal(hit.point.clone());
          const localBot=object.worldToLocal(new THREE.Vector3(gx,-profile.gearHeight+radius,gz));
          const gap=localTop.y-localBot.y;
          if(gap<0.15) return;
          const strutG=new THREE.Group();
          const sGeo=new THREE.CylinderGeometry(radius*.20,radius*.17,gap+0.12,10);
          const sMesh=new THREE.Mesh(sGeo,metal);
          sMesh.position.set(localTop.x,(localTop.y+localBot.y)*.5+.04,localTop.z);
          strutG.add(sMesh);
          const tireGeo=new THREE.CylinderGeometry(radius,radius,radius*.52,20);
          tireGeo.rotateZ(Math.PI/2);
          if(axles.length>1){
            const beam=new THREE.Mesh(new THREE.BoxGeometry(radius*.6,radius*.33,axles.at(-1)-axles[0]+radius*.65),metal);
            beam.position.copy(localBot);
            strutG.add(beam);
          }
          const wheelOffset=radius*(pair?.52:.32);
          for(const axle of axles){
            for(const ox of [-wheelOffset,wheelOffset]){
              const wheel=new THREE.Mesh(tireGeo,tireMat);
              wheel.position.set(localBot.x+ox,localBot.y,localBot.z+axle);
              strutG.add(wheel);
            }
          }
          object.add(strutG);
          data.downloadGear.push(strutG);
        };
        if(asset.gearStations){
          for(const [x,fromNose,axles,tireRadius] of asset.gearStations){
            attachStrut(x,wb.min.z+fromNose,axles,tireRadius);
          }
        }else{
          const mainX=Math.min(hs*.26,radius*1.45);
          attachStrut(0,cz-len*.36,[0],tireR,false);
          attachStrut(-mainX,cz+len*.05,[0]);
          attachStrut(mainX,cz+len*.05,[0]);
        }
      }
      model.add(object);
      if(typeof window!=='undefined'&&window.SkyboundAircraftRegistry?.enhanceCivilAircraftModel){
        try{window.SkyboundAircraftRegistry.enhanceCivilAircraftModel(model,profile,flight,{downloaded:object});}catch{}
      }
    },undefined,()=>{
      if(typeof window!=='undefined'&&window.SkyboundAircraftRegistry?.markAssetFallback){
        try{window.SkyboundAircraftRegistry.markAssetFallback(profile.id,asset.file);}catch{}
      }
      if(calibratedAsset===asset&&referenceAsset){
        data.calibratedAssetFailed=true;
        data.downloadStarted=false;
      }else if(asset.generated){
        data.downloadFailed=true;
      }else{
        data.referenceAssetFailed=true;
        data.downloadStarted=false;
      }
    });
  }
  if(data.downloaded){
    // Keep any re-applied skin decals inside legacy so external GLB has zero overlapping decal slabs.
    if(data.decalGroup&&data.decalGroup.parent===model&&data.downloadLegacy){
      data.downloadLegacy.add(data.decalGroup);
    }
    // The traffic models have no moving flaps or boarding door geometry.
    const exteriorView=!['cockpit','panel','night','cabin','cargoDoor','mechanism'].includes(inspection);
    const movingSurfaces=flight&&((flight.flaps&&data.downloadFlaps.length!==2)||flight.airBrake||flight.spoilers||flight.noseOpen||flight.sideOpen||flight.service);
    let useExternal=asset.generated
      ? showCloseExterior && exteriorView && !livery && !movingSurfaces
      : asset.integratedGear||(!livery&&!flight?.flaps&&!(flight?.ground&&flight.service));
    if(useExternal&&prepareShaders&&!data.downloadShadersReady){
      if(!data.downloadShadersRequested){
        data.downloadShadersRequested=true;
        // Keep the procedural aircraft visible while the driver builds the GLB programs.
        prepareShaders(data.downloaded).catch(()=>{}).then(()=>{data.downloadShadersReady=true;});
      }
      useExternal=false;
    }
    data.downloaded.visible=useExternal;
    data.downloadLegacy.visible=!useExternal;
    // The simulator exposes two deployed settings for these trainers.
    const flapAngle=flight?.flaps>=2?Math.PI/6:flight?.flaps?Math.PI/18:0;
    for(const flap of data.downloadFlaps)flap.rotation.x=flapAngle;
    for(const part of data.downloadGear)part.visible=!flight||profile.retract===false||flight.gear!==false;
    if(asset.generated&&useExternal&&flight&&!rotorsPaused){
      for(const {part,axis,engine} of data.downloadRotors){
        if(engine===null){
          const rpm=flight.rotorRPM??0;
          // Rotate around the rotor shaft without changing the tilt of its disc.
          if(axis==='x')part.rotateX(dt*150*rpm);
          else part.rotateY(dt*39*rpm);
        }else{
          const speed=flight.engines?.[engine]===false?0:12+Math.max(0,flight.power||0)*95;
          part.rotation[axis]=(part.rotation[axis]+dt*speed)%(Math.PI*2);
        }
      }
    }
  }
  if(typeof window!=='undefined'&&window.SkyboundAircraftRegistry?.updateCivilArticulation&&!rotorsPaused){
    try{window.SkyboundAircraftRegistry.updateCivilArticulation(model,flight,dt,profile);}catch{}
  }
}
