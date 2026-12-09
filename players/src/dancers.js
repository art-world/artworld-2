// Figures crossing the field, far off behind the AW-2. The warehouse's
// dancers, each still dancing its own clip, carried slowly across from one
// side to the other at a height and pace of its own. Few, and not often:
// one sets off now and then, at random, and never more than one of each.
// They hold back while the phone booth comes through (see booth.js).
//
// Lit only at the rim, added onto the field rather than drawn over it, so
// they are hollow: the field shows through them and only their edges catch.
// Grey like everything else, since the grade takes the colour out.
//
// Loaded only once they are wanted, so they cost nothing on arrival.

import * as THREE from 'three';

function rimMaterial(){
  const opacity = { value: 0 };
  const material = new THREE.MeshNormalMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uOpacity = opacity;
    shader.fragmentShader =
      'uniform float uOpacity;\n' +
      shader.fragmentShader.replace(
        'gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );',
        'float rim = pow( 1.0 - abs( normal.z ), 2.2 );\n' +
        '\tgl_FragColor = vec4( vec3( rim * uOpacity ), 1.0 );'
      );
  };
  return { material, opacity };
}

// Feet at the origin, centred, one unit tall, as in the warehouse.
function prepare(gltf){
  const root = gltf.scene;
  root.updateWorldMatrix(true, true);
  let box = new THREE.Box3().setFromObject(root);
  root.scale.multiplyScalar(1 / Math.max(box.getSize(new THREE.Vector3()).y, 1e-6));
  root.updateWorldMatrix(true, true);
  box = new THREE.Box3().setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= box.min.y;

  const { material, opacity } = rimMaterial();
  root.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh){ o.material = material; o.frustumCulled = false; }
  });

  const holder = new THREE.Group();
  holder.add(root);
  holder.visible = false;
  const mixer = new THREE.AnimationMixer(root);
  if (gltf.animations.length) mixer.clipAction(gltf.animations[0]).play();
  return { holder, mixer, opacity, walking: null };
}

export function createDancers(scene, loader, cfg){
  const figures = [];
  let loading = null;
  let wait = cfg.first;          // seconds until the next one sets off

  function load(){
    if (loading) return;
    loading = Promise.all(cfg.models.map((m) => loader.loadAsync(m).then((gltf) => {
      const f = prepare(gltf);
      scene.add(f.holder);
      figures.push(f);
    }).catch((err) => console.warn('dancer not available', m, err))));
  }

  const look = new THREE.Vector3();
  const right = new THREE.Vector3();

  // A crossing: from one side of what the camera sees to the other, far
  // behind the point it looks at, set out in the world, so turning away
  // leaves it walking where it was.
  function setOff(f, camera, centre){
    camera.getWorldDirection(look);
    look.y = 0;
    look.normalize();
    right.set(-look.z, 0, look.x);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const far = cfg.distance * (0.8 + Math.random() * 0.4);
    const base = centre.clone().addScaledVector(look, far);
    base.y += cfg.height[0] + Math.random() * (cfg.height[1] - cfg.height[0]);
    f.walking = {
      from: base.clone().addScaledVector(right, -dir * cfg.width),
      to: base.clone().addScaledVector(right, dir * cfg.width),
      t: 0,
      time: (2 * cfg.width) / (cfg.speed * (0.7 + Math.random() * 0.6)),
      turn: Math.atan2(-look.x, -look.z) + dir * (0.4 + Math.random() * 0.8),
      phase: Math.random() * 10,
    };
    f.holder.scale.setScalar(cfg.scale * (0.8 + Math.random() * 0.4));
    f.holder.rotation.set(0, f.walking.turn, 0);
    f.mixer.setTime(f.walking.phase);
    f.holder.visible = true;
  }

  // `on`: whether new ones may set off. Those already crossing finish.
  function update(dt, on, camera, centre){
    if (on) load();
    for (const f of figures){
      const w = f.walking;
      if (!w) continue;
      w.t += dt / w.time;
      if (w.t >= 1){
        f.walking = null;
        f.holder.visible = false;
        continue;
      }
      f.holder.position.lerpVectors(w.from, w.to, w.t);
      f.mixer.update(dt);
      // In and out at the edges, so none of them pops.
      const edge = Math.min(w.t, 1 - w.t) / 0.15;
      f.opacity.value = cfg.brightness * Math.min(1, edge);
    }
    if (!on) return;
    wait -= dt;
    if (wait > 0) return;
    wait = cfg.every[0] + Math.random() * (cfg.every[1] - cfg.every[0]);
    const free = figures.filter((f) => !f.walking);
    if (free.length) setOff(free[Math.floor(Math.random() * free.length)], camera, centre);
  }

  return { update, busy: () => figures.some((f) => f.walking) };
}
