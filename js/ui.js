(function (GG) {
'use strict';

const { SECTIONS } = GG;
const { getPath, setPath, resolveOptions, jitterOptions } = GG;
const { listSpecies, PRESETS } = GG;
const { fileSlug } = GG;

function colorsOf(id) {
  const preset = PRESETS.find((item) => item.id === id);
  const leaf = preset?.options.color || {};
  const flower = preset?.options.flower;
  if (flower && flower.enabled !== false && flower.color) {
    return { top: flower.color, bottom: leaf.base || '#2f6a40' };
  }
  return { top: leaf.tip || '#8ec75c', bottom: leaf.base || '#1c4c2a' };
}

function createPanel(root, { onChange, onExport }) {
  let options = resolveOptions({ preset: 'tulip' });
  let silent = false;
  let timer = 0;
  const inputs = new Map();
  const species = listSpecies();

  root.innerHTML = `
    <div class="panel-head">
      <input class="search" type="search" placeholder="Search species" aria-label="Search species" />
      <div class="species-list" role="listbox"></div>
      <p class="blurb"></p>
      <div class="seed-row">
        <input type="number" aria-label="Random seed" />
        <button type="button" class="ghost" data-act="seed">New seed</button>
        <button type="button" class="ghost" data-act="vary">Vary</button>
      </div>
      <div class="row" style="margin-top:8px">
        <button type="button" class="ghost" data-act="wind" aria-pressed="true">Wind</button>
        <button type="button" class="ghost" data-act="bones" aria-pressed="false">Bones</button>
        <button type="button" class="ghost" data-act="field" aria-pressed="true">Patch</button>
        <button type="button" class="ghost" data-act="random">Random</button>
      </div>
    </div>
    <div class="panel-scroll"></div>
    <div class="panel-foot">
      <p class="notes"></p>
      <div class="export">
        <button type="button" class="primary" data-export="glb">Download GLB with LOD</button>
        <button type="button" data-export="glb-lod0">LOD0 only</button>
        <button type="button" data-export="png">PNG</button>
        <button type="button" data-export="json">Save JSON</button>
        <button type="button" data-export="load">Load JSON</button>
      </div>
      <p class="foot-note">Meters, +Y up. Wind at 0° blows toward +X. The GLB contains a skinned plant, a looping Wind clip, and LOD1/LOD2 via MSFT_lod.</p>
      <input type="file" accept="application/json,.json" hidden />
    </div>
  `;

  const list = root.querySelector('.species-list');
  const blurb = root.querySelector('.blurb');
  const search = root.querySelector('.search');
  const seedInput = root.querySelector('.seed-row input');
  const scroll = root.querySelector('.panel-scroll');
  const notes = root.querySelector('.notes');
  const file = root.querySelector('input[type="file"]');

  for (const item of species) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.id = item.id;
    button.dataset.name = `${item.name} ${item.group}`.toLowerCase();
    const colors = colorsOf(item.id);
    button.innerHTML = `<i class="swatch"></i><span></span><small></small>`;
    button.querySelector('.swatch').style.background = `linear-gradient(${colors.top}, ${colors.bottom})`;
    button.querySelector('span').textContent = item.name;
    button.querySelector('small').textContent = item.group;
    button.addEventListener('click', () => loadPreset(item.id, true));
    list.appendChild(button);
  }

  for (const section of SECTIONS) {
    const details = document.createElement('details');
    details.dataset.section = section.id;
    const summary = document.createElement('summary');
    summary.textContent = section.title;
    details.appendChild(summary);
    const fields = document.createElement('div');
    fields.className = 'fields';
    for (const field of section.fields) {
      fields.append(buildField(field));
    }
    details.appendChild(fields);
    scroll.appendChild(details);
  }

  root.querySelector('[data-section="habit"]').open = true;
  root.querySelector('[data-section="leaf"]').open = true;
  root.querySelector('[data-section="flower"]').open = true;
  root.querySelector('[data-section="color"]').open = true;

  function buildField(field) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    if (field.type === 'bool') {
      const label = document.createElement('label');
      label.className = 'check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.addEventListener('change', () => {
        setPath(options, field.path, input.checked);
        refreshDim();
        schedule(false);
      });
      label.append(input, document.createTextNode(field.label));
      wrap.appendChild(label);
      inputs.set(field.path, input);
      return wrap;
    }
    const label = document.createElement('label');
    label.textContent = field.label;
    wrap.appendChild(label);
    if (field.type === 'color') {
      const input = document.createElement('input');
      input.type = 'color';
      input.addEventListener('input', () => {
        setPath(options, field.path, input.value);
        schedule(false);
      });
      wrap.appendChild(input);
      inputs.set(field.path, input);
    } else if (field.type === 'enum') {
      const select = document.createElement('select');
      for (const value of field.values) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        select.appendChild(option);
      }
      select.addEventListener('change', () => {
        setPath(options, field.path, select.value);
        schedule(false);
      });
      wrap.appendChild(select);
      inputs.set(field.path, select);
    } else {
      const number = document.createElement('input');
      number.className = 'num';
      number.type = 'number';
      number.min = String(field.min);
      number.max = String(field.max);
      number.step = String(field.step);
      const range = document.createElement('input');
      range.type = 'range';
      range.min = String(field.min);
      range.max = String(field.max);
      range.step = String(field.step);
      const write = (value) => {
        const numeric = field.type === 'int' ? Math.round(Number(value)) : Number(value);
        setPath(options, field.path, numeric);
        number.value = String(getPath(options, field.path));
        range.value = number.value;
        schedule(false);
      };
      range.addEventListener('input', () => write(range.value));
      number.addEventListener('change', () => write(number.value));
      wrap.append(number, range);
      inputs.set(field.path, { number, range, field });
    }
    if (field.hint) {
      const hint = document.createElement('div');
      hint.className = 'hint';
      hint.textContent = field.hint;
      wrap.appendChild(hint);
    }
    return wrap;
  }

  function writeControls() {
    silent = true;
    seedInput.value = String(options.seed);
    for (const section of SECTIONS) {
      for (const field of section.fields) {
        const value = getPath(options, field.path);
        const input = inputs.get(field.path);
        if (field.type === 'bool') input.checked = Boolean(value);
        else if (field.type === 'color' || field.type === 'enum') input.value = value;
        else {
          input.number.value = String(value);
          input.range.value = String(value);
        }
      }
    }
    for (const button of list.querySelectorAll('button')) {
      button.setAttribute('aria-current', button.dataset.id === options.id ? 'true' : 'false');
    }
    blurb.textContent = options.blurb || 'Custom parameters.';
    refreshDim();
    silent = false;
  }

  function refreshDim() {
    const flower = root.querySelector('[data-section="flower"]');
    if (flower) flower.dataset.dim = options.flower?.enabled ? 'false' : 'true';
  }

  function schedule(frame) {
    if (silent) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => onChange(options, { frame }), 40);
  }

  function loadPreset(id, frame) {
    options = resolveOptions({ preset: id });
    writeControls();
    onChange(options, { frame });
  }

  seedInput.addEventListener('change', () => {
    options.seed = Number(seedInput.value) || 1;
    onChange(options, { frame: false });
  });

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const act = button.dataset.act;
    if (act === 'seed') {
      options.seed = (Math.random() * 0x7fffffff) | 0;
      writeControls();
      onChange(options, { frame: false });
    } else if (act === 'vary') {
      options = jitterOptions(options);
      writeControls();
      onChange(options, { frame: false });
    } else if (act === 'random') {
      const pick = species[(Math.random() * species.length) | 0];
      loadPreset(pick.id, true);
    } else if (act === 'wind' || act === 'bones' || act === 'field') {
      const pressed = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
      onExport({ type: 'view', [act]: pressed });
    }
    const exp = button.dataset.export;
    if (exp === 'load') file.click();
    else if (exp) onExport({ type: exp, options });
  });

  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    for (const button of list.querySelectorAll('button')) {
      button.hidden = query !== '' && !button.dataset.name.includes(query);
    }
  });

  file.addEventListener('change', async () => {
    const picked = file.files?.[0];
    file.value = '';
    if (!picked) return;
    const data = JSON.parse(await picked.text());
    options = resolveOptions({
      preset: data.id,
      seed: data.seed,
      options: data,
    });
    writeControls();
    onChange(options, { frame: true });
  });

  function setNotes(listNotes) {
    notes.textContent = listNotes?.length ? listNotes.join(' ') : '';
  }

  function applyQuery() {
    try {
      const params = new URLSearchParams(location.search);
      const speciesId = params.get('species') || params.get('preset');
      const seed = params.get('seed');
      if (speciesId) options = resolveOptions({ preset: speciesId, seed: seed ?? undefined });
      else if (seed) options.seed = Number(seed);
    } catch (error) {
      console.error(error);
    }
    writeControls();
  }

  applyQuery();
  return { getOptions: () => options, setNotes, loadPreset };
}

Object.assign(GG, { createPanel });
})((globalThis.GG = globalThis.GG || {}));
