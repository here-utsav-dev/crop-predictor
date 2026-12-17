import model from './model/model.js';

function softmax(scores) {
  const max = Math.max(...scores);
  const exp = scores.map(v => Math.exp(v - max));
  const total = exp.reduce((a, b) => a + b, 0);
  return exp.map(v => v / total);
}

function leaf(node, row) {
  while (node.l === undefined) {
    const v = row[node.f];
    const goYes = Number.isFinite(v) ? v < node.t : node.m === 1;
    node = goYes ? node.y : node.n;
  }
  return node.l;
}

export function predictProbabilities(values) {
  const row = model.features.map(feature => {
    const v = values[feature];
    if (!Number.isFinite(v)) throw new Error(`Invalid feature: ${feature}`);
    return v;
  });
  const scores = model.labels.map((_, c) => model.trees[c].reduce((s, tree) => s + leaf(tree, row), model.base_score ?? 0.5));
  return softmax(scores);
}

export function predictCrops(values, limit = 5) {
  return predictProbabilities(values)
    .map((score, i) => ({ crop: model.labels[i], score }))
    .sort((a, b) => b.score - a.score).slice(0, limit)
    .map(({ crop, score }) => ({ crop, score: Number(score.toFixed(4)) }));
}
// at least half the year's rain. Months arrive in January–December order.
