---
id: rh-0001
date: 2026-12-09
type: success
area: grounding
status: resolved
severity: low
tags: [context, grasshopper, viewport]
tools: [mcp_rhino.get_context]
related: [rh-0002, rh-0010]
---

## Context

First contact with a Rhino instance the agent had never seen, before any modelling. Needed to
know whether the document held existing work, which viewport was active, and whether a
Grasshopper canvas was in play.

## What happened

A single `get_context` call returned everything needed: document object and layer counts, the
active viewport name, display mode and full camera (location, target, up, lens, projection),
and a Grasshopper summary. The document was empty (0 objects, 1 layer) and a GH1 canvas was
open with one component and zero wires.

## Evidence

```json
{"document":{"objectCount":0,"layerCount":1},
 "activeViewport":{"name":"Perspective","displayMode":"Wireframe","lensLength":50},
 "grasshopper":[{"version":"GH1","canvasOpen":true,"componentCount":1,"wireCount":0}]}
```

## Lesson

One call replaced several probing calls, and it is the only available way to learn that a
Grasshopper canvas is open — no other tool reports canvas state. It is read-only and cheap.

## Rule

Call `get_context` first, every session, before deciding anything. Never assume an empty
document, a default viewport, or an absent Grasshopper canvas.
