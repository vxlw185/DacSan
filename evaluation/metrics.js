function retrievalMetrics(testCase, hits) {
  const ids = [...new Set(hits.map(h => h.productId).filter(id => id != null))];
  const relevant = new Set(testCase.relevantIds);
  const required = testCase.requiredIds;
  const matches = ids.filter(id => relevant.has(id)).length;
  const expectedEmpty = relevant.size === 0;
  return {
    hit: expectedEmpty ? null : Number(matches > 0),
    precision: expectedEmpty ? null : (hits.length ? matches / hits.length : 0),
    requiredRecall: required?.length ? required.filter(id => ids.includes(id)).length / required.length : null,
    noContextCorrect: expectedEmpty ? Number(hits.length === 0) : null,
  };
}
function mean(values) {
  const valid = values.filter(v => typeof v === "number" && Number.isFinite(v));
  return { value: valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null, count: valid.length };
}
function percentile(values, p) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] : null;
}
module.exports = { retrievalMetrics, mean, percentile };
