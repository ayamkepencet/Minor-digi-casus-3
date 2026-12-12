---
id: rh-0020
date: 2026-12-09
type: failure
area: api
status: resolved
severity: high
tags: [transform, persistence, geometry, silent-failure]
tools: [mcp_rhino.run_python]
related: [rh-0014, rh-0018, rh-0013]
---

## Context

A reference wall had been extruded on the wrong side of the face plane (see the extrusion note in
`recipes/01-geometry.md`). Moving it 100 mm in Y looked like a one-line fix on the object already
in the document.

## What happened

`obj.Geometry.Transform(Transform.Translation(...))` reported success and, read back through the
same `RhinoObject` reference, the geometry was indeed moved. Re-iterating `doc.Objects` a moment
later returned the object at its **original** position, and the assembly extent check failed.

The mutation edited a working copy. Nothing was committed to the document.

## Evidence

Same script, same wall, three readings:

```json
{"wall_y_before":      [-100.0, 0.0]}
{"wall_y_after_reread":[   0.0, 100.0]}   // via the mutated reference: looks applied
{"extent_max_y":       0.0}               // fresh iteration: never moved
```

## Lesson

Transforming a standalone `Brep` before `AddBrep` works and persists — that is how every part in
this session was placed. Transforming `RhinoObject.Geometry` *after* it is in the document does
not. The two look identical in code and both return without error.

It is the same shape of trap as rh-0014 and rh-0018: an API that reports success for an operation
the document ignores.

## Rule

To move an object that already exists, use `doc.Objects.Transform(guid, xf, deleteOriginal=True)`
and then verify with a **fresh** `Find(guid)` plus a measured bounding box — never by reading back
the reference you just mutated.

Keep the "transform the Brep, then add it" pattern for placement; it is simpler and it works.
