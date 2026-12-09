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

## The viewport image never reaches you

`get_viewport_image` returns an MCP content array:

```json
[{"type": "text",  "text": "{\"metadata\": {...}}"},
 {"type": "image", "data": "/9j/4AAQSkZJRg...", "mimeType": "image/jpeg"}]
```

**The `image` block arrives as base64 text.** It can be parsed and measured but not seen. Returning
the response unstringified from `run_typescript` does not render it either — it becomes a
119 000-character JSON file. *(rh-0007)*

Do **not** try to route around it by writing the image to disk. Three such attempts were refused by
the approval guard as potential screen capture: a base64 `write_file` to a temp path, and
`-_ViewCaptureToFile`. Retrying is pointless; the refusal is semantic. *(rh-0008)*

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

Never write "verified visually", "looks correct" or "renders as expected" about Rhino geometry. You
have no basis for it. State what was measured, and ask the user to judge appearance.

## If a screenshot becomes unavoidable

Ask for explicit one-time approval, naming the exact command. Candidate routes to test, in order —
none confirmed:

1. Capture inside Rhino to a path **inside the repo** rather than a temp directory (untested; the
   guard may distinguish them).
2. `-_ViewCaptureToFile` with the exact command pre-approved by the user.
3. Any future MCP tool that returns an image the model can actually consume.

`Rhino.Display.ViewCaptureSettings` was attempted from Python and failed: only a `RhinoPageView`
overload was visible, and `GetConstructors()` is not exposed under pythonnet. *(rh-0009)*
