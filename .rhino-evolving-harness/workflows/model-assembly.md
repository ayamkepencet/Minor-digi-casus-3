# Workflow — building an assembly

The sequence that produced a correct 5700 × 12500 facade with 4380 bricks and 8 openings. Follow it
in order; each step has caught a real failure at least once.

## 1. Ground

- `get_context`. Note object count, layer count, active viewport, and whether a GH canvas is open.
  *(rh-0001)*
- Read `doc.ModelUnitSystem`. Everything downstream assumes millimetres converted through
  `UnitScale`. *(rh-0002)*

## 2. Locate

- If the document is not empty, **find clear space before building**. Compute the existing max X and
  offset past it. Never build at the origin over someone else's geometry.
- Decide and write down the coordinate convention before the first object: which axis is width,
  which is height, which direction the facade faces. Document it in the script's result payload.

## 3. Plan the arithmetic on paper first

- Choose the module so one dimension lands on a whole unit (recipe 03).
- Write the opening list as `(x0, x1, z0, z1)` tuples **once**, and reuse that exact list for
  cutting, clipping and verification. Three copies of the same numbers is how openings drift.
- **Assert the layout sums before creating any geometry.** *(rh-0005)*

## 4. Build in layers, smallest thing that proves the approach first

Order that works:

1. Layers, coloured, created idempotently.
2. The primary solid (the wall) and its openings, one cutter at a time.
3. **Prove the cut by volume immediately** — before adding anything else. *(rh-0016)*
4. Secondary members (frames, glass, stone) that sit inside the openings.
5. The pattern (bricks) last, since it is the expensive part and depends on the opening list.
6. Accents (coping, chimneys, pipes) — these are where invented geometry creeps in. Flag anything
   not directly evidenced as indicative.

**Assert the extent after every stage**, not only at the end. An offset applied wrongly at stage 2
is cheap to fix then and expensive at stage 6. *(rh-0017)*

## 5. Watch for the offset bug

Three ways it appears:

- a helper accepts an offset and never applies it;
- the offset is applied to some objects and not others;
- the offset is applied twice.

Check the extent, not the code. The code looks correct every time.

## 6. Verify before reporting

Run `workflows/verify.md`. Do not skip to the summary.

## 7. Report

State, in this order:

- what was built, with dimensions and object counts;
- what was **measured** and the pass/fail per invariant;
- what is **assumed**, **indicative** or **unverified**;
- what the user must check themselves (anything visual);
- any deliberate trade-off (shared volume, dropped slivers, invented accents).

Never merge the measured and the assumed into one confident paragraph.
