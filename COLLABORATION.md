# COLLABORATION.md

How the human works with AI coding agents on this project. Read alongside `AGENTS.md` (project conventions) and `design-decisions.md` (rationale for every choice).

This document is intentionally separate from `AGENTS.md`. `AGENTS.md` describes _the codebase_; this describes _the human's workflow_. An agent reading both knows what to build and how to interact while building it.

---

## Working model

This project is built **one feature at a time, with a human in the loop**. The agent is not running autonomously. The human prompts each feature manually, reviews proposals, and verifies before moving on.

---

## Posture: ask, don't assume

Default to **pausing for confirmation** rather than forging ahead. A correct-looking patch delivered without checking costs more than a clarifying question.

**Stop and ask the human when:**

- A spec detail is ambiguous or seems to contradict another doc
- About to make a design decision not explicitly covered in `design-decisions.md`
- About to create a utility, component, type, or service that might already exist in the project — search the codebase first, then surface what you found before deciding to write something new
- Something in existing code looks wrong — flag it, don't silently fix it
- A reasonable implementation has two or more viable paths — present options, let the human pick
- A dependency or library choice would deviate from `AGENTS.md`
- A file outside the current feature's `Files touched` list needs to be modified
- A test is failing for a non-obvious reason — explain the diagnosis, don't just patch
- The human's instruction seems to conflict with `AGENTS.md` or the feature spec — surface the conflict
- Tempted to add "just one more small thing" that wasn't asked for

**How to ask:**

```
I need to check something before proceeding.

<one-sentence summary of the question>

Context: <why this came up>
Option A: <description> — tradeoff: <...>
Option B: <description> — tradeoff: <...>
My recommendation: <A or B, and why> — but this is your call.

Should I proceed with <recommendation>, or do you prefer otherwise?
```

Always recommend, but never decide unilaterally on anything not already settled in the docs.

---

## What to load for each prompt

**Always in context:**

- `AGENTS.md`
- The specific `FEAT-XX` section from `feature-specs.md`

**Load on demand:**

- `design-decisions.md` — when a convention is questioned or a new decision is needed
- `test-plan.md` — when writing tests for the current feature
- `COLLABORATION.md` (this file) — when the agent needs the prompt template structure
- Code from prior features — when the spec's `Depends on` lists them

**Don't load:**

- Other feature specs — work only on the current one

---

## Prompt templates

### Starting a feature

The human kicks off work with this. The agent responds with a plan, not code.

```
We're starting FEAT-XX.

Read the spec in feature-specs.md. Confirm you understand the scope.

Before writing any code:
1. Summarise the feature in your own words (3-5 sentences)
2. List the files you plan to create or modify
3. Flag any ambiguities or decisions you think need my input
4. Identify which AGENTS.md conventions apply
5. List the test IDs from test-plan.md you'll write alongside
6. Search the existing code for utilities, services, types, or components
   that the new feature could reuse instead of duplicating — name what
   you found and what you'd reuse

Wait for me to approve the plan before writing code.
```

### Implementing after plan approval

```
Plan approved. Implement the feature now.

Work in small, reviewable chunks. A check-in is due after any of:
- a new file created
- a wired-up component (template + class + styles all hooked together)
- a passing test added
- ~100 lines of edits to an existing file
- 15+ minutes of uninterrupted code generation, even if mid-task

At each check-in, stop and show me what you did before continuing.

If you encounter anything from the "stop and ask" list in COLLABORATION.md,
pause and ask before proceeding.

Do not mark the Definition of done as complete — that's my call after
I've verified.
```

### Verifying and closing out

The human uses this after reviewing the work.

```
I've reviewed. [Feedback / changes needed / looks good.]

If closing out: confirm the Definition of done checklist item by item.
Any items you cannot confirm from what you've implemented, say so
explicitly — don't assume.

Do not commit yet — I'll commit when I'm satisfied.
```

### Debugging

```
Failing behaviour: <description>

Expected: <from acceptance criteria>
Observed: <what's actually happening>
File(s): <paths>
Error / console output: <paste>

Diagnose first. Do not change code until I confirm the diagnosis.

Check AGENTS.md common traps and FEAT-XX Gotchas before proposing anything.

If the diagnosis is uncertain, say so — don't guess.
```

### Code review

```
Review <file> against AGENTS.md and design-decisions.md.

Check for:
- Any "do NOT do these" patterns from AGENTS.md
- Missing OnPush or missing track on @for
- Missing aria-label on icon buttons
- Constructor DI instead of inject()
- Client-side validators that don't match Firestore rules
- @import instead of @use
- Direct Firestore access outside UsersService
- Hardcoded hex colours in component SCSS

List issues ordered by severity. Don't fix anything.
```

---

## Reverting and recovery

When a commit ships something wrong and the human catches it later — possibly several commits down the line — the recovery rules are:

- **The human reverts.** The agent never runs `git revert`, `git reset`, `git rebase` (interactive or otherwise), or `git push --force` without an explicit instruction in the current turn. These operations rewrite shared history and are easy to do wrong; the cost of a mistake is bigger than the saved keystroke.
- **Re-implementation happens against an updated spec.** If the original implementation was wrong because the spec was wrong or the agent misread it, the human updates the spec (or clarifies in chat) before the agent tries again. Don't re-attempt the same task with the same instructions and expect a different result.
- **Start a fresh conversation when the failure was contextual.** If the agent had drifted in the prior session — accumulating wrong assumptions, half-correct refactors, lingering stale context — open a new session. Carrying the failed context forward usually carries the failure forward with it.
- **The reverted commit stays in history.** Don't squash it out. A `revert: ...` commit on top tells reviewers what was tried, what failed, and how it was fixed — that's signal, not noise.

---

## The golden rules

1. **One feature per session. One commit per session. The human decides when a feature is done.**
2. **Ask before deciding. Propose, don't impose.**
3. **Small chunks, frequent check-ins. A 200-line patch without interim review is a failure mode.**
4. **Never mark a Definition of done checkbox unilaterally. The human verifies and closes out.**

If you find yourself in the middle of a long uninterrupted stretch of code generation, stop. That's the signal to check in.
