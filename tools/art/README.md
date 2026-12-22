# Character art

All eight characters, their equipment, the mount, rigging, pose logic and insignia are original procedural assets authored for Rainward. No external model, photograph, film frame, texture, motion capture, voice or actor likeness was used. The character meshes live in `src/art`. Each model is generated once for each of three detail levels. Positions are in metres, with positive Y up and positive Z forward.

The eight portrait images in `public/portraits` are local renders of the highest-detail gameplay meshes. The two infantry portraits show the player crest. The studio renderer uses custom orthographic rasterization, area-light shadow maps, procedural patina and ambient occlusion. Its studio lighting differs from the real-time battle. These portraits are interface art, separate from gameplay captures.

## Rig and variants

Infantry use stable actor numbers to choose a helmet, mantle length, shield shape and bearing. Actor zero alone wears the silk comb. All choices share the same mesh and 24-joint palette. The upper and lower mantle panels meet at a continuous hinge. The bow tips travel with the bow and share a single moving nock.

For weapon effects call `bladeTip(look, variant, palette, offset, out)` after `pose`. The offset is measured in floats. A true result writes the striking end to `out.x`, `out.y` and `out.z` in character space. Apply the actor's world transform before drawing. The function selects the active axe for Vark or the upper bow limb for a bash. Combat code controls the sampling interval.

## Rebuild the portraits

Playing the game uses the supplied images directly. Regeneration is optional developer work. It requires the project development dependencies, Node with the included `tsx` loader, and Python 3 with a WebP-capable Pillow build. In PowerShell from the game directory, choose a scratch directory for the intermediate files.

```powershell
node --import tsx tools/art/portraits.mjs ./work/portrait-studio
python tools/art/encode.py ./work/portrait-studio
```

Inspect `work/portrait-studio/gallery.png`. Add `--preview` to the Node command for a faster half-size proof. To refresh one character in an existing full gallery, append a role such as `--only=tor` to the Node command. To replace the eight game portraits after a full-resolution render, rerun the Python command with `--write`. The encoder checks the dimensions, transparency and lossless pixel round trip.

## Check the meshes

Run `node --import tsx tools/art/check.mjs` from the game directory. This tests stream lengths, finite values, normals, joint and index ranges, planted feet at rest, the far triangle budget, deterministic pose output and palette boundaries. It also checks weapon reach and height at the strike event, the hammer's second grip and mounted sword clearance against a bridle proxy. It samples the rig independently of the renderer. See the main game notes for gameplay and GPU testing.
