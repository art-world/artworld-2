// The AW-2, on its own. Copied from the underbridge world and left as it
// was there, so either can change without the other.
//
// The model is ARTWORLD's own: a body under a clear top, four keys, and in
// this cut-out version the disc showing through, which turns while the
// music plays and runs down when it stops. The keys are the player's: press
// one and it goes down, and the music does what the key says. The arrows on
// screen press the same keys, so the object and the interface never
// disagree about what is happening.
//
// It is the only lit, physically shaded thing in the world. Everything else
// is its own light. So it carries its own studio, rebuilt from the AW-2
// viewer's lighting so it reads here as it does in the renders: a dark room,
// one big soft key above front-left, a weak fill, two thin rims behind and a
// strip overhead. Cheap ground, lit like a product.

import * as THREE from 'three';

function studio(renderer){
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(
    new THREE.SphereGeometry(10, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 p; void main(){ float t = clamp(p.y * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(vec3(0.015), vec3(0.11, 0.115, 0.125), pow(t, 1.5)), 1.0); }',
    })
  ));
  const panel = (w, h, power, pos, color = 0xffffff) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(4, 3, 6, [-2.2, 5, 3.6]);              // key softbox
  panel(3, 2, 1.2, [5, 1.2, 4]);               // fill
  panel(6, 0.35, 9, [-5, 1, -4], 0xe8eeff);    // rim left
  panel(6, 0.35, 7, [5, 1.2, -5], 0xe8eeff);   // rim right
  panel(0.5, 5, 3, [0.6, 7, 0.5]);             // top strip
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(env, 0.02).texture;
  pmrem.dispose();
  return texture;
}

// Tone mapped and encoded in its own shader. Everything else here writes
// display values straight into the grade's target, and Three leaves both
// steps out whenever it draws into a target rather than the screen, tone
// mapping functions and all, so they are brought in here.
//
// Then its own look, after the photographs of the real one: exposed low,
// colour drawn mostly out, shadows cool and the light a little warm.
function forDisplay(material, look, led){
  const W = 'vec3(0.2126, 0.7152, 0.0722)';
  const v3 = (a) => `vec3(${a.map((n) => n.toFixed(4)).join(', ')})`;
  // Three shares compiled shaders by this key, so the keys need their own.
  material.customProgramCacheKey = () => (led ? 'aw2-led' : 'aw2');
  material.onBeforeCompile = (shader) => {
    if (led){
      // The light on a key is a dot of orange in its texture. Picked out by
      // its colour, it glows when the key is the one playing.
      shader.uniforms.uLed = led;
      shader.fragmentShader = 'uniform float uLed;\n' + shader.fragmentShader
        .replace('#include <emissivemap_fragment>', [
          '#include <emissivemap_fragment>',
          'float ledMask = smoothstep( 0.03, 0.12, diffuseColor.r - max( diffuseColor.g * 1.1, diffuseColor.b * 1.3 ) );',
          // Added after the look, below, so it keeps its colour.
          'vec3 ledGlow = vec3( 1.0, 0.38, 0.08 ) * ledMask * uLed;',
        ].join('\n'));
    }
    shader.fragmentShader =
      '#ifndef TONE_MAPPING\n' + THREE.ShaderChunk.tonemapping_pars_fragment + '\n#endif\n' +
      shader.fragmentShader
      .replace('#include <tonemapping_fragment>', [
        `gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb * ${look.exposure.toFixed(4)} );`,
        `float lookL = dot( gl_FragColor.rgb, ${W} );`,
        `gl_FragColor.rgb = mix( vec3( lookL ), gl_FragColor.rgb, ${look.saturation.toFixed(4)} );`,
        `gl_FragColor.rgb *= mix( ${v3(look.shadow)}, ${v3(look.light)}, smoothstep( 0.0, 0.35, lookL ) );`,
        led ? 'gl_FragColor.rgb += ledGlow;' : '',
      ].join('\n'))
      .replace('#include <colorspace_fragment>', 'gl_FragColor = sRGBTransferOETF( gl_FragColor );');
  };
  material.needsUpdate = true;
}

export function createDevice(gltf, cfg, renderer){
  const root = gltf.scene;
  const environment = studio(renderer);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  // Each key gets its own copy of the material, so its light is its own.
  const leds = [];
  for (let n = 1; n <= 4; n++){
    const k = root.getObjectByName('AW2_key_' + n);
    const led = { value: 0 };
    leds.push(led);
    k?.traverse((node) => {
      if (!node.isMesh) return;
      node.material = node.material.clone();
      node.userData.led = led;
    });
  }

  root.traverse((node) => {
    if (!node.isMesh) return;
    for (const material of [].concat(node.material)){
      material.envMap = environment;
      material.envMapIntensity = cfg.reflection;
      for (const slot of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']){
        if (material[slot]) material[slot].anisotropy = anisotropy;
      }
      forDisplay(material, cfg.look, node.userData.led);
    }
  });

  const group = new THREE.Group();
  group.add(root);
  group.scale.setScalar(cfg.scale);

  // The key light from the viewer, kept with the object so the highlights
  // stay where the renders have them as it drifts.
  const key = new THREE.DirectionalLight(0xffffff, cfg.light);
  key.position.set(-0.2, 0.55, 0.3);
  const aim = new THREE.Object3D();
  aim.position.set(0, 0.02, 0);
  key.target = aim;
  group.add(key, aim);

  const mixer = new THREE.AnimationMixer(root);
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
  const disc = clips.disc_spin ? mixer.clipAction(clips.disc_spin) : null;
  if (disc){ disc.play(); disc.timeScale = 0; }

  const keys = [];
  for (let n = 1; n <= 4; n++){
    const k = root.getObjectByName('AW2_key_' + n);
    if (k){ k.userData.keyNumber = n; keys.push(k); }
  }

  let last = 0;
  let spin = 0;

  // dt from the time given, never the wall clock, so a capture plays the
  // same each take. Time running backwards (a capture starting) is a step
  // of nothing rather than a step back.
  // `lit` is the key whose light is on, or 0. It comes up and goes down
  // over a moment rather than switching.
  function update(time, playing, lit = 0){
    const dt = Math.min(0.1, Math.max(0, time - last));
    last = time;
    // The disc comes up to speed and runs down, rather than switching.
    spin += ((playing ? 1 : 0) - spin) * (1 - Math.exp(-dt / cfg.discEase));
    if (disc) disc.timeScale = spin * cfg.discSpeed;
    mixer.update(dt);
    const ease = 1 - Math.exp(-dt / 0.25);
    leds.forEach((led, i) => {
      led.value += ((i + 1 === lit ? cfg.led : 0) - led.value) * ease;
    });

    group.position.set(
      cfg.position[0],
      cfg.position[1] + Math.sin(time * 0.31) * cfg.bob,
      cfg.position[2]
    );
    // Turned about its own axis first, then leant toward the mouth, so the
    // face stays toward anyone coming in whichever way it has turned.
    group.rotation.set(
      THREE.MathUtils.degToRad(cfg.tilt || 0),
      THREE.MathUtils.degToRad(cfg.yaw) + Math.sin(time * cfg.swayRate) * cfg.sway,
      0
    );
  }

  function press(n){
    const clip = clips['key_' + n + '_press'];
    if (!clip) return;
    const action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = false;
    action.play();
  }

  // Which key a ray lands on, or 0.
  const hits = [];
  const caster = new THREE.Raycaster();
  function hit(ray){
    hits.length = 0;
    caster.ray.copy(ray);
    caster.intersectObjects(keys, true, hits);
    let node = hits.length ? hits[0].object : null;
    while (node && !node.userData.keyNumber) node = node.parent;
    return node ? node.userData.keyNumber : 0;
  }

  return { group, update, press, hit };
}
