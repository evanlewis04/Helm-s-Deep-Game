# Rainward · Art, sound and source notes

This private release adapts the supplied Rainward prototype to a new original staging at Helm’s Deep. The setting, place names and factions refer to J. R. R. Tolkien’s fiction. Caelan, Liswen, Durn Brassbound, Ysra, Hildred, Grâsh Blacktusk and the dialogue are original to this adaptation. No actor likeness, extracted film or game asset, purchased asset, or third-party character model was used. The runtime needs no network connection.

## Original work

| Material | Source and method |
| --- | --- |
| Characters, horses and kit | [Art source](src/art/) generates modular meshes, continuous clothing, separate weapons and harnesses, face details and three levels of detail. [Pose code](src/art/motion.ts) drives a joint palette from combat and locomotion state. [Rig notes](tools/art/README.md) explain how to rebuild and check these assets. |
| Portraits | [Eleven local WebP portraits](public/portraits/) use the same hero and infantry meshes with separate studio lighting. [The portrait renderer](tools/art/portraits.mjs) and [encoder](tools/art/encode.py) are included. |
| Masonry and terrain | [The Hornburg](src/render/hornburg.ts), [Deeping Wall](src/render/deeping.ts), [valley](src/render/valley.ts), [masonry](src/render/masonry.ts), [moving props](src/render/gear.ts) and [demolition](src/render/demolition.ts) construct the valley, stronghold, working wall, gate and debris from geometry. |
| Surfaces | [Material baker](tools/forge_materials.py) generates six periodic 1,024² surface pairs from calculated height fields. The [maps](public/maps/) hold colour with roughness and normals with ambient occlusion for rampart stone, flagstone, iron, oak, shale and earth. Colour RGB is sRGB. The roughness alpha, normal XY, ambient occlusion and height are linear. No scanned textures. |
| Lighting and atmosphere | [Shaders](src/render/shaders.ts), [light rig](src/render/light.ts) and [weather](src/render/weather.ts) supply microfacet highlights, [baked visibility and light probes](src/render/irradiance.ts), world-space rain, local surface reflections, directional and torch shadows, height fog and tone mapping. The [lighting study](reports/studies/lighting.md) covers the optional High volume samples, half-float path and fallbacks. |
| Identity and interface | Original [sun device](public/sun.svg), [glyphs](src/ui/glyph.ts), crests, title treatment and [HUD](src/ui/hud.ts). |
| Sound and music | The [mixer](src/sound.ts), [percussion bank](src/audio/bank.ts) and [score](src/audio/score.ts) use Web Audio oscillators, generated noise, timed notes, envelopes, filters, spatial panning and compression. The horn, impacts, wet footfalls, rain, hooves and score are synthesized locally. Dialogue is written for the game and appears as captions. |
| Evidence | [Field studies](Field-studies.html) compares rendered gameplay frames and matching-seed motion samples. The stills compare the supplied release and 2.0. The labelled motion experiments also show intermediate builds. |

The supplied material maps and portraits are ready to use. Regenerating the materials is optional. From a development copy, run `python tools/forge_materials.py` with Python, NumPy, SciPy and a WebP-enabled Pillow installed. It rewrites the images under `public/maps`. To update the shipped game, rebuild the static files and the standalone document afterwards.

## Bundled third-party components

| Component | What ships | Attribution |
| --- | --- | --- |
| Babylon.js 9.40.0 | Tree-shaken browser runtime and post-process code from `@babylonjs/core`. The server build also includes that package’s GLSLang and TWGSL JavaScript and WebAssembly files in [public/gpu](public/gpu/). | The Babylon.js team and credited contributors. [Apache 2.0 text](public/licenses/Babylon-Apache-2.0.md) and [upstream notice](public/licenses/Babylon-NOTICE.md). |
| Cinzel | Latin 500, 600 and 700 from `@fontsource/cinzel` 5.3.1. | © 2020 The Cinzel Project Authors. [SIL Open Font License 1.1](public/licenses/Cinzel-OFL.txt). |
| Barlow Semi Condensed | Latin 400, 500, 600 and 700 from `@fontsource/barlow-semi-condensed` 5.3.1. | © 2017 The Barlow Project Authors. [SIL Open Font License 1.1](public/licenses/Barlow-Semi-Condensed-OFL.txt). |

The standalone HTML embeds the notices under `third-party-notices`. The production server includes the same texts under `/licenses/`. [package-lock.json](package-lock.json) pins the development tools. The downloadable archive excludes the dependency cache, browser profiles, recording programs and intermediate renders.

## Recordings and comparisons

[The continuous gameplay recording](Rainward-2.0-Gameplay.mp4) follows a scripted guard through the Deeping Wall encounter. It includes the HUD, the infantry start and an earned choice through the normal roster. Every live step comes from an input command. The roster pauses simulation as in play. The game mixer was recorded on a second pass using the same commands. The [capture tools](tools/capture/README.md) include the input generator, encoder settings and validation. The [timing study](reports/Performance.html) measures real-time play separately.

All images and footage come from this game, the supplied original or the included asset tools. The side-by-side comparison labels use rendered lettering from installed typefaces. The recording tools and system font files are not distributed. The standalone game embeds the licensed typefaces listed above. No streaming music, voice recordings, video clips or external art packs are used.
