# Research evidence and limitations

## Recovered manuscript (V13)

| Study | Records | Participants | Status |
|---|---:|---:|---|
| Lu & Yin (2021), Experiment 2 | 13,980 | 466 | Recovered empirical summaries |
| He et al. (2025), loan review | 1,230 | 123 | Recovered V12 analysis; citation verification pending |

Study A: 616/3,197 harmful switches and 683/2,454 beneficial switches. Study B: 57/102 harmful switches. The loan-review time-only AUROC was 0.572; time plus explanation counts and variety yielded 0.504. The paired cluster bootstrap interval for the difference includes zero. See the manuscript for methods and limitations.

## Source provenance

- Lu & Yin: https://github.com/ZhuoranLu/Trustworthy-ML ; source file data/expTwoFinalPredictionsValid1125.csv ; recorded blob a27f9023d2dd522477c45c7f55e4439972917c9b. Nominal accuracy groups differ from observed initial accuracy; no causal comparison of actual reliability is justified.
- Loan-review study: https://github.com/delftcrowd/IUI2025_ConvXAI ; recorded commit a3be833cb6d39639cc66a5f37ed59493b0563419 ; dataset DOI https://doi.org/10.4121/73c9cf9c-abbe-4efb-8dee-f35a1051e168 (bibliography pending).
- HAIID: https://github.com/kailas-v/human-ai-interactions ; earlier exploratory analyses not reconciled into V13.
- CHI 2026 Overreliance Dataset: https://github.com/CJunette/behavior_indicator_of_overreliance ; research-only, noncommercial licence effective 26 April 2026. No raw logs or derived participant-level features included here.
- TimesFM: https://github.com/google-research/timesfm ; earlier activity-count forecast benchmarks do not predict verification effectiveness. Actual TimesFM inference pending.

## V20 rerun and robustness check (23 December 2026)

- The V17, V18 and V19 scripts were rerun from the pinned blobs above. All published values matched to 1e-9.
- The V19 contrast (+0.231 AUROC over condition only) partly reflects a pooling artifact: a constant model scores 0.391 under the same metric. Within folds and with refitting, the contrast is +0.197 (95% interval −0.024 to +0.377).
- The same check on the crossed participant/task contrast (+0.177) gives +0.191 (−0.063 to +0.372), and on the V18 confidence contrast (+0.108) gives +0.111 (−0.039 to +0.315).
- Low pre-advice confidence alone gives AUROC 0.655 (0.548 to 0.757). Same 102 cases, so this is not confirmation.
- Results: [v20-robustness.json](../site/v20-robustness.json). Code: [robustness_v20.mjs](../analysis/robustness_v20.mjs). Reported in the [V20 manuscript draft](manuscript-v20.md), which supersedes V19.
- Reliance measures: Study A people with AI −0.2 points against the better of people alone and AI alone (95% interval −0.7 to +0.3); Study B −4.1 (−5.9 to −2.4). Results: [v20-reliance.json](../site/v20-reliance.json). Code: [reliance_v20.py](../analysis/reliance_v20.py). Not yet in the manuscript.
- The swarm console uses generated, fictional cases. It is not evidence about people.

## Publication gate

Resolve source coding discrepancies, independently rerun scripts, reconcile earlier datasets and overlapping samples, verify citation metadata and reuse permissions, complete ethics/funding/disclosure statements, and validate any proposed index before operational use. No DOI or journal acceptance claimed. No Nigerian public-sector field validation claimed.
