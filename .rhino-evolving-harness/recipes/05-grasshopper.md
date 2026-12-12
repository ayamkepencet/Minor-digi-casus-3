# Recipe 05 — Grasshopper (UNTESTED)

**Status: nothing in this file has been executed.** Not one Grasshopper call was made in the
session that created this harness. It records the tool surface and the protocol for the first
session that does use it, so that session records real findings instead of inventing them.

Treat every claim below as unverified. Do not present it to the user as working knowledge.

## What exists

`get_context` already reports canvas state without opening anything:

```json
{"grasshopper": [{"version": "GH1", "canvasOpen": true,
                  "componentCount": 1, "wireCount": 0}]}
```

That is the only Grasshopper fact verified so far: a GH1 canvas was open, with one component and
no wires. Use it to decide whether a canvas is in play at all.

The remaining tools, grouped by apparent purpose and **unexercised**:

| group | tools |
|---|---|
| lifecycle | `g1_start`, `g1_clear_canvas` |
| discovery | `g1_search_components`, `g1_describe_component`, `g1_get_canvas_graph` |
| authoring | `g1_place_component`, `g1_place_slider`, `g1_connect`, `g1_connect_many` |
| editing | `g1_delete_component` |
| evaluation | `g1_solve_graph`, `g1_apply_graph` |

Two client-side tools also exist and are separate: `list_slots`, `spawn_slot`, `close_slot`,
`open_doc`, `close_doc`. Slots are how multiple Rhino instances are addressed; the `slot` argument
appears on every tool. None of these were exercised either.

## Protocol for the first real session

1. **`get_context`** — confirm whether a canvas is open and how full it is. Do not call `g1_start`
   blindly; it may replace the user's canvas.
2. **`g1_describe_component`** on one component before placing anything. This is the only cheap way
   to learn parameter names and shapes; guessing them is the failure mode rh-0009 is about.
3. **`g1_get_canvas_graph`** to read the existing definition before editing it. The user's canvas
   is their work — read it first.
4. **Place one component, then `g1_get_canvas_graph` again.** Confirm it landed and learn what the
   graph report contains before building more.
5. **Record what actually happened here**, as entries with real evidence, and upgrade the status
   status table in `manifest.json`.

## Rules that carry over unchanged

- Never guess a signature twice *(rh-0009)*. Not knowing a component's parameter names is the same
  class of problem.
- Assert before and measure after *(rh-0005, rh-0006)*. In GH the equivalent of "measure" is reading
  the canvas graph back and solving.
- `get_context` first *(rh-0001)* — it is the only visibility into canvas state.
- No tool in this server returns canvas pixels, so a Grasshopper definition is judged by its graph
  report and solve outputs, not by sight. The Rhino viewport is different: that one you capture and
  read *(rh-0019)*.

## Questions the first session should answer

Record the answers as entries, not prose:

- Does `g1_place_component` need a guid, a name, or an index from `g1_search_components`?
- Does `g1_solve_graph` return outputs, or only trigger a solve that must then be read from the
  canvas?
- What does `g1_apply_graph` take — a serialised graph? Is it idempotent?
- Does a solve failure surface as an error or as silently unchanged output data?
- Do slot-based canvas operations isolate cleanly, or do they share the document's canvas?
