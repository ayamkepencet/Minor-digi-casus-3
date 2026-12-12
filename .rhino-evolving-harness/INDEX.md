# Rhino / GH index

The only file to read before touching Rhino or Grasshopper. Then load just what a route names —
everything else stays on disk. Budget: under 4 KB of rules in context, enforced by
`node .rhino-evolving-harness/validate.mjs`; detail on demand.

`playbook.md` is the long-form version of the same rules; `entries/` holds the evidence. Neither
needs loading unless you are changing the rules themselves.

## The ten invariants

1. **`get_context` first, always.** It is the only way to learn whether a Grasshopper canvas is
   open. Never assume an empty document or a default viewport. *(rh-0001)*
2. **Scale from millimetres.** `RhinoMath.UnitScale(UnitSystem.Millimeters, doc.ModelUnitSystem)`
   and multiply every coordinate. `3000` is only 3 m on a mm template. *(rh-0002)*
3. **Name and layer every object at creation.** Two lines that make every later query possible.
   *(rh-0003)*
4. **Assert the maths before building; measure the result after.** A wrong parameter produces
   plausible geometry silently. *(rh-0005, rh-0006)*
5. **Prove placement, not just size.** Confirm geometry sits where you intended, especially after
   applying an offset. Correct dimensions in the wrong place still read as success. *(rh-0017)*
6. **After any delete, iteration and `Count` lie.** Iteration can omit objects that exist; `Count`
   retains deleted ones. Confirm with `Find(guid)` before concluding anything is missing.
   *(rh-0013)*
7. **`Transform(id, xform, deleteOriginal=True)` moves; `False` copies.** Assert the object count
   after any bulk transform. *(rh-0014)*
8. **Match the overlap test to the geometry.** AABB is exact for box-only sets and invalid for
   solids with voids; use `Brep.CreateBooleanIntersection` for those. *(rh-0015)*
9. **Never guess a .NET signature twice.** A Python list will not bind to an `IEnumerable<T>`
   parameter — call it per element. *(rh-0009, rh-0016)*
10. **You *can* see viewport images — route the bytes through the sandbox.** `get_viewport_image`
    returns base64, but `run_typescript` can hand that string straight to `write_file`; `bash`
    decodes it and `read_file` renders it. Never claim blindness: check. *(rh-0019, supersedes
    rh-0007 and rh-0008)*

## Route: pick the task, load one or two files

| task | load |
|---|---|
| any new geometry | `recipes/01-geometry.md` |
| openings, cuts, unions, volume checks | `recipes/02-booleans.md` |
| brick, tiling, coursing, repeated units | `recipes/03-coursing.md` |
| camera, framing, screenshots | `recipes/04-viewport.md` |
| colours, materials, Rendered looks white | `recipes/01-geometry.md` |
| Grasshopper canvas — **untested** | `recipes/05-grasshopper.md` |
| end-to-end build sequence | `workflows/model-assembly.md` |
| before you say "done" | `workflows/verify.md` |
| counts wrong, geometry unexplained, duplicates | `workflows/recover-document.md` |

## Escalate instead of looping

- **Two failures of one approach** → stop. Read `entries/rh-0009` for the escalation order, then
  ask the user.
- **Counts disagree with what you can see** → `workflows/recover-document.md`. Never re-add
  objects that might already exist; that is how duplicates appear.
- **A screenshot is required** → `recipes/04-viewport.md`. It works; do not ask for approval first.
- **Design quality needs a verdict** → show the user the capture. You can see a 480 x 270 shaded
  image, which catches layout errors and cannot judge material or constructability.
  *(rh-0019)*
- **An independent audit** → do it here. The `rhino-verifier` subagent cannot reach Rhino, so it
  would report measurement it never took. *(rh-0023)*

## Before trusting a recipe

Recipes carry the date they were verified. If Rhino has been upgraded since, re-verify the snippet
with the smallest script that exercises it, and update the recipe rather than working around it.
