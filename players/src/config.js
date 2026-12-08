// The AW-2 in the field, as data, with the Walkman from the first release
// hanging off in it further back: pulled over, it takes you to the first
// release itself.

export const config = {
  players: [
    {
      // The first release. Here it is only the Walkman, off in the field,
      // and a way there: pulled over, the page goes to the release itself.
      name: '1',
      kind: 'walkman',
      link: 'https://art-world.github.io/artworld/',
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
      // only the first four here are reachable. `field` names the shader
      // behind it while that one plays.
      tracks: [
        { title: '23', src: '../warehouse/assets/audio/23.m4a', field: 'warp' },
        { title: '27', src: '../warehouse/assets/audio/27.m4a', field: 'fracture' },
        { title: '38', src: '../warehouse/assets/audio/38.m4a', field: 'tunnel' },
        { title: '40', src: '../warehouse/assets/audio/40.m4a', field: 'bodies' },
      ],
      buy: 'https://art-world.bandcamp.com/album/m4-alpina',
    },
  ],

  // Which one is here when you arrive, by its place in the list above.
  first: 1,

  // The field behind it, as in the player. Dark when you arrive; it
  // comes up with the first key.
  field: {
    first: 'warp',         // before anything has played
    gain: 0.35,
    flow: 0.08,
    detail: 0.2,
    fade: 1.5,             // seconds to come up once the first key is pressed
  },
  // Figures crossing far off in the field once it is up: the warehouse's
  // dancers, each dancing its own clip. See CREDITS.md.
  dancers: {
    models: [
      '../warehouse/assets/models/belly/scene.gltf',
      '../warehouse/assets/models/samba/scene.gltf',
      '../warehouse/assets/models/twerk/scene.gltf',
    ],
    first: 3,              // seconds after the field is up before the first
    every: [5, 14],        // seconds between one setting off and the next
    distance: 22,          // metres behind the player
    width: 9,              // metres either side they start and finish
    height: [-3, 0.5],     // metres from the player's level, where they cross
    speed: 0.55,           // metres a second, give or take
    scale: 1.6,            // metres tall, give or take
    brightness: 0.5,
  },
  grade: {
    contrast: 1.24,
    lift: -0.015,
    grain: 0.055,
    vignette: 1.2,
    scanline: 0.03,
  },

  // Where the one that is here hangs.
  at: [0, 0, 0],

  // Where the other one waits: off behind it and up, small in the field
  // as you arrive. It turns over slowly and wanders a little.
  away: {
    at: [-0.8, 1.3, -8],
    wander: 0.25,          // metres
    spin: 0.12,            // radians a second
  },

  // Swapping them over, in seconds: the one that is here goes first, and
  // the other only sets off once it has gone.
  swap: { leave: 1.4, arrive: 1.8 },

  view: {
    // The camera starts out straight in front of it.
    from: [0, 0, 1],
    fov: 30,
    fit: 0.8,              // how much of the narrower side the player fills
                           // to begin with, in metres
    zoomMin: 0.6,          // as a share of that first distance
    zoomMax: 1.8,

    // Going round. Radians per pixel dragged: low, so it moves like
    // something with weight rather than spinning off.
    turn: 0.004,
    pitchMin: -1.3,        // nearly underneath
    pitchMax: 1.3,         // nearly overhead
    damping: 0.9,          // how much of a flick is left each frame
    idle: 6,               // seconds untouched before it drifts round
    drift: 0.04,           // radians a second, once it does
  },
};
