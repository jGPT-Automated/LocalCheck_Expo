## Outcome

<!-- What is better for the user? Keep this specific and observable. -->

## Scope

<!-- Important files/contracts changed and intentionally excluded work. -->

## Risk classification

- [ ] JavaScript, styles, or assets only; compatible with installed runtime
- [ ] Native dependency, plugin, permission, entitlement, Expo config, or SDK
- [ ] Supabase migration, RLS, RPC, Realtime, or Edge Function
- [ ] Authentication, privacy, destructive write, or account lifecycle
- [ ] No production release is required

## Verification

### Automated

- [ ] `pnpm check:release`
- [ ] `git diff --check`
- [ ] Focused regression test added or not applicable (explain below)

### Runtime evidence

<!-- Accounts, browser, device, iOS/build, meaningful states, screenshots. -->

- [ ] Browser preview (or isolated `pnpm export:web` + `scripts/visual-qa/run.mjs` when auth/preview is unavailable)
- [ ] For visual/UI changes: committed checkpoint under `docs/product/design-qa/<yyyy-mm-dd>-<topic>/` (`before/` + `after/` raw PNGs at `375×667`, `393×852`, `430×932`; `pairs/`; `annotated/` mapped to `file:line` hunks distinguishing visible / behavioral / pre-existing items; `measurements.json`; `README.md`)
- [ ] Embedded `raw.githubusercontent.com` images in this PR body are pinned to an immutable commit SHA (never `/tmp` or ephemeral artifact links)
- [ ] Four-surface continuity strip (`Explore`, `Home`, `Court detail`, `Expanded drawer`) included if shared court components changed
- [ ] iPhone development build / TestFlight / Expo Go PR preview checked (or explicitly listed as pending under Handoff)
- [ ] Two to four simultaneous signed-in users where interaction changed
- [ ] Allowed and denied user where authorization changed

## Delivery and recovery

- Migration/function action: <!-- none, exact command/action, order -->
- EAS action: <!-- none, PR preview, production OTA, new TestFlight binary -->
- Rollback/recovery: <!-- exact safe path -->

## Handoff

- Remaining risk or blocker (and what was **not** verified on a real phone):
- Pre-existing issues observed but intentionally not changed in this PR:
- Exact next action:
- Documentation updated in this PR (AGENTS.md "Docs on every push"; CI checks the file-based ones on every push, not whether they're true):
  - [ ] `docs/CURRENT_STATE.md` — what changed and what is true now (always)
  - [ ] `docs/product/design-qa/README.md` — if a visual checkpoint folder was added
  - [ ] `docs/SUPABASE.md` — if anything under `supabase/` changed
  - [ ] `docs/RELEASE.md` — if builds, previews, OTA or native config changed
  - [ ] `docs/GITHUB.md` — if CI or this template changed
  - [ ] `docs/runbooks/REVENUECAT.md` — if purchase code changed
  - [ ] `docs/product/DECISIONS.md` — if Jesse made a decision
  - [ ] `docs/product/DESIGN.md` — if layout, components or wording rules changed
  - [ ] `docs/product/PRODUCT.md` — if what the app does for players changed
