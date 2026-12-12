---
name: rhino-engineering
description: Load when working with Rhino or Grasshopper through the rhino MCP — modelling, editing, cutting openings, generating brick or tiled patterns, verifying geometry, framing the camera, or debugging a Rhino document. Also load when a Rhino task looks simple but involves coordinates, units, booleans, or "did it actually build".
---

# Rhino / Grasshopper engineering

**Read `.rhino-evolving-harness/INDEX.md` first.** It holds the ten invariants and a route table;
this skill deliberately does not repeat them, so there is one place to keep correct.

Then load only what the route names — a recipe (~1–2 KB) or a workflow. Do not read all of
`entries/`; it is evidence, not instructions.

## The two things most likely to go wrong

**Claiming you cannot see.** Viewport images *are* reachable: pass the base64 from
`get_viewport_image` straight to `write_file` inside `run_typescript`, decode it with `bash`, and
`read_file` renders it (rh-0019). A rule saying the opposite survived two sessions and was wrong.
Look at the render, then say what you saw — separately from what you measured.

**A correct model in the wrong place passes every check you would naturally write.** Assert
position, not just size and volume.

## How to work

- `get_context` before anything else — it is the only visibility into a Grasshopper canvas.
- Prefer copy-ready code from `recipes/` over writing RhinoCommon from memory. Every snippet there
  was executed in a live document on the date it states.
- If you need an API that no recipe covers, write the smallest possible probe script first, read the
  traceback, and only then build on it. Never guess a signature twice.
- Ask the user before producing a model heavy enough to slow their document (several thousand
  objects). Offer the coarse and the detailed version rather than assuming.

## When to escalate

Two failed attempts at the same call, or any disagreement between iteration, `Count` and
`Find(guid)` — stop modelling and read `workflows/recover-document.md`. Do not re-add objects that
might already exist.

## Recording what you learn

If a session teaches something not already in `recipes/` or `entries/`, add it: one atomic entry
per finding with the frontmatter schema in `README.md`, then a row in the index and, if it yields a
rule, a line in `INDEX.md` citing the id. If a recipe was wrong, fix the recipe rather than working
around it.
