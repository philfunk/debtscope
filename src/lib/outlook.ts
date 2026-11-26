import type { Country, Series, SimulationConfig, SimulationResult } from '../types/debt'

export interface Observation { value: number; year: number }
export interface MetricDetail {
  key: string
  label: string
  observation: Observation | null
  weight: number
  normalized: number | null
  direction: 'higher' | 'lower'
  pillar: 'Macro stability' | 'Fiscal resilience' | 'Institutions' | 'Investment & innovation'
}
export interface Attractiveness {
  score: number | null
  coverage: number
  metrics: MetricDetail[]
  pillars: Array<{ name: MetricDetail['pillar']; weight: number; score: number | null }>
}

export function latest(series: Series): Observation | null {
  const observations = Object.entries(series).filter(([, value]) => value !== null).sort(([a], [b]) => Number(b) - Number(a))
  return observations.length ? { year: Number(observations[0][0]), value: observations[0][1] as number } : null
}

export function projectionAverage(country: Country, field: 'realGrowth' | 'inflation' | 'primaryBalance') {
  const values = ['2027', '2028', '2029', '2030', '2031'].map((year) => country.series[field][year]).filter((value): value is number => value !== null)
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

function percentile(values: number[], value: number, direction: 'higher' | 'lower') {
  const sorted = [...values].sort((a, b) => a - b)
  const below = sorted.filter((candidate) => candidate < value).length
  const equal = sorted.filter((candidate) => candidate === value).length
  const rank = (below + (equal - 1) / 2) / Math.max(sorted.length - 1, 1)
  return (direction === 'higher' ? rank : 1 - rank) * 100
}

function governanceAverage(country: Country) {
  const fields = ['govEffectiveness', 'ruleOfLaw', 'regulatoryQuality', 'controlCorruption'] as const
  const observations = fields.map((field) => latest(country.series[field])).filter((value): value is Observation => value !== null)
  return observations.length ? { value: observations.reduce((sum, observation) => sum + observation.value, 0) / observations.length, year: Math.min(...observations.map((observation) => observation.year)) } : null
}

export function fiscalMetrics(country: Country) {
  const revenue = country.series.revenue['2026']
  const debt = country.series.publicDebt['2026']
  const interest = country.derived.netInterest2026
  return {
    revenue: revenue === null ? null : { value: revenue, year: 2026 },
    debtRevenue: revenue && debt !== null ? { value: debt / revenue * 100, year: 2026 } : null,
    interestRevenue: revenue && interest !== null ? { value: interest / revenue * 100, year: 2026 } : null,
  }
}

export function computeAttractiveness(country: Country, countries: Country[]): Attractiveness {
  const growth = projectionAverage(country, 'realGrowth')
  const inflation = projectionAverage(country, 'inflation')
  const debt = country.series.publicDebt['2026']
  const primary = projectionAverage(country, 'primaryBalance')
  const fiscal = fiscalMetrics(country)
  const definitions: Array<Omit<MetricDetail, 'normalized'> & { read: (country: Country) => Observation | null }> = [
    { key: 'growth', label: 'IMF real growth, 2027–2031 average', observation: growth === null ? null : { value: growth, year: 2031 }, weight: 0.125, direction: 'higher', pillar: 'Macro stability', read: (item) => { const value = projectionAverage(item, 'realGrowth'); return value === null ? null : { value, year: 2031 } } },
    { key: 'inflation', label: 'Inflation deviation from 2%, 2027–2031 average', observation: inflation === null ? null : { value: Math.abs(inflation - 2), year: 2031 }, weight: 0.125, direction: 'lower', pillar: 'Macro stability', read: (item) => { const value = projectionAverage(item, 'inflation'); return value === null ? null : { value: Math.abs(value - 2), year: 2031 } } },
    { key: 'debt', label: 'General-government gross debt, 2026', observation: debt === null ? null : { value: debt, year: 2026 }, weight: 0.1, direction: 'lower', pillar: 'Fiscal resilience', read: (item) => { const value = item.series.publicDebt['2026']; return value === null ? null : { value, year: 2026 } } },
    { key: 'interestRevenue', label: 'Net interest / government revenue, 2026', observation: fiscal.interestRevenue, weight: 0.075, direction: 'lower', pillar: 'Fiscal resilience', read: (item) => fiscalMetrics(item).interestRevenue },
    { key: 'primary', label: 'Primary balance, 2027–2031 average', observation: primary === null ? null : { value: primary, year: 2031 }, weight: 0.075, direction: 'higher', pillar: 'Fiscal resilience', read: (item) => { const value = projectionAverage(item, 'primaryBalance'); return value === null ? null : { value, year: 2031 } } },
    { key: 'governance', label: 'Average of four WGI estimates', observation: governanceAverage(country), weight: 0.3, direction: 'higher', pillar: 'Institutions', read: governanceAverage },
    { key: 'fdi', label: 'FDI net inflows / GDP', observation: latest(country.series.fdiInflows), weight: 0.075, direction: 'higher', pillar: 'Investment & innovation', read: (item) => latest(item.series.fdiInflows) },
    { key: 'capital', label: 'Gross capital formation / GDP', observation: latest(country.series.capitalFormation), weight: 0.075, direction: 'higher', pillar: 'Investment & innovation', read: (item) => latest(item.series.capitalFormation) },
    { key: 'rd', label: 'R&D expenditure / GDP', observation: latest(country.series.rdExpenditure), weight: 0.05, direction: 'higher', pillar: 'Investment & innovation', read: (item) => latest(item.series.rdExpenditure) },
  ]
  const observations = Object.fromEntries(definitions.map((definition) => [definition.key, countries.map(definition.read).filter((value): value is Observation => value !== null).map((observation) => observation.value)]))
  const metrics: MetricDetail[] = definitions.map((definition) => ({
    key: definition.key,
    label: definition.label,
    observation: definition.observation,
    weight: definition.weight,
    direction: definition.direction,
    pillar: definition.pillar,
    normalized: definition.observation ? percentile(observations[definition.key], definition.observation.value, definition.direction) : null,
  }))
  const pillarDefinitions: Array<{ name: MetricDetail['pillar']; weight: number }> = [
    { name: 'Macro stability', weight: 0.25 }, { name: 'Fiscal resilience', weight: 0.25 },
    { name: 'Institutions', weight: 0.3 }, { name: 'Investment & innovation', weight: 0.2 },
  ]
  const pillars = pillarDefinitions.map((pillar) => {
    const inputs = metrics.filter((metric) => metric.pillar === pillar.name && metric.normalized !== null)
    const weight = inputs.reduce((sum, metric) => sum + metric.weight, 0)
    return { ...pillar, score: weight ? inputs.reduce((sum, metric) => sum + (metric.normalized as number) * metric.weight, 0) / weight : null }
  })
  const availableWeight = metrics.filter((metric) => metric.normalized !== null).reduce((sum, metric) => sum + metric.weight, 0)
  const score = availableWeight >= 0.7
    ? metrics.filter((metric) => metric.normalized !== null).reduce((sum, metric) => sum + (metric.normalized as number) * metric.weight, 0) / availableWeight
    : null
  return { score, coverage: availableWeight, metrics, pillars }
}

export interface RiskFlag { label: string; value: string; severity: 'watch' | 'high'; basis: string }

export function riskFlags(country: Country, config: SimulationConfig, result: SimulationResult): RiskFlag[] {
  const flags: RiskFlag[] = []
  const debt = country.series.publicDebt['2026']
  const fiscal = fiscalMetrics(country)
  const inflation = projectionAverage(country, 'inflation')
  const current = latest(country.series.currentAccount)
  const unemployment = latest(country.series.unemployment)
  const fdi = latest(country.series.fdiInflows)
  if (debt !== null && debt > 100) flags.push({ label: 'High gross debt', value: `${debt.toFixed(1)}% GDP`, severity: debt > 150 ? 'high' : 'watch', basis: 'Rule: >100%; high >150%' })
  if (fiscal.interestRevenue && fiscal.interestRevenue.value > 10) flags.push({ label: 'Interest absorbs revenue', value: `${fiscal.interestRevenue.value.toFixed(1)}% revenue`, severity: fiscal.interestRevenue.value > 20 ? 'high' : 'watch', basis: 'Rule: >10%; high >20%' })
  if (inflation !== null && inflation > 5) flags.push({ label: 'Inflation pressure', value: `${inflation.toFixed(1)}% average`, severity: inflation > 10 ? 'high' : 'watch', basis: 'Rule: >5%; high >10%' })
  if (current && current.value < -5) flags.push({ label: 'External deficit', value: `${current.value.toFixed(1)}% GDP`, severity: current.value < -10 ? 'high' : 'watch', basis: `Rule: current account <−5%; high <−10% · ${current.year}` })
  if (unemployment && unemployment.value > 10) flags.push({ label: 'Labor-market stress', value: `${unemployment.value.toFixed(1)}%`, severity: 'watch', basis: `Rule: unemployment >10% · ${unemployment.year}` })
  if (fdi && fdi.value < 0) flags.push({ label: 'Net FDI outflow', value: `${fdi.value.toFixed(1)}% GDP`, severity: 'watch', basis: `Rule: negative net inflows · ${fdi.year}` })
  if (result.probabilityAboveThreshold !== null && result.probabilityAboveThreshold > 0.5) flags.push({ label: 'Scenario threshold risk', value: `${(result.probabilityAboveThreshold * 100).toFixed(0)}% of paths`, severity: result.probabilityAboveThreshold > 0.75 ? 'high' : 'watch', basis: `Rule: >50% above ${config.threshold}% GDP; high >75%` })
  if (config.hiddenDebt > 5) flags.push({ label: 'Large hidden-debt assumption', value: `${config.hiddenDebt.toFixed(1)} pp GDP`, severity: 'watch', basis: 'User assumption >5 pp; not an observed country liability' })
  return flags
}

export function potentialDrivers(country: Country) {
  const drivers: Array<{ label: string; value: string; year: number | null }> = []
  const growth = projectionAverage(country, 'realGrowth')
  const capital = latest(country.series.capitalFormation)
  const rd = latest(country.series.rdExpenditure)
  const governance = governanceAverage(country)
  const fdi = latest(country.series.fdiInflows)
  if (growth !== null && growth >= 4) drivers.push({ label: 'IMF growth projection', value: `${growth.toFixed(1)}% average`, year: 2031 })
  if (capital && capital.value >= 25) drivers.push({ label: 'High capital formation', value: `${capital.value.toFixed(1)}% GDP`, year: capital.year })
  if (rd && rd.value >= 2) drivers.push({ label: 'R&D intensity', value: `${rd.value.toFixed(1)}% GDP`, year: rd.year })
  if (governance && governance.value >= 1) drivers.push({ label: 'Governance estimates', value: `${governance.value.toFixed(2)} average`, year: governance.year })
  if (fdi && fdi.value >= 3) drivers.push({ label: 'FDI engagement', value: `${fdi.value.toFixed(1)}% GDP`, year: fdi.year })
  return drivers
}


export function outlookCsv(country: Country) {
  const fields = ['taxRevenue', 'taxIncomeProfits', 'taxGoodsServices', 'govEffectiveness', 'ruleOfLaw', 'regulatoryQuality', 'controlCorruption', 'fdiInflows', 'capitalFormation', 'rdExpenditure', 'unemployment', 'currentAccount'] as const
  const years = Array.from({ length: 12 }, (_, index) => 2015 + index)
  const rows = years.map((year) => [country.code, year, ...fields.map((field) => country.series[field][String(year)] ?? '')].join(','))
  return `country,year,${fields.join(',')}\n${rows.join('\n')}`
}
