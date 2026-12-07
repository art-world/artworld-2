// Named camera paths and deterministic capture.
//
// Every vertical clip is a crop of this world, so the paths are data and
// the capture runs on a fixed timestep rather than on the clock. The same
// name gives the same clip every time, on any machine, whatever the frame
// rate happens to be while it records. Screen recording gives none of that.
//
// Audio is held at a fixed level during a grab for the same reason: a clip
// driven by live playback is different on every take.

import { config } from './config.js';

// --- the tour ------------------------------------------------------------
// The scan is placed with the ground at y = 0 and the bridge running along
// z: the deck ends at the mouth, toward +z, and the corridor under it runs
// back toward -z beside a row of posts. The AW-2 hangs just inside the
// mouth, and the tour is built round it: every move either looks at it or
// ends looking at it, so the camera leaves it and always comes back.
// Every move is laid out against `place` and `device` in config, so moving
// either moves the tour with it. Each move is a position and a direction
// over its own progress s, 0 to 1, and u, its local seconds. The tour
// plays them in order with a crossfade.

const P = config.place;
const D = config.device;
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
const wrap = (a) => a - TAU * Math.round(a / TAU);

// The middle of the AW-2: its base, plus half its height at its scale.
const C = [D.position[0], D.position[1] + 0.0208 * D.scale, D.position[2]];

// Progress that slows in the middle, so a move lingers where it is best
// rather than hurrying through.
function linger(s, amount){ return s + amount * Math.sin(TAU * s) / TAU; }

// Standing at pos, looking at a point: the shot the camera takes.
function aim(pos, at, fov){
  const dx = at[0] - pos[0], dy = at[1] - pos[1], dz = at[2] - pos[2];
  return { pos, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov };
}

// Between two shots. The direction is blended as angles, the short way
// round, never as a point to look at: two such points blended can pass
// straight through the camera and flip the view.
function blend(a, b, w){
  return {
    pos: a.pos.map((v, i) => lerp(v, b.pos[i], w)),
    yaw: a.yaw + wrap(b.yaw - a.yaw) * w,
    pitch: lerp(a.pitch, b.pitch, w),
    fov: lerp(a.fov, b.fov, w),
  };
}

// A point on a circle round the AW-2: angle a from straight out of the
// mouth, radius r, height h above its middle. Looking at it from there,
// the camera's yaw is a, so a move round it never turns the wrong way.
const round = (a, r, h) => [C[0] + Math.sin(a) * r, C[1] + h, C[2] + Math.cos(a) * r];

// Where moves hand over, shared so each starts where the last one ends.
const FRONT = { a: 0.34, r: 1.45, h: 0.42 };     // close, in front, a little above
const BEHIND = { a: -Math.PI, r: 1.1, h: 0.36 };  // the other side, the mouth beyond
const FAR = [C[0] + 2.4, 1.7, P.mouth + 10];      // out in the field

const moves = {
  // In from the field toward the AW-2, slowing as it gets close.
  approach: (s, u, lap) => {
    const k = ease(linger(s, -0.15));
    const end = round(FRONT.a, FRONT.r, FRONT.h);
    const side = Math.sin(TAU * s) * 0.5 * Math.sin(lap * 1.9 + 0.4);
    const pos = [lerp(FAR[0], end[0], k) + side, lerp(FAR[1], end[1], k), lerp(FAR[2], end[2], k)];
    return aim(pos, [C[0], C[1] + 0.05 * (1 - k), C[2]], lerp(66, 58, k));
  },

  // Round it, past the keys, to the far side. Lower and a little closer
  // at the middle, so the keys pass near and the camera keeps under the
  // dark ragged edge the scan has above that side.
  orbit: (s, u, lap) => {
    const k = linger(s, 0.35);
    const a = lerp(FRONT.a, BEHIND.a, ease(k));
    const r = lerp(FRONT.r, BEHIND.r, k) - Math.sin(Math.PI * k) * 0.2;
    const h = lerp(FRONT.h, BEHIND.h, k) - Math.sin(Math.PI * k) * 0.1;
    return aim(round(a, r, h), C, lerp(58, 62, k));
  },

  // Backing away into the bridge, still looking at it, until it is small
  // against the light at the mouth and the deck closes over the frame.
  inside: (s, u, lap) => {
    const k = ease(linger(s, 0.2));
    const near = round(BEHIND.a, BEHIND.r, BEHIND.h);
    const far = [P.lane, P.eye, P.mouth - 5];
    const pos = near.map((v, i) => lerp(v, far[i], k));
    return aim(pos, [C[0], C[1] + 0.15 * k, C[2]], lerp(62, 70, k));
  },

  // Back out along the row of posts, close, reading them as they pass, and
  // finding it again at the end.
  posts: (s, u, lap) => {
    const z = lerp(P.mouth - 5, P.mouth - 1.5, ease(s));
    const pos = [P.posts - 0.45, lerp(P.eye, P.eye * 0.9, s), z];
    const along = aim(pos, [P.posts + 0.4, P.eye * 0.75, z + 2.2], 70);
    const at = aim(pos, C, 64);
    return blend(along, at, ease((s - 0.55) / 0.45));
  },

  // Down under it, close to the ground, looking up at its underside with
  // the deck above.
  low: (s, u, lap) => {
    const k = ease(s);
    const from = [P.posts - 0.45 - C[0], C[2] - (P.mouth - 1.5)];
    const a = lerp(Math.atan2(from[0], -from[1]), 0.42, k);
    const r = lerp(Math.hypot(from[0], from[1]), 0.95, k);
    const y = lerp(P.eye * 0.9, P.low, k);
    const pos = round(a, r, y - C[1]);
    return aim(pos, [C[0], C[1] + 0.05, C[2]], lerp(64, 74, k));
  },

  // Out into the field, rising, looking back at it the whole way, until the
  // bridge sits small in the field and the AW-2 is a point in its mouth.
  away: (s, u, lap) => {
    const k = ease(linger(s, -0.25));
    const from = round(0.42, 0.95, P.low - C[1]);
    const swing = Math.sin(Math.PI * k) * (1.2 + 0.8 * Math.sin(lap * 2.3 + 1.1));
    const pos = [
      lerp(from[0], FAR[0], k) + swing,
      lerp(from[1], FAR[1], k) + Math.sin(Math.PI * k) * 0.8,
      lerp(from[2], FAR[2], k) + Math.sin(Math.PI * k) * 2,
    ];
    // Ends where approach begins.
    return aim(pos, [C[0], C[1] + 0.25 * k, C[2]], lerp(74, 64, k));
  },
};

// The order and how long each move runs. Each begins about where the last
// one left off, facing about the same way, and the crossfade covers the
// difference.
const TOUR = [
  { move: 'approach', seconds: 16 },
  { move: 'orbit',    seconds: 22 },
  { move: 'inside',   seconds: 18 },
  { move: 'posts',    seconds: 16 },
  { move: 'low',      seconds: 14 },
  { move: 'away',     seconds: 26 },
];
const BLEND = 4;     // seconds each move overlaps the next

const STEP = TOUR.map((m) => m.seconds - BLEND);
const LAP = STEP.reduce((sum, x) => sum + x, 0);

function play(i, lap, u){
  const m = TOUR[i];
  return moves[m.move](u / m.seconds, u, lap);
}

function tourAt(t){
  const lap = Math.floor(t / LAP);
  let u = t - lap * LAP;
  let i = 0;
  while (i < TOUR.length - 1 && u >= STEP[i]){ u -= STEP[i]; i++; }
  const now = play(i, lap, u);
  if (u >= BLEND) return now;
  // Still inside the last move's tail. Before the first lap, that is the
  // end of a lap that never ran, which makes an approach to open on.
  const before = i > 0 ? play(i - 1, lap, STEP[i - 1] + u)
                       : play(TOUR.length - 1, lap - 1, STEP[TOUR.length - 1] + u);
  return blend(before, now, ease(u / BLEND));
}

// The tour: every move in turn, round and round. It is what the live camera
// plays with nobody touching it, so a grab of it is the site as a visitor
// sees it. Each move can also be grabbed on its own, by name.
export const paths = { tour: (t) => tourAt(t) };
for (const m of TOUR){
  paths[m.move] = (t) => moves[m.move](Math.min(t / m.seconds, 1), t, 0);
}

export const pathNames = Object.keys(paths);

// ctx: { canvas, renderer, setSize, renderFrame(t, shot), restore() }
export async function grab(name, ctx, options = {}){
  const path = paths[name];
  if (!path) throw new Error(`no path named "${name}"`);

  const { seconds = 12, fps = 30, width = 1080, height = 1920 } = options;
  const total = Math.round(seconds * fps);

  if (!window.MediaRecorder || !ctx.canvas.captureStream){
    throw new Error('this browser cannot record the canvas');
  }

  ctx.setSize(width, height);

  // Zero, so frames are only ever pushed by hand. A stream left to its own
  // rate samples whatever the page happens to be doing and the timestep
  // stops being fixed.
  const stream = ctx.canvas.captureStream(0);
  const track = stream.getVideoTracks()[0];

  const type = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 });

  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const finished = new Promise((resolve) => { recorder.onstop = resolve; });
  // A timeslice, so data is handed over as it goes rather than only at the
  // end. Without it a short grab can finish before anything is emitted.
  recorder.start(100);

  try {
    for (let i = 0; i < total; i++){
      // Time comes from the frame index, never from the clock.
      const t = i / fps;
      ctx.renderFrame(t, path(t));

      // The frame has to reach the compositor before it can be grabbed, so
      // this waits on an actual animation frame. setTimeout is not enough:
      // the loop finishes in milliseconds, nothing is ever composited, and
      // the recording comes out empty.
      await new Promise((r) => requestAnimationFrame(r));
      track.requestFrame();
    }
  } finally {
    // One more composited frame in hand before stopping, or the tail of the
    // clip can be dropped.
    await new Promise((r) => requestAnimationFrame(r));
    recorder.stop();
    await finished;
    ctx.restore();
  }

  const blob = new Blob(chunks, { type: 'video/webm' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `artworld-${name}-${width}x${height}.webm`;
  a.click();
  URL.revokeObjectURL(url);

  return { name, frames: total, seconds, width, height, bytes: blob.size };
}
