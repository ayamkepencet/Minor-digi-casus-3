---
id: rh-0022
date: 2026-12-09
type: lesson
area: metadata
status: resolved
severity: medium
tags: [colour, material, display-mode, rendered, layers]
tools: [mcp_rhino.run_python, mcp_rhino.set_layer_material]
related: [rh-0003]
---

## Context

The facade read correctly coloured in Shaded view. Switching the viewport to Rendered turned every
object a uniform white-grey, which looks like the layer colours were lost or overwritten.

## What happened

Nothing was lost. The colours are still on the layers. Shaded takes its object colour from the layer
(`ObjectAttributes.ColorSource == ColorFromLayer`), whereas Rendered shades the object's **render
material**, and a layer whose `RenderMaterial` is `None` inherits the document default material.

Probed the live document: all 23 layers report `RenderMaterial: None`, every object reports
`MaterialSource: MaterialFromLayer` with `MaterialIndex: -1`, and `doc.RenderMaterials.Count == 0`.
The document therefore contains no render material at all, so Rendered can only show the built-in
neutral default. Colours never existed on the render side, so there was nothing to lose.

## Evidence

```
objects 5453, layers 23, units Millimeters
layer "gevel_baksteen": color Color [A=255, R=110, G=37, B=20], mat None, obj 725
layer "gevel_glas":     color Color [A=255, R=168, G=196, B=206], mat None, obj 14
sample object vb2_fin_2: color_source ColorFromLayer, material_source MaterialFromLayer, material_index -1
render_material_count 0
```

## Lesson

Shaded colour and Rendered colour are two independent channels: layer colour drives the first, a
render material drives the second. Every script so far set only the layer colour, so the model was
never going to look right in Rendered.

## Rule

If a model must be read in Rendered (presentation, screenshots, walkthrough), assign a render
material per layer at build time — `mcp_rhino.set_layer_material` takes the hex diffuse colour,
transparency and gloss, and `applyToLayerColor` keeps the two channels in sync. Do not diagnose this
as a colour bug; check `layer.RenderMaterial` first.

**Executed 2026-12-09 on all 22 populated layers** (hex taken from each layer's own colour; glass
0.55 transparent / gloss 0.9, coated metal gloss 0.55, frames 0.45, masonry and stone 0.08, timber
and modules 0.15). Every call returned `Updated layer "<name>" (material index N)` and the Rendered
capture shows the facade in brick red, pale frames, blue-grey glazing and grey stone — matched to the
Shaded colours. 22 calls, no failures, no timeout. Reading the values back is another matter:
see rh-0024.
