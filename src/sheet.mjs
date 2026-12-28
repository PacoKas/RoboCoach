// The judge's sheet as plain text.
const REASONS = {
  not_allowed: 'The program uses something a real hub does not have, so it was not run.',
  score_mismatch: 'The reported score does not match the pieces on the mat.',
  endless_loop: 'The program got stuck in a loop that never waits or moves.',
  too_slow: 'The run took too long and was stopped.',
};

export function text(s) {
  if (!s.valid) return ['INVALID RUN: ' + REASONS[s.reason], ...(s.blocked ?? []).map(b => `  ${b.file}, line ${b.line}: ${b.what}`)].join('\n');
  const out = [`SCORE ${s.total} / ${s.max}   time ${s.time_s.toFixed(1)} s`];
  if (s.error) out.push('Program error: ' + s.error);
  for (const m of s.missions) out.push(`  ${String(m.points).padStart(3)} / ${String(m.max).padEnd(3)}  ${m.name}`);
  const tried = s.lost.filter(l => l.touched);
  if (tried.length) out.push('Where points were lost:');
  for (const l of tried) out.push(`  ${l.name}: ${l.points} of ${l.max}${l.line ? `, line ${l.line}` : ''}. ${l.what} ${l.because}`.trimEnd());
  const rest = s.lost.filter(l => !l.touched);
  if (rest.length) out.push('Not attempted: ' + rest.map(l => l.name).join(', '));
  return out.join('\n');
}
