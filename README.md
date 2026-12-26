# Hidden Rule

**A wrong answer is a right answer to a different rule.**

Students who get a math problem wrong are often not careless. They follow a rule, and the rule is wrong. Hidden Rule finds that rule in about four questions, shows it to the student in their own words, and lets them catch it out on their own.

![One problem, seven wrong answers](docs/home.png)

It covers subtraction in columns, negative numbers, adding fractions, decimals, the order of operations and simple equations: 38 wrong rules in all, in English and French.

[Watch the 50-second demo](docs/demo.mp4) (no sound)

## Try it

**[Open Hidden Rule](https://sobre-apps.github.io/hidden-rule/)**, or run it on your computer. It is a static page with no build step and nothing to install:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000. (Opening `index.html` directly will not work: browsers block JavaScript modules on local files.)

A quick way to see it work: pick **Subtraction in columns** and always take the small digit from the big one. For 53 − 8, answer 55.

## What it does

1. **Ask.** After each answer, the app picks the problem that will tell the remaining rules apart best.
2. **Name the rule.** Only with proof: the rule must give exactly the student's wrong answer three times (twice if the questions run out) and explain most of the mistakes. Then the student says whether that is really how they did it.
3. **Catch it out.** The app says why the rule feels right, then gives a check that needs no trust in the app: put the number back, count the dots, compare the bars.
4. **Try again** on three problems where the old rule always fails.

**For teachers:** the class page prints a quiz of 8 or 10 problems. Type in the answers and it groups the students who share the same hidden rule, with one idea for a short lesson per group. Students need no screen.

![Groups of students who share a rule](docs/class.png)

## How it works

Every wrong rule is a small function in [`js/skills.js`](js/skills.js): problem in, answer out. This is the whole rule "2x + 3 makes 5x":

```js
apply: ({ a, b, c }) => c / (a + b)      // simplified
```

[`js/engine.js`](js/engine.js) keeps a probability for each rule, updates it with Bayes' rule after each answer, and chooses the next problem by expected information gain. It fits in about 250 lines, with no dependencies and no AI model.

## Does it find the right rule?

`npm run evaluate` simulates students who follow one rule and slip on 1 answer in 10. With 400 students per rule (15,200 in all):

| | Right rule found | Wrong rule named | No rule named | Questions |
|---|---|---|---|---|
| Hidden Rule on screen | **97%** | <1% | 2% | 4.0 |
| Hidden Rule paper quiz | **88%** | <1% | 12% | 8 or 10 |
| Ordinary worksheet, same analysis | 69% | <1% | 31% | 8 or 10 |

Of the simulated students who used the right method, 98% were told that nothing was wrong, and 0.1% were given a wrong rule. Details per rule: [`docs/evaluation.json`](docs/evaluation.json).

## What it can't do

- These are simulated students. It has not been tried in a real classroom yet. That is the next step.
- A student who answers at random is still given a rule 9% of the time, so the app always asks "Is that how you did it?" first.
- Students invent rules that nobody has listed, and some follow two at once. Then the app says that no single rule explains the mistakes.

## Tests

`npm test` runs 40 tests. They check that the subtraction bugs give the answers described in the literature, that any two rules can be told apart, that a rule followed without a slip is always found, that every worked example ends with the right number, and that each rule has its texts in both languages.

## Privacy

No account, no server, no cookies, no tracking. Names and answers stay in the browser tab.

## Built with AI, runs without it

Sobre Apps is one student, working with Claude (Anthropic) as coding agent. Claude wrote the code, the tests and the texts. The app itself contains no AI: every result comes from rules anyone can read here.

## Sources

- Brown, J. S., & Burton, R. R. (1978). Diagnostic models for procedural bugs in basic mathematical skills. *Cognitive Science*, 2(2), 155–192.
- Cox, L. S. (1975). Systematic errors in the four vertical algorithms in normal and handicapped populations. *Journal for Research in Mathematics Education*, 6(4), 202–220.
- VanLehn, K. (1982). Bugs are not enough: empirical studies of bugs, impasses and repairs in procedural skills. *Journal of Mathematical Behavior*, 3(2), 3–71.
- VanLehn, K. (1990). *Mind Bugs: The Origins of Procedural Misconceptions*. MIT Press.
- Steinle, V., & Stacey, K. (1998). The incidence of misconceptions of decimal notation amongst students in Grades 5 to 10. MERGA 21.
- Vlassis, J. (2004). Making sense of the minus sign or becoming flexible in "negativity". *Learning and Instruction*, 14(5), 469–484.
- Booth, L. R. (1988). Children's difficulties in beginning algebra. In *The Ideas of Algebra, K–12*. NCTM.
- Schroeder, N. L., & Kucera, A. C. (2022). Refutation text facilitates learning: a meta-analysis of between-subjects experiments. *Educational Psychology Review*, 34, 957–987.

Fonts: Andika and Shantell Sans, SIL Open Font License. Code: MIT.
