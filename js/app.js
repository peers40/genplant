(function (GG) {
'use strict';

const { createViewport } = GG;
const { createPanel } = GG;
const { generatePlant } = GG;
const { generatePlantGlb } = GG;
const { fileSlug } = GG;
const { selfTestWind } = GG;
const { resolveOptions } = GG;

const viewport = createViewport(document.getElementById('viewport'));
const label = document.getElementById('species-label');
const stats = document.getElementById('stats');
const banner = document.getElementById('banner');
const lodSwitch = document.getElementById('lod-switch');

const panel = createPanel(document.getElementById('panel'), {
  onChange: (options, meta) => rebuild(options, meta),
  onExport: (event) => handleExport(event),
});

for (const [id, text] of [['auto', 'Auto'], ['0', 'LOD0'], ['1', 'LOD1'], ['2', 'LOD2']]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.dataset.lod = id;
  button.setAttribute('aria-pressed', id === 'auto' ? 'true' : 'false');
  button.addEventListener('click', () => {
    viewport.setView({ lod: id });
    for (const other of lodSwitch.children) other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
  });
  lodSwitch.appendChild(button);
}

function showError(error) {
  banner.hidden = false;
  banner.textContent = error?.message || String(error);
}

function downloadBlob(blob, filename) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function rebuild(options, { frame = false } = {}) {
  try {
    const plant = generatePlant(options);
    viewport.setPlant(plant, { frame });
    label.textContent = `${plant.options.name} · ${plant.height.toFixed(2)} m`;
    stats.replaceChildren();
    const height = document.createElement('strong');
    height.textContent = `${plant.height.toFixed(2)} m`;
    stats.appendChild(height);
    for (const level of plant.stats.levels) {
      stats.appendChild(document.createElement('br'));
      stats.appendChild(document.createTextNode(`${level.name} ${level.triangles.toLocaleString()} tris · ${level.bones} bones`));
    }
    panel.setNotes(plant.notes);
    banner.hidden = true;
    document.body.dataset.ready = '1';
    document.body.dataset.species = plant.options.id;
    document.body.dataset.height = plant.height.toFixed(3);
    const url = new URL(location.href);
    url.searchParams.set('species', plant.options.id);
    url.searchParams.set('seed', String(plant.options.seed));
    history.replaceState(null, '', url);
    for (const button of lodSwitch.children) {
      const id = button.dataset.lod;
      button.disabled = id !== 'auto' && id !== '0' && plant.levels.length < Number(id) + 1;
    }
  } catch (error) {
    console.error(error);
    showError(error);
  }
}

async function handleExport(event) {
  if (event.type === 'view') {
    const patch = {};
    if ('wind' in event) patch.wind = event.wind;
    if ('bones' in event) patch.bones = event.bones;
    if ('field' in event) patch.field = event.field;
    viewport.setView(patch);
    return;
  }
  const options = panel.getOptions();
  try {
    if (event.type === 'png') {
      const data = viewport.snapshot();
      const blob = await (await fetch(data)).blob();
      downloadBlob(blob, `${fileSlug(options)}.png`);
      return;
    }
    if (event.type === 'json') {
      const blob = new Blob([JSON.stringify(options, null, 2)], { type: 'application/json' });
      downloadBlob(blob, `${fileSlug(options)}.json`);
      return;
    }
    if (event.type === 'glb' || event.type === 'glb-lod0') {
      const source = event.type === 'glb-lod0'
        ? resolveOptions({ options, lod: false, seed: options.seed })
        : options;
      const { glb } = await generatePlantGlb(source);
      downloadBlob(new Blob([glb], { type: 'model/gltf-binary' }), `${fileSlug(options)}.glb`);
    }
  } catch (error) {
    console.error(error);
    showError(error);
  }
}

window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
  if (event.code === 'Space') {
    event.preventDefault();
    const button = document.querySelector('[data-act="wind"]');
    button.click();
  } else if (event.key === 'f' || event.key === 'F') {
    viewport.framePlant();
  } else if (event.key === 'b' || event.key === 'B') {
    document.querySelector('[data-act="bones"]').click();
  }
});

rebuild(panel.getOptions(), { frame: true });

try {
  const wind = selfTestWind();
  document.body.dataset.wind = wind.ok ? 'ok' : 'fail';
  stats.appendChild(document.createElement('br'));
  stats.appendChild(document.createTextNode(wind.message));
  if (!wind.ok) showError(new Error(wind.message));
} catch (error) {
  document.body.dataset.wind = 'fail';
  showError(error);
}
})((globalThis.GG = globalThis.GG || {}));
