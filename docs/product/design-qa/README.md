# Rendered design history

Each checkpoint retains its source revision, rendered states, paired screenshots and reproduction.

## Checkpoint standard (for every UI PR)

- `before/` & `after/` — unaltered raw PNGs at `375×667`, `393×852`, `430×932` (never draw on raw captures).
- `pairs/` — side-by-side `BEFORE` vs `AFTER` comparisons at `393×852`.
- `annotated/` — numbered callouts mapped to exact `file:line` hunks, color-coded:
  **orange** (visible layout/type change), **cyan** (behavioral/gesture/lifecycle
  change, still frame unchanged), **amber** (pre-existing issue not changed).
- `continuity-393-four-surfaces.png` — when shared court components change
  (`Explore`, `Home`, `Court detail`, `Expanded drawer`).
- `measurements.json` & `README.md` — ink-band/audit numbers, reproduction
  commands, and explicit coverage limits.
- PR bodies embed `raw.githubusercontent.com` URLs pinned to an **immutable
  commit SHA** — never `/tmp` or ephemeral artifact links.

## Checkpoints

- [2026-12-30 — auto check-in circle as a block terrain](2026-12-30-terrain-geofence/README.md)
- [2026-12-26-court-layout-metrics](2026-12-26-court-layout-metrics/README.md)
- [2026-12-22-ui-consistency](2026-12-22-ui-consistency/README.md)
- [2026-11-17-court-header](2026-11-17-court-header/README.md)
- [2026-11-14-locallist-home](2026-11-14-locallist-home/README.md)
- [2026-11-08-notifications](2026-11-08-notifications/README.md)
- [2026-11-03-court-activity](2026-11-03-court-activity/README.md)
