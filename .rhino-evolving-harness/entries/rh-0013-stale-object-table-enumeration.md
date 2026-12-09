---
id: rh-0013
date: 2026-12-09
type: failure
area: api
status: open
severity: high
tags: [object-table, enumeration, stale, counts, delete]
tools: [mcp_rhino.run_python, mcp_rhino.run_command]
related: [rh-0003, rh-0010, rh-0014]
---

## Context

Deleting a superseded assembly and then re-adding parts to the live document, relying on
`doc.Objects` enumeration to confirm what is present.

## What happened

After deleting 65 objects, iteration over `doc.Objects` and the table's own size disagree, and
keep disagreeing:

- `for o in doc.Objects` → **790** objects
- `len(doc.Objects)` and `doc.Objects.Count` → **860**
- `doc.Objects.Find(guid)` on a freshly added object returns it, with the correct name and layer,
  even though iteration never yields it

The gap is exactly 65 objects that had been deleted plus the objects added afterwards. Calling
`doc.Views.Redraw()` did not reconcile it. A Rhino command (`-_SelName "mortel*"`) reported
*"No objects added to selection"* while `Find(guid)` simultaneously returned a matching object,
so the inconsistency is visible through more than one API.

Consequence: I concluded a mortar body was missing and re-added it **four times**, creating
coincident duplicate solids, and then reported a regression that had not actually occurred.

## Evidence

```json
{"iterated":790,"doc_objects_count":856,"count_is_stale":true,
 "find_by_guid_is_null":false,"find_by_guid_name":"mortel_vlak_probe",
 "enumerated_after_redraw":790,"count_field":860,"table_count":860}
```

## Lesson

Neither iteration nor `Count` is a trustworthy inventory after deletions in a session. `Count`
retains deleted objects; iteration can omit objects that genuinely exist. `Find(guid)` was the
only reliable accessor tested. This is a Rhino document-state issue, not an MCP one.

Because the enumerator is unreliable, an empty-looking layer is not evidence of a missing object.

## Rule

Never conclude an object is absent from iteration alone. Confirm with `Find(guid)` before
re-adding anything, and never re-add blindly — that is how duplicates accumulate.

Prefer not to delete mid-session at all: build the replacement first, or accept a second model
offset in space. If counts look inconsistent, save the document and reopen to reconcile the
table before drawing any conclusion.
