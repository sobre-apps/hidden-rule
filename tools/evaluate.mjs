// Simulated students: does the engine find the rule they follow?
//   node tools/evaluate.mjs [students per rule] [slip rate]
// Every student follows one wrong rule, but slips on some answers. A slip is an
// off-by-one, an off-by-ten or another rule's answer, which is harsher than
// what the engine assumes. Results are written to docs/evaluation.json
// (everything) and js/evaluation.js (the totals shown on the page).

import { writeFileSync } from 'node:fs';
import { SKILLS } from '../js/skills.js';
import { PAPER_SIZE, Session, bestFixedQuiz, compile, diagnose, makeRng } from '../js/engine.js';

const PER_RULE = Number(process.argv[2] ?? 400);
const SLIP = Number(process.argv[3] ?? 0.1);
const rng = makeRng(2026);
const pick = (list) => list[Math.floor(rng() * list.length)];

function slipAnswer(row, wanted) {
  if (row.choices) return row.outcomes.find((o) => o !== wanted) ?? wanted;
  const others = row.outcomes.filter((o) => o !== wanted);
  if (others.length && rng() < 0.4) return pick(others);
  if (wanted.includes('/')) {
    const [n, d] = wanted.split('/').map(Number);
    return `${n + 1}/${d}`;
  }
  return String(Math.round((Number(wanted) + pick([1, -1, 10, -10])) * 1e6) / 1e6);
}

function pupil(h) {
  return (row) => {
    if (h === 1) return rng() < 0.3 ? row.right : slipAnswer(row, row.right);      // guesses
    const code = row.codes[h] < 0 ? 0 : row.codes[h];
    const wanted = row.outcomes[code];
    return rng() < SLIP ? slipAnswer(row, wanted) : wanted;
  };
}

const blank = () => ({ n: 0, right: 0, wrong: 0, none: 0, questions: 0 });
function score(cell, verdict, id, questions) {
  cell.n++;
  cell.questions += questions;
  const said = verdict.type === 'rule' ? verdict.rule.id : verdict.type === 'solid' ? 'correct' : 'no-rule';
  if (said === id) cell.right++;
  else if (verdict.type === 'rule') cell.wrong++;     // another rule was named
  else cell.none++;                                   // no rule was named
}

const result = { studentsPerRule: PER_RULE, slip: SLIP, skills: {} };
const total = { adaptive: blank(), paper: blank(), random: blank() };
const sound = { adaptive: blank(), paper: blank() };
const guess = { adaptive: blank(), paper: blank() };

for (const skill of SKILLS) {
  const { hyps, table } = compile(skill);
  const out = (result.skills[skill.id] = { rules: {} });
  const QUIZ = skill.paperSize ?? PAPER_SIZE;
  const quizzes = [1, 2, 3, 4].map((seed) => bestFixedQuiz(skill, QUIZ, seed));
  hyps.forEach((hyp, h) => {
    const cells = { adaptive: blank(), paper: blank(), random: blank() };
    for (let k = 0; k < PER_RULE; k++) {
      const answer = pupil(h);
      const session = new Session(skill, { rng });
      let verdict = null;
      while (!verdict) {
        session.next();
        verdict = session.answer(answer(table[session.current]));
      }
      score(cells.adaptive, verdict, hyp.id, session.asked.length);

      const paper = quizzes[k % 4];
      score(cells.paper, diagnose(skill, paper, paper.map((i) => answer(table[i]))), hyp.id, QUIZ);

      const loose = new Set();
      while (loose.size < QUIZ) loose.add(Math.floor(rng() * table.length));
      const items = [...loose];
      score(cells.random, diagnose(skill, items, items.map((i) => answer(table[i]))), hyp.id, QUIZ);
    }
    out.rules[hyp.id] = Object.fromEntries(Object.entries(cells).map(([name, c]) => [name, {
      found: +(c.right / c.n).toFixed(3), wrong: +(c.wrong / c.n).toFixed(3), questions: +(c.questions / c.n).toFixed(1),
    }]));
    const into = h === 0 ? sound : h === 1 ? guess : total;
    for (const name of Object.keys(into)) for (const f of Object.keys(into[name])) into[name][f] += cells[name][f];
  });
}
const pct = (c) => ({ students: c.n, found: +(c.right / c.n).toFixed(3), wrongRule: +(c.wrong / c.n).toFixed(3), noVerdict: +(c.none / c.n).toFixed(3), questions: +(c.questions / c.n).toFixed(2) });
result.withRule = Object.fromEntries(Object.entries(total).map(([k, c]) => [k, pct(c)]));
result.soundStudents = Object.fromEntries(Object.entries(sound).map(([k, c]) => [k, pct(c)]));
result.guessingStudents = Object.fromEntries(Object.entries(guess).map(([k, c]) => [k, pct(c)]));
if (process.argv[4] !== '--dry') {
  writeFileSync(new URL('../docs/evaluation.json', import.meta.url), `${JSON.stringify(result, null, 1)}\n`);
  const { skills, ...summary } = result;           // the page only shows the totals
  writeFileSync(new URL('../js/evaluation.js', import.meta.url), `// Written by tools/evaluate.mjs\nexport default ${JSON.stringify(summary, null, 2)};\n`);
}
console.log(JSON.stringify({ withRule: result.withRule, soundStudents: result.soundStudents, guessingStudents: result.guessingStudents }, null, 1));
for (const [id, s] of Object.entries(result.skills)) console.log(id, Object.entries(s.rules).map(([r, c]) => `${r} ${c.adaptive.found}/${c.adaptive.wrong} (${c.adaptive.questions}q) paper ${c.paper.found} random ${c.random.found}`).join('\n   '));
