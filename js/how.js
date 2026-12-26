// Hidden Rule: the "How it works" page, in both languages.
import stats from './evaluation.js';

const pct = (x, lang) => `${x > 0 && x < 0.01 ? '&lt;' : ''}${Math.max(1, Math.round(x * 100))}${lang === 'fr' ? '\u00a0' : ''}%`;
const pct1 = (x, lang) => `${(x * 100).toFixed(1).replace('.', lang === 'fr' ? ',' : '.')}${lang === 'fr' ? '\u00a0' : ''}%`;
const n = (x, lang) => x.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US');
const { withRule: w, soundStudents: ok, guessingStudents: g } = stats;

const SOURCES = [
  'Brown, J. S., &amp; Burton, R. R. (1978). Diagnostic models for procedural bugs in basic mathematical skills. <i>Cognitive Science</i>, 2(2), 155–192.',
  'Cox, L. S. (1975). Systematic errors in the four vertical algorithms in normal and handicapped populations. <i>Journal for Research in Mathematics Education</i>, 6(4), 202–220.',
  'VanLehn, K. (1982). Bugs are not enough: empirical studies of bugs, impasses and repairs in procedural skills. <i>Journal of Mathematical Behavior</i>, 3(2), 3–71.',
  'VanLehn, K. (1990). <i>Mind Bugs: The Origins of Procedural Misconceptions</i>. MIT Press.',
  'Steinle, V., &amp; Stacey, K. (1998). The incidence of misconceptions of decimal notation amongst students in Grades 5 to 10. MERGA 21.',
  'Vlassis, J. (2004). Making sense of the minus sign or becoming flexible in “negativity”. <i>Learning and Instruction</i>, 14(5), 469–484.',
  'Booth, L. R. (1988). Children’s difficulties in beginning algebra. In <i>The Ideas of Algebra, K–12</i>. NCTM.',
  'Schroeder, N. L., &amp; Kucera, A. C. (2022). Refutation text facilitates learning: a meta-analysis of between-subjects experiments. <i>Educational Psychology Review</i>, 34, 957–987.',
];

const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

const en = () => `<section class="prose">
  <h1>How it works</h1>
  <p class="lead">In 1978, John Seely Brown and Richard Burton went through the subtraction tests of 1,325 students in grades 4 to 6. Nearly 40% of them followed a wrong procedure, and followed it consistently. A grade says how many answers are wrong. Hidden Rule asks which rule would give exactly those answers.</p>

  <h2>What the app does</h2>
  <ul>
    <li><b>It knows 38 wrong rules in six topics.</b> Each one is a small function: give it a problem and it answers the way a student who believes in that rule would.</li>
    <li><b>It asks the most useful question next.</b> After each answer, it picks the problem that will tell the remaining rules apart best.</li>
    <li><b>It waits for proof.</b> A rule is named when it gives exactly the student’s wrong answer three times (twice if the questions run out) and explains most of the mistakes. Then the student says whether that is really what happened.</li>
    <li><b>It lets the student check.</b> Put the number back, count the dots, compare the bars. Nobody has to take the app’s word for it. Naming a misconception and then refuting it helps people learn: a review of 44 comparisons found a moderate gain (g = 0.41).</li>
    <li><b>It tries again,</b> with three problems where the old rule always fails.</li>
  </ul>

  <h2>Does it find the right rule?</h2>
  <p>We simulated ${n(w.adaptive.students, 'en')} students. Each one followed one wrong rule and slipped on 1 answer in 10.</p>
  ${table(['Method', 'Right rule found', 'Wrong rule named', 'Questions'], [
    ['Hidden Rule on screen', `<b>${pct(w.adaptive.found)}</b>`, pct(w.adaptive.wrongRule), w.adaptive.questions.toFixed(1)],
    ['Hidden Rule paper quiz', `<b>${pct(w.paper.found)}</b>`, pct(w.paper.wrongRule), '8 or 10'],
    ['Ordinary worksheet, same analysis', pct(w.random.found), pct(w.random.wrongRule), '8 or 10'],
  ])}
  <p>Of the simulated students who used the right method, ${pct1(ok.adaptive.found, 'en')} were told that nothing was wrong.</p>

  <h2>What it can’t do</h2>
  <ul>
    <li>These are simulated students. It has not been tried in a real classroom yet.</li>
    <li>A student who answers at random is still given a rule ${pct(g.adaptive.wrongRule)} of the time. That is why the app asks “Is that how you did it?” before it explains anything.</li>
    <li>Students invent rules that nobody has listed. In VanLehn’s studies, experts with a much larger list could not explain the mistakes of about a third of the students.</li>
    <li>It looks for one rule at a time.</li>
  </ul>

  <h2>Privacy</h2>
  <p>No account, no server, no cookies. Names and answers stay in the browser tab and disappear when it closes. The only thing kept is the language you chose.</p>

  <h2>Who made it</h2>
  <p>Sobre Apps is one student, working with Claude (Anthropic) as coding agent. Claude wrote the code, the tests and the texts. There is no AI inside the app: every result comes from rules you can read in the <a href="https://github.com/sobre-apps/hidden-rule">source code</a>, which is free to reuse (MIT license).</p>

  <h2>Sources</h2>
  <ul>${SOURCES.map((s) => `<li>${s}</li>`).join('')}</ul>
</section>`;

const fr = () => `<section class="prose">
  <h1>Comment ça marche</h1>
  <p class="lead">En 1978, John Seely Brown et Richard Burton ont repris les tests de soustraction de 1 325 élèves de 9 à 12 ans. Près de 40 % suivaient une méthode fausse, et la suivaient avec constance. Une note dit combien de réponses sont fausses. La règle cachée cherche quelle règle donnerait exactement ces réponses-là.</p>

  <h2>Ce que fait l’appli</h2>
  <ul>
    <li><b>Elle connaît 38 fausses règles dans six sujets.</b> Chacune est une petite fonction : on lui donne un calcul, elle répond comme un élève qui croit à cette règle.</li>
    <li><b>Elle pose la question la plus utile.</b> Après chaque réponse, elle choisit le calcul qui départagera le mieux les règles encore possibles.</li>
    <li><b>Elle attend des preuves.</b> Une règle n’est nommée que si elle donne exactement la mauvaise réponse de l’élève trois fois (deux si les questions s’arrêtent là) et si elle explique la plupart des erreurs. Ensuite, c’est l’élève qui dit si c’est bien ce qui s’est passé.</li>
    <li><b>Elle laisse l’élève vérifier.</b> On remet le nombre, on compte les points, on compare les barres. Personne n’est obligé de croire l’appli. Nommer une idée fausse puis la réfuter aide à apprendre : une revue de 44 comparaisons trouve un gain moyen (g = 0,41).</li>
    <li><b>Elle recommence,</b> avec trois calculs où l’ancienne règle se trompe toujours.</li>
  </ul>

  <h2>Trouve-t-elle la bonne règle ?</h2>
  <p>Nous avons simulé ${n(w.adaptive.students, 'fr')} élèves. Chacun suivait une fausse règle et faisait une étourderie sur 10 réponses.</p>
  ${table(['Méthode', 'Bonne règle trouvée', 'Mauvaise règle nommée', 'Questions'], [
    ['La règle cachée, à l’écran', `<b>${pct(w.adaptive.found, 'fr')}</b>`, pct(w.adaptive.wrongRule, 'fr'), w.adaptive.questions.toFixed(1).replace('.', ',')],
    ['La règle cachée, sur papier', `<b>${pct(w.paper.found, 'fr')}</b>`, pct(w.paper.wrongRule, 'fr'), '8 ou 10'],
    ['Fiche ordinaire, même analyse', pct(w.random.found, 'fr'), pct(w.random.wrongRule, 'fr'), '8 ou 10'],
  ])}
  <p>Parmi les élèves simulés qui avaient la bonne méthode, ${pct1(ok.adaptive.found, 'fr')} ont appris que tout allait bien.</p>

  <h2>Ce qu’elle ne sait pas faire</h2>
  <ul>
    <li>Ce sont des élèves simulés. Elle n’a pas encore été essayée dans une vraie classe.</li>
    <li>Un élève qui répond au hasard reçoit quand même une règle dans ${pct(g.adaptive.wrongRule, 'fr')} des cas. C’est pour ça que l’appli demande « C’est bien comme ça que tu as fait ? » avant d’expliquer.</li>
    <li>Les élèves inventent des règles que personne n’a listées. Dans les études de VanLehn, des experts avec une liste bien plus longue n’ont pas pu expliquer les erreurs d’environ un tiers des élèves.</li>
    <li>Elle cherche une seule règle à la fois.</li>
  </ul>

  <h2>Vie privée</h2>
  <p>Pas de compte, pas de serveur, pas de cookies. Les noms et les réponses restent dans l’onglet et disparaissent quand on le ferme. La seule chose gardée est la langue choisie.</p>

  <h2>Qui l’a faite</h2>
  <p>Sobre Apps, c’est un étudiant qui travaille avec Claude (Anthropic) comme agent de programmation. Claude a écrit le code, les tests et les textes. Il n’y a pas d’IA dans l’appli : chaque résultat vient de règles qu’on peut lire dans le <a href="https://github.com/sobre-apps/hidden-rule">code source</a>, libre de réutilisation (licence MIT).</p>

  <h2>Sources</h2>
  <ul>${SOURCES.map((s) => `<li>${s}</li>`).join('')}</ul>
</section>`;

export const howPage = (lang) => (lang === 'fr' ? fr() : en());
