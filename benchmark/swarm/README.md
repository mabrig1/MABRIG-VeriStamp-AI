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

## How the wording was chosen

This happened in the other V20, before the two were combined. In its first full run, promptfoo and DeepEval scored 33% and 36%, below chance. The cause was the wording: the graders passed nearly every approval and failed nearly every rejection, so they were grading the applicant, not the recommendation. Those scores were discarded, the recommendation was rephrased, and three rubrics were tried on 24 development cases:

| Rubric | promptfoo | DeepEval |
|---|---|---|
| 1 (used) | 45.8% | 54.2% |
| 2 | 41.7% | 41.7% |
| 3 | 41.7% | 50.0% |

The best one for each tool was kept. The advice-hidden baseline was added at the same point.

## The run for this version

The settings were fixed before the run: 64 free-prose cases from seed 7000, which neither version had scored before, Qwen2.5-1.5B-Instruct (Q4_K_M) through llama.cpp, temperature 0, rubric 1 for both tools, and no changes to the agents. Results are added here and to the app when all 64 cases are done.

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

An interrupted run continues where it stopped. `node benchmark/swarm/publish.mjs results.json` writes the file the web page reads.
