# Beyond the Rubber Stamp
## Behavioural evidence, initial confidence, and the limits of interaction-log proxies for meaningful human oversight of artificial intelligence

**V20 revised research draft — 23 December 2026**  
Anonymised working manuscript; not peer reviewed. Author review, independent reproduction, source rights and final bibliographic checks required. This draft supersedes [V19](manuscript-v19.md); section 8 lists what changed.

### Abstract
Human oversight of artificial intelligence (AI) cannot be inferred reliably from an approval event or the volume of interaction with explanations. We reanalysed two experimental datasets using decision outcomes to distinguish harmful and beneficial reliance. Study A included 13,980 decisions from 466 participants: harmful switching occurred in 616/3,197 eligible cases (19.27%), and beneficial switching in 683/2,454 (27.83%). Overall decision accuracy changed by −0.19 percentage points (exploratory participant-cluster 95% interval −0.72 to +0.35). Study B included 1,230 paired loan-review decisions from 123 participants; 57/102 initially correct decisions exposed to wrong AI advice switched incorrectly (55.88%). A participant-held-out rerun found no demonstrated incremental predictive value from explanation-action counts and variety beyond elapsed review time (AUROC contrast −0.048, fixed-prediction 95% bootstrap interval −0.164 to +0.067). Lower confidence recorded before the advice was associated with harmful switching without any fitted model (AUROC 0.655, participant-cluster 95% interval 0.548 to 0.757; permutation p = 0.006). Whether confidence improves prediction beyond interface condition is not established. An earlier draft reported AUROC gains of 0.231 under participant holdout and 0.177 under crossed participant/task holdout, with intervals excluding zero. Those intervals held fitted predictions fixed, and the pooled metric scored an uninformative model at about 0.39 rather than 0.5. Scored within folds with every model refitted, the gains were 0.197 (95% interval −0.024 to +0.377) and 0.191 (−0.063 to +0.372). The association was found in the same 102 cases that suggested it, so it needs independent confirmation and does not support an operational risk score. Outcome-grounded assessment is a defensible foundation for meaningful AI oversight; direct public-sector validation remains necessary.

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
- RQ3 (exploratory follow-up): Is initial confidence associated with harmful switching, and does it add discrimination beyond interface condition when predictions exclude subsequent review behaviour, including when target tasks and participants are held out?

## 3. Methods

### 3.1 Sources and eligibility
Study A uses Experiment 2 from Lu and Yin (2021), original repository [Trustworthy-ML](https://github.com/ZhuoranLu/Trustworthy-ML), source blob a27f9023d2dd522477c45c7f55e4439972917c9b. V17 reacquired 13,980 rows, 466 participants and 30 decisions per participant, with zero inconsistencies between recomputed correctness and recorded correctness flags. The original task boundary separates 20 pre-feedback from 10 post-feedback decisions. Nominal accuracy conditions are not treated as observed accuracy.

Study B uses He, Aishwarya and Gadiraju (2025), [pinned repository commit](https://github.com/delftcrowd/IUI2025_ConvXAI/tree/a3be833cb6d39639cc66a5f37ed59493b0563419), CSV blob 56889470f59a756634184dca00e3a85030bd6167 and task-details blob f4bbc8291302aa1967331eafe2bcf6dbcf655f2f. V18 and V19 recovered 123 participants with ten paired decisions each from the chatxai and chatxaiboost conditions. Inclusion requires four specified attention checks, unique complete paired pages, valid nonnegative elapsed time, finite initial confidence and nonnegative integer counts for five explanation types. This is a complete-case secondary extraction, not a reproduction of every original validity criterion. The 102 eligible prediction cases are restricted to initially correct judgments exposed to wrong AI advice; 70 participants contribute at least one eligible case.

### 3.2 Outcomes
Harmful switch rate (HSR) is the proportion of initially correct decisions exposed to wrong AI advice that change to the wrong recommendation. Beneficial switch rate (BSR) is the proportion of initially incorrect decisions exposed to correct AI advice that change to the correct recommendation. These conditional denominators differ from all trials. Study B classification labels indicate harmful switching within eligible cases.

### 3.3 Computational design
Study A pooled trial rates and accuracy gain were evaluated with 5,000 participant-cluster bootstrap resamples per analytical row (V17, seed 1717). Study B V18 used five greedy participant-balanced folds, training-fold standardisation, L2 logistic regression (C=1), an unpenalised intercept and a Newton solver. Features include log(1+elapsed seconds) from page timestamps, log(1+explanation actions), explanation-type variety, task indicators and interface condition; an exploratory model adds initial confidence. Elapsed time may include idle time. AUROC and Brier scores use out-of-fold predictions. Differences use 3,000 cluster resamples of fixed predictions (seed 1801). The earlier V13 benchmark used different folds; V18 is a rerun with different allocation, not an independent population.

V19 uses the same eligible sample and five participant folds (21, 21, 20, 20, 20 test cases). Four models use training prevalence, condition only, confidence only, or condition plus confidence; no elapsed time, explanation actions, or task identity are predictors. Initial confidence ranges from 1 to 5. In crossed holdout, each test cell combines a participant fold and one of the three wrong-advice tasks; training excludes all test participants and all rows of the test task. Training sizes are 81–82 cases for participant holdout and 42–67 for crossed holdout. All 102 cases receive exactly one prediction in each scheme. Report pooled AUROC, Brier score, macro-average task AUROC and five fixed calibration bins. The two comparisons of combined versus condition-only AUROC use 5,000 participant-cluster bootstrap resamples of fixed out-of-fold predictions (seed 1901). Approximate 97.5% percentile intervals apply Bonferroni adjustment for the two V19 contrasts only, not the full exploratory research programme. No retraining uncertainty is captured.

V20 re-examines the V18 and V19 contrasts because uninformative comparison models scored below 0.5. A constant predictor cannot rank cases, so its AUROC should be 0.5. Under pooled out-of-fold scoring, however, a fold with more harmful switches than average is predicted from training data with fewer, which pushes the pooled value below 0.5. V20 makes three changes. First, AUROC is calculated within each held-out fold and averaged, so a shift in predicted level between folds cannot affect it. In the crossed design, where cells hold about seven cases, the within-cell value is weighted by the number of harmful and non-harmful pairs. Second, estimates are averaged over 500 random participant-grouped five-fold partitions instead of relying on one. Third, 95% percentile intervals use 1,000 participant resamples, with the partition and every model fit repeated in each; copies of a resampled participant stay in the same fold. Model specifications are unchanged. These intervals are approximate and carry no multiplicity adjustment.

V20 also evaluates confidence without a model, using negative initial confidence as the score. Its interval uses 5,000 participant-cluster resamples. Its two-sided permutation test uses 5,000 permutations that exchange whole confidence profiles between participants with the same number of eligible cases. Seeds are 2001 for the main analysis, 2002 for the V18 contrasts and 2003 for the crossed design. The V20 checks were chosen after the V19 results were known.

## 4. Results

### 4.1 Study A decision outcomes
| Nominal group | Trials | HSR | BSR |
|---|---:|---:|---:|
| 50 | 7,560 | 292/1,707 (17.11%) | 313/1,303 (24.02%) |
| 80 | 6,420 | 324/1,490 (21.74%) | 370/1,151 (32.15%) |
| Pooled | 13,980 | 616/3,197 (19.27%) | 683/2,454 (27.83%) |

Initial accuracy was 8,665/13,980 and final accuracy 8,639/13,980, an overall change of −0.186 percentage points (95% cluster interval −0.715 to +0.351 pp). Both nominal groups have recorded 50% pre-feedback and 70% post-feedback AI correctness; therefore no causal comparison of actual 50% versus 80% reliability is warranted.

### 4.2 Study B: explanation activity (V18, rechecked in V20)
| Model | Pooled AUROC (V18) | Brier (V18) | Within-fold AUROC (V20) |
|---|---:|---:|---:|
| Time | 0.536 | 0.252 | 0.590 |
| Time + activity | 0.488 | 0.268 | 0.540 |
| Context + time | 0.508 | 0.259 | 0.542 |
| Context + time + activity | 0.480 | 0.273 | 0.504 |
| Context + time + initial confidence | 0.617 | 0.245 | 0.653 |

| Added to the reference model | V18 pooled, fixed predictions | V20 within folds, refitted |
|---|---:|---:|
| Activity, beyond time | −0.048 (−0.164 to +0.067) | −0.050 (−0.205 to +0.210) |
| Activity, beyond context and time | −0.028 (−0.107 to +0.051) | −0.038 (−0.150 to +0.147) |
| Initial confidence, beyond context and time | +0.108 (+0.012 to +0.206) | +0.111 (−0.039 to +0.315) |

The eligible harmful-switch count is 57/102. Neither analysis demonstrates a gain from explanation activity, but the refitted intervals are wide enough to be compatible with a meaningful gain or loss. The V18 gain from initial confidence motivated V19. Its size is similar in V20, but its interval includes zero once refitting is taken into account. None of these intervals is adjusted for multiplicity.

### 4.3 Study B: pre-advice predictors and crossed holdout (V19, as first reported)
These are the V19 estimates. Section 4.4 explains why the contrasts should not be read as established gains.

| Model | Participant AUROC | Brier | Crossed AUROC | Brier |
|---|---:|---:|---:|---:|
| Training prevalence | 0.407 | 0.250 | 0.453 | 0.248 |
| Condition only | 0.394 | 0.257 | 0.455 | 0.254 |
| Confidence only | 0.616 | 0.237 | 0.627 | 0.231 |
| Condition + confidence | 0.624 | 0.241 | 0.631 | 0.231 |

| Combined minus condition-only pooled AUROC | Difference | Fixed-prediction Bonferroni 97.5% interval |
|---|---:|---:|
| Participant holdout | 0.231 | 0.089 to 0.376 |
| Crossed participant/task holdout | 0.177 | 0.043 to 0.310 |

The pooled prevalence and condition-only models have AUROCs below 0.5, which section 4.4 traces to the pooling of predictions across folds. The confidence-only model has the lowest Brier score in both designs. In crossed holdout the combined model's per-task AUROC varies substantially (0.635, 0.801, 0.655; n=46, 21, 35). The confidence-only macro task AUROC is 0.702 versus 0.697 for the combined model. The crossed combined model's mean prediction is 0.534 compared with the observed 0.559, but this aggregate agreement does not establish calibration.

| Crossed combined model probability bin | n | Mean predicted | Observed |
|---|---:|---:|---:|
| 0.0–0.2 | 3 | 0.128 | 0.000 |
| 0.2–0.4 | 20 | 0.324 | 0.400 |
| 0.4–0.6 | 47 | 0.519 | 0.596 |
| 0.6–0.8 | 27 | 0.696 | 0.630 |
| 0.8–1.0 | 5 | 0.871 | 0.800 |

Small bins and only three target tasks limit interpretation. No external calibration or prospective decision threshold is established.

### 4.4 Study B: robustness of the confidence finding (V20)
**Confidence without a model.** Low initial confidence separated harmful from non-harmful cases with AUROC 0.655 (95% interval 0.548 to 0.757; permutation p = 0.006). By target task the value was 0.591 (n=46), 0.870 (n=21) and 0.633 (n=35).

| Initial confidence | Eligible cases | Harmful switches |
|---|---:|---:|
| 1 | 2 | 2 (100%) |
| 2 | 15 | 10 (67%) |
| 3 | 23 | 16 (70%) |
| 4 | 40 | 22 (55%) |
| 5 | 22 | 7 (32%) |

**The pooling artifact.** Averaged over 500 partitions, the training-prevalence model, which gives every case in a fold the same prediction, had a pooled AUROC of 0.391 instead of 0.5. Models compared with a reference in this range look better than they should.

| Model | Participant, pooled | Participant, within folds | Crossed, pooled | Crossed, within cells |
|---|---:|---:|---:|---:|
| Training prevalence | 0.391 | 0.500 | 0.435 | 0.500 |
| Condition only | 0.385 | 0.460 | 0.420 | 0.466 |
| Confidence only | 0.615 | 0.656 | 0.599 | 0.638 |
| Condition + confidence | 0.625 | 0.657 | 0.620 | 0.657 |

| Combined minus condition-only AUROC | Participant holdout | Crossed holdout |
|---|---:|---:|
| V19: pooled, fixed predictions (97.5%) | +0.231 (+0.089 to +0.376) | +0.177 (+0.043 to +0.310) |
| V20: pooled, refitted (95%) | +0.240 (+0.014 to +0.440) | +0.200 (−0.002 to +0.372) |
| V20: within folds or cells, refitted (95%) | +0.197 (−0.024 to +0.377) | +0.191 (−0.063 to +0.372) |

The estimated gains remain positive, but only one of the four refitted intervals excludes zero, and that one uses the pooled metric affected by the artifact. The V20 intervals are wider than the V19 intervals even though they have lower nominal coverage. The data are therefore compatible with a substantial gain, a negligible one or a small loss. Condition only also scores below 0.5 within folds, so it remains a weak reference; confidence-only and combined models are almost indistinguishable.

## 5. Discussion
The two analyses establish observed harmful switching in the analysed experimental settings. Explanation activity did not demonstrate incremental predictive value in the recovered and rerun benchmarks; this is not evidence that explanations generally fail or cause harm. The most defensible statement about initial confidence is the simplest: people who were less sure of a correct judgment were more often led away from it by wrong advice. That association needs no fitted model, so neither the pooling artifact nor refitting uncertainty applies to it.

The incremental claim is weaker. V19 reported that confidence improved discrimination beyond interface condition, with intervals excluding zero. V20 shows that those intervals understated uncertainty by holding fitted predictions fixed, and that the pooled metric placed an uninformative reference well below 0.5. With both addressed, neither the participant nor the crossed contrast excludes zero. This is an absence of adequate evidence for a gain, not evidence of no gain: 102 cases from 70 participants cannot settle the question. The confidence-only model performs comparably to the combined model, so the added complexity is not justified by these results. The same data motivated the confidence hypothesis and the V20 checks; neither the crossed design nor repeated partitioning provides an independent confirmatory population.

The artifact has a wider implication. Studies that pool out-of-fold predictions from small samples should report the score of a constant model alongside their results, because a value below 0.5 reveals the problem at once.

## 6. Public-sector implications and limitations
Meaningful oversight should be assessed through access to independent evidence, justified corrections and escalation opportunities, not click counts or presumed diligence. The eligible prediction set requires knowing the correct answer and that the advice is wrong; those facts are normally unavailable before a real administrative decision. Consequently this study does not validate a deployable early-warning classifier. Review timing may include idle time; eligibility selection limits generalisation; three wrong-advice tasks cannot represent unseen domains. Participant-held-out models may not transfer across institutions, populations or interface designs. The V18 and V19 intervals omit model-fitting uncertainty, and Bonferroni adjustment covers only two V19 contrasts. The V20 intervals include refitting but are approximate and unadjusted, and the permutation p-value does not account for the exploratory search that led to confidence. Study A's nominal-versus-observed accuracy discrepancy remains unresolved. The study provides no direct Nigerian government evidence, no validated RSI/AVII/ESVI construct, no TimesFM inference, and no basis for employee surveillance or individual punitive scoring.

## 7. Conclusion
Human interaction with an AI system is not equivalent to independent judgment. Outcome-grounded measures identify harmful and beneficial reliance, while interaction counts have not shown reliable incremental prediction in these analyses. Low initial confidence was associated with harmful switching, but a predictive gain beyond interface condition has not been established. The association merits independently preregistered validation, not operational adoption.

## 8. Research transparency and publication gate
Aggregate outputs: [Study A V17](../site/v17-evidence.json), [Study B V18](../site/v18-study-b.json), [V19 validation](../site/v19-validation.json), [V20 robustness check](../site/v20-robustness.json). Exact V19 executed algorithm: [Node.js reproduction script](../analysis/validate_v19.cjs). V20 algorithm: [robustness script](../analysis/robustness_v20.mjs). On 23 December 2026 the [V17](../analysis/audit_v17.py) and [V18](../analysis/audit_v18.py) Python runners and the V19 script were run from the pinned source files and matched the published aggregates to 1e-9. This was a computational rerun within the project, not independent reproduction by another team. Source data are not redistributed. No new DOI, field experiment, journal submission or acceptance is claimed. Earlier HAIID and temporal forecasting analyses are excluded from this core draft until fully reconciled. Confirm licences, source coding, full bibliographic metadata, ethics/funding/competing-interest/CRediT declarations and AI disclosure before submission. ChatGPT assisted analysis, software and writing up to V19; Claude Code assisted the V20 analysis, software and revision. The author must independently verify and take responsibility.

**Changes from V19.** The claim that confidence improves AUROC beyond interface condition is withdrawn as an established result in the abstract, discussion and conclusion. Section 3.3 adds the V20 method, section 4.2 adds rechecked V18 contrasts, and section 4.4 is new. V18 and V19 estimates are kept as first reported, except that one V18 interval limit is corrected from +0.013 to +0.012 (stored value 0.012499…). Study A results are unchanged.

## References
Alon-Barkat, S., & Busuioc, M. (2023). Human–AI interactions in public sector decision making: “Automation bias” and “selective adherence” to algorithmic advice. *Journal of Public Administration Research and Theory, 33*(1), 153–169. https://doi.org/10.1093/jopart/muac007

Buçinca, Z., Malaya, M. B., & Gajos, K. Z. (2021). To trust or to think: Cognitive forcing functions can reduce overreliance on AI in AI-assisted decision-making. *Proceedings of the ACM on Human-Computer Interaction*. https://doi.org/10.1145/3449287

Green, B. (2022). The flaws of policies requiring human oversight of government algorithms. *Computer Law & Security Review, 45*, 105681. https://doi.org/10.1016/j.clsr.2022.105681

He, G., Aishwarya, N., & Gadiraju, U. (2025). Is conversational XAI all you need? Human-AI decision making with a conversational XAI assistant. *Proceedings of the 30th International Conference on Intelligent User Interfaces*. Dataset: https://doi.org/10.4121/73c9cf9c-abbe-4efb-8dee-f35a1051e168. Article metadata and DOI to be independently finalised.

Lu, Z., & Yin, M. (2021). Human reliance on machine learning models when performance feedback is limited: Heuristics and risks. *Proceedings of the 2021 CHI Conference on Human Factors in Computing Systems*. https://doi.org/10.1145/3411764.3445562

*Reference list carried forward from V13 and updated using the Study B repository's author/title statement; final independent bibliographic verification remains required.*
