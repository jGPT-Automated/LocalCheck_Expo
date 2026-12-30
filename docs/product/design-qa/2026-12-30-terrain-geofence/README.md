# Auto check-in circle as a block terrain — Dec 30

`GeofenceVisual` (onboarding step 3, and the two auto check-in sheets) goes
from a flat ring diagram to a small 3D block terrain ported from Kokonut UI's
Activity Terrain. Before = `main` `f46dad4`; after = `claude/terrain-geofence`.

| | before | after |
|---|---|---|
| Card height | 167 | 203 |
| Art height | 132 | 176 |
| Side gutters | 20 / 20 | 20 / 20 |
| Caption | 11px, centred (−0.01) | 11px, centred (−0.01) |
| Sideways scroll | none | none |

Same numbers at 375×667, 393×852 and 430×932 (`measurements.json`). The card
grows 36pt, so the rows below move down by that much; nothing clips or
overlaps at any size.

- `before/`, `after/` — raw captures, three sizes.
- `pairs/393x852.png` — side by side.
- `annotated/393x852.png` — 1, 2 orange (visible: `GeofenceVisual.tsx:135`
  `drawScene`, `:37` `H`, `:198` canvas); 3 cyan (behaviour: sideways drag
  turns it and springs back, `:93` `PanResponder`, `:103` `settle`). Opens at
  rest: nothing moves on open (D42).

Not checked: a real phone (Expo Go preview), drag inside the scroll view on
iOS, the two auto check-in sheets (same component, not shot), VoiceOver.

## Reproduce

```bash
EXPO_PUBLIC_SUPABASE_URL=https://ci-placeholder.invalid \
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ci \
EXPO_NO_CACHE=1 npx expo export --clear --platform web --output-dir /tmp/lc-after
node docs/product/design-qa/2026-12-30-terrain-geofence/journey.mjs /tmp/lc-after /tmp/lc-shots
```
