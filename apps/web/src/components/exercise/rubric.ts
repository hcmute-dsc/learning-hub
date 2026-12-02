/**
 * Share of each rubric criterion in the total weight, as whole percents summing to 100
 * via the largest-remainder (Hamilton) method (learning-hub#206), for the project rubric
 * table (ProjectPanel.tsx). Weights are relative numbers in the content repo, so "2, 1, 1"
 * reads as "50%, 25%, 25%". A rubric without weight gives zeros.
 */
export function rubricShares(rubric: { weight: number }[]): number[] {
  const weights = rubric.map((row) => Math.max(0, row.weight));
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total === 0) return weights.map(() => 0);

  const exact = weights.map((w) => (w / total) * 100);
  const shares = exact.map((v) => Math.floor(v));
  let remainder = 100 - shares.reduce((sum, v) => sum + v, 0);

  // Distribute leftover percentage points to the rows with the largest fractional parts
  // (ties broken by larger weight, then earlier row for determinism).
  const order = exact
    .map((v, index) => ({ index, frac: v - shares[index], weight: weights[index] }))
    .sort((a, b) => b.frac - a.frac || b.weight - a.weight || a.index - b.index);
  for (let i = 0; i < remainder; i++) {
    shares[order[i].index] += 1;
  }
  return shares;
}
