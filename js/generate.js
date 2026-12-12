(function (GG) {
'use strict';

const THREE = globalThis.THREE;
const { makeRng } = GG;
const { clampOptions } = GG;
const { GeoBuf, emitBlade, emitCard, emitDiamond, emitDisc, emitTube, frameAt, framesFromPoints, integrateCurve, mergeBuffers, pitched, radialAt, sampleFrames, spinAround } = GG;
const { buildWindClip, captureRest, placeChain, skinAt } = GG;

const UP = new THREE.Vector3(0, 1, 0);
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const BONE_CAP = 220;

function directionFrom(yaw, lean) {
  const h = Math.sin(lean);
  const v = Math.cos(Math.min(Math.max(lean, 0), 1.45));
  return new THREE.Vector3(Math.cos(yaw) * h, v, Math.sin(yaw) * h).normalize();
}

function rgbOf(hex) {
  const c = new THREE.Color(hex);
  return { r: c.r, g: c.g, b: c.b };
}

function colorOf(rgb, lift = 0) {
  const c = new THREE.Color(rgb.r, rgb.g, rgb.b);
  if (lift) c.offsetHSL(0, 0, lift);
  c.r = THREE.MathUtils.clamp(c.r, 0, 1);
  c.g = THREE.MathUtils.clamp(c.g, 0, 1);
  c.b = THREE.MathUtils.clamp(c.b, 0, 1);
  return c;
}

function shiftHex(hex, hue, sat, lit) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(
    (hsl.h + hue + 1) % 1,
    THREE.MathUtils.clamp(hsl.s + sat, 0, 1),
    THREE.MathUtils.clamp(hsl.l + lit, 0, 1),
  );
  return { r: c.r, g: c.g, b: c.b };
}

function flowerCount(flower) {
  if (flower.inflorescence === 'solitary' || flower.inflorescence === 'capitulum') return 1;
  return flower.count;
}

function sharesPlacement(flower) {
  const per = flowerCount(flower);
  return flower.inflorescence === 'spike'
    || flower.inflorescence === 'capitulum'
    || per > 4
    || flower.petals > 8;
}

function axisPack(options) {
  const rosette = options.habit.form === 'rosette';
  let primaries = rosette ? (options.flower.enabled ? options.habit.stems : 0) : options.habit.stems;
  let extra = 0;
  if (!rosette && options.habit.form === 'branched' && options.habit.branchDepth > 0 && options.habit.branchCount > 0) {
    let layer = primaries;
    for (let d = 0; d < options.habit.branchDepth; d++) {
      layer *= options.habit.branchCount;
      extra += layer;
    }
  }
  return { primaries, extra, total: primaries + extra };
}

function boneCount(options) {
  const axes = axisPack(options);
  const leafBones = Math.min(3, options.wind.bones);
  const basal = options.habit.form === 'rosette' || options.leaf.arrangement === 'basal';
  const branchLeaves = Math.max(0, Math.round(options.leaf.count * 0.45));
  const leaves = basal
    ? options.leaf.count
    : axes.primaries * options.leaf.count + axes.extra * branchLeaves;
  let flowers = 0;
  if (options.flower.enabled && axes.total > 0) {
    const chain = Math.min(4, options.wind.bones);
    if (sharesPlacement(options.flower)) flowers = axes.total * chain;
    else {
      const petalExtra = options.flower.symmetry === 'radial' && options.flower.petals <= 8 ? options.flower.petals * 2 : 0;
      flowers = axes.total * flowerCount(options.flower) * (2 + petalExtra);
    }
  }
  return 1 + axes.total * options.wind.bones + leaves * leafBones + flowers;
}

function fitBudget(options, notes) {
  const cap = BONE_CAP;
  const noteIf = (before, text) => {
    if (boneCount(options) < before) notes.push(text);
  };
  if (boneCount(options) > cap && options.flower.stamens > 0) {
    const before = boneCount(options);
    options.flower.stamens = 0;
    noteIf(before, `Hid stamens to stay under ${cap} bones.`);
  }
  if (boneCount(options) > cap && options.leaf.leaflets > 3) {
    const before = boneCount(options);
    options.leaf.leaflets = Math.max(3, options.leaf.leaflets - 4);
    noteIf(before, `Leaflets reduced to ${options.leaf.leaflets} to stay under ${cap} bones.`);
  }
  if (boneCount(options) > cap && options.flower.enabled && options.flower.petals <= 8 && options.flower.symmetry === 'radial') {
    const before = boneCount(options);
    options.flower.petals = 9;
    noteIf(before, `Petals share one chain to stay under ${cap} bones.`);
  }
  while (boneCount(options) > cap && options.flower.count > 1) {
    const before = boneCount(options);
    options.flower.count -= 1;
    if (boneCount(options) >= before) {
      options.flower.count += 1;
      break;
    }
    notes.push(`Flowers reduced to ${options.flower.count} to stay under ${cap} bones.`);
  }
  while (boneCount(options) > cap && options.leaf.count > 1) {
    options.leaf.count -= 1;
    notes.push(`Leaves reduced to ${options.leaf.count} to stay under ${cap} bones.`);
  }
  while (boneCount(options) > cap && options.habit.branchCount > 0) {
    options.habit.branchCount -= 1;
    notes.push(`Branches reduced to ${options.habit.branchCount} to stay under ${cap} bones.`);
  }
  while (boneCount(options) > cap && options.habit.branchDepth > 0) {
    options.habit.branchDepth -= 1;
    notes.push(`Branch depth reduced to ${options.habit.branchDepth} to stay under ${cap} bones.`);
  }
  while (boneCount(options) > cap && options.habit.stems > 1) {
    options.habit.stems -= 1;
    notes.push(`Stems reduced to ${options.habit.stems} to stay under ${cap} bones.`);
  }
  while (boneCount(options) > cap && options.wind.bones > 2) {
    options.wind.bones -= 1;
    notes.push(`Bones per chain reduced to ${options.wind.bones}.`);
  }
  const axes = axisPack(options);
  const leaves = (options.habit.form === 'rosette' || options.leaf.arrangement === 'basal')
    ? options.leaf.count
    : axes.total * options.leaf.count;
  if (axes.total < 1 && leaves < 1) {
    options.habit.form = 'stem';
    options.habit.stems = 1;
    options.leaf.count = Math.max(options.leaf.count, 4);
    notes.push('Added a stem so the plant is not empty.');
  }
}

function organFrames(spec, steps) {
  const points = integrateCurve({
    origin: spec.origin,
    direction: spec.direction,
    bend: spec.bend,
    length: Math.max(0.012, spec.length),
    arch: spec.arch || 0,
    droop: spec.droop || 0,
    steps: Math.max(3, steps | 0),
  });
  return framesFromPoints(points, spec.bend || spec.direction, spec.twist || 0, spec.kink || 0);
}

function rowCount(authored, scale) {
  if (scale >= 0.99) return Math.max(2, authored | 0);
  return Math.max(2, Math.round(authored * scale));
}

function takeFraction(list, fraction) {
  if (!list.length || fraction >= 0.999) return list;
  const n = Math.max(1, Math.round(list.length * fraction));
  if (n >= list.length) return list;
  const out = [];
  for (let i = 0; i < n; i++) out.push(list[Math.round((i * (list.length - 1)) / Math.max(1, n - 1))]);
  return out;
}

function kept(items, fraction, lengthOf) {
  if (!items.length || fraction >= 0.999) return items.map((_, i) => i);
  const order = items
    .map((item, i) => ({ i, length: lengthOf(item) }))
    .sort((a, b) => b.length - a.length || a.i - b.i);
  const n = Math.max(1, Math.round(items.length * fraction));
  return order.slice(0, n).map((entry) => entry.i).sort((a, b) => a - b);
}

function yawRadial(axis, yaw) {
  const flat = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
  const radial = flat.addScaledVector(axis, -flat.dot(axis));
  if (radial.lengthSq() < 1e-8) return radialAt(axis, yaw);
  return radial.normalize();
}

function foliagePaint(recipe, base, tip) {
  const baseC = new THREE.Color(base.r, base.g, base.b);
  const tipC = new THREE.Color(tip.r, tip.g, tip.b);
  const sen = new THREE.Color(recipe.color.senescent.r, recipe.color.senescent.g, recipe.color.senescent.b);
  return (t, u = 0) => {
    const col = baseC.clone().lerp(tipC, t * 0.35 + t * t * 0.65);
    if (recipe.color.senescence > 0) {
      const k = Math.min(1, Math.max(0, (t - 0.62) / 0.38));
      col.lerp(sen, recipe.color.senescence * k * k * (3 - 2 * k));
    }
    const mid = 1 + recipe.color.midrib * (1 - u * u) - 0.08 * u * u;
    col.multiplyScalar(THREE.MathUtils.clamp(mid, 0.5, 1.45));
    col.r = THREE.MathUtils.clamp(col.r, 0, 1);
    col.g = THREE.MathUtils.clamp(col.g, 0, 1);
    col.b = THREE.MathUtils.clamp(col.b, 0, 1);
    return col;
  };
}

function petalPaint(bloom, lift = 0) {
  const base = colorOf(bloom.color, lift);
  const tip = colorOf(bloom.colorTip, lift * 0.5);
  return (t) => base.clone().lerp(tip, t * t);
}

function blotchPaint(bloom) {
  const center = colorOf(bloom.center);
  const tip = colorOf(bloom.colorTip);
  return (t) => {
    const k = THREE.MathUtils.smoothstep(t, 0.02, 0.62);
    return center.clone().lerp(tip, k);
  };
}

function stationsFor(count, arrangement, start, phyllotaxy, face) {
  const list = [];
  const span = Math.max(0.08, 0.88 - start);
  if (arrangement === 'opposite') {
    const pairs = Math.max(1, Math.ceil(count / 2));
    for (let p = 0; p < pairs && list.length < count; p++) {
      const t = start + ((p + 0.5) / pairs) * span;
      const yaw = face + p * Math.PI * 0.62;
      list.push({ t, yaw });
      if (list.length < count) list.push({ t, yaw: yaw + Math.PI });
    }
  } else if (arrangement === 'whorl') {
    const per = 3;
    const whorls = Math.max(1, Math.ceil(count / per));
    for (let w = 0; w < whorls && list.length < count; w++) {
      const t = start + ((w + 0.55) / whorls) * span;
      for (let k = 0; k < per && list.length < count; k++) {
        list.push({ t, yaw: face + w * 0.5 + (k / per) * Math.PI * 2 });
      }
    }
  } else if (arrangement === 'alternate') {
    for (let i = 0; i < count; i++) {
      list.push({ t: start + ((i + 0.5) / count) * span, yaw: face + i * Math.PI });
    }
  } else {
    const step = THREE.MathUtils.degToRad(phyllotaxy || 137.5);
    for (let i = 0; i < count; i++) {
      list.push({ t: start + ((i + 0.5) / count) * span, yaw: face + i * step });
    }
  }
  return list;
}

function makeLeaf(options, rng, extra) {
  const colors = shiftHex(
    options.color.base,
    rng.signed(options.color.variation * 0.05),
    rng.signed(options.color.variation * 0.08),
    rng.signed(options.color.variation * 0.1),
  );
  const tip = shiftHex(
    options.color.tip,
    rng.signed(options.color.variation * 0.03),
    rng.signed(options.color.variation * 0.04),
    rng.signed(options.color.variation * 0.08),
  );
  return {
    length: Math.max(0.02, options.leaf.length * (1 + rng.signed(0.08))),
    width: Math.max(0.004, options.leaf.width * (1 + rng.signed(0.08))),
    petiole: options.leaf.petiole,
    shape: options.leaf.shape,
    margin: options.leaf.margin,
    serration: options.leaf.serration,
    lobes: options.leaf.lobes,
    curl: options.leaf.curl,
    twist: options.leaf.twist + rng.signed(0.05),
    arch: options.leaf.arch * (0.85 + rng() * 0.3),
    droop: options.leaf.droop * (0.85 + rng() * 0.3),
    compound: options.leaf.compound,
    leaflets: options.leaf.leaflets,
    segments: options.leaf.segments,
    widthSegments: options.leaf.widthSegments,
    angle: options.leaf.angle,
    colorBase: colors,
    colorTip: tip,
    phase: rng() * options.wind.turbulence * Math.PI * 2,
    ...extra,
  };
}

function makeBloom(options, rng, phase) {
  const flower = options.flower;
  const per = flowerCount(flower);
  const florets = [];
  if (flower.inflorescence === 'umbel') {
    for (let i = 0; i < per; i++) {
      florets.push({
        t: 1,
        yaw: i * GOLDEN,
        openness: flower.openness,
        scale: 0.88 + rng() * 0.2,
      });
    }
  } else if (flower.inflorescence === 'raceme' || flower.inflorescence === 'spike') {
    for (let i = 0; i < per; i++) {
      const t = (i + 0.5) / per;
      florets.push({
        t,
        yaw: i * (flower.symmetry === 'pea' || flower.symmetry === 'two-lip' ? 0.7 : GOLDEN),
        openness: flower.openness * (1 - flower.opennessGradient * t),
        scale: 0.9 + rng() * 0.16,
      });
    }
  } else {
    florets.push({ t: 1, yaw: 0, openness: flower.openness, scale: 1 });
  }
  let placement = 'single';
  if (flower.inflorescence === 'capitulum') placement = 'head';
  else if (flower.inflorescence === 'umbel') placement = 'umbel';
  else if (flower.inflorescence === 'raceme' || flower.inflorescence === 'spike') placement = 'axis';
  return {
    share: sharesPlacement(flower),
    petalBones: !sharesPlacement(flower) && flower.symmetry === 'radial' && flower.petals <= 8,
    placement,
    axisLength: placement === 'axis' ? Math.max(flower.peduncle, per * 0.028) : flower.peduncle,
    pedicel: flower.inflorescence === 'spike' ? 0.01 : (placement === 'axis' ? Math.min(0.045, flower.peduncle * 0.28) : flower.peduncle),
    ray: placement === 'umbel' ? Math.max(0.015, flower.peduncle * 0.8) : 0,
    florets,
    symmetry: flower.symmetry,
    petals: flower.petals,
    petalLength: flower.petalLength,
    petalWidth: flower.petalWidth,
    petalShape: flower.petalShape,
    cup: flower.cup,
    reflex: flower.reflex,
    sepals: flower.sepals,
    stamens: flower.stamens,
    pistil: flower.pistil,
    rays: flower.rays,
    disk: flower.disk,
    facing: flower.facing,
    color: rgbOf(flower.color),
    colorTip: rgbOf(flower.colorTip),
    center: rgbOf(flower.center),
    sepal: rgbOf(flower.sepalColor),
    phase,
  };
}

function createRecipe(options) {
  const rng = makeRng(options.seed >>> 0 || 1);
  const basal = options.habit.form === 'rosette' || options.leaf.arrangement === 'basal';
  const basalLeaves = [];
  if (basal) {
    for (let i = 0; i < options.leaf.count; i++) {
      const yaw = i * THREE.MathUtils.degToRad(options.leaf.phyllotaxy || 137.5) + rng.signed(0.08);
      const lean = THREE.MathUtils.degToRad(options.leaf.angle) * (0.85 + rng() * 0.2);
      const ring = 0.008 + options.habit.radius;
      basalLeaves.push(makeLeaf(options, rng, {
        basal: true,
        origin: new THREE.Vector3(Math.cos(yaw) * ring, 0, Math.sin(yaw) * ring),
        direction: directionFrom(yaw, Math.min(1.2, lean)),
        bend: new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)),
      }));
    }
  }

  function makeStem(spec) {
    const yaw = spec.yaw;
    const lean = spec.depth === 0
      ? Math.max(0, options.habit.lean * (spec.scape ? 0.35 : 1) * (0.65 + rng() * 0.5))
      : 0;
    const ring = spec.depth === 0 && spec.primaries > 1 ? Math.max(0.02, options.habit.radius * 3.5) : 0;
    const stem = {
      depth: spec.depth,
      scape: Boolean(spec.scape),
      attach: spec.attach ?? 1,
      yaw,
      origin: spec.origin || new THREE.Vector3(Math.cos(yaw) * ring, 0, Math.sin(yaw) * ring),
      direction: spec.direction || directionFrom(yaw, lean),
      bend: spec.bend || new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)),
      length: Math.max(0.05, spec.length),
      radius: spec.radius,
      sides: options.habit.sides,
      segments: spec.scape ? Math.max(4, Math.round(options.leaf.segments)) : 8,
      arch: options.habit.arch * (spec.scape ? 0.4 : 1) * (0.8 + rng() * 0.35),
      droop: options.habit.droop * (spec.scape ? 0.35 : 1) * (0.8 + rng() * 0.3),
      taper: options.habit.taper,
      nodeCount: spec.depth === 0 ? options.habit.nodes : 0,
      nodeBulge: options.habit.nodeBulge,
      thorns: spec.scape ? 0 : options.habit.thorns,
      phase: rng() * options.wind.turbulence * Math.PI * 2,
      color: rgbOf(options.habit.color),
      leaves: [],
      branches: [],
      bloom: null,
    };
    const leafN = spec.leafCount | 0;
    if (leafN > 0) {
      const face = yaw + rng.signed(0.2);
      for (const station of stationsFor(leafN, options.leaf.arrangement, options.leaf.start, options.leaf.phyllotaxy, face)) {
        stem.leaves.push(makeLeaf(options, rng, { basal: false, attach: station.t, yaw: station.yaw + rng.signed(0.12) }));
      }
    }
    if (!spec.scape && options.habit.form === 'branched' && spec.depth < options.habit.branchDepth && options.habit.branchCount > 0) {
      const span = Math.max(0.05, 0.84 - options.habit.branchStart);
      for (let i = 0; i < options.habit.branchCount; i++) {
        const t = options.habit.branchStart + ((i + 0.5) / options.habit.branchCount) * span;
        stem.branches.push(makeStem({
          depth: spec.depth + 1,
          yaw: yaw + i * GOLDEN,
          attach: t,
          length: stem.length * (0.42 + rng() * 0.1),
          radius: stem.radius * 0.62,
          leafCount: Math.max(0, Math.round(options.leaf.count * 0.45)),
          primaries: 1,
        }));
      }
    }
    if (options.flower.enabled) stem.bloom = makeBloom(options, rng, stem.phase + 0.4);
    return stem;
  }

  const stems = [];
  if (options.habit.form === 'rosette') {
    if (options.flower.enabled) {
      for (let s = 0; s < options.habit.stems; s++) {
        const yaw = options.habit.stems === 1 ? rng() * Math.PI * 2 : (s / options.habit.stems) * Math.PI * 2;
        stems.push(makeStem({
          depth: 0,
          scape: true,
          yaw,
          length: options.habit.height * (1 + rng.signed(options.habit.heightVariation)),
          radius: Math.max(0.0015, options.habit.radius * 0.7),
          leafCount: 0,
          primaries: options.habit.stems,
        }));
      }
    }
  } else {
    for (let s = 0; s < options.habit.stems; s++) {
      const yaw = options.habit.stems === 1 ? rng.signed(0.2) : (s / options.habit.stems) * Math.PI * 2 + rng.signed(0.15);
      stems.push(makeStem({
        depth: 0,
        yaw,
        length: options.habit.height * (1 + rng.signed(options.habit.heightVariation)),
        radius: options.habit.radius,
        leafCount: basal ? 0 : options.leaf.count,
        primaries: options.habit.stems,
      }));
    }
  }

  return {
    options,
    basal: basalLeaves,
    stems,
    bones: options.wind.bones,
    wind: options.wind,
    color: {
      senescence: options.color.senescence,
      senescent: rgbOf(options.color.senescent),
      midrib: options.color.midrib,
      roughness: options.color.roughness,
      petalRoughness: options.color.petalRoughness,
      tip: rgbOf(options.color.tip),
    },
  };
}

function sliceFrames(frames, t0, t1, rows) {
  const out = [];
  const n = Math.max(2, rows);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const frame = frameAt(frames, t0 + (t1 - t0) * u);
    frame.t = u;
    out.push(frame);
  }
  return out;
}

function leafletStations(leaf) {
  const total = leaf.petiole + leaf.length;
  const petT = total > 0 ? leaf.petiole / total : 0;
  const n = Math.max(1, leaf.leaflets | 0);
  if (leaf.compound === 'trifoliate') {
    return [
      { t: Math.max(0.2, petT), yaw: 0.95, scale: 0.85, pitch: 0.65 },
      { t: Math.max(0.2, petT), yaw: -0.95, scale: 0.85, pitch: 0.65 },
      { t: 0.98, yaw: 0, scale: 1, pitch: 0.2 },
    ];
  }
  if (leaf.compound === 'palmate') {
    const list = [];
    for (let i = 0; i < n; i++) {
      list.push({
        t: Math.max(0.15, petT),
        yaw: (i / n) * Math.PI * 2,
        scale: 0.72 + (i % 2) * 0.18,
        pitch: 0.5,
      });
    }
    return list;
  }
  const list = [];
  const pairs = Math.max(0, Math.floor((n - 1) / 2));
  for (let p = 0; p < pairs; p++) {
    const t = petT + ((p + 0.4) / Math.max(1, pairs)) * (0.9 - petT);
    const scale = 1 - p * 0.07;
    list.push({ t, yaw: 1.1, scale, pitch: 0.9 });
    list.push({ t: Math.min(0.97, t + 0.025), yaw: -1.1, scale, pitch: 0.9 });
  }
  list.push({ t: 0.99, yaw: 0, scale: 1, pitch: 0.2 });
  return list;
}

function emitLeaf(buf, leaf, frames, chain, recipe, detail) {
  const total = Math.max(0.001, leaf.petiole + leaf.length);
  const petT = leaf.petiole / total;
  const paint = foliagePaint(recipe, leaf.colorBase, leaf.colorTip);
  const widthSegments = detail.flat ? 1 : leaf.widthSegments;
  const curl = detail.flat ? leaf.curl * 0.2 : leaf.curl;
  const compound = leaf.compound !== 'none';
  if (compound || (detail.petiole && petT > 0.04)) {
    const end = compound ? 1 : petT;
    const tubeFrames = sliceFrames(frames, 0, Math.max(end, 0.08), rowCount(compound ? 6 : 3, detail.segmentScale));
    const radius = Math.max(0.001, leaf.width * (compound ? 0.045 : 0.07));
    emitTube(
      buf,
      tubeFrames,
      (t) => radius * (1 - t * (compound ? 0.45 : 0.2)),
      4,
      (t) => skinAt(chain, compound ? t : t * petT),
      (t) => paint(t, 0),
    );
  }
  if (!compound) {
    const rows = sliceFrames(frames, petT, 1, rowCount(leaf.segments, detail.segmentScale));
    emitBlade(buf, rows, {
      width: leaf.width,
      shape: leaf.shape,
      margin: leaf.margin,
      serration: leaf.serration,
      lobes: leaf.lobes,
      teeth: detail.teeth,
      curl,
      widthSegments,
      colorAt: paint,
    }, (t) => skinAt(chain, petT + t * (1 - petT)));
    return;
  }
  const stations = takeFraction(leafletStations(leaf), detail.leafletKeep);
  for (const station of stations) {
    const at = frameAt(frames, station.t);
    const radial = spinAround(at.tangent, yawRadial(at.tangent, station.yaw), 0);
    const dir = pitched(at.tangent, radial, station.pitch);
    const length = Math.max(0.015, leaf.length * station.scale * (leaf.compound === 'pinnate' ? 0.42 : 0.85));
    const leafletFrames = organFrames({
      origin: at.point.clone(),
      direction: dir,
      bend: radial,
      length,
      arch: leaf.arch * 0.4,
      droop: leaf.droop * 0.45,
      twist: leaf.twist,
    }, 4);
    const rows = sampleFrames(leafletFrames, rowCount(Math.max(3, leaf.segments - 2), detail.segmentScale));
    emitBlade(buf, rows, {
      width: leaf.width * station.scale,
      shape: leaf.shape === 'cordate' ? 'ovate' : leaf.shape,
      margin: leaf.margin,
      serration: leaf.serration,
      lobes: 0,
      teeth: detail.teeth,
      curl,
      widthSegments,
      colorAt: paint,
    }, () => skinAt(chain, station.t));
  }
}

function curveLeaf(leaf) {
  const total = Math.max(0.03, leaf.petiole + leaf.length);
  return organFrames({
    origin: leaf.origin,
    direction: leaf.direction,
    bend: leaf.bend,
    length: total,
    arch: leaf.arch,
    droop: leaf.droop,
    twist: leaf.twist,
  }, Math.max(5, leaf.segments));
}

function openPitch(bloom, openness) {
  return (0.28 + 0.95 * THREE.MathUtils.clamp(openness, 0, 1)) * (1.2 - bloom.cup * 0.5);
}

function petalFrames(origin, axis, radial, pitch, length, reflex) {
  const dir = pitched(axis, radial, pitch);
  const bend = radial.clone().multiplyScalar(reflex > 0.35 ? -1 : 1);
  const points = integrateCurve({
    origin,
    direction: dir,
    bend,
    length: Math.max(0.008, length),
    arch: reflex * 0.9,
    droop: 0.12 + reflex * 1.05,
    steps: 4,
  });
  return framesFromPoints(points, radial, 0, 0);
}

function emitOnePetal(buf, frames, width, shape, curl, widthSegments, paint, skinForT) {
  const rows = sampleFrames(frames, Math.max(2, frames.length > 4 ? 4 : 3));
  emitBlade(buf, rows, {
    width,
    shape: shape === 'strap' ? 'linear' : (shape === 'tube' ? 'elliptic' : shape),
    margin: 'entire',
    serration: 0,
    lobes: 0,
    teeth: false,
    curl,
    widthSegments,
    colorAt: (t, u) => paint(t, u),
  }, skinForT);
}

function emitFlowerCard(buf, origin, axis, size, skin, color) {
  const radial = radialAt(axis, 0);
  const side = new THREE.Vector3().crossVectors(axis, radial);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  else side.normalize();
  const tip = origin.clone().addScaledVector(axis, Math.max(0.01, size));
  emitCard(buf, origin, tip, size * 0.7, radial, skin, color);
  emitCard(buf, origin, tip.clone().multiplyScalar(1).addScaledVector(axis, size * 0.08), size * 0.62, side, skin, color);
}

function emitFlowerHead(ctx, origin, axis, bloom, floret, skinForT, parentBone, name) {
  const { petal, foliage, detail, boneList } = ctx;
  const paint = petalPaint(bloom, ((floret.yaw || 0) % 5) * 0.004);
  const pitch = openPitch(bloom, floret.openness);
  const length = bloom.petalLength * (floret.scale || 1);
  const width = bloom.petalWidth * (floret.scale || 1);
  const facing = THREE.MathUtils.degToRad(bloom.facing) + (floret.yaw || 0);
  const radial0 = radialAt(axis, facing);
  const widthSegments = detail.flat ? 1 : 2;
  const usePetalBones = bloom.petalBones && !detail.sharePetals && parentBone && bloom.symmetry === 'radial';

  if (detail.flowerCard) {
    emitFlowerCard(petal, origin, axis, Math.max(length, bloom.disk), skinForT(1), paint(0));
    return;
  }

  const emitRadial = (count, lengthScale, widthScale, pitchScale, paintFn, role) => {
    const target = role === 'sepal' ? foliage : petal;
    for (let i = 0; i < count; i++) {
      const radial = spinAround(axis, radial0, (i / count) * Math.PI * 2);
      const frames = petalFrames(origin, axis, radial, pitch * pitchScale, length * lengthScale, role === 'sepal' ? 0 : bloom.reflex);
      if (usePetalBones && role === 'petal') {
        const chain = placeChain(parentBone, frames.map((f) => f.point), 2, `${name}p${i}`, boneList, {
          role: 'petal',
          chain: ctx.nextChain(),
          phase: bloom.phase + i * 0.2,
          whip: 1.3,
          stiffness: ctx.stiffness,
        });
        emitOnePetal(target, frames, width * widthScale, bloom.petalShape, 0.18, widthSegments, paintFn, (t) => skinAt(chain, t));
      } else {
        emitOnePetal(target, frames, width * widthScale, bloom.petalShape, role === 'sepal' ? 0.35 : 0.16, widthSegments, paintFn, skinForT);
      }
    }
  };

  if (bloom.symmetry === 'spathe') {
    const radial = spinAround(axis, radial0, 0.4);
    const frames = petalFrames(origin, axis, radial, 1.05, length * 1.3, 0.15);
    emitOnePetal(petal, frames, width * 2.3, 'elliptic', 0.85, widthSegments, paint, skinForT);
    const spadix = organFrames({
      origin,
      direction: axis,
      bend: radial,
      length: length * 0.55,
      arch: 0.02,
      droop: 0.05,
    }, 4);
    emitTube(petal, sampleFrames(spadix, 3), () => Math.max(0.002, width * 0.12), 6, skinForT, () => colorOf(bloom.center));
    return;
  }

  if (bloom.symmetry === 'trumpet' && bloom.petalShape !== 'tube') {
    emitRadial(Math.max(3, bloom.petals), 1, 1, 1, paint, 'petal');
  }

  if (bloom.symmetry === 'trumpet' || (bloom.symmetry === 'two-lip')) {
    const tubeLen = bloom.symmetry === 'two-lip' ? length * 0.55 : length * 0.85;
    const tube = organFrames({
      origin,
      direction: axis,
      bend: radial0,
      length: Math.max(0.01, tubeLen),
      arch: 0.02,
      droop: bloom.symmetry === 'trumpet' ? 0.05 : 0.02,
    }, 4);
    emitTube(
      petal,
      sampleFrames(tube, 4),
      (t) => {
        const flare = bloom.symmetry === 'two-lip' ? 0.35 + t * 0.8 : 0.22 + Math.pow(t, 1.35) * 1.7;
        return Math.max(0.0015, width * 0.28 * flare);
      },
      detail.flat ? 5 : 7,
      skinForT,
      (t) => paint(t),
    );
  }

  if (bloom.symmetry === 'radial') {
    emitRadial(bloom.petals, 1, 1, 1, paint, 'petal');
  } else if (bloom.symmetry === 'pea') {
    const banner = spinAround(axis, radial0, 0);
    emitOnePetal(petal, petalFrames(origin, axis, banner, pitch * 0.85, length * 1.15, 0), width * 1.35, 'obovate', 0.2, widthSegments, paint, skinForT);
    for (const side of [0.85, -0.85]) {
      const radial = spinAround(axis, radial0, side);
      emitOnePetal(petal, petalFrames(origin, axis, radial, pitch * 0.55, length * 0.75, 0.1), width * 0.7, 'elliptic', 0.1, widthSegments, paint, skinForT);
    }
    const keel = spinAround(axis, radial0, Math.PI);
    emitOnePetal(petal, petalFrames(origin, axis, keel, pitch * 0.35, length * 0.7, 0.2), width * 0.65, 'elliptic', 0.45, widthSegments, paint, skinForT);
  } else if (bloom.symmetry === 'two-lip') {
    const upper = spinAround(axis, radial0, 0);
    emitOnePetal(petal, petalFrames(origin, axis, upper, pitch * 0.7, length * 0.85, 0.05), width * 1.1, 'obovate', 0.15, widthSegments, paint, skinForT);
    const lower = spinAround(axis, radial0, Math.PI);
    emitOnePetal(petal, petalFrames(origin, axis, lower, Math.min(1.35, pitch * 1.15), length, 0.15), width * 1.45, 'obovate', 0.35, widthSegments, blotchPaint(bloom), skinForT);
  }

  if (detail.sepals && bloom.sepals > 0.05 && bloom.symmetry !== 'spathe') {
    const n = Math.max(3, Math.min(5, bloom.petals));
    const sepalPaint = () => colorOf(bloom.sepal);
    emitRadial(n, 0.5 * bloom.sepals, 0.55, 0.62, () => sepalPaint(), 'sepal');
  }

  if (detail.stamens && bloom.stamens > 0.05 && bloom.symmetry !== 'spathe') {
    const n = 3 + Math.round(bloom.stamens * 3);
    const skin = skinForT(1);
    for (let i = 0; i < n; i++) {
      const radial = spinAround(axis, radial0, i * GOLDEN);
      const dir = pitched(axis, radial, 0.35);
      const end = origin.clone().addScaledVector(dir, length * 0.62);
      emitCard(petal, origin, end, Math.max(0.001, width * 0.08), radial, skin, colorOf(bloom.center, 0.08));
      emitDiamond(petal, end, dir, radial, width * 0.28, width * 0.16, skin, colorOf(bloom.center, 0.16));
    }
  }

  if (bloom.pistil > 0.05 && bloom.symmetry !== 'spathe' && !detail.flowerCard) {
    const pistil = organFrames({
      origin,
      direction: axis,
      bend: radial0,
      length: length * 0.7 * bloom.pistil,
      arch: 0,
      droop: 0.02,
    }, 3);
    emitTube(petal, sampleFrames(pistil, 3), () => Math.max(0.0008, width * 0.05), 4, skinForT, () => colorOf(bloom.center, 0.05));
  }
}

function emitCapitulum(ctx, origin, axis, bloom, skin) {
  const { petal, foliage, detail } = ctx;
  const paint = petalPaint(bloom);
  const facing = THREE.MathUtils.degToRad(bloom.facing);
  const radial0 = radialAt(axis, facing);
  emitDisc(petal, origin, axis, bloom.disk, skin, colorOf(bloom.center), detail.flat ? 8 : 12);
  const bumps = detail.flat ? 0 : Math.max(4, Math.round(bloom.rays * 0.45));
  for (let i = 0; i < bumps; i++) {
    const radial = spinAround(axis, radial0, i * GOLDEN);
    const at = origin.clone().addScaledVector(radial, bloom.disk * (0.2 + (i % 5) * 0.12));
    emitDiamond(petal, at, axis, radial, bloom.disk * 0.18, bloom.disk * 0.1, skin, colorOf(bloom.center, 0.06));
  }
  if (detail.sepals && bloom.sepals > 0.05) {
    const bracts = detail.flat ? 5 : 8;
    for (let i = 0; i < bracts; i++) {
      const radial = spinAround(axis, radial0, (i / bracts) * Math.PI * 2);
      const dir = pitched(axis, radial, 1.25);
      const frames = petalFrames(origin, axis, radial, 1.25, bloom.disk * 0.85, 0.1);
      emitOnePetal(foliage, frames, bloom.disk * 0.28, 'lanceolate', 0.1, 1, () => colorOf(bloom.sepal), () => skin);
    }
  }
  const rays = Math.max(5, Math.round(bloom.rays * detail.floretKeep));
  for (let i = 0; i < rays; i++) {
    const radial = spinAround(axis, radial0, (i / rays) * Math.PI * 2);
    const dir = pitched(axis, radial, 1.2);
    const frames = petalFrames(origin.clone().addScaledVector(radial, bloom.disk * 0.92), axis, dir, 1.15, bloom.petalLength, bloom.reflex * 0.3);
    emitOnePetal(petal, frames, bloom.petalWidth, 'linear', 0.05, detail.flat ? 1 : 1, paint, () => skin);
  }
}

function emitBloom(ctx, stemFrames, stemChain, bloom, name) {
  const tip = stemFrames[stemFrames.length - 1];
  const parent = stemChain.bones[stemChain.bones.length - 1];
  const { detail, boneList, foliage, petal } = ctx;
  const keptFlorets = takeFraction(bloom.florets, detail.floretKeep);

  const pedicel = (origin, direction, label, whip = 1.1) => {
    const frames = organFrames({
      origin,
      direction,
      bend: yawRadial(direction, 0),
      length: Math.max(0.012, bloom.pedicel || bloom.axisLength || 0.02),
      arch: 0.03,
      droop: 0.08,
    }, 3);
    const chain = placeChain(parent, frames.map((frame) => frame.point), 2, label, boneList, {
      role: 'flower',
      chain: ctx.nextChain(),
      phase: bloom.phase,
      whip,
      stiffness: ctx.stiffness,
    });
    emitTube(
      foliage,
      sampleFrames(frames, 3),
      (t) => Math.max(0.0008, bloom.petalWidth * 0.08 * (1 - t * 0.3)),
      4,
      (t) => skinAt(chain, t),
      () => colorOf(bloom.sepal),
    );
    return { frames, chain };
  };

  if (detail.flowerCard && bloom.placement !== 'axis' && bloom.placement !== 'umbel') {
    const held = pedicel(tip.point.clone(), tip.tangent.clone(), `${name}f`);
    const end = held.frames[held.frames.length - 1];
    emitFlowerCard(petal, end.point, end.tangent, Math.max(bloom.petalLength, bloom.disk), skinAt(held.chain, 1), petalPaint(bloom)(0));
    return;
  }

  if (bloom.placement === 'head') {
    const held = pedicel(tip.point.clone(), tip.tangent.clone(), `${name}f`);
    const end = held.frames[held.frames.length - 1];
    const skin = skinAt(held.chain, 1);
    if (detail.flowerCard) emitFlowerCard(petal, end.point, end.tangent, bloom.disk + bloom.petalLength, skin, petalPaint(bloom)(0));
    else emitCapitulum(ctx, end.point, end.tangent, bloom, skin);
    return;
  }

  if (bloom.placement === 'axis' || bloom.placement === 'umbel') {
    const axisLen = bloom.placement === 'umbel' ? Math.max(0.02, bloom.axisLength * 0.25) : bloom.axisLength;
    const axisFrames = organFrames({
      origin: tip.point.clone(),
      direction: tip.tangent.clone(),
      bend: stemFrames[0].bend || tip.tangent,
      length: axisLen,
      arch: 0.08,
      droop: bloom.placement === 'axis' ? 0.22 : 0.05,
    }, 5);
    const chain = placeChain(parent, axisFrames.map((frame) => frame.point), Math.min(4, ctx.bones), `${name}ax`, boneList, {
      role: 'flower',
      chain: ctx.nextChain(),
      phase: bloom.phase,
      whip: 1.15,
      stiffness: ctx.stiffness,
    });
    emitTube(
      foliage,
      sampleFrames(axisFrames, rowCount(5, detail.segmentScale)),
      (t) => Math.max(0.0007, bloom.petalWidth * 0.1 * (1 - t * 0.55)),
      4,
      (t) => skinAt(chain, t),
      () => colorOf(bloom.sepal, -0.02),
    );
    for (let i = 0; i < keptFlorets.length; i++) {
      const floret = keptFlorets[i];
      const at = frameAt(axisFrames, bloom.placement === 'umbel' ? 1 : floret.t);
      const skin = skinAt(chain, bloom.placement === 'umbel' ? 1 : floret.t);
      if (detail.flowerCard) {
        emitFlowerCard(petal, at.point, at.tangent, bloom.petalLength * floret.scale, skin, petalPaint(bloom)(0));
        continue;
      }
      let origin = at.point.clone();
      let axis = at.tangent.clone();
      if (bloom.placement === 'umbel') {
        const radial = spinAround(at.tangent, radialAt(at.tangent, floret.yaw), 0);
        const dir = pitched(at.tangent, radial, 0.7);
        const end = origin.clone().addScaledVector(dir, bloom.ray);
        emitCard(foliage, origin, end, Math.max(0.001, bloom.petalWidth * 0.2), radial, skin, colorOf(bloom.sepal));
        origin = end;
        axis = dir;
      } else if (bloom.pedicel > 0.008) {
        const radial = yawRadial(at.tangent, floret.yaw);
        const dir = pitched(at.tangent, radial, 0.85);
        const end = origin.clone().addScaledVector(dir, bloom.pedicel);
        emitCard(foliage, origin, end, Math.max(0.001, bloom.petalWidth * 0.18), radial, skin, colorOf(bloom.sepal));
        origin = end;
        axis = dir;
      }
      emitFlowerHead(ctx, origin, axis, bloom, floret, () => skin, null, `${name}f${i}`);
    }
    return;
  }

  for (let i = 0; i < keptFlorets.length; i++) {
    const floret = keptFlorets[i];
    const held = pedicel(tip.point.clone(), tip.tangent.clone(), `${name}f${i}`);
    const end = held.frames[held.frames.length - 1];
    emitFlowerHead(
      ctx,
      end.point,
      end.tangent,
      bloom,
      floret,
      (t) => skinAt(held.chain, 0.65 + 0.35 * (t || 1)),
      held.chain.bones[held.chain.bones.length - 1],
      `${name}f${i}`,
    );
  }
}

function buildLevel(recipe, detail) {
  const options = recipe.options;
  const boneList = [];
  const root = new THREE.Bone();
  root.name = `${detail.name}_root`;
  root.userData.genplant = { role: 'root', chain: -1, along: 0, flex: 0, phase: 0, whip: 0 };
  boneList.push(root);
  const foliage = new GeoBuf();
  const petal = new GeoBuf();
  let chainSerial = 0;
  const ctx = {
    foliage,
    petal,
    boneList,
    detail,
    bones: recipe.bones,
    stiffness: options.wind.stiffness,
    nextChain: () => chainSerial++,
  };

  const stemColorTip = new THREE.Color(recipe.color.tip.r, recipe.color.tip.g, recipe.color.tip.b);

  function addLeaf(leaf, parentBone, name) {
    const frames = curveLeaf(leaf);
    const chain = placeChain(parentBone, frames.map((frame) => frame.point), Math.min(3, recipe.bones), name, boneList, {
      role: 'leaf',
      chain: ctx.nextChain(),
      phase: leaf.phase,
      whip: 0.55,
      stiffness: options.wind.stiffness,
    });
    emitLeaf(foliage, leaf, frames, chain, recipe, detail);
  }

  function addStem(stem, parentBone, name) {
    if (detail.dropDeepest && stem.depth > 0 && stem.depth >= options.habit.branchDepth) return;
    const frames = organFrames(stem, Math.max(6, stem.segments));
    const chain = placeChain(parentBone, frames.map((frame) => frame.point), recipe.bones, name, boneList, {
      role: 'stem',
      chain: ctx.nextChain(),
      phase: stem.phase,
      whip: stem.scape ? 1.15 : 1,
      stiffness: options.wind.stiffness,
    });
    const rows = sampleFrames(frames, rowCount(stem.segments, detail.segmentScale));
    const stemColor = new THREE.Color(stem.color.r, stem.color.g, stem.color.b);
    emitTube(
      foliage,
      rows,
      (t) => {
        let radius = stem.radius * (1 - stem.taper * t);
        if (stem.nodeCount > 0) {
          const x = t * stem.nodeCount;
          const ring = Math.max(0, 1 - Math.abs(x - Math.round(x)) * 7);
          radius *= 1 + stem.nodeBulge * ring;
        }
        return Math.max(0.0006, radius);
      },
      detail.flat ? Math.min(4, stem.sides) : stem.sides,
      (t) => skinAt(chain, t),
      (t) => stemColor.clone().lerp(stemColorTip, t * 0.12),
    );
    if (stem.thorns > 0.05 && !detail.flat) {
      const n = Math.max(1, Math.round(stem.thorns * 7));
      for (let i = 0; i < n; i++) {
        const t = 0.2 + (i / n) * 0.6;
        const at = frameAt(frames, t);
        const radial = yawRadial(at.tangent, i * GOLDEN);
        const origin = at.point.clone().addScaledVector(radial, stem.radius);
        const tip = origin.clone().addScaledVector(radial, stem.radius * 2.4 + 0.004);
        emitCard(foliage, origin, tip, 0.003, at.tangent, skinAt(chain, t), colorOf(stem.color, -0.08));
      }
    }
    const leafIds = [];
    stem.leaves.forEach((leaf, index) => {
      if (detail.leafStride > 1 && index % detail.leafStride !== 0) return;
      leafIds.push(index);
    });
    for (const index of leafIds) {
      const leaf = stem.leaves[index];
      const at = frameAt(frames, leaf.attach);
      const radial = yawRadial(at.tangent, leaf.yaw);
      const angle = THREE.MathUtils.degToRad(leaf.angle);
      leaf.origin = at.point.clone().addScaledVector(radial, stem.radius * 1.2);
      leaf.direction = pitched(at.tangent, radial, angle);
      leaf.bend = radial;
      const bone = chain.bones[Math.min(chain.bones.length - 1, Math.round(leaf.attach * (chain.bones.length - 1)))];
      addLeaf(leaf, bone, `${name}l${index}`);
    }
    if (stem.bloom) emitBloom(ctx, frames, chain, stem.bloom, `${name}h`);
    stem.branches.forEach((branch, index) => {
      const at = frameAt(frames, branch.attach);
      const radial = yawRadial(at.tangent, branch.yaw);
      const angle = THREE.MathUtils.degToRad(options.habit.branchAngle);
      branch.origin = at.point.clone().addScaledVector(radial, stem.radius);
      branch.direction = pitched(at.tangent, radial, angle);
      branch.bend = radial;
      const bone = chain.bones[Math.min(chain.bones.length - 1, Math.round(branch.attach * (chain.bones.length - 1)))];
      addStem(branch, bone, `${name}b${index}`);
    });
  }

  const basalIds = kept(recipe.basal, detail.basalKeep, (leaf) => leaf.length);
  for (const index of basalIds) {
    if (detail.leafStride > 1 && index % detail.leafStride !== 0 && basalIds.length > 2) continue;
    addLeaf(recipe.basal[index], root, `${detail.name}_g${index}`);
  }
  const stemIds = kept(recipe.stems, detail.stemKeep, (stem) => stem.length);
  for (const index of stemIds) addStem(recipe.stems[index], root, `${detail.name}_s${index}`);

  if (foliage.count < 3 || foliage.idx.length < 3) {
    const skin = { indices: [0, 0, 0, 0], weights: [1, 0, 0, 0] };
    const c = colorOf(recipe.color.tip);
    const a = foliage.add(new THREE.Vector3(0, 0, 0), UP.clone(), c, 0, 0, skin);
    const b = foliage.add(new THREE.Vector3(0.01, 0.02, 0), UP.clone(), c, 1, 0, skin);
    const d = foliage.add(new THREE.Vector3(0, 0.05, 0.01), UP.clone(), c, 0.5, 1, skin);
    foliage.idx.push(a, b, d);
  }

  const { geo, hasPetal } = mergeBuffers(foliage, petal);
  const foliageMat = new THREE.MeshStandardMaterial({
    name: 'Foliage',
    vertexColors: true,
    roughness: recipe.color.roughness,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    name: 'Petal',
    vertexColors: true,
    roughness: recipe.color.petalRoughness,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.SkinnedMesh(geo, hasPetal ? [foliageMat, petalMat] : foliageMat);
  mesh.name = detail.name;
  mesh.add(root);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(boneList));
  mesh.normalizeSkinWeights();
  mesh.updateMatrixWorld(true);
  captureRest(root);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.genplant = { lod: detail.name, distance: detail.distance };

  const clipName = detail.name === 'LOD0' ? 'Wind' : `Wind_${detail.name}`;
  const clip = buildWindClip(root, recipe.wind, clipName);
  const triangles = geo.index ? geo.index.count / 3 : 0;
  return {
    name: detail.name,
    object: mesh,
    mesh,
    clip,
    distance: detail.distance,
    triangles,
    vertices: geo.getAttribute('position').count,
    bones: boneList.length,
  };
}

function lodDetails(options, height) {
  const mid = Math.max(0.6, height * options.lod.midDistance);
  const far = Math.max(mid + 0.4, height * options.lod.farDistance);
  const levels = [
    {
      name: 'LOD0',
      segmentScale: 1,
      teeth: true,
      stamens: true,
      sepals: true,
      petiole: true,
      leafletKeep: 1,
      floretKeep: 1,
      leafStride: 1,
      basalKeep: 1,
      stemKeep: 1,
      flowerCard: false,
      sharePetals: false,
      dropDeepest: false,
      flat: false,
      distance: 0,
    },
  ];
  if (!options.lod.enabled) return levels;
  levels.push(
    {
      name: 'LOD1',
      segmentScale: 0.55,
      teeth: false,
      stamens: false,
      sepals: true,
      petiole: true,
      leafletKeep: 0.7,
      floretKeep: 0.75,
      leafStride: 1,
      basalKeep: 1,
      stemKeep: 1,
      flowerCard: false,
      sharePetals: true,
      dropDeepest: false,
      flat: false,
      distance: mid,
    },
    {
      name: 'LOD2',
      segmentScale: 0.45,
      teeth: false,
      stamens: false,
      sepals: false,
      petiole: false,
      leafletKeep: 0.45,
      floretKeep: 0.4,
      leafStride: 2,
      basalKeep: options.lod.farKeep,
      stemKeep: Math.max(options.lod.farKeep, 0.65),
      flowerCard: true,
      sharePetals: true,
      dropDeepest: true,
      flat: true,
      distance: far,
    },
  );
  return levels;
}

function generatePlant(options) {
  const resolved = structuredClone(options);
  clampOptions(resolved);
  const notes = [];
  fitBudget(resolved, notes);
  const recipe = createRecipe(resolved);
  let guess = 0.15;
  for (const leaf of recipe.basal) guess = Math.max(guess, (leaf.petiole + leaf.length) * 0.75);
  for (const stem of recipe.stems) guess = Math.max(guess, stem.length);
  const details = lodDetails(resolved, guess);
  const levels = details.map((detail) => buildLevel(recipe, detail));
  levels[0].mesh.geometry.computeBoundingBox();
  const box = levels[0].mesh.geometry.boundingBox;
  const height = Math.max(0.05, box.max.y);
  if (levels.length > 1) {
    levels[1].distance = Math.max(0.6, height * resolved.lod.midDistance);
    levels[2].distance = Math.max(levels[1].distance + 0.4, height * resolved.lod.farDistance);
    levels[1].mesh.userData.genplant.distance = levels[1].distance;
    levels[2].mesh.userData.genplant.distance = levels[2].distance;
  }
  const stats = {
    name: resolved.name,
    id: resolved.id,
    seed: resolved.seed,
    height,
    notes,
    windClip: 'Wind',
    levels: levels.map((level) => ({
      name: level.name,
      distance: level.distance,
      vertices: level.vertices,
      triangles: level.triangles,
      bones: level.bones,
    })),
  };
  return { options: resolved, notes, height, levels, stats };
}

function disposePlant(plant) {
  if (!plant) return;
  const geometries = new Set();
  const materials = new Set();
  for (const level of plant.levels) {
    level.object.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      for (const material of mats) materials.add(material);
      if (obj.skeleton) obj.skeleton.dispose();
    });
  }
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}

Object.assign(GG, { generatePlant, disposePlant });
})((globalThis.GG = globalThis.GG || {}));
