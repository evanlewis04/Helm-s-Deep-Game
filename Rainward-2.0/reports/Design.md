# Design and evidence

[Play](../Rainward-2.0.html) · [Matched views](../Field-studies.html) · [Motion](../Field-studies.html#turning) · [Kits](../Field-studies.html#marshal) · [Measured performance](Measurements.md)

## Start on the wall

The original game already had a timed battle, a command replay, ankle and hand transforms, ladders, two sides and a complete siege. We kept the 30 Hz simulation and Babylon.js rendering architecture. [Building Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra) and [Astra’s inspection workflow](https://developers.openai.com/blog/how-to-build-games-with-astra#give-astra-a-way-to-inspect-and-play) informed the small playable test and the inspection hooks. The first checkpoint was a 25-second defence and assault around the west landing, with the normal HUD, ladder, lamp and close fighting. A direct deployment made it possible to change one thing and rerun the approach.

The early [independent playtest](studies/playtest.md) documents bugs caught during that work. Among them were a blocked gate, a changing blast edge, bodies appearing beside the player and a misleading climbing prompt. The release adds a separate concern for the supporting hand. A guard using the ladder fork commits to the push. Starting a swing suspends that work. The tool follows the rail while the rear pair of carriers lets go overhead and the front pair raises it into place. A fifth approach lets a neighbouring company crest while the player works the main hook.

## Wet stone at night

The new wall has a deep body, separate coping blocks, bevels and chipped courses over a darker recessed bed. Runoff follows height and ledges. The breach removes the solid span, reveals a rough inner section and leaves debris on both sides. A smaller walkable profile keeps the stones from turning into invisible steps. Relief at dawn uses a graded road and ridge, layers of pine, crags, camps, changing rain and fog, and a column descending real sloped ground.

[Ground materials](../tools/forge_materials.py) pack base colour and roughness in one texture and normal, ambient visibility and height data in another. Colour is decoded from sRGB. The other channels are linear. A microfacet term uses separate material responses for wet stone, wood, fabric, leather, bone, hair, skin and iron. The model follows observations about surface porosity and puddles in [Lagarde’s wet material study](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/). Rain streaks, drifting vapour, distant haze and local splash rings give separate distance cues, drawing on [Tatarchuk’s rain rendering work](https://advances.realtimerendering.com/s2006/Tatarchuk-Rain.pdf#page=7) and [Lagarde’s rain breakdown](https://seblagarde.wordpress.com/2012/12/27/water-drop-2a-dynamic-rain-and-its-effects/).

Two sky visibility and bounce grids cover the intact and broken fortifications. They are baked on load, and feed both characters and scenery. Eight nearby lamps contribute direct light. Two project contact shadows from a capped set of fighter volumes. Directional shadows move in texel steps. A half-float colour target feeds the exposure pass. Exposure follows the approach of dawn. A lamp entering the frame cannot set it. Balanced uses height fog. High samples the directional shadow volume six times per sight line. See the [lighting tests](studies/lighting.md) for the underlying measurements, limitations and sources.

| Matched experiment | Observed cost and visual result | Decision |
| --- | --- | --- |
| [Courtyard reflection](../Field-studies.html#court) | The planar pass gave a sharper reflection. The moving ripples and shallow viewing angle already broke it up. The mirrored pass cost about 1.9 ms in this shot. | Keep the local probe and moving highlights. |
| [Height tracing beside the ladder](../Field-studies.html#joints) | Ten layers gave extra joint relief at close range, for about 0.5 ms in this shot. Modelled edges account for the visible profile. | Keep normal maps and geometry. |
| [Fog and local light](studies/lighting/mist.json) | Six depth samples added 1.65 ms on the test wall and 1.06 ms at the ridge. The clearest difference was through backlit mist. | Keep those samples on High. Retain nearby contact shadows on Balanced. |

## Motion and edge stability

[Turning comparison](../Field-studies.html#turning) · [Timing data](studies/smoothing-time.json) · [Camera comparison](../Field-studies.html#distance)

The turning test plays the same ticks and turns toward the wall, then across the landing. The top row contains each full view. Watch the outlined regions below at 1080p for a one-to-one crop. FXAA softens some fine armour and masonry lines. It takes much of the crawl out of ropes and rails. Four-sample MSAA retains more edge detail, with some movement left on fine surface highlights and rain. The modes are mutually exclusive.

| GPU time, mean of two pass medians | Off | FXAA | 4× MSAA |
| --- | ---: | ---: | ---: |
| Field, 150 ticks | 7.54 ms | 7.85 ms | 10.16 ms |
| Wall, 120 ticks | 8.45 ms | 8.83 ms | 11.60 ms |

The six passes ran in forward and reverse order. The release uses FXAA by default and exposes Off and 4× MSAA. The [Babylon temporal pipeline](https://doc.babylonjs.com/features/featuresDeepDive/postProcesses/TAARenderingPipeline) relies on stable history. The game has no reliable prior deformation or motion vectors for its independently animated crowd, cloth and rain. Temporal accumulation and temporal upscaling remain untested. The current game has no temporal filter history. Neither comparative footage nor query durations establish live FPS.

## Visible fighters and shadows

The [art study](studies/art.md) includes mesh counts, silhouette references and contact measurements. Three assault builds use different skulls, brows, nasal bridges, bites, teeth, ears, scars and skin tones. Helmet openings preserve the brow and jaw. A shield and heavy chest, a high pike and a rope with a hooked blade distinguish the roles from above. The named characters have their own gear and motion. All are original. [Try the kits](../Field-studies.html#marshal).

Near the camera, rigged actors carry the highest geometry and pose detail. At range, lower mesh tiers and staggered pose sampling reduce work. [GPU Gems on animated crowds](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering) and [Babylon thin instances](https://doc.babylonjs.com/features/featuresDeepDive/mesh/copies/thinInstances) informed the use of batched role geometry. Combat simulation has a separate near and reduced-rate population. Decorative formations use the distant rendering path and have no combat state. The timing reports never add that scenery to either AI count.

| Experiment | Wall | Breach | Ridge | Decision |
| --- | ---: | ---: | ---: | --- |
| [CPU pose updates](studies/poses.json), all → staggered | 8.37 → 6.61 ms | 8.95 → 6.34 ms | 14.58 → 10.84 ms | Keep staggered poses outside the nearest ranks. |
| [GPU shadow passes](studies/shadows-time.json), full → medium casters | 14.83 → 14.91 ms | 16.73 → 15.93 ms | 14.52 → 13.82 ms | Keep the near visible models. Use medium shadow meshes on Low and Balanced, full casters on High. |

The [shadow comparison](../Field-studies.html#shadows) uses the same visible ranks on both sides. The dense breach cut the mean submitted geometry in this experiment from about 4.59 M to 2.58 M triangles. Switching the caster list uses separate batches for shadow-only geometry. See [Babylon’s render-target API](https://doc.babylonjs.com/typedoc/classes/babylon.rendertargettexture) for the layer-mask behaviour. There was no clear wall-time saving in that experiment.

A separate [face-culling study](studies/facing-time.json) at 1.8× density moved the mean of pass medians from 13.12 to 9.97 ms of GPU time at the breach and from 14.18 to 9.45 ms in close contact. The [pixel comparison](studies/facing-pixels.json) exposed small differences at joints. Turned elbows and interpenetrating gear can still reveal seams. The release keeps culling for closed character surfaces. These timings come from different development trials and cannot be added together.

## Combat and getting through crowds

The [Sucker Punch combat postmortem](https://blog.playstation.com/2020/11/25/honoring-the-blade-the-lethality-contract-and-combat-balance-in-ghost-of-tsushima/) and [melee enemy design article](https://www.gamedeveloper.com/design/enemy-design-and-enemy-ai-for-melee-combat-systems) informed the work on timing, interruption and readable threats. The game keeps a committed windup through the first locomotion tick. A warning can indicate a nearby swing, an arrow or a threat to the courier. A protected strike goes through the guard’s normal rules. A well-timed guard creates a short counter window for Caelan. The game shows credit for successful actions. Holding a position gives a short watch after taking part.

The first recovery test let the axe champion erase much of the damage taken. [Prototype](studies/rush-prototype.json) and [capped trials](studies/rush.json) document the change. Only damage actually removed can feed the recovery. A use has five seconds and a 72-point ceiling. Regrouping cancels the remaining benefit.

The campaign probes found two distinct path failures. A low soldier at the causeway rounded to a cell on the deck above. Separately, after the breach the movement field still sent infantry toward a ladder that the company queue had stopped accepting. The closest-cell check now uses the same step limit as locomotion. The company route only includes ladders when the formation can use them. The player retains ladder access after the blast.

Contesting a banner departure changes how the next escort forms. A soldier already there can take the banner. Fresh escorts seek clear staging ground away from the player. [Historical incidents and routes](studies/routes-trial.json) and [the four reruns](studies/campaign-checks.json) quantify this. A crowded post can still slow movement, particularly around the keep. Repeated samples of blocked intent include legitimate waiting in a formation. The report keeps the hotspot and the number still far from their destination.

