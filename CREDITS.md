# Credits and licenses

## Booth model

"90's Telephone Booth II" by Quantumverse Dev (Quantumverse Iquadrat)
https://sketchfab.com/3d-models/90s-telephone-booth-ii-b334d67b798c472085cbd46d70a237a9

Base license: CC BY-NC-SA 4.0. The author granted a commercial-use exception
over Sketchfab direct messages on 2026-08-13, on the condition that vinyl or
digital files are not sold directly from the website. Sales happen on
Bandcamp and Subvert, not on this site, so the release stays inside that
condition. Attribution above stands regardless of the exception.

`assets/models/booth.glb` — decimated and texture-compressed via
`gltf-transform optimize` (529.7k tri / 8192px source down to 16.7k tri /
2048px WebP). `assets/models/source/90s_telephone_booth_ii.raw.glb` is the
untouched download, kept for re-baking if a higher-detail pass is ever
needed.

## Kiosk scan

`assets/models/kiosk.glb` is the phone kiosk in the inside world. Scanned by
ARTWORLD, so there is no licence to chase. Its source is
`assets/Phone Booth/3DModel.glb`.

Baked with the glTF-Transform and meshoptimizer libraries: normals dropped
(the shader derives its own), vertices welded, simplified with borders
unlocked to 29.1k triangles, texture 4096px JPEG down to 2048px WebP,
quantised and meshopt compressed. 11.6MB down to 570K. The borders have to
be unlocked because the scan's vertices are split along every UV seam, and
`gltf-transform optimize --simplify` stalls at 141k triangles otherwise.
The texture is filtered rather than sampled nearest: the camera goes up
close to it and inside it, and nearest sampling shimmered into grain.

## Underbridge scan

`assets/splats/underbridge.compressed.ply` is the scan in the underbridge
world, a Gaussian splat of the underside of a low bridge. Who captured it
is not recorded here yet. It is baked from the upload,
`assets/Underbridge_cleaned.ply`, with PlayCanvas's splat-transform (MIT),
run offline and not shipped:

    splat-transform Underbridge_cleaned.ply -S 0,0,0,45 -r 0,0,180 \
      -t 0,-0.45,0 -r 0,17.6,0 -t 0.62,0,5.6 underbridge.compressed.ply

- `-S 0,0,0,45` drops the 50,000 splats the capture put on a sphere 50
  units out to stand in for the sky. Left in, they wall off the field.
- `-r 0,0,180` turns it upright: the scan came in y-down.
- `-t 0,-0.45,0` puts the ground at y = 0. splat-transform applies a
  translation before the rotation written ahead of it, so after the flip a
  negative value lifts.
- `-r 0,17.6,0 -t 0.62,0,5.6` lines the bridge up along z, mouth toward
  +z, with the clear lane under the deck near x = -1.2.

13MB down to 2.9MB, 182,450 splats. A box crop and a filter on large
splats were both tried and dropped: the underside of the deck is made of
large, soft splats, and each took it out.

## AW-2

`assets/models/aw2.glb` is the AW-2, ARTWORLD's player, the central object
in the underbridge world. Its source is `models/aw2-cutout.glb` from the
`aw2-viewer` package: the version with the disc showing through the top,
chosen over the glass-only one because the disc turns while music plays.
`assets/models/aw2-glass.glb` is the other version from the same package,
`models/aw2-glass.glb`: the solid top, no disc. The player page uses it.
Baked the same way, 11.6MB down to 2.6MB.

Designed and modelled by ARTWORLD with Claude (Anthropic), so there is no
licence to chase. The music stays 100% human-made; this is asset work.

Baked with the glTF-Transform and meshoptimizer libraries: deduplicated,
pruned, colour atlas to 2048px WebP, normal and metal-roughness maps to
1024px WebP, reordered, quantised and meshopt compressed. 11.9MB down to
2.7MB. Node names and the five animation clips (`disc_spin` and one press
per key) are kept, since the page drives them. The viewer's studio
lighting is rebuilt in `underbridge/src/device.js` rather than shipped as
an image.

## Splat renderer

`vendor/gaussian-splats-3d/` is GaussianSplats3D 0.4.7 by Mark Kellogg
(https://github.com/mkkellogg/GaussianSplats3D). License: MIT. It draws the
scan in the underbridge world, vendored like Three so the page depends on
no one else's server. One patch, described in the README beside it.

## Warehouse room

"Warehouse FBX Model Free" by Nicholas-3D (https://sketchfab.com/Nicholas01)
https://sketchfab.com/3d-models/warehouse-fbx-model-free-daa7fd3ff88945298d00045ca40a4c03

License: CC BY 4.0. Commercial use is permitted and attribution is required,
so unlike the booth there is no permission to chase.

"Cyberpunk character" by 4d_Bob (https://sketchfab.com/3d_Bob)
https://sketchfab.com/3d-models/cyberpunk-character-019f4b3fd3c74ed0bc6c8dbe9cd50d51

License: CC BY 4.0. Same terms.

Both models were downsampled for the web: textures to 512px JPEG (the
character shipped seven 4096px PNGs totalling 73MB, now 368K) and the glTF
image references rewritten to match. Geometry is untouched. The character
ships in an A-pose with no other animation, so the arms are posed down at
load from `config.character.pose` rather than by an animation clip.

## Shaders

The six shaders in `warehouse/src/shaders.js` were written for this release.
Nothing is imported from Shadertoy: the default license there is CC BY-NC-SA,
which does not survive contact with a paid release.

## Audio

`warehouse/assets/audio/*.m4a` are 128k AAC transcodes of the session WAVs.
The WAVs are not in the repo.

## Dancer models

"Female Body" by Alexander Antipov (https://sketchfab.com/Dessen)
https://sketchfab.com/3d-models/female-body-e96c6e3f43f44e73aac9e9791babe4fb

License: CC BY 4.0. Commercial use permitted, attribution required.

`warehouse/assets/models/dancer/` is the untouched download. The mesh ships
with no skeleton and no animation, so the movement in the projection is
vertex deformation written into `world.js` rather than skinning: a twist
that increases up the spine, a hip sway the torso leans against, and a wave
travelling upward. Nothing about the figures is traced, filmed or sampled.

"Capoeira Animation!" by WORLD LORD (https://sketchfab.com/kcoolrush)
https://sketchfab.com/3d-models/capoeira-animation-e7a8ce9bbd7442609f045687391c6635

"Alexia Dancing Twerk" by steamy56 (https://sketchfab.com/steamy56)
https://sketchfab.com/3d-models/alexia-dancing-twerk-8fd5ebed045c4541a1f9f095aa366b09

Both CC BY 4.0, commercial use permitted, attribution required. Both ship a
Mixamo clip and a skeleton, so unlike the still figure above they animate
themselves. `warehouse/assets/models/capoeira/` and `.../alexia/` are the
untouched downloads.

The three sources are mixed at random across the figure slots in the
projection. Each slot is a separate draw of its source at a different point
in the clip, which is why no skeleton is ever cloned.

"Woman Belly Dance" by Walter Araujo (https://sketchfab.com/walteraraujo)
https://sketchfab.com/3d-models/woman-belly-dance-nude

"Brazilian Woman - Samba Dancing" by Walter Araujo
https://sketchfab.com/3d-models/brazilian-woman-samba-dancing

"Dancing Twerk" by 0M3GA_SU9 (https://sketchfab.com/prestond23)
https://sketchfab.com/3d-models/dancing-twerk

All three CC BY 4.0, commercial use permitted, attribution required. Each
ships a skeleton and its own clip. Their textures were stripped on copy:
the projection overrides every material with its own, so the maps were
never sampled and shipping them cost 3.3MB for nothing.

## The first release, in players/

`players/` holds both releases. Picking 1 runs release 1 as it was: its
own script, ported into `players/src/one.js` with only the paths, the
module wrapper and the switching changed.

Walkman model: the files release 1 loads (`assets/model/model.gltf` in
`art-world/artworld`), copied unchanged to `assets/models/walkman/`. It is
a Sketchfab download (its root node is `Sketchfab_model`). The author and
licence are not recorded in release 1. **Check before commercial use.**

`assets/env/little_paris_under_tower_1k.hdr`: release 1's environment
map, copied unchanged. It is from Poly Haven, CC0.

`assets/audio/ARTWORLD - M4 _ ALPINA.zip`: release 1's download, copied
unchanged. The Walkman's case still downloads it.

The videos on the Walkman's screen stream from Cloudflare Stream, as they
do on release 1. They exist nowhere else yet, so this is the one runtime
dependency outside this repo. Export them into `assets/` to close it.

hls.js 1.5.17 (`vendor/hls/`), Apache 2.0, licence alongside. Release 1
loads `hls.js@latest` from jsDelivr; this pins it locally.

Satoshi (`vendor/fonts/Satoshi-Variable.ttf`) by Indian Type Foundry,
from Fontshare, free for commercial use. Release 1's typeface.

The belly, samba and twerk dancers above also cross the field in
`players/`, loaded from `warehouse/assets/models/` rather than copied.
