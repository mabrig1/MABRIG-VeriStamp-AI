# MABRIG VeriStamp AI

Research programme led by Mabrig Korie / MABRIG Technologies.

**Beyond the Rubber Stamp:** behavioural evidence and the limits of interaction-log proxies for meaningful human oversight of artificial intelligence.

## Status

V20 research prototype (23 December 2026) with a V20 manuscript draft. Not peer reviewed, not a validated operational audit instrument, and not a deployed website. No DOI has been assigned to this work.

- [V20 compared with V19: benchmark results](benchmark/RESULTS.md)
- [V20 manuscript draft](research/manuscript-v20.md)
- [V19 manuscript draft (superseded)](research/manuscript-v19.md)
- [V13 manuscript (text edition)](research/manuscript-v13.md)
- [Evidence and provenance register](research/evidence.md)
- [Research dashboard](site/index.html)
- [Decision-outcome analysis](analysis/reliance.py)
- [Recovered V10 TimesFM forecasting benchmark](analysis/timesfm_v10.py)

## Scientific scope

Harmful and beneficial switching are measured against ground-truth decision outcomes. Behavioural sequence and temporal forecasts are exploratory proxies, not measurements of human judgment. The proposed AVII and severity-weighted ESVI require construct validation; TimesFM inference remains unverified.

## Reproduction

Use Python 3.10+ to run `python analysis/reliance.py` (downloads the pinned public source or accepts a locally supplied original CSV). The dashboard is a dependency-free static prototype; serve `site/` with a local HTTP server or use that directory as the static output on Cloudflare Pages. No live service, telemetry or deployment is configured.

To reproduce temporal forecasts with an authorized local event-count CSV, install numpy, pandas and scikit-learn; for optional TimesFM inference also install the compatible TimesFM PyTorch package and Hugging Face Hub. Run `python analysis/timesfm_v10.py --data /path/to/event_counts.csv --output outputs --timesfm`. Input columns: task, session, bin_index, start_second, end_second, event_count. TimesFM inference is optional and unverified; the script records failures rather than inventing results. The restricted event-count dataset is not included.

## Run, test and benchmark the app

The site needs no build step. Node.js 20.11 or later is needed for the commands below.

```bash
npm start
npm test
npm run test:browser
npm run benchmark
```

`npm start` serves the site at http://127.0.0.1:8080. `npm test` needs no packages. The browser test and the benchmark need `npm install`; see [benchmark/README.md](benchmark/README.md). After editing the `<style>` block in `site/index.html`, run `npm test`: it prints the new hash for the content security policy.

## Data use

Third-party raw data are deliberately excluded. Source-specific licences apply. The CHI 2026 Overreliance Dataset is noncommercial research-only; do not incorporate it into commercial services. Verify permissions before redistribution. The public repository contains the research manuscript text, study-level summaries, and original project code, not participant-level records.

Research results require independent author review before journal submission.

## V14 research interface

The static dashboard now includes six fictional staged decision exercises, in-browser synthetic session CSV export, an illustrative severity-weighted calculator, and four runnable baseline forecasts with optional held-out evaluation and CSV export. The manuscript remains V13. The browser does not execute TimesFM, send participant inputs to a server, or validate AVII/ESVI as operational instruments. Deployment uses the existing `site` directory. The V14 calculation functions were checked with synthetic unit examples; end-to-end browser and live deployment verification remain pending.

## V15 configurable research studio (11 December 2026)

The static site adds seeded fictional scenario generation (6, 12 or 24 trials), intended simulated recommendation accuracy (50/70/90/100%), a no-advice control condition, simulated-advice condition, and simulated-advice-plus-optional-rule-agents condition. Conditions are user-selected, not randomized assignments. The policy, evidence and consistency agents are deterministic rule checkers, not LLM services. Actual displayed advice accuracy is reported separately from the intended probability.

Completed synthetic sessions can be exported as JSON or explicitly stored locally (maximum 30 per browser profile). No server storage, accounts, identity fields or telemetry. The session manager supports individual export/deletion and export/delete all. Data remain educational illustrations, not validated participant research. Preserve all V14 features. The V13 manuscript and outstanding TimesFM inference/construct validation status remain unchanged. Seed reproducibility, ground truth, recommendation-accuracy extremes, outcome denominators, contradiction checks, unique HTML IDs and control references were checked before push. Live deployment and end-to-end browser testing are separate verification steps.

## V16 computational science studio (11 December 2026)

V16 retains V14/V15 tools and adds client-side analysis of completed V15 synthetic JSON exports (up to 300 sessions and 4 MiB) or locally saved sessions. It rejects duplicate IDs within the imported batch, incomplete sessions, and records inconsistent with the original seed, fictional policy, and generated recommendation. Supplied summaries are ignored. This is consistency checking, not authentication or proof of real human participation.

The analysis groups by review condition, reports equal-session mean initial/final accuracy and paired gain, and pools eligible trial counts for harmful/beneficial switching. Optional 3,000-resample session bootstrap intervals and exact two-sided sign tests are disabled by default and require independent-session assumptions; sign-test p-values are unadjusted. No causal cross-condition comparison. Scripted demonstration data are explicitly labelled. Markdown reports and summary CSV files are generated locally.

The balanced allocation planner creates reproducible planning slots in blocks of three, not actual participant assignment or concealed randomization. Core synthetic unit checks and static control references passed. Live browser interaction and deployment checks remain separate. V13 remains the research manuscript; no new empirical evidence, validated index, or successful TimesFM inference is claimed. No backend, API credits, new participant data, or repository visibility changes.

## V17 empirical audit and publication workspace (11 December 2026)

Re-fetched the pinned Lu and Yin Experiment 2 CSV (13,980 trials, 466 participants; zero correctness mismatches) and computed 5,000 participant-cluster bootstrap replicates per aggregate row using seed 1717. Results are published in `site/v17-evidence.json`; no raw rows included. The pooled accuracy gain is -0.186 percentage points with an exploratory 95% percentile interval -0.715 to +0.351 percentage points. The nominal versus observed accuracy discrepancy remains unresolved. Python CLI `python analysis/audit_v17.py --output audit.json` reproduces the audit logic using the pinned loader; the actual V17 computation was executed in JavaScript, not the Python CLI. The dashboard adds phase filters, a hypothesis matrix, selected literature and an author self-review checklist. Study B dataset identity was confirmed via TU Delft's research portal (DOI 10.4121/73c9cf9c-abbe-4efb-8dee-f35a1051e168); its computational rerun is still pending. V13 remains the manuscript; no autonomous literature search, validated operational index, LLM inference or TimesFM execution is claimed. Browser testing and deployment verification remain separate.

## V18 independent Study B predictive reanalysis (11 December 2026)

Re-read the pinned IUI2025_ConvXAI repository (commit a3be833cb6d39639cc66a5f37ed59493b0563419, source CSV blob 56889470f59a756634184dca00e3a85030bd6167, task-details blob f4bbc8291302aa1967331eafe2bcf6dbcf655f2f). Strict four attention checks and complete paired pages recover 123 participants, 1,230 trials, 369 wrong-advice trials and 102 eligible harmful-switch opportunities from 70 participants (57 switches). The JavaScript rerun used five participant-held-out greedy balanced folds, training-only standardization, L2 logistic regression, and 3,000 participant-cluster resamples of fixed out-of-fold predictions. The new initial-confidence contrast is exploratory: AUROC 0.617 versus 0.508 for context plus time, difference +0.108, 95% interval +0.013 to +0.206. Explanation-activity contrasts include zero. These intervals omit model refitting uncertainty and multiplicity correction; no prospective or causal conclusion. Fold allocation differs from the V13 benchmark. Aggregate results are available in site/v18-study-b.json; analysis/audit_v18.py is an independent Python reproduction implementation that has not yet been executed. Raw participant records are not included. The manuscript remains V13. No live TimesFM or LLM inference, journal submission, DOI, or validated operational metric is claimed.

## V19 scientific validation and manuscript consolidation (11 December 2026)

Reanalysed the same pinned Study B source and 102 eligible decisions from 70 participants. Compared training prevalence, interface condition, confidence only, and condition plus confidence in participant-held-out and crossed participant/task-held-out validation. No post-advice activity used as a predictor. Combined model AUROC 0.624/0.631 respectively; confidence-only 0.616/0.627 and lowest Brier in both designs. Combined versus condition-only AUROC differences +0.231/+0.177; approximate Bonferroni 97.5% fixed-prediction cluster-bootstrap intervals [0.089,0.376]/[0.043,0.310] for two contrasts, 5,000 draws. Weak baselines, retrospective eligibility, only three wrong-advice tasks, and same-dataset exploratory hypotheses limit interpretation. Results in `site/v19-validation.json`; exact executed JavaScript algorithm in `analysis/validate_v19.cjs` with source-blob verification. Run `node analysis/validate_v19.cjs /path/to/xailabdata_all.csv /path/to/task_details.csv audit.json` using original pinned files. Node CLI not independently rerun. The new [V19 manuscript draft](research/manuscript-v19.md) consolidates executed V17–V19 findings; V13 is preserved. Dashboard includes calibration, task sensitivity and validation filters. No operational risk classifier, new participant recruitment, DOI, submission, live TimesFM inference or external validation claimed. Deployment and browser interaction not independently checked.

## V20 task-focused app, dataset audit and benchmark (23 December 2026)

**App.** The single long page is now eleven views that load their code when opened. V14–V19 tools, control IDs, section links and saved sessions still work. New: an audit of your own decision CSV (runs in a browser worker, no upload), a sample size planner for harmful switching, interval charts, and a strict content security policy. Code is in `site/js/`; `core.js` is shared by the page, tests, benchmark and robustness script.

**Neutral decision buttons.** Approve was highlighted and Reject was not, which could push people toward approval in an exercise about over-approval. Both now look the same. Do not pool V19 and V20 practice sessions without noting this change.

**Generator fix.** The V14–V19 random generator gave related results for neighbouring seeds. For every allocation seed from 0 to 99, "No advice" came last in the first block, and only 2 of the 6 possible orders appeared. For every scenario seed from 0 to 99, the first case had the same limit. V20 uses sfc32 seeded by splitmix32. New sessions are exported as `veristamp.synthetic.session.v2`; V15 exports still validate with the old generator. Allocation lists from earlier versions cannot be recreated in V20, so regenerate any that have not been used.

**Published results rerun.** `audit_v17.py`, `audit_v18.py` and `validate_v19.cjs` were run from the pinned source files and matched the published JSON to 1e-9. This is the first recorded run of the V17 and V18 Python scripts and the V19 Node command.

**Robustness of the V19 finding.** `analysis/robustness_v20.mjs` finds that the pooled AUROC used in V19 scores a model with no information at 0.391 instead of 0.5. Low confidence alone, with no fitted model, still separates harmful switches (AUROC 0.655, 95% interval 0.548 to 0.757, permutation p = 0.006). The gain over the condition-only model is not established: scored within folds with models refitted, it is +0.197 (95% interval −0.024 to +0.377), compared with the published +0.231 (0.089 to 0.376). The crossed participant/task gain (+0.177 published) becomes +0.191 (−0.063 to +0.372), and the V18 confidence gain (+0.108 published) becomes +0.111 (−0.039 to +0.315). The [V20 manuscript draft](research/manuscript-v20.md) withdraws the claim of an established gain; V19 is preserved as first written. The analysis is exploratory and uses the same 102 cases.

**Benchmark.** See [RESULTS.md](benchmark/RESULTS.md). V20 is lighter and shorter at first load, but it takes longer to show the evidence tables and is larger in total if every view is opened.

**Swarm console and receipts.** Brought in from a second V20 written in parallel (branch `claude/gifted-brahmagupta-juq57e`, commit `121bda1`). You decide a fictional case, see an AI recommendation, then a set of small agents checks it against the documents and shows its sources. The agents are fixed rules unless you connect a model. A finished case can be saved as a hash-chained receipt that shows later changes. The rest of that version (its page shell, older scripts and any-address model connection) was not brought over.

**Connecting a model.** Off by default. The app's own security policy still blocks requests to other services. The connector is a separate frame, `site/connector.html`, which can reach only the Claude API or a model server on the same computer. It keeps the API key in memory and never passes it to the app. The Claude option uses a bundled copy of the official SDK (1.25.0, 485 KB), loaded only when you choose it. A rebuild from the npm package gave the same file.

**Reliance measures.** `analysis/reliance_v20.py` adds one finding: in Study B, people with AI finished 4.1 points below the AI working alone (95% interval 2.4 to 5.9 below), although advice helped them by 4.6 points. Results are in `site/v20-reliance.json`. It is exploratory and not yet in the manuscript.

**Case benchmark.** On 64 new fictional free-prose cases with one small local model (Qwen2.5-1.5B), the swarm handled 63 correctly, against 35 and 44 for two single prompts using the same model. Without a model it handled 39, because it stops every free-prose case. promptfoo (20) and DeepEval (25) were also run, but the model could not grade reliably in the format used, so this is not evidence that the swarm is better than either tool. The same project wrote the cases and the swarm. See [benchmark/swarm/README.md](benchmark/swarm/README.md).

## Daily challenge (24 December 2026)

The home page now opens with a public game: "Can you catch the AI when it's wrong?" Players decide six short fictional cases, see a simulated recommendation, then make a final decision. The set changes at 00:00 UTC and is the same for everyone. At the end they see how many AI mistakes they caught, how many right answers the AI talked them out of, and a card they can share. A shared link opens the same day's set and does not reveal answers.

- **Cases.** Twelve templates in `site/js/challenge/cases.js` fill in new numbers from the date. The AI is wrong two to four times in each set. Its reasons are the same whether it is right or wrong, so the wording gives nothing away. `tests/challenge.test.mjs` works out every answer again from the text players see, for 3,000 days.
- **Changing cases.** Editing a template changes past days too, so results already saved in a browser may be scored differently.
- **Privacy.** Answers stay in the player's browser (`veristamp-challenge-v1` in local storage) and can be deleted from the result page. Nothing is collected, so the site cannot tell how many people play.
- **Limits.** It is a game in English, not a validated measure of judgement, and it has not been tested with real players.
