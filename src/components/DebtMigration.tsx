import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts'
import type { Country } from '../types/debt'

interface MigrationPoint {
  code: string
  name: string
  publicChange: number
  privateChange: number
  quadrant: 'Broad leveraging' | 'Public substitution' | 'Private substitution' | 'Broad deleveraging'
}

const colors = {
  'Broad leveraging': '#9c6b53',
  'Public substitution': '#31566a',
  'Private substitution': '#c38a43',
  'Broad deleveraging': '#4b937c',
}

function correlation(points: MigrationPoint[]) {
  if (points.length < 3) return null
  const meanX = points.reduce((sum, point) => sum + point.publicChange, 0) / points.length
  const meanY = points.reduce((sum, point) => sum + point.privateChange, 0) / points.length
  const covariance = points.reduce((sum, point) => sum + (point.publicChange - meanX) * (point.privateChange - meanY), 0)
  const varianceX = Math.sqrt(points.reduce((sum, point) => sum + (point.publicChange - meanX) ** 2, 0))
  const varianceY = Math.sqrt(points.reduce((sum, point) => sum + (point.privateChange - meanY) ** 2, 0))
  return varianceX && varianceY ? covariance / (varianceX * varianceY) : null
}

export default function DebtMigration({ countries }: { countries: Country[] }) {
  const points: MigrationPoint[] = countries.flatMap((country) => {
    const publicStart = country.series.gddPublic['2015']
    const publicEnd = country.series.gddPublic['2023']
    const corporateStart = country.series.gddCorporate['2015']
    const corporateEnd = country.series.gddCorporate['2023']
    const householdStart = country.series.gddHousehold['2015']
    const householdEnd = country.series.gddHousehold['2023']
    if ([publicStart, publicEnd, corporateStart, corporateEnd, householdStart, householdEnd].some((value) => value === null)) return []
    const publicChange = (publicEnd as number) - (publicStart as number)
    const privateChange = ((corporateEnd as number) + (householdEnd as number)) - ((corporateStart as number) + (householdStart as number))
    const quadrant = publicChange >= 0
      ? privateChange >= 0 ? 'Broad leveraging' : 'Public substitution'
      : privateChange >= 0 ? 'Private substitution' : 'Broad deleveraging'
    return [{ code: country.code, name: country.name, publicChange, privateChange, quadrant }]
  })
  const r = correlation(points)
  const groups = Object.keys(colors) as Array<keyof typeof colors>
  return (
    <section className="migration-panel">
      <div className="panel-heading">
        <div><span className="section-label">Research lens · debt migration, 2015–2023</span><h2>Did balance sheets leverage together—or substitute across sectors?</h2></div>
        <div className="correlation-readout"><span>Descriptive Pearson r</span><strong>{r === null ? '—' : r.toFixed(2)}</strong><small>n = {points.length} complete cases</small></div>
      </div>
      <div className="migration-grid">
        <ResponsiveContainer width="100%" height={360}>
          <ScatterChart margin={{ top: 16, right: 16, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="#dce4e1" strokeDasharray="2 5" />
            <XAxis type="number" dataKey="publicChange" name="Public debt change" unit=" pp" tick={{ fontSize: 11, fill: '#5d6b68' }} label={{ value: 'General-government debt change, pp of GDP', position: 'insideBottom', offset: -4, fontSize: 11, fill: '#5d6b68' }} />
            <YAxis type="number" dataKey="privateChange" name="Private debt change" unit=" pp" tick={{ fontSize: 11, fill: '#5d6b68' }} label={{ value: 'Corporate + household change, pp', angle: -90, position: 'insideLeft', fontSize: 11, fill: '#5d6b68' }} />
            <ZAxis type="number" dataKey="code" name="Economy" />
            <ReferenceLine x={0} stroke="#87958f" />
            <ReferenceLine y={0} stroke="#87958f" />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const point = payload[0].payload as MigrationPoint
              return <div className="chart-tooltip"><strong>{point.name}</strong><p>Public: {point.publicChange >= 0 ? '+' : ''}{point.publicChange.toFixed(1)} pp</p><p>Private: {point.privateChange >= 0 ? '+' : ''}{point.privateChange.toFixed(1)} pp</p><small>{point.quadrant}</small></div>
            }} />
            {groups.map((group) => <Scatter key={group} name={group} data={points.filter((point) => point.quadrant === group)} fill={colors[group]} isAnimationActive={false} />)}
          </ScatterChart>
        </ResponsiveContainer>
        <div className="quadrant-list">
          {groups.map((group) => {
            const members = points.filter((point) => point.quadrant === group)
            return <div key={group}><span><i style={{ background: colors[group] }} />{group}</span><strong>{members.length}</strong><small>{members.map((point) => point.code).join(' · ') || 'No complete cases'}</small></div>
          })}
          <p>“Substitution” is a descriptive quadrant label, not evidence of debt transfers or causality. Changes use only economies with complete public, corporate and household observations at both endpoints.</p>
        </div>
      </div>
    </section>
  )
}
