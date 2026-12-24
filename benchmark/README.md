# Version benchmark

Compares the working tree with an earlier commit of this app. The latest results are in [RESULTS.md](RESULTS.md) and on the app's Benchmark page.

```bash
npm install
npm run benchmark -- --baseline 9df44bf
```

If Playwright has no browser yet, run `npx playwright install chromium` first. A run takes about a minute.

## What it does

1. **Loading.** Both versions are extracted, served by the same gzip server and loaded in turn, alternating which goes first. Each load is a cold visit in Chromium with a 390-pixel screen, a CPU slowed four times, 1.6 Mbit/s and 150 ms delay. One warm-up load is discarded. Medians and quartiles are kept.
2. **Accessibility.** axe-core checks WCAG 2.0 to 2.2 A and AA rules plus best practices, on phone and desktop widths, with results on screen. V20 is checked on every view.
3. **Tasks.** The same script performs the same task in both versions. Tasks for features that V19 lacks are counted separately.
4. **Random generator.** Counts the first allocation blocks and first cases produced by neighbouring seeds.
5. **Same answers.** 60 synthetic sessions go through both analysis engines, and the output must be identical.
6. **Published results.** With `--study-a FILE` and `--study-b DIR`, the five analysis scripts rerun from the pinned source files and are compared with the published JSON to 1e-9. This needs Python with numpy and scikit-learn (`--python PATH`). The source files are not redistributed here.

## Limits

These are laboratory timings on one machine and vary slightly between runs. Automated rules find only some accessibility barriers. The tasks were written by the author of V20. Nothing here measures real users. For the comparison with outside tools, see [swarm/README.md](swarm/README.md).
