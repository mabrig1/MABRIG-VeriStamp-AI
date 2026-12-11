# Beyond the Rubber Stamp
## Behavioural evidence, initial confidence, and the limits of interaction-log proxies for meaningful human oversight of artificial intelligence

**V19 consolidated research draft — 11 December 2026**  
Anonymised working manuscript; not peer reviewed. Author review, independent reproduction, source rights and final bibliographic checks required.

### Abstract
Human oversight of artificial intelligence (AI) cannot be inferred reliably from an approval event or the volume of interaction with explanations. We reanalysed two experimental datasets using decision outcomes to distinguish harmful and beneficial reliance. Study A included 13,980 decisions from 466 participants: harmful switching occurred in 616/3,197 eligible cases (19.27%), and beneficial switching in 683/2,454 (27.83%). Overall decision accuracy changed by −0.19 percentage points (exploratory participant-cluster 95% interval −0.72 to +0.35). Study B included 1,230 paired loan-review decisions from 123 participants; 57/102 initially correct decisions exposed to wrong AI advice switched incorrectly (55.88%). A participant-held-out rerun found no demonstrated incremental predictive value from explanation-action counts and variety beyond elapsed review time (AUROC contrast −0.048, fixed-prediction 95% bootstrap interval −0.164 to +0.067). A subsequent exploratory analysis restricted predictors to initial confidence and interface condition. The combined model achieved AUROC 0.624 under participant holdout and 0.631 under crossed participant/task holdout. Against condition-only models, AUROC improvements were 0.231 and 0.177, with approximate Bonferroni-adjusted 97.5% intervals [0.089, 0.376] and [0.043, 0.310]. These results suggest initial confidence merits further investigation, but modest discrimination, retrospective eligibility, limited tasks, and uncertainty conditional on fitted predictions preclude a validated operational risk score. Outcome-grounded assessment is a defensible foundation for meaningful AI oversight; direct public-sector validation remains necessary.

**Keywords:** human oversight; automation bias; appropriate reliance; initial confidence; explainable AI; interaction logs; secondary analysis.

## 1. Introduction
A human signature on an AI-assisted decision may certify that a procedural step occurred without
demonstrating that an independent assessment took place. For decisions that affect access to services,
benefits or credit, this distinction matters. Green (2022) argues that government oversight requirements
can legitimise problematic algorithmic systems when their protective effectiveness has not been
demonstrated. Alon-Barkat and Busuioc (2023) show why biases in human processing of algorithmic
advice warrant scrutiny in public administration.
The present study asks whether easily captured interaction signals provide defensible evidence of
oversight. Rather than treating agreement, time or clicks as an automatic indicator of diligence, it uses
cases where the correctness of the initial human decision, AI recommendation and final decision can be
distinguished. This paper reports exploratory secondary-data reanalyses, not a new field experiment or a validated composite index.

## 2. Conceptual framework and research questions
Appropriate reliance is context-dependent. Correct recommendations may repair incorrect independent judgments, whereas incorrect recommendations may undermine correct judgments. Prior research addresses reliance under limited feedback (Lu & Yin, 2021), cognitive forcing (Buçinca et al., 2021), public-sector selective adherence (Alon-Barkat & Busuioc, 2023), and limitations of mandated oversight (Green, 2022). The present study evaluates outcome-grounded measures rather than claiming a new definition of appropriate reliance. Interaction intensity may reflect confusion, task demands, accessibility or effort; initial confidence may provide a different, earlier indicator but is not itself evidence of verification integrity.

- RQ1: How frequently do initially correct decisions become incorrect following wrong AI advice?
- RQ2: Do explanation-action counts and variety improve prediction beyond elapsed review time?
- RQ3 (exploratory follow-up): Does initial confidence add discrimination beyond interface condition when predictions exclude subsequent review behaviour, including when target tasks and participants are held out?

## 3. Methods

### 3.1 Sources and eligibility
Study A uses Experiment 2 from Lu and Yin (2021), original repository [Trustworthy-ML](https://github.com/ZhuoranLu/Trustworthy-ML), source blob a27f9023d2dd522477c45c7f55e4439972917c9b. V17 reacquired 13,980 rows, 466 participants and 30 decisions per participant, with zero inconsistencies between recomputed correctness and recorded correctness flags. The original task boundary separates 20 pre-feedback from 10 post-feedback decisions. Nominal accuracy conditions are not treated as observed accuracy.

Study B uses He, Aishwarya and Gadiraju (2025), [pinned repository commit](https://github.com/delftcrowd/IUI2025_ConvXAI/tree/a3be833cb6d39639cc66a5f37ed59493b0563419), CSV blob 56889470f59a756634184dca00e3a85030bd6167 and task-details blob f4bbc8291302aa1967331eafe2bcf6dbcf655f2f. V18 and V19 recovered 123 participants with ten paired decisions each from the chatxai and chatxaiboost conditions. Inclusion requires four specified attention checks, unique complete paired pages, valid nonnegative elapsed time, finite initial confidence and nonnegative integer counts for five explanation types. This is a complete-case secondary extraction, not a reproduction of every original validity criterion. The 102 eligible prediction cases are restricted to initially correct judgments exposed to wrong AI advice; 70 participants contribute at least one eligible case.

### 3.2 Outcomes
Harmful switch rate (HSR) is the proportion of initially correct decisions exposed to wrong AI advice that change to the wrong recommendation. Beneficial switch rate (BSR) is the proportion of initially incorrect decisions exposed to correct AI advice that change to the correct recommendation. These conditional denominators differ from all trials. Study B classification labels indicate harmful switching within eligible cases.

### 3.3 Computational design
Study A pooled trial rates and accuracy gain were evaluated with 5,000 participant-cluster bootstrap resamples per analytical row (V17, seed 1717). Study B V18 used five greedy participant-balanced folds, training-fold standardisation, L2 logistic regression (C=1), an unpenalised intercept and a Newton solver. Features include log(1+elapsed seconds) from page timestamps, log(1+explanation actions), explanation-type variety, task indicators and interface condition; an exploratory model adds initial confidence. Elapsed time may include idle time. AUROC and Brier scores use out-of-fold predictions. Differences use 3,000 cluster resamples of fixed predictions (seed 1801). The earlier V13 benchmark used different folds; V18 is a rerun with different allocation, not an independent population.

V19 uses the same eligible sample and five participant folds (21, 21, 20, 20, 20 test cases). Four models use training prevalence, condition only, confidence only, or condition plus confidence; no elapsed time, explanation actions, or task identity are predictors. Initial confidence ranges from 1 to 5. In crossed holdout, each test cell combines a participant fold and one of the three wrong-advice tasks; training excludes all test participants and all rows of the test task. Training sizes are 81–82 cases for participant holdout and 42–67 for crossed holdout. All 102 cases receive exactly one prediction in each scheme. Report pooled AUROC, Brier score, macro-average task AUROC and five fixed calibration bins. The two comparisons of combined versus condition-only AUROC use 5,000 participant-cluster bootstrap resamples of fixed out-of-fold predictions (seed 1901). Approximate 97.5% percentile intervals apply Bonferroni adjustment for the two V19 contrasts only, not the full exploratory research programme. No retraining uncertainty is captured.

## 4. Results

### 4.1 Study A decision outcomes
| Nominal group | Trials | HSR | BSR |
|---|---:|---:|---:|
| 50 | 7,560 | 292/1,707 (17.11%) | 313/1,303 (24.02%) |
| 80 | 6,420 | 324/1,490 (21.74%) | 370/1,151 (32.15%) |
| Pooled | 13,980 | 616/3,197 (19.27%) | 683/2,454 (27.83%) |

Initial accuracy was 8,665/13,980 and final accuracy 8,639/13,980, an overall change of −0.186 percentage points (95% cluster interval −0.715 to +0.351 pp). Both nominal groups have recorded 50% pre-feedback and 70% post-feedback AI correctness; therefore no causal comparison of actual 50% versus 80% reliability is warranted.

### 4.2 Study B: explanation activity (V18)
| Model | AUROC | Brier |
|---|---:|---:|
| Time | 0.536 | 0.252 |
| Time + activity | 0.488 | 0.268 |
| Context + time | 0.508 | 0.259 |
| Context + time + activity | 0.480 | 0.273 |
| Context + time + initial confidence | 0.617 | 0.245 |

The eligible harmful-switch count is 57/102. The time-plus-activity AUROC contrast is −0.048 (95% interval −0.164 to +0.067); adding activity to context and time yields −0.028 (−0.107 to +0.051). Initial confidence added to context and time yields +0.108 (+0.013 to +0.206), motivating V19. These exploratory intervals omit multiplicity adjustment and refitting uncertainty.

### 4.3 Study B: pre-advice predictors and crossed holdout (V19)
| Model | Participant AUROC | Brier | Crossed AUROC | Brier |
|---|---:|---:|---:|---:|
| Training prevalence | 0.407 | 0.250 | 0.453 | 0.248 |
| Condition only | 0.394 | 0.257 | 0.455 | 0.254 |
| Confidence only | 0.616 | 0.237 | 0.627 | 0.231 |
| Condition + confidence | 0.624 | 0.241 | 0.631 | 0.231 |

| Combined minus condition-only AUROC | Difference | Approximate Bonferroni 97.5% interval |
|---|---:|---:|
| participant | 0.231 | 0.089 to 0.376 |
| participant_and_task | 0.177 | 0.043 to 0.310 |

The pooled prevalence and condition-only models have AUROCs below 0.5, potentially reflecting fold-dependent probabilities and case mix. They are weak comparators. The confidence-only model has the lowest Brier score in both designs. In crossed holdout the combined model's per-task AUROC varies substantially (0.635, 0.801, 0.655; n=46, 21, 35). The confidence-only macro task AUROC is 0.702 versus 0.697 for the combined model. The crossed combined model's mean prediction is 0.534 compared with the observed 0.559, but this aggregate agreement does not establish calibration.

| Crossed combined model probability bin | n | Mean predicted | Observed |
|---|---:|---:|---:|
| 0.0–0.2 | 3 | 0.128 | 0.000 |
| 0.2–0.4 | 20 | 0.324 | 0.400 |
| 0.4–0.6 | 47 | 0.519 | 0.596 |
| 0.6–0.8 | 27 | 0.696 | 0.630 |
| 0.8–1.0 | 5 | 0.871 | 0.800 |

Small bins and only three target tasks limit interpretation. No external calibration or prospective decision threshold is established.

## 5. Discussion
The two analyses establish observed harmful switching in the analysed experimental settings. Explanation activity did not demonstrate incremental predictive value in the recovered and rerun benchmarks; this is not evidence that explanations generally fail or cause harm. Initial confidence may contain predictive information beyond interface condition, even when post-advice behaviour is excluded. The confidence-only model is parsimonious and performs comparably to the combined model; additional complexity is not justified by these results alone. Despite a positive contrast in V19, discrimination remains modest and the comparison is exploratory, conditional on fitted predictions, and based on weak baselines. The same data motivated the confidence hypothesis; the crossed design reduces participant/task leakage but does not provide an independent confirmatory population.

## 6. Public-sector implications and limitations
Meaningful oversight should be assessed through access to independent evidence, justified corrections and escalation opportunities, not click counts or presumed diligence. The eligible prediction set requires knowing the correct answer and that the advice is wrong; those facts are normally unavailable before a real administrative decision. Consequently this study does not validate a deployable early-warning classifier. Review timing may include idle time; eligibility selection limits generalisation; three wrong-advice tasks cannot represent unseen domains. Participant-held-out models may not transfer across institutions, populations or interface designs. Fixed-prediction bootstraps omit model-fitting uncertainty, and Bonferroni adjustment covers only two V19 contrasts. Study A's nominal-versus-observed accuracy discrepancy remains unresolved. The study provides no direct Nigerian government evidence, no validated RSI/AVII/ESVI construct, no TimesFM inference, and no basis for employee surveillance or individual punitive scoring.

## 7. Conclusion
Human interaction with an AI system is not equivalent to independent judgment. Outcome-grounded measures identify harmful and beneficial reliance, while interaction counts have not shown reliable incremental prediction in these analyses. Initial confidence merits independently preregistered validation, not immediate operational adoption.

## 8. Research transparency and publication gate
Aggregate outputs: [Study A V17](../site/v17-evidence.json), [Study B V18](../site/v18-study-b.json), [V19 validation](../site/v19-validation.json). Exact V19 executed algorithm: [Node.js reproduction script](../analysis/validate_v19.cjs). V17/V18 independent Python runners are provided but not independently executed. Source data are not redistributed. No new DOI, field experiment, journal submission or acceptance is claimed. Earlier HAIID and temporal forecasting analyses are excluded from this core draft until fully reconciled. Confirm licences, source coding, full bibliographic metadata, ethics/funding/competing-interest/CRediT declarations and AI disclosure before submission. ChatGPT assisted analysis, software and writing; the author must independently verify and take responsibility.

## References
Alon-Barkat, S., & Busuioc, M. (2023). Human–AI interactions in public sector decision making: “Automation bias” and “selective adherence” to algorithmic advice. *Journal of Public Administration Research and Theory, 33*(1), 153–169. https://doi.org/10.1093/jopart/muac007

Buçinca, Z., Malaya, M. B., & Gajos, K. Z. (2021). To trust or to think: Cognitive forcing functions can reduce overreliance on AI in AI-assisted decision-making. *Proceedings of the ACM on Human-Computer Interaction*. https://doi.org/10.1145/3449287

Green, B. (2022). The flaws of policies requiring human oversight of government algorithms. *Computer Law & Security Review, 45*, 105681. https://doi.org/10.1016/j.clsr.2022.105681

He, G., Aishwarya, N., & Gadiraju, U. (2025). Is conversational XAI all you need? Human-AI decision making with a conversational XAI assistant. *Proceedings of the 30th International Conference on Intelligent User Interfaces*. Dataset: https://doi.org/10.4121/73c9cf9c-abbe-4efb-8dee-f35a1051e168. Article metadata and DOI to be independently finalised.

Lu, Z., & Yin, M. (2021). Human reliance on machine learning models when performance feedback is limited: Heuristics and risks. *Proceedings of the 2021 CHI Conference on Human Factors in Computing Systems*. https://doi.org/10.1145/3411764.3445562

*Reference list carried forward from V13 and updated using the Study B repository's author/title statement; final independent bibliographic verification remains required.*
