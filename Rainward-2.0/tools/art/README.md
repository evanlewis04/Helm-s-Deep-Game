# Rainward 2.0 character workshop

The game builds eleven people and one horse from the source under `src/art`. The geometry, equipment, poses, insignia and portrait lighting are original Rainward work. No external models, textures, motion capture, photographs, film frames or actor likenesses were imported. The optional comparison clip rasterizes installed Windows typefaces into its captions. It embeds no font files.

## Meshes and materials

`buildModel(look, lod)` produces positions in metres, normals, sRGB vertex colour, one joint number per vertex and triangle indices. Local Y points up and local Z points forward. Each character has a near, middle and far mesh. The same 24-joint palette drives all three.

| Internal look | Appearance |
| --- | --- |
| `warden` | Rohan guard with a green shield and gold sheaf |
| `raider` | Shield infantry with a heavy jaw and scalloped shield |
| `pikeman` | Narrow helmet, split pike and long arms |
| `climber` | Bare scalp, coiled rope and hooked blade |
| `serin` | Caelan with a copper braid and single-edged sword |
| `kesh` | Liswen with a horn-tipped bow and sliding shield |
| `tor` | Durn Brassbound with a hammer and layered shoulder plates |
| `vela` | Ysra with a pale hood and beacon staff |
| `rider` | Hildred with paired crests, amber mantle and lance |
| `vark` | Grâsh Blacktusk with crossed axes and a high forelock |
| `runner` | Hooded firebrand carrier |
| `horse` | Saddle horse, bridle, stirrups and reins |

`livery.ts` assigns a non-negative metallic fraction, emissive values above one, or a negative surface class in the fourth colour channel. Skin is −1, leather −2, wood −3, hair −4 and horn or bone −5. `mesh.ts` separates faces across material seams. Optional clothing panels use multiples of 16 in this same channel. Both shader passes unpack it through `dressVertex`. A missing panel collapses to a point, so a company shares one mesh per look and detail level. Optional pieces still cost vertex processing and storage. `dress.ts` also has the CPU selector used for previews. The game further varies cloth colour and hems in its vertex shader.

## Posing a character

Call `pose(look, pose, palette, offset)` with a floating-point palette. The offset counts floats. Each joint occupies three contiguous affine rows. The pose driver reuses scratch space between calls. Submit both rider and horse with matching stride, speed, turn and time.

- Use `strideDelta` from `src/sim/core.ts` to increment stride in cycles. `style` zero selects the player. Give other actors stable integer IDs.
- `heading` and `travel` use radians. Heading is absolute and travel is actor-relative. `turn` is signed radians per second. `slopeX` and `slopeZ` are local rise per metre. `scale` is the extra instance scale.
- `ladderY` supplies the actor's height along a raised ladder. `over` blends onto the parapet. During transport, `carrySide` is +1 for a rail on the right shoulder and −1 for the left.
- `bladeTip(look, variant, palette, offset, out)` writes the striking end in character space when it returns true. Add the actor transform before drawing trails. Combat controls the contact interval. The hammer plants at 56% of its cast, the brace and beacon at 42%, ordinary attacks at 60% and arrows release at 80%.

## Check the rigs

Use the project's Node development dependencies and run these commands from the game root. The checks run entirely on the CPU.

```powershell
node --import tsx tools/art/check.mjs
node --import tsx tools/art/contacts.mjs --strict
node --import tsx tools/art/pivots.mjs --strict
node --import tsx tools/art/hooves.mjs --strict
node --import tsx tools/art/actions.mjs --strict
```

For a comparison with the original tree, append `--old=../src/art/index.ts` to the mesh, contacts and hooves commands. The pivots test compares the same revised rig with and without absolute heading. All five checks accept an optional `--out=path.json` in an existing directory. See [the motion study](../../reports/studies/art.md) for methods, measurements and caveats.

## Rebuild the portraits

The eleven interface portraits are transparent 480 × 640 renders of the near meshes. The local renderer uses orthographic projection, area lights, shadow maps, procedural patina and ambient occlusion. Its lighting is independent of the battle renderer.

Regeneration requires Node, the project's `tsx` loader and a WebP-capable Python 3 Pillow build. The supplied portraits are ready for play.

```powershell
node --import tsx tools/art/portraits.mjs work/art/studio
python tools/art/encode.py work/art/studio
```

Inspect `work/art/studio/gallery.png`. For a faster half-size test, pass `--preview` to the Node command in a separate directory. For one update in an existing full-size gallery, append `--only=tor` or another look. After reviewing a full-size gallery, repeat the Python command with `--write` to replace the game portraits. The encoder checks dimensions, transparency and a lossless pixel round trip.

For a pose sheet use `node --import tsx tools/art/inspect.mjs work/art/inspection.png`. The optional next argument is a path to a JSON object with `looks`, `views`, `pose`, output panel sizes `w` and `h`, antialiasing factor `aa` and shadow resolution `map`. A view sets `yaw` and `pitch` in degrees, orthographic height `h` and centre `x`, `y`, `z` in metres. Set `units` to true to preserve gameplay height differences.

## Rebuild the motion comparison

This optional Windows tool needs both source trees, Windows PowerShell with System.Drawing and FFmpeg with libx264. FFmpeg can be on PATH or specified with a single quoted `--ffmpeg=...` argument.

```powershell
node --import tsx tools/art/study.mjs --old=../src/art/index.ts --proof
node --import tsx tools/art/study.mjs --old=../src/art/index.ts
node --import tsx tools/art/study.mjs --sheet
```

The proof samples twelve frames into `work/art/study`. Select other frames with `--frames=5,91,162` in proof mode. The second command writes `reports/studies/art/rig-comparison.mp4` using a single FFmpeg encoding thread. The clip renders at native 720p. Pass `--aa=2` to take two samples per axis. Both panels use the same lights, camera and time. The study omits battle scenery, combat AI and the game shader. Use the gameplay captures to evaluate the live renderer.

The final command makes `reports/studies/art/silhouettes.png` from the current near meshes using two samples per axis. It can run without FFmpeg or the original source tree. Add `--proof` to send a draft to the working directory.
