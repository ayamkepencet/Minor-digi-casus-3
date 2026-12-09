---
id: rh-0014
date: 2026-12-09
type: failure
area: api
status: resolved
severity: medium
tags: [transform, move, copy, deleteOriginal]
tools: [mcp_rhino.run_python]
related: [rh-0013, rh-0009]
---

## Context

Needed to shift 65 objects 6000 mm along X to clear an existing assembly, without disturbing the
geometry itself.

## What happened

Called the transform per object:

```python
doc.Objects.Transform(o.Id, Transform.Translation(DX, 0, 0), False)
```

The objects moved as intended, but the document object count went from 791 to 856 — exactly +65.
The `False` argument is `deleteOriginal`, so passing `False` **keeps the original and adds a
transformed copy**. The facade existed twice: originals at x 0–5700 and copies at 6000–11700.

A second pass was then needed to delete the 65 originals, which is what triggered the object-table
inconsistency in rh-0013.

## Evidence

Object count before transform: 791. After transforming 65 objects with `deleteOriginal=False`:
856. Delta exactly 65, matching the transformed set.

## Lesson

`deleteOriginal=False` is copy semantics, not move semantics. The parameter name is easy to read
as "don't delete anything problematic" rather than "duplicate". The failure is silent — the
objects appear where intended, and only the count reveals the duplication.

## Rule

Use `deleteOriginal=True` to move in place. After any bulk transform, assert the object count is
unchanged: a move must not change it, a copy must increase it by exactly the number transformed.
