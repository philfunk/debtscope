import { useState } from 'react'
import { ArrowUpRight, BookOpen, Braces, Database, FileWarning, Sigma } from 'lucide-react'
import { researchSources } from '../data/research'
import { frameworks } from '../data/frameworks'
import type { DebtSnapshot } from '../types/debt'

export default function Research({ snapshot }: { snapshot: DebtSnapshot }) {
  const [filter, setFilter] = useState('All')
  const filters = ['All', 'Peer-reviewed', 'Working paper', 'Institutional']
  const sources = researchSources.filter((source) => filter === 'All' || source.type === filter)
  const dataLinks = [
    { title: 'IMF World Economic Outlook', detail: `${snapshot.metadata.weoVintage} · gross debt, overall balance, growth, inflation and GDP`, url: snapshot.metadata.sources.weo },
    { title: 'IMF Fiscal Monitor', detail: `${snapshot.metadata.fiscalMonitorVintage} · primary balance and revenue`, url: snapshot.metadata.sources.fiscalMonitor },
    { title: 'IMF Global Debt Database', detail: `${snapshot.metadata.gddVintage} · general-government, household and non-financial corporate debt`, url: snapshot.metadata.sources.gdd },
    { title: 'World Bank International Debt Statistics', detail: 'Public and publicly guaranteed external debt stocks, current US dollars', url: snapshot.metadata.sources.worldBankIds },
    { title: 'World Development Indicators', detail: 'Tax revenue and mix, FDI, capital formation, R&D, unemployment and current-account balance', url: snapshot.metadata.sources.worldBankWdi },
    { title: 'Worldwide Governance Indicators', detail: 'Government effectiveness, rule of law, regulatory quality and control of corruption', url: snapshot.metadata.sources.worldBankWgi },
    { title: 'World Bank country metadata', detail: 'Region and income-group classifications used for transparent default assumptions', url: snapshot.metadata.sources.worldBankCountries },
  ]
  return (
    <div className="research-page">
      <section className="page-intro page-intro--split">
        <div><span className="section-label">Open methods & evidence</span><h1>Every layer has a definition. Every assumption has an address.</h1></div>
        <p>DebtScope is an educational scenario engine, not an official IMF/World Bank debt sustainability analysis and not a forecast of default. The source code, formulas, data vintage and exports are designed to be inspected.</p>
      </section>

      <section className="method-grid">
        <article className="method-card method-card--equation">
          <Sigma size={22} />
          <span className="section-label">Core stock-flow identity</span>
          <h2>Debt evolves through five transparent channels.</h2>
          <div className="equation">dₜ = dₜ₋₁(1 + iₜ) / ((1 + gₜ)(1 + πₜ)) − pbₜ + fxₜ + hₜ + cₜ</div>
          <dl className="equation-defs">
            <div><dt>d</dt><dd>General-government gross debt / GDP</dd></div>
            <div><dt>i</dt><dd>Effective net nominal interest rate</dd></div>
            <div><dt>g, π</dt><dd>Real growth and inflation proxy</dd></div>
            <div><dt>pb</dt><dd>Primary balance / GDP, surplus positive</dd></div>
            <div><dt>fx</dt><dd>FX-share × depreciation × lagged debt / nominal-growth factor</dd></div>
            <div><dt>h, c</dt><dd>Scheduled hidden-debt revelation and contingent-liability materialization</dd></div>
          </dl>
        </article>
        <article className="method-card">
          <Braces size={22} />
          <span className="section-label">Stochastic design</span>
          <h2>Reproducible dispersion, not false precision.</h2>
          <p>Each run generates 500 paths with Gaussian shocks to growth, effective interest, primary balance and FX depreciation. Growth and primary-balance shocks use correlation 0.35; other shocks are independent. Three fixed volatility scales are user-selectable.</p>
          <p>The same seed reproduces the same 10th, 25th, 50th, 75th and 90th percentiles. Threshold frequencies describe this model ensemble only. They are <strong>not</strong> sovereign-default probabilities.</p>
          <p>An optional Bohn-style rule adds <em>fiscal response × (lagged debt − initial debt)</em> to the primary balance. It is disabled by default and is not country-estimated.</p>
        </article>
      </section>

      <section className="limitations-section">
        <div><FileWarning size={22} /><span className="section-label">Scope limits</span><h2>What the simulator deliberately does not claim.</h2></div>
        <ul>
          <li><strong>No universal hidden-debt estimates.</strong> The 0.4 / 1.0 / 1.4 pp defaults are income-group scenario anchors motivated by research averages, not measurements for a named economy.</li>
          <li><strong>No mixing of debt perimeters.</strong> General-government gross debt, public-sector debt, PPG external debt and private non-financial debt are distinct series.</li>
          <li><strong>Simplified inflation treatment.</strong> Average CPI proxies nominal GDP inflation; a production DSA should use the GDP deflator and detailed debt composition.</li>
          <li><strong>No endogenous default, restructuring, banks, maturity ladder or fiscal multipliers.</strong> Users can test stock-flow consequences, but not market-access thresholds or welfare outcomes.</li>
          <li><strong>Constant long-run assumptions.</strong> IMF 2027–2031 averages anchor the controls; the app does not reproduce the IMF baseline and displays the actual IMF path separately.</li>
        </ul>
      </section>

      <section className="framework-section">
        <div className="panel-heading"><div><BookOpen size={21} /><span className="section-label">Institutional framework library</span><h2>Debt-simulation principles, mapped to the tool</h2></div></div>
        <div className="framework-grid">{frameworks.map((framework) => <article key={framework.title} className="framework-card"><span className="framework-institution">{framework.institution} · {framework.year}</span><h3>{framework.title}</h3><ul>{framework.principles.map((principle) => <li key={principle}>{principle}</li>)}</ul><div><strong>In DebtScope</strong><p>{framework.implementation}</p></div><div><strong>Boundary</strong><p>{framework.limitation}</p></div><a href={framework.url} target="_blank" rel="noreferrer">Read the primary source <ArrowUpRight size={14} /></a></article>)}</div>
      </section>

      <section className="sources-section">
        <div className="panel-heading"><div><Database size={21} /><span className="section-label">Data connections</span><h2>Public, versioned and reproducible</h2></div><span className="unit-note">Snapshot generated {new Date(snapshot.metadata.generatedAt).toLocaleString('en-GB')}</span></div>
        <div className="data-source-grid">{dataLinks.map((source) => (
          <a key={source.title} href={source.url} target="_blank" rel="noreferrer" className="source-link"><div><strong>{source.title}</strong><p>{source.detail}</p></div><ArrowUpRight size={18} /></a>
        ))}</div>
        <div className="pipeline-note"><code>python scripts/update_data.py</code><span>Rebuilds the checked-in JSON snapshot without credentials; the browser also supports selected-country IMF synchronization with snapshot fallback.</span></div>
      </section>

      <section className="literature-section">
        <div className="panel-heading"><div><BookOpen size={21} /><span className="section-label">Research register</span><h2>Peer-reviewed literature and primary institutional sources</h2></div></div>
        <div className="filter-row" aria-label="Filter research sources">{filters.map((item) => <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}</button>)}</div>
        <div className="research-list">{sources.map((source) => (
          <a className="research-item" key={source.title} href={source.url} target="_blank" rel="noreferrer">
            <div className="research-item__meta"><span className={`source-type source-type--${source.type.toLowerCase().replace(' ', '-')}`}>{source.type}</span><span>{source.year}</span></div>
            <div className="research-item__content"><h3>{source.title}</h3><p className="research-authors">{source.authors} · {source.outlet}</p><p>{source.finding}</p>{source.doi && <code>DOI {source.doi}</code>}</div>
            <ArrowUpRight size={20} />
          </a>
        ))}</div>
      </section>
    </div>
  )
}
