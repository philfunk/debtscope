import type { Country, PathPoint, SimulationConfig, SimulationResult, Volatility } from '../types/debt'

export const BASE_YEAR = 2026
export const DEFAULT_SEED = 41721

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const average = (values: Array<number | null>) => {
  const valid = values.filter((value): value is number => value !== null && Number.isFinite(value))
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : 0
}
const round = (value: number, digits = 4) => Number(value.toFixed(digits))

export function simulationCoverage(country: Country) {
  const fields = ['publicDebt', 'primaryBalance', 'overallBalance', 'realGrowth', 'inflation', 'gdpUsd'] as const
  const missing = fields.filter((field) => country.series[field][BASE_YEAR.toString()] === null)
  return { hasDebt: country.series.publicDebt[BASE_YEAR.toString()] !== null, missing }
}

export function defaultHiddenDebt(country: Country) {
  if (country.incomeCode === 'HIC') return 0.4
  if (country.incomeCode === 'LIC' || country.incomeCode === 'LMC') return 1.4
  return 1
}

export function defaultConfig(country: Country): SimulationConfig {
  const projectionYears = ['2027', '2028', '2029', '2030', '2031']
  const debt = country.series.publicDebt[BASE_YEAR.toString()] ?? 100
  return {
    horizon: 15,
    realGrowth: round(average(projectionYears.map((year) => country.series.realGrowth[year])), 2),
    inflation: round(average(projectionYears.map((year) => country.series.inflation[year])), 2),
    primaryBalance: round(average(projectionYears.map((year) => country.series.primaryBalance[year])), 2),
    interestRate: round(country.derived.effectiveInterest2026 ?? 4, 2),
    growthShock: 0,
    rateShock: 0,
    primaryAdjustment: 0,
    hiddenDebt: defaultHiddenDebt(country),
    revealYear: 3,
    revelationMode: 'scheduled',
    contingentDebt: 0,
    contingentProbability: 100,
    shockYear: 2,
    fxShare: country.incomeCode === 'HIC' ? 10 : 35,
    fxDepreciation: 0,
    fiscalResponse: 0,
    fiscalCap: 15,
    averageMaturity: 7,
    targetDebt: 60,
    targetYear: 2070,
    agingCost: 0,
    volatility: 'medium',
    threshold: Math.ceil((debt + 20) / 10) * 10,
    seed: DEFAULT_SEED,
  }
}

interface RunOptions {
  baseline?: boolean
  excludeHidden?: boolean
}

function revealNow(config: SimulationConfig, step: number, debt: number, growth: number) {
  if (step === config.revealYear) return true
  return config.revelationMode === 'stress' && (growth < 0 || debt > config.threshold)
}

function projectDeterministic(country: Country, config: SimulationConfig, options: RunOptions = {}) {
  const initialDebt = country.series.publicDebt[BASE_YEAR.toString()] ?? 100
  const points: PathPoint[] = [{ year: BASE_YEAR, baseline: initialDebt, scenario: initialDebt, imf: initialDebt }]
  let debt = initialDebt
  let actualRevealYear: number | null = null
  for (let step = 1; step <= config.horizon; step += 1) {
    const year = BASE_YEAR + step
    const growth = config.realGrowth + (options.baseline ? 0 : step <= 2 ? config.growthShock : 0)
    const nominalGrowthFactor = Math.max(0.5, (1 + growth / 100) * (1 + config.inflation / 100))
    const interest = config.interestRate + (options.baseline ? 0 : config.rateShock)
    const response = options.baseline ? 0 : config.fiscalResponse * (debt - initialDebt)
    const unconstrainedPrimary = config.primaryBalance + (options.baseline ? 0 : config.primaryAdjustment) + response
    const primary = options.baseline ? unconstrainedPrimary : Math.min(unconstrainedPrimary, config.fiscalCap)
    const shouldReveal = !options.baseline && !options.excludeHidden && actualRevealYear === null && revealNow(config, step, debt, growth)
    const hidden = shouldReveal ? config.hiddenDebt : 0
    if (shouldReveal) actualRevealYear = year
    const contingent = !options.baseline && !options.excludeHidden && step === config.shockYear ? config.contingentDebt : 0
    const depreciation = !options.baseline && step === config.shockYear ? config.fxDepreciation : 0
    const fx = (config.fxShare / 100) * (depreciation / 100) * debt / nominalGrowthFactor
    debt = clamp(debt * (1 + interest / 100) / nominalGrowthFactor - primary + hidden + contingent + fx, -50, 1000)
    points.push({ year, baseline: 0, scenario: round(debt), imf: country.series.publicDebt[year.toString()] ?? null })
  }
  return { points, actualRevealYear }
}

function mulberry32(seed: number) {
  return () => {
    let value = seed += 0x6d2b79f5
    value = Math.imul(value ^ value >>> 15, value | 1)
    value ^= value + Math.imul(value ^ value >>> 7, value | 61)
    return ((value ^ value >>> 14) >>> 0) / 4294967296
  }
}

function normal(random: () => number) {
  const u = Math.max(random(), Number.EPSILON)
  const v = Math.max(random(), Number.EPSILON)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

const VOLATILITY: Record<Exclude<Volatility, 'off'>, { growth: number; interest: number; primary: number; fx: number }> = {
  low: { growth: 0.75, interest: 0.5, primary: 0.5, fx: 2 },
  medium: { growth: 1.5, interest: 1, primary: 1, fx: 5 },
  high: { growth: 3, interest: 2, primary: 2, fx: 10 },
}

function quantile(sorted: number[], q: number) {
  if (!sorted.length) return 0
  const position = (sorted.length - 1) * q
  const base = Math.floor(position)
  const rest = position - base
  return sorted[base + 1] === undefined ? sorted[base] : sorted[base] + rest * (sorted[base + 1] - sorted[base])
}

function projectStochastic(country: Country, config: SimulationConfig) {
  if (config.volatility === 'off') return null
  const initialDebt = country.series.publicDebt[BASE_YEAR.toString()] ?? 100
  const sigma = VOLATILITY[config.volatility]
  const random = mulberry32(config.seed)
  const simulations = 500
  const paths: number[][] = Array.from({ length: config.horizon + 1 }, () => [])
  for (let run = 0; run < simulations; run += 1) {
    let debt = initialDebt
    let revealed = false
    paths[0].push(debt)
    for (let step = 1; step <= config.horizon; step += 1) {
      const growthComponent = normal(random)
      const primaryComponent = 0.35 * growthComponent + Math.sqrt(1 - 0.35 ** 2) * normal(random)
      const growth = clamp(config.realGrowth + (step <= 2 ? config.growthShock : 0) + sigma.growth * growthComponent, -20, 20)
      const interest = clamp(config.interestRate + config.rateShock + sigma.interest * normal(random), -5, 35)
      const nominalGrowthFactor = Math.max(0.5, (1 + growth / 100) * (1 + config.inflation / 100))
      const response = config.fiscalResponse * (debt - initialDebt)
      const primary = clamp(Math.min(
        config.primaryBalance + config.primaryAdjustment + response + sigma.primary * primaryComponent,
        config.fiscalCap,
      ), -25, 25)
      const shouldReveal = !revealed && revealNow(config, step, debt, growth)
      if (shouldReveal) revealed = true
      const hidden = shouldReveal ? config.hiddenDebt : 0
      const contingent = step === config.shockYear ? config.contingentDebt : 0
      const depreciation = (step === config.shockYear ? config.fxDepreciation : 0) + sigma.fx * normal(random)
      const fx = (config.fxShare / 100) * (depreciation / 100) * debt / nominalGrowthFactor
      debt = clamp(debt * (1 + interest / 100) / nominalGrowthFactor - primary + hidden + contingent + fx, -50, 1000)
      paths[step].push(debt)
    }
  }
  return paths.map((values) => {
    const sorted = [...values].sort((a, b) => a - b)
    return {
      p10: quantile(sorted, 0.1),
      p25: quantile(sorted, 0.25),
      median: quantile(sorted, 0.5),
      p75: quantile(sorted, 0.75),
      p90: quantile(sorted, 0.9),
      aboveThreshold: values.filter((value) => value > config.threshold).length / values.length,
      stabilized: values.filter((value) => value <= initialDebt).length / values.length,
    }
  })
}

export function historicalPath(country: Country) {
  return Object.entries(country.series.publicDebt)
    .filter(([year, value]) => Number(year) >= 2015 && Number(year) < BASE_YEAR && value !== null)
    .map(([year, value]) => ({ year: Number(year), debt: value as number }))
    .sort((a, b) => a.year - b.year)
}

export function runSimulation(country: Country, config: SimulationConfig): SimulationResult {
  const baseline = projectDeterministic(country, config, { baseline: true })
  const scenario = projectDeterministic(country, config)
  const macroOnly = projectDeterministic(country, config, { excludeHidden: true })
  const stochastic = projectStochastic(country, config)
  const path = scenario.points.map((point, index) => ({
    year: point.year,
    baseline: baseline.points[index].scenario,
    scenario: point.scenario,
    imf: point.imf,
    ...(stochastic ? {
      p10: round(stochastic[index].p10), p25: round(stochastic[index].p25), median: round(stochastic[index].median),
      p75: round(stochastic[index].p75), p90: round(stochastic[index].p90),
    } : {}),
  }))
  const initialDebt = scenario.points[0].scenario
  const finalDebt = scenario.points.at(-1)?.scenario ?? initialDebt
  const finalStats = stochastic?.at(-1)
  const nominalGrowthFactor = (1 + config.realGrowth / 100) * (1 + config.inflation / 100)
  const stabilizingPrimaryBalance = initialDebt * ((1 + config.interestRate / 100) / nominalGrowthFactor - 1)
  const debtFactor = (1 + config.interestRate / 100) / nominalGrowthFactor
  const targetPeriods = Math.max(1, config.targetYear - BASE_YEAR)
  const annuity = Math.abs(debtFactor - 1) < 1e-9 ? targetPeriods : (debtFactor ** targetPeriods - 1) / (debtFactor - 1)
  const s1RequiredBalance = (debtFactor ** targetPeriods * initialDebt - config.targetDebt) / annuity
  const s1Adjustment = s1RequiredBalance - config.primaryBalance
  const s2Adjustment = stabilizingPrimaryBalance + config.agingCost - config.primaryBalance
  const gfnFirstYear = Math.max(-config.primaryBalance, 0) + initialDebt * config.interestRate / 100 + initialDebt / Math.max(config.averageMaturity, 1)
  return {
    path,
    finalDebt,
    finalMedian: finalStats ? round(finalStats.median) : finalDebt,
    finalP10: finalStats ? round(finalStats.p10) : finalDebt,
    finalP90: finalStats ? round(finalStats.p90) : finalDebt,
    baselineFinal: baseline.points.at(-1)?.scenario ?? initialDebt,
    changeFromStart: round(finalDebt - initialDebt),
    probabilityAboveThreshold: finalStats ? finalStats.aboveThreshold : null,
    probabilityStabilizes: finalStats ? finalStats.stabilized : null,
    stabilizingPrimaryBalance: round(stabilizingPrimaryBalance, 2),
    exposureAtStart: initialDebt + config.hiddenDebt + config.contingentDebt,
    expectedExposureAtStart: initialDebt + config.hiddenDebt + config.contingentDebt * config.contingentProbability / 100,
    macroOnlyFinal: macroOnly.points.at(-1)?.scenario ?? initialDebt,
    actualRevealYear: scenario.actualRevealYear,
    gfnFirstYear: round(gfnFirstYear, 2),
    s1RequiredBalance: round(s1RequiredBalance, 2),
    s1Adjustment: round(s1Adjustment, 2),
    s2Adjustment: round(s2Adjustment, 2),
  }
}

export const simulationInternals = { projectDeterministic, projectStochastic, quantile, mulberry32, revealNow }
