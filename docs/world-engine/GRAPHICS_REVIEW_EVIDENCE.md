# Graphics Review Evidence (Phase 5)

Status: **fixed-coordinate captures produced; named review not performed.**

This file is the Phase 5 intake and decision log for the graphics PRD. It holds
the forms a real reviewer fills in. Empty fields are intentional: no reviewer
name, photo permission or acceptance is invented here.

## What is already produced

- `review/captures/graphics-phases/`: 18 before/after pairs (36 PNGs, 36 JSON
  sidecars, `summary.md`) at 1280x720, 07:30 clear, same cameras and pack
  hashes. Before is commit `22a22cc`; after is the Phase 2A/2B/3 renderer.
  Renderer string: `ANGLE (NVIDIA, NVIDIA GeForce RTX 5050 Laptop GPU ...,
  Direct3D11)`.
- `review/visual-graphics.json`: high-tier views for all 12 fixed anchors,
  mid-tier views for the four Nlongkak anchors, and the museum landmark view at
  high and mid.
- `review/visual-landmarks.json` + `scripts/visual-landmarks.mjs`: fixed view
  of the museum frontage (`osm-a376559242`, longest clear edge). The other six
  gameplay landmark IDs add no geometry; their anchors map to existing baseline
  views (printed by the script and repeated in `review/README.md`).
- `review/visual-baseline.json`, `review/visual-morning.json`,
  `review/visual-palettes.json`, `review/visual-night.json` and `review/captures/`:
  earlier lighting, night and accent evidence.

These are desktop ANGLE/D3D11 frames from the chat cloud browser. They are not
Android Chrome, a low-end phone, hardware-phone acceptance or named cultural
approval.

## Reviewer intake (fill only with a real, consenting reviewer)

- Reviewer name (with consent to record it):
- Role / neighbourhood / relationship to Yaoundé:
- Date:
- District and pack / worldVersion:
- WGS84 location (lon, lat) and viewing direction:
- Game time and weather:
- What was reviewed (palettes / landmark / detail / lighting / all):
- Photo permission or licence (yes/no, terms; do not commit photos without
  permission; use a private link if needed):
- Redactions or restrictions:
- Corrections requested (verbatim wording, accepted / rejected / unresolved):
- Scope this review does or does not cover:

No AI-generated reference photos and no invented reviewer names.

## Decision log

| Date | Item | Evidence (capture / reference) | Decision | Why | Status |
| --- | --- | --- | --- | --- | --- |
| — | — | — | — | — | pending |

Until a named reviewer signs off, every district palette keeps
`status: 'provisional'`, and the landmark register notes remain procedural.

## Named sign-off (to be completed by a real reviewer)

| District | Reviewer (named) | Date | Outcome (approved / corrections) | Notes |
| --- | --- | --- | --- | --- |
| Nlongkak | — | — | pending | |
| Mvog-Mbi | — | — | pending | |
| Mokolo | — | — | pending | |
| Bastos | — | — | pending | |
| Ngoa-Ekelle | — | — | pending | |
| Boulevard du 20 Mai | — | — | pending | |
| Lac Municipal | — | — | pending | |
| Mvan | — | — | pending | |
| Mont Febe | — | — | pending | |

## Reproduction

```sh
node scripts/visual-landmarks.mjs
node scripts/visual-graphics.mjs
# Before: check out 22a22cc in a worktree, copy review/visual-capture.tsx and
# review/visual-graphics.json + review/visual-landmarks.json, serve on port 3000.
# Both: navigate /review/visual-capture.html?entry=<id>, wait for
# window.__visualCapture.ready, screenshot 1280x720, write the sidecar.
npm run dev -- --port 3000
node scripts/visual-graphics-report.mjs
NODE_OPTIONS='--import ./scripts/test-register.mjs' node --test test/visual-graphics.test.ts
```

## Blockers for closing Phase 5

1. A named local reviewer with recorded consent, photo permissions and sign-off.
2. Human triage of the fixed-coordinate frames and any requested corrections.
3. A physical Android Chrome/device pass for the graphics frames and FPS
   (see `DEVICE_ACCEPTANCE.md`; the current hardware frames are desktop ANGLE).
4. Open Buildings review only if a licensed export is ingested (Phase 4 stays
   blocked without one).
