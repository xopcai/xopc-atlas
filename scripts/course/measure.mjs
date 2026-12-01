export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function recomputeBenchmark(samples) {
  const paired = Map.groupBy(samples, row => `${row.caseId}/${row.repeat}`);
  const deltas = [...paired.values()].map(pair => {
    const [a, b] = ['A', 'B'].map(arm => pair.find(row => row.arm === arm));
    if (pair.length !== 2 || !a || !b) throw new Error('Each case and repeat must have one A and one B measurement.');
    return b.foregroundMs - a.foregroundMs;
  });
  return {
    pairs: paired.size,
    pairedForegroundMsDeltaMedian: Math.round(median(deltas)),
    arms: Object.fromEntries(['A', 'B'].map(arm => {
      const rows = samples.filter(row => row.arm === arm);
      return [arm, {
        strictToolBehavior: rows.filter(row => row.toolPass).length,
        language: rows.filter(row => row.languagePass).length,
        foregroundP50Ms: Math.round(median(rows.map(row => row.foregroundMs))),
        foregroundInput: rows.reduce((total, row) => total + row.foregroundInput, 0),
        overallTokens: rows.reduce((total, row) => total + row.foregroundTokens + row.routerTokens, 0),
      }];
    })),
  };
}
