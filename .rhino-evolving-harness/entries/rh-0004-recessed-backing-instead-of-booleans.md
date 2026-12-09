---
id: rh-0004
date: 2026-12-09
type: pattern
area: geometry
status: resolved
severity: medium
tags: [booleans, joints, performance, masonry]
tools: [mcp_rhino.run_python]
related: [rh-0003, rh-0006]
---

## Context

A masonry wall needs recessed mortar joints between 725 bricks. The obvious implementation is a
solid wall minus the bricks, or 725 boolean differences against one mortar mass.

## What happened

Instead of any boolean, one mortar body was created spanning the full wall but recessed 10 mm
behind the brick face (y from 10 to 100, bricks from 0 to 100). The visible gaps between bricks
then reveal a recessed plane, which reads as a mortar joint.

## Evidence

Mortar bounding box `[0, 10, 0, 3000, 100, 3000]` — flush in x and z, inset 10 mm in y.
Resulting joint area 1.8375 m² of a 9 m² elevation (20.42%).

## Lesson

One object produced the same visual result as ~725 boolean operations, with no risk of failed
or partial booleans and no compute cost. The trade-off is that joints are not separate
selectable geometry, which was not needed here.

## Rule

For a patterned surface, back the pattern with a single inset solid and let the gaps expose it.
Reserve booleans for a handful of features where the cut result must itself be modelled.
