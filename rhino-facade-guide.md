# Rhino guide — modelling this facade by hand

*Written 9 December 2026. Every number below was measured in `files/verbinding-1.3dm` on that
date (Rhino 8.35, units **mm**, absolute tolerance **0.001 mm**). Command names were checked
against that build — all of them resolve.*

Scope: variant 1 (flat module), variant 3 (curved on R = 3000) and the brick context. Variant 2 is
a leftover and is not covered.

---

## 0. If you only remember five things

1. **Draw in Front view, not Top.** On the World.Front CPlane, `ExtrudeCrv` pushes towards −Y,
   which is straight out of the wall. No rotation, no `SetPt` fix-up.
2. **Build one bay at the origin, then array the bay — never the parts.** `ArrayLinear` × 4 in X,
   `ArrayPolar` for the curve.
3. **Snap `End`, `Int`, `Per`, `Point` only.** The facade is a grid; `Near` will quietly ruin it.
4. **Type a number while you drag.** Every drag in Rhino accepts a typed value. Dragging by eye is
   how 750 becomes 748.
5. **Measure after you build, in a view you can see.** `Distance` on the same point twice, and a
   viewport capture. A model that runs is not a model that is right.

---

## 1. The geometry you are modelling, in numbers

This is the system as it actually exists in the file. Model against these numbers.

| part | size (X × Y × Z) | grid, measured from the panel's own origin |
|---|---|---|
| panel module | 3600 (X) × 2700 (Z) | wall face at Y = 0, everything mounted grows toward −Y |
| vertical rail ×5 | 60 × 40 × 2400 | X = 270 / 1020 / 1770 / 2520 / 3270, Z 150 → 2550, **pitch 750** |
| horizontal rail ×3 | 3000 × 40 × 40 | X 300 → 3300, Z 680 / 1380 / 2080, **pitch 700** |
| adapter (wall→rail) ×15 | 80 × 60 × 80 | at every rail crossing, X = rail − 10, Z = rail − 20 |
| planter ×8 | 640 × 250 × 300 | X 355 / 1105 / 1855 / 2605, Zmin 380 and 1080 |
| hook ×16 | 40 × 80 × 40 | on the horizontal rails, two per planter bay |
| trellis panel ×4 | 640 × 640, 9 members each | 4 verticals 30 × 40 × 560 @ 160 pitch, 2 horizontals 560 × 40 × 30, frame 40 × 40 |
| screen slat ×24 (var. 3) | 40 × 40 × 640 | top row, tangential |
| curved rail (var. 3) ×5 | 60 wide, 40 deep, 2400 tall | follows the arc, bbox depth 61 / 74 / 83 off-centre |
| curved horizontal (var. 3) ×3 | 3600 × 608.7 × 40 | Z 680 / 1380 / 2080 |

The file stores the same panels at X 15 000 (variant 1), 22 000 (variant 2) and 29 000 (variant 3);
the numbers above are relative to each panel's own origin, which is how you should model.

The **depth stack** is the part people get wrong, because every part is a different distance off the
wall and the whole thing collapses into z-fighting if you guess. Y measured from the wall face, and
outward is **negative**:

| layer of the system | Y range |
|---|---|
| brick wall (context) | 0 → +100 (behind the face) |
| adapter, bolted to the wall | 0 → −60 |
| vertical rail on the adapter | −60 → −100 |
| horizontal rail on the verticals | −100 → −140 |
| hook | −100 → −180 |
| trellis (back slats / front slats) | −140 → −220 |
| planter, hanging furthest out | −140 → −390 |

The curve of variant 3, exactly:

```
chord  3600 mm      (X 29000 → 32600)
sagitta 600 mm      (bulge toward −Y)
R      3000 mm
centre (30800, +2400, 0)     → 2400 mm behind the wall plane
half-angle  asin(1800/3000) = 36.87°   →  total 73.74°
arc length  3000 × 1.287 rad = 3861 mm
```

Consequence worth knowing before you start: **3600 chord ≠ 3861 arc.** The flat panel is 3600 long;
the same panel wrapped on R = 3000 is 3861 long. You cannot keep both the 3600 overall size and the
750 bay pitch. Decide once:

- **Equal bays along the arc** (750 arc → 4 bays = 3000 arc = ±28.65°, so X span 2873 and sagitta
  367). This is the buildable system: every module is identical.
- **Equal bays in X** (750 X pitch, arcs get longer toward the ends). Looks right in elevation,
  does not fabricate.

The file currently mixes the two — the arc is drawn for 3600/600 but the parts are placed by X. Pick
one and write it down.

---

## 2. Setup — six minutes that save the afternoon

Start a fresh file for a new variant. Do not keep modelling into the 5 355-object document; it
saves and redraws like treacle.

```
_New            → template "Large Objects - Millimeters"
_Options        → Document Properties > Units: mm, Absolute tolerance 0.001
                → Document Properties > Mesh: keep the render mesh moderate
                → Modeling Aids > Object snaps: End, Int, Per, Point, Vertex ONLY
                → Modeling Aids > Grid snap: OFF, Ortho: ON
                → Files: autosave every 20 min
```

Layers — copy the convention that already exists, so scripts and `SelLayer` keep working:

```
gevel_metselwerk   REF_metselwerk   (context, lock this layer once it is right)
VB_rail_vertical   VB_rail_horizontal   VB_adapter
VB_module_planter  VB_module_trellis    VB_hook
VB3_*  for the curved variant
```

Colour by role, not by taste: rails blue, adapters orange, modules brown. When a viewport goes
grey, colour is the only thing still readable.

**Work at the origin.** Every variant currently sits at X = 15 000 / 22 000 / 29 000, so no
coordinate in the file is readable and `SetPt` becomes guesswork. Model at 0,0,0, then park the
finished variant in a round 11 000 step with `_Move`. Document the offset in a `Text` object on the
`REF` layer so the next person knows.

Store three cameras once and reuse them for every judgement call:

```
_NamedView  → Save "elevation", "3q_front", "detail_planter"
```

---

## 3. Keys and habits that actually change your speed

These are Rhino's own defaults. Aliases are yours to create — see §4.

| key | does |
|---|---|
| `Enter` / `Space` | repeat the last command; accept the current prompt |
| `Esc` | cancel, and cancel the command, and clear the selection |
| `Tab` (while dragging) | **direction lock** — the single most underused key in Rhino |
| `Shift` (while dragging) | constrain to ortho |
| `Shift` + click | add to selection |
| `Ctrl` + `Shift` + click | select a **sub-object** (edge / face of a solid) |
| `Alt` + drag a gumball arrow | drag a **copy** instead of moving |
| type a number mid-drag | exact distance / angle, then `Enter` |
| `F2` | command history — read the actual error instead of guessing |
| `F10` / `F11` | control points on / off |
| right-drag | orbit · middle-drag pan · middle-click popup toolbar |
| double-click a viewport title | maximise it |

Gumball (`_Gumball`) is the fastest mover for this facade:

- one arrow drag + a typed value = exact spacing, no `Move` command needed;
- `Alt` + drag = copy (use it for the second planter row instead of `ArrayLinear`);
- `Ctrl` + drag a scale handle = scale that direction only;
- the gumball snaps to `End` / `Mid` / `Int` like any drag — so you can register a module to a rail.

Two habits: press `Esc` before touching anything (a live command silently eats your clicks), and
put `Isolate`, `SelLayer`, `BlockEdit`, `BoundingBox`, `NamedView`, `SetPt` on the middle-mouse popup
toolbar. That is four seconds × fifty times a day.

---

## 4. Aliases to create once

`Options > Keyboard` (Rhino 7 called this page `Options > Aliases`). Type the short form in the
command line instead of the long one — every name below exists in 8.35.

| alias | command | why |
|---|---|---|
| `sl` | `SelLayer` | select a whole layer by typing |
| `sn` | `SelName` | select every `vb_planter_*` |
| `iso` | `Isolate` | everything else out of the way, selection stays |
| `un` | `Unisolate` | back |
| `ze` / `zs` | `ZoomExtents` / `ZoomSelected` | reframe instead of scrolling |
| `dd` | `Distance` | the check you will run 200 times |
| `bb` | `BoundingBox` | prove size *and* position |
| `ec` | `ExtrudeCrv` | main verb of this model |
| `bx` | `Box` | one command, three picks, no CPlane drama |
| `al` / `ap` | `ArrayLinear` / `ArrayPolar` | the two arrays that build everything |
| `prop` | `Properties` | set names and layer in one place |
| `blk` / `be` | `Block` / `BlockEdit` | 4 trellises, not 36 solids |
| `nvs` | `NamedView` `Save` | camera presets |
| `mk2d` | `Make2D` | line drawing for the presentation |

---

## 5. Build variant 1 — the order that works

Ten steps. Do them in this order; each one is verifiable before you go on.

**1 — reference wall (context, 2 minutes).**
```
CPlane > World > Front        (X = world X, Y = world Z, so ExtrudeCrv goes toward world −Y)
Rectangle        0,0 → 3600,2700
ExtrudeCrv       Solid=Yes, distance 100
Move             0,100,0      → wall now occupies Y 0 … +100, its face on your drawing plane
```
That reproduces `ref_metselwerk_00` and establishes the one convention the rest of the model depends
on: **the drawing plane is the visible facade face, everything real goes behind it (+Y), everything
mounted goes in front of it (−Y).** Lock the layer when it is right.

**2 — one vertical rail.** Built as profile + extrude, because `_Box` only extrudes one axis of the
CPlane and here you need a 60 × 2400 face with 40 of depth:
```
Rectangle   270,150 → 330,2550      (60 × 2400 on the wall face, in Front view)
ExtrudeCrv  distance 40             → lands at Y −40 … 0
Move        0,-60,0                 → rail at Y −100 … −60, sitting on the adapter face
```
Name it `vb_rail_v`, layer `VB_rail_vertical` (`_Properties > Name`).

**3 — array it.** `_ArrayLinear`, 5 items, base point `270,150` → second point `1020,150`.
Rails land at X 270 / 1020 / 1770 / 2520 / 3270.

Verify before moving on: `_BoundingBox` on the five rails must read 3000 wide, 2400 tall, 40 deep,
sitting at Y −100 … −60. If it reads anything else, you snapped to a different corner than you think
— fix it now, while there is only one part on top of the mistake.

**4 — three horizontal rails.** One `Rectangle` `300,680 → 3300,720` on the wall face, `ExtrudeCrv`
40, `Move 0,-100,0`, then `_ArrayLinear` 3 × 700 in Z. They sit in front of the vertical rails
(Y −140 against −100), which is why the verticals must be arrayed first: the stacking order is the
model's logic, not a rendering detail.

**5 — adapters.** `Rectangle` `250,660 → 330,740`, `ExtrudeCrv` 60 — that already puts them at
Y −60 … 0, touching the wall, so no move. Then `_ArrayLinear` 5 × 750 in X and 3 × 700 in Z.
Fifteen objects, two commands.

**6 — planter, modelled once.** 640 × 250 × 300:
```
Rectangle   0,380 → 640,680       (640 × 300 in Front view)
ExtrudeCrv  distance 250          → Y −250 … 0
Move        15355,-140,0          → Y −390 … −140, the furthest thing off the wall
```
Hollow it only if the drawing needs it: `_Shell` or `_OffsetSrf` + `_Cap`. For elevations and the
presentation a solid box is enough — resist modelling wall thickness nobody will ever see.

**7 — planter array.** `_ArrayLinear` 4 × 750 in X, then `_ArrayLinear` the result 2 × 700 in Z,
`Copy=Yes`. Eight planters in two commands.

**8 — trellis panel as a block.** Nine members (see §1) are tedious individually and trivial as one
block: draw the four verticals (30 × 40 × 560, 160 pitch), the two horizontals (560 × 40 × 30) and
the four frame members (40 × 40 × 640) once, then
```
_Block  name=trellis_640  base point = lower-left corner
_ArrayLinear  4 × 750 in X
```
Now a design change is `_BlockEdit` and all four follow. This is the single change with the biggest
payoff in this file: four blocks instead of 36 solids.

**9 — hooks.** 40 × 80 × 40 on the horizontal rails, 16 of them. Two arrays. Nothing clever.

**10 — name, layer, camera.** Every object: `_Properties > Name` + layer. Then
`_NamedView Save 3q_front`, `_ZoomExtents`, and one viewport capture you actually look at.

---

## 6. Making it curve — variant 3

The curve lives in **plan** (the bulge is in Y). So draw it in Top view, build in Front.

**1 — the arc, once.**
```
CPlane > World > Top
_Arc  Start,End,Point:  −1800,0  →  1800,0  →  mid 0,−600
```
That is the R = 3000 arc. Verify, do not trust: `_Properties` on the arc should read radius 3000 and
length 3861. If it reads something else your three picks were not what you thought.

**2 — the three long rails: sweep, do not array.**
A 3600-long horizontal rail on this curve must be curved; a straight one misses by 600 mm.
```
_CPlane 3Point   origin = arc start, X = arc tangent, Y = up (Z)
Rectangle        40 × 40 with the arc through its back corner → rail protrudes 40 toward −Y
_CPlane World Top
_Sweep1          profile = that 40 × 40, path = the arc, Roadlike = No
_Copy            in Z: +700, +1400          → rails at Z 680 / 1380 / 2080
```
`Sweep1` keeps the profile orientation while following the path, which is exactly what a rail does.

**3 — vertical ribs: `ArrayPolar` about the arc centre.**
Five ribs, radial. Instead of five separate constructions:
```
gumball → move the flat rib so its lower edge sits on the arc start
_ArrayPolar   centre = 30800,2400,0   (Top view, i.e. the arc's own centre)
              count 5, angle 73.74°, rotate items = Yes
```
Here is the judgement call that saves you an hour: **a straight rib 60 mm wide on R = 3000 deviates
from the true arc by 0.15 mm.** Model it straight and rotate it; nobody will ever measure 0.15 mm
on a plywood rib. Curving it is only worth it if the profile gets much wider. The chord error,
`R − √(R² − (c/2)²)`, for the widths in this design:

| width c | chord error on R 3000 | verdict |
|---|---|---|
| 60 (rib) | 0.15 mm | keep straight |
| 640 (planter) | 17.1 mm | keep straight — a real planter *is* straight |
| 750 (bay) | 23.5 mm | that is your bay tolerance; do not spend it twice |
| 3600 (long rail) | 600 mm | must be curved |

**4 — planters and modules: rotate, do not bend.** Planters are boxes. Put one at the arc, then let
`_ArrayPolar` with `Rotate items = Yes` do the tangent alignment — no manual `_Rotate` needed. Rotate
by hand only when you place a single module. Planters stay **level**: rotation about Z only. A planter
tilted about Y looks wrong from the street and will not hold soil.

**5 — screen slats.** 24 × (40 × 40 × 640) in the top row: build one, `_ArrayPolar` across the arc
with the count you settle on, `_Rotate` `Copy` for the row above. Tangential, not radial — they read
as a screen in elevation, which is the whole point.

**6 — the lesson variant 2 already paid for.** A curve in the ground plane is invisible in the view
you will judge it in. Before you invest in a ribbon or a pod, put the shape in the *elevation* and
look at a captured Front view. If the shape only exists in plan, it does not exist.

---

## 7. When hand-modelling stops being the right tool

Manual arrays are fine for one panel and miserable for a system. Grasshopper is the correct answer
for the parametric part (`files/verbinding-1.gh` already exists):

```
Rectangle → ExtrudeCrv → Move → Rectangular Array  (X count/pitch, Z count/pitch)
                                 → Arc (R slider) → Flow / Polar array
```

One definition with `R = 100000` gives you variant 1 and `R = 3000` gives you variant 3 — which is
exactly the story you tell in the presentation ("same system, different form"). Keep the manual
model as the *reference* you check the definition against; that is also how you catch a definition
that looks convincing but places parts 600 mm inside the wall.

---

## 8. Checking your own work — seven commands, in order

Do these on a new variant before you present it. Each is a number you can defend.

| check | command | pass looks like |
|---|---|---|
| every part is a solid | `_SelClosedPolysrf` then `_Invert` | nothing selected after the invert |
| nothing is duplicated | `_SelDup` | 0 objects |
| geometry is valid | `_SelBadObjects`, then `_Check` | 0 objects |
| size **and** position | `_BoundingBox` on the whole variant layer | matches §1 to the millimetre |
| clearance to the wall | `_Distance` wall face → nearest part, twice, at both ends of the panel | positive everywhere, equal where you intended |
| volume sanity | `_Volume` on one planter | 640 × 250 × 300 = 48 000 000 mm³ |
| it looks like a facade | `_ViewCaptureToFile` (or the MCP capture), then look at the image | you believe it |

Two traps, both learned in this project already (`.rhino-evolving-harness/entries`): a *correct*
dimension in the *wrong* place passes every size check (rh-0017), and a bounding box cannot tell you
whether a curved panel dips into the masonry (rh-0015). Clearance is a per-point measurement, never a
bbox.

---

## 9. What the current file does that costs you

Measured just now, not opinions:

- **5 355 objects, 23 layers.** 725 named bricks plus 4 392 `gevel_metselwerk` solids. That is
  context, and it makes the file 100 MB and every save slow. Put the brick wall in its own file,
  `_Insert` it as a block, or model it as one extruded surface with a hatch for the presentation.
  The coursing belongs in Grasshopper, not in 5 000 hand-placed bricks.
- **Variant 3's wall is a flat slab** (`vb3_wall_00`, Y −600 … +80) while the panel bows from about
  −90 at the panel edges to −700 at mid-span. So near the panel edges the parts sit roughly 500 mm
  *inside* the stand-in wall. The context for a convex facade has to be convex, or hidden — otherwise
  your clearance check is measuring nothing.
- **Variants live at X = 15 000 / 22 000 / 29 000.** Every coordinate is unreadable and every
  script carries an offset. Model at the origin, park variants at the end.
- **Parts are loose solids, not blocks.** Four identical trellis panels are 36 separate objects.
  As blocks, a design change is one `_BlockEdit`.
- **Variant 2 is 9 leftovers** (`VB2_*`) that no longer describe an idea. Either delete it or freeze
  it on a locked layer named `afgekeurd_v2` with a note — but stop carrying it as if it were a
  candidate.

---

## 10. Command cheat sheet (all verified in Rhino 8.35)

**Draw / set the stage**
`_CPlane` (World Top / World Front / 3Point) · `_Rectangle` · `_Box` · `_Line` · `_Polyline` ·
`_Arc` · `_Circle` · `_Divide` · `_PlanarSrf` · `_PictureFrame`

**Make solids**
`_ExtrudeCrv` · `_ExtrudeCrvAlongCrv` · `_Sweep1` · `_Sweep2` · `_Loft` · `_Revolve` ·
`_OffsetSrf` · `_Cap` · `_Join` · `_BooleanUnion` · `_BooleanDifference` · `_BooleanSplit` ·
`_WireCut` · `_PushPull` · `_Shell` · `_SplitFace` · `_MoveFace`

**Arrange**
`_Move` · `_Copy` · `_Rotate` · `_Mirror` · `_Scale1D` · `_SetPt` · `_ArrayLinear` ·
`_ArrayPolar` · `_ArrayCrv` · `_BoxEdit` (numeric tabular move of a selection) ·
`_Orient` (3-point placement) · `_Block` / `_BlockEdit` / `_Insert`

**Bend it**
`_Flow` · `_FlowAlongSrf` · `_Bend` · `_Twist` · `_Stretch` · `_CageEdit`

**Find things**
`_SelLayer` · `_SelName` · `_SelAll` · `_Invert` · `_SelLast` · `_SelPrev` · `_SelClosedPolysrf` ·
`_SelOpenPolysrf` · `_SelDup` · `_SelBadObjects` · `_Isolate` / `_Unisolate` · `_Hide` / `_Show` ·
`_HideSwap` · `_LockSwap` · `_ZoomSelected`

**Judge it**
`_Distance` · `_Length` · `_Area` · `_Volume` · `_BoundingBox` · `_What` · `_Check` ·
`_Properties` · `_Layers` · `_NamedView` · `_ZoomExtents`

**Output**
`_Make2D` · `_Hatch` · `_Dim` · `_TextObject` · `_ViewCaptureToFile` (works as `-_ViewCaptureToFile`
when a dialog blocks it) · `_Turntable`

---

## 11. The five-minute version

1. New file, mm, tolerance 0.001, osnaps `End/Int/Per/Point`, work at the origin.
2. Wall block 3600 × 2700 × 100, Front view, lock the layer.
3. One vertical rail — 60 × 40 × 2400: `_Box` in **Top** view (base 60 × 40, height 2400), or
   `_Rectangle` + `_ExtrudeCrv` in Front. `_ArrayLinear` 5 × 750.
4. One horizontal rail — 3000 × 40 × 40, same way, `_ArrayLinear` 3 × 700.
5. One adapter, two arrays → 15. One planter, two arrays → 8. One trellis, `_Block`, one array → 4.
6. Name and layer everything as you go, not afterwards.
7. Curve: arc R 3000 through ±1800 with 600 sagitta, sweep the long rails, `_ArrayPolar` the rest
   about the arc centre, keep the boxes straight and rotate them.
8. Check with `_SelClosedPolysrf`, `_SelDup`, `_BoundingBox`, `_Distance`, one capture.
9. Save, `_NamedView`, present.
