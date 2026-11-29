---
name: Lunar Landgrab
description: A self-playing illustrated lunar patrol.
colors:
  ink: "#25232b"
  paper: "#fff0d3"
  sky: "#dcc3f5"
  distant-body: "#b7a8c9"
  distant-ink: "#89769e"
  middle-body: "#7fc9ba"
  middle-ink: "#428e83"
  road: "#ffedca"
  earth: "#8f7565"
  pipe: "#eee6d5"
  orange: "#ff792e"
  pink: "#ed4c95"
  violet: "#b271e5"
  coral: "#ed5949"
  yellow: "#f8ec4e"
  spark-orange: "#f4773b"
  rock: "#b9b0a4"
  turret: "#ae5f3a"
  triad-body: "#a8dcd5"
components:
  artwork:
    backgroundColor: "{colors.sky}"
    width: "100%"
    height: "100%"
  fixed-pipe:
    backgroundColor: "{colors.orange}"
  fixed-pipe-pink:
    backgroundColor: "{colors.pink}"
  fixed-pipe-violet:
    backgroundColor: "{colors.violet}"
  fixed-pipe-coral:
    backgroundColor: "{colors.coral}"
---

# Design System: Lunar Landgrab

## Overview

**Creative North Star: "Illustrated Lunar Patrol"**

A self-playing lunar patrol rendered as smooth ink contours and flat color. The approved illustrated world uses a spacious lavender sky, jagged lavender mountains, turquoise hills, whimsical alien architecture, classic saucers and a low three-wheel rover. This design system applies only to this piece.

Distance is organized by palette as well as overlap and motion. Mountains and distant buildings share one lavender family; hills and middle buildings share one turquoise family. One carried cargo box survives each crash and opens into three connected building modules in its original paint, while the other ten fragments remain wreckage, making the replacement cycle visible without a HUD.

**Key Characteristics:**
- Smooth outlined procedural drawing at display resolution.
- Two quiet, color-isolated background planes and an inherited-color foreground.
- One rear cargo box opening into three linked manufactured building modules, with ten other parts remaining wreckage.
- Fixed paired fire, recognizable tumbling parts and a compact garage exit.
- Full-viewport, text-free artwork with accessible pause and image export.

## Colors

The frontmatter owns the literal palette. `orchard.js` is the implementation source; its legacy variable names do not describe the new hues (`C.cyan` is distant lavender and `C.green` is middle turquoise).

### Primary

- **Orange, pink, violet and coral:** Replacement body paints cycle in that order. Dark ink contours, windows and hubs provide foreground definition. The chassis and both fixed guns form one closed silhouette in the exact generation body paint, with matched five-unit barrels. The `fixed-pipe` token is the initial orange state; its sibling variants follow replacement generations.
- **Distant body / distant ink:** One muted lavender family covers mountains, their ridge marks, distant towers, quiet saucers and their tiny harmless drops. Buildings use the same body fill and contour ink as the mountains.
- **Middle body / middle ink:** One turquoise family covers hills, embedded middle towers, quiet saucers and their drops. Background portholes and architectural details stay within the plane's contour ink.

### Secondary

- **Pipe:** Rotating enemy turret barrels, foreground bombs and dart hulls. Rover gun bodies use generation paint.
- **Yellow:** Scout hulls, foreground paired-shot cores, bomb bands, muzzle flashes and sparks.
- **Orange / pink:** Bomber and carrier hulls respectively; foreground saucer canopies are tinted from their hull paint.
- **Triad body:** Pale turquoise spheres with orange cores and dark ink links distinguish the fifth foreground UFO type from the four classic saucers. This foreground paint does not expand either background plane's palette.
- **Spark orange:** One of the foreground spark paints, alongside yellow, pink and paper.
- **Rock / turret:** Warm gray angular rocks and rust turret pedestals, outlined in foreground ink.

### Neutral

- **Sky:** The uninterrupted lavender background and page fallback.
- **Road / earth:** Cream ground with sparse brown surface marks and crater under-edges. Crater interiors use middle body paint. Stroke only the descending sides and bottom; never close the ink contour across the open mouth. The physical pit profile stays unchanged.
- **Ink / paper:** Warm dark outlines, windows, hubs and openings; cream paper for hit flashes, sparks and generated foreground tints. Foreground window rims and small architectural accents use flat inherited-paint tints toward paper, not shiny edge streaks or lighting gradients.

**The Layer Family Rule.** Keep distant terrain, buildings, saucers and decorative drops within the distant body/ink family, and middle scenery within the middle body/ink family. Do not borrow foreground accents for either plane.

**The Material Inheritance Rule.** Derive each tire channel by rounding the body sRGB channel multiplied by 0.55. Wheel fragments retain that darker paint as wreckage. One body-painted cargo box is the shared root for three same-color building modules; ordinary fragments never found buildings.

## Typography

There is no visible typography or display type scale. The HTML title, description and canvas accessible name live outside the artwork. Do not introduce a typeface or typography tokens for a drawing that contains no text.

**The Text-Free Rule.** Keep titles, instructions, counts and status outside the drawing. Use accessible names and machine-readable data for this information.

## Layout

One canvas fills the viewport without scrolling or surrounding chrome. CSS uses `image-rendering: auto`. The backing bitmap is `round(innerWidth × ratio)` by `round(innerHeight × ratio)`, where `ratio = min(2, devicePixelRatio || 1)`. A context transform maps the full backing bitmap to the existing logical physics space: width `min(480, innerWidth)` and height `round(innerHeight × logicalWidth / innerWidth)`. Image smoothing is enabled; line caps and joins are round. All following dimensions and velocities use logical units, not backing-store pixels. There are no responsive breakpoint swaps.

The road begins at 84% of logical height. Mountain height is capped at 174 or 48% of height; hill height is capped at 85 or 25%. Resizing preserves the viewport aspect ratio and reanchors active objects to the new ground and their depth-layer bases. The buggy's preferred 24-second cruise spans 19–28% of viewport width, with avoidance limited to the left 42%.

## Elevation & Depth

Depth comes from flat tonal planes, contour weight, overlap, scale and parallax. There are no UI shadows or raised surfaces. Terrain moves at 66 units/s while driving; distant mountains and cities move at 0.18 of that speed and middle hills and cities at 0.46. Distant contours are lavender ink, middle contours turquoise ink and foreground contours warm dark ink. Hills overlap middle city foundations. Middle hills use one green fill beneath one continuous open Bézier skyline with a 580-unit period. Four broad rounded crests rise by 0.84, 0.64, 0.72 and 0.9 of the existing hill height, with valley level 0.12 at repeat joins and levels 0.18, 0.12 and 0.1 between the crests. Horizontal matching join tangents make repeats seamless, without per-tile closing strokes, detached interior folds or other interior marks. All alternating middle-city clusters are painted first on their unchanged 290-unit placement cycle, then masked by the single hill fill. The height cap remains min(85, h × 0.25), with middle body/ink colors and 0.46 parallax unchanged. Middle UFOs, bombs and impact effects remain behind the hills; mountains, buildings and physics are unchanged.

Distant skylines repeat with 340-unit mountain tiles; middle clusters occupy alternating 290-unit hill tiles. Stable world tile indices keep architectural variants consistent during scrolling. Distant saucers use 0.27 drawing scale (roughly 6–8 × 3); middle saucers use 0.43 (roughly 9–12 × 4). Hover amplitudes use the respective 0.55 and 0.82 layer scales. Distant activity draws after the mountains. Middle saucers, bombs and impact effects draw before the middle hill loop, so hills occlude them as they descend behind the terrain.

The patrol's death freezes camera travel and city scrolling while atmospheric UFOs continue hovering and dropping harmless tiny bombs. Pause freezes simulation across every layer. Background cities remain static artwork; only foreground wreckage grows.

**The Flat Ink Rule.** Use flat fills and drawn contours; do not introduce gradients, glow or baked lighting.

## Shapes

Use continuous ink paths, ellipses and Bézier curves rather than scan-converted sprites. Thin strokes vary with the feature: shared path defaults are 0.75, ellipses 0.7 and lines 0.65 logical units. Smaller architectural marks use lighter weights. Authored angular mountain peaks and shoulders contrast with broad smooth hills and curved alien buildings. The mountain silhouette uses one continuous fill and open skyline across matching 340-unit repeats, with no sinusoidal noise or visible tile seams. Sparse connected summit/shoulder folds replace detached slash marks. The distant lavender palette, height limits, 0.18 parallax and cities remain unchanged.

The single patrol carries one box that unfolds into three connected modules: a 44 × 34 replacement garage and sealed 24 × 40 and 20 × 30 neighbors. Exactly one new rover emerges per death. One original body-painted box stays open and visible at the shared root as the three modules grow up and out; there are no scattered-part towers, wheel chambers or roof-mounted source plates. Windows use concentric capsule, octagonal or rounded-rectangle gasket frames with evenly inset dark glass and an optional straight mullion, replacing kidney-shaped/asymmetric apertures. Foreground forts use four manufactured hull styles selected modulo four: a domed pressure shell; a stepped chamfered hull; a broad oval observation vessel on a narrow service drum (a chamfered hull for the garage version); or unequal-height round-top silos joined by a low bridge. Low plinths, sparse vents and fitted gasket windows define their terminations. The compact garage keeps its existing bay geometry and shutter behavior; footprints, source-box growth and demolition rules do not change. Background cities retain their existing layout, density and plane palettes, with straight tapered risers, collar joints, symmetric elliptical pressure pods, aligned small rectangular windows and equatorial seams. Stem strokes stay open at the base; there are no bottom baselines. No white rooftop crossbars.

The rover has one closed silhouette combining its low chassis and both fixed barrels, with no overlapping gun roots, exposed closing seams or canopy intersections. Both barrels are five logical units wide, with thin matched muzzle rims, pointing strictly upward and forward. One compact windshield has a body-painted mullion; three rear vents align above a straight dark axle. Three true circular tires have radius 4.2, eight uniform contained tread marks, a dark hub of radius 1.8 and a body-colored center dot of radius 0.85. One body-painted 10 × 9 cargo box sits behind the cab at local (−12.5, −17), with ink hinges, lid seam and latch. Tumbling wreckage uses continuous rotation and recognizable wheel, panel, chassis, cockpit and barrel forms. The four classic saucer types use an elliptical disc and a simple dome, with proportions varying by type. Triads instead use three pale-turquoise spheres with orange cores connected by dark ink links. Rocks retain angular outlines; sparks are short ink-edged strokes rather than pixel squares.

## Components

### Artwork canvas

Click or Space toggles pause; Enter toggles when the canvas is focused. The canvas is keyboard focusable, has a button role, an accessible description and an `aria-pressed` pause state. Keyboard focus uses a one-CSS-pixel ink outline inset three pixels. Reduced-motion preference starts paused. S exports the current backing bitmap as `lunar-landgrab.png`. Diagnostics remain canvas dataset fields. No visible controls or HUD are drawn.

### Rover and fixed paired fire

The player rover initially uses nearby-hazard reactions away from ditches, with the full planner activated whenever an active pit lies within 200 units ahead or 35 behind. Replacement generations use predictive avoidance throughout. The normal planner retains its original throttle candidates and 0.04-second rehearsal step, without a forced retreat. There is no forced opening crash. Clear-road screen velocity approaches its target at 54 units/s² and is limited to −10…12 units/s. Hops launch at 157.5 units/s with gravity 294 units/s², lowering peak height by 30% from 60.27 to 42.19 units while preserving 1.071 seconds of level-ground airtime. Predictive collision padding remains 6 units normally and 7 during easing, but is capped at 2 for tall rocks (size > 18); physical collision padding stays 0. Safe ground-hop plans commit their launch timing and throttle; the mature planner may rehearse deceleration from a committed jump boost when the entire remaining flight and landing stay safe. Obstacle destruction or a new incoming projectile can cancel a plan. A separate pit-only `protectGroundEdge` safeguard runs after driving and before hop physics, only while grounded and without a pending unlaunched safe plan. It checks the nearest pit edge within `max(12, (66 + vx) × 0.2)` units, rehearsing nine original throttle candidates (preferred, −20, −10, 0, 8, 16, 24, 36, 48) through a full hop plus 0.36 seconds of landing runway, with 0.5-unit margin. The rehearsal may plan one follow-up hop from a real solid landing island when the next pit reaches the edge. This fallback uses the actual frame step and accounts for ground already scrolled through `collision`'s optional `groundAhead` argument; normal planning still uses 0.04 seconds. It chooses longest survival, breaking ties by preferred speed, then commits an immediate hop without forced retreat. Acceleration remains 54; physical collision, hop physics, camera speed and rear position limits are unchanged.

The forward muzzle center is `(rover.x + 25, ground − jump − 10)` and the upward center is `(rover.x − 4, ground − jump − 28)`. The body-painted pipes are integral to the single closed chassis silhouette, with matched five-unit barrels and fitted muzzle rims. Their illustrated openings align exactly with `gunMuzzles`; pipes do not swivel. One trigger emits both rounds together at 320 units/s, subject to a shared 0.22-second interval and at most three airborne paired bursts. A pair keeps its slot until both rounds disappear. Shots are short yellow strokes edged in ink; relative swept collision checks resolve impacts. Ground targets trigger paired fire only when ahead and within the fixed forward barrel height. Low chips below the barrel require hops rather than wasted bursts; pairing and the three-burst limit stay unchanged.

### Saucers, bombs and turrets

Foreground waves enter from ahead and move right to left. The five repeating formations are three scouts; bomber/scout/bomber; three darts and a scout; carrier/triad/dart/scout; then triad/bomber/triad. Maximum active UFOs is six. Scouts and darts take one hit, bombers two, carriers three and triads four. Wave gaps vary from 6–11 seconds after the preceding wave clears. Ordinary vertical bombs use a shared varying 2.8–4.4-second drop gap. Triads bypass that cooldown, carry four bombs and use a 1.1-second per-ship drop interval, initially ready after `0.55 + slot × 0.24` seconds. All drops still require a ship more than 65 units ahead and share the maximum of three airborne bombs. Triad bombs start 14 units below the ship with downward speed 50, rather than the ordinary 8-unit offset and speed 32; all have zero horizontal velocity and gravity 48 units/s². Triads move at base speed 34 with an 8-unit hover amplitude and frequency 2.8, and a 26 × 20 collision envelope. Bombs request physical craters subject to the landing-ground placement rule. Quiet depth saucers and their tiny decorative drops have no foreground combat effects.

Rust turrets have rounded inked pedestals and cream rotating pipe barrels. They take three hits, track and elevate toward the rover, and fire interceptable rounds at 105 units/s, 3.2–4.8 seconds apart. New turrets appear on clear ground in singles or pairs; pair members are 1.8–3.4 seconds apart, followed by 16–32-second gaps. Turrets stop firing during rebirth. A turret needs solid ground beneath its entire 20-unit base. Existing-rock turret placement uses clearance `max(size / 2 + 32, size × (chip ? 0.78 : 0.65) + 0.4 + 18)`. This preserves ordinary-rock clearance and extends protection to unusually large drawn silhouettes. Ground phrases retain all rock beats and their timing, without future rock reservations; only conflicting pit beats may be trimmed or omitted by the shared landing-ground rule. Placed pits still destroy unsupported turrets under the footing rules. The road draws all live turret bodies and barrels after every rock and pit, ignores dead obstacles, and cannot bury turrets through insertion order. Palette, geometry and combat remain unchanged. Spawn placement rejects any live crater overlap. Bomb impacts destroy turrets when the new crater touches any part of that base, including enlarged or reopened existing holes. Authored pits, support updates and resizing also recheck footing. Unsupported turrets emit one 18-particle explosion and leave rendering, collision and firing immediately; supported near misses survive. Medium rocks (11–14 units) and low chips (6–8 units) take one hit; heavy rocks (24 units) take three. Chips use a broken, low angular profile. Five cyclic authored ground phrases—step-hop, rattle, double-hop, heavy and offbeat—each define 3–5 beats at fixed world offsets, including requested pit widths of 24–32 units. Conflicting pit beats may be trimmed or omitted; rock beats and phrase timing are retained. `spawnGroundPattern(index = groundPattern++)` adds each phrase together as offscreen world objects. After the last beat, a rest of 198–264 world units gives 3–4 driving seconds. The first phrase starts after 0.6 seconds; its clock pauses with the camera and preserves post-garage grace. Bomb-created craters use the shared landing-ground placement budget described below.

### Pit routes

A shared `pitPlacement(x, size, ahead = 0)` preserves 40 logical units of clear landing ground between separate dangerous pits. New excavations are capped at 40 units and need at least 22 units of width. Overlapping bomb impacts refresh or widen an existing pit at its same center only within the neighboring-pit budget; existing open holes never move or shrink. If a new or reopened hole cannot fit the 22-unit minimum, the bomb still explodes and destroys nearby rocks/turrets normally but leaves the landing island intact. Filled pits cannot reopen unsafely. Authored pit beats use the same placement rule and may be trimmed or omitted; all rocks, phrase timing and unconflicted patterns remain unchanged. Future bomb collision forecasts use the same rule at projected impact time with maximum payload width (dart 28, carrier 40, other types 38), avoiding imaginary craters. Hop height, speed, planner timing and physical collision remain unchanged; no immunity is added.

### Wreckage, cargo and forts

The single patrol's fatal hit scatters ten familiar fragments plus one heavier cargo box: eleven parts total. The cargo launches toward `w × 0.18 − 24` with horizontal velocity capped at ±90, compensating for the garage's +20 offset; it retains actual ballistic settlement and snaps upright at its resting world x without relocation. All eleven parts settle and existing bombs finish falling before growth. The ten ordinary fragments remain recognizable wreckage with their body or darker wheel paint.

One cargo source is shared by three modules with final center offsets `[20, −16, −40]` from the box, widths `[44, 24, 20]` and heights `[34, 40, 30]`. The first is the replacement garage; the two sealed neighbors deploy behind it. All grow concurrently over 3.4 seconds, opening the single box's lid halves during the first 12%. `buildingX(b, g)` expands centers from the shared root toward each final offset while module width expands. Low body-painted telescoping root links connect the modules to the one open box, rendered once through wreckage rather than duplicated beneath buildings.

City clearing/fill use each visible growing center; restored terrain raises the shared root with its foundations. The garage apron remains `(22 + 66 × sqrt(2 × (deck ?? 14) / 294)) × visibleGrowth`, preserving its physical departure route from the 20-unit garage offset. The 0.5-second shutter and 1.8-second emergence release exactly one replacement before scrolling resumes. Individual contact demolition removes one module at a time and retains the shared source box until the last module is gone; rubble never regrows. Existing hull/window/hill/pit-route refinements, firing, collision and paint rules remain unchanged.

### Foreground building contact

While the phase is `driving`, the living patrol can shatter fully grown foreground buildings through swept body contact. Jump clearance is respected: a body passing above the building does not hit it. Each contacted building is removed individually once; the rover continues without damage, camera interruption or terrain changes. Projectiles do not destroy these buildings, and distant/middle scenery is unaffected.

A building breaks into 18 paint-matched physical wall/window fragments plus short sparks. They tumble and settle through existing wreck physics; rubble never founds another fort. The shared founding box remains while any of its three modules survives and is removed only when the last module is destroyed. A newly born rover's own garage is immune until its rear body clearance (`rover.x − 22`) passes the garage exit; other fully grown cities remain vulnerable. This exception protects normal emergence without making the garage permanently immune.

## Do's and Don'ts

### Do:

- Do keep the distant and middle palette families isolated across terrain, cities and atmospheric activity.
- Do preserve smooth ink contours, round rotating tires and recognizable rotating debris.
- Do use one closed body-painted silhouette for the chassis and matched barrels while aligning openings with the actual fixed projectile origins.
- Do preserve body and tire paint in wreckage, and unfold all three modules from the single body-painted cargo source.
- Do keep the compact garage clearance and the existing gameplay coordinate space.

### Don't:

- Don't restore the discarded black sky, saturated cyan/green landscape or pixelated rendering.
- Don't add visible titles, scores, captions, labels, instructions or text controls.
- Don't add gradients, glow, baked lighting or white rooftop crossbars.
- Don't cap pit mouths with an ink line or give close buildings uniform eye rows and mouth curves.
- Don't draw middle-layer UFO activity over the hills or add bottom baselines to distant or middle buildings.
- Don't turn background cities into growing structures or atmospheric UFOs into combat targets.
- Don't replace live procedural drawing with the approved still image.
