import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, columns, parseAnswer, skillById } from '../js/skills.js';
import { Session, bestFixedQuiz, compile, diagnose, makeRng, retryItems } from '../js/engine.js';
import en from '../js/text.en.js';
import fr from '../js/text.fr.js';

test('subtraction bugs give the answers described in the literature', () => {
  assert.equal(columns(103, 45, 'borrow-from-zero').answer, 158);     // Brown & VanLehn
  assert.equal(columns(904, 7, 'borrow-across-zero').answer, 807);
  assert.equal(columns(178, 59, 'quit-when-blank').answer, 19);
  assert.equal(columns(253, 118, 'smaller-from-larger').answer, 145);
  assert.equal(columns(143, 28, 'no-decrement').answer, 125);
  assert.equal(columns(140, 21, 'zero-gives-bottom').answer, 121);
  assert.equal(columns(140, 21, 'zero-gives-zero').answer, 120);
});

test('without a bug, the column method is right', () => {
  const rng = makeRng(5);
  for (let k = 0; k < 5000; k++) {
    const a = 10 + Math.floor(rng() * 990);
    const b = 1 + Math.floor(rng() * (a - 1));
    assert.equal(columns(a, b).answer, a - b, `${a} - ${b}`);
  }
});

test('the seven answers on the home page are seven different numbers', () => {
  const said = skillById('subtraction').rules.map((r) => r.apply({ a: 503, b: 47 }));
  const seven = [544, 566, 556, 366, 466, 56, 550].map(String);
  for (const v of seven) assert.ok(said.includes(v), v);
  assert.equal(new Set(seven).size, 7);
});

for (const skill of SKILLS) {
  const { hyps, table } = compile(skill);

  test(`${skill.id}: any two rules can be told apart`, () => {
    for (let a = 0; a < hyps.length; a++) for (let b = a + 1; b < hyps.length; b++) {
      if (a === 1 || b === 1) continue;
      const n = table.filter((r) => r.codes[a] >= 0 && r.codes[b] >= 0 && r.codes[a] !== r.codes[b]).length;
      assert.ok(n >= 8, `${hyps[a].id} / ${hyps[b].id}: ${n}`);
    }
  });

  test(`${skill.id}: a rule followed without a slip is always found`, () => {
    const rng = makeRng(9);
    for (let h = 0; h < hyps.length; h++) {
      if (h === 1) continue;
      for (let k = 0; k < 40; k++) {
        const s = new Session(skill, { rng });
        let v = null;
        while (!v) {
          s.next();
          const row = table[s.current];
          v = s.answer(row.outcomes[Math.max(0, row.codes[h])]);
        }
        assert.equal(v.type === 'rule' ? v.rule.id : v.type, h === 0 ? 'solid' : hyps[h].id);
        if (h > 1) {
          const again = retryItems(s, v.rule, 3);
          assert.equal(again.length, 3);
          for (const r of again) assert.notEqual(r.right, r.old);
        }
      }
    }
  });

  test(`${skill.id}: the working shown ends with the rule's answer`, () => {
    for (const rule of skill.rules) {
      for (const row of table) {
        const said = rule.apply(row.item);
        if (said === null || said === row.right || (skill.id === 'subtraction' && rule.id !== 'add-instead')) continue;
        const last = rule.lines(row.item).at(-1);
        const tail = last.split(/[=→] ?/).at(-1).trim();
        if (rule.id === 'longer-is-larger') continue;                 // shows why, not the answer
        assert.equal(parseAnswer(skill, tail), said, `${rule.id}: ${skill.text(row.item)} → ${last}`);
      }
    }
  });

  test(`${skill.id}: the right working ends with the right answer`, () => {
    for (const row of table) {
      const last = skill.solve(row.item).at(-1);
      if (skill.id === 'subtraction') continue;
      const tail = row.item.t === 'cmp' ? last.split('>')[0] : last.split('=').at(-1);
      assert.equal(parseAnswer(skill, tail), row.right, `${skill.text(row.item)}: ${last}`);
    }
  });

  test(`${skill.id}: the paper quiz tests every rule at least twice`, () => {
    for (const seed of [1, 2, 3, 4]) {
      const quiz = bestFixedQuiz(skill, undefined, seed);
      assert.equal(new Set(quiz).size, quiz.length);
      for (let h = 2; h < hyps.length; h++) {
        const n = quiz.filter((i) => table[i].codes[h] > 0).length;
        assert.ok(n >= 2, `version ${seed}, ${hyps[h].id}: ${n}`);
        const answers = quiz.map((i) => table[i].outcomes[Math.max(0, table[i].codes[h])]);
        const v = diagnose(skill, quiz, answers);
        assert.equal(v.rule?.id, hyps[h].id, `version ${seed}, ${hyps[h].id}`);
      }
    }
  });

  test(`${skill.id}: every rule has its texts in both languages`, () => {
    for (const T of [en, fr]) {
      assert.ok(T.skills[skill.id].title);
      for (const r of skill.rules) for (const f of ['say', 'why', 'fix', 'teach']) {
        assert.ok(T.rules[r.id][f].length > 8, `${T.lang} ${r.id} ${f}`);
      }
    }
  });
}

test('answers are read the way people type them', () => {
  assert.equal(parseAnswer(skillById('negatives'), '−5'), '-5');
  assert.equal(parseAnswer(skillById('decimals'), '0,62'), '0.62');
  assert.equal(parseAnswer(skillById('decimals'), '2.50'), '2.5');
  assert.equal(parseAnswer(skillById('fractions'), '4/10'), '2/5');
  assert.equal(parseAnswer(skillById('fractions'), '1/0'), undefined);
  assert.equal(parseAnswer(skillById('subtraction'), ''), undefined);
  assert.equal(parseAnswer(skillById('subtraction'), 'abc'), undefined);
});
