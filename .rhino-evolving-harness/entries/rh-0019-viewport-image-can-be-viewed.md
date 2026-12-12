---
id: rh-0019
date: 2026-12-09
type: success
area: images
status: resolved
severity: high
tags: [viewport, images, capture, sandbox, visual-verification]
tools: [mcp_rhino.get_viewport_image, file_system.write_file, file_system.bash, file_system.read_file]
related: [rh-0007, rh-0008, rh-0018]
---

## Context

rh-0007 concluded that viewport images cannot be seen and rh-0008 that writing one to disk is
refused. Both were recorded as blockers, which made every geometry check measurement-only. A later
session was reported to have viewed captures, so the conclusion was retested.

## What happened

The pixels are reachable. The missing step was *where* the base64 is handled: it must be passed to
`write_file` from inside `run_typescript`, so the bytes travel from the MCP response to the file
without ever being emitted as model output.

```ts
const r = await tools.mcp_rhino.get_viewport_image({});
const img = (r.content ?? []).find(b => b.type === "image");
await tools.file_system.write_file({ path: "...\\shot.b64", content: img.data });
await tools.file_system.bash({ command: "base64 -d shot.b64 > shot.jpg" });
// then read_file("...\\shot.jpg") returns the image itself
```

`read_file` on a `.jpg` renders it. The render was then judged directly.

Two response-shape traps: the content array is at `r.content`, **not** `r.payload.content` (the
latter silently yields `undefined` and an empty capture), and `json.dumps` on a result holding a
`Guid` raises `TypeError`.

## Evidence

A 480 x 270 JPEG, 21 596 base64 characters, written and decoded to 16 195 bytes, rendered and read.
`file` confirmed `JPEG image data ... 480x270`. The same crop returned an identical md5 when only
the `up` vector changed, which is how the no-op was caught.

Neither destination was refused: a path inside the repo **and** a temp path both wrote. So the
198-line refusal in rh-0008 was not about the destination, and was not reproduced. The one clear
difference is that the base64 was never part of the model's output this time.

Also observed: `scene.visibleObjectCount` reported **84**, exactly the number of objects on the
built layers. rh-0010 records it reporting 2 on a 726-object scene — that may have been fixed in
8.35 and is worth re-verifying before trusting either number.

## Lesson

"The tool returns base64, so the model is blind" conflated transport with perception. The bytes
were always available; what was missing was a route from a tool result to a file without the model
reciting the payload.

This is the harness's own failure mode: a blocker recorded once, then inherited as a rule,
suppressing a capability that existed the whole time. Two sessions accepted it without retesting.

## Rule

Before declaring a capability impossible, find out which link is actually broken and test that
link. Re-test every `status: blocker` entry whose conclusion is "the model cannot".

When capturing, route the bytes through the sandbox as above. Then look at the render and say what
you see — "looks correct" is allowed now, but only with what you looked at and what you observed.
