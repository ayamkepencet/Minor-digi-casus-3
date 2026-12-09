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

## Setting colours and materials

Layer colour drives the shaded viewport by default, which is enough for a readable model.
`set_layer_material` exists but was never exercised — treat it as untested.

## Cost notes

- 726 Breps in one `run_python` call: fast, no batching needed.
- 4380 Breps batched in four calls of ~1100: also fine; batching was precautionary, roughly
  1 call per 52 brick courses.
- A 4900-object model makes the document heavy to work in. Ask the user before going that far.
