# Recipe 02 — booleans, volume proof, overlap testing

Verified 2026-12-09. Covers cutting openings, proving the result, and testing whether two solids
genuinely collide.

## Cutting openings: one cutter at a time

A Python list will **not** bind to the `IEnumerable<Brep>` parameter. Overload resolution silently
falls through to the single-cutter signature and the error names the signature it chose, not the
one you wanted. *(rh-0016)*

```python
tol = doc.ModelAbsoluteTolerance
cur = bx(0, W, 0, T, 0, H)                       # the wall
for (name, x0, x1, z0, z1) in openings:
    cutter = bx(x0, x1, -50, T + 50, z0, z1)     # overshoot in the through-direction only
    r = Brep.CreateBooleanDifference(cur, cutter, tol)
    if not r or len(r) != 1:
        raise RuntimeError("boolean failed at %s: %s bodies" % (name, 0 if not r else len(r)))
    cur = r[0]
```

Rules that matter:

- **Overshoot cutters in one direction only** (through the wall). Coincident cutter faces with the
  solid's outer faces are the fragile case.
- **Assert `len(result) == 1` after every cut.** A split result means something geometrically
  unexpected happened, and it is far cheaper to catch at the offending cutter than later.
- Eight sequential cuts on one leaf worked reliably; a single-cutter loop is also easier to debug
  than one multi-cutter call.

## Prove the cut by volume, not by looking

This single number catches wrong cuts, missed cuts and duplicated material. *(rh-0016)*

```python
area     = sum((x1 - x0) * (z1 - z0) for (_, x0, x1, z0, z1) in openings)
expected = (W * T * H - T * area) * (mm ** 3)
got      = Rhino.Geometry.VolumeMassProperties.Compute(result_brep).Volume
ok       = abs(got - expected) < 1e-6 * expected
```

Observed: a 5700 × 100 × 12500 leaf with eight openings produced **5.5265 m³** against
**5.5265 m³** computed independently — exact to four decimals.

`VolumeMassProperties.Compute` was the reliable accessor. `Brep.GetVolume()` existed as a
fallback but was never needed.

## Testing whether two solids overlap

### AABB — only valid when every object is a box

```python
def aabb_overlap(a, b):
    return (a.Min.X < b.Max.X and b.Min.X < a.Max.X and
            a.Min.Y < b.Max.Y and b.Min.Y < a.Max.Y and
            a.Min.Z < b.Max.Z and b.Min.Z < a.Max.Z)
```

**Do not use this on a booleaned solid.** Its bounding box spans its own voids, so window frames
sitting correctly inside openings all read as clashes. This produced 54 false positives against a
correct model. *(rh-0015)*

### Intersection volume — correct for anything

```python
def real_overlap(brep_a, brep_b, tol, mm):
    r = Rhino.Geometry.Brep.CreateBooleanIntersection(brep_a, brep_b, tol)
    if not r:
        return 0.0
    return sum(Rhino.Geometry.VolumeMassProperties.Compute(x).Volume for x in r)

clash = real_overlap(leaf, member, tol, mm) > 1.0 * (mm ** 3)
```

Boolean intersection returns **nothing when solids merely touch**, which makes it the right
predicate: shared faces give zero volume, shared material does not. Observed: 0 real
intersections across 64 frame, glass and stone members, where AABB claimed 54.

## Designing out deliberate overlap

A backing solid behind a pattern (see recipe 03) shares volume with the pattern by design. That is
acceptable for a model whose per-object geometry is what matters, but it makes volume sums across
the assembly meaningless. State the trade-off rather than letting it be discovered:

> The mortar backing spans the full wall and the bricks span the full thickness, so they share
> volume by design. Per-brick geometry and joint positions are reliable; assembly volume is not.

If true volume matters, the alternative is subtracting every pattern element from the backing —
prohibitive at 4000+ elements.

## Cheap adjacency check

Frames deliberately touch the wall at a face. Since boolean intersection ignores contact, the same
`real_overlap` function confirms zero-volume adjacency without special-casing anything.
