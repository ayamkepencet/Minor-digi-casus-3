---
id: rh-0006
date: 2026-12-09
type: success
area: verification
status: resolved
severity: high
tags: [verification, overlap, bounding-box, measurement]
tools: [mcp_rhino.run_python]
related: [rh-0005, rh-0007, rh-0010]
---

## Context

The model had to be confirmed correct, but the agent cannot see the viewport (rh-0007). Visual
confirmation was unavailable, so correctness had to be established from the geometry itself.

## What happened

A second script read the finished document back out and checked invariants independently of the
code that created it: overall extent, per-object dimensions, per-course tiling, course pitch,
and a pairwise overlap test across all 725 bricks.

## Evidence

```json
{"tiling_errors":[],"course_dz_ok":true,"overlapping_pairs":0,
 "extent_mm":{"x":3000,"y":100,"z":3000},
 "depth_set":[100],"height_set":[50],"front_plane_set":[0],
 "brick_widths_mm":{"65.0":50,"170.0":25,"180.0":25,"210.0":625}}
```

Every course spanned exactly 0–3000 with 10 mm joints, course pitch was 60 mm throughout, and no
two bricks intersected.

## Lesson

Reading geometry back out catches what a viewport cannot show: overlapping or double-counted
solids look normal when shaded but corrupt area, volume and export. The width histogram also
confirmed the intended two-course alternating bond purely from output.

## Rule

Close every modelling task with a verification script that measures the result back out of the
document and states pass/fail per invariant. Do not substitute a screenshot for measurement.
