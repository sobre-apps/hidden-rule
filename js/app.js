// Hidden Rule: the page. All the thinking happens in engine.js and skills.js.

import en from './text.en.js';
import fr from './text.fr.js';
import { howPage } from './how.js';
import { SKILLS, parseAnswer, skillById } from './skills.js';
import { PAPER_SIZE, Session, bestFixedQuiz, compile, diagnose, makeRng, retryItems } from './engine.js';
import { areaGrid, boxes, columnSum, counters, fractionBars, numberLine, placeTable, ruler } from './visuals.js';

const TEXTS = { en, fr };
const $ = (sel, root = document) => root.querySelector(sel);
const main = $('#main');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// localStorage can be missing or blocked: the page works without it.
const memory = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* nothing to do */ } },
};

let lang = memory.get('hidden-rule-lang')
  ?? ((navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en');
let T = TEXTS[lang];
let quiz = null;                                   // the student's session and what follows it
const klass = { skill: 'subtraction', version: 1, rows: [], result: null };

// 0.5 → 0,5 in French; -3 → −3 everywhere.
const show = (s) => {
  const x = String(s).replace(/-(?=\d)/g, '−');
  return T.point === ',' ? x.replace(/(\d)\.(\d)/g, '$1,$2').replace(/^\.$/, ',') : x;
};
// "3.43 ? 3.7" is written "3.43 or 3.7".
const label = (skill, item) => show(skill.text(item)).replace(' ? ', ` ${T.ui.or} `);
const fracHtml = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;

// ------------------------------------------------------------------- pieces

function top(view) {
  const u = T.ui;
  $('#top').innerHTML = `<a class="brand" href="#/">${u.title}</a>
    <nav aria-label="${u.title}">
      ${view === 'home' ? '' : `<a class="wide" href="#/">${u.home}</a>`}
      <a href="#/how"${view === 'how' ? ' aria-current="page"' : ''}>${u.how}</a>
      <a href="#/class"${view === 'class' ? ' aria-current="page"' : ''}>${u.klass}</a>
      <button class="linklike" data-do="lang" lang="${lang === 'en' ? 'fr' : 'en'}">${u.language}</button>
    </nav>`;
  document.documentElement.lang = lang;
  document.title = u.title;
}

const say = (rule, small) => `<blockquote class="say${small ? ' small' : ''}"><span>${T.rules[rule].say}</span></blockquote>`;
const lines = (list, cls = '') => `<ul class="work-lines ${cls}">${list.map((l, i) => `<li style="animation-delay:${0.2 + i * 0.6}s">${esc(show(l))}</li>`).join('')}</ul>`;

function problemHtml(skill, item) {
  const s = skill.show(item);
  const u = T.ui;
  if (s.kind === 'column') {
    const slot = (cells) => `<div class="r typed" data-width="${cells}">${'<span class="d ans"></span>'.repeat(cells)}
      <input id="field" inputmode="none" autocomplete="off" maxlength="${cells}" aria-label="${esc(skill.text(item))}. ${u.yourAnswer}"></div>`;
    return columnSum({ a: s.top, b: s.bottom }, { slot });
  }
  if (s.kind === 'fractions') {
    return `<div class="sum-line on">${fracHtml(...s.parts[0])} + ${fracHtml(...s.parts[1])} =
      <span class="frac"><input id="field" class="field" inputmode="none" autocomplete="off" maxlength="4" aria-label="${esc(skill.text(item))}. ${u.yourAnswer}, ${u.top}"><input id="field2" class="field" inputmode="none" autocomplete="off" maxlength="4" aria-label="${u.yourAnswer}, ${u.bottom}"></span></div>`;
  }
  if (s.kind === 'compare') {
    return `<p class="lead on">${u.pickBigger}</p><div class="pick">${s.options.map((o) => `<button data-do="pick" data-v="${o}">${show(o)}</button>`).join('')}</div>`;
  }
  if (s.kind === 'equation') {
    return `<p class="lead on">${u.solveFor}</p><p class="sum-line on">${show(s.text)}</p>
      <div class="sum-line on">${s.ask} <input id="field" class="field" inputmode="none" autocomplete="off" maxlength="7" aria-label="${esc(skill.text(item))}. ${u.yourAnswer}"></div>`;
  }
  return `<div class="sum-line on">${show(s.text)} <input id="field" class="field" inputmode="none" autocomplete="off" maxlength="7" aria-label="${esc(skill.text(item))}. ${u.yourAnswer}"></div>`;
}

function keypad(skill) {
  const extra = { negatives: '−', equations: '−', decimals: T.point }[skill.id];
  const keys = ['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', extra ?? ''];
  return `<div class="pad">${keys.map((k) => (k ? `<button data-do="key" data-k="${k}"${k === '⌫' ? ` aria-label="${T.ui.clear}"` : ''}>${k}</button>` : '<button disabled aria-hidden="true"></button>')).join('')}</div>`;
}

// --------------------------------------------------------------------- home

const DEMO = { a: 503, b: 47 };
const DEMO_RULES = ['smaller-from-larger', 'no-decrement', 'borrow-from-zero', 'borrow-across-zero', 'stops-at-zero', 'quit-when-blank', 'add-instead'];
let demo = 'smaller-from-larger';

function demoHtml() {
  const u = T.ui;
  const values = DEMO_RULES.map((id) => [id, Number(skillById('subtraction').rules.find((r) => r.id === id).apply(DEMO))]);
  const ok = demo === 'correct';
  const stage = demo === 'add-instead'
    ? columnSum(DEMO, { answer: DEMO.a + DEMO.b })
    : columnSum(DEMO, { rule: ok ? 'none' : demo });
  return `<h2>${u.demoTitle}</h2><p class="hint">${u.demoHint}</p>
    <div class="stage">${stage}</div>
    <div class="chips" role="group" aria-label="${u.demoTitle}">${values.map(([id, v]) => `<button class="chip" data-do="demo" data-id="${id}" aria-pressed="${demo === id}">${v}</button>`).join('')}<button class="chip" data-do="demo" data-id="correct" aria-pressed="${ok}">${DEMO.a - DEMO.b}</button></div>
    <div class="thinks" aria-live="polite">${ok ? `<p class="goodtxt">${u.demoRight}</p>` : `<p class="hint">${u.demoFound}</p>${say(demo, true)}`}</div>`;
}

function home() {
  const u = T.ui;
  main.innerHTML = `<section class="hero">
      <div class="words"><h1 class="on">${u.tagline}</h1><p class="lead on">${u.intro}</p></div>
      <div class="demo" id="demo">${demoHtml()}</div>
      <div id="topics"><h2 class="on">${u.start}</h2><p class="hint on">${u.startHint}</p>
      <ul class="topics">${SKILLS.map((s) => `<li><button class="topic" data-do="start" data-id="${s.id}"><span class="ex">${T.skills[s.id].example}</span><b>${T.skills[s.id].title}</b></button></li>`).join('')}</ul></div>
    </section>
    <section class="band"><div><h2>${u.teacherTitle}</h2><p>${u.teacherHint}</p></div><a class="btn plain" href="#/class">${u.teacherGo}</a></section>`;
}

// --------------------------------------------------------------------- quiz

function begin(id) {
  const skill = skillById(id);
  quiz = { skill, session: new Session(skill), step: 'ask', count: 1 };
  quiz.item = quiz.session.next();
  go(`#/quiz/${id}`);
}

function suspects() {
  const alive = quiz.session.alive();
  const left = alive.filter(Boolean).length;
  const one = left === 1 && quiz.session.asked.length > 1;
  return `<span class="suspects" aria-live="polite"><span>${one ? T.ui.suspectsOne : `${T.ui.suspects}: ${left}`}</span><span aria-hidden="true">${alive.map((a) => `<i class="${a ? '' : 'out'}"></i>`).join('')}</span></span>`;
}

function ask() {
  const u = T.ui;
  const s = quiz.skill;
  const pick = s.show(quiz.item).kind === 'compare';
  main.innerHTML = `<section class="quiz">
    <h1 class="skip">${T.skills[s.id].title}</h1>
    <div class="bar"><b class="on">${u.question} ${quiz.count}</b>${suspects()}</div>
    <div class="problem">${problemHtml(s, quiz.item)}</div>
    <p class="note" role="alert" id="note"></p>
    ${pick ? '' : keypad(s)}
    <div class="actions">${pick ? '' : `<button class="btn" data-do="check">${u.check}</button>`}<button class="btn plain" data-do="skip">${u.skip}</button></div>
  </section>`;
  $('#field')?.focus({ preventScroll: true });
}

function readField() {
  const a = $('#field')?.value ?? '';
  const b = $('#field2');
  return parseAnswer(quiz.skill, b ? `${a}/${b.value}` : a);
}

function submit(value) {
  if (value === undefined) { $('#note').textContent = T.ui.notNumber; $('#field')?.focus(); return; }
  if (quiz.step === 'retry') return retryAnswer(value);
  const verdict = quiz.session.answer(value);
  if (verdict) {
    quiz.verdict = verdict;
    quiz.step = verdict.type;
    if (verdict.type === 'rule') {
      quiz.proof = quiz.session.asked.filter((q) => q.answer !== null && q.answer !== q.row.right
        && verdict.rule.apply(q.row.item) === q.answer);
      // the simplest problem is the best one to look at
      quiz.shown = [...quiz.proof].sort((x, y) => (x.row.item.effort ?? 0) - (y.row.item.effort ?? 0))[0];
    }
    reveal();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
    return;
  }
  quiz.count += 1;
  quiz.item = quiz.session.next();
  ask();
}

// ------------------------------------------------------------------- reveal

function replay() {
  const { item } = quiz.shown.row;
  const id = quiz.verdict.rule.id;
  if (quiz.skill.id === 'subtraction' && id !== 'add-instead') return columnSum(item, { rule: id });
  return lines(quiz.verdict.rule.lines(item), 'wrong');
}

// What the student can check without believing us.
function witness() {
  const { row, answer } = quiz.shown;
  const it = row.item;
  const C = T.check;
  const t = T.draw;
  const ans = show(answer);
  const right = show(row.right);
  const room = Math.max(260, main.clientWidth - 40);
  switch (quiz.skill.id) {
    case 'subtraction':
      return [C.subtraction({ ...it, ans, back: Number(answer) + it.b }), columnSum({ a: Number(answer), b: it.b }, { sign: '+', answer: Number(answer) + it.b })];
    case 'negatives': {
      const to = Number(row.right);
      return [C.negatives({ a: show(it.a), up: to > it.a, k: Math.abs(to - it.a), right, ans }), numberLine(it.a, to, Number(answer), t, Math.min(room, 640))];
    }
    case 'fractions': {
      const v = answer.split('/').reduce((a, b) => a / b);
      const [p, q] = [it.n1 / it.d1, it.n2 / it.d2];
      const big = p >= q ? `${it.n1}/${it.d1}` : `${it.n2}/${it.d2}`;
      // the fraction as the rule wrote it, not reduced
      const raw = quiz.verdict.rule.lines(it).at(-1);
      return [v < Math.max(p, q) ? C.fractionsLess({ big }) : C.fractionsMore({ right }), fractionBars(it, /^\d+\/\d+$/.test(raw) ? raw : answer, t, room)];
    }
    case 'decimals': {
      if (it.t === 'cmp') return [C.cmp({ right }), ruler(it.x, it.y, t, show, room)];
      if (it.t === 'add') {
        const d = Math.max(...[it.x, it.y].map((s) => s.split('.')[1].length));
        return [C.add({ right, ans }), placeTable([{ v: it.x, fill: true }, { v: it.y, fill: true, op: '+' }, { v: Number(row.right).toFixed(d), cls: 'sum' }], show)];
      }
      if (it.t === 'mul') return [C.mul({ n: Math.round(Number(row.right) * 100), right }), areaGrid(it.x, it.y, t)];
      return [C.ten({ x: show(it.x) }), placeTable([{ v: it.x }, { v: row.right, cls: 'sum' }], show)];
    }
    case 'order':
      return [C[it.t]({ ...it, right }), counters(it)];
    default: {
      const x = Number(answer);
      const value = it.a * x + it.b;
      const calc = `${it.a === 1 ? '' : `${it.a} × `}${show(x)}${it.b ? ` ${it.b > 0 ? '+' : '−'} ${Math.abs(it.b)}` : ''}`;
      return [C.equations({ calc: it.a === 1 && !it.b ? show(x) : calc, value: show(value), c: it.c }), boxes(it)];
    }
  }
}

function evidence() {
  const h = quiz.session.hyps.findIndex((x) => x.id === quiz.verdict.rule.id);
  return `<details><summary>${T.ui.evidence}</summary><div class="scroll"><table><thead><tr>${T.ui.evHead.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>
    ${quiz.session.asked.map((q) => {
    const said = q.row.outcomes[q.row.codes[h]];
    const cls = q.answer === q.row.right ? 'goodtxt' : 'badtxt';
    return `<tr><td>${esc(label(quiz.skill, q.row.item))}</td><td class="${cls}">${q.answer === null ? '?' : esc(show(q.answer))}</td><td>${esc(show(q.row.right))}</td><td>${said === undefined ? '' : esc(show(said))}</td></tr>`;
  }).join('')}</tbody></table></div></details>`;
}

const againButtons = () => `<div class="actions" style="justify-content:flex-start"><a class="btn" href="#/">${T.ui.again}</a><button class="btn plain" data-do="start" data-id="${quiz.skill.id}">${T.ui.sameAgain}</button></div>`;

function reveal() {
  const u = T.ui;
  if (quiz.step === 'solid' || quiz.step === 'none') {
    const solid = quiz.step === 'solid';
    main.innerHTML = `<section class="reveal"><div class="strip ${solid ? 'key' : ''}"><h1>${solid ? u.solidTitle : u.noneTitle}</h1><p class="lead">${solid ? u.solidText : u.noneText}</p>${againButtons()}</div></section>`;
    return;
  }
  const { rule, hits, wrong } = quiz.verdict;
  const { item } = quiz.shown.row;
  const text = T.rules[rule.id];
  const fix = text.fix.replace(/\{a\}/g, item.a ?? 2);
  const q = label(quiz.skill, item);
  const [checkText, drawing] = quiz.confirmed === 'yes' ? witness() : ['', ''];
  main.innerHTML = `<section class="reveal">
    <div class="found">
      <div class="strip"><h1 style="font-size:24px;line-height:36px">${u.foundTitle}</h1>${say(rule.id)}
        <p class="hint">${u.foundCount(hits, wrong)}</p>
        ${quiz.confirmed ? '' : `<p><b>${u.isItYou}</b></p><div class="actions" style="margin:0;justify-content:flex-start"><button class="btn" data-do="yes">${u.yes}</button><button class="btn plain" data-do="no">${u.no}</button></div>`}
      </div>
      <div class="strip"><h2 style="font-size:20px;line-height:24px">${u.howYouGot(q, show(quiz.shown.answer))}</h2>
        <div id="replay">${replay()}</div>
        <button class="linklike" data-do="replay">${u.replay}</button></div>
    </div>
    ${quiz.confirmed === 'no' ? `<div class="strip" id="more"><h2 tabindex="-1">${u.noTitle}</h2><p>${u.noText}</p>${evidence()}${againButtons()}</div>` : ''}
    ${quiz.confirmed === 'yes' ? `
    <div class="strip" id="more"><h2 tabindex="-1">${u.feelsRight}</h2><p class="lead">${show(text.why)}</p></div>
    <div class="strip"><div class="pair"><div><h2>${u.catchIt}</h2><p class="lead">${checkText}</p></div><div class="scroll">${drawing}</div></div></div>
    <div class="strip key"><div class="pair"><div><h2>${u.always}</h2><p class="lead">${show(fix)}</p></div>
      <div><h3>${u.stepsRight}</h3>${quiz.skill.id === 'subtraction' ? columnSum(item, { rule: 'none' }) : lines(quiz.skill.solve(item), 'right')}</div></div>
      <div class="actions" style="justify-content:flex-start;margin-top:0"><button class="btn" data-do="retry">${u.tryAgain}</button><span class="hint" style="align-self:center">${u.tryHint}</span></div></div>
    <div class="strip">${evidence()}<details><summary>${u.forTeacher}</summary><p>${show(text.teach)}</p></details></div>` : ''}
  </section>`;
}

// -------------------------------------------------------- three more questions

function startRetry() {
  quiz.retry = { items: retryItems(quiz.session, quiz.verdict.rule, 3), k: 0, good: 0, old: 0, done: null };
  quiz.step = 'retry';
  retryAsk();
}

function retryAsk() {
  const u = T.ui;
  const r = quiz.retry;
  quiz.item = r.items[r.k].item;
  const s = quiz.skill;
  const pick = s.show(quiz.item).kind === 'compare';
  main.innerHTML = `<section class="quiz">
    <div class="bar"><b class="on">${r.k + 1} / ${r.items.length}</b><span class="hint on">${u.tryHint}</span></div>
    <div class="problem">${problemHtml(s, quiz.item)}</div>
    <p class="note" role="alert" id="note"></p>
    <div id="under">${pick ? '' : keypad(s)}
    <div class="actions">${pick ? '' : `<button class="btn" data-do="check">${u.check}</button>`}<button class="btn plain" data-do="skip">${u.skip}</button></div></div>
  </section>`;
  $('#field')?.focus({ preventScroll: true });
}

function retryAnswer(value) {
  const u = T.ui;
  const r = quiz.retry;
  const { right, old } = r.items[r.k];
  const kind = value === right ? 'gone' : value === old ? 'back' : 'other';
  if (kind === 'gone') r.good += 1;
  if (kind === 'back') r.old += 1;
  main.querySelectorAll('.problem input, .problem button').forEach((el) => { el.disabled = true; });
  $('#under').innerHTML = `<p class="lead on" role="status" style="text-align:center"><span class="${kind === 'gone' ? 'goodtxt' : 'badtxt'}">${u[kind]} ${esc(show(kind === 'gone' ? old : right))}.</span></p>
    ${kind === 'gone' ? '' : `<div style="display:grid;justify-items:center;margin-top:12px">${quiz.skill.id === 'subtraction' ? columnSum(quiz.item, { rule: 'none' }) : lines(quiz.skill.solve(quiz.item), 'right')}</div>`}
    <div class="actions"><button class="btn" data-do="next">${u.next}</button></div>`;
  $('[data-do=next]').focus();
}

function retryNext() {
  const r = quiz.retry;
  r.k += 1;
  if (r.k < r.items.length) return retryAsk();
  const u = T.ui;
  const gone = r.good >= 2;
  const title = !gone ? u.endBack : r.old ? u.endFading : u.endGone;
  main.innerHTML = `<section class="reveal"><div class="strip ${gone ? 'key' : ''}"><h1>${title}</h1>
    <p class="lead">${gone ? u.endGoneText(r.good) : ''} ${gone && !r.old ? '' : u.endBackText}</p>
    ${gone ? '' : `<h3>${u.always}</h3><p>${show(T.rules[quiz.verdict.rule.id].fix.replace(/\{a\}/g, 2))}</p>`}
    ${againButtons()}</div></section>`;
  quiz.step = 'end';
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// -------------------------------------------------------------------- class

const sizeOf = (skill) => skill.paperSize ?? PAPER_SIZE;
function paper() {
  const skill = skillById(klass.skill);
  const picked = bestFixedQuiz(skill, sizeOf(skill), klass.version);
  const { table } = compile(skill);
  // easy ones first, and the same kind of question side by side
  return picked.sort((a, b) => (table[a].item.effort ?? 0) - (table[b].item.effort ?? 0) || a - b);
}

function sheetHtml() {
  const u = T.ui;
  const skill = skillById(klass.skill);
  const { table } = compile(skill);
  const items = paper();
  const h = Math.floor(205 / Math.ceil(items.length / 2));
  return `<header><b>${T.skills[skill.id].title}</b><span>${u.quizName}: <span class="line"></span></span></header>
    <p>${u.quizLine}</p>
    <ol style="--h:${h}mm">${items.map((i, k) => {
    const { item } = table[i];
    const s = skill.show(item);
    let body;
    if (s.kind === 'column') body = columnSum({ a: s.top, b: s.bottom });
    else if (s.kind === 'fractions') body = `<div class="sum-line">${fracHtml(...s.parts[0])} + ${fracHtml(...s.parts[1])} =</div>`;
    else if (s.kind === 'compare') body = `<div class="sum-line">${u.pickBigger} &nbsp; ${show(s.options[0])} &nbsp;&nbsp; ${show(s.options[1])}</div>`;
    else body = `<div class="sum-line">${show(s.text)}${s.ask ? ` &nbsp;&nbsp; ${s.ask}` : ''}</div>`;
    return `<li><b>${k + 1}</b>${body}</li>`;
  }).join('')}</ol>
    <footer>${u.quizFoot}. ${u.version} ${'ABCD'[klass.version - 1]}.</footer>`;
}

const emptyRow = () => ({ name: '', answers: Array(sizeOf(skillById(klass.skill))).fill('') });

function answersTable() {
  const u = T.ui;
  const skill = skillById(klass.skill);
  const { table } = compile(skill);
  const items = paper();
  while (klass.rows.length < 6) klass.rows.push(emptyRow());
  return `<div class="scroll"><table class="answers"><thead><tr><th>${u.pupil}</th>${items.map((i, k) => `<th>${k + 1}<br>${esc(label(skill, table[i].item))}</th>`).join('')}</tr></thead>
    <tbody>${klass.rows.map((r, y) => `<tr><td><input data-y="${y}" data-x="-1" value="${esc(r.name)}" aria-label="${u.pupil} ${y + 1}"></td>${items.map((_, x) => `<td><input data-y="${y}" data-x="${x}" value="${esc(show(r.answers[x] ?? ''))}" aria-label="${esc(r.name || `${u.pupil} ${y + 1}`)}, ${x + 1}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function exampleClass() {
  const names = ['Adam', 'Lina', 'Noah', 'Sara', 'Yanis', 'Emma', 'Hugo', 'Inès', 'Maya', 'Ilyes', 'Zoé', 'Sami', 'Rose', 'Omar'];
  const skill = skillById(klass.skill);
  const { hyps, table } = compile(skill);
  const rng = makeRng(77 + klass.version);
  const items = paper();
  const [r1, r2, r3] = [2, 3, 4];
  const plan = [r1, r1, r2, 0, r1, r2, r3, r1, 0, r2, r3, 0, r1, 1];
  klass.rows = names.map((name, k) => ({
    name,
    answers: items.map((i) => {
      const row = table[i];
      const h = plan[k];
      if (h === 1) return rng() < 0.3 ? row.right : row.outcomes[Math.floor(rng() * row.outcomes.length)];
      if (rng() < 0.05) return '';
      return row.outcomes[Math.max(0, row.codes[h])];
    }),
  }));
}

function findGroups() {
  const skill = skillById(klass.skill);
  const { table } = compile(skill);
  const items = paper();
  const groups = new Map();
  for (const r of klass.rows) {
    const answers = r.answers.map((a) => (String(a).trim() === '' ? null : parseAnswer(skill, a) ?? `?${a}`));
    if (!answers.some((a) => a !== null)) continue;
    const name = r.name.trim() || `${T.ui.pupil} ${klass.rows.indexOf(r) + 1}`;
    const few = answers.filter((a) => a !== null).length < 4;
    const v = diagnose(skill, items, answers);
    const key = few ? 'empty' : v.type === 'rule' ? v.rule.id : v.type;
    if (!groups.has(key)) groups.set(key, { key, names: [], example: null });
    const g = groups.get(key);
    g.names.push(name);
    if (v.type === 'rule' && !g.example) {
      // an answer that only this rule gives, if there is one
      const wrong = items.filter((n) => { const a = v.rule.apply(table[n].item); return a !== null && a !== table[n].right; });
      const alone = (n) => skill.rules.filter((x) => x.apply(table[n].item) === v.rule.apply(table[n].item)).length === 1;
      const i = wrong.find(alone) ?? wrong[0];
      g.example = [label(skill, table[i].item), v.rule.apply(table[i].item)];
    }
  }
  const order = (g) => (g.key === 'solid' ? 2 : g.key === 'none' ? 1 : g.key === 'empty' ? 3 : 0);
  klass.result = [...groups.values()].sort((a, b) => order(a) - order(b) || b.names.length - a.names.length);
}

function groupsHtml() {
  const u = T.ui;
  if (!klass.result) return '';
  const names = (g) => `<ul class="names">${g.names.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`;
  return `<div class="groups">${klass.result.map((g) => {
    const head = `<h3>${u.pupilsN(g.names.length)}</h3>`;
    if (g.key === 'solid') return `<div class="strip key"><h2>${u.groupSolid}</h2>${head}${names(g)}<p>${u.groupSolidText}</p></div>`;
    if (g.key === 'none') return `<div class="strip"><h2>${u.groupNone}</h2>${head}${names(g)}<p>${u.groupNoneText}</p></div>`;
    if (g.key === 'empty') return `<div class="strip"><h2>${u.groupEmpty}</h2>${names(g)}</div>`;
    return `<div class="strip">${head}${names(g)}<p class="hint">${u.theySay}</p>${say(g.key, true)}
      <p><b>${u.typical}:</b> ${esc(g.example[0])} → <span class="badtxt">${esc(show(g.example[1]))}</span></p>
      <p><b>${u.teachThis}.</b> ${show(T.rules[g.key].teach)}</p></div>`;
  }).join('')}<div class="noprint"><button class="btn plain" data-do="print-groups">${u.printGroups}</button></div></div>`;
}

function classPage() {
  const u = T.ui;
  main.innerHTML = `<section class="reveal"><div class="on"><h1>${u.classTitle}</h1><p class="lead">${u.classIntro}</p></div>
    <div class="steps">
      <div class="strip noprint"><h2>${u.step1}</h2><div class="controls">
        <label>${u.topic}<select data-do="topic">${SKILLS.map((s) => `<option value="${s.id}"${s.id === klass.skill ? ' selected' : ''}>${T.skills[s.id].title}</option>`).join('')}</select></label>
        <label>${u.version}<select data-do="version">${[1, 2, 3, 4].map((v) => `<option value="${v}"${v === klass.version ? ' selected' : ''}>${'ABCD'[v - 1]}</option>`).join('')}</select></label>
        <button class="btn" data-do="print">${u.print}</button></div><p class="hint">${u.versionHint}</p></div>
      <div class="strip noprint"><h2>${u.step2}</h2><p class="hint">${u.fillHint}</p>${answersTable()}
        <div class="actions" style="margin:0;justify-content:flex-start"><button class="btn" data-do="group">${u.group}</button><button class="btn plain" data-do="example">${u.demo}</button><button class="btn plain" data-do="add-row">${u.addRow}</button><button class="btn plain" data-do="empty">${u.clearAll}</button></div>
        <p class="hint">${u.privacy}</p></div>
      ${klass.result ? `<div id="groups"><h2 class="on" style="margin-bottom:24px" tabindex="-1">${u.step3}</h2>${groupsHtml()}</div>` : ''}
    </div></section>`;
}

// ------------------------------------------------------------------- events

// The address keeps the place (#/class), so links and the back button work.
let place = location.hash;
function go(where) {
  place = where;
  if (window.top === window) history.pushState(null, '', where);   // not inside a preview frame
  route();
  window.scrollTo(0, 0);
}

function route() {
  const [, view = '', id] = place.split('/');
  if (view === 'quiz' && skillById(id)) {
    if (!quiz || quiz.skill.id !== id || quiz.step === 'end') {
      quiz = { skill: skillById(id), session: new Session(skillById(id)), step: 'ask', count: 1 };
      quiz.item = quiz.session.next();
    }
    top('quiz');
    if (quiz.step === 'ask') ask();
    else if (quiz.step === 'retry') retryAsk();
    else reveal();
    return;
  }
  if (view === 'class') { top('class'); classPage(); return; }
  if (view === 'how') { top('how'); main.innerHTML = howPage(lang); return; }
  top('home');
  home();
}

function typeKey(k) {
  const active = document.activeElement?.matches?.('#field, #field2') ? document.activeElement : (quiz.last ?? $('#field'));
  if (!active || active.disabled) return;
  if (k === '⌫') active.value = active.value.slice(0, -1);
  else if (k === '−') active.value = active.value.startsWith('−') ? active.value.slice(1) : `−${active.value}`;
  else if (active.value.length < active.maxLength) active.value += k;
  active.dispatchEvent(new Event('input', { bubbles: true }));
}

const actions = {
  lang() { lang = lang === 'en' ? 'fr' : 'en'; T = TEXTS[lang]; memory.set('hidden-rule-lang', lang); route(); },
  demo(el) { demo = el.dataset.id; $('#demo').innerHTML = demoHtml(); $(`[data-id="${demo}"]`, $('#demo')).focus({ preventScroll: true }); },
  start: (el) => begin(el.dataset.id),
  key: (el) => typeKey(el.dataset.k),
  check: () => submit(readField()),
  skip: () => submit(null),
  pick(el) { el.setAttribute('aria-pressed', 'true'); submit(parseAnswer(quiz.skill, el.dataset.v)); },
  yes() { quiz.confirmed = 'yes'; reveal(); $('#more h2').focus({ preventScroll: true }); $('#more').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  no() { quiz.confirmed = 'no'; reveal(); $('#more h2').focus({ preventScroll: true }); $('#more').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  replay() { $('#replay').innerHTML = replay(); },
  retry() { startRetry(); window.scrollTo(0, 0); },
  next: () => retryNext(),
  print() { $('#sheet').innerHTML = sheetHtml(); document.body.classList.add('quiz-print'); window.print(); },
  'print-groups': () => window.print(),
  group() { findGroups(); classPage(); $('#groups h2')?.focus({ preventScroll: true }); $('#groups')?.scrollIntoView({ behavior: 'smooth' }); },
  example() { exampleClass(); klass.result = null; classPage(); },
  'add-row'() { klass.rows.push(emptyRow()); classPage(); },
  empty() { klass.rows = []; klass.result = null; classPage(); },
};

document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#/"]');
  if (link && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(link.getAttribute('href')); return; }
  const el = e.target.closest('[data-do]');
  if (el && el.tagName !== 'SELECT' && actions[el.dataset.do]) actions[el.dataset.do](el);
});
document.addEventListener('mousedown', (e) => { if (e.target.closest('.pad')) e.preventDefault(); });
document.addEventListener('focusin', (e) => { if (quiz && e.target.matches('#field, #field2')) quiz.last = e.target; });
document.addEventListener('change', (e) => {
  const what = e.target.dataset.do;
  if (what === 'topic') { klass.skill = e.target.value; klass.rows = []; klass.result = null; classPage(); }
  if (what === 'version') { klass.version = Number(e.target.value); klass.rows = []; klass.result = null; classPage(); }
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.y !== undefined) {
    const row = klass.rows[el.dataset.y];
    if (el.dataset.x === '-1') row.name = el.value; else row.answers[el.dataset.x] = el.value;
    return;
  }
  const typed = el.closest?.('.typed');
  if (typed) {
    el.value = el.value.replace(/\D/g, '').slice(0, Number(typed.dataset.width));
    const cells = typed.querySelectorAll('.d');
    const s = el.value.padStart(cells.length, ' ');
    cells.forEach((c, i) => { c.textContent = s[i].trim(); });
  }
  if (el.matches('#field, #field2')) $('#note').textContent = '';
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches?.('#field, #field2')) return;
  e.preventDefault();
  if (e.target.id === 'field' && $('#field2') && !$('#field2').value) $('#field2').focus();
  else submit(readField());
});
// a table copied from a spreadsheet
document.addEventListener('paste', (e) => {
  const el = e.target;
  if (el.dataset?.y === undefined) return;
  const data = e.clipboardData.getData('text');
  if (!/[\t\n]/.test(data)) return;
  e.preventDefault();
  data.replace(/\r/g, '').replace(/\n+$/, '').split('\n').forEach((l, dy) => {
    const y = Number(el.dataset.y) + dy;
    while (klass.rows.length <= y) klass.rows.push(emptyRow());
    l.split('\t').forEach((v, dx) => {
      const x = Number(el.dataset.x) + dx;
      if (x === -1) klass.rows[y].name = v.trim();
      else if (x < klass.rows[y].answers.length) klass.rows[y].answers[x] = v.trim();
    });
  });
  classPage();
});
window.addEventListener('afterprint', () => document.body.classList.remove('quiz-print'));
window.addEventListener('popstate', () => { place = location.hash; route(); });

route();
