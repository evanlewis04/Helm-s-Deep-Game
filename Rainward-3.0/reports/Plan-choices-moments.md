# Upgrade choices and big moments

Design for plan items 4 and 5. Written before the code. The last section records what changed on the way.

## What was wrong

- Every rank gave an upgrade and there were as many ranks as upgrades, so every champion ended the same. One had all twelve after three Quick sieges.
- Nothing to aim for once a champion was full. No record of past battles.
- The largest events happened off screen. The wall blew up behind the player. The game said "The last door is down!" in front of a door that never moved. The result page cut in on the last blow.
- The same lines came back every night, whatever had happened.

## 4. Choices that matter

### Seven of sixteen

- A champion has four paths. Steps I and II are as before. Step III is a fork: two upgrades, and taking one closes the other. That makes sixteen.
- A champion may hold **seven**. Two full paths and one spare, or a broad mix.
- Ten ranks. Ranks 1 to 7 bring an upgrade. The first four come as quickly as before. After that each asks for far more, so seven upgrades take three to five Quick sieges and rank ten six to nine.
- Upgrades can still be taken back for free between battles, so a build can be tried and changed. Never during one.
- New effects, all plain numbers in `Traits`: `counter` (more damage after a parry), `crush` (harder heavy blows), `fury` (more damage when badly hurt), `last` (survive one killing blow a life), `gust` (breath for each foe felled), `renew` (felling a captain or troll readies the special), `haul` (a raid or field task heals and readies the special).

### Weapons and colours

- Each champion has two more weapons, at ranks 3 and 9. Each trades something: quicker and lighter, or slower and heavier. They look different in the hand. None is simply better.
- Three sets of colours, at ranks 5, 8 and 10. Looks only.
- Chosen on a Gear page beside the upgrades, with the champion standing there to look at.

### Burdens

Optional handicaps that stack on any challenge. Each adds experience and score. The full share is paid on Warlord, half on Soldier and a quarter on Story, and never more than 60% in all: tests showed that on Soldier the load is light enough to be free experience.

| Burden | What it does | Experience |
| --- | --- | --- |
| Heavy hands | Blows against you land 35% harder | +12% |
| Thin ranks | Your fallen soldiers take half as long again to return | +12% |
| Short breath | Breath returns a third slower, and drawing a bow costs more of it | +10% |
| Iron captains | Enemy captains and trolls have 40% more health | +5% |
| No warnings | Nothing marks or sounds an incoming blow | +10% |
| One champion | Once your champion falls, you fight on foot | +15% |
| Plain hands | Champions fight without upgrades or gear | up to +20%, by how many are left at home |
| Three lives | Your third fall ends the night | +20% |

### The daily battle

- One battle a day from the date (UTC), the same for everyone: side, rules, omen, plan, two burdens and a borrowed set of upgrades for each champion. Your own upgrades do not help. Experience still goes to your own champion.
- It can be fought again. The best score of the day is kept, with a count of days in a row.
- A night fought a second time, daily or not, pays nothing more for its deeds or its omen. The seed would otherwise be a mine.
- There is no server. The page can copy a one-line result to paste to a friend.

### Score and journal

- Every finished battle gets a score from orders, captains, deeds, stores, falls, time and difficulty.
- The journal keeps the last forty battles: date, side, rules, champion, result, score and how the night turned. "Fight this night again" sets the same seed and settings. Totals sit above. Best scores are kept apart by side, rules and length.

### Old saves

- Experience is kept. A champion who had seven or more of the old ranks keeps enough experience for all seven upgrades.
- A champion with more than seven upgrades gets them all back to choose again, and the page says so once.

## 5. Big moments

### Rules for every scene

- A scene is a flag in the battle: what, where, since when, until when. It runs only when the page asks for it (`match.scenes`). Tests, replays and debug pages without it behave exactly as before.
- During a scene the player takes no harm, his keys do nothing, foes near him hold back, and the order's clock and score stand still. Everything else goes on, so what the camera shows is really happening.
- Space or Enter ends it. An attack click does not. Pause still works.
- The view cuts away and cuts back. It never sweeps across the map. Two dark bars and no HUD while it lasts. Camera shake still follows its slider.
- **Big moments: On / Off** in the settings.

### The scenes

| Moment | When | What is seen | Length |
| --- | --- | --- | --- |
| The wall | From 1.1 s before the blast | The arch from the side of the player's army: the last of the fuse, the blast, stones over the court, dust, the first men through the gap | 5 s |
| The last door | The host wins the great hall | The door from the court: it bows, cracks along the bar, bursts inward. Firelight inside, and the host going in | 4.5 s |
| A captain falls | The player fells a named captain, a lieutenant or a troll | No cut. The world slows for under a second and the lens leans in. Control is never lost | 0.8 s |
| The ending | The night is decided | Won or lost, by side: the host over the keep, the host running, or the riders and the sunrise. Then the result page | 5 to 6 s |

- The hall door becomes a real door: two leaves of planks and iron, a bar behind them, and a dark hall with a fire beyond. It stays shut until the host wins the hall.

### Words

- Captains answer what has just happened: a long streak, a fall and return, a troll down, a captain met or beaten, a store raided or saved, orders won or lost in a row, the gate near breaking, a champion taking the field. Several versions of each, never twice in a night, and never over a line of the story.
- Voices: there are no recordings and no way to make real ones here. An option, off at first, has the computer's own installed voices read the lines aloud, lower and slower for Isengard. Only voices that run on this computer are used.

## What must stay true

- Same seed, same night. Every new draw uses its own stream.
- Live frame rate on the Intel chip stays at 53 to 54 FPS. Nothing compiles during play.
- No player ends up weaker from an update without being told.
- Balance: with no burdens and no upgrades nothing changes.

---

## What changed on the way

- **Hall.** The room behind the last door is 4.7 m deep, enough for a fire and for men to run in out of sight. The nearest fourteen men of the host are brought to the door as the camera cuts, or twenty-two when it ends the night. Without that the door burst open on an empty court.
- **A Breach lost with the wall whole** shows the host at the gatehouse. There is no gap to show.
- **No scene for a wall that is saved.** The message and the lines carry it.
- **The night is settled before its last picture.** Closing the page during an ending loses nothing.
- **Fair pay.** A night fought again pays for no deed and no omen. Iron captains pays 5%. A last life spent is always a loss, without the bonus for finishing.
- **Grâsh's Answering axe** lasts one second after a parry, not three. At three it beat the other side of its fork on every seed tried.
- **Liswen's Second lungs** counts for arrows. **Rusk's Head-taker** starts Quickdraw over and no longer cuts it short.
- **Two tabs.** A battle adds what it earned to the saved book. It no longer writes over what another tab saved.
- **A journal night** leaves the player's own choices alone and gives them back afterwards.
- **When the browser keeps nothing**, the title and result pages say so.
- **Controls page.** It did not fit any screen. It does now, at the five sizes tested from 1024 × 768 to 1920 × 1080.
- **Left as they were.** Two long weapons dip into the ground at the end of a blow, which reads as a hit. The frame that cuts to the wall scene takes about 90 ms.
- **Not judged by a person.** The computer voice, and how the scenes feel after many nights.
