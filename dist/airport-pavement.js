'use strict';
const mappedTaxiwaysMaterial = new THREE.MeshStandardMaterial({
  color:0x777874,roughness:.9,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:THREE.DoubleSide
});
const mappedApronMaterial = mappedTaxiwaysMaterial.clone();
mappedApronMaterial.color.setHex(0x95968e);
const mappedTaxiPaintMaterial = new THREE.MeshStandardMaterial({
  color:0xc99032,roughness:.85,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,side:THREE.DoubleSide
});

let mappedPavementDetail;
function getMappedPavementDetail() {
  if (mappedPavementDetail) return mappedPavementDetail;
  const size = 64;
  const heights = new Uint8Array(size * size * 4);
  let seed = 1917;
  for (let i = 0; i < heights.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    heights[i] = heights[i + 1] = heights[i + 2] = 72 + (seed >>> 25);
    heights[i + 3] = 255;
  }
  const grain = new THREE.DataTexture(heights, size, size);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  const taxiways = mappedTaxiwaysMaterial.clone();
  const aprons = mappedApronMaterial.clone();
  taxiways.bumpMap = aprons.bumpMap = grain;
  taxiways.bumpScale = .034;
  aprons.bumpScale = .016;
  return mappedPavementDetail = {taxiways, aprons};
}

function setMappedPavementWeather(wet, reflections) {
  mappedTaxiwaysMaterial.roughness = wet ? .48 : .91;
  mappedApronMaterial.roughness = wet ? .56 : .87;
  mappedTaxiwaysMaterial.envMapIntensity = wet && reflections ? .72 : .28;
  mappedApronMaterial.envMapIntensity = wet && reflections ? .60 : .24;
  if (mappedPavementDetail) {
    const {taxiways, aprons} = mappedPavementDetail;
    taxiways.roughness = mappedTaxiwaysMaterial.roughness;
    taxiways.envMapIntensity = mappedTaxiwaysMaterial.envMapIntensity;
    aprons.roughness = mappedApronMaterial.roughness;
    aprons.envMapIntensity = mappedApronMaterial.envMapIntensity;
  }
}

function* buildMappedPavement(data, airport, parent, sampleGround=regionalHeight, detailed=true) {
  const surface=[], line=[], aprons=[];
  const samples=new Map();
  const primaryWorld=(x,z)=>airportPoint(airport,-z,x);
  const runways=[airport,...(airport.additionalRunways||[])];
  const step=detailed?20:95;
  function height(x,z) {
    const key=x.toFixed(2)+','+z.toFixed(2);
    if(samples.has(key))return samples.get(key);
    const world=primaryWorld(x,z);
    const value=sampleGround(world.x,world.z)-airport.elevation;
    samples.set(key,value);
    return value;
  }
  const runwayEdges=runways.map(runway=>{
    const start=runwayCoordinates(airport.x,airport.z,runway);
    const delta=airport.heading-runway.heading;
    const sin=Math.sin(delta),cos=Math.cos(delta);
    const along=([x,z])=>start.along-x*sin-z*cos;
    const cross=([x,z])=>start.cross+x*cos-z*sin;
    return [
      (point,padding)=>along(point)+runway.length/2+padding,
      (point,padding)=>runway.length/2+padding-along(point),
      (point,padding)=>cross(point)+runway.width/2+padding,
      (point,padding)=>runway.width/2+padding-cross(point)
    ];
  });

  function outsideRunway(polygon,edges,padding){
    if(edges.some(edge=>polygon.every(point=>edge(point,padding)<=0)))return [polygon];
    const pieces=[];
    let candidates=polygon;
    for(const edge of edges){
      if(!candidates.length)break;
      const inner=[],outer=[];
      let a=candidates.at(-1),da=edge(a,padding);
      for(const b of candidates){
        const db=edge(b,padding);
        if((da<0)!==(db<0)){
          const fraction=da/(da-db);
          const intersection=[a[0]+fraction*(b[0]-a[0]),a[1]+fraction*(b[1]-a[1])];
          inner.push(intersection);
          outer.push(intersection);
        }
        (db<0?outer:inner).push(b);
        a=b;
        da=db;
      }
      if(outer.length>=3)pieces.push(outer);
      candidates=inner;
    }
    return pieces;
  }

  function addTriangle(output,a,b,c,offset,padding=0) {
    let polygons=[[a,b,c]];
    for(const runway of runwayEdges){
      polygons=polygons.flatMap(polygon=>outsideRunway(polygon,runway,padding));
      if(!polygons.length)return;
    }
    for(const polygon of polygons){
      for(let i=1;i+1<polygon.length;i++)writeTriangle(output,polygon[0],polygon[i],polygon[i+1],offset);
    }
  }
  function writeTriangle(output,a,b,c,offset) {
    const area=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
    if(Math.abs(area)<1e-8)return;
    const positiveY=area>0;
    for(const [x,z] of positiveY?[a,b,c]:[a,c,b])output.push(x,height(x,z)+offset,z);
  }
  function strip(output,a,b,normalA,normalB,radius,offset,padding=0) {
    const p=[a[0]+normalA[0]*radius,a[1]+normalA[1]*radius];
    const q=[a[0]-normalA[0]*radius,a[1]-normalA[1]*radius];
    const s=[b[0]+normalB[0]*radius,b[1]+normalB[1]*radius];
    const t=[b[0]-normalB[0]*radius,b[1]-normalB[1]*radius];
    addTriangle(output,p,q,s,offset,padding);
    addTriangle(output,q,t,s,offset,padding);
  }
  for(const [, , width, , nodes] of data.taxiways) {
    const points=[nodes[0]];
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i],dx=b[0]-a[0],dz=b[1]-a[1];
      const pieces=Math.max(1,Math.ceil(Math.hypot(dx,dz)/step));
      for(let k=1;k<=pieces;k++)points.push([a[0]+dx*k/pieces,a[1]+dz*k/pieces]);
    }
    const normals=points.slice(1).map((b,i)=>{
      const a=points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)||1;
      return [-dz/length,dx/length];
    });
    const offsets=points.map((point,i)=>{
      if(i===0)return normals[0];
      if(i===points.length-1)return normals.at(-1);
      const prev=normals[i-1],next=normals[i],x=prev[0]+next[0],z=prev[1]+next[1];
      const pin=Math.max(1,x*next[0]+z*next[1]);
      return [x/pin,z/pin];
    });
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      strip(surface,a,b,offsets[i-1],offsets[i],width/2,.09);
      if(detailed)strip(line,a,b,offsets[i-1],offsets[i],.09,.119,2);
      yield;
    }
  }

  // Subdivide apron triangles to keep irregular surfaces above the same terrain used for wheel contact.
  function* apronTriangle(a,b,c) {
    const ab=Math.hypot(a[0]-b[0],a[1]-b[1]),bc=Math.hypot(b[0]-c[0],b[1]-c[1]),ca=Math.hypot(c[0]-a[0],c[1]-a[1]);
    if(Math.max(ab,bc,ca)<=(detailed?56:220)){
      addTriangle(aprons,a,b,c,.076);
      yield;
      return;
    }
    if(bc>ab&&bc>=ca){yield* apronTriangle(b,c,a);return;}
    if(ca>ab&&ca>bc){yield* apronTriangle(c,a,b);return;}
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    yield* apronTriangle(a,mid,c);
    yield* apronTriangle(mid,b,c);
  }
  for(const [,ring] of data.aprons) {
    const polygon=ring.slice(0,-1).map(([x,z])=>new THREE.Vector2(x,z));
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(polygon,[])) {
      yield* apronTriangle(ring[a],ring[b],ring[c]);
    }
  }

  function mesh(name,positions,material) {
    if(!positions.length)return null;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    const normals=new Float32Array(positions.length);
    for(let i=1;i<normals.length;i+=3)normals[i]=1;
    geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    if (material.bumpMap) {
      const uvs = new Float32Array(positions.length / 3 * 2);
      for (let i = 0, j = 0; i < positions.length; i += 3) {
        uvs[j++] = positions[i] / 3;
        uvs[j++] = positions[i + 2] / 3;
      }
      geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    geometry.computeBoundingSphere();
    const batch=new THREE.Mesh(geometry,material);
    batch.name=name;
    batch.receiveShadow=true;
    return batch;
  }
  const detail = detailed ? getMappedPavementDetail() : null;
  const apronBatch=mesh('Mapped_Aprons',aprons,detail?.aprons ?? mappedApronMaterial);
  yield;
  const taxiwayBatch=mesh('Mapped_Taxiways',surface,detail?.taxiways ?? mappedTaxiwaysMaterial);
  yield;
  const paintBatch=mesh('Mapped_Taxiway_Centerlines',line,mappedTaxiPaintMaterial);
  parent.add(...[apronBatch,taxiwayBatch,paintBatch].filter(Boolean));
  return paintBatch;
}

let pavementManifestPromise;
function updateMappedPavement(item,distance,quality,viewPosition,sampleGround) {
  const nearRange=quality==='ultra'?7200:4900;
  if(item.airport.carrier)return;
  if(distance>26000||(!item.pavementData&&distance>10000))return;
  if(!item.pavementChecked&&performance.now()>=(item.pavementRetryAt||0)){
    item.pavementChecked=true;
    pavementManifestPromise??=fetch('models/airport-pavement/index.json?v=125')
      .then(response=>{
        if(!response.ok)throw new Error('Airport pavement index unavailable');
        return response.json();
      }).catch(error=>{
        pavementManifestPromise=null;
        throw error;
      });
    const code=item.airport.code;
    pavementManifestPromise.then(codes=>{
      if(!codes.includes(code))return null;
      return fetch('models/airport-pavement/'+code+'.json?v=125').then(response=>response.ok?response.json():null);
    }).then(data=>{
      if(!data||data.runway!==item.airport.designator+'/'+item.airport.reciprocal)return;
      if(!item.group.visible){
        item.pavementChecked=false;
        return;
      }
      item.pavementData=data;
    }).catch(()=>{
      item.pavementChecked=false;
      item.pavementRetryAt=performance.now()+15000;
    });
  }
  if(!item.pavementData)return;
  const closeDistance=viewPosition&&item.pavementBounds?item.pavementBounds.distanceToPoint(viewPosition):distance;
  const detailed=closeDistance<nearRange+(item.pavementNear?.visible?350:0);
  const key=detailed?'pavementNear':'pavementFar';
  if(!item[key]&&!item.pavementBuild){
    const group=new THREE.Group();
    group.name=detailed?'Mapped_Airport_Pavement':'Mapped_Airport_Pavement_Far';
    item.pavementBuild={key,group,iterator:buildMappedPavement(item.pavementData,item.airport,group,sampleGround,detailed)};
  }
  if(item.pavementBuild){
    const deadline=performance.now()+1.5;
    const {iterator,group,key:buildKey}=item.pavementBuild;
    do{
      if(iterator.next().done){
        item[buildKey]=group;
        item.group.add(group);
        group.updateWorldMatrix(true,false);
        item.pavementBounds=new THREE.Box3().setFromObject(group);
        item.pavementBuild=null;
        break;
      }
    }while(performance.now()<deadline);
  }
  if(item.pavementNear)item.pavementNear.visible=detailed||!item.pavementFar;
  if(item.pavementFar)item.pavementFar.visible=!item.pavementNear?.visible;
}

function releaseMappedPavement(item) {
  if(!item.pavementData)return;
  for(const group of [item.pavementNear,item.pavementFar]){
    if(!group)continue;
    for(const part of group.children)part.geometry.dispose();
    item.group.remove(group);
  }
  item.pavementNear=null;
  item.pavementFar=null;
  item.pavementBounds=null;
  item.pavementBuild=null;
  item.pavementData=null;
  item.pavementChecked=false;
}
