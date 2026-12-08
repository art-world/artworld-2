// The player in the bridge. Four keys, four tunes. Press a key and its tune
// plays; a bar comes up with play and pause, a way to skip through, and
// where to buy it. Drag to go round it through the scan, pinch or scroll
// to go closer or further. It stays in the middle of the shot.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { config } from './config.js';
import { createDevice } from './device.js';
import { createGrade } from './grade.js';
import { DropInViewer, LogLevel, SceneRevealMode } from 'gaussian-splats-3d';

const canvas = document.getElementById('view');
const hint = document.getElementById('hint');
const toggleEl = document.getElementById('toggle');
const titleEl = document.getElementById('title');
const seekEl = document.getElementById('seek');
const timeEl = document.getElementById('time');
document.getElementById('buy').href = config.buy;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
// The AW-2's materials tone map and encode in their own shaders (see
// device.js), so the renderer adds nothing on top.
renderer.toneMapping = THREE.NoToneMapping;
// Two passes into one target: cleared by hand once a frame.
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(config.view.fov, 1, 0.01, 500);

// Everything is drawn into the grade's target and comes out grey.
const grade = createGrade(renderer, config.grade);

// The AW-2, held still at its own angle in the mouth of the bridge.
const pivot = new THREE.Group();
pivot.position.set(...config.at);
pivot.rotation.set(config.start.pitch, config.start.yaw, config.start.roll);
// Drawn in a pass of its own, over the bridge. The scan's soft splats
// blend over anything in the same pass, and nothing should ever come
// between the visitor and the thing in their hands.
const front = new THREE.Scene();
front.add(pivot);

// The scan behind it. Loaded alongside the AW-2 and shown when it lands;
// the player works without it.
const scan = new DropInViewer({
  sharedMemoryForWorkers: false,
  sphericalHarmonicsDegree: 0,
  dynamicScene: false,
  freeIntermediateSplatData: true,
  sceneRevealMode: SceneRevealMode.Instant,
  logLevel: LogLevel.None,
});
Promise.resolve(scan.addSplatScene(config.scan.model, {
  showLoadingUI: false,
  progressiveLoad: false,
  splatAlphaRemovalThreshold: config.scan.alphaCut,
})).then(() => scene.add(scan)).catch((err) => console.warn('scan not available', err));

let device = null;
let keyCount = 0;
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
loader.loadAsync(config.device.model).then((gltf) => {
  device = createDevice(gltf, config.device, renderer);
  pivot.add(device.group);
  keyCount = Math.min(4, config.tracks.length);
  document.body.classList.remove('loading');
  hint.textContent = 'press a key';
}).catch((err) => {
  console.error(err);
  hint.textContent = 'the player did not load. reload the page to try again';
});

// --------------------------------------------------------------- playback
const audio = new Audio();
audio.preload = 'auto';
let current = -1;

function fmt(s){
  if (!isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return m + ':' + String(Math.floor(s % 60)).padStart(2, '0');
}

function select(i){
  if (i < 0 || i >= keyCount) return;
  if (device) device.press(i + 1);
  if (i === current){
    audio.currentTime = 0;
    audio.play().catch(() => {});
    return;
  }
  current = i;
  audio.src = config.tracks[i].src;
  audio.play().catch(() => {});
  titleEl.textContent = config.tracks[i].title;
  document.body.classList.add('playing-started');
  hint.style.opacity = '0';
}

function toggle(){
  if (current < 0) return;
  if (audio.paused) audio.play().catch(() => {});
  else audio.pause();
}

audio.addEventListener('play', () => { toggleEl.textContent = 'pause'; });
audio.addEventListener('pause', () => { toggleEl.textContent = 'play'; });
audio.addEventListener('ended', () => select((current + 1) % keyCount));

toggleEl.addEventListener('click', toggle);

let seeking = false;
seekEl.addEventListener('input', () => {
  seeking = true;
  if (audio.duration) timeEl.textContent = fmt(seekEl.value / 1000 * audio.duration);
});
seekEl.addEventListener('change', () => {
  if (audio.duration) audio.currentTime = seekEl.value / 1000 * audio.duration;
  seeking = false;
});

window.addEventListener('keydown', (e) => {
  if (e.target === seekEl) return;
  const n = Number(e.key);
  if (n >= 1 && n <= keyCount) select(n - 1);
  else if (e.code === 'Space'){ e.preventDefault(); toggle(); }
});

// ---------------------------------------------------------------- handling
// The camera goes round the AW-2 through the scan, always looking at it,
// so it stays in the middle of the shot however far out you go.
const v = config.view;
const target = new THREE.Vector3(...config.at);
const from = new THREE.Vector3(...v.from).normalize();
let yaw = Math.atan2(from.x, from.z);
let pitch = Math.asin(from.y);
let zoom = 1;                            // as a share of the fitted distance
const spin = { yaw: 0, pitch: 0 };       // radians a frame, left over from a flick

// Every pointer on the canvas, by id, so two fingers can pinch.
const pointers = new Map();
let lastTouch = -99;
let lastMove = 0;
let tap = null;

function orbit(dYaw, dPitch){
  yaw += dYaw;
  pitch = THREE.MathUtils.clamp(pitch + dPitch, v.pitchMin, v.pitchMax);
}

function pair(){
  const [a, b] = [...pointers.values()];
  return {
    dist: Math.hypot(b.x - a.x, b.y - a.y),
  };
}
let last2 = null;

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  spin.yaw = spin.pitch = 0;
  lastTouch = performance.now() / 1000;
  tap = pointers.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
  if (pointers.size === 2) last2 = pair();
});

canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p){
    if (e.pointerType === 'mouse') canvas.style.cursor = keyAt(e.clientX, e.clientY) ? 'pointer' : '';
    return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  lastMove = performance.now();
  lastTouch = performance.now() / 1000;

  if (pointers.size === 2){
    const now = pair();
    zoom = THREE.MathUtils.clamp(zoom * last2.dist / Math.max(1, now.dist), v.zoomMin, v.zoomMax);
    last2 = now;
    return;
  }
  spin.yaw = -dx * v.turn;
  spin.pitch = dy * v.turn;
  orbit(spin.yaw, spin.pitch);
});

function release(e){
  pointers.delete(e.pointerId);
  if (pointers.size < 2) last2 = null;
  // Held still before letting go: no flick.
  if (performance.now() - lastMove > 80) spin.yaw = spin.pitch = 0;
  if (!tap || e.type !== 'pointerup') return;
  const still = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8;
  const quick = performance.now() - tap.t < 400;
  tap = null;
  if (!still || !quick) return;
  spin.yaw = spin.pitch = 0;
  const n = keyAt(e.clientX, e.clientY);
  if (n) select(n - 1);
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.001), v.zoomMin, v.zoomMax);
}, { passive: false });

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function keyAt(x, y){
  if (!device) return 0;
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const n = device.hit(raycaster.ray);
  return n <= keyCount ? n : 0;
}

// ------------------------------------------------------------------ frame
let fitted = 2;
function resize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  grade.setSize(w, h);
  // Far enough back that the AW-2 fits the narrower side of the screen.
  const half = Math.tan(THREE.MathUtils.degToRad(v.fov / 2));
  fitted = v.fit / (2 * half * Math.min(1, camera.aspect));
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let distance = fitted;

function frame(){
  const time = clock.getElapsedTime();

  if (pointers.size === 0){
    // A flick keeps going for a moment, then settles.
    if (Math.abs(spin.yaw) + Math.abs(spin.pitch) > 1e-5){
      orbit(spin.yaw, spin.pitch);
      spin.yaw *= v.damping; spin.pitch *= v.damping;
    } else if (performance.now() / 1000 - lastTouch > v.idle){
      orbit(v.drift / 60, 0);
    }
  }

  distance += (fitted * zoom - distance) * 0.12;
  camera.position.set(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  ).multiplyScalar(distance).add(target);
  // Never under the ground.
  camera.position.y = Math.max(camera.position.y, v.floor);
  camera.lookAt(target);

  if (device) device.update(time, current >= 0 && !audio.paused);

  if (!seeking && audio.duration){
    seekEl.value = String(Math.round(audio.currentTime / audio.duration * 1000));
    timeEl.textContent = fmt(audio.currentTime);
  }

  renderer.setRenderTarget(grade.target);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.clearDepth();
  renderer.render(front, camera);
  grade.render(time, 0.2);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
