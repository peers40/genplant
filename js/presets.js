(function (GG) {
'use strict';

/** Species presets. Each one is a partial PlantOptions merged onto the defaults. */
const P = (id, name, group, blurb, options) => ({ id, name, group, blurb, options });

const GROUP_ORDER = ['Rosette', 'Bulb', 'Spike', 'Daisy', 'Herb', 'Shrub', 'Foliage'];

const PRESETS = [
  P('hosta', 'Hosta', 'Rosette', 'Broad heart-shaped leaves and a scape of small bells.', {
    seed: 11,
    habit: { form: 'rosette', stems: 2, height: 0.72, radius: 0.004, lean: 0.06, arch: 0.08, droop: 0.05, color: '#6d8f52' },
    leaf: { shape: 'cordate', length: 0.32, width: 0.16, petiole: 0.16, count: 7, arrangement: 'basal', angle: 42, arch: 0.2, droop: 0.35, curl: 0.25, segments: 6 },
    flower: { enabled: true, inflorescence: 'raceme', count: 8, peduncle: 0.22, openness: 0.85, opennessGradient: 0.45, symmetry: 'trumpet', petalShape: 'tube', petalLength: 0.028, petalWidth: 0.016, cup: 0.7, color: '#d9d2ea', colorTip: '#f4f1fb', center: '#c9bdd8', sepals: 0.4, stamens: 0.3 },
    color: { base: '#2f6a40', tip: '#b7d98a', variation: 0.1, midrib: 0.22 },
  }),
  P('dandelion', 'Dandelion', 'Rosette', 'Toothed basal leaves and one yellow head on a bare scape.', {
    seed: 13,
    habit: { form: 'rosette', stems: 1, height: 0.28, radius: 0.003, lean: 0.08, color: '#7da856' },
    leaf: { shape: 'lanceolate', length: 0.18, width: 0.045, petiole: 0.02, margin: 'serrate', serration: 0.85, count: 8, arrangement: 'basal', angle: 58, droop: 0.2, arch: 0.1, curl: 0.1 },
    flower: { enabled: true, inflorescence: 'capitulum', peduncle: 0.02, rays: 18, disk: 0.012, petalLength: 0.018, petalWidth: 0.004, petalShape: 'strap', color: '#f2d23a', colorTip: '#ffe98a', center: '#e2b423', sepalColor: '#4d7a32', sepals: 0.8, stamens: 0 },
    color: { base: '#2a6234', tip: '#8fbe58', variation: 0.12 },
  }),
  P('aloe', 'Aloe', 'Rosette', 'Thick toothed leaves in a rosette and a spike of tubular flowers.', {
    seed: 17,
    habit: { form: 'rosette', stems: 1, height: 0.7, radius: 0.008, lean: 0.03, color: '#7d8a55' },
    leaf: { shape: 'linear', length: 0.38, width: 0.07, petiole: 0, margin: 'serrate', serration: 0.45, count: 10, arrangement: 'basal', angle: 28, arch: 0.15, droop: 0.08, curl: 0.55, twist: 0.04, segments: 6 },
    flower: { enabled: true, inflorescence: 'spike', count: 12, peduncle: 0.28, openness: 0.8, opennessGradient: 0.55, symmetry: 'trumpet', petalShape: 'tube', petalLength: 0.028, petalWidth: 0.01, cup: 0.35, color: '#e25a3a', colorTip: '#f6c36a', center: '#f2d27a', stamens: 0.4 },
    color: { base: '#6a8a58', tip: '#d5e2b0', variation: 0.06, midrib: 0.08, roughness: 0.55 },
    wind: { strength: 0.22, stiffness: 0.72 },
  }),
  P('pansy', 'Pansy', 'Rosette', 'A low rosette and a two-lipped flower with a dark blotch.', {
    seed: 19,
    habit: { form: 'rosette', stems: 3, height: 0.16, radius: 0.0022, lean: 0.12, heightVariation: 0.12, color: '#6a8a48' },
    leaf: { shape: 'ovate', length: 0.07, width: 0.05, petiole: 0.03, margin: 'crenate', serration: 0.35, count: 6, arrangement: 'basal', angle: 50, droop: 0.15, curl: 0.1 },
    flower: { enabled: true, inflorescence: 'solitary', peduncle: 0.04, facing: 0, openness: 1, symmetry: 'two-lip', petals: 5, petalLength: 0.028, petalWidth: 0.026, cup: 0.15, color: '#6a4ad4', colorTip: '#d7c6f4', center: '#1a1028', sepals: 0.55, stamens: 0.2 },
    color: { base: '#245c34', tip: '#9dcc6a' },
  }),
  P('tulip', 'Tulip', 'Bulb', 'Strap leaves and a cup of six petals.', {
    seed: 23,
    habit: { form: 'stem', stems: 1, height: 0.42, radius: 0.006, lean: 0.02, arch: 0.03, droop: 0.02, taper: 0.25, color: '#6e8f46' },
    leaf: { shape: 'lanceolate', length: 0.22, width: 0.045, petiole: 0, count: 3, arrangement: 'alternate', start: 0.08, angle: 32, arch: 0.12, droop: 0.35, curl: 0.15, segments: 5 },
    flower: { enabled: true, inflorescence: 'solitary', peduncle: 0.03, openness: 0.92, symmetry: 'radial', petals: 6, petalShape: 'elliptic', petalLength: 0.055, petalWidth: 0.032, cup: 0.72, reflex: 0.05, sepals: 0.35, stamens: 0.7, pistil: 0.5, color: '#d6455c', colorTip: '#f0a8b4', center: '#f2d36a' },
    color: { base: '#2c6a38', tip: '#b7d978', midrib: 0.12 },
    wind: { strength: 0.28, stiffness: 0.62 },
  }),
  P('daffodil', 'Daffodil', 'Bulb', 'Six tepals and a flared trumpet.', {
    seed: 29,
    habit: { form: 'rosette', stems: 1, height: 0.36, radius: 0.005, lean: 0.04, color: '#7ea05a' },
    leaf: { shape: 'linear', length: 0.32, width: 0.018, petiole: 0, count: 3, arrangement: 'basal', angle: 22, arch: 0.2, droop: 0.15, curl: 0.15 },
    flower: { enabled: true, inflorescence: 'solitary', peduncle: 0.04, openness: 1, symmetry: 'trumpet', petals: 6, petalShape: 'elliptic', petalLength: 0.04, petalWidth: 0.016, cup: 0.2, color: '#f4e27a', colorTip: '#fff6c4', center: '#f0b429', sepals: 0.2, stamens: 0.3 },
    color: { base: '#3a7340', tip: '#c5de8a' },
  }),
  P('lily', 'Lily', 'Bulb', 'Whorled leaves and six reflexed petals with stamens.', {
    seed: 31,
    habit: { form: 'stem', stems: 1, height: 0.85, radius: 0.006, lean: 0.03, nodes: 0, color: '#6f9350' },
    leaf: { shape: 'lanceolate', length: 0.14, width: 0.028, petiole: 0.005, count: 9, arrangement: 'whorl', start: 0.28, angle: 70, droop: 0.35, arch: 0.1, curl: 0.08 },
    flower: { enabled: true, inflorescence: 'solitary', peduncle: 0.05, openness: 1, symmetry: 'radial', petals: 6, petalShape: 'obovate', petalLength: 0.09, petalWidth: 0.028, cup: 0.05, reflex: 1.15, sepals: 0.15, stamens: 1, pistil: 0.9, color: '#f4f1e4', colorTip: '#f7b3c4', center: '#e07a2f' },
    color: { base: '#2f6838', tip: '#a8d072' },
    wind: { strength: 0.32, stiffness: 0.48, bones: 4 },
  }),
  P('calla', 'Calla', 'Bulb', 'A white spathe curled around a yellow spadix.', {
    seed: 37,
    habit: { form: 'rosette', stems: 2, height: 0.48, radius: 0.006, lean: 0.08, color: '#5f8a48' },
    leaf: { shape: 'cordate', length: 0.2, width: 0.12, petiole: 0.18, count: 4, arrangement: 'basal', angle: 30, arch: 0.12, droop: 0.2, curl: 0.15 },
    flower: { enabled: true, inflorescence: 'solitary', peduncle: 0.06, openness: 1, symmetry: 'spathe', petalLength: 0.09, petalWidth: 0.055, cup: 0.2, color: '#f7f4ee', colorTip: '#fffdf8', center: '#e6c14a', sepals: 0, stamens: 0, pistil: 0 },
    color: { base: '#1e5c34', tip: '#9dcc6e', midrib: 0.16 },
  }),
  P('foxglove', 'Foxglove', 'Spike', 'A tall raceme of bells, open at the base and budded at the tip.', {
    seed: 41,
    habit: { form: 'stem', stems: 1, height: 1.15, radius: 0.008, lean: 0.03, taper: 0.4, color: '#6d8a4e' },
    leaf: { shape: 'lanceolate', length: 0.22, width: 0.07, petiole: 0.02, margin: 'crenate', serration: 0.4, count: 8, arrangement: 'alternate', start: 0.06, angle: 55, droop: 0.45, arch: 0.15, curl: 0.12 },
    flower: { enabled: true, inflorescence: 'raceme', count: 10, peduncle: 0.42, openness: 1, opennessGradient: 0.75, symmetry: 'trumpet', petalShape: 'tube', petalLength: 0.04, petalWidth: 0.022, cup: 0.85, color: '#d45d92', colorTip: '#f3c4da', center: '#f2e6a0', sepals: 0.45, stamens: 0.2 },
    color: { base: '#2a5e34', tip: '#8fbe62' },
    wind: { strength: 0.3, stiffness: 0.55, bones: 4 },
  }),
  P('lupine', 'Lupine', 'Spike', 'Palmate leaves and a raceme of pea flowers.', {
    seed: 43,
    habit: { form: 'stem', stems: 1, height: 0.62, radius: 0.005, lean: 0.04, color: '#5f7a42' },
    leaf: { shape: 'lanceolate', length: 0.1, width: 0.018, petiole: 0.12, compound: 'palmate', leaflets: 7, count: 5, arrangement: 'alternate', start: 0.08, angle: 50, droop: 0.15 },
    flower: { enabled: true, inflorescence: 'raceme', count: 12, peduncle: 0.22, openness: 0.95, opennessGradient: 0.55, symmetry: 'pea', petalLength: 0.016, petalWidth: 0.012, color: '#6a4ec4', colorTip: '#d5c6f2', center: '#f4f0ff', sepals: 0.4, stamens: 0 },
    color: { base: '#2c6438', tip: '#9ed072' },
  }),
  P('snapdragon', 'Snapdragon', 'Spike', 'Opposite leaves and a raceme of two-lipped flowers.', {
    seed: 47,
    habit: { form: 'stem', stems: 1, height: 0.55, radius: 0.004, lean: 0.04, color: '#6a8f48' },
    leaf: { shape: 'lanceolate', length: 0.08, width: 0.02, petiole: 0.01, count: 8, arrangement: 'opposite', start: 0.1, angle: 50, droop: 0.2, curl: 0.05 },
    flower: { enabled: true, inflorescence: 'raceme', count: 8, peduncle: 0.2, openness: 0.9, opennessGradient: 0.6, symmetry: 'two-lip', petalLength: 0.022, petalWidth: 0.016, cup: 0.25, color: '#e4574a', colorTip: '#f6c1a4', center: '#f8e27a', sepals: 0.45, stamens: 0 },
    color: { base: '#2f6a3a', tip: '#a8d470' },
  }),
  P('lavender', 'Lavender', 'Spike', 'Narrow grey leaves and dense spikes of tiny two-lipped flowers.', {
    seed: 53,
    habit: { form: 'branched', stems: 1, height: 0.42, radius: 0.003, lean: 0.08, branchDepth: 1, branchCount: 4, branchAngle: 28, branchStart: 0.25, color: '#8a9070' },
    leaf: { shape: 'linear', length: 0.05, width: 0.006, petiole: 0, count: 8, arrangement: 'opposite', start: 0.05, angle: 40, curl: 0.35, droop: 0.05 },
    flower: { enabled: true, inflorescence: 'spike', count: 14, peduncle: 0.12, openness: 0.85, opennessGradient: 0.4, symmetry: 'two-lip', petalLength: 0.008, petalWidth: 0.004, color: '#8a74c8', colorTip: '#d9cff0', center: '#c8b8e8', sepals: 0.3, stamens: 0 },
    color: { base: '#8aa090', tip: '#e4e8dc', variation: 0.06, roughness: 0.8 },
    wind: { strength: 0.4, stiffness: 0.35, speed: 0.48 },
  }),
  P('hollyhock', 'Hollyhock', 'Spike', 'A tall wand of open radial flowers over broad leaves.', {
    seed: 59,
    habit: { form: 'stem', stems: 1, height: 1.55, radius: 0.01, lean: 0.02, taper: 0.45, color: '#7a9458' },
    leaf: { shape: 'cordate', length: 0.16, width: 0.14, petiole: 0.08, lobes: 5, margin: 'crenate', serration: 0.3, count: 6, arrangement: 'alternate', start: 0.08, angle: 60, droop: 0.35, curl: 0.1 },
    flower: { enabled: true, inflorescence: 'raceme', count: 8, peduncle: 0.55, openness: 1, opennessGradient: 0.7, symmetry: 'radial', petals: 5, petalShape: 'obovate', petalLength: 0.045, petalWidth: 0.04, cup: 0.25, color: '#e4567a', colorTip: '#f8d0dc', center: '#f2e6a8', sepals: 0.55, stamens: 0.6 },
    color: { base: '#3a6a38', tip: '#b5d27a' },
    wind: { strength: 0.26, stiffness: 0.6, bones: 4 },
  }),
  P('daisy', 'Daisy', 'Daisy', 'A small rosette and a white and yellow head.', {
    seed: 61,
    habit: { form: 'rosette', stems: 1, height: 0.22, radius: 0.0025, lean: 0.1, color: '#6a8a48' },
    leaf: { shape: 'obovate', length: 0.08, width: 0.02, petiole: 0.02, margin: 'crenate', serration: 0.4, count: 7, arrangement: 'basal', angle: 48, droop: 0.1 },
    flower: { enabled: true, inflorescence: 'capitulum', peduncle: 0.015, rays: 16, disk: 0.012, petalLength: 0.02, petalWidth: 0.005, petalShape: 'strap', color: '#f7f6f1', colorTip: '#ffffff', center: '#f0c431', sepals: 0.7, stamens: 0 },
    color: { base: '#2d6636', tip: '#98c860' },
  }),
  P('sunflower', 'Sunflower', 'Daisy', 'A thick stem, broad leaves, and a large dark disk.', {
    seed: 67,
    habit: { form: 'stem', stems: 1, height: 1.55, radius: 0.016, lean: 0.03, taper: 0.3, sides: 7, color: '#6d8a3e' },
    leaf: { shape: 'ovate', length: 0.28, width: 0.18, petiole: 0.08, margin: 'serrate', serration: 0.55, count: 6, arrangement: 'alternate', start: 0.18, angle: 55, droop: 0.4, arch: 0.15, curl: 0.12, segments: 6 },
    flower: { enabled: true, inflorescence: 'capitulum', peduncle: 0.04, rays: 22, disk: 0.11, petalLength: 0.09, petalWidth: 0.018, petalShape: 'strap', color: '#f0c431', colorTip: '#ffe38a', center: '#5a3518', sepalColor: '#4a6a30', sepals: 0.9, stamens: 0 },
    color: { base: '#2a5e28', tip: '#a8c85a', midrib: 0.2, roughness: 0.7 },
    wind: { strength: 0.24, stiffness: 0.68, bones: 4 },
  }),
  P('black-eyed-susan', 'Black-eyed Susan', 'Daisy', 'Golden rays around a dark cone.', {
    seed: 71,
    habit: { form: 'stem', stems: 3, height: 0.62, radius: 0.0035, lean: 0.1, heightVariation: 0.12, color: '#6e8a46' },
    leaf: { shape: 'lanceolate', length: 0.12, width: 0.035, petiole: 0.02, margin: 'serrate', serration: 0.4, count: 5, arrangement: 'alternate', angle: 42, droop: 0.25 },
    flower: { enabled: true, inflorescence: 'capitulum', peduncle: 0.03, rays: 14, disk: 0.018, petalLength: 0.028, petalWidth: 0.008, color: '#e8b22e', colorTip: '#f6de7a', center: '#3a2414', sepals: 0.6, stamens: 0 },
    color: { base: '#3a6834', tip: '#c2d27a' },
  }),
  P('chrysanthemum', 'Chrysanthemum', 'Daisy', 'A mound of leaves under a head of many narrow rays.', {
    seed: 73,
    habit: { form: 'stem', stems: 1, height: 0.48, radius: 0.005, lean: 0.04, color: '#5f8044' },
    leaf: { shape: 'ovate', length: 0.08, width: 0.05, petiole: 0.02, lobes: 4, margin: 'serrate', serration: 0.5, count: 8, arrangement: 'alternate', angle: 48, droop: 0.2 },
    flower: { enabled: true, inflorescence: 'capitulum', peduncle: 0.03, rays: 26, disk: 0.02, petalLength: 0.035, petalWidth: 0.006, petalShape: 'strap', color: '#f3e4ef', colorTip: '#fffafc', center: '#e7d27a', sepals: 0.5, stamens: 0 },
    color: { base: '#2c6236', tip: '#9ccc6e' },
  }),
  P('basil', 'Basil', 'Herb', 'Opposite ovate leaves and a small terminal spike.', {
    seed: 79,
    habit: { form: 'stem', stems: 1, height: 0.38, radius: 0.004, lean: 0.04, color: '#5a8a40' },
    leaf: { shape: 'ovate', length: 0.07, width: 0.04, petiole: 0.015, margin: 'entire', count: 8, arrangement: 'opposite', start: 0.12, angle: 55, droop: 0.2, arch: 0.12, curl: 0.18 },
    flower: { enabled: true, inflorescence: 'spike', count: 8, peduncle: 0.08, openness: 0.7, symmetry: 'two-lip', petalLength: 0.008, petalWidth: 0.004, color: '#f4f7f2', colorTip: '#e7eee4', center: '#dfe8d4', sepals: 0.6, stamens: 0.2 },
    color: { base: '#1f6a32', tip: '#8fd060', variation: 0.08, roughness: 0.45 },
  }),
  P('mint', 'Mint', 'Herb', 'A square stem and opposite serrated leaves.', {
    seed: 83,
    habit: { form: 'stem', stems: 2, height: 0.36, radius: 0.0035, sides: 4, lean: 0.1, color: '#6a9458' },
    leaf: { shape: 'ovate', length: 0.055, width: 0.032, petiole: 0.012, margin: 'serrate', serration: 0.7, count: 8, arrangement: 'opposite', start: 0.08, angle: 62, droop: 0.25, curl: 0.2 },
    flower: { enabled: true, inflorescence: 'spike', count: 6, peduncle: 0.04, symmetry: 'two-lip', petalLength: 0.006, petalWidth: 0.003, color: '#e7d0f0', colorTip: '#f7eefb', center: '#d7b6e4', sepals: 0.4, stamens: 0 },
    color: { base: '#1e6840', tip: '#7ec85a', variation: 0.1 },
  }),
  P('rosemary', 'Rosemary', 'Herb', 'Woody twigs with narrow rolled leaves and tiny flowers.', {
    seed: 89,
    habit: { form: 'branched', stems: 1, height: 0.48, radius: 0.004, lean: 0.06, branchDepth: 1, branchCount: 4, branchAngle: 34, branchStart: 0.28, color: '#8a7a58' },
    leaf: { shape: 'linear', length: 0.028, width: 0.004, petiole: 0, count: 10, arrangement: 'opposite', start: 0.08, angle: 48, curl: 0.7, droop: 0.05, arch: 0.05 },
    flower: { enabled: true, inflorescence: 'spike', count: 6, peduncle: 0.04, symmetry: 'two-lip', petalLength: 0.008, petalWidth: 0.004, color: '#9eb8e4', colorTip: '#e4eef8', center: '#d5e2f4', sepals: 0.3, stamens: 0 },
    color: { base: '#4a6848', tip: '#d5ddc4', variation: 0.06, roughness: 0.78 },
    wind: { strength: 0.2, stiffness: 0.8 },
  }),
  P('clover', 'Clover', 'Herb', 'Trifoliate leaves and a tight head of tiny pea flowers.', {
    seed: 97,
    habit: { form: 'rosette', stems: 2, height: 0.14, radius: 0.0016, lean: 0.15, color: '#6a9450' },
    leaf: { shape: 'obovate', length: 0.025, width: 0.016, petiole: 0.06, compound: 'trifoliate', leaflets: 3, count: 5, arrangement: 'basal', angle: 35, droop: 0.1 },
    flower: { enabled: true, inflorescence: 'umbel', count: 10, peduncle: 0.02, symmetry: 'pea', petalLength: 0.006, petalWidth: 0.003, color: '#f2f0ea', colorTip: '#fffdf8', center: '#e7e2d4', sepals: 0.25, stamens: 0 },
    color: { base: '#2a6a38', tip: '#8ed066' },
  }),
  P('rose', 'Rose', 'Shrub', 'Thorny branches, pinnate leaves, and a many-petaled flower.', {
    seed: 101,
    habit: { form: 'branched', stems: 1, height: 0.72, radius: 0.006, lean: 0.06, branchDepth: 1, branchCount: 3, branchAngle: 42, branchStart: 0.38, thorns: 0.7, color: '#6a7a3e' },
    leaf: { shape: 'ovate', length: 0.045, width: 0.026, petiole: 0.04, margin: 'serrate', serration: 0.55, compound: 'pinnate', leaflets: 5, count: 4, arrangement: 'alternate', start: 0.15, angle: 48, droop: 0.2, curl: 0.08 },
    flower: { enabled: true, inflorescence: 'solitary', peduncle: 0.04, openness: 1, symmetry: 'radial', petals: 14, petalShape: 'obovate', petalLength: 0.04, petalWidth: 0.032, cup: 0.35, color: '#d43a52', colorTip: '#f6c3cc', center: '#f2e2a4', sepals: 0.65, stamens: 0.5 },
    color: { base: '#245c30', tip: '#7fba58', midrib: 0.12 },
    wind: { strength: 0.26, stiffness: 0.58 },
  }),
  P('tomato', 'Tomato', 'Shrub', 'Branched stems, pinnate leaves, and small yellow flowers.', {
    seed: 103,
    habit: { form: 'branched', stems: 1, height: 0.7, radius: 0.006, lean: 0.08, branchDepth: 1, branchCount: 3, branchAngle: 40, branchStart: 0.32, color: '#5e8a42' },
    leaf: { shape: 'lanceolate', length: 0.07, width: 0.03, petiole: 0.04, margin: 'serrate', serration: 0.35, compound: 'pinnate', leaflets: 5, count: 4, arrangement: 'alternate', start: 0.12, angle: 50, droop: 0.3 },
    flower: { enabled: true, inflorescence: 'umbel', count: 5, peduncle: 0.04, symmetry: 'radial', petals: 5, petalShape: 'strap', petalLength: 0.012, petalWidth: 0.005, cup: 0.2, color: '#f2e15a', colorTip: '#fff3a8', center: '#e6c43a', sepals: 0.7, stamens: 0.6 },
    color: { base: '#2a682e', tip: '#98d058' },
  }),
  P('fern', 'Fern', 'Foliage', 'A crown of pinnate fronds and no flower.', {
    seed: 107,
    habit: { form: 'rosette', stems: 1, height: 0.2, radius: 0.004, color: '#5a7a40' },
    leaf: { shape: 'lanceolate', length: 0.42, width: 0.018, petiole: 0.12, compound: 'pinnate', leaflets: 11, count: 7, arrangement: 'basal', angle: 40, arch: 0.35, droop: 0.45, curl: 0.05, segments: 5 },
    flower: { enabled: false, color: '#e85aa8', colorTip: '#ffd0e4', center: '#ff8ac4' },
    color: { base: '#1c5a30', tip: '#8bc85a', variation: 0.08, midrib: 0.1 },
    wind: { strength: 0.36, stiffness: 0.32 },
  }),
  P('canna', 'Canna', 'Foliage', 'Large paddles on a stout stem and a short spike.', {
    seed: 109,
    habit: { form: 'stem', stems: 1, height: 1.05, radius: 0.012, lean: 0.03, color: '#6a8a42' },
    leaf: { shape: 'elliptic', length: 0.38, width: 0.16, petiole: 0.06, count: 5, arrangement: 'alternate', start: 0.2, angle: 40, droop: 0.25, arch: 0.2, curl: 0.12, segments: 6 },
    flower: { enabled: true, inflorescence: 'spike', count: 5, peduncle: 0.12, openness: 0.85, symmetry: 'trumpet', petalShape: 'elliptic', petals: 3, petalLength: 0.05, petalWidth: 0.02, color: '#e24a3a', colorTip: '#f6c36a', center: '#f2d27a', sepals: 0.3, stamens: 0.2 },
    color: { base: '#1f642c', tip: '#b5dc72', midrib: 0.24 },
    wind: { strength: 0.28, stiffness: 0.58 },
  }),
  P('coleus', 'Coleus', 'Foliage', 'Opposite leaves with a broken color and no flower.', {
    seed: 113,
    habit: { form: 'stem', stems: 1, height: 0.36, radius: 0.004, lean: 0.05, color: '#7a4a58' },
    leaf: { shape: 'ovate', length: 0.09, width: 0.07, petiole: 0.03, margin: 'crenate', serration: 0.55, count: 8, arrangement: 'opposite', start: 0.12, angle: 58, droop: 0.22, curl: 0.12 },
    flower: { enabled: false, color: '#e85aa8', colorTip: '#ffd0e4', center: '#ff8ac4' },
    color: { base: '#8e1e3a', tip: '#3d8a42', variation: 0.08, midrib: 0.35, senescence: 0 },
  }),
];

function listSpecies() {
  return [...PRESETS].sort((a, b) => {
    const ga = GROUP_ORDER.indexOf(a.group);
    const gb = GROUP_ORDER.indexOf(b.group);
    if (ga !== gb) return ga - gb;
    return a.name.localeCompare(b.name);
  }).map(({ id, name, group, blurb }) => ({ id, name, group, blurb }));
}

function findPreset(query) {
  if (!query) return undefined;
  const q = String(query).trim().toLowerCase();
  return PRESETS.find((preset) => preset.id === q || preset.name.toLowerCase() === q);
}

Object.assign(GG, { GROUP_ORDER, PRESETS, listSpecies, findPreset });
})((globalThis.GG = globalThis.GG || {}));
