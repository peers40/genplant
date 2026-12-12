(function (GG) {
'use strict';

const THREE = globalThis.THREE;
const { OrbitControls } = THREE;
const { cloneSkinned } = THREE;

function groundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4d6a3c';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    const shade = Math.random() > 0.5 ? '#3c5830' : '#6d8a52';
    ctx.fillStyle = shade;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(24, 24);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function skyDome() {
  const geometry = new THREE.SphereGeometry(90, 28, 16);
  const position = geometry.attributes.position;
  const colors = [];
  const top = new THREE.Color('#8eb4cc');
  const horizon = new THREE.Color('#d5e2c4');
  for (let i = 0; i < position.count; i++) {
    const t = THREE.MathUtils.clamp(position.getY(i) / 90, 0, 1);
    colors.push(...horizon.clone().lerp(top, Math.pow(t, 0.65)).toArray());
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
}

function materialsOf(material) {
  if (!material) return [];
  return Array.isArray(material) ? material : [material];
}

function createViewport(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#b7cbb0', 22, 70);
  scene.add(skyDome());

  const camera = new THREE.PerspectiveCamera(38, 1, 0.02, 200);
  camera.position.set(0.8, 0.55, 1.25);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 0.25, 0);
  controls.maxPolarAngle = Math.PI * 0.49;

  const hemi = new THREE.HemisphereLight('#d7e7f6', '#3f5a34', 0.9);
  const sun = new THREE.DirectionalLight('#fff3d8', 2.5);
  sun.position.set(6, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.00015;
  scene.add(hemi, sun, sun.target);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(48, 72),
    new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshBasicMaterial({ color: '#1c2a18', transparent: true, opacity: 0.28, depthWrite: false }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.004;
  scene.add(disc);

  const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.03, 0), 0.4, 0xe7c56a, 0.08, 0.05);
  scene.add(arrow);

  const view = { wind: true, bones: false, field: true, fieldCount: 5, lod: 'auto' };
  let current = null;
  let lodObject = null;
  let helper = null;
  const mixers = [];
  const fieldMixers = [];
  const field = [];
  const clock = new THREE.Clock();

  function resize() {
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
  }

  function clearPreview() {
    for (const mixer of mixers) mixer.stopAllAction();
    mixers.length = 0;
    fieldMixers.length = 0;
    for (const clump of field) {
      scene.remove(clump);
      clump.traverse((obj) => {
        if (obj.skeleton) obj.skeleton.dispose();
      });
    }
    field.length = 0;
    if (helper) {
      scene.remove(helper);
      if (helper.geometry) helper.geometry.dispose();
      helper = null;
    }
    if (lodObject) {
      scene.remove(lodObject);
      if (current) {
        const seen = new Set();
        for (const level of current.levels) {
          level.object.traverse((obj) => {
            if (obj.geometry && !seen.has(obj.geometry)) {
              seen.add(obj.geometry);
              obj.geometry.dispose();
            }
            for (const material of materialsOf(obj.material)) {
              if (!seen.has(material)) {
                seen.add(material);
                material.dispose();
              }
            }
            if (obj.skeleton) obj.skeleton.dispose();
          });
        }
      }
      lodObject = null;
    }
    current = null;
  }

  function playClip(root, clip, offset) {
    if (!clip || !clip.tracks.length) return null;
    const mixer = new THREE.AnimationMixer(root);
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.play();
    if (offset) mixer.setTime(offset);
    mixer.timeScale = view.wind ? 1 : 0;
    mixers.push(mixer);
    return mixer;
  }

  function clearField() {
    for (const mixer of fieldMixers) {
      mixer.stopAllAction();
      const index = mixers.indexOf(mixer);
      if (index >= 0) mixers.splice(index, 1);
    }
    fieldMixers.length = 0;
    for (const clump of field) {
      scene.remove(clump);
      clump.traverse((obj) => {
        if (obj.skeleton) obj.skeleton.dispose();
      });
    }
    field.length = 0;
  }

  function rebuildField(plant) {
    clearField();
    if (!view.field || view.fieldCount < 1) return;
    const source = plant.levels[0];
    const radius = Math.max(0.28, plant.height * 0.95);
    const count = Math.min(view.fieldCount, source.bones > 90 ? 3 : view.fieldCount);
    for (let i = 0; i < count; i++) {
      const clone = cloneSkinned(source.object);
      const angle = (i / count) * Math.PI * 2 + 0.5;
      clone.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      clone.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
      });
      scene.add(clone);
      field.push(clone);
      const mixer = playClip(clone, source.clip, i * 0.41 + 0.2);
      if (mixer) fieldMixers.push(mixer);
    }
  }

  function applyLod() {
    if (!lodObject) return;
    if (view.lod === 'auto') {
      lodObject.autoUpdate = true;
      return;
    }
    lodObject.autoUpdate = false;
    const index = Number(view.lod);
    lodObject.levels.forEach((level, i) => {
      level.object.visible = i === index;
    });
  }

  function setPlant(plant, { frame = false } = {}) {
    clearPreview();
    current = plant;
    lodObject = new THREE.LOD();
    lodObject.name = 'GenPlantPreview';
    for (const level of plant.levels) lodObject.addLevel(level.object, level.distance);
    scene.add(lodObject);
    for (const level of plant.levels) playClip(level.object, level.clip, 0);
    helper = new THREE.SkeletonHelper(plant.levels[0].mesh);
    helper.visible = view.bones;
    scene.add(helper);
    rebuildField(plant);

    const span = Math.max(0.25, plant.height);
    disc.scale.setScalar(Math.max(0.12, span * 0.28));
    // Same yaw as rig.js: 0° toward +X, 90° toward +Z.
    const radians = THREE.MathUtils.degToRad(plant.options.wind.direction);
    const direction = new THREE.Vector3(Math.cos(radians), 0, Math.sin(radians));
    arrow.setDirection(direction);
    arrow.setLength(Math.max(0.18, span * 0.45), Math.max(0.05, span * 0.08), Math.max(0.03, span * 0.05));
    arrow.position.set(-direction.x * span * 0.15, 0.02, -direction.z * span * 0.15);

    const shadow = Math.max(1.2, span * 1.6);
    sun.shadow.camera.left = -shadow;
    sun.shadow.camera.right = shadow;
    sun.shadow.camera.top = shadow;
    sun.shadow.camera.bottom = -shadow;
    sun.shadow.camera.updateProjectionMatrix();
    sun.position.set(span * 1.4, span * 2.4, span * 1.1);
    applyLod();
    if (frame) framePlant();
  }

  function framePlant() {
    if (!current) return;
    const span = Math.max(0.25, current.height);
    const radius = view.field ? Math.max(span, span * 0.95) : span;
    const distance = Math.max(span * 1.35, radius * 1.15);
    controls.target.set(0, span * 0.38, 0);
    camera.position.set(distance * 0.72, span * 0.55 + distance * 0.28, distance);
    camera.near = Math.max(0.01, distance / 500);
    camera.far = 200;
    camera.updateProjectionMatrix();
    controls.update();
  }

  function setView(patch) {
    const fieldChanged = patch.field !== undefined || patch.fieldCount !== undefined;
    Object.assign(view, patch);
    for (const mixer of mixers) mixer.timeScale = view.wind ? 1 : 0;
    if (helper) helper.visible = view.bones;
    applyLod();
    if (fieldChanged && current) rebuildField(current);
    for (const clump of field) clump.visible = view.field;
  }

  function snapshot() {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  function tick() {
    const delta = Math.min(0.05, clock.getDelta());
    for (const mixer of mixers) mixer.update(delta);
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(tick);

  return { setPlant, framePlant, setView, snapshot, resize, view };
}

Object.assign(GG, { createViewport });
})((globalThis.GG = globalThis.GG || {}));
