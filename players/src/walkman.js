// The Walkman from the first release, as it is seen from here: a thing in
// the dark under the bridge, lit by the same studio as the AW-2 and graded
// the same. Pulled over, it gives way to the first release itself, as it
// was (see one.js). Same model, the release's own files.

import * as THREE from 'three';
import { studio, forDisplay } from './device.js';

export function createWalkman(gltf, cfg, renderer){
  const root = gltf.scene;
  const environment = studio(renderer);

  root.traverse((node) => {
    if (!node.isMesh) return;
    for (const material of [].concat(node.material)){
      material.envMap = environment;
      material.envMapIntensity = cfg.reflection;
      forDisplay(material);
    }
  });

  // Centred on its middle and turned to face the way the AW-2 does.
  const box = new THREE.Box3().setFromObject(root);
  root.position.sub(box.getCenter(new THREE.Vector3()));
  const turned = new THREE.Group();
  turned.add(root);
  turned.rotation.set(...cfg.rotation.map(THREE.MathUtils.degToRad));

  const group = new THREE.Group();
  group.add(turned);
  group.scale.setScalar(cfg.scale);

  const key = new THREE.DirectionalLight(0xffffff, cfg.light);
  key.position.set(-0.2, 0.55, 0.3);
  group.add(key, key.target);

  return { group, update(){}, hit(){ return 0; } };
}
