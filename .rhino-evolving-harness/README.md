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
├── manifest.json    # machine-readable routes, invariant→entry edges, capability status
├── validate.mjs     # checks all of it: node validate.mjs
├── recipes/         # verified, copy-ready code, one file per technique
├── workflows/       # ordered checklists for whole tasks
├── install/         # how .vibe/ was set up; .vibe/ is the source of truth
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
`manifest.json` records both so `validate.mjs` can check them as data.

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
| rh-0007 | failure | images | resolved | superseded by rh-0019: base64 arrival was real, the conclusion was not |
| rh-0008 | failure | harness | resolved | superseded by rh-0019: the sandbox route writes, destination was never the factor |
| rh-0009 | failure | api | open | guessed `ViewCaptureSettings` overload; pythonnet hides reflection |
| rh-0010 | lesson | metadata | resolved | `visibleObjectCount` reported 2 on a 726-object scene |
| rh-0011 | pattern | geometry | resolved | choose the joint size that makes a dimension land on a whole course |
| rh-0012 | lesson | api | resolved | `run_python` returns `print()` output; errors carry a full traceback |
| rh-0013 | failure | api | open | after deletes, iteration misses objects that exist and `Count` retains deleted ones |
| rh-0014 | failure | api | resolved | `Transform(..., deleteOriginal=False)` copies instead of moving |
| rh-0015 | failure | verification | resolved | AABB overlap gives false clashes on solids with voids |
| rh-0016 | failure | api | resolved | a Python list will not bind to the `IEnumerable<Brep>` boolean overload |
| rh-0017 | failure | verification | resolved | an offset parameter accepted but never applied built the model in the wrong place |
| rh-0018 | failure | api | resolved | `Transform.Scale` is not an axis-aligned scale: it moved a slat 7.7 m and returned success |
| rh-0019 | success | images | resolved | viewport images *are* visible — pass the base64 to `write_file` from inside the sandbox, decode, `read_file` |
| rh-0020 | failure | api | resolved | `obj.Geometry.Transform()` on a document object does not persist; it reads back moved, then reverts |
| rh-0021 | failure | geometry | resolved | extrusion direction follows the polygon winding; rails grew downward and reported success |
| rh-0022 | lesson | metadata | resolved | Rendered ignores layer colour; a model with no render materials renders uniform white |
| rh-0023 | failure | harness | open | a config-borne subagent got no `mcp_rhino` while a generic child did; mid-session agent edits are not served |
| rh-0024 | failure | api | open | render-material diffuse reads back as a `Variant`, not a `Color`; verify visually |

The validator fails if this table and the frontmatter disagree on id, type, area or status, so the
table is checked rather than trusted. Add the row, then check:

```bash
node .rhino-evolving-harness/validate.mjs
```

## Open blockers

Two issues remain open.

**The object table goes inconsistent after deletions** (rh-0013). Iteration and `len(doc.Objects)`
disagree, and `Find(guid)` is the only trustworthy test. Confirmed again on 2026-12-09: after
deleting a single object, `len()` stayed at 5304 while `Find(guid)` returned `None`.

**The verifier subagent cannot reach Rhino** (rh-0023). A child spawned from a named agent config
got `file_system, self, process` where a generic child gets `mcp_rhino` as well. Until that is
understood after a restart, audit geometry in this session and do not count on the subagent.

Two former blockers were resolved the same day by testing them instead of inheriting them:

- **Images do reach the model** (rh-0007 → rh-0019). The delivery as base64 was real; the
  conclusion that it cannot be seen was never tested, and is false.
- **Capture-to-file works** (rh-0008 → rh-0019) when the base64 is passed from the MCP response to
  `write_file` inside `run_typescript`, so the bytes never appear in model output.

Verification is therefore measurement **and** sight (rh-0006, rh-0019). The user still judges
constructability and design intent: a 480 x 270 shaded JPEG is not a design review.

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
   citing the id — and add the invariant→entry edge to `manifest.json`.
5. If it changes how a technique should be done, fix the relevant file in `recipes/` or
   `workflows/` rather than leaving the correction only in the entry.
6. If it closes a blocker, update this section and set `status: resolved`.

Then run `node .rhino-evolving-harness/validate.mjs`. It checks that every entry parses, that the
five sections are present and ordered, that every cited id and routed file exists, that the table
above agrees with the frontmatter, and that no retracted claim has reappeared in `recipes/`,
`workflows/`, `playbook.md`, `.vibe/` — or that a retracted entry is cited as authority.
