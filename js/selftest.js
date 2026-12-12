(function (GG) {
'use strict';

const THREE = globalThis.THREE;
const { generatePlant, disposePlant } = GG;
const { resolveOptions } = GG;

/** Largest distance between a bind-pose vertex and the same vertex after skinning at rest. */
function maxRestError(mesh) {
  mesh.updateMatrixWorld(true);
  const position = mesh.geometry.getAttribute('position');
  const raw = new THREE.Vector3();
  const skinned = new THREE.Vector3();
  let max = 0;
  for (let i = 0; i < position.count; i++) {
    raw.fromBufferAttribute(position, i);
    mesh.getVertexPosition(i, skinned);
    max = Math.max(max, raw.distanceTo(skinned));
  }
  return max;
}

function vertexNear(mesh, target) {
  const position = mesh.geometry.getAttribute('position');
  const raw = new THREE.Vector3();
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < position.count; i++) {
    raw.fromBufferAttribute(position, i);
    const d = raw.distanceToSquared(target);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function pose(mesh, clip, time) {
  const mixer = new THREE.AnimationMixer(mesh);
  const action = mixer.clipAction(clip);
  action.play();
  mixer.setTime(time);
  mesh.updateMatrixWorld(true);
  return mixer;
}

const straightStem = {
  name: 'Wind check',
  id: 'custom',
  habit: {
    form: 'stem',
    stems: 1,
    height: 1,
    heightVariation: 0,
    radius: 0.01,
    sides: 6,
    taper: 0,
    lean: 0,
    arch: 0,
    droop: 0,
    branchDepth: 0,
    branchCount: 0,
    nodes: 0,
    thorns: 0,
  },
  leaf: { count: 0 },
  flower: { enabled: false },
  wind: {
    direction: 0,
    strength: 0.7,
    speed: 1,
    gust: 0,
    stiffness: 0,
    turbulence: 0,
    bias: 0,
    bones: 4,
    clipSeconds: 1,
    samples: 16,
  },
  lod: { enabled: false },
};

/** One straight stem, wind toward +X. The tip must move with the wind and the base must stay planted. */
function selfTestWind() {
  const options = resolveOptions({ seed: 1, options: straightStem });
  const plant = generatePlant(options);
  try {
    const level = plant.levels[0];
    const mesh = level.mesh;
    const restError = maxRestError(mesh);
    const position = mesh.geometry.getAttribute('position');
    let maxY = -Infinity;
    for (let i = 0; i < position.count; i++) maxY = Math.max(maxY, position.getY(i));
    const tipIndex = vertexNear(mesh, new THREE.Vector3(0, maxY, 0));
    const baseIndex = vertexNear(mesh, new THREE.Vector3(0, 0, 0));
    const tip = new THREE.Vector3();
    const base = new THREE.Vector3();
    pose(mesh, level.clip, 0);
    const tipRest = mesh.getVertexPosition(tipIndex, new THREE.Vector3());
    pose(mesh, level.clip, 0.25);
    mesh.getVertexPosition(tipIndex, tip);
    mesh.getVertexPosition(baseIndex, base);
    const ok = restError < 1e-3 && maxY > 0.9 && tip.x > 0.12 && Math.abs(base.x) < 0.03 && Math.abs(base.z) < 0.05;
    return {
      ok,
      restError,
      maxY,
      tip: { x: tip.x, y: tip.y, z: tip.z },
      tipRest: { x: tipRest.x, y: tipRest.y, z: tipRest.z },
      base: { x: base.x, y: base.y, z: base.z },
      bones: level.bones,
      message: ok
        ? 'Wind rig OK'
        : `Wind check failed (rest ${restError.toFixed(4)}, tip x ${tip.x.toFixed(3)}, base x ${base.x.toFixed(3)}, height ${maxY.toFixed(3)})`,
    };
  } finally {
    disposePlant(plant);
  }
}

Object.assign(GG, { maxRestError, selfTestWind });
})((globalThis.GG = globalThis.GG || {}));
