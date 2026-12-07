// The world. Three things in it: a field that closes around the viewer,
// the scan of the underside of a bridge standing in the middle of it, and
// the AW-2 hovering in the bridge's mouth.
//
// The field is its own light, as in the inside world. The scan is a
// Gaussian splat: a cloud of soft, coloured, semi-transparent blobs that
// together look like the place they were captured from. It is drawn after
// the field, so the field shows through wherever the scan runs out.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DropInViewer, LogLevel, SceneRevealMode } from 'gaussian-splats-3d';
import { skyFragment, skyVertex } from './shaders.js';
import { createDevice } from './device.js';

export async function buildWorld(renderer, config, onProgress){
  // Two downloads, one bar: each counts for half.
  const parts = { scan: 0, device: 0 };
  const progress = (name, fraction) => {
    parts[name] = Math.max(parts[name], Math.min(1, fraction));
    if (onProgress) onProgress((parts.scan + parts.device) / 2);
  };
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);

  const shared = {
    uTime:   { value: 0 },
    uLevel:  { value: 0 },
    uBass:   { value: 0 },
    uTreble: { value: 0 },
    uHit:    { value: 0 },
    uGain:   { value: config.field.gain },
    uLook:   { value: new THREE.Vector3(0, 0, -1) },
    uReach:  { value: 0 },
    uFlow:   { value: 0 },
    uDetail: { value: 0.4 },
    uOrigin: { value: new THREE.Vector2() },
  };

  // --- the field that closes around the viewer -------------------------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(200, 48, 32),
    new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment(config.tracks[0].shader),
      uniforms: shared,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  );
  sky.frustumCulled = false;
  scene.add(sky);

  // --- the scan ---------------------------------------------------------
  // Drawn by GaussianSplats3D, vendored, in drop-in mode: it renders inside
  // this scene's own render call, into the grade's target like everything
  // else, rather than owning a canvas. Shared memory is off because it
  // needs headers GitHub Pages cannot send; the sort runs in a worker
  // either way. Colour beyond the base is left out, since the grade takes
  // every colour out regardless.
  const cfg = config.scan;
  const scan = new DropInViewer({
    sharedMemoryForWorkers: false,
    sphericalHarmonicsDegree: 0,
    dynamicScene: false,
    freeIntermediateSplatData: true,
    // All at once. Its own fade-in grows the scene out from the middle,
    // which behind the loading screen's fade reads as something broken.
    sceneRevealMode: SceneRevealMode.Instant,
    logLevel: LogLevel.None,
  });
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(cfg.rotation[0]),
    THREE.MathUtils.degToRad(cfg.rotation[1]),
    THREE.MathUtils.degToRad(cfg.rotation[2]),
    'XYZ'
  ));
  // The splat library hands back a promise of its own that has no
  // finally, so it is wrapped in a real one.
  const scanReady = Promise.resolve(scan.addSplatScene(cfg.model, {
    showLoadingUI: false,
    progressiveLoad: false,
    position: cfg.position,
    rotation: turn.toArray(),
    scale: [cfg.scale, cfg.scale, cfg.scale],
    splatAlphaRemovalThreshold: cfg.alphaCut,
    onProgress: (percent) => progress('scan', percent / 100),
  })).then(() => { scene.add(scan); }).catch((err) => {
    // The field and the player still work without it.
    console.warn(`scan not available (${cfg.model})`, err);
  }).finally(() => progress('scan', 1));

  // --- the AW-2 -----------------------------------------------------------
  // Meshopt compressed, like the kiosk. The decoder is vendored with Three.
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let device = null;
  const deviceReady = loader.loadAsync(config.device.model, (e) => {
    if (e.total) progress('device', e.loaded / e.total);
  }).then((gltf) => {
    device = createDevice(gltf, config.device, renderer);
    scene.add(device.group);
  }).catch((err) => {
    // Without it the world plays as it did before the AW-2 came in.
    console.warn(`AW-2 not available (${config.device.model})`, err);
  }).finally(() => progress('device', 1));

  await Promise.all([scanReady, deviceReady]);

  let current = { detail: 0.4 };
  function setScene(next){ current = Object.assign({}, current, next || {}); }

  function setShader(name){
    sky.material.fragmentShader = skyFragment(name);
    sky.material.needsUpdate = true;
  }

  // `playing` turns the AW-2's disc.
  function update(time, audio, pointer, look, playing = false){
    const k = config.field.react;
    shared.uTime.value = time;
    shared.uLevel.value = audio.level * k;
    shared.uBass.value = audio.bass * k;
    shared.uTreble.value = audio.treble * k;
    shared.uHit.value = audio.hit * k;
    if (look) shared.uLook.value.copy(look);
    const moved = pointer ? pointer.vel : 0;
    const v = config.view;
    shared.uReach.value = moved * v.reach;
    shared.uFlow.value = v.flow + audio.hit * v.flowHit + moved * v.flowReach;
    shared.uDetail.value = current.detail;
    if (device) device.update(time, playing);
  }

  // Where in the field this visitor's world sits. Set once, from their
  // connection, and never stored anywhere.
  function setOrigin(x, y){ shared.uOrigin.value.set(x, y); }

  return { scene, sky, scan, device, setShader, setScene, setOrigin, update, shared };
}
