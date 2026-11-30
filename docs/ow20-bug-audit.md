# SKYBOUND OPEN WORLD 2.0 — Sec 01 Full Code Audit & Live Site Check

**Audit Date:** 2026-12-01  
**Workspace:** `dist/` (`index.html`, `iphone.html`, 9 CSS stylesheets, 70+ JS modules)  
**Live Comparison:** `https://skybound-air.pages.dev/` (HTTP 200, 60,224 bytes)  
**Scope:** Root causes of aircraft immobility across all 100 aircraft, UI/CSS conflicts & HUD overlaps, input/focus traps, listener/memory leaks across `start()`/`menu()` cycles, WebGL context-loss handling, loading progress truthfulness, mission state machine contradictions, multiplayer room/interpolation issues, and test/DOM ID dependencies.

---

## 1. Live Site (`https://skybound-air.pages.dev/`) vs Local `dist/`

1. **Same core bugs are live in production:**
   - Live `index.html` ships the exact same `#startType` default (`<select id="startType"><option value="cold">停機位冷艙</option>...`) and the exact same 9 CSS stylesheets in identical order.
   - Live `dist/flight.js` ships the exact same `upgMods` thrust-clobber bug (`baseAc.thrust||4500`), missing `webglcontextrestored` recovery, fake boot progress bar, and listener/timer leaks.
2. **Minor version drift between local `dist/index.html` and live site:**
   - Local `dist/index.html` has `&surface=175` appended to `airport-pavement.js?v=127&surface=175`, `airport-surroundings.js?...&surface=175`, and `flight.js?...&surface=175` (live site omits `&surface=175` on those 3 tags).
3. **`dist/iphone.html` is out-of-sync with `dist/index.html`:**
   - Missing 5 quick-flight presets (`carrierCatapult`, `carrierTrap`, `stormApproach`, `refueling`, `goldenGatePass`) in `#quickFlights` (`iphone.html:81` vs `index.html:97`).
   - Missing `#mpRoomChips`, `#mpCustomRoomBtn`, `#mpCopyUrlBtn`, `#mpFeedbackMsg` in `#multiplayerSection` (`iphone.html:92-125` vs `index.html:108-154`), and `#mpCustomRoomBtn`/`#hubMpCopyBtn` in `campaign-story.js:1827-1832` silently no-op on iPhone.
   - Missing `<option value="storm">` in `#weather` (`iphone.html:135` vs `index.html:164`), `#liveryThemeSelect` in `#hangarShop` (`iphone.html:145`), `#hangarLiverySelect` in `#hangarControls` (`iphone.html:158`), `#headerMpUnread` in `header` (`iphone.html:193`), and FDR telemetry grid/canvas in `#landingCard` (`iphone.html:167` vs `index.html:198`).

---

## 2. 100-Aircraft Motion & Physics Diagnostic (Empirical Node Run)

Executed non-mutating Node VM test across all 100 aircraft (`elevation.js`, `physics.js`, `fleet.js`, `aero-aircraft.js`, `benchmarks.js`, `helicopter.js`, `fleet-expansion.js`) simulating 10s full-throttle runway roll (`dt = 1/60`, 600 ticks, brakes released, engines running):

- **Total Fleet Tested:** 100 aircraft (92 fixed-wing, 8 helicopters).
- **NaN / Infinity Errors:** 0 under nominal `stepTrainer` when initialized via `createTrainer` with valid fuel/engines.
- **Unclobbered `orig` immobile fixed-wing (`spd < 10 m/s` at 10s):** 0.
- **Prop/Turboprop Thrust Clobber Impact (`dist/flight.js:3310-3319`):**
  - **26 prop/turboprop aircraft** define `power` and have **no** `thrust` field.
  - Because `flight.js:3312` unconditionally executes `thrust: Math.round((baseAc.thrust||4500)*upgMods.thrustMult)`, **all 26** get `thrust: 4500` N injected onto `flight.aircraft`, forcing `physics.js:287` (`aircraft.thrust ? ... : ...`) onto the jet-thrust branch instead of the propeller power branch!
  - **10 heavy prop/turboprop aircraft become immobile or crawl (< 10 m/s in 10s):**

| Aircraft ID | Mass (kg) | Power (W) | Normal Speed @10s | Clobbered Speed @10s (`thrust=4500`) | Outcome |
|---|---:|---:|---:|---:|---|
| `c130j` | 50,000 | 11,500,000 | 47.26 m/s | **0.00 m/s** | Completely immobile (`rollingResistance` > 4500 N) |
| `a400m` | 95,000 | 21,850,000 | 47.54 m/s | **0.00 m/s** | Completely immobile |
| `q400` | 24,000 | 5,520,000 | 47.24 m/s | **0.37 m/s** | Effectively stuck |
| `atr72` | 19,000 | 4,370,000 | 47.14 m/s | **0.87 m/s** | Effectively stuck |
| `atr42` | 15,000 | 3,450,000 | 47.10 m/s | **1.50 m/s** | Cannot reach takeoff speed |
| `saab340` | 11,000 | 2,530,000 | 47.07 m/s | **2.59 m/s** | Cannot reach takeoff speed |
| `king350` | 5,400 | 1,242,000 | 46.76 m/s | **6.80 m/s** | Severely underpowered |
| `twotter` | 4,800 | 1,104,000 | 46.29 m/s | **7.82 m/s** | Severely underpowered |
| `dornier228` | 4,800 | 1,104,000 | 46.71 m/s | **7.83 m/s** | Severely underpowered |
| `pc12` | 4,200 | 966,000 | 46.65 m/s | **9.15 m/s** | Severely underpowered |

  - Conversely, light trainers (`c172s`, `da20`, `c152`, `extra330`) get *overpowered* (`38.8–55.6 m/s` vs `23.5–36.1 m/s`), and `aircraftCruiseKmh` / `aircraftFastKmh` (`physics.js:18,26`) misclassify all 26 props as jets (`if (aircraft.jet || aircraft.thrust)`).
- **Helicopters (`sh6`, `aw101`, `uh60`, `ah64`, `r44`, `bell206`, `h145`, `s92`):**
  - All 8 climb identically (`y ≈ 153–155 m`, `spd = 18.56 m/s` at 10s when `power=1, rotorRPM=1`) because `helicopter.js:108` multiplies `lift` by `(refMass / mass)` which cancels mass differences, and `helicopter.js:55` clamps `refMass = Math.max(1400, f.aircraft.mass || 1900)` even for 950 kg `r44`.

---

## 3. Protected Test & DOM ID Dependencies (Do Not Break)

Baseline verification before edits: `verify-mobile-clean-ui.cjs`, `verify-fleet100-physics.cjs`, `verify-fleet100-helicopters.cjs` all **PASS**.
`run-all-tests.cjs` runs 60 `verify-*.cjs` scripts defined in `.github/workflows/pages.yml`. Critical contracts that MUST remain intact:

1. **CSS & Script Load Order (`verify-mobile-clean-ui.cjs:15-24`, `verify-taiwan-roads-and-cars.cjs`):**
   - `mobile-clean-ui.css` MUST load **after** `flight-pocket.css`.
   - `mobile-clean-ui.js` MUST load **after** `flight.js`.
   - `world-city.js?v=70` MUST load **before** `taiwan-city.js`.
   - Exact query-pinned strings checked by `verify-taiwan-roads-and-cars.cjs`, `verify-taipei-city.cjs`, `verify-v62-aero-roads.cjs`, `verify-v63-campaign-collision.cjs`, `verify-v69-missions-worldmap.cjs`, `verify-v70-real-world-cities.cjs`: preserve existing query parameters (e.g., `?v=107`, `?v=108`, `?v=62`, `?v=63`, `?v=70`, `?v=glass29`, etc.) when keeping or appending query tags.
2. **Required DOM IDs & Selectors:**
   - `hud`, `mobileExtras`, `touchQuick`, `touchCombatBar`, `flightTimeControls`, `motionStatus`, `flightLookSurface`, `helpGlide`, `mobileMultiplayer`, `touchSettings`, `touchQuickMoreBtn`, `plan`, `lesson`, `aircraft`, `departure`, `destination`, `startType`, `quality`, `fly`, `menu`, `flightBar`, `tacticalPanel`, `tacticalGuide`, `tacticalReport`, `geModeBar`, `geHud`, `geCarSelect`, `geSpotSelect`, `geRoadName`, `geTouchPad`, `titleHub`, `hubStage`.
3. **Required Exports:**
   - `controls.js`: `defaultControls`, `upgradeControls`, `gamepadAxis`, `manualAxes`, `smoothControls` (also CommonJS `module.exports`).
   - `physics.js`: `stepTrainer`, `createTrainer`, `flightSpeeds`, `cruiseControls`, `climbCruiseControls`, `aircraftCruiseKmh`, `aircraftFastKmh`, `flightMass`, `atmosphere`, `simTick`.
   - `ground-explorer.js`: `SkyboundGroundExplorer` with `enterAirportTerminal`, `launchDirectDrive`, `launchDirectWalk`, `launchDirectDriveAt`, `launchDirectWalkAt`, `launchDirectFlightAt`, `teleportToCoords`.

---

## 4. Prioritized Bug Catalog (P0 / P1 / P2 / P3)

### P0 — Critical / Blocking Gameplay & Crashes

1. **[P0-1] Prop/Turboprop Thrust Clobber Bug (`dist/flight.js:3310-3319`)** — *Owner: `core-integrator` + `physics-ctrl`*
   - **Repro:** Open Campaign Hub (creates `localStorage` upgrades or `getUpgradeModifiers()` returns `{thrustMult: 1, ...}` even at Lv.0), select `c130j`, `a400m`, `q400`, `atr72`, `atr42`, `saab340`, `king350`, `twotter`, `dornier228`, or `pc12` and start flight.
   - **Root Cause:** `flight.js:3312` unconditionally injects `thrust: Math.round((baseAc.thrust||4500)*upgMods.thrustMult)` onto `flight.aircraft`. In `physics.js:287-289`, `aircraft.thrust ? ... : ...` overrides propeller `power` calculation with 4500 N jet thrust, making 10 heavy prop/turboprop aircraft unable to overcome rolling resistance (`c130j`/`a400m` stay at `0 m/s`) or reach rotation speed.
   - **Fix:** In `flight.js:3312`, only set `thrust` if `Number.isFinite(baseAc.thrust) && baseAc.thrust > 0`; otherwise preserve `thrust: undefined` and scale `power: Math.round(baseAc.power * upgMods.thrustMult)`. In `physics.js:287`, add defense-in-depth: prefer prop branch when `!aircraft.jet && aircraft.power && (!aircraft.thrust || aircraft.thrust <= 0)` or derive thrust from `power` if a low fallback was injected.

2. **[P0-2] `#startType` Defaults to `cold` (Cold-and-Dark Lock) (`dist/index.html:107`, `dist/iphone.html:91`)** — *Owner: `core-integrator` + `ui-architect`*
   - **Repro:** Load game, go to Advanced Planner (`#plan`) or Free Flight when `#startType` hasn't been overridden, click `#fly`.
   - **Root Cause:** `<select id="startType">` has `<option value="cold">` as its first/default option (`index.html:107`). In `operations.js:370-389`, `start === 'cold'` spawns at parking gate with `battery: false`, `engines: [false, ...]`, `parkingBrake: true`, facing terminal. Pressing `W`/throttle does nothing (`engines` are off and `parkingBrake` blocks motion via `physics.js:420`), with no prominent actionable blocker toast when user pushes throttle.
   - **Fix:** Default `#startType` to `<option value="runway" selected>跑道待命</option>` in `index.html:107` and `iphone.html:91`. When `start === 'cold'` and user applies throttle (`W`/slider) while `!battery || !engines.some(Boolean) || parkingBrake || noseDoor || sideDoor`, surface a crisp actionable pill/CTA highlighting the exact lock (`開電瓶` / `啟動引擎` / `鬆開停機煞車` / `關閉貨門`).

3. **[P0-3] Ground Explorer (`drive`/`walk`) vs Flight Input Collision (`dist/flight.js:3752`, `dist/ground-explorer.js:1236`)** — *Owner: `physics-ctrl` + `core-integrator`*
   - **Repro:** Start a flight, switch to `🚗 開車` or `🚶 走路` via `#geModeBar`, press `Space`, `KeyC`, `KeyP`, `KeyR`, `KeyB`, `KeyF`, `ArrowUp`/`ArrowDown` or `Digit0-9`.
   - **Root Cause:** `ground-explorer.js:1236` guards `if (mode === 'flight') return;`, so it stays silent during flight. However, `flight.js:3752` (`keydown`), `flight.js:3773` (`keyup`), and `flight.js:3799` (`pointerdown`) **never** check `SkyboundGroundExplorer?.getMode() === 'flight'`! Pressing `W`/`Arrow`/`Space`/`KeyC`/`KeyR` while driving/walking also drives `keys`, `flight.power`, camera view (`KeyC`), pause (`KeyP`), or restarts the flight (`KeyR`)!
   - **Fix:** Route all flight keyboard/pointer/wheel inputs through `SkyboundInput` (`physics-ctrl`) and disable flight action handling whenever `SkyboundGroundExplorer?.getMode?.() !== 'flight'` (`core-integrator`).

4. **[P0-4] WebGL Context Loss Has No Recovery (`dist/flight.js:230-232`)** — *Owner: `systems-eng` + `core-integrator`*
   - **Repro:** Trigger `WEBGL_lose_context` (`loseContext()`) in Chrome DevTools or under iOS/mobile GPU memory pressure.
   - **Root Cause:** `flight.js:231` only registers `renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); }, false);`. There is no `webglcontextrestored` listener, no pause of `render()`/`stepTrainer()`, no user banner/toast, and no 2D instrument fallback offer (`createInstrumentRenderer`). Custom `onBeforeCompile` shaders (`horizonSkirtMat`, `terrainMaterial`, `tile.material`) and `CanvasTexture`s (`landTexture`, `deckTexture`) are never marked `needsUpdate = true` or rebuilt on restore.
   - **Fix:** Implement context-loss/restore lifecycle in `perf-diagnostics.js` (`systems-eng`) wired at `flight.js:230` (`core-integrator`): pause simulation & show recovery overlay + "Switch to 2D Instruments" fallback on `webglcontextlost`; restore textures/materials/shadowMap and resume cleanly on `webglcontextrestored`.

5. **[P0-5] Helicopter Cold/Ground Launch & Uniform Lift Trap (`dist/helicopter.js:55,108,111-118`, `dist/flight.js:3490-3496`)** — *Owner: `physics-ctrl`*
   - **Repro:** Select any helicopter (`sh6`, `aw101`, `uh60`, `ah64`, `r44`, `bell206`, `h145`, `s92`) in `cold` start or press `W` immediately on `runway` start.
   - **Root Cause:**
     1. In `helicopter.js:111-118`, if `f.power` starts at `0.44` (`flight.js:3495`), `readyLift = g * (.44/.55) = 0.8g < 1.025g`, so holding `W` raises `power` at `0.85/s` (~0.15s to >56%), UNLESS `f.engines` is false or `rotorRPM < 0.88` (takes ~5s spin-up from cold with no spin-up HUD bar).
     2. `helicopter.js:108` multiplies lift by `(refMass / mass)` and clamps `refMass = Math.max(1400, f.aircraft.mass || 1900)` (`helicopter.js:55`), making a 950 kg `r44` and 9,500 kg `s92` have identical vertical acceleration and identical `power=.55` hover point.
     3. `flight.js:3312` injects `thrust: 4500` onto helicopters too, breaking `aircraftCruiseKmh`/`aircraftFastKmh` (`physics.js:18,26`).
   - **Fix:** Scale collective authority/agility/inertia per helicopter class while preserving hover stability, add clear `rotorRPM` spin-up feedback, and never inject `thrust` onto helicopters.

---

### P1 — High-Severity UX, UI Overlap, Leaks & State Bugs

6. **[P1-1] Severe HUD Panel Collisions & Z-Index Chaos Across 9 CSS Files** — *Owner: `ui-architect`*
   - **Repro:** Start a Campaign or Tactical or Ground Explorer session and toggle HUD panels / AP MCP / Multiplayer dropdown / Mobile drawer.
   - **Observed Collisions:**
     - `#storyObjectiveHud` (`aero-ui-v63.css:942`, `top: 56px`, `z: 35`) vs `#geModeBar` (`ground-explorer.js:1093`, `top: 46px`, `z: 42`) vs `.ap-mcp-wrap` (`aero-ui-v63.css:2108`, `top: ~54px`, `z: 16`) vs `#aarPdiHud` (`index.html:32`, `top: 80px`, `z: 45`) — up to **4 top-center bars stack directly on top of each other**!
     - `#storyRadioBar` (`aero-ui-v63.css:949`, `top: calc(var(--hdr-h) + 46px)`, `left: 16px`) overlaps `#systems` (`index.html:6`, `top: 0; left: 0` inside `.hud` at `top: 80px`) and on mobile portrait overlaps `#flightNavigation` (`mobile-clean-ui.css:211`, `top: calc(var(--hdr-h) + 6px); left: 6px`).
     - `#tacticalPanel` (`index.html:17`, `top: 0; right: 0; z: 7`) vs `#flightNavigation` (`.right`, `top: 0; right: 0`): `index.html:20` pushes `.right` to `bottom: 110px` when `#tacticalPanel` is open, colliding with `.desktop-deck` / `#desktopControlDeck` (`aero-ui-v62.css:169`) and `#quickControls[open]` (`glass-flight.css:156`, `z: 10`).
     - `#mpRadioPill` (`multiplayer.css`, `z: 9999`), `#hudLeaderboard` (`z: 9999`), `#hudKillFeed` (`z: 999`), `#hudMpDropdown` (`z: 100`) vs `#startupNotice` (`z: 100`) vs `#landingCard` (`z: 75`) vs `#titleHub` (`z: 25`) vs `header` (`z: 30`) — uncoordinated z-index scale (`1` to `2147483000` in `asia-map.js:562`).
     - Duplicate/conflicting media queries: `index.html:13` vs `mobile-flight.css` vs `glass-flight.css:328-368` vs `aero-ui-v63.css:969-1127` vs `mobile-clean-ui.css:243-366` all override `#flightGuide`, `#gateGuide`, `#tacticalGuide`, `#stats`, `#touchQuick`, and `#touchRudderControl` using `!important` chains.

7. **[P1-2] Main Menu Fragmentation & 6+ Competing Entrances (`dist/campaign-story.js`, `dist/open-world-map-entry.js`, `dist/index.html`)** — *Owner: `ui-architect`*
   - **Repro:** Open app (`openHub('welcome')` auto-opens `#titleHub` at `campaign-story.js:3599-3601`).
   - **Root Cause:** Users face competing entry paradigms: `#titleHub` sidebar (`14` menu tabs across 4 groups + `#hubQuickFreeBtn` + `#hubQuickStartBtn` + `#hubBackToMapBtn`), `#owMapEntry` full-screen map dock (`open-world-map-entry.js`), legacy `#plan` (`index.html:95`) still reachable via `#hubOpenAdvancedPlanBtn` with `#plannerBackBar`, `#quickFlights` (10 buttons), `.plan-modes` (6 buttons), and `<details>` quick試飛 (8 buttons). Also `#modeMultiplayer` (`index.html:100`) is **not referenced in JS** except via generic `[data-plan-mode]` (`flight.js:2434`), while `#titleHub` hides `#plan` via CSS (`body.title-hub-open #plan`) rather than clean view state.

8. **[P1-3] Event Listener, Timer & Scene Memory Leaks Across `start()` / `menu()` Cycles** — *Owner: `core-integrator` + `systems-eng`*
   - **Repro:** Start and end flight 10 times (`start()` -> `menu()`), or open/close `#titleHub` and Ground Explorer repeatedly.
   - **Observed Leaks:**
     1. **`dist/flight.js:5170`:** `setInterval(renderPeerList, 2500)` runs forever even when `flight === null` (in menu) or disconnected, scanning `multiplayer.getPeers()` and mutating DOM every 2.5s.
     2. **`dist/campaign-story.js:3389`:** Uncleaned `setInterval(..., 250)` runs forever (4 Hz polling `window.__skyboundFlight`) even when in map entry, hangar, or paused.
     3. **`dist/flight.js:4447` (`mpProjectiles`):** Check cleanup on `menu()` — `menu()` does not clear `mpProjectiles` meshes from `scene` or dispose their geometries/materials!
     4. **`dist/multiplayer.js:431-437` (`destroyPeer3D`):** Removes `peer.mesh` from parent (`peer.mesh.parent.remove(peer.mesh)`), **without** traversing and disposing `BufferGeometry`, `Material`, or `Texture` (unlike `peer.billboard` which disposes its `SpriteMaterial` and `map`).
     5. **`dist/flight.js:4437-4440` & `3752-3849`:** Multiple global `window`/`document` listeners (`keydown`, `keyup`, `pointerdown/move/up/cancel`, `wheel`, `change`, `click`) stay active across all modes (menu, hangar, ground-explorer, map-entry).
     6. **`dist/flight.js:420-430` (`sunlight.shadow.map`) & `flight.js:1933-1944` (`models` cache):** `models` caps at 4 cached aircraft (good), but `stormRainMesh`, `approachTunnelGroup`, `missionSkyGatesGroup`, `crashVFX`, `contrailVFX`, `aeroFX` particles stay visible/active or unreset across `menu()` -> `start()` unless explicitly reset.
     7. **Duplicate `document.addEventListener('change', ...)`:** Registered separately in `flight.js:2085`, `campaign-story.js:2992`, and `campaign-story.js:3325`.

9. **[P1-4] Input Focus Traps & Key-Repeat / Blur Bugs (`dist/flight.js:3752-3773`, `dist/controls.js`)** — *Owner: `physics-ctrl` + `core-integrator`*
   - **Repro:**
     1. In-flight, open `#hudMpDropdown` and type in `#hudMpInput` (`index.html:195`), or focus `[contenteditable]`: `flight.js:3756` checks `input,select,textarea,#quickControls[open]` but **misses `[contenteditable]`**.
     2. `Digit0`–`Digit9` (`flight.js:3757-3763`) triggers even on `e.repeat` and forces `flight.engines.fill(true)` on any non-zero digit if `battery` is on (bypassing `startEngine` door/cargo checks in `operations.js:451-452`!).
     3. `flight.js:3767-3771` passes `e.repeat` to `keys.add(...)` cleanly, and guards `!event.repeat` for `action(code)`, **but** `touchControls` (`touch-controls.js:104-108`) resets `rudder` on `blur`/`keyup` only, and `flight.js:3774` (`releaseFlightInputs`) does not reset `touchControls` or clear `flight.manualControls` / `flight.airBrake`.
     4. `flight.js:7766-7767` (`desktopControlDeck` clicks) synthesizes `KeyboardEvent` `keydown` + `setTimeout(..., 90)` `keyup` — fragile if user switches panel/blurs within 90ms.

10. **[P1-5] Multiplayer False "Connected" State, Missing Latency/Backoff & Dead-Reckoning Gaps (`dist/multiplayer.js:132-140, 310-317, 510-527`)** — *Owner: `systems-eng`*
    - **Repro:** Call `multiplayer.joinRoom('8888', 'TEST')` while offline or with blocked WebSockets.
    - **Root Cause:**
      1. `multiplayer.js:312-313` sets `isConnected = true` and emits `notify('connect', ...)` **synchronously** before WebSocket opens or MQTT `CONNACK` (`type === 2` at line 100) arrives! Even `BroadcastChannel` alone sets global "connected" UI badge.
      2. Reconnect (`multiplayer.js:136`) uses a flat `4000 ms` `setTimeout` forever with no exponential backoff, max retries, or UI reconnecting state.
      3. No RTT / jitter ping measurement (MQTT `PINGREQ` at line 92 doesn't record send timestamp or handle `PINGRESP` `type === 13`).
      4. `updatePeers3D` (`multiplayer.js:510-527`) uses simple `lerp` on `x/y/z/pitch/bank/heading` with no velocity dead-reckoning between 10 Hz packets (`lastBroadcast < 95` ms at line 401), causing jittery peer flight at high speeds.

11. **[P1-6] Boot Loader Fake Progress & Premature Dismissal (`dist/index.html:47-55`, `dist/flight.js:7796-7798`)** — *Owner: `systems-eng` + `core-integrator`*
    - **Repro:** Load `index.html` on slow connection.
    - **Root Cause:** `.boot-bar-fill` (`index.html:48`) is an infinite CSS `bootSweep` marquee animation (`0%` truth). `flight.js:7796-7797` hides `#startupNotice` immediately at the end of synchronous `initialize()` — before `taipeiImage`, `detailImage`, GLB aircraft models, or initial terrain chunks finish loading. Meanwhile `start2D` (`flight.js:36-47`) is only shown if ALL 5 WebGLRenderer attempts throw synchronously (not if WebGL context is lost mid-flight or stalls).

12. **[P1-7] Mission State Machine Contradictions & Dual Settlement Systems (`dist/operations.js:456-516`, `dist/campaign-story.js:3389-3589`)** — *Owner: `systems-eng`*
    - **Repro:** Play a mission in `#titleHub` (`campaign-story.js`) whose `lesson` is `free` or `tactical` while `operations.js` `updateRegionalFlight` also tracks `f.phase`, `f.finished`, and `f.contract`.
    - **Root Causes:**
      1. **Two competing state machines:** `operations.js` (`f.phase`: `'cold'|'taxi'|'takeoff'|'cruise'|'approach'|'arrival'`) vs `campaign-story.js` (`activeMission.stageIdx`, `winCondition`, `reachedFinalYellowPoint`, plus free-flight auto-settlement at `campaign-story.js:3401-3422`!).
      2. **Premature/contradictory completion:** In `campaign-story.js:3473-3478`, passing within `1650 m` of the last sky gate auto-marks **all** gates passed and immediately settles victory (`autoCompleteAtYellow` at line 3574) — bypassing landing/taxi/park/service even if the mission story describes landing (`EP.03` etc.).
      3. **Free-flight hijack (`campaign-story.js:3401-3422`):** Flying within `1850 m` of `destination` in Free Flight pops up `#storyDebrief` mid-air before landing!
      4. **Landing / Service softlocks:** In `operations.js:487`, passenger arrival requires `!f.engines.some(Boolean) && service.delivered === f.passengers && !service.door && !f.bridge` — if user skips `gateGuide` or loses focus, there is no unified state transition view (`PREFLIGHT -> TAXI -> TAKEOFF -> CRUISE -> APPROACH -> LANDED -> PARKED -> SERVICE -> DEBRIEF` / `FAILED`).

---

### P2 — Medium-Severity Bugs & Polish Issues

13. **[P2-1] Carrier Catapult & Arrestor Edge Traps (`dist/carrier-ops.js:43,97-118,163-170`)** — *Owner: `physics-ctrl` + `core-integrator`*
    - `catapultState` and `arrestState` are module-level singletons (`carrier-ops.js:43-44`) that are **never reset** on `start()` or `menu()` (`flight.js:3497` doesn't call any `carrierOps.reset()`). Restarting mid-catapult or mid-arrest leaves `catapultState.launching = true` or `arrestState.caught = true`!
    - Catapult trigger (`carrier-ops.js:97,106`) arms when `f.power >= 0.92`, even if engines are OFF or brakes were already released; and `stepCatapult` sets `f.speed += 35.5 * dt` without checking `f.engines.some(Boolean)`.

14. **[P2-2] `airport-pavement` & Ground/Building Clipping / Terrain Sync (`dist/flight.js:6800, 6927-6933`)** — *Owner: `physics-ctrl` + `systems-eng`*
    - `flight.js:6800` tests `BuildingCollision.test` only when `!f.ground`, and `flight.js:6928-6932` clamps visual `model.position.y` (`pos.y >= minGroundY`) without syncing `f.y`, masking subtle ground-clipping in physics state vs render state.

15. **[P2-3] Multi-Touch Conflicts & Missing `touch-action: none` on Look Surface (`dist/touch-controls.js:43-67`, `dist/flight.js:3786-3846`)** — *Owner: `physics-ctrl`*
    - `touch-controls.js` handles `stickPointer` and `brakePointers` by `pointerId`, which is good, **but** `flight.js:3807` (`addEventListener('pointerdown')`) captures any `event.pointerType === 'touch'` not matched by `overControls(event.target)` into `cockpitView.drag` — and `overControls` (`flight.js:3790`) omits `#hudMpDropdown`, `#hudLeaderboard`, `#geHud`, `#geTouchPad`, `#autopilotMcp`, `#landingCard`, `#storyDebrief`, `#storyObjectiveHud`! Dragging/tapping inside those panels accidentally rotates the camera or fails pointer capture.

16. **[P2-4] Duplicate `start`/`beginFlight` Side Effects & Unsynced `#quickControls` / `#hubSet*` (`dist/campaign-story.js:2950-2983`, `dist/flight.js:2036-2048`)** — *Owner: `ui-architect` + `core-integrator`*
    - Quality, invert, sensitivity, keepBank, mouse, and deviceMode settings exist in **both** `#quickControls` (`index.html:219`) and `#titleHub` Settings tab (`campaign-story.js:2950-2970`) with partial one-way sync. Changing `flightQuality` in-flight syncs to `#quality`, but `#hubSet*` reads values only when rendering the Settings tab.

17. **[P2-5] Unbounded `f.manualControls` & High-Rate Physics Catchup (`dist/flight.js:6780-6781`)** — *Owner: `physics-ctrl`*
    - `flight.js:6780` caps `ticks < 96` and `simDeadline = performance.now() + 5` ms. On slow devices at `flightRate = 32x`, `accumulator` drops frames unevenly and `flight.js:6810` steps with `simTick = 1/120`, while `updatePeers3D`/`sky`/`weather` use variable render `dt`.

---

### P3 — Low-Severity / Cleanup Items

18. **[P3-1] Unreferenced HTML IDs & Dead Styling Selectors (`dist/index.html`)** — *Owner: `ui-architect`*
    - `#modeMultiplayer` (`index.html:100`) has no JS reference by ID (only `[data-plan-mode]`).
    - `#planAirportFilter`, `#sortieTitle`, `#tacticalPlayback`, `#landingSubtitle` are only style/aria anchors; `#flightAircraft` and `#aircraftBadge` / `#fmaBar` / `#apFmaWrap` referenced in `mobile-clean-ui.css:510-520` do not all exist in `index.html` (stale selector names).
19. **[P3-2] AI-Slop Visual Tells Across Legacy UI (`dist/index.html`, `dist/aero-ui-v63.css`, `dist/open-world-hub.css`)** — *Owner: `ui-architect`*
    - Heavy `backdrop-filter: blur(...)` stacks (mitigated only on coarse landscape via `index.html:35-37`), excessive emoji prefixes on every button/label, inconsistent border radii (`6px`–`20px`), and mixed cyan/amber/emerald neon glows across 9 stacked CSS files.
20. **[P3-3] `physicsSource` Provenance Missing on Game-Approximated Aircraft (`dist/fleet-expansion.js`)** — *Owner: `physics-ctrl`*
    - `fleet-expansion.js` marks `"performanceStatus": "近似遊戲設定 · 未完成實測校準"` in prose, but lacks a machine-readable `physicsSource: 'game-approx'` field for diagnostics/UI display.

---

## 5. Exact Action Checklists by Owner

### `@physics-ctrl` (`dist/input-manager.js`, `dist/controls.js`, `dist/physics.js`, `dist/helicopter.js`, `dist/touch-controls.js`, `dist/fleet-expansion.js`)
1. **Input Manager (`dist/input-manager.js` + `dist/controls.js`):**
   - Export `window.SkyboundInput` while preserving `controls.js` exports (`defaultControls`, `upgradeControls`, `gamepadAxis`, `manualAxes`, `smoothControls`) for Node tests.
   - Separate **hold** (pitch/roll/yaw/throttle/brake), **toggle** (gear/lights/parkBrake/pause/autopilot), and **one-shot** (flaps cycle, view cycle, restart, weapons) with `!e.repeat` enforcement on toggles/one-shots.
   - Block all flight hotkeys when typing in `input, textarea, select, [contenteditable]` OR when `SkyboundGroundExplorer?.getMode?.() !== 'flight'`.
   - Clear all held inputs on `blur`, `visibilitychange`, `pause`, menu return, and flight restart.
   - Implement 3 persisted control modes (`simple`, `standard`, `pro`), custom keybindings with clash detection, and synchronized key hints.
2. **Flight Physics (`dist/physics.js`, `dist/helicopter.js`, `dist/fleet-expansion.js`):**
   - In `physics.js:287`, ensure prop/turboprop aircraft (`!aircraft.jet && aircraft.power`) ALWAYS compute propeller thrust from `aircraft.power` even if a fallback `thrust` property is accidentally present; verify all 26 prop/turboprop + 10 heavy prop (`c130j`, `a400m`, `q400`, `atr72`, `atr42`, `saab340`, `king350`, `twotter`, `dornier228`, `pc12`) accelerate cleanly to rotation speed.
   - Guard all forces/velocities/rotations in `stepTrainer` & `stepHelicopter` against `NaN`/`Infinity`, teleporting, infinite roll loops, and stationary lift-off.
   - Refine `helicopter.js` so light vs heavy helicopters (`r44` vs `s92`/`aw101`) have distinct mass/inertia/climb response without breaking `verify-helicopter.cjs` or `verify-fleet100-helicopters.cjs`.
   - Add `physicsSource: 'game-approx'` to `fleet-expansion.js` profiles and preserve all exported physics signatures.
3. **Touch Controls (`dist/touch-controls.js`):**
   - Enforce strict `pointerId` isolation across stick, throttle, rudder, brake, and look drag; set `touch-action: none` and prevent accidental page scroll/zoom/selection.

### `@ui-architect` (`dist/ow20-ui.css`, `dist/ow20-menu-hud.js`, `dist/mobile-clean-ui.css`, `dist/mobile-clean-ui.js`, `dist/open-world-hub.css`)
1. **Main Menu 6-Entrance Redesign:** Consolidate the fragmented 14-tab hub + `#plan` + quick-flights into 6 crisp entrances while keeping all test-required DOM IDs (`#titleHub`, `#plan`, `#fly`, `#aircraft`, etc.) wired cleanly.
2. **HUD Modes & 4 Vehicle HUDs:** Implement 3 HUD modes (`minimal`, `standard`, `full`) and 4 vehicle-specific HUDs (Airliner, Fighter, Prop/Trainer, Helicopter), fixing the top-center stack collision (`#storyObjectiveHud` vs `.ap-mcp-wrap` vs `#aarPdiHud` vs `#geModeBar`) and right-edge collision (`#tacticalPanel` vs `#flightNavigation` vs `#quickControls`), plus establishing a strict z-index scale.
3. **Unslop & Responsive Mobile/Tablet:** Replace redundant `!important` overrides across `mobile-clean-ui.css` / `open-world-hub.css`, unify typography/spacing/palette, sync `#quickControls` <-> Settings tab, and ensure zero overlap on portrait/landscape mobile & tablet.

### `@systems-eng` (`dist/tutorial-6stage.js`, `dist/unified-map.js`, `dist/perf-diagnostics.js`, `dist/boot-loader.js`, `dist/mission-state-machine.js`, `dist/multiplayer.js`, `dist/operations.js`)
1. **Boot Loader & 2D Fallback (`dist/boot-loader.js`):** Replace fake CSS marquee sweep with real staged asset/renderer readiness progress, timeout watchdog, and actionable "Enter 2D Instrument Flight" fallback (`createInstrumentRenderer`).
2. **WebGL Context Loss & Perf/LOD (`dist/perf-diagnostics.js`):** Handle both `webglcontextlost` (pause sim, show recovery UI + 2D fallback option) and `webglcontextrestored` (rebuild/re-upload textures & shadow maps, resume cleanly), plus 5 quality presets and live FPS/memory diagnostics.
3. **Multiplayer Hardening (`dist/multiplayer.js`):** Do NOT set `isConnected = true` or emit `'connect'` until MQTT `CONNACK` (or explicit local-tab mode) confirms; add exponential backoff reconnect, RTT/jitter measurement via `PINGREQ`/`PINGRESP`, velocity dead-reckoning + `slerp`/`lerp` smoothing, and full geometry/material/texture disposal in `destroyPeer3D`.
4. **Mission State Machine (`dist/mission-state-machine.js`, `dist/operations.js`):** Unify `PREFLIGHT -> TAXI -> TAKEOFF -> CRUISE -> APPROACH -> LANDED -> PARKED -> SERVICE -> DEBRIEF` / `FAILED`, remove premature mid-air free-flight debrief hijacks, and keep `operations.js` exports backward-compatible.
5. **6-Stage Tutorial & Unified Map (`dist/tutorial-6stage.js`, `dist/unified-map.js`):** Non-intrusive tutorial overlay and unified map drawer without breaking `SkyboundMapEntry` or `SkyboundGroundExplorer` APIs.

### `@core-integrator` (`dist/flight.js`, `dist/index.html`, `dist/iphone.html`)
1. **Fix P0-1 (`dist/flight.js:3310-3319`):** Only scale `thrust` if `baseAc.thrust > 0`; otherwise scale `power` and keep `thrust: undefined` so all 26 prop/turboprop aircraft and 8 helicopters use their proper propulsion path.
2. **Fix P0-2 (`dist/index.html:107`, `dist/iphone.html:91`):** Default `#startType` to `runway`; add actionable cold-start/brake/door blocker guidance pill if user applies throttle while locked; sync missing `#quickFlights`, `#multiplayerSection`, `#weather`, `#landingCard`, and livery controls into `dist/iphone.html`.
3. **Fix P0-3 & P1-3 Leaks (`dist/flight.js`):**
   - Guard flight input/keydown/pointer handlers when `SkyboundGroundExplorer.getMode() !== 'flight'` and exclude `[contenteditable]` + overlay HUD panels (`#hudMpDropdown`, `#hudLeaderboard`, `#geHud`, `#autopilotMcp`, `#landingCard`, `#storyDebrief`) from camera drag (`overControls`).
   - Reset `carrierOps` state (`reset()`), clear `mpProjectiles` (disposing geometry/material), pause/cancel `renderPeerList` (`5170`) and `campaign-story.js` (`3389`) polling when inactive, and verify 10 consecutive `start()` -> `menu()` cycles show bounded heap & zero listener accumulation.
4. **Wire OW2.0 Modules (`dist/index.html`, `dist/iphone.html`, `dist/flight.js`):** Load new CSS/JS in exact test-safe order (preserving `mobile-clean-ui.css` after `flight-pocket.css`, `mobile-clean-ui.js` after `flight.js`, and all query-pinned tags checked by `verify-taiwan-roads-and-cars.cjs` & `run-all-tests.cjs`), wire `webglcontextlost`/`webglcontextrestored`, and run `node run-all-tests.cjs` + `node verify-mobile-clean-ui.cjs`.
