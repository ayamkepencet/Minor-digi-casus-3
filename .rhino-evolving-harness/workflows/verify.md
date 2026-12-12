# Workflow — verification before you say "done"

A model is not verified because the script ran. Work down this list and report the numbers, not the
impression.

## 1. Extent — is it where you meant, at the size you meant?

```python
bb = None
for o in doc.Objects:
    if doc.Layers[o.Attributes.LayerIndex].Name == target_layer:
        b = o.Geometry.GetBoundingBox(True)
        if b.IsValid:
            bb = b if bb is None else Rhino.Geometry.BoundingBox.Union(bb, b)
```

Compare **all six** numbers against the intent. A facade correct in x and z but at the wrong x
origin passes every dimension check and is still wrong. *(rh-0017)*

## 2. Volume — for anything booleaned

Compute the expected volume analytically from the parameters and compare. Relative tolerance
`1e-6` was achieved; accept nothing looser than `1e-3`. *(rh-0016)*

## 3. Pattern integrity — for coursing or tiling

- No element intrudes into an opening.
- Every course starts and ends at the boundary.
- Every gap is a joint (8–12 mm) or lies inside an opening.
- Material share matches theory. 210 × 50 at 10 mm → 79.55% predicted, 78.93% measured.

Recipe 03 has the code.

## 4. Collisions — with the right predicate

AABB only if every object is a box. Otherwise boolean-intersection volume, which ignores contact
and catches real shared material. *(rh-0015)*

Score zero real intersections before reporting. If non-zero, find which pair and why — do not
report a count and move on.

## 5. Counts — cross-check them, they disagree

- Iteration, `Count` and `Find(guid)` can all tell different stories after a delete. *(rh-0013)*
- If three different numbers appear, **stop verifying and read
  `workflows/recover-document.md`.** Continuing to draw conclusions from a broken table is how a
  false regression gets reported.

## 6. Names and layers

- Every object named? Duplicate names are fine but ambiguous ones will bite later.
- Distinct assemblies on distinct layers, and **filters specific enough to separate them.** A
  `startswith("baksteen_")` filter silently merged a new facade with an older wall and produced 122
  phantom failures.

## 7. Appearance — look, then hand over the verdict

Capture the viewport and look at the render before reporting (`recipes/04-viewport.md`). Report
what you saw and what you measured as two separate statements, never merged into one confident
"looks correct". A 480 x 270 shaded JPEG catches layout errors; material, buildability and design
intent stay with the user. *(rh-0019)*

## What to report

For each invariant: **what was measured**, **the number**, **pass or fail**. Then a separate list
of assumptions, indicatives and trade-offs. The two lists must not be merged.

If a check was not run, say which and why. "Not verified" is a valid result; implied verification
is not.
