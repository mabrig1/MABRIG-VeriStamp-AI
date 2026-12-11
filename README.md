# MABRIG VeriStamp AI

Research programme led by Mabrig Korie / MABRIG Technologies.

**Beyond the Rubber Stamp:** behavioural evidence and the limits of interaction-log proxies for meaningful human oversight of artificial intelligence.

## Status

Research prototype and reconstructed V13 manuscript (11 December 2026). Not peer reviewed, not a validated operational audit instrument, and not a deployed website. No DOI has been assigned to this work.

- [V13 manuscript (text edition)](research/manuscript-v13.md)
- [Evidence and provenance register](research/evidence.md)
- [Research dashboard](site/index.html)
- [Decision-outcome analysis](analysis/reliance.py)

## Scientific scope

Harmful and beneficial switching are measured against ground-truth decision outcomes. Behavioural sequence and temporal forecasts are exploratory proxies, not measurements of human judgment. The proposed AVII and severity-weighted ESVI require construct validation; TimesFM inference remains unverified.

## Reproduction

Use Python 3.10+ to run `python analysis/reliance.py` (downloads the pinned public source or accepts a locally supplied original CSV). The dashboard is a dependency-free static prototype; serve `site/` with a local HTTP server or use that directory as the static output on Cloudflare Pages. No live service, telemetry or deployment is configured.

## Data use

Third-party raw data are deliberately excluded. Source-specific licences apply. The CHI 2026 Overreliance Dataset is noncommercial research-only; do not incorporate it into commercial services. Verify permissions before redistribution. The public repository contains the research manuscript text, study-level summaries, and original project code, not participant-level records.

Research results require independent author review before journal submission.
