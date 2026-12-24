# Plan: varied nights, combat that needs skill, readable crowds

Three goals, each with a check that can be measured. All three are built. This page was corrected afterwards to describe what is in the game.

| Part | Goal | Done when |
|---|---|---|
| 1. Varied nights | No two nights ask for the same siege | 20 seeds of one side and length give at least 15 different order sequences, every route and branch is reached, and no order is unreachable |
| 2. Combat | Skill decides the fight | A script that only holds attack loses most Warlord nights, and one that guards, dodges and uses heavy blows wins clearly more |
| 3. Crowds | You can always find your fighter | At the inner gate with 10+ bodies near, the player is visible or outlined in every sampled frame |

Rules that hold throughout:

- The simulation stays deterministic. Everything random comes from the match seed, in its own stream.
- `saga` nights (every battle started from the title) get the varied orders. Bare debug matches keep the fixed list, so they remain a stable reference for tests and benchmarks.
- Old saves keep working.

---

## 1. Varied nights

New file `src/sim/night.ts`. `Director` asks it for orders instead of building one fixed list.

### 1a. The host's plan (drawn from the seed, shown on the title screen)

| Plan | Wall phase | Retreat |
|---|---|---|
| **Ladders and hooks** | Most orders on the ladders, including the west hook | Refuge road |
| **Iron and ram** | Ram crews, gate and causeway | The gate and Linden court |
| **Fire and knives** | Pitch stores, the culvert watch, wounded, arrow supply | The cloister and the flank |

Each phase has fixed anchors that the story needs (first ladder, last ladder, the horn, the last door, the ford) and open slots filled from a weighted pool. A place is never asked for twice in a row. The number of orders in a phase does not depend on the plan, so the 45% goals and the resolve stake stay fair.

### 1b. New kind of order: the hunt

A named enemy comes to the marker. One side must bring them down, the other must keep them alive until time runs out. Up to one hunt in a phase, two or three a night. The hunted can be Grâsh, a troll or a lieutenant for Isengard, and Durn, Liswen or a lieutenant for Rohan.

### 1c. Results that carry forward

| What happened | What changes |
|---|---|
| Lantern stopped | The wall does not blow yet. One more order follows: **dig out the second charge**. Win it and the wall stands, and the siege turns to the gate. Lose it and the wall blows late. The charge is hauled up at the spillway parapet, outside the part of the wall that falls |
| Lantern delivered | The breach route, as today |
| Gate lost before the retreat | The retreat is fought inside: hold the court instead of the gate |
| Most ladder orders won or lost | The lantern bearer gets a smaller or a larger escort |
| Colours recovered or stolen | That army's fallen return 10% sooner for the rest of the night |
| Guards brought home | More riders in the sortie |

Each one is announced and listed on the pause and result screens under "How the night turned".

### 1d. Captains stay down

- A captain felled by the player, or lost in a hunt, is gone for the night. A named lieutenant takes the post: weaker, with no champion ability.
- A captain beaten by ordinary soldiers is carried off and returns later.
- A champion of your own side who was lost in a hunt cannot be chosen that night. At least one always remains.
- A fallen captain never speaks. Every line goes to someone alive, and each army hears only its own side.

### 1e. Rohan's own night: Last Stand

The counterpart to Conquest. The bar shows the **host's fury**. Orders won, stores saved and captains felled wear it down. At zero the host breaks and Rohan wins outright. The last door can fall, and if it does the Hornburg is lost. Reaching the end of dawn with fury left is a defeat.

---

## 2. Combat

New file `src/sim/stance.ts` for stamina, posture and what each kind of fighter does.

### 2a. Stamina (player)

Called breath in the game. 100 points, shown under health. A light blow costs what the weapon weighs, a heavy blow 28, a dodge 20, a blocked blow 7 plus part of its force. It returns at 30 a second after .38 seconds of rest, and at a third of that while guarding. A kill or a parry gives some back. At zero the fighter is **winded** until 30 returns: blows are slow and weak. Bows cost little. Riders pay nothing.

### 2b. Heavy blow

`C` or `L`, or `Shift` + click when standing still. A long windup, 1.75× damage, hits everyone in front. It breaks a raised guard, staggers and drives posture. A hit during the windup interrupts it, unless the blow is weak.

### 2c. Posture (enemies)

Heavy blows, parries and specials fill it. When it breaks the enemy reels for two seconds and takes 50% more damage. Ordinary soldiers have little. Maulers, trolls, captains and lieutenants have enough to matter and show a bar.

### 2d. What beats what

| Enemy | Behaviour | Answer |
|---|---|---|
| Shield Uruk, Rohan guard | Raises the shield against quick cuts | Heavy blow, or get round it |
| Veteran guard, veteran Uruk | Cuts back after a block | Do not cut into the shield. Parry the reply |
| Pikeman | Long thrust in a narrow line | Step aside, then go in |
| Climber, goblin | Hops back from a heavy windup | Quick cuts |
| Hill clansman | Crushing axe: a plain block breaks | Dodge or parry |
| Mauler | Quick cuts barely scratch the iron. Crushing hammer | Heavy blows, parry, then punish |
| Troll | Crushing club | Parry or heavy blows until it reels |

A crushing blow has a red warning that says Dodge instead of Block.

### 2e. Captain duels

Coming to blows with a captain starts a duel. Other enemies give ground. The captain has more health, a posture bar and three moves: a two-cut combination, a crushing blow, and a guard that punishes quick cuts. A bar at the top of the screen shows name, health and posture.

### 2f. Fairness and stakes

- At most 2, 3 or 4 enemies attack the player at once (Story, Soldier, Warlord). The rest circle.
- Raising the guard again and again no longer parries: the window shrinks if the guard was up within the last half second.
- A death gives the enemy ground at the current order, more on Warlord.
- An order counts as yours after more time in the fight on harder nights.

### 2g. Weight

A pause of a few hundredths of a second on heavy hits, parries and guard breaks (display only, off when shake is 0). Four ways to fall instead of one. An enemy growls before a crushing blow. Bodies thrown by heavy blows. A bigger windup for heavy blows.

---

## 3. Readable crowds

- **Camera:** in a crowd it rises and pulls back much further, and tilts down. It reads bodies between the eye and the player as well as those nearby.
- **Outline:** when anything covers the player, the hidden part shows as a soft outline. It never draws over a visible player.
- **Space:** slightly more room around the player, and the attack limit in 2f keeps the ring open.
- **Bodies near the lens** fade before they fill the frame.
- **HUD in a fight:** deeds, the map and raid marks dim while blows are being traded, and return soon after.

---

## Checks

1. Type check, build, and all tests. New tests for each rule above. Existing tests change only where a rule changed on purpose.
2. Headless battles for every side, mode and length across many seeds: every battle ends, orders are reachable, win rates by skill and difficulty.
3. Live play in the browser on both sides, with screenshots of the inner gate, a duel, a hunt, the second charge and Last Stand.
