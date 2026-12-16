# Example fixtures

Three libraries, each built to demonstrate something different. They are fixtures, not
a starter kit — copy the shape, not the contents.

## `sample-skills/` — a library with a known-good and a known-bad skill

Used by `audit.config.json` and `fix.config.json`.

| skill | description quality | expected behavior |
| --- | --- | --- |
| `commit-writer` | explicit: names the trigger words a user would actually type | activates reliably |
| `pr-describer` | explicit, same style | activates reliably |
| `changelog-updater` | vague on purpose — "repository housekeeping and release chores" names no trigger at all | **should fail to activate** |

`changelog-updater` is the point of this library. Two skills that both pass prove only
that the harness runs; a suite where nothing can fail cannot tell you the detector
works. The vague description is the *before* picture that real libraries actually ship,
and it gives `fix` something with lift to prove and `diagnose` a genuine
routing-miss-vs-description case to classify.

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
