# A vague skill description doesn't get rejected — it loses the race to tool-use

*Measured 2026-12-16 with skill-probe 0.10.1 · claude-code 2.1.348 · claude-opus-5-5*

The usual mental model for agent skills is matching: you write a `description`, the router compares
the user's prompt against it, and a good enough match loads the skill. Under that model a weak
description fails by *being out-matched* — some other skill wins, or nothing fires because nothing
scored high enough.

That is not what we measured. When a description is vague, the agent doesn't reject it. It starts
doing the work by hand and never gets around to loading a skill at all.

## The setup

Three skills in one library, probed in the real runtime with the personal config excluded and 21
runtime built-ins co-loaded (they compete for triggers, so leaving them in is the point):

| skill | description |
| --- | --- |
| `commit-writer` | "Use this skill when the user wants to commit, write a commit message, or save their staged or current changes with a clear message to git history." |
| `pr-describer` | "Use this skill when the user wants to draft, write, or generate a pull request (PR) description, summary, or overview…" |
| `changelog-updater` | "Helps with repository housekeeping and release chores." |

The first two name the words a user would actually type. The third names a category. Nothing else
about them differs — same body shape, same output instruction, same library.

Each prompt was repeated up to k=10, verdicts from a group-sequential test at 95% confidence
against a 70% reliability bar.

## The result

```
PASS          commit-writer       100% [72%, 100%]  k=10   commit-writer×10
PASS          commit-writer       100% [72%, 100%]  k=10   commit-writer×10
PASS          pr-describer        100% [72%, 100%]  k=10   pr-describer×10
PASS          pr-describer        100% [72%, 100%]  k=10   pr-describer×10
INCONCLUSIVE  changelog-updater    60% [31%,  83%]  k=10   changelog-updater×6, None×4
FAIL          changelog-updater     0% [0%,   43%]  k=5    None×5
PASS          (control)           100% [72%, 100%]  k=10   None×10
```

The well-described skills fired on the **first turn in 40 of 40 probes**. The vague one fired 6
times out of 15 and missed 9.

**All 9 misses were preempted** — the model called some other tool and loaded no skill. Not one miss
was the router picking a competing skill. Not one was the model considering the library and
declining. The skill never entered the running.

## Why this isn't just "the task needed tools"

The obvious objection: maybe updating a changelog simply requires reading files first, and commit
messages don't.

They do. "Write a git commit message for my staged changes" cannot be answered without inspecting
the diff — it is at least as tool-shaped as editing a changelog. `commit-writer` loaded on turn 1
in 20 of 20 probes anyway. The task's need for tools doesn't produce preemption; the description's
vagueness does.

## Why this isn't a probe-depth artifact

skill-probe flags preemption because with a one-turn budget a skill might have been about to load
on turn 2. So both changelog cases were re-probed at `--max-turns 2`: same counts, 6/4 and 0/5.
The misses survive a doubled budget.

(Those counts being *identical* is a coincidence worth naming rather than hiding. The 0/5 stop is
deterministic — five straight misses already certifies below 70% — but 6/4 twice at k=10 is luck.
The flag reaches the CLI: `--max-turns` is passed through at `src/adapters/claudeCode.ts:97`.)

## What it means if you write skills

Description quality isn't only a matching problem, it's a **latency** problem. You are not competing
against the other skills in your library. You are competing against the agent's instinct to start
working immediately. A description that requires the model to *infer* that your skill is relevant
loses that race, because inference costs a beat and acting is the default.

Which suggests the fix isn't more synonyms. It's naming the trigger in the words a user types, so
relevance is recognized before the first tool call rather than deduced after it.

## Limits

One vague description, two prompts, one runtime version, one model. This is a mechanism observed
cleanly, not a law — the honest claim is "this is how it failed here," and the 60% case is formally
undecided, not a fail. `preempted` means a tool ran and no skill loaded; it is strong evidence for
the ordering, not a transcript of the model's reasoning. Rerunning on your own library is
[one command](../../examples/README.md), and the counts are what matter, not the verdict labels.

Total measurement cost: $1.02.
