import type { Country } from '../types/debt'

const publicKeys = ['gddPublic', 'gddCentral', 'gddNonfinancialPublic', 'gddPublicSector'] as const
const creditorKeys = ['ppgMultilateral', 'ppgBilateral', 'ppgBonds', 'ppgCommercialBanks', 'ppgOtherPrivate'] as const

export function sectorCsv(country: Country) {
  const years = Array.from({ length: 17 }, (_, index) => 2015 + index)
  const lines = years.map((year) => [
    country.code, year,
    ...publicKeys.map((key) => country.series[key][String(year)] ?? ''),
    country.series.gddCorporate[String(year)] ?? '', country.series.gddHousehold[String(year)] ?? '',
    country.series.gddCorporateLS[String(year)] ?? '', country.series.gddHouseholdLS[String(year)] ?? '',
    ...creditorKeys.map((key) => country.creditor[key][String(year)] ?? ''),
    country.creditor.ppgTotal[String(year)] ?? '',
  ].join(','))
  return `country,year,${publicKeys.join(',')},gddCorporate,gddHousehold,gddCorporateLS,gddHouseholdLS,${creditorKeys.join(',')},ppgTotal\n${lines.join('\n')}`
}
