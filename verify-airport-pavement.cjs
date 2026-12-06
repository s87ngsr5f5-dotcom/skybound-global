'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('./dist/three.js');
const dist = path.join(__dirname,'dist');
const read = name => fs.readFileSync(path.join(dist,name),'utf8');
const sandbox = vm.createContext({THREE,performance});
for(const file of ['region.js','airport-pavement-zones.js','airport-pavement.js']){
  vm.runInContext(read(file),sandbox,{filename:file});
}
sandbox.regionalHeight=(x,z)=>4+Math.sin(x/200)*2+Math.cos(z/210)*3;
const codes=JSON.parse(read('models/airport-pavement/index.json'));
const allAirports=vm.runInContext('allAirports',sandbox);
const stats=[];
for(const code of codes){
  const airport=allAirports.find(a=>a.code===code);
  const data=JSON.parse(read('models/airport-pavement/'+code+'.json'));
  assert.equal(data.runway,airport.designator+'/'+airport.reciprocal);
  assert.equal(new Set(data.taxiways.map(row=>row[0])).size,data.taxiways.length);
  assert.ok(!airport.carrier);
  const group=new THREE.Group();
  const iterator=sandbox.buildMappedPavement(data,airport,group);
  let state;
  do{state=iterator.next();}while(!state.done);
  for(const part of group.children){
    const positions=part.geometry.getAttribute('position');
    assert.equal(positions.count%3,0);
    for(let i=0;i<positions.count;i++){
      assert.ok(Number.isFinite(positions.getY(i)),code);
      assert.ok(Math.abs(positions.getY(i)+airport.elevation)<11,code);
    }
  }
  assert.ok(group.children.length>=1&&group.children.length<=3,code);
  for(const [, , , ,points] of data.taxiways){
    for(const [x,z] of points){
      const world=sandbox.airportPoint(airport,-z,x);
      assert.ok(sandbox.inMappedAirportPavement(world.x,world.z),code);
    }
  }
  const triangles=group.children.map(part=>[part.name,part.geometry.attributes.position.count/3]);
  const item={airport,group:new THREE.Group(),pavementData:data,pavementChecked:true};
  function settle(distance){
    do{sandbox.updateMappedPavement(item,distance,'high');}while(item.pavementBuild);
  }
  settle(8000);
  assert.ok(item.pavementFar.visible,code);
  for(const part of item.pavementFar.children){
    assert.equal(part.material.bumpMap,null,part.name);
    assert.equal(part.geometry.getAttribute('uv'),undefined,part.name);
  }
  const farTriangles=item.pavementFar.children.reduce((count,m)=>count+m.geometry.attributes.position.count/3,0);
  assert.ok(farTriangles<triangles.reduce((count,[,n])=>count+n,0),code);
  assert.ok(item.pavementFar.children.length<=2,code);
  settle(0);
  assert.ok(item.pavementNear.visible&&!item.pavementFar.visible,code);
  for(const part of item.pavementNear.children){
    if(part.name==='Mapped_Taxiway_Centerlines') continue;
    assert.ok(part.material.bumpMap?.isDataTexture,part.name);
    assert.equal(part.material.bumpMap.generateMipmaps,true,part.name);
    const uv=part.geometry.getAttribute('uv');
    const position=part.geometry.getAttribute('position');
    assert.equal(uv.count,position.count,part.name);
    assert.ok(Math.abs(uv.getX(0)-position.getX(0)/3)<.001,part.name);
    assert.ok(Math.abs(uv.getY(0)-position.getZ(0)/3)<.001,part.name);
  }
  settle(8000);
  assert.ok(item.pavementFar.visible&&!item.pavementNear.visible,code);
  sandbox.releaseMappedPavement(item);
  assert.equal(item.group.children.length,0,code);
  stats.push({code,taxiways:data.taxiways.length,aprons:data.aprons.length,triangles,farTriangles});
  for(const part of group.children)part.geometry.dispose();
}
assert.equal(sandbox.inMappedAirportPavement(1234567,2345678),false);
// A single long taxiway crossing reaches the physical edges at both detail levels.
const crossingAirport={x:0,z:0,heading:0,length:400,width:30,elevation:0};
const crossing={taxiways:[[1,'A',10,true,[[-90,0],[90,0]]]],aprons:[]};
for(const detailed of [true,false]){
  const group=new THREE.Group();
  for(const _ of sandbox.buildMappedPavement(crossing,crossingAirport,group,()=>0,detailed)){}
  const surface=group.getObjectByName('Mapped_Taxiways').geometry.attributes.position;
  const xs=Array.from({length:surface.count},(_,i)=>surface.getX(i));
  assert.ok(xs.includes(-15)&&xs.includes(15));
  assert.ok(xs.every(x=>Math.abs(x)>=15));
  for(let i=0;i<xs.length;i+=3){
    assert.equal(Math.sign(xs[i]),Math.sign(xs[i+1]));
    assert.equal(Math.sign(xs[i]),Math.sign(xs[i+2]));
  }
}
console.log(JSON.stringify(stats));

