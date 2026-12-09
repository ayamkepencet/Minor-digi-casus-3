---
id: rh-0016
date: 2026-12-09
type: failure
area: api
status: resolved
severity: medium
tags: [boolean, overload, pythonnet, IEnumerable, volume]
tools: [mcp_rhino.run_python]
related: [rh-0009, rh-0015]
---

## Context

Cutting eight window openings out of a masonry leaf in one operation, passing all cutters at once.

## What happened

```python
Brep.CreateBooleanDifference(leaf, cutters_list, tol)
```

```
TypeError: 'list' value cannot be converted to Rhino.Geometry.Brep in method
Rhino.Geometry.Brep[] CreateBooleanDifference(Rhino.Geometry.Brep, Rhino.Geometry.Brep, Double)
```

pythonnet resolved the call to the single-cutter overload rather than the
`IEnumerable<Brep>` one, and a Python `list` will not bind as a `Brep`. Note the error names the
overload it *chose*, not the one that would have worked.

Workaround: subtract sequentially through the overload the error confirmed exists.

```python
cur = leaf
for cutter in cutters:
    r = Brep.CreateBooleanDifference(cur, cutter, tol)
    if not r or len(r) != 1:
        raise RuntimeError("boolean failed after %s" % name)
    cur = r[0]
```

Eight sequential booleans succeeded, returning exactly one body each time.

## Evidence

The successful run produced a leaf volume of **5.5265 m³** against an independently computed
expectation of **5.5265 m³** from `W × T × H − T × Σ(opening areas)`. Exact agreement to 4 dp.

## Lesson

Collection-typed parameters are a recurring friction point in pythonnet. The single-element
overload is a perfectly good escape hatch and is arguably better here anyway: each step asserts a
single resulting body, so a partially failed boolean is caught at the offending cutter instead of
being buried in a multi-cutter result.

A volume invariant computed independently of the modelling code is the right check for a boolean
result — it catches wrong cuts, missing cuts and duplicated material in one number.

## Rule

Pass cutters one at a time when a list will not bind. Assert `len(result) == 1` after each.

After a boolean, compare `VolumeMassProperties.Compute(...)` to an analytically computed expected
volume; require agreement to a relative tolerance rather than eyeballing the viewport.
