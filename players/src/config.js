// Both releases on one page, as data. The AW-2 is in front of you in the
// mouth of the bridge; the Walkman from the first release hangs off in the
// dark further in, and can be pulled over, which takes you into the first
// release as it was. Never both at once: one goes before the other comes.

export const config = {
  players: [
    {
      // The first release. Seen from here it is only the Walkman, off in
      // the dark; pulled over, the release itself takes over, as it was.
      // Its tracks, videos and download live in one.js, unchanged.
      name: '1',
      kind: 'walkman',
      model: '../assets/models/walkman/model.gltf', // the release's own files
      scale: 5,              // 0.58 long
      rotation: [0, 0, 0],   // degrees, x y z: how it faces you when it is here
      reflection: 1.6,
      light: 2.4,
    },
    {
      name: '2',
      kind: 'aw2',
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
      start: { pitch: 0.75, yaw: 0, roll: 0 }, // face tipped toward you
      hint: 'press a key',
      // Key 1 plays the first, key 2 the second, and so on. Four keys, so
      // only the first four here are reachable.
      tracks: [
        { title: '23', src: '../warehouse/assets/audio/23.m4a' },
        { title: '27', src: '../warehouse/assets/audio/27.m4a' },
        { title: '38', src: '../warehouse/assets/audio/38.m4a' },
        { title: '40', src: '../warehouse/assets/audio/40.m4a' },
      ],
      buy: 'https://art-world.bandcamp.com/album/m4-alpina',
    },
  ],

  // Which one is here when you arrive, by its place in the list above.
  first: 1,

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

  // Where the one that is here hangs: just inside the mouth, under the edge
  // of the deck, as in underbridge.
  at: [-1.8, 0.5, 6.6],

  // Where the other one waits: further in under the deck and up, behind the
  // first as you arrive. It turns over slowly and wanders a little.
  away: {
    at: [-4.2, 1.9, -2.5],
    wander: 0.35,          // metres
    spin: 0.12,            // radians a second
  },

  // Swapping them over, in seconds: the one that is here goes first, and
  // the other only sets off once it has gone.
  swap: { leave: 1.4, arrive: 1.8 },

  view: {
    // The camera starts out from this side: in front of the mouth, a
    // little to the right and a little above, the bridge behind it.
    from: [0.33, 0.22, 0.94],
    fov: 50,
    fit: 0.8,              // how much of the narrower side the player fills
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
