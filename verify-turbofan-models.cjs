'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dist = path.join(__dirname, 'dist');
const THREE = require(path.join(dist, 'three.js'));
const sandbox = vm.createContext({THREE, ArrayBuffer, TextDecoder, URL, console});
sandbox.self = sandbox;
for (const file of ['geometry-utils.js', 'gltf-loader.js', 'downloaded-aircraft.js']) {
  vm.runInContext(fs.readFileSync(path.join(dist, file), 'utf8'), sandbox, {filename:file});
}

function measureRadialMesh(mesh, pivot, withBounds=false) {
  const positions = mesh.geometry.getAttribute('position');
  const indices = mesh.geometry.index.array;
  const center = pivot.getWorldPosition(new THREE.Vector3());
  const parents = new Map();
  const roots = key => {
    if (!parents.has(key)) parents.set(key, key);
    if (parents.get(key) !== key) parents.set(key, roots(parents.get(key)));
    return parents.get(key);
  };
  let diameter = 0;
  const keys = Array.from({length: positions.count}, (_, i) => {
    const point = new THREE.Vector3().fromBufferAttribute(positions, i)
      .applyMatrix4(mesh.matrixWorld).sub(center);
    diameter = Math.max(diameter, 2 * Math.hypot(point.x, point.y));
    return point.toArray().map(value => Math.round(value * 1e5)).join(',');
  });
  for (let i = 0; i < indices.length; i += 3) {
    const first = roots(keys[indices[i]]);
    parents.set(roots(keys[indices[i + 1]]), first);
    parents.set(roots(keys[indices[i + 2]]), first);
  }
  const boxes = new Map();
  if(withBounds){
    for(const key of parents.keys()){
      const root = roots(key);
      if(!boxes.has(root))boxes.set(root,new THREE.Box3());
      const point = new THREE.Vector3(...key.split(',').map(value=>Number(value)/1e5));
      boxes.get(root).expandByPoint(point);
    }
  }
  return {diameter, components: new Set([...parents.keys()].map(roots)).size, boxes:[...boxes.values()]};
}

function measureNacelleClearance(wing, fan, ground) {
  const center = fan.getWorldPosition(new THREE.Vector3());
  const point = new THREE.Vector3();
  let bottom = Infinity;
  wing.traverse(part => {
    if (part.material?.name !== 'Mat_Primary') return;
    const vertices = part.geometry.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld);
      if (Math.abs(point.x - center.x) <= .35 && Math.abs(point.z - center.z) <= 2.5) {
        bottom = Math.min(bottom, point.y);
      }
    }
  });
  return bottom - ground;
}

function measureNacelleExtents(wing, fan) {
  const center = fan.getWorldPosition(new THREE.Vector3());
  const point = new THREE.Vector3();
  let front = Infinity, aft = -Infinity;
  wing.traverse(part => {
    const material = part.material?.name;
    if (material !== 'Mat_Chrome' && material !== 'Mat_Titanium_Hot') return;
    const positions = part.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(part.matrixWorld);
      if (Math.hypot(point.x - center.x, point.y - center.y) > 2) continue;
      if (material === 'Mat_Chrome') front = Math.min(front, point.z);
      else aft = Math.max(aft, point.z);
    }
  });
  return { front, aft };
}

async function verify() {
  const Loader = THREE.GLTFLoader;
  try {
    sandbox.getSkyboundGlbManifest = async () => JSON.parse(fs.readFileSync(path.join(dist, 'models', 'glb-manifest.json')));
    const engines = [
      ['c17', 78.5, 36, 4], ['an124', 2.33 / .0254, 33, 4], ['md11f', 93, 38, 3], ['dc10f', 86.4, 38, 3], ['a223', 73, 18, 2, .580], ['b752f', 78.5, 36, 2], ['e190e2', 73, 18, 2, .445], ['e195e2', 73, 18, 2, .445], ['b752', 74.1, 22, 2],
      ['a343', 72.3, 36, 4], ['a346', 97.4, 26, 4],
      ['b744', 93, 38, 4], ['b763er', 93, 38, 2], ['b763f', 93, 38, 2], ['a306f', 93, 38, 2],
      ['a318', 68.3, 36, 2], ['a319', 68.3, 36, 2],
      ['b738bcf', 61, 24, 2], ['b738', 61, 24, 2], ['b739', 61, 24, 2],
      ['sa380', 116, 24, 4], ['sf748', 104.7, 18, 4],
      ['a332f', 97.4, 26, 2, .845], ['a333', 96.2, 34, 2, .775], ['a339', 112, 20, 2, .680], ['a320neo', 78, 18, 2], ['a321neo', 78, 18, 2], ['b38m', 69, 18, 2],
      ['a359', 118, 22, 2, .765], ['a35k', 118, 22, 2, .770],
      ['b788', 111.1, 18, 2, .905], ['b789', 111.1, 18, 2, .725], ['b78x', 111.1, 18, 2, .865],
      ['b772', 110, 26, 2, 1.130], ['b773', 128, 22, 2, .860], ['b77f', 128, 22, 2, .890],
    ];
    for (const [id, inches, bladeCount, engineCount, targetClearance] of engines) {
      const file = 'models/aircraft/' + id + '.glb';
      const bytes = fs.readFileSync(path.join(dist, file));
      const gltf = await new Loader().parseAsync(Uint8Array.from(bytes).buffer, '');
      THREE.GLTFLoader = class {
        load(url, ready) {
          assert.equal(new URL(url, 'https://test.invalid').pathname, '/' + file);
          ready(gltf);
        }
      };
      const model = new THREE.Group();
      const profile = {id, gearHeight:3};
      let finishPrograms;
      let prepareCount=0;
      const prepareShaders=id==='a223' ? object=>{
        assert.equal(object,model.userData.downloaded);
        prepareCount++;
        return new Promise(resolve=>{finishPrograms=resolve;});
      } : null;
      const render = (distanceDetail, paused, flight = {power:.35, gear:true}) =>
        sandbox.updateDownloadedAircraft(model, profile, flight, false, 1, 'orbit', distanceDetail, .016, paused, prepareShaders);
      render(false, true);
      assert.equal(model.userData.downloadStarted, undefined);
      render(true, true);
      await Promise.resolve();
      render(true, true);
      if(prepareShaders){
        render(true, true);
        assert.equal(prepareCount,1);
        assert.equal(model.userData.downloaded.visible,false);
        assert.equal(model.userData.downloadLegacy.visible,true);
        finishPrograms();
        await Promise.resolve();
        await Promise.resolve();
        render(false, true);
        assert.equal(model.userData.downloaded.visible,false);
        assert.equal(model.userData.downloadLegacy.visible,true);
        render(true, true);
        assert.equal(prepareCount,1);
      }
      assert.ok(model.userData.downloaded?.visible, id);
      model.updateMatrixWorld(true);
      assert.equal(model.userData.downloadRotors.length, engineCount);
      const tires = gltf.scene.getObjectByName('Tires');
      const ground = new THREE.Box3().setFromObject(tires, true).min.y;
      const footprint = {c17:[8.35,20.06,1.2700,1.0160],md11f:[10.67,24.61,1.3716,1.0160],dc10f:[10.67,22.07,1.3208,1.0160],a223:[6.71,15.20,1.0668,.6858],e190e2:[6.73,12.61,1.0668,.6858],e195e2:[6.73,15.70,1.0668,.6858],a306f:[9.6,18.604,1.2446,1.016],a343:[10.684,25.375,1.4,1.05],a346:[10.684,32.889,1.4,1.143],b752f:[7.32,18.29,1.016,.7874],b752:[7.32,18.29,1.016,.7874],b763er:[9.3,22.76,1.1684,.9398],b763f:[9.3,22.76,1.1684,.9398],a318:[7.59,10.252,1.1684,.762],a319:[7.59,11.039,1.1684,.762],a320neo:[7.59,12.640,1.1684,.762],a321neo:[7.59,16.906,1.270,.762],b738bcf:[5.72,15.60,1.1303,.6858],b738:[5.72,15.60,1.1303,.6858],b739:[5.72,17.17,1.1303,.6858],b38m:[5.72,15.60,1.1303,.6858],a359:[10.6,28.665,1.4,1.05],a35k:[10.734,32.484,1.4,1.05],b772:[10.97,25.88,1.27,1.0668],b773:[10.97,31.22,1.3208,1.0922],b77f:[10.97,25.89,1.3208,1.0922],a332f:[10.684,22.180,1.4,1.05],a333:[10.684,25.375,1.4,1.05],a339:[10.684,25.375,1.4,1.05],
        b788:[9.8,22.8,1.27,1.016],b789:[9.8,25.8,1.3716,1.016],b78x:[9.8,28.8,1.3716,1.016]}[id];
      if(footprint){
        const allTires=measureRadialMesh(tires,tires,true).boxes.sort((a,b)=>a.min.z-b.min.z);
        const centerTires=allTires.slice(2).filter(box=>Math.abs(box.getCenter(new THREE.Vector3()).x)<1);
        const wheelBoxes=allTires.filter(box=>!centerTires.includes(box));
        if(id==='a343'||id==='a346'){
          assert.equal(centerTires.length,id==='a343'?2:4);
          const centers=centerTires.map(box=>box.getCenter(new THREE.Vector3())).sort((a,b)=>a.z-b.z||a.x-b.x);
          const base=centers.reduce((sum,p)=>sum+p.z,0)/centers.length-allTires[0].getCenter(new THREE.Vector3()).z;
          assert.ok(Math.abs(base-(id==='a343'?26.372:33.637))<.002,id);
          assert.ok(Math.abs(centers[1].x-centers[0].x-(id==='a343'?.966:1.176))<.002,id);
          if(id==='a346')assert.ok(Math.abs(centers[2].z-centers[0].z-1.981)<.002,id);
        }
        if(id==='md11f'||id==='dc10f'){
          assert.equal(centerTires.length,2,id);
          const centers=centerTires.map(box=>box.getCenter(new THREE.Vector3())).sort((a,b)=>a.x-b.x);
          assert.ok(Math.abs(centers[1].x-centers[0].x-.9525)<.002,id);
        }
        assert.equal(wheelBoxes.length, {c17:14,a223:6,e190e2:6,e195e2:6,a318:6,a319:6,a320neo:6,a321neo:6,b738bcf:6,b738:6,b739:6,b38m:6,a35k:14,b772:14,b773:14,b77f:14}[id]??10,id);
        const centers = wheelBoxes.map(box=>box.getCenter(new THREE.Vector3()));
        const noseZ=(centers[0].z+centers[1].z)/2;
        const main=centers.slice(2);
        const track=main.reduce((sum,p)=>sum+Math.abs(p.x),0)/(main.length/2);
        const stations=[...new Set(main.map(point=>point.z))].sort((a,b)=>a-b);
        const mainZ=stations.length===2?(stations[0]+stations[1])/2:stations[Math.floor(stations.length/2)];
        const wheelbase=mainZ-noseZ;
        const measured=[track,wheelbase,wheelBoxes[2].max.y-wheelBoxes[2].min.y,wheelBoxes[0].max.y-wheelBoxes[0].min.y];
        measured.forEach((value,i)=>assert.ok(Math.abs(value-footprint[i])<.002,id+' '+JSON.stringify(measured)));
        const a330Layout=[.530,.395,1.397,1.981,.710];
        const b789Layout=[.5334,.4064,1.52,1.51,.72];
        const b777Layout=[.5334,.4445,1.40,1.45,.78];
        const b737Layout=[.4191,.19685,.86,null,.41];
        const a320Layout=[.4318,.22352,.927,null,.500];
        const b767Layout=[.4572,.3556,1.14,1.42,.64];
        const wheelLayout={c17:[.5334,.4064,1.38,1.50,.72],md11f:[.5334,.3937,1.3716,1.6256,.6858],dc10f:[.5207,.3937,1.3716,1.6256,.6858],a223:[.3810,.2159,.889,null,.42],e190e2:[.4064,.2159,.87,null,.42],e195e2:[.4064,.2159,.87,null,.41],a306f:[.4826,.3556,.978,1.524,.625],a343:a330Layout,a346:[.53,.4572,1.397,1.981,.814],b752f:[.3683,.3302,.86,1.14,.61],b752:[.3683,.3302,.86,1.14,.61],b763er:b767Layout,b763f:b767Layout,a318:a320Layout,a319:a320Layout,a320neo:a320Layout,a321neo:[.455,.22352,.927,null,.500],b738bcf:b737Layout,b738:b737Layout,b739:b737Layout,b38m:b737Layout,a359:[.53,.395,1.735,2.04,.748],a35k:[.53,.395,1.397,1.4,.748],b772:[.508,.4318,1.40,1.45,.78],b773:b777Layout,b77f:b777Layout,a332f:a330Layout,a333:a330Layout,a339:a330Layout,b788:[.508,.4064,1.30,1.46,.72],b789:b789Layout,b78x:b789Layout}[id];
        if(wheelLayout){
          const positive=main.map((point,i)=>({point,box:wheelBoxes[i+2]})).filter(wheel=>wheel.point.x>0);
          const leading=positive.filter(wheel=>wheel.point.z===positive[0].point.z);
          const lateral=leading.map(wheel=>wheel.point.x).sort((a,b)=>a-b);
          const longitudinal=Array.from(new Set(positive.map(wheel=>wheel.point.z))).sort((a,b)=>a-b);
          const extended=[positive[0].box.max.x-positive[0].box.min.x,wheelBoxes[0].max.x-wheelBoxes[0].min.x,
            lateral[1]-lateral[0],longitudinal[1]-longitudinal[0],Math.abs(centers[0].x-centers[1].x)];
          extended.forEach((value,i)=>{if(wheelLayout[i]!==null)assert.ok(Math.abs(value-wheelLayout[i])<.002,id+' '+JSON.stringify(extended));});
          if(id==='b773'||id==='b77f')assert.ok(Math.abs(longitudinal[2]-longitudinal[1]-1.48)<.002,id);
          if(id==='a35k'){
            const middle=positive.filter(wheel=>wheel.point.z===longitudinal[1]);
            assert.equal(middle.length,2);
            assert.ok(Math.abs(Math.abs(middle[1].point.x-middle[0].point.x)-1.474)<.002);
          }
        }
        console.log(JSON.stringify({id,gearFootprint:measured}));
      }
      if(['sa380','b744','sf748'].includes(id)){
        const boxes=measureRadialMesh(tires,tires,true).boxes;
        const centers=boxes.map(box=>({box,point:box.getCenter(new THREE.Vector3())}));
        const nose=centers.filter(({point})=>Math.abs(point.x)<1);
        const wing=centers.filter(({point})=>point.x>4);
        const body=centers.filter(({point})=>point.x>1&&point.x<4);
        assert.deepEqual([nose.length,wing.length,body.length],[2,4,id==='sa380'?6:4]);
        const average=(group,axis)=>group.reduce((sum,{point})=>sum+point[axis],0)/group.length;
        const wheelbase=group=>average(group,'z')-average(nose,'z');
        const axleSet=group=>[...new Set(group.map(({point})=>point.z))].sort((a,b)=>a-b);
        const spacing=(group,z)=>group.filter(({point})=>point.z===z).map(({point})=>point.x)
          .sort((a,b)=>a-b).reduce((span,x,i,a)=>span+(i?x-a[i-1]:0),0);
        const wingZ=axleSet(wing),bodyZ=axleSet(body);
        const diameter=group=>group[0].box.max.y-group[0].box.min.y;
        const width=group=>group[0].box.max.x-group[0].box.min.x;
        const measured=[average(wing,'x')*2,wheelbase(wing),average(body,'x')*2,wheelbase(body),
          diameter(wing),diameter(nose),width(wing),width(nose),spacing(wing,wingZ[0]),wingZ[1]-wingZ[0],
          spacing(nose,nose[0].point.z),spacing(body,bodyZ[0]),spacing(body,bodyZ[1]),bodyZ[1]-bodyZ[0]];
        const reference={
          sa380:[12.456,28.605,5.264,31.881,1.4,1.27,.53,.455,1.350,1.700,1.050,1.530,1.550,1.700],
          b744:[11,24.07,3.84,27.14,1.2446,1.2446,.4826,.4318,1.12,1.47,.91,1.12,1.12,1.47],
          sf748:[11,25.05,3.84,28.12,1.3208,1.27,.5334,.508,1.19,1.44,.91,1.19,1.19,1.44]
        }[id];
        measured.forEach((value,i)=>assert.ok(Math.abs(value-reference[i])<.002,JSON.stringify(measured)));
        console.log(JSON.stringify({id,gearFootprint:measured}));
      }
      const tireTarget = {c17:14,an124:24,md11f:12,dc10f:12,a223:6,e190e2:6,e195e2:6,a306f:10,b752f:10,b752:10,b763er:10,b763f:10,a318:6,a319:6,a320neo:6,a321neo:6,b738:6,b739:6,b38m:6,sa380:22,b744:18,sf748:18,a359:10,a35k:14,b772:14,b773:14,b77f:14,a343:12,a346:14,a332f:10,a333:10,a339:10,b788:10,b789:10,b78x:10}[id];
      if (tireTarget) {
        const tireCount = measureRadialMesh(tires, tires).components;
        assert.equal(tireCount,tireTarget,id);
        render(true,true,{gear:false});
        assert.equal(tires.visible,false,id);
        render(true,true);
        assert.equal(tires.visible,true,id);
      }
      const wings = gltf.scene.getObjectByName('Wings');
      const measured = model.userData.downloadRotors.map(({part}) => {
        const bladeMesh = part.children.find(child => child.material?.name === 'Mat_Composite_Blade');
        assert.ok(bladeMesh, part.name + ' has a separate blade material');
        assert.ok(part.children.some(child => child.material?.name === 'Mat_Chrome'));
        const {diameter, components: bladeCount} = measureRadialMesh(bladeMesh, part);
        const result = {diameter, bladeCount};
        if (id === 'a333' || id === 'b752f') {
          const shroud = part.children.find(child => child.material?.name === 'Mat_Titanium_Hot');
          assert.ok(shroud, part.name + ' carries the rotating midspan shroud');
          const ring = measureRadialMesh(shroud, part);
          assert.equal(ring.components, 1);
          assert.ok(Math.abs(ring.diameter / diameter - .652) < .001);
          result.shroudDiameter = ring.diameter;
        }
        assert.equal(result.bladeCount, bladeCount, part.name);
        if(inches!==null)assert.ok(Math.abs(result.diameter - inches * .0254) < .001, JSON.stringify(result));
        const inletStation = {a332f:18.08,a333:21.14,a339:21.05}[id];
        if (inletStation !== undefined) {
          const { front, aft } = measureNacelleExtents(wings, part);
          const nose = new THREE.Box3().setFromObject(model.userData.downloaded.getObjectByName('Fuselage'), true).min.z;
          result.inletFromNose = front - nose;
          assert.ok(Math.abs(result.inletFromNose - inletStation) < .001, JSON.stringify(result));
          if (id !== 'a339') {
            result.nacelleLength = aft - front;
            const expected = id === 'a332f' ? 7.32 : 7.95;
            assert.ok(Math.abs(result.nacelleLength - expected) < .001, JSON.stringify(result));
          }
        }
        if (['a332f', 'a333', 'a339'].includes(id)) {
          const center = part.getWorldPosition(new THREE.Vector3());
          let halfWidth = 0;
          wings.traverse(mesh => {
            if (mesh.material?.name !== 'Mat_Chrome') return;
            const positions = mesh.geometry.getAttribute('position');
            const point = new THREE.Vector3();
            for (let i = 0; i < positions.count; i++) {
              point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
              if (Math.abs(point.z - center.z) < 3 && Math.abs(point.x - center.x) < 2.25) {
                halfWidth = Math.max(halfWidth, Math.abs(point.x - center.x));
              }
            }
          });
          result.nacelleWidth = 2 * halfWidth;
          assert.ok(Math.abs(result.nacelleWidth - (id === 'a339' ? 3.71 : 3.08)) < .001, JSON.stringify(result));
        }
        if (targetClearance !== undefined) {
          result.clearance = measureNacelleClearance(wings, part, ground);
          assert.ok(Math.abs(result.clearance - targetClearance) < .001, id + ' ' + JSON.stringify(result));
        }
        return result;
      });
      const {part:first} = model.userData.downloadRotors[0];
      const {part:second} = model.userData.downloadRotors[1];
      const rest = first.quaternion.clone();
      const stopped = second.quaternion.clone();
      render(true, false, {power:.35, gear:true, engines:[true,false,true,true]});
      assert.ok(first.quaternion.angleTo(rest) > .1);
      assert.ok(second.quaternion.angleTo(stopped) < 1e-5);
      const paused = first.quaternion.clone();
      render(true, true);
      assert.ok(first.quaternion.angleTo(paused) < 1e-5);
      render(false, false);
      assert.equal(model.userData.downloaded.visible, false);
      assert.equal(model.userData.downloadLegacy.visible, true);
      console.log(JSON.stringify({id, measured}));
    }
  } finally {
    THREE.GLTFLoader = Loader;
  }
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

