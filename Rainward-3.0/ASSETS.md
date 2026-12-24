# Rainward 3.0 · Art, music and attribution

This private project extends the supplied Rainward 2.0 game. The setting, place names and factions refer to J. R. R. Tolkien’s fiction. The supplied project is the source for the setting, characters and game systems. The third-party software and typeface licences below cover their respective components. They do not grant rights to the fictional setting or film imagery.

## Characters and reference material

The playable champions are Caelan, Liswen, Durn Brassbound, Ysra, Hildred, Grâsh Blacktusk and the new Orc bowmaster Rusk Reedeye. Their names, faces, clothing, painted devices, weapons and movements are original to Rainward. The roster retains its own identities. The release contains no film character models, actor likenesses, traced insignia, movie stills, soundtrack extracts or recorded film dialogue.

The visual research covered broad costume construction, such as how padding, mail, leather and plates overlap and where rain and abrasion catch edges. [Wētā Workshop’s production gallery](https://www.wetaworkshop.com/projects/the-lord-of-the-rings-the-two-towers/gallery) and the costume reference pages for [Aragorn at Helm’s Deep](https://www.alleycatscratch.com/lotr/Human/Aragorn/TTT/TTTBattle.htm), [Legolas](https://www.alleycatscratch.com/lotr/Elf/Legolas.htm), [Gimli](https://www.alleycatscratch.com/lotr/Dwarf/Gimli.htm) and [Gandalf](https://www.alleycatscratch.com/lotr/Wizard/Gandalf/White.htm) are external reading. Their images are not included or fetched by the game.

| Part | Source and method |
| --- | --- |
| Fighters and horse | [Mesh library](src/art/), [face modelling](src/art/visage.ts), [Orc heads](src/art/orc.ts), [helmets](src/art/orcHelm.ts), [marshal](src/art/marshal.ts) [bowmaster](src/art/reedeye.ts), [goblin, clansman, mauler, bowman and troll](src/art/brood.ts) and their [weapons](src/art/arsenal.ts). [Clothing groups](src/art/dress.ts) give each soldier one weapon, paint and helm from a set. Geometry, vertex colours and materials are built in code. The [motion system](src/art/motion.ts) poses a 24-joint palette from the current action and gait. Each body has three detail levels, and line soldiers have a lighter close mesh. [Builds](src/art/physique.ts) set each figure’s girth, [baked shading](src/art/bake.ts) adds contact shadow and wear, and [fibre heights](src/render/fibres.ts) supply weave, hide, skin and steel grain. [Before-and-after gallery](Cast-gallery.html). |
| Portraits | [Eighteen 480 × 640 WebPs](public/portraits/) rendered from the playable meshes with an orthographic studio light and ambient occlusion. The [renderer](tools/art/portraits.mjs) writes RGBA and the [encoder](tools/art/encode.py) checks a lossless round trip. [Cast sheet](evidence/Cast.png). |
| World | [Roads](src/sim/roads.ts), [field](src/sim/field.ts), [valley](src/render/valley.ts), [Hornburg](src/render/hornburg.ts), [Deeping Wall](src/render/deeping.ts), [gear](src/render/gear.ts), [siege engines](src/render/siege.ts), [turf](src/render/grass.ts) and [demolition](src/render/demolition.ts). The fort, ladders, masonry and moving props use procedural geometry. |
| Surface maps | Texture pairs for rampart stone, flagstone, iron, oak, shale and earth, plus one shared close-up grit map. All but iron were rebaked for the scene upgrade. [The baker](tools/forge_materials.py) calculates periodic height fields. [Maps](public/maps/) pack sRGB colour, linear roughness, normal data and ambient occlusion. No scans. |
| Rain and fire | [Materials](src/render/shaders.ts), [light rig](src/render/light.ts), [visibility and irradiance](src/render/irradiance.ts), [weather](src/render/weather.ts) and [breach effects](src/render/rupture.ts) use calculated lighting, fog, surface highlights, embers and debris. |
| Interface | Rainward’s [sun emblem](public/sun.svg), [glyphs](src/ui/glyph.ts), roster, [Armoury](src/ui/armoury.ts) and [Field studies](Field-studies.html). |
| Score | An original suite of 20 cues, written for this version. [Arrangement](tools/audio/score.py) and [synthesis](tools/audio/orchestra.py) generate it with separate themes for Rohan and Isengard. [The mixer](src/audio/music.ts) follows [the battle](src/audio/score.ts). No sample library, MIDI file or soundtrack was imported. |
| Effects | [Foley synthesis](tools/audio/foley.py) produces a 35.42-second sheet of 21 cuts. [Cut points](src/audio/cuts.ts), [instrument bank](src/audio/bank.ts), [voice budget](src/audio/voices.ts) and [Web Audio mixer](src/sound.ts) combine it with live synthesized effects. Voices are wordless calls. Dialogue is original text on screen. |
| Evidence | The gallery uses Rainward 2.0 and 3.0 renders. The recordings use [fixed-step game captures](tools/audio/studio.mjs) and a matching pass through the game’s audio graph. [Encoding and checks](tools/audio/mux.mjs) use FFmpeg. No external backing track. [Timing and test limits](reports/Results.md). |

## Included components

| Component | Licence and files |
| --- | --- |
| Babylon.js 9.40.0 | The Babylon.js team and contributors. [Apache License 2.0](public/licenses/Babylon-Apache-2.0.md) and [upstream notice](public/licenses/Babylon-NOTICE.md). The server distribution includes the package’s [GLSLang and TWGSL loaders and WebAssembly](public/gpu/) for the optional WebGPU backend. |
| Cinzel, Fontsource 5.3.1 | Latin weights 500, 600 and 700. © 2020 The Cinzel Project Authors. [SIL Open Font License 1.1](public/licenses/Cinzel-OFL.txt). |
| Barlow Semi Condensed, Fontsource 5.3.1 | Latin weights 400, 500, 600 and 700. © 2017 The Barlow Project Authors. [SIL Open Font License 1.1](public/licenses/Barlow-Semi-Condensed-OFL.txt). |
| Microsoft WebView2 1.0.4314.35, Windows app only | © Microsoft Corporation. [BSD-style licence](tools/app/lib/LICENSE.txt). The two DLLs carry Microsoft's signature and were copied from another program on this computer. The app icon was drawn for Rainward: [icon](tools/app/icon.svg). |

The standalone HTML embeds notices in `third-party-notices`. The server ships the same texts in `dist/licenses`. The [lockfile](package-lock.json) records the development dependencies. Browser binaries, FFmpeg, Python packages, npm caches and temporary captures are excluded from the archive.

## Rebuilding generated assets

These optional commands replace generated files. Work in a source copy after installing the Node dependencies. Use Python with NumPy, SciPy and WebP-enabled Pillow. For audio, put an FFmpeg executable with libopus on PATH or set the FFMPEG environment variable to its path.

```powershell
node --import tsx tools/art/portraits.mjs work/portraits
python tools/art/encode.py work/portraits --write
python tools/forge_materials.py
python tools/audio/score.py
python tools/audio/foley.py
npm run build
npm run portable
```

The shipped HTML already contains all playable assets.
