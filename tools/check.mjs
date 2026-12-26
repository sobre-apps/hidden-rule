import { SKILLS } from '../js/skills.js';
import { compile } from '../js/engine.js';
for (const s of SKILLS) {
  const { hyps, table } = compile(s);
  console.log(`\n${s.id}: ${table.length} problems, ${s.rules.length} rules`);
  for (let a = 0; a < hyps.length; a++) for (let b = a + 1; b < hyps.length; b++) {
    if (a === 1 || b === 1) continue;
    const n = table.filter((r) => r.codes[a] >= 0 && r.codes[b] >= 0 && r.codes[a] !== r.codes[b]).length;
    if (n < 8) console.log('  hard to separate:', hyps[a].id, '/', hyps[b].id, n);
  }
  for (const r of s.rules) {
    const row = table.find((t) => { const k = hyps.findIndex((h) => h.id === r.id); return t.codes[k] > 0; });
    console.log('  ', r.id.padEnd(22), s.text(row.item).padEnd(16), 'right', row.right.padEnd(7), 'rule', r.apply(row.item).padEnd(7), '|', r.lines(row.item).join(' ; '), '| ok:', s.solve(row.item).join(' ; '));
  }
}
