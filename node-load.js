// Loads the generator scripts into Node, for cli.js and the tests. The page
// loads the same files with <script> tags (see index.html).
'use strict';

// Node has Blob but not FileReader. GLTFExporter reads its GLB blob with FileReader.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    constructor() {
      this.result = null;
      this.onloadend = null;
    }

    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = buffer;
        if (this.onloadend) this.onloadend();
      });
    }
  };
}

require('./vendor/three.js');
for (const name of ['version', 'rng', 'schema', 'presets', 'options', 'geometry', 'rig', 'generate', 'glb', 'selftest', 'files']) {
  require(`./js/${name}.js`);
}

module.exports = { GG: globalThis.GG, THREE: globalThis.THREE };
