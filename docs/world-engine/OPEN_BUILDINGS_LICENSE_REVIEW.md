# Open Buildings Licensed Ingestion — License Review Checklist (PRD #3 prep)

*Preparatory artifact. The actual licensed export requires a data/legal step
outside the repo; this checklist captures the contract and verification steps.*

## Contract (already implemented & tested)

- `src/world/openBuildings.ts`: CSV parser, source-config validation, importer.
- Accepted licenses: see `OPEN_BUILDINGS_ACCEPTED_LICENSES` in source.
- `enabledOpenBuildingsSourceConfig()` returns null unless `openBuildings.enabled: true`.
- OSM geometry is never replaced; Open Buildings candidates only fill gaps.
- `worldVersion` and save format must not change solely because the importer exists.

## Pre-ingestion checklist

- [ ] Obtain a licensed Open Buildings export for the Yaoundé bbox.
- [ ] Pin the export file with `sha256sum` and set
      `openBuildings.exportSha256` in one area config; `world:build` refuses a
      mismatching digest and records the digest in the manifest/report.
- [ ] Confirm the attribution contains "Google Open Buildings".
- [ ] Record the license + source URL + retrieval date in `licenses.json`.
- [ ] Legal review confirms the license permits derivative use in this app.
- [ ] Run the importer against the export; review `OpenBuildingsIssue[]` output.
- [ ] Rebuild the affected pack with `openBuildings.enabled: true`.
- [ ] `npm run world:validate` passes.
- [ ] Visual review of the rebuilt pack (compare against committed captures).
- [ ] Confirm `worldVersion` unchanged; existing saves still load.

## Blocker

Requires a licensed Open Buildings export + licence review; cannot be completed
in the cloud VM. Importer contract and tests already exist. On 2026-12-24 the
contract was hardened with the Google attribution check, required SHA-256
export digest and extra malformed-fixture cases; production ingestion remains
disabled in all nine configs and no Open Buildings footprint is in any pack.