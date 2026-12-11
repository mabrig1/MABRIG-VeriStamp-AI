# MABRIG VeriStamp AI

Research programme led by Mabrig Korie / MABRIG Technologies.

**Beyond the Rubber Stamp:** behavioural evidence and the limits of interaction-log proxies for meaningful human oversight of artificial intelligence.

## Status

Research prototype and reconstructed V13 manuscript (11 December 2026). Not peer reviewed, not a validated operational audit instrument, and not a deployed website. No DOI has been assigned to this work.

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

## Data use

Third-party raw data are deliberately excluded. Source-specific licences apply. The CHI 2026 Overreliance Dataset is noncommercial research-only; do not incorporate it into commercial services. Verify permissions before redistribution. The public repository contains the research manuscript text, study-level summaries, and original project code, not participant-level records.

Research results require independent author review before journal submission.

## V14 research interface

The static dashboard now includes six fictional staged decision exercises, in-browser synthetic session CSV export, an illustrative severity-weighted calculator, and four runnable baseline forecasts with optional held-out evaluation and CSV export. The manuscript remains V13. The browser does not execute TimesFM, send participant inputs to a server, or validate AVII/ESVI as operational instruments. Deployment uses the existing `site` directory. The V14 calculation functions were checked with synthetic unit examples; end-to-end browser and live deployment verification remain pending.

## V15 configurable research studio (11 December 2026)

The static site adds seeded fictional scenario generation (6, 12 or 24 trials), intended simulated recommendation accuracy (50/70/90/100%), a no-advice control condition, simulated-advice condition, and simulated-advice-plus-optional-rule-agents condition. Conditions are user-selected, not randomized assignments. The policy, evidence and consistency agents are deterministic rule checkers, not LLM services. Actual displayed advice accuracy is reported separately from the intended probability.

Completed synthetic sessions can be exported as JSON or explicitly stored locally (maximum 30 per browser profile). No server storage, accounts, identity fields or telemetry. The session manager supports individual export/deletion and export/delete all. Data remain educational illustrations, not validated participant research. Preserve all V14 features. The V13 manuscript and outstanding TimesFM inference/construct validation status remain unchanged. Seed reproducibility, ground truth, recommendation-accuracy extremes, outcome denominators, contradiction checks, unique HTML IDs and control references were checked before push. Live deployment and end-to-end browser testing are separate verification steps.
