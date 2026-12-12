(function (GG) {
'use strict';

const THREE = globalThis.THREE;
const { GLTFExporter } = THREE;
const { VERSION } = GG;
const { disposePlant, generatePlant } = GG;

function asBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return new Uint8Array(input);
}

function readGlb(input) {
  const bytes = asBytes(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) throw new Error('Exporter did not return a GLB.');
  let offset = 12;
  const jsonLength = view.getUint32(offset, true);
  offset += 8;
  const jsonBytes = bytes.subarray(offset, offset + jsonLength);
  const json = JSON.parse(new TextDecoder().decode(jsonBytes));
  offset += jsonLength;
  let bin = new Uint8Array(0);
  if (offset + 8 <= bytes.byteLength) {
    const binLength = view.getUint32(offset, true);
    offset += 8;
    bin = bytes.subarray(offset, offset + binLength);
  }
  return { json, bin };
}

function writeGlb(json, bin) {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const binBytes = asBytes(bin);
  const binPad = (4 - (binBytes.length % 4)) % 4;
  const total = 12 + 8 + jsonBytes.length + jsonPad + 8 + binBytes.length + binPad;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  let cursor = 12;
  view.setUint32(cursor, jsonBytes.length + jsonPad, true);
  view.setUint32(cursor + 4, 0x4e4f534a, true);
  out.set(jsonBytes, cursor + 8);
  out.fill(0x20, cursor + 8 + jsonBytes.length, cursor + 8 + jsonBytes.length + jsonPad);
  cursor += 8 + jsonBytes.length + jsonPad;
  view.setUint32(cursor, binBytes.length + binPad, true);
  view.setUint32(cursor + 4, 0x004e4942, true);
  out.set(binBytes, cursor + 8);
  return out;
}

function nodeIndex(json, name) {
  const hits = [];
  json.nodes.forEach((node, index) => {
    if (node.name === name && node.mesh !== undefined) hits.push(index);
  });
  return hits[0];
}

/** Keep LOD0 in the scene and point MSFT_lod at LOD1 and LOD2. */
function injectLod(glb, meta) {
  const { json, bin } = readGlb(glb);
  const lod0 = nodeIndex(json, 'LOD0');
  const lod1 = nodeIndex(json, 'LOD1');
  const lod2 = nodeIndex(json, 'LOD2');
  const hide = [lod1, lod2].filter((index) => index !== undefined);
  if (lod0 !== undefined && hide.length) {
    const hidden = new Set(hide);
    for (const node of json.nodes) {
      if (!Array.isArray(node.children)) continue;
      node.children = node.children.filter((id) => !hidden.has(id));
      if (node.children.length === 0) delete node.children;
    }
    for (const scene of json.scenes || []) {
      if (Array.isArray(scene.nodes)) scene.nodes = scene.nodes.filter((id) => !hidden.has(id));
    }
    json.nodes[lod0].extensions = json.nodes[lod0].extensions || {};
    json.nodes[lod0].extensions.MSFT_lod = { ids: hide };
    json.extensionsUsed = Array.from(new Set([...(json.extensionsUsed || []), 'MSFT_lod']));
  }
  json.asset = json.asset || {};
  json.asset.generator = `GenPlant ${VERSION}`;
  json.asset.extras = {
    ...(json.asset.extras || {}),
    genplant: meta,
  };
  return writeGlb(json, bin);
}

async function toArrayBuffer(result) {
  if (result instanceof ArrayBuffer) return result;
  if (ArrayBuffer.isView(result)) {
    return result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength);
  }
  if (result && typeof result.arrayBuffer === 'function') return result.arrayBuffer();
  throw new Error('GLTFExporter returned an unexpected value.');
}

function parseExporter(root, animations) {
  const exporter = new GLTFExporter();
  const options = { binary: true, animations, onlyVisible: true };
  if (typeof exporter.parseAsync === 'function') return exporter.parseAsync(root, options);
  return new Promise((resolve, reject) => {
    exporter.parse(root, resolve, reject, options);
  });
}

async function encodeGlb(plant) {
  const root = new THREE.Group();
  root.name = 'GenPlant';
  root.userData.genplant = {
    version: VERSION,
    name: plant.options.name,
    id: plant.options.id,
    seed: plant.options.seed,
    units: 'meters',
    up: '+Y',
    windClip: 'Wind',
  };
  for (const level of plant.levels) root.add(level.object);
  const animations = plant.levels.map((level) => level.clip).filter((clip) => clip && clip.tracks.length);
  const raw = await toArrayBuffer(await parseExporter(root, animations));
  const meta = {
    version: VERSION,
    name: plant.options.name,
    id: plant.options.id,
    seed: plant.options.seed,
    units: 'meters',
    up: '+Y',
    front: 'Bilateral flowers face +Z when flower.facing is 0. Wind bends the plant.',
    wind: {
      clip: 'Wind',
      directionDegrees: plant.options.wind.direction,
      strength: plant.options.wind.strength,
      speed: plant.options.wind.speed,
      stiffness: plant.options.wind.stiffness,
      note: '0° blows toward +X and 90° toward +Z. Each bone extras.genplant record has flex, phase, whip, and along.',
    },
    lod: plant.stats.levels,
    options: plant.options,
    notes: plant.notes,
  };
  return injectLod(new Uint8Array(raw), meta);
}

async function generatePlantGlb(options) {
  const plant = generatePlant(options);
  try {
    const glb = await encodeGlb(plant);
    return { glb, stats: plant.stats, options: plant.options, notes: plant.notes };
  } finally {
    for (const level of plant.levels) level.object.removeFromParent();
    disposePlant(plant);
  }
}

Object.assign(GG, { injectLod, encodeGlb, generatePlantGlb });
})((globalThis.GG = globalThis.GG || {}));
