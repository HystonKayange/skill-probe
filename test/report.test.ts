import test from "node:test";
import assert from "node:assert/strict";
import { renderTable, renderMarkdown } from "../src/report.ts";
import type { AuditResult } from "../src/eval.ts";

const audit: AuditResult = {
  runtime: "claude-code", model: "(runtime default)", threshold: 0.7,
  totalCost: 0.49,
  counts: { pass: 1, fail: 1, inconclusive: 0, error: 0 },
  exitCode: 1,
  cases: [
    {
      prompt: "write a greeting", expected: "greeter",
      stats: { hits: 9, n: 9, errors: 0, dist: { greeter: 9 }, totalCost: 0.2 },
      reliability: { pHat: 1, ciLow: 0.7, ciHigh: 1, k: 9, conf: 0.95 },
      theft: [], decision: "above", verdict: "pass",
    },
    {
      prompt: "welcome the new hire", expected: "welcomer",
      stats: { hits: 2, n: 9, errors: 0, dist: { greeter: 7, welcomer: 2 }, totalCost: 0.2 },
      reliability: { pHat: 0.22, ciLow: 0.06, ciHigh: 0.55, k: 9, conf: 0.95 },
      theft: ["greeter"], decision: "below", verdict: "fail",
    },
  ],
};

test("renderTable shows cost by default, hides it with showCost:false", () => {
  assert.match(renderTable(audit), /cost \$0\.4900/);
  assert.doesNotMatch(renderTable(audit, { showCost: false }), /cost \$/);
});

test("renderTable surfaces trigger-theft", () => {
  assert.match(renderTable(audit), /trigger-theft by: greeter/);
});

test("renderMarkdown produces a table with verdicts + CI, honors no-cost", () => {
  const md = renderMarkdown(audit);
  assert.match(md, /\| Verdict \| Skill \| Reliability/);
  assert.match(md, /✅ pass/);
  assert.match(md, /❌ fail/);
  assert.match(md, /100% \[70%, 100%\]/);
  assert.match(md, /trigger-theft by greeter/);
  assert.match(md, /cost \$0\.4900/);
  assert.doesNotMatch(renderMarkdown(audit, { showCost: false }), /cost \$/);
});

test("renderMarkdown CI label reflects the actual confidence, not hardcoded 95%", () => {
  assert.match(renderMarkdown(audit), /Reliability \(95% CI\)/);
  const a99 = { ...audit, cases: audit.cases.map((c) => ({ ...c, reliability: { ...c.reliability, conf: 0.99 } })) };
  assert.match(renderMarkdown(a99), /Reliability \(99% CI\)/);
  assert.doesNotMatch(renderMarkdown(a99), /95% CI/);
});

const preempted: AuditResult = {
  ...audit,
  cases: [{
    prompt: "update the changelog", expected: "changelog-updater",
    stats: { hits: 0, n: 5, errors: 0, dist: { None: 5 }, totalCost: 0.1, preempted: 5 },
    reliability: { pHat: 0, ciLow: 0, ciHigh: 0.43, k: 5, conf: 0.95 },
    theft: [], decision: "below", verdict: "fail",
  }],
};

test("the preemption hint suggests --max-turns 2 only when the run used one turn", () => {
  const one = renderTable({
    ...preempted,
    manifest: { ...preempted.manifest, environment: { userConfig: false, maxTurns: 1 } },
  });
  assert.match(one, /try --max-turns 2/);
});

test("the preemption hint does not advise a turn budget the run already used", () => {
  const two = renderTable({
    ...preempted,
    manifest: { ...preempted.manifest, environment: { userConfig: false, maxTurns: 2 } },
  });
  assert.doesNotMatch(two, /try --max-turns 2/);
  assert.match(two, /may still be under-counted at --max-turns 2/);
});

test("renderMarkdown reports preemption in the notes column", () => {
  const md = renderMarkdown({
    ...preempted,
    manifest: { ...preempted.manifest, environment: { userConfig: false, maxTurns: 1 } },
  });
  assert.match(md, /5\/5 preempted by tool-use \(try --max-turns 2\)/);
});

test("renderMarkdown notes stack instead of hiding each other", () => {
  const md = renderMarkdown({
    ...preempted,
    cases: [{
      ...preempted.cases[0]!,
      stats: { hits: 2, n: 9, errors: 0, dist: { greeter: 4, None: 3, "changelog-updater": 2 }, totalCost: 0.2, preempted: 3 },
      reliability: { pHat: 0.22, ciLow: 0.06, ciHigh: 0.55, k: 9, conf: 0.95 },
      theft: ["greeter"], decision: "undecided", verdict: "inconclusive",
    }],
    manifest: { ...preempted.manifest, environment: { userConfig: false, maxTurns: 2 } },
  });
  assert.match(md, /trigger-theft by greeter 4\/9/);
  assert.match(md, /3\/9 preempted by tool-use at --max-turns 2/);
  assert.match(md, /need k≥\d+ to certify/);
});
