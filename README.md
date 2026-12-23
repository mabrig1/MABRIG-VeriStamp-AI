# MABRIG VeriStamp AI

An AI recommends, a person approves. Did anyone check? VeriStamp AI is a research lab for that question, led by Mabrig Korie / MABRIG Technologies. It pairs a swarm of checking agents with a console that records what people decide before and after they see advice.

> Research prototype. Not peer reviewed, not a validated audit instrument, and not for scoring staff or deciding real cases. All interactive cases are fictional.

## Run it

Needs Node 20 or later. There is nothing to install.

```bash
npm start
```

Then open http://localhost:8080. The site is static: any host can serve the `site/` folder, including Cloudflare Pages.

## What is in V20

- **Swarm console.** You decide first. Then you see the AI's recommendation, and eight agents check it against the documents and support it, challenge it or escalate it. The final decision stays yours.
- **Benchmark.** The swarm, a single prompt, promptfoo and DeepEval on the same fictional cases and the same model.
- **Reliance record.** How often you kept a right answer against wrong advice, and fixed a wrong one after right advice.
- **Receipts.** Each finished case can be saved as a hash-chained record. Any later change shows up when it is checked.
- **Everything from V14 to V19**, now under Experiments, Analysis, Evidence and Publication. Old links still work. See the [changelog](CHANGELOG.md).

## How the swarm works

| Agent | Job |
|---|---|
| Coordinator | Turns the policy into questions and assigns a scout to every document |
| Injection sentinel | Sets aside text that tries to instruct the reviewer |
| Evidence scouts | Read one document each, in parallel, and quote what they find |
| Grounding check | Discards a claim whose quote is not in the document |
| Provenance auditor | Prefers the newest official record and flags contradictions |
| Skeptic | Looks for gaps and sends scouts back with a narrower question |
| Policy analyst | Tests each condition in code |
| Arbiter | Supports, challenges or escalates; never decides the case |

A model is only asked to point at words. Code reads the numbers and units out of those words and applies the policy, so a model cannot introduce a figure of its own.

Scouts can read with rules (no model), with a model, or with rules first and a model for the gaps. Connect any OpenAI-compatible server, such as Ollama or llama.cpp, or the Claude API with your own key. The key stays in the tab's memory. Without a model nothing leaves the browser; with one, case files go to the service you chose. The Claude connection uses the official SDK and has been tested against a mock only, not the live API.

<!-- results -->

## How people did with AI advice

Recomputed here from the authors' public data with `analysis/reliance_v20.py`, using the measures of [Schemmer et al. (2023)](https://doi.org/10.1145/3581641.3584066):

| | Kept a right answer against wrong advice | Took right advice when wrong | People with AI, compared with the better of person or AI alone |
|---|---|---|---|
| Study A, Lu and Yin 2021 | 80.7% (2,581 of 3,197) | 27.8% (683 of 2,454) | −0.2 points (−0.7 to +0.3) |
| Study B, He et al. 2025 | 44.1% (45 of 102) | 62.4% (131 of 210) | −4.1 points (−5.9 to −2.4) |

Brackets are 95% participant-cluster bootstrap intervals. The designs differ, so the rows do not show cause. More in the [V20 addendum](research/addendum-v20.md).

## Tests

```bash
npm test
```

```bash
npm run test:e2e
```

The second needs [Playwright](https://playwright.dev) with Chromium. Both run on every push.

## Repository

- `site/` the web app; `site/js/swarm/` the agents, cases, scoring and receipts
- `bench/` the [benchmark](bench/README.md)
- `analysis/` study reanalyses; `research/` the [V19 manuscript draft](research/manuscript-v19.md), [V20 addendum](research/addendum-v20.md) and [evidence register](research/evidence.md)

## Data and scope

Third-party participant records are not included, only study-level summaries. Source licences apply; the CHI 2026 Overreliance Dataset is for noncommercial research only. AVII and ESVI still need construct validation, and TimesFM inference is unverified. No DOI has been assigned. Results need independent author review before journal submission.
