# Airport exterior references

## Taipei Songshan Airport (RCSS)

| Terminal | Modeled features | Reference |
| --- | --- | --- |
| T1 international | Gold sloped eaves, red tile panels, concrete columns, alternating glazed bays, entrance awnings and blue English lettering | [National Cultural Memory Bank](https://tcmb.culture.tw/zh-tw/detail?id=180537&indexCode=Culture_Object), [landside facade photograph by Wang Yan-Xiang](https://commons.wikimedia.org/wiki/File:%E6%9D%BE%E5%B1%B1%E6%A9%9F%E5%A0%B4%E7%AC%AC%E4%B8%80%E8%88%AA%E5%BB%88.JPG) |
| T2 domestic | Open third-floor observation deck, a boardwalk surface, planters and a 16 m living wall | [Taipei Songshan Airport observation deck](https://www.tsa.gov.tw/layout2?culture=2&id=7165c914-24d7-4d65-b25a-d507764cf950) |

The base roof plan measures **26,011.97 m²** for T1 and **9,014.44 m²** for T2. These match the OpenStreetMap outlines to within **0.01 m²** at the displayed precision. The height of the main shells remains a 12 m estimate. The T1 frontage dimensions, deck position and deck dimensions are visual estimates. The facade photograph informed the geometry and palette. The GLB contains modeled details and lettering.

In a matched-camera Edge WebGL check, both terminals rendered at **17 draw calls and 5,513 triangles** near, and **2 draw calls and 233 triangles** far. The far shell retains the gold eaves and the rooftop deck color with vertex colors. The footprint verifier passed all 311 terminal outlines and checked the RCSS near and far transitions. The desktop flight wizard loaded the revised RCSS GLB from the runway, showing both new near terminal details. The verification covers public exterior geometry and desktop rendering.

## Tokyo Haneda Airport Terminal 3 (RJTT)

The landside departure hall uses a shallow catenary roof with rising tips, a longitudinal skylight, blue curtain walls, the Terminal 3 lettering and a white drop-off canopy. The established terminal footprint stays at **76,455.49 m²** in the GLB against **76,455.48 m²** in OpenStreetMap. The curved roof covers the departure hall within that outline. [Architect's roof description](https://www.jma.co.jp/en/works/new-haneda-airport-international-passenger-terminal/), [public exterior photographs](https://www.mjd.co.jp/en/projects/26444/)

The modeled roof measures **92.5 × 175 m** in plan, matching the published roof envelope. The center of the landside eave sits approximately 5.3 m below its lower tip. That curvature, the peak roof height of 32.2 m and the canopy dimensions are modeled estimates. The contractor's **69 m** figure is the truss span. The **92.5 m** figure includes the overall roof width. [Roof dimensions](https://anuht.or.jp/pages/216?b_id=619&detail=1&r_id=143), [construction reference](https://www.kajima.co.jp/news/press/200909/2a1-j.htm)

The airport's mapped terminal set renders at **18 draw calls and 9,634 triangles** near and **2 draw calls and 2,442 triangles** far in Edge WebGL. Tests checked the Terminal 3 roof geometry, skylight and lettering, the catenary in both LODs, and runway clearance for all 311 mapped terminal outlines.

The desktop flight wizard loaded the revised RJTT asset from the Haneda runway and exposed the Terminal 3 hall in the near model. The first run uncovered an undefined airport proximity value in mid-distance city tiles. The repeated run after the correction had zero browser page errors.

## Tokyo Haneda Airport Terminal 2 (RJTT)

The new main terminal footprint uses the OSM multipolygon with its courtyard hole. Its projected area is **98,411.22 m²** in the GLB and **98,411.23 m²** in the mapped outline. The 21 m base shell is a working height estimate. The separate international hall roof peaks at **30.75 m**, matching the mapped height of that hall. Both LODs preserve the roof peak. [Terminal multipolygon](https://www.openstreetmap.org/relation/18910656) · [International hall roof outline and height](https://www.openstreetmap.org/way/1435251058)

The geometry includes the original landside wave canopy and the international hall's repeated white roof crests, blue glazing and diagonal cladding. The roof curvature, canopy dimensions and façade proportions were estimated from the exterior references. [Original terminal design](https://www.jma.co.jp/works/passenger-terminal-2-tokyo-international-airport-haneda/) · [International hall cladding reference](https://www.kikukawa.com/en/product/haneda-airport-t2-international-facilities/)

With Terminal 2 added, the mapped Haneda terminal set measures **27 draw calls and 15,013 triangles** near and **2 draw calls and 4,421 triangles** far in Edge WebGL. The desktop flight wizard loaded the new GLB on the Haneda runway and confirmed the near Terminal 2 shell, international roof and canopy. The geometry and runway-clearance suite now passes **312 terminal outlines**.

## Tokyo Haneda Airport Terminal 1 (RJTT)

The main terminal uses the [OpenStreetMap Terminal 1 outline](https://www.openstreetmap.org/way/500688113). The modeled roof plan measures 83,115.26 m² against 83,115.27 m² in the source outline. The 25.2 m shell comes from six mapped levels at 4.2 m per level. The land-side model adds the arched blue clerestory, two rounded pavilions, sloping entrance glazing and long curbside canopy. Positions, dimensions and colors of these details are visual estimates. The 34.615 m modeled ridge is the same in both distance levels. [Designer's photographs](https://www.mhs.co.jp/work/tokyo-international-airport/) · [Airport operator exterior photograph](https://www.tokyo-airport-bldg.co.jp/files/sustainability/library/2023/part01.pdf#page=2) · [Airport operator floor guide](https://tokyo-haneda.com/site_resource/floor/pdf/floor__pdf_floor_map_t1.pdf#page=3)

The mapped Haneda terminal set measured 33 draw calls and 21,686 triangles near, and 2 draw calls and 4,820 triangles far in the isolated Edge WebGL scene. The desktop runway-start flow with the C208 loaded the versioned RJTT asset and displayed the near Terminal 1 shell and canopy. The geometry and runway-clearance suite passed all 312 terminal outlines.

## Tokyo Haneda Airport Terminal 1 North Satellite (RJTT)

The lower concourse and connector use the north portion of the existing OSM terminal ring. Its modeled plan measures 11,424.50 m². The airport operator publishes an approximate building footprint of 11,000 m², which differs by about 3.86% from this split, including the connector. The combined terminal projection measures 83,115.26 m² against 83,115.27 m² in the source geometry. The model roof height of 13.8 m is an estimate, and both detail levels keep this height. The collision surface uses separate heights for the main and satellite roof levels. [Airport operator announcement and exterior photos](https://prtimes.jp/main/html/rd/p/000000323.000067976.html) · [Mapped terminal ring](https://www.openstreetmap.org/way/500688113)

Gates 24–29 follow the mapped gate nodes and are labeled on the near model. The west facade has dark glass, silver fascia, vertical timber fins and exposed beams based on the operator's Gate 26 photograph. The near model uses approximate bay spacing and timber dimensions. Rooftop solar panel locations still need individual comparisons.

Edge WebGL measured the complete mapped Haneda terminal set at 43 draw calls and 29,980 triangles near and 2 draw calls and 4,942 triangles far. These are isolated scene counts. The geometry suite verified the six signs, both roof levels, collision clearance and all 312 terminal outlines.

The desktop runway-start flow loaded the revised airport and showed the north satellite near model with the C208 on the runway. On Edge and Intel Iris Xe, one 2.31-second sample of 24 frame intervals had a median of 99.9 ms and a 95th percentile of 133.2 ms. Larger-scene frame pacing remains open.

### Boarding bridges and matched runway measurement

Gates 25–29 now have elevated bridge shells, glazed bands, apron supports, wheels, and docking bellows. The far model retains the shell and docking end; its terminal section still uses two draw calls. Gate 24 keeps the fixed concourse stub. Mapped centerline lengths are 42.00 m (25), 42.04 m (26), 41.87 m (27), 41.96 m (28), and 41.69 m (29). The modeled paths reproduce these mapped segments. The full deployment position and configuration of Gate 29 remain unverified; public documentation describes the full bridge as nearly 100 m. The bridge widths, heights, and machinery are approximate. [Operator photos and gate information](https://prtimes.jp/main/html/rd/p/000000323.000067976.html) · [Gate 29 centerline](https://www.openstreetmap.org/way/1554344910) · [On-site Gate 29 coverage](https://www.aviationwire.jp/archives/349496)

The complete Haneda terminal set measured 46 draw calls and 31,180 triangles near and 2 draw calls and 5,182 triangles far. The verifier checked that the mapped docking ends are present in both levels.

The same local game build started a C208B on the Haneda runway at satellite quality in Edge on Intel Iris Xe, changing only the RJTT model between trials. After a seven-second warmup, each trial sampled eight seconds. The median frame intervals were 33.2 ms for the published model, 33.3 ms for the north satellite model, and 33.3 ms with the bridges. Their 95th percentiles were 33.4 ms, 34.2 ms, and 33.5 ms respectively. The longest intervals were 166.6 ms, 233.0 ms, and 216.5 ms. Each result represents one short run on one GPU, and longer pauses remain present.

## Terminal roof continuity across detail levels

The 61 mapped airport assets were measured directly from their exported triangles. Each pair of terminal groups shares an orthographic frame with a 1,536-pixel longest axis. The table reports intersection over union of filled silhouette masks, taking the lowest of plan, front, side and oblique views. These percentages compare two model detail levels. See [all four projections](airport-terminal-lod-comparison.csv).

| Airport | Lowest before | Lowest after | Near triangles | Far triangles |
| --- | ---: | ---: | ---: | ---: |
| EGLL | 94.26% | 99.37% | 11765 | 4825 |
| KJFK | 99.83% | 99.88% | 8563 | 3595 |
| KLAX | 99.55% | 99.72% | 8928 | 3730 |
| KSFO | 94.56% | 99.53% | 7880 | 3288 |
| RJBB | 60.17% | 98.49% | 3013 | 1099 |
| ZBAA | 89.20% | 98.70% | 10282 | 1928 |
| ZGSZ | 82.80% | 98.48% | 4571 | 1291 |

Edge WebGL rendered all seven updated distant terminal groups in two draw calls each. Whole-flight frame pacing during approach remains to be measured.

### Production check on build 3988ac28

On the public game hostname, the following roof assets matched the locally tested files byte for byte. The deployed loader in Edge selected the distant terminal at 4,600 m, the detailed terminal at 4,100 m, retained it at 4,300 m on departure, then switched back at 4,600 m. A second approach at 4,100 m restored the detailed group. The test supplied camera coordinates relative to each mapped terminal bounding box at high quality. It covered all seven airports plus WSSS, including cleanup of the KLAX Theme Building and WSSS Jewel after unloading. This is a loader integration test with controlled positions; flight frame pacing is still pending.

| Airport | Bytes | SHA-256 |
| --- | ---: | --- |
| RJBB | 477880 | 9a8894dc90a19c03aa31d728667eb3e61c255dcd6910d13356fbe142c4ee7834 |
| EGLL | 1245724 | fa2ae3ea8b14ef7237dbfaacd3da6521eff6790867034d0706f63ce7d26e7e89 |
| KSFO | 1059160 | 9712a605cfa9623f4da7b0ceb13750ae6dc2566c7645f191509160a689122d2f |
| KJFK | 1014084 | 4cf661282dc4a16c5c73666d2b79b30941e4dfef354421fb6d390cb27b1fbcb9 |
| KLAX | 1170560 | 822b9c02a4cd28145619755ad74813af72692a93614113176f383bb408b938c0 |
| ZBAA | 832420 | b03461bf9deeff1b3a638361e12121327cd2f0c7123fd8cddfec25283fae05b1 |
| ZGSZ | 634916 | 34aaae6c50cfb74e98cd9e98a153a68a267fbc434b0cab220dc9596fc7868987 |

### Kansai in-game approach and interrupted loading

An Edge desktop session at 960 × 600 launched the C208 through the landing-practice menu with RJBB as the destination. The capture followed the running flight, without setting camera coordinates or forcing a detail flag. Satellite quality was selected; the measured airport detail tier was low throughout. In 30.26 s the camera moved from 3,733 m to 2,540 m from the airport origin. The distant mapped terminal first appeared at 3,289 m and the detailed one at 3,100 m. The distance to the terminal itself also participates in the switch. The 1,106 intervals between airport updates had median 21.5 ms, p95 45.9 ms and maximum 1,628.9 ms. The longest stall preceded terminal loading. No JavaScript or WebGL shader errors were observed. [Per-update capture](rjbb-c208-approach.csv).

The airport footprint regression also exercises departures during manifest lookup and two pending transfers, followed by an immediate return. An old successful transfer is disposed and an old failure cannot delay the current request. On unloading a terminal the cached dusk intensity is cleared for the next set of window materials.
