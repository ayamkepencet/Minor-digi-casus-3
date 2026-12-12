---
id: rh-0007
date: 2026-12-09
type: failure
area: images
status: resolved
severity: blocker
tags: [viewport, images, base64, blindness]
tools: [mcp_rhino.get_viewport_image]
related: [rh-0008, rh-0006, rh-0010]
---

> **Wrong conclusion — see rh-0019 (2026-12-09).** The delivery as base64 is confirmed, but the
> step from base64 to a visible image was never tested. It works: write the payload to a file from
> inside the sandbox, decode it, and `read_file` renders it. "The model cannot see images" is false.

## Context

The wall needed an appearance check. `get_viewport_image` exists for exactly this and returned a
valid JPEG, so it appeared to work.

## What happened

The tool returns an MCP content array with two blocks: a `text` block holding JSON metadata, and
an `image` block holding a base64-encoded JPEG. Inside this harness the base64 arrives in the
agent's context **as text**. It can be parsed and its length inspected, but it cannot be decoded
or viewed. Returning the response object unstringified from `run_typescript` did not render it
either — the payload was serialised to a 119 147-character JSON file.

Net effect: the image is generated and transferred, but the model remains blind to it.

## Evidence

```json
[{"type":"text","text":"{\"metadata\":{\"viewport\":{\"name\":\"Front\",\"displayMode\":\"Shaded\",
 \"width\":480,\"height\":480},\"scene\":{\"visibleObjectCount\":726,\"totalObjectCount\":726}}}"},
 {"type":"image","data":"/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDA...","mimeType":"image/jpeg"}]
```

Only the `text` block is readable. The tool's own JSON was saved to a session file of
119 147 characters, of which the viewable part was metadata.

## Lesson

`get_viewport_image` is usable for its *metadata* (viewport name, display mode, projection,
camera, framed scene bounds, object counts) and useless for its pixels. This is a harness
limitation, not a Rhino limitation — the JPEG certainly exists.

Consequence to be explicit about: the 3 × 3 m wall was verified numerically only. It has never
been seen by the agent.

## Rule

Never claim visual verification of Rhino geometry. Request `get_viewport_image` for metadata and
frame confirmation, verify geometry by measurement (rh-0006), and ask the user to inspect
appearance on their own screen.
