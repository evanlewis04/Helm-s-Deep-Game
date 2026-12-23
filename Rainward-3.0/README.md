# [Play Rainward 3.0](Rainward-3.0.html)

Open **Rainward-3.0.html** in desktop Chrome or Edge. The single file contains the game, textures, typefaces, music and effects. It runs offline with WebGL 2. If you downloaded the ZIP, extract it first. Keep hardware acceleration enabled.

For a first look, choose **Quick siege** and **Enter battle**. Pick **Isengard** to storm the fortress in Conquest or **Rohan** to hold the wall. Stay clear of the warning ring and the stonework directly above it. You keep control as the wall falls. A Quick siege runs through all seven phases in about 6–9 minutes. A Full siege takes about half an hour.

## Playing

Start as a guard or choose a shield, pike or climber for the assault. Follow the gold marker and fight near the current order. Earn renown as infantry, press **H**, then choose a champion. The first costs 480 renown in a Quick siege, 340 in Breach and 640 in a Full siege. If your champion falls, the next one costs 40% less. Isengard has Grâsh, Rusk and Gorvath. Rohan has Caelan, Liswen and Durn. Ysra and Hildred join Rohan at dawn.

**Conquest** is Isengard's own night, and the Hornburg can fall. A bar shows how much resolve Rohan has left. Orders you win, stores you raid and captains you fell bring it down. Orders you lose give a little back. Break it completely at the great hall or on the field at dawn and the fortress is yours. If the last order at dawn ends with any resolve left, Rohan holds.

Chronicle follows the fall of the wall and the ride-out. In a longer Chronicle siege, Rohan always holds at dawn. Your own victory is not guaranteed: on either side you must help secure 45% of the pre-dawn orders. The HUD counts them as Stands for Rohan and Raids for Isengard. The three-to-five-minute Breach game is decided by orders. In What If the wall can survive and either side can take the battle.

| Action | Controls |
| --- | --- |
| Move, turn, change view | WASD, mouse or arrow keys, V |
| Sprint or gallop, dodge | Shift, Space |
| Strike or shoot, guard or aim | Left click or J, right click or K |
| Switch bow and melee when available | R |
| Special ability, regroup | Q, F |
| Use a ladder, raise or repel it, work an objective | E or hold E at the prompt |
| Drop from an open parapet | Shift + E |
| Map, earned roster, upgrades, mount or dismount when available | T, H, B, M |
| Mute, pause and settings | U, Esc or P |

With **Liswen**, face down the wall stairs and press **F** to slide. Aim and fire yourself. Face a line of enemies and press **Q** to vault. With **Rusk**, press **Q** for four seconds of faster draws. A physical shield can intercept an arrow. Flank the shield or aim above it. A direct player bow hit kills ordinary troops through armour. Champions, bosses, magic and AI shots use separate rules.

Audio starts on input. Set master, music and effects separately in Settings. Sound and preferences persist when browser storage is available. Pausing or leaving the tab suspends play. Resume from the pause menu. Set graphics before entering battle, since changing renderer, preset or antialiasing reloads the page and can restart the match. There is no mid-battle save.

## Champions, raids and omens

Every champion has twelve upgrades on four paths: weapon, body, special and raiding (duty for Rohan). Fighting as a champion earns experience, and each new rank buys one upgrade. Press **B** in battle or open Champions on the title screen. Upgrades are kept between battles in this browser and can be refunded at no cost.

Stores, banners, war chests and a lock-up stand around the fortress. Hold **E** beside one. Isengard raids them: burning the arrows silences Rohan's bowmen, firing the stores hurts the guards nearby, and freed captives fight beside you. Rohan can save them before the host arrives.

Each battle started from the title has its own seed, an omen that changes the rules a little, and three deeds that pay extra experience. Choose Story, Soldier or Warlord for the difficulty.

## The assault

| Enemy | What to expect |
| --- | --- |
| Raider, pikeman, climber | The original line, now with mixed weapons, shield paint, hides and cloth |
| Fen goblin | Small, quick and light-hitting. Climbs fast |
| Hill clansman | Slow two-handed blows and no shield |
| Uruk mauler | Heavy armour, staggers a guard, stays off the ladders |
| Orc bowman | Shoots from the grass until the wall opens |
| Hill troll | Waits by the engines, then comes through the breach. Ordinary cuts do not interrupt it. Step out from under the club, parry it or use a hammer blow |

## Inspect or deploy anyone

The [siege gallery](Siege-gallery.html) shows the rebuilt scene and the new enemy types. The [cast gallery](Cast-gallery.html) compares every fighter with the first 3.0 build.

- [Open the Armoury](Armoury.html). Left and right arrows change fighter. Drag to rotate, wheel to zoom, **1 / 2 / 3** for face, armour or full kit. **J** loops attacks, **P** pauses the pose, **R** resets the view, **V** calls up the next soldier of an infantry type, **F4** hides controls. **Esc** returns to the picker with that fighter selected. Hildred appears on foot in the viewer.
- [Open developer mode](Developer.html), press **F2** and select company, fighter, phase and spawn. **Deploy** starts a new battle. Try **The lantern run** for the live explosion. **The broken wall** begins with the gap open. **First light** starts at the riders. **F3** toggles the meter, **F4** the HUD and **F6** takes over a seeded replay.
- [Browse Field studies](Field-studies.html) for side-by-side views, a wipe slider, motion frames and videos with game audio. Keep the extracted gallery, tools, dist, reports and evidence folders together. The main game works by itself.

## Local server and source

Double-click **Play.cmd** for the packaged local server when Node.js is available. It binds to [127.0.0.1 on port 4184](http://127.0.0.1:4184/) and falls back to the offline page if Node is absent. Use `Play.cmd --debug` for the picker or `Play.cmd --offline` for the single file. The server build includes the optional WebGPU backend. The measured configuration is WebGL 2, Balanced, FXAA at 1920 × 1080.

For development, use a current Node.js 22 release with npm. Run these in the extracted project folder. Installation requires access to the package registry or a populated npm cache.

```powershell
npm ci
npm run check
npm test
npm run test:art
npm run build
npm run portable
npm start
```

Use `npm run dev` for the source server with the production server stopped. In a second terminal, `npm run test:browser` uses installed Chrome against the running local game. `node tools/book/check.mjs` checks the gallery offline. Some test and recording tools refresh the evidence files. Run them in a working copy if you need the original measurements.

[Short handoff](HANDOFF.md) · [Test record](reports/Results.md) · [Art and audio sources](ASSETS.md) · [Build status](STATUS.md)
