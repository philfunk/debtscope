import { useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, Check, Copy, Database, Info, RefreshCw, Table2 } from 'lucide-react'
import DebtChart from '../components/DebtChart'
import ScenarioControls from '../components/ScenarioControls'
import { historicalPath, simulationCoverage } from '../lib/simulation'
import type { Country, SimulationConfig, SimulationResult } from '../types/debt'

interface Props {
  country: Country
  countries: Country[]
  config: SimulationConfig
  result: SimulationResult
  generatedAt: string
  onCountryChange: (code: string) => void
  onConfigChange: (config: SimulationConfig) => void
  onRefresh: () => void
  refreshing: boolean
  refreshMessage: string
  onExportCsv: () => void
  onExportJson: () => void
  onCopyLink: () => void
  copied: boolean
}

const fmt = (value: number, digits = 1) => value.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })

export default function Simulator({
  country,
  countries,
  config,
  result,
  generatedAt,
  onCountryChange,
  onConfigChange,
  onRefresh,
  refreshing,
  refreshMessage,
  onExportCsv,
  onExportJson,
  onCopyLink,
  copied,
}: Props) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const initialDebt = country.series.publicDebt['2026'] ?? 0
  const gdp = country.series.gdpUsd['2026'] ?? 0
  const directHiddenImpact = result.finalDebt - result.macroOnlyFinal
  const nominalGrowth = ((1 + config.realGrowth / 100) * (1 + config.inflation / 100) - 1) * 100
  const differential = config.interestRate - nominalGrowth
  const history = historicalPath(country)
  const coverage = simulationCoverage(country)
  const simulationCountries = countries.filter((item) => item.series.publicDebt['2026'] !== null)
  if (!coverage.hasDebt) {
    return <section className="no-data-panel"><Info size={24} /><h2>No 2026 general-government debt series for {country.name}</h2><p>The economy remains available in the sector atlas and outlook. DebtScope does not create a substitute debt observation.</p><label htmlFor="no-data-country">Choose an economy with debt data</label><select id="no-data-country" value={country.code} onChange={(event) => onCountryChange(event.target.value)}><option value={country.code}>{country.name}</option>{simulationCountries.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></section>
  }

  return (
    <div className="simulator-layout">
      <ScenarioControls country={country} config={config} onChange={onConfigChange} />
      <div className="simulator-main">
        <div className="simulator-toolbar">
          <div className="country-picker">
            <label htmlFor="country-select">Economy</label>
            <select id="country-select" value={country.code} onChange={(event) => onCountryChange(event.target.value)}>
              {simulationCountries.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </div>
          <div className="toolbar-actions">
            <button className="button button--quiet" onClick={onCopyLink}><Copy size={15} />{copied ? 'Link copied' : 'Share'}</button>
            <button className="button button--quiet" onClick={onExportJson}><ArrowDownToLine size={15} />Scenario</button>
            <button className="button button--primary" onClick={onExportCsv}><ArrowDownToLine size={15} />Export CSV</button>
          </div>
        </div>

        <div className="country-context">
          <span>{country.region}</span><i />
          <span>{country.income}</span><i />
          <span>2026 GDP ${fmt(gdp / 1000, 2)}tn</span>
          <button className="data-sync" onClick={onRefresh} disabled={refreshing}>
            <RefreshCw size={13} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Syncing IMF…' : 'Sync latest IMF'}
          </button>
        </div>
        {coverage.missing.length > 0 && <div className="coverage-warning" role="note"><Info size={14} />Missing IMF anchors: {coverage.missing.join(', ')}. Related controls are explicit fallback assumptions, not observed country estimates.</div>}
        {refreshMessage && <div className="sync-message" role="status"><Check size={14} />{refreshMessage}</div>}

        <section className="metrics-grid" aria-label="Scenario results">
          <article className="metric metric--lead">
            <span>Scenario debt · {2026 + config.horizon}</span>
            <strong>{fmt(result.finalDebt)}<small>% GDP</small></strong>
            <em className={result.changeFromStart > 0 ? 'negative' : 'positive'}>{result.changeFromStart >= 0 ? '+' : ''}{fmt(result.changeFromStart)} pp from 2026</em>
          </article>
          <article className="metric">
            <span>Probability-weighted exposure</span>
            <strong>{fmt(result.expectedExposureAtStart)}<small>% GDP</small></strong>
            <em>Reported + hidden + {config.contingentProbability}% × contingent · full exposure {fmt(result.exposureAtStart)}%</em>
          </article>
          <article className="metric">
            <span>Debt-stabilizing primary balance</span>
            <strong>{result.stabilizingPrimaryBalance >= 0 ? '+' : ''}{fmt(result.stabilizingPrimaryBalance, 2)}<small>% GDP</small></strong>
            <em>At starting debt and constant assumptions</em>
          </article>
          <article className="metric">
            <span>Above {config.threshold}% threshold</span>
            <strong>{result.probabilityAboveThreshold === null ? '—' : `${fmt(result.probabilityAboveThreshold * 100, 0)}%`}</strong>
            <em>{config.volatility === 'off' ? 'Enable stochastic volatility' : `500 paths · seed ${config.seed}`}</em>
          </article>
        </section>

        <section className="chart-panel">
          <div className="panel-heading">
            <div>
              <span className="section-label">Potential evolution</span>
              <h2>Public debt pathways</h2>
            </div>
            <div className="segmented" aria-label="Result view">
              <button className={view === 'chart' ? 'active' : ''} onClick={() => setView('chart')}>Chart</button>
              <button className={view === 'table' ? 'active' : ''} onClick={() => setView('table')}><Table2 size={14} />Data</button>
            </div>
          </div>
          {view === 'chart' ? <DebtChart path={result.path} history={history} config={config} actualRevealYear={result.actualRevealYear} chartId="scenario-timeline" /> : (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Year</th><th>Baseline</th><th>Scenario</th><th>Median</th><th>10–90% range</th><th>IMF</th></tr></thead>
                <tbody>{result.path.map((row) => (
                  <tr key={row.year}><td>{row.year}</td><td>{fmt(row.baseline)}%</td><td>{fmt(row.scenario)}%</td><td>{row.median === undefined ? '—' : `${fmt(row.median)}%`}</td><td>{row.p10 === undefined || row.p90 === undefined ? '—' : `${fmt(row.p10)}–${fmt(row.p90)}%`}</td><td>{row.imf === null ? '—' : `${fmt(row.imf)}%`}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <div className="analysis-grid">
          <section className="strata-panel">
            <div className="panel-heading panel-heading--compact"><div><span className="section-label">Liability lens</span><h2>What is being counted?</h2></div></div>
            <div className="strata-visual" aria-label="Reported, hidden and contingent debt layers">
              <div className="stratum stratum--reported" style={{ flexGrow: Math.max(initialDebt, 1) }}><span>Reported</span><strong>{fmt(initialDebt)}%</strong></div>
              <div className="stratum stratum--hidden" style={{ flexGrow: Math.max(config.hiddenDebt, 0.15) }}><span>Hidden assumption</span><strong>+{fmt(config.hiddenDebt)} pp</strong></div>
              <div className="stratum stratum--contingent" style={{ flexGrow: Math.max(config.contingentDebt, 0.15) }}><span>Contingent assumption</span><strong>+{fmt(config.contingentDebt)} pp</strong></div>
            </div>
            <p className="small-note"><Info size={14} />Hidden debt is unreported existing debt; contingent liabilities become debt only if they materialize. They are not interchangeable.</p>
          </section>

          <section className="reading-panel">
            <span className="section-label">Model reading</span>
            <h2>{differential > 0 ? 'Snowball dynamics are adverse' : 'Growth currently offsets the interest bill'}</h2>
            <p>The nominal interest–growth differential is <strong>{differential >= 0 ? '+' : ''}{fmt(differential, 2)} pp</strong>. The scenario ends <strong>{fmt(Math.abs(result.finalDebt - result.baselineFinal))} pp {result.finalDebt >= result.baselineFinal ? 'above' : 'below'}</strong> the unshocked baseline.</p>
            <p>Hidden and contingent assumptions contribute <strong>{fmt(directHiddenImpact)} pp</strong> to the end-point difference after fiscal feedback. The unshocked baseline ends at {fmt(result.baselineFinal)}% of GDP.</p>
            <div className="reading-links">
              <button onClick={onExportCsv}>Inspect annual data <ArrowUpRight size={14} /></button>
              <span><Database size={14} />Snapshot {new Date(generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
          </section>
        </div>

        <section className="institutional-panel">
          <div className="panel-heading"><div><span className="section-label">Institutional cross-checks</span><h2>Liquidity and long-term fiscal gaps</h2></div><span className="unit-note">Illustrative, not official DSA outputs</span></div>
          <div className="institutional-grid">
            <article><span>GFN proxy · first year</span><strong>{fmt(result.gfnFirstYear, 2)}<small>% GDP</small></strong><p>Primary deficit + interest + amortization under a constant {config.averageMaturity}-year average maturity. No maturity ladder is inferred.</p></article>
            <article><span>S1-style adjustment · {config.targetYear}</span><strong>{result.s1Adjustment >= 0 ? '+' : ''}{fmt(result.s1Adjustment, 2)}<small> pp GDP</small></strong><p>Permanent annual adjustment toward {config.targetDebt}% debt in {config.targetYear}. Required balance: {fmt(result.s1RequiredBalance, 2)}% GDP.</p></article>
            <article><span>S2-style long-term adjustment</span><strong>{result.s2Adjustment >= 0 ? '+' : ''}{fmt(result.s2Adjustment, 2)}<small> pp GDP</small></strong><p>Debt-stabilizing gap plus {config.agingCost.toFixed(1)} pp annual ageing-cost assumption. Negative values indicate leeway, not a deconsolidation recommendation.</p></article>
          </div>
          <p className="small-note"><Info size={14} />These simplified cross-checks draw on IMF/World Bank financing-need concepts and European Commission S1/S2 concepts. They are not calibrated to country-specific EC, IMF or World Bank models. MGI-inspired productivity/reset presets are narrative scenarios, not McKinsey forecasts.</p>
        </section>
      </div>
    </div>
  )
}
