(function (GG) {
'use strict';

const THREE = globalThis.THREE;

const UP = new THREE.Vector3(0, 1, 0);

function smoothstep(e0, e1, x) {
  const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function safeNormalize(v, fallback) {
  if (v.lengthSq() < 1e-12) return fallback.clone();
  return v.normalize();
}

class GeoBuf {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.uv = [];
    this.col = [];
    this.skinI = [];
    this.skinW = [];
    this.idx = [];
  }

  get count() {
    return this.pos.length / 3;
  }

  add(pos, normal, color, u, v, skin) {
    const i = this.count;
    this.pos.push(pos.x, pos.y, pos.z);
    this.nrm.push(normal.x, normal.y, normal.z);
    this.uv.push(u, v);
    this.col.push(color.r, color.g, color.b);
    this.skinI.push(skin.indices[0], skin.indices[1], skin.indices[2] || 0, skin.indices[3] || 0);
    this.skinW.push(skin.weights[0], skin.weights[1], skin.weights[2] || 0, skin.weights[3] || 0);
    return i;
  }

  toGeometry() {
    const geo = new THREE.BufferGeometry();
    const IndexArray = this.count > 65535 ? Uint32Array : Uint16Array;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('skinIndex', new THREE.Float32BufferAttribute(this.skinI, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinW, 4));
    geo.setIndex(new THREE.BufferAttribute(new IndexArray(this.idx), 1));
    geo.computeBoundingSphere();
    if (geo.boundingSphere) geo.boundingSphere.radius *= 1.35;
    return geo;
  }
}

function mergeBuffers(foliage, petal) {
  const usePetal = petal.count >= 3 && petal.idx.length >= 3;
  const buf = new GeoBuf();
  const copy = (source) => {
    const base = buf.count;
    for (let i = 0; i < source.count; i++) {
      buf.pos.push(source.pos[i * 3], source.pos[i * 3 + 1], source.pos[i * 3 + 2]);
      buf.nrm.push(source.nrm[i * 3], source.nrm[i * 3 + 1], source.nrm[i * 3 + 2]);
      buf.uv.push(source.uv[i * 2], source.uv[i * 2 + 1]);
      buf.col.push(source.col[i * 3], source.col[i * 3 + 1], source.col[i * 3 + 2]);
      buf.skinI.push(source.skinI[i * 4], source.skinI[i * 4 + 1], source.skinI[i * 4 + 2], source.skinI[i * 4 + 3]);
      buf.skinW.push(source.skinW[i * 4], source.skinW[i * 4 + 1], source.skinW[i * 4 + 2], source.skinW[i * 4 + 3]);
    }
    const indexStart = buf.idx.length;
    for (const index of source.idx) buf.idx.push(index + base);
    return { indexStart, indexCount: source.idx.length };
  };
  const foliageRange = copy(foliage);
  const petalRange = usePetal ? copy(petal) : null;
  const geo = buf.toGeometry();
  if (petalRange) {
    geo.clearGroups();
    geo.addGroup(foliageRange.indexStart, foliageRange.indexCount, 0);
    geo.addGroup(petalRange.indexStart, petalRange.indexCount, 1);
  }
  return { geo, hasPetal: Boolean(petalRange) };
}

function addTriOutward(buf, a, b, c, nref) {
  const ax = buf.pos[a * 3];
  const ay = buf.pos[a * 3 + 1];
  const az = buf.pos[a * 3 + 2];
  const bx = buf.pos[b * 3] - ax;
  const by = buf.pos[b * 3 + 1] - ay;
  const bz = buf.pos[b * 3 + 2] - az;
  const cx = buf.pos[c * 3] - ax;
  const cy = buf.pos[c * 3 + 1] - ay;
  const cz = buf.pos[c * 3 + 2] - az;
  const nx = by * cz - bz * cy;
  const ny = bz * cx - bx * cz;
  const nz = bx * cy - by * cx;
  if (nx * nx + ny * ny + nz * nz < 1e-16) return;
  const dot = nx * nref.x + ny * nref.y + nz * nref.z;
  if (dot < 0) buf.idx.push(a, c, b);
  else buf.idx.push(a, b, c);
}

function arcLengths(points) {
  const arc = [0];
  for (let i = 1; i < points.length; i++) arc.push(arc[i - 1] + points[i].distanceTo(points[i - 1]));
  return arc;
}

function pointAtArc(points, arc, s) {
  if (s <= 0) return points[0].clone();
  const total = arc[arc.length - 1];
  if (s >= total) return points[points.length - 1].clone();
  let i = 1;
  while (arc[i] < s) i++;
  const span = arc[i] - arc[i - 1] || 1;
  return points[i - 1].clone().lerp(points[i], (s - arc[i - 1]) / span);
}

/**
 * Grow a polyline. arch bends toward `bend` (horizontal). droop bends toward -Y.
 * Both are dimensionless art controls, not radians per meter.
 */
function integrateCurve({ origin, direction, bend, length, arch, droop, steps }) {
  const n = Math.max(2, steps | 0);
  const pts = [origin.clone()];
  let pos = origin.clone();
  let dir = safeNormalize(direction.clone(), UP.clone());
  const ds = length / n;
  const bendH = bend ? bend.clone() : new THREE.Vector3();
  bendH.y = 0;
  if (bendH.lengthSq() > 1e-8) bendH.normalize();
  for (let i = 1; i <= n; i++) {
    const down = droop * 2.15 * (ds / Math.max(length, 1e-4));
    const out = arch * 1.7 * (ds / Math.max(length, 1e-4));
    dir.addScaledVector(new THREE.Vector3(0, -1, 0), down);
    if (bendH.lengthSq() > 0) dir.addScaledVector(bendH, out);
    dir = safeNormalize(dir, UP.clone());
    pos = pos.clone().addScaledVector(dir, ds);
    pts.push(pos);
  }
  return pts;
}

function framesFromPoints(points, bend, twist = 0, kink = 0) {
  const bendH = bend ? bend.clone() : new THREE.Vector3(1, 0, 0);
  bendH.y = 0;
  if (bendH.lengthSq() < 1e-8) bendH.set(1, 0, 0);
  bendH.normalize();
  let side = new THREE.Vector3(-bendH.z, 0, bendH.x);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  side.normalize();

  const arc = arcLengths(points);
  const total = arc[arc.length - 1] || 1;
  const frames = [];

  const t0 = safeNormalize(points[Math.min(1, points.length - 1)].clone().sub(points[0]), UP.clone());
  const n0 = new THREE.Vector3().crossVectors(t0, side);
  if (n0.dot(bendH) < 0) side.negate();

  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const tangent = safeNormalize(next.clone().sub(prev), UP.clone());
    side.addScaledVector(tangent, -side.dot(tangent));
    side = safeNormalize(side, new THREE.Vector3(-bendH.z, 0, bendH.x));
    const t = arc[i] / total;
    const twistQ = new THREE.Quaternion().setFromAxisAngle(tangent, twist * t);
    const twistedSide = side.clone().applyQuaternion(twistQ);
    const normal = safeNormalize(new THREE.Vector3().crossVectors(tangent, twistedSide), bendH);
    const point = points[i].clone();
    if (kink) point.addScaledVector(twistedSide, kink * smoothstep(0.65, 1, t));
    frames.push({ t, point, tangent: tangent.clone(), side: twistedSide, normal });
  }
  return frames;
}

function frameAt(frames, t) {
  if (t <= 0) return frames[0];
  if (t >= 1) return frames[frames.length - 1];
  let i = 1;
  while (i < frames.length - 1 && frames[i].t < t) i++;
  const a = frames[i - 1];
  const b = frames[i];
  const f = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t || 1), 0, 1);
  return {
    t,
    point: a.point.clone().lerp(b.point, f),
    tangent: safeNormalize(a.tangent.clone().lerp(b.tangent, f), UP.clone()),
    side: safeNormalize(a.side.clone().lerp(b.side, f), new THREE.Vector3(1, 0, 0)),
    normal: safeNormalize(a.normal.clone().lerp(b.normal, f), new THREE.Vector3(0, 0, 1)),
  };
}

function sampleFrames(frames, count) {
  const n = Math.max(2, count | 0);
  if (n >= frames.length) return frames;
  const out = [];
  for (let i = 0; i < n; i++) out.push(frameAt(frames, i / (n - 1)));
  return out;
}

/** Half-width of a leaf outline, 0 at the tip. t runs from base to tip. */
function leafHalfWidth(shape, t, lobes = 0) {
  const u = THREE.MathUtils.clamp(t, 0, 1);
  let s;
  switch (shape) {
    case 'linear':
      s = 0.42 + 0.2 * Math.sin(u * Math.PI);
      s *= 1 - u * u * 0.92;
      break;
    case 'lanceolate':
      s = Math.sin(Math.pow(u, 0.7) * Math.PI);
      break;
    case 'elliptic':
      s = Math.sin(u * Math.PI);
      break;
    case 'ovate':
      s = Math.sin(Math.pow(u, 0.45) * Math.PI);
      break;
    case 'obovate':
      s = Math.sin(Math.pow(u, 1.45) * Math.PI);
      break;
    case 'cordate':
      s = Math.sin(Math.pow(Math.min(u, 0.96), 0.38) * Math.PI);
      break;
    default:
      s = Math.sin(u * Math.PI);
  }
  if (lobes >= 2) {
    const wave = 0.5 + 0.5 * Math.cos(u * Math.PI * lobes);
    s *= 0.75 + 0.25 * wave;
  }
  return Math.max(0.04, s);
}

function toothScale(margin, serration, t) {
  if (!margin || margin === 'entire' || serration <= 0) return 1;
  const teeth = margin === 'crenate' ? 7 : 10;
  const fade = Math.sin(Math.PI * THREE.MathUtils.clamp(t, 0, 1));
  const p = (t * teeth) % 1;
  const wave = margin === 'crenate'
    ? 0.5 - 0.5 * Math.cos(p * Math.PI * 2)
    : 1 - Math.abs(p * 2 - 1);
  return 1 - serration * 0.32 * fade * (1 - wave);
}

function clampColor(c) {
  c.r = THREE.MathUtils.clamp(c.r, 0, 1);
  c.g = THREE.MathUtils.clamp(c.g, 0, 1);
  c.b = THREE.MathUtils.clamp(c.b, 0, 1);
  return c;
}

function emitRibbon(buf, frames, spec, skinForT) {
  if (!frames || frames.length < 2) return;
  const cols = Math.max(1, spec.widthSegments | 0) + 1;
  const start = buf.count;
  const normals = [];
  for (let r = 0; r < frames.length; r++) {
    const f = frames[r];
    const skin = skinForT(f.t);
    const half = spec.width * 0.5 * (spec.widthScale || 1) * (spec.profile ? spec.profile(f.t) : Math.sin(Math.max(0.001, f.t) * Math.PI));
    for (let c = 0; c < cols; c++) {
      const u = cols === 1 ? 0 : (c / (cols - 1)) * 2 - 1;
      const curl = (spec.curl || 0) * half * (1 - u * u);
      const pos = f.point.clone().addScaledVector(f.side, u * half).addScaledVector(f.normal, curl);
      const n = safeNormalize(f.normal.clone().addScaledVector(f.side, u * 0.35), f.normal);
      normals.push(n);
      const color = clampColor(spec.colorAt(f.t, u));
      buf.add(pos, n, color, u * 0.5 + 0.5, f.t, skin);
    }
  }
  for (let r = 0; r < frames.length - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = start + r * cols + c;
      const b = a + 1;
      const cIdx = a + cols;
      const d = cIdx + 1;
      const nref = normals[r * cols + c];
      addTriOutward(buf, a, b, cIdx, nref);
      addTriOutward(buf, b, d, cIdx, nref);
    }
  }
}

/** Leaf or petal blade. `profile(t)` returns a 0..1 half-width. Cordate pulls the base corners backward. */
function emitBlade(buf, frames, spec, skinForT) {
  emitRibbon(buf, frames, {
    width: spec.width,
    widthScale: spec.widthScale || 1,
    widthSegments: spec.widthSegments,
    curl: spec.curl || 0,
    profile: (t) => {
      const shaped = leafHalfWidth(spec.shape || 'elliptic', t, spec.lobes || 0);
      const teeth = spec.teeth ? toothScale(spec.margin, spec.serration, t) : 1;
      return Math.max(0.03, shaped * teeth);
    },
    colorAt: spec.colorAt,
  }, skinForT);
  if (spec.shape === 'cordate' && frames.length > 1) {
    // The ribbon is already written. A second pass would double the mesh.
    // The cordate sinus is applied by shifting base-row vertices already stored.
    const cols = Math.max(1, spec.widthSegments | 0) + 1;
    const start = buf.count - frames.length * cols;
    const reach = spec.width * 0.42;
    for (let r = 0; r < frames.length; r++) {
      const f = frames[r];
      if (f.t > 0.3) break;
      const back = 1 - f.t / 0.3;
      for (let c = 0; c < cols; c++) {
        const u = cols === 1 ? 0 : (c / (cols - 1)) * 2 - 1;
        const i = start + r * cols + c;
        const shift = reach * back * Math.abs(u);
        buf.pos[i * 3] -= f.tangent.x * shift;
        buf.pos[i * 3 + 1] -= f.tangent.y * shift;
        buf.pos[i * 3 + 2] -= f.tangent.z * shift;
      }
    }
  }
}

function emitTube(buf, frames, radiusAt, sides, skinForT, colorAt) {
  if (!frames || frames.length < 2) return;
  const nSides = Math.max(3, sides | 0);
  const start = buf.count;
  for (let r = 0; r < frames.length; r++) {
    const f = frames[r];
    const radius = radiusAt(f.t);
    const skin = skinForT(f.t);
    const color = colorAt(f.t);
    for (let s = 0; s < nSides; s++) {
      const a = (s / nSides) * Math.PI * 2;
      const radial = f.side.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.normal, Math.sin(a));
      const n = safeNormalize(radial, f.normal);
      const pos = f.point.clone().addScaledVector(n, radius);
      buf.add(pos, n, color, s / nSides, f.t, skin);
    }
  }
  for (let r = 0; r < frames.length - 1; r++) {
    for (let s = 0; s < nSides; s++) {
      const s2 = (s + 1) % nSides;
      const a = start + r * nSides + s;
      const b = start + r * nSides + s2;
      const c = a + nSides;
      const d = b + nSides;
      const nref = new THREE.Vector3(buf.nrm[a * 3], buf.nrm[a * 3 + 1], buf.nrm[a * 3 + 2]);
      addTriOutward(buf, a, b, c, nref);
      addTriOutward(buf, b, d, c, nref);
    }
  }
}

function emitCard(buf, a, b, width, normalHint, skin, color) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-5 || width <= 0) return;
  dir.multiplyScalar(1 / len);
  let side = new THREE.Vector3().crossVectors(dir, normalHint);
  side = safeNormalize(side, new THREE.Vector3().crossVectors(dir, UP));
  const n = safeNormalize(new THREE.Vector3().crossVectors(dir, side), normalHint);
  const hw = width * 0.5;
  const i0 = buf.add(a.clone().addScaledVector(side, -hw), n, color, 0, 0, skin);
  const i1 = buf.add(a.clone().addScaledVector(side, hw), n, color, 1, 0, skin);
  const i2 = buf.add(b.clone().addScaledVector(side, hw), n, color, 1, 1, skin);
  const i3 = buf.add(b.clone().addScaledVector(side, -hw), n, color, 0, 1, skin);
  addTriOutward(buf, i0, i1, i3, n);
  addTriOutward(buf, i1, i2, i3, n);
}

function emitDiamond(buf, center, tangent, side, length, width, skin, color) {
  const n = safeNormalize(new THREE.Vector3().crossVectors(tangent, side), UP.clone());
  const a = center.clone().addScaledVector(tangent, -length * 0.5);
  const b = center.clone().addScaledVector(side, width * 0.5);
  const c = center.clone().addScaledVector(tangent, length * 0.5);
  const d = center.clone().addScaledVector(side, -width * 0.5);
  const i0 = buf.add(a, n, color, 0.5, 0, skin);
  const i1 = buf.add(b, n, color, 1, 0.5, skin);
  const i2 = buf.add(c, n, color, 0.5, 1, skin);
  const i3 = buf.add(d, n, color, 0, 0.5, skin);
  addTriOutward(buf, i0, i1, i2, n);
  addTriOutward(buf, i0, i2, i3, n);
}

function emitDisc(buf, center, normal, radius, skin, color, segments = 10) {
  const n = safeNormalize(normal.clone(), UP.clone());
  const seed = Math.abs(n.y) > 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const side = safeNormalize(new THREE.Vector3().crossVectors(n, seed), new THREE.Vector3(1, 0, 0));
  const bin = safeNormalize(new THREE.Vector3().crossVectors(n, side), new THREE.Vector3(0, 0, 1));
  const c = buf.add(center, n, color, 0.5, 0.5, skin);
  const ring = [];
  const count = Math.max(6, segments | 0);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const p = center.clone().addScaledVector(side, Math.cos(a) * radius).addScaledVector(bin, Math.sin(a) * radius);
    ring.push(buf.add(p, n, color, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, skin));
  }
  for (let i = 0; i < count; i++) addTriOutward(buf, c, ring[i], ring[(i + 1) % count], n);
}

/** Facing yaw 0 points along world +Z when the axis is upright. */
function radialAt(axis, facingYaw) {
  const desired = new THREE.Vector3(Math.sin(facingYaw), 0, Math.cos(facingYaw));
  const radial = desired.clone().addScaledVector(axis, -desired.dot(axis));
  if (radial.lengthSq() < 1e-8) {
    const alt = Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    return safeNormalize(alt.clone().addScaledVector(axis, -alt.dot(axis)), new THREE.Vector3(1, 0, 0));
  }
  return radial.normalize();
}

function spinAround(axis, radial, angle) {
  return radial.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, angle));
}

/** pitch 0 runs along the axis. pitch of π/2 runs along radial. */
function pitched(axis, radial, pitch) {
  return safeNormalize(
    axis.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(radial, Math.sin(pitch)),
    axis.clone(),
  );
}

Object.assign(GG, { smoothstep, GeoBuf, mergeBuffers, addTriOutward, arcLengths, pointAtArc, integrateCurve, framesFromPoints, frameAt, sampleFrames, leafHalfWidth, toothScale, emitRibbon, emitBlade, emitTube, emitCard, emitDiamond, emitDisc, radialAt, spinAround, pitched });
})((globalThis.GG = globalThis.GG || {}));
