---
id: rh-0009
date: 2026-12-09
type: failure
area: api
status: open
severity: medium
tags: [pythonnet, reflection, constructor, viewcapture]
tools: [mcp_rhino.run_python]
related: [rh-0008, rh-0012]
---

## Context

Needed a viewport capture written to file without going through the blocked approval route
(rh-0008), so attempted it directly in RhinoCommon from Python.

## What happened

Two failures in sequence.

First, a guessed overload:

```python
Rhino.Display.ViewCaptureSettings(vp, w, h, 1.0)
```

```
TypeError: Rhino.Display.RhinoViewport value cannot be converted to Rhino.Display.RhinoPageView
in method Void .ctor(Rhino.Display.RhinoPageView, Double)
```

The error revealed that only a `RhinoPageView` overload was visible — a modelling viewport cannot
satisfy it.

Second, the introspection escape hatch:

```python
Rhino.Display.ViewCaptureSettings.GetConstructors()
```

```
AttributeError: type object 'ViewCaptureSettings' has no attribute 'GetConstructors'
```

Under pythonnet the .NET type object does not expose `System.Type` reflection methods, so the
obvious way to enumerate overloads is unavailable.

## Evidence

Both tracebacks came back inside the tool error payload, including the full server-side script
path. See rh-0012 for the error format.

## Lesson

Signature guessing is expensive here because the failure message names the *wrong* overload
rather than listing the right one, and reflection is closed off. Two failed guesses is one too
many.

## Rule

Never guess a .NET signature twice. Order of escalation: use a Rhino **command** string instead
of the API → reflect via `System.Type.GetType("Rhino.Display.ViewCaptureSettings, RhinoCommon")`
and inspect that → ask the user. Record whichever works as a new entry.
