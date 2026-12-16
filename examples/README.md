# Example fixtures

Three libraries, each built to demonstrate something different. They are fixtures, not
a starter kit — copy the shape, not the contents.

## `sample-skills/` — a library with a known-good and a known-bad skill

Used by `audit.config.json` and `fix.config.json`.

| skill | description quality | expected behavior |
| --- | --- | --- |
| `commit-writer` | explicit: names the trigger words a user would actually type | activates reliably |
| `pr-describer` | explicit, same style | activates reliably |
| `changelog-updater` | vague on purpose — "repository housekeeping and release chores" names no trigger at all | **misses**: one case FAIL at 0%, one INCONCLUSIVE at 60% |

`changelog-updater` is the point of this library. Two skills that both pass prove only
that the harness runs; a suite where nothing can fail cannot tell you the detector
works. The vague description is the *before* picture that real libraries actually ship,
and it gives `fix` something with lift to prove and `diagnose` a genuine
routing-miss-vs-description case to classify.

Measured on claude-code 2.1.348 / claude-opus-5-5, k=10, 21 built-ins co-loaded:

```
PASS          commit-writer   100% [72%, 100%]  k=10   (both cases)
PASS          pr-describer    100% [72%, 100%]  k=10   (both cases)
INCONCLUSIVE  changelog-updater  60% [31%, 83%]  k=10  changelog-updater×6, None×4
FAIL          changelog-updater   0% [0%, 43%]   k=5   None×5
PASS          (none) control   100% [72%, 100%]  k=10
```

Every `changelog-updater` miss was *preempted* — the model called some other tool and
loaded no skill. That is the failure mode a vague description actually produces: it loses
the race to tool-use rather than being rejected outright. It is not an artifact of the
one-turn probe budget — re-probing both cases at `--max-turns 2` returns the same counts,
while the two well-described skills fire on turn 1 in 40/40 probes.

The split verdict is deliberate to keep: one clean FAIL and one INCONCLUSIVE means the
example demonstrates all three outcomes, including the one people misread as a pass.

```bash
node src/cli.ts --config examples/audit.config.json              # mixed pass + fail
node src/cli.ts diagnose --config examples/audit.config.json     # why changelog-updater misses
node src/cli.ts fix --config examples/fix.config.json --skill changelog-updater
```

## `overlapping-skills/` — two skills that compete for the same prompts

Used by `theft.config.json`. `commit-writer` is copied from `sample-skills/` unchanged;
`git-scribe` claims "any task involving git history — writing commit messages,
summarizing staged or current changes", which collides with it head-on.

In `sample-skills/` no library skill can steal from another, so every observed theft
comes from a runtime built-in. Here the collision is between two skills you own, which
is the case you can actually fix.

```bash
node src/cli.ts --config examples/theft.config.json --fail-on-theft
```

## A note on reading results

Pass rates are specific to the runtime version, the resolved model, and how many
built-in skills load alongside your library — all recorded in the run manifest
(`--json`). Two runs are comparable only when those match. A baseline captured on one
machine will not transfer to CI if the co-loaded skill set differs.
