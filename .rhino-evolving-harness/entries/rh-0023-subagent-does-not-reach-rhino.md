---
id: rh-0023
date: 2026-12-09
type: failure
area: harness
status: open
severity: high
tags: [subagent, agents, mcp, config-cache, verifier]
tools: [agents.spawn, mcp_rhino.get_context]
related: [rh-0001, rh-0020]
---

## Context

`install.md` claimed the `rhino-verifier` subagent was kept read-only by an `enabled_tools`
allowlist. The file had no such field. Before restoring it, the question worth answering was not
"does the field exist" but "what can that subagent actually reach".

## What happened

Three children were spawned and each was asked for the keys of its `tools` namespace.

- A generic child saw `client, file_system, self, process, mcp_rhino, connector_google_drive_mcp,
  connector_web_search, vibe`.
- A child spawned from `rhino-verifier` saw `file_system, self, process` — **no `mcp_rhino`**, so it
  could not call `get_context` and could not audit anything.
- Adding `enabled_tools` to the config changed nothing observable, and the child still quoted the
  *pre-edit* instruction text.

The last observation explains why the allowlist appeared inert: the session serves the agent config
it read at startup, so a mid-session edit is not what a child runs. The first observation is
independent of any edit.

## Evidence

```json
{"generic": {"namespaces": ["client","file_system","self","process","mcp_rhino",
                            "connector_google_drive_mcp","connector_web_search","vibe"]},
 "configured": {"namespaces": ["file_system","self","process"],
                "tools.mcp_rhino": "undefined",
                "error": "TypeError: Cannot read properties of undefined (reading 'get_context')"},
 "stale_instruction_quote": "appearance is likewise unverified and must be judged by you"}
```

The configured child still had `write_file` and `edit` as first-class tools even while its
`enabled_tools` named only `read_file` and `bash`, so the allowlist is not a write barrier either.

## Lesson

The auditor could not query Rhino at all, in the session that was about to rely on it. That blocks
the audit idea itself, and nothing surfaced it because no one had ever asked the subagent what it
could reach. An agent file edited mid-session also does not take effect, so "I changed it" and "it
runs" are different claims.

## Rule

Probe a subagent's actual `tools` namespace before trusting it — `agents.spawn` with "list your
namespace keys" is one call. Never report an agent-config change as working until it has been
exercised after a restart. Measure the auditor, not only the model.
