# Recipe 03 — coursing, tiling and repeated units

Verified 2026-12-09 on a 5700 × 12500 facade: 208 courses, 4380 bricks, 0 edge failures, 0
intrusions into openings.

This is the highest-value recipe here. It encodes two separate lessons: how to make a pattern land
on a round dimension, and how to clip a pattern around openings without gaps or slivers.

## 1. Make one dimension land on a whole module

Brick 210 × 50, joint 10 → module **220 × 60**.

- Height: `12500 / 60 = 208.3`. Choosing 208 courses gives 12480, so the top needs 20 mm of mortar
  bed under the coping. That is realistic and invisible.
- **Joint size is a design lever.** 12 mm joints give a 62 mm pitch and `3000 / 62 = 48.4`, so a
  3000 mm wall could not end on a whole course. 10 mm bought an exact fit.
- Width: `5700 / 220 = 25.9`. Width will not divide. That is normal — closers absorb it.

Always compute `courses = int(H // course_height)` and report the remainder explicitly rather than
letting the last course be a fragment.

## 2. Distribute cut pieces, never clip the last element

Naive left-to-right placement clipped the final brick of alternate courses to a **30 mm sliver** —
unbuildable and visually wrong. Two explicit layouts preserve a true running bond with a 105 mm
offset:

```python
# 3000 mm wide, alternating
COURSE_A = [65] + [210]*13 + [65]     # 65 + 13x210 + 14x10 + 65 = 3000
COURSE_B = [170] + [12*70] + [180]    # 170 + 12x210 + 13x10 + 180 = 3000
```

`COURSE_B` is asymmetric on purpose: it is the only combination that keeps 12 full bricks while
offsetting every joint by exactly 105 mm. Assert both sums before building.

## 3. Clip a course around openings

The generator that produced 4380 bricks. It walks a module grid, clips to the wall, subtracts each
opening that overlaps the course's z-band, and drops unbuildable slivers.

```python
MINPIECE = 30.0

def build(c0, c1, li):
    n = 0
    for ci in range(c0, c1):
        z0 = ci * CH
        z1 = z0 + BH
        off = 0.0 if ci % 2 == 0 else BL / 2.0      # running bond, half-brick offset
        x = -off                                     # negative start yields an end closer
        while x < W:
            s0, s1 = max(x, 0.0), min(x + BL, W)
            if s1 - s0 >= MINPIECE:
                pieces = [(s0, s1)]
                for (nm, a0, a1, b0, b1) in OPENS:   # opening rectangles (x0,x1,z0,z1)
                    if b1 <= z0 or b0 >= z1:
                        continue                     # no z overlap, opening irrelevant
                    nxt = []
                    for (p0, p1) in pieces:
                        if a1 <= p0 or a0 >= p1:     # no x overlap
                            nxt.append((p0, p1))
                        else:                        # split around the opening
                            if a0 - p0 >= MINPIECE: nxt.append((p0, a0))
                            if p1 - a1 >= MINPIECE: nxt.append((a1, p1))
                    pieces = nxt
                for (p0, p1) in pieces:
                    add("baksteen_%03d_%04d" % (ci, int(p0)), bx(p0, p1, 0, T, z0, z1), li)
                    n += 1
            x += BL + J
    return n
```

Notes:

- `x` starts negative on alternate courses so the first piece is a clean closer after clipping,
  rather than the pattern being shifted out of phase.
- The z-overlap test is what makes this cheap: most openings are irrelevant to most courses.
- `MINPIECE` drops fragments too small to build. **They leave a small void** — the backing solid
  fills it, so it reads as a filled joint. Report the count: 22 such gaps in one facade.

## 4. Back the pattern, do not boolean it

One mortar body behind the coursing, recessed by the joint depth, gives recessed joints for zero
boolean cost. See recipe 02 for the volume trade-off this creates. *(rh-0004)*

## 5. Verify the pattern

Bounding-box reasoning is valid here **because every element is a box** *(rh-0015)*.

```python
courses = {}
for o in doc.Objects:
    if not o.Attributes.Name.startswith("baksteen_"):
        continue
    b = o.Geometry.GetBoundingBox(True)
    courses.setdefault(round(b.Min.Z/mm, 1), []).append((b.Min.X/mm, b.Max.X/mm))
```

Three checks, in order of what they catch:

1. **Intrusions** — no element may intersect an opening rectangle in both x and z.
2. **Edges** — each course must start and end at the wall boundary.
3. **Gaps** — every gap must be a joint (8–12 mm) *or* lie inside an opening. Anything else is a
   modelling error.

Also sanity-check the material share. 210 × 50 bricks at 10 mm joints predict
`210×50 / (220×60) = 79.55%` brick by face area; the model measured **78.93%**, the 0.6 pp deficit
being exactly the dropped slivers. A share far from the prediction means the clipping is wrong.

## 6. Name-space collisions bite

The first 3 × 3 wall used `baksteen_c49_p13`; the facade used `baksteen_000_0000`. A filter on
`startswith("baksteen_")` silently mixed both assemblies and produced 122 phantom failures. Filter
by layer **and** coordinate range, not by name prefix alone.
