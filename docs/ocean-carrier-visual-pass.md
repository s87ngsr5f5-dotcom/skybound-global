# Ocean / carrier visual pass

Implemented: richer blue/turquoise water palette; animated multi-direction surface shading, view-angle reflection and sun glints in a local 14 km carrier water patch; tapered alpha wake; flared hull; non-skid deck texture, tyre wear and ship number; catapult tracks, elevator outlines, edge catwalks/lights and segmented bridge glazing / antennae. Sky zenith and sunset palette enriched; saturation +13% on the world canvas only, not HUD text.

Validation: full 53-test suite passed before final visual-only adjustments. Carrier catapult / arrestor / FLOLS and sky checks passed. Edge desktop rendered daytime, sunset and night with no page or shader errors. No physical iPhone or measured FPS claim.

Limitations: procedural approximation, rectangular operational deck footprint retained; no detailed OEM-accurate Ford deck / island reconstruction, moving-ship physics, refraction, true wave hydrodynamics or physically simulated wake. Water highlights approximate sky reflection. Existing flight controls and landing rules retained.

## Screenshot reference pass

The flight scene now uses a shared procedural cloud field for ground-level views and views from above the cloud layer. The water samples the same weather and wind inputs for approximate cloud reflections. Deep water uses a darker blue, with fine wave normals fading out with distance and a separate solar glint. The horizon blends into the scene fog. Asphalt uses a warmer color, irregular sealant and repairs, and low-amplitude surface relief. Concrete retains expansion joints.

The isolated Edge WebGL comparison used matched cameras for daylight over the ocean, above-cloud flight, night, and the runway. Draw-call and triangle counts were unchanged in those four views. The renderer uses additional shader samples for the water and upper cloud layer, so these counts do not establish frame rate on a physical device.

The cloud layer spans 1,250–2,800 m. From above, a soft distant sample blends into volumetric shading at steeper angles. This limits repeated bands along the cloud horizon. Ocean wave normals and foam fade sooner with distance to keep the sunlight path readable over deep-blue water. Matching Edge renders of the ocean, clouds, runway and night scene completed without shader errors.
