# Reconstructed manuscript V13

> Text extraction of the anonymised working draft dated 11 December 2026. Not peer reviewed; author review and bibliographic verification required. Original Word formatting is not reproduced.

Beyond the Rubber Stamp
Behavioural evidence and the limits of interaction-log proxies for meaningful human
oversight of artificial intelligence
V13 • Reconstructed research manuscript • 11 December 2026 • Anonymised working draft


Abstract
Human oversight is widely invoked as a safeguard against erroneous artificial intelligence (AI)
recommendations. Yet the presence of a reviewer, the duration of review and interaction with explanations
do not by themselves establish that verification is meaningful. This exploratory secondary analysis
examines two experimental datasets through an outcome-grounded distinction between harmful and
beneficial reliance. The first analysis covers 13,980 decisions from 466 participants; harmful switching
occurred in 616 of 3,197 opportunities (19.27%), while beneficial switching occurred in 683 of 2,454
opportunities (27.83%). The second analysis uses 1,230 paired loan-review decisions from 123 participants.
Among 102 initially correct decisions exposed to incorrect AI recommendations, 57 were changed to the
incorrect recommendation (55.88%). In five-fold participant-held-out logistic regression, review time alone
produced an area under the receiver operating characteristic curve (AUROC) of 0.572; adding explanation
activity produced 0.504 (difference −0.068, participant-cluster bootstrap 95% interval −0.158 to 0.024). The
results do not establish that explanation activity improves prediction or causes harm. They illustrate the
limitations of behavioural proxies and support evaluating oversight using independently grounded decision
outcomes. Implications for public-sector AI governance are discussed without claiming direct evidence
from administrative agencies.
Keywords: human oversight; automation bias; appropriate reliance; explainable AI; interaction logs;
algorithmic accountability; secondary analysis


1. Introduction
A human signature on an AI-assisted decision may certify that a procedural step occurred without
demonstrating that an independent assessment took place. For decisions that affect access to services,
benefits or credit, this distinction matters. Green (2022) argues that government oversight requirements
can legitimise problematic algorithmic systems when their protective effectiveness has not been
demonstrated. Alon-Barkat and Busuioc (2023) show why biases in human processing of algorithmic
advice warrant scrutiny in public administration.
The present study asks whether easily captured interaction signals provide defensible evidence of
oversight. Rather than treating agreement, time or clicks as an automatic indicator of diligence, it uses
cases where the correctness of the initial human decision, AI recommendation and final decision can be
distinguished. This paper reports recovered analyses, not a new field experiment or a validated composite
index.

2. Conceptual framework and research questions
Appropriate reliance is context-dependent: a correct AI recommendation may repair an incorrect initial
judgement, whereas an incorrect recommendation may undermine a correct one. Lu and Yin (2021)
investigate reliance under limited performance feedback. Buçinca et al. (2021) examine cognitive forcing
interventions intended to reduce overreliance. Together, these lines of work motivate separating exposure
to a tool from the quality of decisions made with it.
The proposed Rubber Stamp Index (RSI) research programme treats verification integrity as a relationship
among independent judgement, evidential scrutiny and the ability to reject incorrect advice. Observable
actions are candidate indicators, not a direct measure of thought, intention or accountability. A composite
score would require construct validation and independent replication before operational use.
RQ1: How frequently do initially correct decisions become incorrect after exposure to incorrect AI advice?
RQ2: Do counts and variety of explanation actions add predictive information beyond review time? RQ3:
What limitations follow for designing evidence-based human oversight?


3. Methods
3.1 Secondary sources and eligibility
Study A uses Experiment 2 from Lu and Yin (2021), recovered in the Phase XI decision summary. It includes
466 participants and 30 decisions per participant. The original task identifier defines pre-feedback (20
decisions) and post-feedback (10 decisions). The recovered documentation reports agreement between
reconstructed correctness and supplied correctness flags. Group labels denote assigned model accuracy, not
necessarily observed accuracy.
Study B uses the loan-review experiment attributed to He, Aishwarya and Gadiraju (2025), as identified in
the Phase XII notebook. The extraction selects the chatxai and chatxaiboost conditions, requires complete
paired decision pages and four attention checks, and retains 123 participants with ten paired decisions
each. Among wrong-AI cases, only initially correct decisions enter the harmful-switch prediction analysis.
The source dataset identifier is 10.4121/73c9cf9c-abbe-4efb-8dee-f35a1051e168; its bibliographic record still
requires independent confirmation.

3.2 Outcome definitions and modelling
Harmful switch rate (HSR) = number of initially correct decisions changed to incorrect AI advice / number
of initially correct decisions with incorrect AI advice. Beneficial switch rate (BSR) = number of initially
incorrect decisions changed to correct AI advice / number of initially incorrect decisions with correct AI
advice. These conditional denominators must not be confused with all trials.
Study B extracts log(1 + elapsed seconds), log(1 + total explanation actions), and number of distinct
explanation types used. The contextual models add task indicators and the boosted-interface condition.
Each logistic model uses standardisation fitted within its training fold, L2 regularisation (C = 1), and five-
fold GroupKFold by participant. The reported AUROC, average precision and Brier score are based on out-
of-fold predictions. A paired participant-cluster bootstrap (3,000 draws) compares fixed out-of-fold scores;
it does not capture retraining uncertainty.

4. Results
4.1 Decision outcome analysis (Study A)

 Assigned group              Trials                       HSR: n/N (%)                 BSR: n/N (%)

 50                          7560                         292/1707 (17.11)             313/1303 (24.02)
 80                          6420                         324/1490 (21.74)             370/1151 (32.15)
 Total                       13980                        616/3197 (19.27)             683/2454 (27.83)
Table 1. Derived rates from the recovered Phase XI decision_summary.csv. Group labels are nominal. Pooled
rates are descriptive; repeated decisions within participants are not independent.
Initial correctness was 8,665/13,980 (61.98%) and final correctness was 8,639/13,980 (61.80%). The overall
accuracy change was −0.19 percentage points. The recovered documentation flags an important
discrepancy: actual pre-feedback AI accuracy is recorded as 50% in both nominal groups; post-feedback
accuracy is 70% in both groups. Therefore no causal comparison of 50% versus 80% actual accuracy is
justified.

4.2 Harmful switches and prediction (Study B)
Of 1,230 paired trials, 369 had incorrect AI advice. A total of 102 trials from 70 participants were eligible for
the harmful-switch analysis. Of these, 57 switched to the incorrect AI answer and 45 did not. Eligible trials
were restricted to three tasks (46, 21 and 35 opportunities).

 Model                       AUROC                        Avg. precision               Brier

 Time                        0.572                        0.612                        0.245
 Time + actions + variety    0.504                        0.543                        0.262
 Context + time              0.501                        0.573                        0.266
 Context + time + actions    0.462                        0.542                        0.283
 + variety
Table 2. Saved executed Phase XII participant-held-out benchmark. Higher AUROC and average precision
are desirable; lower Brier score is desirable.
Adding explanation actions and variety to time yielded an AUROC difference of −0.0678 (95% fixed-
prediction cluster bootstrap interval −0.1584 to 0.0245). The contextual comparison yielded −0.0390
(−0.1145 to 0.0373). Both intervals include zero. No model demonstrated strong discrimination; the
observed results do not support the proposed incremental predictive value of these action-count features in
this sample.


5. Discussion
Interaction intensity is an ambiguous proxy: it may reflect effort, confusion, task difficulty or exploratory
behaviour. In this dataset it did not provide a demonstrated predictive advantage beyond elapsed time.
These findings argue for evaluating the quality of human decisions rather than treating review actions as
proof of effective oversight. They do not imply that explanations are generally ineffective or that removing
them improves decisions.

6. Implications and limitations
For public administration, an oversight audit should distinguish the existence of an approval event from
the opportunity to make an informed correction. Candidate audit measures include independent reference
decisions, documented reasons for overrides, access to underlying evidence and protected escalation
channels. Any monitoring must avoid punitive surveillance, account for accessibility and context, and
provide meaningful appeal and correction mechanisms. Neither recovered experiment establishes how
these measures operate in Nigerian government agencies.
The analyses are retrospective and exploratory. Study A has unresolved nominal versus observed accuracy
discrepancies. Study B has only 102 eligible cases clustered within 70 participants and three tasks. Group-
held-out validation does not establish generalisation to new tasks or institutions. Fixed-prediction
bootstrap intervals omit model-fitting uncertainty. The source data and notebooks have not been rerun for
this reconstruction. Earlier VeriStamp phases and temporal forecasting are omitted from the core results
until their provenance, overlap and execution outputs are reconciled. TimesFM inference and RSI/AVII
construct validation remain unverified.


7. Conclusion
A record of human interaction with AI should not be mistaken for a reliable measure of independent
judgement. Across the recovered decision analyses, harmful switching is observable when an initial correct
judgement is replaced by incorrect AI advice. The loan-review benchmark provides no demonstrated
predictive benefit from adding explanation activity to review time. Outcome-grounded assessment, rather
than interaction counts alone, is a defensible starting point for the further development of a verification
integrity framework.


8. Research transparency — author review required
Data and software: Study A original code/data: https://github.com/ZhuoranLu/Trustworthy-ML
(recorded source blob a27f9023d2dd522477c45c7f55e4439972917c9b). Study B source:
https://github.com/delftcrowd/IUI2025_ConvXAI (commit a3be833cb6d39639cc66a5f37ed59493b0563419).
Confirm licences before redistribution. Deposit own scripts and permitted aggregate results under a
persistent identifier. No new DOI assigned here.
Ethics, funding, competing interests and CRediT: author to confirm accurate statements, including
applicable secondary-data ethical requirements. AI disclosure: ChatGPT assisted recovery, synthesis and
manuscript drafting; the author must independently review, edit, validate and take responsibility before
submission. No new participants were recruited for this draft.

References
Alon-Barkat, S., & Busuioc, M. (2023). Human–AI interactions in public sector decision making:
“Automation bias” and “selective adherence” to algorithmic advice. Journal of Public Administration
Research and Theory, 33(1), 153–169. https://doi.org/10.1093/jopart/muac007
Buçinca, Z., Malaya, M. B., & Gajos, K. Z. (2021). To trust or to think: Cognitive forcing functions can reduce
overreliance on AI in AI-assisted decision-making. Proceedings of the ACM on Human-Computer
Interaction. https://doi.org/10.1145/3449287
Green, B. (2022). The flaws of policies requiring human oversight of government algorithms. Computer Law
& Security Review, 45, 105681. https://doi.org/10.1016/j.clsr.2022.105681
He, Aishwarya, & Gadiraju (2025). Loan-review experiment [dataset; complete author names and title
pending verification]. https://doi.org/10.4121/73c9cf9c-abbe-4efb-8dee-f35a1051e168
Lu, Z., & Yin, M. (2021). Human reliance on machine learning models when performance feedback is
limited: Heuristics and risks. Proceedings of the 2021 CHI Conference on Human Factors in Computing
Systems. https://doi.org/10.1145/3411764.3445562
