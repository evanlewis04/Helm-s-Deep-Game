# The freezes in Chrome

There were two different freezes. One was the game's and is fixed. The other stops the whole Windows desktop, not only the game. The game cannot cure that one, but full screen avoided it in every run here.

Measured on one laptop: Windows 11, 1920 × 1200 screen on the Intel Iris Xe, game drawn by the RTX 3050, Chrome 159. The scene is the breach stress replay with seed 137.

## 1. A quarter second, once, in a new browser profile. Fixed

- **Cause.** Chrome builds a small drawing program the first time the page shows a new kind of shape. The bar of a captain's duel was the first of its kind, about 23 seconds into the breach. Its program took about 250 ms and held up the picture.
- **Fix.** While the page loads, the game now shows every state of the battle display behind the curtain, so Chrome builds these programs then. See `rehearse` and `swatches` in `src/ui/hud.ts`.
- **Result.** With new profiles, two headed runs of the breach had no frame over 30 ms. In a jump through all seven chapters, no program built during play took more than 1 ms on either side. The old build had some of 36 and 41 ms there. In one test of each, loading took about a second longer.
- **Check it again.** With `npm start` running: `npm run test:paint -- ward 7 4184`, then the same with `ash`.

## 2. Half a second, again and again, in a window. Windows stops, not only the game

- **What happens.** Chrome waits about 0.5 s to hand its picture to Windows. A separate small program that only waits for the Windows desktop stops at the same moments.
- **It does not need the game.** In a maximized window it also happened with a blank page, on either graphics chip, with Chrome's graphics acceleration off, and with a plain window and no browser at all. Small windows with a blank page did not stop, so in a small window something the game does, perhaps only its constant drawing, brings it out.
- **What matters is the window.** Stops of 0.3 s or more during play, 35 to 40 seconds a run:

| Window | Runs | Stops in each run |
| --- | --- | --- |
| Smaller window, 1250 × 800 | 5 | 20, 22, 20, 19, 13 |
| Maximized | 3 | 2, 2, 5 |
| Full screen | 9 | none |

  The last two window runs and the last two full-screen runs used the finished build. Full screen still had 1 to 6 stops while the page was opening, before play.
- **What was added.** Options › Window › **Full screen in battle**. It is on at first. Esc still pauses. Hold Esc to leave full screen. The Windows app opens in full screen by itself. Two battles of 37 seconds in it had no stop, on the desktop or in the game, and no frame over 36 ms.
- **Not known.** Which part of Windows or which driver causes it. The screen belongs to the Intel chip, so its driver is a fair suspect, but nothing was changed on the laptop to test that. An Intel driver update from the laptop's maker is a reasonable thing to try. Other computers may not have the problem at all.

## Also seen

A few earlier runs had short groups of 70 to 140 ms frames that did not stop the desktop. They are not explained.
