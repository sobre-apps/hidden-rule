// Hidden Rule: the six skills and their wrong rules.
//
// Every wrong rule is a function `apply(item)` that answers the way a student who
// follows that rule would answer. `lines(item)` shows the student's working, step
// by step, so the app can replay it. The words for each rule (what the student
// thinks, why it feels right, what to do instead) live in text.en.js and
// text.fr.js under the same ids.
//
// The rules come from published studies of students' errors: see README.md.

import { makeRng } from './engine.js';

export const MINUS = '−';
const num = (x) => {
  const r = Math.round(x * 1e6) / 1e6;
  return Object.is(r, -0) ? '0' : String(r);
};
const sg = (x) => (x < 0 ? MINUS + Math.abs(x) : String(x));       // −3
const br = (x) => (x < 0 ? `(${sg(x)})` : String(x));               // (−3)
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => (a * b) / gcd(a, b);
const frac = (n, d) => { const g = gcd(n, d) || 1; return `${n / g}/${d / g}`; };

function sample(seed, want, make) {
  const rng = makeRng(seed);
  const pick = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const seen = new Set();
  const out = [];
  for (let k = 0; k < 40000 && out.length < want; k++) {
    const item = make(pick, rng);
    if (!item) continue;
    const id = JSON.stringify(item);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(item);
  }
  return out;
}

// ---------------------------------------------------------------- subtraction

// Column subtraction, right to left, with an optional bug.
// Returns the answer and, for each column, what was written.
export function columns(a, b, bug = '') {
  const A = String(a).split('').reverse().map(Number);
  const B = String(b).split('').reverse().map(Number);
  const T = A.slice();
  const cols = [];
  const width = bug === 'quit-when-blank' ? B.length : A.length;
  for (let i = 0; i < width; i++) {
    const blank = i >= B.length;
    const y = blank ? 0 : B[i];
    let calc = null;
    let out;
    if (bug === 'smaller-from-larger') {
      out = Math.abs(A[i] - y);
      if (A[i] < y) calc = `${y} ${MINUS} ${A[i]}`;
    } else if (bug === 'no-decrement') {
      out = A[i] < y ? A[i] + 10 - y : A[i] - y;
      if (A[i] < y) calc = `${A[i] + 10} ${MINUS} ${y}`;
    } else if (T[i] === 0 && y > 0 && bug === 'zero-gives-bottom') {
      out = y;
      calc = `0 ${MINUS} ${y}`;
    } else if (T[i] === 0 && y > 0 && bug === 'zero-gives-zero') {
      out = 0;
      calc = `0 ${MINUS} ${y}`;
    } else {
      if (T[i] < y) {
        let j = i + 1;
        if (j >= T.length) return null;
        if (bug === 'borrow-from-zero' && T[j] === 0) T[j] = 9;
        else if (bug === 'stops-at-zero' && T[j] === 0) { /* nobody pays */ }
        else if (bug === 'borrow-across-zero') {
          while (j < T.length && T[j] === 0) j++;
          if (j >= T.length) return null;
          T[j] -= 1;
        } else {
          while (j < T.length && T[j] === 0) { T[j] = 9; j++; }
          if (j >= T.length) return null;
          T[j] -= 1;
        }
        T[i] += 10;
      }
      out = T[i] - y;
      calc = `${T[i]} ${MINUS} ${y}`;
    }
    calc ??= `${bug ? A[i] : T[i]} ${MINUS} ${y}`;
    if (blank) calc = bug !== 'no-decrement' && bug !== 'smaller-from-larger' && T[i] !== A[i] ? String(T[i]) : null;
    cols.push({ top: A[i], bottom: blank ? null : y, calc, sum: !blank, out });
  }
  const answer = cols.reduce((s, c, i) => s + c.out * 10 ** i, 0);
  return { answer, cols };
}

const colRule = (id, weight) => ({
  id,
  weight,
  apply: ({ a, b }) => { const r = columns(a, b, id); return r && num(r.answer); },
  lines: ({ a, b }) => columns(a, b, id).cols
    .filter((c) => c.sum)
    .map((c) => `${c.calc} = ${c.out}`),
});

const subtraction = {
  id: 'subtraction',
  show: ({ a, b }) => ({ kind: 'column', top: a, bottom: b, sign: MINUS }),
  text: ({ a, b }) => `${a} ${MINUS} ${b}`,
  correct: ({ a, b }) => num(a - b),
  solve: ({ a, b }) => columns(a, b).cols.filter((c) => c.sum).map((c) => `${c.calc} = ${c.out}`),
  rules: [
    colRule('smaller-from-larger', 3),
    colRule('no-decrement', 2),
    colRule('zero-gives-bottom', 1.5),
    colRule('zero-gives-zero', 1),
    colRule('borrow-from-zero', 1.5),
    colRule('borrow-across-zero', 1.5),
    colRule('stops-at-zero', 1),
    colRule('quit-when-blank', 1),
    {
      id: 'add-instead',
      weight: 1,
      apply: ({ a, b }) => num(a + b),
      lines: ({ a, b }) => [`${a} + ${b} = ${a + b}`],
    },
  ],
  pool() {
    const ok = (a, b) => a > b && b > 0 && this.rules.every((r) => r.apply({ a, b }) !== null);
    const small = sample(11, 70, (pick) => {
      const a = pick(3, 9) * 10 + pick(0, 9);
      const b = pick(0, 1) ? pick(2, 9) : pick(1, 7) * 10 + pick(1, 9);
      return ok(a, b) && a % 10 < b % 10 ? { a, b, effort: 0 } : null;
    });
    const zeros = sample(12, 110, (pick) => {
      const a = pick(2, 9) * 100 + (pick(0, 2) ? 0 : pick(1, 9) * 10) + pick(0, 9);
      const b = pick(0, 1) ? pick(3, 99) : pick(101, 799);
      return ok(a, b) && a % 10 < b % 10 ? { a, b, effort: 1 } : null;
    });
    const easy = sample(13, 40, (pick) => {
      const a = pick(2, 9) * 100 + pick(1, 9) * 10 + pick(1, 9);
      const b = pick(1, 2) === 1 ? pick(11, 99) : pick(101, 799);
      return ok(a, b) ? { a, b, effort: 1 } : null;
    });
    return [...small, ...zeros, ...easy];
  },
};

// ------------------------------------------------------------------ negatives

const op = (a, sign, b) => (sign === '+' ? a + b : a - b);
const opText = (a, sign, b) => `${sg(a)} ${sign === '+' ? '+' : MINUS} ${br(b)}`;

const negatives = {
  id: 'negatives',
  show: (it) => ({ kind: 'line', text: `${opText(it.a, it.op, it.b)} =`, minus: true }),
  text: (it) => opText(it.a, it.op, it.b),
  correct: (it) => num(op(it.a, it.op, it.b)),
  solve({ a, op: s, b }) {
    const step = s === '+' ? b : -b;
    const plain = `${sg(a)} ${step > 0 ? '+' : MINUS} ${Math.abs(step)}`;
    return [...(b < 0 ? [`${opText(a, s, b)} = ${plain}`] : []), `${plain} = ${sg(a + step)}`];
  },
  rules: [
    {
      id: 'two-minuses-plus',
      weight: 3,
      apply(it) {
        const minuses = (it.a < 0) + (it.op === '-') + (it.b < 0);
        return num(minuses === 2 ? Math.abs(it.a) + Math.abs(it.b) : op(it.a, it.op, it.b));
      },
      lines: (it) => [`${MINUS} ${MINUS} → +`, `${Math.abs(it.a)} + ${Math.abs(it.b)} = ${Math.abs(it.a) + Math.abs(it.b)}`],
    },
    {
      id: 'ignore-double-minus',
      weight: 2,
      apply: (it) => num(it.op === '-' && it.b < 0 ? it.a + it.b : op(it.a, it.op, it.b)),
      lines: (it) => [`${MINUS} (${MINUS}${-it.b}) → ${MINUS} ${-it.b}`, `${sg(it.a)} ${MINUS} ${-it.b} = ${sg(it.a + it.b)}`],
    },
    {
      id: 'detached-minus',
      weight: 3,
      apply: (it) => num(it.a < 0 ? -op(-it.a, it.op, it.b) : op(it.a, it.op, it.b)),
      lines: (it) => [`${opText(-it.a, it.op, it.b)} = ${sg(op(-it.a, it.op, it.b))}`, `${MINUS} … → ${sg(-op(-it.a, it.op, it.b))}`],
    },
    {
      id: 'drop-minus',
      weight: 2,
      apply: (it) => num(Math.abs(op(it.a, it.op, it.b))),
      lines: (it) => [`${sg(op(it.a, it.op, it.b))} → ${Math.abs(op(it.a, it.op, it.b))}`],
    },
    {
      id: 'ignore-first-minus',
      weight: 1,
      apply: (it) => num(op(Math.abs(it.a), it.op, it.b)),
      lines: (it) => [`${opText(Math.abs(it.a), it.op, it.b)} = ${sg(op(Math.abs(it.a), it.op, it.b))}`],
    },
  ],
  pool() {
    return sample(21, 200, (pick) => {
      const kind = pick(1, 5);
      const x = pick(2, 12);
      const y = pick(2, 12);
      if (x === y) return null;
      if (kind === 1) return { a: -x, op: '+', b: y, effort: 0 };
      if (kind === 2) return x > y ? { a: -x, op: '-', b: y, effort: 0 } : null;
      if (kind === 3) return { a: x, op: '-', b: -y, effort: 1 };
      if (kind === 4) return x < y ? { a: x, op: '-', b: y, effort: 0 } : null;
      return x > y ? { a: -x, op: pick(0, 1) ? '+' : '-', b: -y, effort: 1 } : null;
    });
  },
};

// ------------------------------------------------------------------ fractions

const F = (n, d) => `${n}/${d}`;

const fractions = {
  id: 'fractions',
  show: (it) => ({ kind: 'fractions', parts: [[it.n1, it.d1], [it.n2, it.d2]] }),
  text: (it) => `${F(it.n1, it.d1)} + ${F(it.n2, it.d2)}`,
  correct: (it) => frac(it.n1 * it.d2 + it.n2 * it.d1, it.d1 * it.d2),
  solve(it) {
    const m = lcm(it.d1, it.d2);
    const x = (it.n1 * m) / it.d1;
    const y = (it.n2 * m) / it.d2;
    const out = [];
    if (it.d1 !== m) out.push(`${F(it.n1, it.d1)} = ${F(x, m)}`);
    if (it.d2 !== m) out.push(`${F(it.n2, it.d2)} = ${F(y, m)}`);
    return [...out, `${F(x, m)} + ${F(y, m)} = ${F(x + y, m)}`];
  },
  rules: [
    {
      id: 'add-across',
      weight: 4,
      apply: (it) => frac(it.n1 + it.n2, it.d1 + it.d2),
      lines: (it) => [`${it.n1} + ${it.n2} = ${it.n1 + it.n2}`, `${it.d1} + ${it.d2} = ${it.d1 + it.d2}`, F(it.n1 + it.n2, it.d1 + it.d2)],
    },
    {
      id: 'tops-unchanged',
      weight: 2,
      apply: (it) => frac(it.n1 + it.n2, lcm(it.d1, it.d2)),
      lines: (it) => [`${it.d1}, ${it.d2} → ${lcm(it.d1, it.d2)}`, `${it.n1} + ${it.n2} = ${it.n1 + it.n2}`, F(it.n1 + it.n2, lcm(it.d1, it.d2))],
    },
    {
      id: 'bigger-bottom',
      weight: 1.5,
      apply: (it) => frac(it.n1 + it.n2, Math.max(it.d1, it.d2)),
      lines: (it) => [`${it.n1} + ${it.n2} = ${it.n1 + it.n2}`, `${it.d1}, ${it.d2} → ${Math.max(it.d1, it.d2)}`, F(it.n1 + it.n2, Math.max(it.d1, it.d2))],
    },
    {
      id: 'bottoms-added',
      weight: 1,
      apply: (it) => (it.d1 === it.d2 ? null : frac(it.n1 * it.d2 + it.n2 * it.d1, it.d1 + it.d2)),
      lines: (it) => [`${it.n1} × ${it.d2} + ${it.n2} × ${it.d1} = ${it.n1 * it.d2 + it.n2 * it.d1}`, `${it.d1} + ${it.d2} = ${it.d1 + it.d2}`, F(it.n1 * it.d2 + it.n2 * it.d1, it.d1 + it.d2)],
    },
    {
      id: 'multiply-instead',
      weight: 1,
      apply: (it) => frac(it.n1 * it.n2, it.d1 * it.d2),
      lines: (it) => [`${it.n1} × ${it.n2} = ${it.n1 * it.n2}`, `${it.d1} × ${it.d2} = ${it.d1 * it.d2}`, F(it.n1 * it.n2, it.d1 * it.d2)],
    },
  ],
  pool() {
    return sample(31, 220, (pick) => {
      const d1 = pick(2, 10);
      const d2 = pick(2, 10);
      const n1 = pick(1, Math.min(d1 - 1, 4));
      const n2 = pick(1, Math.min(d2 - 1, 4));
      if (gcd(n1, d1) > 1 || gcd(n2, d2) > 1) return null;
      if (n1 / d1 + n2 / d2 > 1 || lcm(d1, d2) > 40) return null;
      if (d1 === d2 && n1 === n2) return null;
      return { n1, d1, n2, d2, effort: lcm(d1, d2) > 15 ? 2 : lcm(d1, d2) > 10 ? 1 : 0 };
    });
  },
};

// ------------------------------------------------------------------- decimals

const places = (s) => (s.split('.')[1] ?? '').length;
const whole = (s) => Number(s.replace('.', ''));
const add = (it) => num(Number(it.x) + Number(it.y));
const mul = (it) => num(Number(it.x) * Number(it.y));

const decimals = {
  id: 'decimals',
  paperSize: 10,
  show(it) {
    if (it.t === 'cmp') return { kind: 'compare', options: [it.x, it.y] };
    return { kind: 'line', text: `${it.x} ${it.t === 'add' ? '+' : '×'} ${it.y} =`, point: true };
  },
  text: (it) => (it.t === 'cmp' ? `${it.x} ? ${it.y}` : `${it.x} ${it.t === 'add' ? '+' : '×'} ${it.y}`),
  choices: (it) => (it.t === 'cmp' ? 2 : 0),
  correct(it) {
    if (it.t === 'cmp') return num(Math.max(Number(it.x), Number(it.y)));
    return it.t === 'add' ? add(it) : mul(it);
  },
  solve(it) {
    const d = Math.max(places(it.x), places(it.y));
    if (it.t === 'cmp') {
      const [hi, lo] = Number(it.x) > Number(it.y) ? [it.x, it.y] : [it.y, it.x];
      return [`${Number(hi).toFixed(d)} > ${Number(lo).toFixed(d)}`];
    }
    if (it.t === 'add') return [`${Number(it.x).toFixed(d)} + ${Number(it.y).toFixed(d)} = ${Number(add(it)).toFixed(d)}`];
    if (it.t === 'ten') return [`${it.x} × 10 = ${mul(it)}`];
    return [`${whole(it.x)} × ${whole(it.y)} = ${whole(it.x) * whole(it.y)}`, `${it.x} × ${it.y} = ${mul(it)}`];
  },
  rules: [
    {
      id: 'longer-is-larger',
      weight: 2,
      apply: (it) => (it.t === 'cmp' ? num(Number(places(it.x) > places(it.y) ? it.x : it.y)) : decimals.correct(it)),
      lines(it) {
        const [a, b] = places(it.x) > places(it.y) ? [it.x, it.y] : [it.y, it.x];
        return [`${a.split('.')[1]} > ${b.split('.')[1]}`];
      },
    },
    {
      id: 'shorter-is-larger',
      weight: 1,
      apply: (it) => (it.t === 'cmp' ? num(Number(places(it.x) < places(it.y) ? it.x : it.y)) : decimals.correct(it)),
      lines: (it) => [`1/10 > 1/100`, places(it.x) < places(it.y) ? it.x : it.y],
    },
    {
      id: 'two-wholes',
      weight: 2.5,
      apply(it) {
        if (it.t !== 'add') return decimals.correct(it);
        const [i, p] = it.x.split('.');
        const [j, q] = it.y.split('.');
        return num(Number(`${Number(i) + Number(j)}.${Number(p) + Number(q)}`));
      },
      lines(it) {
        const [i, p] = it.x.split('.');
        const [j, q] = it.y.split('.');
        return [`${i} + ${j} = ${Number(i) + Number(j)}`, `${p} + ${q} = ${Number(p) + Number(q)}`, `${Number(i) + Number(j)}.${Number(p) + Number(q)}`];
      },
    },
    {
      id: 'align-right',
      weight: 1.5,
      apply: (it) => (it.t === 'add'
        ? num((whole(it.x) + whole(it.y)) / 10 ** Math.max(places(it.x), places(it.y)))
        : decimals.correct(it)),
      lines: (it) => [`${whole(it.x)} + ${whole(it.y)} = ${whole(it.x) + whole(it.y)}`, num((whole(it.x) + whole(it.y)) / 10 ** Math.max(places(it.x), places(it.y)))],
    },
    {
      id: 'point-stays',
      weight: 1.5,
      apply: (it) => (it.t === 'mul'
        ? num((whole(it.x) * whole(it.y)) / 10 ** Math.max(places(it.x), places(it.y)))
        : decimals.correct(it)),
      lines: (it) => [`${whole(it.x)} × ${whole(it.y)} = ${whole(it.x) * whole(it.y)}`, num((whole(it.x) * whole(it.y)) / 10 ** Math.max(places(it.x), places(it.y)))],
    },
    {
      id: 'ten-adds-zero',
      weight: 1.5,
      apply: (it) => (it.t === 'ten' ? num(Number(it.x)) : decimals.correct(it)),
      lines: (it) => [`${it.x} → ${it.x}0`],
    },
  ],
  pool() {
    const cmp = sample(41, 60, (pick) => {
      const i = pick(0, 3);
      const short = String(pick(2, 9));
      const long = pick(0, 3) ? `${pick(1, 9)}${pick(1, 9)}` : `${pick(1, 9)}${pick(1, 9)}${pick(1, 9)}`;
      if (long[0] === short) return null;
      const pair = [`${i}.${short}`, `${i}.${long}`];
      if (pick(0, 1)) pair.reverse();
      return { t: 'cmp', x: pair[0], y: pair[1], effort: 0 };
    });
    const sums = sample(42, 90, (pick) => {
      const x = `${pick(0, 4)}.${pick(1, 9)}`;
      const y = pick(0, 2) ? `${pick(0, 3)}.${pick(1, 9)}${pick(1, 9)}` : `${pick(0, 4)}.${pick(1, 9)}`;
      const it = { t: 'add', x, y, effort: 0 };
      return decimals.rules[2].apply(it) === add(it) ? null : it;
    });
    const products = sample(43, 50, (pick) => {
      const x = `${pick(0, 1)}.${pick(2, 9)}`;
      const y = `0.${pick(2, 9)}`;
      return whole(x) * whole(y) % 10 === 0 ? null : { t: 'mul', x, y, effort: 1 };
    });
    const tens = sample(44, 30, (pick) => ({ t: 'ten', x: `${pick(1, 9)}.${pick(1, 9)}${pick(0, 1) ? pick(1, 9) : ''}`, y: '10', effort: 0 }));
    return [...cmp, ...sums, ...products, ...tens];
  },
};

// ----------------------------------------------------------- which one first?

const SQ = '²';
const order = {
  id: 'order',
  paperSize: 10,
  text({ t, a, b, c }) {
    return {
      'a+bc': `${a} + ${b} × ${c}`,
      'ab+c': `${a} × ${b} + ${c}`,
      'a-b+c': `${a} ${MINUS} ${b} + ${c}`,
      'a/bc': `${a} ÷ ${b} × ${c}`,
      'abb': `${a} × ${b}${SQ}`,
      'a+bb': `${a} + ${b}${SQ}`,
    }[t];
  },
  show: (it) => ({ kind: 'line', text: `${order.text(it)} =` }),
  correct({ t, a, b, c }) {
    return num({ 'a+bc': a + b * c, 'ab+c': a * b + c, 'a-b+c': a - b + c, 'a/bc': (a / b) * c, 'abb': a * b * b, 'a+bb': a + b * b }[t]);
  },
  solve({ t, a, b, c }) {
    return {
      'a+bc': [`${b} × ${c} = ${b * c}`, `${a} + ${b * c} = ${a + b * c}`],
      'ab+c': [`${a} × ${b} = ${a * b}`, `${a * b} + ${c} = ${a * b + c}`],
      'a-b+c': [`${a} ${MINUS} ${b} = ${a - b}`, `${a - b} + ${c} = ${a - b + c}`],
      'a/bc': [`${a} ÷ ${b} = ${a / b}`, `${a / b} × ${c} = ${(a / b) * c}`],
      'abb': [`${b}${SQ} = ${b} × ${b} = ${b * b}`, `${a} × ${b * b} = ${a * b * b}`],
      'a+bb': [`${b}${SQ} = ${b} × ${b} = ${b * b}`, `${a} + ${b * b} = ${a + b * b}`],
    }[t];
  },
  rules: [
    {
      id: 'left-to-right',
      weight: 3,
      apply: (it) => (it.t === 'a+bc' ? num((it.a + it.b) * it.c) : order.correct(it)),
      lines: ({ a, b, c }) => [`${a} + ${b} = ${a + b}`, `${a + b} × ${c} = ${(a + b) * c}`],
    },
    {
      id: 'add-first',
      weight: 1.5,
      apply({ t, a, b, c }) {
        if (t === 'a+bc') return num((a + b) * c);
        if (t === 'ab+c') return num(a * (b + c));
        if (t === 'a-b+c') return num(a - (b + c));
        return order.correct({ t, a, b, c });
      },
      lines({ t, a, b, c }) {
        if (t === 'a+bc') return [`${a} + ${b} = ${a + b}`, `${a + b} × ${c} = ${(a + b) * c}`];
        if (t === 'ab+c') return [`${b} + ${c} = ${b + c}`, `${a} × ${b + c} = ${a * (b + c)}`];
        return [`${b} + ${c} = ${b + c}`, `${a} ${MINUS} ${b + c} = ${a - b - c}`];
      },
    },
    {
      id: 'plus-before-minus',
      weight: 1.5,
      apply: (it) => (it.t === 'a-b+c' ? num(it.a - it.b - it.c) : order.correct(it)),
      lines: ({ a, b, c }) => [`${b} + ${c} = ${b + c}`, `${a} ${MINUS} ${b + c} = ${a - b - c}`],
    },
    {
      id: 'times-before-divide',
      weight: 1,
      apply: (it) => (it.t === 'a/bc' ? num(it.a / (it.b * it.c)) : order.correct(it)),
      lines: ({ a, b, c }) => [`${b} × ${c} = ${b * c}`, `${a} ÷ ${b * c} = ${a / (b * c)}`],
    },
    {
      id: 'letter-by-letter',
      weight: 1.5,
      apply(it) {
        if (it.t === 'a-b+c') return num(it.a - it.b - it.c);
        if (it.t === 'a/bc') return num(it.a / (it.b * it.c));
        return order.correct(it);
      },
      lines({ t, a, b, c }) {
        return t === 'a/bc'
          ? [`${b} × ${c} = ${b * c}`, `${a} ÷ ${b * c} = ${a / (b * c)}`]
          : [`${b} + ${c} = ${b + c}`, `${a} ${MINUS} ${b + c} = ${a - b - c}`];
      },
    },
    {
      id: 'power-on-all',
      weight: 1.5,
      apply({ t, a, b, c }) {
        if (t === 'abb') return num((a * b) ** 2);
        if (t === 'a+bb') return num((a + b) ** 2);
        return order.correct({ t, a, b, c });
      },
      lines: ({ t, a, b }) => (t === 'abb'
        ? [`${a} × ${b} = ${a * b}`, `${a * b}${SQ} = ${(a * b) ** 2}`]
        : [`${a} + ${b} = ${a + b}`, `${a + b}${SQ} = ${(a + b) ** 2}`]),
    },
    {
      id: 'square-is-double',
      weight: 2,
      apply({ t, a, b, c }) {
        if (t === 'abb') return num(a * 2 * b);
        if (t === 'a+bb') return num(a + 2 * b);
        return order.correct({ t, a, b, c });
      },
      lines: ({ t, a, b }) => [`${b}${SQ} → ${b} × 2 = ${2 * b}`, t === 'abb' ? `${a} × ${2 * b} = ${2 * a * b}` : `${a} + ${2 * b} = ${a + 2 * b}`],
    },
  ],
  pool() {
    return sample(51, 190, (pick) => {
      const t = ['a+bc', 'ab+c', 'a-b+c', 'a/bc', 'abb', 'a+bb'][pick(0, 5)];
      if (t === 'a+bc') return { t, a: pick(2, 9), b: pick(2, 6), c: pick(2, 6), effort: 0 };
      if (t === 'ab+c') return { t, a: pick(2, 6), b: pick(2, 6), c: pick(2, 9), effort: 0 };
      if (t === 'a-b+c') { const b = pick(2, 8); const c = pick(2, 8); return { t, a: b + c + pick(1, 9), b, c, effort: 0 }; }
      if (t === 'a/bc') { const b = pick(2, 5); const c = pick(2, 4); return { t, a: b * c * pick(1, 4), b, c, effort: 0 }; }
      if (t === 'abb') return { t, a: pick(2, 4), b: pick(3, 5), effort: 1 };
      return { t, a: pick(1, 9), b: pick(3, 6), effort: 0 };
    });
  },
};

// ------------------------------------------------------------------ equations

const whole01 = (x) => (Number.isInteger(x) && x >= 0 ? num(x) : null);
const X = (a) => (a === 1 ? 'x' : `${a}x`);
const eqText = ({ a, b, c }) => `${X(a)}${b === 0 ? '' : b > 0 ? ` + ${b}` : ` ${MINUS} ${-b}`} = ${c}`;

const equations = {
  id: 'equations',
  show: (it) => ({ kind: 'equation', text: eqText(it), ask: 'x =' }),
  text: eqText,
  correct: ({ a, b, c }) => num((c - b) / a),
  solve({ a, b, c }) {
    const out = [];
    if (b) out.push(`${X(a)} = ${c} ${b > 0 ? MINUS : '+'} ${Math.abs(b)} = ${c - b}`);
    if (a > 1) out.push(`x = ${c - b} ÷ ${a} = ${(c - b) / a}`);
    return out;
  },
  rules: [
    {
      id: 'keep-sign',
      weight: 2.5,
      apply: (it) => (it.b === 0 ? equations.correct(it) : whole01((it.c + it.b) / it.a)),
      lines: ({ a, b, c }) => [`${X(a)} = ${c} ${b > 0 ? '+' : MINUS} ${Math.abs(b)} = ${c + b}`, ...(a > 1 ? [`x = ${c + b} ÷ ${a} = ${(c + b) / a}`] : [])],
    },
    {
      id: 'subtract-coefficient',
      weight: 2,
      apply: (it) => (it.a === 1 ? equations.correct(it) : whole01(it.c - it.b - it.a)),
      lines: ({ a, b, c }) => [...(b ? [`${X(a)} = ${c - b}`] : []), `x = ${c - b} ${MINUS} ${a} = ${c - b - a}`],
    },
    {
      id: 'divide-one-term',
      weight: 1.5,
      apply: (it) => (it.a === 1 || it.b === 0 ? equations.correct(it) : whole01(it.c / it.a - it.b)),
      lines: ({ a, b, c }) => [`x ${b > 0 ? '+' : MINUS} ${Math.abs(b)} = ${c} ÷ ${a} = ${c / a}`, `x = ${c / a - b}`],
    },
    {
      id: 'conjoin',
      weight: 2,
      apply: (it) => (it.b <= 0 ? (it.b === 0 ? equations.correct(it) : null) : it.a === 1 ? null : whole01(it.c / (it.a + it.b))),
      lines: ({ a, b, c }) => [`${X(a)} + ${b} → ${a + b}x`, `x = ${c} ÷ ${a + b} = ${c / (a + b)}`],
    },
    {
      id: 'stop-early',
      weight: 1.5,
      apply: (it) => (it.a === 1 || it.b === 0 ? equations.correct(it) : whole01(it.c - it.b)),
      lines: ({ a, b, c }) => [`${X(a)} = ${c - b}`, `x = ${c - b}`],
    },
    {
      id: 'glued-digits',
      weight: 1,
      apply(it) {
        const r = it.c - it.b;
        return it.a > 1 && r > 10 && r < 100 && r % 10 > 0 && Math.floor(r / 10) === it.a ? num(r % 10) : equations.correct(it);
      },
      lines: ({ a, b, c }) => [`${X(a)} = ${c - b}`, `${a}▢ = ${c - b}`, `x = ${(c - b) % 10}`],
    },
  ],
  pool() {
    const out = [];
    for (let a = 1; a <= 6; a++) {
      for (let b = -9; b <= 12; b++) {
        for (let c = 2; c <= 60; c++) {
          const x = (c - b) / a;
          if (!Number.isInteger(x) || x < 1 || x > 20 || (a === 1 && b === 0)) continue;
          const it = { a, b, c };
          const said = this.rules.map((r) => r.apply(it));
          // keep the problems where every rule gives a whole number (the rule
          // "2x + 3 is 5x" may stay silent on some of them)
          if (said.some((s, k) => s === null && this.rules[k].id !== 'conjoin')) continue;
          if (said.every((s) => s === null || s === num(x))) continue;
          out.push({ ...it, effort: a === 1 || b === 0 ? 0 : 1 });
        }
      }
    }
    return out;
  },
};

export const SKILLS = [subtraction, negatives, fractions, decimals, order, equations];
export const skillById = (id) => SKILLS.find((s) => s.id === id);

// Reads what the student typed. Returns a canonical answer, or undefined.
export function parseAnswer(skill, raw) {
  const s = String(raw).trim().replace(/[−–—]/g, '-').replace(',', '.').replace(/\s+/g, '');
  if (skill.id === 'fractions') {
    const m = s.match(/^(\d{1,4})\/(\d{1,4})$/);
    if (m && Number(m[2]) > 0) return frac(Number(m[1]), Number(m[2]));
    if (/^\d{1,3}$/.test(s)) return frac(Number(s), 1);
    return undefined;
  }
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s) || s.length > 9) return undefined;
  return num(Number(s));
}
