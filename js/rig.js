(function (GG) {
'use strict';

const THREE = globalThis.THREE;
const { pointAtArc, arcLengths } = GG;

const UP = new THREE.Vector3(0, 1, 0);
const restLocal = new WeakMap();
const restWorld = new WeakMap();

/**
 * Axis that swings a bone's local +Y toward a wind vector expressed in that bone's local frame.
 * Canonical check: local wind +X → axis (0, 0, -1). A positive rotation then carries (0, 1, 0) toward +X.
 */
function bendAxisFromLocalWind(windLocal) {
  const bend = new THREE.Vector3(windLocal.x, 0, windLocal.z);
  if (bend.lengthSq() < 1e-10) bend.set(1, 0, 0);
  else bend.normalize();
  return new THREE.Vector3(bend.z, 0, -bend.x).normalize();
}

function swingQuaternion(restL, restW, windDir, angle, sideFactor) {
  const windLocal = windDir.clone().applyQuaternion(restW.clone().invert());
  const bend = new THREE.Vector3(windLocal.x, 0, windLocal.z);
  if (bend.lengthSq() < 1e-10) bend.set(1, 0, 0);
  else bend.normalize();
  const axis = new THREE.Vector3(bend.z, 0, -bend.x).normalize();
  const qSwing = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  const qSide = new THREE.Quaternion().setFromAxisAngle(bend, angle * 0.18 * sideFactor);
  return restL.clone().multiply(qSwing).multiply(qSide);
}

function flexWeights(count, stiffness) {
  const w = new Array(count).fill(0);
  if (count < 2) return w;
  let sum = 0;
  for (let i = 1; i < count; i++) {
    const u = i / (count - 1);
    w[i] = Math.pow(u, 0.35 + stiffness * 1.7);
    sum += w[i];
  }
  if (sum <= 0) {
    w[count - 1] = 1;
    return w;
  }
  for (let i = 1; i < count; i++) w[i] /= sum;
  return w;
}

/**
 * Place a bone chain along a world-space polyline and parent it under `parent`,
 * keeping the world pose. Bone 0 is the planted base and does not swing.
 * Bone local +Y follows the polyline tangent.
 */
function placeChain(parent, points, count, namePrefix, boneList, meta) {
  const n = Math.max(2, count | 0);
  const arc = arcLengths(points);
  const total = arc[arc.length - 1] || 1;
  const flex = flexWeights(n, meta.stiffness ?? 0.5);
  const bones = [];

  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * total;
    const p = pointAtArc(points, arc, s);
    const p2 = pointAtArc(points, arc, Math.min(total, s + Math.max(total * 0.025, 1e-3)));
    let tangent = p2.clone().sub(p);
    if (tangent.lengthSq() < 1e-10) tangent = UP.clone();
    else tangent.normalize();
    const bone = new THREE.Bone();
    bone.name = `${namePrefix}_${i}`;
    bone.position.copy(p);
    if (tangent.dot(UP) < -0.999) bone.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
    else bone.quaternion.setFromUnitVectors(UP, tangent);
    bone.userData.genplant = {
      role: meta.role || 'stem',
      chain: meta.chain ?? 0,
      along: n === 1 ? 0 : i / (n - 1),
      flex: flex[i],
      phase: meta.phase || 0,
      whip: meta.whip ?? 1,
    };
    bones.push(bone);
  }

  let prev = parent;
  prev.updateMatrixWorld(true);
  for (const bone of bones) {
    prev.attach(bone);
    prev.updateMatrixWorld(true);
    prev = bone;
  }

  const boneIndices = bones.map((bone) => {
    const index = boneList.length;
    boneList.push(bone);
    return index;
  });
  return { bones, boneIndices, flex };
}

function captureRest(root) {
  root.updateMatrixWorld(true);
  const q = new THREE.Quaternion();
  root.traverse((obj) => {
    if (!obj.isBone) return;
    obj.getWorldQuaternion(q);
    restLocal.set(obj, obj.quaternion.clone());
    restWorld.set(obj, q.clone());
  });
}

function skinAt(chain, t) {
  const ids = chain.boneIndices;
  const n = ids.length;
  if (n === 1 || t >= 1) {
    return { indices: [ids[n - 1], 0, 0, 0], weights: [1, 0, 0, 0] };
  }
  const x = THREE.MathUtils.clamp(t, 0, 1) * (n - 1);
  const i0 = Math.min(n - 2, Math.floor(x));
  const f = x - i0;
  return { indices: [ids[i0], ids[i0 + 1], 0, 0], weights: [1 - f, f, 0, 0] };
}

function windSignal(wind, time, phase) {
  const theta = time * wind.speed * Math.PI * 2 + phase;
  const main = Math.sin(theta);
  const gust = Math.sin(theta * 2.17 + 1.3);
  const side = Math.sin(theta * 1.71 + 0.6);
  let signal = (wind.bias || 0) + main + (wind.gust || 0) * 0.55 * gust;
  signal = Math.max(-0.55, Math.min(1.45, signal));
  return { signal, side };
}

function buildWindClip(root, wind, clipName) {
  const duration = wind.clipSeconds;
  const samples = wind.samples | 0;
  const rad = THREE.MathUtils.degToRad(wind.direction || 0);
  const windDir = new THREE.Vector3(Math.cos(rad), 0, Math.sin(rad));
  const tracks = [];
  const bones = [];
  root.traverse((obj) => {
    if (obj.isBone) bones.push(obj);
  });

  for (const bone of bones) {
    const info = bone.userData.genplant;
    if (!info || !info.flex) continue;
    const local = restLocal.get(bone);
    const world = restWorld.get(bone);
    if (!local || !world) continue;
    const times = new Float32Array(samples + 1);
    const values = new Float32Array((samples + 1) * 4);
    let first = null;
    for (let s = 0; s <= samples; s++) {
      const time = (s / samples) * duration;
      times[s] = time;
      let q;
      if (s === samples && first) q = first;
      else {
        const { signal, side } = windSignal(wind, time, info.phase || 0);
        const angle = wind.strength * signal * info.flex * (info.whip ?? 1);
        q = swingQuaternion(local, world, windDir, angle, side);
      }
      if (s === 0) first = q.clone();
      q.toArray(values, s * 4);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, values));
  }

  return new THREE.AnimationClip(clipName, duration, tracks);
}

Object.assign(GG, { bendAxisFromLocalWind, swingQuaternion, placeChain, captureRest, skinAt, buildWindClip });
})((globalThis.GG = globalThis.GG || {}));
