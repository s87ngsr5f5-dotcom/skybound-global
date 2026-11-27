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

async function verify() {
  const Loader = THREE.GLTFLoader;
  const shaft = new THREE.Vector3(1, 0, 0);
  try {
    for (const id of ['uh60', 'ah64']) {
      const file = 'aircraft/' + id + '.glb';
      const bytes = fs.readFileSync(path.join(dist, 'models', file));
      const gltf = await new Loader().parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
      THREE.GLTFLoader = class {
        load(url, ready) {
          assert.equal(url, 'models/' + file);
          ready(gltf);
        }
      };

      const model = new THREE.Group();
      model.userData.blenderAsset = {file, generated:true, integratedGear:true};
      const profile = {id, gearHeight:1.6};
      const render = (rotorsPaused, rotorRPM=1) => sandbox.updateDownloadedAircraft(
        model, profile, {gear:true, rotorRPM}, false, 1, 'orbit', true, .016, rotorsPaused);
      render(true);
      assert.ok(model.userData.downloaded.visible);

      const main = gltf.scene.getObjectByName('Main_Rotor_Hub');
      const tail = gltf.scene.getObjectByName('Tail_Rotor');
      const fairing = gltf.scene.getObjectByName('Mast_Fairing');
      const mainRest = main.quaternion.clone();
      const tailRest = tail.quaternion.clone();
      const heading = shaft.clone().applyQuaternion(tailRest);
      const fixedFairing = fairing?.quaternion.clone();
      if(id==='uh60')assert.ok(heading.distanceTo(shaft)>.1, 'The Black Hawk tail rotor must be canted');
      if(id==='ah64')assert.ok(fairing, 'The Apache mast fairing must be a separate object');

      for(let tick=0; tick<16; tick++)render(false);
      assert.ok(mainRest.angleTo(main.quaternion)>.01);
      assert.ok(tailRest.angleTo(tail.quaternion)>.01);
      assert.ok(heading.distanceTo(shaft.clone().applyQuaternion(tail.quaternion))<1e-6,
        'Spinning the tail rotor must preserve its shaft direction');
      if(fairing)assert.ok(fixedFairing.angleTo(fairing.quaternion)<1e-6);

      const mainPaused = main.quaternion.clone();
      const tailPaused = tail.quaternion.clone();
      render(true);
      render(false, 0);
      assert.ok(mainPaused.angleTo(main.quaternion)<1e-6);
      assert.ok(tailPaused.angleTo(tail.quaternion)<1e-6);
      console.log(id + ' close GLB rotor motion passed');
    }
  } finally {
    THREE.GLTFLoader = Loader;
  }
}

verify().catch(error=>{
  console.error(error);
  process.exitCode=1;
});
