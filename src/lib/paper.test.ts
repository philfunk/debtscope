import { describe, expect, it } from 'vitest'
import snapshotJson from '../data/debt_snapshot.json'
import type { DebtSnapshot } from '../types/debt'
import { defaultConfig, runSimulation } from './simulation'
import { bibtex, latexDocument, researchAbstract, scenarioCsv } from './paper'
import { researchSources } from '../data/research'
import { frameworks } from '../data/frameworks'

const snapshot = snapshotJson as DebtSnapshot
const country = snapshot.countries.find((item) => item.code === 'USA')!
const config = defaultConfig(country)
const result = runSimulation(country, config)

describe('paper-ready research outputs', () => {
  it('exports every registered source to BibTeX', () => {
    const output = bibtex()
    expect(output.split('@').length - 1).toBe(researchSources.length + frameworks.length)
    expect(output).toContain('10.1016/j.jinteco.2021.103539')
    expect(output).toContain('10.1111/ecoj.12010')
    expect(output).toContain('McKinsey Global Institute')
  })

  it('writes a complete LaTeX note with methods, results and provenance', () => {
    const output = latexDocument(country, config, result, snapshot)
    expect(output).toContain('\\documentclass[11pt]{article}')
    expect(output).toContain('United States')
    expect(output).toContain('500 seeded paths')
    expect(output).toContain(snapshot.metadata.generatedAt)
    expect(output).toContain('debtscope-figure.png')
    expect(output).not.toContain('undefined')
  })

  it('keeps abstract and CSV outputs aligned with the scenario', () => {
    expect(researchAbstract(country, config, result)).toContain(result.finalDebt.toFixed(1))
    const rows = scenarioCsv(result).trim().split('\n')
    expect(rows).toHaveLength(config.horizon + 2)
    expect(rows[0]).toContain('monte_carlo_median')
    expect(rows.at(-1)).toContain(String(2026 + config.horizon))
  })

  it('registers every detailed sector and creditor indicator', () => {
    const fields = Object.keys(snapshot.metadata.indicatorRegistry)
    expect(fields).toContain('gddCentral')
    expect(fields).toContain('gddNonfinancialPublic')
    expect(fields).toContain('gddPublicSector')
    expect(fields).toContain('gddCorporateLS')
    expect(fields).toContain('ppgMultilateral')
    expect(fields).toContain('ppgBilateral')
    expect(fields).toContain('ppgCommercialBanks')
  })

  it('does not invent ensemble results when stochastic mode is disabled', () => {
    const deterministicConfig = { ...config, volatility: 'off' as const }
    const deterministicResult = runSimulation(country, deterministicConfig)
    expect(researchAbstract(country, deterministicConfig, deterministicResult)).toContain('stochastic mode disabled')
    expect(latexDocument(country, deterministicConfig, deterministicResult, snapshot)).toContain('no ensemble quantiles are reported')
  })

  it('uses BibTeX-compatible author separators', () => {
    expect(bibtex()).toContain('Horn, Reinhart and Trebesch')
    expect(bibtex()).not.toContain('Horn, Reinhart & Trebesch')
  })
})
