---
id: rh-0012
date: 2026-12-09
type: lesson
area: api
status: resolved
severity: medium
tags: [run_python, errors, traceback, output]
tools: [mcp_rhino.run_python]
related: [rh-0009, rh-0003]
---

## Context

Establishing how to get structured results out of `run_python` and how failures are reported.

## What happened

Successful runs return whatever the script prints. Ending a script with
`print(json.dumps(result, indent=1))` reliably delivered a structured payload that could be read
directly.

Failures come back as a tool error with a two-part payload: a short `error` field and a
`message` field containing the exception type, arguments and a **full Python traceback**.

The traceback revealed that the server writes each submitted script to a temp file before
executing it, e.g.

```
File "file:///C:/Users/rtith/AppData/Local/Temp/rhino_mcp_8dd5e8bd59dd464ab2e2587b4bf7b0cc.py"
```

## Evidence

```json
{"error":"Failed","message":"{\n \"error\": \"TypeError('Rhino.Display.RhinoViewport ...')\",\n \"trace\": \"Traceback (most recent call last): ... line 37, in <module>\"}"}
```

The traceback pointed at line 37 of the submitted script, mapping directly back to the source
line that needed fixing.

## Lesson

The traceback is the primary debugging signal and it is complete enough to locate the fault
without rerunning anything. The `__rhino_doc__` handle is injected and works; `scriptcontext`
should not be trusted.

Knowing the script is persisted server-side matters for one more reason: Rhino itself runs on the
user's machine with real filesystem access, which is why disc-side workarounds were attempted in
rh-0008.

## Rule

End every `run_python` with a single `print(json.dumps(...))`. On failure, read the traceback
frame by frame and map it to the script's line numbers before changing any code.
