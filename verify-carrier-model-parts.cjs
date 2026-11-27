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
  const aircraft = [
    {
      id:'fa18c', flag:'fa18HighDef', angleField:'wingFoldAngleDeg', hookName:'fa18ArrestorHook',
      // F/A-18A/C NATOPS, overall dimensions with bare wings spread and wings folded.
      spans:[[0,11.43], [92,8.382]]
    },
    {
      id:'f14b', flag:'f14HighDef', angleField:'currentSweepDeg', hookName:'f14 tailhook',
      // NAVAIR 00-110AF14-1, wing spans at 20, 68, and 75 degrees.
      spans:[[20,19.546824], [68,11.64336], [75,10.146792]]
    }
  ];
  const Loader = THREE.GLTFLoader;
  try {
    for (const {id, flag, angleField, hookName, spans} of aircraft) {
      const filename = 'aircraft/' + id + '.glb';
      const bytes = fs.readFileSync(path.join(dist, 'models', filename));
      const input = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const gltf = await new Loader().parseAsync(input, '');
      THREE.GLTFLoader = class {
        load(url, onLoad) {
          assert.equal(url, 'models/' + filename);
          onLoad(gltf);
        }
      };

      const model = new THREE.Group();
      const hook = new THREE.Group();
      hook.name = hookName;
      model.add(hook);
      model.userData[flag] = true;
      model.userData.blenderAsset = {file:filename, generated:true, integratedGear:true};
      const profile = {id, gearHeight:1.6};
      const update = showCloseExterior => sandbox.updateDownloadedAircraft(
        model, profile, {gear:true}, false, 1, 'orbit', showCloseExterior);
      update(true);

      const data = model.userData;
      assert.ok(data.downloaded.visible && !data.downloadLegacy.visible, id + ' close exterior');
      assert.equal(data.downloadCarrierParts.legacyHook, hook);
      const size = new THREE.Vector3();
      for (const [angle, expectedSpan] of [...spans, spans[0]]) {
        data[angleField] = angle;
        hook.rotation.x = angle === spans[0][0] ? 0 : .75;
        sandbox.updateDownloadedCarrierParts(model);
        assert.equal(data.downloadCarrierParts.hook.rotation.x, hook.rotation.x);
        const span = new THREE.Box3().setFromObject(data.downloaded, true).getSize(size).x;
        assert.ok(Math.abs(span / expectedSpan - 1) < .01, `${id} at ${angle}° measured ${span.toFixed(2)} m`);
      }
      update(false);
      assert.ok(!data.downloaded.visible && data.downloadLegacy.visible, id + ' distant exterior');
      console.log(id + ' close GLB wing spans and arrestor hook passed');
    }
  } finally {
    THREE.GLTFLoader = Loader;
  }
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
