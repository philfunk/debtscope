export interface Framework {
  institution: string
  title: string
  year: number
  principles: string[]
  implementation: string
  limitation: string
  url: string
}

export const frameworks: Framework[] = [
  {
    institution: 'IMF & World Bank',
    title: 'Market-access and low-income-country debt sustainability frameworks',
    year: 2022,
    principles: ['Debt-stock and gross-financing-need analysis', 'Primary deficits, debt service and amortization', 'Contingent liabilities, stock-flow adjustments and fan charts'],
    implementation: 'The simulator includes the debt identity, a GFN proxy, FX and contingent shocks, seeded fan charts, PPG creditor detail and revenue burdens.',
    limitation: 'No official IMF/World Bank maturity ladder, market-access model, present-value concessionality calculation or debt-carrying-capacity classification is reproduced.',
    url: 'https://www.elibrary.imf.org/view/journals/007/2022/039/article-A001-en.xml',
  },
  {
    institution: 'European Commission',
    title: 'Debt Sustainability Monitor and S1/S2 fiscal-gap indicators',
    year: 2025,
    principles: ['S1 debt-reduction effort toward 60% of GDP', 'S2 long-term debt stabilization', 'Ageing costs, debt structure, deterministic and stochastic projections'],
    implementation: 'Users set target debt/year and an annual ageing-cost assumption. The app reports S1/S2-style adjustments, not just the debt-stabilizing primary balance.',
    limitation: 'The indicators are simplified constant-assumption cross-checks. They do not use structural primary balances, country fiscal semi-elasticities, the Ageing Report, EC decision trees or official S0/S1/S2 classifications.',
    url: 'https://economy-finance.ec.europa.eu/publications/debt-sustainability-monitor-2025_en',
  },
  {
    institution: 'OECD',
    title: 'Long-term fiscal scenarios and ageing-related expenditure',
    year: 2026,
    principles: ['Long-term nominal growth and interest assumptions', 'Primary-balance paths', 'Explicit ageing-cost scenarios and reform comparisons'],
    implementation: 'The S2-style lens allows annual ageing costs and alternative growth, interest and primary-balance paths to be changed independently.',
    limitation: 'The app does not reproduce the OECD Long-Term Model, country reform elasticities or demographic projections. OECD examples inform structure, not parameter values.',
    url: 'https://www.oecd.org/en/publications/oecd-economic-surveys-portugal-2026_025b3445-en/full-report/strengthening-fiscal-policy-and-long-term-growth_0e777c26.html',
  },
  {
    institution: 'Bank for International Settlements',
    title: 'Credit to the non-financial sector and sectoral balance sheets',
    year: 2025,
    principles: ['Consistent non-financial-sector credit concepts', 'General government, household and non-financial corporate perimeters', 'Cross-sector composition rather than sovereign-only analysis'],
    implementation: 'The sector atlas keeps public and private perimeters separate and compares debt migration across government, households and corporations.',
    limitation: 'DebtScope uses the IMF GDD as its sectoral source in this version; BIS methodology is a conceptual cross-check, not a second dataset feed.',
    url: 'https://data.bis.org/topics/TOTAL_CREDIT',
  },
  {
    institution: 'McKinsey Global Institute',
    title: 'Out of balance: What’s next for growth, wealth, and debt?',
    year: 2025,
    principles: ['Multiple long-term balance-sheet scenarios', 'Balance-sheet reset versus productivity acceleration', 'Growth outpacing debt and asset-value growth as a healthier adjustment channel'],
    implementation: 'The productivity preset raises growth while keeping inflation, rates and fiscal assumptions independently editable; the stress preset explores reset-like downside dynamics and hidden-debt revelations.',
    limitation: 'Presets are illustrative narratives, not MGI-calibrated forecasts. DebtScope models public debt/GDP, not MGI’s full global wealth-and-asset balance sheet.',
    url: 'https://www.mckinsey.com/mgi/our-research/out-of-balance-whats-next-for-growth-wealth-and-debt',
  },
  {
    institution: 'McKinsey on Finance',
    title: 'Target debt levels, downside cash-flow scenarios and interest coverage',
    year: 2011,
    principles: ['Base and downside scenarios', 'Interest-coverage and financing cushions', 'Stochastic simulation when cash-flow uncertainty matters'],
    implementation: 'The app shows net interest/revenue, scenario thresholds, stochastic bands and explicit contingent liabilities as resilience checks.',
    limitation: 'Corporate EBITA/cash-flow coverage and target capital structures are not imposed mechanically on sovereigns. This is an analogy for resilience analysis, not a sovereign-rating model.',
    url: 'https://www.mckinsey.com/~/media/mckinsey/dotcom/client_service/corporate%20finance/mof/pdf%20issues/mof_issue_40_summer%2011.pdf',
  },
]
