---
id: rh-0018
date: 2026-12-09
type: failure
area: api
status: resolved
severity: high
tags: [transform, scale, plane, placement, silent-failure]
tools: [mcp_rhino.run_python]
related: [rh-0009, rh-0014, rh-0017]
---

## Context

Separating a trellis lattice into two planes so that crossing slats stop sharing volume at the
joints. The change was a depth reduction on a handful of objects — nothing that looked risky.

## What happened

`Transform.Scale(plane, 1.0, 0.5, 1.0)` was called with the plane at `y = -140` and world X/Y
axes, intending a Y-only squeeze. The result was not a Y-only squeeze: the object was displaced
about 7.7 m along X, its width halved, and its Y band shifted. It did not scale in the axis the
plane was built from.

The call returned a `Guid`, so nothing errored. Only the follow-up measurement showed the object
had left the assembly.

## Evidence

One slat, measured immediately before and after the transform:

```json
{"before": {"x": [15500.0, 15530.0], "y": [-180.0, -140.0], "z": [1480.0, 2040.0]}}
{"after":  {"x": [7750.3, 7765.4],   "y": [-124.6, -84.5],   "z": [1480.0, 2040.0]}}
```

X is exactly halved about the world origin (15500 → 7750, 15530 → 7765); Z is untouched; Y is
translated rather than squeezed. That is not any interpretation of the requested transform.

## Lesson

A `Transform` factory accepts factors that do not mean what their names suggest, and it reports
success regardless. This is the same class as rh-0009: the failing call is invisible in the code
and the geometry it produces can look plausible in isolation.

The repair was cheap only because the object could be rebuilt from its parameters — delete it and
re-run the creating helper. Without that, the shape would have been unrecoverable.

## Rule

Never use `Transform.Scale` to adjust a dimension. Rebuild the box from its parameters instead,
which is idempotent if the helper applies the offset internally (rh-0017).

If a transform is genuinely required, use `Transform.Translation` — measured, and it behaved.
Then measure the bounding box and compare all six numbers against the intent before continuing.
A returned `Guid` is not evidence that the transform did the right thing.
