# Rainward · Art, sound and source notes

Greywake, its armies, cast, crests and dialogue were created for this private prototype. The brief supplied descriptions and links. It contained no model, image, film clip or audio file. The game and studies use original material, with the runtime and typefaces credited below. There are no external asset requests during play.

## Original work

| Material | Source and method |
| --- | --- |
| Characters, horses and kit | [Art source](src/art/) generates modular meshes, continuous clothing, separate weapons and harnesses, face details and three levels of detail. [Pose code](src/art/motion.ts) drives a joint palette from combat and locomotion state. [Rig notes](tools/art/README.md) explain how to rebuild and check these assets. |
| Portraits | [Eight local WebP portraits](public/portraits/) use the same hero and infantry meshes with separate studio lighting. [The portrait renderer](tools/art/portraits.mjs) and [encoder](tools/art/encode.py) are included. |
| Masonry and terrain | [Fortress](src/render/fortress.ts), [masonry](src/render/masonry.ts), [moving props](src/render/gear.ts) and [demolition](src/render/demolition.ts) construct the valley, stronghold, working wall, gate and debris from geometry. |
| Surfaces | [Material baker](tools/forge_materials.py) generates six periodic 1,024² surface pairs from calculated height fields. The [maps](public/maps/) hold colour with roughness and normals with ambient occlusion for rampart stone, flagstone, iron, oak, shale and earth. No scanned textures. |
| Lighting and atmosphere | [Shaders](src/render/shaders.ts), [light rig](src/render/light.ts) and [weather](src/render/weather.ts) supply microfacet highlights, sky and ground bounce, surface reflections from the sky model, a moving shadow map, nearby flame lights, height fog, weather layers and a graded half-float scene. |
| Identity and interface | Original [sun device](public/sun.svg), [glyphs](src/ui/glyph.ts), crests, title treatment and [HUD](src/ui/hud.ts). |
| Sound and music | [Sound code](src/sound.ts) uses Web Audio oscillators, generated noise, timed notes, envelopes, filters, spatial panning and compression. The horn, impacts, wet footfalls, rain, hooves and score are synthesized locally. Dialogue is written for the game and appears as captions. |
| Evidence | [Field studies](Field-studies.html) compares rendered gameplay frames and matching-seed motion samples. The pictures document interim builds. The separately delivered gameplay recording is described below. |

The supplied material maps and portraits are ready to use. Regenerating the materials is optional. From a development copy, run `python tools/forge_materials.py` with Python, NumPy, SciPy and a WebP-enabled Pillow installed. It rewrites the images under `public/maps`. To update the shipped game, rebuild the static files and the standalone document afterwards.

## Bundled third-party components

| Component | What ships | Attribution |
| --- | --- | --- |
| Babylon.js 9.40.0 | Tree-shaken browser runtime and post-process code from `@babylonjs/core`. The server build also includes that package’s GLSLang and TWGSL JavaScript and WebAssembly files in [public/gpu](public/gpu/). | The Babylon.js team and credited contributors. [Apache 2.0 text](public/licenses/Babylon-Apache-2.0.md) and [upstream notice](public/licenses/Babylon-NOTICE.md). |
| Cinzel | Latin 500, 600 and 700 from `@fontsource/cinzel` 5.3.1. | © 2020 The Cinzel Project Authors. [SIL Open Font License 1.1](public/licenses/Cinzel-OFL.txt). |
| Barlow Semi Condensed | Latin 400, 500, 600 and 700 from `@fontsource/barlow-semi-condensed` 5.3.1. | © 2017 The Barlow Project Authors. [SIL Open Font License 1.1](public/licenses/Barlow-Semi-Condensed-OFL.txt). |

The standalone HTML embeds the notices under `third-party-notices`. The production server includes the same texts under `/licenses/`. [package-lock.json](package-lock.json) pins the development tools. The downloadable archive excludes the dependency cache, browser profiles, recording programs and intermediate renders.

## Gameplay recording

`Rainward-Gameplay.mp4` is an 87-second edit from the release build. It follows an automated player. It contains real browser frames, including the HUD and earned hero selection. There are cuts between locally deployed encounters. The controller sent ordinary movement, attack and interaction inputs to the simulation. It used a gentler camera turn rate for recording. The hero menu was opened and choices made through the game's interface. The individual deployments include both soldier and hero starts.

| Start | Encounter |
| --- | --- |
| 00:00.00 | First watch over the valley |
| 00:06.00 | An Ash infantryman climbs to the parapet |
| 00:16.20 | A Guard infantryman earns a change to Kesh |
| 00:25.13 | Kesh vaults across opponents |
| 00:28.47 | An Ash guard shields the courier from an incoming arrow |
| 00:35.47 | A Guard bow aims at the lantern |
| 00:40.77 | The blast opens the wall. The Guard contests the standard and earns Tor |
| 01:01.53 | Serin joins the mounted sortie |
| 01:16.03 | The ridge riders arrive at the ford |

The capture advances one game tick per image, 30 ticks per second. Opening a hero roster pauses the battle. Each picture pass has an audio pass through the live game mixer on the same seed with the same inputs. All nine runs ended in matching states. The slowest scheduled audio command was 53.3 ms late. This measures when the recorder issued an input. Sound playback can have its own latency.

The edit uses cuts, fades at the start and end of the reel, short audio fades and gain adjustment. The [edit list](reports/Gameplay-edit.json) records frame ranges. The [capture log](reports/Gameplay-checks.json) includes the two-pass checks, media information and file digest. [Recording instructions](tools/capture/README.md) cover the main reel and the [matched HUD comparison](Field-studies.html#signals). The [browser timing reports](reports/Results.md) measure the game running in real time without capture.

The [reference board](Field-studies.html) links the five design and development resources from the brief and describes what was applied. No footage, actor likenesses, character models, dialogue recordings or music from a film were used.
