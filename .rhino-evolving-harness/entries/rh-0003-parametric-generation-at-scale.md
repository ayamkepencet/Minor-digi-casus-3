---
id: rh-0003
date: 2026-12-09
type: success
area: generation
status: resolved
severity: medium
tags: [brep, layers, naming, python]
tools: [mcp_rhino.run_python, mcp_rhino.list_objects]
related: [rh-0004, rh-0012]
---

## Context

Needed 725 individual brick solids plus a mortar body, on separate layers, in an empty document.

## What happened

One `run_python` call created all 726 objects. Boxes came from
`Brep.CreateFromBox(BoundingBox(Point3d, Point3d))` and were added with
`doc.Objects.AddBrep(brep, attributes)`. Each object received a `Name` (`baksteen_c49_p13`) and
a `LayerIndex`. Layers were resolved idempotently with `doc.Layers.FindByFullPath(name, -1)`
and created with `doc.Layers.Add(Layer())`. Layer colours were set via
`System.Drawing.Color.FromArgb`.

Total runtime was not a constraint at this object count; no timeout, no batching needed.

## Evidence

```json
{"layer_counts":{"gevel_baksteen":725,"gevel_mortel":1},"doc_object_count":726}
```

`list_objects` sample: `{"name":"baksteen_c49_p13","layer":"gevel_baksteen","type":"Brep"}`

## Lesson

The per-object name and layer cost two lines and pay back in every subsequent query: filtering
by layer, verifying per-course tiling, selecting a subassembly. Without them the bricks would be
726 anonymous Breps and every later check would be impossible.

## Rule

Use one script per generation pass, not one tool call per object. Always set `Name` and
`LayerIndex` on `ObjectAttributes`, and resolve layers with `FindByFullPath` so re-runs do not
duplicate them.
