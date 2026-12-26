// Hidden Rule: the diagnosis engine.
//
// A student who gets an answer wrong is often following a rule that is wrong.
// Here every such rule is a small function: problem in, answer out. The engine
// compares the student's answers with what each rule would have answered, keeps a
// probability for each rule (Bayes), and always asks the question that will
// tell the remaining rules apart best.
//
// There is no AI model and no network call in this file.

export const SLIP = 0.1;          // chance of a slip even when a student follows a rule
export const MAX_QUESTIONS = 9;
export const PAPER_SIZE = 8;
export const CORRECT = 'correct'; // the student follows the right method
export const NO_RULE = 'no-rule'; // the answers follow no rule we know

// We only name a rule when all of this is true:
const SURE = 0.92;                // it is this likely,
const MIN_HITS = 3;               // it gives exactly the student's wrong answer 3 times (2 on paper),
const MIN_SHARE = 0.6;            // and it explains most of the wrong answers.

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Prepares a skill once: what would each rule answer to each problem?
// table[i].codes[h] is the outcome number that hypothesis h predicts for
// problem i, or -1 when the hypothesis predicts nothing in particular.
export function compile(skill) {
  if (skill.compiled) return skill.compiled;
  const total = skill.rules.reduce((sum, r) => sum + (r.weight ?? 1), 0);
  const hyps = [
    { id: CORRECT, prior: 0.35 },
    { id: NO_RULE, prior: 0.1 },
    ...skill.rules.map((r) => ({ id: r.id, prior: (0.55 * (r.weight ?? 1)) / total, rule: r })),
  ];
  const table = skill.pool().map((item) => {
    const outcomes = [];
    const code = (answer) => {
      if (answer === null || answer === undefined) return -1;
      const k = outcomes.indexOf(answer);
      return k >= 0 ? k : outcomes.push(answer) - 1;
    };
    const right = skill.correct(item);
    const codes = hyps.map((h) => {
      if (h.id === CORRECT) return code(right);
      if (h.id === NO_RULE) return -1;
      return code(h.rule.apply(item));
    });
    return { item, right, outcomes, codes, choices: skill.choices?.(item) ?? 0 };
  });
  return (skill.compiled = { hyps, table });
}

// P(answer | hypothesis). `code` is the outcome number, or -1 for an answer
// that no hypothesis predicts.
function likelihood(row, h, code, slip) {
  const predicted = row.codes[h];
  if (h === 1) {                                   // no rule: anything can happen
    if (row.choices) return 1 / row.choices;
    return code === 0 ? 0.15 : 0.04;
  }
  if (predicted < 0) return 0.05;                  // this rule says nothing here
  if (predicted === code) return 1 - slip;
  return row.choices ? slip / (row.choices - 1) : slip * 0.1;
}

function entropy(p) {
  let e = 0;
  for (const x of p) if (x > 1e-12) e -= x * Math.log2(x);
  return e;
}

// How much would the answer to this problem teach us, on average (in bits)?
export function expectedGain(row, p, slip = SLIP) {
  const n = p.length;
  const before = entropy(p);
  const rest = new Float64Array(n).fill(1);
  const post = new Float64Array(n);
  let after = 0;
  for (let code = 0; code <= row.outcomes.length; code++) {
    const other = code === row.outcomes.length;    // an answer nobody predicts
    if (other && row.choices) break;
    let sum = 0;
    for (let h = 0; h < n; h++) {
      const l = other ? Math.max(0, rest[h]) : likelihood(row, h, code, slip);
      if (!other) rest[h] -= l;
      post[h] = p[h] * l;
      sum += post[h];
    }
    if (sum <= 1e-12) continue;
    let e = 0;
    for (let h = 0; h < n; h++) {
      const x = post[h] / sum;
      if (x > 1e-12) e -= x * Math.log2(x);
    }
    after += sum * e;
  }
  return before - after;
}

export class Session {
  constructor(skill, { rng = Math.random, slip = SLIP, max = MAX_QUESTIONS } = {}) {
    this.skill = skill;
    this.rng = rng;
    this.slip = slip;
    this.max = max;
    const { hyps, table } = compile(skill);
    this.hyps = hyps;
    this.table = table;
    this.p = hyps.map((h) => h.prior);
    this.asked = [];               // { row, answer, code }
    this.used = new Set();
  }

  // Picks the problem that separates the remaining rules best.
  next() {
    let best = [];
    let top = -1;
    const size = this.table.length;
    const start = Math.floor(this.rng() * size);
    const step = size > 180 ? size / 180 : 1;      // looking at 180 problems is enough
    const h = this.p.indexOf(Math.max(...this.p));  // the leading suspect, if it is a rule,
    const confirm = h > 1 && this.p[h] > 0.9;       // must be tested where it goes wrong
    for (let k = 0; k < Math.min(size, 180); k++) {
      const i = Math.floor(start + k * step) % size;
      if (this.used.has(i)) continue;
      const row = this.table[i];
      const gain = expectedGain(row, this.p, this.slip) - 0.004 * (row.item.effort ?? 0)
        + (confirm && row.codes[h] > 0 ? 1 : 0);
      if (gain > top + 0.02) { top = gain; best = [i]; }
      else if (gain > top - 0.02) best.push(i);
    }
    const pick = best[Math.floor(this.rng() * best.length)];
    this.current = pick;
    return this.table[pick].item;
  }

  // Records an answer (a canonical string, or null for "I don't know").
  answer(value) {
    const row = this.table[this.current];
    this.used.add(this.current);
    this.asked.push({ row, answer: value });
    if (value !== null) {
      const code = row.outcomes.indexOf(value);
      let sum = 0;
      for (let h = 0; h < this.p.length; h++) {
        this.p[h] *= likelihood(row, h, code, this.slip);
        sum += this.p[h];
      }
      for (let h = 0; h < this.p.length; h++) this.p[h] /= sum;
    }
    return this.verdict();
  }

  // The rules that are still possible, as a list of true/false.
  alive() {
    return this.hyps.slice(2).map((_, k) => this.p[k + 2] >= 0.01);
  }

  verdict() {
    return decide(this.hyps, this.p, this.asked, { max: this.max });
  }
}

export function decide(hyps, p, asked, { max = MAX_QUESTIONS, paper = false } = {}) {
  let h = 0;
  for (let k = 1; k < p.length; k++) if (p[k] > p[h]) h = k;
  const answered = asked.filter((q) => q.answer !== null).length;
  const wrong = asked.filter((q) => q.answer !== null && q.answer !== q.row.right);
  const hits = h > 1
    ? wrong.filter((q) => q.row.outcomes[q.row.codes[h]] === q.answer).length
    : 0;
  const base = { p: p[h], hits, wrong: wrong.length, answered, asked: asked.length };
  const last = paper || asked.length >= max;
  const enough = hits >= (last ? 2 : MIN_HITS) && hits >= MIN_SHARE * wrong.length;
  if (h > 1 && enough && p[h] >= (last ? 0.7 : SURE)) {
    return { type: 'rule', rule: hyps[h].rule, ...base };
  }
  const few = wrong.length <= answered / 4;          // a slip or two is not a method
  if (h === 0 && few && answered >= 4 && p[0] >= (last ? 0.6 : 0.9)) return { type: 'solid', ...base };
  if (h === 1 && answered >= 6 && p[1] >= 0.6) return { type: 'none', ...base };
  return last ? { type: 'none', ...base } : null;
}

// For a paper quiz: all the answers are known at once.
export function diagnose(skill, items, answers, slip = SLIP) {
  const { hyps, table } = compile(skill);
  const p = hyps.map((h) => h.prior);
  const asked = [];
  items.forEach((index, k) => {
    const row = table[index];
    const answer = answers[k] ?? null;
    asked.push({ row, answer });
    if (answer === null) return;
    const code = row.outcomes.indexOf(answer);
    for (let h = 0; h < p.length; h++) p[h] *= likelihood(row, h, code, slip);
  });
  const sum = p.reduce((a, b) => a + b, 0);
  for (let h = 0; h < p.length; h++) p[h] /= sum;
  return { ...decide(hyps, p, asked, { paper: true }), asked, probabilities: p };
}

// Chooses the few problems that, together, tell the rules apart best.
// Used to print a paper quiz: `seed` gives another version of the same quiz.
// Every rule should go wrong on at least two problems, and any two rules should
// disagree at least once.
const RIGHT = [1, 0.95, 0.2, 0.05];          // rule against the right method
const OTHER = [1, 0.7, 0.25, 0.05];           // rule against another rule
export function bestFixedQuiz(skill, size = skill.paperSize ?? PAPER_SIZE, seed = 1) {
  const { hyps, table } = compile(skill);
  const rng = makeRng(seed);
  const n = hyps.length;
  const count = new Uint8Array(n * n);
  const chosen = [];
  const apart = (row, a, b) => row.codes[a] >= 0 && row.codes[b] >= 0 && row.codes[a] !== row.codes[b];
  for (let k = 0; k < size; k++) {
    let best = -1;
    let top = -1;
    table.forEach((row, i) => {
      if (chosen.includes(i)) return;
      let score = rng() * 0.6 - 0.2 * (row.item.effort ?? 0);
      for (let a = 0; a < n; a++) {
        for (let b = a + 1; b < n; b++) {
          if (a === 1 || b === 1 || !apart(row, a, b)) continue;
          score += (a === 0 ? 5 * (RIGHT[count[b]] ?? 0) : OTHER[count[a * n + b]] ?? 0);
        }
      }
      if (score > top) { top = score; best = i; }
    });
    chosen.push(best);
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) if (a !== 1 && b !== 1 && apart(table[best], a, b)) count[a * n + b]++;
    }
  }
  return chosen;
}

// After the explanation: problems where the old rule gives a wrong answer.
export function retryItems(session, rule, count = 3) {
  const h = session.hyps.findIndex((x) => x.id === rule.id);
  const all = session.table
    .map((row, i) => ({ row, i }))
    .filter(({ row, i }) => !session.used.has(i) && row.codes[h] >= 0 && row.codes[h] !== row.codes[0])
    .map((x) => ({ ...x, key: (x.row.item.effort ?? 0) + session.rng() * 0.9 }))
    .sort((a, b) => a.key - b.key)
    .slice(0, count);
  return all.map(({ row, i }) => {
    session.used.add(i);
    return { item: row.item, right: row.right, old: row.outcomes[row.codes[h]] };
  });
}
