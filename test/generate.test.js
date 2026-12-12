'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { GG, THREE } = require('../node-load.js');

const { GLTFLoader } = THREE;
const {
  DEFAULTS,
  SECTIONS,
  bendAxisFromLocalWind,
  disposePlant,
  generatePlant,
  generatePlantGlb,
  getPath,
  listSpecies,
  maxRestError,
  resolveOptions,
  selfTestWind,
  swingQuaternion,
  normalizeRequest,
} = GG;

function assertFiniteGeometry(mesh) {
  const position = mesh.geometry.getAttribute('position');
  const normal = mesh.geometry.getAttribute('normal');
  const weights = mesh.geometry.getAttribute('skinWeight');
  const indices = mesh.geometry.getAttribute('skinIndex');
  const bones = mesh.skeleton.bones.length;
  assert.ok(position.count > 0);
  for (let i = 0; i < position.count; i++) {
    assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)));
    assert.ok(Number.isFinite(normal.getX(i) + normal.getY(i) + normal.getZ(i)));
    const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
    assert.ok(Math.abs(sum - 1) < 1e-3, `weight sum ${sum}`);
    for (const get of ['getX', 'getY', 'getZ', 'getW']) {
      const bone = indices[get](i);
      assert.ok(bone >= 0 && bone < bones, `bone ${bone}`);
    }
  }
}

function countNear(mesh, hex, maxDist) {
  const target = new THREE.Color(hex);
  const color = mesh.geometry.getAttribute('color');
  let n = 0;
  for (let i = 0; i < color.count; i++) {
    const d = Math.hypot(color.getX(i) - target.r, color.getY(i) - target.g, color.getZ(i) - target.b);
    if (d <= maxDist) n += 1;
  }
  return n;
}

function meanPetalRadius(mesh, hex) {
  const target = new THREE.Color(hex);
  const position = mesh.geometry.getAttribute('position');
  const color = mesh.geometry.getAttribute('color');
  let sum = 0;
  let n = 0;
  for (let i = 0; i < position.count; i++) {
    const d = Math.hypot(color.getX(i) - target.r, color.getY(i) - target.g, color.getZ(i) - target.b);
    if (d > 0.22) continue;
    sum += Math.hypot(position.getX(i), position.getZ(i));
    n += 1;
  }
  assert.ok(n > 8, `petal vertices ${n}`);
  return sum / n;
}

test('local +X wind swings a bone toward +X', () => {
  const identity = new THREE.Quaternion();
  const axis = bendAxisFromLocalWind(new THREE.Vector3(1, 0, 0));
  assert.ok(Math.abs(axis.x) < 1e-6 && Math.abs(axis.y) < 1e-6 && axis.z < -0.9);
  const swung = swingQuaternion(identity, identity, new THREE.Vector3(1, 0, 0), 0.5, 0);
  const tip = new THREE.Vector3(0, 1, 0).applyQuaternion(swung);
  assert.ok(tip.x > 0.4, `tip ${tip.toArray()}`);
  const back = swingQuaternion(identity, identity, new THREE.Vector3(-1, 0, 0), 0.5, 0);
  const tipBack = new THREE.Vector3(0, 1, 0).applyQuaternion(back);
  assert.ok(tipBack.x < -0.4, `tip back ${tipBack.toArray()}`);
});

test('a straight stem stays bound at rest and bends downwind', () => {
  const result = selfTestWind();
  assert.equal(result.ok, true, `${result.message} ${JSON.stringify(result)}`);
});

test('wind from 180° bends the stem toward -X', () => {
  const options = resolveOptions({
    seed: 1,
    options: {
      id: 'custom',
      habit: {
        form: 'stem', stems: 1, height: 1, heightVariation: 0, radius: 0.01, sides: 5,
        taper: 0, lean: 0, arch: 0, droop: 0, branchDepth: 0, branchCount: 0, nodes: 0, thorns: 0,
      },
      leaf: { count: 0 },
      flower: { enabled: false },
      wind: { direction: 180, strength: 0.7, speed: 1, gust: 0, stiffness: 0, turbulence: 0, bias: 0, bones: 4, clipSeconds: 1, samples: 16 },
      lod: { enabled: false },
    },
  });
  const plant = generatePlant(options);
  try {
    const mesh = plant.levels[0].mesh;
    const mixer = new THREE.AnimationMixer(mesh);
    mixer.clipAction(plant.levels[0].clip).play();
    mixer.setTime(0.25);
    mesh.updateMatrixWorld(true);
    const position = mesh.geometry.getAttribute('position');
    let index = 0;
    let maxY = -Infinity;
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > maxY) {
        maxY = position.getY(i);
        index = i;
      }
    }
    const tip = mesh.getVertexPosition(index, new THREE.Vector3());
    assert.ok(tip.x < -0.12, `tip ${tip.toArray()}`);
  } finally {
    disposePlant(plant);
  }
});

test('every schema field exists on the defaults', () => {
  for (const section of SECTIONS) {
    for (const field of section.fields) {
      assert.notEqual(getPath(DEFAULTS, field.path), undefined, field.path);
    }
  }
});

test('every species builds three rigged levels from the same seed', () => {
  for (const species of listSpecies()) {
    const plant = generatePlant(resolveOptions({ preset: species.id, seed: 4 }));
    try {
      assert.equal(plant.notes.length, 0, `${species.id}: ${plant.notes.join(' ')}`);
      assert.equal(plant.levels.length, 3, species.id);
      assert.ok(plant.height > 0.05, species.id);
      for (const level of plant.levels) {
        assert.ok(level.triangles > 8, `${species.id} ${level.name} tris ${level.triangles}`);
        assert.ok(level.bones >= 3 && level.bones <= 220, `${species.id} ${level.name} bones ${level.bones}`);
        assert.ok(level.clip.tracks.length > 0, `${species.id} clip`);
        assertFiniteGeometry(level.mesh);
        const rest = maxRestError(level.mesh);
        assert.ok(rest < 2e-3, `${species.id} ${level.name} rest error ${rest}`);
      }
      assert.ok(plant.levels[1].triangles <= plant.levels[0].triangles, `${species.id} lod1 ${plant.levels[1].triangles} lod0 ${plant.levels[0].triangles}`);
      assert.ok(plant.levels[2].triangles <= plant.levels[1].triangles, `${species.id} lod2 ${plant.levels[2].triangles} lod1 ${plant.levels[1].triangles}`);
    } finally {
      disposePlant(plant);
    }
  }
});

test('the same seed rebuilds the same mesh', () => {
  const a = generatePlant(resolveOptions({ preset: 'tulip', seed: 9 }));
  const b = generatePlant(resolveOptions({ preset: 'tulip', seed: 9 }));
  try {
    const pa = a.levels[0].mesh.geometry.getAttribute('position').array;
    const pb = b.levels[0].mesh.geometry.getAttribute('position').array;
    assert.equal(pa.length, pb.length);
    for (let i = 0; i < pa.length; i++) assert.equal(pa[i], pb[i]);
  } finally {
    disposePlant(a);
    disposePlant(b);
  }
});

test('a closed tulip is tighter than an open tulip', () => {
  const shut = generatePlant(resolveOptions({
    preset: 'tulip',
    seed: 3,
    options: { flower: { openness: 0, opennessGradient: 0 }, lod: { enabled: false } },
  }));
  const open = generatePlant(resolveOptions({
    preset: 'tulip',
    seed: 3,
    options: { flower: { openness: 1, opennessGradient: 0 }, lod: { enabled: false } },
  }));
  try {
    const hex = open.options.flower.color;
    const shutRadius = meanPetalRadius(shut.levels[0].mesh, hex);
    const openRadius = meanPetalRadius(open.levels[0].mesh, hex);
    assert.ok(shutRadius < openRadius, `shut ${shutRadius} open ${openRadius}`);
  } finally {
    disposePlant(shut);
    disposePlant(open);
  }
});

test('a sunflower has ray petals and a disk', () => {
  const plant = generatePlant(resolveOptions({ preset: 'sunflower', seed: 2, lod: false }));
  try {
    const mesh = plant.levels[0].mesh;
    assert.ok(countNear(mesh, plant.options.flower.color, 0.16) > 10, 'rays');
    assert.ok(countNear(mesh, plant.options.flower.center, 0.12) > 8, 'disk');
  } finally {
    disposePlant(plant);
  }
});

test('a fern has no petal-colored vertices', () => {
  const plant = generatePlant(resolveOptions({ preset: 'fern', seed: 2, lod: false }));
  try {
    const mesh = plant.levels[0].mesh;
    assert.equal(countNear(mesh, plant.options.flower.color, 0.12), 0);
  } finally {
    disposePlant(plant);
  }
});

test('GLB carries the skin, the wind clip, and MSFT_lod', async () => {
  const { glb, stats } = await generatePlantGlb(resolveOptions({ preset: 'tulip', seed: 3 }));
  assert.equal(Buffer.from(glb.subarray(0, 4)).toString('utf8'), 'glTF');
  const jsonLength = new DataView(glb.buffer, glb.byteOffset).getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLength)));
  assert.ok(json.extensionsUsed.includes('MSFT_lod'));
  assert.ok(json.skins.length >= 3);
  assert.ok(json.animations.some((clip) => clip.name === 'Wind'));
  assert.equal(json.scenes[0].nodes.length, 1);
  const lod0 = json.nodes.find((node) => node.name === 'LOD0');
  assert.ok(lod0.extensions.MSFT_lod.ids.length === 2);
  assert.ok(stats.levels[0].bones > 8);

  const loader = new GLTFLoader();
  const parsed = await new Promise((resolve, reject) => {
    const copy = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
    loader.parse(copy, '', resolve, reject);
  });
  let skinned = null;
  parsed.scene.traverse((obj) => {
    if (obj.isSkinnedMesh) skinned = obj;
  });
  assert.ok(skinned, 'imported a skinned mesh');
  assert.ok(parsed.animations.some((clip) => clip.name === 'Wind'));
  const mixer = new THREE.AnimationMixer(parsed.scene);
  const clip = parsed.animations.find((entry) => entry.name === 'Wind');
  mixer.clipAction(clip).play();
  mixer.setTime(0);
  parsed.scene.updateMatrixWorld(true);
  const count = skinned.geometry.getAttribute('position').count;
  const rest = [];
  for (let i = 0; i < count; i++) rest.push(skinned.getVertexPosition(i, new THREE.Vector3()).clone());
  mixer.setTime(clip.duration * 0.25);
  parsed.scene.updateMatrixWorld(true);
  let moved = 0;
  for (let i = 0; i < count; i++) {
    moved = Math.max(moved, rest[i].distanceTo(skinned.getVertexPosition(i, new THREE.Vector3())));
  }
  assert.ok(moved > 0.002, `imported wind moved a vertex by ${moved}`);
});

test('a saved parameter set and a request both resolve', () => {
  const saved = resolveOptions({ preset: 'tulip', seed: 5 });
  const again = resolveOptions(normalizeRequest(JSON.parse(JSON.stringify(saved))));
  assert.deepEqual(again, saved);
  const request = resolveOptions(normalizeRequest({ preset: 'tulip', seed: 5, lod: false }));
  assert.equal(request.lod.enabled, false);
  assert.throws(() => resolveOptions({ preset: 'not-a-plant' }), /Unknown species/);
});
