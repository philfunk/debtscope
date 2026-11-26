import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUpRight, BookOpen, Database, Github, Layers3 } from 'lucide-react'
import snapshotJson from './data/debt_snapshot.json'
import { defaultConfig, runSimulation } from './lib/simulation'
import Compare from './sections/Compare'
import Outlook from './sections/Outlook'
import Paper from './sections/Paper'
import Research from './sections/Research'
import Simulator from './sections/Simulator'
import type { Country, DebtSnapshot, SimulationConfig } from './types/debt'
import './App.css'

const snapshot = snapshotJson as DebtSnapshot
type Tab = 'simulator' | 'compare' | 'outlook' | 'paper' | 'research'

function encodeShare(countryCode: string, config: SimulationConfig) {
  const bytes = new TextEncoder().encode(JSON.stringify({ countryCode, config }))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function decodeShare(value: string): { countryCode: string; config: Partial<SimulationConfig> } | null {
  try {
    const normalized = value.replaceAll('-', '+').replaceAll('_', '/')
    const binary = atob(normalized)
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}

function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function App() {
  const shared = window.location.hash.startsWith('#scenario=') ? decodeShare(window.location.hash.slice(10)) : null
  const sharedCountry = snapshot.countries.find((country) => country.code === shared?.countryCode) ?? snapshot.countries.find((country) => country.code === 'USA') ?? snapshot.countries[0]
  const [countries, setCountries] = useState<Country[]>(snapshot.countries)
  const [selectedCode, setSelectedCode] = useState(sharedCountry.code)
  const [config, setConfig] = useState<SimulationConfig>({ ...defaultConfig(sharedCountry), ...shared?.config })
  const [activeTab, setActiveTab] = useState<Tab>('simulator')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshMessage, setRefreshMessage] = useState('')
  const [copied, setCopied] = useState(false)
  const country = countries.find((item) => item.code === selectedCode) ?? countries[0]
  const result = useMemo(() => runSimulation(country, config), [country, config])
  const worldDebtDollars = snapshot.metadata.worldPublicDebt2026 / 100 * snapshot.metadata.worldGdp2026UsdBn / 1000

  const changeCountry = (code: string) => {
    const next = countries.find((item) => item.code === code)
    if (!next) return
    setSelectedCode(code)
    setConfig(defaultConfig(next))
    setRefreshMessage('')
  }

  const selectAndSimulate = (code: string) => {
    const next = countries.find((item) => item.code === code)
    if (!next || next.series.publicDebt['2026'] === null) return
    changeCountry(code)
    setActiveTab('simulator')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const refreshCountry = async () => {
    setRefreshing(true)
    setRefreshMessage('')
    const fields = {
      publicDebt: 'GGXWDG_NGDP',
      overallBalance: 'GGXCNL_NGDP',
      realGrowth: 'NGDP_RPCH',
      inflation: 'PCPIPCH',
      gdpUsd: 'NGDPD',
      primaryBalance: 'GGXONLB_G01_GDP_PT',
      revenue: 'GGR_G01_GDP_PT',
    } as const
    try {
      const entries = await Promise.all(Object.entries(fields).map(async ([field, indicator]) => {
        const response = await fetch(`https://www.imf.org/external/datamapper/api/v1/${indicator}/${country.code}`)
        if (!response.ok) throw new Error(`IMF returned ${response.status}`)
        const payload = await response.json()
        return [field, payload.values?.[indicator]?.[country.code]] as const
      }))
      const updated = { ...country, series: { ...country.series }, derived: { ...country.derived } }
      for (const [fieldName, values] of entries) {
        const field = fieldName as keyof Country['series']
        if (!values) throw new Error(`Missing ${field}`)
        updated.series[field] = values
      }
      const debt = updated.series.publicDebt['2026']
      const primary = updated.series.primaryBalance['2026']
      const overall = updated.series.overallBalance['2026']
      if (debt && primary !== null && overall !== null) {
        updated.derived.netInterest2026 = primary - overall
        updated.derived.effectiveInterest2026 = 100 * (primary - overall) / debt
      }
      setCountries((current) => current.map((item) => item.code === country.code ? updated : item))
      setConfig(defaultConfig(updated))
      setRefreshMessage('IMF series synchronized; scenario controls re-anchored to the new values.')
    } catch {
      setRefreshMessage('Live synchronization is unavailable in this browser; the verified snapshot remains active.')
    } finally {
      setRefreshing(false)
    }
  }

  const exportCsv = () => {
    const header = 'year,baseline_debt_pct_gdp,scenario_debt_pct_gdp,monte_carlo_median,p10,p25,p75,p90,imf_projection\n'
    const rows = result.path.map((row) => [row.year, row.baseline, row.scenario, row.median ?? '', row.p10 ?? '', row.p25 ?? '', row.p75 ?? '', row.p90 ?? '', row.imf ?? ''].join(',')).join('\n')
    downloadFile(`debtscope-${country.code.toLowerCase()}-scenario.csv`, header + rows, 'text/csv;charset=utf-8')
  }

  const exportJson = () => {
    downloadFile(`debtscope-${country.code.toLowerCase()}-scenario.json`, JSON.stringify({
      tool: 'DebtScope', version: '1.0.0', country: country.code, config, result,
      sources: snapshot.metadata.sources, generatedAt: snapshot.metadata.generatedAt,
    }, null, 2), 'application/json')
  }

  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#scenario=${encodeShare(country.code, config)}`
    await navigator.clipboard.writeText(url)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => setActiveTab('simulator')} aria-label="DebtScope home">
          <span className="brand-mark"><Layers3 size={21} /></span>
          <span><strong>DebtScope</strong><small>Global debt & hidden liabilities lab</small></span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={activeTab === 'simulator' ? 'active' : ''} onClick={() => setActiveTab('simulator')}>Simulator</button>
          <button className={activeTab === 'compare' ? 'active' : ''} onClick={() => setActiveTab('compare')}>Sector atlas</button>
          <button className={activeTab === 'outlook' ? 'active' : ''} onClick={() => setActiveTab('outlook')}>Outlook</button>
          <button className={activeTab === 'paper' ? 'active' : ''} onClick={() => setActiveTab('paper')}>Paper studio</button>
          <button className={activeTab === 'research' ? 'active' : ''} onClick={() => setActiveTab('research')}>Evidence</button>
        </nav>
        <a className="open-badge" href="https://github.com/philfunk/debtscope" target="_blank" rel="noreferrer"><Github size={14} />Open model</a>
      </header>

      {activeTab === 'simulator' && (
        <section className="hero">
          <div className="hero-copy">
            <span className="hero-kicker"><Database size={14} />IMF October 2026 · World Bank · peer-reviewed research</span>
            <h1>See the debt you count.<br /><em>Stress the debt you don’t.</em></h1>
            <p>An interactive laboratory for public debt, unreported liabilities and the shocks that reveal them. Change the assumptions, trace every percentage point, export the evidence.</p>
            <div className="hero-actions">
              <button className="button button--hero" onClick={() => document.getElementById('simulator-workspace')?.scrollIntoView({ behavior: 'smooth' })}>Build a scenario <ArrowDown size={16} /></button>
              <button className="button button--text" onClick={() => setActiveTab('research')}>Read the methodology <ArrowUpRight size={16} /></button>
            </div>
          </div>
          <div className="hero-figure" aria-label="Global public debt and hidden debt research figures">
            <div className="global-debt-number"><span>World general-government gross debt · 2026</span><strong>{snapshot.metadata.worldPublicDebt2026.toFixed(1)}<small>% of GDP</small></strong><em>≈ ${worldDebtDollars.toFixed(1)} trillion · IMF WEO projection</em></div>
            <div className="hero-evidence-row">
              <div><strong>≈1%</strong><span>of GDP average upward debt revisions across countries and years</span><small>Horn et al. · working paper</small></div>
              <div><strong>50%</strong><span>of Chinese official lending unreported in the study’s official-statistics comparison</span><small>JIE · 2021</small></div>
            </div>
          </div>
        </section>
      )}

      <main id="simulator-workspace" className="workspace">
        {activeTab === 'simulator' && <Simulator
          country={country}
          countries={countries}
          config={config}
          result={result}
          generatedAt={snapshot.metadata.generatedAt}
          onCountryChange={changeCountry}
          onConfigChange={setConfig}
          onRefresh={refreshCountry}
          refreshing={refreshing}
          refreshMessage={refreshMessage}
          onExportCsv={exportCsv}
          onExportJson={exportJson}
          onCopyLink={copyLink}
          copied={copied}
        />}
        {activeTab === 'compare' && <Compare countries={countries} selectedCountry={country} onCountryChange={changeCountry} onSelectCountry={selectAndSimulate} />}
        {activeTab === 'outlook' && <Outlook countries={countries} country={country} config={config} result={result} snapshot={snapshot} onCountryChange={changeCountry} />}
        {activeTab === 'paper' && <Paper country={country} config={config} result={result} snapshot={snapshot} />}
        {activeTab === 'research' && <Research snapshot={snapshot} />}
      </main>

      <footer className="site-footer">
        <div><strong>DebtScope</strong><span>Scenario analysis for inspection, teaching and replication.</span></div>
        <p>Not investment advice. Not an official IMF or World Bank DSA. Hidden-debt controls are explicit assumptions, never country-level measurements.</p>
        <button onClick={() => setActiveTab('research')}><BookOpen size={14} />Sources & limitations</button>
      </footer>
    </div>
  )
}
