// The AW-2 in the field, as in the player. 1, top left, is a plain link to
// the first release, where it has always been. Nothing of it runs here.
//
// Here: drag to go round the AW-2, pinch or scroll to go closer or
// further. Its four keys pick its four tunes, and a bar comes up with play
// and pause, a way through the track, and where to buy it.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { config } from './config.js';
import { createDevice } from './device.js';
import { createDancers } from './dancers.js';
import { createBooth } from './booth.js';
import { createGrade } from './grade.js';
import { skyFragment, skyVertex } from './shaders.js';

const canvas = document.getElementById('view');
const hint = document.getElementById('hint');
const toggleEl = document.getElementById('toggle');
const titleEl = document.getElementById('title');
const seekEl = document.getElementById('seek');
const timeEl = document.getElementById('time');
document.getElementById('buy').href = config.device.buy;
const pickEl = document.getElementById('pick');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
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

// The AW-2 is drawn in a pass of its own, over the field, so nothing in it
// ever comes between the visitor and the thing in front of them.
const front = new THREE.Scene();

// The field, as in underbridge, held at a steady level: nothing here
// listens to the music, so it moves on its own.
const field = {
  uTime:   { value: 0 },
  uLevel:  { value: 0.2 },
  uBass:   { value: 0.2 },
  uTreble: { value: 0.15 },
  uHit:    { value: 0 },
  uGain:   { value: 0 },          // dark until a key is pressed
  uLook:   { value: new THREE.Vector3(0, 0, -1) },
  uReach:  { value: 0 },
  uFlow:   { value: config.field.flow },
  uDetail: { value: config.field.detail },
  uOrigin: { value: new THREE.Vector2() },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(200, 48, 32),
  new THREE.ShaderMaterial({
    vertexShader: skyVertex,
    fragmentShader: skyFragment(config.field.first),
    uniforms: field,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  })
);
sky.frustumCulled = false;
scene.add(sky);
function setField(name){
  sky.material.fragmentShader = skyFragment(name);
  sky.material.needsUpdate = true;
}

// ----------------------------------------------------------------- player
const AT = new THREE.Vector3(...config.at);

// What the visitor's drag goes round. The AW-2 sits inside it at rest.
const holder = new THREE.Group();
holder.position.copy(AT);
const s0 = config.device.start;
holder.rotation.set(s0.pitch, s0.yaw, s0.roll);
front.add(holder);
let device = null;

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

// Figures crossing far off in the field, once it has come up.
const dancers = createDancers(scene, loader, config.dancers);
// And now and then, never with them, the phone booth.
const booth = createBooth(scene, loader, config.booth);

loader.loadAsync(config.device.model).then((gltf) => {
  device = createDevice(gltf, config.device, renderer);
  holder.add(device.group);
  document.body.classList.remove('loading');
  hint.textContent = config.device.hint;
}).catch((err) => {
  console.error(err);
  hint.textContent = 'the player did not load. reload the page to try again';
});

// ----------------------------------------------------------------- choosing
// Where you are, and plain links to the other releases.
pickEl.innerHTML = config.releases.map((r) => r.link
  ? `<a href="${r.link}">${r.name}</a>`
  : `<span class="on">${r.name}</span>`).join('');

// --------------------------------------------------------------- playback
const audio = new Audio();
audio.preload = 'auto';
let current = -1;

function fmt(s){
  if (!isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return m + ':' + String(Math.floor(s % 60)).padStart(2, '0');
}

function tracks(){ return config.device.tracks; }
// The AW-2 has four keys, so only four of its tracks can be reached.
function count(){ return Math.min(4, tracks().length); }

// The field is dark until the first key, then comes up with the music.
let lit = 0;                    // 0 dark, 1 up
let lighting = false;

function select(i){
  if (i < 0 || i >= count()) return;
  lighting = true;
  if (i === current){
    audio.currentTime = 0;
    audio.play().catch(() => {});
    return;
  }
  current = i;
  if (tracks()[i].field) setField(tracks()[i].field);
  audio.src = tracks()[i].src;
  audio.play().catch(() => {});
  titleEl.textContent = tracks()[i].title;
  document.body.classList.add('playing-started');
  hint.style.opacity = '0';
}

function toggle(){
  if (current < 0) return;
  if (audio.paused) audio.play().catch(() => {});
  else audio.pause();
}

// An AW-2 key: it goes down, and its tune plays.
function key(n){
  device?.press(n);
  select(n - 1);
}

audio.addEventListener('play', () => { toggleEl.textContent = 'pause'; });
audio.addEventListener('pause', () => { toggleEl.textContent = 'play'; });
audio.addEventListener('ended', () => select((current + 1) % count()));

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
  if (n >= 1 && n <= count()) key(n);
  else if (e.code === 'Space'){ e.preventDefault(); toggle(); }
});

// ---------------------------------------------------------------- handling
// The camera goes round the AW-2, always looking at it, so it stays in the
// middle of the shot.
const v = config.view;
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

function pinch(){
  const [a, b] = [...pointers.values()];
  return Math.hypot(b.x - a.x, b.y - a.y);
}
let last2 = 0;

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  spin.yaw = spin.pitch = 0;
  lastTouch = performance.now() / 1000;
  tap = pointers.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
  if (pointers.size === 2) last2 = pinch();
});

canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p){
    if (e.pointerType === 'mouse') canvas.style.cursor = target(e.clientX, e.clientY) ? 'pointer' : '';
    return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  lastMove = performance.now();
  lastTouch = performance.now() / 1000;

  if (pointers.size === 2){
    const now = pinch();
    zoom = THREE.MathUtils.clamp(zoom * last2 / Math.max(1, now), v.zoomMin, v.zoomMax);
    last2 = now;
    return;
  }
  spin.yaw = -dx * v.turn;
  spin.pitch = dy * v.turn;
  orbit(spin.yaw, spin.pitch);
});

function release(e){
  pointers.delete(e.pointerId);
  // Held still before letting go: no flick.
  if (performance.now() - lastMove > 80) spin.yaw = spin.pitch = 0;
  if (!tap || e.type !== 'pointerup') return;
  const still = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8;
  const quick = performance.now() - tap.t < 400;
  tap = null;
  if (!still || !quick) return;
  spin.yaw = spin.pitch = 0;
  const n = target(e.clientX, e.clientY);
  if (n) key(n);
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.001), v.zoomMin, v.zoomMax);
}, { passive: false });

// Which key is under a point on the screen, or 0.
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function target(x, y){
  if (!device) return 0;
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const n = device.hit(raycaster.ray);
  return n <= count() ? n : 0;
}

// ------------------------------------------------------------------ frame
// The field is the expensive part and it runs on every pixel, so a laptop
// screen costs several times what a phone does. The scene is drawn at no
// more than quality.pixels, then lower if frames run long.
const q = config.quality;
const pace = {
  top: 1, low: 0.5, scale: 1,
  sum: 0, n: 0, wait: 2, good: 0, before: 0,
};

function scaled(){
  grade.setSize(window.innerWidth, window.innerHeight, pace.scale);
}

function measure(raw){
  if (pace.wait > 0){ pace.wait -= raw; return; }
  if (raw > 0.1) return;                   // a load or a hidden tab, not the pace
  pace.sum += raw; pace.n++;
  if (pace.sum < 1) return;
  const avg = pace.sum / pace.n;
  pace.sum = pace.n = 0;

  if (pace.before && avg > pace.before * 0.92){
    // Dropped and nothing changed: the screen is holding the pace, not the
    // field. Go no lower.
    pace.low = pace.scale;
  }
  pace.before = 0;

  if (avg > 1 / 40 && pace.scale > pace.low){
    pace.before = avg;
    pace.scale = Math.max(pace.low, pace.scale * 0.85);
    pace.good = 0;
    scaled();
  } else if (avg < 1 / 55 && pace.scale < pace.top && ++pace.good >= 3){
    pace.scale = Math.min(pace.top, pace.scale * 1.08);
    pace.good = 0;
    scaled();
  }
}

let fitted = 2;
function resize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const dpr = renderer.getPixelRatio();
  pace.top = Math.min(1, Math.sqrt(q.pixels / (w * h * dpr * dpr)));
  pace.low = pace.top * q.low;
  pace.scale = Math.min(pace.scale, pace.top);
  if (pace.scale < pace.low) pace.scale = pace.low;
  scaled();
  // Far enough back that the player fits the narrower side of the screen.
  const half = Math.tan(THREE.MathUtils.degToRad(v.fov / 2));
  fitted = v.fit / (2 * half * Math.min(1, camera.aspect));
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let distance = fitted;
let lastTime = 0;

function frame(){
  requestAnimationFrame(frame);
  const time = clock.getElapsedTime();
  const raw = time - lastTime;
  const dt = Math.min(0.1, raw);
  lastTime = time;
  measure(raw);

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
  ).multiplyScalar(distance).add(AT);
  camera.lookAt(AT);
  sky.position.copy(camera.position);
  field.uTime.value = time;
  if (lighting && lit < 1) lit = Math.min(1, lit + dt / config.field.fade);
  field.uGain.value = config.field.gain * lit * lit * (3 - 2 * lit);
  const up = lighting && lit >= 1;
  dancers.update(dt, up && !booth.busy() && !booth.due(), camera, AT);
  booth.update(dt, up, !dancers.busy(), camera, AT);

  if (device) device.update(time, current >= 0 && !audio.paused, current + 1);

  if (!seeking && audio.duration){
    seekEl.value = String(Math.round(audio.currentTime / audio.duration * 1000));
    timeEl.textContent = fmt(audio.currentTime);
  }

  renderer.setRenderTarget(grade.target);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.clearDepth();
  renderer.render(front, camera);
  grade.render(time, field.uLevel.value);
}
requestAnimationFrame(frame);
