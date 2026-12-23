[**Play Rainward 3.0**](Rainward-3.0.html)

Open the file in Chrome or Edge. No installation or server is needed. For the fastest start choose **Isengard → Quick siege → Enter battle**. Full siege is the half-hour option. **H** chooses a champion once you have earned 480 renown (340 in Breach, 640 in Full siege). **B** opens the upgrades. **U** toggles sound. [Controls and setup](README.md).

## What shipped

- [Inspect all 18 models](Armoury.html). Drag to turn, press 1–3 for face, armour and full kit, J for an attack and P to freeze. Esc returns to deployment. [Developer.html](Developer.html) opens the game with the F2 picker enabled.
- The eight champions are Rainward originals. The requested film identities of Aragorn, Legolas, Gimli and Gandalf are absent. No film character artwork or models were supplied for adaptation. The cast has new facial geometry, hair, armour, silhouettes and weapon motion. The Uruk shield, pikeman, climber, firebrand and Grâsh have distinct kits. Rusk Reedeye is a new playable Orc bowmaster. [Portrait sheet](evidence/Cast.png) · [Before and after](Field-studies.html).
- [The mirrored battlefield](Field-studies.html#map/descent) keeps the eight-metre change in height. The main ramp bends 18 m towards the centre. Bots crossed the gap and traversed the slope in both directions. Temporary crowding remains.
- Direct player bow hits kill ordinary troops, including armoured troops. Actual shield contact, champions and bosses are exceptions. Liswen’s slide and vault require F and Q. Firing during the slide needs a separate input.
- [The breach](evidence/The-breach.mp4) stays playable through the warning, fracture, blast and entry. Compare [Liswen’s defence](evidence/Across-the-line.mp4) and [Hildred at dawn](evidence/First-light.mp4). All three clips use fixed-step replays and recorded game audio. The clips carry the earlier score. Master, music, effects and mute persist.

- **Character overhaul.** New heads, builds, materials and bearing for all twelve fighters. See the [before-and-after gallery](Cast-gallery.html). The three clips and Field studies were filmed earlier and show the previous characters. In the most crowded retreat the new cast ran at 53 FPS against 56 before.
- **Scene and host.** Rebaked stone, timber and earth, wet relief, moss, grass, siege engines and a fuller storm. Five new enemy types join the assault: goblins, hill clansmen, maulers, bowmen and a troll. See the [siege gallery](Siege-gallery.html). The crowded retreat measured 50 FPS against 53 for the build before it.

- **Conquest and champions.** Isengard's own night, with a resolve bar, raids, omens, deeds and three difficulty levels. Gorvath Ironhide is the third Orc champion. Every champion has twelve upgrades on four paths, kept between battles in the browser. Champions take longer to earn.
- **Music.** An original orchestral and choral score replaces the old four layers and changes with each part of the night. It leads the effects at default settings. It is synthesized, not a recorded orchestra.
- **Motion.** Weapons stay in the hand in every direction of travel, and turns, stops and weapon changes blend. [Before and after](reports/motion/before-after.jpg).

## Performance and limits

The RTX 3050 Laptop GPU ran Chrome 159, WebGL 2, 1080p Balanced with FXAA, seed 137, normal density, live audio and matched cameras. A simplified fuse warning replaced the blurred animation. The 679 ms freeze did not recur in the single final detonation recheck, which measured **56.88 FPS average, 50.34 FPS 1% low, 34.6 ms worst**. The earlier paired 3.0 build recorded 56.89 / 47.01 / 46.7 ms at the open gap, 56.48 / 34.03 / 153.4 ms in retreat and 55.77 / 26.60 / 84.7 ms at dawn. Those last two lows missed the target. Only ignition was retested after the last changes.

Balanced caps fragments, shadow resolution, distant pose updates and detail distance. High adds volume mist, more rubble, larger shadows and longer detail ranges. Army density stayed at 100%. The models are stylized and weapons can intersect in crowds. Calls are synthesized and dialogue is captioned. Changing graphics can restart a battle.

[206 tests passed](reports/verified/release-tests.txt). Full simulation runs took 29:07 for Rohan and 33:35 for Isengard. They used accelerated logic without graphics or sound. Browser play, sound and timing checks were shorter. [Conditions, results and limitations](reports/Results.md) · [Provenance and licences](ASSETS.md).

For rollback, open the unchanged sibling file `..\Rainward-2.0\Rainward-2.0.html`. The new ZIP contains 3.0 and comparison images. Keep the 2.0 directory for live A/B play.
