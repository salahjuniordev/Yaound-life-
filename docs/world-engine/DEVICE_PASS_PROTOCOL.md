# Device Pass Protocol — Real Android Chrome (PRD #2 / Brainstorm #1)

*Preparatory artifact. The actual run requires a physical Android device with
Chrome; this document is the reproducible protocol and results template.*

## Prerequisites

- A real Android phone (target: mid-range, ~4 GB RAM) with Chrome installed.
- The deployed preview URL (or a local build served over HTTPS on the LAN).
- A desktop to receive copied JSON.

## Enable instrumentation

1. Open the app URL with `?debug=world` (or set `localStorage.yaounde-world-debug = '1'`).
2. The debug overlay appears; metrics publish to `window.__yaoundeWorldMetrics`.
3. Device diagnostics publish to `window.__yaoundeDeviceDiagnostics`.

## Capture procedure (run for low / mid / high quality)

For each quality tier (set in Settings → Quality, or via auto-detect):

1. Load into a district (start at Nlongkak spawn).
2. Wait 30 s for chunk streaming to settle.
3. Copy device diagnostics: open console, run
   `copy(JSON.stringify(window.__yaoundeDeviceDiagnostics))` and paste into the
   results template below.
4. Record `window.__yaoundeWorldMetrics` (fps, frameMs, triangles, drawCalls,
   loadedChunks, activeBuildings).
5. Walk one district circuit (≈2 min), repeat capture.
6. Toggle data saver on/off; re-capture.
7. Test persistent storage prompt: Settings → (storage) accept/deny; record result.
8. Test offline reload: airplane mode, reload, record success/failure.
9. Screenshot the frame (use OS screenshot) and archive.

Repeat for 3 districts (Nlongkak, Mokolo, Bastos) and both weathers if the clock
allows (rain is random; note the minute).

## Results template

```
Device: <model>, Android <version>, Chrome <version>
Date: YYYY-MM-DD
Run by: <name>

Quality: low
  District: Nlongkak
  fps: __  frameMs: __  triangles: __  drawCalls: __  chunks: __  buildings: __
  Persistent storage prompt: accepted/denied/unavailable
  Offline reload: pass/fail
  Notes: ...

Quality: mid
  ...

Quality: high
  ...
```

## Acceptance (PRD #2)

- Recorded FPS/draw-call/triangle numbers for low/mid/high on a real device.
- Persistent-storage prompt result recorded.
- Offline reload success recorded.
- Screenshots archived under `review/captures/device/`.

## Blocker

This protocol requires a physical device; it cannot be executed in the cloud VM.
The instrumentation (`src/render/geo/metrics.ts`, `src/render/deviceDiagnostics.ts`,
`?debug=world`) is complete and tested; only the human run is missing.