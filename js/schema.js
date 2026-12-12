(function (GG) {
'use strict';

/** Parameter panel and HTTP schema. Paths match PlantOptions. */

const FORMS = ['rosette', 'stem', 'branched'];
const LEAF_SHAPES = ['linear', 'lanceolate', 'elliptic', 'ovate', 'obovate', 'cordate'];
const MARGINS = ['entire', 'serrate', 'crenate'];
const ARRANGEMENTS = ['basal', 'alternate', 'opposite', 'whorl', 'spiral'];
const COMPOUNDS = ['none', 'trifoliate', 'pinnate', 'palmate'];
const INFLORESCENCES = ['solitary', 'raceme', 'spike', 'umbel', 'capitulum'];
const SYMMETRIES = ['radial', 'trumpet', 'spathe', 'pea', 'two-lip'];
const PETAL_SHAPES = ['elliptic', 'strap', 'obovate', 'tube'];

const SECTIONS = [
  {
    id: 'habit',
    title: 'Habit',
    fields: [
      { path: 'habit.form', label: 'Form', type: 'enum', values: FORMS, hint: 'Rosette leaves sit on the ground. Branched plants add laterals.' },
      { path: 'habit.stems', label: 'Stems', type: 'int', min: 1, max: 8, step: 1, hint: 'Primary stalks, or scapes on a rosette.' },
      { path: 'habit.height', label: 'Height', type: 'float', min: 0.05, max: 3.5, step: 0.01, hint: 'Meters.' },
      { path: 'habit.heightVariation', label: 'Height variation', type: 'float', min: 0, max: 0.6, step: 0.01 },
      { path: 'habit.radius', label: 'Stem radius', type: 'float', min: 0.001, max: 0.06, step: 0.001 },
      { path: 'habit.sides', label: 'Stem sides', type: 'int', min: 3, max: 8, step: 1 },
      { path: 'habit.taper', label: 'Taper', type: 'float', min: 0, max: 0.85, step: 0.01 },
      { path: 'habit.lean', label: 'Lean', type: 'float', min: 0, max: 1.2, step: 0.01 },
      { path: 'habit.arch', label: 'Arch', type: 'float', min: 0, max: 2.2, step: 0.01 },
      { path: 'habit.droop', label: 'Droop', type: 'float', min: 0, max: 2.2, step: 0.01 },
      { path: 'habit.branchDepth', label: 'Branch depth', type: 'int', min: 0, max: 2, step: 1 },
      { path: 'habit.branchCount', label: 'Branches', type: 'int', min: 0, max: 6, step: 1 },
      { path: 'habit.branchAngle', label: 'Branch angle', type: 'float', min: 8, max: 80, step: 1, hint: 'Degrees out from the parent stem.' },
      { path: 'habit.branchStart', label: 'Branch start', type: 'float', min: 0.15, max: 0.8, step: 0.01 },
      { path: 'habit.nodes', label: 'Nodes', type: 'int', min: 0, max: 14, step: 1 },
      { path: 'habit.nodeBulge', label: 'Node bulge', type: 'float', min: 0, max: 1.2, step: 0.01 },
      { path: 'habit.thorns', label: 'Thorns', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'habit.color', label: 'Stem color', type: 'color' },
    ],
  },
  {
    id: 'leaf',
    title: 'Leaf',
    fields: [
      { path: 'leaf.shape', label: 'Shape', type: 'enum', values: LEAF_SHAPES },
      { path: 'leaf.length', label: 'Length', type: 'float', min: 0.02, max: 1.6, step: 0.01 },
      { path: 'leaf.width', label: 'Width', type: 'float', min: 0.004, max: 0.45, step: 0.001 },
      { path: 'leaf.petiole', label: 'Petiole', type: 'float', min: 0, max: 0.6, step: 0.005 },
      { path: 'leaf.margin', label: 'Margin', type: 'enum', values: MARGINS },
      { path: 'leaf.serration', label: 'Teeth', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'leaf.lobes', label: 'Lobes', type: 'int', min: 0, max: 7, step: 1 },
      { path: 'leaf.count', label: 'Count', type: 'int', min: 0, max: 18, step: 1 },
      { path: 'leaf.arrangement', label: 'Arrangement', type: 'enum', values: ARRANGEMENTS },
      { path: 'leaf.phyllotaxy', label: 'Phyllotaxy', type: 'float', min: 0, max: 360, step: 1, hint: 'Degrees between spiral leaves. 137.5 is a golden spiral.' },
      { path: 'leaf.start', label: 'First leaf', type: 'float', min: 0, max: 0.85, step: 0.01 },
      { path: 'leaf.angle', label: 'Angle', type: 'float', min: 0, max: 140, step: 1, hint: 'Degrees out from the stem, or from vertical on a rosette.' },
      { path: 'leaf.arch', label: 'Arch', type: 'float', min: 0, max: 2.2, step: 0.01 },
      { path: 'leaf.droop', label: 'Droop', type: 'float', min: 0, max: 2.2, step: 0.01 },
      { path: 'leaf.curl', label: 'Curl', type: 'float', min: 0, max: 1.6, step: 0.01 },
      { path: 'leaf.twist', label: 'Twist', type: 'float', min: -2.5, max: 2.5, step: 0.01 },
      { path: 'leaf.compound', label: 'Compound', type: 'enum', values: COMPOUNDS },
      { path: 'leaf.leaflets', label: 'Leaflets', type: 'int', min: 1, max: 17, step: 1 },
      { path: 'leaf.segments', label: 'Segments', type: 'int', min: 3, max: 12, step: 1 },
      { path: 'leaf.widthSegments', label: 'Width segments', type: 'int', min: 1, max: 3, step: 1 },
    ],
  },
  {
    id: 'flower',
    title: 'Flower',
    fields: [
      { path: 'flower.enabled', label: 'Flowers', type: 'bool' },
      { path: 'flower.inflorescence', label: 'Inflorescence', type: 'enum', values: INFLORESCENCES },
      { path: 'flower.count', label: 'Count', type: 'int', min: 1, max: 24, step: 1 },
      { path: 'flower.peduncle', label: 'Peduncle', type: 'float', min: 0.01, max: 0.8, step: 0.01, hint: 'Stalk under a solitary flower, or the length of a spike.' },
      { path: 'flower.facing', label: 'Facing', type: 'float', min: 0, max: 360, step: 1, hint: 'Degrees. 0 faces a bilateral flower toward +Z.' },
      { path: 'flower.openness', label: 'Openness', type: 'float', min: 0, max: 1, step: 0.01, hint: '0 is a bud. 1 is fully open.' },
      { path: 'flower.opennessGradient', label: 'Openness gradient', type: 'float', min: 0, max: 1, step: 0.01, hint: 'Closes flowers toward the tip of a spike or raceme.' },
      { path: 'flower.symmetry', label: 'Symmetry', type: 'enum', values: SYMMETRIES },
      { path: 'flower.petals', label: 'Petals', type: 'int', min: 3, max: 24, step: 1 },
      { path: 'flower.petalShape', label: 'Petal shape', type: 'enum', values: PETAL_SHAPES },
      { path: 'flower.petalLength', label: 'Petal length', type: 'float', min: 0.008, max: 0.28, step: 0.002 },
      { path: 'flower.petalWidth', label: 'Petal width', type: 'float', min: 0.004, max: 0.2, step: 0.002 },
      { path: 'flower.cup', label: 'Cup', type: 'float', min: 0, max: 1.4, step: 0.01 },
      { path: 'flower.reflex', label: 'Reflex', type: 'float', min: 0, max: 1.6, step: 0.01 },
      { path: 'flower.sepals', label: 'Sepals', type: 'float', min: 0, max: 1.5, step: 0.01 },
      { path: 'flower.stamens', label: 'Stamens', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'flower.pistil', label: 'Pistil', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'flower.rays', label: 'Rays', type: 'int', min: 5, max: 32, step: 1, hint: 'Strap petals around a daisy head.' },
      { path: 'flower.disk', label: 'Disk radius', type: 'float', min: 0.004, max: 0.28, step: 0.002 },
      { path: 'flower.color', label: 'Petal color', type: 'color' },
      { path: 'flower.colorTip', label: 'Petal tip', type: 'color' },
      { path: 'flower.center', label: 'Center', type: 'color' },
      { path: 'flower.sepalColor', label: 'Sepal color', type: 'color' },
    ],
  },
  {
    id: 'color',
    title: 'Color',
    fields: [
      { path: 'color.base', label: 'Leaf base', type: 'color' },
      { path: 'color.tip', label: 'Leaf tip', type: 'color' },
      { path: 'color.variation', label: 'Variation', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'color.senescence', label: 'Dry tips', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'color.senescent', label: 'Dry color', type: 'color' },
      { path: 'color.midrib', label: 'Midrib', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'color.roughness', label: 'Leaf roughness', type: 'float', min: 0.15, max: 1, step: 0.01 },
      { path: 'color.petalRoughness', label: 'Petal roughness', type: 'float', min: 0.1, max: 1, step: 0.01 },
    ],
  },
  {
    id: 'wind',
    title: 'Wind',
    fields: [
      { path: 'wind.direction', label: 'Direction', type: 'float', min: 0, max: 360, step: 1, hint: 'Degrees. 0 blows toward +X, 90 toward +Z.' },
      { path: 'wind.strength', label: 'Strength', type: 'float', min: 0, max: 1.4, step: 0.01 },
      { path: 'wind.speed', label: 'Speed', type: 'float', min: 0, max: 2, step: 0.01 },
      { path: 'wind.gust', label: 'Gust', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'wind.stiffness', label: 'Stiffness', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'wind.turbulence', label: 'Turbulence', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'wind.bias', label: 'Bias', type: 'float', min: 0, max: 1, step: 0.01 },
      { path: 'wind.bones', label: 'Bones', type: 'int', min: 2, max: 5, step: 1 },
      { path: 'wind.clipSeconds', label: 'Loop seconds', type: 'float', min: 0.8, max: 8, step: 0.1 },
      { path: 'wind.samples', label: 'Loop samples', type: 'int', min: 8, max: 32, step: 1 },
    ],
  },
  {
    id: 'lod',
    title: 'LOD',
    fields: [
      { path: 'lod.enabled', label: 'Include LOD', type: 'bool' },
      { path: 'lod.midDistance', label: 'LOD1 distance', type: 'float', min: 1, max: 40, step: 0.5, hint: 'Multiples of plant height.' },
      { path: 'lod.farDistance', label: 'LOD2 distance', type: 'float', min: 2, max: 80, step: 0.5 },
      { path: 'lod.farKeep', label: 'LOD2 stems kept', type: 'float', min: 0.25, max: 1, step: 0.01 },
    ],
  },
];

function eachField() {
  const fields = [];
  for (const section of SECTIONS) {
    for (const field of section.fields) fields.push(field);
  }
  return fields;
}

Object.assign(GG, { FORMS, LEAF_SHAPES, MARGINS, ARRANGEMENTS, COMPOUNDS, INFLORESCENCES, SYMMETRIES, PETAL_SHAPES, SECTIONS, eachField });
})((globalThis.GG = globalThis.GG || {}));
