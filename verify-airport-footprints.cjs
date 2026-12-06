'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const dir=path.join(__dirname,'dist');
const THREE=require(path.join(dir,'three.js'));
const reference=JSON.parse(fs.readFileSync(path.join(dir,'models/airport-footprints.json'),'utf8'));
const ids={KORD:79.3,KSEA:263*.3048,EHAM:101,YSSY:50,YMML:75,RCTP:65,VHHH:102,EGLL:87,KLAX:84.4296,KSFO:67.3608,
  RJTT:115.7,RJAA:87.3,RJBB:86.4,RKSI:100.4,WSSS:81,VTBS:132.2,KJFK:321*.3048,
  OMDB:89,LTFM:90,WMKK:130,CYYZ:70,EDDF:70,OTHH:85,
  LSZH:41,PHNL:150*.3048,PANC:198*.3048,HECA:110,ZGSZ:98,RJCC:71.37,
  VVTS:70,WIII:61,SCEL:60,LFPG:95,ZBAA:98.3,ZSPD:102,
  RJFF:94.2,ROAH:88.5,RPLL:40,VVNB:88,ZGGG:110,NZAA:45,LIRF:60,LEMD:71,VABB:83.8,VIDP:101.9,
  CYVR:77,RJOO:38,VMMC:42,RKPC:55,FAOR:66,MMMX:50,SBGR:65,
  RCSS:35,RCKH:45,RCMQ:40,RCYU:30,RCFN:25,RCQC:28,RCBS:28,RCGI:16,RCLY:16};
const towerSites={EHAM:{x:-3769.11,z:-4021.11},YMML:{x:715.78,z:145.85},KSEA:{x:-499.09,z:910.8},KORD:{x:1368.52,z:-630.92},
  OMDB:{x:556.07,z:2256.94},LTFM:{x:-2010.92,z:-2176.12},WMKK:{x:1239.11,z:42.53},CYYZ:{x:1799.02,z:-448.01},
  LSZH:{x:-472,z:-1043.07},PHNL:{x:479.63,z:227.19},PANC:{x:-980.81,z:-1330.01},HECA:{x:-762.68,z:279.86},ZGSZ:{x:735.04,z:69.19},RJCC:{x:-979.58,z:-1027.2},
  VVTS:{x:550.22,z:-860.9},WIII:{x:-1118.98,z:-470.5},SCEL:{x:-806.18,z:-337.6}};
const airports=[...new Set([...Object.keys(ids),...Object.keys(reference.airports)])];
const sandbox=vm.createContext({THREE,ArrayBuffer,TextDecoder,URL,console,performance,
  fetch: async()=>({ok:true,json:async()=>({airports})})});
sandbox.self=sandbox;
sandbox.window=sandbox;
for(const file of ['geometry-utils.js','gltf-loader.js','region.js','building-collision.js','airport-surroundings.js']){
  vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),sandbox,{filename:file});
}

const shoelace=outline=>Math.abs(outline.reduce((acc,[x,z],i)=>{
  const [a,b]=outline[(i+1)%outline.length];
  return acc+x*b-a*z;
},0))*.5;

function verifyInternationalRunwayAlignment(){
  const report=fs.readFileSync(path.join(__dirname,'docs/airport-runway-comparison.csv'),'utf8');
  const rows=report.trimEnd().split(/\r?\n/).slice(1);
  const international=vm.runInContext('internationalAirports',sandbox);
  for(const field of international){
    const key=field.code+','+field.designator+'/'+field.reciprocal+',';
    const row=rows.find(line=>line.startsWith(key));
    assert.ok(row,field.code+' runway reference');
    // The dimensions come before the quoted runway list. The final columns contain numbers and URLs.
    const cells=row.split(',');
    const [length,width]=cells.slice(2,4).map(Number);
    assert.equal(field.length,length);
    assert.equal(field.width,width);
    const [near,far]=cells.slice(-13,-11).map(Number);
    assert.ok(near>=0&&far>=0&&near+far<length,field.code+' threshold distances');
    assert.equal(sandbox.runwayThresholdAlong(field),-length/2+near,field.code+' designator threshold');
    assert.equal(sandbox.runwayThresholdAlong(field,-1),length/2-far,field.code+' reciprocal threshold');
    const [latA,lonA,latB,lonB,lat,lon,axis]=cells.slice(-10,-3).map(Number);
    const expectedLat=(latA+latB)/2;
    const expectedLon=(lonA+lonB)/2;
    const east=(lonB-lonA)*111319.49*Math.cos(expectedLat*Math.PI/180);
    const north=(latB-latA)*110772;
    assert.ok(Math.hypot(east,north)>100,field.code+' physical runway ends');
    assert.ok(Math.abs(field.lat-expectedLat)<1e-8&&Math.abs(field.lon-expectedLon)<1e-8,field.code+' midpoint');
    assert.ok(Math.abs(field.lat-lat)<1e-8&&Math.abs(field.lon-lon)<1e-8,field.code+' reported midpoint');
    const delta=field.heading-Math.atan2(east,north);
    assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<1e-7,field.code+' approach axis');
    assert.ok(Math.abs(field.heading*180/Math.PI-axis)<1e-7,field.code+' reported axis');
  }
}

function isTerminalRoof(part){
  return part.isMesh&&(part.material.name==='Terminal_Metal'||part.material.name.startsWith('Terminal_Roof_'));
}

function roofArea(mesh){
  let area=0,inside;
  mesh.traverse(part=>{
    if(!isTerminalRoof(part))return;
    const positions=part.geometry.getAttribute('position');
    const list=part.geometry.index?.array??Uint32Array.from({length:positions.count},(_,i)=>i);
    const v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
    for(let i=0;i<list.length;i+=3){
      for(let j=0;j<3;j++)v[j].fromBufferAttribute(positions,list[i+j]).applyMatrix4(part.matrixWorld);
      const [a,b,c]=v;
      const cross=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
      area+=Math.abs(cross)*.5;
      if(Math.abs(cross)>1&&!inside)inside=a.clone().add(b).add(c).multiplyScalar(1/3);
    }
  });
  return {area,inside};
}

function verifyTaoyuanCatenary(mesh, outline, label){
  const minX=Math.min(...outline.map(point=>point[0]));
  const maxX=Math.max(...outline.map(point=>point[0]));
  const minZ=Math.min(...outline.map(point=>point[1]));
  const maxZ=Math.max(...outline.map(point=>point[1]));
  // The real section has two raised ridges with a low center, and low
  // outer eaves. Check both ridges independently on either detail level.
  const stations=[0,2/9,.5,7/9,1];
  const heights=stations.map(()=>-Infinity);
  const point=new THREE.Vector3();
  mesh.traverse(part=>{
    if(!isTerminalRoof(part))return;
    const positions=part.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld);
      if(point.x<minX-.01||point.x>maxX+.01||point.z<minZ-.01||point.z>maxZ+.01)continue;
      const station=(point.z-minZ)/(maxZ-minZ);
      for(let j=0;j<stations.length;j++){
        if(Math.abs(station-stations[j])<.06)heights[j]=Math.max(heights[j],point.y);
      }
    }
  });
  assert.ok(heights.every(Number.isFinite),label+' profile samples');
  assert.ok(heights[1]>22&&heights[3]>22,label+' ridge heights '+heights);
  assert.ok(heights[2]>13&&heights[2]<16,label+' central catenary '+heights);
  assert.ok(heights[0]<10&&heights[4]<10,label+' eaves '+heights);
}

async function verifyEmbeddedTexture(parser,textureIndex,label){
  const {textures,images}=parser.json;
  const source=images[textures[textureIndex].source];
  assert.equal(source.mimeType,'image/png',label);
  const data=await parser.getDependency('bufferView',source.bufferView);
  assert.equal(Buffer.from(data,0,8).toString('hex'),'89504e470d0a1a0a',label);
}

(async()=>{
  const loader=new THREE.GLTFLoader();
  // This geometry check runs without a browser image decoder.
  loader.register(()=>({name:'AIRPORT_BINARY_IMAGE_CHECK',loadTexture:()=>Promise.resolve(null)}));
  const actual={};
  const roofs=[];
  const fields=vm.runInContext('allAirports',sandbox);
  assert.deepEqual(Object.keys(reference.airports).sort(),
    Array.from(fields).filter(airport=>!airport.carrier).map(airport=>airport.code).sort(),
    'mapped terminal coverage for all selectable land airports');
  verifyInternationalRunwayAlignment();
  for(const code of airports){
    const bytes=fs.readFileSync(path.join(dir,'models/airports',code+'.glb'));
    const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const tower=gltf.scene.getObjectByName('Control_Tower');
    if(code in ids){
      const height=ids[code];
      const bounds=new THREE.Box3().setFromObject(tower,true);
      actual[code]=bounds.max.y-bounds.min.y;
      assert.ok(Math.abs(actual[code]-height)<1e-4,code);
      assert.ok(Math.abs(tower.userData.publishedHeightM-height)<1e-4,code);
    }
    if(reference.airports[code]){
      const expected=reference.airports[code];
      const group=gltf.scene.getObjectByName('Mapped_Terminals');
      const distant=gltf.scene.getObjectByName('Mapped_Terminals_Far');
      const facade=gltf.parser.json.materials.find(item=>item.name==='Terminal_Facade_Glass');
      assert.ok(facade,code+' facade material');
      await verifyEmbeddedTexture(gltf.parser,facade.pbrMetallicRoughness.baseColorTexture.index,code+' facade panels');
      await verifyEmbeddedTexture(gltf.parser,facade.emissiveTexture.index,code+' facade lighting mask');
      distant.updateWorldMatrix(true,true);
      let count=0;
      distant.traverse(node=>{if(node.isMesh)count++;});
      assert.ok(count>0&&count<=2,code+' distant terminal mesh batches');
      group.updateWorldMatrix(true,true);
      assert.equal(group.children.filter(node=>node.name.startsWith('Terminal_OSM_')).length,expected.terminals.length);
      if(code==='RCSS'){
        const facade=group.getObjectByName('Songshan_T1_Public_Facade');
        const observationDeck=group.getObjectByName('Songshan_T2_Observation_Deck');
        assert.ok(facade&&observationDeck);
        assert.ok(facade.getObjectByName('Songshan_T1_Airport_Lettering'));
        assert.ok(facade.children.some(node=>node.material?.name==='Songshan_Ochre_Tiles'));
        assert.equal(observationDeck.userData.livingWallLengthM,16);
        let coloredFar=false;
        distant.traverse(node=>{
          const color=node.isMesh&&node.geometry.getAttribute('color');
          if(!color) return;
          const fullScale=color.normalized?2**(8*color.array.BYTES_PER_ELEMENT)-1:1;
          if(color.array.some((value,index)=>index%color.itemSize===2&&value<.8*fullScale))coloredFar=true;
        });
        assert.ok(coloredFar,'RCSS low-detail color bands must be batched');
      }
      if(code==='RJTT'){
        const t1=expected.terminals.find(terminal=>terminal.marketplaceHall);
        const t1Detail=group.getObjectByName('Haneda_T1_Marketplace_and_Canopy');
        assert.ok(t1Detail?.getObjectByName('Haneda_T1_Lettering'));
        assert.ok(t1Detail.children.some(node=>node.material?.name==='Haneda_T1_Canopy'));
        const lantern=t1Detail.children.find(node=>node.material?.name==='Haneda_T1_Clerestory');
        assert.ok(lantern,'RJTT T1 arched lantern');
        const ridge=new THREE.Box3().setFromObject(lantern,true).max.y;
        const [cx,cz]=t1.marketplaceHall.landsideCenterXZ;
        let distantRidge=-Infinity;
        const vertex=new THREE.Vector3();
        distant.traverse(node=>{
          const positions=node.isMesh&&node.geometry.getAttribute('position');
          if(!positions)return;
          for(let i=0;i<positions.count;i++){
            vertex.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);
            if(vertex.x>=cx-43.01&&vertex.x<=cx+2.01&&Math.abs(vertex.z-cz)<=9.51)
              distantRidge=Math.max(distantRidge,vertex.y);
          }
        });
        assert.ok(ridge>t1.height+9&&Math.abs(distantRidge-ridge)<.001,'RJTT T1 near and distant roof ridge');
        const north=t1.northSatellite;
        const t1Shell=group.getObjectByName('Terminal_OSM_'+t1.osmWay);
        const [mainSection,satelliteSection]=JSON.parse(t1Shell.userData.footprintSections);
        const [first,last]=north.outlineCutIndices;
        assert.deepEqual(satelliteSection,{heightM:north.heightM,outline:t1.outline.slice(first,last+1)});
        assert.equal(mainSection.heightM,t1.height);
        const sectionArea=shoelace(mainSection.outline)+shoelace(satelliteSection.outline);
        assert.ok(Math.abs(sectionArea-shoelace(t1.outline))<.01,'RJTT T1 split preserves the mapped footprint');
        const northDetail=group.getObjectByName('Haneda_North_Satellite_Timber_and_Mullions');
        assert.ok(northDetail?.children.some(node=>node.material?.name==='Haneda_T1_Satellite_Timber'));
        for(const gate of Object.keys(north.gatesXZ)){
          const sign=group.getObjectByName('Haneda_North_Gate_'+gate);
          assert.ok(sign, 'RJTT North Satellite gate '+gate);
          const [x,z]=north.gatesXZ[gate];
          assert.ok(Math.hypot(sign.position.x-x,sign.position.z-z)<8,'RJTT gate near its mapped point');
        }
        for(const [label,model] of [['near',t1Shell],['far',distant]]){
          let satellitePeak=-Infinity;
          model.traverse(node=>{
            if(!isTerminalRoof(node))return;
            const positions=node.geometry.getAttribute('position');
            const point=new THREE.Vector3();
            for(let i=0;i<positions.count;i++){
              point.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);
              if(point.x>-1180&&point.x<-1125&&point.z<-820&&point.z>-1180)
                satellitePeak=Math.max(satellitePeak,point.y);
            }
          });
          assert.ok(Math.abs(satellitePeak-north.heightM)<.001,'RJTT north satellite roof height '+label);
        }
        const bridges=group.getObjectByName('Haneda_North_Satellite_Jet_Bridges');
        assert.ok(bridges?.children.some(node=>node.material?.name==='Haneda_T1_Bridge_Bellows'));
        assert.deepEqual(JSON.parse(bridges.userData.mappedBridgePaths),north.jetBridges);
        assert.deepEqual(Object.keys(north.jetBridges),['25','26','27','28','29']);
        for(const [label,model] of [['near',bridges],['far',distant]]){
          const unmatched=new Set(Object.keys(north.jetBridges));
          const point=new THREE.Vector3();
          model.traverse(node=>{
            const positions=node.isMesh&&node.geometry.getAttribute('position');
            if(!positions)return;
            for(let i=0;i<positions.count&&unmatched.size;i++){
              point.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);
              if(point.y<4.5||point.y>8.2)continue;
              for(const gate of unmatched){
                const [x,z]=north.jetBridges[gate].pathXZ.at(-1);
                if(Math.hypot(point.x-x,point.z-z)<2.1)unmatched.delete(gate);
              }
            }
          });
          assert.equal(unmatched.size,0,'RJTT bridge cab geometry '+label+' '+[...unmatched]);
        }
        const t2=expected.terminals.find(terminal=>terminal.internationalHall);
        const t2Shell=group.getObjectByName('Terminal_OSM_'+t2.osmWay);
        const t2Detail=group.getObjectByName('Haneda_T2_International_Hall_and_Canopy');
        assert.ok(t2Shell&&t2Detail&&t2.holes.length===1);
        assert.ok(t2Detail.children.some(node=>node.material?.name==='Haneda_T2_Roof_Seams'));
        assert.ok(t2Detail.children.some(node=>node.material?.name==='Haneda_T2_Canopy_Soffit'));
        assert.equal(t2Detail.userData.internationalHallOsmWay,1435251058);
        const t2Peak=new THREE.Box3().setFromObject(t2Detail,true).max.y;
        assert.ok(Math.abs(t2Peak-t2.internationalHall.heightM)<.001,'RJTT T2 international roof peak');
        const roofXZ=t2.internationalHall.outlineXZ;
        const minX=Math.min(...roofXZ.map(p=>p[0])), maxX=Math.max(...roofXZ.map(p=>p[0]));
        const minZ=Math.min(...roofXZ.map(p=>p[1])), maxZ=Math.max(...roofXZ.map(p=>p[1]));
        let farPeak=0;
        distant.traverse(node=>{
          const positions=node.isMesh&&node.geometry.getAttribute('position');
          if(!positions)return;
          const point=new THREE.Vector3();
          for(let i=0;i<positions.count;i++){
            point.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);
            if(point.x<minX-.01||point.x>maxX+.01||point.z<minZ-.01||point.z>maxZ+.01)continue;
            farPeak=Math.max(farPeak,point.y);
          }
        });
        assert.ok(Math.abs(farPeak-t2Peak)<.001,'RJTT T2 distant international roof peak');
        const hall=group.getObjectByName('Haneda_T3_Departure_Hall');
        assert.ok(hall&&hall.getObjectByName('Haneda_T3_Lettering'));
        const roof=hall.children.find(node=>node.material?.name==='Haneda_T3_Roof');
        assert.ok(roof&&hall.children.some(node=>node.material?.name==='Haneda_T3_Skylight'));
        const size=new THREE.Box3().setFromObject(roof,true).getSize(new THREE.Vector3());
        assert.ok(Math.abs(size.x-92.5)<.001&&Math.abs(size.z-175)<.001,'RJTT T3 measured roof dimensions');
        const profile=expected.terminals.find(terminal=>terminal.departureHall).departureHall;
        const west=profile.centerXZ[0]-profile.roofWidthM/2;
        for(const [label,model] of [['near',roof],['far',distant]]){
          const heights=[-Infinity,-Infinity,-Infinity];
          model.traverse(node=>{
            const positions=node.isMesh&&node.geometry.getAttribute('position');
            if(!positions)return;
            const point=new THREE.Vector3();
            for(let index=0;index<positions.count;index++){
              point.fromBufferAttribute(positions,index).applyMatrix4(node.matrixWorld);
              if(Math.abs(point.x-west)>.02)continue;
              for(const [slot,t] of [0,.5,1].entries()){
                const z=profile.centerXZ[1]+(t-.5)*profile.roofLengthM;
                if(Math.abs(point.z-z)<.02)heights[slot]=Math.max(heights[slot],point.y);
              }
            }
          });
          assert.ok(heights.every(Number.isFinite),label+' West eave stations');
          assert.ok(Math.min(heights[0],heights[2])-heights[1]>5,label+' catenary sag');
        }
      }
      let totalArea=0;
      for(const terminal of expected.terminals){
        const building=group.getObjectByName('Terminal_OSM_'+terminal.osmWay);
        assert.ok(building,terminal.name);
        assert.deepEqual(Array.from(building.userData.footprintXZ),terminal.outline.flat());
        const {area}=roofArea(building);
        const holeArea=(terminal.holes||[]).reduce((area,ring)=>area+shoelace(ring),0);
        const referenceArea=shoelace(terminal.outline)-holeArea;
        totalArea+=referenceArea;
        assert.ok(Math.abs(area/referenceArea-1)<.002,terminal.name+' roof area '+area);
        const bounds=new THREE.Box3().setFromObject(building,true);
        const height=bounds.max.y-bounds.min.y;
        assert.ok(Math.abs(height-terminal.height)<1e-4,terminal.name+' model height');
        const roofMeshes=[];
        let hasFacadeUV=false;
        building.traverse(part=>{
          if(isTerminalRoof(part))roofMeshes.push(part);
          if(part.isMesh&&part.material.name==='Terminal_Facade_Glass'){
            const uvs=part.geometry.getAttribute('uv');
            hasFacadeUV=Boolean(uvs&&uvs.array.some(value=>value!==0));
          }
        });
        assert.ok(hasFacadeUV,terminal.name+' facade panel UVs');
        assert.equal(roofMeshes.length,1);
        const {min,max}=new THREE.Box3().setFromObject(roofMeshes[0],true);
        const roofRelief=max.y-min.y;
        if(terminal.roofProfile)assert.ok(roofRelief>2,terminal.name+' roof must retain its profile');
        if(terminal.roofProfile?.type==='taoyuan_terminal_1'){
          verifyTaoyuanCatenary(building,terminal.outline,'RCTP Terminal 1 near');
          verifyTaoyuanCatenary(distant,terminal.outline,'RCTP Terminal 1 far');
        }
        if(terminal.gateStations){
          const gates=JSON.parse(building.userData.gatePositionsXZ);
          assert.deepEqual(Object.keys(gates),['D11','D12','D13','D14','D15','D16','D17','D18']);
          const mappedLength=bounds.max.z-bounds.min.z;
          assert.ok(Math.abs(mappedLength/terminal.publishedLengthM-1)<.004,terminal.name+' published length');
          const side=terminal.outline.slice().sort((a,b)=>a[1]-b[1]);
          const start=side.slice(0,2).sort((a,b)=>a[0]-b[0])[0];
          const end=side.slice(-2).sort((a,b)=>a[0]-b[0])[0];
          for(const [gate,station] of Object.entries(terminal.gateStations)){
            assert.ok(Math.abs(gates[gate][0]-(start[0]+(end[0]-start[0])*station))<.01,gate);
            assert.ok(Math.abs(gates[gate][1]-(start[1]+(end[1]-start[1])*station))<.01,gate);
          }
          const detail=building.getObjectByName('Taoyuan_North_Concourse_Facade_and_Bridges');
          assert.ok(detail,terminal.name+' close facade and bridges');
          assert.ok(detail.children.some(part=>part.material?.name==='Taoyuan_North_Concourse_Orange'));
          assert.equal(distant.getObjectByName(detail.name),undefined);
        }
        if(roofMeshes[0].material.name.startsWith('Terminal_Roof_')){
          assert.ok(roofMeshes[0].geometry.getAttribute('uv'),terminal.name+' roof UVs');
          const {materials}=gltf.parser.json;
          const material=materials.find(item=>item.name===roofMeshes[0].material.name);
          await verifyEmbeddedTexture(gltf.parser,material.pbrMetallicRoughness.baseColorTexture.index,terminal.name+' roof panels');
        }
        roofs.push({code,runway:expected.runway,osmWay:terminal.osmWay,osmType:terminal.osmType,name:terminal.name,
          referenceArea,area,height,roofRelief,heightBasis:terminal.heightBasis,
          heightSource:terminal.heightSource,roofSource:terminal.roofSource,osmParentRelation:terminal.osmParentRelation});
      }
      assert.ok(Math.abs(roofArea(distant).area/totalArea-1)<.002,code+' distant terminal outlines');
      THREE.GLTFLoader=class {async loadAsync(){return gltf;}};
      sandbox.BuildingCollision.reset();
      const airport=fields.find(field=>field.code===code);
      const item={airport,local:Boolean(airport.shortField),
        group:new THREE.Group(), shell:new THREE.Group(),towerShell:new THREE.Group(),towerShellHeight:44.66,
        layout:{gateWall:276,apronZ:-65,terminalWidth:88,buildingLength:607,towerX:340,towerZ:-450},
        surroundings:{terminalDetails:new THREE.Group(),towerDetails:new THREE.Group()}};
      item.group.position.set(item.airport.x,item.airport.elevation,item.airport.z);
      item.group.rotation.y=-item.airport.heading;
      if(code==='RJBB'){
        const pending=[];
        THREE.GLTFLoader=class {loadAsync(){return new Promise((resolve,reject)=>pending.push({resolve,reject}));}};
        const flush=()=>new Promise(resolve=>setImmediate(resolve));
        // Leave before the first manifest callback, then leave again during transfer.
        sandbox.updateAirportModel(item,500,'ultra');
        sandbox.releaseAirportModel(item);
        await flush();
        assert.equal(pending.length,0);
        for(let i=0;i<3;i++){
          sandbox.updateAirportModel(item,500,'ultra');
          await flush();
          if(i<2)sandbox.releaseAirportModel(item);
        }
        assert.equal(pending.length,3);
        const survivor=item.modelPending;
        pending[1].reject(new Error('superseded download'));
        const abandoned=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
        let disposed=false;
        abandoned.geometry.addEventListener('dispose',()=>{disposed=true;});
        pending[0].resolve({scene:abandoned});
        await flush();
        assert.ok(disposed,'abandoned geometry released');
        assert.equal(item.group.children.length,0);
        assert.equal(item.modelPending,survivor);
        assert.ok(!item.retryModelAt);
        pending[2].resolve(gltf);
        await flush();
      }
      sandbox.updateAirportModel(item,500,'ultra');
      for(let attempt=0;!item.closeModel&&attempt<25;attempt++)await new Promise(resolve=>setImmediate(resolve));
      sandbox.updateAirportModel(item,500,'ultra');
      assert.equal(item.mappedTerminals,group);
      assert.equal(group.parent,item.group);
      assert.ok(item.closeModel.visible&&group.visible&&!distant.visible&&!item.towerShell.visible&&!item.surroundings.towerDetails.visible);
      if(code==='RJTT'){
        const satellite=sandbox.airportPoint(airport,940,-1143);
        const main=sandbox.airportPoint(airport,167,-1130);
        const compareHeight=airport.elevation+20;
        assert.equal(sandbox.BuildingCollision.test(satellite.x,compareHeight,satellite.z),null);
        assert.ok(sandbox.BuildingCollision.test(satellite.x,airport.elevation+12,satellite.z));
        assert.ok(sandbox.BuildingCollision.test(main.x,compareHeight,main.z));
      }
      assert.equal(item.terminalWindowMaterials.size,1,code+' shared terminal window material');
      const glass=Array.from(item.terminalWindowMaterials)[0];
      assert.equal(glass.emissiveIntensity,.03,code+' daylight windows');
      sandbox.updateAirportModel(item,500,'ultra',undefined,0);
      assert.equal(glass.emissiveIntensity,1.2,code+' nighttime windows');
      sandbox.updateAirportModel(item,500,'ultra',undefined,1);
      assert.equal(glass.emissiveIntensity,.03,code+' daylight restored');
      if(expected.landmark){
        const jewel=item.group.getObjectByName(code==='KLAX'?'Mapped_Theme_Building':'Mapped_Jewel');
        assert.equal(jewel.parent,item.group);
        assert.equal(jewel.userData.osmWay,expected.landmark.osmWay);
        const size=new THREE.Box3().setFromObject(jewel,true).getSize(new THREE.Vector3());
        assert.ok(Math.abs(size.y-expected.landmark.heightM)<1e-4);
      }
      if(expected.tower){
        assert.equal(item.towerShell.position.x,expected.tower.x);
        assert.equal(item.towerShell.position.z,expected.tower.z);
        assert.ok(item.towerShell.scale.y>0);
      }
      if(code in towerSites){
        item.group.updateMatrixWorld(true);
        const closeTower=item.closeModel.getObjectByName('Control_Tower');
        const center=item.group.worldToLocal(new THREE.Box3().setFromObject(closeTower,true)
          .getCenter(new THREE.Vector3()));
        const site=towerSites[code];
        assert.ok(Math.abs(center.x-site.x)<.05 && Math.abs(center.z-site.z)<.05,
          JSON.stringify(center));
        sandbox.updateAirportModel(item,15000,'ultra');
        assert.ok(item.towerShell.visible && !item.closeModel.visible);
        assert.ok(Math.abs(item.towerShell.position.x-center.x)<.05 &&
          Math.abs(item.towerShell.position.z-center.z)<.05);
        sandbox.updateAirportModel(item,500,'ultra');
      }
      for(const terminal of expected.terminals){
        const building=group.getObjectByName('Terminal_OSM_'+terminal.osmWay);
        building.updateWorldMatrix(true,true);
        const {inside}=roofArea(building);
        assert.ok(inside,terminal.name);
        assert.ok(sandbox.BuildingCollision.test(inside.x,inside.y-.2,inside.z),terminal.name);
        assert.equal(sandbox.BuildingCollision.test(inside.x,inside.y+70,inside.z),null);
      }
      for(const runway of [airport,...airport.additionalRunways||[]]){
        for(let along=-runway.length/2;along<=runway.length/2;along+=12){
          for(const cross of [-runway.width*.45,0,runway.width*.45]){
            const {x,z}=sandbox.airportPoint(runway,along,cross);
            assert.equal(sandbox.BuildingCollision.test(x,runway.elevation+1,z),null,
              code+' mapped buildings must clear runway '+runway.designator+' at '+along.toFixed(1)+' m');
          }
        }
      }
      sandbox.updateAirportModel(item,6500,'ultra');
      assert.ok(!item.closeModel.visible&&item.towerShell.visible&&!group.visible&&distant.visible);
      assert.equal(item.shell.visible,!expected.replaceApronShell,code+' apron shell visibility');
      const cameraNearTerminal=item.mappedTerminalBounds.getCenter(new THREE.Vector3());
      sandbox.updateAirportModel(item,6500,'low',cameraNearTerminal);
      assert.ok(item.closeModel.visible&&group.visible&&!distant.visible,code+' camera near a mapped terminal');
    }
  }
  sandbox.BuildingCollision.reset();
  sandbox.BuildingCollision.addPolygon('concave',[[0,0],[10,0],[10,3],[3,3],[3,10],[0,10]],14,0);
  assert.ok(sandbox.BuildingCollision.test(1,10,8));
  assert.equal(sandbox.BuildingCollision.test(8,10,8),null);
  assert.ok(sandbox.BuildingCollision.test(4,10,8,1));
  sandbox.BuildingCollision.addPolygon('courtyard',[[20,0],[30,0],[30,10],[20,10]],14,0,
    [[[23,3],[23,7],[27,7],[27,3]]]);
  assert.equal(sandbox.BuildingCollision.test(25,10,5),null);
  assert.ok(sandbox.BuildingCollision.test(25,10,5,2));
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({actual,roofs},null,2));
  console.log(JSON.stringify({towers:actual,terminalOutlines:roofs.length}));
})().catch(error=>{console.error(error);process.exitCode=1;});
