---
version: 1
slug: "pieces-059-moon-orchard-index-html"
primary_target: "pieces/059-moon-orchard/index.html"
related_targets: ["pieces/059-moon-orchard/orchard.js"]
---

# Lunar Landgrab surface

Mode: Experience. A self-playing illustration with accessible pause and image export, without visible interface text.

## Approved direction

The user approved the illustrated still with a lavender sky, tall jagged mountains, whimsical bulbous alien towers, simple disc-and-dome saucers, and a small low orange three-wheel rover. The rover has two broad body-painted pipes with flared roots integrated into the chassis, one opening vertically upward and one pointing forward. The original spatial arrangement and existing game mechanics remain. Implement the approved ink-and-flat-color drawing language in live procedural canvas, rather than inserting a static screenshot.

The latest instruction overrides the full-color still's background palette: distant mountains AND distant buildings must share a single muted lavender family; middle hills AND middle buildings must share a separate turquoise family. Quiet UFOs and their occasional decorative bombs stay in their respective layer palette. The single patrol's one body-painted cargo box unfolds into three same-color modules; wheels and ten ordinary fragments remain wreckage.

## First viewport and materials

Spacious flat lavender sky (#dcc3f5), muted lavender distant mountains/cities (#b7a8c9, contours #89769e), turquoise middle hills/cities (#7fc9ba, contours #428e83), cream road (#ffedca), warm dark ink (#25232b). Keep distances legible by matching the scenery line colors to each plane. Foreground outlines use dark ink. Foreground rover generations cycle orange #ff792e, pink #ed4c95, violet #b271e5 and coral #ed5949. Tires use 55% sRGB body channels; buildings inherit source colors.

Use smooth outlined silhouettes, fitted fort hulls and concentric gasket windows; background cities use symmetric pressure pods on straight tapered risers with collar joints. No white rooftop crossbars. Smooth round tire rotation and recognizable inked flying wreckage replace pixel sprites. No gradients, glow, baked lighting or typography. Rendering uses display resolution with DPR capped at 2, while the established 480px-wide maximum logical physics coordinate space remains.

## Preserved interaction and motion

The camera moves 66 logical pixels/s, distant scenery 0.18×, middle scenery 0.46×. The buggy cruises near the rear, generally 19–28% of screen width, and avoidance remains bounded to the left 42%. A novice uses simple reactions away from ditches, but activates the full planner when an active pit is within 200 units ahead or 35 behind; replacements use predictive avoidance throughout. There is no forced opening crash.

Both fixed cannons fire together, straight up and forward, with at most three paired bursts airborne. Their illustrated muzzle centers remain the actual projectile origins. UFO waves enter from ahead and drop vertical bombs, with irregular gaps. Turrets arrive in singles or pairs separated by long gaps. Foreground collision, durability, city hazard blasts/fill, part settlement, and a compact 44×34 garage/shutter exit remain functional.

Death stops the camera; all eleven parts settle, then the single cargo box opens and grows three modules while ten ordinary fragments remain wreckage. The garage opens and releases a replacement before scrolling resumes. Atmospheric depth UFOs hover and occasionally drop small harmless bombs while the camera is stopped. Background cities remain static; no growing background cities.

Click/Space pauses, focused Enter toggles, S exports a high-resolution PNG. Reduced motion starts paused. Keep all names, instructions, counters and status accessible or machine-readable only; no visible HUD or labels. Preserve the manually Selected status and current work name.

## Finish

Inspect desktop, phone and landscape captures, natural play and controlled city/garage emergence. Verify palette isolation, smooth rendering, fixed muzzle geometry, pause/reduced motion/export and inherited foreground colors. Finish review and token-bearing documentation accompany the implementation.

## Alien architectural refinement

Rover guns use the exact body paint, with flared mounts that flow into the chassis. Openings remain fixed at the physical up/forward muzzle coordinates. Enemy turret barrels may remain cream.

Windows use concentric capsule, octagonal or rounded-rectangle gasket frames with evenly inset dark glass and an optional straight mullion, replacing kidney-shaped/asymmetric apertures. Foreground forts use four manufactured hull styles selected modulo four: a domed pressure shell; a stepped chamfered hull; a broad oval observation vessel on a narrow service drum (a chamfered hull for the garage version); or unequal-height round-top silos joined by a low bridge. Low plinths, sparse vents and fitted gasket windows define their terminations. The compact garage keeps its existing bay geometry and shutter behavior; footprints, source-box growth and demolition rules do not change. Background cities retain their existing layout, density and plane palettes, with straight tapered risers, collar joints, symmetric elliptical pressure pods, aligned small rectangular windows and equatorial seams. Stem strokes stay open at the base; there are no bottom baselines.

Pits are open cuts in the ground. Fill the void, but stroke only its descending side/bottom contour; never close an ink stroke across the mouth. Visible terrain and collision/fill profiles remain coupled.

## Scenery occlusion and foundations

Draw middle-layer saucers, bombs and impact marks before the middle hills, so descending bombs disappear behind the hill silhouettes. Distant activity keeps its existing placement. Both monochrome scenery-building families have open stem strokes and unoutlined foundation fills; no horizontal baseline beneath background buildings. Foreground city foundations retain their ink contours.

## Three-sphere attack variant

Later waves mix in a triad UFO made from three pale-turquoise spheres with small orange cores and dark ink links. It has four hit points, four bombs, a 1.1-second drop interval, and 50-unit/s initial downward bomb speed (ordinary bombs start at 32). Triads bypass the slower ordinary shared drop timer but retain the global three-bomb cap, the forward attack lane, vertical drops and rebirth ceasefire. Existing classic disc saucers remain.

## Ground rhythm

Spawn five cyclic ground phrases with 3–5 authored beats each: mixed shooting/hopping, paired low chips, double pits, a heavy rock phrase and an offbeat phrase. Fixed within-phrase offsets establish timing; 198–264 world units (3–4 driving seconds) after the last beat provide a variable rest. Chips are low 6–8-unit one-hit rocks with a distinct broken profile; ordinary rocks are 11–14 units, heavy rocks 24 units/three hits, authored pits 24–32 units. Existing open pits never move or shrink for placement; city filling and budgeted bomb reopening still apply.

Low chips below the fixed forward barrel do not trigger wasted shooting. The paired trigger remains shared, with at most three airborne bursts. Experienced drivers may rehearse easing out of a jump boost when the remaining flight and landing are clear; ordinary acceleration limits and the rear cruise/42% position limit remain. Camera freeze, city growth, and garage return retain their behavior.

## Lower jump arc

Launch at 157.5 logical units/s under gravity 294 units/s²: peak about 42 units, 30% below the prior 60, while airtime remains about 1.07 seconds. Keep the established obstacle spacing and cadence. Predictive collision padding is capped at two units only for rocks taller than 18 units, allowing close clearance with the lower arc; actual collision geometry and ordinary pit/projectile/chip planning margins remain unchanged.

## Distant mountain linework

Use authored angular peaks and shoulders with no sinusoidal edge jitter. Join the 340-unit repeats into one continuous filled silhouette and open skyline contour, with matching tile endpoints and no overlapping tile-edge strokes. Sparse interior folds connect summits to real shoulders; remove detached slash marks. Keep the existing lavender body/ink, peak height, 0.18× parallax and distant city palette.

## Cargo-founded foreground architecture

The single patrol carries one10×9 rear box at local(−12.5,−17). A death scatters11 parts; ten ordinary fragments stay wreckage. Cargo launch target is w×0.18−24, horizontal velocity capped±90, compensating for garage offset+20. Actual settled cargo x roots three modules with final offsets[20,−16,−40], widths[44,24,20] and heights[34,40,30]. First module is the sole replacement garage; two sealed neighbors deploy behind it. Centers and widths expand from the shared root through buildingX as all modules grow concurrently over3.4s, following first12% lid-opening. Low body-painted telescoping links connect them to one open box rendered once through wreckage. Visible centers drive filling/clearing and restored terrain raises the root. Shared source survives individual demolitions until the last module falls; rubble never regrows. Preserve the deck-scaled apron, shutter/emergence timing, visual hull/window/hill refinements and40-unit pit landing ground.

## Ditch self-preservation

The first buggy rehearses landing whenever a live pit approaches within 200 units ahead or 35 behind; simpler beginner reactions remain for rock-only stretches. Normal driving retains its original throttle candidates and 0.04-second rehearsal step, without forced retreat.

If a grounded rover has no feasible route at the pit lip, the pit-only edge safeguard rehearses nine throttle candidates (preferred, −20, −10, 0, 8, 16, 24, 36, 48) using 0.5-unit collision padding through a full hop plus 0.36 seconds of landing runway. It may plan one follow-up hop from a real solid landing island when the next pit reaches the edge. Choose longest survival, with preferred speed as the tie-breaker, and commit an immediate hop. Respect an existing pending safe plan. Only this fallback uses actual frame steps and distinguishes ground already scrolled before drive() from airborne threats still awaiting their update.

Garage growth clears a `(22 + 66 × sqrt(2 × (deck ?? 14) / 294)) × visibleGrowth` forward departure apron through the existing blast/fill mechanism so the next rover can land safely after leaving the deck; distant hazards remain. All physical collisions, jump height, acceleration, cruise bounds and scrolling speed stay unchanged. No invulnerability or forced opening death.

## Unified buggy silhouette

Draw the chassis and both fixed gun barrels as one closed body-painted contour. Both barrels are five logical units wide, with matching thin muzzle rims and ink openings at the unchanged physical axes: up (−4, −28), forward (25, −10). Remove open root overlays and intersecting body/canopy seams. Keep the low three-wheel silhouette, a compact single windshield and three aligned rear vents. Use one straight dark axle instead of a loose cream suspension curve; tires are true circles of radius 4.2 with contained radial tread and matching hubs. Preserve all four body paints, their darker matching tires, paired fire and all gameplay.

## Turret ground support

Require solid ground across the entire 20-unit turret base. Never place a turret over a crater. Direct or adjacent crater-making impacts that remove any base support destroy the turret with a one-time explosion and immediate removal from rendering, collision and firing. Recheck support when authored pits appear, existing craters enlarge or reopen, and the viewport resizes. Preserve supported near misses.

## Cargo box fort seed — current transformation

The single patrol carries one10×9 rear box at local(−12.5,−17). A death scatters11 parts; ten ordinary fragments stay wreckage. Cargo launch target is w×0.18−24, horizontal velocity capped±90, compensating for garage offset+20. Actual settled cargo x roots three modules with final offsets[20,−16,−40], widths[44,24,20] and heights[34,40,30]. First module is the sole replacement garage; two sealed neighbors deploy behind it. Centers and widths expand from the shared root through buildingX as all modules grow concurrently over3.4s, following first12% lid-opening. Low body-painted telescoping links connect them to one open box rendered once through wreckage. Visible centers drive filling/clearing and restored terrain raises the root. Shared source survives individual demolitions until the last module falls; rubble never regrows. Preserve the deck-scaled apron, shutter/emergence timing, visual hull/window/hill refinements and40-unit pit landing ground.

## Turret visibility around rocks

Draw live turrets after all road rocks and pits so insertion order cannot obscure their bodies or barrels. Existing-rock placement reserves the larger of the established `size/2+32` clearance and the drawn half-width plus18 units (`size*(chip?.78:.65)+.4+18`), covering unusually large silhouettes. Original rock generation and phrase timing remain unchanged. Existing crater footing/destruction and all combat behavior remain.

## Foreground building contact

During driving, swept body contact from a living patrol shatters a fully grown foreground building individually once while the rover continues. A jump that clears its body bounds leaves it intact. Each hit creates 18 paint-matched physical wall/window fragments and short sparks that settle with existing wreck physics. Keep the shared founding cargo until its last module is removed; rubble never grows another fort. Protect a newly born rover's own garage until its rear clearance (`x − 22`) passes the exit; other foreground cities remain vulnerable. No shooting destruction, background/middle change, rover damage, terrain change or added camera pause.

## Manufactured building hulls and fitted windows

Windows use concentric capsule, octagonal or rounded-rectangle gasket frames with evenly inset dark glass and an optional straight mullion, replacing kidney-shaped/asymmetric apertures. Foreground forts use four manufactured hull styles selected modulo four: a domed pressure shell; a stepped chamfered hull; a broad oval observation vessel on a narrow service drum (a chamfered hull for the garage version); or unequal-height round-top silos joined by a low bridge. Low plinths, sparse vents and fitted gasket windows define their terminations. The compact garage keeps its existing bay geometry and shutter behavior; footprints, source-box growth and demolition rules do not change. Background cities retain their existing layout, density and plane palettes, with straight tapered risers, collar joints, symmetric elliptical pressure pods, aligned small rectangular windows and equatorial seams. Stem strokes stay open at the base; there are no bottom baselines. Source-box founding, visible growth, paint inheritance, footprints, contact demolition, driving and combat remain unchanged. The unused non-fort founder branch is legacy code, not an active foreground building source; all three cargo-rooted modules use the active fort branch.

## Continuous middle hills

Middle hills use one green fill beneath one continuous open Bézier skyline with a 580-unit period. Four broad rounded crests rise by 0.84, 0.64, 0.72 and 0.9 of the existing hill height, with valley level 0.12 at repeat joins and levels 0.18, 0.12 and 0.1 between the crests. Horizontal matching join tangents make repeats seamless, without per-tile closing strokes, detached interior folds or other interior marks. All alternating middle-city clusters are painted first on their unchanged 290-unit placement cycle, then masked by the single hill fill. The height cap remains min(85, h × 0.25), with middle body/ink colors and 0.46 parallax unchanged. Middle UFOs, bombs and impact effects remain behind the hills; mountains, buildings and physics are unchanged.

## Pit route landing ground

A shared `pitPlacement(x, size, ahead = 0)` preserves 40 logical units of clear landing ground between separate dangerous pits. New excavations are capped at 40 units and need at least 22 units of width. Overlapping bomb impacts refresh or widen an existing pit at its same center only within the neighboring-pit budget; existing open holes never move or shrink. If a new or reopened hole cannot fit the 22-unit minimum, the bomb still explodes and destroys nearby rocks/turrets normally but leaves the landing island intact. Filled pits cannot reopen unsafely. Authored pit beats use the same placement rule and may be trimmed or omitted; all rocks, phrase timing and unconflicted patterns remain unchanged. Future bomb collision forecasts use the same rule at projected impact time with maximum payload width (dart 28, carrier 40, other types 38), avoiding imaginary craters. Hop height, speed, planner timing and physical collision remain unchanged; no immunity is added.
