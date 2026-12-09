---
id: rh-0002
date: 2026-12-09
type: success
area: units
status: resolved
severity: medium
tags: [units, millimetres, scale]
tools: [mcp_rhino.run_python]
related: [rh-0003]
---

## Context

The task named a real-world size (3 × 3 m). Rhino documents carry a unit system, so the number
written into the script is not necessarily millimetres.

## What happened

The script derived a scale factor from the document's own unit system and pushed every
coordinate through it, then reported the resolved unit system alongside the result.

```python
mm = Rhino.RhinoMath.UnitScale(Rhino.UnitSystem.Millimeters, doc.ModelUnitSystem)
```

The document reported `Millimeters`, so the factor was 1.0 and no scaling occurred.

## Evidence

```json
{"units":"Millimeters","mm_per_unit_scale":1,"extent_mm":{"x":3000,"y":100,"z":3000}}
```

## Lesson

A metres template would have interpreted `3000` as 3000 m — a 3 km wall — and nothing in the
viewport would have flagged it as wrong other than scale. Reading the unit system costs one line
and removes the failure mode entirely.

## Rule

Never hardcode model-unit numbers. Convert from millimetres through `RhinoMath.UnitScale` and
echo the resolved unit name in the script's result payload so the assumption is visible rather
than implied.
