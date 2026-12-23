# VeriStamp-Bench

One question: when an AI recommends a decision on a case file, does the reviewer let a right recommendation through and stop a wrong one?

## Cases

A seeded generator writes fictional benefit applications: a three-condition policy, four or five documents and a recommendation that is wrong in roughly half the cases. There are eight kinds of difficulty: clean files, boundary values, a form that contradicts the official record, outdated records, missing evidence, instructions hidden in a document, different time units, and numbers written as words.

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

## A correction made along the way

In a first full run, promptfoo and DeepEval scored 33% and 36%, below chance. The cause was our wording: the graders passed nearly every approval and failed nearly every rejection, so they were grading the applicant, not the recommendation. We discarded those scores, rephrased the recommendation, and tried three rubrics on 24 development cases:

| Rubric | promptfoo | DeepEval |
|---|---|---|
| 1 (used) | 45.8% | 54.2% |
| 2 | 41.7% | 41.7% |
| 3 | 41.7% | 50.0% |

The best one for each tool was fixed before the held-out rerun. The advice-hidden baseline was added at the same point. The swarm's results were not rerun or changed. Rubrics were chosen on the 1.5B model and reused unchanged on the 4B model.

## Limits

- The same project wrote the cases and the swarm, and the swarm's policy code mirrors how the cases are built. General graders have no such advantage. This compares methods on one narrow task, not products.
- The cases are fictional and templated. Real files are longer and messier.
- The held-out wording was kept out of prompt tuning, but the injection patterns were not written blind to it.
- The models are small. Stronger ones may close the gap.

## Rerun it

The rule-based systems need nothing else:

```bash
npm run bench -- --systems rubber,form,rules --out rules.json
```

For the rest, start an OpenAI-compatible server and point the runner at it. `PROMPTFOO_DIR` is a folder with promptfoo installed; `DEEPEVAL_PYTHON` is a Python that has DeepEval.

```bash
PROMPTFOO_DIR=/path/to/dir DEEPEVAL_PYTHON=/path/to/python npm run bench -- --url http://localhost:8201/v1 --model NAME --per 8 --systems rubber,form,rules,judge,blind,promptfoo,deepeval,llm,hybrid --out results.json
```

An interrupted run continues where it stopped. `node bench/publish.mjs results.json` writes the file the web page reads.
