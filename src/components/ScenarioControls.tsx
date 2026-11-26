import { useId } from 'react'
import { RotateCcw, ShieldAlert, Sparkles, TrendingUp } from 'lucide-react'
import type { Country, SimulationConfig, Volatility } from '../types/debt'
import { defaultConfig } from '../lib/simulation'

interface Props {
  country: Country
  config: SimulationConfig
  onChange: (config: SimulationConfig) => void
}

interface NumberControlProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  hint?: string
  onChange: (value: number) => void
}

function NumberControl({ label, value, min, max, step = 0.1, unit = '%', hint, onChange }: NumberControlProps) {
  const id = useId()
  return (
    <div className="number-control">
      <div className="number-control__label">
        <label htmlFor={id}>{label}</label>
        <span className="number-control__value">{value.toFixed(step >= 1 ? 0 : step >= 0.1 ? 1 : 2)}{unit}</span>
      </div>
      <div className="number-control__inputs">
        <input
          aria-label={`${label} slider`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <input
          id={id}
          className="number-input"
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)))
          }}
        />
      </div>
      {hint && <p className="control-hint">{hint}</p>}
    </div>
  )
}

export default function ScenarioControls({ country, config, onChange }: Props) {
  const set = <K extends keyof SimulationConfig>(key: K, value: SimulationConfig[K]) => onChange({ ...config, [key]: value })
  const reset = () => onChange(defaultConfig(country))
  const revelationStress = () => onChange({
    ...config,
    growthShock: -2,
    rateShock: 2,
    primaryAdjustment: 0,
    hiddenDebt: Math.max(5, config.hiddenDebt),
    revelationMode: 'stress',
    contingentDebt: 5,
    contingentProbability: 50,
    fxDepreciation: 15,
    volatility: 'high',
  })
  const reform = () => onChange({
    ...config,
    growthShock: 0,
    rateShock: 0,
    primaryAdjustment: 1,
    hiddenDebt: 0,
    contingentDebt: 0,
    fxDepreciation: 0,
    fiscalResponse: 0.03,
    volatility: 'low',
  })
  const productivity = () => onChange({
    ...config,
    realGrowth: Math.min(12, config.realGrowth + 1.5),
    inflation: 2,
    growthShock: 0,
    rateShock: 0.5,
    primaryAdjustment: 0.5,
    hiddenDebt: 0,
    contingentDebt: 0,
    fxDepreciation: 0,
    volatility: 'medium',
  })

  return (
    <aside className="scenario-controls" aria-label="Scenario assumptions">
      <div className="controls-heading">
        <div>
          <span className="section-label">Assumption deck</span>
          <h2>Build a scenario</h2>
        </div>
        <button className="icon-button" onClick={reset} title="Reset to IMF-anchored defaults" aria-label="Reset scenario">
          <RotateCcw size={17} />
        </button>
      </div>

      <div className="preset-row" aria-label="Scenario presets">
        <button onClick={reset}><Sparkles size={14} />Anchor</button>
        <button onClick={revelationStress}><ShieldAlert size={14} />Stress</button>
        <button onClick={reform}>Reform</button>
        <button onClick={productivity} title="MGI-inspired productivity scenario; illustrative, not calibrated"><TrendingUp size={14} />Productivity</button>
      </div>

      <details className="control-group" open>
        <summary><span>01</span>Macro-fiscal baseline</summary>
        <div className="control-group__body">
          <NumberControl label="Real GDP growth" value={config.realGrowth} min={-5} max={12} onChange={(value) => set('realGrowth', value)} hint="IMF 2027–2031 average is the initial anchor." />
          <NumberControl label="GDP inflation proxy" value={config.inflation} min={-2} max={40} onChange={(value) => set('inflation', value)} hint="CPI is used as a transparent proxy, not a GDP deflator estimate." />
          <NumberControl label="Primary balance / GDP" value={config.primaryBalance} min={-15} max={15} onChange={(value) => set('primaryBalance', value)} hint="Surplus is positive; deficit is negative." />
          <NumberControl label="Effective net interest rate" value={config.interestRate} min={-2} max={25} onChange={(value) => set('interestRate', value)} hint="Implied from primary–overall balance and 2026 gross debt." />
        </div>
      </details>

      <details className="control-group" open>
        <summary><span>02</span>Hidden & contingent debt</summary>
        <div className="control-group__body">
          <NumberControl label="Unreported debt" value={config.hiddenDebt} min={0} max={30} unit=" pp" onChange={(value) => set('hiddenDebt', value)} hint="Illustrative percentage points of GDP, not a country estimate." />
          <NumberControl label="Revelation / fallback year" value={config.revealYear} min={1} max={Math.min(10, config.horizon)} step={1} unit="" onChange={(value) => set('revealYear', value)} />
          <div className="select-control">
            <label htmlFor="revelation-mode">Revelation mechanism</label>
            <select id="revelation-mode" value={config.revelationMode} onChange={(event) => set('revelationMode', event.target.value as SimulationConfig['revelationMode'])}>
              <option value="scheduled">Scheduled year only</option>
              <option value="stress">Stress-linked experiment · first trigger or fallback</option>
            </select>
          </div>
          <NumberControl label="Contingent liabilities" value={config.contingentDebt} min={0} max={40} unit=" pp" onChange={(value) => set('contingentDebt', value)} hint="SOEs, guarantees, PPPs, banks or arrears; user-defined." />
          <NumberControl label="Expected materialization probability" value={config.contingentProbability} min={0} max={100} step={1} onChange={(value) => set('contingentProbability', value)} hint="Used only for expected exposure; the scenario path applies the full liability." />
          <NumberControl label="Materialization year" value={config.shockYear} min={1} max={Math.min(10, config.horizon)} step={1} unit="" onChange={(value) => set('shockYear', value)} />
        </div>
      </details>

      <details className="control-group">
        <summary><span>03</span>Stress transmission</summary>
        <div className="control-group__body">
          <NumberControl label="Growth shock, first 2 years" value={config.growthShock} min={-10} max={5} unit=" pp" onChange={(value) => set('growthShock', value)} />
          <NumberControl label="Interest-rate shock" value={config.rateShock} min={-3} max={12} unit=" pp" onChange={(value) => set('rateShock', value)} />
          <NumberControl label="Primary-balance adjustment" value={config.primaryAdjustment} min={-8} max={8} unit=" pp" onChange={(value) => set('primaryAdjustment', value)} />
          <NumberControl label="Foreign-currency debt share" value={config.fxShare} min={0} max={100} step={1} onChange={(value) => set('fxShare', value)} hint="Scenario share of debt; it is not inferred from PPG external debt." />
          <NumberControl label="One-time FX depreciation" value={config.fxDepreciation} min={-20} max={100} step={1} onChange={(value) => set('fxDepreciation', value)} />
          <NumberControl label="Fiscal response to debt" value={config.fiscalResponse} min={0} max={0.1} step={0.01} unit="" onChange={(value) => set('fiscalResponse', value)} hint="Bohn-style feedback; zero disables the response." />
          <NumberControl label="Fiscal-fatigue primary-balance cap" value={config.fiscalCap} min={0} max={15} unit=" pp" onChange={(value) => set('fiscalCap', value)} hint="Experimental ceiling on the scenario primary balance; 15 pp is effectively unconstrained here." />
        </div>
      </details>

      <details className="control-group" open>
        <summary><span>04</span>Horizon & uncertainty</summary>
        <div className="control-group__body">
          <div className="select-control">
            <label htmlFor="horizon-select">Projection horizon</label>
            <select id="horizon-select" value={config.horizon} onChange={(event) => set('horizon', Number(event.target.value))}>
              <option value={5}>5 years · 2031</option>
              <option value={10}>10 years · 2036</option>
              <option value={15}>15 years · 2041</option>
              <option value={20}>20 years · 2046</option>
            </select>
          </div>
          <div className="select-control">
            <label htmlFor="volatility-select">Stochastic volatility</label>
            <select id="volatility-select" value={config.volatility} onChange={(event) => set('volatility', event.target.value as Volatility)}>
              <option value="off">Off · deterministic only</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <NumberControl label="Debt alert threshold" value={config.threshold} min={20} max={300} step={5} onChange={(value) => set('threshold', value)} />
          <NumberControl label="Random seed" value={config.seed} min={1} max={99999} step={1} unit="" onChange={(value) => set('seed', value)} hint="500 paths; identical inputs reproduce identical bands." />
        </div>
      </details>

      <details className="control-group">
        <summary><span>05</span>Institutional cross-checks</summary>
        <div className="control-group__body">
          <NumberControl label="Average debt maturity" value={config.averageMaturity} min={1} max={30} step={1} unit=" yrs" onChange={(value) => set('averageMaturity', value)} hint="Used only for the illustrative amortization and gross-financing-need proxy." />
          <NumberControl label="S1 target debt ratio" value={config.targetDebt} min={0} max={200} step={5} onChange={(value) => set('targetDebt', value)} hint="60% is the EU reference value; the target is user-adjustable." />
          <NumberControl label="S1 target year" value={config.targetYear} min={2031} max={2070} step={1} unit="" onChange={(value) => set('targetYear', value)} />
          <NumberControl label="Annual ageing-cost assumption" value={config.agingCost} min={-2} max={10} unit=" pp" onChange={(value) => set('agingCost', value)} hint="Added to the S2-style long-term adjustment; zero disables it." />
        </div>
      </details>
    </aside>
  )
}
