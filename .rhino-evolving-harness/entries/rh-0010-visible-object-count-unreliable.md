---
id: rh-0010
date: 2026-12-09
type: lesson
area: metadata
status: resolved
severity: low
tags: [metadata, viewport, counts, unreliable]
tools: [mcp_rhino.get_viewport_image]
related: [rh-0001, rh-0007]
---

## Context

Using the readable metadata block of a viewport capture to confirm that the wall was actually
in frame.

## What happened

The first capture reported `visibleObjectCount: 2` against `totalObjectCount: 726` on a document
that had just been fully generated with the camera framed on it. A second capture of the same
unchanged document, seconds later, reported `726 / 726`.

## Evidence

```json
{"scene":{"boundingBox":{"min":[0,0,0],"max":[3000,100,3000]},
          "visibleObjectCount":2,"totalObjectCount":726}}
```

then

```json
{"scene":{"boundingBox":{"min":[0,0,0],"max":[3000,100,3000]},
          "visibleObjectCount":726,"totalObjectCount":726}}
```

The `boundingBox` was identical and correct in both.

## Lesson

`visibleObjectCount` is advisory and was demonstrably wrong at least once. It is not evidence
that geometry is off-screen, and its low reading must not trigger debugging of a model that is
actually fine.

`scene.boundingBox` was the reliable signal that the frame contained the wall.

## Rule

Do not conclude anything from `visibleObjectCount`. Use `scene.boundingBox` to confirm framing
and `list_objects` for ground truth on object counts.
