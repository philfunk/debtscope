import { expect, test } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import JSZip from 'jszip'

test('desktop scenario workflow, exports, sharing and research views', async ({ page }) => {
  const errors: string[] = []
  const missing: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('response', (response) => { if (response.status() === 404) missing.push(response.url()) })
  await mkdir('verification', { recursive: true })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /See the debt you count/ })).toBeVisible()
  await expect(page.locator('#country-select')).toHaveValue('USA')
  const initial = await page.locator('.metric--lead strong').innerText()
  await page.getByRole('button', { name: 'Stress', exact: true }).click()
  await expect(page.locator('#volatility-select')).toHaveValue('high')
  await expect(page.locator('#revelation-mode')).toHaveValue('stress')
  const stressed = await page.locator('.metric--lead strong').innerText()
  expect(stressed).not.toBe(initial)
  await page.screenshot({ path: 'verification/desktop-simulator.png', fullPage: true })

  await page.getByRole('button', { name: 'Data', exact: true }).click()
  await expect(page.locator('.data-table tbody tr')).toHaveCount(16)
  const csvPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV', exact: true }).click()
  const csv = await csvPromise
  const csvText = await readFile((await csv.path())!, 'utf8')
  expect(csvText).toContain('year,baseline_debt_pct_gdp,scenario_debt_pct_gdp')
  expect(csvText.trim().split('\n')).toHaveLength(17)

  const jsonPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Scenario', exact: true }).click()
  const json = await jsonPromise
  expect(JSON.parse(await readFile((await json.path())!, 'utf8')).country).toBe('USA')

  await page.getByRole('button', { name: 'Share', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible()
  const sharedUrl = await page.evaluate(() => navigator.clipboard.readText())
  expect(sharedUrl).toContain('#scenario=')
  await page.goto(sharedUrl)
  await expect(page.locator('#volatility-select')).toHaveValue('high')

  await page.getByRole('button', { name: 'Sector atlas', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Debt looks different/ })).toBeVisible()
  await page.screenshot({ path: 'verification/desktop-compare.png', fullPage: true })
  await page.locator('.row-action').first().click()
  await expect(page.locator('.simulator-layout')).toBeVisible()

  await page.getByRole('button', { name: 'Evidence', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Every layer has a definition/ })).toBeVisible()
  await page.getByRole('button', { name: 'Peer-reviewed', exact: true }).click()
  await expect(page.locator('.research-item')).toHaveCount(8)
  await expect(page.locator('.framework-card')).toHaveCount(6)
  await page.screenshot({ path: 'verification/desktop-research.png', fullPage: true })
  expect(errors).toEqual([])
  expect(missing).toEqual([])
})

test('sector atlas preserves detailed series and downloads source-aligned data', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sector atlas', exact: true }).click()
  await page.getByLabel('Sector atlas economy').selectOption('ZMB')
  await expect(page.locator('.perimeter-grid button')).toHaveCount(4)
  await expect(page.locator('.sector-timeline-chart svg')).toBeVisible()
  await expect(page.locator('.creditor-list')).toContainText('Multilateral')
  await expect(page.locator('.migration-panel')).toContainText('Descriptive Pearson r')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Sector CSV', exact: true }).click()
  const download = await downloadPromise
  const content = await readFile((await download.path())!, 'utf8')
  expect(content).toContain('ppgMultilateral')
  expect(content).toContain('gddNonfinancialPublic')
  expect(content.trim().split('\n')).toHaveLength(18)
})

test('institutional presets and fiscal-gap cross-checks respond to assumptions', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Productivity', exact: true }).click()
  await expect(page.getByLabel('GDP inflation proxy', { exact: true })).toHaveValue('2')
  await expect(page.locator('.institutional-panel')).toContainText('GFN proxy')
  await page.locator('summary').filter({ hasText: 'Institutional cross-checks' }).click()
  await page.getByLabel('Average debt maturity', { exact: true }).fill('10')
  await page.getByLabel('S1 target year', { exact: true }).fill('2031')
  await page.getByLabel('Annual ageing-cost assumption', { exact: true }).fill('1')
  await expect(page.locator('.institutional-panel')).toContainText('S1-style adjustment · 2031')
  await expect(page.locator('.institutional-panel')).toContainText('S2-style long-term adjustment')
})

test('paper studio exports LaTeX, BibTeX and a complete research bundle', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Paper studio', exact: true }).click()
  await expect(page.locator('.paper-document')).toContainText(/reproducible scenario note/i)
  await expect(page.locator('.provenance-table tbody tr')).toHaveCount(34)
  await page.screenshot({ path: 'verification/desktop-paper.png', fullPage: true })

  const latexPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'LaTeX', exact: true }).click()
  const latex = await latexPromise
  const latexText = await readFile((await latex.path())!, 'utf8')
  expect(latexText).toContain('\\documentclass[11pt]{article}')
  expect(latexText).toContain('500 seeded paths')

  const bundlePromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: 'Research bundle', exact: true }).click()
  const bundle = await bundlePromise
  const zip = await JSZip.loadAsync(await readFile((await bundle.path())!))
  const names = Object.keys(zip.files)
  expect(names).toContain('references.bib')
  expect(names).toContain('scenario-path.csv')
  expect(names).toContain('sectoral-data.csv')
  expect(names).toContain('outlook-series.csv')
  expect(names).toContain('outlook-analysis.json')
  expect(names).toContain('scenario-config.json')
  expect(names).toContain('data-provenance.json')
  expect(names).toContain('debtscope-figure.png')
  expect(names).toContain('debtscope-usa-note.tex')
  const png = await zip.file('debtscope-figure.png')!.async('uint8array')
  expect(png.length).toBeGreaterThan(10_000)
  expect(errors).toEqual([])
})

test('outlook covers 90 economies with fiscal, investment and risk analytics', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Outlook', exact: true }).click()
  await expect(page.locator('.outlook-page')).toContainText('90 economies')
  await expect(page.locator('.attractiveness-panel')).toContainText('Investment conditions')
  await expect(page.locator('.fiscal-capacity-grid article')).toHaveCount(4)
  await expect(page.locator('.outlook-timeline-panel svg')).toBeVisible()
  await page.getByRole('button', { name: 'Europe', exact: true }).click()
  await expect(page.locator('.outlook-table tbody tr')).toHaveCount(46)
  await page.getByRole('button', { name: 'G20', exact: true }).click()
  await expect(page.locator('.outlook-table tbody tr')).toHaveCount(19)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download comparison', exact: true }).click()
  const download = await downloadPromise
  const content = await readFile((await download.path())!, 'utf8')
  expect(content).toContain('analytical_score')
  expect(content).toContain('rd_pct_gdp')
  expect(content.trim().split('\n')).toHaveLength(20)
  await page.locator('#outlook-country').selectOption('FRA')
  await expect(page.locator('.fiscal-capacity-grid')).toContainText('Tax revenue')
  await page.screenshot({ path: 'verification/desktop-outlook.png', fullPage: true })
})

test('missing core debt never produces a substitute simulation', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sector atlas', exact: true }).click()
  await page.getByLabel('Sector atlas economy').selectOption('MCO')
  await page.getByRole('button', { name: 'Simulator', exact: true }).click()
  await expect(page.locator('.no-data-panel')).toContainText('No 2026 general-government debt series')
  await expect(page.locator('.metrics-grid')).toHaveCount(0)
  await page.getByRole('button', { name: 'Paper studio', exact: true }).click()
  await expect(page.locator('.no-data-panel')).toContainText('needs a general-government debt series')
})

test('mobile layout has no page-level horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(page.locator('#country-select')).toBeVisible()
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width)
  await page.screenshot({ path: 'verification/mobile-simulator.png', fullPage: true })
  await page.getByRole('button', { name: 'Sector atlas', exact: true }).click()
  await expect(page.locator('.compare-page')).toBeVisible()
  const compareDimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
  expect(compareDimensions.scroll).toBeLessThanOrEqual(compareDimensions.width)
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible()
  await page.waitForTimeout(450)
  await page.screenshot({ path: 'verification/mobile-compare.png', fullPage: true })
})

test('all target breakpoints remain contained', async ({ page }) => {
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
    expect(dimensions.scroll, `simulator at ${width}px`).toBeLessThanOrEqual(dimensions.width)
    await page.getByRole('button', { name: 'Sector atlas', exact: true }).click()
    const compare = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
    expect(compare.scroll, `compare at ${width}px`).toBeLessThanOrEqual(compare.width)
    await page.getByRole('button', { name: 'Outlook', exact: true }).click()
    const outlook = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
    expect(outlook.scroll, `outlook at ${width}px`).toBeLessThanOrEqual(outlook.width)
    await page.getByRole('button', { name: 'Paper studio', exact: true }).click()
    const paper = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
    expect(paper.scroll, `paper at ${width}px`).toBeLessThanOrEqual(paper.width)
  }
})

test('initial payload stays within the performance budget', async ({ page }) => {
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const metrics = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
    return {
      requests: resources.length,
      transferredKb: Math.round(resources.reduce((sum, resource) => sum + resource.transferSize, 0) / 1024),
      domContentLoadedMs: Math.round(performance.getEntriesByType('navigation').map((entry) => (entry as PerformanceNavigationTiming).domContentLoadedEventEnd)[0]),
    }
  })
  console.log('performance', JSON.stringify(metrics))
  expect(metrics.requests).toBeLessThan(40)
  expect(metrics.transferredKb).toBeLessThan(2048)
})

test('IMF synchronization succeeds or visibly preserves snapshot fallback', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sync latest IMF' }).click()
  await expect(page.locator('.sync-message')).toBeVisible({ timeout: 30_000 })
  expect((await page.locator('.sync-message').innerText()).length).toBeGreaterThan(20)
})
