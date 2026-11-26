export type Series = Record<string, number | null>

export interface Country {
  code: string
  name: string
  region: string
  income: string
  incomeCode: 'HIC' | 'UMC' | 'LMC' | 'LIC'
  series: {
    publicDebt: Series
    overallBalance: Series
    primaryBalance: Series
    realGrowth: Series
    inflation: Series
    gdpUsd: Series
    revenue: Series
    gddPublic: Series
    gddCentral: Series
    gddNonfinancialPublic: Series
    gddPublicSector: Series
    gddPrivate: Series
    gddCorporate: Series
    gddHousehold: Series
    gddCorporateLS: Series
    gddHouseholdLS: Series
    taxRevenue: Series
    taxIncomeProfits: Series
    taxGoodsServices: Series
    govEffectiveness: Series
    ruleOfLaw: Series
    regulatoryQuality: Series
    controlCorruption: Series
    fdiInflows: Series
    capitalFormation: Series
    rdExpenditure: Series
    unemployment: Series
    currentAccount: Series
  }
  creditor: {
    ppgTotal: Series
    ppgMultilateral: Series
    ppgBilateral: Series
    ppgBonds: Series
    ppgCommercialBanks: Series
    ppgOtherPrivate: Series
  }
  creditorLatest: Record<string, { year: number; usdBn: number } | null>
  derived: {
    netInterest2026: number | null
    effectiveInterest2026: number | null
    ppgExternalUsdBn: number | null
    ppgExternalYear: number | null
    ppgExternalPct2026Gdp: number | null
  }
}

export interface DebtSnapshot {
  metadata: {
    generatedAt: string
    baseYear: number
    weoVintage: string
    fiscalMonitorVintage: string
    gddVintage: string
    worldPublicDebt2026: number
    worldGdp2026UsdBn: number
    sources: Record<string, string>
    countryUniverse: { total: number; europeanList: number; definition: string }
    indicatorRegistry: Record<string, { source: string; code: string; unit?: string }>
    notes: string[]
  }
  countries: Country[]
}

export type Volatility = 'off' | 'low' | 'medium' | 'high'
export type RevelationMode = 'scheduled' | 'stress'

export interface SimulationConfig {
  horizon: number
  realGrowth: number
  inflation: number
  primaryBalance: number
  interestRate: number
  growthShock: number
  rateShock: number
  primaryAdjustment: number
  hiddenDebt: number
  revealYear: number
  revelationMode: RevelationMode
  contingentDebt: number
  contingentProbability: number
  shockYear: number
  fxShare: number
  fxDepreciation: number
  fiscalResponse: number
  fiscalCap: number
  averageMaturity: number
  targetDebt: number
  targetYear: number
  agingCost: number
  volatility: Volatility
  threshold: number
  seed: number
}

export interface PathPoint {
  year: number
  baseline: number
  scenario: number
  imf: number | null
  history?: number | null
  p10?: number
  p25?: number
  median?: number
  p75?: number
  p90?: number
}

export interface SimulationResult {
  path: PathPoint[]
  finalDebt: number
  finalMedian: number
  finalP10: number
  finalP90: number
  baselineFinal: number
  changeFromStart: number
  probabilityAboveThreshold: number | null
  probabilityStabilizes: number | null
  stabilizingPrimaryBalance: number
  exposureAtStart: number
  expectedExposureAtStart: number
  macroOnlyFinal: number
  actualRevealYear: number | null
  gfnFirstYear: number
  s1RequiredBalance: number
  s1Adjustment: number
  s2Adjustment: number
}
