import { useState } from 'react'
import { ArrowDownToLine, Info } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Country, Series } from '../types/debt'
import { sectorCsv } from '../lib/sector'

interface Props {
  country: Country
  countries: Country[]
  onCountryChange: (code: string) => void
}

type PublicKey = 'gddPublic' | 'gddCentral' | 'gddNonfinancialPublic' | 'gddPublicSector'

const publicPerimeters: Array<{ key: PublicKey; label: string }> = [
  { key: 'gddPublic', label: 'General government' },
  { key: 'gddCentral', label: 'Central government' },
  { key: 'gddNonfinancialPublic', label: 'Nonfinancial public sector' },
  { key: 'gddPublicSector', label: 'Public sector' },
]
const creditorFields = [
  ['ppgMultilateral', 'Multilateral', '#31566a'],
  ['ppgBilateral', 'Bilateral', '#4b937c'],
  ['ppgBonds', 'Bonds', '#c38a43'],
  ['ppgCommercialBanks', 'Commercial banks', '#9c6b53'],
  ['ppgOtherPrivate', 'Other private', '#8b6a92'],
] as const

function latest(series: Series) {
  const observations = Object.entries(series).filter(([, value]) => value !== null).sort(([a], [b]) => Number(b) - Number(a))
  return observations.length ? { year: Number(observations[0][0]), value: observations[0][1] as number } : null
}

export default function SectorDetail({ country, countries, onCountryChange }: Props) {
  const [perimeter, setPerimeter] = useState<PublicKey>('gddPublic')
  const [core, setCore] = useState(false)
  const corporate = core ? country.series.gddCorporateLS : country.series.gddCorporate
  const household = core ? country.series.gddHouseholdLS : country.series.gddHousehold
  const years = Array.from({ length: 10 }, (_, index) => 2015 + index)
  const timeline = years.map((year) => ({
    year,
    public: country.series[perimeter][String(year)],
    corporate: corporate[String(year)],
    household: household[String(year)],
  }))
  const latestPpgYear = country.derived.ppgExternalYear
  const total = latestPpgYear ? country.creditor.ppgTotal[String(latestPpgYear)] : null
  const components = latestPpgYear ? creditorFields.map(([field, label, color]) => ({
    field, label, color, value: country.creditor[field][String(latestPpgYear)],
  })) : []
  const complete = components.every((item) => item.value !== null) && total !== null && total > 0
  const sum = components.reduce((acc, item) => acc + (item.value ?? 0), 0)
  const residual = complete ? Math.max(0, (total as number) - sum) : null

  const download = () => {
    const url = URL.createObjectURL(new Blob([sectorCsv(country)], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `debtscope-${country.code.toLowerCase()}-sectoral-data.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="sector-detail">
      <div className="sector-detail__header">
        <div><span className="section-label">Economy under the microscope</span><h2>Nested public perimeters and private instruments</h2></div>
        <div className="sector-actions">
          <select aria-label="Sector atlas economy" value={country.code} onChange={(event) => onCountryChange(event.target.value)}>{countries.map((item) => <option value={item.code} key={item.code}>{item.name}</option>)}</select>
          <button className="button button--quiet" onClick={download}><ArrowDownToLine size={15} />Sector CSV</button>
        </div>
      </div>
      <div className="perimeter-grid">
        {publicPerimeters.map(({ key, label }) => {
          const observation = latest(country.series[key])
          return <button key={key} className={perimeter === key ? 'active' : ''} onClick={() => setPerimeter(key)}><span>{label}</span><strong>{observation ? `${observation.value.toFixed(1)}%` : '—'}</strong><small>{observation ? `IMF GDD · ${observation.year}` : 'Not reported'}</small></button>
        })}
      </div>
      <p className="small-note"><Info size={14} />These public perimeters are nested alternatives, not additive components. Private “all instruments” and “loans + securities” are also alternative definitions.</p>
      <div className="sector-timeline-grid">
        <div className="sector-timeline-chart">
          <div className="panel-heading panel-heading--compact"><div><span className="section-label">Source-observed timeline</span><h3>{publicPerimeters.find((item) => item.key === perimeter)?.label}, corporate and household debt</h3></div><button className="text-toggle" onClick={() => setCore(!core)}>{core ? 'Loans + securities' : 'All instruments'}</button></div>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={timeline} margin={{ top: 16, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="#dce4e1" strokeDasharray="2 5" vertical={false} />
              <XAxis dataKey="year" tickLine={false} tick={{ fontSize: 11, fill: '#5d6b68' }} />
              <YAxis unit="%" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#5d6b68' }} />
              <Tooltip formatter={(value) => value === null ? 'Not reported' : `${Number(value).toFixed(1)}%`} />
              <Line type="monotone" dataKey="public" name="Selected public perimeter" stroke="#254a5c" strokeWidth={2.4} dot={false} connectNulls={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="corporate" name="Non-financial corporate" stroke="#4b937c" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="household" name="Household" stroke="#c38a43" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
          <div className="chart-legend"><span><i className="legend-box legend-box--public" />Public</span><span><i className="legend-box legend-box--corporate" />Corporate</span><span><i className="legend-box legend-box--household" />Household</span></div>
        </div>
        <div className="creditor-panel">
          <span className="section-label">World Bank IDS · {latestPpgYear ?? 'No PPG coverage'}</span>
          <h3>PPG external creditor composition</h3>
          {total && latestPpgYear ? <>
            <div className="creditor-total"><strong>{(total / 1e9).toFixed(1)}</strong><span>US$ billion<br />{latestPpgYear} PPG stock</span></div>
            <div className="creditor-bar" aria-label="Creditor shares">
              {components.map((item) => item.value !== null && <i key={item.field} style={{ width: `${item.value / total * 100}%`, background: item.color }} title={`${item.label}: ${(item.value / total * 100).toFixed(1)}%`} />)}
              {residual !== null && residual > 0 && <i style={{ width: `${residual / total * 100}%`, background: '#cbd5d1' }} title="Reconciliation residual" />}
            </div>
            <div className="creditor-list">{components.map((item) => <div key={item.field}><span><i style={{ background: item.color }} />{item.label}</span><strong>{item.value === null ? '—' : `${(item.value / total * 100).toFixed(1)}%`}</strong><small>{item.value === null ? 'Not reported' : `${(item.value / 1e9).toFixed(1)} bn`}</small></div>)}{residual !== null && residual > 0 && <div><span><i style={{ background: '#cbd5d1' }} />Reconciliation residual</span><strong>{(residual / total * 100).toFixed(1)}%</strong><small>Derived</small></div>}</div>
            {!complete && <p className="control-hint">Composition is incomplete; missing categories remain null and shares are calculated only for reported categories.</p>}
          </> : <div className="empty-state">This economy is not covered by the World Bank PPG debtor-reporting series. No proxy is substituted.</div>}
        </div>
      </div>
    </section>
  )
}
