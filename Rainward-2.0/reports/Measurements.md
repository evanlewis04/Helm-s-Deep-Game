# Timed replays · Rainward 2.0

[Results and limitations](Results.md) · [Explore phases and hitches](Performance.html) · [Run the comparison](../tools/perf/README.md)

Both games used the same 4 GB NVIDIA GeForce RTX 3050 Laptop GPU and Windows driver 610.74. Full siege and stress runs used Chrome 159.0.8154.110. Breach from the beginning used Edge 159.0.4402.72. The production game ran in a fresh headless profile at 1920 × 1080, DPR 1, Balanced, FXAA, WebGL 2 over D3D11. Audio was active. Each linked JSON contains a single trial with a local server. There was no image readback or capture during timing.

The same seeded controller played both games. Seed 137, Chronicle, normal density unless marked ×1.8. Stress starts at the breach. Measurement begins three seconds later and lasts 45 seconds. Complete routes start as infantry at the opening watch with no warmup. Differences in AI, earned heroes and order resolution change individual actions and battle duration. The matched stills lock the camera separately.

## Change from the original

Positive FPS changes and negative time changes are improvements. Small changes in single runs may reflect host load.

| Scenario | Average FPS | 1% low FPS | p95 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: |
| Breach stress · Rohan | −1.44 | −12.71 | +0.60 | +1.60 |
| Breach stress · Isengard | −0.80 | +4.38 | +0.60 | −5.80 |
| Breach stress ×1.8 · Rohan | +0.10 | +5.86 | −1.20 | −107.20 |
| Breach stress ×1.8 · Isengard | −0.97 | +0.86 | +0.10 | +44.60 |
| Breach sector · Rohan | −0.92 | −1.30 | +0.40 | −2.50 |
| Breach sector · Isengard | −0.88 | −2.59 | +0.50 | +46.70 |
| Full siege · Rohan | −0.56 | +2.12 | +0.10 | +37.80 |
| Full siege · Isengard | −0.42 | +0.75 | +0.20 | +113.50 |

## Frame pacing

Lengths are simulation times rounded down to the second, except for the timed stress windows. Frame times are the real intervals between browser loop starts. The 1% low is 1,000 divided by the mean interval in ms of the slowest 1% of frames, rounding the sample count up. The histogram uses 0.1 ms bins. The final two columns count frames above each threshold. Follow a build link to see its raw data.

| Scenario | Build | Length | FPS | 1% low | Median ms | p95 ms | Worst ms | >34 ms | >100 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Breach stress · Rohan | [Original](baseline/stress1-ward.json) | 45 s | 56.82 | 51.40 | 17.6 | 18.1 | 37.1 | 1 | 0 |
| Breach stress · Rohan | [2.0](browser/breach-ward.json) | 45 s | 55.38 | 38.69 | 18 | 18.7 | 38.7 | 3 | 0 |
| Breach stress · Isengard | [Original](baseline/stress1-ash.json) | 45 s | 56.31 | 34.91 | 17.7 | 18.4 | 111.7 | 3 | 1 |
| Breach stress · Isengard | [2.0](browser/breach-ash.json) | 45 s | 55.51 | 39.29 | 17.9 | 19 | 105.9 | 2 | 1 |
| Breach stress ×1.8 · Rohan | [Original](baseline/stress18-ward.json) | 45 s | 55.53 | 30.53 | 17.7 | 20.1 | 151.6 | 3 | 1 |
| Breach stress ×1.8 · Rohan | [2.0](browser/dense-ward.json) | 45 s | 55.63 | 36.39 | 17.9 | 18.9 | 44.4 | 5 | 0 |
| Breach stress ×1.8 · Isengard | [Original](baseline/stress18-ash.json) | 45 s | 56.37 | 35.56 | 17.6 | 18.7 | 65.1 | 3 | 0 |
| Breach stress ×1.8 · Isengard | [2.0](browser/dense-ash.json) | 45 s | 55.40 | 36.42 | 18 | 18.8 | 109.7 | 1 | 1 |
| Breach sector · Rohan | [Original](baseline/sector-ward.json) | 3:28 | 56.47 | 42.47 | 17.6 | 18.3 | 72.5 | 9 | 0 |
| Breach sector · Rohan | [2.0](browser/slice-ward.json) | 3:14 | 55.55 | 41.17 | 17.9 | 18.7 | 70 | 9 | 0 |
| Breach sector · Isengard | [Original](baseline/sector-ash.json) | 4:01 | 56.37 | 43.15 | 17.7 | 18.4 | 69.6 | 11 | 0 |
| Breach sector · Isengard | [2.0](browser/slice-ash.json) | 4:07 | 55.49 | 40.56 | 17.9 | 18.9 | 116.3 | 11 | 1 |
| Full siege · Rohan | [Original](baseline/full-ward.json) | 27:13 | 56.30 | 38.63 | 17.7 | 18.5 | 138.1 | 97 | 2 |
| Full siege · Rohan | [2.0](browser/full-ward.json) | 29:09 | 55.74 | 40.75 | 17.9 | 18.6 | 175.9 | 73 | 12 |
| Full siege · Isengard | [Original](baseline/full-ash.json) | 31:36 | 56.55 | 45.68 | 17.6 | 18.3 | 157.6 | 40 | 2 |
| Full siege · Isengard | [2.0](browser/full-ash.json) | 32:09 | 56.13 | 46.43 | 17.8 | 18.5 | 271.1 | 28 | 2 |

## Who was in the fight

Each count gives a frame-weighted mean and a peak. Full rate counts the player when alive plus nearby and priority fighters. The reduced group also fights, with fewer AI updates. Scenery counts visible distant formation members with no simulation. The peaks may occur in different frames. Triangles are the renderer’s mean in millions across the game’s draw passes. Memory values are whole-device usage sampled by nvidia-smi about every two seconds, including other processes. The first reading can already include loading. Peaks can miss short allocations.

| Scenario | Build | Full rate | Reduced AI | Scenery | M triangles | First MiB | Peak MiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Breach stress · Rohan | [Original](baseline/stress1-ward.json) | 93 / 125 | 36 / 45 | 1075 / 1556 | 2.24 | 2 | 369 |
| Breach stress · Rohan | [2.0](browser/breach-ward.json) | 94 / 120 | 39 / 45 | 1060 / 1545 | 2.02 | 7 | 375 |
| Breach stress · Isengard | [Original](baseline/stress1-ash.json) | 94 / 124 | 42 / 82 | 124 / 1539 | 1.40 | 0 | 352 |
| Breach stress · Isengard | [2.0](browser/breach-ash.json) | 100 / 123 | 35 / 45 | 238 / 1531 | 1.49 | 1 | 383 |
| Breach stress ×1.8 · Rohan | [Original](baseline/stress18-ward.json) | 177 / 222 | 60 / 77 | 2132 / 2861 | 3.87 | 1 | 361 |
| Breach stress ×1.8 · Rohan | [2.0](browser/dense-ward.json) | 181 / 214 | 65 / 74 | 2253 / 2824 | 3.26 | 1 | 387 |
| Breach stress ×1.8 · Isengard | [Original](baseline/stress18-ash.json) | 157 / 218 | 86 / 149 | 212 / 2835 | 2.15 | 1 | 354 |
| Breach stress ×1.8 · Isengard | [2.0](browser/dense-ash.json) | 172 / 217 | 72 / 124 | 127 / 2641 | 1.81 | 1 | 383 |
| Breach sector · Rohan | [Original](baseline/sector-ward.json) | 80 / 130 | 65 / 111 | 1099 / 1591 | 1.31 | 1 | 369 |
| Breach sector · Rohan | [2.0](browser/slice-ward.json) | 81 / 132 | 65 / 101 | 1131 / 1590 | 1.53 | 1 | 436 |
| Breach sector · Isengard | [Original](baseline/sector-ash.json) | 69 / 120 | 70 / 124 | 204 / 1565 | 1.12 | 0 | 383 |
| Breach sector · Isengard | [2.0](browser/slice-ash.json) | 74 / 115 | 65 / 126 | 194 / 1569 | 1.20 | 1 | 447 |
| Full siege · Rohan | [Original](baseline/full-ward.json) | 114 / 185 | 46 / 111 | 1026 / 1590 | 2.01 | 7 | 407 |
| Full siege · Rohan | [2.0](browser/full-ward.json) | 112 / 182 | 44 / 134 | 921 / 1590 | 1.77 | 1 | 448 |
| Full siege · Isengard | [Original](baseline/full-ash.json) | 100 / 189 | 53 / 155 | 261 / 1574 | 1.62 | 1 | 382 |
| Full siege · Isengard | [2.0](browser/full-ash.json) | 102 / 178 | 48 / 145 | 305 / 1574 | 1.47 | 1 | 475 |

## Timing scope

CPU simulation and render submission can overlap other work. Their p95 times do not measure GPU execution. The time column gives the total measured interval, excluding any warmup. See the motion studies for isolated GPU query timings.

| Scenario | Build | Frames | Time s | Over 34 ms | Simulation p95 ms | Render CPU p95 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Breach stress · Rohan | [Original](baseline/stress1-ward.json) | 2556 | 44.98 | 0.04% | 1.1 | 7.1 |
| Breach stress · Rohan | [2.0](browser/breach-ward.json) | 2491 | 44.98 | 0.12% | 1.6 | 9.4 |
| Breach stress · Isengard | [Original](baseline/stress1-ash.json) | 2534 | 45.00 | 0.12% | 1.6 | 10.8 |
| Breach stress · Isengard | [2.0](browser/breach-ash.json) | 2497 | 44.98 | 0.08% | 1.6 | 8.8 |
| Breach stress ×1.8 · Rohan | [Original](baseline/stress18-ward.json) | 2498 | 44.99 | 0.12% | 2.7 | 13.7 |
| Breach stress ×1.8 · Rohan | [2.0](browser/dense-ward.json) | 2502 | 44.97 | 0.20% | 2.7 | 12.4 |
| Breach stress ×1.8 · Isengard | [Original](baseline/stress18-ash.json) | 2535 | 44.97 | 0.12% | 3.4 | 13.2 |
| Breach stress ×1.8 · Isengard | [2.0](browser/dense-ash.json) | 2492 | 44.99 | 0.04% | 2.7 | 11 |
| Breach sector · Rohan | [Original](baseline/sector-ward.json) | 11773 | 208.47 | 0.08% | 1.5 | 9.8 |
| Breach sector · Rohan | [2.0](browser/slice-ward.json) | 10801 | 194.44 | 0.08% | 1.5 | 8.7 |
| Breach sector · Isengard | [Original](baseline/sector-ash.json) | 13628 | 241.74 | 0.08% | 1.5 | 8.9 |
| Breach sector · Isengard | [2.0](browser/slice-ash.json) | 13716 | 247.19 | 0.08% | 1.4 | 7.9 |
| Full siege · Rohan | [Original](baseline/full-ward.json) | 91945 | 1633.20 | 0.11% | 2.1 | 10.1 |
| Full siege · Rohan | [2.0](browser/full-ward.json) | 97518 | 1749.66 | 0.07% | 2.1 | 9.4 |
| Full siege · Isengard | [Original](baseline/full-ash.json) | 107247 | 1896.53 | 0.04% | 1.4 | 5.8 |
| Full siege · Isengard | [2.0](browser/full-ash.json) | 108301 | 1929.46 | 0.03% | 1.9 | 8.7 |
