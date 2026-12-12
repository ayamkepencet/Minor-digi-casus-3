# Playbook: working method for Rhino and Grasshopper MCP

Distilled rules, ordered by how early they should run. Each cites the entry that produced it.
This is the file to load first; `entries/` holds the evidence.

## 1. Ground before acting

- **Start every session with `get_context`.** One call yields document object/layer counts, the
  active viewport's camera and display mode, and — the only way to learn it — whether a
  Grasshopper canvas is open and how full it is. *(rh-0001)*
- Never assume an empty document or a default viewport. The camera you find is the camera the
  user is looking at. *(rh-0001)*

## 2. Units

- **Never hardcode model-unit numbers.** Compute
  `mm = RhinoMath.UnitScale(UnitSystem.Millimeters, doc.ModelUnitSystem)` and multiply every
  coordinate. On a metres template, `3000` is a 3 km wall. *(rh-0002)*
- Print the resolved unit system in the script's result payload so the assumption is visible
  rather than implied. *(rh-0002)*

## 3. Generating geometry

- **One script, many objects.** `run_python` handled 725 Breps without timeout. Loop inside a
  single call rather than issuing hundreds of tool calls. *(rh-0003)*
- Use `__rhino_doc__` as the document handle. Do not trust `scriptcontext.doc`. *(rh-0003)*
- **Always set `Name` and `LayerIndex` on `ObjectAttributes`.** Two lines that make every later
  query, filter and selection possible. Create layers with
  `doc.Layers.FindByFullPath(name, -1)` then `doc.Layers.Add(Layer())`. *(rh-0003)*
- **For patterned surfaces, back the pattern with one inset solid.** One recessed body gave
  correct recessed joints where 725 booleans would have been slow and fragile. Reserve booleans
  for a handful of features. *(rh-0004)*
- Pick the joint or grid size that makes at least one dimension land on a whole module.
  10 mm joints gave 50 courses of exactly 60 mm on a 3000 mm wall. *(rh-0011)*
- When a pattern cannot land evenly, distribute the cut pieces across courses instead of
  clipping the last element to a sliver. Naive clipping produced a 30 mm sliver. *(rh-0011)*

## 4. Verifying

- **Assert the arithmetic before creating geometry.** A wrong parameter produces plausible
  geometry silently; an assert turns it into a hard stop with the measured number in the
  message. *(rh-0005)*
- **Measure the result back out of the document** when the build finishes: total extent,
  per-object dimensions, pattern tiling and pitch, and a pairwise overlap test. *(rh-0006)*
- Overlaps and double-counted solids look fine in a shaded viewport but corrupt area, volume
  and export. Only a geometry query catches them. *(rh-0006)*
- Do not treat `visibleObjectCount` as evidence. It reported 2 on a 726-object scene, then 726
  on the same unchanged scene moments later. Compare `scene.boundingBox` and use
  `list_objects` for ground truth. *(rh-0010)*
- **Match the overlap test to the geometry.** AABB overlap is exact for box-only sets and invalid
  for solids with voids — it reported 54 clashes on a wall whose openings were empty, against 0
  real ones. For non-convex solids use `Brep.CreateBooleanIntersection` and test for non-zero
  intersection volume. *(rh-0015)*
- **Verify a boolean by volume, not by look.** Compute the expected volume analytically from the
  parameters and compare to `VolumeMassProperties.Compute(...)`; require agreement to a tolerance.
  One number catches wrong cuts, missed cuts and duplicated material. *(rh-0016)*

## 5. Reading results and errors

- `run_python` returns what the script `print()`s. **End every script with one
  `print(json.dumps(result))`.** *(rh-0012)*
- Failures arrive as `{"error":"Failed","message":"<type>(...)+ full traceback"}`. The traceback
  names the server-side temp file holding your script. Read it line by line before editing
  code. *(rh-0012)*

## 6. APIs: do not guess signatures

- **Never guess a .NET constructor or method signature twice.** A wrong `ViewCaptureSettings`
  overload raised `TypeError: ... cannot be converted to RhinoPageView`, and the usual
  `GetConstructors()` reflection route raised `AttributeError` under pythonnet. *(rh-0009)*
- Preferred order: use a Rhino **command** string instead of the API → reflect via
  `System.Type.GetType("Namespace.Type, Assembly")` → ask the user. *(rh-0009)*
- **A Python list will not bind to an `IEnumerable<T>` parameter.** Overload resolution falls
  through to the single-element overload and the error names the signature it chose, not the one
  you wanted. Call it once per element instead. *(rh-0016)*
- **`Transform(id, xform, deleteOriginal=False)` copies; `True` moves.** The failure is silent —
  objects appear where intended and only the object count reveals the duplication. Assert the
  count after any bulk transform. *(rh-0014)*

## 7. Images: visible, but only through the sandbox

- **Viewport captures are visible.** `get_viewport_image` returns an `image` block at `r.content`;
  pass its base64 straight to `write_file` from inside `run_typescript`, decode with `base64 -d`,
  and `read_file` renders it. *(rh-0019)*
- The step that matters is that the bytes never pass through model output. Written that way, the
  capture lands at a repo path and at a temp path alike. *(rh-0019)*
- Look at the render and say what you saw, as a statement separate from what you measured.
  Measurement still decides dimensions, placement and collisions; a 480 x 270 shaded JPEG catches
  layout errors, and cannot judge material, buildability or design intent. Those stay with the
  user. *(rh-0006, rh-0019)*

## Camera recipes

- Elevation: `set_camera` with `projection: "parallel"` and `boxMin`/`boxMax` around the
  object's bounds frames it exactly. *(observed, rh-0006 session)*
- Three-dimensional view: `projection: "perspective"` with `cameraLocation`, `target`,
  `lensLength: 50`. At 50 mm lens and ~6.7 m distance, the vertical field covers ~3.2 m —
  enough for a 3 m wall. *(observed)*

## 8. Document state after mutations

- **Iteration and `Count` are not a trustworthy inventory once you have deleted anything.**
  Iteration missed objects that existed (`Find(guid)` returned them); `Count` retained deleted
  ones; `Redraw()` and Rhino commands disagreed with each other. *(rh-0013)*
- **Never conclude something is missing from an empty-looking layer.** Confirm with
  `doc.Objects.Find(guid)`. Re-adding on iteration evidence is how four duplicate solids appeared
  in a session and how a false regression got reported. *(rh-0013)*
- Prefer not to delete mid-session: build the replacement first, or offset it in space and delete
  afterwards. *(rh-0013)*
- If counts disagree, stop mutating and ask the user to save and reopen before drawing
  conclusions. *(rh-0013)*
