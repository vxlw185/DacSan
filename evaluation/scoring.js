const rubric = require("./rubric.json");

function calculateScore(ratings) {
  if (!ratings.length) return { total: null, criteria: [], criticalFlags: [] };
  const criteria = rubric.criteria.map((criterion, index) => {
    const values = ratings.map(r => r.scores[index]).filter(value => value !== null);
    if (values.some(value => !Number.isInteger(value) || value < 0 || value > 4)) throw new Error("Điểm phải là số nguyên 0..4 hoặc null (N/A)");
    const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
    return { ...criterion, count: values.length, mean, points: mean === null ? null : mean / 4 * criterion.weight };
  });
  const criticalFlags = [...new Set(ratings.flatMap(r => r.criticalFlags || []))];
  if (criticalFlags.some(flag => !rubric.criticalFlags.includes(flag))) throw new Error("Critical flag không có trong rubric");
  return { total: criteria.every(c => c.points !== null) ? criteria.reduce((sum, c) => sum + c.points, 0) : null,
    criteria, criticalFlags };
}

function validateRatings(ratings, order) {
  if (JSON.stringify(order) !== JSON.stringify(rubric.criteria.map(c => c.id))) throw new Error("Sai thứ tự tiêu chí chấm điểm");
  const keys = new Set();
  for (const row of ratings) {
    const key = `${row.caseId}:${row.attempt || 1}`;
    if (keys.has(key)) throw new Error(`Trùng phiếu chấm ${key}`);
    keys.add(key);
    if (!Array.isArray(row.scores) || row.scores.length !== rubric.criteria.length) throw new Error(`Thiếu tiêu chí ở ${key}`);
    if (!row.notes?.trim()) throw new Error(`Thiếu lý do chấm/N/A ở ${key}`);
    calculateScore([row]);
  }
}

module.exports = { rubric, calculateScore, validateRatings };
