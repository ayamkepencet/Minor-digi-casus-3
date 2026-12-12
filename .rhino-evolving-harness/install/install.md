# Installing the skill and the verifier subagent

Both pieces are **installed and committed**:

```
.vibe/skills/rhino-engineering/SKILL.md
.vibe/agents/rhino-verifier.toml
```

Those two files are the source of truth. This folder keeps only the record of how they were set
up, plus the re-install steps for a fresh machine.

Neither is required for the harness to work — `INDEX.md`, the recipes and the workflows are plain
Markdown that any session can read. These two only automate the *routing*.

## Fresh machine or new clone

The `.vibe/` files are tracked, so cloning is enough:

```bash
git clone <repo> && cd Minor-digi-casus-3
```

The project folder must be trusted for `.vibe/` to load. Then `/reload` if the session does not
pick them up automatically. Nothing needs copying.

## Why there is no `install/agents/` or `install/skills/` copy

They were staged here while writing into `.vibe/` still needed an approval, and once both existed
the copies drifted: the live `rhino-verifier.toml` gained `enabled_tools = ["mcp_rhino",
"read_file", "bash"]` and the staged one never did. A staged copy that the loader never reads is a
copy that silently diverges from the one that runs. The staged files were removed on 2026-12-09;
the edit history holds them if ever needed.

## What each does

**`skills/rhino-engineering/SKILL.md`** — the routing layer. Its `description` is all the model sees
before choosing, so it fires on Rhino and Grasshopper work and then points at `INDEX.md`. Without
it, a future session has to remember the folder exists; with it, the harness loads itself.

**`agents/rhino-verifier.toml`** — a subagent with a fresh context and one mandate: try to prove a
just-built model is wrong. It re-derives expected values from the stated parameters instead of
trusting the builder, checks position as well as size, and reports per invariant. Useful precisely
because the builder's own assumptions are the thing most likely to be wrong.

It is read-only and deliberately does not fix anything it finds.

**What was measured about it, 2026-12-09.** `enabled_tools = ["mcp_rhino", "read_file", "bash"]` is
the documented mechanism for narrowing a subagent, and it is now in the file. Its effect could not
be observed from the session that added it: agent configs are read at startup, so a mid-session
edit is not what a child runs. Two things *were* observed, and both matter:

- a generic child sees `mcp_rhino`; a child spawned from this config saw only
  `file_system, self, process`. The auditor could not query the document at all — the whole audit
  was fictional (rh-0023).
- with `enabled_tools` naming only `read_file` and `bash`, `write_file` and `edit` were still
  available to it. The filter works at namespace level, not tool level, so it is not a write
  barrier.

Read-only therefore rests on the instruction, not on the allowlist. Never repeat a claim about this
file that has not been probed after a restart. The probe is one call: spawn it and ask for the keys
of its `tools` namespace.

## Why there is no orchestrator agent

The main session already is the orchestrator; it holds the conversation, the document state and the
user's intent. Wrapping that in another agent would add a layer that has strictly less information
and no additional tools.

What was missing was not coordination but **independence** — an auditor that does not share the
builder's assumptions. That is the one subagent worth having, and it is included.

## Keeping them honest

Both files point at `INDEX.md` rather than restating the rules, so there is exactly one place to
correct. If you change an invariant, change it in `INDEX.md` and `manifest.json`; the copies in
`.vibe/` should not need touching — and `node .rhino-evolving-harness/validate.mjs` fails if a
retired claim reappears in either of them.
