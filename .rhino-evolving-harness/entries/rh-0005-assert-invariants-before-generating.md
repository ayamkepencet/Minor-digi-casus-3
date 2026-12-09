---
id: rh-0005
date: 2026-12-09
type: success
area: verification
status: resolved
severity: high
tags: [assertions, fail-fast, layout]
tools: [mcp_rhino.run_python]
related: [rh-0006, rh-0011]
---

## Context

The wall's brick layout was arithmetic: two course types whose pieces plus joints had to sum to
exactly 3000 mm. A wrong joint or closer width would not crash anything — it would simply build
a slightly wrong wall that looks correct.

## What happened

The script asserted the layout before creating any geometry, and the asserts were written to
report the measured value rather than a bare failure.

```python
assert abs(span(COURSE_A) - W_TOTAL) < 1e-6, span(COURSE_A)
assert abs(span(COURSE_B) - W_TOTAL) < 1e-6, span(COURSE_B)
```

## Evidence

Both layouts resolved exactly: `65 + 13×210 + 14×10 + 65 = 3000` and
`170 + 12×210 + 13×10 + 180 = 3000`.

## Lesson

Geometry errors of this class are silent. The value of asserting early is not that the asserts
passed — it is that a parameter mistake would have stopped the run with the actual number in the
message instead of producing plausible-looking geometry that later inspection might pass over.

## Rule

At the top of any parametric generation script, assert the layout maths — sums, piece counts,
total extents — and raise with the measured value. Never assert bare.
