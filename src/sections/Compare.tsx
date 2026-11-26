import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUpRight, Info } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Country } from '../types/debt'
import { defaultHiddenDebt } from '../lib/simulation'
import SectorDetail from '../components/SectorDetail'
import DebtMigration from '../components/DebtMigration'

interface Props {
  countries: Country[]
  selectedCountry: Country
  onCountryChange: (code: string) => void
  onSelectCountry: (code: string) => void
}

type SortKey = 'debt' | 'exposure' | 'private' | 'external'

export default function Compare({ countries, selectedCountry, onCountryChange, onSelectCountry }: Props) {
  const [region, setRegion] = useState('All regions')
  const [income, setIncome] = useState('All income groups')
  const [sort, setSort] = useState<SortKey>('debt')
  const regions = ['All regions', ...new Set(countries.map((country) => country.region))]
  const incomes = ['All income groups', ...new Set(countries.map((country) => country.income))]

  const rows = useMemo(() => countries.map((country) => {
    const debt = country.series.publicDebt['2026']
    const corporate = country.series.gddCorporate['2023'] ?? 0
    const household = country.series.gddHousehold['2023'] ?? 0
    return {
      country,
      debt,
      exposure: debt === null ? null : debt + defaultHiddenDebt(country),
      corporate,
      household,
      private: corporate + household,
      external: country.derived.ppgExternalPct2026Gdp,
    }
  }).filter((row) => (region === 'All regions' || row.country.region === region) && (income === 'All income groups' || row.country.income === income))
    .sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1)), [countries, region, income, sort])

  const chartData = rows.filter((row) =>
    row.country.series.gddPublic['2023'] !== null &&
    row.country.series.gddCorporate['2023'] !== null &&
    row.country.series.gddHousehold['2023'] !== null,
  ).slice(0, 12).map((row) => ({
    code: row.country.code,
    Public: row.country.series.gddPublic['2023'] as number,
    Corporate: row.corporate,
    Household: row.household,
  }))

  return (
    <div className="compare-page">
      <section className="page-intro page-intro--split">
        <div>
          <span className="section-label">Cross-country balance sheets</span>
          <h1>Debt looks different when you change the perimeter.</h1>
        </div>
        <p>Compare 2026 general-government debt with an illustrative hidden-debt layer, then inspect historical public, corporate and household debt in the IMF Global Debt Database. Different perimeters remain separate.</p>
      </section>

      <SectorDetail country={selectedCountry} countries={countries} onCountryChange={onCountryChange} />
      <DebtMigration countries={countries} />

      <section className="compare-chart-panel">
        <div className="panel-heading">
          <div><span className="section-label">IMF GDD · 2023 observations</span><h2>Public and private non-financial debt</h2></div>
          <span className="unit-note">Percent of GDP · top 12 by current sort</span>
        </div>
        <ResponsiveContainer width="100%" height={360}>
          <BarChart data={chartData} margin={{ top: 12, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="#dce4e1" strokeDasharray="2 5" vertical={false} />
            <XAxis dataKey="code" tickLine={false} tick={{ fill: '#5d6b68', fontSize: 12 }} />
            <YAxis tickLine={false} axisLine={false} unit="%" tick={{ fill: '#5d6b68', fontSize: 12 }} />
            <Tooltip cursor={{ fill: '#eef3f1' }} formatter={(value) => `${Number(value).toFixed(1)}%`} />
            <Bar dataKey="Public" stackId="debt" fill="#254a5c" />
            <Bar dataKey="Corporate" stackId="debt" fill="#4b937c" />
            <Bar dataKey="Household" stackId="debt" fill="#c38a43" />
          </BarChart>
        </ResponsiveContainer>
        <div className="chart-legend compare-legend"><span><i className="legend-box legend-box--public" />General government</span><span><i className="legend-box legend-box--corporate" />Non-financial corporate</span><span><i className="legend-box legend-box--household" />Household</span></div>
        <p className="small-note"><Info size={14} />GDD 2023 is historical and not directly comparable to 2026 WEO projections. Economies with incomplete 2023 public, corporate or household series are omitted from this visual; inspect source data before drawing aggregate conclusions.</p>
      </section>

      <section className="country-table-section">
        <div className="table-filters">
          <div className="select-control"><label htmlFor="region-filter">Region</label><select id="region-filter" value={region} onChange={(event) => setRegion(event.target.value)}>{regions.map((item) => <option key={item}>{item}</option>)}</select></div>
          <div className="select-control"><label htmlFor="income-filter">Income group</label><select id="income-filter" value={income} onChange={(event) => setIncome(event.target.value)}>{incomes.map((item) => <option key={item}>{item}</option>)}</select></div>
          <div className="select-control"><label htmlFor="sort-select">Sort by</label><select id="sort-select" value={sort} onChange={(event) => setSort(event.target.value as SortKey)}><option value="debt">Reported public debt</option><option value="exposure">Adjusted exposure</option><option value="private">Private debt</option><option value="external">PPG external debt</option></select></div>
          <span className="row-count">{rows.length} economies <ArrowDown size={14} /></span>
        </div>
        <div className="table-scroll">
          <table className="data-table country-table">
            <thead><tr><th>Economy</th><th>Reported debt<br /><small>2026 · % GDP</small></th><th>Adjusted exposure<br /><small>+ illustrative hidden</small></th><th>Private debt<br /><small>2023 · % GDP</small></th><th>PPG external<br /><small>latest USD / 2026 GDP</small></th><th><span className="sr-only">Open simulation</span></th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.country.code}>
                <td><strong>{row.country.name}</strong><small>{row.country.code} · {row.country.income}</small></td>
                <td>{row.debt === null ? '—' : `${row.debt.toFixed(1)}%`}</td>
                <td>{row.exposure === null ? '—' : <><span className="exposure-value">{row.exposure.toFixed(1)}%</span><small>+{defaultHiddenDebt(row.country).toFixed(1)} pp scenario</small></>}</td>
                <td>{row.private ? `${row.private.toFixed(1)}%` : '—'}</td>
                <td>{row.external === null ? '—' : `${row.external.toFixed(1)}%`}<small>{row.country.derived.ppgExternalYear ? `PPG ${row.country.derived.ppgExternalYear}` : 'Not available'}</small></td>
                <td>{row.debt !== null && <button className="row-action" onClick={() => onSelectCountry(row.country.code)}>Simulate <ArrowUpRight size={14} /></button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {!rows.length && <div className="empty-state">No economies match these filters. Reset a filter to continue.</div>}
      </section>
    </div>
  )
}
