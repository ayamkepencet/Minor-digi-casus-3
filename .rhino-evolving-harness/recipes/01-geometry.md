# Recipe 01 — geometry, units, layers, placement

Verified 2026-12-09 against a live Rhino document, millimetres.

## The preamble every script starts with

```python
import Rhino
from Rhino.Geometry import Point3d, BoundingBox, Brep
from Rhino.DocObjects import ObjectAttributes, Layer
from System.Drawing import Color

doc = __rhino_doc__
mm  = Rhino.RhinoMath.UnitScale(Rhino.UnitSystem.Millimeters, doc.ModelUnitSystem)

def L(v):            # millimetres -> document units
    return v * mm

def bx(x0, x1, y0, y1, z0, z1):
    b = Brep.CreateFromBox(BoundingBox(Point3d(L(x0), L(y0), L(z0)),
                                       Point3d(L(x1), L(y1), L(z1))))
    if b is None:
        raise RuntimeError("box failed")
    return b
```

`__rhino_doc__` is injected by the server. Do not use `scriptcontext.doc`.

## Layers: idempotent, coloured, created before use

```python
def ensure(name, col):
    i = doc.Layers.FindByFullPath(name, -1)     # -1 = not found
    if i >= 0:
        return i
    lay = Layer()
    lay.Name  = name
    lay.Color = Color.FromArgb(150, 72, 54)     # also the shaded-view colour
    return doc.Layers.Add(lay)
```

`FindByFullPath` makes re-runs safe. Without it a retry creates `gevel_kozijn 02`.

## Adding an object: always name and layer it

```python
def add(name, brep, layer_index):
    a = ObjectAttributes()
    a.LayerIndex = layer_index
    a.Name       = name
    return doc.Objects.AddBrep(brep, a)
```

Verified: 726 objects added this way in one call, no timeout. Per-object names are what make later
filtering and per-course verification possible at all.

## Placement discipline — the bug that bit twice

**A helper that accepts an offset and forgets to apply it produces a correct model in the wrong
place.** It happened twice in one session because the parameter was passed but never used inside
the function. *(rh-0017)*

Three defences, use at least two:

1. **Apply the offset inside the one function that creates geometry**, never at the call site.
2. **Assert the extent immediately after building.** After creating a 5700 × 12500 facade expected
   at x 6000:

   ```python
   bb = None
   for o in doc.Objects:
       if o.Attributes.LayerIndex == li:
           g = o.Geometry.GetBoundingBox(True)
           bb = g if bb is None else Rhino.Geometry.BoundingBox.Union(bb, g)
   assert abs(bb.Min.X / mm - 6000.0) < 1.0, bb.Min.X / mm
   ```

3. **Never place a new assembly at the origin when the document is not empty.** Find clear space
   first:

   ```python
   ox = 0.0
   if len(doc.Objects) > 0:
       mx = max(o.Geometry.GetBoundingBox(True).Max.X for o in doc.Objects
                if o.Geometry.GetBoundingBox(True).IsValid)
       ox = mx / mm + 3000.0
   ```

## Do not scale to change a dimension

**Rebuild the box from its parameters; never reach for `Transform.Scale`.** *(rh-0018)*

`Transform.Scale(plane, 1.0, 0.5, 1.0)` with a plane at `y = -140` did not squeeze Y. It halved X
about the world origin, translated Y, left Z alone, and returned a `Guid`, so nothing errored. The
object was 7.7 m outside the assembly by the time anything was measured.

`Transform.Translation` behaved correctly and is the one transform factory worth trusting here —
still measure afterwards, all six bounds.

If an object is already the wrong size, the cheap repair is to rebuild it from the parameters and
delete the bad one. That only works because the creating helper is idempotent and applies the
offset internally.

## Curved 2.5D parts — two facts and one trap

**`Extrusion` follows the curve's plane normal.** Probed: a 200 x 80 profile drawn in the XZ plane
extruded by 50 grows in **Y**, not world Z (bbox spanned Y by exactly 50). That lets the curve live
in the *elevation*, where it reads head-on, instead of in plan where a front view cannot see it.
`Extrusion.Create(closedCurve, height, True).ToBrep(True)` gives a capped solid; volume verified
against analytic area x height.

**Transform a Brep before adding it; transform a document object through the document.**
`brep.Transform(xf)` on a standalone Brep works. `obj.Geometry.Transform(xf)` on an object already
in the document does *not* persist — it reads back moved through the same reference, then reverts
on the next iteration. Use `doc.Objects.Transform(guid, xf, True)` and re-read via `Find(guid)`.
*(rh-0020)*

**Assert over the sampled polygon, not the formula's endpoints.** A fin whose lean peaked
mid-height at 3614 mm overshot the 3600 mm bay while its tip sat at 3596 mm — the assertion checked
the tip and passed. Evaluate the same sample loop the builder uses.

**Normalise every extrusion to its `z0`.** The growth direction follows the polygon *winding*, so
two samplers in one build can grow opposite ways — and both return a valid capped Brep. Measure,
translate up if it fell below `z0`, then assert `abs(bbox.Min.Z - z0) < 1`. A build reported
`zmin = -2250` because the rails grew downward while the rectangles grew up. *(rh-0021)*

**Place rotated parts by computing their plan polygon, not by rotating a box.** For anything set
square to a curve, build the four corners from the point and its tangent:
`p ± hw*t` at the inner and outer radius. No `Transform.Rotation` signature to probe, no
persistence trap, and the part stays an extrusion of a closed plan — which is also the form a
1-axis CNC cuts.

## Setting colours and materials — two separate channels

Layer colour drives the **Shaded** viewport; a **render material** drives **Rendered**. Setting only
the layer colour gives a coloured Shaded model that renders uniformly white, because a layer with no
material inherits the document default. *(rh-0022)*

`set_layer_material` is the working route, **executed on 22 layers on 2026-12-09**: hex diffuse, optional
`transparency`, `gloss`, and `applyToLayerColor` to write the same colour back as the display colour so
both modes agree. Every call returns `Updated layer "<name>" (material index N)`, 22 sequential calls,
no failures, no timeout.

Take each hex from the layer's own colour rather than retyping it:

```python
for i in range(doc.Layers.Count):
    lay = doc.Layers[i]
    if lay.RenderMaterial is not None:          # already done, skip on re-runs
        continue
    c = lay.Color
    print(lay.FullPath, "#%02X%02X%02X" % (c.R, c.G, c.B))   # -> set_layer_material(...)
```

Finish values that read correctly on a facade (gloss 0 = chalk, 1 = mirror):

| family | transparency | gloss |
|---|---|---|
| masonry, mortar, natural stone | 0 | 0.08 |
| glazing | 0.55 | 0.9 |
| frames, sills | 0 | 0.45 |
| coated metal: rails, downpipe, hooks, brackets | 0 | 0.55 |
| timber, planters, trellis, screens | 0 | 0.15 |

Diagnose before building: `layer.RenderMaterial is None` means nothing is lost, there is simply no
material yet. Do **not** use `doc.RenderMaterials.Count` as a success test — it stays 0, layer
materials live on the layer. Verify the result with a Rendered capture, not by reading parameters
back (rh-0024). The alpha of a layer colour is *not* read by the renderer, so glass needs the
`transparency` argument explicitly.

## Cost notes

- 726 Breps in one `run_python` call: fast, no batching needed.
- 4380 Breps batched in four calls of ~1100: also fine; batching was precautionary, roughly
  1 call per 52 brick courses.
- A 4900-object model makes the document heavy to work in. Ask the user before going that far.
