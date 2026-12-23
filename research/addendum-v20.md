# V20 addendum

23 December 2026. Working notes to the [V19 draft](manuscript-v19.md). Not peer reviewed. Everything here is exploratory and was planned after seeing earlier results.

## 1. Reproduction

The V17 and V18 Python runners had never been run, and the V19 Node script had not been rerun from its command line. All three were run against the pinned source files.

| Analysis | Runner | Outcome |
|---|---|---|
| V17, Study A audit | `analysis/audit_v17.py` | All seven groups match the published values |
| V18, Study B prediction | `analysis/audit_v18.py` | All metrics, contrasts and folds match |
| V19, crossed holdout | `analysis/validate_v19.cjs` | Identical apart from one source label |

This is the project checking itself. Reproduction by someone outside it is still needed.

## 2. Standard reliance measures

Relative self-reliance (RSR) is the share of initially right answers kept when the advice was wrong. Relative AI reliance (RAIR) is the share of initially wrong answers corrected when the advice was right ([Schemmer et al. 2023](https://doi.org/10.1145/3581641.3584066)). Intervals are 95%, from 5,000 participant-cluster bootstrap draws.

| | Study A | Study B |
|---|---|---|
| RSR | 80.7% [78.5, 82.9], 2,581 of 3,197 | 44.1% [33.3, 54.7], 45 of 102 |
| RAIR | 27.8% [25.0, 30.6], 683 of 2,454 | 62.4% [54.9, 70.2], 131 of 210 |
| AI alone | 56.7% | 70.0% |
| People before advice | 62.0% | 61.2% |
| People after advice | 61.8% | 65.9% |
| Gain from advice | −0.2 points [−0.7, +0.3] | +4.6 points [+2.8, +6.6] |
| Against the better of person or AI alone | −0.2 points [−0.7, +0.3] | −4.1 points [−5.9, −2.4] |

In Study B advice helped people, yet they finished below the AI working alone. Neither study shows people and AI together beating both.

Schemmer et al. report 71.9% RSR and 29.6% RAIR without explanations, and 69.5% and 38.9% with them. Those figures were not reanalysed, may be averaged by participant rather than pooled, and come from a different design. They give context, not a causal comparison.

## 3. Does initial confidence really predict harmful switching?

V19 found that low initial confidence went with harmful switching in 102 eligible Study B decisions. One fixed split could have flattered that result, so it was tested two more ways.

- **Without a model:** confidence alone separates switches from non-switches with AUROC 0.655 [0.548, 0.757].
- **Across 500 random participant-held-out partitions:** median AUROC 0.616, central 95% range 0.560 to 0.641. The published 0.616 is typical, not a lucky split.
- **By task:** 0.591, 0.870 and 0.633 (46, 21 and 35 cases). The middle value rests on very few cases.

The signal is real in this sample but modest. It does not support scoring individual reviewers.

<!-- results -->
