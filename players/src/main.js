// Both releases on one page, never both at once. You arrive at the AW-2 in
// the field, as in the player; the Walkman from the first release hangs off
// in it further back. Pick 1, or tap it, and the AW-2 goes off into the
// dark before the Walkman comes over, and then you are in the first
// release exactly as it was: its own page, its own world (see one.js).
// Pick 2 and it comes back here, and the AW-2 comes back over.
//
// Here: drag to go round the AW-2, pinch or scroll to go closer or
// further. Its four keys pick its four tunes, and a bar comes up with play
// and pause, a way through the track, and where to buy it.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { config } from './config.js';
import { createDevice } from './device.js';
import { createWalkman } from './walkman.js';
import { createOne } from './one.js';
import { createDancers } from './dancers.js';
import { createGrade } from './grade.js';
import { skyFragment, skyVertex } from './shaders.js';

const canvas = document.getElementById('view');
const hint = document.getElementById('hint');
const toggleEl = document.getElementById('toggle');
const titleEl = document.getElementById('title');
const seekEl = document.getElementById('seek');
const timeEl = document.getElementById('time');
const buyEl = document.getElementById('buy');
const pickEl = document.getElementById('pick');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
// The players' materials tone map and encode in their own shaders (see
// device.js), so the renderer adds nothing on top.
renderer.toneMapping = THREE.NoToneMapping;
// Two passes into one target: cleared by hand once a frame.
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(config.view.fov, 1, 0.01, 500);

// Everything is drawn into the grade's target and comes out grey.
const grade = createGrade(renderer, config.grade);

// The players are drawn in a pass of their own, over the field, so nothing
// in it ever comes between the visitor and the thing in front of them.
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

// ---------------------------------------------------------------- players
const AT = new THREE.Vector3(...config.at);
const AWAY = new THREE.Vector3(...config.away.at);

// Each player sits in a holder, which is what moves between here and away.
const players = config.players.map((cfg, i) => {
  const holder = new THREE.Group();
  const s = cfg.start || { pitch: 0, yaw: 0, roll: 0 };
  const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(s.pitch, s.yaw, s.roll));
  front.add(holder);
  return { cfg, i, holder, rest, device: null, near: i === config.first ? 1 : 0 };
});

let here = config.first;        // the one in front of you, or arriving there
let swap = null;                // { from, to, t } while they change over

// The first release, as it was, in a layer of its own over this one.
const one = createOne(document.getElementById('one'));
let away = false;               // true while the first release is shown

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

// Figures crossing far off in the field, once it has come up.
const dancers = createDancers(scene, loader, config.dancers);
for (const p of players){
  loader.loadAsync(p.cfg.model).then((gltf) => {
    p.device = p.cfg.kind === 'walkman'
      ? createWalkman(gltf, p.cfg, renderer)
      : createDevice(gltf, p.cfg, renderer);
    p.holder.add(p.device.group);
    if (p.cfg.kind === 'aw2'){
      document.body.classList.remove('loading');
      hint.textContent = p.cfg.hint;
    }
  }).catch((err) => {
    console.error(err);
    if (p.cfg.kind === 'aw2') hint.textContent = 'the player did not load. reload the page to try again';
  });
}

// Out along a curve that rises, so it lifts away into the dark rather than
// sliding off along the ground.
const lift = new THREE.Vector3();
const tumble = new THREE.Quaternion();
const euler = new THREE.Euler();
function place(p, time){
  const a = config.away;
  // Where it waits, wandering a little, each on its own phase.
  const ph = p.i * 2.1;
  lift.set(
    AWAY.x + Math.sin(time * 0.13 + ph) * a.wander,
    AWAY.y + Math.sin(time * 0.21 + ph) * a.wander * 0.6,
    AWAY.z + Math.cos(time * 0.11 + ph) * a.wander,
  );
  const k = p.near * p.near * (3 - 2 * p.near);   // eased
  const arc = Math.sin(Math.PI * k) * 1.2;
  p.holder.position.lerpVectors(lift, AT, k);
  p.holder.position.y += arc;

  // Away it turns over slowly; here it settles to its resting angle.
  euler.set(time * a.spin * 0.6 + ph, time * a.spin + ph, 0);
  tumble.setFromEuler(euler);
  p.holder.quaternion.slerpQuaternions(tumble, p.rest, k);
}

// ----------------------------------------------------------------- choosing
function showPick(){
  for (const b of pickEl.querySelectorAll('button')){
    b.classList.toggle('on', Number(b.dataset.i) === here);
  }
}
pickEl.innerHTML = config.players
  .map((p, i) => `<button type="button" data-i="${i}">${p.name}</button>`).join('');
pickEl.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) pull(Number(b.dataset.i));
});
showPick();

// Bring player i over. The one that is here goes first, its music with it.
// Coming back from the first release, its page goes and the Walkman is
// here again, to go off into the dark before the AW-2 comes back over.
function pull(i){
  if (i === here || swap) return;
  stop();
  if (away){
    one.leave();
    away = false;
    document.body.classList.remove('one');
  }
  swap = { from: here, to: i, t: 0 };
  here = i;
  showPick();
  hint.style.opacity = '0';
}

// Once the Walkman has arrived, its own world takes over.
function arrived(){
  if (players[here].cfg.kind !== 'walkman') return;
  away = true;
  document.body.classList.add('one');
  one.enter();
}

// --------------------------------------------------------------- playback
const audio = new Audio();
audio.preload = 'auto';
let current = -1;

function fmt(s){
  if (!isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return m + ':' + String(Math.floor(s % 60)).padStart(2, '0');
}

function tracks(){ return players[here].cfg.tracks; }
// The AW-2 has four keys, so only four of its tracks can be reached.
function count(){
  const p = players[here];
  return p.cfg.kind === 'aw2' ? Math.min(4, p.cfg.tracks.length) : 0;
}

// The field is dark until the first key, then comes up with the music.
// It goes dark again whenever the music is stopped by a switch.
let lit = 0;                    // 0 dark, 1 up
let lighting = false;

function select(i){
  if (swap || i < 0 || i >= count()) return;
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
  buyEl.href = players[here].cfg.buy;
  document.body.classList.add('playing-started');
  hint.style.opacity = '0';
}

function stop(){
  lighting = false;
  lit = 0;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  current = -1;
  document.body.classList.remove('playing-started');
}

function toggle(){
  if (current < 0) return;
  if (audio.paused) audio.play().catch(() => {});
  else audio.pause();
}

// An AW-2 key: it goes down, and its tune plays.
function key(n){
  if (swap) return;
  players[here].device?.press(n);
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
  if (players[here].cfg.kind === 'aw2' && n >= 1 && n <= count()) key(n);
  else if (e.code === 'Space'){ e.preventDefault(); toggle(); }
});

// ---------------------------------------------------------------- handling
// The camera goes round the one that is here, always
// looking at it, so it stays in the middle of the shot.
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
  const t = target(e.clientX, e.clientY);
  if (!t) return;
  if (t.pull !== undefined) pull(t.pull);
  else if (t.key) key(t.key);
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.001), v.zoomMin, v.zoomMax);
}, { passive: false });

// What is under a point on the screen: a key or button on the one that is
// here, the far one to pull over, or nothing.
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const box = new THREE.Box3();
function target(x, y){
  if (swap || away) return null;
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const p = players[here];
  if (p.device){
    const h = p.device.hit(raycaster.ray);
    if (p.cfg.kind === 'aw2' && h && h <= count()) return { key: h };
  }
  for (const o of players){
    if (o.i === here || !o.device) continue;
    // Generous: it is small and far off.
    box.setFromObject(o.holder).expandByScalar(0.08);
    if (raycaster.ray.intersectsBox(box)) return { pull: o.i };
  }
  return null;
}

// ------------------------------------------------------------------ frame
let fitted = 2;
function resize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  grade.setSize(w, h);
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
  // While the first release is shown this world holds still and draws
  // nothing.
  if (away) return;
  const time = clock.getElapsedTime();
  const dt = Math.min(0.1, time - lastTime);
  lastTime = time;

  // Changing over: the one leaving goes all the way out before the other
  // sets off, so there is never more than one in front of you.
  if (swap){
    const s = config.swap;
    swap.t += dt;
    players[swap.from].near = Math.max(0, 1 - swap.t / s.leave);
    players[swap.to].near = THREE.MathUtils.clamp((swap.t - s.leave) / s.arrive, 0, 1);
    if (swap.t >= s.leave + s.arrive){
      swap = null;
      hint.textContent = players[here].cfg.hint || '';
      hint.style.opacity = '';
      arrived();
    }
  }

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
  dancers.update(dt, lighting && lit >= 1, camera, AT);

  for (const p of players){
    place(p, time);
    if (p.device) p.device.update(time, p.i === here && current >= 0 && !audio.paused);
  }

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
