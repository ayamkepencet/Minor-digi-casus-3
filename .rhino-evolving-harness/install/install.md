# Installing the skill and the verifier subagent

Two pieces of this harness are Vibe configuration rather than documentation. They are staged here
because writing into `.vibe/` needs an explicit approval, and that prompt went unanswered.

Neither is required for the harness to work — `INDEX.md`, the recipes and the workflows are plain
Markdown that any session can read. These two only automate the *routing*.

## Activate them

Copy each staged file to its Vibe location at the repository root:

```bash
mkdir -p .vibe/skills/rhino-engineering .vibe/agents
cp install/skills/rhino-engineering/SKILL.md .vibe/skills/rhino-engineering/SKILL.md
cp install/agents/rhino-verifier.toml        .vibe/agents/rhino-verifier.toml
```

The project folder must be trusted for `.vibe/` to load. Then `/reload` if the session does not
pick them up automatically.

## What each does

**`skills/rhino-engineering/SKILL.md`** — the routing layer. Its `description` is all the model sees
before choosing, so it fires on Rhino and Grasshopper work and then points at `INDEX.md`. Without
it, a future session has to remember the folder exists; with it, the harness loads itself.

**`agents/rhino-verifier.toml`** — a subagent with a fresh context and one mandate: try to prove a
just-built model is wrong. It re-derives expected values from the stated parameters instead of
trusting the builder, checks position as well as size, and reports per invariant. Useful precisely
because the builder's own assumptions are the thing most likely to be wrong.

It is read-only and deliberately does not fix anything it finds.

## Why there is no orchestrator agent

The main session already is the orchestrator; it holds the conversation, the document state and the
user's intent. Wrapping that in another agent would add a layer that has strictly less information
and no additional tools.

What was missing was not coordination but **independence** — an auditor that does not share the
builder's assumptions. That is the one subagent worth having, and it is included.

## Keeping them honest

Both files point at `INDEX.md` rather than restating the rules, so there is exactly one place to
correct. If you change an invariant, change it in `INDEX.md` and `manifest.yaml`; the copies here
should not need touching.
