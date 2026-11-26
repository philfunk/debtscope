import { researchSources } from '../data/research'
import { frameworks } from '../data/frameworks'
import { computeAttractiveness, fiscalMetrics, latest, riskFlags } from './outlook'
import type { Country, DebtSnapshot, SimulationConfig, SimulationResult } from '../types/debt'

const latexEscape = (value: string) => value.replace(/[&%$#_{}]/g, (character) => `\\${character}`).replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}')
const bibKey = (source: (typeof researchSources)[number]) => `${source.authors.split(/[ ,&]/)[0].toLowerCase()}${source.year}${source.title.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}`

export function researchAbstract(country: Country, config: SimulationConfig, result: SimulationResult) {
  const design = config.volatility === 'off'
    ? 'deterministic debt dynamics with stochastic mode disabled'
    : 'deterministic and 500-path stochastic debt dynamics'
  return `This reproducible scenario note examines ${country.name} from an IMF-anchored 2026 general-government gross-debt ratio through ${2026 + config.horizon}. It separates reported debt from user-specified unreported liabilities and contingent obligations, then evaluates ${design}. Under the displayed assumptions, the deterministic scenario ends at ${result.finalDebt.toFixed(1)}% of GDP, compared with ${result.baselineFinal.toFixed(1)}% under the unshocked baseline. The exercise is accounting-based scenario analysis, not causal identification, an official debt sustainability assessment, or a sovereign-default forecast.`
}

export function scenarioCsv(result: SimulationResult) {
  const header = 'year,baseline_debt_pct_gdp,scenario_debt_pct_gdp,monte_carlo_median,p10,p25,p75,p90,imf_projection\n'
  return header + result.path.map((row) => [row.year, row.baseline, row.scenario, row.median ?? '', row.p10 ?? '', row.p25 ?? '', row.p75 ?? '', row.p90 ?? '', row.imf ?? ''].join(',')).join('\n')
}

export function bibtex() {
  const research = researchSources.map((source) => {
    const type = source.type === 'Peer-reviewed' ? 'article' : source.type === 'Working paper' ? 'techreport' : 'misc'
    const fields = [
      `  author = {${source.authors.replace(/ & /g, ' and ')}}`,
      `  title = {${source.title}}`,
      `  year = {${source.year}}`,
      `  ${type === 'article' ? 'journal' : type === 'techreport' ? 'institution' : 'howpublished'} = {${source.outlet}}`,
      source.doi ? `  doi = {${source.doi}}` : '',
      `  url = {${source.url}}`,
      `  note = {${source.type}}`,
    ].filter(Boolean).join(',\n')
    return `@${type}{${bibKey(source)},\n${fields}\n}`
  }).join('\n\n')
  const institutional = frameworks.map((framework, index) => `@misc{framework${framework.year}${index},\n  author = {${framework.institution}},\n  title = {${framework.title}},\n  year = {${framework.year}},\n  howpublished = {Institutional and industry framework},\n  url = {${framework.url}}\n}`).join('\n\n')
  return [research, institutional].join('\n\n')
}

export function latexDocument(country: Country, config: SimulationConfig, result: SimulationResult, snapshot: DebtSnapshot) {
  const parameters: Array<[string, string]> = [
    ['Real GDP growth', `${config.realGrowth.toFixed(2)}\\%`],
    ['Inflation proxy', `${config.inflation.toFixed(2)}\\%`],
    ['Primary balance / GDP', `${config.primaryBalance.toFixed(2)}\\%`],
    ['Effective net interest rate', `${config.interestRate.toFixed(2)}\\%`],
    ['Hidden debt', `${config.hiddenDebt.toFixed(2)} pp of GDP`],
    ['Revelation mechanism', config.revelationMode === 'stress' ? 'Stress-linked or fallback year' : 'Scheduled year'],
    ['Revelation / fallback year', `${2026 + config.revealYear}`],
    ['Contingent liabilities', `${config.contingentDebt.toFixed(2)} pp of GDP`],
    ['Expected materialization probability', `${config.contingentProbability}\\%`],
    ['FX debt share / depreciation', `${config.fxShare}\\% / ${config.fxDepreciation}\\%`],
    ['Fiscal response / primary-balance cap', `${config.fiscalResponse} / ${config.fiscalCap} pp`],
    ['Average maturity / first-year GFN proxy', `${config.averageMaturity} years / ${result.gfnFirstYear.toFixed(2)}\\% of GDP`],
    ['S1 target / required adjustment', `${config.targetDebt}\\% by ${config.targetYear} / ${result.s1Adjustment.toFixed(2)} pp`],
    ['S2 ageing cost / long-term adjustment', `${config.agingCost.toFixed(2)} pp / ${result.s2Adjustment.toFixed(2)} pp`],
    ['Stochastic volatility / seed', `${config.volatility} / ${config.seed}`],
  ]
  const stochasticResults = config.volatility === 'off'
    ? 'Stochastic mode is disabled; no ensemble quantiles are reported.'
    : `The median stochastic outcome is ${result.finalMedian.toFixed(1)}\\%, with a 10th--90th percentile range of ${result.finalP10.toFixed(1)}--${result.finalP90.toFixed(1)}\\%.`
  const outlook = computeAttractiveness(country, snapshot.countries)
  const fiscal = fiscalMetrics(country)
  const tax = latest(country.series.taxRevenue)
  const fdi = latest(country.series.fdiInflows)
  const rd = latest(country.series.rdExpenditure)
  const flags = riskFlags(country, config, result)
  return String.raw`\documentclass[11pt]{article}
\usepackage[margin=1in]{geometry}
\usepackage{amsmath,booktabs,longtable,graphicx,hyperref}
\title{DebtScope scenario note: ${latexEscape(country.name)}}
\author{Reproducible output generated by DebtScope}
\date{Data snapshot: ${snapshot.metadata.generatedAt.slice(0, 10)}}
\begin{document}
\maketitle

\begin{abstract}
${latexEscape(researchAbstract(country, config, result))}
\end{abstract}

\section{Identification and scope}
This is a deterministic and stochastic accounting experiment. It does not estimate causal effects, hidden debt for ${latexEscape(country.name)}, or a probability of sovereign default. Hidden and contingent liabilities are user assumptions. Fan-chart frequencies are properties of the generated ensemble only.

\section{Data and provenance}
The application snapshot uses IMF World Economic Outlook (${snapshot.metadata.weoVintage}), IMF Fiscal Monitor (${snapshot.metadata.fiscalMonitorVintage}), IMF Global Debt Database (${snapshot.metadata.gddVintage}), and World Bank International Debt Statistics and country metadata. Source values remain null when unavailable; incompatible public-sector perimeters are not summed. The snapshot timestamp is \texttt{${snapshot.metadata.generatedAt}}.

\section{Model}
Let $d_t$ denote gross general-government debt relative to GDP. The simulated identity is
\begin{equation}
d_t = d_{t-1}\frac{1+i_t}{(1+g_t)(1+\pi_t)} - pb_t + fx_t + h_t + c_t .
\end{equation}
Here $pb$ is the primary balance (surplus positive), $fx$ is the foreign-exchange valuation contribution, $h$ is scheduled or stress-linked hidden-debt recognition, and $c$ is contingent-liability materialization. The optional fiscal response is bounded above by the user-defined fatigue cap. The stochastic block uses 500 seeded paths, Gaussian shocks, and growth--primary-balance correlation $0.35$; other shocks are independent.

\section{Scenario parameters}
\begin{tabular}{ll}
\toprule
Parameter & Value \\
\midrule
${parameters.map(([label, value]) => `${latexEscape(label)} & ${value} \\`).join('\n')}
\bottomrule
\end{tabular}

\section{Results}
The deterministic scenario ends at \textbf{${result.finalDebt.toFixed(1)}\% of GDP}; the unshocked baseline ends at ${result.baselineFinal.toFixed(1)}\%. ${stochasticResults} Probability-weighted initial exposure is ${result.expectedExposureAtStart.toFixed(1)}\%, including ${config.contingentProbability}\% of the contingent-liability assumption. The deterministic debt-stabilizing primary balance is ${result.stabilizingPrimaryBalance.toFixed(2)}\% of GDP under constant starting assumptions.

\section{Fiscal capacity, investment conditions and risks}
Tax revenue is ${tax ? `${tax.value.toFixed(1)}\\% of GDP in ${tax.year}` : 'not reported'}. Net interest corresponds to ${fiscal.interestRevenue ? `${fiscal.interestRevenue.value.toFixed(1)}\\% of government revenue` : 'an unavailable revenue ratio'}, while FDI net inflows are ${fdi ? `${fdi.value.toFixed(1)}\\% of GDP in ${fdi.year}` : 'not reported'} and R\\&D expenditure is ${rd ? `${rd.value.toFixed(1)}\\% of GDP in ${rd.year}` : 'not reported'}. The transparent investment-conditions composite is ${outlook.score === null ? 'suppressed for insufficient coverage' : `${outlook.score.toFixed(0)} out of 100`}, with ${(outlook.coverage * 100).toFixed(0)}\\% weighted input coverage. It uses within-snapshot percentile ranks and fixed weights: macro stability 25\\%, fiscal resilience 25\\%, institutions 30\\%, and investment and innovation 20\\%. This is an analytical heuristic, not an official rating or a forecast of investment returns.

${flags.length ? String.raw`\begin{itemize}
${flags.map((flag) => `\\item ${latexEscape(flag.label)}: ${latexEscape(flag.value)} (${latexEscape(flag.basis)}).`).join('\n')}
\end{itemize}` : 'No risk flags are triggered under the displayed rule set; this is not evidence of safety.'}

\begin{figure}[h]
\centering
\includegraphics[width=\textwidth]{debtscope-figure.png}
\caption{IMF historical/estimated observations, IMF projections, DebtScope baseline, user scenario, and seeded stochastic bands. Generated with the same assumptions as this note.}
\end{figure}

\begin{longtable}{rrrrrrr}
\toprule
Year & Baseline & Scenario & Median & P10 & P90 & IMF \\
\midrule
\endhead
${result.path.map((row) => `${row.year} & ${row.baseline.toFixed(2)} & ${row.scenario.toFixed(2)} & ${row.median?.toFixed(2) ?? '--'} & ${row.p10?.toFixed(2) ?? '--'} & ${row.p90?.toFixed(2) ?? '--'} & ${row.imf?.toFixed(2) ?? '--'} \\`).join('\n')}
\bottomrule
\end{longtable}

\section{Research extensions}
The sector atlas compares nested public-sector perimeters, household and corporate instruments, and PPG creditor composition without imputing missing observations. Its debt-migration view reports changes in general-government debt against combined household and corporate debt for 2015--2023. Quadrants and correlations are descriptive, not evidence of causal substitution. Stress-linked revelation is motivated by evidence that hidden liabilities often surface during downturns, while the fiscal-fatigue cap is an experimental bound rather than a country estimate. Institutional cross-checks include an illustrative gross-financing-need proxy of ${result.gfnFirstYear.toFixed(2)}\\% of GDP, an S1-style adjustment of ${result.s1Adjustment.toFixed(2)} pp toward ${config.targetDebt}\\% debt in ${config.targetYear}, and an S2-style long-term adjustment of ${result.s2Adjustment.toFixed(2)} pp including the ageing-cost assumption. These are simplified calculations inspired by IMF/World Bank and European Commission concepts, not official outputs. Productivity/reset narratives draw on McKinsey Global Institute scenario research without claiming MGI calibration.

\section{Limitations}
The model uses CPI as a transparent proxy for GDP inflation, simplified constant long-run assumptions, no endogenous default or restructuring, no maturity ladder, no bank--sovereign structural model, and no country-estimated fiscal reaction or hidden-debt stock. Results should be read as conditional scenario arithmetic and independently reviewed before policy or publication use.

\begin{thebibliography}{99}
${researchSources.map((source) => `\\bibitem{${bibKey(source)}} ${latexEscape(source.authors)} (${source.year}). \\emph{${latexEscape(source.title)}}. ${latexEscape(source.outlet)}. \\url{${source.url}}.`).join('\n\n')}

${frameworks.map((framework, index) => `\\bibitem{framework${framework.year}${index}} ${latexEscape(framework.institution)} (${framework.year}). \\emph{${latexEscape(framework.title)}}. \\url{${framework.url}}.`).join('\n\n')}
\end{thebibliography}
\end{document}
`
}
