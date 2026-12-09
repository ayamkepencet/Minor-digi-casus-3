---
id: rh-0011
date: 2026-12-09
type: pattern
area: geometry
status: resolved
severity: medium
tags: [masonry, coursing, bond, arithmetic, module]
tools: [mcp_rhino.run_python]
related: [rh-0005, rh-0006]
---

## Context

A 3000 × 3000 mm masonry wall from waalformaat brick 210 × 50 × 100 mm. Both a clean overall
size and a correct bond were required.

## What happened

Module per brick is 220 × 60 mm including 10 mm joints.

**Height** divides exactly: 3000 / 60 = 50 courses, so the top course lands flush with no
remainder piece. This is what drove the 10 mm joint choice; 12 mm joints give a 62 mm pitch and
3000 / 62 = 48.4 courses, so the wall could not end on a whole course.

**Width** does not divide: 3000 / 220 = 13.64. Naive left-to-right placement clipped the final
brick of the odd courses to a 30 mm sliver. The fix was to define closers explicitly per course
and alternate two layouts, preserving a true halfsteensverband with a 105 mm offset:

- course A: `65 + 13×210 + 65`, 15 pieces
- course B: `170 + 12×210 + 180`, 14 pieces

## Evidence

```json
{"brick_widths_mm":{"65.0":50,"170.0":25,"180.0":25,"210.0":625},
 "bond_offset_first_two_courses":[0,105],"course_dz_ok":true}
```

625 full bricks plus 50 closers of 65, 25 of 170 and 25 of 180 — exactly the two layouts, 25
courses each. Joint positions between adjacent courses differed by 105 mm, i.e. half a brick.

## Lesson

When a pattern cannot land evenly on a dimension, distributing the cut section across both ends
per course yields buildable, symmetric coursing. Clipping the last element produces slivers that
are unbuildable and visually wrong.

The choice of joint size is a design lever: it can make one direction land on a whole module.

## Rule

Compute each course from the module, then verify every course sums to the target width and that
adjacent courses' joint positions differ by exactly half a brick. Never let the last piece be
whatever remains.
