# GenPlant

Procedural plants in the browser. Pick a species, tune the habit, leaves, and flowers, and export a skinned GLB that sways in the wind.

Units are meters. Up is +Y. Wind at 0° blows toward +X, and 90° blows toward +Z. A bilateral flower at facing 0° looks toward +Z.

Open `index.html` in a browser. There is no server, install or build step.

## Export

**Download GLB with LOD** writes one binary glTF:

- `LOD0` is the scene mesh. It is skinned to bone chains on the stem, leaves, and flowers.
- `LOD1` and `LOD2` are in the file and referenced with `MSFT_lod`. Loaders that do not know that extension still import the full-detail rig.
- The `Wind` clip loops. `Wind_LOD1` and `Wind_LOD2` drive the other levels.
- Bone extras (`genplant.flex`, `phase`, `whip`, `along`, `role`, `chain`) describe how the clip was built, so another tool can drive the same rig itself.
- Two textureless double-sided materials: `Foliage` and `Petal`.

**LOD0 only** skips the extra levels. **PNG** is a screenshot. **Save JSON** / **Load JSON** keep the parameter set.

Space pauses the wind. F frames the plant. B shows the bones.

## Command line

For scripts and batch work. Needs Node.js, no packages:

```bash
node cli.js --list
node cli.js --preset tulip --seed 3 --out tulip.glb
node cli.js --preset sunflower --no-lod --out sunflower.glb
node cli.js --options plant.json --out plant.glb
```

`--options` takes a JSON file saved from the page, or a request such as
`{"preset":"tulip","seed":3,"options":{"habit":{"height":0.5}}}`.

## Files

- `js/` holds plain scripts that share one global object, `GG`. `index.html`
  loads them in order; `node-load.js` does the same for Node. A new script has
  to be added to both (only to `index.html` if it needs the browser).
- `vendor/three.js` is three.js 0.170.0 with GLTFExporter, GLTFLoader,
  OrbitControls and `SkeletonUtils.clone`, packed into one plain script that
  defines the global `THREE`.

`node --test test/generate.test.js` checks every species, the wind rig, flower
color, and a GLB round-trip.
