import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { PathPoint, SimulationConfig } from '../types/debt'

interface DebtChartProps {
  path: PathPoint[]
  history: Array<{ year: number; debt: number }>
  config: SimulationConfig
  actualRevealYear: number | null
  chartId?: string
  compact?: boolean
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: number }) {
  if (!active || !payload?.length) return null
  const unique = payload.filter((item, index, array) => !item.name.startsWith('band') && array.findIndex((candidate) => candidate.name === item.name) === index)
  return <div className="chart-tooltip"><div className="chart-tooltip__year">{label}</div>{unique.map((item) => <div className="chart-tooltip__row" key={item.name}><span className="chart-tooltip__dot" style={{ background: item.color }} /><span>{item.name}</span><strong>{item.value.toFixed(1)}%</strong></div>)}</div>
}

export default function DebtChart({ path, history, config, actualRevealYear, chartId, compact = false }: DebtChartProps) {
  const data = [
    ...history.map((point) => ({ year: point.year, history: point.debt })),
    ...path.map((point) => ({
      ...point,
      band90: point.p10 !== undefined && point.p90 !== undefined ? [point.p10, point.p90] : undefined,
      band50: point.p25 !== undefined && point.p75 !== undefined ? [point.p25, point.p75] : undefined,
    })),
  ]
  const hasFan = config.volatility !== 'off'
  const endYear = 2026 + config.horizon
  return (
    <div className="debt-chart" id={chartId} aria-label="Historical and projected public debt as a percentage of GDP">
      <div className="chart-legend" aria-hidden="true">
        <span><i className="legend-line legend-line--history" />IMF history / estimates</span>
        <span><i className="legend-line legend-line--baseline" />Baseline</span>
        <span><i className="legend-line legend-line--scenario" />Scenario</span>
        {hasFan && <span><i className="legend-line legend-line--median" />Monte Carlo median</span>}
        <span><i className="legend-line legend-line--imf" />IMF projection</span>
        {hasFan && <span><i className="legend-band" />10–90% range</span>}
      </div>
      <ResponsiveContainer width="100%" height={compact ? 330 : 390}>
        <ComposedChart data={data} margin={{ top: 16, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid stroke="#dce4e1" strokeDasharray="2 5" vertical={false} />
          <XAxis type="number" domain={[2015, endYear]} dataKey="year" tick={{ fill: '#5d6b68', fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#b9c7c2' }} />
          <YAxis tick={{ fill: '#5d6b68', fontSize: 12 }} tickLine={false} axisLine={false} unit="%" />
          <Tooltip content={<ChartTooltip />} />
          {hasFan && <Area type="monotone" dataKey="band90" stroke="none" fill="#6cae98" fillOpacity={0.18} isAnimationActive={false} />}
          {hasFan && <Area type="monotone" dataKey="band50" stroke="none" fill="#438d74" fillOpacity={0.2} isAnimationActive={false} />}
          <ReferenceLine y={config.threshold} stroke="#bb7135" strokeDasharray="5 5" label={{ value: 'Threshold', fill: '#8b552c', fontSize: 11, position: 'insideTopRight' }} />
          <ReferenceLine x={2026} stroke="#84938e" strokeDasharray="3 4" label={{ value: 'Scenario origin', fill: '#5d6b68', fontSize: 10, position: 'insideTopLeft' }} />
          {actualRevealYear && config.hiddenDebt > 0 && <ReferenceLine x={actualRevealYear} stroke="#bd7a36" strokeDasharray="2 4" label={{ value: 'Revelation', fill: '#8b552c', fontSize: 10, position: 'insideTopLeft' }} />}
          {config.contingentDebt > 0 && <ReferenceLine x={2026 + config.shockYear} stroke="#8b6a92" strokeDasharray="2 4" label={{ value: 'Contingent shock', fill: '#725578', fontSize: 10, position: 'insideTopRight' }} />}
          <Line type="monotone" dataKey="history" name="IMF history" stroke="#91a09b" strokeWidth={2.2} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="baseline" name="Baseline" stroke="#60706c" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="scenario" name="Scenario" stroke="#087457" strokeWidth={3} dot={false} isAnimationActive={false} />
          {hasFan && <Line type="monotone" dataKey="median" name="Median" stroke="#bd7a36" strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />}
          <Line type="monotone" dataKey="imf" name="IMF projection" stroke="#243e55" strokeWidth={1.8} strokeDasharray="2 4" dot={false} connectNulls={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="timeline-events" aria-label="Scenario event timeline">
        <span><i className="event-dot event-dot--origin" /><strong>2026</strong>IMF-anchored origin</span>
        {actualRevealYear && config.hiddenDebt > 0 && <span><i className="event-dot event-dot--reveal" /><strong>{actualRevealYear}</strong>{config.revelationMode === 'stress' ? 'Triggered / fallback revelation' : 'Scheduled revelation'}</span>}
        {config.contingentDebt > 0 && <span><i className="event-dot event-dot--shock" /><strong>{2026 + config.shockYear}</strong>Contingent materialization</span>}
        <span><i className="event-dot event-dot--end" /><strong>{endYear}</strong>Scenario horizon</span>
      </div>
      <p className="chart-caption">Debt / GDP, percent. Pre-2026 values are IMF historical or estimated observations; 2026–2031 includes IMF projections. Fan bands are model-generated scenario dispersion, not calibrated confidence intervals or default probabilities.</p>
    </div>
  )
}
