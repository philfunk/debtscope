---
title: DebtScope
emoji: 📊
colorFrom: green
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
license: mit
tags:
  - economics
  - sovereign-debt
  - simulation
  - react
  - data-visualization
---

# DebtScope — Global Debt & Hidden Liabilities Lab

An open, interactive scenario simulator for **reported public debt, hidden liabilities, contingent obligations and potential debt evolution**. Built with React, TypeScript, Vite and Recharts; deployable to GitHub Pages and Hugging Face Spaces.

**Source repository:** [github.com/philfunk/debtscope](https://github.com/philfunk/debtscope) · **Live app:** [philfunk.github.io/debtscope](https://philfunk.github.io/debtscope/) · **Hugging Face Space:** [philippefunk/debtscope](https://huggingface.co/spaces/philippefunk/debtscope)

## What it does

- Covers **90 economies**, including a 46-economy European list, G20 members and major regional economies; economies with missing core debt inputs remain visible but do not receive substitute simulations.
- Provides country outlooks with tax revenue and tax mix, debt/revenue and interest/revenue, FDI, gross capital formation, governance estimates, R&D, unemployment and current-account data.
- Includes a transparent investment-conditions composite with within-snapshot percentile ranks, fixed pillar weights and a 70% coverage requirement, plus descriptive potential drivers and rule-based risk flags.
- Anchors initial controls to IMF October 2026 WEO / Fiscal Monitor data.
- Separates **unreported existing debt** from **contingent liabilities** and FX valuation effects.
- Runs **500 seeded Monte Carlo paths** with 10–90% and 25–75% bands.
- Includes IMF/World Bank-style GFN, European Commission S1/S2-style fiscal-gap cross-checks, and an institutional framework library spanning the European Commission, OECD, BIS and McKinsey Global Institute research.
- Includes an optional Bohn-style fiscal reaction, experimental fiscal-fatigue cap, scheduled or stress-linked revelation, probability-weighted exposure, stress presets and shareable scenario URLs.
- Provides a 2015–2046 historical/scenario timeline with visible revelation and contingent-shock events.
- Provides a sector atlas with nested public perimeters, household/corporate instruments, PPG creditor composition, and a descriptive 2015–2023 debt-migration view.
- Provides a paper studio with dynamic research notes, LaTeX, BibTeX, PNG figures, sector/scenario CSV, and a ZIP bundle containing configuration and indicator provenance.
- Links peer-reviewed literature, working papers, institutional methods and dataset definitions.
- Works offline from a checked-in data snapshot; selected-country IMF synchronization is optional and falls back safely if browser access fails.

> DebtScope is an educational scenario tool, not investment advice, an official IMF/World Bank DSA, a forecast of sovereign default, or a source of measured country-level hidden debt.

## Run locally

Requires Node.js 22+ and Python 3.10+ only for data updates.

```bash
npm install
npm run dev
```

Open the URL printed by Vite. Production build:

```bash
npm test
npm run build
npm run preview
```

## Deploy to GitHub Pages

1. Push this directory to a GitHub repository's `main` branch.
2. In **Settings → Pages**, choose **GitHub Actions** as the source.
3. The included workflow runs tests, builds `dist/`, and deploys Pages on every push to `main`. It can also be run manually.

The Vite base is relative (`./`), so repository-name subpaths work without editing the bundle.

## Deploy to Hugging Face Spaces

The public Space is [philippefunk/debtscope](https://huggingface.co/spaces/philippefunk/debtscope), using the **static** SDK. Upload the generated `dist/` contents, preserving `index.html` and the `assets/` directory structure.

For a custom Docker Space instead, select **Docker** as the SDK and upload or link this repository. The YAML front matter above sets `sdk: docker` and `app_port: 7860`; the multi-stage Dockerfile runs unit tests, builds the app, and serves `dist/` through Nginx on port `7860`.

### Automated deployment

The `deploy-huggingface.yml` workflow tests and builds the app on every push to `main`, then uploads `dist/` to the Space with `scripts/deploy_huggingface.py`. Set the repository secret `HF_TOKEN` to a Hugging Face token with write access to `philippefunk/debtscope`. Optionally override the target with the `HF_SPACE_ID` environment variable.

The application itself requires no API keys, secrets, database or backend.

## Refresh the data snapshot

```bash
python -m pip install requests
python scripts/update_data.py
```

The script retrieves public endpoints and rewrites `src/data/debt_snapshot.json` with source vintages, country metadata and coverage notes. No credentials are needed. Commit the reviewed snapshot to make the update reproducible.

### Data connections

| Source | Vintage / access | Used for |
|---|---|---|
| [IMF World Economic Outlook](https://data.imf.org/en/datasets/IMF.RES:WEO) | October 2026 | Gross debt, overall balance, real growth, CPI, GDP |
| [IMF Fiscal Monitor](https://www.imf.org/external/datamapper/datasets/FM) | October 2026 | Primary balance, revenue |
| [IMF Global Debt Database](https://www.imf.org/external/datamapper/datasets/GDD) | September 2025 | General/central government, nonfinancial public/public sector, private, household and corporate instruments |
| [World Bank International Debt Statistics](https://data.worldbank.org/indicator/DT.DOD.DPPG.CD) | Latest available by economy | PPG stocks and multilateral, bilateral, bond, commercial-bank and other-private creditor composition |
| [World Bank World Development Indicators](https://data.worldbank.org/indicator) | Latest available by indicator and economy | Tax revenue/mix, FDI, capital formation, R&D, unemployment and current account |
| [Worldwide Governance Indicators](https://www.worldbank.org/en/publication/worldwide-governance-indicators) | Latest available by economy | Government effectiveness, rule of law, regulatory quality and control of corruption |
| [World Bank country API](https://api.worldbank.org/v2/country?format=json) | Live metadata | Region and income classifications |

WEO values after the latest outturn are IMF projections, not DebtScope forecasts. PPG external debt and general-government gross debt have different coverage and are never added together.

## Model

For debt ratio `d`, effective net nominal interest `i`, real growth `g`, inflation proxy `π`, primary balance `pb`, FX valuation `fx`, hidden-debt revelation `h`, and contingent-liability materialization `c`:

```text
d[t] = d[t-1] × (1 + i[t]) / ((1 + g[t]) × (1 + π[t])) − pb[t] + fx[t] + h[t] + c[t]
```

All rates and balances are percentage points of GDP unless noted. A surplus is positive. Hidden debt enters only in its revelation year; contingent debt enters only in its materialization year. The FX contribution is:

```text
fx[t] = FX share × depreciation × d[t-1] / nominal-growth factor
```

Stochastic mode uses Gaussian annual shocks with growth / primary-balance correlation `0.35`, three preset volatility scales and a user-controlled seed. Bands are model-generated scenario dispersion, **not calibrated confidence intervals or default probabilities**.

### Institutional cross-checks

The first-year GFN proxy equals primary deficit + effective interest + amortization under a user-defined average maturity. The S1-style calculation solves the constant-assumption debt identity for the permanent primary-balance adjustment needed to reach a chosen debt target in a chosen year. The S2-style calculation adds an optional annual ageing-cost assumption to the debt-stabilizing fiscal gap. These are simplified analytical cross-checks, not official IMF, World Bank or European Commission outputs. McKinsey Global Institute productivity/reset research informs narrative presets only; no MGI forecast or corporate capital-structure rule is imposed on sovereigns.

### Hidden-debt defaults

Initial hidden-debt controls use 0.4 pp for high-income, 1.0 pp for upper-middle-income and 1.4 pp for lower-middle/low-income economies. These are **illustrative scenario anchors** motivated by group averages discussed by UNU-WIDER and Horn et al.; they are not estimates for the selected country. Set the control to zero for a reported-debt-only simulation.

## Investment-conditions composite

The outlook score is an analytical heuristic built from within-snapshot percentile ranks: macro stability 25%, fiscal resilience 25%, institutions 30%, and investment and innovation 20%. Inputs use the latest available observations and show their source years. A score is suppressed when less than 70% of weighted inputs are available. It is not an official credit rating, an expected return, or investment advice. Potential drivers and risk flags use explicit descriptive rules shown in the application.

## Evidence register

The in-app Evidence & methods view links the primary sources, including:

- Horn, Reinhart & Trebesch (2021), [China's overseas lending](https://doi.org/10.1016/j.jinteco.2021.103539), *Journal of International Economics*.
- Horn, Reinhart & Trebesch (2022), [Hidden Defaults](https://doi.org/10.1257/pandp.20221002), *AEA Papers and Proceedings*.
- Bohn (1998), [The Behavior of U.S. Public Debt and Deficits](https://doi.org/10.1162/003355398555793), *Quarterly Journal of Economics*.
- Ghosh et al. (2013), [Fiscal Fatigue, Fiscal Space and Debt Sustainability](https://doi.org/10.1111/ecoj.12010), *The Economic Journal*.
- Acharya, Drechsler & Schnabl (2014), [A Pyrrhic Victory? Bank Bailouts and Sovereign Credit Risk](https://doi.org/10.1111/jofi.12206), *Journal of Finance*.
- Eskimez, Lee & Ruch (2026), [Sovereign Risk Repricing after Hidden-Debt Revelations](https://ideas.repec.org/p/wbk/wbrwps/11462.html), working paper.
- Moreno Badia, Gamboa Arbelaez & Xiang (2022), [Debt Dynamics in Emerging and Developing Economies](https://doi.org/10.1515/jgd-2021-0050), *Journal of Globalization and Development*.
- Celasun, Debrun & Ostry (2006), [Primary Surplus Behavior and Risks to Fiscal Sustainability](https://doi.org/10.2307/30035919), *IMF Staff Papers*.
- Gelpern et al. (2023), [How China Lends](https://doi.org/10.1093/epolic/eiac054), *Economic Policy*.
- Horn et al. (2024), [Hidden Debt Revelations](https://www.nber.org/papers/w32947), working paper.
- [UNU-WIDER (2025), Hidden sovereign debt in developing countries](https://www.wider.unu.edu/publication/hidden-sovereign-debt-developing-countries).
- [IMF (2022), Sovereign Risk and Debt Sustainability Framework](https://www.elibrary.imf.org/view/journals/007/2022/039/article-A001-en.xml).

## Limitations

The model does not estimate default, restructuring haircuts, maturity ladders, market access, bank–sovereign loops, fiscal multipliers or welfare. CPI is a transparent proxy for GDP inflation rather than a GDP-deflator series. Long-run controls are held constant unless shocked. Monte Carlo shocks are deliberately simple and are not estimated country VARs. Review source coverage and methods before research or policy use.

## Project structure

```text
src/
  components/       Scenario controls and debt chart
  data/             Versioned snapshot and research register
  lib/              Tested simulation engine
  sections/         Simulator, comparison and evidence views
  types/            Shared TypeScript contracts
scripts/
  update_data.py    Reproducible public-data pipeline
.github/workflows/  GitHub Pages test/build/deploy
Dockerfile          Hugging Face Docker Space build
nginx.conf          Static server on port 7860
```

## License

Code: MIT. Fonts and libraries retain their own licenses; see `CREDITS.md`. Data remain subject to the IMF and World Bank terms and attribution requirements.
