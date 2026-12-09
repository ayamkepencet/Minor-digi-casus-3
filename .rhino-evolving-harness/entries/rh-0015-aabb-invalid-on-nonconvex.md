---
id: rh-0015
date: 2026-12-09
type: failure
area: verification
status: resolved
severity: high
tags: [bounding-box, overlap, boolean, verification, false-positive]
tools: [mcp_rhino.run_python]
related: [rh-0006, rh-0016]
---

## Context

Applying the rh-0006 rule — a pairwise overlap test — to a facade whose masonry leaf is a single
solid with eight window openings cut out of it.

## What happened

The bounding-box test reported **54 overlapping pairs**, every one involving `gevel_blad`, the
booleaned leaf. The reads looked damning: window frames, glass and the door panel all apparently
colliding with the wall.

They were all false. A solid with voids still has a bounding box spanning the voids, so the leaf's
AABB covers the entire 5700 × 100 × 12500 envelope including the eight holes. Every frame and pane
sitting correctly inside an opening falls inside that box.

Re-testing with actual solid intersection:

```python
r = Rhino.Geometry.Brep.CreateBooleanIntersection(leaf, member, tol)
clash = r is not None and sum(volume(b) for b in r) > threshold
```

returned **0** real intersections across 64 members, confirming the model was correct all along.

Key property: boolean intersection returns nothing at a shared face, so merely touching solids do
not trigger a false positive. Only genuine shared volume does.

## Evidence

```json
{"objects_checked":65,"overlapping_pairs":54,
 "clash_sample":[["deur_paneel","gevel_blad"],["deur_b","gevel_blad"]]}
```

then, after switching to intersection volume:

```json
{"leaf_vs_members_tested":64,"real_intersections":0}
```

## Lesson

Axis-aligned bounding-box overlap is exact for box-only sets and invalid for anything non-convex.
Its false-positive rate rises with the amount of void space inside the solid — precisely the case
for walls with openings, shells and booleaned parts.

The rh-0006 rule was under-specified: it said "overlap test" without distinguishing the two
methods. Both are still useful, for different inputs.

## Rule

Use AABB overlap only when every object is a box. For solids with voids, use
`Brep.CreateBooleanIntersection` and test for non-zero intersection volume.

Never report a clash count from AABB on a booleaned model, and never "fix" geometry on the
strength of one.
