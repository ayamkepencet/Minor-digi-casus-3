---
id: rh-0017
date: 2026-12-09
type: failure
area: verification
status: resolved
severity: high
tags: [placement, offset, coordinates, silent-failure, helpers]
tools: [mcp_rhino.run_python]
related: [rh-0005, rh-0006, rh-0014]
---

## Context

Building a facade next to an existing 3 × 3 wall, so the new assembly had to be placed at
x = 6000 rather than at the origin.

## What happened

A helper was written to take the offset:

```python
def add(ox, name, brep, li):
    a = ObjectAttributes(); a.LayerIndex = li; a.Name = name
    return doc.Objects.AddBrep(brep, a)          # ox accepted, never used
```

The caller passed `ox` at every call site. The parameter was silently ignored, so the whole
assembly was built at the origin — directly on top of the existing wall.

It happened **twice**, in two separate scripts, from the same cause. Both times every dimension
was correct: the model was exactly 5700 × 100 × 12500, the volume proof passed, the openings were
right. Only the position was wrong.

The second occurrence was caught only because a separate check reported `leaf_min_x_mm: 0` against
a gap-to-neighbouring-wall of `-3000`.

## Evidence

A verification run that checked size and volume passed completely, while:

```json
{"leaf_x_mm":[0,5700],"gap_to_old_wall_mm":-3000}
```

The gap was negative — the new assembly overlapped the old one — and nothing in the dimension or
volume checks could see it.

## Lesson

Dimension and volume checks do not test **position**. A correct solid in the wrong place passes
every check a modeller naturally writes.

The deeper cause is that a helper signature accepted a parameter the body ignored, which no amount
of reading the call sites reveals. The bug is invisible in the code that calls it and invisible in
the geometry it produces.

## Rule

Apply offsets inside the single function that creates geometry, never at the call sites.

Then **assert the extent** — all six bounds, against the intended coordinates — immediately after
each build stage, not just at the end. Compare the resulting minimum corner with where you meant
the assembly to start:

```python
assert abs(bb.Min.X / mm - intended_x0) < 1.0, bb.Min.X / mm
```

When placing a new assembly in a non-empty document, also assert a positive clearance from the
existing geometry. A negative gap means overlap, which is the symptom this bug produces.
