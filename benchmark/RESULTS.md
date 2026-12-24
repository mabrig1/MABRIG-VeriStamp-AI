# V20 compared with V19

V20 against V19 (commit 9df44bf), measured on 2026-12-24 with the same browser, server and tasks. Timings are medians of 11 loads each.

| Measure | V19 | V20 | Change |
|---|---:|---:|---:|
| First content visible, slow phone | 0.33 s | 0.28 s | −14% |
| Main content visible, slow phone | 0.33 s | 0.28 s | −14% |
| Everything loaded for the first screen | 0.84 s | 0.38 s | −55% |
| Data for the first screen | 33.1 KB | 18.8 KB | −43% |
| Evidence tables visible, slow phone | 0.89 s | 1.07 s | +20% |
| Requests for the first screen | 9 | 3 | −67% |
| Data if every section is opened | 33.1 KB | 95.9 KB | +190% |
| Browser work to load | 201 ms | 57 ms | −71% |
| Landing page length on a phone | 27.1 screens | 3.2 screens | −88% |
| Longest page on a phone | 27.1 screens | 12.3 screens | −55% |
| Elements failing automated accessibility rules | 9 | 0 | −9 |
| Existing tasks completed, of 10 | 9 | 10 | +1 |
| New tasks: CSV audit, bad-file check, sample size | not available | 3 of 3 | new |
| Different first blocks from allocation seeds 0–99 (6 possible) | 2 | 6 | better |
| Different first-case limits from seeds 0–99 (7 possible) | 1 | 7 | better |
| Session statistics on the same 60 sessions | reference | identical | same |

## User tasks

| Task | V19 | V20 |
|---|---|---|
| Complete six practice cases | pass | pass |
| Complete, save and reload a configured session | pass | pass |
| Analyse a saved session | pass | pass |
| Import a V15 export | pass | pass |
| Reject a tampered export | pass | pass |
| Reject a broken JSON file | pass | pass |
| Generate and export an allocation list | pass | pass |
| Forecast and score event counts | pass | pass |
| Read all three evidence tables | pass | pass |
| Open a shared link to the validation section, slow phone | fail | pass |
| Audit a CSV of decision records | not available | pass |
| Reject an unusable CSV with a reason | not available | pass |
| Calculate a study sample size | not available | pass |

## Published results rerun from source

- auditTool: {"rows":13980,"countsMatchPublished":true}
- reliance: {"differences":0}
- v19: {"differences":0}
- v17: {"differences":0}
- v20: {"differences":0}
- v18: {"differences":0}

Loading was measured in Chromium 159.0.8154.112 with a 390-pixel screen, a CPU slowed four times and a simulated 1.6 Mbit/s connection with 150 ms delay. Automated accessibility rules catch only some barriers. V19 loads its evidence up front; V20 loads it when you open that section, which is why both timings are listed.
