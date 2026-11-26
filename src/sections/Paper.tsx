import { useState } from 'react'
import { ArrowDownToLine, BookOpen, Check, FileCode2, FileText, Image, Package, Printer } from 'lucide-react'
import DebtChart from '../components/DebtChart'
import { sectorCsv } from '../lib/sector'
import { historicalPath } from '../lib/simulation'
import { computeAttractiveness, outlookCsv, potentialDrivers, riskFlags } from '../lib/outlook'
import { bibtex, latexDocument, researchAbstract, scenarioCsv } from '../lib/paper'
import { researchSources } from '../data/research'
import type { Country, DebtSnapshot, SimulationConfig, SimulationResult } from '../types/debt'

interface Props {
  country: Country
  config: SimulationConfig
  result: SimulationResult
  snapshot: DebtSnapshot
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

async function chartPng(id: string) {
  const svg = document.querySelector(`#${id} svg`) as SVGSVGElement | null
  if (!svg) throw new Error('Figure is not rendered')
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', '1400')
  clone.setAttribute('height', '650')
  clone.setAttribute('viewBox', `0 0 ${svg.clientWidth || 1000} ${svg.clientHeight || 390}`)
  const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  background.setAttribute('width', '100%')
  background.setAttribute('height', '100%')
  background.setAttribute('fill', '#f9fbfa')
  clone.insertBefore(background, clone.firstChild)
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = new window.Image()
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Unable to rasterize figure'))
      image.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = 1400
    canvas.height = 650
    const context = canvas.getContext('2d')!
    context.fillStyle = '#f9fbfa'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function Paper({ country, config, result, snapshot }: Props) {
  const [status, setStatus] = useState('')
  const history = historicalPath(country)
  const abstract = researchAbstract(country, config, result)
  const downloadLatex = () => saveBlob(new Blob([latexDocument(country, config, result, snapshot)], { type: 'application/x-tex' }), `debtscope-${country.code.toLowerCase()}-note.tex`)
  const downloadBibtex = () => saveBlob(new Blob([bibtex()], { type: 'application/x-bibtex' }), 'debtscope-references.bib')
  const downloadFigure = async () => {
    setStatus('Rendering PNG figure…')
    try {
      saveBlob(await chartPng('paper-timeline'), `debtscope-${country.code.toLowerCase()}-figure.png`)
      setStatus('PNG figure exported.')
    } catch { setStatus('Figure export failed in this browser; use Print / PDF instead.') }
  }
  const downloadBundle = async () => {
    setStatus('Assembling reproducible research bundle…')
    try {
      const { default: JSZip } = await import('jszip')
      const zip = new JSZip()
      zip.file(`debtscope-${country.code.toLowerCase()}-note.tex`, latexDocument(country, config, result, snapshot))
      zip.file('references.bib', bibtex())
      zip.file('scenario-path.csv', scenarioCsv(result))
      zip.file('sectoral-data.csv', sectorCsv(country))
      zip.file('outlook-series.csv', outlookCsv(country))
      zip.file('outlook-analysis.json', JSON.stringify({
        attractiveness: computeAttractiveness(country, snapshot.countries),
        potentialDrivers: potentialDrivers(country),
        riskFlags: riskFlags(country, config, result),
      }, null, 2))
      zip.file('scenario-config.json', JSON.stringify({ country: country.code, config, result }, null, 2))
      zip.file('data-provenance.json', JSON.stringify(snapshot.metadata, null, 2))
      zip.file('debtscope-figure.png', await chartPng('paper-timeline'))
      zip.file('README.txt', `DebtScope reproducible research bundle\n\nCountry: ${country.name}\nSnapshot: ${snapshot.metadata.generatedAt}\n\nCompile the LaTeX note twice with: pdflatex debtscope-${country.code.toLowerCase()}-note.tex\nKeep debtscope-figure.png beside the .tex file.\n\nThe note is scenario analysis, not causal identification or an official DSA. Hidden and contingent liabilities are user assumptions. Check source licenses and review all statements before publication.\n`)
      saveBlob(await zip.generateAsync({ type: 'blob' }), `debtscope-${country.code.toLowerCase()}-research-bundle.zip`)
      setStatus('Research bundle exported with LaTeX, BibTeX, figure, data and provenance.')
    } catch { setStatus('Bundle assembly failed; individual LaTeX, BibTeX and figure exports remain available.') }
  }

  if (country.series.publicDebt['2026'] === null) {
    return <section className="no-data-panel"><FileText size={24} /><h2>Paper Studio needs a general-government debt series</h2><p>{country.name} remains available in the sector atlas and outlook, but no scenario note is generated without its core debt input.</p></section>
  }

  return (
    <div className="paper-page">
      <section className="page-intro page-intro--split">
        <div><span className="section-label">Paper studio</span><h1>From an interactive assumption to a reproducible research note.</h1></div>
        <p>The text, figure, tables and files below are generated from the active scenario. They preserve uncertainty, source definitions and negative results rather than converting scenario arithmetic into causal claims.</p>
      </section>

      <section className="paper-export-bar">
        <button className="button button--primary" onClick={downloadBundle}><Package size={16} />Research bundle</button>
        <button className="button button--quiet" onClick={downloadLatex}><FileCode2 size={16} />LaTeX</button>
        <button className="button button--quiet" onClick={downloadBibtex}><BookOpen size={16} />BibTeX</button>
        <button className="button button--quiet" onClick={downloadFigure}><Image size={16} />PNG figure</button>
        <button className="button button--quiet" onClick={() => window.print()}><Printer size={16} />Print / PDF</button>
      </section>
      {status && <div className="sync-message" role="status"><Check size={14} />{status}</div>}

      <div className="paper-layout">
        <article className="paper-document">
          <header className="paper-title"><span>DEBTSCOPE · REPRODUCIBLE SCENARIO NOTE</span><h2>Hidden liabilities, sectoral balance sheets and debt dynamics in {country.name}</h2><p>Data snapshot {snapshot.metadata.generatedAt.slice(0, 10)} · seed {config.seed} · horizon {2026 + config.horizon}</p></header>
          <section><h3>Abstract</h3><p>{abstract}</p></section>
          <section><h3>Research questions</h3><ol>
            <li>How does the debt trajectory change when recognition of an existing but unreported liability is treated as an information shock?</li>
            <li>How sensitive is the path to interest–growth differentials, FX valuation, contingent liabilities and a bounded fiscal response?</li>
            <li>Do observed public and private balance sheets leverage together, or display descriptive sectoral substitution?</li>
          </ol></section>
          <section className="paper-results"><h3>Headline results</h3><div className="paper-result-grid"><div><span>Deterministic endpoint</span><strong>{result.finalDebt.toFixed(1)}%</strong></div><div><span>Unshocked baseline</span><strong>{result.baselineFinal.toFixed(1)}%</strong></div><div><span>{config.volatility === 'off' ? 'Stochastic mode' : 'Stochastic median'}</span><strong>{config.volatility === 'off' ? 'Disabled' : `${result.finalMedian.toFixed(1)}%`}</strong></div><div><span>10–90% range</span><strong>{config.volatility === 'off' ? 'Not generated' : `${result.finalP10.toFixed(1)}–${result.finalP90.toFixed(1)}%`}</strong></div></div></section>
          <section><h3>Figure 1 · Historical and simulated debt paths</h3><DebtChart path={result.path} history={history} config={config} actualRevealYear={result.actualRevealYear} chartId="paper-timeline" compact /></section>
          <section><h3>Interpretation and limitations</h3><p>The difference between the scenario and baseline is conditional on the selected assumptions and does not identify the effect of hidden debt in the data-generating process. Stress-linked revelation is motivated by evidence that liabilities often surface during downturns. Fiscal fatigue is represented by a user-defined primary-balance ceiling, not an estimated country threshold. Sectoral substitution quadrants and correlations are descriptive only.</p></section>
        </article>

        <aside className="paper-sidebar">
          <section><span className="section-label">Reproducibility checklist</span><h3>What travels with the note</h3><ul className="check-list"><li><Check size={14} />Exact country and assumptions</li><li><Check size={14} />Seeded 500-path ensemble</li><li><Check size={14} />Annual baseline, scenario and quantiles</li><li><Check size={14} />Source vintage and indicator codes</li><li><Check size={14} />Detailed sector and creditor series</li><li><Check size={14} />Explicit non-causal interpretation</li></ul></section>
          <section><span className="section-label">Innovative but bounded lenses</span><h3>Four ways to extend a conventional DSA</h3><div className="lens-list"><div><strong>Information shock</strong><p>Reveal hidden debt on the first stress trigger or fallback year, including path-specific stochastic timing.</p></div><div><strong>Fiscal fatigue</strong><p>Bound the Bohn-style response rather than assuming unlimited linear adjustment.</p></div><div><strong>Sector migration</strong><p>Measure joint public/private changes before interpreting sovereign risk in isolation.</p></div><div><strong>Exposure weighting</strong><p>Separate full contingent exposure from probability-weighted exposure without changing the full-shock path.</p></div></div></section>
        </aside>
      </div>

      <section className="provenance-section">
        <div className="panel-heading"><div><FileText size={20} /><span className="section-label">Data appendix</span><h2>Indicator registry and provenance</h2></div><span className="unit-note">Nulls retained · no hidden imputation</span></div>
        <div className="table-scroll provenance-table"><table className="data-table"><thead><tr><th>Application field</th><th>Source</th><th>Official indicator code</th><th>Unit / access</th></tr></thead><tbody>{Object.entries(snapshot.metadata.indicatorRegistry).map(([field, source]) => <tr key={field}><td><code>{field}</code></td><td>{source.source}</td><td><code>{source.code}</code></td><td>{source.unit ?? 'Ratio, growth or currency units as defined by source'}</td></tr>)}</tbody></table></div>
      </section>

      <section className="paper-references"><span className="section-label">Selected scientific anchors</span><h2>Research used to frame the experiments</h2><div>{researchSources.slice(0, 8).map((source) => <a key={source.title} href={source.url} target="_blank" rel="noreferrer"><span>{source.type} · {source.year}</span><strong>{source.title}</strong><p>{source.finding}</p><ArrowDownToLine size={15} /></a>)}</div></section>
    </div>
  )
}
