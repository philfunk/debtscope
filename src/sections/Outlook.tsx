import { useMemo, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, Info, ShieldAlert, TrendingUp } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Country, DebtSnapshot, SimulationConfig, SimulationResult } from '../types/debt'
import { computeAttractiveness, fiscalMetrics, latest, potentialDrivers, projectionAverage, riskFlags } from '../lib/outlook'

interface Props {
  countries: Country[]
  country: Country
  config: SimulationConfig
  result: SimulationResult
  snapshot: DebtSnapshot
  onCountryChange: (code: string) => void
}

const EUROPE = new Set('AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE ISL NOR CHE GBR UKR RUS BLR MDA ALB BIH MNE MKD SRB KOS TUR SMR AND MCO LIE'.split(' '))
const G20 = new Set('ARG AUS BRA CAN CHN FRA DEU IND IDN ITA JPN KOR MEX RUS SAU ZAF TUR GBR USA'.split(' '))

function observationText(observation: { value: number; year: number } | null, suffix = '') {
  return observation ? `${observation.value.toFixed(1)}${suffix} · ${observation.year}` : 'Not reported'
}

export default function Outlook({ countries, country, config, result, snapshot, onCountryChange }: Props) {
  const [scope, setScope] = useState<'all' | 'europe' | 'g20'>('all')
  const [sort, setSort] = useState<'score' | 'growth' | 'debt' | 'tax'>('score')
  const attractiveness = computeAttractiveness(country, countries)
  const fiscal = fiscalMetrics(country)
  const tax = latest(country.series.taxRevenue)
  const directTax = latest(country.series.taxIncomeProfits)
  const goodsTax = latest(country.series.taxGoodsServices)
  const fdi = latest(country.series.fdiInflows)
  const capital = latest(country.series.capitalFormation)
  const rd = latest(country.series.rdExpenditure)
  const growth = projectionAverage(country, 'realGrowth')
  const flags = riskFlags(country, config, result)
  const drivers = potentialDrivers(country)
  const timeline = Array.from({ length: 12 }, (_, index) => 2015 + index).map((year) => ({
    year,
    tax: country.series.taxRevenue[String(year)],
    fdi: country.series.fdiInflows[String(year)],
    capital: country.series.capitalFormation[String(year)],
    rd: country.series.rdExpenditure[String(year)],
  }))

  const rows = useMemo(() => countries.map((item) => {
    const score = computeAttractiveness(item, countries)
    return {
      country: item,
      score: score.score,
      coverage: score.coverage,
      growth: projectionAverage(item, 'realGrowth'),
      debt: item.series.publicDebt['2026'],
      tax: latest(item.series.taxRevenue),
      fdi: latest(item.series.fdiInflows),
      governance: score.metrics.find((metric) => metric.key === 'governance')?.observation ?? null,
      rd: latest(item.series.rdExpenditure),
    }
  }).filter((row) => scope === 'all' || (scope === 'europe' ? EUROPE.has(row.country.code) : G20.has(row.country.code)))
    .sort((a, b) => {
      if (sort === 'score') return (b.score ?? -1) - (a.score ?? -1)
      if (sort === 'growth') return (b.growth ?? -999) - (a.growth ?? -999)
      if (sort === 'debt') return (b.debt ?? -1) - (a.debt ?? -1)
      return (b.tax?.value ?? -1) - (a.tax?.value ?? -1)
    }), [countries, scope, sort])

  const download = () => {
    const lines = rows.map((row) => [
      row.country.code, row.country.name, row.score?.toFixed(2) ?? '', (row.coverage * 100).toFixed(0),
      row.debt ?? '', row.growth?.toFixed(3) ?? '', row.tax?.value ?? '', row.tax?.year ?? '',
      row.fdi?.value ?? '', row.fdi?.year ?? '', row.governance?.value ?? '', row.rd?.value ?? '', row.rd?.year ?? '',
    ].join(','))
    const csv = `country,name,analytical_score,coverage_pct,debt_pct_gdp_2026,real_growth_avg_2027_2031,tax_revenue_pct_gdp,tax_year,fdi_pct_gdp,fdi_year,governance_avg,rd_pct_gdp,rd_year\n${lines.join('\n')}`
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `debtscope-outlook-${scope}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="outlook-page">
      <section className="page-intro page-intro--split">
        <div><span className="section-label">Country outlook · {snapshot.metadata.countryUniverse.total} economies</span><h1>Fiscal capacity, investment conditions and future pathways.</h1></div>
        <p>Raw source values remain visible beside derived indicators. The analytical score compares economies within this snapshot; it is not an official rating, a forecast of returns, or a substitute for country due diligence.</p>
      </section>

      <div className="outlook-toolbar">
        <div className="country-picker"><label htmlFor="outlook-country">Economy</label><select id="outlook-country" value={country.code} onChange={(event) => onCountryChange(event.target.value)}>{countries.map((item) => <option value={item.code} key={item.code}>{item.name}</option>)}</select></div>
        <button className="button button--quiet" onClick={download}><ArrowDownToLine size={15} />Download comparison</button>
      </div>

      <section className="fiscal-capacity-grid">
        <article><span>Tax revenue / GDP</span><strong>{tax ? `${tax.value.toFixed(1)}%` : '—'}</strong><small>{tax ? `World Bank · ${tax.year}` : 'Not reported'}</small></article>
        <article><span>Government revenue / GDP</span><strong>{fiscal.revenue ? `${fiscal.revenue.value.toFixed(1)}%` : '—'}</strong><small>{fiscal.revenue ? 'IMF Fiscal Monitor · 2026' : 'Not reported'}</small></article>
        <article><span>Gross debt / revenue</span><strong>{fiscal.debtRevenue ? `${fiscal.debtRevenue.value.toFixed(0)}%` : '—'}</strong><small>Derived from 2026 source values</small></article>
        <article><span>Net interest / revenue</span><strong>{fiscal.interestRevenue ? `${fiscal.interestRevenue.value.toFixed(1)}%` : '—'}</strong><small>Derived from 2026 source values</small></article>
      </section>

      <div className="outlook-main-grid">
        <section className="attractiveness-panel">
          <div className="panel-heading"><div><span className="section-label">Analytical composite</span><h2>Investment conditions</h2></div><span className="coverage-badge">{(attractiveness.coverage * 100).toFixed(0)}% input coverage</span></div>
          <div className="score-display"><div><strong>{attractiveness.score === null ? '—' : attractiveness.score.toFixed(0)}</strong><span>/ 100</span></div><p>Percentile-based composite within the 90-economy snapshot. Higher values indicate more favorable measured conditions, not lower investment risk in all dimensions.</p></div>
          <div className="pillar-list">{attractiveness.pillars.map((pillar) => <div key={pillar.name}><span>{pillar.name}<small>Weight {(pillar.weight * 100).toFixed(0)}%</small></span><div><i style={{ width: `${pillar.score ?? 0}%` }} /></div><strong>{pillar.score === null ? '—' : pillar.score.toFixed(0)}</strong></div>)}</div>
          <details className="score-method"><summary>Inspect weights and normalized inputs</summary><div className="table-scroll"><table className="data-table"><thead><tr><th>Indicator</th><th>Observed value</th><th>Weight</th><th>Percentile</th></tr></thead><tbody>{attractiveness.metrics.map((metric) => <tr key={metric.key}><td>{metric.label}<small>{metric.pillar} · {metric.direction === 'higher' ? 'higher is favorable' : 'lower is favorable'}</small></td><td>{observationText(metric.observation, metric.key === 'governance' ? '' : '%')}</td><td>{(metric.weight * 100).toFixed(1)}%</td><td>{metric.normalized === null ? '—' : metric.normalized.toFixed(0)}</td></tr>)}</tbody></table></div></details>
        </section>

        <section className="tax-mix-panel">
          <span className="section-label">Fiscal composition</span><h2>Tax structure and investment inputs</h2>
          <div className="tax-bars">
            <div><span>Income, profits & capital gains<small>{directTax ? `${directTax.year} · % of total taxes` : 'Not reported'}</small></span><strong>{directTax ? `${directTax.value.toFixed(1)}%` : '—'}</strong><div><i style={{ width: `${directTax?.value ?? 0}%` }} /></div></div>
            <div><span>Goods & services<small>{goodsTax ? `${goodsTax.year} · % of revenue` : 'Not reported'}</small></span><strong>{goodsTax ? `${goodsTax.value.toFixed(1)}%` : '—'}</strong><div><i style={{ width: `${goodsTax?.value ?? 0}%` }} /></div></div>
          </div>
          <p className="small-note"><Info size={14} />Tax-mix denominators differ: income/profits/capital-gains taxes are measured against total taxes; goods-and-services taxes against revenue. They are not additive shares.</p>
          <div className="input-stat-list"><div><span>FDI net inflows</span><strong>{fdi ? `${fdi.value.toFixed(1)}% GDP` : '—'}</strong><small>{fdi?.year ?? 'Not reported'}</small></div><div><span>Gross capital formation</span><strong>{capital ? `${capital.value.toFixed(1)}% GDP` : '—'}</strong><small>{capital?.year ?? 'Not reported'}</small></div><div><span>R&D expenditure</span><strong>{rd ? `${rd.value.toFixed(1)}% GDP` : '—'}</strong><small>{rd?.year ?? 'Not reported'}</small></div><div><span>IMF real-growth projection</span><strong>{growth === null ? '—' : `${growth.toFixed(1)}%`}</strong><small>2027–2031 average</small></div></div>
        </section>
      </div>

      <section className="outlook-timeline-panel">
        <div className="panel-heading"><div><span className="section-label">Source-observed inputs · 2015–2026</span><h2>Tax, investment and innovation timeline</h2></div><span className="unit-note">Percent of GDP · nulls not connected</span></div>
        <ResponsiveContainer width="100%" height={330}>
          <LineChart data={timeline} margin={{ top: 16, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="#dce4e1" strokeDasharray="2 5" vertical={false} />
            <XAxis dataKey="year" tickLine={false} tick={{ fontSize: 11, fill: '#5d6b68' }} />
            <YAxis unit="%" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#5d6b68' }} />
            <Tooltip formatter={(value) => value === null ? 'Not reported' : `${Number(value).toFixed(2)}%`} />
            <Line type="monotone" dataKey="tax" name="Tax revenue" stroke="#254a5c" strokeWidth={2.2} dot={false} connectNulls={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="fdi" name="FDI inflows" stroke="#4b937c" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="capital" name="Capital formation" stroke="#c38a43" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="rd" name="R&D expenditure" stroke="#8b6a92" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </section>

      <div className="potential-risk-grid">
        <section className="potential-panel"><TrendingUp size={22} /><span className="section-label">Future potential · observable drivers</span><h2>Conditions that can support capacity</h2>{drivers.length ? <div className="driver-list">{drivers.map((driver) => <div key={driver.label}><span>{driver.label}</span><strong>{driver.value}</strong><small>{driver.year ?? 'Source observed'}</small></div>)}</div> : <p>No drivers exceed the selected descriptive rules. This is not a prediction of weak future performance.</p>}<p className="small-note">Rules: growth ≥4%, capital formation ≥25%, R&D ≥2%, governance ≥1, FDI ≥3%. These are descriptive thresholds, not a growth model.</p></section>
        <section className="risk-panel"><ShieldAlert size={22} /><span className="section-label">Rule-based risk register</span><h2>{flags.length} signals requiring inspection</h2>{flags.length ? <div className="risk-list">{flags.map((flag) => <div key={flag.label} className={`risk-flag risk-flag--${flag.severity}`}><span>{flag.label}</span><strong>{flag.value}</strong><small>{flag.basis}</small></div>)}</div> : <p>No risks are triggered under the displayed rule set. Absence of a flag is not evidence of safety.</p>}</section>
      </div>

      <section className="outlook-ranking">
        <div className="panel-heading"><div><span className="section-label">Cross-country comparison</span><h2>Investment conditions, fiscal capacity and potential</h2></div><button className="button button--quiet" onClick={download}><ArrowDownToLine size={15} />CSV</button></div>
        <div className="table-filters"><div className="filter-row">{(['all', 'europe', 'g20'] as const).map((item) => <button key={item} className={scope === item ? 'active' : ''} onClick={() => setScope(item)}>{item === 'all' ? `${snapshot.metadata.countryUniverse.total} economies` : item === 'europe' ? 'Europe' : 'G20'}</button>)}</div><div className="select-control"><label htmlFor="outlook-sort">Sort by</label><select id="outlook-sort" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="score">Analytical score</option><option value="growth">Projected growth</option><option value="debt">Gross debt</option><option value="tax">Tax revenue</option></select></div></div>
        <div className="table-scroll"><table className="data-table outlook-table"><thead><tr><th>Economy</th><th>Score<br /><small>0–100 · coverage</small></th><th>Tax revenue<br /><small>% GDP · year</small></th><th>Gross debt<br /><small>2026 · % GDP</small></th><th>Growth<br /><small>2027–2031 avg</small></th><th>FDI<br /><small>% GDP · year</small></th><th>R&D<br /><small>% GDP · year</small></th><th></th></tr></thead><tbody>{rows.map((row) => <tr key={row.country.code}><td><strong>{row.country.name}</strong><small>{row.country.code} · {row.country.region}</small></td><td><strong className="score-cell">{row.score === null ? '—' : row.score.toFixed(0)}</strong><small>{(row.coverage * 100).toFixed(0)}% coverage</small></td><td>{observationText(row.tax, '%')}</td><td>{row.debt === null ? '—' : `${row.debt.toFixed(1)}%`}</td><td>{row.growth === null ? '—' : `${row.growth.toFixed(1)}%`}</td><td>{observationText(row.fdi, '%')}</td><td>{observationText(row.rd, '%')}</td><td><button className="row-action" onClick={() => onCountryChange(row.country.code)}>Inspect <ArrowUpRight size={14} /></button></td></tr>)}</tbody></table></div>
      </section>
    </div>
  )
}
