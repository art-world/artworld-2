// The AW-2 in the field, as data. The first release is a link, top left:
// nothing of it runs here.

export const config = {
  // Top left: where you are, and plain links to the other releases.
  releases: [
    { name: '1', link: 'https://art-world.github.io/artworld/' },
    { name: '2' },
  ],

  device: {
    model: '../assets/models/aw2-glass.glb', // the solid one, glass top, no disc
    scale: 5,              // 0.67 across
    position: [0, -0.104, 0], // centred on its middle, not its base
    yaw: 0,                // keys on the left, the name level
    tilt: 0,
    sway: 0, swayRate: 0, bob: 0,
    reflection: 1.6,
    light: 2.4,
    // Its own grade, after the photographs: low, mostly grey, cool in the
    // shadows. Multipliers on the colour, shadow and light.
    look: {
      exposure: 0.42,
      saturation: 0.25,
      shadow: [0.95, 0.99, 1.03],
      light: [1.02, 1.0, 0.98],
    },
    led: 0.5,              // how bright the light on the playing key comes up
    discSpeed: 1,
    discEase: 0.8,
    start: { pitch: 0, yaw: 0, roll: 0 }, // upright: the camera looks down instead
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
  // Now and then the phone booth comes through: across far off, over the
  // AW-2 and out above you, or into it. Never with the dancers. Rare on
  // purpose. See CREDITS.md for the model.
  booth: {
    model: '../assets/models/kiosk.glb',
    first: 40,             // seconds of field before it can first come
    every: [60, 140],      // seconds between one pass and the next being due
    time: [18, 30],        // seconds a pass takes
    height: 2.2,           // metres
    spin: 0.08,            // radians a second, turning as it goes
    opacity: 0.45,
  },
  // How many pixels the scene is drawn at. A large screen is drawn at
  // fewer than it has and stretched; a slow machine drops lower still, down
  // to \`low\` of that, and climbs back when it can.
  quality: {
    pixels: 1.6e6,
    low: 0.5,
  },
  grade: {
    colour: 1,             // how much colour gets through; only the AW-2 has any
    contrast: 1.24,
    lift: -0.015,
    grain: 0.055,
    vignette: 1.2,
    scanline: 0.03,
  },

  // Where the AW-2 hangs.
  at: [0, 0, 0],

  view: {
    // The camera starts out straight in front of it.
    from: [0, 0.68, 0.73], // above and in front, so the orbit turns about its own axis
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
