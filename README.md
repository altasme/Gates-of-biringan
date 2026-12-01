# Gates of Biringan

Mobile-first, landscape 2D strategy game (Phaser 4 + TypeScript + Vite). Alternate-history fantasy; see `docs/SPEC.md` (the master spec) and `docs/DECISIONS.md`.

## Commands

```bash
npm ci              # install exact pinned versions
npm run dev         # dev server (reachable on the network)
npm run check       # typecheck + lint + validate-data + tests + build (what CI runs)
```

Headless battles: `npm run sim -- --scenario=test-1 --runs=1000` (scenarios: test-1, test-night, test-kapre).

Other scripts: `npm run typecheck`, `npm run lint`, `npm run validate-data`, `npm test`, `npm run build`, `npm run preview`.

## Preview in GitHub Codespaces

Run `npm run dev`; Codespaces forwards port 5173. Open the forwarded URL from the Ports tab.

## Preview on the Redmi 14C

1. Merge to `main`. CI runs the checks and deploys the web build to GitHub Pages (repo Settings → Pages → Source: GitHub Actions, once).
2. Open `https://<owner>.github.io/<repo>/` in Chrome on the phone, in landscape.
3. Check: menu fits the screen, "Start Test Battle" opens the lane, ◀ ▶ pan, drag pans, Back returns, switching apps and returning resumes cleanly.

## Android debug APK (Redmi 14C)

Every push builds `app-debug.apk` in CI (the `apk` job). Open the run in the repo's Actions tab, download the artifact `gates-of-biringan-debug-apk`, unzip it, copy `app-debug.apk` to the phone and install it (allow installs from your file manager). It is a debug build: not signed for release. Local builds need Android Studio / SDK; use `npm run build && npx cap sync android` then `./gradlew assembleDebug` in `android/`.

## Layout

```text
src/sim/        pure TypeScript rules, no Phaser/DOM (ESLint enforces this)
src/data/       JSON balance + strings, validated by npm run validate-data
src/render/     Phaser views of sim state (from Phase 1)
src/scenes/     Boot, MainMenu, Battle
src/ui/         touch components
src/platform/   SaveStorage, SaveManager, Lifecycle, screen sizing
docs/           SPEC, DECISIONS, RISK_REGISTER, DEVLOG, ART_BIBLE, TEST_PLANS
```
