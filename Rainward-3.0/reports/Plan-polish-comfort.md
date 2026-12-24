# Polish and comfort

Plan items 6 and 7: what was built, how it works and what was checked.

## 6. Polish

- **Sparks and fire.** Sparks are thin streaks that fly from the point of contact, cool and fall. Fire, glow and smoke no longer show a hard edge where they meet stone or grass.
- **Dawn.** Warmer light from the horizon, a gold haze toward the sun, and more contrast as the storm clears. The night looks as it did.
- **What a fight leaves.** The dead stay where they fell instead of sinking after a few seconds: up to 96 on High, 62 on Balanced and 26 on Low. Spent arrows stay in stone, timber and earth, and fire leaves burnt ground. At most three bodies lie in one heap, and a blown wall takes what lay on it. Nobody trips over a body, and nothing in the battle depends on them.

## 7. Comfort

### Automatic quality and resolution

- Quality has a new first choice, **Automatic**. It starts from the name of the graphics chip. If the picture stays slow for about half a minute with the resolution already at its lowest, it picks the next lower quality. If the chip has been nearly idle for two minutes, it picks the next higher one, but never one that has failed here before.
- A new quality is taken up between battles, never during one.
- The resolution still answers at once, as before. That is what holds the frame rate within a battle.
- Someone who had chosen a quality other than the default keeps it.

### Keys and controller

- Controls › **Change keys**. Each action has up to two keys or mouse buttons. A key that is already in use changes places, and no action can be left without one. Prompts, tips and the field guide name the new keys.
- A standard controller works in battle and in every page except the Armoury viewer. Prompts change to its buttons when it is touched. If it is unplugged in battle, the game pauses.

| Controller (Xbox names) | Action |
| --- | --- |
| Left stick, right stick | Move, look |
| RT, RB, LT, LB | Strike, heavy blow, guard, special |
| A, B, X, Y | Dodge, regroup, use, switch weapon |
| Left stick click, right stick click | Sprint, camera distance |
| D-pad up, right, down, left | Champions, upgrades, mount, map |
| Menu | Pause |

### Save and resume

- A battle is put away when you pause, leave or close the page, when your champion gains a rank, and at least every 75 seconds of play. The title then offers **Resume battle**. One battle is kept. Starting another ends it, and it pays what it still owed.
- Changing graphics in the middle of a battle now continues that battle instead of restarting it.
- The whole battle is written down: every fighter, order, arrow in flight and the state of the dice. It is about 150 to 310 KB.
- A stored battle is tried out before it is used. One that is damaged, or from a version it no longer fits, is dropped, and the title returns to normal. Experience already earned is stored apart and is not lost.

## Where it lives

- `src/sim/aftermath.ts` bodies, arrows and burns. `src/render/company.ts` and `weather.ts` draw them.
- `src/render/quality.ts` chooses the quality, `pace.ts` the resolution.
- `src/bindings.ts` keys and wording, `src/pad.ts` controller, `src/input.ts` both.
- `src/sim/snapshot.ts` writes and reads a battle, `src/ui/keep.ts` stores it. A new class in the battle must be added to the list at the top of `snapshot.ts`, or saving fails its tests. Raise `SNAPSHOT` when old saves would no longer play correctly. A function stored inside a battle object cannot be saved.

## What was checked

- **Tests.** All 364 pass, 37 of them new.
- **Saving.** A full siege for each side was saved and restored about every two minutes, 14 and 15 times. Each ended with the same clock, dice and kills as the siege never saved. Shorter runs do the same from every phase. A save took about 10 to 40 ms on a busy computer, so it can cost a frame or two.
- **In Chrome.** Saved battles, changed keys and a simulated controller pass in the offline file. The full page check plays both sides with real key presses.
- **Frame rate.** RTX 3050 at 1080p: 56.6 FPS on average in the breach and the retreat on High, the limit of the test browser. 1% lows were 36 to 39. Earlier builds had 52 to 53 in other runs, and the two were not compared side by side.
- **Fixed on the way.** Choosing a champion very soon after opening the page could pause the battle instead. That fault was older than this work.

## Not checked

- A physical controller, and how the rumble feels.
- The automatic change of quality during real play on a weak chip. Its rules are tested, and the first choice was seen on the RTX 3050.
- Firefox and Safari. Edge was not tried with this build.

## Still open: pauses

These were left for later on purpose. They have since been investigated: [The freezes in Chrome](Freezes.md).
