import { describe, expect, it } from 'vitest'
import snapshotJson from '../data/debt_snapshot.json'
import type { DebtSnapshot, SimulationConfig } from '../types/debt'
import { defaultConfig, runSimulation } from './simulation'

const snapshot = snapshotJson as DebtSnapshot
const country = snapshot.countries.find((item) => item.code === 'USA')!

function neutralConfig(overrides: Partial<SimulationConfig> = {}): SimulationConfig {
  return {
    ...defaultConfig(country),
    horizon: 5,
    realGrowth: 0,
    inflation: 0,
    primaryBalance: 0,
    interestRate: 0,
    growthShock: 0,
    rateShock: 0,
    primaryAdjustment: 0,
    hiddenDebt: 0,
    contingentDebt: 0,
    fxShare: 0,
    fxDepreciation: 0,
    fiscalResponse: 0,
    volatility: 'off',
    ...overrides,
  }
}

describe('debt stock-flow engine', () => {
  it('holds debt constant under neutral assumptions', () => {
    const result = runSimulation(country, neutralConfig())
    expect(result.finalDebt).toBeCloseTo(126.8, 6)
    expect(result.path).toHaveLength(6)
  })

  it('matches the annual debt-dynamics identity', () => {
    const result = runSimulation(country, neutralConfig({ realGrowth: 2, inflation: 2, interestRate: 5, primaryBalance: 1 }))
    const expected = 126.8 * 1.05 / (1.02 * 1.02) - 1
    expect(result.path[1].scenario).toBeCloseTo(expected, 3)
  })

  it('adds hidden debt only in the revelation year', () => {
    const result = runSimulation(country, neutralConfig({ hiddenDebt: 5, revealYear: 3 }))
    expect(result.path[2].scenario).toBeCloseTo(126.8, 6)
    expect(result.path[3].scenario).toBeCloseTo(131.8, 6)
    expect(result.finalDebt).toBeCloseTo(131.8, 6)
  })

  it('adds contingent debt separately from hidden debt', () => {
    const result = runSimulation(country, neutralConfig({ hiddenDebt: 2, revealYear: 2, contingentDebt: 4, shockYear: 4 }))
    expect(result.path[2].scenario).toBeCloseTo(128.8, 6)
    expect(result.path[3].scenario).toBeCloseTo(128.8, 6)
    expect(result.path[4].scenario).toBeCloseTo(132.8, 6)
  })

  it('applies FX valuation to the user-defined foreign-currency share', () => {
    const result = runSimulation(country, neutralConfig({ fxShare: 40, fxDepreciation: 20, shockYear: 1 }))
    expect(result.path[1].scenario).toBeCloseTo(126.8 + 126.8 * 0.4 * 0.2, 3)
  })

  it('computes the primary balance that stabilizes next-year debt', () => {
    const config = neutralConfig({ realGrowth: 2, inflation: 2, interestRate: 5 })
    const initial = runSimulation(country, config)
    const stabilized = runSimulation(country, { ...config, primaryBalance: initial.stabilizingPrimaryBalance })
    expect(stabilized.path[1].scenario).toBeCloseTo(126.8, 3)
  })

  it('reproduces Monte Carlo bands from the same seed', () => {
    const config = neutralConfig({ realGrowth: 2, inflation: 2, interestRate: 4, volatility: 'medium', hiddenDebt: 3 })
    const first = runSimulation(country, config)
    const second = runSimulation(country, config)
    expect(first.path).toEqual(second.path)
    expect(first.probabilityAboveThreshold).toBe(second.probabilityAboveThreshold)
    const final = first.path.at(-1)!
    expect(final.p10!).toBeLessThanOrEqual(final.p25!)
    expect(final.p25!).toBeLessThanOrEqual(final.median!)
    expect(final.median!).toBeLessThanOrEqual(final.p75!)
    expect(final.p75!).toBeLessThanOrEqual(final.p90!)
  })

  it('changes the ensemble when the seed changes', () => {
    const config = neutralConfig({ realGrowth: 2, inflation: 2, interestRate: 4, volatility: 'high' })
    const first = runSimulation(country, { ...config, seed: 10 })
    const second = runSimulation(country, { ...config, seed: 11 })
    expect(first.finalMedian).not.toBe(second.finalMedian)
  })

  it('reveals hidden debt on the first stress trigger before the fallback year', () => {
    const result = runSimulation(country, neutralConfig({ hiddenDebt: 5, revealYear: 3, revelationMode: 'stress', growthShock: -2 }))
    expect(result.actualRevealYear).toBe(2027)
    expect(result.path[1].scenario).toBeCloseTo(126.8 / 0.98 + 5, 3)
  })

  it('reveals hidden debt on a threshold breach', () => {
    const result = runSimulation(country, neutralConfig({ hiddenDebt: 5, revealYear: 4, revelationMode: 'stress', threshold: 100 }))
    expect(result.actualRevealYear).toBe(2027)
  })

  it('bounds fiscal adjustment with the experimental fatigue cap', () => {
    const shared = neutralConfig({ interestRate: 10, fiscalResponse: 0.5 })
    const unconstrained = runSimulation(country, { ...shared, fiscalCap: 15 })
    const fatigued = runSimulation(country, { ...shared, fiscalCap: 3 })
    expect(fatigued.finalDebt).toBeGreaterThan(unconstrained.finalDebt)
  })

  it('separates full and probability-weighted contingent exposure', () => {
    const result = runSimulation(country, neutralConfig({ hiddenDebt: 5, contingentDebt: 10, contingentProbability: 40 }))
    expect(result.exposureAtStart).toBeCloseTo(141.8, 6)
    expect(result.expectedExposureAtStart).toBeCloseTo(135.8, 6)
  })

  it('computes the illustrative first-year gross financing need', () => {
    const result = runSimulation(country, neutralConfig({ interestRate: 5, primaryBalance: 1, averageMaturity: 10 }))
    expect(result.gfnFirstYear).toBeCloseTo(126.8 * 0.05 + 12.68, 2)
  })

  it('computes S1/S2-style fiscal gaps from target and ageing assumptions', () => {
    const config = neutralConfig({ interestRate: 5, primaryBalance: 1, targetDebt: 60, targetYear: 2031, agingCost: 1 })
    const result = runSimulation(country, config)
    const factor = 1.05
    const annuity = (factor ** 5 - 1) / (factor - 1)
    const required = (factor ** 5 * 126.8 - 60) / annuity
    expect(result.s1RequiredBalance).toBeCloseTo(required, 2)
    expect(result.s1Adjustment).toBeCloseTo(required - 1, 2)
    expect(result.s2Adjustment).toBeCloseTo(126.8 * 0.05 + 1 - 1, 2)
  })
})
