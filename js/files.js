(function (GG) {
'use strict';

/** File name, without extension, for an export of these options. */
function fileSlug(options) {
  const name = String(options.name || options.id || 'plant')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${name || 'plant'}-s${options.seed}`;
}

/** Accepts a `{ preset, seed, options, lod }` request or a saved JSON parameter set. */
function normalizeRequest(body) {
  if (!body || typeof body !== 'object') return {};
  if (body.habit || body.leaf || body.flower || body.wind) {
    return { preset: body.id && body.id !== 'custom' ? body.id : undefined, seed: body.seed, options: body, lod: body.lod };
  }
  return body;
}

Object.assign(GG, { fileSlug, normalizeRequest });
})((globalThis.GG = globalThis.GG || {}));
