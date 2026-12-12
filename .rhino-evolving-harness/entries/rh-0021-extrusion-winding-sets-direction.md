---
id: rh-0021
date: 2026-12-09
type: failure
area: geometry
status: resolved
severity: high
tags: [extrusion, winding, direction, silent-failure, z-placement]
tools: [mcp_rhino.run_python]
related: [rh-0020, rh-0018]
---

## Context

Building 41 parts as capped extrusions of closed plan polygons, each intended to rise from a given
`z0`: rails at 150, carriers at 700 / 1400 / 2100, screens at 1440, the wall at 0.

## What happened

Every call returned a valid capped Brep, and the per-part code was identical. Sometime later the
assembly extent check reported `zmin = -2250`: the vertical rails had extruded **downwards** from
their start plane instead of upwards, ending at -2250 instead of 150..2550.

The direction follows the polygon's **winding**. Polygons produced by the arc sampler came out in a
different rotation sense from the four-corner rectangles, so the same call grew in opposite
directions for different parts. No error is raised either way.

## Evidence

```json
{"intent": {"rails": [150, 2550], "carriers": [680, 2120], "wall": [0, 2700]},
 "measured_zmin": -2250.0}
```

After normalising every solid to start at its `z0` and asserting the result, the same build
reported `[0, 2700]` for 41/41 closed solids.

## Lesson

"The extrusion succeeded" says nothing about which side of the profile it grew on. Winding is an
invisible property of the point order, and reversing two vertices in a sampler silently turns a
wall into a hole in the ground.

This is the third variant of the same failure in one session (rh-0018 scale, rh-0020 transform,
this): Rhino returns success for an operation whose geometry is wrong.

## Rule

Always normalise: after building an extrusion, measure its bounding box, and if it sits below
`z0`, translate it up by the height **before** adding it. Then assert `abs(bbox.Min.Z - z0) < 1 mm`
inside the builder, so the wrong side is caught per part rather than at the end.

Never assume the sign; also never assume it is consistent across parts in one build.
