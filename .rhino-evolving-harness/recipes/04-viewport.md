# Recipe 04 — camera, framing and the capture wall

Verified 2026-12-09, except where marked.

## Set a camera by framing the bounds

You supply the box; the tool computes where to stand. This is more reliable than guessing a
distance and lens.

```python
tools.mcp_rhino.set_camera({
  "projection": "parallel",                       # elevation
  "boxMin": {"x": 6000, "y": -85, "z": 0},
  "boxMax": {"x": 11700, "y": 1300, "z": 13400},
})
```

Observed geometry that works:

| goal | settings |
|---|---|
| elevation | `projection: "parallel"` + `boxMin`/`boxMax` |
| three-quarter view | `projection: "perspective"`, `cameraLocation`, `target`, `lensLength: 50` |
| framing a tall facade | at 50 mm lens, ~6.7 m distance covers ~3.2 m vertically |

`target` should sit at the object's mid-height, not its base, or the model fills the lower half of
the frame.

## Capturing the viewport — and actually seeing it

`get_viewport_image` returns an MCP content array: a `text` block with JSON metadata and an `image`
block holding base64 JPEG. The pixels reach you only if you write them to a file and read it back.

**Pass the base64 to `write_file` from inside `run_typescript`**, so the bytes travel from the
response to disk without ever being emitted as model output: *(rh-0019)*

```ts
const r = await tools.mcp_rhino.get_viewport_image({});        // content is at r.content,
const img = (r.content ?? []).find(b => b.type === "image");    // NOT r.payload.content
await tools.file_system.write_file({ path: "...\\cap.b64", content: img.data });
await tools.file_system.bash({ command: "base64 -d cap.b64 > cap.jpg" });
// then read_file("...\\cap.jpg") returns the image itself
```

Then look at it and say what you see *(rh-0019)*. Writes land at a repo path and at a temp path
alike; nothing about the destination causes a refusal.

### What you can still read from a capture

The `text` block is genuinely useful for confirming framing:

```json
{"viewport": {"name": "Front", "displayMode": "Shaded", "projection": "parallel"},
 "camera": {"location": [8850, -352, 6700], "target": [8850, 607, 6700]},
 "scene": {"boundingBox": {"min": [6000, -85, 0], "max": [11700, 1300, 13400]},
           "visibleObjectCount": 4767, "totalObjectCount": 5217}}
```

Use `scene.boundingBox` to confirm the frame contains what you think. **Ignore the object counts** —
`visibleObjectCount` reported 2 on a 726-object scene and `totalObjectCount` went stale after
deletes. *(rh-0010, rh-0013)*

Note the reported `boundingBox` is normalised and may not match absolute document coordinates. Trust
`camera.location` against your own model extents instead.

## Standing rule

"Looks correct" is now allowed — but say what you looked at and what you observed, and keep it
separate from what you measured. A 480 x 270 shaded JPEG from one angle does not establish that the
model is right, and it says nothing about constructability. The user still judges design intent.

## Framing limits, measured

- `set_camera` with `boxMin`/`boxMax` frames reliably but lands on an **oblique three-quarter
  view**; the box dominates any `location`/`target` passed alongside it.
- Changing only `up` produced a byte-identical JPEG (same md5) — it did nothing.
- `viewport.ZoomBoundingBox(bb)` works, returns `True`, and **preserves the view direction**, so it
  cannot turn an oblique view into an elevation.
- A true elevation needs `viewport.SetCameraDirection`, which exists in `dir(viewport)` and is
  untested. `SetCameraLocation` rejects a bare `Point3d` — probe before calling *(rh-0009)*.

Enumerate the API before calling anything unfamiliar:
`[n for n in dir(vp) if 'amera' in n or 'oom' in n]`.
