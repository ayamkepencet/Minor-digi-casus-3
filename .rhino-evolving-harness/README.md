# Rhino / Grasshopper evolving harness

A growing, machine-indexable record of how this agent actually behaves when driven through the
Rhino and Grasshopper MCP tools: what worked, what broke, and the rule that follows from it.

This folder is about the **tool**, not the task. Nothing here documents the gevel or the
verbinding — those live in `verbinding/`, `website/` and `cnc/`. Entries capture transferable
competence so it survives sessions, model changes and context loss.

The eventual target is a knowledge graph or index over these entries. That is why they are
atomic, typed and cross-linked instead of written as prose.

## Layout

```
.rhino-evolving-harness/
├── INDEX.md         # ★ read this first: ten invariants + a route table
├── manifest.yaml    # machine-readable routes, invariant→entry edges, capability status
├── recipes/         # verified, copy-ready code, one file per technique
├── workflows/       # ordered checklists for whole tasks
├── install/         # skill + subagent staged for .vibe/, plus install steps
├── playbook.md      # long-form rules; INDEX is the condensed form
├── README.md        # this file: purpose, schema, index of entries
└── entries/         # one atomic finding per file, with the evidence
    └── rh-NNNN-slug.md
```

**`INDEX.md` is the entry point.** It carries the ten non-negotiable rules and a table mapping a
task to the one or two files worth loading. The point is that a future session reads ~2 KB instead
of this entire folder.

`recipes/` and `workflows/` are the actionable layer. `entries/` is the evidence layer — load it
only to justify or change a rule. `playbook.md` is the long form of `INDEX.md`, for when the
condensed version is not enough.

Every rule in `INDEX.md` must cite an entry id; every route must name a file that exists.
`manifest.yaml` records both so they can be validated as data.

Note: the folder name starts with a dot, so most file browsers hide it. It is not ignored by
git and should be committed to persist.

## Entry schema

YAML frontmatter, then five short sections. Every field below is required.

```yaml
---
id: rh-0007
date: 2026-12-09
type: failure          # success | failure | lesson | pattern
area: images           # grounding | units | geometry | generation | verification
                       # | images | api | metadata | harness
status: open           # open | mitigated | resolved
severity: blocker      # blocker | high | medium | low   (only meaningful for failure)
tags: [viewport, image, base64]
tools: [mcp_rhino.get_viewport_image]
related: [rh-0008]
---
```

Sections, in order:

| section | content |
|---|---|
| `## Context` | what was being attempted and why it mattered |
| `## What happened` | observed behaviour, past tense, no interpretation |
| `## Evidence` | verbatim tool output, counts, error text, paths |
| `## Lesson` | the conclusion, including what could not be established |
| `## Rule` | actionable instruction for the next session |

Keep entries under ~40 lines. One finding per entry. If an entry needs two rules, it is two
entries.

Use `type: pattern` for a reusable construction technique that worked but is not a novel
discovery. Use `status: open` only when something is still broken or unproven.

## Index

| id | type | area | status | summary |
|---|---|---|---|---|
| rh-0001 | success | grounding | resolved | `get_context` before acting; it is the only way to know a GH canvas is open |
| rh-0002 | success | units | resolved | convert from mm through `RhinoMath.UnitScale`; never hardcode model units |
| rh-0003 | success | generation | resolved | 725 Breps in one script with per-object name and layer; no timeout |
| rh-0004 | pattern | geometry | resolved | recess a single backing body instead of booleaning 725 joints |
| rh-0005 | success | verification | resolved | assert layout maths before creating geometry |
| rh-0006 | success | verification | resolved | measure the result back out and overlap-test; beats eyeballing |
| rh-0007 | failure | images | open | viewport images arrive as base64 text, so the model cannot see them |
| rh-0008 | failure | harness | open | screenshot-to-disk routes are blocked by the approval guard |
| rh-0009 | failure | api | open | guessed `ViewCaptureSettings` overload; pythonnet hides reflection |
| rh-0010 | lesson | metadata | resolved | `visibleObjectCount` reported 2 on a 726-object scene |
| rh-0011 | pattern | geometry | resolved | choose the joint size that makes a dimension land on a whole course |
| rh-0012 | lesson | api | resolved | `run_python` returns `print()` output; errors carry a full traceback |
| rh-0013 | failure | api | open | after deletes, iteration misses objects that exist and `Count` retains deleted ones |
| rh-0014 | failure | api | resolved | `Transform(..., deleteOriginal=False)` copies instead of moving |
| rh-0015 | failure | verification | resolved | AABB overlap gives false clashes on solids with voids |
| rh-0016 | failure | api | resolved | a Python list will not bind to the `IEnumerable<Brep>` boolean overload |
| rh-0017 | failure | verification | resolved | an offset parameter accepted but never applied built the model in the wrong place |

Regenerate the table after adding entries:

```bash
grep -h -A6 '^---$' .rhino-evolving-harness/entries/*.md
```

## Open blockers

Two issues currently prevent the agent from confirming its own geometry visually. Both are
recorded as `status: open` and both need either a harness change or a one-time user approval.

1. **Images never reach the model** (rh-0007). `get_viewport_image` returns a JPEG inside the
   MCP content array; in this harness the `image` block lands as base64 text in the
   transcript. Only the sibling `text` block of metadata is readable.
2. **Capture-to-file is blocked** (rh-0008). Writing a capture to a temp path — whether as a
   base64 blob or via `-_ViewCaptureToFile` — is refused by the approval guard as a potential
   screen-scrape. No working route to disk is established yet.

3. **The object table goes inconsistent after deletions** (rh-0013). Iteration and `Count`
   disagree, `Find(guid)` sees objects that iteration does not, and `_SelName` can select nothing
   while `Find` returns a match. Re-adding "missing" objects on that evidence creates duplicates.

Until one of these is lifted, verification is measurement-based (rh-0006) and the user is the
only one who can confirm appearance.

## Session hygiene

Rules that emerged from rh-0013 and rh-0014, applied in practice:

- Colour every new assembly onto its own layers so it can be identified and isolated later.
- Never delete mid-session if avoidable. Build the replacement first and delete after, or offset
  the new assembly in space.
- Before re-adding anything believed to be missing, confirm absence with `Find(guid)`.
- After a bulk transform, check the object count is unchanged.
- If counts look inconsistent, stop and ask the user to save and reopen — do not keep mutating on
  top of an unreliable table.

## Adding an entry

1. Pick the next id; never reuse or renumber.
2. Copy the schema above, fill the frontmatter, keep the section order.
3. Add the row to the Index table in this file.
4. If the entry yields a rule, add it to `INDEX.md` (condensed) and `playbook.md` (long form),
   citing the id — and add the invariant→entry edge to `manifest.yaml`.
5. If it changes how a technique should be done, fix the relevant file in `recipes/` or
   `workflows/` rather than leaving the correction only in the entry.
6. If it closes a blocker, update this section and set `status: resolved`.

Run the validation block at the bottom of `manifest.yaml` afterwards: every cited id must exist,
every route must name a real file, and every entry must carry the five sections.
