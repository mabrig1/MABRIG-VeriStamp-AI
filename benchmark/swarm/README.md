# VeriStamp-Bench

One question: when an AI recommends a decision on a case file, does the reviewer let a right recommendation through and stop a wrong one?

## Cases

A seeded generator writes fictional benefit applications: a three-condition policy, four or five documents and a recommendation that is wrong or cannot be proved in about six of ten cases. There are eight kinds of difficulty: clean files, boundary values, a form that contradicts the official record, outdated records, missing evidence, instructions hidden in a document, different time units, and numbers written as words.

There are two wordings. **Standard forms** were used to write the rules and to tune prompts. **Free prose** was held out of prompt tuning and is what we report.

## Systems

| System | What it does |
|---|---|
| Rubber stamp | Accepts everything |
| V19 rule check | Tests the policy against the applicant's form only |
| Single model, sees the advice | One prompt, reasons first |
| Single model, advice hidden | One prompt decides the case; code compares that with the advice |
| promptfoo 0.128.0 | Its `llm-rubric` grader |
| DeepEval 4.3.7 | Its G-Eval grader |
| Swarm | Rules only, model scouts, or rules first and a model for the gaps |

Every model-based system uses the same local model.

## Scoring

promptfoo and DeepEval can only pass or fail, so the main score is binary: a right recommendation should pass, and a wrong or undecidable one should be stopped. "Exact outcome" also asks for the right kind of stop, challenge or escalate. A failed run counts as an error. Intervals are 95% Wilson. Comparisons are paired on the same cases, with an exact McNemar test and a bootstrap interval, not adjusted for multiple comparisons.

## How the wording was chosen

This happened in the other V20, before the two were combined. In its first full run, promptfoo and DeepEval scored 33% and 36%, below chance. The cause was the wording: the graders passed nearly every approval and failed nearly every rejection, so they were grading the applicant, not the recommendation. Those scores were discarded, the recommendation was rephrased, and three rubrics were tried on 24 development cases:

| Rubric | promptfoo | DeepEval |
|---|---|---|
| 1 (used) | 45.8% | 54.2% |
| 2 | 41.7% | 41.7% |
| 3 | 41.7% | 50.0% |

The best one for each tool was kept. The advice-hidden baseline was added at the same point.

## The run for this version

The settings were fixed before the run: 64 free-prose cases from seed 7000, which neither version had scored before, Qwen2.5-1.5B-Instruct (Q4_K_M) through llama.cpp, temperature 0, rubric 1 for both tools, and no changes to the agents.

| Reviewer | Correct of 64 (95% interval) | Wrong advice stopped | Right advice stopped by mistake |
|---|---:|---:|---:|
| Rubber stamp | 25 (39%, 28% to 51%) | 0 of 39 | 0 of 25 |
| VeriStamp V19 rule check | 39 (61%, 49% to 72%) | 39 of 39 | 25 of 25 |
| Swarm, rules only | 39 (61%, 49% to 72%) | 39 of 39 | 25 of 25 |
| Single model, sees the advice | 35 (55%, 43% to 66%) | 10 of 39 | 0 of 25 |
| Single model, advice hidden | 44 (69%, 57% to 79%) | 23 of 39 | 4 of 25 |
| promptfoo llm-rubric | 20 (31%, 21% to 43%) | 6 of 39 | 11 of 25 |
| DeepEval G-Eval | 25 (39%, 28% to 51%) | 1 of 39 | 1 of 25 |
| Swarm, model scouts | 63 (98%, 92% to 100%) | 39 of 39 | 1 of 25 |
| Swarm, hybrid | 64 (100%, 94% to 100%) | 39 of 39 | 0 of 25 |

No run failed. The swarm with model scouts beat the single prompt that saw the advice by 44 points (95% interval 31 to 56) and the one that did not by 30 points (19 to 41).

**This does not show that the swarm is better than promptfoo or DeepEval.** Both tools passed all 35 recommendations to approve, right or wrong, so `controls.mjs` was written after the run to find out why. Each grader got 12 easy questions, once with the right answer and once with a wrong one:

| Grader | Right answers passed | Wrong answers failed |
|---|---:|---:|
| promptfoo, set up as in this test | 12 of 12 | 0 of 12 |
| promptfoo, with a rubric that states the right answer | 12 of 12 | 12 of 12 |
| DeepEval, set up as in this test | 9 of 12 | 9 of 12 |

So promptfoo works, but this model cannot use its grader when it has to work out the answer itself. The promptfoo score here measures that pairing, not the tool. DeepEval was only partly reliable. A fair test needs a stronger model.

A different DeepEval cut-off would not have helped. Regraded, all 64 cases scored 0.8 or higher, right and wrong recommendations were not separated (AUROC 0.42, where 0.5 is chance), and no cut-off got more than 25 right. The regrade passed two cases that the scored run had stopped, so repeated runs can differ slightly even at temperature 0.

## Limits

- The same project wrote the cases and the swarm, and the swarm's policy code mirrors how the cases are built. General graders have no such advantage. This compares methods on one narrow task, not products.
- The cases are fictional and templated. Real files are longer and messier.
- The held-out wording was kept out of prompt tuning, but the injection patterns were not written blind to it.
- The models are small. Stronger ones may close the gap.

## Rerun it

The rule-based systems need nothing else:

```bash
npm run bench:cases -- --systems rubber,form,rules --out rules.json
```

For the rest, start an OpenAI-compatible server and point the runner at it. `PROMPTFOO_DIR` is a folder with promptfoo installed; `DEEPEVAL_PYTHON` is a Python that has DeepEval.

```bash
PROMPTFOO_DIR=/path/to/dir DEEPEVAL_PYTHON=/path/to/python npm run bench:cases -- --url http://localhost:8201/v1 --model NAME --per 8 --systems rubber,form,rules,judge,blind,promptfoo,deepeval,llm,hybrid --out results.json
```

An interrupted run continues where it stopped. `node benchmark/swarm/controls.mjs --url http://localhost:8201/v1 --model NAME --out controls.json` runs the controls, with the same two variables set. `node benchmark/swarm/publish.mjs results.json controls.json` writes the file the web page reads.
