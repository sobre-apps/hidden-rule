// Hidden Rule: the drawings a student can check a rule against.
// Every function returns a string of SVG or HTML. Nothing here knows about the
// page around it.

import { columns } from './skills.js';

const U = 24;                                   // one square of the paper
const svg = (w, h, body, label) => `<svg class="draw" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}">${body}</svg>`;
const text = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${s}</text>`;
const rect = (x, y, w, h, cls) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${cls}"/>`;
const line = (x1, y1, x2, y2, cls) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
const minus = (n) => String(n).replace('-', '−');

// A sum in columns, one digit per square. `rule` replays a wrong rule: the
// digits and the small working above each column are the student's. `slot` puts
// something else (the answer field) where the result goes.
export function columnSum({ a, b }, { sign = '−', answer = null, rule = null, slot = null } = {}) {
  const A = String(a);
  const B = String(b);
  const ans = answer === null ? '' : String(answer);
  const n = Math.max(A.length, B.length, ans.length);
  const cell = (c, cls = '', style = '') => `<span class="d ${cls}"${style ? ` style="${style}"` : ''}>${c}</span>`;
  const row = (s, cls, lead = '') => cell(lead, 'op') + s.padStart(n, ' ').split('').map((c) => cell(c === ' ' ? '' : c, cls)).join('');
  let work = '';
  let result = row(ans, 'ans');
  if (rule) {
    const r = columns(a, b, rule);
    if (r) {
      const steps = Array(n).fill('');
      const digits = Array(n).fill('');
      r.cols.forEach((c, i) => {
        const delay = `animation-delay:${0.25 + i * 0.7}s`;
        steps[n - 1 - i] = c.calc ? cell(c.calc.replace(/ /g, ''), 'step', delay) : cell('', 'step');
        digits[n - 1 - i] = cell(c.out, 'ans in', delay);
      });
      // a leading zero is not written
      for (let k = n - r.cols.length; k < n - 1 && r.cols[n - 1 - k].out === 0; k++) digits[k] = cell('', 'ans');
      work = cell('', 'op') + steps.map((s) => s || cell('', 'step')).join('');
      result = cell('', 'op') + digits.map((s) => s || cell('', 'ans')).join('');
    }
  }
  return `<div class="column${rule === 'none' ? ' okay' : ''}" style="--n:${n + 1}" ${slot ? 'role="group"' : 'role="img"'} aria-label="${a} ${sign} ${b}${ans ? ` = ${ans}` : ''}">
    ${work ? `<div class="r work">${work}</div>` : ''}
    <div class="r">${row(A)}</div>
    <div class="r last">${row(B, '', sign)}</div>
    ${slot ? slot(n + 1) : `<div class="r">${result}</div>`}
  </div>`;
}

// `room` is the width available, so that the writing stays readable on a phone.
export function numberLine(from, to, wrong, t, room = 640) {
  const lo = Math.min(from, to, wrong, 0) - 1;
  const hi = Math.max(from, to, wrong, 0) + 1;
  const n = hi - lo;
  const pad = 14;
  const s = Math.max(6, Math.min(U, (room - pad * 2) / n));
  const w = n * s + pad * 2;
  const x = (v) => pad + (v - lo) * s;
  const tight = s < 15;
  const y = U * 3;
  let body = line(4, y, w - 4, y, 'axis');
  const marks = [from, to, wrong];
  for (let v = lo; v <= hi; v++) {
    body += line(x(v), y - 5, x(v), y + 5, 'axis');
    const near = marks.some((m) => m !== v && Math.abs(x(m) - x(v)) < 28);
    if (marks.includes(v) || (!near && (n * 26 < w || v % 5 === 0) && !(tight && v % 10))) body += text(x(v), y + 26, minus(v), 'small');
  }
  const dir = to > from ? 1 : -1;
  for (let v = from; v !== to; v += dir) {
    const a = x(v);
    const b = x(v + dir);
    body += `<path class="hop" d="M${a} ${y - 6} Q${(a + b) / 2} ${y - 6 - s * 0.9} ${b} ${y - 6}"/>`;
  }
  body += `<circle cx="${x(from)}" cy="${y}" r="6" class="from"/><circle cx="${x(to)}" cy="${y}" r="7" class="good"/>`;
  body += `<path class="cross" d="M${x(wrong) - 6} ${y - 6}l12 12m0 -12l-12 12"/>`;
  body += text(x(to), y - s * 0.9 - 12, minus(to), 'goodtext');
  const side = x(wrong) > w - 60 ? 'end' : x(wrong) < 60 ? 'start' : 'middle';
  const clear = Math.abs(x(wrong) - x(to)) > 80 && (wrong - from) * (wrong - to) > 0;
  if (clear) body += text(side === 'end' ? w - 4 : side === 'start' ? 4 : x(wrong), y - 16, t.you, 'badtext', side);
  return svg(w, y + U * 1.5, body, `${minus(from)} → ${minus(to)}`);
}

export function fractionBars(it, wrong, t, room = 640) {
  const L = room < 480 ? 92 : 116;
  const W = Math.min(460, room - L - 20);
  const wrongValue = wrong.split('/').reduce((a, b) => a / b);
  const scale = Math.max(1, wrongValue);
  const px = (v) => (v / scale) * W;
  const bar = (y, parts, cls, label, value) => {
    let x = L;
    let s = text(L - 12, y + 17, label, 'label', 'end');
    for (const [n, d, c] of parts) {
      for (let k = 0; k < n; k++) { s += rect(x, y, px(1 / d), U, c ?? cls); x += px(1 / d); }
    }
    return s + (value ? text(x + 10, y + 17, value, cls === 'bad' ? 'badtext' : 'goodtext', 'start') : '');
  };
  const right = (it.n1 / it.d1) + (it.n2 / it.d2);
  let body = `<rect x="${L}" y="${U / 2}" width="${px(1)}" height="${U * 7}" class="wholebox"/>`;
  body += bar(U, [[it.n1, it.d1, 'one']], 'one', `${it.n1}/${it.d1}`);
  body += bar(U * 2.5, [[it.n2, it.d2, 'two']], 'two', `${it.n2}/${it.d2}`);
  body += bar(U * 4, [[it.n1, it.d1, 'one'], [it.n2, it.d2, 'two']], 'one', t.real);
  const [n, d] = wrong.split('/').map(Number);
  body += d > 60 ? text(L - 12, U * 5.5 + 17, t.you, 'label', 'end') + rect(L, U * 5.5, px(n / d), U, 'bad') : bar(U * 5.5, [[n, d, 'bad']], 'bad', t.you);
  body += text(L + px(1), U * 7 + 34, t.one, 'small', 'end');
  return svg(L + W + 16, U * 9, body, `${it.n1}/${it.d1} + ${it.n2}/${it.d2} = ${right.toFixed(2)}`);
}

export function ruler(x, y, t, show, room = 640) {
  const i = Math.floor(Number(x));
  const W = Math.min(480, room - U * 2);
  const every = W < 400 ? 20 : 10;
  const L = U;
  const px = (v) => L + (v - i) * W;
  const base = U * 3;
  let body = rect(L, base, W, U, 'rulerbox');
  for (let k = 0; k <= 100; k++) {
    if (k % 10 === 0) {
      body += line(px(i + k / 100), base, px(i + k / 100), base + 14, 'axis');
      if (k % every === 0) body += text(px(i + k / 100), base + U + 20, show((i + k / 100).toFixed(1)), 'small');
    } else if (W >= 400 || k % 5 === 0) body += line(px(i + k / 100), base, px(i + k / 100), base + (k % 5 ? 5 : 9), 'thin');
  }
  const [hi, lo] = Number(x) > Number(y) ? [x, y] : [y, x];
  const close = px(Number(hi)) - px(Number(lo)) < 50;     // keep the two labels apart
  for (const [v, cls] of [[lo, 'badmark'], [hi, 'goodmark']]) {
    const good = cls === 'goodmark';
    body += `<path class="${cls}" d="M${px(Number(v))} ${base - 2}l-7 -14h14z"/>`
      + text(px(Number(v)) + (close ? (good ? 4 : -4) : 0), base - 24, show(v), good ? 'goodtext' : 'badtext', close ? (good ? 'start' : 'end') : 'middle');
  }
  return svg(W + U * 2, base + U * 2.2, body, `${lo} < ${hi}`);
}

// Digits under each other, point under point, with the added zeros marked.
export function placeTable(rows, show) {
  const d = Math.max(...rows.map((r) => (r.v.split('.')[1] ?? '').length));
  const w = Math.max(...rows.map((r) => r.v.split('.')[0].length));
  const cells = rows.map((r) => {
    const [i, p = ''] = r.v.split('.');
    const left = i.padStart(w, ' ').split('').map((c) => `<span class="d">${c.trim()}</span>`).join('');
    const right = Array.from({ length: d }, (_, k) => (p[k] === undefined
      ? `<span class="d ${r.fill ? 'filled' : ''}">${r.fill ? '0' : ''}</span>` : `<span class="d">${p[k]}</span>`)).join('');
    return `<div class="r ${r.cls ?? ''}"><span class="d op">${r.op ?? ''}</span>${left}<span class="d pt">${p || r.fill ? show('.') : ''}</span>${right}</div>`;
  });
  return `<div class="column table" style="--n:${w + d + 2}">${cells.join('')}</div>`;
}

export function areaGrid(x, y, t) {
  const cols = Math.round(Number(x) * 10);
  const rows = Math.round(Number(y) * 10);
  const s = 18;
  const W = Math.max(10, cols) * s;
  let body = '';
  for (let c = 0; c < Math.max(10, cols); c++) for (let r = 0; r < 10; r++) {
    body += rect(8 + c * s, 8 + r * s, s, s, c < cols && r < rows ? 'cellon' : 'celloff');
  }
  body += `<rect x="8" y="8" width="${10 * s}" height="${10 * s}" class="wholebox"/>`;
  body += text(8 + 10 * s, 10 * s + 30, t.one, 'small', 'end');
  return svg(W + 16, 10 * s + 40, body, `${cols} × ${rows}`);
}

const dot = (x, y, cls = 'dot') => `<circle cx="${x}" cy="${y}" r="7" class="${cls}"/>`;
const S = 20;
function block(x, y, cols, rows, cls = 'dot') {
  let s = '';
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) s += dot(x + 14 + c * S, y + 14 + r * S, cls);
  return s;
}

export function counters({ t, a, b, c }) {
  const box = (x, y, cols, rows, cls = 'dot', frame = 'bag') => rect(x, y, cols * S + 8, rows * S + 8, frame) + block(x, y, cols, rows, cls);
  let body = '';
  let x = 6;
  const y = 6;
  let h = 60;
  const loose = (n, cls = 'dot') => {
    const cols = Math.ceil(n / 2);
    for (let k = 0; k < n; k++) body += dot(x + 14 + Math.floor(k / 2) * S, y + 14 + (k % 2) * S, cls);
    x += cols * S + 22;
  };
  const bags = (count, each, on = count) => {
    const cols = Math.ceil(each / 2);
    for (let k = 0; k < count; k++) {
      const cls = k < on ? 'dot' : 'dot off';
      body += rect(x, y, cols * S + 8, 2 * S + 8, k < on ? 'bag' : 'bag faded');
      for (let m = 0; m < each; m++) body += dot(x + 14 + Math.floor(m / 2) * S, y + 14 + (m % 2) * S, cls);
      x += cols * S + 18;
    }
  };
  if (t === 'a+bc') { loose(a); bags(b, c); }
  if (t === 'ab+c') { bags(a, b); x += 6; loose(c); }
  if (t === 'a/bc') bags(b, a / b, c);
  if (t === 'a-b+c') {
    for (let k = 0; k < a; k++) {
      const px = x + 14 + (k % 12) * S;
      const py = y + 14 + Math.floor(k / 12) * S;
      const gone = k >= a - b;
      body += dot(px, py, gone ? 'dot off' : 'dot');
      if (gone) body += `<path class="cross" d="M${px - 6} ${py - 6}l12 12m0 -12l-12 12"/>`;
    }
    const rows = Math.ceil(a / 12);
    for (let k = 0; k < c; k++) body += dot(x + 14 + k * S, y + 24 + rows * S, 'dot new');
    h = (rows + 1) * S + 24;
    x += 12 * S + 10;
  }
  if (t === 'abb' || t === 'a+bb') {
    if (t === 'a+bb') loose(a);
    for (let k = 0; k < (t === 'abb' ? a : 1); k++) { body += box(x, y, b, b); x += b * S + 20; }
    h = b * S + 22;
  }
  return svg(x + 4, h, body, `${a}, ${b}, ${c ?? ''}`);
}

export function boxes({ a, b, c }) {
  const w = 60;
  const bw = Math.max(48, Math.min(120, Math.abs(b) * 10));
  let x = 2;
  let top = '';
  for (let k = 0; k < a; k++) { top += rect(x, 2, w, 40, 'xbox') + text(x + w / 2, 29, 'x', 'xtext'); x += w; }
  if (b > 0) { top += rect(x, 2, bw, 40, 'nbox') + text(x + bw / 2, 29, b, 'small big'); x += bw; }
  const total = x - 2;
  if (b < 0) top += rect(2 + total - bw, 2, bw, 40, 'cut') + text(2 + total - bw / 2, 29, `− ${-b}`, 'badtext');
  const under = b < 0 ? total - bw : total;
  top += rect(2, 50, under, 36, 'nbox') + text(2 + under / 2, 75, c, 'small big');
  return svg(total + 4, 90, top, `${a}x, ${b}, ${c}`);
}
