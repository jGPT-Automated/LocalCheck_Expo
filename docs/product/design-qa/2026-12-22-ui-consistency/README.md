# UI consistency pass — BEFORE (`main` `9cb2be0`) vs AFTER (`codex/ui-consistency-release`)

Side-by-side captures at `393×852` (2× rendered in Playwright + headless Chromium, downscaled to 1× for gallery), same isolated Supabase fixtures and fixed clock (`Oct 17, 2026, 6:30 PM Central`).

- **Automated checks:** `pnpm check` passed (TypeScript, all test suites, `check:design`, `check:docs`), `npx expo-doctor` passed **18/18** (was 17/18).
- **DOM audit (`375×667` + `393×852`):** zero clipping, zero overlap, zero off-screen text, zero sideways scroll, and **zero low-contrast text** (`4.5:1`: `0` issues). Sub-11pt text count dropped from `279` (`main`) to `261` (`codex/ui-consistency-release`).
- **Known stale baseline notes:** `schedule-actions` times out in both `main` and this branch because the old FAB selector was removed in PR #88 (D65). `home-feed`/`home-scrolled` `GOING` (`64×32`) has native `hitSlop={6}` not visible to DOM rects.

| Screen | Pair |
| --- | --- |
| Explore | ![Explore before and after](explore-393-pair.png) |
| Home | ![Home before and after](home-feed-393-pair.png) |
| Court detail | ![Court detail before and after](court-live-393-pair.png) |
| Expanded court drawer | ![Expanded drawer before and after](explore-drawer-expanded-393-pair.png) |
| Schedule | ![Schedule before and after](schedule-393-pair.png) |
| Me → Friends | ![Me Friends before and after](me-friends-393-pair.png) |
| Me → Inbox | ![Me Inbox before and after](me-inbox-393-pair.png) |
| Settings | ![Settings before and after](settings-393-pair.png) |
| Onboarding (name & sport) | ![Onboarding before and after](onboarding-name-393-pair.png) |
