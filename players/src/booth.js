// Now and then, not often, the phone booth comes through. It drifts across
// far off, or comes in from the distance and floats over the AW-2 and out
// above you, or comes in and sinks into the AW-2 and is gone. Never while
// the dancers are crossing: when it is due, no more of them set off, and it
// goes once the last has gone.
//
// It is the kiosk from the inside world, ARTWORLD's own scan, drawn unlit
// from its texture. Unlit, so it only needs encoding for display (Three leaves that out when drawing
// into the grade's target), and it fades in and out rather than appearing.
//
// Loaded only once it is wanted, so it costs nothing on arrival.

import * as THREE from 'three';

function forDisplay(material, opacity){
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFade = opacity;
    shader.fragmentShader =
      'uniform float uFade;\n' +
      shader.fragmentShader
      .replace('#include <colorspace_fragment>',
        'gl_FragColor = sRGBTransferOETF( gl_FragColor );\n\tgl_FragColor.a *= uFade;' +
        // Grey, like everything in the field but the AW-2.
        '\n\tgl_FragColor.rgb = vec3( dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) );');
  };
  material.needsUpdate = true;
}

const look = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const axis = new THREE.Vector3();

export function createBooth(scene, loader, cfg){
  let holder = null;
  let loading = false;
  const opacity = { value: 0 };
  let wait = cfg.first;          // seconds of field until it is due
  let pass = null;

  function load(){
    if (loading) return;
    loading = true;
    loader.loadAsync(cfg.model).then((gltf) => {
      const root = gltf.scene;
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      root.position.sub(box.getCenter(new THREE.Vector3()));
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false;
        // The scan's colour is its light: drawn flat from its texture.
        const flat = new THREE.MeshBasicMaterial({
          map: o.material.map, side: THREE.DoubleSide,
        });
        o.material.dispose();
        o.material = flat;
        forDisplay(flat, opacity);
      });
      holder = new THREE.Group();
      const unit = new THREE.Group();
      unit.add(root);
      unit.scale.setScalar(cfg.height / size.y);
      holder.add(unit);
      holder.visible = false;
      scene.add(holder);
    }).catch((err) => console.warn('booth not available', err));
  }

  // A pass, set out from where the camera is when it starts.
  function setOff(camera, centre){
    camera.getWorldDirection(look);
    right.set(-look.z, 0, look.x).normalize();
    up.crossVectors(right, look).normalize();
    const rand = (a, b) => a + Math.random() * (b - a);
    const side = Math.random() < 0.5 ? -1 : 1;
    const ways = ['past', 'over', 'into'];
    const way = ways[Math.floor(Math.random() * ways.length)];

    const far = centre.clone().addScaledVector(look, rand(16, 22));
    let from, to;
    if (way === 'past'){
      far.addScaledVector(up, rand(-2, 2));
      from = far.clone().addScaledVector(right, -side * 9);
      to = far.clone().addScaledVector(right, side * 9);
    } else if (way === 'over'){
      from = far.addScaledVector(up, rand(2, 4)).addScaledVector(right, rand(-3, 3));
      to = centre.clone().addScaledVector(look, -6).addScaledVector(up, 3).addScaledVector(right, rand(-1, 1));
    } else {
      from = far.addScaledVector(up, rand(-1.5, 2.5)).addScaledVector(right, rand(-4, 4));
      to = centre.clone();
    }

    axis.set(rand(-0.3, 0.3), 1, rand(-0.3, 0.3)).normalize();
    pass = {
      way, from, to,
      t: 0,
      time: rand(cfg.time[0], cfg.time[1]),
      axis: axis.clone(),
      turn: rand(-1, 1) * cfg.spin,
      start: rand(0, Math.PI * 2),
    };
    holder.visible = true;
  }

  const q = new THREE.Quaternion();

  // `on`: the field is up. `clear`: no dancers crossing.
  function update(dt, on, clear, camera, centre){
    if (on) load();
    if (pass){
      pass.t += dt / pass.time;
      if (pass.t >= 1){
        pass = null;
        holder.visible = false;
        opacity.value = 0;
        wait = cfg.every[0] + Math.random() * (cfg.every[1] - cfg.every[0]);
        return;
      }
      const t = pass.t;
      // Coming into the AW-2 it slows as it arrives, shrinks, and is gone.
      const k = pass.way === 'into' ? 1 - Math.pow(1 - t, 2.2) : t;
      holder.position.lerpVectors(pass.from, pass.to, k);
      holder.scale.setScalar(pass.way === 'into' ? Math.max(0.02, 1 - k * k) : 1);
      q.setFromAxisAngle(pass.axis, pass.start + pass.turn * t * pass.time);
      holder.quaternion.copy(q);
      const fadeIn = Math.min(1, t / 0.15);
      const fadeOut = pass.way === 'into' ? Math.min(1, (1 - t) / 0.35) : Math.min(1, (1 - t) / 0.15);
      opacity.value = cfg.opacity * Math.min(fadeIn, fadeOut);
      return;
    }
    if (!on) return;
    if (wait > 0){ wait -= dt; return; }
    // Due: wait for the dancers to clear, then go.
    if (clear && holder) setOff(camera, centre);
  }

  return {
    update,
    busy: () => !!pass,
    due: () => !pass && wait <= 0,
  };
}
