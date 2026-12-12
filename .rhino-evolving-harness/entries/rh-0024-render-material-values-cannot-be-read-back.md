---
id: rh-0024
date: 2026-12-09
type: failure
area: api
status: open
severity: low
tags: [api, material, readback, variant, verification]
tools: [mcp_rhino.run_python, mcp_rhino.get_viewport_image]
related: [rh-0022, rh-0009]
---

## Context

After writing render materials with `set_layer_material` (rh-0022), the obvious next step is to read
the diffuse colour back and assert it equals the layer colour. That assertion is not cheaply
available.

## What happened

Four routes probed, three dead ends:

1. `layer.RenderMaterial.ToMaterial(RenderMaterial.StandardChildSlots.Diffuse)` — wrong overload.
   The error names the only one:
   *"RenderMaterial+StandardChildSlots value cannot be converted to
   RenderTexture+TextureGeneration in method Material ToMaterial(TextureGeneration)"*.
2. `renderMaterial.Fields` — a `FieldDictionary` with no `Keys` member, so it does not iterate like a
   Python dict: *"'FieldDictionary' object has no attribute 'Keys'"*.
3. `GetParameter("diffuse-color")` and `GetParameter("gloss-finish")` both return `None`. The real
   keys are the values behind `RenderMaterial.BasicMaterialParameterNames` (`diffuse`,
   `transparency`, `shine`).
4. `GetParameter("diffuse")` returns a `Rhino.Render.Variant` object, not a `Color`. `str()` gives
   only the type name, `.GetType()` confirms `Rhino.Render.Variant`, so the value needs a conversion
   step that was not found before stopping.

## Evidence

```
mode Rendered, layer gevel_glas color Color [A=255, R=168, G=196, B=206]
Diffuse   key "diffuse"       value Rhino.Render.Variant
Transparency key "transparency" value Rhino.Render.Variant
doc.RenderMaterials.Count == 0   even after all 22 layers carry a material
```

`doc.RenderMaterials.Count` staying at 0 is consistent: layer materials live on the layer, not in the
document material list. Do not use it as a success test.

## Lesson

The write is verifiable through the capture, the numbers are not — yet. `set_layer_material` returned
`Updated layer "<name>" (material index N)` for all 22 layers and the Rendered JPEG shows the expected
colours, so the write works; only the numeric readback is unsolved.

## Rule

Verify render-material writes **visually** (`get_viewport_image` with `displayMode: 'Rendered'` then
the rh-0019 base64 route), not by reading parameters back. Before spending calls on a readback probe,
remember that `Variant` needs conversion and `Fields` is not a dict. Pending: find the `Variant` to
`Color` call, then this becomes a one-liner assertion.
