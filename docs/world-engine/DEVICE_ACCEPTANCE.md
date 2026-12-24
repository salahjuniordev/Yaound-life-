# Device and Offline Acceptance Capture

Status: **software-browser checks passed; physical-device and named cultural
checks remain open.** The headless browser run is useful regression evidence,
but it is not Android Chrome, hardware-GPU or named local review evidence.

## Automated browser pass (software rendering only)

Run on 2026-12-04 against production build `d032ec237597` (commits `2df1c2c`
and `954f8c6`), using headless Chromium 157 with a mobile `411 x 760` viewport,
DPR `2.625` and touch emulation. Chromium reported
`ANGLE (Mesa, Vulkan 1.4.354 (llvmpipe ...), llvmpipe)`: the renderer is CPU
software emulation, not a Samsung/Android GPU.

| Tier | Working set | Triangles | Draw calls | Software FPS |
| --- | --- | ---: | ---: | ---: |
| Low | 5 chunks / 2,780 buildings | 191,348 | 86 | ~4.4 |
| Mid | 9 chunks / 3,887 buildings | 565,233 | 88 | ~4.0 |
| High | 9 chunks / 3,887 buildings | 769,131 | 94 | ~4.8 |

The sample is a short mobile-viewport run, not a frame-time percentile or a
low-end Android benchmark. The high-tier is deterministic at 9 chunks and
sat below the 10-chunk cap. The headless browser asked for persistent storage;
it reported `persisted: false`, about `8.67 MB` used and about `10.75 GB` quota.
The real persistent-storage prompt is untested.

### Offline-flow result

The pass started with a clean browser profile and exercised the non-active
Bastos pack while Nlongkak and Mvog-Mbi were already cached:

1. Bastos selected: `Not downloaded · 1.9 MB`.
2. Download cancelled after partial transfer: `Partially available · 5/55
   files · 408 KB of 1.9 MB`; the partial cache was retained.
3. Download completed: `Available offline · 1.9 MB`.
4. Remove clicked: `Not downloaded · 1.9 MB`; the Bastos cache was deleted and
   did not reappear. Nlongkak and Mvog-Mbi caches remained.
5. Bastos downloaded again: `Available offline · 1.9 MB`.
6. Online reload reached the menu and game. After the app server was shut down,
   an offline reload also reached the menu and game with the selected cache.

Final shell cache: `yaounde-life-v8-d032ec237597` (17 entries). Final world
caches: Nlongkak `56` entries, Mvog-Mbi `56` entries and Bastos `56` entries.
The two initial packs are intentionally partial; Bastos was the fully
downloaded non-active pack.

The first automated attempts exposed two real removal defects, both now fixed:
the Settings refresh recreated a removed pack cache from metadata requests, and
the selected-pack status treated any other world cache as evidence of an update.
Regression coverage is in `test/serviceWorker.test.ts` and
`test/offline.test.ts`.

The visual captures are early-morning and include deep building shadows. They
show the road, crosswalk, façades, props and the settled tier, but the underexposed
shadow region has not been judged by a human or a hardware device. Do not treat
these captures as visual acceptance.

## Desktop hardware ANGLE capture (not a device pass)

The 2026-12-24 graphics Phase 2-3 comparison frames
(`review/captures/graphics-phases/`, 18 pairs) were captured in the cloud
browser at 1280x720, DPR 1, under
`ANGLE (NVIDIA, NVIDIA GeForce RTX 5050 Laptop GPU ..., Direct3D11)`. They are
hardware-GPU desktop frames used for before/after comparison, not Android
Chrome, a low-end phone or real-device performance evidence. They do not close
any physical-device checklist item below.

## Physical-device capture

Use this checklist on the target Android phone before claiming device
acceptance:

1. Serve the production build and open the app with `?debug=world`.
2. Open Settings and select high, mid and low quality.
3. For each tier, walk the spawn area, a compound gate, a bridge and a market,
   then press `copy diagnostics` in the world-debug overlay.
   - Console equivalent: `copy(JSON.stringify(window.__yaoundeDeviceDiagnostics, null, 2))`.
4. Record the JSON with a screenshot of the same view. Do not edit measured FPS,
   triangle, draw-call or device fields.
5. In Settings, download one non-active world pack, cancel a download, remove the
   pack, and reload with the network offline. Record the status text and whether
   the active district still boots.
6. Check touch movement, camera drag, interaction prompts, diagnostics copy,
   Settings scroll, installation and the persistent-storage prompt.
7. Note any visual defect separately. The headless software frames and the
   numerical geometry tests are not device visual evidence.

## Evidence fields

The diagnostics object contains:

- browser user agent and platform;
- device memory, logical cores, DPR and viewport;
- selected quality tier, auto-quality and data-saver flags;
- geographic or legacy mode, pack id and world version;
- GPU renderer string when the browser exposes it;
- FPS, frame time, loaded chunks, active buildings, triangles, draw calls,
  geometries and textures when the debug sampler is active.

## Still required

- Android Chrome screenshots, touch input and measured low/mid/high FPS.
- Hardware-GPU high-tier memory and long-run stability.
- Installation and the real persistent-storage/quota prompts.
- Named local Cameroonian review of compounds, balconies, markets, vendors,
  signage, vehicles and bridge parapets.
- A human-reviewed browser visual baseline, including the early-morning shadow
  range seen in the software captures.

Do not mark M8 or a named cultural check complete without this evidence.
