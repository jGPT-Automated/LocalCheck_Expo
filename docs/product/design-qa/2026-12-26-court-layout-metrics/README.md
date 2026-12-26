# December 26 — court font metrics, flex centering & sheet/chart stability

Visual checkpoint for **PR #95** (`codex/fix-ios-court-header-alignment`).
JS-only — zero backend, database, `services/`, or native config changes.

- **Baseline (`BEFORE`):** `main` at `100c639` (PR #94 / TestFlight Build 48 source)
- **Application (`AFTER`):** PR #95 at `fb6306d` (Slice 1 `9dfd30a` + Slice 2 `fb6306d`)
- **Clock & timezone:** `2026-10-17T23:30:00Z` (`Oct 17, 2026, 6:30 PM Central`)
- **Fixture court:** Kasmiersky Park (`abe05196-a2d2-469e-b919-0435a056d9a3`), isolated in-memory Supabase stand-in (`mock.mjs` / `fixtures.mjs`), all external HTTP intercepted and WebSockets closed.

These are **actual exported Expo web renders**, not live player records, generated mockups, or native iPhone captures.

## What was wrong and what changed

| Observed problem | Correction / shared owner |
| --- | --- |
| Crushed `Oswald` `lineHeight`s (`33/37/42/48` vs natural `1.482 × fontSize`) plus `marginTop: -1.25` and `translateY: -2` made iOS CoreText clip top air and sit `'4'` `7.7pt` high on Build 48 | `components/court/CourtParts.tsx`: natural font metrics, `includeFontPadding: false`, `textAlignVertical: "center"`, and flex centering — zero `Platform.OS` forks or pixel nudges |
| `Home` hero had noticeably taller inter-line gaps (`18.5 / 19.5pt`) than the other surfaces (`13.5 / 14.5pt`) | `components/court/CourtParts.tsx`: unified `titleBlock` / `titlePlace` spacing across all four surfaces |
| `CourtListItem` used `20pt` horizontal inset instead of card gutter token | `components/court/CourtParts.tsx`: `Layout.screenGutter` (`20`) on Home/Drawer/Court detail; `Space.lg` (`16`) inside `CourtListItem` |
| `CourtTabBar` (`9.5pt`) and `Pill` (`9pt`) labels sat below Apple's `11pt` minimum | `components/court/CourtParts.tsx`: raised both to `FontSizes.xs` (`11pt`) — dropping `court-live` & `court-feed-tomorrow` sub-11pt debt from **`4 → 0`** at all three widths |
| Sheet panning could be hijacked by horizontal chart drags/light taps; keyboard stayed open on drag | `components/sheet/AppBottomSheetModal.tsx`: `activeOffsetY={[-12, 12]}`, `failOffsetX={[-12, 12]}`, `enableOverDrag={false}`, `enableBlurKeyboardOnGesture` |
| Duplicate `320` peek fallback and redundant `onLayout` height state churn | `components/sheet/CourtSheetHost.tsx` & `CourtSheetContent.tsx`: reused `DRAWER_PEEK_FALLBACK`, rounded with `Math.ceil`, guarded with `lastPeekHeightRef` and `prev === next ? prev : next` |
| Unmemoized chart gesture recognizers could detach during parent re-renders | `components/court/CourtBusyChart.tsx`: memoized `pan`, `tap`, and `daySwipe` with `useEffect`-synced callback refs (`scrubRef`, `swipeDayRef`). Kept `.runOnJS(true)` |
| Gate text under `11pt` / low contrast / small link targets | `components/sheet/CourtSheetContent.tsx`: raised gate text to `11pt`, `Colors.muted`, `hitSlop={15}` for 44pt targets |
| Static `Dimensions.get("window").height` in sheet modals | `components/sheet/RunFlowSheet.tsx` & `components/ui/GameResultModal.tsx`: switched to reactive `useWindowDimensions().height` |

## Four matching hero surfaces (`393 × 852`)

![Four matching hero surfaces at 393pt](continuity-393-four-surfaces.png)

## Annotated before / after (`393 × 852`, mapped to `file:line`)

Raw `before/`, `after/`, and `pairs/` images stay unaltered. Each annotated copy
highlights what moved with color-coded numbered callouts mapped directly to
`fb6306d`: **orange** = visible layout/type change, **cyan** = behavioral /
gesture / lifecycle change (still frame unchanged), **amber** = pre-existing
observation intentionally not changed.

| Surface | Annotated comparison |
| --- | --- |
| Explore | ![Explore annotated](annotated/explore-393-annotated.png) |
| Home | ![Home annotated](annotated/home-feed-393-annotated.png) |
| Court detail | ![Court detail annotated](annotated/court-live-393-annotated.png) |
| Drawer peek | ![Drawer peek annotated](annotated/explore-drawer-393-annotated.png) |
| Expanded drawer | ![Expanded drawer annotated](annotated/explore-drawer-expanded-393-annotated.png) |
| Court feed (Tomorrow) | ![Court feed Tomorrow annotated](annotated/court-feed-tomorrow-393-annotated.png) |
| Schedule court picker | ![Schedule court picker annotated](annotated/schedule-court-picker-393-annotated.png) |

## Clean before (`100c639`) vs After (`fb6306d`) — `393 × 852` pairs

| Surface | Side-by-side pair |
| --- | --- |
| Explore | ![Explore before and after](pairs/explore-393-pair.png) |
| Home | ![Home before and after](pairs/home-feed-393-pair.png) |
| Court detail | ![Court detail before and after](pairs/court-live-393-pair.png) |
| Drawer peek | ![Drawer peek before and after](pairs/explore-drawer-393-pair.png) |
| Expanded drawer | ![Expanded drawer before and after](pairs/explore-drawer-expanded-393-pair.png) |
| Court feed (Tomorrow) | ![Court feed Tomorrow before and after](pairs/court-feed-tomorrow-393-pair.png) |
| Schedule court picker | ![Schedule court picker before and after](pairs/schedule-court-picker-393-pair.png) |

## Full three-size snapshot archive (`after`, `fb6306d`)

### 375 × 667 (iPhone SE)

| Explore | Home | Court detail | Drawer peek | Expanded drawer | Tomorrow | Picker |
| --- | --- | --- | --- | --- | --- | --- |
| [![explore 375](after/375x667/explore.png)](after/375x667/explore.png) | [![home 375](after/375x667/home-feed.png)](after/375x667/home-feed.png) | [![court 375](after/375x667/court-live.png)](after/375x667/court-live.png) | [![drawer 375](after/375x667/explore-drawer.png)](after/375x667/explore-drawer.png) | [![expanded 375](after/375x667/explore-drawer-expanded.png)](after/375x667/explore-drawer-expanded.png) | [![tomorrow 375](after/375x667/court-feed-tomorrow.png)](after/375x667/court-feed-tomorrow.png) | [![picker 375](after/375x667/schedule-court-picker.png)](after/375x667/schedule-court-picker.png) |

### 393 × 852 (iPhone 15 / 16)

| Explore | Home | Court detail | Drawer peek | Expanded drawer | Tomorrow | Picker |
| --- | --- | --- | --- | --- | --- | --- |
| [![explore 393](after/393x852/explore.png)](after/393x852/explore.png) | [![home 393](after/393x852/home-feed.png)](after/393x852/home-feed.png) | [![court 393](after/393x852/court-live.png)](after/393x852/court-live.png) | [![drawer 393](after/393x852/explore-drawer.png)](after/393x852/explore-drawer.png) | [![expanded 393](after/393x852/explore-drawer-expanded.png)](after/393x852/explore-drawer-expanded.png) | [![tomorrow 393](after/393x852/court-feed-tomorrow.png)](after/393x852/court-feed-tomorrow.png) | [![picker 393](after/393x852/schedule-court-picker.png)](after/393x852/schedule-court-picker.png) |

### 430 × 932 (Pro Max)

| Explore | Home | Court detail | Drawer peek | Expanded drawer | Tomorrow | Picker |
| --- | --- | --- | --- | --- | --- | --- |
| [![explore 430](after/430x932/explore.png)](after/430x932/explore.png) | [![home 430](after/430x932/home-feed.png)](after/430x932/home-feed.png) | [![court 430](after/430x932/court-live.png)](after/430x932/court-live.png) | [![drawer 430](after/430x932/explore-drawer.png)](after/430x932/explore-drawer.png) | [![expanded 430](after/430x932/explore-drawer-expanded.png)](after/430x932/explore-drawer-expanded.png) | [![tomorrow 430](after/430x932/court-feed-tomorrow.png)](after/430x932/court-feed-tomorrow.png) | [![picker 430](after/430x932/schedule-court-picker.png)](after/430x932/schedule-court-picker.png) |

Full matching `before/` captures from `main` (`100c639`) are archived in [`before/`](before/) at all three sizes (`375x667`, `393x852`, `430x932`).

## Measured ink-band alignment (`393 × 852`, in `pt`)

Measured directly from the rendered 2× PNGs (pixel bands ÷ 2).

| Surface | Gap above / below name (`BEFORE`) | Gap above / below name (`AFTER`) | Numeral vs circle center (`BEFORE` web) | Numeral vs circle center (`AFTER` web) |
| --- | --- | --- | --- | --- |
| Explore | `13.5 / 13.5` | `15.5 / 13.5` | `-0.5pt` | `+1.5pt` |
| Home | **`18.5 / 19.5`** | **`14.5 / 13.5`** | `+0.5pt` | `+2.5pt` |
| Court detail | `13.5 / 14.5` | `15.5 / 14.5` | n/a (arc faint on card bg) | n/a (arc faint on card bg) |
| Drawer peek | `13.5 / 14.5` | `15.5 / 14.5` | `+0.5pt` | `+2.5pt` |
| Expanded drawer | `13.5 / 14.5` | `15.5 / 14.5` | `+0.5pt` | `+2.5pt` |

**Why the web numeral delta shifted `+2.0pt` (`-0.5/+0.5 → +1.5/+2.5`):**
Web CSS splits leading symmetrically, so the old `translateY: -2` band-aid hid `Oswald`'s natural asymmetric font box (`asc=1193`, `desc=-289`, `capHeight=810`) on web while pushing `'4'` `7.7pt` too high on real iOS CoreText (Build 48). Removing `translateY` and crushed `lineHeight` lets every platform lay out from the font's true metrics. Real iPhone CoreText rendering still needs to be confirmed via PR #95's Expo Go QR.

## Automated DOM audit (`scripts/visual-qa/run.mjs`)

7 states × 3 widths = **21 BEFORE + 21 AFTER renders**. Raw counts in [`measurements.json`](measurements.json).

| Metric | `BEFORE` (`100c639`) | `AFTER` (`fb6306d`) |
| --- | --- | --- |
| Hard failures (clipping, overlap, off-screen, sideways scroll) | `0` | **`0`** |
| Above-baseline warnings (`home-feed` at 393 & 430 — pre-existing) | `4` | **`4` (unchanged)** |
| Text under 11pt | `127` | **`103` (−24)** |
| Text under 4.5:1 contrast | `0` | **`0`** |
| Controls under 44 × 44pt (DOM; `hitSlop` invisible on web) | `14` | **`14` (unchanged)** |

`court-live` and `court-feed-tomorrow` dropped from `4 → 0` sub-11pt labels at every width (`375`, `393`, `430`). Remaining `smallText` / `smallTarget` counts are unchanged pre-existing debt on `main` (tab bar labels `9px`, `MetricStrip` captions `7.5px`, `GOING` `64×32` with native `hitSlop={6}`, `DEFAULT` `8px`).

### Pre-existing observation (not changed in PR #95)
- On `court-live` in **both** `BEFORE` (`100c639`) and `AFTER` (`fb6306d`), a sliver of the `7 PM` row peeks below the sticky `TODAY` chart header after auto-scrolling to `NOW`. Logged here, not silently changed.

## Reproduction

```bash
# AFTER (PR #95 at fb6306d)
EXPO_PUBLIC_SUPABASE_URL=https://ci-placeholder.invalid \
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ci_placeholder \
pnpm export:web -- --output-dir /tmp/pr95-export-after --clear

CHROMIUM_PATH=/usr/bin/google-chrome \
QA_ONLY=explore,home-feed,court-live,court-feed-tomorrow,schedule-court-picker \
node scripts/visual-qa/run.mjs /tmp/pr95-export-after --out /tmp/pr95-qa-after

# BEFORE (main at 100c639 in a detached worktree)
git worktree add --detach /tmp/pr95-before-src 100c639
pnpm --dir /tmp/pr95-before-src install --offline --frozen-lockfile
EXPO_PUBLIC_SUPABASE_URL=https://ci-placeholder.invalid \
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ci_placeholder \
pnpm --dir /tmp/pr95-before-src export:web -- --output-dir /tmp/pr95-export-before --clear

CHROMIUM_PATH=/usr/bin/google-chrome \
QA_ONLY=explore,home-feed,court-live,court-feed-tomorrow,schedule-court-picker \
node scripts/visual-qa/run.mjs /tmp/pr95-export-before --out /tmp/pr95-qa-before
```

## Coverage boundaries (NOT proven by browser captures)
- **Native iOS CoreText rendering** of `Oswald` natural metrics (`Explore`, `Home`, `Drawer`, `Court detail`).
- **Native gestures & keyboard:** `AppBottomSheetModal` drag thresholds (`activeOffsetY` / `failOffsetX`), `enableOverDrag={false}`, `enableBlurKeyboardOnGesture`, and `CourtBusyChart` pan/tap/daySwipe feel on a real phone.
- **`GameResultModal`:** switched to `useWindowDimensions()`, not triggered by the isolated static screen suite.
- **Dynamic Type, iOS safe areas, VoiceOver, haptics, Mapbox tiles, live Supabase data / Realtime.**
- **`CourtDrawerGate` paywall overlay:** not triggered for the signed-in fixture account.

## Exact changed-file trail (`100c639..fb6306d`)
- `components/court/CourtParts.tsx`
- `components/court/CourtBusyChart.tsx`
- `components/sheet/AppBottomSheetModal.tsx`
- `components/sheet/CourtSheetContent.tsx`
- `components/sheet/CourtSheetHost.tsx`
- `components/sheet/RunFlowSheet.tsx`
- `components/ui/GameResultModal.tsx`
- `docs/CURRENT_STATE.md`, `docs/FEEDBACK_TRACKER.md`, `docs/RELEASE.md`, `docs/product/DESIGN.md`, `docs/product/design-qa/README.md`
