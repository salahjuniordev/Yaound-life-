# Device and Offline Acceptance Capture

Status: **external gates remain unverified.** This checklist defines the
evidence needed before claiming Android/device, offline or visual acceptance.

## Capture

1. Serve the production build and open the app with `?debug=world`.
2. Open Settings and select each quality tier on the device: high, mid and low.
3. For each tier, walk the spawn area, a compound gate, a bridge and a market,
   then press `copy diagnostics` in the world-debug overlay.
   - Console equivalent: `copy(JSON.stringify(window.__yaoundeDeviceDiagnostics, null, 2))`.
4. Record the JSON with a screenshot of the same view. Do not edit measured FPS,
   triangle, draw-call or device fields.
5. In Settings, download one non-active world pack, cancel a download, remove the
   pack, and reload with the network offline. Record the status text and whether
   the active district still boots.
6. Check touch movement, camera drag, interaction prompts, world-debug copy
   button, Settings scroll and the persistent-storage prompt.
7. Note any visual defect separately. A numerical geometry test is not visual
   evidence.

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
- Offline install, Settings download/cancel/remove and storage quota evidence.
- Named local Cameroonian review of compounds, balconies, markets, vendors,
  signage, vehicles and bridge parapets.
- A browser-based visual regression baseline.

Do not mark M8 or a named cultural check complete without this evidence.
