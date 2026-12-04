# Phase 2 palette and landmark pass - captured evidence

Generated from the committed sidecars in this directory. Frames are 1280x720 at DPR 1, high tier.
Before is commit ef838fa (Phase 1); after is the Phase 2 palette/landmark change.

Geometry check: no entry changed its triangle or draw-call count.

| view | weather | triangles | draw calls | median luma | crushed (<8/255) |
| --- | --- | --- | --- | --- | --- |
| roundabout | clear | 446,613 | 18 | 78 -> 77 | 0.26% -> 0.26% |
| roundabout | rain | 446,613 | 19 | 53 -> 53 | 0.29% -> 0.29% |
| compound-gate | clear | 422,326 | 18 | 70 -> 70 | 3.84% -> 3.84% |
| compound-gate | rain | 422,326 | 19 | 54 -> 54 | 3.96% -> 3.95% |
| balcony | clear | 422,326 | 18 | 47 -> 47 | 0.08% -> 0.08% |
| balcony | rain | 422,326 | 19 | 31 -> 31 | 0.10% -> 0.10% |
| market | clear | 648,177 | 26 | 77 -> 77 | 0.13% -> 0.13% |
| market | rain | 648,177 | 27 | 55 -> 55 | 0.17% -> 0.17% |
| main-junction | clear | 566,722 | 28 | 80 -> 79 | 0.16% -> 0.16% |
| main-junction | rain | 566,722 | 29 | 57 -> 57 | 0.53% -> 0.53% |
| market-hall | clear | 579,447 | 25 | 78 -> 78 | 0.34% -> 0.34% |
| market-hall | rain | 579,447 | 26 | 53 -> 53 | 0.40% -> 0.40% |
| university-gate | clear | 392,550 | 27 | 71 -> 71 | 0.26% -> 0.26% |
| university-gate | rain | 392,550 | 28 | 50 -> 50 | 0.29% -> 0.29% |
| ministry-hotel-approach | clear | 410,120 | 26 | 44 -> 44 | 3.33% -> 3.33% |
| ministry-hotel-approach | rain | 410,120 | 27 | 39 -> 39 | 3.34% -> 3.34% |
| museum-parade | clear | 159,100 | 11 | 80 -> 74 | 0.42% -> 0.42% |
| museum-parade | rain | 159,100 | 12 | 56 -> 51 | 0.43% -> 0.43% |
| lake-shore | clear | 208,272 | 26 | 74 -> 74 | 0.00% -> 0.00% |
| lake-shore | rain | 208,272 | 27 | 51 -> 51 | 0.00% -> 0.00% |
| transport-hub | clear | 460,261 | 39 | 46 -> 46 | 0.25% -> 0.25% |
| transport-hub | rain | 460,261 | 40 | 41 -> 41 | 0.73% -> 0.73% |
| viewpoint | clear | 104,087 | 18 | 92 -> 92 | 0.00% -> 0.00% |
| viewpoint | rain | 104,087 | 18 | 53 -> 53 | 0.00% -> 0.00% |


