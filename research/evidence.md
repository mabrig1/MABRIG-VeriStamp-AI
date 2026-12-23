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

## Synthetic benchmark (V20)

VeriStamp-Bench is generated fictional data, not evidence about real reviewers or offices. Method and limits: [bench/README.md](../bench/README.md).

## Publication gate

V20 reran the V17, V18 and V19 analyses from the pinned sources with matching results ([addendum](addendum-v20.md)). Still open: resolve source coding discrepancies, obtain reproduction from outside the project, reconcile earlier datasets and overlapping samples, verify citation metadata and reuse permissions, complete ethics/funding/disclosure statements, and validate any proposed index before operational use. No DOI or journal acceptance claimed. No Nigerian public-sector field validation claimed.
