// The player as data: the AW-2, four keys, four tunes, hanging in the
// mouth of the bridge from the underbridge world.

export const config = {
  // Key 1 plays the first, key 2 the second, and so on. The AW-2 has four
  // keys, so only the first four here are reachable.
  tracks: [
    { title: '23', src: '../warehouse/assets/audio/23.m4a' },
    { title: '27', src: '../warehouse/assets/audio/27.m4a' },
    { title: '38', src: '../warehouse/assets/audio/38.m4a' },
    { title: '40', src: '../warehouse/assets/audio/40.m4a' },
  ],

  buy: 'https://art-world.bandcamp.com/album/m4-alpina',

  // The grade over everything, as in the underbridge world.
  grade: {
    contrast: 1.24,
    lift: -0.015,
    grain: 0.055,
    vignette: 1.2,
    scanline: 0.03,
  },

  // The scan, as baked for underbridge: ground at y = 0, the bridge along
  // z with its mouth toward +z. See CREDITS.md.
  scan: {
    model: '../assets/splats/underbridge.compressed.ply',
    alphaCut: 5,
  },

  // Where the AW-2 hangs, in the scan's space: just inside the mouth,
  // under the edge of the deck, as in underbridge.
  at: [-1.8, 0.5, 6.6],

  device: {
    model: '../assets/models/aw2-glass.glb', // the solid one, glass top, no disc
    scale: 5,              // 0.67 across
    position: [0, -0.104, 0], // centred on its middle, not its base
    yaw: 70,               // keys toward you, a little to the left
    tilt: 0,
    sway: 0, swayRate: 0, bob: 0,
    reflection: 1.6,
    light: 2.4,
    discSpeed: 1,
    discEase: 0.8,
  },

  // Where it sits to begin with: face tipped toward you.
  start: { pitch: 0.75, yaw: 0, roll: 0 },

  view: {
    // The camera starts out from this side: in front of the mouth, a
    // little to the right and a little above, the bridge behind it.
    from: [0.33, 0.22, 0.94],
    fov: 50,
    fit: 0.8,              // how much of the narrower side the AW-2 fills
                           // to begin with, in metres
    zoomMin: 0.5,          // as a share of that first distance
    zoomMax: 2.5,          // out far enough to see the bridge round it,
                           // close enough that it still holds the shot

    // Going round. Radians per pixel dragged: low, so it moves like
    // something with weight rather than spinning off.
    turn: 0.004,
    pitchMin: -0.15,       // a little below, looking up
    pitchMax: 1.3,         // nearly overhead
    floor: 0.12,           // the camera never goes lower than this, in metres
    damping: 0.9,          // how much of a flick is left each frame
    idle: 6,               // seconds untouched before it drifts round
    drift: 0.04,           // radians a second, once it does
  },
};
