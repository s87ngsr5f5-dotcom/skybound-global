# Aircraft refinement pass 1

Reference: aircraft-model-reference.md (user-supplied; unverified factual details and branding are not treated as licensed assets).

Implemented visual configurations for 54 subtypes (see JSON for the exact set): propeller blade counts, wing taper and strut selection, GA T-tails and winglets, Caravan belly pod, fighter tandem canopy and F-104 tip tanks, business-jet cruciform tails, airliner fences / split winglets / raked tips, selective engine chevrons, A340 centre gear, 777/A350 bogie axle counts and 787 wing rise.

Existing dedicated aircraft builders remain in use. Flight mass, thrust, input and save structures are unchanged. The wing / fin face winding fix already present in the working tree was checked: left and right upper-wing normals point outward.

Validation: 100 aircraft instantiated in browser with finite vertices and bounded dimensions; all 100 rendered in hangar; aircraft cache bounded to four; mobile hangar mission entry passed. Existing fixed-wing, helicopter and livery checks passed. Test environment: Windows desktop Edge/Chromium, 1100x720 and emulated 844x390; no physical iPhone verification.

This is the first geometry differentiation pass. It does not claim all 100 have completed high-detail acceptance. Shared cockpits, detailed mechanisms, per-subtype close-up review, external references and LOD/triangle-budget work remain. The reference's 1,500–4,500 triangle target is not yet met by the existing high-detail builders. See aircraft-refinement-status.json for all aircraft and pending review items.

Release gate: full legacy workflow is not green. Baseline HEAD also fails heavy-cargo, taipei-city, v60-features, v62-aero-roads and v70-real-world-cities checks. No production release is claimed. Geometry/clipping verification passes for 100/100 aircraft plus KC-135 after retaining A340-600 engine clearance.

Follow-up: all 52 workflow checks now pass. Corrected test takeoff configuration (heavy cargo uses takeoff flaps), obsolete asset cache-key assumptions, mission distance thresholds (3 km / 6.8 km with negative boundary checks), stabilized camera assertion and replaced obsolete mock geometry with real Three.js. Fixed the GA cockpit propeller blur lookup (AeroCraft capitalization). Cloudflare deployment blocked because the authenticated account lists no Pages projects; original production URL has not been verified updated.


## Cessna 208B side silhouette

The [Textron Model 208B three-view drawing](https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=pdf&FileName=WPR23FA034+Structures+Factual-Rel.pdf&ID=17545448#page=4) was compared with the exported passenger-configured GLB. The reference mask traces the fuselage, cargo pod, vertical fin and horizontal stabilizer. It excludes the wing, struts, wheels, propeller and spinner. Pixel intersection divided by pixel union (IoU) increased from **81.66% to 93.50%**. In the fin crop, IoU increased from **56.11% to 82.94%**. The baseline already included the previous windshield and wing revisions.

The model mask projects those meshes orthographically from the side. The nose spinner and tail datums are 1,200 px apart for the published 12.6746 m length. In the 1250 × 460 comparison image, Blender world coordinates map to pixels with `x = 625 − Y × (1200 / 12.6746)` and `y = 456 − (x − 25) × 13/1200 − Z × (1200 / 12.6746)`. Rasterize the model triangles and reference polygon with Pillow's integer-pixel polygon fill. The fin crop uses `x >= 875` and `y < 225`. The reference is a hand trace, so the result is specific to this side view, mask and drawing alignment.

Reference mask polygon in comparison-image pixels, from the nose along the top and back along the underside.

```text
(76,297) (103,280) (152,273) (239,266) (272,243) (308,227) (338,220)
(386,215) (427,215) (594,216) (708,220) (795,224) (877,228) (1081,175)
(1166,24) (1224,24) (1209,245) (1223,249) (1210,267) (1189,281)
(1163,290) (1122,302) (1045,318) (949,336) (883,349) (841,370)
(775,389) (709,406) (635,422) (551,421) (375,419) (280,415) (256,403)
(250,386) (239,403) (207,399) (165,386) (127,367) (101,351) (79,332)
```

The near GLB drew 6,942 triangles in 35 calls in the isolated Edge WebGL pass. Browser checks also verified the procedural distant fallback, three tires and the rotating propeller. Full-scene flight frame pacing and mobile-device performance are pending.

## Cessna 208B top silhouette

The top-view fuselage, main wing and horizontal stabilizer trace overlaps the revised GLB by **97.04% IoU**, up from **82.61%** after the side-view pass. The main wing outboard of its roots improved from **86.09% to 98.02%**. The outboard horizontal stabilizer improved from **51.85% to 95.18%**. Repeating the side check preserved **93.50%**. These scores apply to the selected parts and views.

Rasterize the drawing at 1237 × 1600 and fill the polygons below. Mirror the right-wing and right-stabilizer traces across `x = 586`. Project the GLB from above at `x = 586.5 + X × (739 / 15.875)`, `y = 471 + Y × (739 / 15.875)`. Compute the wing score where `abs(x − 586.5) > 45` and the stabilizer score where `abs(x − 586.5) > 20`. The total GLB mask is the union of the fuselage, windshield, wing and stabilizer meshes. The reference trace excludes the propeller, spinner and landing gear.

```text
Wing (right): (625,485) (657,483) (953,501) (955,553) (953,558) (811,565) (625,577)
Stabilizer (right): (590,193) (731,195) (731,230) (712,230) (624,252) (590,253)
Fuselage: (586,181) (598,198) (600,255) (605,299) (617,354) (624,400) (627,454)
          (627,603) (626,644) (622,677) (614,718) (610,729) (598,740) (574,740)
          (563,729) (559,716) (552,676) (546,644) (545,609) (544,466) (547,418)
          (556,355) (568,303) (574,253) (574,199)
```

The new GLB rendered 7,102 triangles in 35 draw calls in the isolated WebGL benchmark. The model-loading fixture again verified close and distant LOD selection and propeller animation.

### Full-scene flight check

The desktop flight wizard started the C208B airborne near RCSS at satellite quality. Edge loaded and displayed the near GLB throughout the capture. Before correcting the gear configuration, a ten-second warmed sample at 960 x 600 on ANGLE Intel Iris Xe measured 254 frame intervals. The median was 33.2 ms, the 95th percentile was 99.8 ms and the longest interval was 832.6 ms. Eight intervals exceeded 100 ms. This leaves full-scene frame pacing open, including mobile testing.

The initial flight also exposed a retractable-gear flag on the fixed-gear C208B. After correcting the fleet profile, a second desktop launch confirmed that the three wheels remained visible, G left the gear down, and the approach warning no longer asked the pilot to lower the gear.

## Cessna 208B front silhouette

The side and top results remained **93.50%** and **97.04%**. For the front view, matching the wing height and thickness, stabilizer height and fixed gear raised the projected IoU from **42.34% to 76.70%**. In the outboard gear crop, IoU rose from **4.42% to 58.07%**.

The main tire centers moved from 3.2572 m apart to **3.5560 m**, matching the published 11 ft 8 in track. The exported quarter-chord heights at 3.6 m and 7.8 m outboard yield **3.004° left and 3.000° right** against 3° specified. The wheelbase of 3.86 m, tire diameters of 0.50 m and 0.42 m, and widths of 0.19 m and 0.18 m were estimated from the drawing.

Crop the 1237 × 1600 three-view raster to `(207,788,967,1017)` and resize by 2. Project the GLB with `x = 758 + X × (1478 / 15.875)` and `y = 449 − Z × (1478 / 15.875)`. Fill the polygons below and mirror the right-hand wing, strut and main gear about `x = 758`. The GLB mask includes the fuselage, windshield, wings, horizontal stabilizer, gear and tires. The propeller assembly is outside this comparison. The gear crop uses `y >= 345` and `abs(x − 758) >= 100`.

```text
Wing: (836,212) (1488,194) (1499,200) (1491,209) (838,246)
Strut: (829,338) (1048,236) (1072,230) (1047,246) (830,352)
Body: (758,8) (765,33) (770,208) (812,209) (834,222) (840,255) (838,315)
      (834,339) (824,353) (821,408) (801,415) (712,415) (696,400) (693,370)
      (679,353) (675,336) (672,300) (673,255) (678,226) (697,211) (750,209) (754,35)
Main gear: (823,344) (845,351) (869,372) (917,412) (920,401) (929,400) (935,407)
           (935,441) (930,449) (921,449) (916,443) (915,421) (864,376) (842,359) (822,354)
Nose gear: (747,346) (768,346) (767,380) (766,406) (772,416) (771,445) (766,452)
           (750,452) (744,444) (743,417) (749,408)
```

Edge WebGL rendered the revised GLB with 7,758 triangles in 35 calls. Its near and distant LODs, three tire components and engine-driven propeller passed the loader checks.

The full desktop flight wizard also loaded this revision in the air near RCSS. The wheels stayed visible and deployed after pressing G.

### Overview startup cost

Two Edge profiles used the same C208B air start near RCSS at satellite quality and kept the near GLB visible. Before the change, approximately 1.07 seconds of CPU samples fell under construction of the full 3D overview while flying below its distant-terrain threshold. After the change, the overview factory did not run during the low-altitude sample. At high altitude the flight scene can request the shared terrain mesh on its own. The 3D map builds its international relief and labels when opened.

| Profile | Median frame interval | 95th percentile | Longest warmed frame | Longest main-thread task during startup and flight |
| --- | ---: | ---: | ---: | ---: |
| Eager overview | 32.4 ms | 66.5 ms | 749.3 ms | 2,339 ms |
| Lazy overview | 33.1 ms | 66.6 ms | 616.1 ms | 1,716 ms |

Each profile contains one run. The warmed sample starts after eight seconds of flight and lasts ten seconds. The profiled WebGL shader-program checks still account for about 4.56 seconds of samples across startup and flight, with no material change in warmed frame pacing.

An Edge interaction check confirmed that a low-altitude start built neither overview object. Moving above the distant-terrain threshold built one terrain mesh without the map. Opening the overview through the navigation panel then reused that terrain, allowed the top-down view switch and returned to flight with the map button.

### Downloaded aircraft shader preparation

The desktop trial used the same C208B near RCSS at satellite quality. Edge on Intel Iris Xe exposed KHR_parallel_shader_compile. The renderer submits the selected GLB's material programs before revealing the model, waits for completion across animation frames and keeps the procedural plane visible during that period. The wait ends at two seconds or on context loss. Browsers without the extension retain the existing loading behavior.

The application run observed the procedural-to-GLB handoff over approximately 32 ms once the asset was available. The WebGL hook measures elapsed time in getProgramInfoLog across the capture, including both menu and flight. Each build was sampled once.

| Model material | Before | After |
| --- | ---: | ---: |
| Glass | 914.9 ms | 289.8 ms |
| Intake | 394.2 ms | 0.8 ms |
| Primary paint | 386.5 ms | 1.5 ms |

Both runs had about 33.5 ms at the 95th percentile of the warmed sample. Remaining shader waits include the glass transmission pass and terrain programs. In the final run the longest warmed frame was 116.7 ms. These measurements cover one C208B route on one desktop GPU.

## Cessna 172S Skyhawk exterior

The revised near GLB has a C172S-specific cabin loft, high wing with lift struts, glazing, swept tail and fixed tricycle gear with wheel fairings. Published dimensions and gameplay load were checked separately. [Cessna 172S POH, Figure 1-1](https://befa.org/wp-content/uploads/2019/12/POH-Cessna-172S.pdf#page=10) · [Textron Skyhawk dimensions](https://cessna.txtav.com/en/piston/cessna-skyhawk)

| Metric | Cessna POH | Exported GLB |
| --- | ---: | ---: |
| Length | 8.2804 m | 8.2804 m |
| Wingspan with lights | 10.9982 m | 10.9982 m |
| Height | 2.7178 m | 2.7178 m |
| Horizontal tail span | 3.4544 m | 3.4544 m |
| Wheelbase | 1.6510 m | 1.6510 m |
| Maximum swept propeller diameter | 1.9304 m | 1.9304 m |
| Propeller ground clearance | 0.28575 m | 0.28575 m |

For the three silhouette checks, the old model is the C172S GLB in `df7cffc`. The model and traced reference are rasterized at 3× the reference resolution, then compared with intersection divided by union. Propeller blades are excluded because the source depicts different poses and a swept disc. The top mask also excludes the fixed landing gear. Orange is drawing only and blue is model only in local overlays. This quantifies the three projected silhouettes, with hand-traced boundaries. Paint, fine detail, and cockpit fidelity remain unmeasured.

| View | Previous | Current |
| --- | ---: | ---: |
| Side | 61.14% | 84.76% |
| Top | 35.23% | 95.28% |
| Front | 27.33% | 68.81% |

Figure pixel coordinates refer to full 963 × 1488 renders at 175 DPI. Coordinate transforms use Blender X, Y and Z in metres with +Y forward. For side use `u = 492.5 − Y × 637 / 8.2804`, `v = 469 − Z × 186 / 2.7178`. For top use `u = 440 + X × 634 / 10.9982`, `v = 536 + Y × 462 / 8.2804`. For front use `u = 447.5 + X × 637 / 10.9982`, `v = 1078 − Z × 146 / 2.7178`. Draw the union of these reference polygons before computing overlap.

```text
side crop (166, 280, 820, 475)
179,362 221,350 294,349 330,325 346,315 363,311 404,315 433,329 457,340 499,367 647,361 680,357 742,306 758,290 769,287 806,298 763,401 767,412 721,422 515,428 421,430 319,429 255,420 232,412 214,396 208,375
253,421 272,421 268,438 282,438 295,445 295,455 282,462 266,463 254,466 233,457 233,448 248,438 256,437
387,415 399,417 405,430 420,436 425,447 421,456 402,458 392,466 376,467 365,459 355,452 355,444 365,436 383,434
667,397 704,397 730,403 761,405 766,411 728,416 684,409 671,403
top crop (115, 299, 766, 777)
440,304 443,335 448,383 457,437 462,484 470,557 473,594 474,668 470,716 465,742 450,746 441,767 431,748 418,743 413,730 408,696 407,590 413,552 417,500 424,444 432,385
123,585 292,564 588,564 757,585 757,640 750,650 590,657 294,657 131,649 123,640
341,344 350,341 426,329 440,343 455,329 535,341 540,345 541,375 534,384 448,402 433,402 348,386 341,379
front crop (122, 924, 774, 1086)
130,979 144,975 301,979 421,983 475,983 596,980 756,976 766,981 754,984 597,989 485,991 413,991 299,988 142,983 129,983
418,983 478,983 480,1002 483,1020 478,1041 469,1053 424,1053 416,1043 409,1021 412,1003
443,933 451,933 450,983 444,983
346,1005 549,1005 549,1010 346,1010
299,987 310,988 426,1045 421,1048
595,986 585,989 470,1046 476,1048
420,1039 427,1042 380,1065 378,1060
470,1040 476,1042 519,1061 517,1066
369,1055 380,1055 380,1073 369,1073
515,1053 526,1053 526,1074 515,1074
440,1048 454,1048 454,1079 444,1079 440,1071
```

Edge WebGL rendered the isolated near model at 31 draw calls and 8,352 triangles, showed the procedural far model, and confirmed that the propeller responds to the engine state. The revised gear assembly has three tires. The ground track and individual tire dimensions were estimated from the drawing.

The desktop Edge flight wizard loaded the revised C172S near Songshan at satellite quality. Pressing G left the fixed tires deployed and visible. A seven-second warmup followed by 8.11 seconds on Intel Iris Xe recorded 234 frame intervals with a median of 33.3 ms and a 95th percentile of 99.9 ms. Flight frame pacing on other devices is open.

## Cessna Model 152 exterior

The 152 uses a distinct fuselage loft, conical strobe wingtips, shorter stabilizer, wing struts and fixed landing gear with fairings. The POH illustration is the strobe-equipped variant. The other listed wingtip configuration remains outside this model. [Cessna Model 152 POH, Figure 1-1](https://www.oaklandflyers.com/documents/pohs-afms/pdfs/Cessna152-POH_80.pdf#page=7)

| Metric | Source | Exported GLB |
| --- | ---: | ---: |
| Length | 7.3406 m | 7.3406 m |
| Wingspan with strobe tips | 10.1600 m | 10.1600 m |
| Height | 2.5908 m | 2.5908 m |
| Horizontal stabilizer | 3.0480 m | 3.0480 m |
| Fixed-gear wheelbase | 1.4732 m | 1.4732 m |
| Fixed-gear main track | 2.31775 m | 2.31833 m |
| Maximum swept propeller diameter | 1.7526 m | 1.7526 m |
| Propeller ground clearance | 0.3048 m | 0.3048 m |

| Outline intersection / union | Previous GLB | Revised GLB |
| --- | ---: | ---: |
| Side | 64.27% | 85.98% |
| Top | 32.77% | 93.03% |
| Front | 52.90% | 78.46% |

The previous version is the C152 GLB at `df7cffc`. Three hand-traced masks use Figure 1-1 on page 7 at 175 DPI. Rasterize both models and references at 3× the crop resolution. Exclude the propeller blades in all views and landing gear in the top view. In Blender metres with +Y forward, side uses `u=370−68.3Y−4.0Z`, `v=378+4.30Y−63.8Z` to account for the tilted scan. Top uses `u=436.5+694X/10.16`, `v=738+496Y/7.3406`. Front uses `u=436.5+685X/10.16`, `v=1245−193Z/2.5908`. Union the polygons for each reference view.

```text
side crop (100, 192, 632, 395)
117,311 142,300 202,293 239,260 255,257 308,260 340,269 365,292 410,289 516,277 578,203 583,199 613,206 584,296 582,308 560,318 436,332 311,346 210,351 166,348 146,335 139,322
184,347 200,347 197,364 208,365 218,374 211,381 193,383 184,388 167,384 160,379 166,369 183,365
288,343 302,342 300,355 317,357 322,364 316,375 301,376 294,384 276,384 268,375 259,371 261,363 271,356 286,353
top crop (77, 484, 795, 996)
437,489 441,521 444,581 453,634 461,702 469,754 474,775 475,853 468,904 465,951 461,963 447,965 437,985 425,965 411,962 406,951 402,892 399,856 400,775 409,753 416,706 423,642 429,589 432,530
89,791 290,762 582,762 783,791 783,847 777,864 583,873 289,874 97,866 90,851
331,551 337,539 421,526 437,553 454,527 535,538 541,551 541,578 536,587 448,603 430,603 337,587 331,580
front crop (80, 1045, 793, 1251)
95,1114 116,1110 290,1111 424,1114 449,1114 582,1111 765,1108 778,1113 778,1118 582,1125 471,1127 405,1127 290,1127 96,1120
399,1115 416,1106 435,1103 455,1107 472,1115 471,1167 467,1187 460,1199 416,1201 405,1192 397,1171
434,1052 440,1052 440,1114 434,1114
332,1150 540,1150 540,1156 332,1156
290,1124 304,1125 411,1183 406,1189
578,1123 587,1124 468,1188 462,1184
407,1192 416,1198 367,1226 358,1228 360,1222
465,1192 471,1196 514,1219 516,1228 508,1225
350,1211 362,1210 367,1232 363,1242 352,1242
511,1212 522,1211 522,1238 514,1240 509,1230
432,1202 443,1202 443,1240 439,1246 432,1243
```

Edge WebGL measured 31 draw calls and 8,144 triangles in the isolated close model. The runtime test switched to the procedural far model and checked the propeller's engine-driven motion. The desktop flight wizard loaded the selected 152 airborne near Songshan. Pressing G kept the three tires deployed and visible. The final eight-second gameplay sample had 16 frame intervals after a seven-second warmup. The median was 83.2 ms, with one 6.71-second pause classified as the P95 in this small sample. The source of the pause is unverified.

### Songshan city streaming and Cessna glazing

Two CPU traces reproduced the multi-second stalls after entering flight. A draw trace showed the browser waiting for new material programs when Taiwan and Taipei city tiles first became visible. In the worst 7.14-second baseline frame, the browser spent 6.71 seconds querying 12 WebGL program logs. Lighting counts stayed constant during that sample. The affected draws included Taipei roof, road and facade materials.

On browsers with parallel shader compilation, Taipei and Taiwan building tiles now submit their programs before joining the visible scene. A tile's masks and collision bounds are published with its geometry. C152 and C172S exterior windows use tinted reflective blending over their solid fuselage, allowing the enclosed-airframe models to avoid an extra scene-wide refraction render. Near-model draw calls and submitted triangles measured 16 and 4,110 for C152, and 16 and 4,214 for C172S. Both near GLBs and distant fallbacks were checked again.

| Matched Songshan flight sample | Before | Prepared tiles and revised glazing |
| --- | ---: | ---: |
| Timed frame intervals | 56 | 219 |
| Median interval | 83.2 ms | 49.9 ms |
| 95th percentile | 233.1 ms | 83.4 ms |
| Longest interval during the timed sample | 7,144 ms | 249.7 ms |
| Longest main-thread task after the launch button | 7,143 ms | 3,061 ms |

Each column is one 12-second sample after a 4.5-second warmup with C152, satellite quality and Edge on Intel Iris Xe. The final frame displayed ten Taipei tiles and five Taiwan tiles. The remaining 3.06-second task occurred before the timed sample, and included first-draw program waits for elevated freeway and landmark materials. The results leave startup hitching, mobile devices and other locations open.

#### Songshan freeway and landmark preparation

The same shader preparation now covers the N1 elevated freeway and Taipei landmark group. A replacement freeway group waits for its shader programs while the previous group remains visible. The latest viewer location prevents a superseded group from replacing the active one. Landmark collision is installed at the visible model elevation when the group is shown.

The C152 satellite-quality Songshan check loaded the close model, Taipei landmarks, and a 17-mesh N1 group on both runs. The longest main-thread task following launch was 1.62 s and 2.06 s, compared with 3.06 s in the prior build. Neither trace showed a long first-draw wait on the N1 and landmark materials. The remaining longest tasks include a first-draw wait for the general Taiwan road network. Warmed frame medians were 66.6 ms in both repeats against 49.9 ms in the prior run, so the samples show a reduction in the startup hitch and a higher warmed frame interval on these trials. Verify on other routes and devices.

### Cessna 152 inboard flaps

The inboard flap span was traced from Cessna Model 152 POH Figure 1-1. The neutral model measured 85.99% side, 93.14% plan and 78.67% front silhouette overlap. The Edge isolated model rendered in 18 draw calls with 4,406 triangles. The simulator maps its two deployed detents to 10° and 30°.
