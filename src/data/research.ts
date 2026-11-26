export interface ResearchSource {
  authors: string
  year: number
  title: string
  outlet: string
  type: 'Peer-reviewed' | 'Working paper' | 'Institutional'
  finding: string
  url: string
  doi?: string
}

export const researchSources: ResearchSource[] = [
  {
    authors: 'Horn, Reinhart & Trebesch',
    year: 2021,
    title: "China's overseas lending",
    outlet: 'Journal of International Economics 133, 103539',
    type: 'Peer-reviewed',
    finding: 'A loan-level consensus database finds that about half of Chinese official lending to developing countries was absent from widely used official debt statistics in the study sample.',
    url: 'https://doi.org/10.1016/j.jinteco.2021.103539',
    doi: '10.1016/j.jinteco.2021.103539',
  },
  {
    authors: 'Horn, Reinhart & Trebesch',
    year: 2022,
    title: 'Hidden Defaults',
    outlet: 'AEA Papers and Proceedings 112, 531–535',
    type: 'Peer-reviewed',
    finding: 'Documents “hidden defaults” and shows why creditor-side and debtor-side records can give incomplete pictures of sovereign distress.',
    url: 'https://doi.org/10.1257/pandp.20221002',
    doi: '10.1257/pandp.20221002',
  },
  {
    authors: 'Bohn',
    year: 1998,
    title: 'The Behavior of U.S. Public Debt and Deficits',
    outlet: 'Quarterly Journal of Economics 113(3), 949–963',
    type: 'Peer-reviewed',
    finding: 'Establishes the fiscal-reaction approach: a primary surplus that responds positively to lagged debt can satisfy a sustainability condition.',
    url: 'https://doi.org/10.1162/003355398555793',
    doi: '10.1162/003355398555793',
  },
  {
    authors: 'Moreno Badia, Gamboa Arbelaez & Xiang',
    year: 2022,
    title: 'Debt Dynamics in Emerging and Developing Economies: Is R − G a Red Herring?',
    outlet: 'Journal of Globalization and Development 13(2), 269–304',
    type: 'Peer-reviewed',
    finding: 'Finds that favorable interest–growth differentials can be overwhelmed by persistent deficits, FX valuation effects and contingent liabilities around crises.',
    url: 'https://doi.org/10.1515/jgd-2021-0050',
    doi: '10.1515/jgd-2021-0050',
  },
  {
    authors: 'Celasun, Debrun & Ostry',
    year: 2006,
    title: 'Primary Surplus Behavior and Risks to Fiscal Sustainability in Emerging Market Countries: A “Fan-Chart” Approach',
    outlet: 'IMF Staff Papers 53(3), 401–425',
    type: 'Peer-reviewed',
    finding: 'Develops stochastic fan charts that combine macroeconomic uncertainty with an estimated fiscal reaction function.',
    url: 'https://doi.org/10.2307/30035919',
    doi: '10.2307/30035919',
  },
  {
    authors: 'Gelpern, Horn, Morris, Parks & Trebesch',
    year: 2023,
    title: 'How China Lends: A Rare Look into 100 Debt Contracts with Foreign Governments',
    outlet: 'Economic Policy 38(114), 345–416',
    type: 'Peer-reviewed',
    finding: 'Analyzes contract terms, confidentiality and collateral arrangements that shape transparency and restructuring risks.',
    url: 'https://doi.org/10.1093/epolic/eiac054',
    doi: '10.1093/epolic/eiac054',
  },
  {
    authors: 'Horn, Mihalyi, Nickol & Sosa-Padilla',
    year: 2024,
    title: 'Hidden Debt Revelations',
    outlet: 'NBER Working Paper 32947; updated Kiel Working Paper 2326 (2026)',
    type: 'Working paper',
    finding: 'Tracks 119 statistical vintages and finds average upward debt revisions of roughly 1% of GDP; revelations often coincide with crises and defaults.',
    url: 'https://www.nber.org/papers/w32947',
  },
  {
    authors: 'Horn, Mihalyi, Nickol & Sosa-Padilla',
    year: 2025,
    title: 'Hidden sovereign debt in developing countries',
    outlet: 'UNU-WIDER Background Note',
    type: 'Institutional',
    finding: 'Reports average underreporting of 1.4% of GDP in low-income countries and 0.4% in high-income countries, motivating—not estimating—the app’s income-group defaults.',
    url: 'https://www.wider.unu.edu/publication/hidden-sovereign-debt-developing-countries',
  },
  {
    authors: 'Ghosh, Kim, Mendoza, Ostry & Qureshi',
    year: 2013,
    title: 'Fiscal Fatigue, Fiscal Space and Debt Sustainability in Advanced Economies',
    outlet: 'The Economic Journal 123(566), F4–F30',
    type: 'Peer-reviewed',
    finding: 'Shows how fiscal responses can weaken beyond high debt levels, motivating the optional—not country-estimated—primary-balance fatigue cap.',
    url: 'https://doi.org/10.1111/ecoj.12010',
    doi: '10.1111/ecoj.12010',
  },
  {
    authors: 'Acharya, Drechsler & Schnabl',
    year: 2014,
    title: 'A Pyrrhic Victory? Bank Bailouts and Sovereign Credit Risk',
    outlet: 'Journal of Finance 69(6), 2689–2739',
    type: 'Peer-reviewed',
    finding: 'Documents a sovereign–bank feedback loop, supporting analysis of contingent liabilities and sectoral interconnections rather than sovereign-only risk.',
    url: 'https://doi.org/10.1111/jofi.12206',
    doi: '10.1111/jofi.12206',
  },
  {
    authors: 'Eskimez, Lee & Ruch',
    year: 2026,
    title: 'Sovereign Risk Repricing after Hidden-Debt Revelations',
    outlet: 'World Bank Policy Research Working Paper 11462',
    type: 'Working paper',
    finding: 'Across seven episodes, finds persistent post-revelation spread increases; the small sample is suggestive and is not converted mechanically into DebtScope interest assumptions.',
    url: 'https://ideas.repec.org/p/wbk/wbrwps/11462.html',
  },
  {
    authors: 'International Monetary Fund',
    year: 2022,
    title: 'Staff Guidance Note on the Sovereign Risk and Debt Sustainability Framework for Market Access Countries',
    outlet: 'IMF Policy Paper 2022/039',
    type: 'Institutional',
    finding: 'Provides the debt-dynamics architecture, stock-flow adjustments, contingent-liability stress tests and stochastic fan-chart approach used as methodological references.',
    url: 'https://www.elibrary.imf.org/view/journals/007/2022/039/article-A001-en.xml',
  },
]
