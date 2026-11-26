import { describe, expect, it } from 'vitest'
import snapshotJson from '../data/debt_snapshot.json'
import type { Country, DebtSnapshot } from '../types/debt'
import { computeAttractiveness, fiscalMetrics, latest, outlookCsv, riskFlags } from './outlook'
import { defaultConfig, runSimulation, simulationCoverage } from './simulation'

const snapshot = snapshotJson as DebtSnapshot
const usa = snapshot.countries.find((country) => country.code === 'USA')!

describe('expanded country and outlook analytics', () => {
  it('covers 90 economies including the complete defined European list', () => {
    expect(snapshot.countries).toHaveLength(90)
    expect(snapshot.metadata.countryUniverse.total).toBe(90)
    expect(snapshot.metadata.countryUniverse.europeanList).toBe(46)
    expect(Object.keys(snapshot.metadata.indicatorRegistry)).toHaveLength(34)
    for (const code of ['ALB', 'AND', 'AUT', 'BLR', 'KOS', 'LIE', 'MCO', 'MDA', 'MNE', 'MKD', 'RUS', 'SMR', 'SRB', 'UKR']) {
      expect(snapshot.countries.some((country) => country.code === code)).toBe(true)
    }
    for (const code of ['AUS', 'KOR', 'SAU', 'ZAF', 'ARG', 'BRA', 'CAN', 'CHN', 'IND', 'IDN', 'JPN', 'MEX', 'USA']) {
      expect(snapshot.countries.some((country) => country.code === code)).toBe(true)
    }
  })

  it('reports missing core debt and fiscal anchors explicitly', () => {
    expect(simulationCoverage(snapshot.countries.find((country) => country.code === 'KOS')!).hasDebt).toBe(false)
    expect(simulationCoverage(snapshot.countries.find((country) => country.code === 'MCO')!).hasDebt).toBe(false)
    expect(simulationCoverage(snapshot.countries.find((country) => country.code === 'SGP')!).missing).toContain('primaryBalance')
  })

  it('computes fiscal-capacity ratios from source values', () => {
    const metrics = fiscalMetrics(usa)
    const revenue = usa.series.revenue['2026']!
    const debt = usa.series.publicDebt['2026']!
    expect(metrics.debtRevenue!.value).toBeCloseTo(debt / revenue * 100, 6)
    expect(metrics.interestRevenue!.value).toBeCloseTo(usa.derived.netInterest2026! / revenue * 100, 6)
    expect(latest(usa.series.taxRevenue)).not.toBeNull()
  })

  it('returns bounded scores with visible coverage for the selected economy', () => {
    const result = computeAttractiveness(usa, snapshot.countries)
    expect(result.score).not.toBeNull()
    expect(result.score!).toBeGreaterThanOrEqual(0)
    expect(result.score!).toBeLessThanOrEqual(100)
    expect(result.coverage).toBeGreaterThanOrEqual(0.7)
    expect(result.metrics).toHaveLength(9)
    expect(result.pillars.map((pillar) => pillar.weight).reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1)
  })

  it('suppresses the composite when weighted coverage is insufficient', () => {
    const incomplete: Country = structuredClone(usa)
    for (const field of ['realGrowth', 'inflation', 'primaryBalance', 'publicDebt', 'revenue', 'govEffectiveness', 'ruleOfLaw', 'regulatoryQuality', 'controlCorruption', 'fdiInflows', 'capitalFormation', 'rdExpenditure'] as const) {
      for (const year of Object.keys(incomplete.series[field])) incomplete.series[field][year] = null
    }
    const result = computeAttractiveness(incomplete, snapshot.countries)
    expect(result.coverage).toBe(0)
    expect(result.score).toBeNull()
  })

  it('labels scenario risk rules separately from observed inputs', () => {
    const config = { ...defaultConfig(usa), hiddenDebt: 6 }
    const result = runSimulation(usa, config)
    const flags = riskFlags(usa, config, result)
    expect(flags.some((flag) => flag.label === 'Large hidden-debt assumption')).toBe(true)
    expect(flags.find((flag) => flag.label === 'Large hidden-debt assumption')?.basis).toContain('not an observed country liability')
  })

  it('exports all outlook series without imputing missing values', () => {
    const csv = outlookCsv(usa)
    expect(csv).toContain('taxRevenue')
    expect(csv).toContain('rdExpenditure')
    expect(csv).toContain('currentAccount')
    expect(csv.trim().split('\n')).toHaveLength(13)
  })
})
