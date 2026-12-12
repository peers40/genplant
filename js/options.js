(function (GG) {
'use strict';

const { findPreset } = GG;
const { ARRANGEMENTS, COMPOUNDS, FORMS, INFLORESCENCES, LEAF_SHAPES, MARGINS, PETAL_SHAPES, SECTIONS, SYMMETRIES, eachField } = GG;

const DEFAULTS = {
  id: 'custom',
  name: 'Custom',
  group: '',
  blurb: '',
  seed: 1,
  habit: {
    form: 'stem',
    stems: 1,
    height: 0.45,
    heightVariation: 0.06,
    radius: 0.006,
    sides: 6,
    taper: 0.35,
    lean: 0.04,
    arch: 0.06,
    droop: 0.04,
    branchDepth: 0,
    branchCount: 2,
    branchAngle: 38,
    branchStart: 0.4,
    nodes: 0,
    nodeBulge: 0.3,
    thorns: 0,
    color: '#4f7a3c',
  },
  leaf: {
    shape: 'lanceolate',
    length: 0.18,
    width: 0.04,
    petiole: 0.04,
    margin: 'entire',
    serration: 0.2,
    lobes: 0,
    count: 4,
    arrangement: 'alternate',
    phyllotaxy: 137.5,
    start: 0.12,
    angle: 48,
    arch: 0.15,
    droop: 0.25,
    curl: 0.2,
    twist: 0.05,
    compound: 'none',
    leaflets: 5,
    segments: 6,
    widthSegments: 2,
  },
  flower: {
    enabled: true,
    inflorescence: 'solitary',
    count: 1,
    peduncle: 0.06,
    facing: 0,
    openness: 1,
    opennessGradient: 0,
    symmetry: 'radial',
    petals: 6,
    petalShape: 'elliptic',
    petalLength: 0.05,
    petalWidth: 0.028,
    cup: 0.45,
    reflex: 0,
    sepals: 0.7,
    stamens: 0.8,
    pistil: 0.7,
    rays: 16,
    disk: 0.02,
    color: '#e25b78',
    colorTip: '#f4c1cb',
    center: '#f2d15a',
    sepalColor: '#3f6b38',
  },
  color: {
    base: '#1f5a32',
    tip: '#8fce68',
    variation: 0.12,
    senescence: 0.04,
    senescent: '#b08a3e',
    midrib: 0.18,
    roughness: 0.72,
    petalRoughness: 0.42,
  },
  wind: {
    direction: 28,
    strength: 0.34,
    speed: 0.36,
    gust: 0.28,
    stiffness: 0.5,
    turbulence: 0.65,
    bias: 0.12,
    bones: 3,
    clipSeconds: 3,
    samples: 20,
  },
  lod: {
    enabled: true,
    midDistance: 6,
    farDistance: 14,
    farKeep: 0.7,
  },
};

const ENUMS = {
  'habit.form': FORMS,
  'leaf.shape': LEAF_SHAPES,
  'leaf.margin': MARGINS,
  'leaf.arrangement': ARRANGEMENTS,
  'leaf.compound': COMPOUNDS,
  'flower.inflorescence': INFLORESCENCES,
  'flower.symmetry': SYMMETRIES,
  'flower.petalShape': PETAL_SHAPES,
};

function getPath(obj, path) {
  return path.split('.').reduce((o, key) => (o == null ? undefined : o[key]), obj);
}

function setPath(obj, path, value) {
  const keys = path.split('.');
  let cursor = obj;
  for (let i = 0; i < keys.length - 1; i++) cursor = cursor[keys[i]];
  cursor[keys[keys.length - 1]] = value;
}

function mergeOptions(base, patch) {
  if (!patch || typeof patch !== 'object') return base;
  for (const [key, value] of Object.entries(patch)) {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      base[key] &&
      typeof base[key] === 'object' &&
      !Array.isArray(base[key])
    ) {
      mergeOptions(base[key], value);
    } else if (value !== undefined) {
      base[key] = value;
    }
  }
  return base;
}

function clampNumber(value, field, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const rounded = field.type === 'int' ? Math.round(n) : n;
  return Math.min(field.max, Math.max(field.min, rounded));
}

function clampOptions(options) {
  if (!Number.isFinite(options.seed)) options.seed = 1;
  options.seed = options.seed | 0;
  for (const field of eachField()) {
    const current = getPath(options, field.path);
    const fallback = getPath(DEFAULTS, field.path);
    if (field.type === 'bool') {
      setPath(options, field.path, Boolean(current));
    } else if (field.type === 'enum') {
      const values = field.values || ENUMS[field.path] || [];
      setPath(options, field.path, values.includes(current) ? current : fallback);
    } else if (field.type === 'color') {
      const hex = typeof current === 'string' && /^#?[0-9a-fA-F]{6}$/.test(current.trim())
        ? (current.trim().startsWith('#') ? current.trim() : `#${current.trim()}`)
        : fallback;
      setPath(options, field.path, hex.toLowerCase());
    } else {
      setPath(options, field.path, clampNumber(current, field, fallback));
    }
  }
  if (options.lod.farDistance < options.lod.midDistance + 0.5) {
    options.lod.farDistance = options.lod.midDistance + 0.5;
  }
  return options;
}

function resolveOptions(input = {}) {
  const options = structuredClone(DEFAULTS);
  if (input.preset && input.preset !== 'custom') {
    const preset = findPreset(input.preset);
    if (!preset) {
      const error = new Error(`Unknown species "${input.preset}".`);
      error.status = 400;
      throw error;
    }
    mergeOptions(options, preset.options);
    options.id = preset.id;
    options.name = preset.name;
    options.group = preset.group;
    options.blurb = preset.blurb;
  }
  if (input.options) mergeOptions(options, input.options);
  if (input.seed !== undefined && input.seed !== null && input.seed !== '') {
    options.seed = Number(input.seed);
  }
  if (input.lod === false || input.lod === '0' || input.lod === 'false') options.lod.enabled = false;
  clampOptions(options);
  const known = findPreset(options.id);
  if (known) {
    options.group = options.group || known.group;
    options.blurb = options.blurb || known.blurb;
    if (!options.name || options.name === 'Custom') options.name = known.name;
  }
  return options;
}

function jitterOptions(options) {
  const next = structuredClone(options);
  next.seed = (Math.random() * 0x7fffffff) | 0;
  for (const field of eachField()) {
    if (field.type !== 'float' && field.type !== 'int') continue;
    if (field.path === 'wind.bones' || field.path === 'wind.samples' || field.path === 'habit.sides' || field.path === 'leaf.segments') continue;
    const value = getPath(next, field.path);
    const span = field.max - field.min;
    const delta = field.type === 'int'
      ? (Math.random() < 0.5 ? -1 : 1)
      : (Math.random() * 2 - 1) * span * 0.08;
    setPath(next, field.path, value + delta);
  }
  clampOptions(next);
  return next;
}

Object.assign(GG, { DEFAULTS, getPath, setPath, mergeOptions, clampOptions, resolveOptions, jitterOptions });
})((globalThis.GG = globalThis.GG || {}));
