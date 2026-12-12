// Command-line export: the same generator as the page, without a browser.
'use strict';

const fs = require('node:fs');
const { GG } = require('./node-load.js');
const { fileSlug, generatePlantGlb, listSpecies, normalizeRequest, resolveOptions } = GG;

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function has(name) {
  return process.argv.includes(name);
}

async function main() {
  if (has('--help') || has('-h')) {
    console.log(`Usage:
  node cli.js --list
  node cli.js --preset tulip --seed 3 --out tulip.glb
  node cli.js --preset sunflower --no-lod --out sunflower.glb
  node cli.js --options plant.json --out plant.glb

--options takes a JSON file saved from the page, or a request such as
{"preset":"tulip","seed":3,"lod":false,"options":{"habit":{"height":0.5}}}.
"-" reads it from standard input, and --out - writes the GLB to standard output.`);
    return;
  }

  if (has('--list')) {
    for (const species of listSpecies()) {
      console.log(`${species.id.padEnd(22)} ${species.group.padEnd(12)} ${species.name}`);
    }
    return;
  }

  const request = {};
  const source = arg('--options');
  if (source) {
    const text = fs.readFileSync(source === '-' ? 0 : source, 'utf8');
    Object.assign(request, normalizeRequest(JSON.parse(text)));
  }
  if (arg('--preset')) request.preset = arg('--preset');
  if (arg('--seed')) request.seed = Number(arg('--seed'));
  if (has('--no-lod')) request.lod = false;

  const { glb, stats } = await generatePlantGlb(resolveOptions(request));
  const out = arg('--out') || `${fileSlug(stats)}.glb`;
  if (out === '-') {
    process.stdout.write(Buffer.from(glb));
    return;
  }
  fs.writeFileSync(out, Buffer.from(glb));
  const level = stats.levels.map((entry) => `${entry.name} ${entry.triangles} tris / ${entry.bones} bones`).join(', ');
  console.log(out);
  console.log(`${stats.name}  seed ${stats.seed}  height ${stats.height.toFixed(2)} m`);
  console.log(level);
  if (stats.notes.length) console.log(stats.notes.join(' '));
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
