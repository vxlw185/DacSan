const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { rubric, calculateScore, validateRatings } = require("../evaluation/scoring");
const { buildScorecards } = require("../evaluation/score");

test("weighted rubric sums to 100; perfect and zero scores have exact endpoints", () => {
  assert.equal(rubric.criteria.reduce((s, c) => s + c.weight, 0), 100);
  assert.equal(calculateScore([{ scores: [4,4,4,4,4,4] }]).total, 100);
  assert.equal(calculateScore([{ scores: [0,0,0,0,0,0] }]).total, 0);
  assert.equal(calculateScore([{ scores: [2,2,2,2,2,2] }]).total, 50);
});

test("N/A is excluded from its denominator, not converted to full credit", () => {
  const result = calculateScore([{ scores: [4,4,4,4,null,4] }, { scores: [4,4,4,4,0,4] }]);
  assert.equal(result.criteria[4].count, 1);
  assert.equal(result.criteria[4].mean, 0);
  assert.equal(result.total, 90);
  assert.equal(calculateScore([{ scores: [null,null,null,null,null,null] }]).total, null);
});

test("invalid, duplicate and unexplained grades are rejected", () => {
  const order = rubric.criteria.map(c => c.id);
  assert.throws(() => validateRatings([{ caseId: "a", scores: [5,4,4,4,4,4], notes: "x" }], order), /0..4/);
  assert.throws(() => validateRatings([{ caseId: "a", scores: [4,4,4,4,4,4], notes: "" }], order), /lý do/);
  const row = { caseId: "a", scores: [4,4,4,4,4,4], notes: "Đã chấm" };
  assert.throws(() => validateRatings([row, row], order), /Trùng/);
  assert.throws(() => calculateScore([{ scores: [4,4,4,4,4,4], criticalFlags: ["unknown"] }]), /Critical flag/);
});

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dacsan-score-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ kind: "end_to_end", split: "dev", datasetSha256: "dataset", catalogSha256: "catalog", config: { temperature: 0.3, maxTokens: 1024 } }));
  const record = { caseId: "a", model: "model-a", run: 1, question: "Giá?", reply: "1 VND [SP:1]", evaluation: { messages: [{ role: "user", content: "Giá?" }] }, metrics: { provider: "mock", latencyMs: 200 } };
  const write = rows => fs.writeFileSync(path.join(dir, "records.jsonl"), rows.map(JSON.stringify).join("\n"));
  write([record, { ...record, model: "model-b" }, { ...record, caseId: "fallback", metrics: { provider: "none", latencyMs: 0 } }]);
  const pack = { rubricVersion: rubric.version, reviewer: { name: "Test", status: "provisional" }, criteriaOrder: rubric.criteria.map(c => c.id),
    variants: ["model-a", "model-b"].map(model => ({ id: model, label: model, runDir: dir, model, target: "raw", cohort: "model_calls", column: "grade" })),
    ratings: [{ caseId: "a", grade: [4,4,4,4,4,4], notes: "Đã đối chiếu" }] };
  return { pack, record, write };
}

test("model-only cohort excludes fallback and compares models only with equal prompts", t => {
  const { pack, record, write } = fixture(t);
  let cards = buildScorecards(pack);
  assert.equal(cards[0].eligible, 1);
  assert.equal(cards[0].operations.fallbackCases, 1);
  assert.equal(cards[0].comparisonKey, cards[1].comparisonKey);
  write([record, { ...record, model: "model-b", evaluation: { messages: [{ role: "user", content: "Different prompt" }] } }]);
  cards = buildScorecards(pack);
  assert.notEqual(cards[0].comparisonKey, cards[1].comparisonKey);
});

test("unreviewed replies and execution errors cannot produce a published full score", t => {
  const { pack, record, write } = fixture(t);
  pack.ratings = [];
  assert.equal(buildScorecards(pack)[0].total, null);
  assert.equal(buildScorecards(pack)[0].complete, false);
  write([{ ...record, error: { code: "TIMEOUT" }, metrics: null }, { ...record, model: "model-b" }]);
  assert.equal(buildScorecards(pack)[0].errors, 1);
  assert.equal(buildScorecards(pack)[0].total, null);
});

test("critical flags remain visible even with otherwise perfect numerical grades", t => {
  const { pack } = fixture(t);
  pack.ratings[0].criticalFlags = { grade: ["unsafe_allergen_assurance"] };
  const card = buildScorecards(pack)[0];
  assert.equal(card.total, 100);
  assert.ok(card.caution.includes("Không đạt cổng lỗi nghiêm trọng"));
  assert.equal(card.strictPassCount, 0);
});

test("source fingerprints reject changed answers instead of reusing old grades", t => {
  const { pack } = fixture(t);
  pack.variants[0].recordsSha256 = "outdated-source-fingerprint";
  assert.throws(() => buildScorecards(pack), /đã thay đổi/);
});

test("all-null template is unreviewed, not a free perfect score", t => {
  const { pack } = fixture(t);
  pack.ratings[0].grade = [null,null,null,null,null,null];
  const card = buildScorecards(pack)[0];
  assert.equal(card.graded, 0);
  assert.equal(card.total, null);
});
