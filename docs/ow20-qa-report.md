# Skybound Open World 2.0 (OW2.0) QA & Verification Report

**Date:** 2026-12-01  
**Verifier:** `qa-verifier`  
**Workspace:** `C:\Users\user\Documents\Codex\2026-11-06\new-chat-2\work\skybound-public`  
**Verification Method:** Node physics/suite runners + Playwright (`playwright-core`) driving local Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`) against a local static HTTP server serving `dist/` (with `/api/community` and `/api/event` stubbed to `200 {"stats":false}` because the static server does not run Cloudflare Functions).

---

## 1. Executive Summary & Before / After Comparison

All automated unit suites, all 100-aircraft movement physics tests, and all 11 real-browser OW2.0 E2E stages pass with **0 uncaught `pageerror`s** and **0 local `console` errors** after the final edits. Three functional/UI defects discovered during browser QA (top-center HUD overlap, Unified Map tile redraw click hang, and `#start2D` infinite click recursion) were reported to the swarm, fixed by `@ui-architect`, `@systems-eng`, and `@core-integrator`, and re-verified as passing.

| Metric / Gate | Baseline (Before OW2.0) | OW2.0 Final (Verified) | Delta / Status |
|---|---|---|---|
| **100-Aircraft Movement (`verify-all100-movement.cjs`)** | **25 failures** (`king350`, `atr72`, `atr42`, `q400`, `twotter`, `dornier228`, `saab340`, `c130j`, `a400m` stuck/crawling at `0.00..7.41 m/s` from `thrust: 4500` clobbering `power`) | **0 failures** (100/100 pass across `runway`, `air`, `cold` post-startup, and upgraded `runway`) | Fixed (`100/100 PASS`) |
| **Core Regression Suite (`run-all-tests.cjs`)** | Not run at OW2.0 baseline | **60 / 60 PASS** | Pass |
| **Mobile Clean UI Suite (`verify-mobile-clean-ui.cjs`)** | Not run at OW2.0 baseline | **ALL MOBILE CLEAN UI CHECKS PASSED!** | Pass |
| **Initial Boot Time (Desktop `1280x720`, headless Chrome)** | `49,650 ms` | `17,626 ms` (`bootReady: true`, staged `boot-loader.js`) | `-64.5%` (`-32,024 ms`) |
| **Default Start Mode (`#startType`)** | `cold` (silent stuck risk before startup) | `runway` (`startTypeDefault: "runway"`) | Fixed |
| **Desktop FPS (`1280x720`, headless Chrome)** | `2.4 FPS` (`avg 416.35 ms`, `p95 449.6 ms`) | `19.0 FPS` (`avg 52.52 ms`, `p95 83.3 ms`, `auto`/`balanced`, `resolutionScale: 0.88`) | `+692% FPS` (`-87.4%` frame time) |
| **Mobile FPS (`844x390`, headless Chrome)** | `2.7 FPS` (`avg 369.7 ms`, `p95 383.0 ms`) | `14.2 FPS` (`avg 70.45 ms`, `p95 83.3 ms`, `ultra`, `resolutionScale: 1`) | `+426% FPS` (`-80.9%` frame time) |
| **Diagnostics Instrumentation (`SkyboundPerfDiag`)** | Absent (`perfDiag: null`) | Active (`drawCalls`, `triangles`, `geometries`, `textures`, `heapUsedMB`, frame timings) | Implemented |
| **10-Cycle Restart Heap (`--expose-gc`)** | Untested at baseline | `444.52 MB -> 545.40 MB` (`+100.88 MB` across 10 cycles; `geometries 1215 -> 1299`) | Measured (see Sec 4) |

---

## 2. Change Log (Modified & Added Files)

File inventory verified via `git status --short`:

### Modified (`dist/`)
- `dist/index.html`, `dist/iphone.html` — OW2.0 script/CSS integration, mobile `viewport-fit=cover` and safe-area structure, `#start2D` / recovery UI hooks.
- `dist/ow20-ui.css` / `dist/ow20-menu-hud.js` (added) — 6-entrance OW2.0 sidebar, 1-click `#ow20QuickFlyBtn`, 4-step Free Flight wizard, collapsed `#ow20AdvancedEnv`, 3 HUD modes (`immersive`, `standard`, `full`), 4 vehicle HUDs (`airliner`, `tactical`, `helicopter`, `ground`), and non-overlapping top-center HUD layout.
- `dist/physics.js`, `dist/fleet-expansion.js`, `dist/helicopter.js`, `dist/controls.js`, `dist/flight.js` — Fixed turboprop/multi-engine `thrust` vs `power` clobbering, default `#startType` set to `runway`, integrated OW2.0 `InputManager`, `PerfDiagnostics`, `MissionStateMachine`, `Tutorial6Stage`, `UnifiedMap`, pause/resume/restart cleanup, and removed `#start2D` recursive click loop.
- `dist/glass-hud.js` — Resolved ALT tape tick overlap and HUD mode presentation.
- `dist/touch-controls.js`, `dist/mobile-clean-ui.css`, `dist/mobile-clean-ui.js` — `pointerId`-isolated multi-touch virtual stick + brake controls, tablet/phone responsive HUD rules.
- `dist/multiplayer.js` — Honest connection state (`connecting` / `isConnected: false` until broker confirmation), same-context `BroadcastChannel` fallback/cleanup, and disconnect teardown.
- `dist/operations.js` — Mission/operations integration with OW2.0 state machine and storage.

### Added (`dist/`, `docs/`, Tests)
- `dist/boot-loader.js` — Real staged boot progress, script load failure detection, Retry, Low-Quality Safe Mode (`triggerSafeMode()`), `#start2D` fallback launcher, and WebGL context loss banner (`#webglRecoveryBanner`).
- `dist/input-manager.js` — Unified input handling (`InputManager`) and `pro`/`standard` control mode persistence.
- `dist/mission-state-machine.js` — `SkyboundMissionSM` lifecycle state machine through `DEBRIEF` and persistence.
- `dist/perf-diagnostics.js` — Runtime FPS, frame time, draw call, triangle, geometry, texture, and heap telemetry (`SkyboundPerfDiag`).
- `dist/tutorial-6stage.js` — State-driven 6-stage tutorial progression verifying user telemetry (`input_axes`, `input_throttle`, `camera_view`, etc.) before stage completion.
- `dist/unified-map.js` — `#unifiedMapOverlay` supporting `minimap`, `vector`, `taiwan`, and `satellite` layers with throttled `scheduleDraw()` (`100 ms`) and `z-index: 1500`.
- `docs/ow20-bug-audit.md` — Initial live-site and codebase audit (`@auditor`).
- `verify-all100-movement.cjs` — Deterministic 100-aircraft movement verifier across `runway`, `air`, `cold` (post-startup), and upgraded `runway` states.
- `tests/ow20-e2e.mjs` — Real Chrome OW2.0 E2E & benchmark suite (`--baseline`, `--tail`, and full suite modes).
- `docs/ow20-qa-report.md` — This verification report.

---

## 3. Repro & Verification Evidence

### 3.1 Automated Suites (Run After All Final Edits)

1. **`node verify-all100-movement.cjs`** (exit `0`)
   - Output: `PASS: All 100 aircraft passed runway, air, cold (post-startup), and upgraded runway movement checks (0 failures).`
   - Per-category observed kinematics:
     - `trainer` (14): `runway=21.4..33.3 m/s (avg accel 3.18 m/s^2) | cold=21.4..33.3 m/s | air=46.5..79.8 m/s`
     - `fighter` (20): `runway=51.2..106.2 m/s (avg accel 6.09 m/s^2) | cold=51.2..106.2 m/s | air=97.1..145.7 m/s`
     - `airliner` (25): `runway=28.9..35.8 m/s (avg accel 2.96 m/s^2) | cold=28.9..35.8 m/s | air=94.3..114.3 m/s`
     - `cargo` (13): `runway=29.1..44.1 m/s (avg accel 3.24 m/s^2) | cold=29.1..44.1 m/s | air=79.6..113.9 m/s`
     - `helicopter` (8): `runway=33.5..54.7 m/s (avg accel 5.28 m/s^2) | cold=6.6..30.2 m/s | air=14.8..25.5 m/s`
     - `prop` (10): `runway=43.2..43.9 m/s (avg accel 4.36 m/s^2) | cold=43.2..43.9 m/s | air=65.8..89.3 m/s`
     - `business` (10): `runway=28.9..29.0 m/s (avg accel 2.90 m/s^2) | cold=28.9..29.0 m/s | air=81.5..105.6 m/s`
2. **`node run-all-tests.cjs`** (exit `0`)
   - Output: `ALL 60 TESTS PASSED!`
3. **`node verify-mobile-clean-ui.cjs`** (exit `0`)
   - Output: `ALL MOBILE CLEAN UI CHECKS PASSED!`

### 3.2 Real Chrome OW2.0 E2E Suite (`node tests/ow20-e2e.mjs`)

Final run (`[OW2.0 E2E PASS]`, saved to `C:\Users\user\.gemini\antigravity\brain\76267004-b428-4e32-bbeb-0a3ab049e515\ow20-e2e-results.json`):

- **Stage 1 — Boot & Main Menu:** `bootTotalMs: 17626`, `bootReady: true`, `startTypeDefault: "runway"`, `entrancesCount: 6`, all 6 OW2.0 globals present.
- **Stage 2 — Wizard & 1-Click Quick Flight:** 4-step wizard + aircraft/airport switching (`chosenAc: "c130j"`), collapsed `#ow20AdvancedEnv`, 1-click `#ow20QuickFlyBtn` verified.
- **Stage 3 — Takeoff, Cruise, Landing, Controls, Camera & 3 HUD Modes:** Keyboard thrust/pitch/brake moved position/altitude/speed; pause, resume, restart, camera views, and `immersive` / `full` / `standard` HUD modes verified.
- **Stage 4 — Unified Map (`#unifiedMapOverlay`):** Unforced clicks switched across `["minimap", "vector", "taiwan", "satellite"]` without interrupting flight or freezing input.
- **Stage 5 — 4 Vehicle HUDs:** Verified switching across `a223` (`airliner`), `sf16` (`tactical`), `sh6` (`helicopter`), and `ground` (`ground`).
- **Stage 6 — 6-Stage Tutorial State-Driven Progression:** Stage 1 does not auto-complete without user input; completed (`stageCompleted: true`) after real `input_axes`, `input_throttle`, and `camera_view` telemetry; Stage 2 initialized cleanly.
- **Stage 7 — Mission Completion & `localStorage` Persistence:** `SkyboundMissionSM` transitioned to `DEBRIEF`; `hudMode: "full"` and `controlMode: "pro"` persisted across browser reload.
- **Stage 8 — 10-Cycle Restart Memory & Listener Stability (`--expose-gc`):** 10 consecutive Enter Flight -> Fly -> End Flight -> Restart cycles completed without crash (`444.52 MB -> 545.40 MB`).
- **Stage 9 — Multiplayer Room Join, Sync & Cleanup:** Verified honest pre-join `isConnected: false`; two independent contexts (`OW20QA-VSAA`) remained `state: "connecting", isConnected: false` when external MQTT broker did not confirm handshake; same-context `BroadcastChannel` peer sync verified (`sameCtxPeersBefore: ["LOCAL-B"]`) and disconnect cleanup verified (`sameCtxPeersAfter: []`).
- **Stage 10 — Mobile (`844x390`), Tablet (`1024x768`) & `iphone.html`:** `overflow: false`, `viewportFitCover: true`, `stickWidth: 89.6875`, `brakeHeight: 44`, multi-touch `pointerId` isolation (`activeStick: true, activeBrake: true, brakeHeld: true`), 0 `pageerror`s.
- **Stage 11 — Network Block, Safe Mode, WebGL Recovery & 2D Fallback:** Blocking `taiwan-city.js` surfaced `資源載入失敗：taiwan-city.js` + Retry + Safe Mode + 2D Fallback buttons; `triggerSafeMode()` set `quality='low'`; `webglcontextlost`/`webglcontextrestored` toggled `#webglRecoveryBanner`; `#start2D` click executed without recursion or errors.

### 3.3 Defects Caught During QA & Verified Fixed

1. **Top-center HUD & ALT tape overlap** (Board `#114` -> fixed by `@ui-architect` `#115`): `#ow20HudToolbar` / `#approachCoach` / `#geModeBar` overlapped, and ALT tape tick labels collided. Visually verified fixed in `ow20-desktop-flight-hud.png`.
2. **Unified Map `minimap` click hang** (Board `#119` -> fixed by `@systems-eng` `#125`): Satellite tile redraw storm + z-index caused `#unifiedMapOverlay [data-umap-layer="minimap"]` clicks to time out. Fixed via `100 ms` `scheduleDraw()` throttle and `z-index: 1500`; verified with real clicks in Stage 4 (`ow20-unified-map.png`).
3. **`#start2D` infinite click recursion** (Board `#128` -> fixed by `@systems-eng` `#129` & `@core-integrator` `#130`): `flight.js` called `byId('start2D')?.click()` inside the `boot-loader.js` wrapper, causing `Maximum call stack size exceeded`. Verified fixed in Stage 11 (`#start2D` fallback test).

### 3.4 Screenshot Evidence Index

Saved under `C:\Users\user\.gemini\antigravity\brain\76267004-b428-4e32-bbeb-0a3ab049e515\screenshots\`:

- **Baseline:** `baseline-desktop-menu.png`, `baseline-desktop-flight.png`, `baseline-mobile-menu.png`, `baseline-mobile-flight.png`
- **Desktop Menu & Wizard:** `ow20-desktop-menu.png`, `ow20-wizard-step4.png`
- **Flight, Map & Vehicle HUDs:** `ow20-desktop-flight-hud.png`, `ow20-unified-map.png`, `ow20-hud-airliner.png`, `ow20-hud-tactical.png`, `ow20-hud-helicopter.png`, `ow20-hud-ground.png`
- **Tutorial, Mobile/Tablet & Recovery:** `ow20-tutorial-stage1.png`, `ow20-mobile-menu.png`, `ow20-mobile-flight.png`, `ow20-tablet-flight.png`, `ow20-network-failure.png`

---

## 4. FPS, Draw Calls & Memory Benchmarks

### 4.1 Desktop vs Mobile Runtime Telemetry (Headless Chrome)

| Viewport | Quality / Scale | FPS | Avg Frame (ms) | P95 Frame (ms) | Draw Calls | Triangles | Geometries | Textures | JS Heap Used (MB) |
|---|---|---|---|---|---|---|---|---|---|
| **Baseline Desktop (`1280x720`)** | Legacy default | `2.4` | `416.35` | `449.6` | n/a | n/a | n/a | n/a | `1015.65` (`1105.35` total) |
| **OW2.0 Desktop (`1280x720`)** | `auto`/`balanced`, `scale 0.88` | `19.0` | `52.52` | `83.3` | `2538` | `3,036,204` | `1975` | `153` | `1236.59` |
| **Baseline Mobile (`844x390`)** | Legacy default | `2.7` | `369.70` | `383.0` | n/a | n/a | n/a | n/a | `762.34` (`858.29` total) |
| **OW2.0 Mobile (`844x390`)** | `ultra`, `scale 1.0` | `14.2` | `70.45` | `83.3` | `2881` | `1,251,498` | `1496` | `138` | `517.53` |

*(Note: Chrome headless runs without native dedicated mobile/desktop GPU scheduling in the same profile as interactive desktop/phone hardware; absolute FPS values reflect headless software/composited Chrome on Windows, while the relative speedup vs baseline uses the exact same browser environment.)*

### 4.2 10-Cycle Restart Memory Stability (`--js-flags=--expose-gc`)

Consecutive `Enter Flight -> Fly -> End Flight -> Restart` cycles:
- **Post-GC Heap (MB) Cycle 1 → 10:** `444.52 -> 466.01 -> 473.27 -> 473.50 -> 488.25 -> 508.00 -> 519.79 -> 536.28 -> 547.00 -> 545.40`
- **Net Heap Growth:** `+100.88 MB` (`444.52 MB` to `545.40 MB`)
- **Three.js Resource Delta:** `geometries: 1215 -> 1299` (`+84`), `textures: 125 -> 129` (`+4`)

---

## 5. Explicit List of Unverified / Deferred Items & Minor Known Observations

Per strict verification discipline, the following items were **not** fully verified end-to-end in real time and are documented explicitly:

1. **30-Minute Real-Time Endurance Flight (UNVERIFIED):** Replaced in automated QA by the shortened **10-cycle Enter/Fly/End/Restart stress test** (`--expose-gc`) plus multi-stage browser flight checks. A continuous 30-minute real-time flight session was **not** run; long-term heap plateau vs `+100.88 MB` / `+84 geometries` trend over 10 cycles requires real-time observation if shipping a long-session build.
2. **External MQTT Cross-Context Live Peer Sync (UNVERIFIED IN LOCAL RUN):** Two independent browser contexts (`OW20QA-VSAA`) remained in honest `state: "connecting"` (`isConnected: false`) over the 3.5 s browser test window because the external MQTT broker handshake did not complete in the local headless environment. Same-context `BroadcastChannel` peer sync (`LOCAL-B`) and disconnect cleanup (`[]`) passed deterministically.
3. **Physical iOS Safari & Android Chrome Hardware Testing (UNVERIFIED):** Mobile (`844x390`) and Tablet (`1024x768`) checks ran via Playwright touch/viewport emulation on Windows desktop Chrome. Real-device GPU FPS, thermal throttling, iOS audio unlock quirks, and physical notch `env(safe-area-inset-*)` rendering remain unverified on hardware.
4. **Full Browser Walkthrough of Tutorial Stages 2–6 & Complete `PARKED -> SERVICE -> DEBRIEF` Gate Sequence (PARTIALLY VERIFIED):** Real-browser QA verified Tutorial Stage 1 telemetry completion + Stage 2 init and `SkyboundMissionSM` `DEBRIEF` transition; full multi-minute browser runs through Tutorial Stages 2–6 and every physical airport parking/service gate rely on `@systems-eng`'s Node/unit tests rather than full continuous live flights.
5. **Cloudflare Functions `/api/community` & `/api/event` Endpoints (STUBBED IN LOCAL E2E):** Because the local test harness serves `dist/` over static HTTP without Cloudflare Functions (`functions/api/community.js`), `/api/community` otherwise logs `404`; `tests/ow20-e2e.mjs` stubs `/api/community` and `/api/event` to `200 {"stats":false}` so client JS errors remain strictly isolated.
6. **Minor P3 Visual Layout Observation (`ow20-mobile-menu.png`):** On `844x390` landscape phone menu, the legacy bottom-right `#quickControls` pill (`▸ 操控設定 · 55%`) slightly overlaps the `選擇飛機` dropdown and `.geo-credit`, and the 6th sidebar item (`世界探索`) sits close to the bottom edge. Non-blocking for function, flagged as minor polish.
