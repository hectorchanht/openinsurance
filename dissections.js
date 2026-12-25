/* OpenInsurance content pack — the eight seed dissections (step 1), two real-data dissections (step 5), one (step 6), one money-flows dissection (step 7; extended in step 8 with what commission costs in total) one on how often policies lapse (step 9) and one on what a lapse costs (step 10), one on what comes back as claims (step 11) one on where the rest goes (step 12) one on what happens if the insurer fails (step 13) and one on bonuses promised and paid (step 14) and one on switching policies (step 15) and one on borrowing against a policy (step 16) and one on premium financing (step 17) and one on keeping cover when money is tight (step 18).
 * One file: the data (single public source of the published dissections), the rules, the renderer.
 * Rules (test.js fails if any breaks):
 *  - Education, never advice, never sales: no product links with tracking/affiliate params, no "buy now".
 *  - Every number wears a truth label. Prose (question, gist, body, deeper) carries no % / HK$ / US$ / C$;
 *    numbers live only in labelled figures.
 *  - official / market / reported figures cite a source on the same dissection; official figures cite an
 *    official source (government, law text, or the body itself stating its own rules).
 *  - unverified figures cite nothing and are listed again, whole, in "Not verified".
 *  - Every source is https on an allow-listed host for its kind; every dissection carries a `checked`
 *    date and is not rendered once older than 365 days (CI turns red weekly).
 *  - EN and 繁中 both present, same number of points.
 * Plain script, no build, no deps. Exposes window.OpenInsuranceDissections and module.exports for tests.
 */
(function (root) {
  'use strict';

  var REVIEW_DAYS = 365;

  var LABELS = {
    official:     { en: 'Official / primary', zh: '官方／一手', cls: 't-official',
                    hint: { en: 'A government, a law text, or the body itself stating its own rules.', zh: '政府、法例原文，或者機構自己講自己嘅規則。' } },
    market:       { en: 'Market example', zh: '市場實例', cls: 't-market',
                    hint: { en: 'A real product or quote. Varies by company and year. An example, never a recommendation.', zh: '真實產品或報價，逐間公司、逐年唔同。係例子，唔係推介。' } },
    reported:     { en: 'Reported', zh: '轉述', cls: 't-reported',
                    hint: { en: 'A primary figure we could only read second-hand.', zh: '一手數字，但我哋只能夠經第二手讀到。' } },
    illustrative: { en: 'Teaching example', zh: '教學示範', cls: 't-illustrative',
                    hint: { en: 'Made-up numbers that show the method. Not data.', zh: '為咗示範計法而編嘅數字，唔係數據。' } },
    unverified:   { en: 'Not verified', zh: '未核實', cls: 't-unverified',
                    hint: { en: 'A common saying. No primary source found — do not quote it as fact.', zh: '坊間講法，搵唔到一手來源——唔好當事實引用。' } }
  };

  var JURS = {
    general: { en: 'General', zh: '通用' },
    hk:      { en: 'Hong Kong', zh: '香港' },
    ab:      { en: 'Alberta, Canada', zh: 'Alberta・加拿大' }
  };

  // Allowed hosts per source kind (subdomains count).
  var SOURCE_HOSTS = {
    official: ['ird.gov.hk', 'vhis.gov.hk', 'canada.ca', 'kings-printer.alberta.ca', 'icb.org.hk',
               'censtatd.gov.hk', 'statcan.gc.ca', 'ha.org.hk', 'olhi-oap.ca',
               'healthbureau.gov.hk', 'cihi.ca', 'alberta.ca', 'ccir-ccrra.org', 'data.gov.hk',
               'elegislation.gov.hk', 'fstb.gov.hk', 'policyaddress.gov.hk', 'osfi-bsif.gc.ca',
               'assuris.ca', 'justice.gc.ca', 'hkma.gov.hk', 'info.gov.hk', 'labour.gov.hk', 'swd.gov.hk', 'mpfa.org.hk', 'hcv.gov.hk', 'fhs.gov.hk', 'dh.gov.hk', 'wcb.ab.ca', 'cmhc-schl.gc.ca', 'ifec.org.hk', 'chp.gov.hk', 'legco.gov.hk', 'hkfi.org.hk', 'judiciary.hk', 'albertacourts.ca', 'abcouncil.ab.ca', 'pcpd.org.hk', 'priv.gc.ca', 'consumer.org.hk', 'cso.gov.hk', 'albertahealthservices.ca', 'eoc.org.hk', 'hkreform.gov.hk', 'adultguardianship.org.hk', 'td.gov.hk', 'mibhk.com.hk', 'immd.gov.hk', 'travel.gc.ca'],
    market:   ['bowtie.com.hk', 'policygenius.com', 'policyme.com', 'hangseng.com', 'soa.org', 'chubb.com', 'chbank.com', 'empire.ca', 'aia.com.hk', 'equitable.ca', 'canadalife.com', 'sunlife.com.hk', 'hklife.com.hk',
               'hsbc.com.hk', 'asia.ccb.com', 'td.com', 'equitablebank.ca', 'cigna.com.hk', 'clhia.ca', 'msig.com.hk', 'policyadvisor.com', 'yflife.com', 'mib.com', 'fwd.com.hk', 'cigna.com', '10life.com', 'prudential.com.hk', 'tdinsurance.com', 'qbe.com'],
    reported: ['alea.care', 'dlapiper.com', 'hsbc.com.hk', 'milliman.com', 'globalprivatebanker.net', 'insurance-portal.ca', 'clic.org.hk']
  };

  var S = {
    fcacHow:  { url: 'https://www.canada.ca/en/financial-consumer-agency/services/insurance/determining-insurance-needs.html', kind: 'official', title: 'Financial Consumer Agency of Canada — How insurance works' },
    fcacLife: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/insurance/life.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Life insurance' },
    pg:       { url: 'https://www.policygenius.com/life-insurance/term-vs-whole-life-insurance/', kind: 'market', title: 'Policygenius — Term vs whole life insurance (US quotes, rates as of 1 Oct 2024)' },
    vhisStd:  { url: 'https://www.vhis.gov.hk/en/consumer_corner/standard-plan.html', kind: 'official', title: 'Voluntary Health Insurance Scheme (Health Bureau) — Standard Plan' },
    vhisTpl:  { url: 'https://www.vhis.gov.hk/doc/en/information_centre/e_standard_plan_template.pdf', kind: 'official', title: 'VHIS — Standard Plan Policy Template (terms and benefits)' },
    vhisQa:   { url: 'https://www.vhis.gov.hk/doc/en/information_centre/e_eLeaflet12.pdf', kind: 'official', title: 'VHIS — Q&As on the VHIS Benefit Coverage (leaflet, Feb 2024)' },
    alea:     { url: 'https://alea.care/blog/why-is-medical-inflation-going-through-the-roof', kind: 'reported', title: 'Alea — reporting WTW Global Medical Trends Survey figures for Hong Kong' },
    bowtie:   { url: 'https://www.bowtie.com.hk/en/insurance/critical-illness', kind: 'market', title: 'Bowtie — critical illness product page (Hong Kong)' },
    abAct:    { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer) — ss. 652, 653, 660, 666' },
    icb:      { url: 'https://www.icb.org.hk/en/faq.html', kind: 'official', title: 'Insurance Complaints Bureau (Hong Kong) — FAQ' },
    ird:      { url: 'https://www.ird.gov.hk/eng/tax/edu.htm', kind: 'official', title: 'Inland Revenue Department (Hong Kong) — Estate duty' },
    // roadmap step 5: real data (read 2026-12-07)
    csdLife:  { url: 'https://www.censtatd.gov.hk/en/web_table.html?id=115-01021', kind: 'official', title: 'Census and Statistics Department (Hong Kong) — table 115-01021, Hong Kong life tables (2025)' },
    scLife:   { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1310011401', kind: 'official', title: 'Statistics Canada — table 13-10-0114-01, complete life table, three-year estimates (Alberta, 2022–2024)' },
    hkcar:    { url: 'https://www3.ha.org.hk/cancereg/pdf/factsheet/2024/all_2024.pdf', kind: 'official', title: 'Hong Kong Cancer Registry, Hospital Authority (statutory body) — Cancer of all sites in 2024 (Aug 2026)' },
    scCancer: { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1310011101', kind: 'official', title: 'Statistics Canada — table 13-10-0111-01, new cases of primary cancer by age group and sex (Alberta, 2023)' },
    btYearly: { url: 'https://www.bowtie.com.hk/assets/product/term-life/Premium-Schedule-Term-Life-$1,000,000-03.pdf', kind: 'market', title: 'Bowtie — Standard Monthly Premium Schedule, Term Life (yearly renewable), HK$1,000,000 sum insured (dated 4 Sep 2024)' },
    btLevel:  { url: 'https://www.bowtie.com.hk/assets/product/level-term-life/Premium-Schedule-Level-Term-Life-$1,000,000-01.pdf', kind: 'market', title: 'Bowtie — Standard Monthly Premium Schedule, Term Life 5/10/20 Year Plan, HK$1,000,000 sum insured (dated 7 Jul 2026)' },
    policyme: { url: 'https://www.policyme.com/term-life-insurance/age', kind: 'market', title: 'PolicyMe — term life insurance rates by age (Canada; page updated 3 Dec 2026)' },
    // roadmap step 6: real data, part 2 (read 2026-12-07)
    icbAr:    { url: 'https://www.icb.org.hk/files/ar_2025_26.pdf', kind: 'official', title: 'Insurance Complaints Bureau (Hong Kong) — Annual Report 2025-2026: statistics for 1 Jan to 31 Dec 2025 (Tables 1–3) and its 2025 survey of member insurers' },
    olhiAr:   { url: 'https://olhi-oap.ca/wp-content/uploads/2026/09/OLHI-2026-Annual-Report.pdf', kind: 'official', title: 'OmbudService for Life and Health Insurance (OLHI, Canada) — 2026 Annual Report, year ended 31 Mar 2026: complaints by product and by company function' },
    csdCpi:   { url: 'https://www.censtatd.gov.hk/en/web_table.html?id=510-60003', kind: 'official', title: 'Census and Statistics Department (Hong Kong) — table 510-60003, Consumer Price Indices at COICOP division level (Oct 2019 – Sep 2020 = 100)' },
    dha:      { url: 'https://www.healthbureau.gov.hk/statistics/en/dha.htm', kind: 'official', title: 'Health Bureau (Hong Kong) — Domestic Health Accounts, Tables 1 and 2 (2024/25 provisional; released 13 Nov 2026)' },
    scCpi:    { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810000501', kind: 'official', title: 'Statistics Canada — table 18-10-0005-01, Consumer Price Index, annual average (Alberta, health care and all-items, 2002 = 100)' },
    cihi:     { url: 'https://www.cihi.ca/sites/default/files/document/health-expenditure-data-in-brief-2026-en.pdf', kind: 'official', title: 'Canadian Institute for Health Information (set up and funded by Canada’s federal, provincial and territorial governments) — Health Expenditure Data in Brief, November 2026' },
    // roadmap step 7: money flows (read 2026-12-08)
    dlaIa:    { url: 'https://www.dlapiper.com/en/insights/publications/2025/08/hong-kong-insurance-authority-issues-practice-note', kind: 'reported', title: 'DLA Piper (law firm, 11 Aug 2025) — reporting the Hong Kong Insurance Authority’s Practice Note on remuneration structures and commission spreading for participating policies (30 Jul 2025)' },
    abIaar:   { url: 'https://kings-printer.alberta.ca/documents/Regs/2001_122.pdf', kind: 'official', title: 'Alberta Insurance Agents and Adjusters Regulation, AR 122/2001 (King’s Printer; consolidated to AR 209/2026, current as of 30 Jul 2026) — ss. 1(d), 15(4)' },
    abForm:   { url: 'https://www.alberta.ca/system/files/custom_downloaded_images/insurance-form-life-insurance-disclosure.pdf', kind: 'official', title: 'Government of Alberta (Alberta Finance) — Life Insurance Disclosure Form, for anyone replacing a life policy' },
    ccirFtc:  { url: 'https://www.ccir-ccrra.org/Documents/View/3450', kind: 'official', title: 'Canadian Council of Insurance Regulators and Canadian Insurance Services Regulatory Organizations — Guidance: Conduct of Insurance Business and Fair Treatment of Customers (Sep 2018), ss. 6.1–6.2' },
    // roadmap step 8: money flows, part 2 — what commission costs in total (read 2026-12-08)
    scQfs:    { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3310022701', kind: 'official', title: 'Statistics Canada — table 33-10-0227-01, Quarterly Survey of Financial Statements: balance sheet and income statement by financial industry (life, health and medical insurance carriers, Canada, 2025)' },
    hsic:     { url: 'https://www.hangseng.com/content/dam/wpb/hase/hangseng-insurance/pdf/HSIC%20FY25%20Financial%20Statement%20(Signed%20and%20searchable)_accessible.pdf', kind: 'market', title: 'Hang Seng Insurance Company Limited (a Hong Kong life insurer) — audited financial statements for the year ended 31 December 2025 (auditor PwC), note 14(a), life direct participating contracts' },
    // roadmap step 9: lapse in real data (read 2026-12-08)
    iaLt:     { url: 'https://data.gov.hk/en-data/dataset/ia-ialtb-lstatsq2024q4', kind: 'official', title: 'Insurance Authority (Hong Kong) — Quarterly Release of Provisional Statistics for Long Term Business 2024 (January to December): tables LT QR (Lapse) “Direct business - Termination & Alternation”, LT QR (IF) and LT QR (NB), the IA’s own CSV files read byte for byte from the Hong Kong government’s open-data archive (data.gov.hk, archived 19 Sep 2025)' },
    soaShock: { url: 'https://www.soa.org/globalassets/assets/files/resources/experience-studies/2020/lapse-mort-post-level-canada.pdf', kind: 'market', title: 'Canadian Institute of Actuaries and Society of Actuaries (study by RGA Reinsurance Company, Nov 2020) — Report on the Lapse and Mortality Experience of Post-Level Premium Period Term Plans: 12 Canadian insurers, policy anniversaries 2012–2017, Tables 1 and 3' },
    // roadmap step 10: what a lapse costs (read 2026-12-09)
    chubbGtps: { url: 'https://www.chubb.com/content/dam/chubb-sites/chubb/hk-en/pdf/ua_pb_en_apr26.pdf', kind: 'market', title: 'Chubb Life Insurance Hong Kong Limited — Golden Touch Premier Saver, product brochure (April 2026, P137/PB/AGY_BKG/EN/0426/LU): worked example p. 6, surrender charge table p. 9' },
    hklWp:     { url: 'https://sportal.chbank.com/data/media/document/20260122-160604044.pdf', kind: 'market', title: 'Hong Kong Life Insurance Limited (distributed by Chong Hing Bank, its appointed licensed insurance agency) — Wealth Prestige Savings Insurance Plan, product brochure: guaranteed cash value, p. 4' },
    empireSol100: { url: 'https://www.empire.ca/sites/default/files/2023-10/Sample-Contract-Solution-100-JLTD-EN-web.pdf', kind: 'market', title: 'The Empire Life Insurance Company — sample contract, Solution 100 Joint Second Death, non-participating permanent life (contract pages current as at October 2023): data page, schedule of premiums, table of guaranteed values (pp. 1–3)' },
    abActLapse: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 643(2)(e)–(f), 651(3), 658: what a life policy must state, the period of grace, reinstatement after lapse' },
    // roadmap step 12: where the rest goes (read 2026-12-09)
    iaFin:    { url: 'https://data.gov.hk/en-data/dataset/ia-iaebs-ebsstatsq2024q4', kind: 'official', title: 'Insurance Authority (Hong Kong) — Quarterly Release of Provisional Financial Information on Insurance Industry (as at December 2024): “Provisional Statistics on Hong Kong Insurance Market - Information on Assets and Liabilities”, sheet “By Fund”, the IA’s own XLSX file read byte for byte from the Hong Kong government’s open-data archive (data.gov.hk, archived 19 Sep 2025)' },
    // roadmap step 13: if the insurer fails (read 2026-12-09)
    hkCap41:  { url: 'https://www.elegislation.gov.hk/hk/cap41', kind: 'official', title: 'Insurance Ordinance (Cap. 41), Hong Kong e-Legislation — ss. 10, 13AA, 21B, 23, 26, 27, 35, 35AA, 42, 44, 45, 46, 48 (version of 16 Nov 2026), with the Insurance (Valuation and Capital) Rules (Cap. 41R) r. 5 (version of 24 Aug 2025); text read through the Hong Kong Legal Information Institute’s copy of the same consolidated versions' },
    fstbRbc:  { url: 'https://www.fstb.gov.hk/fsb/en/business/policy_highlights/insurance-industry.html', kind: 'official', title: 'Financial Services and the Treasury Bureau (Hong Kong) — Insurance and Risk Management: the risk-based capital regime, introduced 1 July 2024' },
    ppsConc:  { url: 'https://www.fstb.gov.hk/fsb/en/publication/consult/doc/Consultation_Conclusions_PPS_Dec_2023_e.pdf', kind: 'official', title: 'Financial Services and the Treasury Bureau (Hong Kong) — Consultation Conclusions: Establishing a Policy Holders’ Protection Scheme (December 2023), paras 4.5, 4.8' },
    ppsPaper: { url: 'https://www.fstb.gov.hk/fsb/en/publication/consult/doc/Consultation_PPS_Dec_2022_e.pdf', kind: 'official', title: 'Financial Services and the Treasury Bureau (Hong Kong) — Consultation Paper: Establishing a Policy Holders’ Protection Scheme (30 December 2022), para 1.6, footnote 11, paras 5.9, 5.12' },
    pa2025:   { url: 'https://www.policyaddress.gov.hk/2025/public/pdf/supplement/supplement-full_en.pdf', kind: 'official', title: 'The Chief Executive’s 2025 Policy Address (Hong Kong) — Supplement: “Continue to take forward the legislative preparatory work for establishing a policy holders’ protection scheme” (FSTB)' },
    osfiLicat: { url: 'https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/life-insurance-capital-adequacy-test-2025-chapter-1-overview-general-requirements', kind: 'official', title: 'Office of the Superintendent of Financial Institutions (Canada) — Life Insurance Capital Adequacy Test (2025), Chapter 1, sections 1.2 and 1.5: minimum and supervisory target ratios' },
    osfiLcq:  { url: 'https://open.canada.ca/data/en/dataset/1358284b-26e7-4c69-abd8-398d3da2c270', kind: 'official', title: 'Office of the Superintendent of Financial Institutions (Canada), Open Government — Life insurance companies, LCQ (LICAT quarterly return) data: “Total Canadian Life Companies” and each Canadian life company, LICAT ratios' },
    assuris:  { url: 'https://assuris.ca/how-am-i-protected/', kind: 'official', title: 'Assuris (Canadian Life and Health Insurance Compensation Corporation, the life and health insurers’ protection body) — How am I protected? and its Memorandum of Operation, as amended and restated 20 May 2026, s. 3.02: its own coverage rules' },
    assurisMoo: { url: 'https://assuris.ca/wp-content/uploads/2024/05/Memorandum-of-Operation_Amended-and-restated-May-25-2023.pdf', kind: 'official', title: 'Assuris — Memorandum of Operation, as amended and restated 20 May 2026 (PDF), ss. 2.01, 3.02: who and what is covered, maximum protection per covered person per policy, separately for each member insurer' },
    wura:     { url: 'https://laws-lois.justice.gc.ca/eng/acts/w-11/FullText.html', kind: 'official', title: 'Winding-up and Restructuring Act, RSC 1985 c W-11 (Justice Laws, Canada) — Part III, ss. 161, 162: order of payment when an insurer is wound up, transfer or reinsurance of policies' },
    abActFail: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 57, 182, 817–819: provisional liquidator, insolvent provincial companies, compensation associations' },
    // ---- step 14: bonuses promised and paid (read 2026-12-10) ----
    aiaFr:    { url: 'https://www.aia.com.hk/en/products/further-product-information/participating-products/fulfillment-ratio', kind: 'market', title: 'AIA Hong Kong — Fulfillment ratios of participating products, reporting year 2025 (the page and the data file it reads, fulfillment-ratio.json): the insurer’s own published ratios' },
    chubbFr:  { url: 'https://www.chubb.com/content/dam/chubb-sites/chubb/hk-en/pdf/historical-fulfillment-ratios_eng_2022-v2.6.pdf', kind: 'market', title: 'Chubb Life Hong Kong — Historical Fulfillment Ratios for Participating Insurance Plans, reporting year 2022 (PDF dated 31 March 2023): the insurer’s own published ratios' },
    hsbcFr:   { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/misc/fulfullment-ratio-leaflet.pdf', kind: 'reported', title: 'HSBC Life (Hong Kong) — fulfillment ratio leaflet (PDF): an insurer’s own account of the Insurance Authority’s disclosure rule (GL16), read second-hand because ia.org.hk refuses automated reading' },
    millimanFr: { url: 'https://media.milliman.com/v1/media/edge/images/millimaninc5660-milliman6442-prod27d5-0001/media/Milliman/PDFs/2026-Articles/5-1-26_The-Milliman-Fulfillment-Ratio-Index-2026.pdf', kind: 'reported', title: 'Milliman — The Milliman Fulfillment Ratio Index, 1 May 2026 (PDF): an actuarial consultancy’s average of ten Hong Kong insurers’ own published ratios, 2017–2024' },
    icaDir:   { url: 'https://laws-lois.justice.gc.ca/eng/acts/I-11.8/page-15.html', kind: 'official', title: 'Insurance Companies Act, SC 1991 c 47 (Justice Laws, Canada, current to 29 Nov 2026) — s. 165(2)(e): the directors must set a policy for dividends and bonuses to participating policyholders' },
    icaPar:   { url: 'https://laws-lois.justice.gc.ca/eng/acts/I-11.8/page-37.html', kind: 'official', title: 'Insurance Companies Act, SC 1991 c 47 (Justice Laws, Canada, current to 29 Nov 2026) — ss. 456–464: participating accounts, the actuary’s reports, dividends declared under the dividend policy' },
    osfiE16:  { url: 'https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/participating-account-management-disclosure-participating-policyholders-adjustable-policyholders', kind: 'official', title: 'Office of the Superintendent of Financial Institutions (Canada) — Guideline E-16, Participating account management and disclosure to participating policyholders and adjustable policyholders (18 Jan 2023)' },
    abActPar: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — s. 300: dividends on participating policies of Alberta-incorporated insurers' },
    osfiLf2:  { url: 'https://open.canada.ca/data/en/dataset/1358284b-26e7-4c69-abd8-398d3da2c270', kind: 'official', title: 'Office of the Superintendent of Financial Institutions (Canada), Open Government — Life insurance companies, LF2 (Life Supervisory Quarterly Return), Total Canadian Life Companies: policyholder dividends and experience rating refunds, by province' },
    eqDsir:   { url: 'https://cdn.equitable.ca/forms/unsecured/insurance/1505.pdf', kind: 'market', title: 'Equitable Life of Canada — Dividend scale interest rate, 30-year historical performance, 1991–2020 (form 1505, 2021/02/10): the insurer’s own series' },
    eqDiv:    { url: 'https://www.equitable.ca/contact-us/dividend-information', kind: 'market', title: 'Equitable Life of Canada — Dividend information: the dividend scale for 1 July 2026 to 30 June 2027, and what an illustration is' },
    clFacts:  { url: 'https://www.canadalife.com/content/dam/canadalife/documents/insurance/par-whole-life-insurance/en/canada-life-financial-facts.pdf', kind: 'market', title: 'Canada Life — Participating life insurance financial facts, 2025 (PDF): the insurer’s own dividend scale interest rate and its averages' },
    // ---- step 15: switching policies (read 2026-12-10) ----
    hsbcRepl: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/customer-protection-declaration.pdf', kind: 'reported', title: 'HSBC Life (Hong Kong) — policy replacement pack (PDF): the Insurance Authority’s leaflet “Life Insurance Policy Replacement – What you need to know” (June 2020) and the Important Facts Statement – Policy Replacement (IFS-PR) form, as the insurer reprints them; read second-hand because ia.org.hk refuses automated reading' },
    hkmaRepl: { url: 'https://brdr.hkma.gov.hk/eng/doc-ldg/docId/getPdf/20201020-2-EN/20201020-2-EN.pdf', kind: 'official', title: 'Hong Kong Monetary Authority — circular “Life Insurance Policy Replacement” to all authorized institutions, 20 October 2020, Annex: practices observed and expected standards (it quotes the Insurance Authority’s Guideline GL27)' },
    abRepl:   { url: 'https://kings-printer.alberta.ca/documents/Regs/2001_127.pdf', kind: 'official', title: 'Alberta Replacement of Life Insurance Contracts Regulation, AR 127/2001 (King’s Printer; consolidated up to AR 27/2026) — ss. 1–10' },
    abReplDecl: { url: 'https://www.alberta.ca/system/files/custom_downloaded_images/insurance-form-life-insurance-replacement-declaration.pdf', kind: 'official', title: 'Government of Alberta — Life Insurance Replacement Declaration (form approved under AR 127/2001 s. 5, October 2010)' },
    abFpr:    { url: 'https://kings-printer.alberta.ca/documents/Regs/2001_128.pdf', kind: 'official', title: 'Alberta Fair Practices Regulation, AR 128/2001 (King’s Printer; consolidated to AR 56/2026, current as of 25 Mar 2026) — s. 4: prohibited tied selling; s. 5: right to rescind a contract of life insurance' },
    abActAssign: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — s. 670: effect of assigning a life policy, including as security' },
    // ---- step 16: borrowing against a policy (read 2026-12-10) ----
    sunHkLoan: { url: 'https://www.sunlife.com.hk/en/client-support/policy-loan-rates/', kind: 'market', title: 'Sun Life Hong Kong — Policy loan rates (page, undated, read 2026-12-10): the insurer’s own loan interest rates for automatic premium loans and policy loans' },
    hklLoan:  { url: 'https://www.hklife.com.hk/filemanager/en/25/Policy%20Loan%20Application%20Form%20PA-PLLV%20062020.pdf', kind: 'market', title: 'Hong Kong Life Insurance Limited — Policy Loan Application Form PA-PLLV (06/2020 edition, PDF): its loan terms and the rates printed as current' },
    eqLoanQa: { url: 'https://cdn.equitable.ca/forms/unsecured/insurance/Policy-loan-QA.pdf', kind: 'market', title: 'Equitable Life of Canada — Equimax participating whole life: Policy loans, Advisor Educational Series (January 2020, PDF): how its policy loans charge and add interest, and when the policy lapses' },
    iaPf26:   { url: 'https://brdr.hkma.gov.hk/eng/doc-ldg/docId/getPdf/20260818-2-EN/20260818-2-EN.pdf', kind: 'official', title: 'Insurance Authority — Observations on insurance business carried on with the use of premium financing facilities (circular, 20 August 2026, PDF on the Hong Kong Monetary Authority’s site)' },
    iaIfsPf:  { url: 'https://brdr.hkma.gov.hk/eng/doc-ldg/docId/getPdf/20220401-7-EN/20220401-7-EN.pdf', kind: 'official', title: 'Insurance Authority — Important Facts Statement – Premium Financing (IFS-PF), annex to its circular of 1 April 2022 (PDF, English and Chinese, on the Hong Kong Monetary Authority’s site)' },
    hkmaPf25: { url: 'https://brdr.hkma.gov.hk/eng/doc-ldg/docId/getPdf/20251117-1-EN/20251117-1-EN.pdf', kind: 'official', title: 'Hong Kong Monetary Authority — Observations from Review on Premium Financing Activities for Insurance Policies (circular, 19 November 2025, PDF)' },
    hkmaPfIns: { url: 'https://www.hkma.gov.hk/eng/news-and-media/insight/2024/01/20240122/', kind: 'official', title: 'Hong Kong Monetary Authority — inSight: Understand Premium Financing Before Taking Out The Loan (22 January 2024)' },
    hkmaHibor: { url: 'https://api.hkma.gov.hk/public/market-data-and-statistics/monthly-statistical-bulletin/er-ir/hk-interbank-ir-endperiod?segment=hibor.fixing&offset=0&pagesize=100&sortby=end_of_month&sortorder=desc', kind: 'official', title: 'Hong Kong Monetary Authority — Monthly Statistical Bulletin, Hong Kong interbank interest rates, end of month (HIBOR fixing, open data)' },
    gpbPf:    { url: 'https://globalprivatebanker.net/hong-kongs-insurance-regulator-flags-premium-financing-risks/', kind: 'reported', title: 'Global Private Banker — Hong Kong’s insurance regulator flags premium financing risks (August 2026)' },
    hsbcPf:   { url: 'https://www.hsbc.com.hk/wealth-financing/products/premium-financing/', kind: 'market', title: 'HSBC Hong Kong — Insurance Premium Financing (product page with its own worked example, read 2026-12-25)' },
    hsbcPfKfs: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/wealth-financing/premium-financing/key-facts-statement.pdf', kind: 'market', title: 'HSBC Hong Kong — Key Facts Statement for Insurance Premium Financing, floating rate (November 2026 edition, PDF)' },
    ccbPfKfs: { url: 'https://www.asia.ccb.com/hongkong/doc/aboutus/terms_fees/key_facts_statement_insurance_financing.pdf', kind: 'market', title: 'China Construction Bank (Asia) — Key Facts Statement for Insurance Financing Facility (May 2026 edition, PDF)' },
    itaIns:   { url: 'https://laws-lois.justice.gc.ca/eng/acts/I-3.3/section-20.html', kind: 'official', title: 'Income Tax Act (Canada), RSC 1985 c 1 (5th Supp) — s. 20(1)(e.2): premiums on life insurance used as collateral; s. 20(1)(c): interest; s. 20(2.01): 10/8 policies' },
    fcacLev:  { url: 'https://www.canada.ca/content/dam/fcac-acfc/documents/services/your-financial-toolkit/post-secondary-students/en/module-credit-debt-management-post-secondary-students.pdf', kind: 'official', title: 'Financial Consumer Agency of Canada — Your Financial Toolkit, Credit and Debt Management module (PDF)' },
    clIfa:    { url: 'https://www.canadalife.com/campaigns/large-case-support/the-immediate-financing-arrangement.html', kind: 'market', title: 'Canada Life — The immediate financing arrangement (article for advisors, undated, read 2026-12-25)' },
    tdIfa:    { url: 'https://advisors.td.com/ken.wu/mediahandler/media/313789/IFAs_EN1.pdf', kind: 'market', title: 'TD Wealth — Immediate Financing Arrangements (October 2019, PDF)' },
    eqbCsv:   { url: 'https://www.equitablebank.ca/insurance-lending-solutions', kind: 'market', title: 'Equitable Bank (Canada) — Insurance Lending Solutions: its CSV Prime Rate and notice on new applications (page, read 2026-12-25)' },
    hsbcWlp:  { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/life/wholife-protection/policy-jan18.pdf', kind: 'market', title: 'HSBC Life — WholeLife Protection Plan, product brochure (January 2018 edition, PDF): grace period, non-forfeiture options, automatic premium loan' },
    hsbcWgip: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/life/wealth-goal/2026-jun-wgip-provisions.pdf', kind: 'market', title: 'HSBC Life — HSBC Wealth Goal Insurance Plan, policy provisions (WGIP-E-V02, 2026, PDF): A7–A9 grace, lapse and reinstatement, A16 reduction of sum insured, E non-forfeiture' },
    hkmaPh:   { url: 'https://www.hkma.gov.hk/media/eng/doc/key-information/insight/20130422e1.pdf', kind: 'official', title: 'Hong Kong Monetary Authority — How can you benefit from the new Important Facts Statement? Tips for potential investors in investment-linked policies (22 April 2013, PDF)' },
    chubbIfs: { url: 'https://www.chubb.com/content/dam/chubb-sites/chubb/hk-en/pdf/nb339a_0125.pdf', kind: 'market', title: 'Chubb Life Hong Kong — Important Facts Statement and Applicant’s Declarations, Infinite – Regular Premium Investment Plan (form NB339A 01/25, PDF): item 8, premium holiday' },
    clOffset: { url: 'https://www.canadalife.com/insurance/life-insurance/permanent-life-insurance/participating-whole-life-insurance/premium-offset/i-was-on-premium-offset--but-i-got-a-notification-saying-i-have-.html', kind: 'market', title: 'Canada Life — I was on premium offset, but I got a notification saying I have to start paying premiums again (page, undated, read 2026-12-25)' },
    // step 19: finding and claiming a policy after a death
    hkCap182: { url: 'https://www.elegislation.gov.hk/hk/cap182', kind: 'official', title: 'Married Persons Status Ordinance (Cap. 182), Hong Kong e-Legislation — s. 13, insurance for benefit of spouse or children (version of 20 Jun 2019; text read through the Hong Kong Legal Information Institute’s copy of the same consolidated version)' },
    hkCap10:  { url: 'https://www.elegislation.gov.hk/hk/cap10', kind: 'official', title: 'Probate and Administration Ordinance (Cap. 10), Hong Kong e-Legislation — ss. 60J, 60K (version of 18 Dec 2025; text read through the Hong Kong Legal Information Institute’s copy)' },
    hkCap347: { url: 'https://www.elegislation.gov.hk/hk/cap347', kind: 'official', title: 'Limitation Ordinance (Cap. 347), Hong Kong e-Legislation — s. 4(1)(a) (version of 9 Jul 2020; text read through the Hong Kong Legal Information Institute’s copy)' },
    bowtieFind: { url: 'https://www.bowtie.com.hk/learn/deceased-life-insurance-check/', kind: 'market', title: 'Bowtie (Hong Kong) — How to Check Unclaimed Life Insurance of Deceased Loved One? (page, read 2026-12-25)' },
    aiaFaq:   { url: 'https://www.aia.com.hk/en/help-and-support/health-care-and-claims/how-to-file-a-claim/claims-faq', kind: 'market', title: 'AIA Hong Kong — Claims FAQ, section “Death” (page, read 2026-12-25)' },
    aiaList:  { url: 'https://www.aia.com.hk/content/dam/hk/eform/pdf/Claims_document_checklist_en.pdf', kind: 'market', title: 'AIA Hong Kong — Claims document checklist (PDF)' },
    hsbcDeath: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/life/compassionate-death-claim.pdf', kind: 'market', title: 'HSBC Life (Hong Kong) — Death Claim Form (INHK013R25, 01/26, PDF)' },
    sunDeath: { url: 'https://www.sunlife.com.hk/en/claims/individual-insurance-claims/death-claims-procedure/', kind: 'market', title: 'Sun Life Hong Kong — Death Claims Procedure (page, read 2026-12-25)' },
    olhiFind: { url: 'https://olhi-oap.ca/en/search-for-a-policy/search-for-a-policy-of-a-deceased-person/', kind: 'official', title: 'OLHI (Canada) — Search for a Deceased Person’s Life Insurance Policy (page, updated 27 Aug 2026)' },
    fcacClaim: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/insurance/make-claim.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Making an insurance claim (page dated 16 Oct 2025)' },
    abActClaim: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 674, 677, 680, 688: proof of claim, limitation of actions, presumption of death, court order for payment' },
    clDeath:  { url: 'https://www.canadalife.com/insurance/life-insurance/what-is-life-insurance-death-benefit.html', kind: 'market', title: 'Canada Life — What is a death benefit? (page, read 2026-12-25)' },
    abUncl:   { url: 'https://www.alberta.ca/unclaimed-property', kind: 'official', title: 'Government of Alberta — Unclaimed property (page, read 2026-12-25)' },
    // step 20: cover through work
    ths84:    { url: 'https://www.info.gov.hk/gia/general/202603/19/P2026031900340.htm', kind: 'official', title: 'Census and Statistics Department (Hong Kong) — Thematic Household Survey Report No. 84 published (press release, 19 Mar 2026; survey of Oct 2024 to Jan 2025)' },
    ldInsure: { url: 'https://www.labour.gov.hk/eng/news/employers_must_take_out_employees_compensation_insurance.htm', kind: 'official', title: 'Labour Department (Hong Kong) — Employers Must Take out Employees’ Compensation Insurance (page, read 2026-12-25)' },
    ldGuide:  { url: 'https://www.labour.gov.hk/eng/public/ecd/pco360.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — A Concise Guide to the Employees’ Compensation Ordinance (April 2026 edition, PDF), chapters 2 and 5' },
    aiaExec:  { url: 'https://www.aia.com.hk/content/dam/hk/en/pdf/product-brochure/employee-benefits/sme-solution/executive-protect-en.pdf.coredownload.inline.pdf', kind: 'market', title: 'AIA Hong Kong — Executive Protect Group Insurance Plan (brochure PTA999984.0824, PDF): Conversion Option' },
    aiaStep:  { url: 'https://www.aia.com.hk/content/dam/hk/en/pdf/product-brochure/employee-benefits/employee-voluntary-solutions/stepup2/StepUp2_en_hk.pdf', kind: 'market', title: 'AIA Hong Kong — StepUp Medical Protection Plan 2 (brochure, PDF): member enrolment guidelines' },
    cignaConv: { url: 'https://www.cigna.com.hk/iwov-resources/docs/en/product/Cigna_Employee_Health_Value%20Portable_Plan_Book_En.pdf', kind: 'market', title: 'Cigna Hong Kong — Employee Health Value+ Portable Plan (brochure CA/Brochure/0029/0321, PDF): Conversion Plan' },
    scWork:   { url: 'https://www150.statcan.gc.ca/n1/daily-quotidien/261112/dq261112b-eng.htm', kind: 'official', title: 'Statistics Canada — The Daily, Characteristics of self-employed workers, 2026 (12 Nov 2026; Labour Force Survey supplement, July 2026)' },
    clhiaFacts: { url: 'https://www.clhia.ca/en-CA/media-and-publications/Canadian-Life-and-Health-Insurance-Facts', kind: 'market', title: 'Canadian Life and Health Insurance Association (the insurers’ trade body) — Canadian Life & Health Insurance Facts, 2026 edition (PDF linked on the page), pp. 12–14' },
    abActGroup: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 642(5), 645(1)(c), 659, 671, 702, 703(1)(c): group insurance' },
    abGovPlan: { url: 'https://www.alberta.ca/system/files/custom_downloaded_images/psc-benefits-1stchoice-handbook.pdf', kind: 'official', title: 'Government of Alberta, Public Service Commission — 1stchoice Benefit Handbook, managers and non-union employees (July 2026, PDF)' },
    clConv:   { url: 'https://www.canadalife.com/contact-us/i-have-questions-about-my-products/group-life-insurance-conversion.html', kind: 'market', title: 'Canada Life — Workplace Life Insurance, Converting to Personal Products (page, read 2026-12-25)' },
    // step 21: what public cover already gives
    haFees: { url: 'https://www.ha.org.hk/haho/ho/pad/281998en.pdf', kind: 'official', title: 'Hospital Authority (Hong Kong) — List of major public healthcare fees and charges for eligible persons, effective 1 January 2026 (annex to the press release of 1 Jan 2026, PDF)' },
    haCap: { url: 'https://www.ha.org.hk/haho/ho/frm/asc_en_txt.htm', kind: 'official', title: 'Hospital Authority (Hong Kong) — Annual Spending Cap, for eligible persons (page, read 2026-12-25)' },
    haWaiver: { url: 'https://www.ha.org.hk/haho/ho/cs/v3/serviceguide_feewaving_en_v3_a.htm', kind: 'official', title: 'Hospital Authority (Hong Kong) — Waiving of Medical Charges, for eligible persons (page; income limits updated Nov 2026, asset limits Apr 2026)' },
    swdGuide: { url: 'https://www.swd.gov.hk/storage/asset/section/246/en/CSSAG102026(Eng).pdf', kind: 'official', title: 'Social Welfare Department (Hong Kong) — A Guide to Comprehensive Social Security Assistance (October 2026, PDF)' },
    swdSsa: { url: 'https://www.swd.gov.hk/storage/asset/section/105/en/SSA_pamphlet_eng.pdf', kind: 'official', title: 'Social Welfare Department (Hong Kong) — Social Security Allowance Scheme (pamphlet, August 2026, PDF)' },
    swdSsaAmt: { url: 'https://www.swd.gov.hk/en/pubsvc/socsecu/ssallowance/ssa_amt/ssa_amt_all/index.html', kind: 'official', title: 'Social Welfare Department (Hong Kong) — Level of Allowance, Social Security Allowance Scheme (page, rates from 1 Feb 2026)' },
    mpfaEarly: { url: 'https://www.mpfa.org.hk/en/mpf-system/withdrawal-of-mpf/early-withdrawal', kind: 'official', title: 'Mandatory Provident Fund Schemes Authority (Hong Kong) — Early Withdrawal of MPF (page, read 2026-12-25)' },
    cppDeath: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp/cpp-death-benefit.html', kind: 'official', title: 'Government of Canada — Canada Pension Plan, Death benefit (page, read 2026-12-25)' },
    cppSurv: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp/cpp-survivor-pension.html', kind: 'official', title: 'Government of Canada — Canada Pension Plan, Survivor’s pension (page, read 2026-12-25)' },
    cppAmt: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp/payment-amounts.html', kind: 'official', title: 'Government of Canada — Canada Pension Plan, monthly and maximum payment amounts, 2026 (page, read 2026-12-25)' },
    cppChild: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp/cpp-childrens-benefit.html', kind: 'official', title: 'Government of Canada — Canada Pension Plan, Benefits for children under 25 (page, read 2026-12-25)' },
    cppDis: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp-disability-benefit/eligibility.html', kind: 'official', title: 'Government of Canada — Canada Pension Plan disability benefits, Do you qualify (page, read 2026-12-25)' },
    cppDisAmt: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp-disability-benefit/benefit-amount.html', kind: 'official', title: 'Government of Canada — Canada Pension Plan disability benefits, How much you could receive (page, read 2026-12-25)' },
    eiSick: { url: 'https://www.canada.ca/en/services/benefits/ei/ei-sickness/qualify.html', kind: 'official', title: 'Government of Canada — Employment Insurance sickness benefits, Do you qualify (page, read 2026-12-25)' },
    eiRates: { url: 'https://www.canada.ca/en/employment-social-development/programs/ei/ei-list/reports/premium/rates2027.html', kind: 'official', title: 'Government of Canada — Summary of the 2027 Actuarial Report on the Employment Insurance Premium Rate (page, read 2026-12-25)' },
    ahcip: { url: 'https://www.alberta.ca/ahcip-what-is-covered', kind: 'official', title: 'Government of Alberta — Health care services covered in Alberta, Alberta Health Care Insurance Plan (page, read 2026-12-25)' },
    aishSum: { url: 'https://open.alberta.ca/publications/financial-benefits-summary-aish-adap', kind: 'official', title: 'Government of Alberta — Financial Benefits Summary, AISH and ADAP (effective 1 January 2027, and the edition of 2 July 2026; PDFs linked on the page)' },
    aishElig: { url: 'https://www.alberta.ca/aish-eligibility', kind: 'official', title: 'Government of Alberta — AISH eligibility (page, read 2026-12-25)' },
    abFuneral: { url: 'https://www.alberta.ca/funeral-benefits', kind: 'official', title: 'Government of Alberta — Funeral benefits (page, read 2026-12-25)' },
    // step 22: insurance and tax
    irdPam61: { url: 'https://www.ird.gov.hk/eng/pdf/pam61e.pdf', kind: 'official', title: 'Inland Revenue Department (Hong Kong) — Allowances, Deductions and Tax Rate Table, PAM 61(e) (August 2026, PDF)' },
    irdVhis: { url: 'https://www.ird.gov.hk/eng/faq/vhis_qp.htm', kind: 'official', title: 'Inland Revenue Department (Hong Kong) — Tax Deduction for Qualifying Premiums Paid under the Voluntary Health Insurance Scheme, questions and answers (page, read 2026-12-25)' },
    irdAnn: { url: 'https://www.ird.gov.hk/eng/faq/annuity_qp.htm', kind: 'official', title: 'Inland Revenue Department (Hong Kong) — Tax deductions for qualifying annuity premiums and tax deductible MPF voluntary contributions, questions and answers (page, read 2026-12-25)' },
    mpfaTvc: { url: 'https://www.mpfa.org.hk/en/mpf-system/voluntary-contributions-or-tax-deductible-voluntary-contributions', kind: 'official', title: 'Mandatory Provident Fund Schemes Authority (Hong Kong) — Voluntary Contributions / Tax Deductible Voluntary Contributions (page, read 2026-12-25)' },
    hkCap112: { url: 'https://www.elegislation.gov.hk/hk/cap112', kind: 'official', title: 'Inland Revenue Ordinance (Cap. 112), Hong Kong e-Legislation — ss. 8, 26I–26M (version of 4 Dec 2026; text read through the Hong Kong Legal Information Institute’s copy)' },
    craNotTaxed: { url: 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/about-your-tax-return/tax-return/completing-a-tax-return/personal-income/amounts-that-taxed.html', kind: 'official', title: 'Canada Revenue Agency — Amounts that are not reported or taxed (page, read 2026-12-25)' },
    itaPolicy: { url: 'https://laws-lois.justice.gc.ca/eng/acts/I-3.3/section-148.html', kind: 'official', title: 'Income Tax Act (Canada), RSC 1985 c 1 (5th Supp) — s. 148: what a policyholder must add to income when a policy is cashed in or borrowed against, and the adjusted cost basis' },
    itaAccrual: { url: 'https://laws-lois.justice.gc.ca/eng/acts/I-3.3/section-12.2.html', kind: 'official', title: 'Income Tax Act (Canada), RSC 1985 c 1 (5th Supp) — s. 12.2: yearly tax on growth inside a policy that is not an exempt policy' },
    craT4130: { url: 'https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/t4130/employers-guide-taxable-benefits-allowances.html', kind: 'official', title: 'Canada Revenue Agency — T4130, Employers’ Guide, Taxable Benefits and Allowances (page, read 2026-12-25)' },
    craWage: { url: 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/about-your-tax-return/tax-return/completing-a-tax-return/personal-income/line-10400-other-employment-income.html', kind: 'official', title: 'Canada Revenue Agency — Line 10400, Other employment income: wage-loss replacement plans (page, read 2026-12-25)' },
    abPremTax: { url: 'https://www.alberta.ca/insurance-premiums-tax', kind: 'official', title: 'Government of Alberta — Insurance premiums tax, under the Alberta Corporate Tax Act s. 87 (page, read 2026-12-25)' },
    // step 23: moving with a policy
    sunMove: { url: 'https://www.sunlife.com.hk/en/client-support/faq/', kind: 'market', title: 'Sun Life Hong Kong — Frequently asked questions, “Residing Overseas” (page, read 2026-12-25)' },
    btMove: { url: 'https://www.bowtie.com.hk/learn/change-of-residence-clause/', kind: 'market', title: 'Bowtie (Hong Kong) — Change of Residency Clause (page, terms effective 28 May 2022, read 2026-12-25)' },
    btTermProv: { url: 'https://www.bowtie.com.hk/assets/product/term-life/Policy-Provision-03-EN.pdf', kind: 'market', title: 'Bowtie (Hong Kong) — Term Life policy provisions, ss. 5.3.1–5.3.4 (2022, PDF)' },
    haElig: { url: 'https://www.ha.org.hk/visitor/fees_and_charges.asp?lang=ENG', kind: 'official', title: 'Hospital Authority (Hong Kong) — Fees and Charges, with the definitions of Eligible and Non-eligible Persons (page, read 2026-12-25)' },
    abMoveTo: { url: 'https://www.alberta.ca/ahcip-moving-to-alberta', kind: 'official', title: 'Government of Alberta — Apply for health care coverage if you move to Alberta (page, read 2026-12-25)' },
    abElig: { url: 'https://www.alberta.ca/ahcip-eligibility', kind: 'official', title: 'Government of Alberta — Eligibility for Alberta Health Care Insurance Plan coverage (page, read 2026-12-25)' },
    abAway: { url: 'https://www.alberta.ca/ahcip-absence-from-alberta', kind: 'official', title: 'Government of Alberta — Leaving Alberta affects health care coverage (page, read 2026-12-25)' },
    abCancel: { url: 'https://www.alberta.ca/ahcip-cancel-card', kind: 'official', title: 'Government of Alberta — Cancel your health card (page, read 2026-12-25)' },
    abHcir: { url: 'https://kings-printer.alberta.ca/documents/Regs/2006_076.pdf', kind: 'official', title: 'Alberta Health Care Insurance Regulation, AR 76/2006 (King’s Printer; read in an archived copy, current as of 16 Nov 2022) — s. 8(5): cover after moving outside Canada' },
    craArrive: { url: 'https://www.canada.ca/en/revenue-agency/services/tax/international-non-residents/individuals-leaving-entering-canada-non-residents/newcomers-canada-immigrants/completing-return-newcomers.html', kind: 'official', title: 'Canada Revenue Agency — Completing your return for newcomers (page, read 2026-12-25)' },
    craT1135: { url: 'https://www.canada.ca/en/revenue-agency/services/tax/international-non-residents/information-been-moved/foreign-reporting/questions-answers-about-form-t1135.html', kind: 'official', title: 'Canada Revenue Agency — Questions and answers about Form T1135, foreign property (page, read 2026-12-25)' },
    craLeave: { url: 'https://www.canada.ca/en/revenue-agency/services/tax/international-non-residents/individuals-leaving-entering-canada-non-residents/dispositions-property.html', kind: 'official', title: 'Canada Revenue Agency — Dispositions of property for emigrants of Canada (page, read 2026-12-25)' },
    itaMove: { url: 'https://laws-lois.justice.gc.ca/eng/acts/I-3.3/section-128.1.html', kind: 'official', title: 'Income Tax Act (Canada), RSC 1985 c 1 (5th Supp) — s. 128.1(4), (10): what is treated as sold on leaving Canada; s. 138(12): “life insurance policy in Canada”' },
    itaNonres: { url: 'https://laws-lois.justice.gc.ca/eng/acts/I-3.3/section-115.html', kind: 'official', title: 'Income Tax Act (Canada), RSC 1985 c 1 (5th Supp) — s. 115(1)(a)(vi): a non-resident’s income from a life insurance policy in Canada' },
    pmCiAbroad: { url: 'https://www.policyme.com/legal/policyme-critical-illness-insurance-sample-policy', kind: 'market', title: 'PolicyMe (Canada) — Critical illness insurance sample policy, s. 1.9 Coverage outside of Canada (page, read 2026-12-25)' },
    // step 24: when parents grow old
    vhisRules: { url: 'https://www.vhis.gov.hk/doc/en/information_centre/e_product_compliance_rules.pdf', kind: 'official', title: 'VHIS (Health Bureau, Hong Kong) — Product compliance rules, r. 2.11: ages a Standard Plan must consider (PDF, read 2026-12-25)' },
    btVhisStd: { url: 'https://www.bowtie.com.hk/assets/product/vhis-standard/Premium-Schedule-Standard-05.pdf', kind: 'market', title: 'Bowtie (Hong Kong) — VHIS Standard, standard premium schedule (effective 29 Dec 2025, PDF)' },
    btSenior: { url: 'https://www.bowtie.com.hk/learn/senior-life-insurance-hong-kong/', kind: 'market', title: 'Bowtie (Hong Kong) — A Complete Guide to Senior Life Insurance in Hong Kong (page, read 2026-12-25)' },
    swdOalaLimit: { url: 'https://www.swd.gov.hk/en/pubsvc/socsecu/ssallowance/ssaec/ssaec_oala/ssaec_oala_limit/', kind: 'official', title: 'Social Welfare Department (Hong Kong) — Income and Asset Limits for Old Age Living Allowance (page, limits from 1 Feb 2026)' },
    hcvBg: { url: 'https://www.hcv.gov.hk/en/hcvs/background.html', kind: 'official', title: 'Health Care Voucher (Department of Health, Hong Kong) — Background of the Elderly Health Care Voucher Scheme (page, read 2026-12-25)' },
    swdHome: { url: 'https://www.swd.gov.hk/en/pubsvc/elderly/cat_residentcare/subrcheplace/index.html', kind: 'official', title: 'Social Welfare Department (Hong Kong) — Subsidised Place of Residential Care Home, with monthly fees (page, read 2026-12-25)' },
    swdWait: { url: 'https://www.swd.gov.hk/storage/asset/section/1022/en/CWL/LTC%20statistics_HP-EN(202607).pdf', kind: 'official', title: 'Social Welfare Department (Hong Kong) — Waiting list for subsidised residential care services for the elderly (as at 31 July 2026, PDF)' },
    swdVoucher: { url: 'https://www.swd.gov.hk/en/pubsvc/elderly/cat_residentcare/psrcsv/index.html', kind: 'official', title: 'Social Welfare Department (Hong Kong) — Residential Care Service Voucher Scheme for the Elderly (page, values from 1 Apr 2026)' },
    swdCopay: { url: 'https://www.swd.gov.hk/storage/asset/section/361/Co%20Payment%20Table%20for%20RCSV_C%26A_wef%201_4_2026_English.pdf', kind: 'official', title: 'Social Welfare Department (Hong Kong) — Residential care voucher, table on co-payment levels, care and attention place (from 1 Apr 2026, PDF)' },
    swdDir: { url: 'https://www.elderlyinfo.swd.gov.hk/en/search-result', kind: 'official', title: 'Social Welfare Department (Hong Kong) — Elderly Information Website, directory of residential care homes with monthly basic fees (read 2026-12-25)' },
    abSeniors: { url: 'https://www.alberta.ca/coverage-for-seniors-program', kind: 'official', title: 'Government of Alberta — Coverage for Seniors Program (page, read 2026-12-25)' },
    abCareFee: { url: 'https://www.alberta.ca/continuing-care-accommodation-charges', kind: 'official', title: 'Government of Alberta — Continuing care, resident accommodation charges (page, charges from 1 Aug 2026)' },
    abAsb: { url: 'https://www.alberta.ca/alberta-seniors-benefit', kind: 'official', title: 'Government of Alberta — Alberta Seniors Benefit (page, amounts from 1 Jul 2026)' },
    caOas: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/old-age-security/payments.html', kind: 'official', title: 'Government of Canada — Old Age Security payment amounts, with the Guaranteed Income Supplement (page, October to December 2026)' },
    pmTerm: { url: 'https://www.policyme.com/term-life-insurance-policy-details', kind: 'market', title: 'PolicyMe (Canada) — Term life insurance policy details: issue ages, renewal, conversion (page, read 2026-12-25)' },
    ipLtc: { url: 'https://insurance-portal.ca/article/long-term-care-limited-choices-in-a-growing-target-market/', kind: 'reported', title: 'Insurance Portal (Canadian trade press) — Long-Term Care: Limited choices in a growing target market (21 Apr 2026)' },
    // step 25: cover for a child
    fhsFee: { url: 'https://www.fhs.gov.hk/english/main_ser/child_health/child_health.html', kind: 'official', title: 'Family Health Service (Department of Health, Hong Kong) — Child Health Service, with its fees (page, read 2026-12-25)' },
    dhStudent: { url: 'https://www.dh.gov.hk/english/useful/useful_fee/useful_fee_shs.html', kind: 'official', title: 'Department of Health (Hong Kong) — Fees and charges, Student Health Service (page dated 1 Sep 2026)' },
    dhDental: { url: 'https://www.dh.gov.hk/english/useful/useful_fee/useful_fee_sdcs.html', kind: 'official', title: 'Department of Health (Hong Kong) — Fees and charges, School Dental Care Service (page dated 1 Sep 2026)' },
    btKidCi: { url: 'https://www.bowtie.com.hk/assets/product/bb-ci/Terms-and-Conditions-Children-Growth-Term-Critical-Illness-01-EN.pdf', kind: 'market', title: 'Bowtie (Hong Kong) — Children’s Growth Term Critical Illness Insurance Plan, terms and conditions (2025, PDF)' },
    hsbcKidEdu: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/life/goal-access-universal-education/product-brochure.pdf', kind: 'market', title: 'HSBC Life (Hong Kong) — Goal Access Universal Life Plan (Education), product brochure (July 2018 edition, linked from the plan’s page on 2026-12-25, PDF)' },
    hkUgcFee: { url: 'https://www.info.gov.hk/gia/general/202406/20/P2024062000250.htm', kind: 'official', title: 'Hong Kong Government press release — Tuition fee levels of UGC-funded universities, 2025/26 to 2027/28 (20 Jun 2024)' },
    ahcipCovered: { url: 'https://www.alberta.ca/ahcip-what-is-covered', kind: 'official', title: 'Government of Alberta — Alberta Health Care Insurance Plan, what is covered: optometry for children (page, read 2026-12-25)' },
    abChildHealth: { url: 'https://www.alberta.ca/alberta-child-health-benefit', kind: 'official', title: 'Government of Alberta — Alberta Child Health Benefit (page, benefit year 1 Oct 2026 to 30 Sep 2027)' },
    caDental: { url: 'https://www.canada.ca/en/services/benefits/dental/dental-care-plan/qualify.html', kind: 'official', title: 'Government of Canada — Canadian Dental Care Plan, who can qualify (page, read 2026-12-25)' },
    craCcb: { url: 'https://www.canada.ca/en/revenue-agency/services/child-family-benefits/canada-child-benefit/how-much.html', kind: 'official', title: 'Canada Revenue Agency — Canada child benefit, how much you can get (page, July 2026 to June 2027)' },
    abChildBenefit: { url: 'https://www.alberta.ca/alberta-child-and-family-benefit', kind: 'official', title: 'Government of Alberta — Alberta Child and Family Benefit (page, July 2026 to June 2027)' },
    caRespAdd: { url: 'https://www.canada.ca/en/services/benefits/education/education-savings/estimating-amounts.html', kind: 'official', title: 'Government of Canada — How much money benefits could add to the Registered Education Savings Plan: Canada Education Savings Grant and Canada Learning Bond (page, read 2026-12-25)' },
    caRespManage: { url: 'https://www.canada.ca/en/services/benefits/education/education-savings/managing-plan.html', kind: 'official', title: 'Government of Canada — Managing the Registered Education Savings Plan, taxes and transfers (page, read 2026-12-25)' },
    caRespPay: { url: 'https://www.canada.ca/en/services/benefits/education/education-savings/paying-education.html', kind: 'official', title: 'Government of Canada — Pay for education using the Registered Education Savings Plan (page, read 2026-12-25)' },
    pmKid: { url: 'https://www.policyme.com/life-insurance/family-life-insurance-plans/life-insurance-for-kids-page', kind: 'market', title: 'PolicyMe (Canada) — Life insurance for kids: what parents need to know (page, updated 3 Dec 2026)' },
    clKid: { url: 'https://www.canadalife.com/blog/starting-a-family/budgeting-for-baby/should-i-buy-life-insurance-for-my-child.html', kind: 'market', title: 'Canada Life — Should I buy life insurance for my child? (page, read 2026-12-25)' },
    // step 26: when a marriage ends
    csdDiv: { url: 'https://www.censtatd.gov.hk/en/web_table.html?id=115-92001', kind: 'official', title: 'Census and Statistics Department (Hong Kong) — table 115-92001, Divorce statistics (2025)' },
    hkCap30: { url: 'https://www.elegislation.gov.hk/hk/cap30', kind: 'official', title: 'Wills Ordinance (Cap. 30), Hong Kong e-Legislation — s. 15: effect of divorce on a will (version of 18 Aug 2024; text read through the Hong Kong Legal Information Institute’s copy)' },
    hkCap192: { url: 'https://www.elegislation.gov.hk/hk/cap192', kind: 'official', title: 'Matrimonial Proceedings and Property Ordinance (Cap. 192), Hong Kong e-Legislation — ss. 6, 7, 17: orders to transfer property, what the court looks at, dealings meant to defeat a claim (version of 24 Aug 2025; text read through the Hong Kong Legal Information Institute’s copy)' },
    hkLcqSplit: { url: 'https://www.info.gov.hk/gia/general/202502/19/P2025021900223.htm', kind: 'official', title: 'Hong Kong Government press release — LCQ1: Protecting rights and interests of spouses after marital breakdown (19 Feb 2025)' },
    hkCap485: { url: 'https://www.elegislation.gov.hk/hk/cap485', kind: 'official', title: 'Mandatory Provident Fund Schemes Ordinance (Cap. 485), Hong Kong e-Legislation — s. 16: protection of accrued benefits (version of 5 Oct 2026; text read through the Hong Kong Legal Information Institute’s copy)' },
    hsbcSplit: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/separation/separation-guide-print.pdf', kind: 'market', title: 'HSBC (Hong Kong) — Separation guide: “Helping you through a difficult time” (undated, PDF, read 2026-12-25)' },
    btBenef: { url: 'https://www.bowtie.com.hk/learn/life-insurance-beneficiary/', kind: 'market', title: 'Bowtie (Hong Kong) — Life Insurance Beneficiary: Who to Name and How (page, read 2026-12-25)' },
    scDiv: { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3910005101', kind: 'official', title: 'Statistics Canada — table 39-10-0051-01, number of divorces and divorce indicators (Alberta, to 2020; released 14 Nov 2022)' },
    abActBenef: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 660, 661: designating a beneficiary, irrevocable designation' },
    abWsa: { url: 'https://kings-printer.alberta.ca/documents/Acts/W12P2.pdf', kind: 'official', title: 'Alberta Wills and Succession Act, SA 2010 c W-12.2 (King’s Printer; read in an archived copy, current as of 15 Dec 2022) — s. 25: gifts to a former spouse; s. 71(17): insurance designations left to the Insurance Act' },
    abFpa: { url: 'https://kings-printer.alberta.ca/documents/Acts/F04P7.pdf', kind: 'official', title: 'Alberta Family Property Act, RSA 2000 c F-4.7 (King’s Printer; read in an archived copy, current as of 16 Nov 2022) — ss. 5–7: time limits, dissipating property, what is shared and what is exempt' },
    ahcipSplit: { url: 'https://www.alberta.ca/ahcip-update-status', kind: 'official', title: 'Government of Alberta — Alberta Health Care Insurance Plan, health card updates: separation, divorce and children (page, read 2026-12-25)' },
    cppSplit: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp/cpp-split-credits.html', kind: 'official', title: 'Government of Canada — Divorced or separated: Splitting Canada Pension Plan credits (page, read 2026-12-25)' },
    caDivAct: { url: 'https://laws-lois.justice.gc.ca/eng/acts/D-3.4/FullText.html', kind: 'official', title: 'Divorce Act (Canada), RSC 1985 c 3 (2nd Supp) — s. 15.2: spousal support orders and their conditions' },
    caCsg: { url: 'https://laws-lois.justice.gc.ca/eng/regulations/SOR-97-175/FullText.html', kind: 'official', title: 'Federal Child Support Guidelines (Canada), SOR/97-175 — s. 6: medical and dental insurance' },
    craMarital: { url: 'https://www.canada.ca/en/revenue-agency/services/child-family-benefits/update-your-marital-status-canada-revenue-agency.html', kind: 'official', title: 'Canada Revenue Agency — Update your marital status (page, read 2026-12-25)' },
    pmEx: { url: 'https://www.policyme.com/health-insurance/can-i-have-my-ex-husband-on-my-health-insurance', kind: 'market', title: 'PolicyMe (Canada) — Can I have my ex-husband on my health insurance? (page, updated 30 Jul 2025)' },
    // step 27: when you work for yourself
    csdOwn: { url: 'https://www.censtatd.gov.hk/en/web_table.html?id=210-06303A', kind: 'official', title: 'Census and Statistics Department (Hong Kong) — table 210-06303A, Employed persons by employment status, excluding foreign domestic helpers (2025)' },
    ldFse: { url: 'https://www.labour.gov.hk/eng/news/FSE.htm', kind: 'official', title: 'Labour Department (Hong Kong) — Clarify Your Employment Status (page, read 2026-12-25)' },
    ldSep: { url: 'https://www.labour.gov.hk/eng/public/wcp/SelfEmployedPerson.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — Clarify Your Employment Status (leaflet, April 2024, PDF)' },
    platBill: { url: 'https://www.info.gov.hk/gia/general/202611/27/P2026112600354.htm', kind: 'official', title: 'Hong Kong Government press release — Digital Platform Workers Compensation Bill gazetted (27 Nov 2026)' },
    mpfaOwnIn: { url: 'https://www.mpfa.org.hk/en/mpf-system/enrolment-and-termination/enrolment-for-self-employed-persons', kind: 'official', title: 'Mandatory Provident Fund Schemes Authority — Enrolment for self-employed persons (page, read 2026-12-25)' },
    mpfaOwnPay: { url: 'https://www.mpfa.org.hk/en/mpf-system/mandatory-contributions/self-employed-persons', kind: 'official', title: 'Mandatory Provident Fund Schemes Authority — Mandatory contributions, self-employed persons (page, read 2026-12-25)' },
    msigCash: { url: 'https://www.msig.com.hk/en/node/6113', kind: 'market', title: 'MSIG Insurance (Hong Kong) — Hospital cash benefit: daily income subsidy for freelancers (page, read 2026-12-25)' },
    scClass: { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410002701', kind: 'official', title: 'Statistics Canada — table 14-10-0027-01, employment by class of worker, annual (Alberta, 2025; released 9 Jan 2026)' },
    wcbOwn: { url: 'https://www.wcb.ab.ca/insurance-and-premiums/types-of-coverage/personal-coverage.html', kind: 'official', title: 'Workers’ Compensation Board – Alberta — Personal coverage (page, 2027 amounts, read 2026-12-25)' },
    wcbFact: { url: 'https://www.wcb.ab.ca/assets/pdfs/employers/EFS_Personal_Coverage.pdf', kind: 'official', title: 'Workers’ Compensation Board – Alberta — Personal coverage fact sheet, WCB-522 (1 Jan 2027, PDF)' },
    eiOwn: { url: 'https://www.canada.ca/en/services/benefits/ei/ei-self-employed-workers/eligibility.html', kind: 'official', title: 'Government of Canada — Employment Insurance benefits for self-employed people, Who can qualify (page, read 2026-12-25)' },
    eiOwnOut: { url: 'https://www.canada.ca/en/services/benefits/ei/ei-self-employed-workers/withdraw.html', kind: 'official', title: 'Government of Canada — Employment Insurance benefits for self-employed people, Withdrawal from the program (page, read 2026-12-25)' },
    eiMar: { url: 'https://www.canada.ca/en/employment-social-development/programs/ei/ei-list/reports/monitoring2025/chapter2.html', kind: 'official', title: 'Government of Canada — Employment Insurance Monitoring and Assessment Report 2024-25, chapter 2, table 63: self-employed persons registered' },
    cppRates: { url: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/canada-pension-plan-cpp/cpp-contribution-rates-maximums-exemptions.html', kind: 'official', title: 'Canada Revenue Agency — CPP contribution rates, maximums and exemptions (page, 2027 row, read 2026-12-25)' },
    fcacDis: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/insurance/disability.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Disability insurance (page, read 2026-12-25)' },
    paOwn: { url: 'https://www.policyadvisor.com/disability-insurance/disability-insurance-for-self-employed-canadians/', kind: 'market', title: 'PolicyAdvisor (Canadian broker) — Disability insurance for self-employed Canadians (2026 guide, read 2026-12-25)' },
    clOwn: { url: 'https://www.canadalife.com/insurance/disability-insurance/business-disability-insurance/why-you-should-have-disability-insurance-if-youre-self-employed.html', kind: 'market', title: 'Canada Life — Why you should have disability insurance if you’re self-employed (page, read 2026-12-25)' },
    // step 28: when you take a mortgage
    lcqOwn: { url: 'https://gia.info.gov.hk/general/202507/09/P2025070900439_501681_1_1752047828111.pdf', kind: 'official', title: 'Hong Kong Government — LCQ10, Annex 1: owner-occupier households with a mortgage or loan, 2016 and 2021 census figures (9 Jul 2025, PDF)' },
    hkmaMort: { url: 'https://www.hkma.gov.hk/eng/smart-consumers/mortgages/', kind: 'official', title: 'Hong Kong Monetary Authority — Smart Consumers: Mortgages, Mortgage Insurance Programme (page, read 2026-12-25)' },
    bankCode: { url: 'https://brdr.hkma.gov.hk/chi/doc-ldg/docId/getPdf/20231207-1-EN/20231207-1-EN.pdf', kind: 'official', title: 'Code of Banking Practice (Hong Kong Association of Banks and DTC Association, endorsed by the HKMA, December 2023, PDF) — s. 25, Residential Mortgage Lending' },
    hkCap10m: { url: 'https://www.elegislation.gov.hk/hk/cap10', kind: 'official', title: 'Probate and Administration Ordinance (Cap. 10), Hong Kong e-Legislation — s. 64: charges to be paid primarily out of the property charged (version of 18 Dec 2025; text read through the Hong Kong Legal Information Institute’s copy)' },
    hsbcMortDeath: { url: 'https://www.hsbc.com.hk/help/bereavement/hsbc-accounts/', kind: 'market', title: 'HSBC (Hong Kong) — Bereavement, Sorting out any HSBC accounts: mortgages (page, read 2026-12-25)' },
    hsbcMpp: { url: 'https://www.hsbc.com.hk/insurance/products/life/mortgage-protection/', kind: 'market', title: 'HSBC Life (Hong Kong) — Mortgage Protection Plan (page, read 2026-12-25)' },
    scMort: { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=9810025501', kind: 'official', title: 'Statistics Canada — table 98-10-0255-01, tenure including presence of mortgage payments (Alberta, 2021 Census)' },
    cmhcMli: { url: 'https://www.cmhc-schl.gc.ca/consumers/home-buying/mortgage-loan-insurance-for-consumers/what-is-mortgage-loan-insurance', kind: 'official', title: 'Canada Mortgage and Housing Corporation — What is CMHC mortgage loan insurance? (page, read 2026-12-25)' },
    fcacMort: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/mortgages/optional-insurance-products.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Optional mortgage insurance products (page, 15 Oct 2025)' },
    fcacCredit: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/insurance/credit-loan.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Credit or loan insurance (page, 16 Oct 2025)' },
    fcacTied: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/rights-responsibilities/rights-tied-selling.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Prohibited banking conduct: know your rights (page, 23 Oct 2026)' },
    fcacRelief: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/mortgages/relief-options.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Mortgage relief options (page, read 2026-12-25)' },
    abDeceased: { url: 'https://www.alberta.ca/deceased-persons-estates', kind: 'official', title: 'Government of Alberta — Deceased persons’ estates (page, read 2026-12-25)' },
    tdMort: { url: 'https://www.td.com/content/dam/tdct/document/pdf/personal-banking/td-592258-mort-en.pdf', kind: 'market', title: 'TD (Canada) — Protection for your Mortgage: product guide and certificate of insurance, form 592258 (PDF, read 2026-12-25)' },
    // step 29: when you stop working
    csdOld: { url: 'https://www.censtatd.gov.hk/en/web_table.html?id=210-06201', kind: 'official', title: 'Census and Statistics Department (Hong Kong) — table 210-06201, Labour force and labour force participation rate by age and sex (2025)' },
    mpfaRetire: { url: 'https://www.mpfa.org.hk/en/mpf-system/withdrawal-of-mpf/withdrawal-of-mpf-upon-retirement', kind: 'official', title: 'Mandatory Provident Fund Schemes Authority (Hong Kong) — Withdrawal of MPF Upon Retirement (page, read 2026-12-25)' },
    ldLsp: { url: 'https://www.labour.gov.hk/eng/faq/cap57l_whole.htm', kind: 'official', title: 'Labour Department (Hong Kong) — Employment Ordinance, Severance Payment and Long Service Payment, questions 5 to 9 (page, read 2026-12-25)' },
    ifecAnn: { url: 'https://www.ifec.org.hk/web/en/financial-products/insurance/product-types/annuity/compare-public-and-private-annuities.page', kind: 'official', title: 'Investor and Financial Education Council (Hong Kong), with the Insurance Authority — Public vs. private annuity plans (page, 28 Oct 2022)' },
    scOld: { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410032701', kind: 'official', title: 'Statistics Canada — table 14-10-0327-01, labour force characteristics by gender and detailed age group, annual (Alberta, 65 years and over, 2025)' },
    cppWhen: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp/when-start.html', kind: 'official', title: 'Government of Canada — CPP retirement pension: When to start your pension (page, 2 Oct 2026)' },
    cppElig: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp/eligibility.html', kind: 'official', title: 'Government of Canada — Canada Pension Plan retirement pension: Do you qualify (page, 1 Oct 2026)' },
    oasWhen: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/old-age-security/when-start.html', kind: 'official', title: 'Government of Canada — Old Age Security: When to start your retirement pension (page, 2 Oct 2026)' },
    abNonGroup: { url: 'https://www.alberta.ca/non-group-coverage', kind: 'official', title: 'Government of Alberta — Non-Group Coverage (page, read 2026-12-25)' },
    // step 30: when you already have an illness
    chpHbs: { url: 'https://www.chp.gov.hk/files/pdf/dh_hbs_2023_report_eng.pdf', kind: 'official', title: 'Department of Health (Hong Kong) — Report of Health Behaviour Survey 2023, chapter 2: chronic health conditions (PDF)' },
    legcoVhis: { url: 'https://www.legco.gov.hk/yr16-17/english/panels/hs/papers/hs20170116cb2-554-1-e.pdf', kind: 'official', title: 'Hong Kong Government, paper to the Legislative Council Panel on Health Services — Voluntary Health Insurance Scheme, consultation outcome and the phased approach (16 Jan 2017, PDF)' },
    ddoIns: { url: 'https://www.elegislation.gov.hk/hk/cap487', kind: 'official', title: 'Hong Kong e-Legislation — Disability Discrimination Ordinance (Cap. 487), s. 52: insurance' },
    hkfiGene: { url: 'https://www.hkfi.org.hk/media-release/hkfi-issues-best-practice-on-the-use-of-genetic-test-results', kind: 'official', title: 'The Hong Kong Federation of Insurers — Best Practice on the Use of Genetic Test Results (press release, 14 May 2020; the industry stating its own voluntary rules)' },
    yfGap: { url: 'https://www.yflife.com/sites/default/files/brochure/QI_GAP_E_1.pdf', kind: 'market', title: 'YF Life (Hong Kong) — Guaranteed Acceptance Plan, product factsheet (PDF, read 2026-12-25)' },
    scIll: { url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1310090501', kind: 'official', title: 'Statistics Canada — table 13-10-0905-01, Health indicator statistics, annual estimates (Alberta, 18 years and over, 2025)' },
    abActIll: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 652, 653 (life), 719, 720, 722 (accident and sickness): what must be disclosed, the two years, pre-existing conditions' },
    gnda: { url: 'https://laws-lois.justice.gc.ca/eng/acts/G-2.5/FullText.html', kind: 'official', title: 'Genetic Non-Discrimination Act (Canada), SC 2017 c 3 — ss. 2 to 7' },
    pmGi: { url: 'https://www.policyme.com/guaranteed-issue-life-insurance', kind: 'market', title: 'PolicyMe (Canada) — Guaranteed issue life insurance (page, read 2026-12-25)' },
    // step 31: when a claim is refused
    hkfiCode: { url: 'https://files.hkfi.org.hk/codes%20%26%20best%20practices/e_abt_code_2018.pdf', kind: 'official', title: 'The Hong Kong Federation of Insurers — The Code of Conduct for Insurers, clauses 14, 15, 24, 29, 48 and 49 (PDF; the industry stating its own rules; its page says “subject to update”)' },
    icbPower: { url: 'https://www.icb.org.hk/en/power_complaints_panel.html', kind: 'official', title: 'Insurance Complaints Bureau (Hong Kong) — Power of the Complaints Panel (page, read 2026-12-25)' },
    hkSct:    { url: 'https://www.judiciary.hk/en/court_services_facilities/sc.html', kind: 'official', title: 'Hong Kong Judiciary — Small Claims Tribunal: before you start a claim (page, read 2026-12-25)' },
    hkDc:     { url: 'https://www.judiciary.hk/en/court_services_facilities/dc.html', kind: 'official', title: 'Hong Kong Judiciary — The District Court: civil jurisdiction (page, read 2026-12-25)' },
    abInsComp: { url: 'https://www.alberta.ca/insurance-consumer-complaints', kind: 'official', title: 'Government of Alberta — Insurance consumer complaints (page, read 2026-12-25)' },
    abFprDeny: { url: 'https://kings-printer.alberta.ca/documents/Regs/2001_128.pdf', kind: 'official', title: 'Alberta Fair Practices Regulation, AR 128/2001 (King’s Printer; consolidated to AR 56/2026, current as of 25 Mar 2026) — s. 5.3: notice of limitation period; s. 5.5: membership of an ombudservice' },
    abActDeny: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 677, 708: limitation of actions; ss. 671, 735: a group member’s own right to enforce; s. 705: statutory conditions 5 and 8' },
    olhiProc: { url: 'https://olhi-oap.ca/en/complaints/our-process/', kind: 'official', title: 'OLHI (Canada) — Our process (page, read 2026-12-25)' },
    olhiFaq:  { url: 'https://olhi-oap.ca/en/complaints/frenquently-asked-questions/', kind: 'official', title: 'OLHI (Canada) — Frequently asked questions (page, read 2026-12-25)' },
    abCourt:  { url: 'https://albertacourts.ca/cj/areas-of-law/civil/claims/before-you-sue', kind: 'official', title: 'Alberta Court of Justice — Civil claims: Before You Sue (page, read 2026-12-25)' },
    // step 32: reading a policy before you sign
    ifecLife: { url: 'https://www.ifec.org.hk/web/en/financial-products/insurance/product-types/life-insurance.page', kind: 'official', title: 'Investor and Financial Education Council (Hong Kong) — Life insurance basics: read the small print, the cooling-off period (page, read 2026-12-25)' },
    abActRead: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 642, 643 (life), 699, 700 (accident and sickness): what the insurer must give you, what makes up the contract, what the policy must state; s. 705: statutory condition 1; s. 509: misleading statements' },
    abFprRead: { url: 'https://kings-printer.alberta.ca/documents/Regs/2001_128.pdf', kind: 'official', title: 'Alberta Fair Practices Regulation, AR 128/2001 (King’s Printer; consolidated to AR 56/2026, current as of 25 Mar 2026) — s. 5: right to rescind a contract of insurance' },
    // step 33: checking your cover each year
    ifecTips: { url: 'https://www.ifec.org.hk/web/en/financial-products/insurance/product-types/life-insurance/tips.page', kind: 'official', title: 'Investor and Financial Education Council (Hong Kong) — Key considerations of different age groups when buying life insurance: life stages, reviewing a policy, named beneficiaries (page, read 2026-12-25)' },
    ifecFive: { url: 'https://www.ifec.org.hk/web/en/other-resources/hot-topics/5-questions-getting-right-life-insurance.page', kind: 'official', title: 'Investor and Financial Education Council (Hong Kong) — Five questions to ask if you are getting the right life insurance policy: have you reviewed your plans regularly? (page, read 2026-12-25)' },
    abActYear: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — s. 660: naming who is paid, also when a group plan changes insurer; ss. 705, 706: statutory conditions 3 (changes in occupation) and 4 (termination of insurance)' },
    fcacGet:  { url: 'https://www.canada.ca/en/financial-consumer-agency/services/insurance/get-insurance.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Getting an insurance policy: reviewing your needs, renewing, when the insurer ends your cover (page, read 2026-12-25)' },
    // step 34: who you are buying from
    hkCap41Sell: { url: 'https://www.elegislation.gov.hk/hk/cap41', kind: 'official', title: 'Insurance Ordinance (Cap. 41), Hong Kong e-Legislation — ss. 64F, 64G, 64N, 64O (who must be licensed, the public register), 68 (the insurer answers for its agent), 90 (conduct requirements), 123 (exceptions) (version of 16 Nov 2026; text read through the Hong Kong Legal Information Institute’s copy of the same consolidated version)' },
    ifecReg:  { url: 'https://www.ifec.org.hk/web/en/financial-products/insurance/regulation/regulation.page', kind: 'official', title: 'Investor and Financial Education Council (Hong Kong) — Regulation of insurance: agents, brokers and who handles complaints about them (page, read 2026-12-25)' },
    abActSell: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 452 to 455 (certificates of authority), 488 to 491 (brokers, business names, disclosure), 502, 505 (payments to an agent, extra fees)' },
    abFprSell: { url: 'https://kings-printer.alberta.ca/documents/Regs/2001_128.pdf', kind: 'official', title: 'Alberta Fair Practices Regulation, AR 128/2001 (King’s Printer; consolidated to AR 56/2026, current as of 25 Mar 2026) — s. 4: prohibited tied selling practices' },
    aicHome:  { url: 'https://www.abcouncil.ab.ca/', kind: 'official', title: 'Alberta Insurance Council, the body that licenses agents, brokers and independent adjusters — Agent Lookup (page, read 2026-12-25)' },
    aicComp:  { url: 'https://www.abcouncil.ab.ca/complaints-enforcement/make-a-complaint/', kind: 'official', title: 'Alberta Insurance Council — Make a complaint (page, read 2026-12-25)' },
    abGhost:  { url: 'https://www.alberta.ca/system/files/tbf-consumer-protection-alert-ghost-brokers.pdf', kind: 'official', title: 'Government of Alberta — Notice of fraudulent auto insurance from “ghost brokers” (PDF, October 2024)' },
    abNames:  { url: 'https://www.alberta.ca/system/files/sartr-tokio-investment-and-insurance.pdf', kind: 'official', title: 'Government of Alberta — Consumer alert on an unlicensed insurance agency (PDF, on Superintendent of Insurance Notice 09-2026 of 10 November 2026)' },
    // step 35: what the insurer can know about you
    hkCap486: { url: 'https://www.elegislation.gov.hk/hk/cap486', kind: 'official', title: 'Personal Data (Privacy) Ordinance (Cap. 486), Hong Kong e-Legislation — ss. 2(3), 18, 19, 22, 23, 28, 35G, 37, 39, 59, 66 and Schedule 1 (version of 1 Oct 2022; text read through the Hong Kong Legal Information Institute’s copy of the same consolidated version)' },
    pcpdIns:  { url: 'https://www.pcpd.org.hk/english/resources_centre/publications/files/GN_insurance_e.pdf', kind: 'official', title: 'Privacy Commissioner for Personal Data (Hong Kong) — Guidance on the Proper Handling of Customers’ Personal Data for the Insurance Industry (PDF, November 2012; read in the Internet Archive’s copy of 4 Oct 2025)' },
    hkfiFile: { url: 'https://ifpcd.hkfi.org.hk/whatsnew', kind: 'official', title: 'The Hong Kong Federation of Insurers — Insurance Fraud Prevention Claims Database, questions and answers (page, read 2026-12-25; the industry stating its own rules)' },
    hkfiFileGov: { url: 'https://ifpcd.hkfi.org.hk/governance', kind: 'official', title: 'The Hong Kong Federation of Insurers — Insurance Fraud Prevention Claims Database, governance and data privacy (page, read 2026-12-25; the industry stating its own rules)' },
    opcProv:  { url: 'https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/r_o_p/prov-pipeda/', kind: 'official', title: 'Office of the Privacy Commissioner of Canada — Provincial laws that may apply instead of PIPEDA (page, read 2026-12-25)' },
    opcFind:  { url: 'https://www.priv.gc.ca/en/report-a-concern/leg_info_201405/', kind: 'official', title: 'Office of the Privacy Commissioner of Canada — Find the right organization to contact about your privacy issue (page, read 2026-12-25)' },
    abPipa:   { url: 'https://kings-printer.alberta.ca/documents/Acts/P06P5.pdf', kind: 'official', title: 'Alberta Personal Information Protection Act, SA 2003 c P-6.5 (King’s Printer, current as of 1 Sep 2025; read in the Internet Archive’s copy of 9 Dec 2026) — ss. 7 to 9, 14, 24, 25, 28, 32, 35, 46, 47' },
    abHia:    { url: 'https://kings-printer.alberta.ca/documents/Acts/H05.pdf', kind: 'official', title: 'Alberta Health Information Act, RSA 2000 c H-5 (King’s Printer, current as of 2 July 2026; read in the Internet Archive’s copy of 21 Dec 2026) — ss. 1, 7, 12, 34' },
    pipeda:   { url: 'https://laws-lois.justice.gc.ca/eng/acts/P-8.6/FullText.html', kind: 'official', title: 'Personal Information Protection and Electronic Documents Act (Canada), SC 2000 c 5 — s. 8 and Schedule 1, clause 4.9' },
    mibGuide: { url: 'https://www.mib.com/webcontent/consumer_guide_french.pdf', kind: 'market', title: 'MIB — A Consumer’s Guide to MIB’s Underwriting Services, for Canadian residents (PDF in English and French, 27 Aug 2021)' },
    mibFile:  { url: 'https://www.mib.com/request_your_record.html', kind: 'market', title: 'MIB — Request your MIB Consumer File (page, read 2026-12-25)' },
    mibFix:   { url: 'https://www.mib.com/how_to_dispute_your_consumer_file.html', kind: 'market', title: 'MIB — How to dispute your MIB Consumer File (page, read 2026-12-25)' },
    // step 36: when two policies cover the same bill
    ccPhi:    { url: 'https://www.consumer.org.hk/f/initiative_detail/301160/Medical_Insurance_Report_Final_v2.pdf', kind: 'official', title: 'Consumer Council (Hong Kong) — Creating Sustainable Value for Private Health Insurance Market in Hong Kong, “Double Insurance”, pp. 80–81 (PDF, May 2019)' },
    ifecMed:  { url: 'https://www.ifec.org.hk/web/en/financial-products/insurance/product-types/medical-insurance.page', kind: 'official', title: 'Investor and Financial Education Council (Hong Kong) — Medical insurance (page, read 2026-12-25)' },
    ifecCi:   { url: 'https://www.ifec.org.hk/web/en/financial-products/insurance/product-types/critical-illness-insurance.page', kind: 'official', title: 'Investor and Financial Education Council (Hong Kong) — Critical illness insurance (page, read 2026-12-25)' },
    clicTwo:  { url: 'https://www.clic.org.hk/en/topics/insurance/general_matters_concerning_all_types_of_insurance/q6', kind: 'reported', title: 'Community Legal Information Centre (Hong Kong) — Several insurance policies covering the same risk, question 6 (page, read 2026-12-25)' },
    abActTwo: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 513, 544 (sharing a loss, not for accident and sickness insurance); Part 5, Subpart 6 (accident and sickness insurance)' },
    clhiaG4:  { url: 'https://www.clhia.ca/en-ca/Industry/clhia-guidelines/g04-coordination-of-benefits-group-health-and-dental', kind: 'market', title: 'Canadian Life and Health Insurance Association (the insurers’ trade body) — Guideline G4, Coordination of Benefits, Group Health and Dental (2016; PDF linked on the page)' },
    clhiaCob: { url: 'https://www.clhia.ca/en-ca/Consumers/Understanding-the-Coordination-of-Benefits', kind: 'market', title: 'Canadian Life and Health Insurance Association (the insurers’ trade body) — Understanding the Coordination of Benefits (page, read 2026-12-25)' },
    abHcia:   { url: 'https://kings-printer.alberta.ca/documents/Acts/A20.pdf', kind: 'official', title: 'Alberta Health Care Insurance Act, RSA 2000 c A-20 (King’s Printer, current as of 1 Oct 2026; read in the Internet Archive’s copy of 14 Dec 2026) — ss. 26, 77' },
    caDentalAb: { url: 'https://www.canada.ca/en/services/benefits/dental/dental-care-plan/providers/fact-sheet-ab.html', kind: 'official', title: 'Government of Canada — Canadian Dental Care Plan and Alberta’s dental programs: who pays first (page, read 2026-12-25)' },
    fcacHealth: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/insurance/health.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Health insurance (page, read 2026-12-25)' },
    // step 37: when a baby is coming
    haBaby: { url: 'https://www.ha.org.hk/visitor/fees_and_charges.asp?lang=ENG', kind: 'official', title: 'Hospital Authority (Hong Kong) — Fees and Charges, with the Minimum Obstetric Package Charge for Non-eligible Persons (page, read 2026-12-25)' },
    haAnte: { url: 'https://www.info.gov.hk/gia/general/202607/03/P2026070200739.htm', kind: 'official', title: 'Hong Kong Government — Antenatal service of the Department of Health’s Maternal and Child Health Centres to be integrated into the Hospital Authority in phases (press release, 3 Jul 2026)' },
    ldMat: { url: 'https://www.labour.gov.hk/eng/public/wcp/MaternityProtection.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — Maternity Protection (guide to the Employment Ordinance, PDF, January 2026)' },
    ldPat: { url: 'https://www.labour.gov.hk/eng/public/wcp/ConciseGuide/07.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — A Concise Guide to the Employment Ordinance, chapter 7: Paternity Leave (PDF)' },
    csoBonus: { url: 'https://www.cso.gov.hk/newbornbabybonus/eng/index.htm', kind: 'official', title: 'Chief Secretary for Administration’s Office (Hong Kong) — Newborn Baby Bonus (page, read 2026-12-25)' },
    tenBaby: { url: 'https://www.10life.com/en/blog/Compare-the-Maternity-Benefits-of-High-End-Medical-Insurance-Products?locale=en', kind: 'market', title: '10Life (comparison site) — What pregnancy insurance really covers (page updated 22 Oct 2025, data of April 2025)' },
    fwdBaby: { url: 'https://www.fwd.com.hk/files/v3/assets/blta9d684affff23c8c/blt57517f74a89d5c63/one-n-all-medical-insurance-plan-en.pdf', kind: 'market', title: 'FWD Life (Hong Kong) — One-n-All Medical Insurance Plan (brochure PMH252AE2507, PDF): pregnancy complications' },
    cignaBaby: { url: 'https://image2.comms.cigna.com/Web/CignaGHBIntl/%7Bb3bf7c5c-88fc-437d-809b-0716c00099c0%7D_CGHO_Hong_Kong_Product_Summary_EN_02_2025.pdf', kind: 'market', title: 'Cigna Worldwide General Insurance (Hong Kong) — Cigna Global Health Options, product summary (PDF, February 2025)' },
    ahcipBaby: { url: 'https://www.alberta.ca/ahcip-what-is-covered', kind: 'official', title: 'Government of Alberta — Health care services covered in Alberta: doctors, hospital stays and rooms (page, read 2026-12-25)' },
    ahsMidwife: { url: 'https://www.albertahealthservices.ca/info/Page15424.aspx', kind: 'official', title: 'Alberta Health Services — Midwifery Services in Alberta, information for Albertans (page, read 2026-12-25)' },
    eiBaby: { url: 'https://www.canada.ca/en/services/benefits/ei/ei-maternity-adoption-parental/benefit-amount.html', kind: 'official', title: 'Government of Canada — EI maternity, adoption and parental benefits: How much you could receive (page of 16 Dec 2026)' },
    eiBabyElig: { url: 'https://www.canada.ca/en/services/benefits/ei/ei-maternity-adoption-parental/eligibility.html', kind: 'official', title: 'Government of Canada — EI maternity, adoption and parental benefits: Do you qualify (page of 14 Dec 2026)' },
    abLeave: { url: 'https://www.alberta.ca/maternity-parental-leave', kind: 'official', title: 'Government of Alberta — Employment standards: maternity and parental leave (page, read 2026-12-25)' },
    abBirth: { url: 'https://www.alberta.ca/register-birth', kind: 'official', title: 'Government of Alberta — Register a birth (page, read 2026-12-25)' },
    ahcipAdd: { url: 'https://www.alberta.ca/ahcip-update-status', kind: 'official', title: 'Government of Alberta — Alberta Health Care Insurance Plan, health card updates: adding a child (page, read 2026-12-25)' },
    ahcipKid: { url: 'https://www.alberta.ca/ahcip-temporary-residents', kind: 'official', title: 'Government of Alberta — Health care coverage for temporary residents: children of parents not eligible (page, read 2026-12-25)' },
    // step 38: when you are off sick for a long time
    ldSick: { url: 'https://www.labour.gov.hk/eng/public/wcp/ConciseGuide/05.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — A Concise Guide to the Employment Ordinance, chapter 5: Sickness Allowance (PDF)' },
    ldEnd: { url: 'https://www.labour.gov.hk/eng/public/wcp/ConciseGuide/09.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — A Concise Guide to the Employment Ordinance, chapter 9: Termination of Contract of Employment (PDF)' },
    ldProt: { url: 'https://www.labour.gov.hk/eng/public/wcp/ConciseGuide/10.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — A Concise Guide to the Employment Ordinance, chapter 10: Employment Protection (PDF)' },
    eocCode: { url: 'https://www.eoc.org.hk/Upload/cc26d004-b785-4ee7-8673-f92925df889f/ddocop_e_8969.pdf', kind: 'official', title: 'Equal Opportunities Commission (Hong Kong) — Disability Discrimination Ordinance, Code of Practice on Employment (2011, PDF), chapter 7' },
    yfIncome: { url: 'https://www.yflife.com/sites/default/files/brochure/QI_MDI_E.pdf', kind: 'market', title: 'YF Life (Hong Kong) — Money-back Disability Income Protector (brochure PSP-181-V2-0626H-E, PDF)' },
    msigCare: { url: 'https://www.msig.com.hk/en/personal-insurance/careplus-hospital-cash-insurance', kind: 'market', title: 'MSIG Insurance (Hong Kong) — CarePlus Hospital Cash Insurance (page, read 2026-12-25)' },
    eiSickTop: { url: 'https://www.canada.ca/en/services/benefits/ei/ei-sickness.html', kind: 'official', title: 'Government of Canada — EI sickness benefits: What these benefits offer (page of 14 Dec 2026)' },
    eiSickApply: { url: 'https://www.canada.ca/en/services/benefits/ei/ei-sickness/apply.html', kind: 'official', title: 'Government of Canada — EI sickness benefits: Apply (page of 22 Oct 2026)' },
    eiSickAfter: { url: 'https://www.canada.ca/en/services/benefits/ei/ei-sickness/after-applying.html', kind: 'official', title: 'Government of Canada — EI sickness benefits: After you apply (page of 22 Oct 2026)' },
    abIllLeave: { url: 'https://www.alberta.ca/long-term-illness-injury-leave', kind: 'official', title: 'Government of Alberta — Employment standards: long-term illness and injury leave (page, read 2026-12-25)' },
    abIllDir: { url: 'https://www.alberta.ca/general-illness-leave-directive', kind: 'official', title: 'Government of Alberta — General illness leave directive, managers and opted out or excluded employees (effective 5 Mar 2019; page, read 2026-12-25)' },
    cppDisGet: { url: 'https://www.canada.ca/en/services/benefits/publicpensions/cpp-disability-benefit/receive-benefits.html', kind: 'official', title: 'Government of Canada — Canada Pension Plan disability benefits: Receiving your benefit (page, read 2026-12-25)' },
    // step 39: when you can no longer decide for yourself
    hkCap501: { url: 'https://www.elegislation.gov.hk/hk/cap501', kind: 'official', title: 'Enduring Powers of Attorney Ordinance (Cap. 501), Hong Kong e-Legislation — ss. 4, 5, 8, 12: registration, how it is signed, what it may cover, the attorney’s duties (version of 1 Dec 2013; text read through the Hong Kong Legal Information Institute’s copy)' },
    hkCap501A: { url: 'https://www.elegislation.gov.hk/hk/cap501A', kind: 'official', title: 'Enduring Powers of Attorney (Prescribed Form) Regulation (Cap. 501A), Hong Kong e-Legislation — the list of powers a donor may tick, and the prescribed forms (text read through the Hong Kong Legal Information Institute’s copy)' },
    hkEpaReply: { url: 'https://www.info.gov.hk/gia/general/202604/29/P2026042900338.htm', kind: 'official', title: 'Hong Kong Government — LCQ13: Enduring powers of attorney (written reply, 29 Apr 2026)' },
    hkEpaCount: { url: 'https://gia.info.gov.hk/general/202306/28/P2023062800356_423633_1_1687928573449.pdf', kind: 'official', title: 'Hong Kong Government — Number of Enduring Powers of Attorney Registered, 2018 to 2022 (Annex 2 to a Legislative Council reply, 28 June 2023, PDF)' },
    hkLrcPlan: { url: 'https://www.hkreform.gov.hk/en/implementation/index.htm', kind: 'official', title: 'Law Reform Commission of Hong Kong — Implementation of the recommendations: Enduring powers of attorney: personal care, latest position (page, read 2026-12-25)' },
    hkGbFaq: { url: 'https://www.adultguardianship.org.hk/content.aspx?id=faq5&lang=en', kind: 'official', title: 'Guardianship Board (Hong Kong) — Frequently asked questions, Part V: Exercise of guardian’s powers (page, read 2026-12-25)' },
    hkCap136: { url: 'https://www.elegislation.gov.hk/hk/cap136', kind: 'official', title: 'Mental Health Ordinance (Cap. 136), Hong Kong e-Legislation — ss. 7, 10B, 11 (the court and a committee of the estate), 44B(8), 59R (guardianship and the monthly sum) (version of 16 Nov 2026; text read through the Hong Kong Legal Information Institute’s copy)' },
    pruAppoint: { url: 'https://www.prudential.com.hk/scws/pages/en/customer-support/SmartAppoint-Service', kind: 'market', title: 'Prudential Hong Kong — SmartAppoint Service (page, read 2026-12-25)' },
    sunIncap: { url: 'https://www.sunlife.com.hk/content/dam/sunlife/regional/hong-kong/documents/incapacity_support_service_flyer_en.pdf', kind: 'market', title: 'Sun Life Hong Kong — Incapacity Support Service (leaflet, June 2026, PDF)' },
    abPoaAct: { url: 'https://kings-printer.alberta.ca/documents/Acts/P20.pdf', kind: 'official', title: 'Alberta Powers of Attorney Act, RSA 2000 c P-20 (King’s Printer; read in an archived copy, current as of 1 Feb 2023) — ss. 2, 5, 7, 8, 13' },
    abEpaPage: { url: 'https://www.alberta.ca/enduring-power-of-attorney', kind: 'official', title: 'Government of Alberta — Enduring power of attorney (page, read 2026-12-25)' },
    caPoaGuide: { url: 'https://www.canada.ca/en/employment-social-development/corporate/seniors/forum/power-attorney-financial.html', kind: 'official', title: 'Federal, Provincial and Territorial Ministers Responsible for Seniors (Canada) — What every older Canadian should know about: Powers of attorney (for financial matters and property) and joint bank accounts (page of 7 May 2025)' },
    abTrustPage: { url: 'https://www.alberta.ca/trusteeship', kind: 'official', title: 'Government of Alberta — Trusteeship for adults (page, read 2026-12-25)' },
    abAgta: { url: 'https://kings-printer.alberta.ca/documents/Acts/A04P2.pdf', kind: 'official', title: 'Alberta Adult Guardianship and Trusteeship Act, SA 2008 c A-4.2 (King’s Printer, current as of 1 Apr 2026; read in the Internet Archive’s copy of 30 Oct 2026) — ss. 55, 60, 85' },
    abActCannot: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 684, 691 (life), 738, 740 (accident and sickness): paying money into court, paying a representative' },
    // step 40: when you employ someone at home
    hkHelperLeaf: { url: 'https://www.labour.gov.hk/eng/public/pdf/ecd/HelperInsure.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — Employers of Domestic Helpers must take out Employees’ Compensation Insurance (leaflet, Feb 2018, PDF)' },
    hkHelperFaq: { url: 'https://www.labour.gov.hk/eng/faq/cap282a_whole.htm', kind: 'official', title: 'Labour Department (Hong Kong) — The Employees’ Compensation Ordinance: Compulsory Insurance, questions and answers (page, read 2026-12-25)' },
    hkCap282: { url: 'https://www.elegislation.gov.hk/hk/cap282', kind: 'official', title: 'Employees’ Compensation Ordinance (Cap. 282), Hong Kong e-Legislation — ss. 2, 15, 40, 44, 48 and the Fourth Schedule (version of 14 May 2026; text read through the Hong Kong Legal Information Institute’s copy)' },
    hkFdhGuide: { url: 'https://www.fdh.labour.gov.hk/res/pdf/FDHguideEnglish.pdf', kind: 'official', title: 'Labour Department (Hong Kong) — Practical Guide for Employment of Foreign Domestic Helpers, with a specimen of the Standard Employment Contract, ID 407 (Nov 2026, PDF)' },
    axaHelper: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/products/home/helper/helpershield-insurance-policy.pdf', kind: 'market', title: 'AXA General Insurance Hong Kong, sold by HSBC — HelperShield Insurance, the policy (wording SEP0822, PDF)' },
    chubbPartTime: { url: 'https://www.hangseng.com/en-hk/personal/insurance-mpf/accident-household/part-time-domestic-helper/', kind: 'market', title: 'Hang Seng Bank — Part-time Domestic Helper Insurance Plan, underwritten by Chubb (page, read 2026-12-25)' },
    abWcReg: { url: 'https://kings-printer.alberta.ca/documents/Regs/2002_325.pdf', kind: 'official', title: 'Alberta Workers’ Compensation Regulation, AR 325/2002 (King’s Printer, current as of 1 Sept 2025; read in the Internet Archive’s copy of 21 Feb 2026) — s. 2 and Schedule A' },
    wcbHome: { url: 'https://rm.wcb.ab.ca/WCB.RateManual.WebServer/Industry/IndustryDetails/87300', kind: 'official', title: 'Workers’ Compensation Board – Alberta — Premium Rate Manual, industry 87300: Domestic Help, Homeowner Only (page, read 2026-12-25)' },
    wcbOptional: { url: 'https://www.wcb.ab.ca/assets/pdfs/public/policy/manual/printable_pdfs/0602_1.pdf', kind: 'official', title: 'Workers’ Compensation Board – Alberta — Policy 06-02, Optional Coverage, Part I (5 Jan 2021, PDF)' },
    abDomestic: { url: 'https://www.alberta.ca/es-exceptions-domestic-employees', kind: 'official', title: 'Government of Alberta — Domestic employees: Employment standards exceptions (page, read 2026-12-25)' },
    abCaregiver: { url: 'https://www.alberta.ca/es-exceptions-caregivers', kind: 'official', title: 'Government of Alberta — Caregivers: Employment standards exceptions (page, read 2026-12-25)' },
    craHome: { url: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/special-situations/employing-a-caregiver-baby-sitter-domestic-worker.html', kind: 'official', title: 'Canada Revenue Agency — Payments to caregivers, babysitters and domestic workers (page of 6 July 2026)' },
    craT4001: { url: 'https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/t4001/employers-guide-payroll-deductions-remittances.html', kind: 'official', title: 'Canada Revenue Agency — T4001, Employers’ Guide: Payroll Deductions and Remittances (2025 edition, read 2026-12-25)' },
    esdcCare: { url: 'https://www.canada.ca/en/employment-social-development/services/foreign-workers/caregiver/requirements.html', kind: 'official', title: 'Employment and Social Development Canada — Hire a temporary worker as an in-home caregiver: Program requirements (page, read 2026-12-25)' },
    tdHome: { url: 'https://www.tdinsurance.com/content/dam/tdinsurance/document/pdf/products-services/homeowner.pdf', kind: 'market', title: 'TD Insurance (Canada) — Homeowner, Principal Residence: the policy wording (Feb 2026, PDF)' },
    // step 41: when you rent your home
    hkCap344: { url: 'https://www.elegislation.gov.hk/hk/cap344', kind: 'official', title: 'Building Management Ordinance (Cap. 344), Hong Kong e-Legislation — s. 28 (version of 13 July 2025; text read through the Hong Kong Legal Information Institute’s copy)' },
    hkCap344b: { url: 'https://www.elegislation.gov.hk/hk/cap344B', kind: 'official', title: 'Building Management (Third Party Risks Insurance) Regulation (Cap. 344B), Hong Kong e-Legislation — ss. 3 and 4 (version of 27 July 2023; text read through the Hong Kong Legal Information Institute’s copy)' },
    ccHomeIns: { url: 'https://www.consumer.org.hk/en/press-release/498-home-insurance', kind: 'official', title: 'Consumer Council (Hong Kong) — Home insurance premiums and insured items vary substantially (CHOICE issue 498, 2018; page read 2026-12-25)' },
    clicLeak: { url: 'https://www.clic.org.hk/en/topics/Nuisance/water-seepage/civil-litigation/parties-to-proceedings/owners-of-source-flats', kind: 'reported', title: 'Community Legal Information Centre (Hong Kong) — Water seepage: owners of source flats (page, read 2026-12-25)' },
    lcqPrhClaim: { url: 'https://www.info.gov.hk/gia/general/200801/16/P200801160121.htm', kind: 'official', title: 'Hong Kong Government — LCQ9: Public rental housing tenants’ claims for compensation (16 Jan 2008)' },
    lcqPrhLeak: { url: 'https://www.info.gov.hk/gia/general/202601/28/P2026012800345p.htm', kind: 'official', title: 'Hong Kong Government — LCQ8: Water seepage problems in public housing (28 Jan 2026)' },
    axaHome: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/home/the-policy.pdf', kind: 'market', title: 'AXA General Insurance Hong Kong, sold by HSBC — ResidenceSurance, the policy (wording SHN1023, PDF)' },
    qbeHome: { url: 'https://www.qbe.com/media/qbe/asia/hongkong/files/qtouch/business-insurance/0926/hk-home-plus-policy-wording.pdf', kind: 'market', title: 'QBE Hongkong & Shanghai Insurance — Home Plus Protection Package, the policy wording (PDF, read 2026-12-25)' },
    abRta: { url: 'https://kings-printer.alberta.ca/documents/Acts/R17P1.pdf', kind: 'official', title: 'Alberta Residential Tenancies Act, SA 2004 c R-17.1 (King’s Printer, current as of 15 May 2025; read in the Internet Archive’s copy of 2 Mar 2026) — ss. 3 and 40' },
    abStartTen: { url: 'https://www.alberta.ca/starting-a-tenancy', kind: 'official', title: 'Government of Alberta — Starting a tenancy (page, read 2026-12-25)' },
    abFireTen: { url: 'https://www.alberta.ca/system/files/sartr-landlords-tenants-wildfires.pdf', kind: 'official', title: 'Government of Alberta — Landlords and Tenants: tips to follow during wildfires and the recovery (9 Aug 2024, PDF)' },
    fcacHome: { url: 'https://www.canada.ca/en/financial-consumer-agency/services/insurance/home.html', kind: 'official', title: 'Financial Consumer Agency of Canada — Home insurance, with a section on tenant’s insurance (page, read 2026-12-25)' },
    tdTenant: { url: 'https://www.tdinsurance.com/content/dam/tdinsurance/document/pdf/products-services/tenant.pdf', kind: 'market', title: 'TD Insurance (Canada) — Tenant: the policy wording (Feb 2026, PDF)' },
    // step 42: when you drive
    hkCap272: { url: 'https://www.elegislation.gov.hk/hk/cap272', kind: 'official', title: 'Motor Vehicles Insurance (Third Party Risks) Ordinance (Cap. 272), Hong Kong e-Legislation — ss. 4, 6 and 12 (version of 24 Aug 2025; text read through the Hong Kong Legal Information Institute’s copy)' },
    hkCap272a: { url: 'https://www.elegislation.gov.hk/hk/cap272A', kind: 'official', title: 'Motor Vehicles Insurance (Third Party Risks) Regulations (Cap. 272A), Hong Kong e-Legislation — reg. 27 (version of 24 Aug 2025; text read through the Hong Kong Legal Information Institute’s copy)' },
    tdMotor: { url: 'https://www.td.gov.hk/en/public_services/licences_and_permits/motor_vehicle_insurance_scam/index.html', kind: 'official', title: 'Transport Department (Hong Kong) — Motor vehicle insurance scam, with the penalties for driving uninsured (page, read 2026-12-25)' },
    mibHelp: { url: 'https://www.mibhk.com.hk/eng/ClaimingCompensation_HowWeCanHelp.php', kind: 'official', title: 'Motor Insurers’ Bureau of Hong Kong — How we can help (page, read 2026-12-25)' },
    mibStats: { url: 'https://www.mibhk.com.hk/diymodule/docBimg_pdf/2607141710512_TOCI_2025.pdf', kind: 'official', title: 'Motor Insurers’ Bureau of Hong Kong — First Fund statistics: types of claims incurred, to 2025 (PDF)' },
    ccMotor: { url: 'https://www.consumer.org.hk/en/press-release/489-motor-insurance', kind: 'official', title: 'Consumer Council (Hong Kong) — Premiums of comprehensive car insurance (17 Jul 2017; page read 2026-12-25)' },
    axaCar: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/car/the-policy.pdf', kind: 'market', title: 'AXA General Insurance Hong Kong, sold by HSBC — Motor Insurance, the policy (PDF, read 2026-12-25)' },
    qbeCar: { url: 'https://www.qbe.com/media/qbe/asia/hongkong/files/qtouch/policy-wording/private-motor_policy-wording.pdf', kind: 'market', title: 'QBE Hongkong & Shanghai Insurance — Motor Supersurance, the private car policy wording (PDF, read 2026-12-25)' },
    abAutoPage: { url: 'https://www.alberta.ca/automobile-insurance', kind: 'official', title: 'Government of Alberta — Automobile insurance (page, read 2026-12-25)' },
    abInsAuto: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026; read in the Internet Archive’s copy of 24 Oct 2026) — s. 571: the least a liability policy must cover' },
    abTsaIns: { url: 'https://kings-printer.alberta.ca/documents/Acts/T06.pdf', kind: 'official', title: 'Alberta Traffic Safety Act, RSA 2000 c T-6 (King’s Printer, current as of 2 Jul 2026; read in the Internet Archive’s copy of 4 Dec 2026) — s. 54: insurance required' },
    abSpf1: { url: 'https://open.alberta.ca/dataset/2df20e09-0659-474b-a97a-058a81fd1b7c/resource/f01cfb6b-2550-4ddc-af8b-56e58bccd5ba/download/tbf-insurance-spf1-standard-automobile-policy-2022-01.pdf', kind: 'official', title: 'Alberta Superintendent of Insurance — Standard Owner’s Automobile Policy, S.P.F. No. 1 (effective 1 Jan 2022; replaced on 1 Jan 2027, PDF)' },
    abCare25: { url: 'https://open.alberta.ca/dataset/05d7b6b1-ed14-40f6-8044-87f050b521b1/resource/a89fb33a-e4d2-4118-a982-2ee2cf465ac6/download/tbf-care-first-auto-insurance-2025-08.pdf', kind: 'official', title: 'Government of Alberta — Care-First Auto Insurance, intentions paper (Aug 2025, PDF)' },
    abReform: { url: 'https://www.alberta.ca/automobile-insurance-reform', kind: 'official', title: 'Government of Alberta — Automobile insurance reform: Care-First (page, read 2026-12-25)' },
    abBenefits: { url: 'https://open.alberta.ca/dataset/76feee6f-7a5c-47ac-958d-8181c74bc5ab/resource/a0b11540-1c80-4a77-bd51-71109adbbd39/download/tbf-care-first-official-benefits-table.pdf', kind: 'official', title: 'Government of Alberta — Care-First Official Benefits Table (Dec 2026, in effect from 1 Jan 2027, PDF)' },
    abMvac: { url: 'https://www.alberta.ca/injured-by-an-uninsured-or-unknown-driver', kind: 'official', title: 'Government of Alberta — Motor Vehicle Accident Claims Program: injured by an uninsured or unknown driver (page, read 2026-12-25)' },
    abMvacOwe: { url: 'https://www.alberta.ca/uninsured-drivers', kind: 'official', title: 'Government of Alberta — Motor Vehicle Accident Claims Program: uninsured drivers (page, read 2026-12-25)' },
    // step 43: when you travel
    immdAbroad: { url: 'https://www.immd.gov.hk/eng/services/Assistance_Outside_Hong_Kong.html', kind: 'official', title: 'Immigration Department (Hong Kong) — Assistance outside Hong Kong: what can and cannot be provided (page, read 2026-12-25)' },
    ccTrip: { url: 'https://www.consumer.org.hk/en/press-release/p-582-travel-insurance', kind: 'official', title: 'Consumer Council (Hong Kong) — Survey of 27 single-trip travel insurance plans (15 Apr 2025; page read 2026-12-25)' },
    ccTripCase: { url: 'https://www.consumer.org.hk/en/press-release/p-589-travel-insurance-complaints', kind: 'official', title: 'Consumer Council (Hong Kong) — Three complaints about travel insurance (17 Nov 2025; page read 2026-12-25)' },
    axaTrip: { url: 'https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/travel/the-policy.pdf', kind: 'market', title: 'AXA General Insurance Hong Kong, sold by HSBC — TravelSurance, the policy (for applications from 23 Jun 2024, PDF)' },
    qbeTrip: { url: 'https://www.qbe.com/media/qbe/asia/hongkong/files/qtouch/policy-wording/single-travel-_-policy-wording_rv1.pdf', kind: 'market', title: 'QBE Hongkong & Shanghai Insurance — Single travel, the policy wording (file dated Oct 2022, PDF, read 2026-12-25)' },
    ahcipOut: { url: 'https://www.alberta.ca/ahcip-coverage-outside-canada', kind: 'official', title: 'Government of Alberta — Health care coverage outside Canada (page, read 2026-12-25)' },
    ahcipIn: { url: 'https://www.alberta.ca/ahcip-coverage-in-canada', kind: 'official', title: 'Government of Alberta — Health care coverage in Canada (page, read 2026-12-25)' },
    ahcipClaim: { url: 'https://www.alberta.ca/ahcip-submit-claim', kind: 'official', title: 'Government of Alberta — Submit a claim for insured health services (page, read 2026-12-25)' },
    gacTrip: { url: 'https://travel.gc.ca/travelling/documents/travel-insurance', kind: 'official', title: 'Government of Canada — Trip interruption and travel health insurance (2 Sep 2026; page read 2026-12-25)' },
    tdTrip: { url: 'https://www.td.com/content/dam/tdinsurance/document/pdf/products-services/tdaff-multi-trip-medical-plan-policy-en.pdf', kind: 'market', title: 'TD Insurance (Canada) — Multi-Trip Medical Plan, the policy (PDF, read 2026-12-25)' },
    abActKeep: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — ss. 643(2)(f), 651(3)–(4), 658(2)–(4): options a policy must set out, cover during the period of grace, reinstatement' },
    abActLoan: { url: 'https://kings-printer.alberta.ca/documents/Acts/I03.pdf', kind: 'official', title: 'Alberta Insurance Act, RSA 2000 c I-3 (King’s Printer, current as of 14 May 2026) — s. 643(2)(f): what a life policy must set out, including any loan option; s. 658(3)–(4): reinstatement repays premiums and other indebtedness with interest' },
    osfi10q:  { url: 'https://open.canada.ca/data/en/dataset/1358284b-26e7-4c69-abd8-398d3da2c270', kind: 'official', title: 'Office of the Superintendent of Financial Institutions (Canada), Open Government — Life insurance companies, return 10Q (Life Quarterly, inactive since fiscal 2023), Total Canadian Life Companies: policy / certificate loans and total assets; and the data dictionary of the returns that replaced it (LF1–LF3)' }
  };

  // ---- Roadmap step 5: the real-data block. ONE owner of every table value the two real-data dissections quote,
  // copied from the primary table on the date read. test.js fails if a figure's text and this block disagree, and
  // `node test.js --live` re-reads the official tables (C&SD API, Statistics Canada WDS) and fails if they moved.
  var REAL_DATA = {
    read: '2026-12-07',
    ages: [30, 40, 50, 60],
    // q(x): probability that someone alive at exact age x dies before x+1. l(x): survivors at exact age x.
    hkLife: { src: 'csdLife', table: '115-01021', period: '2025',
              qx: { m: [0.00044092, 0.00094271, 0.00252938, 0.00602207], f: [0.00027311, 0.00046424, 0.00129843, 0.00287388] },
              l40: { m: 985654, f: 990646 }, l65: { m: 901383, f: 948051 } },
    abLife: { src: 'scLife', table: '13-10-0114-01', period: '2022/2024',
              qx: { m: [0.00182, 0.00239, 0.00369, 0.00775], f: [0.00090, 0.00118, 0.00214, 0.00474] },
              qxVectors: { m: [123311513, 123311543, 123311573, 123311603], f: [123311514, 123311544, 123311574, 123311604] },
              l40: { m: 95689, f: 97427 }, l65: { m: 84308, f: 90387 } },
    // new cancer cases per 100,000 a year, age bands 30–34, 40–44, 50–54, 60–64
    abCancer: { src: 'scCancer', table: '13-10-0111-01', period: '2023',
                per100k: { m: [53.8, 146.8, 364.2, 1054.3], f: [106.5, 295.1, 506.1, 888.8] },
                vectors: { m: [43910048, 43910056, 43910064, 43910072], f: [43914288, 43914296, 43914304, 43914312] } },
    hkCancer: { src: 'hkcar', period: '2024', cases: { m: 19457, f: 20315 }, medianAge: { m: 70, f: 64 }, before75: { m: 4, f: 4 } },
    // standard monthly premium, HK$1,000,000 sum insured, non-smoker, age last birthday 30 / 40 / 50 / 60
    hkPrice: { yearly: { src: 'btYearly', m: [38, 68, 152, 472], f: [29, 48, 113, 258] },
               level20: { src: 'btLevel', m: [72, 170, 517, 1718], f: [53, 114, 319, 1189] } },
    // average monthly rate, 20-year term, C$500,000, non-smoker, age bands 30–34 / 40–44 / 50–54; not offered 55+
    caPrice: { src: 'policyme', m: [28.14, 50.60, 157.25, null], f: [19.82, 36.97, 105.73, null] },
    // ---- step 6 (read 2026-12-07) ----
    // Hong Kong ICB, claim-related complaints closed in 2025 (Annual Report 2025-2026, Table 2 rows / columns, Table 3)
    icb: { src: 'icbAr', period: '2025', closed: 447,
           nature: { terms: 244, excluded: 76, nondisclosure: 60, amount: 51, conditions: 9, other: 7 },
           policy: { medical: 205, travel: 94, ci: 75, pa: 43, fire: 12, other: 8, life: 6, motor: 4 },
           outcome: { settled: 113, noCase: 194, withdrawn: 84, panel: 56, panelForComplainant: 11, panelForInsurer: 45 },
           paidTo: 124, paidHKDm: 13.6,
           // ICB's survey of its member insurers, personal insurance claims in 2025 (Annual Report 2025-2026, chairman's review)
           survey: { claimsM: 4, paidHKDbn: 44.1, settledPct: 91, responsePct: 66, marketPct: 90 } },
    // OLHI, Canada-wide, year ended 31 Mar 2026 (2026 Annual Report, pp. 14, 17, 19)
    olhi: { src: 'olhiAr', period: '2025-2026', complaints: 486, claim: 317,
            product: { disability: 124, life: 113, ehcDental: 98, travel: 67, accidentSickness: 48, retirement: 17, investment: 10, other: 9 },
            inquiries: 6813, abInquiries: 565,
            byFunction: { claim: 317, product: 77, service: 71, marketing: 10, underwriting: 10, unknown: 1 } }, // step 15: complaints by company function (p. 19); no replacement category
    // How fast medical costs rise. Three different measures, each from its owner:
    // price of care (consumer price index, health), total health spending (health accounts), spending through insurance.
    hkCpi: { src: 'csdCpi', table: '510-60003', health: { 2015: 84.0, 2024: 104.1, 2025: 105.7 }, yoy: { 2024: 2.7, 2025: 1.6 }, all: { 2015: 91.0, 2025: 108.9 } },
    // HK$ million (che, privIns) and HK$ per head; che prev = 2023/24, last = 2024/25; privIns first = 2014/15, last = 2024/25
    hkDha: { src: 'dha', period: '2024/25', che: { prev: 250022, last: 262513 }, perHead: 34890, privIns: { first: 10491, last: 26399 } },
    abCpi: { src: 'scCpi', table: '18-10-0005-01', vectors: { health: 41694710, all: 41694625 },
             health: { 2015: 139.8, 2023: 154.8, 2024: 159.5, 2025: 162.9 }, all: { 2015: 133.7, 2025: 172.2 } },
    cihi: { src: 'cihi', abPerHead: { 2025: 9986, 2026: 10426 }, abPct: 4.4, caPrivInsPerHead: { 2023: 1058.0, 2024: 1153.6 }, caPrivPct: 9.0 },
    // ---- step 7: money flows (read 2026-12-08) ----
    // Hong Kong IA Practice Note on commission spreading for regular-premium participating policies (as reported by DLA Piper;
    // ia.org.hk refuses automated reading, HTTP 403). firstYearMaxPct: the most of the total commission payable in policy year 1;
    // spreadYears: the rest spread evenly over at least this many years, or the premium payment term if shorter.
    hkSpread: { src: 'dlaIa', read: '2026-12-08', issued: '30 Jul 2025', effective: '1 January 2026', firstYearMaxPct: 70, spreadYears: 5 },
    // Alberta: the only commission-disclosure duty in AR 122/2001 (restricted certificates), and the province's own replacement form
    abPay: { src: 'abIaar', read: '2026-12-08', reg: 'AR 122/2001', section: 's. 15(4)', consolidatedTo: 'AR 209/2026' },
    abForm: { src: 'abForm', read: '2026-12-08', quote: 'All new policies have some new costs, such as those for underwriting, administration and agent\'s commission.',
              md5: 'b4c675e938f31d6c6bf058f0124cf236', dated: 'May 2000', contest: 'usually two years', // step 15 (read 2026-12-10)
              dontCancel: 'DO NOT CANCEL YOUR OLD INSURANCE POLICY UNTIL THE NEW ONE IS IN FORCE AND DELIVERED.' },
    ccir: { src: 'ccirFtc', read: '2026-12-08', published: 'Sep 2018', quote: 'from compensation structures, performance targets or performance management criteria' },
    // ---- step 8: money flows, part 2 — what commission costs in total (read 2026-12-08) ----
    // Canada: life, health and medical insurance carriers (NAICS 5241), Canada-wide, C$ million, the four quarters of 2025, not seasonally
    // adjusted. Alberta is not split out. Read through Statistics Canada's WDS API (the table viewer refuses automated clients).
    caComm: { src: 'scQfs', table: '33-10-0227-01', read: '2026-12-08', period: '2025',
              quarters: ['2025-01-01', '2025-04-01', '2025-07-01', '2025-10-01'],
              vectors: { commissions: 1146160846, revenue: 1146160778 },
              commissions: [1295, 1281, 1329, 1511], revenue: [14182, 14182, 14536, 14834] },
    // Hong Kong: no market-wide commission count is readable (the IA's statistics are on ia.org.hk, HTTP 403; its quarterly long-term
    // statistics mirrored on data.gov.hk count premiums, not commission). One insurer's audited own figures instead, labelled market:
    // Hang Seng Insurance, HK$ thousand, note 14(a) movement table "Life direct participating contracts", cash flows (PDF pp. 51, 57).
    hkHsic: { src: 'hsic', read: '2026-12-08', unit: 'HK$ thousand',
              acquisition: { 2025: 2182215, 2024: 1572409 }, premiums: { 2025: 37649687, 2024: 31020959 },
              // step 12 (read 2026-12-09, same pinned PDF): income statement (p. 10) and balance sheet (p. 12), whole company, as printed.
              // investment = "Net investment income"; financeToPolicy = "Net insurance finance expenses" (the part of investment
              // income owed to policyholders); service = "Insurance service results"; profit = "Profit for the year"; liabilities =
              // "Insurance contract liabilities"; assets = "Total assets"; equity = "Total equity".
              results: { 2025: { revenue: 4114749, service: 2900161, investment: 17935226, financeToPolicy: 17077732, investResult: 857494, beforeTax: 3402688, tax: 464156, profit: 2938532, liabilities: 228144051, assets: 245861018, equity: 11784831 },
                         2024: { revenue: 3299931, service: 2383456, investment: 6159632, financeToPolicy: 5326835, investResult: 832797, beforeTax: 2829000, tax: 417246, profit: 2411754, liabilities: 188444854, assets: 206347032, equity: 11213901 } } },
    // ---- step 9: lapse in real data (read 2026-12-08) ----
    // Hong Kong: the Insurance Authority's provisional long-term statistics for 2024 (January to December, the fourth-quarter
    // release is year to date). ia.org.hk refuses automated reading (HTTP 403); data.gov.hk's historical archive holds the IA's own
    // files byte for byte (list-file-versions, then get-file at `archived`). 2025 quarters are not yet archived (version-count 0,
    // checked 2026-12-08). Individual policies, direct business. md5 pins each file as read; `node test.js --live` re-reads them.
    hkLapse: { src: 'iaLt', dataset: 'ia-ialtb-lstatsq2024q4', period: '2024', read: '2026-12-08',
               files: {
                 lapse:    { url: 'https://www.ia.org.hk/en/infocenter/statistics/files/4q24_long_B.LT.QR.8_LT_QR_(Lapse)_E.csv', archived: '20250919-1212', md5: 'da718a307e4e29f0d2089cbff8d421e3' },
                 inforce:  { url: 'https://www.ia.org.hk/en/infocenter/statistics/files/4q24_long_B.LT.QR.6_LT_QR_(IF)_E.csv', archived: '20250919-1219', md5: '54cc71e296ae78ee68e6978850c4496f' },
                 business: { url: 'https://www.ia.org.hk/en/infocenter/statistics/files/4q24_long_B.LT.QR.1_LT_QR_(NB)_E.csv', archived: '20250919-1213', md5: 'feb49a19df073c7cef59d44df3ae0d38' } },
               // policies lapsed or surrendered, by how long the policy had run: months 1–13, 14–25, after 25 (row "Total")
               lapsed: [57745, 73154, 476991],
               // the same, participating business only (row "Participating Business-Total of Participating Business")
               par: [16922, 24386, 229451],
               maturity: 177093, death: 29836,          // ended by maturity or expiry; by death or dread disease (row "Total")
               inforce: 15678670,                       // policies in force at 31 Dec 2024, other than retirement-scheme classes G and H
               newRegular: 996069 },                    // new policies sold in 2024 with non-single (regular) premiums
    // Canada: no government counts lapses. The one published Canadian lapse study (CIA / SOA, by RGA): level-premium term policies
    // of 12 insurers, policy anniversaries 2012–2017, by policy count. In the year the level period ends the premium jumps
    // (jump = average next-period / level premium); exposed = policy-years exposed; lapses; rate as published (per cent).
    caLapse: { src: 'soaShock', read: '2026-12-08', period: '2012–2017', companies: 12, md5: 'f66a72a0cfb5d6c9b2608e75c95b498e',
               t10: { before: { duration: 9, exposed: 461755, lapses: 31051, rate: 6.7 }, shock: { duration: 10, exposed: 443994, lapses: 237237, rate: 53.4 }, after: { duration: 11, exposed: 225199, lapses: 97940, rate: 43.5 }, jump: 4.5 },
               t20: { before: { duration: 19, exposed: 40383, lapses: 1429, rate: 3.5 }, shock: { duration: 20, exposed: 30201, lapses: 15545, rate: 51.5 }, jump: 5.6 } },
    // ---- step 10: what a lapse costs (read 2026-12-09) ----
    // Hong Kong: the same IA file as hkLapse (LT QR (Lapse), 2024, md5 da718a30...), its money columns — "Amount of benefit payments
    // in the period", HK$ thousand, exactly as printed (row "Total"; participating row separately). Paid in 2024 against policies
    // lapsed or surrendered in 2024, by how long the policy had run (months 1–13, 14–25, after 25). Premiums paid in are not in the
    // table. Individual business only: the bands exclude group and retirement-scheme classes, which the file's own "Total Lapse /
    // Surrender benefits paid" column includes, so OpenInsurance sums the three bands itself.
    hkLapsePaid: { src: 'iaLt', file: 'lapse', unit: 'HK$ thousand', read: '2026-12-09',
                   paid: [1929868.039471, 2637287.533496, 136474295.088203],
                   par: [689310.816825, 892105.292138, 59148287.738271],
                   maturity: 67499131.680058, death: 16067629.972763 },
    // Hong Kong, market examples (insurers' own brochures; premiums paid in are what the IA table lacks). Chubb's Golden Touch
    // Premier Saver: a surrender charge = deduction base (initial annual basic premium x 10) x the rate for the policy year, taken
    // from the account value on surrender or lapse before year 11 (p. 9); the brochure's own example is Mr. Chan, 35, US$6,500 a
    // year for 20 years (p. 6), whose year-5 charge it works out as US$6,825. Rates per cent, years 1–10, as printed.
    hkSurrenderCharge: { src: 'chubbGtps', read: '2026-12-09', md5: 'ebe1cc355526aeede7712c5011e33d6d', currency: 'US$',
                         annual: 6500, term: 20, base: 10, workedYear: 5, worked: 6825,
                         rates: { 5: [4.00, 3.60, 3.20, 2.80, 2.40, 2.00, 1.60, 1.20, 0.80, 0.40],
                                  10: [7.00, 6.50, 6.00, 5.60, 4.80, 4.00, 3.20, 2.40, 1.60, 0.80],
                                  20: [17.50, 15.75, 14.00, 12.25, 10.50, 8.75, 7.00, 5.25, 3.50, 1.75] } },
    // Hong Kong Life's Wealth Prestige (single premium, participating): "Guaranteed Cash Value that starts from 83% of the premium
    // paid, which increases over time"; non-guaranteed annual dividend from the end of policy year 3 (p. 4).
    hkGcvStart: { src: 'hklWp', read: '2026-12-09', md5: 'ff10f83b640046f871553ad1cf94d016', startPct: 83, dividendFromYear: 3,
                  // the same brochure's Case 1 (p. 6): single premium, projected total surrender value (guaranteed and not, not split) at the end of year 55
                  projection: { currency: 'US$', premium: 500000, value: 7630739, year: 55 } }, // step 17
    // Canada, market example: Empire Life's published sample contract (C$500,000 joint second-death permanent life, two smokers,
    // insurance age 28, C$3,340 a year including the policy fee, payable to 2095). Guaranteed cash value at policy years 1–20,
    // C$, as printed in its table of guaranteed values (p. 3). Premiums paid by year n = n x annual (annual mode), computed.
    caCashValue: { src: 'empireSol100', read: '2026-12-09', md5: 'b1557fc1b9372bade5325e89233e3c3b', currency: 'C$',
                   annual: 3340, sum: 500000, age: 28,
                   cv: [0, 0, 0, 0, 0, 0, 0, 0, 0, 10550, 16180, 23560, 30900, 36105, 41805, 48030, 54800, 62150, 66755, 71500],
                   // step 18: the same table's other column, "Guaranteed Paid-Up Value" (years 1–20), and how many yearly premiums the schedule runs for (2023–2094)
                   paidUp: [0, 0, 0, 0, 0, 0, 0, 0, 0, 64796, 96173, 135481, 171839, 194124, 217260, 241212, 265865, 291238, 302087, 312432],
                   premiums: 72 },
    // Alberta: the Insurance Act's lapse rules (s. 651(3) grace, s. 658 reinstatement). Days and years as enacted.
    abLapseRules: { src: 'abActLapse', read: '2026-12-09', graceDays: 30, industrialGraceDays: 28, reinstateDays: 30, reinstateYears: 2 },
    // ---- step 11: what comes back as claims (read 2026-12-09) ----
    // Hong Kong: the same two pinned IA files as step 9 (LT QR (IF) md5 54cc71e2..., LT QR (Lapse) md5 da718a30...), 2024, HK$ thousand,
    // exactly as printed. prem = "Direct Premiums receivable": [single, non-single first-year, non-single renewal] (LT QR (IF), columns 4-6);
    // paid = "Amount of benefit payments in the period": [total lapse / surrender, maturity / expiry, death / dread disease, cash value
    // options, other claims and benefits] (LT QR (Lapse), columns 12-16). Rows by the files' own names. The retirement-scheme classes
    // G and H are left out (the IF file counts them in a separate table). Class C (investment-linked) is one total in the Lapse file,
    // so the product rows are participating + other business only.
    hkClaims: { src: 'iaLt', files: ['inforce', 'lapse'], unit: 'HK$ thousand', read: '2026-12-09', period: '2024',
                rows: {
                  par:       { name: 'Participating Business-Total of Participating Business', prem: [75356336.456281, 100079957.354752, 222953784.584274], paid: [60729703.847234, 13293093.128255, 11248745.212136, 201489, 54637381.177368] },
                  other:     { name: 'Other Businesses-Total of Other Businesses', prem: [10094414.949406, 15600013.37661, 53634899.58961], paid: [46825014.4552, 53502224.543853, 4015427.898583, -119229, 29722473.292561] },
                  linked:    { name: 'Linked Long Term (Class C)-Total of Class C', prem: [11801642.6186, 1450523.79328, 10725378.9813], paid: [33486760.358736, 703814.00795, 803456.862044, 0, 6889370.51615] },
                  parMed:    { name: 'Participating Business-Accident & Health (Medical)', prem: [0, 50223, 1464521], paid: [40576, 0, 24745, 0, 595265.052995] },
                  otherMed:  { name: 'Other Businesses-Accident & Health (Medical)', prem: [3, 1486019.34234, 22457611.965], paid: [225172.35466, 1068556.648798, 472443.396416, 0, 14448278.330436] },
                  parCi:     { name: 'Participating Business-Accident & Health (Critical Illness)', prem: [-45, 3612559.70175, 49791900.04951], paid: [843620.169723, 18835.74406, 4712349.299252, 85446, 4135445.339304] },
                  otherCi:   { name: 'Other Businesses-Accident & Health (Critical Illness)', prem: [48, 156676.90566, 3107180.38987], paid: [84118.186428, 50030.264749, 942684.08554, 0, 460456.597253] },
                  parTerm:   { name: 'Participating Business-Term', prem: [0, 8134, 228595.513618], paid: [734.59986, 823, 72889.805, 0, 80.73724] },
                  otherTerm: { name: 'Other Businesses-Term', prem: [-2, 112095.51266, 1806260.96493], paid: [1991.231343, 9097, 614744.196579, -120736, 45282.47992] } },
                groups: { all: ['par', 'other', 'linked'], medical: ['parMed', 'otherMed'], ci: ['parCi', 'otherCi'], term: ['parTerm', 'otherTerm'] } },
    // Canada: Statistics Canada 33-10-0227-01, life, health and medical insurance carriers, Canada-wide, C$ million, the same four
    // quarters of 2025 as caComm (whose revenue vector this figure reuses: one owner). Alberta is not split out; no split by product.
    caClaims: { src: 'scQfs', table: '33-10-0227-01', read: '2026-12-09', period: '2025',
                vectors: { claims: 1146160828, reserves: 1146160847, investment: 1146160805 },
                claims: [10344, 10323, 10578, 10482],     // "Claims and benefits (policyholder or certificate holder benefits incurred and paid)"
                reserves: [5882, 1600, 8965, 771],        // "Increase or decrease in insurance and investment contract liabilities"
                investment: [3912, 3957, 3963, 4805] },   // "Investment revenue"
    // ---- step 12: where the rest goes (read 2026-12-09) ----
    // Hong Kong: the Insurance Authority's provisional balance sheet of the whole market at 31 Dec 2024, HK$ million, sheet "By Fund",
    // column "Long term business" (the funds insurers keep for long-term policies; retirement-scheme classes included; for insurers
    // incorporated outside Hong Kong, other than designated insurers, the Hong Kong branch only). Values exactly as the file holds them.
    // No market-wide profit or investment income is readable: the IA's annual statistics are on ia.org.hk (HTTP 403), and the
    // data.gov.hk archive holds only this balance sheet. 2025 quarters not yet archived (version-count 0, checked 2026-12-09).
    hkFin: { src: 'iaFin', dataset: 'ia-iaebs-ebsstatsq2024q4', unit: 'HK$ million', asAt: '31 Dec 2024', read: '2026-12-09',
             file: { url: 'https://www.ia.org.hk/en/infocenter/statistics/files/4q24_Industry_Financial_Info.xlsx', archived: '20250919-1218', md5: 'd3981cc8dc99a3c87fa3fac9cb3c409e' },
             longTerm: { assets: 4695723.001009, debt: 2399479.640143, equities: 1218700.969484, linked: 379761.942763,
                         liabilities: 4074780.616481, insurance: 3651053.275985, net: 620942.384528,
                         loans: 68018.970553 },   // step 16: "Loans and advances" (policy loans are inside it, not split out)
             par: { assets: 2961275.243756, insurance: 2410619.243327, loans: 56168.389372 } },   // "Of which belongs to: long term business – participating business"
    // Canada: the same Statistics Canada table and quarters as caComm / caClaims (whose claims, reserves, investment and commission
    // vectors this figure reuses: one owner). Income statement: the four quarters of 2025. Balance sheet: the last quarter of 2025.
    caRest: { src: 'scQfs', table: '33-10-0227-01', read: '2026-12-09', period: '2025',
              vectors: { totalRevenue: 1146160774, totalExpenses: 1146160822, netIncome: 1146160873,
                         assets: 1146160678, insurance: 1545660496, segregated: 1146160743, equity: 1146160762 },
              totalRevenue: [23677, 19490, 27730, 18944],    // "Total revenue"
              totalExpenses: [21612, 17463, 24953, 17051],   // "Total expenses"
              netIncome: [1846, 2053, 2433, 1680],           // "Net income or loss"
              q4: '2025-10-01',                              // balance sheet at the end of the fourth quarter of 2025
              assets: 1265624, insurance: 447468, segregated: 572744, equity: 138708 },
    // ---- step 13: if the insurer fails (read 2026-12-09) ----
    // Hong Kong: the capital rules as the law text states them. Cap. 41 and Cap. 41R read through HKLII's copy of the consolidated
    // versions (API getcapversiontoc, version ids below; `node test.js --live` re-reads the latest version and fails if a quoted
    // phrase is gone). The risk-based capital regime's start date is the FSTB's own statement.
    hkCap: { src: 'hkCap41', read: '2026-12-09', rbcFrom: '1 July 2024',
             versions: { cap41: { id: 56304, date: '2026-11-16' }, cap41R: { id: 51744, date: '2025-08-24' } },
             minPct: 50,          // r. 5(3): minimum capital amount = 50% of the prescribed capital amount
             floor: 20000000,     // r. 5(1)(c): capital base never below HK$20,000,000
             quotes: { cap41R_5: 'the minimum capital amount is determined as 50% of the prescribed capital amount',
                       cap41R_5c: '$20,000,000',
                       s35AA: 'a plan for restoring the insurer to a sound financial position',
                       s42: 'is less than the minimum capital amount for the insurer',
                       s46: 'with a view to its being transferred as a going concern to another insurer',
                       s48: 'reduce the amount of the contracts of the insurer',
                       s45: 'the assets representing a separate fund of the insurer are available only for meeting the liabilities' } },
    // Hong Kong: the proposed Policy Holders' Protection Scheme — NOT law. Option 1 was chosen in the consultation conclusions
    // (Dec 2023, para 4.5); its formula, worked examples (footnote 11) and the levy (paras 5.9, 5.12) are the consultation paper's
    // (Dec 2022). The LegCo Panel paper of 3 Apr 2023 says the same, but legco.gov.hk serves an incomplete TLS chain (Node refuses it).
    hkPps: { src: 'ppsConc', read: '2026-12-09', law: false, conclusions: '28 Dec 2023',
             limit: 1000000, full: 100000, beyondPct: 80, capReachedAt: 1225000,
             levyPct: 0.07, extraLevyMaxPct: 1, insolvencies: 3,
             md5: { ppsConc: '71fc5b4f5a0541d8c7c93201bea2c5b1', ppsPaper: 'c1ca724dc12d456e03506129c11c98b5', pa2025: '066c93da186b4f1a27e0721fed7bfc76' } },
    // Canada: OSFI's LICAT (2025) chapter 1, ss. 1.2, 1.5, as OSFI states its own rules (per cent, and C$ for the floor).
    caLicat: { src: 'osfiLicat', read: '2026-12-09', minTotal: 90, minCore: 55, targetTotal: 100, targetCore: 70, floor: 5000000, cte: 99 },
    // Canada: OSFI's LCQ open data, life companies incorporated in Canada (foreign branches use a different test, LIMAT, and are
    // left out). "Total Canadian Life Companies" (id 1000008) is OSFI's own aggregate; amounts in C$ thousand as the file holds them.
    // Fiscal Q4 2025 is the year end that matches Statistics Canada's 2025 balance sheet (caRest); Q3 2026 is the latest in the file.
    caLcq: { src: 'osfiLcq', read: '2026-12-09',
             csv: 'https://open.canada.ca/data/dataset/1358284b-26e7-4c69-abd8-398d3da2c270/resource/cc2cae60-cdc4-4428-b64c-cdaa2eb0b700/download/life_insurance_companies_quarterly_lcq.csv',
             points: { core: 'D1010010010', total: 'D1010010020', available: 'D1010010030', surplus: 'D1010010060', deposits: 'D1010010070', buffer: 'D1010010360' },
             quarter: 'Q4 - 2025', total: 135.86, core: 105.86,
             available: 156800840.25, surplus: 35757894.20, deposits: 5000613.00, buffer: 145409219.86,
             companies: 32, lowest: 123.85,
             latest: { quarter: 'Q3 - 2026', total: 134.22, core: 105.50 } },
    // Canada: Assuris's own coverage rules (its page and Memorandum of Operation s. 3.02, 20 May 2026), C$; each is "up to the
    // amount or 90% of the benefit, whichever is higher", per covered person per policy, separately for each member insurer.
    assuris: { src: 'assuris', read: '2026-12-09', memo: '20 May 2026', memoMd5: 'b02c209b5615ad7768771ab344ea5267', pct: 90,
               limits: { death: 1000000, health: 250000, income: 5000, cash: 100000, accumulated: 100000, segregated: 100000 },
               examples: [{ benefit: 750000, kept: 750000 }, { benefit: 1500000, kept: 1350000 }] },
    // ---- step 14: bonuses promised and paid (read 2026-12-10) ----
    // Hong Kong, market: AIA's own fulfilment ratios, reporting year 2025, read from the data file its page loads (md5 pinned;
    // `node test.js --live` re-reads it and recomputes the tally with fulfilTally). AD = annual dividends; `years` are the policy
    // issue years the file groups policies by (policy year 1 = issued 2024). Rows are copied exactly as printed (footnote marks dropped).
    hkFr: { src: 'aiaFr', read: '2026-12-10', reportYear: 2025, products: 81, withAD: 56,
            json: 'https://www.aia.com.hk/content/dam/hk-wise/json/further-product-information/2026/fulfillment-ratio.json',
            md5: 'f7b514a8b8c0673aac7298d56cbbb21c', kind: 'AD', upTo: 2019,
            tally: { cells: 167, below: 145, at: 4, above: 18, min: 61, median: 82, max: 125 },
            tallyAll: { cells: 240, below: 158, at: 44, above: 38, min: 61, median: 88, max: 140 },
            years: ['2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016', '2015', 'Before 2015'],
            rows: [{ en: 'Spring Income Insurance Plan', zh: '「活出精彩」入息保險計劃', ratios: ['100%', '100%', '100%', '100%', '98%', '95%', '95%', '95%', '94%', '94%', '94%'] },
                   { en: 'Golden Years Income Insurance Plan', zh: '「年金寶」入息保險計劃', ratios: ['100%', '100%', '100%', '111%', '99%', '83%', '83%', '84%', '85%', '85%', '77%'] },
                   { en: 'Excel Graded Premium Whole Life AP', zh: '「才雋之寶」終身壽險連額外保障計劃', ratios: ['Closed to sales', 'Closed to sales', 'N.A.', '112%', '125%', '125%', '125%', '124%', '122%', '119%', '112%'] }] },
    // Hong Kong, market: Chubb Life's own PDF (reporting year 2022, dated 31 March 2023; newer editions are drawn by script and not
    // readable here). Accumulated dividends and interest; columns are policies effective 2021 … 2012, then on or before 2011.
    hkFrChubb: { src: 'chubbFr', read: '2026-12-10', reportYear: 2022, dated: '31 March 2023', md5: '030f1655b8a569da0882d52a32a54eec',
                 rows: { cwlHKD: ['N/A', 'N/A', '100%', '99%', '99%', '99%', '86%', '86%', '88%', '87%', '88%'],
                         cwlUSD: ['100%', '99%', '99%', '99%', '99%', '99%', '96%', '96%', '97%', '97%', '97%'],
                         flexiHKD: ['100%', '65%', '64%', '66%', '67%', '73%', '76%', '61%', '61%', '63%', '69%'],
                         flexiUSD: ['100%', '99%', '99%', '99%', '95%', '85%', '82%', '75%', '78%', '80%', '84%'] } },
    // Hong Kong, reported: the IA's disclosure rule (GL16) as an insurer and a consultancy state it — ia.org.hk refuses automated
    // reading (HTTP 403), so the rule's own text is not read here. Milliman's index: ten insurers, simple average, its own words.
    hkFrRule: { read: '2026-12-10', hsbcMd5: 'a0d1cb349ce747da3461bd528a95298a', millimanMd5: 'e76a10bae663e9d859822ab2f4ed1e40',
                hsbcQuote: 'insurance companies are required to disclose the annual fulfillment ratios of all their participating products as indications of past performance',
                since: 'January 2017', insurers: 10, sharePct: 85, peak: 95, peakYear: 2019, y2023: 90, y2024: 89, capsFrom: '1 July 2025' },
    // Canada / Alberta, official: what the law and OSFI say about dividends (phrases `--live` re-reads).
    caPar: { read: '2026-12-10', icaCurrentTo: '2026-11-29', e16Date: '18 Jan 2023',
             quotes: { s165: 'a policy for determining the dividends and bonuses to be paid to the participating policyholders',
                       s464: 'in accordance with its dividend or bonus policy',
                       s464b: 'fairness to participating policyholders',
                       e16a: 'dividends cannot be guaranteed',
                       e16b: 'dividends may be reduced',
                       e16c: 'policy dividend and investment performance illustrations',
                       ab300: 'may declare, and the company may pay or otherwise satisfy' } },
    // Canada / Alberta, official: OSFI's LF2 open data, Total Canadian Life Companies (id 1000008), year to date at fiscal Q4,
    // C$ thousand as the file holds them. The line includes group experience rating refunds — not participating dividends alone.
    caDiv: { src: 'osfiLf2', read: '2026-12-10', id: '1000008',
             csv: 'https://open.canada.ca/data/dataset/1358284b-26e7-4c69-abd8-398d3da2c270/resource/563aa4bf-dc3d-4ece-8669-dd68dd6c2fbf/download/life_insurance_companies_quarterly_lf2.csv',
             points: { total: 'P9501085033', canada: 'P9501085023', alberta: 'P9501085009' },
             years: { 2023: { total: 4629144, canada: 4612032, alberta: 437263 },
                      2024: { total: 4841548.64, canada: 4820061.64, alberta: 557778.42 },
                      2025: { total: 5026274, canada: 5002080, alberta: 606216 } } },
    // Canada, market: Equitable Life's own dividend scale interest rate (form 1505, 1991–2020, md5 pinned) and its current scale
    // (its page, phrases re-read); Canada Life's own rate and averages (2025 financial facts PDF, md5 pinned). A scale interest rate
    // is one input to the dividend, not the dividend, and not a fulfilment ratio.
    eqDsir: { src: 'eqDsir', read: '2026-12-10', md5: '9922406a5dacf6bf3878443057f134fe', form: '1505 (2021/02/10)', from: 1991,
              rates: [11.3, 10.7, 10.7, 10.2, 10.2, 9.6, 10.0, 9.1, 8.8, 8.8, 8.8, 8.8, 8.4, 8.2, 8.2, 7.9, 7.9, 7.9, 7.4, 7.1, 7.1, 6.8, 6.8, 6.8, 6.8, 6.5, 6.5, 6.4, 6.2, 6.2],
              now: 6.40, nowPeriod: '1 July 2026 to 30 June 2027',
              quotes: { now: 'stay at 6.40%', illus: 'was not a projection or an estimate of future performance' } },
    clDsir: { src: 'clFacts', read: '2026-12-10', md5: '149604d36e88ae89d5f977b40940327e', y2025: 5.75,
              avg: { 5: 5.42, 10: 5.44, 20: 6.31, 30: 7.10, 60: 8.59 }, next: 6.00, nextFrom: '1 July 2026', paidBillion: 1.8 },
    // ---- step 15: switching policies (read 2026-12-10) ----
    // Hong Kong, reported: the Insurance Authority's replacement leaflet (June 2020) and the IFS-PR form (GL27's form), as HSBC Life
    // reprints them — ia.org.hk refuses automated reading (HTTP 403), so the IA's own copies are not read here. Phrases as printed.
    hkRepl: { src: 'hsbcRepl', read: '2026-12-10', md5: '333903afe67694a04465906085399050', leaflet: 'June 2020', items: 10,
              coolingOffDays: 21, coolingOffFrom: '1 February 2010', suicideWaitYears: 1,
              quotes: { leaflet: 'You will normally suffer losses if you surrender an existing life insurance policy, particularly during the early years of the policy period',
                        cv: 'In the first few years of a life insurance policy, the cash value is usually very small or insignificant compared to the premium paid',
                        incont: 'The “Incontestability Clause” under your existing policy may already have taken effect to protect your interests',
                        conflict: 'your insurance intermediary may have a conflict of interests in persuading you to replace your existing policy',
                        ifs2: 'may be less than your total premium paid',
                        ifs5: 'a substantial part of the initial premium may be used to pay for policy administration costs incurred by insurers and remuneration for the licensed insurance intermediaries',
                        ifs7: 'You may lose the financial benefit accumulated over the years',
                        ifs10: 'you may need to start a new waiting period in respect of certain benefits (e.g. medical, critical illness, suicide or incontestability)',
                        lockIn: 'you will be subject to a new lock-in period to breakeven',
                        // step 16: IFS-PR item 1 and item 3 (Policy Loan Interest), same pack
                        ifs1: 'you will usually suffer loss, including by way of having to pay charges',
                        ifs3a: 'may charge you interest starting from the loan drawdown date',
                        ifs3b: 'may be terminated if the accumulated loan amount (and interest) exceeds a specified level of the account value/cash value' } },
    // Hong Kong, official: the HKMA's own circular to banks selling insurance (it states GL27's paragraph 5.5 and its own expectation).
    hkmaRepl: { src: 'hkmaRepl', read: '2026-12-10', md5: '736fd96970f5338929f9265f6d5aa2e9', dated: '20 October 2020', lookbackMonths: 12,
                quotes: { p55: 'taking account of the reduction in the total cash value or sum insured under the existing life insurance policy, and any other adverse consequences',
                          lookback: 'for a period of at least 12 months immediately prior to the application date',
                          // step 16: the annex's footnote 1, what counts as a sign of replacement (same pinned annex)
                          fnLoan: 'taking out of a policy loan (including automatic premium loan)',
                          fnHoliday: 'exercising of premium holiday' } },
    // Alberta, official: the Replacement of Life Insurance Contracts Regulation (days, per cent and phrases as enacted).
    abRepl: { src: 'abRepl', read: '2026-12-10', md5: '5100839d503cc8aff37c96d16207c791', reg: 'AR 127/2001', consolidatedTo: 'AR 27/2026',
              withdrawDays: 20, loanPct: 50, expires: 'April 30, 2036',
              quotes: { s2: 'where it would be detrimental to the interests of the policyholder',
                        s4: 'any values, credits or privileges in the existing contract are transferred',
                        s9: 'withdraw the application within 20 days of the date on which the applicant signed the declaration statement' } },
    // Alberta, official: the declaration form the superintendent approved under s. 5 (October 2010), phrases as printed.
    abDecl: { src: 'abReplDecl', read: '2026-12-10', md5: '1f4cc932c4a800bde6e2fe9602839057', dated: 'October 2010',
              quotes: { top: 'Do not cancel your existing policy until the new policy is in force and you accept it.',
                        dividend: 'When is your next annual dividend paid?',
                        periods: 'Examples are suicide and contestable periods and contractual exclusions.',
                        charges: 'Are there cancellation charges on the new policy?' } },
    // Alberta, official: any life policy can be rescinded within 10 days of receiving it, whole premium refunded (Fair Practices Reg s. 5).
    abFpr: { src: 'abFpr', read: '2026-12-10', rescindDays: 10, currentAs: '25 Mar 2026',
             quote: 'may rescind the contract within 10 days after receiving the insurance policy' },
    // Alberta, official: the Insurance Act's two years (ss. 652–653) — the clock runs per contract.
    abContest: { src: 'abAct', read: '2026-12-10', years: 2, quote: 'has been in effect for 2 years during the lifetime of the person whose life is insured' },
    // ---- step 16: borrowing against a policy (read 2026-12-10) ----
    // Hong Kong, market: two insurers' own published loan rates. Sun Life's page (undated; rate for traditional plans, APL and
    // policy loans alike); Hong Kong Life's application form (06/2020 edition, md5 pinned; rates printed as current, compounding
    // daily, the policy ends as a full surrender past 90% of the surrender value). Examples, never a recommendation.
    hkLoanSun: { src: 'sunHkLoan', read: '2026-12-10', rate: 8,
                 quotes: { rate: 'Automatic Premium Loan and Policy Loan^ 8% per annum', set: 'are set by Sun Life Hong Kong Limited and are subject to change from time to time' } },
    hkLoanHkl: { src: 'hklLoan', read: '2026-12-10', md5: '86453a57ab3135cbfdf0e14af195414a', form: 'PA-PLLV', edition: '06/2020', rate: 7.5, perYear: 365, endPct: 90,
                 example: { principal: 100000, years: [5, 10], startPct: 50 },
                 quotes: { compound: 'Interest on the loan shall accrue and compound daily from the date of loan',
                           unpaid: 'Any interest unpaid when due shall be added to the existing loan amount and shall bear interest at the same rate',
                           notGuaranteed: 'The policy loan interest rates are not guaranteed and subject to change from time to time',
                           end: 'the policy will be terminated as a full surrender' } },
    // Canada, official: OSFI's old quarterly return 10Q, Total Canadian Life Companies (id 1000008), C$ thousand as the file holds
    // them, fiscal Q4. Its last full year is 2022: from fiscal 2023 the large insurers report on LF1-LF3 (IFRS 17), which carry no
    // policy-loan line (data dictionary md5 pinned). 10Q's Q4 2023 value covers the few filers left on it and is not used.
    caLoans: { src: 'osfi10q', read: '2026-12-10', id: '1000008', unit: 'C$ thousand',
               csv: 'https://open.canada.ca/data/dataset/1358284b-26e7-4c69-abd8-398d3da2c270/resource/023628c5-9596-400e-9187-721b849e58af/download/life_insurance_companies_quarterly_10q.csv',
               dict: 'https://open.canada.ca/data/dataset/1358284b-26e7-4c69-abd8-398d3da2c270/resource/c2af08e5-919c-4b94-a326-45c031b9a3e5/download/data-dictionary-life-insurance-companies.xlsx',
               dictMd5: 'a3441fa4357eb657d86704d187b8d581',
               points: { loans: 'P2001020001', assets: 'P2001089901' },
               loans: { 2014: 25579627, 2015: 25672673, 2016: 22429484, 2017: 21926349, 2018: 23655050, 2019: 23812082, 2020: 23326490, 2021: 23347969, 2022: 24735734 },
               assets2022: 2851702292 },
    // Canada, market: Equitable Life's own loan terms (advisor Q&A, January 2020, md5 pinned) and its current loan rate (its dividend
    // page, the step-14 source, re-read live). The loan rate and the dividend scale interest rate are different things.
    caLoanEq: { src: 'eqLoanQa', read: '2026-12-10', md5: '18ad418ab22f23adf4a9b1c440183ade', dated: 'January 2020', maxPct: 90,
                rate: 6.5, rateSrc: 'eqDiv', perYear: 1, example: { principal: 10000, years: [5, 10] },
                quotes: { daily: 'Interest is charged daily from the effective date of the policy loan',
                          added: 'Any accrued interest will be added to the outstanding loan balance at the policy anniversary',
                          lapse: 'exceeds the available cash value the policy will lapse and the insurance coverage will terminate',
                          rate: 'The interest rate for most policy loans will remain at 6.50%',
                          apl: 'This applies to both new and existing policy loans, and automatic premium loans' } },
    // Canada, market: step 10's Empire Life sample contract (same pinned copy), its loan and automatic-premium-loan provisions.
    caApl: { src: 'empireSol100', read: '2026-12-10',
             quotes: { apl: 'The Company will automatically apply the Cash Value toward payment of the premium in default.',
                       loan: 'will constitute a loan by the Company on the security of the contract',
                       compound: 'Interest payable on Indebtedness will be compounded annually.',
                       first: 'Indebtedness will be a first charge against the contract' } },
    // Alberta, official: what the Insurance Act says about loans — a policy must set out any loan option (s. 643(2)(f)(ii)), and
    // reinstatement repays the loans too (s. 658(3)(b)). It sets no loan interest rate or limit.
    abLoanLaw: { src: 'abActLoan', read: '2026-12-10',
                 quotes: { s643: 'of obtaining a loan or an advance payment of the insurance money',
                           s658: 'all overdue premiums and other indebtedness under the contract together with interest' } },
    // ---- step 17: premium financing (read 2026-12-25) ----
    // Hong Kong, official: the IA's own circular and form and the HKMA's circular, all served by the HKMA's document repository
    // (md5 pinned); complaint counts as the HKMA's deputy chief executive gave them.
    hkPf: { src: 'iaPf26', read: '2026-12-25', md5: '333685a9d0cf573d419ec3051dd947fd', dated: '20 August 2026', times: 9, ownPct: 10, productPct: 80,
            quotes: { lapse: 'more likely to surrender their policies once the targeted return has been achieved or the loan tenor has expired',
                      amplify: 'The use of leveraging amplifies risks embedded in these insurance policies for policyholders' } },
    hkIfsPf: { src: 'iaIfsPf', read: '2026-12-25', md5: 'fca198fc0b5b71e00772f0b82373de02',
               quotes: { alone: 'Premium financing is a stand-alone arrangement between you and the lender',
                         topUp: 'The lender may request you to provide additional collateral, or partially or fully repay the outstanding loan',
                         sell: 'The lender may surrender the policy and recover the defaulted payment, causing you significant financial losses and loss of insurance coverage',
                         shortfall: 'You shall remain liable for any shortfall between the amounts of the proceeds of the policy and the outstanding amount of the loan facility' } },
    hkmaPf: { src: 'hkmaPf25', read: '2026-12-25', md5: 'd1572349116e76af03d75f07f2a99a52', dated: '19 November 2025',
              quotes: { option: 'Premium financing must be clearly presented as a payment option and a separate arrangement from the insurance policy',
                        enhance: 'AIs should not promote premium financing as a strategy to enhance returns' },
              complaintsSrc: 'hkmaPfIns', complaints: { 2021: 4, 2022: 34, 2023: 48 }, complaintsQuote: 'with 4 cases in 2021, 34 in 2022 and 48 in 2023 respectively' },
    // 1-month HIBOR at month end, % a year: the lowest, the highest and the latest of the 100 months the file held (Aug 2018 – Nov 2026).
    hkHibor: { src: 'hkmaHibor', read: '2026-12-25', field: 'ir_1m', from: '2018-08', to: '2026-11', low: ['2021-09', 0.06339], high: ['2023-11', 5.51673], latest: ['2026-11', 3.27441], example: 1000000 },
    // Press, second-hand: the IA's circular says "marked increase" and gives no market share.
    hkPfShare: { src: 'gpbPf', read: '2026-12-25', pct: 36, before: 21 },
    // Hong Kong, market: HSBC's own worked example (page) and its Key Facts Statement (November 2026 edition; the bank reissues it often,
    // so --live reports a new edition instead of failing); CCB (Asia)'s statement (May 2026). Examples, never a recommendation.
    hkPfHsbc: { src: 'hsbcPf', kfsSrc: 'hsbcPfKfs', read: '2026-12-25', kfsMd5: 'e13a3075534d6a01da118c899ac552fd', edition: 'November 2026', currency: 'US$',
                premium: 744000, gcv: 622500, ltv: 80, loan: 498000, own: 246000, blr: 6.25, less: 1.5, peakBlr: 7.25,
                hibor: 2.63863, margin: [0.75, 2], peakHibor: 5.65946, monthly: { principal: 100000, days: 30, basis: 365, low: 278.52, high: 381.26 }, overdueDays: 90,
                quotes: { ltv: 'USD498,000 (USD622,500 × 80% LTV ratio)', own: 'USD246,000 (USD744,000-USD498,000)', hkd: '1-month HIBOR 4 + 0.75% to 1-month HIBOR + 2%, minimum 0.75%', usd: 'best lending rate 6 − 1.5%, minimum 0.75%' },
                kfsQuotes: { cap: 'The interest rate for the loan is not subject to a cap', surrender: 'the policy will be surrendered to repay the outstanding loan balance' } },
    hkPfCcb: { src: 'ccbPfKfs', read: '2026-12-25', md5: '7cc6dd24ebaa6c2dd595efb94289a858', edition: 'May 2026', margin: [1, 2], feePct: 0.25, feeMin: 1000, overPct: 10, peakHibor: 5.6595,
               quotes: { renewal: 'subject to annual renewal' } },
    // Canada, official: the Income Tax Act lets a borrower deduct part of the premium only when a lender requires the policy as
    // collateral and the loan's interest is itself deductible (words re-read from Justice Canada's XML); FCAC on borrowing to invest.
    caPfTax: { src: 'itaIns', read: '2026-12-25',
               quotes: { assigned: 'an interest in the policy is assigned to a restricted financial institution in the course of a borrowing from the institution',
                         required: 'is required by the institution as collateral for the borrowing',
                         ncpi: 'the net cost of pure insurance in respect of the year' } },
    caPfFcac: { src: 'fcacLev', read: '2026-12-25', md5: '2a6ae67d5d831d60cd0d859c568afd49', quote: 'Increases risk as well as return' },
    // Alberta, official: no rule is written for premium financing (the words are in neither the Act nor AR 128/2001, both searched whole
    // 2026-12-25 from Internet Archive copies while the King's Printer answered 503: the Act is the copy pinned in abKeep, AR 128/2001 the
    // one pinned here, the same bytes step 15 read). Two general rules reach it: a policy assigned as security, and an insurer's own loan.
    abPfLaw: { src: 'abActAssign', regSrc: 'abFpr', read: '2026-12-25', fprMd5: '1df3662d3fce0927e9127fcd13505fda',
               fprArchived: 'https://web.archive.org/web/20261024010605id_/https://kings-printer.alberta.ca/documents/Regs/2001_128.pdf',
               act: { quotes: { priority: 'the assignee has priority of interest',
                                security: 'the rights of a beneficiary under the contract are affected only to the extent necessary to give effect to the rights and interests of the assignee' } },
               fpr: { quotes: { tied: 'informing the person that the person must purchase a product or service, including an insurance policy, from the insurer before the loan will be made' } } },
    // Canada, market: an insurer's and two lenders' own words. Equitable Bank's CSV Prime Rate is its reference rate, before any margin.
    caPfCl: { src: 'clIfa', read: '2026-12-25',
              quotes: { exceed: 'the borrower may unintentionally exceed the loan margins',
                        sell: 'the lender can exercise their rights under the collateral assignment agreement and cause a partial or full surrender of the policy' } },
    caPfTd: { src: 'tdIfa', read: '2026-12-25', md5: 'eb3ad64d984ac537ea8137dd85c71c35', dated: 'October 2019', csvPct: [90, 100],
              quotes: { choice: 'must either post additional collateral, partially repay the line of credit, or surrender the policy',
                        rule: 'a client should not consider an IFA unless they have the necessary assets required to support the annual premium, without borrowing' } },
    caPfEqb: { src: 'eqbCsv', read: '2026-12-25', rate: 4.95, asOf: '2026-12-10', up: 2, years: 10,
               quotes: { closed: 'will no longer be accepting any new applications for insurance lending needs', change: 'Rates are subject to change at any time without notice' } },
    // ---- step 18: keeping cover when money is tight (read 2026-12-25) ----
    // Hong Kong, official: the same pinned HKMA annex as step 15 (footnote 1) names both conversions as signs of replacement.
    hkKeepSign: { src: 'hkmaRepl', read: '2026-12-25', quotes: { paidUp: 'conversion to reduced paid-up insurance', extended: 'conversion to extended term insurance' } },
    // Hong Kong, official: the IA's 2024 lapse file (hkLapse.files.lapse, same md5) has a policy-count column headed "Cash Value Options",
    // not defined in the file. Rows par / other / linked and the file's own Total. Negative adjustments make it unusable as a count.
    hkCvo: { src: 'iaLt', file: 'lapse', read: '2026-12-25', period: '2024', par: 4234, other: -4186, linked: 0, total: 48 },
    // Hong Kong, official: the VHIS Standard Plan template (md5 pinned). Medical cover: no value inside it, and no reinstatement clause.
    hkVhisGrace: { src: 'vhisTpl', read: '2026-12-25', md5: '2b681f4147a432edfc8de87794e7b0e4', graceDays: 30,
                   quotes: { grace: 'This Policy shall continue to be in effect during the grace period but no benefits shall be payable unless the premium is paid' } },
    // Hong Kong, official: the HKMA's 2013 tips on premium holidays in investment-linked policies (md5 pinned).
    hkHoliday: { src: 'hkmaPh', read: '2026-12-25', md5: '0184b8534f66b46cefa76c97d9490bee', dated: '22 April 2013',
                 quotes: { need: 'unexpected short-term needs', fees: 'all relevant fees and charges will continue to be deducted' } },
    // Hong Kong, market: one insurer's two plans and another's form (md5 pinned). Examples, never a recommendation.
    hkKeepWlp: { src: 'hsbcWlp', read: '2026-12-25', md5: '5d0aeb0454545b0de9b4eaaada0fcc18', edition: 'January 2018', graceDays: 30,
                 quotes: { paidUp: 'Reduced Paid-up Insurance', extended: 'Extended Term Insurance', notice: 'by written notice to the Company to be received by the Company before the end of the Grace Period',
                           term: 'your Policy may be continued as a term insurance for a certain period' } },
    hkKeepWgip: { src: 'hsbcWgip', read: '2026-12-25', md5: '0a0770d8f79afd51e75d6dc452ae1260', form: 'WGIP-E-V02', graceDays: 30, reinstateYears: 1,
                  quotes: { reduce: 'You may request to partially surrender this Policy by reducing the Sum insured', discretion: 'It will be at our sole discretion whether to accept any application for reinstatement of this Policy' } },
    hkKeepChubb: { src: 'chubbIfs', read: '2026-12-25', md5: '02a3b676366696ca361af968908aa2c3', form: 'NB339A 01/25', noHolidayYears: 3,
                   quotes: { not: 'Premium holiday is not allowed for first three policy years', value: 'the value of your ILAS policy may be significantly reduced' } },
    // Alberta, official: the Act's own words. Read 2026-12-25 in the Internet Archive's copy of the King's Printer PDF (24 Oct 2026, md5
    // pinned) because the King's Printer answered 503; days and years stay in abLapseRules (one owner).
    abKeep: { src: 'abActKeep', read: '2026-12-25', md5: '2a065d09a54832511835fbd648aeb371', archived: 'https://web.archive.org/web/20261024010618id_/https://kings-printer.alberta.ca/documents/Acts/I03.pdf',
              quotes: { options: 'of obtaining paid-up or extended insurance', effect: 'the contract is deemed to be in effect as if the premium had been paid at the time it was due',
                        notIf: 'the cash surrender value has been paid or an option of taking paid-up or extended insurance has been exercised' } },
    // Canada, market: step 10's Empire Life sample contract again (same pinned copy), its paid-up, grace and reinstatement provisions.
    caKeep: { src: 'empireSol100', read: '2026-12-25', graceDays: 31, reinstateYears: 2, minPaidUp: 5000, example: [10, 15, 20],
              quotes: { noEvidence: 'without any further evidence of insurability', none: 'no premiums will be due or payable' } },
    caKeepCl: { src: 'clOffset', read: '2026-12-25',
                quotes: { base: 'decrease your base coverage to lower your premium payments, but you may have to pay taxes', paidUp: 'You can request to change your policy to reduced paid-up', tax: 'your policy could lose its tax-exempt status' } },
    caKeepFcac: { src: 'fcacLife', read: '2026-12-25', quote: 'Term insurance policies don’t include cash value' },
    // ---- step 19: finding and claiming a policy after a death (read 2026-12-25) ----
    // Hong Kong, official: three ordinances, words read through HKLII's copy of the consolidated version named here (cap -> version id).
    hkClaimLaw: { read: '2026-12-25', versions: { 182: 35571, 10: 52018, 347: 17489 }, limitYears: 6, moneyOnly: 50000,
                  quotes: { 182: { trust: 'The policy shall create a trust in favour of the objects therein named', estate: 'form part of the estate of the insured or be subject to his or her debts' },
                            10: { deals: 'without lawful authority or reasonable excuse, deals with', offence: 'commits an offence' },
                            347: { six: 'shall not be brought after the expiration of 6 years from the date on which the cause of action accrued', contract: 'actions founded on simple contract or on tort' } } },
    // Hong Kong, market: four insurers' own claim pages and forms. Examples, never a recommendation.
    hkFindBowtie: { src: 'bowtieFind', read: '2026-12-25', quotes: { each: 'check with each one individually' } },
    hkClaimAia: { src: 'aiaFaq', read: '2026-12-25', submitDays: 90, missingYears: 7,
                  quotes: { late: 'please supplement reason for our consideration', first: 'You may submit proof of death to us for recording first', court: 'we would only accept the legal document issued by the Judiciary of Hong Kong' } },
    hkClaimAiaList: { src: 'aiaList', read: '2026-12-25', md5: '99001861a6f5e7e6203cb0c79e837bf9', earlyYears: 2,
                      quotes: { lost: 'Original Policy or Policy Lost Declaration', more: 'We may ask for other documents on a case by case basis' } },
    hkClaimHsbc: { src: 'hsbcDeath', read: '2026-12-25', md5: '4c7f46088761666e58ff16916f2de088', form: 'INHK013R25', days: 7, historyYears: 5,
                   quotes: { lost: 'I declare loss of the Original Policy Document', outcome: 'upon the receipt of all required documents' } },
    hkClaimSun: { src: 'sunDeath', read: '2026-12-25', days: 7, quotes: { from: 'Calculated from the date of claim received to the date of the first pending claim notice' } },
    // Canada, official: OLHI's search service and its own count of policy searches (same pinned annual report as step 6; the three
    // kinds of inquiry add up to olhi.inquiries).
    caFind: { src: 'olhiFind', read: '2026-12-25', minMonths: 3, maxYears: 2,
              quotes: { evidence: 'specific information suggesting that a policy exists', notSelf: 'OLHI does not search insurers’ records directly', silent: 'OLHI does not follow up on search results', contact: 'the insurer will contact the beneficiary or the estate directly' } },
    caFindCount: { src: 'olhiAr', read: '2026-12-25', period: '2025-2026', page: 11, searches: 3537, assistance: 1018, complaints: 2258, quote: 'Our services are free to consumers' },
    caClaimFcac: { src: 'fcacClaim', read: '2026-12-25', fromDays: 90, toMonths: 12,
                   quotes: { limit: 'The limit usually varies from 90 days to 12 months from the date of the loss or event', cert: 'a death certificate for a life insurance claim' } },
    // Alberta, official: the Act's words, from the archived King's Printer copy pinned in abKeep (md5 and address live there).
    abClaim: { src: 'abActClaim', read: '2026-12-25', payDays: 30, afterProofYears: 2, afterDeathYears: 6, missingYears: 7,
               quotes: { pay: 'within 30 days after receiving the evidence, pay the insurance money to the person entitled to it', earlier: 'must be commenced not later than the earlier of',
                         proof: '2 years after the date evidence is furnished under section 674', death: '6 years after the date of the death' } },
    caClaimCl: { src: 'clDeath', read: '2026-12-25', pct: 90, days: 8, year: 2022, quotes: { file: 'Their beneficiary must file a claim with the insurer', fast: '90% of death benefits are paid to beneficiaries within 8 business days' } },
    abUnclaimed: { src: 'abUncl', read: '2026-12-25', afterYears: 3, claimYears: 10, feeCapPct: 10, items: 325631, valueM: 178, asOf: 'March 31, 2026',
                   quotes: { row: 'Amount owed by insurer on a life or endowment policy or an annuity', free: 'There is no charge to submit a claim' } },
    // ---- step 20: cover through work (read 2026-12-25) ----
    // Hong Kong, official: people, dependants included, by source of medical cover. The three parts add up to `covered`.
    hkWorkCover: { src: 'ths84', read: '2026-12-25', period: 'Oct 2024 – Jan 2025', covered: 3632100, both: 1176800, workOnly: 1112900, ownOnly: 1342400, coveredPct: 51 },
    hkWorkInjury: { src: 'ldInsure', read: '2026-12-25', section: 40, maxFine: 100000, prisonYears: 2,
                    quotes: { all: 'irrespective of the length of employment contract or working hours, full-time or part-time' } },
    hkWorkDeath: { src: 'ldGuide', read: '2026-12-25', md5: '0ebd04cdbec5bc39e3587c0fc65bb0d3', months: { under40: 84, to56: 60, from56: 36 },
                   quotes: { scope: 'arising out of and in the course of', family: 'to pay compensation for death to his surviving members of the family' } },
    // Hong Kong, market: what two insurers let a leaver keep. Medical cover only; examples, never a recommendation.
    hkWorkAiaExec: { src: 'aiaExec', read: '2026-12-25', md5: '549487c0490b214c0463c618391773b7', minStaff: 10, maxAge: 65,
                     quotes: { chosen: 'you can select Conversion Option for your executives', years: 'covered in the same plan for at least two consecutive years', noInfo: 'without requiring additional health information' } },
    hkWorkAiaStep: { src: 'aiaStep', read: '2026-12-25', md5: 'ce63f6da89816a54788394cfb1d794cf', days: 30,
                     quotes: { window: 'Within 30 days prior to or after termination of their coverage', room: 'same as or lower than what the insured is entitled to' } },
    hkWorkCigna: { src: 'cignaConv', read: '2026-12-25', md5: '61749e8416820829ffbfbac761214cf3', days: 30, minMonths: 12, minStaff: 10,
                   quotes: { window: 'Within 30 days prior to or after termination', months: 'for at least 12 months in total at the time of conversion' } },
    // Canada: employees with access through the job (official, all provinces) and the trade body's own counts (market; `pdf` is the pinned file).
    caWorkCover: { src: 'scWork', read: '2026-12-25', period: 'July 2026', medDentalPct: 63.8, disabilityPct: 52.8, selfHealthPct: 39.4,
                   quote: '63.8% of employees had access to either medical or dental benefits through their job and 52.8% had access to disability benefits' },
    caWorkClhia: { src: 'clhiaFacts', read: '2026-12-25', md5: '6d14263b818328c90c2f08e434d6649d', year: 2025, drugPeopleM: 27, healthGroupPct: 92, lifeIndividualPct: 84, lifeValueIndividualPct: 66,
                   pdf: 'https://edge.sitecorecloud.io/canadianlif6db0-clhiae7ca-prodc652-d83e/media/Project/CLHIA/CLHIA/Documents/Public/Resources/2026/CLHIA-2026-Factbook-ENGLISH.pdf',
                   quotes: { health: 'Ninety-two per cent of health insurance is purchased through a group plan' } },
    // Alberta, official: the Act's words, from the archived King's Printer copy pinned in abKeep (md5 and address live there).
    abWork: { src: 'abActGroup', read: '2026-12-25', reportMonths: 6,
              quotes: { ends: 'the circumstances in which the insurance terminates and the rights, if any, on termination of the insurance', own: 'may, in his or her own name, enforce a right given to the group life insured under a contract', report: 'reported to the insurer within the 6-month period following the termination' } },
    // Alberta, official: the government's plan for its own managers and non-union staff. One employer's plan, not a rule for others.
    abGov: { src: 'abGovPlan', read: '2026-12-25', md5: '1f8052de92a2e31006163ff70823f589', coreTimes: [1, 2.5], coreMax: 400000, days: 31, maxAge: 70, perPolicy: 200000, total: 400000, survivorDays: 90,
             quotes: { ends: 'on the last day of the pay period', convert: 'without providing evidence of insurability, if you apply within 31 days from the reduction or termination' } },
    caWorkCl: { src: 'clConv', read: '2026-12-25', days: 31, beforeAge: 65, quotes: { may: 'You may be able to convert your group life insurance coverage to an individual policy', window: 'within the first 31 days after the reduction or loss of your group coverage and before the age of 65' } },
    // ---- step 21: what public cover already gives (read 2026-12-25) ----
    // Hong Kong, official. HK$. Fees and the cap from 1 Jan 2026; income limits are for Q3 2026, asset limits from Apr 2026; CSSA and allowance rates from 1 Feb 2026.
    hkPubFees: { src: 'haFees', read: '2026-12-25', md5: 'ca9461e0fd0857fcca7f183438109ca0', ae: 400, bedDay: 300, specialist: 250, familyClinic: 150,
                 quotes: { exempt: 'Patients triaged as Category I (critical) and II (emergency) will be fee exempted' } },
    hkPubCap: { src: 'haCap', read: '2026-12-25', cap: 10000, quotes: { noTest: 'without requiring financial assessment', out: 'Charges for self-financed drugs and medical devices are excluded' } },
    hkPubWaiver: { src: 'haWaiver', read: '2026-12-25', soloPct: 150, familyPct: 100, fullPct: 75, income4: 51200, full4: 38400, asset4: 608000,
                   quotes: { home: 'will not be counted towards this asset limit' } },
    hkPubCssa: { src: 'swdGuide', read: '2026-12-25', md5: '2ce75f1dfe954f9e811f664390012c95', parent: 3310, child: 3045, singleParent: 435, assetSingle: 37000, burial: 17870,
                 quotes: { asset: 'cash value of insurance policies', payout: 'benefit payments from insurance policy' } },
    hkPubDa: { src: 'swdSsa', read: '2026-12-25', md5: '5b80cdc9418f04083f78cff10b985ab7', months: 6, years: 7, quotes: { noTest: 'are not required to go through a means test', lasts: 'his/her disabling condition will persist for at least 6 months' } },
    hkPubDaAmt: { src: 'swdSsaAmt', read: '2026-12-25', normal: 2140, higher: 4280, from: '1.2.2026' },
    hkPubMpf: { src: 'mpfaEarly', read: '2026-12-25', days: 30, lifeMonths: 12,
                quotes: { estate: 'The MPF of a deceased scheme member is a part of the member’s estate', unfit: 'permanently unfit to perform the particular kind of work of their previous jobs' } },
    // Canada, official. C$, 2026 amounts: they move each January, so --live prints a NOTE for a changed amount and fails only on a changed rule.
    caPubDeath: { src: 'cppDeath', read: '2026-12-25', basic: 2500, topUp: 2500, max: 5000, minYears: 3, orYears: 10, execDays: 60, quotes: { years: 'one-third of the calendar years in their contributory period' } },
    caPubSurv: { src: 'cppSurv', read: '2026-12-25', olderPct: 60, youngerPct: 37.5, backMonths: 12, quotes: { apply: 'you are responsible for applying for your monthly pension', back: 'can only make back payments for up to 12 months' } },
    caPubAmt: { src: 'cppAmt', read: '2026-12-25', year: 2026, survUnder65: { avg: 555.70, max: 803.54 }, surv65: { avg: 336.91, max: 904.59 }, child: 307.81 },
    caPubChild: { src: 'cppChild', read: '2026-12-25', under: 18, student: 25, full: 307.81, part: 153.91, quotes: { died: 'Have died after meeting the CPP contributory requirements for a CPP death benefit' } },
    caPubDis: { src: 'cppDis', read: '2026-12-25', years: 4, window: 6, quotes: { any: 'stops you from working at any job on a regular basis', years: 'you contributed in 4 out of those 6 years' } },
    caPubDisAmt: { src: 'cppDisAmt', read: '2026-12-25', avg: 1236.32, max: 1741.20, quotes: { other: 'these other sources of income may change their payments if you are approved', out: 'do not cover medications, medical devices, or other health costs' } },
    caPubEi: { src: 'eiSick', read: '2026-12-25', hours: 600, dropPct: 40, quotes: { hours: '600 insured hours of work in the 52 weeks before the start of your claim' } },
    caPubEiAmt: { src: 'eiRates', read: '2026-12-25', weeks: 26, pct: 55, page: 'https://www.canada.ca/en/services/benefits/ei/ei-sickness.html', quotes: { max: 'The maximum weekly benefit rate for 2027 is $749, an increase from $729 in 2026' } },
    // Alberta, official. C$. `pdf` and `pdfWas` are the two editions of the benefits summary.
    abPubHealth: { src: 'ahcip', read: '2026-12-25', quotes: { full: 'full coverage for medically necessary physician services', drugs: 'prescription drugs provided in non-hospital settings', ambulance: 'ambulance services (except inter-facility transfers)' } },
    abPubAish: { src: 'aishSum', read: '2026-12-25', md5: 'b2782770581c841e03128c1819cffda7', md5Was: 'bca07bad90b017d77006fa3e967f9ca7', aish: 1979, adap: 1775, child: 306, aishWas: 1940, adapWas: 1740,
                 pdf: 'https://open.alberta.ca/dataset/0148b6b8-898b-4b30-a628-727695883b26/resource/bb7bacc3-9e5f-4d79-929d-b2a1b4de7c9d/download/alss-financial-benefits-summary-aish-adap-2027-01-01.pdf',
                 pdfWas: 'https://open.alberta.ca/dataset/0148b6b8-898b-4b30-a628-727695883b26/resource/f57ac93a-11b6-4118-b997-9ff67ccfa471/download/alss-financial-benefits-summary-aish-adap-2026-07-02.pdf' },
    abPubAishElig: { src: 'aishElig', read: '2026-12-25', assets: 100000, quotes: { severe: 'a severe disability that permanently prevents employment', others: 'apply for all other income you may be eligible for' } },
    abPubFuneral: { src: 'abFuneral', read: '2026-12-25', max: 4601, quotes: { payout: 'a life insurance payout to the estate of the deceased individual or a responsible survivor' } },
    // ---- step 22: insurance and tax (read 2026-12-25) ----
    // Hong Kong, official. HK$. `year` is the year of assessment (1 April to 31 March). The dearest band and the ceilings give the most a deduction can save (`taxSaved`).
    hkTaxTable: { src: 'irdPam61', read: '2026-12-25', md5: '92eec4dc1501569275e5393494143bc3', year: '2026/27', vhis: 8000, retire: 60000, topPct: 17, stdPct: 15 },
    hkTaxVhis: { src: 'irdVhis', read: '2026-12-25', cap: 8000, quotes: { cap: 'capped at $8,000 for each insured person', who: 'Only the taxpayer as policy holder or his spouse is eligible to lodge deduction claim' } },
    hkTaxAnn: { src: 'irdAnn', read: '2026-12-25', cap: 60000, tvc: 40000, annuity: 50000, annuityLeft: 20000, quotes: { refund: 'The deductible amount is net of the refunded premiums' } },
    hkTaxTvc: { src: 'mpfaTvc', read: '2026-12-25', age: 65, quotes: { lock: 'Withdrawal is allowed upon reaching the age of 65', over: 'Contributions exceeding the tax deduction limit are not allowed to be withdrawn early' } },
    hkTaxLaw: { src: 'hkCap112', read: '2026-12-25', version: 56412, months: 3, quotes: { job: 'any office or employment of profit', pension: 'any pension', refund: 'must notify the Commissioner in writing of the refund within 3 months after the date of refund' } },
    // Canada, official. The Act is federal, the same in Alberta; read in Justice Canada's own XML (current to 12 Nov 2026).
    caTaxDeath: { src: 'craNotTaxed', read: '2026-12-25', quotes: { most: 'most amounts received from a life insurance policy following someone’s death' } },
    caTaxPolicy: { src: 'itaPolicy', read: '2026-12-25', quotes: { gain: 'exceeds the adjusted cost basis to the policyholder of that interest immediately before the disposition', out: 'a surrender thereof', loan: 'a policy loan made after March 31, 1978', pure: 'net cost of pure insurance' } },
    caTaxAccrual: { src: 'itaAccrual', read: '2026-12-25', quotes: { exempt: 'an exempt policy', year: 'on any anniversary day of the policy' } },
    // made-up numbers for the teaching figure; the gains come from `policyGain`
    caTaxCase: { cash: 45000, acb: 30000, loan: 35000 },
    caTaxGroup: { src: 'craT4130', read: '2026-12-25', quotes: { life: 'the premiums payable for term insurance on the individual’s life', wage: 'unless it is in respect of a wage-loss replacement benefit payable on a periodic basis' } },
    caTaxWage: { src: 'craWage', read: '2026-12-25', quotes: { taxed: 'must be reported as income on your return', own: 'If you pay the entire cost of the plan, the amounts you receive are not taxable' } },
    // Alberta, official. The rate is also in the Alberta Corporate Tax Act, RSA 2000 c A-15, s. 87(1.1) (King's Printer file, read in the Internet Archive's copy: the King's Printer answers 503).
    abTaxPrem: { src: 'abPremTax', read: '2026-12-25', lifePct: 3, otherPct: 4, md5Act: '7f5dce102e9016107af693ed1be42f02', actArchived: 'https://web.archive.org/web/20261130162445id_/https://kings-printer.alberta.ca/documents/Acts/A15.pdf',
                 quotes: { life: '3% on premiums receivable on contracts of life, accident and sickness insurance' } },
    // ---- step 23: moving with a policy (read 2026-12-25) ----
    // Hong Kong. The VHIS template's md5 has one owner, `hkVhisGrace`; the public ward charge for an eligible person has one owner, `hkPubFees`.
    hkMoveVhis: { src: 'vhisTpl', read: '2026-12-25', quotes: { world: 'shall be applicable worldwide', psych: 'during Confinement in Hong Kong', abode: 'legally has the right of abode' } },
    hkMoveSun: { src: 'sunMove', read: '2026-12-25', quotes: { world: 'Our policy provides you with worldwide coverage', keep: 'You need not transfer your insurance policy to our overseas offices' } },
    hkMoveBt: { src: 'btMove', read: '2026-12-25', quotes: { keep: 'None of Bowtie’s policies will be cancelled due to a change of residency', late: 'Bowtie may adjust the post-relocation premium when the policyholder makes a claim' } },
    hkMoveBtProv: { src: 'btTermProv', read: '2026-12-25', md5: 'ced27ff75d522ccd1c3c052ccca5c1ec', noticeDays: 30, quotes: { load: 'the application of any new Premium Loading' } },
    hkMoveMpf: { src: 'mpfaEarly', read: '2026-12-25', quotes: { leave: 'to reside elsewhere with no intention of returning for employment or to resettle in Hong Kong as a permanent resident', proof: 'permitted to reside in a place outside Hong Kong', once: 'will not be paid MPF again for all subsequent applications on the same grounds' } },
    hkMoveHa: { src: 'haElig', read: '2026-12-25', nepDay: 7400, nepAe: 2100, childUnder: 11, quotes: { card: 'holders of Hong Kong Identity Card issued under the Registration of Persons Ordinance', lapsed: 'such permission has expired or ceased to be valid' } },
    // Alberta, official. The regulation is read in the Internet Archive's copy (the King's Printer answers 503): a 2022 consolidation, and the figure says so.
    abMoveIn: { src: 'abMoveTo', read: '2026-12-25', applyMonths: 3, quotes: { start: 'you might be eligible for coverage from the date you established residency', apply: 'You must apply within 3 months of establishing residency' } },
    abMoveElig: { src: 'abElig', read: '2026-12-25', days: 183, quotes: { days: 'physically present in Alberta for at least 183 days in any 12-month period', other: 'not claiming residency or obtaining benefits under a claim of residency in another province, territory or country' } },
    abMoveAway: { src: 'abAway', read: '2026-12-25', months: 6, workMonths: 48, quotes: { abroad: 'staying outside Canada for less than 6 consecutive months' } },
    abMoveOut: { src: 'abCancel', read: '2026-12-25', quotes: { cancel: 'If you are leaving Alberta permanently, you must cancel' } },
    abMoveReg: { src: 'abHcir', read: '2026-12-25', md5: '66d397c676132631e59c7c27da43d0c5', archived: 'https://web.archive.org/web/20240330123619id_/https://kings-printer.alberta.ca/documents/Regs/2006_076.pdf', quotes: { months: 'ending one, 2 or 3 months, as prescribed by the Minister' } },
    // Canada, official: the Income Tax Act is read in Justice Canada's own XML (current to 12 Nov 2026). C$.
    caMoveArrive: { src: 'craArrive', read: '2026-12-25', quotes: { fmv: 'immediately reacquired it at a cost equal to the fair market value' } },
    caMoveForeign: { src: 'craT1135', read: '2026-12-25', over: 100000, quotes: { yes: 'a life insurance policy issued by a foreign issuer meets the definition of specified foreign property' } },
    caMoveLeave: { src: 'craLeave', read: '2026-12-25', over: 25000, quotes: { sold: 'deemed to have disposed of certain types of property at their fair market value' } },
    caMoveLaw: { src: 'itaMove', read: '2026-12-25', months: 60, quotes: { out: 'an interest of the individual in a life insurance policy in Canada', means: 'on the life of a person resident in Canada at the time the policy was issued or effected' } },
    caMoveNonres: { src: 'itaNonres', read: '2026-12-25', quotes: { inc: 'income in respect of a life insurance policy in Canada' } },
    caMovePm: { src: 'pmCiAbroad', read: '2026-12-25', quotes: { records: 'complete medical records are made available to us', same: 'the same diagnosis would have been made' } },
    // ---- step 24: when parents grow old (read 2026-12-25) ----
    // Hong Kong. HK$. The VHIS template's md5 has one owner, `hkVhisGrace`; the allowance pamphlet's, `hkPubDa`. What a hospital charges stays in `hkPubFees`.
    hkOldRules: { src: 'vhisRules', read: '2026-12-25', md5: '5a50db7676543b29caa3b6da8a1c555f', fromDays: 15, toAge: 80, quotes: { consider: 'required to consider applications' } },
    hkOldRenew: { src: 'vhisTpl', read: '2026-12-25', toAge: 100, quotes: { health: 'guaranteed renewal rights, despite changes to the health conditions of the insured' } },
    hkOldPrice: { src: 'btVhisStd', read: '2026-12-25', md5: '39a6ebf70651e87e0dde175e8246b314', toAge: 80, ages: [60, 70, 80], men: [464, 782, 1066], women: [446, 731, 997], quotes: { start: 'For Insured Persons from age 0 to 80 years at Policy commencement' } },
    hkOldLife: { src: 'btSenior', read: '2026-12-25', term: 65, whole: 75, quotes: { term: 'most insurance companies set the maximum age for application at 65 years old', whole: 'some companies accepting seniors up to 75 years old' } },
    hkOldAllow: { src: 'swdSsa', read: '2026-12-25', oaa: 70, oala: 65, years: 7, quotes: { cash: 'cash value of insurance schemes are excluded' } },
    hkOldAmt: { src: 'swdSsaAmt', read: '2026-12-25', oaa: 1675, oala: 4345 },
    hkOldLimit: { src: 'swdOalaLimit', read: '2026-12-25', single: { income: 10900, assets: 415000 }, couple: { income: 16680, assets: 630000 } },
    hkOldWaiver: { src: 'haWaiver', read: '2026-12-25', age: 75, quotes: { who: 'Old Age Living Allowance (OALA) recipients aged 75 or above' } },
    hkOldVoucher: { src: 'hcvBg', read: '2026-12-25', year: 2000, max: 8000, age: 65, quotes: { care: 'primary care services including both curative and preventive care' } },
    hkOldHome: { src: 'swdHome', read: '2026-12-25', low: 1660, high: 2060, bought: 1763, quotes: { who: 'assessed and recommended' } },
    hkOldWait: { src: 'swdWait', read: '2026-12-25', md5: '7b5e9d2217011b7a9fe4be59cf9a3cd3', people: 19196, inactive: 38104, subvented: 20, bought: 6, overall: 11, nursing: 8 },
    hkOldCare: { src: 'swdVoucher', read: '2026-12-25', care: 17015, nursing: 21982, topUpPct: 150, quotes: { who: 'waitlisting for care and attention places or nursing home places' } },
    hkOldCopay: { src: 'swdCopay', read: '2026-12-25', md5: '95dc7942cffd730554baeb8e949f38e2', topPct: 75, top: 12761, assets: 582000 },
    // Counted by OpenInsurance over every page of the directory: homes listed, homes that print a fee, and the medians of the lower and upper end of the printed fees.
    hkOldDir: { src: 'swdDir', read: '2026-12-25', homes: 867, priced: 717, lowMedian: 8500, highMedian: 13000 },
    // Alberta and Canada. C$. OAS and GIS move every quarter, the Alberta amounts in July, August or April: --live prints a NOTE for a changed amount.
    abOldCover: { src: 'abSeniors', read: '2026-12-25', age: 65, copayPct: 30, copayMax: 35, quotes: { free: 'premium-free coverage', ambulance: 'do not receive a bill for ambulance services', travel: 'does not include travel insurance' } },
    abOldFee: { src: 'abCareFee', read: '2026-12-25', shared: 71.85, priv: 83.05, suite: 99.45, days: 30, left: 373, quotes: { care: 'publicly funded at no cost to residents', max: 'sets the maximum resident accommodation charge' } },
    abOldBenefit: { src: 'abAsb', read: '2026-12-25', single: 32690, couple: 53800, home: 3946, care: 12466, backMonths: 11, quotes: { defer: 'you are not eligible for seniors financial assistance programs' } },
    caOldOas: { src: 'caOas', read: '2026-12-25', oas65: 762.50, oas75: 838.75, gis: 1138.90, gisIncome: 23112, minYears: 10, fullYears: 40, quotes: { sponsor: 'you are not currently under a sponsorship agreement' } },
    caOldTerm: { src: 'pmTerm', read: '2026-12-25', issueTo: 75, renewTo: 85, convertTo: 69, quotes: { health: 'No new medical underwriting is required, even if your health has changed' } },
    caOldLtc: { src: 'ipLtc', read: '2026-12-25', before: 6, fromAge: 45, quotes: { one: 'Only one insurer still offers this product as a standalone policy', keep: 'long-term care policyholders remain protected by their policies as long as they do not cancel them' } },
    // ---- step 25: cover for a child (read 2026-12-25) ----
    // Hong Kong. HK$ (the HSBC plan is in US$, its charges are shares). Pins with another owner: the VHIS template's in `hkVhisGrace`, Bowtie's price table's in `hkOldPrice`.
    // The parent's side of each life table (age 40) stays in `hkLife` and `abLife`; only the child's age is here.
    kidAge: 10,
    hkKidLife: { src: 'csdLife', read: '2026-12-25', qx: { m: 0.00009208, f: 0.00004501 } },
    hkKidClinic: { src: 'fhsFee', read: '2026-12-25', toAge: 5, nep: 365, quotes: { free: 'free of charge to Eligible Persons' } },
    hkKidStudent: { src: 'dhStudent', read: '2026-12-25', nep: 680, quotes: { free: 'Annual fee for each student enrolled for student health service No charge' } },
    hkKidDental: { src: 'dhDental', read: '2026-12-25', year: 45, nep: 970, quotes: { fee: 'Annual fee for each student enrolled for school dental care service' } },
    hkKidVhis: { src: 'vhisTpl', read: '2026-12-25', age: 8, quotes: { born: 'manifested or been diagnosed before the Insured Person attained the Age of eight (8) years' } },
    hkKidPrice: { src: 'btVhisStd', read: '2026-12-25', ages: [0, 5, 10], boys: [146, 121, 96], girls: [155, 110, 95] },
    hkKidCi: { src: 'btKidCi', read: '2026-12-25', md5: '87f29a42708e90dacd0e28a2dd4fb5d4', max: 500000, mid: 150000, death: 20000, waitDays: 90, toAge: 18, quotes: { convert: 'we may offer an option to convert' } },
    hkKidEdu: { src: 'hsbcKidEdu', read: '2026-12-25', md5: 'b76acb5d30d84194f7caa077aea0abea', premiumPct: 6, surrenderPct: [55, 22, 15, 10, 6, 4, 2, 1], floorPct: 2, floorYears: 8, laterPct: 0, toAge: 22, waiveTo: 65, quotes: { deposit: 'The Plan is not equivalent or similar to any kind of deposit' } },
    hkKidFee: { src: 'hkUgcFee', read: '2026-12-25', y2026: 47000, y2027: 49500, years: 4, quotes: { need: 'will not be denied access to higher education because of financial difficulties' } },
    // Alberta and Canada. C$. The child benefits move every July, the health benefit's income limits every October: --live prints a NOTE for a changed amount.
    abKidLife: { src: 'scLife', read: '2026-12-25', qx: { m: 0.00010, f: 0.00010 }, qxVectors: { m: 123311453, f: 123311454 } },
    abKidEyes: { src: 'ahcipCovered', read: '2026-12-25', toAge: 18, quotes: { exam: 'one oculo-visual assessment (complete routine eye exam)' } },
    abKidHealth: { src: 'abChildHealth', read: '2026-12-25', one: 26023, couple2: 36634, toAge: 18, quotes: { who: 'health benefits for children in low-income households' } },
    caKidDental: { src: 'caDental', read: '2026-12-25', income: 90000, quotes: { none: 'you cannot have access to private dental insurance or coverage' } },
    caKidCcb: { src: 'craCcb', read: '2026-12-25', young: 8157, older: 6883, full: 38237, quotes: { tax: 'not taxable' } },
    abKidBenefit: { src: 'abChildBenefit', read: '2026-12-25', base: 1529, working: 782, earn: 2760, quotes: { auto: 'automatically considered for the ACFB when you file your annual tax return' } },
    caKidGrant: { src: 'caRespAdd', read: '2026-12-25', pct: 20, onFirst: 2500, year: 500, life: 7200, toAge: 17, bond: 2000, bondFirst: 500, bondYear: 100, bondIncome: 58523, quotes: { bond: 'No contributions to the RESP are needed to get the CLB' } },
    caKidResp: { src: 'caRespManage', read: '2026-12-25', life: 50000, openYears: 35, quotes: { back: 'a withdrawal of contributions will require a repayment of the CESG' } },
    caKidUnused: { src: 'caRespPay', read: '2026-12-25', extraPct: 20, quotes: { extra: 'plus an additional 20%' } },
    caKidPm: { src: 'pmKid', read: '2026-12-25', free: 10000, quotes: { most: "Life insurance for kids typically isn't necessary for most Canadian families", first: 'Most parents should prioritize their own life insurance' } },
    caKidCl: { src: 'clKid', read: '2026-12-25', funeral: 10000, quotes: { later: 'potential future health issues may make it harder for them to get life insurance later on' } },
    // ---- step 26: when a marriage ends (read 2026-12-25) ----
    // Hong Kong, official. Ordinances are read through HKLII; `version` is its id for the consolidated version. Cap. 182's version stays in `hkClaimLaw`.
    hkSplitCount: { src: 'csdDiv', read: '2026-12-25', year: 2025, decrees: 19399, wasYear: 2015, was: 20075 },
    hkSplitTrust: { src: 'hkCap182', read: '2026-12-25', cap: 182, quotes: { who: 'the wife, husband or child of the insured' } },
    hkSplitWill: { src: 'hkCap30', read: '2026-12-25', cap: 30, version: 50301, quotes: { lapse: 'any devise or bequest to the former spouse shall lapse, except in so far as a contrary intention appears from the will' } },
    hkSplitCourt: { src: 'hkCap192', read: '2026-12-25', cap: 192, version: 51826, quotes: { all: 'property and other financial resources which each of the parties to the marriage has or is likely to have in the foreseeable future', lose: 'that party will lose the chance of acquiring', defeat: 'with the intention of defeating the claim for financial provision' } },
    hkSplitReply: { src: 'hkLcqSplit', read: '2026-12-25', quotes: { broad: 'the court has broad discretionary powers' } },
    hkSplitMpf: { src: 'hkCap485', read: '2026-12-25', cap: 485, version: 56220, quotes: { none: 'be the subject of any charge, pledge, lien, mortgage, transfer, assignment or alienation by or on behalf of the scheme member' } },
    // Hong Kong, market. Examples, never a recommendation.
    hkSplitHsbc: { src: 'hsbcSplit', read: '2026-12-25', md5: '31df3ef4618c19bb46996305dae503cc', quotes: { free: 'You do not need consent from the revocable beneficiary to request this change', locked: 'obtain written consent from them', stop: 'we will inform your former partner' } },
    hkSplitBowtie: { src: 'btBenef', read: '2026-12-25', quotes: { still: 'a former spouse may remain named' } },
    // Alberta and Canada, official. The Insurance Act's archived copy and md5 stay in `abKeep`, the staff handbook's md5 in `abGov`.
    abSplitCount: { src: 'scDiv', read: '2026-12-25', vector: 1331258870, year: 2020, divorces: 6801, wasYear: 2019, was: 8673 },
    abSplitName: { src: 'abActBenef', read: '2026-12-25', quotes: { change: 'may by declaration alter or revoke a designation', locked: 'may not alter or revoke the designation without the consent of the beneficiary' } },
    abSplitWill: { src: 'abWsa', read: '2026-12-25', md5: 'a95c5d7b3116847164abe13adff8c97c', archived: 'https://web.archive.org/web/20240613003733id_/https://kings-printer.alberta.ca/documents/Acts/W12P2.pdf', quotes: { not: 'This section does not apply to a contract or to a designation of a beneficiary to which the Insurance Act applies' } },
    abSplitProp: { src: 'abFpa', read: '2026-12-25', md5: '4066b451e7ae60029f3e152c908b2314', archived: 'https://web.archive.org/web/20240128141428id_/https://kings-printer.alberta.ca/documents/Acts/F04P7.pdf', years: 2, quotes: { half: 'distribute that property equally between the spouses unless it appears to the Court that it would not be just and equitable to do so', payout: 'the proceeds of an insurance policy that is not insurance in respect of property' } },
    abSplitWork: { src: 'abGovPlan', read: '2026-12-25', days: 31, quotes: { ends: 'Once divorced an employee cannot provide coverage for an ex-spouse under the GoA benefit plans', order: 'the employee will need to purchase a private plan' } },
    abSplitHealth: { src: 'ahcipSplit', read: '2026-12-25', quotes: { apart: 'Divorced spouses must register separately', kids: 'the custodial parent registers the children' } },
    caSplitCredit: { src: 'cppSplit', read: '2026-12-25', liveMonths: 12, apartMonths: 12, deathMonths: 36, quotes: { even: 'Credits can be divided even if 1 spouse or common-law partner did not make contributions to the CPP', permanent: 'The division of these credits is permanent' } },
    caSplitSurv: { src: 'cppSurv', read: '2026-12-25', from: 2025, quotes: { married: 'been legally married to the deceased CPP contributor at the time of their death' } },
    caSplitSupport: { src: 'caDivAct', read: '2026-12-25', quotes: { secure: 'to secure or pay, or to secure and pay, such lump sum or periodic sums', terms: 'terms, conditions or restrictions' } },
    caSplitChild: { src: 'caCsg', read: '2026-12-25', quotes: { cover: 'the court may order that coverage be acquired or continued' } },
    caSplitStatus: { src: 'craMarital', read: '2026-12-25', days: 90, quotes: { tell: 'You must tell the CRA that your marital status has changed' } },
    // Canada, market. An example, never a recommendation.
    caSplitPm: { src: 'pmEx', read: '2026-12-25', days: 60, quotes: { window: 'Most insurers offer a 60-day window to apply for a new policy after being removed' } },
    // ---- step 27: when you work for yourself (read 2026-12-25) ----
    // Hong Kong, official. Persons; C&SD prints thousands. Foreign domestic helpers are left out of the table.
    hkOwnCount: { src: 'csdOwn', read: '2026-12-25', year: 2025, self: 200800, all: 3326400, wasYear: 2015, was: 213400 },
    hkOwnStatus: { src: 'ldFse', read: '2026-12-25', quotes: { still: 'the employer is still required to fulfil his responsibilities under the relevant labour legislation' } },
    hkOwnInjury: { src: 'ldSep', read: '2026-12-25', md5: '54c4feda4048370759510adbe47bdefe', quotes: { only: 'insurance is only applicable to employees', own: 'personal accident insurance policy with adequate coverage' } },
    hkOwnPlatform: { src: 'platBill', read: '2026-12-25', quotes: { who: 'food and beverage delivery service or goods delivery service', pending: 'if it is passed by the Legislative Council' } },
    hkOwnEnrol: { src: 'mpfaOwnIn', read: '2026-12-25', days: 60, from: 18, to: 64, quotes: { days: 'within the first 60 days of becoming self-employed' } },
    hkOwnMpf: { src: 'mpfaOwnPay', read: '2026-12-25', pct: 5, minMonth: 7100, maxMonth: 30000, quotes: { loss: 'sustained a net loss' } },
    // Hong Kong, market. An example, never a recommendation.
    hkOwnMsig: { src: 'msigCash', read: '2026-12-25', quotes: { bills: 'do not cover the loss of personal income', days: 'cash allowances based on the number of days of hospitalisation' } },
    // Alberta and Canada, official. Employee cover and self-employed health cover stay in `caWorkCover`; EI weeks, share and weekly maximum in `caPubEiAmt`.
    abOwnCount: { src: 'scClass', read: '2026-12-25', vector: 2528086, allVector: 2528082, year: 2025, self: 351300, all: 2590100 },
    caOwnCover: { src: 'scWork', read: '2026-12-25', dentalPct: 33.3, disabilityPct: 22.9, selfMillions: 2.7 },
    abOwnWcb: { src: 'wcbOwn', read: '2026-12-25', year: 2027, min: 34900, max: 114500, premium: 200, quotes: { not: 'not automatically covered', renew: 'It automatically renews every year on December 31' } },
    abOwnWcbPay: { src: 'wcbFact', read: '2026-12-25', md5: 'da70ba4e9bd12eeaf0479c3eff6b999e', year: 2027, minWeek: 512.60, maxWeek: 1459.11, quotes: { lesser: 'compensation benefits will be based on the lesser amount of' } },
    caOwnEi: { src: 'eiOwn', read: '2026-12-25', months: 12, dropPct: 40, earned: 9254, earnedYear: 2025, quotes: { wait: 'Your agreement must be active for at least 12 months before you can receive any special benefits' } },
    caOwnEiOut: { src: 'eiOwnOut', read: '2026-12-25', days: 60, quotes: { stuck: 'If you have already received benefits, you must continue paying premiums' } },
    caOwnEiRate: { src: 'eiRates', read: '2026-12-25', year: 2027, per100: 1.64, max: 1161.12, earned: 9515, quotes: { choose: 'They must opt-in to the EI program and pay the employee premium rate' } },
    caOwnEiCount: { src: 'eiMar', read: '2026-12-25', year: '2024-25', registered: 61433, joined: 5410 },
    caOwnCpp: { src: 'cppRates', read: '2026-12-25', year: 2027, eachPct: 5.75, exempt: 3500, ceiling: 76700, max: 8418, employeeMax: 4209, quotes: { both: 'they need to pay both the employer and employee contribution' } },
    caOwnDis: { src: 'fcacDis', read: '2026-12-25', lowPct: 60, highPct: 85, quotes: { think: 'you may want to consider getting disability insurance', tax: 'your disability benefits will be tax-free' } },
    // Canada, market. Examples, never a recommendation.
    caOwnPa: { src: 'paOwn', read: '2026-12-25', quotes: { revenue: 'business revenue is not necessarily the same as the amount an insurer will use to determine disability coverage' } },
    caOwnCl: { src: 'clOwn', read: '2026-12-25', quotes: { wait: 'The waiting period, chosen at the time you apply' } },
    // ---- step 28: when you take a mortgage (read 2026-12-25) ----
    // Hong Kong, official. Households, 2021 census. Owned term cover prices stay in `caPrice` and `btYearly` / `btLevel`.
    hkMortCount: { src: 'lcqOwn', read: '2026-12-25', md5: 'c7d4139d0874ad85309a54294312613e', year: 2021, withLoan: 440160, owners: 1298222 },
    hkMortMip: { src: 'hkmaMort', read: '2026-12-25', maxLtvPct: 70, quotes: { bank: 'provides mortgage insurance to banks', risk: 'without incurring additional credit risk' } },
    hkMortCode: { src: 'bankCode', read: '2026-12-25', md5: 'cba2b9ca74f332554e1a78edaa4509f0', quotes: { choose: 'they may employ insurers not on the approved lists of institutions' } },
    hkMortLaw: { src: 'hkCap10m', read: '2026-12-25', cap: 10, version: 52018, quotes: { flat: 'be primarily liable for the payment of the charge' } },
    // Hong Kong, market. Examples, never a recommendation.
    hkMortBank: { src: 'hsbcMortDeath', read: '2026-12-25', months: 12, quotes: { runs: 'The mortgage loan will not be frozen and the outstanding balance will continue to accrue interest', full: 'in full (and not just their own share)' } },
    hkMortPlan: { src: 'hsbcMpp', read: '2026-12-25', assumedPct: 8, from: 19, to: 60, quotes: { gap: 'The sum insured may not match the outstanding mortgage amount' } },
    // Alberta and Canada, official.
    abMortCount: { src: 'scMort', read: '2026-12-25', product: 98100255, year: 2021, withLoan: 726935, owners: 1133135, coords: { withLoan: '4125.1.1.1.1.3.0.0.0.0', owners: '4125.1.1.1.1.2.0.0.0.0' } },
    caMortMli: { src: 'cmhcMli', read: '2026-12-25', downPct: 20, quotes: { lender: 'This protects your lender', pass: 'Your lender will likely pass this cost on to you' } },
    caMortOpt: { src: 'fcacMort', read: '2026-12-25', quotes: { optional: 'The lender cannot insist that you buy mortgage insurance', who: 'The mortgage lender receives the death benefit, not your family or heir(s)' } },
    caMortHealth: { src: 'fcacCredit', read: '2026-12-25', quotes: { answers: 'Your insurance won’t be valid if you don’t provide accurate answers to the questionnaire' } },
    caMortTied: { src: 'fcacTied', read: '2026-12-25', quotes: { tie: 'a bank can’t require you to get another product or service to approve you for a mortgage' } },
    caMortRelief: { src: 'fcacRelief', read: '2026-12-25', quotes: { early: 'contact your financial institution as soon as you can' } },
    abMortEstate: { src: 'abDeceased', read: '2026-12-25', quotes: { joint: 'the property automatically falls to the surviving owner', debts: 'must satisfy the debts and obligations of the estate' } },
    // Canada, market. TD's monthly life rate per C$1,000 by age at application; the part over 150,000 costs 15% less, the part over 500,000 costs 35% less.
    caMortTd: { src: 'tdMort', read: '2026-12-25', md5: 'd0323486cdc2096da9fbc4cbf0eb5847', max: 1000000, rate: { '31-35': 0.14, '41-45': 0.30 }, bands: [[150000, 1], [500000, 0.85], [1000000, 0.65]], sample: { loan: 700000, age: '31-35', month: 80.85 }, quotes: { ends: 'Your Mortgage is transferred to a different lender', pays: 'we will pay the benefit amount to TD' } },
    // ---- step 29: when you stop working (read 2026-12-25) ----
    // Working or looking for work at 65 and over: the same measure in both places. Leaver rights stay in `hkWorkAiaExec` / `abGov`, medical plan rules and
    // prices in `hkOldRenew` / `hkOldPrice`, life cover ages in `hkOldLife` / `caOldTerm`, allowances in `hkOldAmt`, seniors' cover in `abOldCover`, OAS and GIS in `caOldOas`.
    hkStopCount: { src: 'csdOld', read: '2026-12-25', year: 2025, force: 232100, pct: 13.5, wasYear: 2015, was: 99200, wasPct: 9.4 },
    hkStopMpf: { src: 'mpfaRetire', read: '2026-12-25', age: 65, freeTimes: 4, quotes: { stay: 'Remaining in the MPF scheme for continuous investment', free: 'at least the first four withdrawals free of charge' } },
    hkStopEarly: { src: 'mpfaEarly', read: '2026-12-25', age: 60, quotes: { swear: 'they have no intention of becoming employed or self-employed again' } },
    hkStopLsp: { src: 'ldLsp', read: '2026-12-25', years: 5, age: 65, days: 7, quotes: { old: 'he is aged 65 or above and resigns' } },
    hkStopAnnuity: { src: 'ifecAnn', read: '2026-12-25', age: 60, min: 50000, max: 5000000, backPct: 105, quotes: { life: 'monthly lifelong streams of guaranteed income', out: 'the surrender value could be much lower than the total amount of the premiums paid' } },
    abStopCount: { src: 'scOld', read: '2026-12-25', product: 14100327, year: 2025, force: 129700, pct: 17.3, wasYear: 2015, was: 91800, wasPct: 20.2, coords: { force: '10.2.1.19.0.0.0.0.0.0', pct: '10.9.1.19.0.0.0.0.0.0' } },
    caStopCpp: { src: 'cppWhen', read: '2026-12-25', from: 60, usual: 65, to: 70, downPct: 0.6, downMax: 36, upPct: 0.7, upMax: 42, quotes: { early: 'Starting earlier means smaller monthly payments', late: 'no benefit to wait after age 70' } },
    caStopPay: { src: 'cppAmt', read: '2026-12-25', avg: 858.34, max: 1507.65 },
    caStopWork: { src: 'cppElig', read: '2026-12-25', age: 70, quotes: { work: 'Your CPP retirement pension will not be reduced if you work while receiving it', die: 'it can’t be paid to anyone else' } },
    caStopOas: { src: 'oasWhen', read: '2026-12-25', from: 65, to: 70, upPct: 0.6, upMax: 36, taxOver: 93454, taxYear: 2025, quotes: { gis: 'There is no benefit to wait' } },
    abStopDrug: { src: 'abNonGroup', read: '2026-12-25', under: 65, single: 63.5, family: 118, days: 30, quotes: { health: 'no medical review is required', wait: 'the first day of the fourth month after' } },
    caStopLife: { src: 'fcacLife', read: '2026-12-25', quotes: { why: 'replace your income to allow your family to maintain their standard of living', end: 'Once the term ends, the coverage ends' } },
    // ---- step 30: when you already have an illness (read 2026-12-25) ----
    // Pins with another owner: the VHIS template's in `hkVhisGrace`, the Alberta Act's in `abKeep`. Complaint counts stay in `icb`, public fees in `hkPubFees`,
    // leaver plans in `hkWorkAiaStep` / `caWorkCl`, the public health plan in `abPubHealth`, Non-Group premiums in `abStopDrug`.
    hkIllCount: { src: 'chpHbs', read: '2026-12-25', md5: '7cf1d3afabc41af08197536cb9eada48', year: 2023, from: 15, anyPct: 31.4, bpPct: 21.3, dmPct: 9.2 },
    hkIllRules: { src: 'vhisTpl', read: '2026-12-25', backPct: [0, 25, 50], fullFrom: 4,
                  quotes: { exclusion: 'the exclusion of a particular Sickness or Disease', later: 'shall not have the right to impose any additional Case-based Exclusion(s)', proof: 'The burden of proving (a) and (b) shall rest with the Company' } },
    hkIllPool: { src: 'legcoVhis', read: '2026-12-25', md5: '459370294cab9f697c41b1c01b996abc', year: 2017, capPct: 200, quotes: { later: 'will be dealt with at a later stage' } },
    hkIllLaw: { src: 'ddoIns', read: '2026-12-25', cap: 487, section: 52, version: 50471, quotes: { data: 'by reference to actuarial or other data from a source on which it was reasonable to rely' } },
    hkIllGene: { src: 'hkfiGene', read: '2026-12-25', year: 2020, lifeOver: 5000000, ciOver: 1000000, quotes: { test: 'not require applicants to undertake genetic testing for underwriting purposes', medical: 'no predictive genetic test results will be asked regardless of the sum insured' } },
    // YF Life. Death from illness, by policy year: a share of the premiums paid in year 1, then of the sum insured; from year 2 never under 120% of the premiums paid.
    hkIllYf: { src: 'yfGap', read: '2026-12-25', md5: '040187e5755f8cf2063cf6d69a29d136', from: 18, to: 65, max: 1000000, firstPct: 30, laterPct: [10, 30, 60, 100], floorPct: 120, per: 100000, ages: '56–60', men: 9200, women: 7800,
               quotes: { ask: 'no need to fill in any health questionnaire', early: 'considerably less than the total premium paid' } },
    abIllCount: { src: 'scIll', read: '2026-12-25', product: 13100905, year: 2025, from: 18, bp: 695600, bpPct: 18.5, dm: 312300, dmPct: 8.3,
                  coords: { bp: '10.1.1.10.1.0.0.0.0.0', bpPct: '10.1.1.10.4.0.0.0.0.0', dm: '10.1.1.9.1.0.0.0.0.0', dmPct: '10.1.1.9.4.0.0.0.0.0' } },
    abIllAct: { src: 'abActIll', read: '2026-12-25', years: 2, quotes: { tell: 'every fact within the applicant’s or person’s knowledge that is material to the insurance', group: 'evidence of insurability specifically requested by the insurer', told: 'if the disease or physical condition was disclosed in the application for the contract' } },
    caIllGene: { src: 'gnda', read: '2026-12-25', act: 'G-2.5', fine: 1000000, jail: 5, quotes: { ask: 'to disclose the results of a genetic test', refuse: 'has refused to undergo a genetic test' } },
    abIllDrug: { src: 'abNonGroup', read: '2026-12-25', quotes: { pre: 'cover pre-existing health conditions' } },
    caIllPm: { src: 'pmGi', read: '2026-12-25', min: 5000, max: 100000, maxOver70: 50000, waitYears: 2, quotes: { ask: 'No health questions or medical exams needed to be approved', early: 'will generally return the premiums paid', price: 'usually more expensive per dollar of coverage' } },
    // ---- step 31: when a claim is refused (read 2026-12-25) ----
    // Pins with another owner: the VHIS template's in `hkVhisGrace`, the Alberta Act's in `abKeep`, AR 128/2001's in `abPfLaw`. Complaint counts stay
    // in `icb` / `olhi`, the six years of Cap. 347 in `hkClaimLaw`, the two and six years after a death in `abClaim`.
    hkDenyCode: { src: 'hkfiCode', read: '2026-12-25', md5: '58aaf9d8dbdf360a39f33c1aea9a75bc', clauses: [24, 29, 48],
                  quotes: { grounds: 'advise the claimant of the grounds, in general terms at least, for this rejection', writing: 'advised in writing of the outcome of the complaint', known: 'could not reasonably have been expected to disclose' } },
    hkDenyIcb: { src: 'icb', read: '2026-12-25', limit: 1500000, months: 6, takes: [4, 6],
                 quotes: { final: 'complaints which the insurer has made its final decision', court: 'subject to or have completed legal proceedings or arbitration' } },
    hkDenyPanel: { src: 'icbPower', read: '2026-12-25', quotes: { beyond: 'to look beyond the strict interpretation of policy terms' } },
    hkDenyBind: { src: 'icbAr', read: '2026-12-25', quotes: { bind: 'Its decisions are binding on ICB Member Insurers only', rights: 'Complainants retain full legal rights' } },
    hkDenyVhis: { src: 'vhisTpl', read: '2026-12-25', claimDays: 90, suitDays: 60, quotes: { adr: 'may (but is not obliged to) be referred to any form of alternative dispute resolution' } },
    hkDenySct: { src: 'hkSct', read: '2026-12-25', limit: 75000, quotes: { lawyer: 'No legal representation is allowed', costs: 'will not be recoverable even if you win the case' } },
    hkDenyDc: { src: 'hkDc', read: '2026-12-25', over: 75000, upToM: 3 },
    abDenyRoute: { src: 'abInsComp', read: '2026-12-25', quotes: { officer: 'all insurers are required to have an ombudsperson', settle: 'do not formally arbitrate or settle claims', order: 'do not have the ability to order settlement of a claim' } },
    abDenyNotice: { src: 'abFprDeny', read: '2026-12-25', deniedDays: 5, openDays: 60, quotes: { denied: 'within 5 business days from the date the claimant’s claim is denied', extend: 'order that the applicable limitation period be extended' } },
    abDenyAct: { src: 'abActDeny', read: '2026-12-25', years: 2, proofDays: 90, lateYears: 1, payDays: 60,
                 quotes: { first: 'knew or ought to have known of the first instance of the loss or occurrence', next: '2 years after the date the next payment would have been payable', own: 'in his or her own name, enforce a right' } },
    caDenyOlhi: { src: 'olhiProc', read: '2026-12-25', days: 120, officerDays: 45, quotes: { letter: 'You must have a final position letter from your insurer', aso: 'only administers on behalf of the employer' } },
    caDenyFaq: { src: 'olhiFaq', read: '2026-12-25', quotes: { bind: 'Our settlement recommendations are voluntary', clock: 'sign an agreement suspending the limitation period while OLHI reviews your complaint' } },
    caDenyAccept: { src: 'olhiAr', read: '2026-12-25', quotes: { always: 'Insurers have always accepted SAO recommendations' } },
    abDenyCourt: { src: 'abCourt', read: '2026-12-25', limit: 100000, feeStep: 7500, fees: [100, 200], quotes: { one: 'generally the time limit is one year' } },
    // ---- step 32: reading a policy before you sign (read 2026-12-25) ----
    // Pins with another owner: the VHIS template's in `hkVhisGrace`, the insurers' code's in `hkDenyCode`, the Alberta Act's in `abKeep`, AR 128/2001's
    // in `abPfLaw`. The 244 of 447 stays in `icb`, Alberta's ten days in `abFpr`. ia.org.hk (GL29) answers 403, so the IFEC states the 21 days.
    hkReadCool: { src: 'ifecLife', read: '2026-12-25', days: 21, quotes: { from: 'whichever is the earlier', refund: 'subject to a market value adjustment where applicable', know: 'Make sure you know what is and is not covered' } },
    hkReadVhis: { src: 'vhisTpl', read: '2026-12-25', coolMinDays: 21, parts: { claims: 5, benefits: 6, exclusions: 7, definitions: 8 },
                  quotes: { headings: 'Headings are for convenience only', favour: 'Any inconsistency shall be interpreted in favour of the Policy Holder', paid: 'no refund can be made if a benefit payment has been made, is to be made or impending' } },
    hkReadCode: { src: 'hkfiCode', read: '2026-12-25', clause: 14, quotes: { plain: 'simply and in plain language' } },
    abReadAct: { src: 'abActRead', read: '2026-12-25',
                 quotes: { entire: 'constitute the entire contract', when: 'the conditions under which it becomes payable', bold: 'in conspicuous bold type',
                           amend: 'any amendment to the contract agreed on in writing after the policy is issued', agent: 'no agent has authority to change the contract or waive any of its provisions', mislead: 'make a false or misleading statement' } },
    abReadFpr: { src: 'abFprRead', read: '2026-12-25', travelDays: 190, quotes: { longer: 'within any longer period specified in the contract', refund: 'a refund of the whole premium' } },
    caReadFcac: { src: 'fcacHow', read: '2026-12-25', quotes: { contract: 'An insurance policy is a legal contract between you', ask: 'Ask questions about anything you don\'t understand' } },
    // ---- step 33: checking your cover each year (read 2026-12-25) ----
    // Pins with another owner: the VHIS template's in `hkVhisGrace`, the insurers' code's in `hkDenyCode`, the Alberta Act's in `abKeep`.
    // The renewal age of 100 stays in `hkOldRenew`, changing a beneficiary in `abSplitName` / `hkSplitHsbc`, price rises in `why-premiums-rise`.
    hkYearVhis: { src: 'vhisTpl', read: '2026-12-25', part: 4, noticeMinDays: 30, leaveMaxDays: 30,
                  quotes: { say: 'shall specify the premium for Renewal and Renewal Date', all: 'on an overall Portfolio basis', keep: 'reducing the benefit limits or increasing the Coinsurance or Deductible',
                            health: 'by reason of any change in the Insured Person\'s health conditions', again: 'may be more advantageous or adverse' } },
    hkYearCode: { src: 'hkfiCode', read: '2026-12-25', clause: 15, quotes: { duty: 'renewal notices should notify the policyholder of this duty to disclose' } },
    hkYearHabit: { src: 'ifecTips', read: '2026-12-25', years: 5, quotes: { habit: 'say every five years', named: 'ensure that beneficiaries are named in your policy', swap: 'casually surrender or replace a policy' } },
    hkYearFit: { src: 'ifecFive', read: '2026-12-25', quotes: { low: 'may no longer be adequate', less: 'the coverage you need may be reduced' } },
    abYearAct: { src: 'abActYear', read: '2026-12-25', mailDays: 15, handDays: 5,
                 quotes: { group: 'review the existing designation to ensure it reflects the group life insured’s current intentions', job: 'classified by the insurer as more hazardous than that stated in the contract', end: 'notice of termination by recorded mail' } },
    caYearName: { src: 'fcacLife', read: '2026-12-25', quotes: { review: 'review your beneficiary designations from time to time' } },
    caYearFcac: { src: 'fcacGet', read: '2026-12-25', quotes: { regular: 'reviewing your insurance needs on a regular basis', renew: 'Make sure to renew your policy on time', why: 'Ask for the explanation in writing' } },
    // ---- step 34: who you are buying from (read 2026-12-25) ----
    // Pins with another owner: the Alberta Act's in `abKeep`, AR 128/2001's in `abPfLaw`; the version of Cap. 41 read is `hkCap.versions.cap41`.
    // Pay stays in `how-sellers-are-paid`, replacement papers in `switching-policies`, claim disputes in `when-a-claim-is-refused`.
    hkSellLaw: { src: 'hkCap41Sell', read: '2026-12-25', cap: 41, fine: 1000000, jailYears: 2, recordYears: 5,
                 quotes: { register: 'inspect a reproduction in a legible form of any information recorded in the register free of charge', record: 'every disciplinary action (except a private reprimand)',
                           option: 'at the option of the policy holder', liable: 'the insurer is liable for any act of the person in relation to those dealings',
                           best: 'must act honestly, fairly, in the best interests of the policy holder', conflict: 'must disclose any conflict' } },
    hkSellWho: { src: 'ifecReg', read: '2026-12-25', since: '23 September 2019', quotes: { agent: 'sells insurance products on behalf of that/those company(ies)', broker: 'acts on behalf of clients', wrong: 'Complaints about the misconduct of insurance intermediaries are also handled by the IA' } },
    abSellAct: { src: 'abActSell', read: '2026-12-25', brokerInsurers: 2,
                 quotes: { valid: 'valid and subsisting insurance agent’s certificate of authority', broker: 'No insurance agent may purport to be an insurance broker', name: 'the name of the business the individual is representing',
                           paid: 'is deemed a payment to the insurer', cheque: 'negotiable instrument payable to the agent', fee: 'agreed in writing before the service is provided to pay the fee' } },
    abSellTied: { src: 'abFprSell', read: '2026-12-25', quotes: { tied: 'must purchase another product or service' } },
    abSellLook: { src: 'aicHome', read: '2026-12-25', lookup: 'https://licensing.abcouncil.ab.ca/#!/aglookup', quotes: { look: 'Look up your agent and confirm you\'re getting service from a licensed insurance professional' } },
    abSellComp: { src: 'aicComp', read: '2026-12-25', quotes: { sum: 'a summary of your concerns, including the names of companies or individuals involved', not: 'complaints about insurance companies are not investigated by AIC' } },
    abSellGhost: { src: 'abGhost', read: '2026-12-25', md5: 'd9ce139c203e2e47846728fe9bdf2be7', quotes: { pay: 'payment in cash, personal accounts, or non-traditional methods like bitcoin or gift cards', confirm: 'to confirm the policy number is valid', stop: 'stop all contact immediately' } },
    abSellNames: { src: 'abNames', read: '2026-12-25', md5: '9c52de7366508e98c64848ee3fb6903b', quotes: { exact: 'The names must match exactly' } },
    caSellFcac: { src: 'fcacGet', read: '2026-12-25', quotes: { agent: 'someone who represents an insurance company and sells its insurance products', broker: 'sells the products of several insurance companies', confirm: 'Confirm that they are before dealing with them' } },
    // ---- step 35: what the insurer can know about you (read 2026-12-25) ----
    // What you must disclose and genetic tests stay in `when-you-already-have-an-illness`; disputes over a claim in `when-a-claim-is-refused`.
    // pcpd.org.hk answers a script, not the file, and the King's Printer answered 503: those three documents are read, and pinned, in archived copies.
    hkKnowLaw: { src: 'hkCap486', read: '2026-12-25', cap: 486, version: { id: 55502, date: '2022-10-01' }, days: 40, passMonths: 12, lateYears: 2,
                 quotes: { enough: 'adequate but not excessive', whom: 'the classes of persons to whom the data may be transferred', consent: 'the express consent of the person given voluntarily', back: 'withdrawn by notice in writing',
                           kept: 'not kept longer than is necessary', copy: 'within 40 days after receiving the request', fee: 'No fee imposed for complying with a data access request shall be excessive', harm: 'likely to cause serious harm to the physical or mental health',
                           ads: 'may, at any time, require a data user to cease', feel: 'injury to feelings' } },
    hkKnowGuide: { src: 'pcpdIns', read: '2026-12-25', year: 2012, md5: '7668c50b22049c0317a0c387040242bf', archived: 'https://web.archive.org/web/20251004152701id_/https://www.pcpd.org.hk//english/resources_centre/publications/files/GN_insurance_e.pdf', keepYears: 7, noMoneyYears: 2,
                   quotes: { knee: 'it may not be necessary to collect medical data about a surgery on his knee ten years ago', keep: 'not more than seven years after the end of the business relationship', two: 'a retention period of two years will generally suffice',
                             report: 'pre-insurance medical check-up report', spy: 'reasonable suspicion of a fraudulent insurance claim' } },
    hkKnowFile: { src: 'hkfiFile', read: '2026-12-25', quotes: { claim: 'no data will be transferred to the IFPCD unless there is a claim', not: 'prohibiting insurance companies from using data in the IFPCD for underwriting', person: 'must be made in person at our office' } },
    hkKnowFileGov: { src: 'hkfiFileGov', read: '2026-12-25', years: 7, quotes: { keep: 'limited to 7 years' } },
    caKnowWhich: { src: 'opcProv', read: '2026-12-25', quotes: { each: 'must be done on a case-by-case basis', border: 'transactions involving personal information transferred across borders' } },
    caKnowFind: { src: 'opcFind', read: '2026-12-25', quotes: { ins: 'retail store, service, hotel, restaurant, insurance, entertainment', sim: 'collected, used and disclosed entirely within that province' } },
    abKnowPipa: { src: 'abPipa', read: '2026-12-25', md5: '1a2c58540a61c0d3617c3ae0a5b2a72b', archived: 'https://web.archive.org/web/20261209000238id_/https://kings-printer.alberta.ca/documents/Acts/P06P5.pdf', days: 45, reviewDays: 30,
                  quotes: { need: 'beyond what is necessary to provide the product or service', source: 'from a source other than the individual', family: 'is not the applicant for the policy, plan or contract', stop: 'at any time withdraw or vary consent',
                            probe: 'reasonable for the purposes of an investigation or a legal proceeding', keep: 'only for as long as the organization reasonably requires', names: 'the names of the persons to whom', opinion: 'shall not correct or otherwise alter an opinion' } },
    abKnowHia: { src: 'abHia', read: '2026-12-25', md5: 'c4e89e57cea0d20ac46c5748b9bbdf60', archived: 'https://web.archive.org/web/20261221070103id_/https://kings-printer.alberta.ca/documents/Acts/H05.pdf', days: 30,
                 quotes: { risks: 'the risks and benefits to the individual of consenting or refusing to consent', revoke: 'the right to revoke the consent at any time', own: 'a right of access to any record containing health information about the individual' } },
    caKnowPipeda: { src: 'pipeda', read: '2026-12-25', act: 'P-8.6', days: 30, quotes: { cost: 'at minimal or no cost to the individual', codes: 'uses abbreviations or codes to record information, an explanation shall be provided', doctor: 'make sensitive medical information available through a medical practitioner' } },
    caKnowMib: { src: 'mibGuide', read: '2026-12-25', md5: '682b1b13f7a9f2b45dea19a4a6369146', years: 7, quotes: { ask: 'without first providing you notice and obtaining your written authorization', alone: 'No adverse underwriting decision can be made solely on the basis of the information in your MIB' } },
    caKnowMibFile: { src: 'mibFile', read: '2026-12-25', quotes: { free: 'once a year at no charge' } },
    caKnowMibFix: { src: 'mibFix', read: '2026-12-25', days: 45, quotes: { fix: 'There is no charge for submitting a dispute' } },
    // ---- step 36: when two policies cover the same bill (read 2026-12-25) ----
    // Group cover and leaving a job stay in `cover-through-work`; disputes in `when-a-claim-is-refused`.
    // Pins with another owner: the VHIS template's in `hkVhisGrace`, the Alberta Insurance Act's in `abKeep`, the staff handbook's in `abGov`.
    hkTwoVhis: { src: 'vhisTpl', read: '2026-12-25', section: 18, quotes: { either: 'the right to claim under any such other insurance coverage or this Certified Plan', rest: 'not compensated by any such other insurance coverage', actual: 'on a reimbursement basis of the actual amounts' } },
    hkTwoCc: { src: 'ccPhi', read: '2026-12-25', year: 2019, md5: 'a473caa85badb72b53edcf3437d9dea4', policies: 18, excess: 14, others: 3, none: 1,
               quotes: { nothing: 'may obtain no reimbursement from any policies at all for the same risk', unclear: 'The law on double insurance is unclear', more: 'more than what he/she has actually lost' } },
    hkTwoCash: { src: 'ifecMed', read: '2026-12-25', quotes: { fixed: 'a fixed cash benefit for every single day you stay in a hospital' } },
    hkTwoCi: { src: 'ifecCi', read: '2026-12-25', quotes: { lump: 'pays out a lump-sum upon confirmed medical diagnosis', direct: 'They pay health providers directly for the treatment costs' } },
    hkTwoClic: { src: 'clicTwo', read: '2026-12-25', limit: 10000, bill: 15000, quotes: { all: 'a policyholder can claim under all of his insurance policies', life: 'regardless of there being other policies under which claims could also be made' } },
    hkTwoFraud: { src: 'hkfiFile', read: '2026-12-25', quotes: { twice: 'the common ones are duplicated claims and fabricating the loss' } },
    abTwoAct: { src: 'abActTwo', read: '2026-12-25', share: 544, scope: 513, quotes: { share: 'rateable proportion of the loss' } },
    caTwoG4: { src: 'clhiaG4', read: '2026-12-25', year: 2016, md5: '7730b9940c39814bdea7d9a097fc7a1f', pdf: 'https://edge.sitecorecloud.io/canadianlif6db0-clhiae7ca-prodc652-d83e/media/Project/CLHIA/CLHIA/Documents/Public/Guidelines/en/G4.pdf',
               quotes: { cap: 'cannot exceed 100% of the Eligible Medical Expense or Eligible Dental Expense', less: 'may be less than the submitted amount', child: 'The Group Plan of the parent with the earlier birthdate (month/day)', same: 'the alphabetical order of the parents’ first names',
                         custody: 'The Group Plan of the parent with custody of the Dependent Child', paper: 'a complete Explanation of Benefits (EOB)' } },
    caTwoCob: { src: 'clhiaCob', read: '2026-12-25', quotes: { better: 'insurers would not change the order of payers based on which plan offers better coverage', own: 'individual plans are generally considered secondary to group plans', step: 'stepparent plans do not override the birthday rule' } },
    abTwoGov: { src: 'abGovPlan', read: '2026-12-25', quotes: { own: 'should submit claims under your own benefit plan first', child: 'the plan of the parent with the birthday earliest in the calendar year' } },
    abTwoLast: { src: 'abHcia', read: '2026-12-25', md5: 'b402a3a0a3706a7235fd8bfdddb53e1f', archived: 'https://web.archive.org/web/20261214054536id_/https://kings-printer.alberta.ca/documents/Acts/A20.pdf', from: '2026-10-01', last: 77, ban: 26,
                 quotes: { none: 'no drug and supplemental benefit shall be paid under a public drug and supplemental benefits plan', rest: 'not paid by the alternative payor', ban: 'indemnification for all or part of the cost of any basic health services' } },
    abTwoTell: { src: 'abNonGroup', read: '2026-12-25', quotes: { first: 'where private or other coverage is available, it pays first', tell: 'required to inform their pharmacy about all drug and supplemental health benefit coverage' } },
    caTwoDental: { src: 'caDental', read: '2026-12-25', quotes: { not: 'you cannot have access to private dental insurance or coverage', enroll: 'you decided not to enroll in it', part: 'it does not cover the full cost of your dental care' } },
    caTwoDentalAb: { src: 'caDentalAb', read: '2026-12-25', quotes: { first: 'The CDCP will be the primary payor for Alberta’s low-income health benefits programs', never: 'providers must not submit their claims to the CDCP' } },
    caTwoCi: { src: 'fcacHealth', read: '2026-12-25', quotes: { lump: 'a one-time lump-sum payment if you’re diagnosed with a critical illness' } },
    // ---- step 37: when a baby is coming (read 2026-12-25) ----
    // The child's own cover after birth stays in `cover-for-a-child`. Pins with another owner: the VHIS template's in `hkVhisGrace`, the scheme rules' in
    // `hkOldRules`, the staff handbook's in `abGov`. The public ward's day charge stays in `hkPubFees`; the EI weekly maximum and hours in `caPubEiAmt` / `caPubEi`.
    hkBabyFee: { src: 'haBaby', read: '2026-12-25', days: 3, booked: 74000, unbooked: 130000, quotes: { half: 'babies who cannot be discharged at the same time as their mothers are charged half the maintenance fees', stay: 'three days (two nights) of hospitalisation', refund: 'after payment of the minimum charge but before the delivery' } },
    hkBabyAnte: { src: 'haAnte', read: '2026-12-25', from: '2026-07-06', quotes: { one: 'will provide one-stop antenatal services to all pregnant women planning to give birth in public hospitals', fees: 'will remain unchanged' } },
    hkBabyLeave: { src: 'ldMat', read: '2026-12-25', md5: '399a9d9f7266a12b4c799dabe7915bfe', weeks: 14, after: 40, pct: 80, cap: 80000, quotes: { after: 'under a continuous contract for not less than 40 weeks', rate: 'four-fifths', job: 'An employer is prohibited from dismissing a pregnant employee' } },
    hkBabyDad: { src: 'ldPat', read: '2026-12-25', md5: '6956d2f668acb09e92ebf241a118f86d', days: 5, after: 40, pct: 80, before: 4, until: 14, quotes: { notice: 'at least 3 months before the expected date of delivery', wed: 'is not required to be married to the mother' } },
    hkBabyBonus: { src: 'csoBonus', read: '2026-12-25', first: 20000, second: 30000, days: 42, months: 6, quotes: { days: 'within a period of 42 days after the day of the birth', late: 'within 6 calendar months' } },
    hkBabyVhis: { src: 'vhisTpl', read: '2026-12-25', months: 6, quotes: { out: 'relating to maternity conditions and its complications', neo: 'any neo-natal abnormalities developed within six (6) months of birth' } },
    hkBabyAge: { src: 'vhisRules', read: '2026-12-25', quotes: { consider: 'required to consider applications' } },
    hkBabyTen: { src: 'tenBaby', read: '2026-12-25', data: '2025-04', waits: [9, 9, 12, 18], premiums: [37938, 55599, 94025, 187988], natural: [28000, 50000, 110000, 117000], quotes: { rider: 'all maternity riders cost at least 70% more than the basic premium' } },
    hkBabyFwd: { src: 'fwdBaby', read: '2026-12-25', md5: '8a08428d4d7d5e26162396f5a4b722da', listed: 12, months: 12, quotes: { wait: 'diagnosis of such pregnancy complication is at least 12 months after the Policy Date' } },
    hkBabyCigna: { src: 'cignaBaby', read: '2026-12-25', md5: '4976aa8e7b86ea6b7f67b434258943fa', months: 24, newbornDays: 90, quotes: { parent: 'once either parent has been covered by the policy for a continuous period of twenty four (24) months', asked: 'may be required to be medically underwritten' } },
    abBabyCare: { src: 'ahcipBaby', read: '2026-12-25', quotes: { full: 'full coverage for medically necessary physician services', bed: 'accommodations at a standard level and meals', room: 'private and semi-private hospital rooms (unless medically necessary)' } },
    abBabyMidwife: { src: 'ahsMidwife', read: '2026-12-25', quotes: { free: 'Midwifery care is publicly funded in Alberta.' } },
    caBabyEi: { src: 'eiBaby', read: '2026-12-25', year: 2026, insurable: 68900, mother: 15, standard: { weeks: 35, shared: 40, pct: 55, max: 729 }, extended: { weeks: 61, shared: 69, pct: 33, max: 437 }, quotes: { fixed: 'can\'t be changed', late: 'If you wait more than 4 weeks after your last day of work to apply, you may lose benefits.' } },
    caBabyEiNext: { src: 'eiRates', read: '2026-12-25', year: 2027, insurable: 70800, max: 749, quotes: { insurable: '$70,800' } },
    caBabyElig: { src: 'eiBabyElig', read: '2026-12-25', quotes: { hours: 'at least 600 hours in the last 52 weeks' } },
    abBabyLeave: { src: 'abLeave', read: '2026-12-25', after: 90, mother: 16, parent: 62, quotes: { unpaid: 'Employers aren’t required to pay wages or benefits during leave', notice: 'written notice at least 6 weeks before' } },
    abBabyBirth: { src: 'abBirth', read: '2026-12-25', weeks: 3, cert: 40, quotes: { soon: 'as soon as is possible after the birth' } },
    abBabyAdd: { src: 'ahcipAdd', read: '2026-12-25', quotes: { add: 'Your children should be registered as dependants under your AHCIP account.' } },
    abBabyKid: { src: 'ahcipKid', read: '2026-12-25', months: 12, quotes: { kid: 'might be eligible for AHCIP coverage, regardless of the parent or guardian\'s eligibility' } },
    abBabyWork: { src: 'abGovPlan', read: '2026-12-25', days: 31, quotes: { event: 'Life Event', days: 'Benefit changes must be completed within 31 days', born: 'effective upon live birth' } },
    // ---- step 38: when you are off sick for a long time (read 2026-12-25) ----
    // Values with another owner: EI weeks, share, hours and the 2027 maximum in `caPubEiAmt` / `caPubEi`, the 2026 maximum in `caBabyEi`, the CPP disability test and amounts in
    // `caPubDis` / `caPubDisAmt`. Pins with another owner: the work-injury guide's in `hkWorkDeath`, the staff handbook's in `abGov`.
    hkSickPay: { src: 'ldSick', read: '2026-12-25', md5: 'e0537b80846172a19e70105cdad3f964', minDays: 4, pct: 80, first: 2, firstMonths: 12, later: 4, cap: 120, open: 36, checked: 84, fine: 50000, quotes: { four: 'not less than four consecutive days', rate: 'four-fifths of the average daily wages', cap: 'shall not exceed 120 days at any one time', hosp: 'as an out-patient or in-patient in a hospital' } },
    hkSickEnd: { src: 'ldEnd', read: '2026-12-25', md5: '8acdc94753760062c6fa96d60dcbbdef', fine: 100000, quotes: { paid: 'whilst the employee is on paid sick leave' } },
    hkSickProt: { src: 'ldProt', read: '2026-12-25', md5: 'ca5cfcd0cf0d08356e1ba1fb0cbb87b8', months: 24, claimMonths: 3, quotes: { able: 'the capability or qualifications of the employee for performing his work' } },
    hkSickEoc: { src: 'eocCode', read: '2026-12-25', md5: 'f80d75d966b93a7ec59b7ba246ecb3d6', quotes: { form: 'could take the form of sick leave afforded for recovery of illnesses and injuries', rule: 'There is no empirical rule on the length of sick leave' } },
    hkSickWork: { src: 'ldGuide', read: '2026-12-25', pct: 80, months: 24, more: 12, quotes: { during: 'during the period of temporary incapacity' } },
    hkSickYf: { src: 'yfIncome', read: '2026-12-25', md5: 'cf5e04a7e714ec4e9cdaa80abd4ce761', waits: [90, 180], arrears: 30, pct: 75, upTo: 40000, restPct: 50, years: 5, toAge: 65, ages: [18, 50], ownMonths: 24, newDays: 30, quotes: { none: 'No Total Disability Benefit will be paid during the waiting period', total: 'will not exceed 75% of the Insured’s pre-disability monthly earnings' } },
    hkSickMsig: { src: 'msigCare', read: '2026-12-25', days: 750, low: 500, high: 1500, wait: 30, quotes: { stay: 'you will receive a daily cash benefit of up to HK$1,500 for as long as 750 days' } },
    caSickEi: { src: 'eiSickTop', read: '2026-12-25', quotes: { first: 'check with your employer to find out if they have a plan in place' } },
    caSickCert: { src: 'eiSick', read: '2026-12-25', quotes: { cert: 'signed by the treating medical professional' } },
    caSickApply: { src: 'eiSickApply', read: '2026-12-25', weeks: 4, quotes: { late: 'If you apply more than 4 weeks after your last day of work, you may lose benefits.' } },
    caSickWait: { src: 'eiSickAfter', read: '2026-12-25', wait: 1, firstDays: 28, reviewDays: 30, quotes: { wait: '1 week for which you won’t be paid' } },
    abSickLeave: { src: 'abIllLeave', read: '2026-12-25', after: 90, weeks: 27, backWeeks: 1, quotes: { unpaid: 'without pay without risk of losing their job', cert: 'must be provided to the employer before the leave begins' } },
    caSickOrder: { src: 'fcacDis', read: '2026-12-25', shortMonths: 6, lowPct: 60, highPct: 70, ownYears: 2, quotes: { own: 'you must make your claims through that disability plan', after: 'generally begins when the following benefits end', offset: 'reduce your benefit amount as soon as you get other sources of disability income' } },
    abSickDir: { src: 'abIllDir', read: '2026-12-25', days: 80, lowPct: 70, firstYear: [10, 70], sixthYear: [60, 20], quotes: { max: 'to a maximum of 80 work days' } },
    abSickLtd: { src: 'abGovPlan', read: '2026-12-25', wait: 80, pct: 70, otherJobPct: 60, quotes: { wait: 'your payments will begin AFTER the elimination period is over', offset: 'Your LTDI entitlement will be reduced by the amount of income you receive' } },
    caSickCpp: { src: 'cppDisGet', read: '2026-12-25', wait: 4, back: 11, quotes: { start: 'your benefit will start 4 months after your disability was found to be severe and prolonged' } },
    // ---- step 39: when you can no longer decide for yourself (read 2026-12-25) ----
    // Pin with another owner: the Insurance Act's in `abKeep`. Ordinances are read through HKLII; `cap` is its number for each.
    hkDecideLaw: { src: 'hkCap501', cap: '501', read: '2026-12-25', signDays: 28, quotes: { until: 'the attorney shall not do anything under the authority of the power unless or until it is registered', loss: 'to maintain the donor or prevent loss to his estate', conflict: 'not to enter into any transaction where a conflict of interest would arise' } },
    hkDecideForm: { src: 'hkCap501A', cap: '501A', read: '2026-12-25', quotes: { general: 'You cannot give your attorney a general authority over all your property and financial affairs', collect: 'to collect any capital due to me', spend: 'to spend any of my income' } },
    hkDecideSign: { src: 'hkEpaReply', read: '2026-12-25', since: 2002, quotes: { both: 'a donor must sign the EPA before a registered medical practitioner and a solicitor', any: 'there is no requirement that the doctor must be a specialist' } },
    hkDecideCount: { src: 'hkEpaCount', read: '2026-12-25', md5: '4105c98d6ca2faca96d867a7d3f99196', registered: { 2018: 440, 2019: 502, 2020: 560, 2021: 1109, 2022: 1401 }, quotes: {} },
    hkDecidePlan: { src: 'hkLrcPlan', read: '2026-12-25', quotes: { none: 'has no plan to implement LRC’s recommendation at this juncture' } },
    hkDecideGuard: { src: 'hkGbFaq', read: '2026-12-25', monthly: 21000, quotes: { sell: 'An application would have to be made to the Court of First Instance' } },
    hkDecideCourt: { src: 'hkCap136', cap: '136', read: '2026-12-25', certs: 2, firstYears: 1, renewYears: 3, quotes: { contract: 'the carrying out of any contract entered into by the mentally incapacitated person', committee: 'appoint a committee of the estate', certs: 'shall be accompanied by 2 medical certificates' } },
    hkDecidePru: { src: 'pruAppoint', read: '2026-12-25', doctors: 2, age: 18, quotes: { not: 'must not apply for SmartAppoint', same: 'only applicable to policies where the policyholder and the insured are the same person' } },
    hkDecideSun: { src: 'sunIncap', read: '2026-12-25', md5: 'ef7d8e58098920ea9734f14849fc70f9', people: 3, age: 18, days: 365, quotes: { epa: 'the Policy Owner has an enduring power of attorney covering the policy' } },
    abDecideAct: { src: 'abPoaAct', read: '2026-12-25', md5: '490bb35d33b1cf0fad54ed76aa42ad3e', archived: 'https://web.archive.org/web/20241125090804id_/https://kings-printer.alberta.ca/documents/Acts/p20.pdf', doctors: 2, quotes: { any: 'has authority to do anything on behalf of the donor that the donor may lawfully do by an attorney' } },
    abDecidePage: { src: 'abEpaPage', read: '2026-12-25', quotes: { forms: 'There are no regulated forms for creating an enduring power of attorney', court: 'This takes time and money' } },
    caDecideBenef: { src: 'caPoaGuide', read: '2026-12-25', quotes: { benef: 'change a beneficiary on a life insurance plan' } },
    abDecideTrust: { src: 'abTrustPage', read: '2026-12-25', months: 6, fee: 300, urgentDays: 90, quotes: { long: 'A trusteeship application usually takes 6 months' } },
    abDecideAgta: { src: 'abAgta', read: '2026-12-25', md5: 'e9d070d5743e8f7cf23c373de0e90277', archived: 'https://web.archive.org/web/20261030231445id_/https://kings-printer.alberta.ca/documents/Acts/A04P2.pdf', quotes: { any: 'to do anything in relation to financial matters of the represented adult that the represented adult could do', will: 'a will or other disposition that has testamentary effect' } },
    abDecidePay: { src: 'abActCannot', read: '2026-12-25', days: 30, quotes: { none: 'there is no person capable of giving and authorized to give a valid discharge for the insurance money', rep: 'or is otherwise under a legal disability' } },
    // ---- step 40: when you employ someone at home (read 2026-12-25) ----
    // Paid sickness days stay with `hkSickPay`. The ordinance is read through HKLII; `cap` is its number there.
    hkHomeMust: { src: 'hkHelperLeaf', read: '2026-12-25', md5: 'eb3c14b9906ed72f7c0fa36aba7fe44b', fine: 100000, prison: 2, quotes: { all: 'including full-time or part-time domestic helpers', cost: 'An employer must bear the full cost of the insurance' } },
    hkHomeCover: { src: 'hkHelperFaq', read: '2026-12-25', millions: 100, quotes: { hours: 'irrespective of the length of employment contract or working hours', least: 'is not the maximum liability', levy: 'is liable to pay a surcharge' } },
    hkHomeLaw: { src: 'hkCap282', cap: '282', read: '2026-12-25', reportDays: 14, deathDays: 7, quotes: { part: 'not being a part-time domestic helper', common: 'independently of this Ordinance', direct: 'directly from the insurer' } },
    hkHomeSec: { src: 'hkFdhGuide', read: '2026-12-25', md5: '59c1da01e894178e3ee1f451a20f8a8c', quotes: { any: 'whether or not it is attributable to his/her employment', what: 'medical consultation, maintenance in hospital and emergency dental treatment', home: 'shall immediately take steps to repatriate the Helper' } },
    hkHomeAxa: { src: 'axaHelper', read: '2026-12-25', md5: 'c835b863c0801152da0583de7e45509c', wait: 14, hospital: [25000, 35000], excess: 300, clinic: 3000, back: 20000, quotes: { illness: 'heart disease or cancer', work: 'excluding gardening, driving vehicles and postnatal works' } },
    hkHomeChubb: { src: 'chubbPartTime', read: '2026-12-25', ages: [18, 60], hours: 20, income: 60000, quotes: { hours: 'cannot work more than 20 hours a week', paper: 'the written agreement is required for claims application' } },
    abHomeReg: { src: 'abWcReg', read: '2026-12-25', md5: '93b6148a14c2f6b71be4186b912028b2', archived: 'https://web.archive.org/web/20260221021848id_/https://kings-printer.alberta.ca/documents/Regs/2002_325.pdf', quotes: { exempt: 'are exempt from the application of the Act', help: 'domestic help, provision of', sit: 'baby sitting services, provision of' } },
    abHomeWcb: { src: 'wcbHome', read: '2026-12-25', quotes: { direct: 'the homeowner is the direct employer of workers', firm: 'A maid service is classified on a compulsory basis', trade: 'any type of work relating to renovation, construction or trade specific work' } },
    abHomeOpt: { src: 'wcbOptional', read: '2026-12-25', md5: '2fef2fd097e5908040e85eb870022a67', quotes: { start: 'will not be made effective prior to the date of application', suit: 'protected from civil action' } },
    abHomeStd: { src: 'abDomestic', read: '2026-12-25', month: 2848, hour: 15, quotes: { who: 'a person employed to do work in the employer’s residence', casual: 'Casual babysitting is not considered domestic employment', rest: 'at least one day of rest each week' } },
    abHomeAgency: { src: 'abCaregiver', read: '2026-12-25', quotes: { direct: 'Individuals employed directly by their clients to provide home care services in their client’s home are domestic employees', third: 'usually employed by third parties, usually agencies' } },
    caHomeCra: { src: 'craHome', read: '2026-12-25', quotes: { you: 'you may be considered to be the employer of the worker', hold: 'You must withhold the following deductions' } },
    caHomeGuide: { src: 'craT4001', read: '2026-12-25', penaltyPct: 10, quotes: { hours: 'establish regular working hours', tasks: 'assign and supervise the tasks performed', owe: 'even if you cannot recover the amounts from the employee' } },
    caHomeTfw: { src: 'esdcCare', read: '2026-12-25', quotes: { health: 'you must obtain and pay for private health insurance that covers emergency medical care', cost: 'Under no circumstances can an employer recover the health insurance costs' } },
    caHomeTd: { src: 'tdHome', read: '2026-12-25', md5: '7e5b69c4a830dcae2a376e4b3495aceb', maxWeek: 200, weeks: 26, medical: 1000, quotes: { free: 'even if you are not legally liable', wcb: 'liability imposed upon or assumed by you under any workers\' compensation statute' } },
    // ---- step 41: when you rent your home (read 2026-12-25) ----
    // The owner's fire insurance stays with `when-you-take-a-mortgage`. The two Hong Kong laws are read through HKLII; `cap` is the number there.
    hkRentLaw: { src: 'hkCap344', cap: '344', read: '2026-12-25', copyDays: 28, quotes: { common: 'in relation to the common parts of the building', see: 'an occupier, an owner' } },
    hkRentReg: { src: 'hkCap344b', cap: '344B', read: '2026-12-25', millions: 10, quotes: { what: 'the death of, or the bodily injury to, any person' } },
    hkRentCc: { src: 'ccHomeIns', read: '2026-12-25', year: 2018, schemes: 22, stay: [15000, 300000], excess: [250, 10000], quotes: { only: 'only protects your household contents', not: 'are generally not covered in home insurance' } },
    hkRentLeak: { src: 'clicLeak', read: '2026-12-25', quotes: { owner: 'usually the principal defendant', tenant: 'the tenant may be sued in private nuisance and negligence' } },
    // closed claims 2004-05, 2005-06, 2006-07, as the reply printed them
    hkRentPrh: { src: 'lcqPrhClaim', read: '2026-12-25', paid: [7, 5, 26], unpaid: [299, 119, 6], quotes: { none: 'shall not be under any liability whatsoever to the Tenant', fault: 'would also consider if the HA has been negligent' } },
    hkRentPrhLeak: { src: 'lcqPrhLeak', read: '2026-12-25', year: 2025, cases: 9203, points: 'seven', quotes: { visit: 'within three working days', works: 'during renovations arranged by tenants' } },
    // plans 1 to 4 (someone who lives in the home, owner or tenant); `old` = water damage in a building aged 41 to 60 years, `liabOld` = a water claim against you in a building over 40 years
    hkRentAxa: { src: 'axaHome', read: '2026-12-25', md5: 'bb452f948d4290860ed9bcfe8206ec19', things: [300000, 600000, 1200000, 2000000], stayDay: [500, 1000, 1500, 2000], stay: [15000, 30000, 45000, 60000], liability: [10000000, 20000000], first: 1000, old: 10000, liabOld: 7500, quotes: { slow: 'any other gradually operating cause', own: 'property belonging to or under the custody or control of You' } },
    hkRentQbe: { src: 'qbeHome', read: '2026-12-25', md5: 'd304f0b4933065d5f686a08d0df56a3d', months: 6, quotes: { lord: 'Your liability to Your Landlord in respect of any contents, Fixtures or Fittings', rented: 'rented by or leased by You' } },
    abRentAct: { src: 'abRta', read: '2026-12-25', md5: '946d2d9a17cdf276e2017406dac8e5a8', archived: 'https://web.archive.org/web/20260302094601id_/https://kings-printer.alberta.ca/documents/Acts/R17P1.pdf', quotes: { waive: 'Any waiver or release by a tenant', stay: 'a reasonable tenant would not be willing to remain as a tenant' } },
    abRentStart: { src: 'abStartTen', read: '2026-12-25', quotes: { terms: 'insurance requirements' } },
    abRentFire: { src: 'abFireTen', read: '2026-12-25', md5: 'bab3d7771115536071c5790da7650492', quotes: { things: 'Tenants are usually responsible for their belongings', stay: 'unless otherwise stated in their rental agreement', unit: 'will pay for repairs to the unit', deposit: 'cannot use the security deposit to pay for repairs due to fire damage' } },
    caRentFcac: { src: 'fcacHome', read: '2026-12-25', quotes: { damage: 'accidental damage you cause to any part of the apartment building or home', flood: 'earthquakes and floods are usually not covered', all: 'cost of replacing everything in your home' } },
    caRentTd: { src: 'tdTenant', read: '2026-12-25', md5: '511d57604887acb4a88a0c16f3a5d6c2', evacDays: 30, quotes: { stay: 'makes your dwelling unfit for occupancy', flood: 'caused directly or indirectly by flood', slow: 'continuous or repeated escape, overflow or backing up of water' } },
    // ---- step 42: when you drive (read 2026-12-25) ----
    // Alberta changes system on 1 Jan 2027, by the date of the accident: `abCarForm` holds until 31 Dec 2026, `abCarNew` from 1 Jan 2027.
    hkCarLaw: { src: 'hkCap272', cap: '272', read: '2026-12-25', jailMonths: 12, banMonths: 12, banYears: 3, quotes: { who: 'to cause or permit any other person to use', what: 'the death of or bodily injury to any person' } },
    hkCarReg: { src: 'hkCap272a', cap: '272A', read: '2026-12-25', millions: 100, quotes: { sum: 'the amount of $100 million is prescribed' } },
    hkCarTd: { src: 'tdMotor', read: '2026-12-25', fine: 10000, quotes: { owner: 'including the registered vehicle owner', check: 'contact and confirm with the relevant insurer direct' } },
    hkCarMib: { src: 'mibHelp', read: '2026-12-25', unpaidDays: 28, writeDays: 7, quotes: { none: 'MIB will settle the judgment', gone: 'may consider to make ex-gratia payments' } },
    // reporting year 2025; amounts in thousands of HK$, as printed
    hkCarMibStats: { src: 'mibStats', read: '2026-12-25', md5: 'a151e28857c775c53a8d4986c0528c93', year: 2025, none: { cases: 33, thousands: 21248 }, run: { cases: 6, thousands: 3721 }, quotes: { none: 'No Insurance', run: 'Hit and Run' } },
    hkCarCc: { src: 'ccMotor', read: '2026-12-25', year: 2017, times: 1.4, theft: [1000, 34993], property: [2, 5], quotes: { look: 'never solely focus on policy premium' } },
    // `discount`: percent off the next premium after 1, 2, 3, 4 and 5 years without a claim
    hkCarAxa: { src: 'axaCar', read: '2026-12-25', md5: '49b0a7648c3e420f12e6d03eacc8d322', injury: 100000000, property: 2000000, medical: 6000, youngAge: 25, newYears: 2, discount: [20, 30, 40, 50, 60], quotes: { own: 'reasonable Market Value', home: 'a member of the same household', drink: 'exceeds the prescribed limit', back: 'shall forthwith repay such amount to Us' } },
    hkCarQbe: { src: 'qbeCar', read: '2026-12-25', md5: 'a921980748556c17eb3b2b336ce96e79', property: 2000000, quotes: { fire: 'resulting from fire self-ignition lightning explosion theft or attempted theft' } },
    abCarMust: { src: 'abAutoPage', read: '2026-12-25', quotes: { must: 'accident benefits and third-party liability', may: 'such as collision and comprehensive' } },
    abCarMin: { src: 'abInsAuto', read: '2026-12-25', md5: '2a065d09a54832511835fbd648aeb371', archived: 'https://web.archive.org/web/20261024010618id_/https://kings-printer.alberta.ca/documents/Acts/I03.pdf', least: 200000, quotes: { least: 'in respect of any one accident, to a limit of not less than' } },
    abCarFine: { src: 'abTsaIns', read: '2026-12-25', md5: '95f0b097a890200f4217e59597520967', archived: 'https://web.archive.org/web/20261204182919id_/https://kings-printer.alberta.ca/documents/Acts/T06.pdf', first: [2500, 10000], again: [5000, 20000], againYears: 5, quotes: { drive: 'unless the motor vehicle is an insured motor vehicle' } },
    abCarForm: { src: 'abSpf1', read: '2026-12-25', md5: '93f75a6c9f3feaec8601a9c7f10c62ab', medical: 50000, medicalYears: 2, week: 600, pct: 80, weeks: 104, quotes: { share: 'the percentage to which the Insured or driver was not at fault', drink: 'while under the influence of alcohol or drugs' } },
    abCarPaper: { src: 'abCare25', read: '2026-12-25', md5: '090f4409f043e87046fabeed030ea348', usual: [1000000, 2000000], quotes: { fault: 'only available through optional collision coverage', sue: 'will still be able to sue an at-fault driver in certain cases' } },
    abCarDate: { src: 'abReform', read: '2026-12-25', quotes: { date: 'accidents that occur on or after January 1, 2027', fault: 'Benefits are available no matter who caused the accident' } },
    abCarNew: { src: 'abBenefits', read: '2026-12-25', md5: '8ccff4183cd6d3d9b413990d533c7c40', pct: 90, gross: 128000, quotes: { medical: 'No overall coverage limit for medical expenses', other: 'in excess of other insurance you may have' } },
    abCarFund: { src: 'abMvac', read: '2026-12-25', most: 200000, runDays: 90, quotes: { last: 'a last resort for victims', things: 'property damage is not eligible' } },
    abCarOwe: { src: 'abMvacOwe', read: '2026-12-25', quotes: { debt: 'the amount paid to the victim is a debt you will owe' } },
    // ---- step 43: when you travel (read 2026-12-25) ----
    hkTripGov: { src: 'immdAbroad', read: '2026-12-25', hotline: '1868', quotes: { bills: 'Pay hotel, legal, medical or travelling expenses', consul: 'hotel, medical and travel' } },
    // the Council's survey of February and March 2025; HK$ per adult
    hkTripCc: { src: 'ccTrip', read: '2026-12-25', plans: 27, medical: [100000, 1500000], cut: 22, oldest: [79, 85], cancel: [3500, 50000], quotes: { call: 'otherwise the related expenses might not be reimbursed', early: 'as soon as air tickets and/or hotel accommodations are confirmed' } },
    hkTripCase: { src: 'ccTripCase', read: '2026-12-25', bagHours: 31, stuckHours: 8, quotes: { bag: 'baggage delay on return flights was not covered', flight: 'only flights booked before the start of the journey were eligible', car: 'the rented vehicle was not public transport' } },
    // `medical`: Section 2 limit per trip — Basic in Asia, Basic worldwide, Standard; `redPct`: the share of lost deposits paid on a Red Alert
    hkTripAxa: { src: 'axaTrip', read: '2026-12-25', md5: 'ba0ec06c57b84cc8f327c7724d14b79f', medical: [600000, 1000000, 5000000], redPct: 50, dive: 40, noticeDays: 31, quotes: { known: 'was aware or should have reasonably been aware', evac: 'not approved and arranged by the Emergency Assistance Service', before: 'existed before or at the time of the insurance application date' } },
    // `medical`: Bronze, Silver, Gold; `overPct`: the share of the limit left above `overAge`
    hkTripQbe: { src: 'qbeTrip', read: '2026-12-25', md5: 'dc057bd77d9f88280041ce0c33beacd2', medical: [300000, 500000, 1000000], overAge: 70, overPct: 50, climb: 5000, dive: 30, noticeDays: 30, quotes: { known: 'irrespective of whether the Insured Person is or should have reasonably been aware', birth: 'Childbirth, pregnancy, miscarriage' } },
    // C$ a day for all hospital services; the day of discharge is not counted
    abTripOut: { src: 'ahcipOut', read: '2026-12-25', bed: 100, visit: 50, quotes: { limited: 'covers only limited physician and hospital costs', buy: 'is strongly recommended', ambulance: 'air or ground ambulance services' } },
    abTripIn: { src: 'ahcipIn', read: '2026-12-25', quotes: { free: 'there is no cost to you', quebec: 'you may have to pay up front', rest: 'does not cover food, travel, accommodation' } },
    abTripClaim: { src: 'ahcipClaim', read: '2026-12-25', days: 365, quotes: { late: 'from outside Alberta must be submitted within', words: 'must be translated into English' } },
    caTripGov: { src: 'gacTrip', read: '2026-12-25', quotes: { bills: 'will not pay your medical bills', front: 'It will never pay your bills up front', small: 'none, or only a small part', void: 'null and void' } },
    caTripTd: { src: 'tdTrip', read: '2026-12-25', md5: '379fc57990257947736c7891f77dbaae', stable: [90, 365], callPct: 80, callMost: 25000, birthWeeks: 9, paperDays: 90, formAge: 60, quotes: { call: 'prior to seeking treatment', change: 'no change in treatment or change in medication', ski: 'outside marked trails' } }
  };
  // Step 14: an insurer's fulfilment-ratio file (AIA's JSON layout) counted the same way every time — each printed ratio once,
  // every product and currency, unweighted; `upTo` keeps policies issued in that year or earlier ("Before 2015" counts as early).
  function fulfilTally(j, kind, upTo) {
    var v = [];
    (j.pData || []).forEach(function (p) { (p[kind] || []).forEach(function (g) { (g.data || []).forEach(function (d) {
      var y = d.year === 'Before 2015' ? 0 : +d.year;
      var m = /^(\d+)%(\(\d+\))?$/.exec(String(d.ratio).replace(/<[^>]*>/g, '').trim());
      if (m && (upTo === undefined || y <= upTo)) v.push(+m[1]);
    }); }); });
    v.sort(function (a, b) { return a - b; });
    return { cells: v.length, below: v.filter(function (x) { return x < 100; }).length, at: v.filter(function (x) { return x === 100; }).length,
             above: v.filter(function (x) { return x > 100; }).length, min: v[0], median: v[(v.length - 1) >> 1], max: v[v.length - 1] };
  }
  // Step 14: how a published rate moved from one year to the next (lowered / raised / unchanged). Computed by OpenInsurance.
  // Step 15: what ending a policy in a given year leaves, from its own guaranteed values — premiums paid in by then, the guaranteed
  // cash value back, and the shortfall. Computed by OpenInsurance (annual premiums, year counted from 1).
  function replaceAt(cv, annual, year) { var paid = annual * year, back = cv[year - 1]; return { paid: paid, back: back, short: paid - back }; }
  // Step 16: what an unpaid loan grows to — principal, a yearly rate (per cent) compounded perYear times a year, after `years`;
  // and how many years until it reaches `ratio` times itself. Computed by OpenInsurance; nothing repaid, rate unchanged.
  function loanBalance(p, ratePct, years, perYear) { return Math.round(p * Math.pow(1 + ratePct / 100 / perYear, perYear * years) * 100) / 100; }
  function loanYears(ratio, ratePct, perYear) { return Math.round(Math.log(ratio) / (perYear * Math.log(1 + ratePct / 100 / perYear)) * 10) / 10; }
  // Step 17: one financed single premium — the bank lends ltvPct% of the guaranteed cash value, the family pays the rest. interest = one
  // year at ratePct; left / lost = what a surrender on the starting value leaves of the family's own money, before any interest; gear =
  // loan per 1 of own money. Computed by OpenInsurance from the block.
  function financeCase(premium, gcv, ltvPct, ratePct) {
    var loan = Math.round(gcv * ltvPct / 100), own = premium - loan;
    return { loan: loan, own: own, interest: Math.round(loan * ratePct / 100), left: gcv - loan, lost: own - (gcv - loan), gear: Math.round(loan / own * 100) / 100 };
  }
  // Interest for a number of days on a simple day count, to the cent.
  function daysInterest(p, ratePct, days, basis) { return Math.round(p * ratePct / 100 * days / basis * 100) / 100; }
  // The even yearly growth that turns a into b over `years`, per cent, 2 decimals.
  function yearlyGrowth(a, b, years) { return Math.round((Math.pow(b / a, 1 / years) - 1) * 10000) / 100; }
  // Borrowing the same amount at the start of every year, interest added once a year, nothing repaid: the balance after `years`.
  function borrowedPremiums(annual, ratePct, years) { var t = 0; for (var i = 0; i < years; i++) t = (t + annual) * (1 + ratePct / 100); return Math.round(t); }
  // Step 18: stop paying at the end of policy year n and keep a paid-up policy — what cash a surrender would give, what cover stays,
  // that cover per 100 of the original, cover kept per 1 of cash not taken, and the later premiums no longer due. From one block
  // shaped like caCashValue; computed by OpenInsurance, nothing borrowed on the policy.
  function keepCase(b, n) {
    var cash = b.cv[n - 1], cover = b.paidUp[n - 1];
    return { cash: cash, cover: cover, keptPct: per100(cover, b.sum, 2), perCash: cash ? Math.round(cover / cash * 100) / 100 : null, premiumsSaved: (b.premiums - n) * b.annual };
  }
  // Step 22: the most a deduction can save, at one tax rate; and the part of a cash-in or policy loan that is over the adjusted
  // cost basis (never below zero). Both computed by OpenInsurance.
  // Step 36: two plans that each pay a share of one bill, coordinated as CLHIA Guideline G4 (section 6) sets out: the first pays as if alone;
  // the second pays the lesser of what it would have paid as the first and what the first left unpaid.
  function secondPays(bill, firstPct, secondPct) { var a = bill * firstPct / 100; return { first: a, second: Math.min(bill * secondPct / 100, bill - a) }; }
  // Step 37: pay during leave, a share of the wage for each day or week; and the weekly maximum of Employment Insurance, a share of the insurable yearly
  // earnings over 52 weeks. Both computed by OpenInsurance.
  function leavePay(wage, pct, units) { return Math.round(wage * pct / 100 * units); }
  function eiWeekly(insurable, pct) { return Math.round(insurable * pct / 100 / 52); }
  // Step 38: the paid sickness days an employee has built up under Hong Kong's Employment Ordinance if none was used, after whole months under a continuous contract.
  function paidSickDays(months) { var p = REAL_DATA.hkSickPay; return Math.min(p.cap, p.first * Math.min(months, p.firstMonths) + p.later * Math.max(0, months - p.firstMonths)); }
  function taxSaved(deduction, ratePct) { return Math.round(deduction * ratePct / 100); }
  function policyGain(received, acb) { return Math.max(0, received - acb); }
  function scaleMoves(r) { var m = { down: 0, up: 0, same: 0 }; for (var i = 1; i < r.length; i++) m[r[i] < r[i - 1] ? 'down' : r[i] > r[i - 1] ? 'up' : 'same']++; return m; }
  // Step 13: what a policyholder keeps under a "full up to X, then a share" rule, both computed by OpenInsurance from the block.
  // Proposed HK scheme (not law): 100% of the first `full`, `pct`% of the rest, never above `limit`.
  function ppsPays(amount, h) { return Math.min(h.limit, amount <= h.full ? amount : h.full + Math.round((amount - h.full) * h.beyondPct / 100)); }
  // Assuris: the benefit up to `limit`, or `pct`% of it, whichever is higher (never more than the benefit itself).
  function assurisKeeps(benefit, limit, pct) { return Math.min(benefit, Math.max(limit, Math.round(benefit * pct / 100))); }
  // Step 11: one IA column summed over a group of rows (field 'prem' or 'paid'; i = column, or every column when i is undefined).
  function sumRows(h, group, field, i) {
    return sum(h.groups[group].map(function (k) { var a = h.rows[k][field]; return i === undefined ? sum(a) : a[i]; }));
  }
  // Percentage change from a to b, rounded to dp decimals. Computed by OpenInsurance from the block.
  function sum(a) { return a.reduce(function (t, x) { return t + x; }, 0); }
  // How much of b is a, per 100 of b, rounded to dp decimals. Computed by OpenInsurance from the block.
  // A bank's mortgage life price: a rate per 1,000 of loan, cheaper on the slices above each band (REAL_DATA.caMortTd).
  function bankLoanPrice(loan, rate, bands) {
    var from = 0, sum = 0;
    bands.forEach(function (b) { sum += Math.max(0, Math.min(loan, b[0]) - from) * rate * b[1] / 1000; from = b[0]; });
    return Math.round(sum * 100) / 100;
  }
  function per100(a, b, dp) { var f = Math.pow(10, dp || 0); return Math.round(a / b * 100 * f) / f; }
  // Step 10: a surrender charge in money for one policy year — deduction base (annual premium x base) x the year's rate, per cent.
  // Computed by OpenInsurance from the brochure's table; cents kept (US$10,237.50 is not rounded away).
  function surrenderCharge(h, term, year) { return Math.round(h.annual * h.base * h.rates[term][year - 1]) / 100; }
  // Thousands (as the IA prints them) to whole millions, and an average per policy in whole dollars.
  // The first policy year whose guaranteed cash value reaches the premiums paid by then (n x annual); 0 if none in the table.
  function breakevenYear(cv, annual) { for (var i = 0; i < cv.length; i++) if (cv[i] >= (i + 1) * annual) return i + 1; return 0; }
  function millions(k) { return Math.round(k / 1000); }
  // Step 12: how many times b fits in a, rounded to a whole number (reserves as years of payments). Computed by OpenInsurance.
  function times(a, b) { return Math.round(a / b); }
  function perPolicy(k, n) { return Math.round(k * 1000 / n); }
  function pctChange(a, b, dp) { var f = Math.pow(10, dp || 0); return Math.round((b / a - 1) * 100 * f) / f; }
  // Of 100,000 alive at each age, how many die before the next birthday (rounded, as the figures quote it).
  function per100k(qx) { return qx.map(function (q) { return Math.round(q * 1e5); }); }
  // Of 100 alive at 40, how many die before 65: 1 − l(65)/l(40), rounded. Computed by OpenInsurance from the table.
  function dieBefore65(t, sex) { return Math.round((1 - t.l65[sex] / t.l40[sex]) * 100); }
  function src(id) { var s = S[id]; return { id: id, url: s.url, kind: s.kind, title: s.title }; }

  var CHECKED = '2026-12-06';

  var DISSECTIONS = [
    {
      id: 'what-insurance-is', jur: ['general'], checked: CHECKED,
      sources: [src('fcacHow')],
      en: {
        title: 'What is insurance, really?',
        q: 'A premium leaves your account every month. Where does it go — and is the insurer simply betting you will never claim?',
        gist: 'Insurance is a pool: many people pay in, and the few who suffer a loss are paid out. You are not buying an investment. You are swapping a loss your family could not carry for a small, fixed price you can plan for.',
        body: [
          'The pool: one house fire is a disaster for one family, but across thousands of homes the yearly number of fires is predictable. Everyone pays a share; the unlucky are paid. This is the oldest idea in insurance and it has not changed.',
          'Pricing: insurers set your premium from what they expect to pay out on someone like you, plus running costs and profit. Higher expected risk means a higher premium.',
          'Where the premium goes: claims paid to other members, running costs and commission, then profit. Money waiting to be paid (a life claim can be decades away) is invested, mostly in bonds — investment income is a real part of how insurers earn.',
          'So insurers mainly earn by pricing accurately, not by refusing claims. What you buy is certainty: an uncertain loss that could break the family, traded for a known cost.'
        ],
        deeper: [
          'Loss ratio = claims paid ÷ premiums earned. Very low: members may be paying a lot for little cover. Very high: expect price rises. Useful for medical and general cover; for life cover it must be read with long-term reserves, not one year.',
          'Combined ratio = (claims + expenses) ÷ premiums. Above one hundred means the insurance itself loses money and investment income fills the gap — which is why insurers care so much about their investment arm.',
          'Why your claim does not frighten them: your loss is total to you and one expected number to the pool. That asymmetry is the whole reason insurance exists.',
          'Reinsurance: insurers insure themselves against catastrophes (earthquakes, pandemics) so one event cannot empty the pool.'
        ]
      },
      zh: {
        title: '保險究竟係咩？',
        q: '每個月扣你一筆保費，嗰筆錢去咗邊？保險公司係咪「賭你唔會出事」？',
        gist: '保險係一個池：一班人夾錢入去，少數唔好彩出事嘅人由個池賠。你買嘅唔係投資，係將一個屋企承擔唔起嘅損失，換成一筆細、固定、計得到嘅支出。',
        body: [
          '風險池：一間屋火燭，對一個家庭係災難；但幾千間屋加埋，每年有幾多宗火燭係計得出嘅。人人畀一份，唔好彩嗰個就攞賠償——保險最古老嘅原理，冇變過。',
          '定價：保險公司按「似你咁嘅人預計要賠幾多」定你保費，再加營運成本同利潤。預計風險越高，保費越貴。',
          '保費去咗邊：賠畀其他投保人、營運開支同佣金，剩低先係利潤。未賠出嘅錢（人壽可能幾十年後先賠）會攞去投資，主要係債券——投資收益係保險公司真正嘅收入來源之一。',
          '所以保險公司主要靠計得準賺錢，唔係靠拒賠。你買嘅係確定性：將一個可能令屋企破產嘅或然損失，換成一筆知道幾多嘅支出。'
        ],
        deeper: [
          '賠付率（loss ratio）＝ 賠款 ÷ 已賺保費。好低：投保人可能畀咗好多錢換好少保障；好高：預咗會加價。醫療同一般保險適用；人壽要連長期準備金一齊睇，唔可以只睇一年。',
          '綜合成本率（combined ratio）＝（賠款＋開支）÷ 保費。超過一百即係承保本身蝕錢，要靠投資收益補返——所以保險公司咁重視投資部門。',
          '點解唔怕你 claim：你嘅損失對你係全部，對個池只係預算入面一個數。呢個不對稱，正正係保險存在嘅理由。',
          '再保險：保險公司都會幫自己買保險，將巨災（地震、大流行病）轉移出去，費事一單事件賠爆個池。'
        ]
      },
      figures: [
        { label: 'official', src: 'fcacHow',
          en: 'Financial Consumer Agency of Canada: insurers base your premium on the amount they think they will need to pay if you make a claim, and may charge higher premiums if they think you are more likely to claim.',
          zh: '加拿大金融消費者局（FCAC）：保險公司按「預計你索償時要賠幾多」定保費；如果認為你較大機會索償，可以收較高保費。' },
        { label: 'unverified',
          en: 'A single industry-wide loss ratio or claims-paid percentage for Hong Kong: we found none we could cite from a primary source, so none is shown.',
          zh: '香港全行業統一嘅賠付率或者「賠出百分比」：我哋搵唔到可以引用嘅一手來源，所以唔顯示任何數字。' }
      ]
    },

    {
      id: 'how-much-cover', jur: ['general'], checked: CHECKED,
      sources: [src('fcacLife')],
      en: {
        title: 'How much cover does a family need?',
        q: 'An agent names one big number; someone else says “ten times your salary”. How do you work out the right number for your own family?',
        gist: 'Cover is a subtraction, not a magic number: what the family will need (living costs, debts, children) minus what it already has. The gap is what insurance should fill — and only at a price the family can keep paying.',
        body: [
          'The salary-multiple rule is fast and blind: it ignores what your household actually spends and owes.',
          'Needs analysis adds up (1) yearly household costs × the years until the youngest child is independent or the partner retires, (2) debts still owed (mortgage, car loan), (3) large planned costs (education, parents) — then subtracts savings and cover you already have, including group life from work. The difference is the gap.',
          'Cover replaces income; it is not meant to make anyone rich. Too little leaves real bills unpaid. Too much is premium paid today for nothing.',
          'Both earners count. So does the partner who runs the home: childcare, cooking and housework cost money to replace.',
          'Affordability comes first. A policy the family cannot keep paying is not protection; it is a future loss (see “Why premiums rise”).'
        ],
        deeper: [
          'Inflation eats long budgets, while income rises and the mortgage shrinks — so the need usually falls with age. That is why term cover fits many families (next dissection).',
          'Group life from an employer usually ends when the job ends. Count it, but do not lean on it alone.',
          'Redo the sum at every life event: marriage, a child, a home, a divorce, a new job.'
        ]
      },
      zh: {
        title: '一個家庭需要幾多保額？',
        q: 'Agent 講一個大數，又有人話「年薪十倍」。點樣先計到啱你屋企嘅數？',
        gist: '保額唔係神奇數字，係一條減數：屋企將來要用嘅錢（生活開支、債務、仔女）減去已經有嘅。差額先係保險要填嘅缺口——而且只可以用屋企長期供得起嘅價錢去填。',
        body: [
          '年薪倍數法快，但盲：佢唔理你屋企實際使幾多、欠幾多。',
          '需要計算法：加（一）每年家庭開支 × 供養年數（計到最細嘅仔女自立，或者配偶退休）；（二）未還嘅債（按揭、車貸）；（三）大額預算（教育、奉養父母）——再減積蓄同已有保障，包括公司團體人壽。差額就係缺口。',
          '保額係用嚟替代收入，唔係用嚟發達。太少，賬單照樣冇人畀；太多，今日畀咗保費換返嚟冇用。',
          '兩公婆都有收入，兩個都要計。全職照顧屋企嗰位都要計：湊仔、煮飯、家務請人做係要錢嘅。',
          '負擔得起排第一。供唔落去嘅保單唔係保障，係預約咗嘅損失（見「保費點解年年加」）。'
        ],
        deeper: [
          '通脹會蠶食長年期預算，而收入會升、按揭會減——所以保額需求通常隨年紀下降。呢點解釋咗點解定期保險啱好多家庭（下一篇）。',
          '公司團體人壽通常轉工就冇。可以計入去，但唔好淨靠佢。',
          '每逢人生大事要重計：結婚、生仔、買樓、離婚、轉工。'
        ]
      },
      figures: [
        { label: 'official', src: 'fcacLife',
          en: 'Financial Consumer Agency of Canada lists what a death benefit is for: replacing your income so your family keeps its standard of living, providing for children or dependants, paying funeral expenses, paying off debts. It does not set a formula for the amount.',
          zh: '加拿大金融消費者局列出身故賠償嘅用途：替代收入令家人維持生活水平、供養仔女或受養人、支付殯葬開支、還清債務。佢冇訂明保額計算公式。' },
        { label: 'illustrative',
          en: 'Worked family (made-up numbers): Dad earns HK$600,000 a year, Mum HK$150,000 part-time; children aged 8 and 5; mortgage HK$2,400,000; savings HK$300,000; group life HK$600,000. Dad’s gap: household costs without Dad HK$420,000 × 15 years = HK$6,300,000, + mortgage HK$2,400,000, + education HK$500,000 = HK$9,200,000; − savings HK$300,000 − group life HK$600,000 = about HK$8,300,000. “Ten times salary” (HK$6,000,000) falls short here; for a family spending half as much with no mortgage it could be too much.',
          zh: '示範家庭（教學編作）：爸爸年薪 HK$600,000，媽媽兼職 HK$150,000；仔女 8 歲、5 歲；按揭餘額 HK$2,400,000；積蓄 HK$300,000；團體人壽 HK$600,000。爸爸嘅缺口：唔計爸爸使費嘅家庭開支 HK$420,000 × 15 年 ＝ HK$6,300,000，加按揭 HK$2,400,000，加教育 HK$500,000 ＝ HK$9,200,000；減積蓄 HK$300,000、減團體人壽 HK$600,000 ＝ 約 HK$8,300,000。「年薪十倍」（HK$6,000,000）喺呢度唔夠；但如果屋企開支少一半又冇按揭，十倍可能已經多咗。' },
        { label: 'unverified',
          en: 'Salary multiples such as “10 to 15 times income” are a common rule of thumb; no primary source sets them.',
          zh: '「年薪 10 至 15 倍」之類嘅倍數係坊間常用講法，冇一手來源訂明。' }
      ]
    },

    {
      id: 'term-vs-whole', jur: ['general'], checked: '2026-12-08',
      sources: [src('pg'), src('fcacLife'), src('dlaIa')],
      en: {
        title: 'Term life vs whole life',
        q: 'The same cover costs a little a month on one policy and many times more on another. Is the dear one better — and why is it the one agents usually push?',
        gist: 'Term life rents protection: cheap, pure, ends on a date. Whole life buys protection plus savings: far dearer, lasts for life, builds cash value. For most families, term cover across the heaviest years is the cheapest way to fill the gap.',
        body: [
          'Why the price gap: term covers a set period and most people outlive it, so the insurer usually pays nothing. Whole life will almost certainly pay, and part of each premium builds cash value — so the premium is many times higher.',
          'Follow the commission: agents are commonly paid a share of the premium, so a much larger premium means a much larger commission. That does not make the agent wrong; it tells you where the incentive sits (see “How are the people selling insurance paid?”).',
          'Who genuinely needs permanent cover: a family with a lifelong dependant (for example a child with special needs); an estate that needs cash for tax or to balance what heirs receive; someone deliberately using a policy to pass wealth on.',
          'The lapse trap: stop paying and the insurer may cancel the policy. The cash value you get back is less than the premiums you paid, and in the first years it is usually very little. A policy you cannot keep paying loses the money and the protection together.'
        ],
        deeper: [
          'A term policy that ends unused is not money lost — a fire policy on a house that never burned was not a bad buy.',
          'Read the benefit illustration before signing: the guaranteed and non-guaranteed columns differ, and non-guaranteed bonuses can change.',
          '“Buy term and invest the difference” works only if the difference really is invested, not spent.',
          'A mix is common: large term cover for the income gap, plus a small permanent policy for final costs or legacy.'
        ]
      },
      zh: {
        title: '定期人壽 vs 終身人壽',
        q: '同樣保額，一張單每月少少錢，另一張貴好多倍。貴嗰張係咪好啲？點解 agent 通常主推佢？',
        gist: '定期人壽係「租」保障：平、純粹、到期完。終身人壽係「買」保障加儲蓄：貴好多、保到終身、有現金價值。對大多數家庭，用定期填最重責任嗰段年期，係最抵嘅做法。',
        body: [
          '價錢點解差咁遠：定期只保一段時間，多數人平安過咗，保險公司通常唔使賠；終身幾乎一定要賠，而且每期保費有部分累積現金價值——所以保費貴好多倍。',
          '跟住佣金睇：agent 佣金通常按保費比例計，保費大好多，佣金就大好多。唔代表 agent 講錯，但你要知道佢嘅誘因企喺邊（見「賣保險嘅人點收錢？」）。',
          '邊個真係需要終身：有終身受養人嘅家庭（例如有特殊需要嘅仔女）；遺產要預留現金交稅或者平衡分配；刻意用保單做傳承嘅人。',
          '斷供陷阱：停供，保險公司可以取消保單。退返嘅現金價值少過你已畀嘅保費，頭幾年通常好少。供唔落去嘅保單，錢同保障一齊冇咗。'
        ],
        deeper: [
          '定期到期冇用過唔係蝕——間屋冇火燭，火險唔算買錯。',
          '簽之前睇利益說明（benefit illustration）：「保證」同「非保證」兩欄唔同，非保證紅利可以變。',
          '「買定期，差額自己投資」——前提係差額真係拎去投資，唔係使咗佢。',
          '好多家庭混合做：大額定期填收入缺口，加細額終身應付身後開支或者傳承。'
        ]
      },
      figures: [
        { label: 'market', src: 'pg',
          en: 'US sample quotes (Policygenius, rates as of 1 Oct 2024, US$500,000 cover, non-smoker): whole life cost about 8 to 22 times a 20-year term policy, depending on age and sex — for a 30-year-old man, US$22.59 a month for term vs US$472 for whole life. Ratio computed by OpenInsurance from the published table.',
          zh: '美國報價樣本（Policygenius，2024 年 10 月 1 日費率，保額 US$500,000，非吸煙）：終身人壽保費約係 20 年定期嘅 8 至 22 倍，視乎年齡同性別——30 歲男士：定期每月 US$22.59，終身每月 US$472。倍數由 OpenInsurance 按其公開表格計出。' },
        { label: 'official', src: 'fcacLife',
          en: 'Financial Consumer Agency of Canada: term premiums are generally less expensive than permanent premiums when you first buy; permanent policies usually build cash value, and what you get back if you cancel is less than you paid in premiums; if you do not pay your premiums, the insurer may cancel your policy.',
          zh: '加拿大金融消費者局：初買時定期保費一般平過終身；終身保單通常累積現金價值，取消時退返嘅金額少過已付保費；唔交保費，保險公司可以取消保單。' },
        { label: 'reported', src: 'dlaIa',
          en: 'First-year commission, Hong Kong: from 1 January 2026 the Insurance Authority allows no more than 70% of the total commission on a regular-premium participating policy (the bonus-paying savings type of life policy) to be paid in the first policy year, the rest spread over at least 5 years (IA Practice Note of 30 Jul 2025, as reported by DLA Piper) — the regulator’s own reason being pay that rewarded the point of sale. Exact rates by company and product are still not published: see “How are the people selling insurance paid?”.',
          zh: '香港首年佣金：由 1 January 2026 起，保險業監管局規定定期供款分紅保單（會派紅利嘅儲蓄型人壽單）第一個保單年度最多只可以畀總佣金嘅 70%，其餘攤喺最少 5 年（監管局 2025 年 7 月 30 日《執業備註》，經 DLA Piper 轉述）——監管局自己講嘅原因，係薪酬獎勵咗銷售嗰刻。逐間公司、逐個產品嘅確實佣金率仍然冇公開：見「賣保險嘅人點收錢？」。' }
      ]
    },

    {
      id: 'medical-fine-print', jur: ['hk'], checked: CHECKED,
      sources: [src('vhisStd'), src('vhisTpl'), src('vhisQa'), src('alea')],
      en: {
        title: 'The fine print in medical insurance',
        q: '“Full cover” when you buy; at claim time this is excluded, that must wait, and you pay a chunk first. Where are the holes?',
        gist: 'Medical insurance is not “sick, therefore paid”. It is a contract of conditions: waiting periods, exclusions, pre-existing conditions, deductibles and limits. Learn the five before you need them.',
        body: [
          'Waiting period: illness that starts soon after the policy begins may not be paid. Lengths differ by product and by illness.',
          'Exclusions: every policy has a list — for example congenital conditions, cosmetic treatment, some high-risk activities. They differ policy by policy; read them word by word.',
          'Pre-existing conditions: illnesses you had before joining are often excluded or charged extra. Not declaring one can cost far more than one claim (see “Why claims are refused”).',
          'Deductible: you pay a set amount first each year before the policy pays. A higher deductible lowers the premium — check your cash can carry it.',
          'Limits: per item, per year and lifetime. Charges above the “reasonable and customary” level are yours to pay. And medical costs keep rising fast, so cover that is enough today buys less each year — review it.'
        ],
        deeper: [
          'VHIS (Hong Kong’s Voluntary Health Insurance Scheme): Government-certified plans with standard terms. Guaranteed renewal is not a guaranteed price — premiums can still be adjusted across the whole portfolio (see figures).',
          '“Full reimbursement” — check the definition. Many plans cap each item (surgeon, room); a private hospital charging above the cap leaves you the difference. Compare caps with your target hospital’s real charges.',
          'Network or cashless arrangements are convenient; outside the network you may pay first and claim later — a different cash-flow strain.',
          'Checklist: get the exclusion list before you buy; declare pre-existing conditions and get written confirmation of how they are treated; ask for the lifetime limit; at each renewal check the price rise and whether cover shrank.'
        ]
      },
      zh: {
        title: '醫療保險嘅細字',
        q: '買嗰陣話「全保」，claim 嗰陣先知呢樣唔賠、嗰樣要等、仲要自己先畀一大筆。暗坑喺邊？',
        gist: '醫療保險唔係「有病就賠」，係一份寫滿條件嘅合約：等候期、不保事項、已有病症、墊底費、賠償上限。五樣嘢要喺用得著之前搞清楚。',
        body: [
          '等候期：保單生效後短時間內開始嘅病可能唔賠。長短逐個產品、逐種病唔同。',
          '不保事項：每份保單都有一張清單——例如先天疾病、美容治療、部分高危活動。逐份唔同，要逐字睇。',
          '已有病症：投保前已經有嘅病，通常唔保或者要加費。漏報嘅代價可以遠大過一單 claim（見「Claim 點解會被拒」）。',
          '墊底費：每年要先自付一個金額，保險先開始賠。墊底費越高保費越平——要計自己現金流頂唔頂到。',
          '上限：每項、每年、終身。超出「合理及慣常」水平嘅收費要自己畀。醫療費仲年年急升，今日夠用嘅保額，往後買到嘅越嚟越少——要定期檢討。'
        ],
        deeper: [
          '自願醫保（VHIS）：政府認證、條款標準化。「保證續保」唔等於「保證保費」——成個產品組合仍然可以調整保費（見下面數據）。',
          '「全數賠償」要睇定義。好多計劃每項設上限（手術費、房費）；私家醫院收超過上限，差額自己畀。揀之前對照目標醫院嘅實際收費。',
          '網絡醫院／直付方便；網絡以外可能要先墊支再 claim——現金流壓力完全唔同。',
          '清單：投保前攞不保事項逐項睇；已有病症照實申報，並要求書面確認點處理；問清楚終身上限；每次續保睇加幅同保障有冇縮水。'
        ]
      },
      figures: [
        { label: 'official', src: 'vhisTpl',
          en: 'VHIS Standard Plan (Hong Kong Health Bureau): guaranteed renewal despite changes in health, up to age 100; no lifetime benefit limit; cover for pre-existing conditions not known at the time of joining; day-case procedures such as endoscopy covered when medically necessary.',
          zh: '自願醫保標準計劃（香港醫務衞生局）：不論健康狀況有變，保證續保至 100 歲；冇終身賠償上限；保障投保時未知嘅已有病症；日間手術（例如內窺鏡）如屬醫療所需亦保。' },
        { label: 'official', src: 'vhisTpl',
          en: 'VHIS Standard Plan, pre-existing conditions you did not and could not reasonably know about: no cover in policy year 1, 25% reimbursement in year 2, 50% in year 3, full cover from year 4.',
          zh: '自願醫保標準計劃，投保時不知道亦不能合理知道嘅已有病症：第 1 個保單年度不保，第 2 年賠 25%，第 3 年賠 50%，第 4 年起全數保障。' },
        { label: 'official', src: 'vhisQa',
          en: 'VHIS: if medical expenses exceed the “reasonable and customary” level, the insured person pays the excess.',
          zh: '自願醫保：醫療費用超出「合理及慣常」水平，超出部分由受保人自付。' },
        { label: 'reported', src: 'alea',
          en: 'Hong Kong medical inflation, from the WTW Global Medical Trends Survey as reported by Alea: 10.3% in 2024, 9.8% forecast for 2025. WTW’s own page refused automated reading on 2026-12-06, so this is second-hand. It is insurers’ claim cost per insured person; no Hong Kong government body publishes that rate — the official price and spending series are in “How fast do medical costs rise?”.',
          zh: '香港醫療通脹（WTW 全球醫療趨勢調查，經 Alea 轉述）：2024 年 10.3%，2025 年預測 9.8%。WTW 原頁 2026-12-06 拒絕自動讀取，所以屬第二手。佢係保險公司每位受保人嘅賠款成本；香港冇政府機構公開呢個升幅——官方價錢同開支數列見「醫療費升得幾快？」。' },
        { label: 'unverified',
          en: 'A “typical” 30-day waiting period for general illness: commonly quoted, varies by product — read your own policy.',
          zh: '一般疾病「通常」30 日等候期：坊間常見講法，逐個產品唔同——以你份保單為準。' }
      ]
    },

    {
      id: 'critical-illness-definitions', jur: ['hk'], checked: CHECKED,
      sources: [src('bowtie')],
      en: {
        title: 'The definition trap in critical illness cover',
        q: 'The policy lists dozens of critical illnesses. You have a stroke, and the insurer says it “does not meet the definition”. How can having the illness and being paid be two different things?',
        gist: 'Critical illness cover pays not for a diagnosis but for meeting every word of the policy’s medical definition. The definition is the policy.',
        body: [
          'Cancer: usually must be malignant with invasion. Carcinoma in situ is usually not “major”, and may only pay a smaller early-stage amount.',
          'Heart attack: chest pain and a hospital stay are not enough. Definitions usually need evidence of heart-muscle death, such as ECG changes and raised cardiac enzymes or troponin.',
          'Stroke: usually needs lasting neurological damage with imaging evidence. A transient ischaemic attack (“mini-stroke”) usually does not count.',
          'Survival period: some policies pay only if you survive a set number of days after diagnosis; others have none. Waiting period: a diagnosis inside it is not paid.',
          'So “covers a hundred illnesses” means little. The wording for the top three or four, and the early-stage terms, decide whether you are paid.'
        ],
        deeper: [
          'Early-stage benefits pay part of the sum insured and may reduce what is left for a later major claim — not a free extra.',
          'Multiple-claim plans usually require a gap between claims and set conditions for a recurrence.',
          'Before buying, read the definitions document, not the leaflet: cancer, heart attack, stroke. Watch for “permanent”, “irreversible”, “lasting for … days”.',
          'Strict definitions are the pool protecting itself (see “What is insurance, really?”). Understand them, then choose a policy whose definitions are reasonable.'
        ]
      },
      zh: {
        title: '危疾保險嘅定義陷阱',
        q: '保單列咗幾十種危疾，你中風入院，保險公司話「未符合定義」。點解「有呢個病」同「賠到錢」可以係兩回事？',
        gist: '危疾保險賠嘅唔係「醫生話你有呢個病」，而係「你嘅病情符合保單醫學定義嘅每一個字」。定義就係成份保單。',
        body: [
          '癌症：通常要係惡性並有入侵。原位癌通常唔算「嚴重」，可能只賠較細嘅早期危疾金額。',
          '心臟病發：心口痛入院唔夠。定義通常要心肌壞死嘅證據，例如心電圖變化、心肌酵素或肌鈣蛋白升高。',
          '中風：通常要持久嘅神經功能缺損並有影像證據。短暫性腦缺血（「小中風」）通常唔計。',
          '生存期：有啲保單要確診後生存滿指定日數先賠，有啲冇。等候期：期內確診唔賠。',
          '所以「保一百種病」意義唔大。頭三四種大病嘅定義寫得點，加埋早期危疾條款，先決定賠唔賠。'
        ],
        deeper: [
          '早期危疾賠保額嘅一部分，可能扣減之後嚴重危疾可賠嘅金額——唔係額外送。',
          '多次賠償通常要求兩次索償之間有間隔，復發亦有條件。',
          '買之前睇「危疾定義」文件，唔好淨睇單張：癌症、心臟病、中風三段。留意「永久」「不可逆」「持續…日」呢類字眼。',
          '定義嚴，係風險池保護自己（見「保險究竟係咩？」）。明白咗，就揀一份定義寫得合理嘅。'
        ]
      },
      figures: [
        { label: 'market', src: 'bowtie',
          en: 'A real Hong Kong example of terms (Bowtie critical illness product page; shown as an example, not a recommendation): 90-day waiting period; no survival period — the page notes many products require surviving 14 days after diagnosis; early-stage benefit of 20% of the sum insured per claim, capped at HK$300,000 per claim, in the plan that includes it.',
          zh: '香港真實條款例子（Bowtie 危疾產品頁；只作例子，唔係推介）：等候期 90 日；不設生存期——該頁指出好多產品要求確診後生存 14 日；附早期危疾保障嘅計劃，每次賠保額 20%，每次上限 HK$300,000。' },
        { label: 'unverified',
          en: 'Survival periods of “14 to 30 days” and early-stage payouts of “20 to 30%” as market-wide ranges: commonly quoted, product-specific, not verified across the market.',
          zh: '「生存期 14 至 30 日」、「早期危疾賠 20% 至 30%」作為全市場範圍：坊間常見，逐產品唔同，未有全市場核實。' }
      ]
    },

    {
      id: 'why-claims-are-refused', jur: ['hk', 'ab'], checked: '2026-12-07',
      sources: [src('icb'), src('abAct'), src('icbAr'), src('olhiAr')],
      en: {
        title: 'Why claims are refused',
        q: 'Years of premiums, one claim, refused for “non-disclosure”. Is refusal the insurer’s habit — or are there mines you can clear in advance?',
        gist: 'Most refusals trace to four causes: facts not disclosed, a claim inside the waiting period, an exclusion, or missing documents. The first three can be avoided on the day you apply.',
        body: [
          'Non-disclosure: the application asks about your health. Leave something out — forgot, thought it minor, or the agent said not to bother — and the insurer may reduce the claim, refuse it, or void the policy. You signed the form; what an agent said out loud is hard to prove.',
          'Waiting period: a term of the contract, not a conspiracy.',
          'Exclusions: for example injuries linked to alcohol or high-risk activity, or treatment the policy lists as excluded.',
          'Documents: missing medical reports, a disputed cause of death, an unverified beneficiary — usually fixable, only slow.',
          'If you believe a refusal is wrong, Hong Kong’s Insurance Complaints Bureau handles personal-policy disputes free of charge before any court case (see figures).',
          'What the complaint bodies count: in Hong Kong the largest share of claim disputes is not fraud or paperwork but how the policy’s own wording applies to what happened, then exclusions, then non-disclosure; hospital and medical cover brings the most disputes. Canada’s ombudservice counts by product, not by cause: disability, life and extended health cover lead (see figures).'
        ],
        deeper: [
          'Utmost good faith: you must disclose every material fact — anything that would change whether, or at what price, the insurer accepts you. Unsure? Write it down, let underwriting decide, and keep a copy.',
          'Incontestability: in Alberta a life policy in force for two years can no longer be voided for non-disclosure unless there was fraud (see figures). Medical policies and other places may differ.',
          'Checklist: fill in the form yourself and answer every question; when in doubt, declare doctor visits; keep the application and the underwriting result; get an agent’s promises in writing; review cover and beneficiaries every year.',
          'A refusal rate is harder to pin down than it looks. Hong Kong’s complaint bureau now publishes the insurers’ own settlement figure from a survey of its members, but it does not say what the rest are — refused, still open or withdrawn. Canada and Alberta publish no such figure (see figures).'
        ]
      },
      zh: {
        title: 'Claim 點解會被拒？',
        q: '供咗幾年保費，一 claim 就話「投保時未有披露」被拒。拒賠係咪保險公司嘅常態？定係有啲地雷可以預先清走？',
        gist: '大部分拒賠源於四樣嘢：未披露資料、等候期內出事、撞中不保事項、文件唔齊。頭三樣，喺投保嗰日已經可以避開。',
        body: [
          '未披露：申請表問你健康狀況，你漏咗——唔記得、覺得唔重要，或者 agent 叫你「唔使寫咁多」——保險公司可以減賠、拒賠，甚至令保單無效。表格係你簽嘅；agent 口頭講過咩好難證明。',
          '等候期：係合約條款，唔係陰謀。',
          '不保事項：例如同飲酒或高危活動有關嘅受傷，或者保單列明唔包嘅治療。',
          '文件：醫療報告唔齊、死因有爭議、受益人身份未核實——多數補得返，只係慢。',
          '覺得拒賠唔合理，香港保險投訴局免費處理個人保單爭議，唔使一嚟就打官司（見下面數據）。',
          '投訴機構自己點算：香港索償爭議最多嘅，唔係欺詐、唔係文件，而係保單條款點樣套用落發生咗嘅事，跟住係不保事項，再之後係未披露；住院同醫療保險引起嘅爭議最多。加拿大嘅申訴機構按產品點算，唔按原因：傷殘、人壽同額外醫療保障排頭（見下面數據）。'
        ],
        deeper: [
          '最高誠信原則：你要披露所有重要事實——即係會影響保險公司接唔接、收幾多錢嘅事實。唔肯定？寫低，畀核保部決定，留副本。',
          '不可爭議：喺 Alberta，人壽保單生效滿兩年，除非涉及欺詐，唔可以再以未披露為由令保單無效（見下面數據）。醫療保單同其他地區可能唔同。',
          '清單：自己填表、逐題答；有疑問嘅求診紀錄照報；保留申請表同核保結果；agent 承諾要書面；每年檢討保障同受益人。',
          '「拒賠率」比睇落難定。香港保險投訴局而家公開咗佢向會員保險公司調查得嚟、保險公司自己嘅賠付數字，但冇講餘下嗰啲係乜——拒賠、未完，定係撤回。加拿大同 Alberta 都冇公開類似數字（見下面數據）。'
        ]
      },
      figures: [
        { label: 'official', src: 'icb',
          en: 'Insurance Complaints Bureau (Hong Kong): free to complainants; personal insurance policies only (not group, commercial or third-party); disputes up to HK$1,500,000; complain within 6 months of the insurer’s final decision. Complaints about agents’ conduct go to the Insurance Authority instead.',
          zh: '香港保險投訴局：投訴人免費；只處理個人保單（唔包團體、商業或第三者保險）；爭議金額上限 HK$1,500,000；須喺保險公司最終決定後 6 個月內投訴。投訴 agent 操守要搵保險業監管局。' },
        { label: 'official', src: 'abAct',
          en: 'Alberta Insurance Act ss. 652–653: an applicant must disclose every material fact; failure makes a life policy voidable — but once the policy has been in force for 2 years in the insured’s lifetime, non-disclosure no longer makes it voidable unless there was fraud (this does not apply to a misstated age or to disability benefits).',
          zh: 'Alberta《保險法》第 652–653 條：申請人須披露所有重要事實，否則人壽保單可被撤銷——但保單喺受保人在生期間生效滿 2 年後，除非涉及欺詐，未披露不再令保單可被撤銷（年齡誤報同傷殘保障除外）。' },
        { label: 'unverified',
          en: 'A Hong Kong “two-year incontestable” rule for life policies: commonly said; we found no Hong Kong statute or regulator page we could read to cite it.',
          zh: '香港人壽保單「兩年不可爭議」：坊間常講；我哋搵唔到可以讀到並引用嘅香港法例或監管頁面。' },
        { label: 'official', src: 'icbAr',
          en: 'Insurance Complaints Bureau, claim-related complaints closed in 2025 (Annual Report 2025-2026, Table 2), 447 in all, by cause: how a policy term applies 244, excluded items 76, non-disclosure 60, amount of indemnity 51, breach of policy conditions 9, other 7. By type of policy: hospitalization / medical 205, travel 94, critical illness 75, personal accident / disability 43, fire / household 12, life 6, motor 4, other 8.',
          zh: '香港保險投訴局，2025 年審結嘅索償相關投訴（2025-2026 年報，表二），共 447 宗，按類別：保單條款點樣套用 244、不保事項 76、未披露事實 60、賠償金額 51、違反保單條件 9、其他 7。按保單類別：住院／醫療 205、旅遊 94、危疾 75、個人意外／傷殘 43、火險／家居 12、人壽 6、汽車 4、其他 8。' },
        { label: 'official', src: 'icbAr',
          en: 'The same 447 cases by outcome (Table 3): 113 settled between insurer and complainant through the bureau, 194 had no prima facie case, 84 were withdrawn, 56 went to the Complaints Panel — which ruled for the complainant in 11 and upheld the insurer in 45. In all, 124 complainants received about HK$13.6 million.',
          zh: '同一批 447 宗嘅結果（表三）：113 宗經投訴局由保險公司同投訴人和解、194 宗表面證據不成立、84 宗撤回、56 宗交投訴委員會——裁定投訴人得直 11 宗、維持保險公司決定 45 宗。合共 124 位投訴人收到約 HK$13.6 million（1,360 萬港元）。' },
        { label: 'official', src: 'icbAr',
          en: 'The bureau’s survey of its member insurers for 2025 (66% answered, covering over 90% of the market): nearly 4 million personal insurance claims, payouts over HK$44.1 billion, an overall claims settlement rate close to 91%. These are the insurers’ own figures; the report does not define the settlement rate, so the other 9 in 100 (computed by OpenInsurance) are not all refusals — some may be still open or withdrawn.',
          zh: '投訴局向會員保險公司做嘅 2025 年調查（66% 回覆，覆蓋超過 90% 市場）：個人保險索償接近 4 million（400 萬）宗，賠款超過 HK$44.1 billion（441 億港元），整體賠付率接近 91%。呢啲係保險公司自己嘅數字；年報冇界定「賠付率」，所以餘下每 100 宗嘅 9 宗（由 OpenInsurance 計出）唔全部係拒賠——部分可能未完或者撤回。' },
        { label: 'official', src: 'olhiAr',
          en: 'OmbudService for Life and Health Insurance, Canada-wide, year ended 31 Mar 2026 (2026 Annual Report): 486 complaints reviewed, 317 of them about a claim. By product: disability 124, life 113, extended health / dental 98, travel 67, accident and sickness 48, retirement 17, investment 10, other 9. OLHI counts by product and company function, not by cause, so there is no Canadian non-disclosure count; Alberta is not split out (565 of OLHI’s 6,813 inquiries came from Alberta).',
          zh: '加拿大人壽及健康保險申訴服務（OLHI），全加拿大，截至 2026 年 3 月 31 日嘅年度（2026 年報）：審閱 486 宗投訴，其中 317 宗關於索償。按產品：傷殘 124、人壽 113、額外醫療／牙科 98、旅遊 67、意外及疾病 48、退休 17、投資 10、其他 9。OLHI 按產品同公司職能點算，唔按原因，所以加拿大冇「未披露」嘅數字；Alberta 冇單獨列出（OLHI 6,813 宗查詢之中，565 宗來自 Alberta）。' },
        { label: 'unverified',
          en: 'A claim refusal rate for Alberta or Canada, and the Insurance Authority’s own complaint counts for Hong Kong: none that we could read is published (ia.org.hk refused automated reading, HTTP 403, on 2026-12-07), so none is shown.',
          zh: 'Alberta 或加拿大嘅拒賠率，同香港保險業監管局自己嘅投訴數字：我哋讀到嘅，冇一個有公開（ia.org.hk 2026-12-07 拒絕自動讀取，HTTP 403），所以唔顯示任何數字。' }
      ]
    },

    {
      id: 'why-premiums-rise', jur: ['hk'], checked: CHECKED,
      sources: [src('vhisTpl'), src('alea')],
      en: {
        title: 'Why premiums rise every year',
        q: 'No claims, yet the renewal letter brings a rise — sometimes a steep one. Why can’t “guaranteed renewal” hold the price?',
        gist: 'Three engines raise premiums: you get older, medical care gets dearer, and the whole pool claims more. “Guaranteed renewal” promises the insurer will renew you — never that the price stays.',
        body: [
          'Age bands: medical and critical illness premiums usually step up as you enter older age bands, more steeply later. Illness really is more common at older ages.',
          'Medical inflation: when hospital bills rise fast every year, a premium that stands still leaves the pool short.',
          'Pool experience: premiums are shared. If a product’s claims rise (more claims, costly new drugs and treatments), the whole product reprices — your clean record does not exempt you.',
          'What guaranteed renewal does guarantee: you cannot be refused renewal, or singled out for a higher price, because you claimed or your health got worse — valuable for anyone with a long illness. Ask how the price moves: by a printed age table, or repriced each year? What were past rises?'
        ],
        deeper: [
          'Term life step-ups: level-premium term prices are fixed only for the term; the renewal jump can be large. Read the renewal price, not only the first one.',
          'When rises come: check whether you still need the cover (children grown, mortgage smaller). Switching insurer means new underwriting and new waiting periods, and known conditions may be excluded — do not switch just to save a little. A higher deductible is a legitimate way to lower the premium.',
          'Stress-test before buying: if this premium doubled, could we still pay it? If not, the plan risks a forced lapse — the money and the cover lost together.'
        ]
      },
      zh: {
        title: '保費點解年年加？',
        q: '明明冇 claim 過，續保信一到又加價，有時仲加得好甘。「保證續保」點解保唔住個價？',
        gist: '保費有三個引擎：你大咗、醫療貴咗、成個池 claim 多咗。「保證續保」保證嘅係「一定同你續」——從來唔係「唔加價」。',
        body: [
          '年齡組別：醫療同危疾保費通常踏入較大年齡組別就跳一級，越老跳得越勁。年紀大，發病率真係高咗。',
          '醫療通脹：醫院收費年年急升，保費唔跟住加，個池就會穿。',
          '成個池嘅索償：保費係全池分攤。同一產品 claim 多咗（索償多咗、新藥新療法貴），成個產品一齊加——你冇 claim 都唔會豁免。',
          '保證續保真正保證嘅：唔可以因為你 claim 過或者健康轉差而拒絕續保或單獨加你價——對長期病患好重要。要問清楚加價機制：跟印好嘅年齡表，定每年重新定價？以往加幅幾多？'
        ],
        deeper: [
          '定期人壽續期跳價：平準保費只喺保期內固定，續期跳幅可以好大。要睇埋續期價，唔好淨睇第一期。',
          '面對加價：先睇仲需唔需要咁多保障（仔女大咗、按揭少咗）。轉公司要重新核保、重新計等候期，已知病症可能唔保——唔好為平少少貿然轉。提高墊底費係正規嘅減保費方法。',
          '買之前試壓：如果呢份保費翻一倍，我哋仲供唔供得起？供唔起，就有被迫斷供嘅風險——錢同保障一齊冇咗。'
        ]
      },
      figures: [
        { label: 'official', src: 'vhisTpl',
          en: 'VHIS Standard Plan terms: at renewal the insurer may adjust the standard premium according to its premium schedule on an overall portfolio basis — not individually because your health changed.',
          zh: '自願醫保標準計劃條款：續保時保險公司可按其保費表、以整體組合為基礎調整標準保費——唔可以因你健康轉變而單獨調整。' },
        { label: 'reported', src: 'alea',
          en: 'Hong Kong medical inflation (WTW survey, as reported by Alea): 10.3% in 2024, 9.8% forecast for 2025. This is insurers’ claim cost per insured person, not the price of care; no official series measures it (see “How fast do medical costs rise?”).',
          zh: '香港醫療通脹（WTW 調查，經 Alea 轉述）：2024 年 10.3%，2025 年預測 9.8%。呢個係保險公司每位受保人嘅賠款成本，唔係醫療價錢；冇官方數列量度佢（見「醫療費升得幾快？」）。' },
        { label: 'illustrative',
          en: 'Compounding arithmetic, not a forecast: a cost rising 10% a year reaches about 2.6 times in ten years (1.1 to the power 10 ≈ 2.59). Premiums do not track medical inflation one-for-one, but this is why a “doubled premium” stress test is not far-fetched.',
          zh: '複利算術，唔係預測：每年升 10%，十年後約係 2.6 倍（1.1 嘅 10 次方 ≈ 2.59）。保費唔會同醫療通脹一比一咁升，但呢條數解釋咗點解「保費翻倍」嘅試壓唔算誇張。' }
      ]
    },

    {
      id: 'legacy-beneficiaries', jur: ['hk', 'ab'], checked: CHECKED,
      sources: [src('ird'), src('abAct'), src('fcacLife')],
      en: {
        title: 'Passing a life on: insurance and legacy',
        q: 'Everyone dies. When you go, how does the payout reach your family fastest, whole and with least dispute — and how does it relate to the will?',
        gist: 'A policy’s strongest move is the named beneficiary: the insurer pays that person directly, without waiting for the whole estate. Keep the designation current, or the money can go to the wrong person — or into the estate and its debts.',
        body: [
          'Ordinary assets (bank accounts, property, shares) usually go through probate before they are shared out — months, sometimes years — while the family still has bills.',
          'A life policy with a clear beneficiary designation is paid by the insurer to that person once the death and their identity are confirmed.',
          'The designation is separate from the will. After a marriage, a divorce or a birth, review both — people who forget can leave the payout to a former partner.',
          'Debts: in Alberta, money payable to a designated beneficiary is not part of the estate and is not open to the insured’s creditors (see figures). Name “my estate” instead, and creditors may claim it.'
        ],
        deeper: [
          'Hong Kong: estate duty no longer applies (see figures), so the main costs of passing a policy on are process and disputes, not tax. A policy does not replace a will — wills belong to OpenLaw, the triad’s legal side.',
          'Alberta / Canada: the death benefit is a one-time tax-free payment to the beneficiary; naming a spouse or adult interdependent partner, child, grandchild or parent also shields the money and the policy from seizure. With no beneficiary, or one who died first with no contingent named, the money falls into the estate.',
          'Checklist: name a beneficiary and a contingent; make the shares add up to the whole; review after every life event; for a child beneficiary think about a trust; tell the family which policies exist and where they are — a policy nobody knows about is never claimed.'
        ]
      },
      zh: {
        title: '保險點樣做傳承？',
        q: '人人都會走。走嗰陣，賠款點樣最快、最完整、最少爭拗咁去到屋企人手上？同遺囑又有咩關係？',
        gist: '保單最強嘅一招係指定受益人：保險公司直接賠畀嗰個人，唔使等成個遺產處理完。指定要保持更新，否則錢可能去錯人——或者跌入遺產、畀債務食咗。',
        body: [
          '一般資產（銀行戶口、物業、股票）通常要經遺產承辦程序先可以分——幾個月，甚至幾年——期間屋企人照樣有賬單。',
          '人壽保單有清楚嘅受益人指定，保險公司核實身故同受益人身份之後，就直接賠畀受益人。',
          '受益人指定同遺囑係兩份獨立文件。結婚、離婚、生仔之後，兩份都要一齊檢討——漏改嘅人，賠款可能去咗前度手上。',
          '債務：喺 Alberta，應付予指定受益人嘅保險金唔屬於遺產，受保人嘅債主唔可以追討（見下面數據）。寫「我嘅遺產」做受益人，債主就可能追。'
        ],
        deeper: [
          '香港：遺產稅已經唔再徵收（見下面數據），保單傳承嘅主要成本係程序同爭拗，唔係稅。保單唔可以代替遺囑——遺囑屬於 OpenLaw，即係三合一嘅法律部分。',
          'Alberta／加拿大：身故賠償係一筆過、免稅畀受益人；指定配偶或成年互相依存伴侶、子女、孫、父母，仲可以令保險金同保單免受扣押。冇受益人，或者受益人先走又冇後備，錢就跌入遺產。',
          '清單：寫明受益人同後備受益人；分配比例加埋要等於全部；每次人生大事後檢討；受益人係細路要考慮信託；話畀屋企人知有邊幾份保單、放喺邊——冇人知嘅保單，永遠冇人 claim。'
        ]
      },
      figures: [
        { label: 'official', src: 'ird',
          en: 'Inland Revenue Department (Hong Kong): estate duty was abolished for deaths on or after 11 February 2006.',
          zh: '香港稅務局：2006 年 2 月 11 日或之後身故者，遺產稅已廢除。' },
        { label: 'official', src: 'abAct',
          en: 'Alberta Insurance Act s. 666: if a beneficiary is designated, the insurance money is not part of the insured’s estate and is not subject to the claims of the insured’s creditors; while a spouse, adult interdependent partner, child, grandchild or parent is designated, the money and the insured’s rights in the contract are exempt from seizure. s. 660: the insured may designate and change beneficiaries by declaration.',
          zh: 'Alberta《保險法》第 666 條：有指定受益人，保險金唔屬於受保人遺產，亦唔受受保人債主追討；指定配偶、成年互相依存伴侶、子女、孫或父母期間，保險金同受保人喺合約下嘅權益免受扣押。第 660 條：受保人可以用聲明指定及更改受益人。' },
        { label: 'official', src: 'fcacLife',
          en: 'Financial Consumer Agency of Canada: a death benefit is a one-time, tax-free payment; if your estate is the beneficiary, the money becomes part of the estate and creditors may claim it; review beneficiary designations from time to time and consider naming a contingent beneficiary.',
          zh: '加拿大金融消費者局：身故賠償係一筆過、免稅嘅款項；以遺產為受益人，錢就成為遺產一部分，債主可以追討；應不時檢討受益人指定，並考慮指定後備受益人。' },
        { label: 'unverified',
          en: 'Hong Kong: that a death benefit paid to any named beneficiary sits outside the estate and is paid without waiting for probate is widely stated by insurers; we found no Hong Kong statute or regulator page that says it for every beneficiary. The one law we have read covers a policy expressed to be for the insured’s spouse or child (Cap. 182 s. 13; see the dissection on finding and claiming a policy).',
          zh: '香港：「任何指定受益人嘅身故賠償都唔屬遺產、唔使等遺產承辦」係保險公司普遍講法；我哋搵唔到有香港法例或監管頁面對所有受益人都咁講。讀到嘅唯一一條法例，只涵蓋寫明為受保人配偶或子女利益而設嘅保單（第 182 章第 13 條，見「搵保單同索償」嗰篇）。' }
      ]
    },

    {
      id: 'death-and-illness-by-age', jur: ['hk', 'ab'], checked: '2026-12-07',
      sources: [src('csdLife'), src('scLife'), src('hkcar'), src('scCancer')],
      en: {
        title: 'How likely are death and serious illness at each age?',
        q: 'One voice quotes frightening odds to sell you cover; another says “nothing will happen to me”. What do the official tables say for someone your age?',
        gist: 'Governments publish the odds. Dying in any one year is rare when young and climbs steeply with age; serious illness such as cancer climbs the same way. Cover is cheap while the odds are low — and that is often when a family depends on an income most.',
        body: [
          'A life table is the government’s own count: of everyone alive at a birthday, how many die before the next one. Hong Kong’s Census and Statistics Department and Statistics Canada each publish one, by sex and single year of age.',
          'The one-year odds at thirty are tiny; by sixty they are many times higher. That curve is why a premium rises with age (see “What does cover cost at each age?”).',
          'Small yearly odds add up over a long stretch. The same tables show how many people alive at forty do not reach sixty-five — the years a family usually leans on an earner (see figures).',
          'Morbidity — how often people fall ill — has no single official table covering all illnesses in either place. Cancer is the exception: each place runs a registry that counts new cases by age and sex.',
          'The tables describe a whole population, not you. Smoking, health and family history move your own odds, and insurers price those in when they underwrite.'
        ],
        deeper: [
          'Life expectancy at birth is an average over a whole life; it says little about the risk in the years your children depend on you. Read the age-by-age rows instead.',
          'Insurers price from their own experience tables (people who passed underwriting), usually lighter than the population table. Those tables are not published for families to read.',
          'Critical illness cover is priced from insurers’ and reinsurers’ private tables for many illnesses — one reason its prices are hard to compare.',
          'Alberta’s life table pools three years; Hong Kong’s is one calendar year. Compare the shape of the curve, not the last decimal.'
        ]
      },
      zh: {
        title: '每個年齡，死亡同重病嘅機會有幾大？',
        q: '有人講好嚇人嘅機率嚟賣保險，又有人話「我唔會有事」。官方數據表，對你呢個年紀嘅人實際點講？',
        gist: '機率政府有公開。後生時任何一年過身嘅機會好細，之後隨年紀急升；癌症呢類重病都係咁升。機率低嘅年紀保費平——而屋企最依靠收入嘅，往往正係呢段日子。',
        body: [
          '生命表係政府自己點算：所有喺某個生日仍然在生嘅人，有幾多喺下一個生日前過身。香港政府統計處同加拿大統計局各自出一份，按性別、逐歲列出。',
          '三十歲嗰年過身嘅機會極細；到六十歲已經高好多倍。保費隨年紀上升，就係因為呢條曲線（見「每個年齡嘅保費要幾多？」）。',
          '每年細細嘅機率，累積落長年期就唔細。同一份表亦計得出：四十歲在生嘅人，有幾多捱唔到六十五歲——即係屋企通常最依靠收入嘅嗰段年期（見下面數據）。',
          '發病率——人有幾常患病——兩地都冇一份涵蓋所有疾病嘅官方總表。癌症係例外：兩地都有癌症資料統計中心，按年齡、性別點算新症。',
          '數據表講嘅係成個人口，唔係你個人。吸煙、健康、家族病史都會改變你自己嘅機率，保險公司核保時會將呢啲計入價錢。'
        ],
        deeper: [
          '出生時預期壽命係成世人嘅平均數，講唔到仔女依靠你嗰幾年嘅風險。要睇逐歲嗰幾行。',
          '保險公司用自己嘅經驗表定價（即係通過核保嘅人），通常比人口表輕。呢啲表唔會公開畀家庭睇。',
          '危疾保險用保險公司同再保險公司私有嘅多種疾病數據表定價——呢個係危疾價錢難比較嘅原因之一。',
          'Alberta 嘅生命表合併三年；香港嘅係單一年份。比較曲線形狀，唔好比較最尾一個小數位。'
        ]
      },
      figures: [
        { label: 'official', src: 'csdLife',
          en: 'Hong Kong life tables 2025 (Census and Statistics Department, table 115-01021): of every 100,000 people alive at a birthday, deaths before the next — men: 44 at age 30, 94 at 40, 253 at 50, 602 at 60; women: 27 at 30, 46 at 40, 130 at 50, 287 at 60. Of men alive at 40, about 9 in 100 die before 65; of women, about 4 in 100 (computed by OpenInsurance from the table’s survivors column).',
          zh: '香港生命表 2025（政府統計處，表 115-01021）：每 100,000 個喺某個生日在生嘅人，到下個生日前過身嘅人數——男：30 歲 44、40 歲 94、50 歲 253、60 歲 602；女：30 歲 27、40 歲 46、50 歲 130、60 歲 287。40 歲在生嘅男士，每 100 個約有 9 個捱唔到 65 歲；女士每 100 個約 4 個（由 OpenInsurance 按表中存活人數計出）。' },
        { label: 'official', src: 'scLife',
          en: 'Alberta life table 2022–2024 (Statistics Canada, table 13-10-0114-01): of every 100,000 people alive at a birthday, deaths before the next — men: 182 at age 30, 239 at 40, 369 at 50, 775 at 60; women: 90 at 30, 118 at 40, 214 at 50, 474 at 60. Of men alive at 40, about 12 in 100 die before 65; of women, about 7 in 100 (computed by OpenInsurance from the table’s survivors column).',
          zh: 'Alberta 生命表 2022–2024（加拿大統計局，表 13-10-0114-01）：每 100,000 個喺某個生日在生嘅人，到下個生日前過身嘅人數——男：30 歲 182、40 歲 239、50 歲 369、60 歲 775；女：30 歲 90、40 歲 118、50 歲 214、60 歲 474。40 歲在生嘅男士，每 100 個約有 12 個捱唔到 65 歲；女士每 100 個約 7 個（由 OpenInsurance 按表中存活人數計出）。' },
        { label: 'official', src: 'hkcar',
          en: 'Hong Kong Cancer Registry (Hospital Authority), 2024: 19,457 new cancer cases in men and 20,315 in women; median age at diagnosis 70 for men, 64 for women; the risk of a cancer diagnosis before age 75 is 1 in 4 for men and 1 in 4 for women.',
          zh: '香港癌症資料統計中心（醫院管理局），2024 年：男性癌症新症 19,457 宗、女性 20,315 宗；確診年齡中位數男 70 歲、女 64 歲；75 歲前確診癌症嘅風險，男女都係 4 個有 1 個。' },
        { label: 'official', src: 'scCancer',
          en: 'Alberta, 2023 (Statistics Canada, table 13-10-0111-01): new cancer cases a year per 100,000 people — men: 53.8 at ages 30 to 34, 146.8 at 40 to 44, 364.2 at 50 to 54, 1,054.3 at 60 to 64; women: 106.5 at 30 to 34, 295.1 at 40 to 44, 506.1 at 50 to 54, 888.8 at 60 to 64.',
          zh: 'Alberta，2023 年（加拿大統計局，表 13-10-0111-01）：每 100,000 人每年癌症新症——男：30 至 34 歲 53.8、40 至 44 歲 146.8、50 至 54 歲 364.2、60 至 64 歲 1,054.3；女：30 至 34 歲 106.5、40 至 44 歲 295.1、50 至 54 歲 506.1、60 至 64 歲 888.8。' },
        { label: 'unverified',
          en: 'An official morbidity table covering all illnesses by age, for Hong Kong or for Alberta: we found none published; the illness tables insurers price critical illness cover from are private, so none is shown.',
          zh: '香港或 Alberta 按年齡、涵蓋所有疾病嘅官方發病率表：我哋搵唔到有公開；保險公司為危疾定價用嘅疾病數據表屬私有，所以唔顯示任何數字。' }
      ]
    },

    {
      id: 'cost-by-age', jur: ['hk', 'ab'], checked: '2026-12-07',
      sources: [src('btYearly'), src('btLevel'), src('policyme')],
      en: {
        title: 'What does cover cost at each age?',
        q: 'The same cover that costs a meal a month at thirty can cost a small rent at sixty. How fast does the price climb — and why do some plans start dearer but stay flat?',
        gist: 'Price follows the life table: the insurer charges roughly what it expects to pay out, plus its costs. A yearly-renewable plan starts cheapest and climbs every year; a level plan charges more at first and holds the price for its term. Some sellers print the whole price list — read it before anyone quotes you.',
        body: [
          'Yearly renewable term: the price is reset at each birthday from the insurer’s age table. Cheap while young, it climbs steeply after fifty — the life table’s curve, passed on (see “How likely are death and serious illness at each age?”).',
          'Level term (ten or twenty years): the insurer averages the rising cost across the term, so you pay more than the yearly price at the start and less near the end. Cancel early and you have prepaid for years you never used.',
          'Women pay less than men of the same age because, in both places’ life tables, fewer women die at each age.',
          'Long level terms are often not sold past a certain age at all: an insurer will not promise twenty flat years to someone of sixty.',
          'Buying earlier locks a lower price only on a level plan, and only for its term. Buy for the years the family needs the cover (see “How much cover does a family need?”), not because the price looks low.'
        ],
        deeper: [
          'These are standard published rates for healthy non-smokers. Underwriting can add a loading or an exclusion, and smokers pay more (the same schedules print smoker prices).',
          'Hong Kong premiums also carry the Insurance Authority’s levy on top of the schedule.',
          'A price list is a market example, never a recommendation: we show these sellers because they publish their tables openly; others may be cheaper or dearer.',
          'Stress-test a yearly plan: look up its price at the age you will be when the youngest child becomes independent, and ask whether the family could still pay it.'
        ]
      },
      zh: {
        title: '每個年齡嘅保費要幾多？',
        q: '同一份保障，三十歲每月一餐飯錢，六十歲可能等於一筆細租金。價錢升得幾快？點解有啲計劃起步貴啲但價錢唔郁？',
        gist: '價錢跟生命表行：保險公司大約收預計要賠嘅數，再加成本。每年續保計劃起步最平、年年加；平準計劃頭幾年收多啲，但保期內價錢不變。有啲公司將成張價目表公開——任何人報價之前，先自己睇。',
        body: [
          '每年續保定期：每個生日按保險公司嘅年齡表重新定價。後生時平，五十歲後急升——即係生命表條曲線轉嫁畀你（見「每個年齡，死亡同重病嘅機會有幾大？」）。',
          '平準定期（十年或二十年）：保險公司將逐年上升嘅成本攤平喺成個保期，所以頭幾年畀多過每年續保價，尾段就畀少啲。提早取消，即係預繳咗冇用過嘅年份。',
          '同齡女士保費比男士平，因為兩地生命表都顯示，每個年齡過身嘅女士都較少。',
          '長年期平準計劃好多時過咗某個年齡就唔再賣：保險公司唔會向六十歲嘅人承諾二十年唔加價。',
          '早買鎖住較低價錢，只限平準計劃，亦只限保期之內。按屋企需要保障嘅年期去買（見「一個家庭需要幾多保額？」），唔好因為價錢睇落平就買。'
        ],
        deeper: [
          '以上係健康、非吸煙人士嘅公開標準費率。核保可以加費或者加不保事項；吸煙人士要畀更多（同一份價目表有列吸煙價）。',
          '香港保費喺價目表之上仲要加保險業監管局徵費。',
          '價目表係市場實例，唔係推介：我哋展示呢幾間，係因為佢哋公開成張表；其他公司可能平啲或者貴啲。',
          '為每年續保計劃試壓：查吓最細嗰個仔女自立嗰年你幾多歲、嗰陣價錢幾多，問自己屋企仲供唔供得起。'
        ]
      },
      figures: [
        { label: 'market', src: 'btYearly',
          en: 'Hong Kong, Bowtie Term Life (yearly renewable), standard monthly premium for HK$1,000,000 cover, non-smoker, age last birthday (premium schedule dated 4 Sep 2024, read 2026-12-07; an example, not a recommendation): men HK$38 at 30, HK$68 at 40, HK$152 at 50, HK$472 at 60; women HK$29 at 30, HK$48 at 40, HK$113 at 50, HK$258 at 60. The Insurance Authority levy is extra. At 60 the price is about 12 times the price at 30 for men and about 9 times for women (computed by OpenInsurance).',
          zh: '香港，Bowtie 定期人壽（每年續保），保額 HK$1,000,000、非吸煙、按上次生日年齡嘅標準月供保費（價目表日期 2024 年 9 月 4 日，2026-12-07 讀取；只作例子，唔係推介）：男 30 歲 HK$38、40 歲 HK$68、50 歲 HK$152、60 歲 HK$472；女 30 歲 HK$29、40 歲 HK$48、50 歲 HK$113、60 歲 HK$258。保監局徵費另計。60 歲嘅價錢，男士約係 30 歲嘅 12 倍，女士約 9 倍（由 OpenInsurance 計出）。' },
        { label: 'market', src: 'btLevel',
          en: 'Same insurer, 20-year level plan (premium schedule dated 7 Jul 2026), monthly, fixed for the 20 years: men HK$72 at 30, HK$170 at 40, HK$517 at 50, HK$1,718 at 60; women HK$53 at 30, HK$114 at 40, HK$319 at 50, HK$1,189 at 60.',
          zh: '同一間保險公司，20 年平準計劃（價目表日期 2026 年 7 月 7 日），每月、20 年內不變：男 30 歲 HK$72、40 歲 HK$170、50 歲 HK$517、60 歲 HK$1,718；女 30 歲 HK$53、40 歲 HK$114、50 歲 HK$319、60 歲 HK$1,189。' },
        { label: 'market', src: 'policyme',
          en: 'Canada-wide (no Alberta-only table was readable), PolicyMe’s own average monthly rates for 20-year term, C$500,000 cover, non-smoker (page updated 3 Dec 2026; an example, not a recommendation): men C$28.14 at ages 30 to 34, C$50.60 at 40 to 44, C$157.25 at 50 to 54; women C$19.82 at 30 to 34, C$36.97 at 40 to 44, C$105.73 at 50 to 54; this 20-year term is not offered from age 55.',
          zh: '全加拿大（讀唔到只計 Alberta 嘅表），PolicyMe 自己公開嘅 20 年定期平均月費，保額 C$500,000、非吸煙（頁面 2026 年 12 月 3 日更新；只作例子，唔係推介）：男 30 至 34 歲 C$28.14、40 至 44 歲 C$50.60、50 至 54 歲 C$157.25；女 30 至 34 歲 C$19.82、40 至 44 歲 C$36.97、50 至 54 歲 C$105.73；55 歲起唔提供呢個 20 年定期。' },
        { label: 'unverified',
          en: 'Whole life and savings-plan premiums by age, for Hong Kong or Alberta: no seller we checked publishes a readable price table without a quote request, so none is shown.',
          zh: '香港或 Alberta 終身人壽及儲蓄計劃按年齡嘅保費：我哋查過嘅公司，冇一間唔使申請報價就公開可讀嘅價目表，所以唔顯示任何數字。' }
      ]
    },

    {
      id: 'how-fast-medical-costs-rise', jur: ['hk', 'ab'], checked: '2026-12-07',
      sources: [src('csdCpi'), src('dha'), src('scCpi'), src('cihi'), src('alea')],
      en: {
        title: 'How fast do medical costs rise?',
        q: 'An agent says “medical inflation” runs at double digits, so your premium must too. Is that the price of a doctor’s visit, the hospital bill, or something else — and what do the official numbers say?',
        gist: 'Three different numbers all get called “medical inflation”. The price of care rises slowly in both places. Total health spending rises faster, because people use more care. What insurers pay out per insured person rises fastest — and that is the number that moves your premium, yet no government in either place publishes it.',
        body: [
          'The price of care: the government’s consumer price index has a health part — the price of the same basket of visits, medicines and services, year after year. In both places it has moved close to prices in general: a little faster in Hong Kong, slower in Alberta (see figures).',
          'Health spending: the health accounts add up everything a place spends on care, public and private. It grows faster than prices, because people are older, use more care, and new treatments cost more.',
          'Insurers’ claim cost: what an insurer pays out per insured person each year — price times use, including new drugs and the private hospitals insured patients choose. Consultancies survey insurers for this “medical trend”; it is the rate behind premium rises (see “Why premiums rise every year”).',
          'In Alberta the province pays for most hospital and doctor care, so private plans mostly pay for what public cover leaves out — drugs, dental, vision, travel. In Hong Kong insured patients usually choose private hospitals, where the bill grows with both price and how much care is given.',
          'So when someone quotes one rate, ask which one: the price of care, total spending, or an insurer’s claim cost. Each can be true; they answer different questions.'
        ],
        deeper: [
          'The Hong Kong survey rate is labelled reported: the survey firm’s own page refused automated reading, and no Hong Kong government body publishes an insurer claim-cost rate, so there is no official number to put in its place.',
          'Spending through privately bought insurance growing faster than prices does not mean each policy grew that much: more people hold cover (the Voluntary Health Insurance Scheme began in 2019), so the total grows with the number insured too.',
          'The latest Canadian spending figures are forecasts, and Hong Kong’s latest health accounts are provisional; both are revised as real data arrives, and the pack is re-checked when they move.',
          'A few points a year compound over a policy’s life — see the compounding arithmetic in “Why premiums rise every year”.'
        ]
      },
      zh: {
        title: '醫療費升得幾快？',
        q: 'Agent 話「醫療通脹」年年雙位數，所以你保費一定要跟住升。佢講緊嘅係睇醫生嘅價錢、醫院賬單，定係其他嘢？官方數字又點講？',
        gist: '三個唔同嘅數字，都會俾人叫做「醫療通脹」。醫療服務嘅價錢，兩地都升得慢。整體醫療開支升得快啲，因為大家用多咗醫療。保險公司每位受保人嘅賠款升得最快——呢個先係推高你保費嘅數字，但兩地政府都冇公開。',
        body: [
          '醫療價錢：政府嘅消費物價指數有醫療部分——同一籃子求診、藥物同服務，逐年嘅價錢。兩地都同整體物價差唔多：香港快少少，Alberta 慢啲（見下面數據）。',
          '醫療開支：醫療衞生總開支帳目將一個地方喺醫療上嘅所有開支加埋，公營私營都計。佢升得快過價錢，因為人口老咗、用多咗醫療、新療法更貴。',
          '保險公司嘅賠款成本：保險公司每年為每位受保人賠出幾多——價錢乘用量，包括新藥，同受保病人揀嘅私家醫院。顧問公司向保險公司調查呢個「醫療趨勢」；保費加價就係跟佢（見「保費點解年年加？」）。',
          '喺 Alberta，大部分醫院同醫生開支由省政府畀，所以私人計劃主要畀公營保障唔包嘅嘢——藥物、牙科、視力、旅遊。喺香港，受保病人通常揀私家醫院，賬單會隨價錢同治療用量一齊升。',
          '所以有人講一個數，要問清楚係邊個：醫療價錢、整體開支，定係保險公司賠款成本。每個都可以係真；佢哋答緊唔同嘅問題。'
        ],
        deeper: [
          '香港嗰個調查數字標「轉述」：調查公司原頁拒絕自動讀取，而香港冇政府機構公開保險公司賠款成本升幅，所以冇官方數字可以取代。',
          '經私人購買保險嘅開支升得快過價錢，唔代表每份保單都升咁多：多咗人買保險（自願醫保 2019 年開始），總數亦隨受保人數上升。',
          '加拿大最新開支數字係預測，香港最新醫療衞生總開支帳目係臨時數字；有實際數據就會修訂，數字一郁內容包就重新核實。',
          '每年幾個百分點，喺保單成世複利起嚟唔細——見「保費點解年年加？」嘅複利算術。'
        ]
      },
      figures: [
        { label: 'official', src: 'csdCpi',
          en: 'Hong Kong Composite Consumer Price Index, health (Census and Statistics Department, table 510-60003, Oct 2019 – Sep 2020 = 100): 84.0 in 2015, 104.1 in 2024, 105.7 in 2025 — up 2.7% in 2024 and 1.6% in 2025 (the table’s own year-on-year change). From 2015 to 2025 health prices rose about 26% while all consumer prices rose about 20% (index 91.0 to 108.9; computed by OpenInsurance).',
          zh: '香港綜合消費物價指數，醫療（政府統計處，表 510-60003，2019 年 10 月至 2020 年 9 月 = 100）：2015 年 84.0、2024 年 104.1、2025 年 105.7——2024 年升 2.7%、2025 年升 1.6%（表中按年變動）。2015 至 2025 年，醫療價錢升約 26%，整體消費物價升約 20%（指數 91.0 至 108.9；由 OpenInsurance 計出）。' },
        { label: 'official', src: 'dha',
          en: 'Hong Kong’s Domestic Health Accounts (Health Bureau, 2024/25 provisional): current health expenditure HK$262,513 million in 2024/25, up 5.0% on 2023/24’s HK$250,022 million (computed by OpenInsurance) — HK$34,890 per person. Spending through privately purchased insurance: HK$26,399 million in 2024/25 against HK$10,491 million in 2014/15, about 2.5 times in ten years (computed by OpenInsurance) — a total that grows with the number of people insured as well as with costs.',
          zh: '香港醫療衞生總開支帳目（醫務衞生局，2024/25 臨時數字）：2024/25 年度經常醫療開支 HK$262,513 million（百萬），比 2023/24 年度 HK$250,022 million 升 5.0%（由 OpenInsurance 計出）——每人 HK$34,890。經私人購買保險嘅開支：2024/25 年度 HK$26,399 million，2014/15 年度 HK$10,491 million，十年約 2.5 倍（由 OpenInsurance 計出）——呢個總數隨受保人數同成本一齊升。' },
        { label: 'official', src: 'scCpi',
          en: 'Alberta Consumer Price Index, health care (Statistics Canada, table 18-10-0005-01, 2002 = 100): 139.8 in 2015, 154.8 in 2023, 159.5 in 2024, 162.9 in 2025 — up 3.0% in 2024 and 2.1% in 2025. From 2015 to 2025 health care prices rose about 17% while all consumer prices in Alberta rose about 29% (index 133.7 to 172.2). Changes computed by OpenInsurance.',
          zh: 'Alberta 消費物價指數，醫療護理（加拿大統計局，表 18-10-0005-01，2002 = 100）：2015 年 139.8、2023 年 154.8、2024 年 159.5、2025 年 162.9——2024 年升 3.0%、2025 年升 2.1%。2015 至 2025 年，醫療護理價錢升約 17%，Alberta 整體消費物價升約 29%（指數 133.7 至 172.2）。變動由 OpenInsurance 計出。' },
        { label: 'official', src: 'cihi',
          en: 'Canadian Institute for Health Information, Health Expenditure Data in Brief (Nov 2026): Alberta’s total health spending per person C$10,426 in 2026, up 4.4% from C$9,986 in 2025 (both forecasts). Across Canada, spending by private insurance per person was C$1,153.6 in 2024, up 9.0% from C$1,058.0 in 2023 — the nearest official series to an insurer’s claim cost; it is Canada-wide, not Alberta-only.',
          zh: '加拿大健康資訊研究所（CIHI），Health Expenditure Data in Brief（2026 年 11 月）：Alberta 每人醫療總開支 2026 年 C$10,426，比 2025 年 C$9,986 升 4.4%（兩個都係預測）。全加拿大經私人保險嘅每人開支，2024 年 C$1,153.6，比 2023 年 C$1,058.0 升 9.0%——最接近保險公司賠款成本嘅官方數列；係全國數字，唔係只計 Alberta。' },
        { label: 'reported', src: 'alea',
          en: 'Hong Kong insurers’ medical trend (WTW Global Medical Trends Survey, as reported by Alea; re-read 2026-12-07): 10.3% in 2024, 9.8% forecast for 2025. It measures claim cost per insured person, not prices. WTW’s own page refuses automated reading and no Hong Kong government body publishes this rate, so it stays reported.',
          zh: '香港保險公司醫療趨勢（WTW 全球醫療趨勢調查，經 Alea 轉述；2026-12-07 重讀）：2024 年 10.3%，2025 年預測 9.8%。佢量度嘅係每位受保人賠款成本，唔係價錢。WTW 原頁拒絕自動讀取，香港亦冇政府機構公開呢個升幅，所以維持「轉述」。' },
        { label: 'unverified',
          en: 'An official insurer claim-cost (“medical trend”) rate for Hong Kong or for Alberta: no government body in either place publishes one that we could find, so none is shown from an official source.',
          zh: '香港或 Alberta 官方嘅保險公司賠款成本（「醫療趨勢」）升幅：兩地都搵唔到有政府機構公開，所以冇官方來源嘅數字可以顯示。' }
      ]
    },

    {
      id: 'how-sellers-are-paid', jur: ['hk', 'ab'], checked: '2026-12-08',
      sources: [src('dlaIa'), src('abIaar'), src('abForm'), src('ccirFtc'), src('scQfs'), src('hsic')],
      en: {
        title: 'How are the people selling insurance paid?',
        q: 'The person explaining a policy to you is usually paid by the insurer when you sign. How much, when, and what do the rules make them tell you?',
        gist: 'Most agents are paid by the insurer, mostly as commission on the premium, much of it in the first year. Regulators in both places treat that as a conflict of interest to be managed — Hong Kong now limits how much can be paid up front on one kind of policy — but neither place publishes the rates, and the amount is rarely told to the buyer.',
        body: [
          'Who pays: you pay the premium; the insurer pays the agent out of it. Dawn takes no commission, so it has no stake in which policy you choose — an agent does.',
          'When they are paid: commission is weighted to the year you sign. Hong Kong’s regulator now caps the share of total commission that can be paid in the first year of a regular-premium participating policy (the savings-type life policies that pay bonuses), and spreads the rest over later years — because pay at the point of sale rewarded the sale more than the service after it (see figures).',
          'What it costs in total: commission is not a side cost. Across a whole market it is a real slice of every premium dollar — Statistics Canada counts what Canada’s life and health insurers pay in commission each quarter, and it is set against their insurance revenue below. Hong Kong publishes no such count that can be read openly, so one Hong Kong insurer’s audited accounts stand in, as an example. Whoever pays a premium pays a share of it.',
          'What it means for you: a policy kept for many years and a policy dropped after one can pay the seller much the same. Replacing an old policy with a new one starts a new commission — Alberta’s own replacement form names the agent’s commission as one of the new costs.',
          'What the rules make them tell you: Canada’s regulators expect conflicts from pay and sales targets to be avoided or managed, with the customer’s interest put first, and say disclosure alone must not push the burden onto the buyer. Alberta’s agent regulation names one explicit duty to say you are being paid — for sellers under a restricted certificate, who sell insurance alongside another deal such as a loan or a car rental.',
          'So ask, every time: how are you paid on this policy, and how much of it comes in the first year? An honest seller can answer.'
        ],
        deeper: [
          'Commission is not the scandal; it is how most insurance is sold. The point is to know where the incentive sits, as with any salesperson.',
          'The bigger the premium, the bigger the commission: that is why the dearer whole-life plan and the large savings plan pay the seller more than term cover (see “Term life vs whole life”).',
          'The Hong Kong cap is reported, not official, here: the Insurance Authority’s own site refuses automated reading, so the rule is cited through a law firm’s summary until the regulator’s page can be read.',
          'What was searched and not found is listed under the not-verified figure below, so the gap is visible rather than filled with a guess.'
        ]
      },
      zh: {
        title: '賣保險嘅人點收錢？',
        q: '同你解釋保單嗰個人，通常喺你簽名嗰陣由保險公司出錢。收幾多、幾時收、規則要佢哋同你講啲乜？',
        gist: '大部分 agent 由保險公司出錢，主要係按保費計嘅佣金，好大部分喺第一年收。兩地監管機構都當佢係要管理嘅利益衝突——香港而家限制咗一類保單可以預先畀幾多——但兩地都冇公開佣金率，買家亦好少知道實數。',
        body: [
          '邊個畀錢：你交保費，保險公司從保費入面畀 agent。Dawn 唔收佣金，所以你揀邊張單同佢冇關係——agent 就有。',
          '幾時收：佣金集中喺簽單嗰年。香港監管機構而家限制定期供款分紅保單（會派紅利嘅儲蓄型人壽單）第一年可以畀嘅佣金佔總佣金幾多，其餘要攤到之後幾年——因為喺銷售嗰刻畀錢，獎勵咗銷售多過售後服務（見下面數據）。',
          '總共要幾多錢：佣金唔係小數。成個市場計，佢係每蚊保費入面實實在在嘅一份——加拿大統計局每季都數加拿大人壽及健康保險公司畀出幾多佣金，下面同佢哋嘅保險收入對照。香港冇一個公開讀得到嘅同類統計，所以用一間香港保險公司經審計嘅帳目做例子。交保費嘅人，就係出緊呢份錢。',
          '對你有咩影響：一張供咗好多年嘅單，同一張一年就斷供嘅單，賣家可能收差唔多。用新單換舊單，會重新產生一筆佣金——Alberta 政府自己嘅換單表格，就將 agent 佣金列為新成本之一。',
          '規則要佢哋講啲乜：加拿大監管機構要求由薪酬同銷售目標引起嘅利益衝突要避免或者管理好，客人利益行先，而且講明單靠披露唔可以將責任推畀買家。Alberta 嘅 agent 規例只係對一類人明文要求講出自己有收錢——持限制牌照、喺貸款或者租車等交易旁邊順帶賣保險嘅人。',
          '所以每次都問：呢張單你點收錢？第一年收幾多？老實嘅賣家答得出。'
        ],
        deeper: [
          '佣金本身唔係醜聞；大部分保險都係咁賣。重點係知道誘因企喺邊，同對任何推銷員一樣。',
          '保費越大，佣金越大：所以貴嘅終身單同大額儲蓄單，畀賣家嘅錢多過定期保障（見「定期人壽 vs 終身人壽」）。',
          '香港嗰個上限喺呢度標「轉述」，唔係「官方」：保險業監管局網站拒絕自動讀取，所以暫時經律師行摘要引用，直至讀到監管局原頁。',
          '查過但搵唔到嘅，列喺下面嗰條未核實數據，等個缺口睇得見，而唔係用估嘅數填。'
        ]
      },
      figures: [
        { label: 'reported', src: 'dlaIa',
          en: 'Hong Kong Insurance Authority, Practice Note on remuneration for participating policies (issued 30 Jul 2025, in force from 1 January 2026), as reported by DLA Piper: for participating long-term policies with regular premiums, no more than 70% of the total commission may be paid in the first policy year; the rest must be spread evenly over at least 5 years, or the premium payment term if shorter. The reason given: commission practices that “disproportionately reward intermediaries at the point of sale”. The IA’s own page refuses automated reading (HTTP 403), so this stays reported.',
          zh: '香港保險業監管局，分紅保單薪酬《執業備註》（2025 年 7 月 30 日發出，1 January 2026 起生效），經 DLA Piper 轉述：定期供款嘅分紅長期保單，第一個保單年度最多只可以畀總佣金嘅 70%；其餘要平均攤喺最少 5 年，或者供款期（如較短）。所講原因：佣金做法「disproportionately reward intermediaries at the point of sale」（喺銷售嗰刻不成比例咁獎勵中介）。監管局原頁拒絕自動讀取（HTTP 403），所以維持「轉述」。' },
        { label: 'official', src: 'abForm',
          en: 'Government of Alberta, Life Insurance Disclosure Form (given to anyone replacing a life policy, before applying for the new one): “All new policies have some new costs, such as those for underwriting, administration and agent\'s commission.”',
          zh: 'Alberta 政府，人壽保險披露表格（換單嘅人申請新單之前要收到）：「All new policies have some new costs, such as those for underwriting, administration and agent\'s commission.」——每張新單都有新成本，包括核保、行政同 agent 佣金。' },
        { label: 'official', src: 'abIaar',
          en: 'Alberta Insurance Agents and Adjusters Regulation (AR 122/2001, consolidated to AR 209/2026): s. 1(d) defines a “conflict of interest position” as one where an agent “has an incentive to act other than in the best interest of the client”; s. 15(4) requires a restricted-certificate holder who receives any compensation from an insurer for selling insurance to disclose that fact to the buyer. The regulation sets no commission rate and does not require the amount to be told.',
          zh: 'Alberta 保險代理及理算規例（AR 122/2001，綜合至 AR 209/2026）：s. 1(d) 將「利益衝突位置」定義為 agent「有誘因唔以客人最佳利益行事」；s. 15(4) 要求持限制牌照、從保險公司收取任何報酬嘅人，向買家披露呢件事。規例冇訂佣金率，亦冇要求講出金額。' },
        { label: 'official', src: 'ccirFtc',
          en: 'CCIR and CISRO (Canada’s insurance regulators and licensing bodies, Alberta’s included), Guidance: Conduct of Insurance Business and Fair Treatment of Customers (Sep 2018): conflicts of interest may arise “from compensation structures, performance targets or performance management criteria”; insurers and intermediaries are to place a customer’s interests ahead of their own, and disclosure must not “put an unreasonable onus on the Customer”.',
          zh: 'CCIR 同 CISRO（加拿大保險監管機構同發牌機構，包括 Alberta），《保險業務操守及公平對待客戶指引》（2018 年 9 月）：利益衝突可以源自「from compensation structures, performance targets or performance management criteria」（薪酬結構、業績目標或者考核準則）；保險公司同中介要將客人利益放喺自己之前，披露唔可以「put an unreasonable onus on the Customer」（將不合理嘅責任推畀客人）。' },
        { label: 'official', src: 'scQfs',
          en: 'Statistics Canada, table 33-10-0227-01 (Quarterly Survey of Financial Statements; life, health and medical insurance carriers, Canada-wide, not seasonally adjusted, read 2026-12-08): in 2025 these insurers paid C$5,416 million in “insurance commissions paid” (by quarter: 1,295 / 1,281 / 1,329 / 1,511), against C$57,734 million of “insurance revenue (net premiums)” (by quarter: 14,182 / 14,182 / 14,536 / 14,834) — about C$9.4 of commission for every C$100 of insurance revenue (computed by OpenInsurance). Alberta is not split out; the survey is revised as late filings arrive.',
          zh: '加拿大統計局，表 33-10-0227-01（財務報表季度調查；人壽、健康及醫療保險公司，全加拿大，未經季節性調整，2026-12-08 讀取）：2025 年呢類保險公司付出「insurance commissions paid」（保險佣金）C$5,416 million（逐季：1,295 / 1,281 / 1,329 / 1,511），對照「insurance revenue (net premiums)」（保險收入，淨保費）C$57,734 million（逐季：14,182 / 14,182 / 14,536 / 14,834）——每 C$100 保險收入，大約 C$9.4 係佣金（由 OpenInsurance 計算）。冇分拆 Alberta；遲交嘅報表到咗，調查數字會修訂。' },
        { label: 'market', src: 'hsic',
          en: 'Hang Seng Insurance Company Limited, audited financial statements for 2025 (auditor PwC; note 14(a), life direct participating contracts — the savings-type policies that pay bonuses): “insurance acquisition cash flows” of HK$2,182,215 thousand paid in 2025 (2024: HK$1,572,409 thousand), against “premiums received” of HK$37,649,687 thousand (2024: HK$31,020,959 thousand) — about HK$5.8 for every HK$100 of premiums received in 2025 (2024: HK$5.1; computed by OpenInsurance). Acquisition cash flows are commission plus the other costs of selling and setting up a policy, so commission is part of this, not all of it. One insurer that sells mainly through its parent bank, not the market; an example, never a recommendation.',
          zh: '恒生保險有限公司，2025 年經審計財務報表（核數師 PwC；附註 14(a)，直接分紅人壽合約——會派紅利嘅儲蓄型保單）：2025 年付出「insurance acquisition cash flows」（保險獲取現金流）HK$2,182,215 thousand（2024 年：HK$1,572,409 thousand），對照「premiums received」（已收保費）HK$37,649,687 thousand（2024 年：HK$31,020,959 thousand）——2025 年每收 HK$100 保費，大約 HK$5.8 用喺獲取成本（2024 年：HK$5.1；由 OpenInsurance 計算）。獲取現金流係佣金加上其他銷售同開單成本，所以佣金係其中一部分，唔係全部。呢間係主要經母公司銀行銷售嘅一間保險公司，唔代表成個市場；係例子，唔係推介。' },
        { label: 'unverified',
          en: 'Total commission paid by all Hong Kong life insurers in a year. Searched 2026-12-08: the Insurance Authority’s annual statistics are on ia.org.hk, which refuses automated reading (HTTP 403); the IA’s quarterly long-term statistics mirrored on data.gov.hk count premiums and policies, not commission. Until the IA’s own figure can be read, no market-wide total is shown.',
          zh: '香港全部人壽保險公司一年總共畀出幾多佣金。2026-12-08 查過：保險業監管局嘅年度統計喺 ia.org.hk，拒絕自動讀取（HTTP 403）；data.gov.hk 轉載嘅監管局長期業務季度統計，數嘅係保費同保單，唔係佣金。讀到監管局自己嘅數字之前，唔顯示全市場總數。' },
        { label: 'unverified',
          en: 'Exact commission rates by company and product — including how much of a whole-life premium an agent is paid in the first year — in either place. Searched 2026-12-07 and 2026-12-08: the Insurance Authority (ia.org.hk refuses automated reading, HTTP 403), Alberta’s Insurance Agents and Adjusters Regulation and Fair Practices Regulation, the CCIR / CISRO guidance and Alberta’s life insurance disclosure form; none publishes a rate.',
          zh: '兩地逐間公司、逐個產品嘅確實佣金率——包括終身單第一年畀 agent 保費嘅幾多。2026-12-07 同 2026-12-08 查過：保險業監管局（ia.org.hk 拒絕自動讀取，HTTP 403）、Alberta 保險代理及理算規例同公平做法規例、CCIR／CISRO 指引、Alberta 人壽保險披露表格；全部都冇公開佣金率。' }
      ]
    },
    {
      id: 'how-often-policies-lapse', jur: ['hk', 'ab'], checked: '2026-12-08',
      sources: [src('iaLt'), src('soaShock')],
      en: {
        title: 'How often do policies lapse?',
        q: 'A seller talks about the day the policy pays out. How many policies never get there — dropped because the premium stopped, or cashed in early — and when does it happen?',
        gist: 'Far more life policies end by lapse or surrender than by death or maturity. Hong Kong’s regulator counts them every year, by how long the policy had run; in Canada an actuaries’ study shows about half of term policies dropped in the year the premium jumps. A policy you cannot keep paying is the most common way insurance ends.',
        body: [
          'The words: a policy lapses when the premiums stop and the cover ends; it is surrendered when you cash it in and end it. Either way the protection is gone, and in a savings-type policy’s early years the money you get back is usually far less than you paid in (see “Term life vs whole life”).',
          'Hong Kong counts it: the Insurance Authority publishes, every quarter, how many policies lapsed or were surrendered, split by whether the policy was in its first 13 months, its 14th to 25th month, or older. In 2024 more policies ended this way than ended by death, critical illness, maturity and expiry together (see figures).',
          'The early ones cost most: a policy dropped in its first two years has usually returned little or nothing, and the seller has usually been paid most of the commission already (see “How are the people selling insurance paid?”). The regulator counts these separately because they are the sign of a policy sold to someone who could not keep it.',
          'Savings-type policies are a large share: the participating policies — the ones that pay bonuses and are sold as savings — account for a large part of every year’s lapses and surrenders in Hong Kong.',
          'Canada does not count it: no government in Canada or Alberta publishes how many policies lapse. The one published Canadian study, by the actuaries’ professional bodies, follows term policies of a group of insurers: the year the level premium ends and the price jumps, about half the policies are dropped.',
          'So test the worst year, not this year: before signing, ask whether the family could still pay if income fell, or when the premium steps up. If not, the policy is more likely to end in a lapse than in a claim.'
        ],
        deeper: [
          'These are counts of policies, not people: one family may hold several, and one person may drop one policy to buy another.',
          'The ratios shown are rough scale, computed by OpenInsurance, not an actuarial lapse rate: the policies dropped in a year were sold over many earlier years, so they are set against the policies in force and the policies sold only to give a sense of size.',
          'Why the Hong Kong figures are labelled official: they are the Insurance Authority’s own statistics file, read unchanged from the Hong Kong government’s open-data archive, because the IA’s own site refuses automated reading. The 2025 releases are not yet in that archive, so 2024 is the latest year shown.',
          'Dropping term cover when the price jumps is not always a mistake — the family may no longer need it. The trap is losing cover the family still needs, or ending a savings policy in the years when it returns the least.'
        ]
      },
      zh: {
        title: '保單有幾常斷供？',
        q: '賣家講保單賠錢嗰日。有幾多張單去唔到嗰日——停供斷咗，或者提早退保——仲要喺幾時發生？',
        gist: '人壽保單以斷供或者退保收場，遠多過以身故或者期滿收場。香港監管機構每年都數，按保單生效咗幾耐分開；加拿大一份精算師研究就見到，定期保費跳升嗰年，大約一半保單被放棄。供唔落去，係保險最常見嘅結局。',
        body: [
          '用字：停咗供、保障終止，叫斷供（lapse）；自己攞返現金價值、終止保單，叫退保（surrender）。兩樣都係保障冇咗；儲蓄型保單頭幾年，攞返嘅錢通常遠少過已畀嘅（見「定期人壽 vs 終身人壽」）。',
          '香港有數：保險業監管局每季公布有幾多張保單斷供或者退保，按保單處於頭 13 個月、第 14 至 25 個月，定係更耐分開。2024 年，以呢種方式終止嘅保單，多過身故、危疾、期滿同到期加埋（見下面數據）。',
          '早期斷供蝕得最多：頭兩年就斷嘅單，通常攞返好少甚至冇，而賣家通常已經收咗大部分佣金（見「賣保險嘅人點收錢？」）。監管機構將呢啲分開數，因為佢哋係賣咗張單畀供唔起嘅人嘅跡象。',
          '儲蓄型保單佔好大份：分紅保單——會派紅利、當儲蓄嚟賣嗰類——喺香港每年嘅斷供同退保入面佔好大一部分。',
          '加拿大冇數：加拿大同 Alberta 都冇政府公布有幾多保單斷供。唯一一份公開嘅加拿大研究，由精算師專業團體出，追蹤一班保險公司嘅定期保單：平穩保費期完結、價錢跳升嗰年，大約一半保單被放棄。',
          '所以要試最差嗰年，唔係今年：簽之前問，如果收入跌咗，或者保費一級級加上去，屋企仲供唔供得起？供唔起，張單以斷供收場嘅機會，大過以索償收場。'
        ],
        deeper: [
          '呢啲數係保單張數，唔係人數：一個家庭可以有幾張，一個人亦可能斷一張再買另一張。',
          '下面嘅比例只係粗略規模，由 OpenInsurance 計算，唔係精算斷供率：一年內斷嘅保單係之前好多年賣出嘅，所以同有效保單、新賣保單對照，只係俾你知大細。',
          '點解香港數字標「官方」：佢哋係保險業監管局自己嘅統計檔案，原封不動咁喺香港政府資料一線通嘅歷史檔案讀出，因為監管局網站拒絕自動讀取。2025 年嘅公布未入檔案，所以最新只顯示 2024 年。',
          '定期保費跳升嗰陣放棄保障，唔一定係錯——屋企可能已經唔再需要。陷阱係失去仲需要嘅保障，或者喺儲蓄單攞返最少嗰幾年斷咗佢。'
        ]
      },
      figures: [
        { label: 'official', src: 'iaLt',
          en: 'Hong Kong Insurance Authority, provisional long-term statistics, 2024 (January to December), table “LT QR (Lapse) Direct business - Termination & Alternation”, individual policies: 57,745 lapsed or surrendered within their first 13 months, 73,154 in months 14 to 25, and 476,991 after month 25 — 607,890 in all (computed by OpenInsurance). In the same year 177,093 policies ended by maturity or expiry and 29,836 by death or dread disease (critical illness): about 2.9 policies lapsed or surrendered for every one that ended either way (computed by OpenInsurance). Read 2026-12-08 from the government’s open-data archive (dataset ia-ialtb-lstatsq2024q4).',
          zh: '香港保險業監管局，長期業務臨時統計，2024 年（一月至十二月），表「LT QR (Lapse) Direct business - Termination & Alternation」（直接業務——終止及更改），個人保單：頭 13 個月內斷供或退保 57,745 張，第 14 至 25 個月 73,154 張，第 25 個月之後 476,991 張——合共 607,890 張（由 OpenInsurance 計算）。同年有 177,093 張因期滿或到期終止，29,836 張因身故或嚴重疾病（危疾）終止：每一張咁樣終止，大約有 2.9 張斷供或退保（由 OpenInsurance 計算）。2026-12-08 喺政府資料一線通歷史檔案讀取（數據集 ia-ialtb-lstatsq2024q4）。' },
        { label: 'official', src: 'iaLt',
          en: 'The same table, participating business only (the savings-type policies that pay bonuses): 16,922 lapsed or surrendered within 13 months, 24,386 in months 14 to 25, 229,451 after month 25 — 270,759 in all, about 45 of every 100 lapses and surrenders in 2024 (computed by OpenInsurance).',
          zh: '同一個表，只計分紅業務（會派紅利嘅儲蓄型保單）：13 個月內斷供或退保 16,922 張，第 14 至 25 個月 24,386 張，第 25 個月之後 229,451 張——合共 270,759 張，大約係 2024 年每 100 張斷供同退保入面嘅 45 張（由 OpenInsurance 計算）。' },
        { label: 'official', src: 'iaLt',
          en: 'For scale, from the IA’s in-force and new-business tables for 2024: 15,678,670 individual policies in force at the end of 2024 (other than retirement-scheme business) and 996,069 new regular-premium policies sold in 2024. The 607,890 lapses and surrenders are about 3.9 for every 100 policies in force; the 130,899 dropped within their first 25 months are about 13.1 for every 100 regular-premium policies sold that year (computed by OpenInsurance; a rough scale, not a lapse rate — the dropped policies were sold in earlier years).',
          zh: '講規模，用監管局 2024 年有效業務同新業務表：2024 年底有效個人保單 15,678,670 張（退休計劃業務除外），2024 年賣出定期供款新保單 996,069 張。607,890 張斷供同退保，大約係每 100 張有效保單 3.9 張；頭 25 個月內斷嘅 130,899 張，大約係當年每 100 張定期供款新單 13.1 張（由 OpenInsurance 計算；粗略規模，唔係斷供率——斷嘅保單係之前年份賣出）。' },
        { label: 'market', src: 'soaShock',
          en: 'Canadian Institute of Actuaries and Society of Actuaries, lapse study of 10-year level term policies at 12 Canadian insurers (policy anniversaries 2012–2017, by policy count; Canada-wide, Alberta not split out): in policy year 9, 31,051 of 461,755 policy-years lapsed (6.7%); in policy year 10, when the level premium ends and the next premium averages 4.5 times the old one, 237,237 of 443,994 lapsed (53.4%); in year 11, 97,940 of 225,199 (43.5%). Pooled experience of the insurers that took part, not a government count and not the whole market; read 2026-12-08.',
          zh: '加拿大精算師學會同北美精算師協會，12 間加拿大保險公司 10 年平穩保費定期保單嘅斷供研究（保單週年日 2012–2017，按保單張數；全加拿大，冇分拆 Alberta）：第 9 個保單年度，461,755 個保單年入面 31,051 個斷供（6.7%）；第 10 年，平穩保費完結、下一期保費平均係舊保費 4.5 倍，443,994 入面 237,237 個斷供（53.4%）；第 11 年，225,199 入面 97,940 個（43.5%）。係參與研究嘅保險公司匯集嘅經驗，唔係政府點算，亦唔代表成個市場；2026-12-08 讀取。' },
        { label: 'market', src: 'soaShock',
          en: 'The same study, 20-year level term: in policy year 19, 1,429 of 40,383 policy-years lapsed (3.5%); in policy year 20, when the next premium averages 5.6 times the old one, 15,545 of 30,201 lapsed (51.5%).',
          zh: '同一份研究，20 年平穩保費定期：第 19 個保單年度，40,383 個保單年入面 1,429 個斷供（3.5%）；第 20 年，下一期保費平均係舊保費 5.6 倍，30,201 入面 15,545 個斷供（51.5%）。' },
        { label: 'unverified',
          en: 'How many life policies lapse or are surrendered each year in Alberta or in Canada as a whole. Searched 2026-12-08: Statistics Canada’s tables and the federal insurance regulator OSFI (which treats lapse as a capital risk) publish no count; the actuaries’ study above covers only the insurers that took part, and only term policies.',
          zh: 'Alberta 或者全加拿大每年有幾多人壽保單斷供或者退保。2026-12-08 查過：加拿大統計局嘅數據表同聯邦保險監管機構 OSFI（將斷供當資本風險處理）都冇公布點算；上面嘅精算研究只包參與嘅保險公司，亦只係定期保單。' }
      ]
    },
    {
      id: 'what-a-lapse-costs', jur: ['hk', 'ab'], checked: '2026-12-09',
      sources: [src('iaLt'), src('chubbGtps'), src('hklWp'), src('empireSol100'), src('abActLapse')],
      en: {
        title: 'What does a lapse cost?',
        q: 'If the premiums stop, or you cash the policy in early, how much of what you paid in comes back — and what decides it?',
        gist: 'Early on, very little comes back. Hong Kong’s regulator counts the money insurers paid out on lapse and surrender, and it is small per policy in the first two years; insurers’ own brochures show why — charges that can be larger than everything paid in during the first year, and guaranteed values that start below what you paid. A Canadian insurer’s sample policy shows the same: years of premiums with no guaranteed cash value at all. In Alberta the law gives a short grace period and a way back, but not your money back.',
        body: [
          'The words: the cash value is what a savings-type policy is worth if you end it; the surrender value is what you actually receive after charges and any loans; a surrender charge is the fee taken off if you end the policy in its early years. A pure protection policy, like term or medical cover, usually has no cash value at all: when it lapses, nothing comes back.',
          'Hong Kong counts the money, not the loss: the Insurance Authority publishes, beside the number of policies lapsed or surrendered, how much insurers paid out on them in the year, by how long the policy had run (see figures). It does not publish what those policyholders had paid in, so the loss cannot be read from the regulator’s table alone.',
          'The early years are where the money goes: a policy dropped in its first two years pays back, on average, a small sum per policy — many pay nothing. Older policies pay back much more, because their cash value has had years to grow. Across all of them, more money left Hong Kong’s life insurers through lapse and surrender in 2024 than through maturity, death and critical illness together.',
          'The brochures show the gap: insurers’ own product brochures print the charges and the guaranteed values. One shows a surrender charge in the first policy year larger than the whole first year’s premium; another promises a guaranteed cash value that starts below the single premium paid. The bonuses or dividends that make the long-term figures look good are not guaranteed, and usually start only after the first few years.',
          'Alberta’s law sets a short way back, not a refund: the Insurance Act gives a grace period after a missed premium, a further short window to pay and restore the policy, and a right to reinstate within a longer period if you pay everything owed with interest and prove you are still insurable. Once the cash value has been paid out, that right is gone. A Canadian insurer’s published sample policy shows what a lapse leaves: no guaranteed cash value for the first several years of a permanent policy. No Canadian government publishes how much is paid back on lapse or surrender.',
          'So ask for the year-by-year table before signing: the benefit illustration shows, for each year, the total premiums paid, the guaranteed cash value and the surrender value. Find the year the guaranteed value first reaches what you paid — that is how long the money is locked in.'
        ],
        deeper: [
          'The averages shown are computed by OpenInsurance: the money paid in the year divided by the policies lapsed or surrendered in it. The two are counted in the same year but are not matched policy by policy, and they mix every kind of policy — term and medical policies that return nothing beside large savings policies — so read them as rough scale, not as what one policy returns.',
          'A large payout on an old policy is not always a loss: by then a savings policy may return more than was paid in. The loss is concentrated in the early years, which is why the regulator counts them separately.',
          'The brochure figures are one insurer’s product each, labelled as market examples, not the market. Other products charge differently; the policy’s own illustration is the only figure that applies to it.',
          'Lapse also has a cost that no table shows: cover the family still needs is gone, and buying it again later costs more, because the person is older and may no longer be insurable.'
        ]
      },
      zh: {
        title: '斷供要蝕幾多？',
        q: '如果停咗供，或者提早退保，已經畀咗嘅錢攞得返幾多——由乜嘢決定？',
        gist: '早期斷，攞返好少。香港監管機構點算保險公司喺斷供同退保畀出幾多錢，頭兩年嘅保單每張攞返好少；保險公司自己嘅產品小冊子講明原因——頭一年嘅收費可以大過頭一年畀晒嘅保費，保證價值亦由低過已畀嘅錢開始。一間加拿大保險公司嘅樣本保單一樣：供咗好多年，保證現金價值都係零。Alberta 法律畀一段短寬限期同一條返轉頭嘅路，但唔會還返錢畀你。',
        body: [
          '用字：現金價值係儲蓄型保單終止時值幾多；退保價值係扣除收費同貸款之後真正攞到嘅錢；退保費係頭幾年終止保單要扣嘅費用。純保障保單，例如定期或者醫療，通常冇現金價值：斷咗，乜都攞唔返。',
          '香港數錢，唔數蝕：保險業監管局除咗公布斷供同退保保單數目，亦公布保險公司當年喺呢啲保單畀出幾多錢，按保單生效咗幾耐分開（見下面數據）。佢冇公布嗰啲保單持有人之前畀咗幾多，所以淨睇監管局個表計唔到蝕幾多。',
          '錢都蝕喺頭幾年：頭兩年就斷嘅單，平均每張攞返好少——好多張係零。較耐嘅保單攞返多好多，因為現金價值已經積咗好多年。全部加埋，2024 年經斷供同退保離開香港人壽保險公司嘅錢，多過期滿、身故同危疾加埋。',
          '小冊子講明差距：保險公司自己嘅產品小冊子印明收費同保證價值。一份顯示第一個保單年度嘅退保費大過成年保費；另一份承諾嘅保證現金價值，由低過已畀嘅整筆保費開始。令長期數字好睇嘅紅利或者週年紅利唔保證，通常頭幾年之後先開始。',
          'Alberta 法律畀一條短路返轉頭，唔係退錢：保險法喺漏供之後畀寬限期，再畀一段短時間補供恢復保單，同埋喺較長期限內，只要補晒欠款連利息、證明仍然受保，就有權恢復。現金價值一經提走，呢個權利就冇咗。一間加拿大保險公司公開嘅樣本保單顯示斷供剩低乜：終身保單頭幾年冇任何保證現金價值。加拿大冇政府公布斷供或者退保畀返幾多錢。',
          '所以簽之前要攞逐年表：利益說明逐年列出已繳總保費、保證現金價值同退保價值。搵出保證價值第一次追到已畀嘅錢係邊年——嗰個就係啲錢鎖住幾耐。'
        ],
        deeper: [
          '下面嘅平均數由 OpenInsurance 計算：當年畀出嘅錢除以當年斷供或者退保嘅保單數。兩樣喺同一年點算，但唔係逐張對應，亦將所有保單混埋——乜都攞唔返嘅定期同醫療保單，同大額儲蓄保單——所以只當粗略規模，唔係一張單攞返幾多。',
          '舊保單攞返一大筆唔一定係蝕：到嗰陣，儲蓄保單可能攞返多過已畀。蝕集中喺頭幾年，所以監管機構分開數。',
          '小冊子數字各自係一間保險公司嘅一個產品，標做市場實例，唔代表成個市場。其他產品收費唔同；只有張單自己嘅利益說明先適用。',
          '斷供仲有一樣冇表數到嘅代價：屋企仲需要嘅保障冇咗，遲啲再買會貴啲，因為人老咗，亦可能已經唔受保。'
        ]
      },
      figures: [
        { label: 'official', src: 'iaLt',
          en: 'Hong Kong Insurance Authority, provisional long-term statistics, 2024 (January to December), the same table “LT QR (Lapse)”, its money columns “Amount of benefit payments in the period — Lapse / Surrender Benefits Paid”, individual policies: HK$1,930 million paid on the 57,745 policies lapsed or surrendered within their first 13 months — about HK$33,421 a policy; HK$2,637 million on the 73,154 in months 14 to 25 — about HK$36,051 a policy; HK$136,474 million on the 476,991 after month 25 — about HK$286,115 a policy (averages computed by OpenInsurance: money paid in the year divided by policies ended in it, all kinds of policy mixed). Read 2026-12-09 from the government’s open-data archive (dataset ia-ialtb-lstatsq2024q4).',
          zh: '香港保險業監管局，長期業務臨時統計，2024 年（一月至十二月），同一個表「LT QR (Lapse)」嘅金額欄「Amount of benefit payments in the period — Lapse / Surrender Benefits Paid」（期內斷供／退保利益支付），個人保單：頭 13 個月內斷供或退保嘅 57,745 張，共支付 HK$1,930 million（百萬）——大約每張 HK$33,421；第 14 至 25 個月嘅 73,154 張，HK$2,637 million——大約每張 HK$36,051；第 25 個月之後嘅 476,991 張，HK$136,474 million——大約每張 HK$286,115（平均數由 OpenInsurance 計算：當年支付金額除以當年終止保單數，所有保單種類混埋）。2026-12-09 喺政府資料一線通歷史檔案讀取（數據集 ia-ialtb-lstatsq2024q4）。' },
        { label: 'official', src: 'iaLt',
          en: 'The same table, participating business only (savings-type policies that pay bonuses): HK$689 million on the 16,922 lapsed or surrendered within 13 months — about HK$40,735 a policy; HK$892 million on the 24,386 in months 14 to 25 — about HK$36,583; HK$59,148 million on the 229,451 after month 25 — about HK$257,782. Participating policies took HK$60,730 million, about 43 of every 100 dollars paid on lapse and surrender of individual policies in 2024 (computed by OpenInsurance).',
          zh: '同一個表，只計分紅業務（會派紅利嘅儲蓄型保單）：13 個月內斷供或退保嘅 16,922 張，HK$689 million——大約每張 HK$40,735；第 14 至 25 個月嘅 24,386 張，HK$892 million——大約 HK$36,583；第 25 個月之後嘅 229,451 張，HK$59,148 million——大約 HK$257,782。分紅保單共佔 HK$60,730 million，大約係 2024 年個人保單斷供同退保每 100 蚊支付入面嘅 43 蚊（由 OpenInsurance 計算）。' },
        { label: 'official', src: 'iaLt',
          en: 'The same table, all individual policies: HK$141,041 million paid on lapse and surrender in 2024 (the three periods added by OpenInsurance), against HK$67,499 million paid on maturity or expiry and HK$16,068 million on death or dread disease — about 1.7 dollars paid on lapse and surrender for every dollar paid on those together (computed by OpenInsurance). The table does not say what the lapsed policies had paid in.',
          zh: '同一個表，所有個人保單：2024 年斷供同退保共支付 HK$141,041 million（三段由 OpenInsurance 加埋），對照期滿或到期支付 HK$67,499 million、身故或嚴重疾病支付 HK$16,068 million——斷供同退保每支付大約 1.7 蚊，嗰兩樣加埋先支付 1 蚊（由 OpenInsurance 計算）。個表冇講斷咗嘅保單之前畀咗幾多。' },
        { label: 'market', src: 'chubbGtps',
          en: 'Chubb Life Insurance Hong Kong, Golden Touch Premier Saver product brochure (April 2026): on surrender or lapse before the 11th policy year, a surrender charge of the initial annual premium times 10, times a rate for the year — for a 20-year premium term, 17.50% in year 1, 15.75% in year 2, 14.00% in year 3, 10.50% in year 5, 1.75% in year 10, nil after. For the brochure’s own example, Mr. Chan paying US$6,500 a year, that is US$11,375 in year 1 against US$6,500 paid in, US$10,237.50 in year 2 against US$13,000, and US$6,825 in year 5 against US$32,500 (the year-5 figure is the brochure’s own; the others and the premiums paid computed by OpenInsurance). One insurer’s product, not the market; read 2026-12-09.',
          zh: 'Chubb Life Insurance Hong Kong（安達人壽香港）Golden Touch Premier Saver 產品小冊子（2026 年 4 月）：第 11 個保單年度之前退保或斷供，要扣退保費，等於首年年繳保費乘 10，再乘當年費率——20 年供款期：第 1 年 17.50%、第 2 年 15.75%、第 3 年 14.00%、第 5 年 10.50%、第 10 年 1.75%，之後冇。用小冊子自己嘅例子，陳生每年畀 US$6,500：第 1 年扣 US$11,375，已畀 US$6,500；第 2 年扣 US$10,237.50，已畀 US$13,000；第 5 年扣 US$6,825，已畀 US$32,500（第 5 年數字係小冊子自己計；其餘同已繳保費由 OpenInsurance 計算）。一間保險公司嘅一個產品，唔代表市場；2026-12-09 讀取。' },
        { label: 'market', src: 'hklWp',
          en: 'Hong Kong Life Insurance, Wealth Prestige Savings Insurance Plan product brochure (a single-premium participating savings plan sold through Chong Hing Bank): “Guaranteed Cash Value that starts from 83% of the premium paid”; the non-guaranteed annual dividend starts only from the end of policy year 3. So in the early years the guaranteed part of a surrender can be as low as 83 of every 100 paid in. One insurer’s product, not the market; read 2026-12-09.',
          zh: '香港人壽 Wealth Prestige Savings Insurance Plan 產品小冊子（經創興銀行銷售嘅整付保費分紅儲蓄計劃）：「Guaranteed Cash Value that starts from 83% of the premium paid」（保證現金價值由已繳保費 83% 開始）；非保證週年紅利由第 3 個保單年度完結先開始。所以頭幾年退保，保證部分可以低至每 100 蚊得返 83 蚊。一間保險公司嘅一個產品，唔代表市場；2026-12-09 讀取。' },
        { label: 'market', src: 'empireSol100',
          en: 'Empire Life (Canada), published sample contract, Solution 100 Joint Second Death (non-participating permanent life, C$500,000, two smokers at insurance age 28, C$3,340 a year), its table of guaranteed values: guaranteed cash value 0 at the end of each of policy years 1 to 9 — C$30,060 paid in by then, nothing guaranteed back; C$10,550 in year 10 against C$33,400 paid; C$62,150 in year 18 against C$60,120, the first year it reaches what was paid; C$71,500 in year 20 against C$66,800 (premiums paid and the first year computed by OpenInsurance, annual payment assumed). Canada-wide product, Alberta not split out; one insurer’s sample, not the market; read 2026-12-09.',
          zh: 'Empire Life（加拿大）公開樣本保單 Solution 100 Joint Second Death（不分紅終身壽險，C$500,000，兩位吸煙人士、投保年齡 28，每年 C$3,340）嘅保證價值表：第 1 至 9 個保單年度完結，保證現金價值都係 0——到嗰陣已畀 C$30,060，保證攞返零；第 10 年 C$10,550，已畀 C$33,400；第 18 年 C$62,150，已畀 C$60,120，係第一年追到已畀嘅錢；第 20 年 C$71,500，已畀 C$66,800（已繳保費同第一年由 OpenInsurance 計算，假設每年繳）。全加拿大產品，冇分拆 Alberta；一間保險公司嘅樣本，唔代表市場；2026-12-09 讀取。' },
        { label: 'official', src: 'abActLapse',
          en: 'Alberta Insurance Act: a missed premium (other than the first) may be paid within a period of grace of 30 days (28 days for an industrial contract), or longer if the contract says so (s. 651(3)); a policy that lapses at the end of the grace period may be reinstated by paying the overdue premium within a further 30 days, if the insured person is alive (s. 658(2)); after that, the insurer must reinstate it if, within 2 years of the lapse, the insured applies, pays all overdue premiums and other debts with interest, and gives evidence of good health and insurability (s. 658(3)) — but not if the cash surrender value has been paid (s. 658(4)). Every policy must state its reinstatement conditions and its cash-surrender options (s. 643(2)). Read 2026-12-09.',
          zh: 'Alberta 保險法：漏咗嘅保費（第一期除外）可以喺 30 日寬限期內補交（industrial contract 係 28 日），合約寫得更長就照合約（第 651(3) 條）；寬限期完結時斷咗嘅保單，只要受保人仍在生，可以喺之後 30 日內補交欠供恢復（第 658(2) 條）；之後，如果喺斷供 2 年內申請、補交所有欠供同其他欠款連利息，並證明健康同仍然受保，保險公司必須恢復（第 658(3) 條）——但現金退保價值已經支付就唔適用（第 658(4) 條）。每張保單都要寫明恢復條件同現金退保選項（第 643(2) 條）。2026-12-09 讀取。' },
        { label: 'unverified',
          en: 'How much of what they had paid in Hong Kong policyholders lost when their policies lapsed or were surrendered, across the market. Searched 2026-12-09: the Insurance Authority’s lapse table counts the money paid back, not the premiums paid in, and its 2025 quarters are not yet in the government archive (version count 0 for each of 1q25 to 4q25); a market-wide figure needs those premiums, which no public table carries.',
          zh: '香港保單持有人斷供或者退保時，全市場合共蝕咗已畀保費嘅幾多。2026-12-09 查過：保險業監管局嘅斷供表數畀返嘅錢，唔數已畀嘅保費，2025 年各季亦未入政府歷史檔案（1q25 至 4q25 版本數都係 0）；全市場數字要嗰啲保費，冇公開表有。' },
        { label: 'unverified',
          en: 'How much money Canadian or Alberta policyholders get back, or lose, on lapse and surrender. Searched 2026-12-09: Statistics Canada’s insurer tables and the federal regulator OSFI publish no split of surrender payments, so there is no Canadian count to set beside Hong Kong’s; the sample policy above shows one product’s guaranteed values, not what policyholders actually received.',
          zh: '加拿大或者 Alberta 保單持有人斷供同退保攞返幾多、蝕幾多。2026-12-09 查過：加拿大統計局嘅保險公司數據表同聯邦監管機構 OSFI 都冇分拆退保支付，所以冇加拿大數字可以同香港對照；上面嘅樣本保單只係一個產品嘅保證價值，唔係保單持有人實際攞返幾多。' }
      ]
    },
    {
      id: 'what-comes-back-as-claims', jur: ['hk', 'ab'], checked: '2026-12-09',
      sources: [src('iaLt'), src('scQfs')],
      en: {
        title: 'How much comes back as claims?',
        q: 'Of the premiums families pay in, how much do insurers pay back out in a year — as claims, and as everything else?',
        gist: 'Hong Kong’s regulator counts both sides of a year: the premiums insurers received and the money they paid out. Set side by side, more than half comes back out in the same year, but most of it is policies being cashed in, surrendered or maturing; claims on death and illness are the smaller part. Medical cover pays most of its premiums back as claims within the year; critical-illness cover, mostly sold as savings-type policies, pays far less in the same year. Canada counts its life and health insurers’ claims and benefits against their insurance revenue. Neither is what one family’s policy returns.',
        body: [
          'The words: premiums are what policyholders pay in; benefits are what insurers pay out — claims on death, illness or hospital bills, but also maturity payments, annuity payments and the cash paid on lapse or surrender. Setting one against the other gives a claims ratio: a year’s money in against a year’s money out, across all policies, not what any one family gets back.',
          'Hong Kong counts both sides: the Insurance Authority’s quarterly long-term statistics give the premiums received by kind of policy, and its lapse table gives the benefits paid on the same kinds, split by why they were paid (see figures). More than half of what comes in goes out again in the same year — but most of what goes out is policies ending through surrender, lapse or maturity, not claims on death or illness.',
          'Protection and savings behave differently: for medical cover, most of what comes in goes out as claims within the year, because the cover is renewed and priced year by year on the claims expected. Critical-illness cover in Hong Kong is mostly sold as participating policies with a savings value, and a much smaller share of its premiums is paid out in the year: the rest is held for claims and cash values later.',
          'Canada counts insurers, not policies: Statistics Canada’s quarterly survey of financial statements gives what Canada’s life, health and medical insurers paid in claims and benefits against their insurance revenue, and also what they set aside for future claims and what they earned on investments. Alberta is not split out, and there is no split by kind of policy.',
          'Why one year’s ratio is not a verdict: premiums received this year pay for claims in later years; insurers hold reserves and earn investment income on them; a growing book of young policies pays out little at first. A low ratio in one year does not mean the money is never paid, and a high one does not make a product good value. Read the figures as where the money goes, not as a price.',
          'For your own policy, ask which part of the premium buys cover and which part builds a value: the benefit illustration shows the guaranteed and non-guaranteed values year by year, and for medical cover the schedule of benefits shows what a claim can pay. Those, not a market average, decide what comes back to your family.'
        ],
        deeper: [
          'The ratios are computed by OpenInsurance from the regulator’s and Statistics Canada’s own tables. In Hong Kong, premiums are the table’s “premiums receivable” (single, first-year and renewal) and payments its “benefit payments in the period”; both are direct business, before reinsurance. The retirement-scheme classes are left out, because the premium table counts them separately.',
          'The investment-linked class is in the totals but not in the product figures: the payments table gives it only as one total, so the medical, critical-illness and term figures cover participating and other business only.',
          'Canada’s figures are an accounting count: insurance revenue under the current accounting standard is not the cash premiums paid in that year, and claims and benefits include annuity and other payments, not only claims on death or illness.',
          'Hong Kong’s 2025 tables are not yet in the government archive, so 2024 is the latest year read; the figures move to 2025 when the archive holds them.'
        ]
      },
      zh: {
        title: '保費有幾多以索償攞返？',
        q: '一家人畀咗嘅保費，保險公司一年內畀返幾多出嚟——當中幾多係索償，幾多係其他？',
        gist: '香港監管機構兩邊都數：一年內保險公司收咗幾多保費，同畀出幾多錢。擺埋一齊睇，同一年有超過一半畀返出嚟，但大部分係保單退保、斷供或者期滿；身故同疾病索償只係細嗰部分。醫療保障大部分保費同年以索償畀返；危疾保障多數以儲蓄型保單賣，同年畀返少好多。加拿大統計局點算人壽同健康保險公司嘅索償及利益，對照佢哋嘅保險收入。兩樣都唔係一個家庭嘅保單攞返幾多。',
        body: [
          '用字：保費係保單持有人畀入去嘅錢；利益係保險公司畀出嚟嘅錢——身故、疾病或者醫療賬單嘅索償，亦包括期滿、年金同斷供或者退保時畀嘅現金。兩樣對照就係索償率：一年入嘅錢對一年出嘅錢，所有保單混埋，唔係任何一個家庭攞返幾多。',
          '香港兩邊都數：保險業監管局嘅季度長期業務統計，按保單種類列出收咗幾多保費；佢嘅斷供表按同樣種類列出畀出幾多利益，再按點解畀分開（見下面數據）。收入嚟嘅錢，同一年有超過一半畀返出去——但畀出去嘅大部分係保單因退保、斷供或者期滿而終止，唔係身故或者疾病索償。',
          '保障同儲蓄唔同：醫療保障收入嚟嘅大部分同年以索償畀返，因為保障逐年續、逐年按預計索償定價。香港嘅危疾保障多數以有儲蓄價值嘅分紅保單賣，保費同年畀返嘅比例細好多：其餘留起，畀將來嘅索償同現金價值。',
          '加拿大數公司，唔數保單：加拿大統計局嘅季度財務報表調查，列出加拿大人壽、健康及醫療保險公司畀出幾多索償及利益，對照佢哋嘅保險收入，亦列出佢哋為將來索償撥備幾多、投資賺幾多。冇分拆 Alberta，亦冇按保單種類分。',
          '點解一年嘅比率唔係結論：今年收嘅保費，係畀之後幾年嘅索償；保險公司持有儲備，仲用嚟賺投資收入；大量新保單頭幾年畀出好少。一年比率低，唔代表啲錢永遠唔畀；比率高，亦唔代表產品抵。當呢啲數字係錢去咗邊，唔係價錢。',
          '你自己張單，要問保費邊部分買保障、邊部分積價值：利益說明逐年列出保證同非保證價值；醫療保障就睇保障表，列明一次索償最多賠幾多。決定你屋企攞返幾多嘅係呢啲，唔係市場平均數。'
        ],
        deeper: [
          '比率由 OpenInsurance 用監管局同加拿大統計局自己嘅數據表計算。香港嘅保費係表上嘅「premiums receivable」（應收保費：整付、首年同續期），支付係「benefit payments in the period」（期內利益支付）；兩樣都係直接業務，未計再保險。退休計劃類別唔計，因為保費表另外分開數。',
          '投資相連類別計入總數，但唔計入產品數字：支付表只畀佢一個總數，所以醫療、危疾同定期數字只包括分紅同其他業務。',
          '加拿大嘅數字係會計數：按現行會計準則嘅保險收入唔等於當年畀入去嘅現金保費；索償及利益包括年金同其他支付，唔止身故或者疾病索償。',
          '香港 2025 年嘅數據表未入政府歷史檔案，所以最新讀到係 2024 年；檔案有咗就更新到 2025 年。'
        ]
      },
      figures: [
        { label: 'official', src: 'iaLt',
          en: 'Hong Kong Insurance Authority, provisional long-term statistics, 2024 (January to December), all direct long-term business except the retirement-scheme classes G and H: premiums receivable HK$501,697 million (table “LT QR (IF)”: single premiums HK$97,252 million, first-year HK$117,130 million, renewal HK$287,314 million); benefits paid in the year HK$315,940 million (table “LT QR (Lapse)”, its benefit-payment columns: lapse and surrender HK$141,041 million, maturity or expiry HK$67,499 million, death or dread disease HK$16,068 million, cash value options HK$82 million, other claims and benefits HK$91,249 million) — about 63 dollars paid out for every 100 received, and about 21 of them as death, dread disease and other claims (HK$107,317 million). Totals and shares computed by OpenInsurance; premiums and payments are counted in the same year but are not the same policies. Read 2026-12-09 from the government’s open-data archive (dataset ia-ialtb-lstatsq2024q4).',
          zh: '香港保險業監管局，長期業務臨時統計，2024 年（一月至十二月），所有直接長期業務，退休計劃 G、H 類除外：應收保費 HK$501,697 million（百萬）（表「LT QR (IF)」：整付保費 HK$97,252 million、首年 HK$117,130 million、續期 HK$287,314 million）；同年支付利益 HK$315,940 million（表「LT QR (Lapse)」嘅利益支付欄：斷供及退保 HK$141,041 million、期滿或到期 HK$67,499 million、身故或嚴重疾病 HK$16,068 million、現金價值選項 HK$82 million、其他索償及利益 HK$91,249 million）——每收 100 蚊大約畀出 63 蚊，當中大約 21 蚊係身故、嚴重疾病同其他索償（HK$107,317 million）。總數同比例由 OpenInsurance 計算；保費同支付喺同一年點算，但唔係同一批保單。2026-12-09 喺政府資料一線通歷史檔案讀取（數據集 ia-ialtb-lstatsq2024q4）。' },
        { label: 'official', src: 'iaLt',
          en: 'The same tables, medical policies (accident and health — medical; participating and other business): premiums HK$25,458 million; paid HK$16,875 million, HK$15,044 million of it under “other claims and benefits” — about 66 dollars paid out for every 100 received, 59 of them under that column (computed by OpenInsurance).',
          zh: '同樣嘅表，醫療保單（意外及健康——醫療；分紅同其他業務）：保費 HK$25,458 million；支付 HK$16,875 million，其中 HK$15,044 million 列喺「other claims and benefits」（其他索償及利益）——每收 100 蚊大約畀出 66 蚊，當中 59 蚊喺嗰欄（由 OpenInsurance 計算）。' },
        { label: 'official', src: 'iaLt',
          en: 'The same tables, critical-illness policies (accident and health — critical illness; participating and other business): premiums HK$56,668 million, about 94 of every 100 dollars of it on participating policies; paid HK$11,333 million, HK$5,655 million of it on death or dread disease — about 20 dollars paid out for every 100 received, 10 of them on death or dread disease (computed by OpenInsurance).',
          zh: '同樣嘅表，危疾保單（意外及健康——危疾；分紅同其他業務）：保費 HK$56,668 million，每 100 蚊大約 94 蚊係分紅保單；支付 HK$11,333 million，其中 HK$5,655 million 係身故或嚴重疾病——每收 100 蚊大約畀出 20 蚊，當中 10 蚊係身故或嚴重疾病（由 OpenInsurance 計算）。' },
        { label: 'official', src: 'iaLt',
          en: 'The same tables, term policies (participating and other business): premiums HK$2,155 million — about 0.4 of every 100 premium dollars in the table; HK$688 million paid on death or dread disease — about 32 dollars for every 100 received (computed by OpenInsurance).',
          zh: '同樣嘅表，定期保單（分紅同其他業務）：保費 HK$2,155 million——大約係表上每 100 蚊保費入面嘅 0.4 蚊；身故或嚴重疾病支付 HK$688 million——每收 100 蚊大約畀出 32 蚊（由 OpenInsurance 計算）。' },
        { label: 'official', src: 'scQfs',
          en: 'Statistics Canada, table 33-10-0227-01 (Quarterly Survey of Financial Statements), life, health and medical insurance carriers, Canada-wide, the four quarters of 2025: “claims and benefits (policyholder or certificate holder benefits incurred and paid)” C$41,727 million against “insurance revenue (net premiums)” C$57,734 million — about 72 dollars for every 100 of insurance revenue (computed by OpenInsurance). In the same year they set aside C$17,218 million more for future claims (“increase or decrease in insurance and investment contract liabilities”) and earned C$16,637 million of investment revenue. Alberta not split out; read 2026-12-09.',
          zh: '加拿大統計局，表 33-10-0227-01（季度財務報表調查），人壽、健康及醫療保險公司，全加拿大，2025 年四個季度：「claims and benefits (policyholder or certificate holder benefits incurred and paid)」（索償及利益）C$41,727 million，對照「insurance revenue (net premiums)」（保險收入，淨保費）C$57,734 million——每 100 蚊保險收入大約 72 蚊（由 OpenInsurance 計算）。同年佢哋為將來索償多撥備 C$17,218 million（「increase or decrease in insurance and investment contract liabilities」），投資收入 C$16,637 million。冇分拆 Alberta；2026-12-09 讀取。' },
        { label: 'unverified',
          en: 'What share of premiums comes back as claims for one kind of policy in Canada or Alberta — medical, critical illness or term. Searched 2026-12-09: Statistics Canada’s insurer accounts count life, health and medical insurers together, Canada-wide, with no split by product or province, and no Canadian government table sets claims against premiums by product.',
          zh: '加拿大或者 Alberta 某一種保單——醫療、危疾或者定期——保費有幾多以索償畀返。2026-12-09 查過：加拿大統計局嘅保險公司賬目將人壽、健康及醫療保險公司合埋點算，全加拿大，冇按產品或者省份分；加拿大冇政府數據表按產品將索償對照保費。' },
        { label: 'unverified',
          en: 'How much of what one family pays in over the life of a policy comes back to that family. Searched 2026-12-09: both places publish a year’s premiums and a year’s payments across all policies; no public table follows the same policies from the first premium to the last payment.',
          zh: '一個家庭成張保單期內畀咗幾多、攞返幾多。2026-12-09 查過：兩地都只公布一年內所有保單嘅保費同支付；冇公開數據表由第一期保費到最後一筆支付追蹤同一批保單。' }
      ]
    },
    {
      id: 'where-the-rest-goes', jur: ['hk', 'ab'], checked: '2026-12-09',
      sources: [src('iaFin'), src('hsic'), src('scQfs')],
      en: {
        title: 'Where does the rest of the premium go?',
        q: 'If insurers pay out only part of a year’s premiums, where does the rest go — reserves, investments, expenses or profit?',
        gist: 'Most of the money that is not paid out in the year is not kept by the insurer: it is held as reserves, owed to policyholders for later claims, cash values and maturities, and invested until then. Hong Kong’s regulator publishes the whole market’s balance sheet: its long-term funds hold about twelve years of payments, mostly in bonds and shares. Canada’s statistics office shows where each dollar of its life and health insurers’ revenue went in a year — claims, money set aside, commission, running costs — and what was left as profit. Hong Kong publishes no market-wide profit figure in a form that can be read; one insurer’s audited accounts show how it works for that company only.',
        body: [
          'The words: a reserve (an insurance liability on the balance sheet) is money the insurer owes to policyholders — the expected cost of future claims, cash values and maturity payments on policies already sold. It is not profit and not the insurer’s to spend. Investment income is what the reserves and the insurer’s own capital earn while they wait to be paid. Profit is what is left after claims, the increase in reserves, commission, running costs and tax.',
          'Hong Kong counts the stock, not the flow: the Insurance Authority’s provisional figures give the assets and liabilities of all insurers at the end of the year (see figures). In the funds kept for long-term policies, most of the assets are matched by insurance liabilities — money owed to policyholders — and only a smaller slice is the insurers’ own net assets. Set against the benefits paid in 2024, the liabilities are many years of payments: this is where the premiums not paid out in the year go.',
          'Investment income mostly belongs to policyholders too: on participating and savings policies, most of what the investments earn is passed back as bonuses and cash values. One Hong Kong insurer’s audited accounts show it: the investment income was large, but nearly all of it was recorded as owed to policyholders, and the insurer’s own result came mostly from the insurance service. That is one company in one year, not the market.',
          'Canada counts the flow: Statistics Canada’s quarterly survey shows the whole income statement of Canada’s life, health and medical insurers. Revenue is insurance revenue plus investment revenue and other revenue; out of each dollar of it go claims and benefits, the increase in what is set aside for future claims, commission and other costs; what is left is profit before tax. Its balance sheet shows the reserves held at the year end. Alberta is not split out.',
          'Why profit per dollar is not the whole story: insurers hold capital so that claims are paid even in a bad year, and regulators set how much; a profit that looks small against revenue can be large against the capital put in, and the other way round. Reserves change with interest rates and with how long people are expected to live, so one year’s increase can swing widely. Read these figures as where the money goes, not as a verdict on any insurer or product.',
          'For your own policy, what matters is what the reserves stand behind: for savings-type policies, the guaranteed part of the cash value is what the insurer must pay; the non-guaranteed bonuses depend on how the investments do and on the company’s own decisions. The benefit illustration and the company’s bonus history, not a market total, tell you how much of your premium is building value for you.'
        ],
        deeper: [
          'The Hong Kong balance sheet is the Insurance Authority’s provisional, unaudited figure for all authorised insurers. Its “long term business” column covers the funds kept for long-term policies, the retirement-scheme classes included; for insurers incorporated outside Hong Kong (other than designated insurers) it covers the Hong Kong branch only. The step 11 payments leave out the retirement-scheme classes and count direct business, so the years-of-payments ratio is rough scale only.',
          'Under the current accounting standard (IFRS 17), insurance revenue is not the cash premiums of the year, and the investment income owed to policyholders is shown as “insurance finance expenses”. The insurer’s figures here are read from its income statement as printed, and its whole company is counted, not only the participating policies used in step 8.',
          'Canada’s figures are Statistics Canada’s survey of insurers’ financial statements: total revenue includes revenue other than insurance and investment revenue (shown as the remainder), and the costs other than claims, reserves and commission are shown as one remainder. Segregated funds (investment-linked accounts held for policyholders) are shown on the balance sheet beside the insurance liabilities.',
          'Hong Kong’s market-wide profit and investment income are in the Insurance Authority’s annual statistics on its own website, which refuses automated reading; the government archive holds only the balance sheet. Hong Kong’s 2025 figures are not yet in the archive, so 2024 is the latest year read.'
        ]
      },
      zh: {
        title: '保費其餘嘅錢去咗邊？',
        q: '如果保險公司一年只畀返部分保費出嚟，其餘嘅錢去咗邊——儲備、投資、開支定利潤？',
        gist: '同年冇畀出嘅錢，大部分唔係保險公司留低：佢係儲備，欠保單持有人，留畀之後嘅索償、現金價值同期滿，未畀之前拎去投資。香港監管機構公布全市場嘅資產負債表：長期業務基金大約有十二年嘅支付，大部分係債券同股票。加拿大統計局列出人壽同健康保險公司一年每蚊收入去咗邊——索償、撥備、佣金、營運開支——同剩低幾多做利潤。香港冇可讀嘅全市場利潤數字；一間保險公司經審計嘅賬目只可以顯示嗰間公司點運作。',
        body: [
          '用字：儲備（資產負債表上嘅保險負債）係保險公司欠保單持有人嘅錢——已賣保單將來嘅索償、現金價值同期滿支付嘅預計成本。佢唔係利潤，亦唔係保險公司可以隨便用嘅錢。投資收入係儲備同保險公司自己嘅資本喺等緊支付期間賺到嘅錢。利潤係扣除索償、儲備增加、佣金、營運開支同稅之後剩低嘅錢。',
          '香港數存量，唔數流量：保險業監管局嘅臨時數字列出所有保險公司年底嘅資產同負債（見下面數據）。長期保單嘅基金入面，大部分資產都對應住保險負債——欠保單持有人嘅錢——保險公司自己嘅淨資產只係細嘅一份。對照 2024 年畀出嘅利益，負債係好多年嘅支付：同年冇畀出嘅保費就係去咗呢度。',
          '投資收入大部分亦屬於保單持有人：分紅同儲蓄保單投資賺到嘅錢，大部分以紅利同現金價值畀返。一間香港保險公司經審計嘅賬目顯示到：投資收入好大，但差唔多全部記錄為欠保單持有人，保險公司自己嘅業績主要嚟自保險服務。呢個係一間公司一年嘅數，唔係市場。',
          '加拿大數流量：加拿大統計局嘅季度調查列出加拿大人壽、健康及醫療保險公司成份收益表。收入係保險收入加投資收入同其他收入；每蚊收入畀出去做索償及利益、為將來索償增加撥備、佣金同其他開支；剩低嘅就係除稅前利潤。佢嘅資產負債表列出年底持有嘅儲備。冇分拆 Alberta。',
          '點解每蚊收入嘅利潤唔係成個故事：保險公司要持有資本，確保差嘅年份都賠得出，監管機構規定要幾多；對收入睇落細嘅利潤，對投入嘅資本可以好大，反之亦然。儲備會隨利率同預計壽命改變，所以一年嘅增加可以上落好大。當呢啲數字係錢去咗邊，唔係任何保險公司或者產品嘅結論。',
          '你自己張單，重點係儲備背後保證咗乜：儲蓄型保單嘅現金價值，保證部分係保險公司一定要畀；非保證紅利視乎投資表現同公司自己嘅決定。利益說明同公司嘅紅利實現紀錄，唔係市場總數，先話到你知你嘅保費有幾多為你積緊價值。'
        ],
        deeper: [
          '香港嘅資產負債表係保險業監管局對所有獲授權保險公司嘅臨時、未經審計數字。「long term business」（長期業務）一欄包括長期保單嘅基金，退休計劃類別都計；香港以外註冊嘅保險公司（指定保險人除外）只計香港分行。第十一步嘅支付唔計退休計劃類別、只計直接業務，所以幾多年支付嘅比例只係粗略規模。',
          '按現行會計準則（IFRS 17），保險收入唔係當年嘅現金保費；欠保單持有人嘅投資收入列為「insurance finance expenses」（保險財務開支）。呢間保險公司嘅數字按佢收益表原文讀出，計成間公司，唔止第八步用嘅分紅保單。',
          '加拿大嘅數字係加拿大統計局對保險公司財務報表嘅調查：總收入包括保險同投資收入以外嘅收入（列為餘數），索償、儲備同佣金以外嘅開支合併列為一個餘數。分隔基金（為保單持有人持有嘅投資相連賬戶）喺資產負債表上同保險負債並列。',
          '香港全市場嘅利潤同投資收入喺保險業監管局網站嘅年度統計，網站拒絕自動讀取；政府歷史檔案只有資產負債表。香港 2025 年數字未入檔案，所以最新讀到係 2024 年。'
        ]
      },
      figures: [
        { label: 'official', src: 'iaFin',
          en: 'Hong Kong Insurance Authority, provisional statistics on the Hong Kong insurance market, assets and liabilities as at 31 December 2024, the funds kept for long-term business (all authorised insurers; unaudited): total assets HK$4,695,723 million — debt securities HK$2,399,480 million (about 51 of every 100 dollars), equities HK$1,218,701 million (about 26), assets held for unit-linked and retirement-scheme policyholders HK$379,762 million (about 8); insurance liabilities HK$3,651,053 million, about 78 of every 100 dollars of the assets, HK$2,410,619 million of them on participating business; net assets HK$620,942 million, about 13 of every 100. The insurance liabilities are about 12 times the benefits paid in 2024 (HK$315,940 million, from what comes back as claims; rough scale only — the two tables do not cover exactly the same business). Shares and the multiple computed by OpenInsurance. Read 2026-12-09 from the government’s open-data archive (dataset ia-iaebs-ebsstatsq2024q4).',
          zh: '香港保險業監管局，香港保險市場臨時統計，截至 2024 年 12 月 31 日嘅資產同負債，長期業務基金（所有獲授權保險公司；未經審計）：總資產 HK$4,695,723 million（百萬）——債務證券 HK$2,399,480 million（每 100 蚊大約 51 蚊）、股權 HK$1,218,701 million（大約 26 蚊）、為單位相連同退休計劃保單持有人持有嘅資產 HK$379,762 million（大約 8 蚊）；保險負債 HK$3,651,053 million，每 100 蚊資產大約 78 蚊，其中 HK$2,410,619 million 屬分紅業務；淨資產 HK$620,942 million，每 100 蚊大約 13 蚊。保險負債大約係 2024 年畀出利益（HK$315,940 million，見「保費有幾多以索償攞返」）嘅 12 倍；只係粗略規模——兩個表涵蓋嘅業務唔完全一樣。比例同倍數由 OpenInsurance 計算。2026-12-09 喺政府資料一線通歷史檔案讀取（數據集 ia-iaebs-ebsstatsq2024q4）。' },
        { label: 'market', src: 'hsic',
          en: 'Hang Seng Insurance (one Hong Kong life insurer), audited accounts for 2025, whole company: net investment income HK$17,935,226 thousand, of which HK$17,077,732 thousand was recorded as owed to policyholders (“net insurance finance expenses”) — about 95 of every 100 dollars (2024: about 86); net investment result HK$857,494 thousand; insurance service result HK$2,900,161 thousand; profit for the year HK$2,938,532 thousand after HK$464,156 thousand of tax (2024: HK$2,411,754 thousand). Insurance contract liabilities at the year end HK$228,144,051 thousand, total equity HK$11,784,831 thousand — the year’s profit is about 1.3 dollars for every 100 of insurance liabilities. Shares computed by OpenInsurance. One company in one year: not the market.',
          zh: '恒生保險（一間香港人壽保險公司），2025 年經審計賬目，成間公司：投資收入淨額 HK$17,935,226 thousand（千），其中 HK$17,077,732 thousand 記錄為欠保單持有人（「net insurance finance expenses」，保險財務開支淨額）——每 100 蚊大約 95 蚊（2024 年：大約 86 蚊）；投資業績淨額 HK$857,494 thousand；保險服務業績 HK$2,900,161 thousand；年度利潤 HK$2,938,532 thousand，已扣稅 HK$464,156 thousand（2024 年：HK$2,411,754 thousand）。年底保險合約負債 HK$228,144,051 thousand，總權益 HK$11,784,831 thousand——年度利潤大約係每 100 蚊保險負債 1.3 蚊。比例由 OpenInsurance 計算。一間公司一年嘅數：唔係市場。' },
        { label: 'official', src: 'scQfs',
          en: 'Statistics Canada, table 33-10-0227-01 (Quarterly Survey of Financial Statements), life, health and medical insurance carriers, Canada-wide, the four quarters of 2025: total revenue C$89,841 million — insurance revenue C$57,734 million (about 64 of every 100 dollars), investment revenue C$16,637 million (about 19), other revenue C$15,470 million (about 17). Out of it: claims and benefits C$41,727 million (about 46 of every 100), the increase in insurance and investment contract liabilities C$17,218 million (about 19), insurance commissions C$5,416 million (about 6), all other expenses C$16,718 million (about 19; total expenses C$81,079 million); left before tax C$8,762 million (about 10). Net income C$8,012 million — about 9 of every 100 dollars of revenue. Remainders and shares computed by OpenInsurance; Alberta not split out; read 2026-12-09.',
          zh: '加拿大統計局，表 33-10-0227-01（季度財務報表調查），人壽、健康及醫療保險公司，全加拿大，2025 年四個季度：總收入 C$89,841 million——保險收入 C$57,734 million（每 100 蚊大約 64 蚊）、投資收入 C$16,637 million（大約 19 蚊）、其他收入 C$15,470 million（大約 17 蚊）。當中畀出：索償及利益 C$41,727 million（每 100 蚊大約 46 蚊）、保險及投資合約負債增加 C$17,218 million（大約 19 蚊）、保險佣金 C$5,416 million（大約 6 蚊）、其他所有開支 C$16,718 million（大約 19 蚊；總開支 C$81,079 million）；除稅前剩低 C$8,762 million（大約 10 蚊）。淨收入 C$8,012 million——每 100 蚊收入大約 9 蚊。餘數同比例由 OpenInsurance 計算；冇分拆 Alberta；2026-12-09 讀取。' },
        { label: 'official', src: 'scQfs',
          en: 'The same table, balance sheet at the end of 2025 (fourth quarter): total assets C$1,265,624 million; insurance contract liabilities C$447,468 million (about 35 of every 100 dollars of assets) — about 11 times the year’s claims and benefits; segregated fund liabilities (investment-linked accounts held for policyholders) C$572,744 million (about 45); total equity C$138,708 million (about 11). Shares and the multiple computed by OpenInsurance; Alberta not split out.',
          zh: '同一個表，2025 年底（第四季）嘅資產負債表：總資產 C$1,265,624 million；保險合約負債 C$447,468 million（每 100 蚊資產大約 35 蚊）——大約係全年索償及利益嘅 11 倍；分隔基金負債（為保單持有人持有嘅投資相連賬戶）C$572,744 million（大約 45 蚊）；總權益 C$138,708 million（大約 11 蚊）。比例同倍數由 OpenInsurance 計算；冇分拆 Alberta。' },
        { label: 'unverified',
          en: 'How much profit and investment income Hong Kong’s insurers made as a whole market in a year. Searched 2026-12-09: the Insurance Authority’s annual statistics (revenue accounts by insurer) are on ia.org.hk, which refuses automated reading (HTTP 403); data.gov.hk holds the IA’s quarterly long-term business tables (premiums, policies, payments) and the industry balance sheet, but no income statement.',
          zh: '香港保險公司全市場一年賺幾多利潤同投資收入。2026-12-09 查過：保險業監管局嘅年度統計（逐間公司嘅收入賬）喺 ia.org.hk，網站拒絕自動讀取（HTTP 403）；data.gov.hk 有監管局嘅季度長期業務數據表（保費、保單、支付）同行業資產負債表，但冇收益表。' }
      ]
    },
    {
      id: 'if-the-insurer-fails', jur: ['hk', 'ab'], checked: '2026-12-09',
      sources: [src('hkCap41'), src('fstbRbc'), src('ppsConc'), src('ppsPaper'), src('pa2025'), src('iaFin'), src('osfiLicat'), src('osfiLcq'), src('scQfs'), src('assuris'), src('assurisMoo'), src('wura'), src('abActFail')],
      en: {
        title: 'What happens if the insurer fails?',
        q: 'A policy is a promise that may run for decades. What stands behind it if the insurance company gets into trouble — and what would my family actually get back?',
        gist: 'Two layers stand behind the promise. First, capital rules: each regulator makes insurers hold money above what they owe policyholders, and steps in long before that cushion runs out. Second, what happens if an insurer still fails: the law keeps the funds for long-term policies for those policyholders, and tries to move the policies to another insurer rather than end them. Hong Kong has no policyholder protection fund yet — one has been proposed for years and is still not law. Canada has Assuris, the industry’s protection body, which guarantees policyholders keep a set amount or a share of each benefit. Both places put policyholders ahead of most other creditors. None of this is a reason to pick or drop an insurer: one capital ratio is not a rating.',
        body: [
          'The words: capital is money an insurer holds above what it owes policyholders, so that a bad year does not stop it paying. A capital requirement is the least the regulator lets it hold; a capital ratio compares what it holds with that requirement. Winding up is the court process that ends a failed company and shares out what is left. A protection scheme (or compensation body) is a fund that pays policyholders part of what a failed insurer cannot.',
          'Hong Kong: since mid-2024 insurers work under a risk-based capital regime — the more risk an insurer carries, the more capital it must hold (see figures). If its capital falls, or risks falling, below the prescribed level, the Insurance Authority can require a plan to restore it; below the minimum, the insurer is treated by law as unable to pay its debts. The Authority can stop it selling new policies, put a manager in charge, or ask the court to wind it up.',
          'If a Hong Kong long-term insurer is wound up, the assets kept in its separate long-term funds are used for those policyholders first. The liquidator must keep the long-term business running, aiming to transfer it whole to another insurer, and may not sell new policies; the court can instead reduce the amounts of the contracts. A reduction means your policy continues, but pays less than it promised.',
          'Hong Kong has no general policyholder protection fund. The government has proposed one since 2011; its consultation conclusions chose the lowest of the three compensation limits offered, and the scheme is still at the drafting stage — not law (see figures). Until it exists, a Hong Kong policyholder of a failed life insurer relies on the separate funds, a transfer, and whatever the winding up pays. Only motor and employees’ compensation policies have their own insolvency schemes today.',
          'Canada / Alberta: federally regulated life insurers must keep a capital ratio above OSFI’s minimum, and OSFI expects them to stay above a higher supervisory target so it can step in early (see figures). If an insurer is wound up, federal law pays policyholders after the costs of the winding up and preferred creditors, and ahead of the insurer’s other creditors; the liquidator may move policies to another insurer with the court’s approval. Assuris then guarantees each policyholder keeps a set amount or a share of each benefit, whichever is higher. Alberta’s Insurance Act makes every licensed insurer of a designated class a member of the designated compensation association and sends an insolvent Alberta-incorporated insurer into the federal winding-up law.',
          'What this means for you: the protection limits apply per person and per policy at each insurer, and differ by product — a large death benefit, a cash value and a medical benefit each have their own limit, and a benefit above the limit can be cut. A capital ratio shows one company at one date; it is not a rating and not a promise. Keep your policy papers, know which company (not which agent or bank) is your insurer, and if you hold a large benefit, read what the protection rules would keep. Education, never advice.'
        ],
        deeper: [
          'Hong Kong’s capital rules are in the Insurance Ordinance (Cap. 41) and the Insurance (Valuation and Capital) Rules (Cap. 41R). The prescribed capital amount is built from risk modules (market, life insurance, general insurance, counterparty default and operational risk) under the rules; the minimum capital amount is a fixed share of it, and there is a money floor. Insurers incorporated outside Hong Kong (other than designated insurers) keep separate long-term funds for their Hong Kong branch business.',
          'The Hong Kong regulator does not publish insurers’ capital ratios in a form that can be read here: its statistics are on its own website, which refuses automated reading, and the government archive holds no capital file. The industry balance sheet shows the long-term funds’ net assets — a cushion, but not the risk-based capital measure.',
          'OSFI’s capital test (LICAT) compares available capital, plus some allowances, with a base solvency buffer computed from the insurer’s risks; the target level is calibrated, in OSFI’s words, to a severe one-in-a-hundred-year tail over one year. OSFI publishes each company’s ratio and its own industry total as open data; foreign insurers’ Canadian branches use a different test (LIMAT) and are left out here. Alberta also licenses insurers it incorporates itself; this page covers the federal test, which applies to the life insurers most Albertans buy from.',
          'Assuris covers policies issued in Canada by its member insurers to Canadian citizens and residents; benefits covered by another compensation scheme are excluded. It arranges for covered benefits to continue on substantially the same terms, usually through a transfer to another insurer. Future increases under the policy (dividends, interest, indexing) are applied to the protected amount after the failure.'
        ]
      },
      zh: {
        title: '如果保險公司出事，會點？',
        q: '保單係一個可以維持幾十年嘅承諾。如果保險公司出問題，背後有咩保住佢——我屋企實際可以攞返幾多？',
        gist: '承諾背後有兩層。第一層係資本規則：每個監管機構都要保險公司喺欠保單持有人嘅錢以上再持有一筆錢，並喺呢個緩衝用完之前好耐就出手。第二層係保險公司真係倒閉會點：法例將長期保單嘅基金留畀嗰批保單持有人，並盡量將保單轉去另一間保險公司，而唔係終止。香港暫時未有保單持有人保障基金——建議咗好多年，仍然未立法。加拿大有 Assuris，保險業嘅保障機構，保證保單持有人每項利益保留一個定額或者一個比例。兩地都將保單持有人排喺大部分其他債權人之前。呢啲都唔係揀或者放棄一間保險公司嘅理由：一個資本比率唔係評級。',
        body: [
          '用字：資本係保險公司喺欠保單持有人嘅錢以上持有嘅錢，令差嘅一年都唔會停止賠付。資本要求係監管機構准佢持有嘅最低數；資本比率將佢持有嘅同呢個要求比較。清盤係法庭終結一間倒閉公司、分配剩餘資產嘅程序。保障計劃（或者補償機構）係一個基金，代倒閉保險公司賠返部分佢畀唔到嘅錢畀保單持有人。',
          '香港：由 2024 年年中起，保險公司按風險為本資本制度運作——承擔風險越多，要持有嘅資本越多（見下面數據）。如果資本跌穿或者有機會跌穿訂明水平，保險業監管局可以要求佢交計劃恢復；跌穿最低水平，法例就當佢無力償債。監管局可以禁止佢賣新保單、委任經理人接管，或者向法庭申請清盤。',
          '如果香港一間長期業務保險公司清盤，佢獨立長期業務基金入面嘅資產先用嚟應付嗰批保單持有人。清盤人要繼續經營長期業務，目標係成盤轉讓畀另一間保險公司，唔可以賣新保單；法庭亦可以改為削減合約金額。削減即係你張單繼續有效，但賠得少過原本承諾。',
          '香港冇一般保單持有人保障基金。政府由 2011 年起建議設立；諮詢總結揀咗三個賠償上限之中最低嗰個，計劃仍然喺草擬階段——未立法（見下面數據）。喺計劃成立之前，倒閉人壽保險公司嘅香港保單持有人靠獨立基金、轉讓同清盤分到幾多。而家只有汽車同僱員補償保單有自己嘅無力償債計劃。',
          '加拿大／Alberta：聯邦監管嘅人壽保險公司要將資本比率保持喺 OSFI 最低要求以上，OSFI 仲期望佢哋高過一個更高嘅監管目標，方便提早出手（見下面數據）。如果保險公司清盤，聯邦法例喺清盤費用同優先債權人之後、保險公司其他債權人之前賠保單持有人；清盤人經法庭批准可以將保單轉去另一間保險公司。之後 Assuris 保證每個保單持有人每項利益保留一個定額或者一個比例，以較高者為準。Alberta 保險法令每間持牌經營指定類別保險嘅公司成為指定補償機構嘅成員，並將無力償債嘅 Alberta 註冊保險公司交由聯邦清盤法處理。',
          '對你嘅意思：保障上限按每人、每張單、每間保險公司計，而且逐種產品唔同——大額身故賠償、現金價值同醫療利益各有上限，超過上限嘅利益可以被削。資本比率只係顯示一間公司喺一個日子嘅情況；唔係評級，亦唔係承諾。保留好保單文件，知道你嘅保險公司係邊間（唔係邊個 agent 或者邊間銀行），如果你有大額利益，睇吓保障規則會保留幾多。教育，唔係建議。'
        ],
        deeper: [
          '香港嘅資本規則喺《保險業條例》（第 41 章）同《保險業（估值及資本）規則》（第 41R 章）。訂明資本額按規則由風險模組（市場、人壽保險、一般保險、交易對手違責同營運風險）計出；最低資本額係佢嘅固定比例，另外有一個金額下限。香港以外註冊嘅保險公司（指定保險人除外）為香港分行業務另設長期業務基金。',
          '香港監管機構冇以呢度讀得到嘅形式公布保險公司嘅資本比率：佢嘅統計喺自己網站，網站拒絕自動讀取，政府歷史檔案亦冇資本檔案。行業資產負債表列出長期業務基金嘅淨資產——係一個緩衝，但唔係風險為本嘅資本量度。',
          'OSFI 嘅資本測試（LICAT）將可用資本加若干准許額，同按保險公司風險計出嘅基本償付能力緩衝比較；目標水平按 OSFI 嘅講法，校準到一年內百年一遇嘅嚴重尾部情況。OSFI 以開放數據公布每間公司嘅比率同佢自己計嘅業界總數；外國保險公司嘅加拿大分行用另一個測試（LIMAT），呢度唔計。Alberta 亦會發牌畀喺 Alberta 註冊嘅保險公司；呢頁講聯邦測試，適用於大部分 Alberta 人光顧嘅人壽保險公司。',
          'Assuris 保障佢成員保險公司喺加拿大向加拿大公民同居民發出嘅保單；已受其他補償計劃保障嘅利益除外。佢會安排受保障利益以大致相同條款繼續，通常經轉讓畀另一間保險公司。保單之後嘅增加（紅利、利息、指數調整）喺倒閉之後按受保障金額計。'
        ]
      },
      figures: [
        { label: 'official', src: 'hkCap41',
          en: 'Hong Kong capital rules (Insurance (Valuation and Capital) Rules, Cap. 41R, r. 5; Insurance Ordinance, Cap. 41, ss. 10, 13AA): an insurer must at all times hold a capital base no less than each of its prescribed capital amount (set by its risks), its minimum capital amount — 50% of the prescribed capital amount — and HK$20,000,000. Below, or at risk of falling below, the prescribed capital amount: the Insurance Authority may require a plan to restore the insurer to a sound financial position (s. 35AA(2)). Below the minimum capital amount: a short-term financial scheme (s. 35AA(4)), and the insurer is deemed unable to pay its debts (s. 42), a ground for the Authority to petition for winding up (s. 44). Cap. 41 version of 16 Nov 2026 and Cap. 41R version of 24 Aug 2025, read 2026-12-09.',
          zh: '香港資本規則（《保險業（估值及資本）規則》第 41R 章第 5 條；《保險業條例》第 41 章第 10、13AA 條）：保險公司嘅資本基礎任何時候都唔可以少過以下每一項：訂明資本額（按風險計）、最低資本額——訂明資本額嘅 50%——同 HK$20,000,000。低於或者有機會低於訂明資本額：保險業監管局可以要求佢交計劃，令保險公司恢復穩健財政狀況（第 35AA(2) 條）。低於最低資本額：要交短期財務計劃（第 35AA(4) 條），而保險公司被當作無力償付債項（第 42 條），係監管局呈請清盤嘅理由（第 44 條）。第 41 章 2026 年 11 月 16 日版本、第 41R 章 2025 年 8 月 24 日版本，2026-12-09 讀取。' },
        { label: 'official', src: 'fstbRbc',
          en: 'Hong Kong introduced the risk-based capital regime for its insurance industry on 1 July 2024 (Financial Services and the Treasury Bureau); after a 2025 review, lower capital requirements for eligible infrastructure investment take effect from 31 December 2026. Read 2026-12-09.',
          zh: '香港喺 2024 年 7 月 1 日為保險業引入風險為本資本制度（財經事務及庫務局）；2025 年檢討之後，合資格基建投資嘅較低資本要求由 2026 年 12 月 31 日起生效。2026-12-09 讀取。' },
        { label: 'official', src: 'hkCap41',
          en: 'What happens to Hong Kong policies when an insurer fails (Cap. 41): the Authority may bar new business (s. 27) or put a Manager in charge of the insurer’s affairs (s. 35(2)(b)); in a winding up, assets of a separate long-term fund (kept by law under s. 21B) are available only for that fund’s liabilities (s. 45(2)); the liquidator must carry on the long-term business with a view to transferring it as a going concern to another insurer, and may not effect new contracts (s. 46(2)); the court may reduce the amount of the contracts (s. 46(5)), or do so instead of a winding-up order (s. 48). Read 2026-12-09.',
          zh: '香港保險公司出事時保單會點（第 41 章）：監管局可以禁止佢做新業務（第 27 條），或者委任經理人接管佢嘅事務（第 35(2)(b) 條）；清盤時，獨立長期業務基金（法例第 21B 條規定要設）嘅資產只可以用嚟應付嗰個基金嘅負債（第 45(2) 條）；清盤人要繼續經營長期業務，目標係以持續經營方式轉讓畀另一間保險公司，唔可以訂立新合約（第 46(2) 條）；法庭可以削減合約金額（第 46(5) 條），或者以此代替清盤令（第 48 條）。2026-12-09 讀取。' },
        { label: 'official', src: 'ppsConc',
          en: 'Hong Kong’s proposed Policy Holders’ Protection Scheme — NOT law: the consultation conclusions (28 Dec 2023) chose Option 1, a compensation limit of HK$1,000,000: 100% of the first HK$100,000 plus 80% of the rest, per policy for long-term policies; transfer of long-term policies to another insurer comes first. Computed by OpenInsurance from that formula, and equal to the government paper’s own worked figures: a claim of HK$500,000 would get HK$420,000; the HK$1,000,000 cap is reached at a claim of HK$1,225,000. Arithmetic on a proposal, not a promise.',
          zh: '香港建議中嘅保單持有人保障計劃——未立法：諮詢總結（2023 年 12 月 28 日）揀咗方案一，賠償上限 HK$1,000,000：首 HK$100,000 賠 100%，其餘賠 80%，長期保單按每張單計；優先將長期保單轉讓畀另一間保險公司。OpenInsurance 按呢條公式計算，同政府文件自己嘅例子一樣：HK$500,000 嘅申索會攞 HK$420,000；申索去到 HK$1,225,000 就到 HK$1,000,000 上限。係建議嘅算術，唔係承諾。' },
        { label: 'official', src: 'ppsPaper',
          en: 'The government’s consultation paper (30 Dec 2022): since the late 1990s Hong Kong has had 3 insurer insolvencies, all small-to-medium general insurers, and none of a long-term insurer; the scheme would be funded by levies on insurers starting at 0.07% of premiums of protected policies, with any additional levy after an insolvency capped at 1%, in a Long Term Fund and a General Fund; compensation would start on a “specified event” declared once winding up has begun. Read 2026-12-09.',
          zh: '政府諮詢文件（2022 年 12 月 30 日）：自 1990 年代後期，香港有 3 間保險公司無力償債，全部係中小型一般保險公司，冇長期業務保險公司；計劃會由向保險公司收取嘅徵費支付，由受保障保單保費嘅 0.07% 開始，無力償債後嘅額外徵費上限 1%，分長期業務基金同一般業務基金；清盤開始後宣布「指明事件」先開始賠償。2026-12-09 讀取。' },
        { label: 'official', src: 'pa2025',
          en: 'Status checked 2026-12-09: the 2025 Policy Address supplement lists the scheme as work still to do — “continue to take forward the legislative preparatory work for establishing a policy holders’ protection scheme” — and the Insurance Ordinance as consolidated to 16 Nov 2026 contains no such scheme. It is not law.',
          zh: '2026-12-09 查過嘅狀況：2025 年施政報告補篇將計劃列為仍要做嘅工作——「繼續推展設立保單持有人保障計劃嘅立法籌備工作」——而綜合至 2026 年 11 月 16 日嘅《保險業條例》冇呢個計劃。未立法。' },
        { label: 'official', src: 'iaFin',
          en: 'The cushion on Hong Kong’s balance sheet (from where the rest goes): at 31 December 2024 the long-term funds of all authorised insurers held net assets of HK$620,942 million — about 13 of every 100 dollars of their assets. Share computed by OpenInsurance. This is book net assets, not the risk-based capital ratio; unaudited, provisional.',
          zh: '香港資產負債表上嘅緩衝（見「保費其餘嘅錢去咗邊」）：2024 年 12 月 31 日，所有獲授權保險公司嘅長期業務基金淨資產 HK$620,942 million（百萬）——每 100 蚊資產大約 13 蚊。比例由 OpenInsurance 計算。呢個係賬面淨資產，唔係風險為本資本比率；未經審計、臨時數字。' },
        { label: 'official', src: 'osfiLicat',
          en: 'Canada’s life insurer capital test (OSFI, LICAT 2025, ss. 1.2, 1.5): insurers must keep at least a Total Ratio of 90% and a Core Ratio of 55%; OSFI’s supervisory targets are 100% (Total) and 70% (Core), cushions that let it step in early; a Canadian life company must also hold at least C$5,000,000 of available capital. The target level aims to align with a conditional tail expectation of 99% over one year. Read 2026-12-09.',
          zh: '加拿大人壽保險公司資本測試（OSFI，LICAT 2025，第 1.2、1.5 節）：保險公司嘅總比率（Total Ratio）最少要 90%、核心比率（Core Ratio）最少 55%；OSFI 嘅監管目標係 100%（總）同 70%（核心），係方便佢提早出手嘅緩衝；加拿大人壽保險公司亦要持有最少 C$5,000,000 可用資本。目標水平按一年內條件尾部期望值 99% 校準。2026-12-09 讀取。' },
        { label: 'official', src: 'osfiLcq',
          en: 'OSFI’s own industry total, “Total Canadian Life Companies”, fiscal Q4 2025: LICAT Total Ratio 135.86%, Core Ratio 105.86% — available capital C$156,801 million, surplus allowance C$35,758 million and eligible deposits C$5,001 million against a base solvency buffer of C$145,409 million (the ratio recomputed from these by OpenInsurance: 135.86). The 32 Canadian life companies reporting a ratio that quarter were all above the 100% supervisory target; the lowest was 123.85% (computed by OpenInsurance from the same file). Latest quarter in the file, fiscal Q3 2026: 134.22% Total, 105.5% Core. One ratio is not a rating; Alberta not split out; read 2026-12-09.',
          zh: 'OSFI 自己計嘅業界總數「Total Canadian Life Companies」，2025 財政年度第四季：LICAT 總比率 135.86%、核心比率 105.86%——可用資本 C$156,801 million、盈餘准許額 C$35,758 million 同合資格存款 C$5,001 million，對照基本償付能力緩衝 C$145,409 million（OpenInsurance 由呢啲數重新計出比率：135.86）。嗰季有報比率嘅 32 間加拿大人壽保險公司全部高過 100% 監管目標；最低係 123.85%（OpenInsurance 由同一檔案計算）。檔案最新一季，2026 財政年度第三季：總比率 134.22%、核心比率 105.5%。一個比率唔係評級；冇分拆 Alberta；2026-12-09 讀取。' },
        { label: 'official', src: 'scQfs',
          en: 'Statistics Canada (from where the rest goes): at the end of 2025 Canada’s life, health and medical insurers held total equity of C$138,708 million, about 11 of every 100 dollars of their assets. Share computed by OpenInsurance; book equity, not OSFI’s capital measure; Alberta not split out.',
          zh: '加拿大統計局（見「保費其餘嘅錢去咗邊」）：2025 年底，加拿大人壽、健康及醫療保險公司總權益 C$138,708 million，每 100 蚊資產大約 11 蚊。比例由 OpenInsurance 計算；係賬面權益，唔係 OSFI 嘅資本量度；冇分拆 Alberta。' },
        { label: 'official', src: 'assuris',
          en: 'Assuris, stating its own rules: if a member life and health insurer fails, the policyholder keeps up to C$1,000,000 or 90% of a death benefit, whichever is higher; C$250,000 or 90% of a health expense benefit; C$5,000 a month or 90% of a monthly income benefit; C$100,000 or 90% of a cash value, an accumulated value or a segregated fund guarantee. Assuris’s own examples: a C$750,000 death benefit is kept whole; a C$1,500,000 death benefit keeps C$1,350,000 (both recomputed by OpenInsurance from the rule). Read 2026-12-09.',
          zh: 'Assuris 講自己嘅規則：如果成員人壽及健康保險公司倒閉，保單持有人保留身故賠償最多 C$1,000,000 或者 90%，以較高者為準；醫療開支利益 C$250,000 或者 90%；每月收入利益每月 C$5,000 或者 90%；現金價值、累積價值或者分隔基金保證 C$100,000 或者 90%。Assuris 自己嘅例子：C$750,000 身故賠償全數保留；C$1,500,000 身故賠償保留 C$1,350,000（兩個都由 OpenInsurance 按規則重新計算）。2026-12-09 讀取。' },
        { label: 'official', src: 'assurisMoo',
          en: 'Assuris Memorandum of Operation (as amended and restated 20 May 2026), s. 3.02: the maximum protection is per covered person per policy, and applies separately to each member insurer; covered benefits are those under policies issued in Canada by a member to a Canadian citizen or resident (s. 2.01), and Assuris arranges for them to continue under substantially the same terms. Limits differ by product: read each benefit, not the policy as a whole.',
          zh: 'Assuris 運作備忘錄（2026 年 5 月 20 日修訂重述）第 3.02 條：最高保障按每個受保人、每張保單計，並逐間成員保險公司分開計；受保障利益係成員喺加拿大向加拿大公民或者居民發出嘅保單（第 2.01 條），Assuris 會安排佢哋以大致相同條款繼續。上限逐種產品唔同：要逐項利益睇，唔係睇成張單。' },
        { label: 'official', src: 'wura',
          en: 'Canada’s Winding-up and Restructuring Act, s. 161(1): when an insurer is wound up, claims are paid in this order — costs of liquidation; preferred creditors; then policyholders (for life and accident and sickness policies, claims already arisen and the value of the policies, or the price of transferring or reinsuring them); s. 161(2.1): other creditors of a life insurer are paid only after policyholders are paid in full. s. 162: the liquidator may, with the court’s approval and without the policyholders’ consent, transfer or reinsure all or part of the policies. Read 2026-12-09.',
          zh: '加拿大《清盤及重組法》第 161(1) 條：保險公司清盤時，申索按以下次序支付——清盤費用；優先債權人；然後係保單持有人（人壽同意外及疾病保單：已出現嘅申索同保單價值，或者轉讓或再保險嘅代價）；第 161(2.1) 條：人壽保險公司嘅其他債權人要等保單持有人全數獲付之後先獲付。第 162 條：清盤人經法庭批准，毋須保單持有人同意，可以轉讓或者再保險全部或部分保單。2026-12-09 讀取。' },
        { label: 'official', src: 'abActFail',
          en: 'Alberta Insurance Act: an Alberta-incorporated insurer that is insolvent under the federal Winding-up and Restructuring Act is outside the Act’s own voluntary liquidation process (s. 182); the Minister may appoint a provisional liquidator (s. 57) and enter into agreements with compensation associations (s. 817); once a regulation designates a compensation association for a class of insurance, every insurer licensed for that class is a member, bound by its memorandum of operation and liable for its levies (s. 819). Current as of 14 May 2026; read 2026-12-09.',
          zh: 'Alberta 保險法：按聯邦《清盤及重組法》無力償債嘅 Alberta 註冊保險公司，唔適用法例自己嘅自願清算程序（第 182 條）；部長可以委任臨時清盤人（第 57 條），並同補償機構訂立協議（第 817 條）；一旦規例為某類保險指定補償機構，每間持牌經營嗰類保險嘅公司都係成員，受佢嘅運作備忘錄約束，要繳佢嘅徵費（第 819 條）。現行至 2026 年 5 月 14 日；2026-12-09 讀取。' },
        { label: 'unverified',
          en: 'The capital ratios of Hong Kong’s insurers, one by one or as a market. Searched 2026-12-09: the Insurance Authority’s statistics are on ia.org.hk, which refuses automated reading (HTTP 403); data.gov.hk holds the IA’s premium, policy and payment tables and the industry balance sheet, but no capital-adequacy file. Insurers’ own public disclosures under the risk-based capital regime were not read here.',
          zh: '香港保險公司嘅資本比率，逐間或者全市場。2026-12-09 查過：保險業監管局嘅統計喺 ia.org.hk，網站拒絕自動讀取（HTTP 403）；data.gov.hk 有監管局嘅保費、保單同支付數據表同行業資產負債表，但冇資本充足檔案。呢度未讀保險公司按風險為本資本制度自己公開嘅資料。' }
      ]
    },
    {
      id: 'bonuses-promised-and-paid', jur: ['hk', 'ab'], checked: '2026-12-10',
      sources: [src('hsbcFr'), src('millimanFr'), src('aiaFr'), src('chubbFr'), src('icaDir'), src('icaPar'), src('osfiE16'), src('abActPar'), src('osfiLf2'), src('eqDsir'), src('eqDiv'), src('clFacts')],
      en: {
        title: 'Bonuses promised and paid: how much of the illustration comes true?',
        q: 'The adviser showed us a table where the policy grows large over the years. How much of that is guaranteed, and how much have insurers actually paid on policies like it?',
        gist: 'A savings-type (participating) policy has two parts: a guaranteed part the insurer must pay, and a non-guaranteed part — bonuses or dividends — that the insurer decides each year. The big numbers in the table at sale usually lean on the non-guaranteed part, worked out on the insurer’s own assumptions. In Hong Kong, insurers must publish each year how much of the illustrated non-guaranteed benefits they actually paid on past policies (the fulfilment ratio); most published ratios for policies that have run a few years are below the illustration, some are above, and they differ by product, currency and year of issue. In Canada the law lets directors declare dividends under a policy they set, the regulator requires the policyholder to be told dividends can be cut, and insurers publish the interest rate their dividend scale uses — which has fallen over decades — but no one publishes how much of the original illustrations was paid. Illustrations are not guarantees; past fulfilment is not a promise.',
        body: [
          'The words: a participating policy shares in the insurer’s results. Its guaranteed cash value is what the contract promises. Bonuses (Hong Kong: reversionary and terminal bonuses) or dividends (annual and terminal dividends) are extra amounts the insurer declares, depending on investment returns, claims, expenses and lapses — they can be higher or lower than shown. A benefit illustration is the table at sale: it shows what the policy would be worth if the insurer’s assumptions held. A fulfilment ratio compares what was actually declared or paid with what was illustrated for the same group of policies: 100 means paid as illustrated, below 100 means less.',
          'Hong Kong: the Insurance Authority’s guideline on underwriting long-term insurance requires insurers to publish fulfilment ratios for their participating products every year (read here as insurers and a consultancy state it, because the regulator’s own site refuses automated reading — see figures). One consultancy’s average of the ten largest insurers’ ratios fell after 2019. One large insurer’s own 2025 file shows most annual-dividend ratios for policies issued in 2019 or earlier below 100, a few above; another insurer’s older file shows the same plan paying differently by currency and year of issue (see figures).',
          'Read a fulfilment ratio with care. It covers only the non-guaranteed part, not the whole policy value, so a ratio above 100 does not mean the policy doubled. It pools many policies of one product, so your own policy can differ. Young policies often show 100 simply because little has been declared yet. Policies that lapsed drop out of some ratios. And one product’s ratio is not the company: the same insurer can pay well on one plan and poorly on another.',
          'Canada / Alberta: federal law lets the directors of a life insurer declare dividends on participating policies under a dividend policy they set, after the actuary reports on its fairness — declared, not owed. Alberta’s Insurance Act says the same for insurers it incorporates. OSFI’s guideline requires insurers to tell policyholders each year that dividends cannot be guaranteed and may be reduced, and names point-of-sale illustrations as part of what policyholders are led to expect (see figures).',
          'What Canadian insurers publish is the dividend scale interest rate — the investment rate their dividend scale assumes, smoothed over years — and the total paid. One insurer’s rate was lowered at fourteen of its twenty-nine yearly changes and raised once; a policy illustrated at an early scale would have paid less than its illustration if the scale had stayed at that level. A scale rate is one input, not the dividend, and no regulator or insurer checked here publishes illustrated-against-paid for Canadian policies (see figures).',
          'What this means for you: read the guaranteed column first and ask whether the policy still makes sense on that alone. Treat the non-guaranteed column as one possible path. Before buying, look up the insurer’s published fulfilment ratios for that product (Hong Kong) or its dividend scale history (Canada), across all years of issue, not one good row. Past fulfilment is not a promise, one product’s ratio is not the company, and an illustration is not a guarantee. Education, never advice.'
        ],
        deeper: [
          'How Hong Kong insurers define the ratio (their published notes): for annual dividends, accumulated dividends and interest actually credited against the amounts illustrated at sale, for the policies in force; for reversionary bonuses, the bonuses declared against those illustrated; for terminal dividends and bonuses, the amounts actually paid on policies that ended in the year against those illustrated. Ratios are shown by product series and year of issue, rounded, for products with new policies issued since 2010. Some insurers also publish a total ratio that includes the guaranteed part.',
          'Why ratios moved: insurers set illustrations with their own long-term investment assumptions; when returns on bonds and Hong Kong shares fell short, declarations fell below the illustrations. A consultancy reports that caps on the rates insurers may use in illustrations took effect in 2025, which may raise future ratios simply by lowering what is illustrated — a higher ratio then would not mean more money.',
          'Canada’s participating accounts are kept separate from the insurer’s other business, and the actuary must report on the fairness of how income and expenses are allocated to them and of each proposed dividend. OSFI also asks insurers to publish the current and the five-, ten- and twenty-year average dividend scale interest rate in their annual disclosure.',
          'Market-wide, Canada’s life insurers report the dividends and experience refunds they pay each year, by province, to OSFI; that line includes group-insurance refunds, so it shows scale, not what participating policyholders were promised.'
        ]
      },
      zh: {
        title: '紅利承諾同實際派發：銷售時嘅預期有幾多真係兌現？',
        q: '顧問畀我哋睇一張表，張單年年大好多。當中有幾多係保證？保險公司喺類似嘅保單實際派咗幾多？',
        gist: '儲蓄型（分紅）保單有兩部分：保險公司一定要畀嘅保證部分，同保險公司每年決定嘅非保證部分——紅利或者分紅。銷售時張表入面嘅大數，通常靠非保證部分，按保險公司自己嘅假設計出嚟。香港保險公司每年要公布以往保單實際派咗銷售時預期嘅非保證利益幾多（分紅實現率）；生效咗幾年嘅保單，公布嘅實現率大部分低過預期，有啲高過，而且逐個產品、逐種貨幣、逐個發單年度唔同。加拿大法例准董事按佢哋自己定嘅政策宣布分紅，監管機構要求話畀保單持有人知分紅可以減，保險公司公布佢哋分紅表用嘅利率——幾十年嚟跌咗——但冇人公布當初嘅預期有幾多真係派咗。預期唔係保證；以往嘅實現率唔係承諾。',
        body: [
          '用字：分紅保單分享保險公司嘅業績。保證現金價值係合約承諾嘅數。紅利（香港：復歸紅利同終期紅利）或者分紅（週年分紅同終期分紅）係保險公司宣布嘅額外金額，視乎投資回報、索償、開支同斷供——可以高過或者低過張表顯示。利益說明係銷售時嗰張表：顯示如果保險公司嘅假設成立，張單會值幾多。分紅實現率將同一批保單實際宣布或者派發嘅，同預期嘅比較：100 即係照預期派，低過 100 即係少咗。',
          '香港：保險業監管局嘅長期保險業務承保指引要求保險公司每年公布分紅產品嘅實現率（呢度經保險公司同一間顧問公司嘅講法讀，因為監管局網站拒絕自動讀取——見下面數據）。一間顧問公司將十大保險公司嘅實現率平均，2019 年之後跌咗。一間大保險公司自己 2025 年嘅檔案顯示，2019 年或者之前發出嘅保單，大部分週年分紅實現率低過 100，少數高過；另一間保險公司較舊嘅檔案顯示，同一個計劃按貨幣同發單年度派得唔同（見下面數據）。',
          '睇實現率要小心。佢只計非保證部分，唔係成張單嘅價值，所以實現率高過 100 唔代表張單翻倍。佢將一個產品好多張單合埋計，你自己張單可以唔同。新保單好多時顯示 100，只係因為未宣布到幾多。斷咗嘅保單喺部分實現率入面唔計。仲有，一個產品嘅實現率唔代表間公司：同一間保險公司可以喺一個計劃派得好，另一個計劃派得差。',
          '加拿大／Alberta：聯邦法例准人壽保險公司董事喺精算師報告公平性之後，按佢哋自己定嘅分紅政策宣布分紅保單嘅分紅——係宣布，唔係欠落。Alberta 保險法對喺 Alberta 註冊嘅保險公司講法一樣。OSFI 嘅指引要求保險公司每年話畀保單持有人知分紅唔能夠保證、可以減少，並指出銷售時嘅說明係保單持有人預期嘅來源之一（見下面數據）。',
          '加拿大保險公司公布嘅係分紅表利率——佢哋分紅表假設嘅投資回報率，經多年平滑——同埋總共派咗幾多。一間保險公司二十九次轉年入面有十四次減利率、一次加；按早年分紅表做嘅說明，如果分紅表維持喺嗰個水平，實際就會派少過說明。分紅表利率只係其中一個因素，唔係分紅本身；呢度查過嘅監管機構同保險公司，都冇公布加拿大保單預期對照實際派發（見下面數據）。',
          '對你嘅意思：先睇保證嗰欄，問自己單靠嗰欄張單仲啱唔啱。非保證嗰欄當係其中一個可能。買之前，搵保險公司公布嗰個產品嘅實現率（香港）或者分紅表歷史（加拿大），睇晒所有發單年度，唔好淨係睇一行好嘅。以往嘅實現率唔係承諾，一個產品嘅實現率唔代表間公司，利益說明唔係保證。教育，唔係建議。'
        ],
        deeper: [
          '香港保險公司點樣定義實現率（佢哋公布嘅註釋）：週年分紅，係有效保單實際累積嘅分紅同利息，對照銷售時預期嘅金額；復歸紅利，係宣布嘅紅利對照預期；終期分紅同紅利，係年內終止嘅保單實際派發嘅金額對照預期。實現率按產品系列同發單年度列出，四捨五入，涵蓋 2010 年起有新保單嘅產品。有啲保險公司亦公布包括保證部分嘅總實現率。',
          '點解實現率會變：保險公司用自己嘅長期投資假設做說明；債券同香港股票回報唔夠，宣布嘅金額就低過說明。一間顧問公司報道，限制說明可用利率嘅上限喺 2025 年生效，將來嘅實現率可能單純因為預期數調低而上升——到時實現率高咗，唔代表錢多咗。',
          '加拿大嘅分紅賬戶同保險公司其他業務分開，精算師要報告收入同開支分配畀佢哋是否公平，同每次建議嘅分紅是否公平。OSFI 亦要求保險公司喺年度披露公布今年同五年、十年、二十年平均分紅表利率。',
          '全市場方面，加拿大人壽保險公司每年按省份向 OSFI 申報派出嘅分紅同經驗退款；嗰行包括團體保險退款，所以只顯示規模，唔係分紅保單持有人當初獲承諾幾多。'
        ]
      },
      figures: [
        { label: 'reported', src: 'hsbcFr',
          en: 'Hong Kong rule, as an insurer states it (HSBC Life’s leaflet; the Insurance Authority’s own site refuses automated reading, HTTP 403): under the IA’s Guidance Note on Underwriting Long Term Insurance Business (other than Class C Business) (GL16), “insurance companies are required to disclose the annual fulfillment ratios of all their participating products as indications of past performance”. The leaflet’s own warning: the non-guaranteed benefits on a proposal are projections, and the actual amounts paid can be higher or lower. Read 2026-12-10.',
          zh: '香港規則，按一間保險公司嘅講法（滙豐人壽單張；保險業監管局網站拒絕自動讀取，HTTP 403）：根據監管局《承保長期保險業務（C 類業務除外）指引》（GL16），保險公司須披露所有分紅產品每年嘅分紅實現率，作為過往表現嘅指標（原文：“insurance companies are required to disclose the annual fulfillment ratios of all their participating products as indications of past performance”）。單張自己嘅提醒：建議書上嘅非保證利益係預測，實際派發可以高過或者低過。2026-12-10 讀取。' },
        { label: 'reported', src: 'millimanFr',
          en: 'Milliman (an actuarial consultancy), The Milliman Fulfillment Ratio Index, 1 May 2026: since January 2017 Hong Kong life insurers have been required by the Insurance Authority to publish fulfilment ratios for their participating products every year (GL16). Its index — a simple average of the ratios published by the 10 largest life insurers (more than 85% of in-force premiums in 2024) — rose to 95% in 2019 and has fallen since: 90% in 2023, 89% in 2024. Caps on the rates insurers may use in participating illustrations took effect on 1 July 2025, in its account. An average of averages, not any one policy; past fulfilment is not a promise.',
          zh: 'Milliman（精算顧問公司），《Milliman 分紅實現率指數》，2026 年 5 月 1 日：由 2017 年 1 月起，保險業監管局要求香港人壽保險公司每年公布分紅產品嘅實現率（GL16）。佢嘅指數——10 間最大人壽保險公司公布嘅實現率簡單平均（2024 年佔有效保費超過 85%）——2019 年升到 95%，之後回落：2023 年 90%、2024 年 89%。按佢嘅講法，分紅產品說明可用利率嘅上限由 2025 年 7 月 1 日起生效。係平均數嘅平均，唔係任何一張單；以往嘅實現率唔係承諾。' },
        { label: 'market', src: 'aiaFr',
          en: 'AIA Hong Kong’s own fulfilment ratios for annual dividends, reporting year 2025 (the data file its page reads, read 2026-12-10): 81 product series listed, 56 with annual dividends. Of the 167 ratios for policies issued in 2019 or earlier (six years or more in force), 145 are below 100%, 4 at 100% and 18 above; the lowest 61%, the middle one 82%, the highest 125% (counted by OpenInsurance from the file: every product and currency, each ratio counted once, unweighted). All issue years: 240 ratios, 158 below 100%, 44 at 100%, 38 above. Three rows exactly as printed, policies issued 2024, 2023 … 2015, before 2015 — Spring Income Insurance Plan: 100%, 100%, 100%, 100%, 98%, 95%, 95%, 95%, 94%, 94%, 94%; Golden Years Income Insurance Plan: 100%, 100%, 100%, 111%, 99%, 83%, 83%, 84%, 85%, 85%, 77%; Excel Graded Premium Whole Life AP: Closed to sales, Closed to sales, N.A., 112%, 125%, 125%, 125%, 124%, 122%, 119%, 112%. AIA’s own note: the ratios are calculated on aggregate level and may not represent the situation of each individual participating policy. One company, one year; one product’s ratio is not the company.',
          zh: '友邦香港自己公布嘅週年分紅實現率，申報年度 2025（佢網頁讀取嘅數據檔，2026-12-10 讀取）：列出 81 個產品系列，56 個有週年分紅。2019 年或者之前發出嘅保單（生效六年或以上）共 167 個實現率：145 個低過 100%、4 個等於 100%、18 個高過；最低 61%、中間 82%、最高 125%（OpenInsurance 由檔案點算：所有產品同貨幣，每個實現率計一次，冇加權）。所有發單年度：240 個實現率，158 個低過 100%、44 個等於 100%、38 個高過。三行照印，2024、2023……2015 年發出、2015 年之前——「活出精彩」入息保險計劃：100%、100%、100%、100%、98%、95%、95%、95%、94%、94%、94%；「年金寶」入息保險計劃：100%、100%、100%、111%、99%、83%、83%、84%、85%、85%、77%；「才雋之寶」終身壽險連額外保障計劃：已停售、已停售、N.A.、112%、125%、125%、125%、124%、122%、119%、112%。友邦自己嘅註釋：實現率按所有相關保單合計，未必反映每張分紅保單嘅情況。一間公司、一年；一個產品嘅實現率唔代表間公司。' },
        { label: 'market', src: 'chubbFr',
          en: 'Chubb Life Hong Kong’s own historical fulfilment ratios for accumulated dividends and interest, reporting year 2022 (PDF dated 31 March 2023), policies effective 2021, 2020 … 2012, then on or before 2011 — Custom Whole Life, HK$ policies: N/A, N/A, 100%, 99%, 99%, 99%, 86%, 86%, 88%, 87%, 88%; US$ policies: 100%, 99%, 99%, 99%, 99%, 99%, 96%, 96%, 97%, 97%, 97%. Flexi Savings, HK$ policies: 100%, 65%, 64%, 66%, 67%, 73%, 76%, 61%, 61%, 63%, 69%; US$ policies: 100%, 99%, 99%, 99%, 95%, 85%, 82%, 75%, 78%, 80%, 84%. The same plan paid differently by currency and year of issue. Chubb’s own words: historical fulfillment ratios should not be taken as indicator of future performance. Its newer editions are drawn on its site by script and could not be read here; this is the latest edition readable as a file. One company, one year.',
          zh: '安達人壽香港自己公布嘅累積分紅及利息歷史實現率，申報年度 2022（PDF，2023 年 3 月 31 日），2021、2020……2012 年生效、2011 年或之前生效嘅保單——Custom Whole Life，港元保單：N/A、N/A、100%、99%、99%、99%、86%、86%、88%、87%、88%；美元保單：100%、99%、99%、99%、99%、99%、96%、96%、97%、97%、97%。Flexi Savings，港元保單：100%、65%、64%、66%、67%、73%、76%、61%、61%、63%、69%；美元保單：100%、99%、99%、99%、95%、85%、82%、75%、78%、80%、84%。同一個計劃，按貨幣同發單年度派得唔同。安達自己嘅講法：歷史實現率唔應該當係將來表現嘅指標。較新嘅版本喺佢網站由程式畫出，呢度讀唔到；呢份係讀得到嘅最新檔案。一間公司、一年。' },
        { label: 'unverified',
          en: 'The Insurance Authority’s own text of the fulfilment-ratio rule (GL16 and its notes on how to calculate and show the ratios), and any market-wide fulfilment ratio published by the Authority or the government. Searched 2026-12-10: ia.org.hk refuses automated reading (HTTP 403); data.gov.hk lists no fulfilment-ratio or dividend dataset. The only market-wide figure found is a consultancy’s average (above, reported).',
          zh: '保險業監管局自己嘅實現率規則原文（GL16 同計算及展示實現率嘅註釋），同監管局或者政府公布嘅全市場實現率。2026-12-10 查過：ia.org.hk 拒絕自動讀取（HTTP 403）；data.gov.hk 冇實現率或者分紅數據集。搵到嘅全市場數字只有一間顧問公司嘅平均（見上，轉述）。' },
        { label: 'official', src: 'icaDir',
          en: 'Insurance Companies Act (Canada), s. 165(2)(e): the directors of a life company with participating policies must establish “a policy for determining the dividends and bonuses to be paid to the participating policyholders” before it issues any; the actuary must report on that policy’s fairness to participating policyholders, and at least once each financial year on its continuing fairness. Current to 29 Nov 2026.',
          zh: '加拿大《保險公司法》第 165(2)(e) 條：發分紅保單嘅人壽保險公司董事，要喺發出分紅保單之前訂立「決定派畀分紅保單持有人嘅分紅同紅利嘅政策」（原文：“a policy for determining the dividends and bonuses to be paid to the participating policyholders”）；精算師要報告呢個政策對分紅保單持有人是否公平，並每個財政年度最少一次報告佢是否持續公平。現行至 2026 年 11 月 29 日。' },
        { label: 'official', src: 'icaPar',
          en: 'Insurance Companies Act (Canada), s. 464(1): the directors “may declare, and the company may pay or otherwise satisfy, a dividend, bonus or other benefit on those policies in accordance with its dividend or bonus policy”; s. 464(2): the actuary reports in writing on the fairness to participating policyholders of a proposed dividend, and the directors must consider it before declaring. Sections 456–460 keep participating accounts separate and require the actuary’s opinion that income and expenses are allocated to them fairly. “May”: a dividend is declared, not owed. Current to 29 Nov 2026.',
          zh: '加拿大《保險公司法》第 464(1) 條：董事「可以宣布，而公司可以按其分紅或紅利政策，就嗰啲保單支付或者以其他方式履行分紅、紅利或其他利益」（原文：“may declare, and the company may pay or otherwise satisfy, a dividend, bonus or other benefit on those policies in accordance with its dividend or bonus policy”）；第 464(2) 條：精算師要以書面報告建議嘅分紅對分紅保單持有人是否公平（fairness to participating policyholders），董事宣布之前要考慮。第 456–460 條將分紅賬戶分開，並要精算師認為收入同開支分配公平。「可以」：分紅係宣布，唔係欠落。現行至 2026 年 11 月 29 日。' },
        { label: 'official', src: 'osfiE16',
          en: 'OSFI Guideline E-16 (18 Jan 2023): the insurer’s annual statement to participating policyholders should be clear that “since actual levels of experience cannot be known in advance, dividends cannot be guaranteed”, and that experience can deteriorate so that dividends may be reduced; policyholders’ reasonable expectations arise in part from information given at the point of sale, “such as policy dividend and investment performance illustrations”. Insurers must disclose the current year’s and the 5-, 10- and 20-year average dividend scale interest rate.',
          zh: 'OSFI 指引 E-16（2023 年 1 月 18 日）：保險公司每年畀分紅保單持有人嘅說明要清楚講明，由於實際經驗事前唔能夠知道，分紅唔能夠保證（原文：“dividends cannot be guaranteed”），經驗可以轉差，所以分紅可以減少（“dividends may be reduced”）；保單持有人嘅合理預期部分來自銷售時提供嘅資料，例如保單分紅同投資表現說明（“policy dividend and investment performance illustrations”）。保險公司要披露今年同 5、10、20 年平均分紅表利率。' },
        { label: 'official', src: 'abActPar',
          en: 'Alberta Insurance Act, s. 300(1): the directors of an Alberta-incorporated company that issues participating policies “may declare, and the company may pay or otherwise satisfy” a dividend, bonus or other benefit in accordance with its dividend or bonus policy; s. 300(2): before declaring, they must consider the actuary’s written report on whether it is in accordance with that policy. Current as of 14 May 2026.',
          zh: 'Alberta 保險法第 300(1) 條：喺 Alberta 註冊、有發分紅保單嘅公司，董事可以宣布，而公司可以按其分紅或紅利政策支付或者以其他方式履行分紅、紅利或其他利益（原文：“may declare, and the company may pay or otherwise satisfy”）；第 300(2) 條：宣布之前要考慮精算師書面報告，睇是否符合嗰個政策。現行至 2026 年 5 月 14 日。' },
        { label: 'official', src: 'osfiLf2',
          en: 'OSFI’s LF2 open data, Total Canadian Life Companies, “Policyholder/Certificateholder Dividends and Experience Rating Refunds – Direct”, fiscal year to Q4: 2025 C$5,026 million in total, C$5,002 million in Canada, of which Alberta C$606 million (about 12 of every 100 dollars paid in Canada, computed by OpenInsurance); 2024 C$4,842 million (Alberta C$558 million); 2023 C$4,629 million (Alberta C$437 million). The line includes group experience refunds, so it is not participating dividends alone, and it says what was paid, not what was illustrated. Read 2026-12-10.',
          zh: 'OSFI LF2 開放數據，加拿大人壽保險公司總數，「保單／證書持有人分紅及經驗退款——直接業務」，財政年度至第四季：2025 年總共 C$5,026 million，加拿大境內 C$5,002 million，其中 Alberta C$606 million（加拿大境內每 100 蚊大約 12 蚊，OpenInsurance 計算）；2024 年 C$4,842 million（Alberta C$558 million）；2023 年 C$4,629 million（Alberta C$437 million）。呢行包括團體經驗退款，所以唔止分紅保單嘅分紅，而且只講派咗幾多，唔講當初預期幾多。2026-12-10 讀取。' },
        { label: 'market', src: 'eqDsir',
          en: 'Equitable Life of Canada’s own dividend scale interest rate (form 1505, 2021/02/10), as at 31 December each year, 1991 to 2020: 11.3%, 10.7%, 10.7%, 10.2%, 10.2%, 9.6%, 10.0%, 9.1%, 8.8%, 8.8%, 8.8%, 8.8%, 8.4%, 8.2%, 8.2%, 7.9%, 7.9%, 7.9%, 7.4%, 7.1%, 7.1%, 6.8%, 6.8%, 6.8%, 6.8%, 6.5%, 6.5%, 6.4%, 6.2%, 6.2% — lowered in 14 of the 29 changes of year, raised in 1 (counted by OpenInsurance). Its own words: dividends are not guaranteed and are paid at the sole discretion of the Board of Directors; the rate is just one factor used to determine dividends. One company.',
          zh: 'Equitable Life of Canada 自己嘅分紅表利率（表格 1505，2021/02/10），每年 12 月 31 日，1991 至 2020 年：11.3%、10.7%、10.7%、10.2%、10.2%、9.6%、10.0%、9.1%、8.8%、8.8%、8.8%、8.8%、8.4%、8.2%、8.2%、7.9%、7.9%、7.9%、7.4%、7.1%、7.1%、6.8%、6.8%、6.8%、6.8%、6.5%、6.5%、6.4%、6.2%、6.2%——29 次轉年入面 14 次調低、1 次調高（OpenInsurance 點算）。佢自己嘅講法：分紅唔保證，由董事會全權決定；利率只係決定分紅嘅其中一個因素。一間公司。' },
        { label: 'market', src: 'eqDiv',
          en: 'Equitable Life of Canada’s dividend page (read 2026-12-10): the dividend scale interest rate will stay at 6.40% for 1 July 2026 to 30 June 2027. On illustrations, in its own words: the illustration given when the policy was bought “was not a projection or an estimate of future performance” — it shows how the policy would do if the dividend scale in the illustration stayed the same for the life of the policy. One company.',
          zh: 'Equitable Life of Canada 分紅網頁（2026-12-10 讀取）：2026 年 7 月 1 日至 2027 年 6 月 30 日嘅分紅表利率維持 6.40%。講到利益說明，佢自己咁講：買單時嘅說明「唔係對將來表現嘅預測或者估計」（原文：“was not a projection or an estimate of future performance”）——只係顯示如果說明入面嘅分紅表成張單嘅年期都唔變，張單會點。一間公司。' },
        { label: 'market', src: 'clFacts',
          en: 'Canada Life’s own 2025 participating financial facts: dividend scale interest rate for in-force policies 5.75% in 2025; averages 5.42% over 5 years, 5.44% over 10, 6.31% over 20, 7.10% over 30 and 8.59% over 60 years (1966–2025); the rate for new policies issued after 1 Jan 2020 rises from 5.75% to 6.00% from 1 July 2026; C$1.8 billion of participating policyowner dividends distributed in 2025. Its own words: dividends are not guaranteed. One company.',
          zh: 'Canada Life 自己嘅 2025 年分紅財務資料：有效保單分紅表利率 2025 年 5.75%；5 年平均 5.42%、10 年 5.44%、20 年 6.31%、30 年 7.10%、60 年（1966–2025）8.59%；2020 年 1 月 1 日後發出嘅新保單，利率由 2026 年 7 月 1 日起由 5.75% 升到 6.00%；2025 年派出分紅保單持有人分紅 C$1.8 billion。佢自己嘅講法：分紅唔保證。一間公司。' },
        { label: 'unverified',
          en: 'How much of the dividends illustrated at sale Canadian or Alberta participating policies were actually paid. Searched 2026-12-10: the Insurance Companies Act, OSFI Guideline E-16, OSFI’s LF2 open data, Statistics Canada table 33-10-0227-01 and three insurers’ dividend pages — none publishes illustrated against paid; insurers publish the scale interest rate and the total paid, which are not the same thing.',
          zh: '加拿大或者 Alberta 分紅保單，銷售時預期嘅分紅實際派咗幾多。2026-12-10 查過：《保險公司法》、OSFI 指引 E-16、OSFI LF2 開放數據、加拿大統計局 33-10-0227-01 表同三間保險公司嘅分紅網頁——都冇公布預期對照實際；保險公司公布分紅表利率同總派發，兩樣都唔係同一回事。' }
      ]
    },
    {
      id: 'switching-policies', jur: ['hk', 'ab'], checked: '2026-12-10',
      sources: [src('hsbcRepl'), src('hkmaRepl'), src('chubbGtps'), src('hklWp'), src('icbAr'), src('abRepl'), src('abReplDecl'), src('abForm'), src('abFpr'), src('abAct'), src('empireSol100'), src('olhiAr')],
      en: {
        title: 'Switching policies: what replacing one policy with another costs',
        q: 'Someone says our old policy is out of date and we should cancel it and buy a better new one. What do we give up if we switch?',
        gist: 'Replacing a life policy means ending (or cutting) the old one and starting a new one, and the costs land at the start. You give up what the old policy has built — cash value, bonuses or dividends on the way, years already counted towards its waiting periods and its contest window — and the new policy starts its own: new set-up costs and commission, new early surrender charges, a new wait before its guaranteed value catches up with what you pay, new waiting periods, and a price set at your age and health today. Both places make the seller explain this on a signed form before you apply, and both give you a short window to cancel the new policy for a refund. Switching is sometimes right; the costs are real and front-loaded. Education, never advice.',
        body: [
          'The words: a replacement is buying a new life policy while the old one is surrendered, lapsed, made paid-up, borrowed against heavily or otherwise cut. Both places define it widely — a heavy policy loan or stopping premiums counts, not only cancelling. Internal switches, to a new policy at the same insurer, count too.',
          'What the old policy has already built and you give up: its cash value beyond what surrender pays (early on, often far less than you paid in, and sometimes nothing), bonuses or dividends that may be close to being declared, the years already run on its suicide and contest periods, its waiting periods already served, and riders or guarantees (guaranteed insurability, a fixed premium) the new one may not offer at your age and health.',
          'What the new policy starts again: its own set-up costs, a large share of the first premiums going to the insurer’s costs and the seller’s commission; its own early surrender charges; its own wait before the guaranteed cash value reaches the premiums paid; a new contest window during which an innocent mistake on the application can let the insurer avoid the policy; new waiting periods for illness and medical benefits; and a premium priced on your age and health now (see figures).',
          'Hong Kong: the Insurance Authority’s guideline on policy replacement (GL27) makes the seller assess whether switching is in your best interests, counting what the old policy loses, and go through a signed Important Facts Statement – Policy Replacement with you. The banking regulator expects banks that sell insurance to look back over the past year for signs a switch is under way. You can cancel a new policy within the cooling-off period for a refund (less any market value adjustment) — read here as the Authority’s leaflet and form are reprinted by an insurer, because the Authority’s own site refuses automated reading (see figures).',
          'Alberta: a regulation forbids an agent or insurer to urge or recommend a switch that would hurt the policyholder, tells an agent who sees a policy needs changing to try first to change it with the same insurer so its values carry over, and requires a signed replacement declaration before the application. You can withdraw a replacement application in writing within a set number of days of signing, and rescind any new life policy within a set number of days of receiving it, for a refund (see figures). The Insurance Act’s two-year contest window runs per contract, so a new policy starts its own.',
          'What this means for you: before agreeing to a switch, ask the old insurer what you would give up, ask the seller for the signed comparison the law requires, and consider changing or adding to the policy you have instead. Do not cancel the old policy until the new one is in force and you have accepted it. Switching is sometimes right — a policy that no longer fits, an unaffordable premium, cover that is missing — but the costs are real and front-loaded, and the person proposing the switch may be paid for it. Education, never advice.'
        ],
        deeper: [
          'Why the costs come first: insurers recover what they paid to set up and sell a policy over many years, so early surrender values are low and charges high. Each new policy restarts that recovery. Two policies bought one after the other pay set-up costs twice; one policy kept pays them once.',
          'Why the seller’s incentive matters: a new policy pays new commission, and the forms in both places name it among the new costs. The Hong Kong leaflet says in its own words that the person urging a switch may have a conflict of interest and that the existing insurer can give a balanced view; the Alberta declaration says to ask any agent, broker or an independent person for help.',
          'The refund windows are not the same thing: a cooling-off or rescission period lets you cancel the new policy, but it does not bring back an old policy already surrendered. That is why both places tell you not to cancel the old one until the new one is in force.',
          'How often people switch, and how often a switch goes wrong, is not published in either place in a form read here — see figures for what was searched.'
        ]
      },
      zh: {
        title: '轉保：用一張新單換走舊單要付出咩代價',
        q: '有人話我哋張舊單過時，叫我哋退咗佢買過一張更好嘅新單。轉保會失去啲咩？',
        gist: '轉保即係終止（或者削減）舊單、開一張新單，而代價集中喺開頭。你會失去舊單已經累積嘅嘢——現金價值、就快宣布嘅紅利或分紅、已經計咗入等候期同抗辯期嘅年份——而新單由頭計過：新嘅開單成本同佣金、新嘅早期退保費用、要再等保證價值追返已供保費、新嘅等候期，同埋按你今日年紀同健康定嘅保費。兩地都要求賣單嘅人喺你申請之前，用一張要簽名嘅表格講清楚呢啲，兩地亦都畀你一段短時間取消新單攞返錢。轉保有時係啱嘅；但代價係真嘅，而且集中喺開頭。教育，唔係建議。',
        body: [
          '用字：轉保即係買一張新人壽保單，同時退保、斷供、轉做減額繳清、大額借貸或者用其他方式削減舊單。兩地嘅定義都好闊——大額保單貸款或者停供都計，唔止取消。喺同一間保險公司轉新單，一樣計。',
          '舊單已經累積、你會失去嘅：退保攞到之外嘅現金價值（頭幾年往往遠少過已供，有時係零）、可能就快宣布嘅紅利或分紅、自殺條款同抗辯期已經行咗嘅年份、已經等完嘅等候期，同埋新單按你而家年紀同健康未必再提供嘅附加保障或者保證（保證可保性、固定保費）。',
          '新單由頭計過嘅：佢自己嘅開單成本，頭幾年保費好大部分用嚟支付保險公司成本同賣單嘅人嘅佣金；佢自己嘅早期退保費用；佢自己要等幾耐保證現金價值先追返已供保費；新嘅抗辯期，期內申請表上一個無心之失都可以令保險公司撤銷保單；疾病同醫療保障嘅新等候期；同埋按你而家年紀同健康定價嘅保費（見下面數據）。',
          '香港：保險業監管局嘅轉保指引（GL27）要求賣單嘅人評估轉保係咪符合你最佳利益，計埋舊單會失去嘅，並同你逐項過一份要簽名嘅《重要資料聲明書——轉保》。銀行監管機構要求賣保險嘅銀行翻查過去一年嘅紀錄，睇有冇轉保跡象。你可以喺冷靜期內取消新單攞返保費（扣除適用嘅市值調整）——呢度經一間保險公司轉印監管局嘅單張同表格讀取，因為監管局網站拒絕自動讀取（見下面數據）。',
          'Alberta：規例禁止 agent 或者保險公司慫恿或者建議會損害保單持有人嘅轉保；agent 見到保單要改，要先試下喺同一間保險公司改，等價值可以轉過去；申請之前要簽一份轉保聲明。你可以喺簽聲明之後指定日數內書面撤回轉保申請，亦可以喺收到任何新人壽保單之後指定日數內撤銷，攞返保費（見下面數據）。保險法嘅兩年抗辯期按每份合約計，所以新單由頭計過。',
          '對你嘅意思：答應轉保之前，問舊保險公司你會失去啲咩，問賣單嘅人攞法例要求嘅簽名比較，並考慮改動或者加強你現有嗰張單。新單未生效、你未接受之前，唔好取消舊單。轉保有時係啱嘅——張單唔再適合、保費負擔唔起、缺少保障——但代價係真嘅，而且集中喺開頭，而建議你轉保嘅人可能因此收錢。教育，唔係建議。'
        ],
        deeper: [
          '點解代價喺開頭：保險公司開單同賣單嘅成本要好多年先收得返，所以早期退保價值低、費用高。每張新單都由頭再收過。一張接一張買，開單成本畀兩次；留住一張，只畀一次。',
          '點解賣單嘅人嘅誘因重要：新單有新佣金，兩地嘅表格都將佢列入新成本。香港單張用自己嘅字講明，慫恿你轉保嘅人可能有利益衝突，現有保險公司可以畀平衡嘅意見；Alberta 聲明叫你搵任何 agent、經紀或者獨立人士幫手。',
          '退款期唔係同一回事：冷靜期或者撤銷期畀你取消新單，但已經退咗嘅舊單唔會返嚟。所以兩地都叫你新單生效之前唔好取消舊單。',
          '幾多人轉保、幾多次轉保出事，兩地都冇以呢度讀到嘅形式公布——查過啲咩，見下面數據。'
        ]
      },
      figures: [
        { label: 'reported', src: 'hsbcRepl',
          en: 'Hong Kong, the Insurance Authority’s leaflet “Life Insurance Policy Replacement – What you need to know” (June 2020), as HSBC Life reprints it (the Authority’s own site refuses automated reading, HTTP 403): “You will normally suffer losses if you surrender an existing life insurance policy, particularly during the early years of the policy period”; “In the first few years of a life insurance policy, the cash value is usually very small or insignificant compared to the premium paid”; “The “Incontestability Clause” under your existing policy may already have taken effect to protect your interests”; a new policy usually has a waiting period — suicide, for example, is normally covered after 1 year from issue; and “your insurance intermediary may have a conflict of interests in persuading you to replace your existing policy”. Cooling-off: 21 days after delivery of the policy or of a notice, whichever is earlier, since 1 February 2010 (an industry self-regulatory measure, in the leaflet’s words). Read 2026-12-10.',
          zh: '香港，保險業監管局單張《壽險轉保知多少》（2020 年 6 月），經滙豐人壽轉印（監管局網站拒絕自動讀取，HTTP 403）：投保人中途退保，特別係保單生效後首數年，通常會蒙受損失（原文：“You will normally suffer losses if you surrender an existing life insurance policy, particularly during the early years of the policy period”）；保單生效後首數年，現金價值同已付保費比通常微不足道（“In the first few years of a life insurance policy, the cash value is usually very small or insignificant compared to the premium paid”）；原有保單嘅不可爭議條款可能已經生效保障你（“The “Incontestability Clause” under your existing policy may already have taken effect to protect your interests”）；新保單通常有等候期——例如自殺保障通常喺保單發出 1 年後先生效；中介人游說你轉保可能有利益衝突（“your insurance intermediary may have a conflict of interests in persuading you to replace your existing policy”）。冷靜期：由 2010 年 2 月 1 日起，係交付保單或者發出通知書後 21 天，以較早者為準（按單張講法，係業界自律措施）。2026-12-10 讀取。' },
        { label: 'reported', src: 'hsbcRepl',
          en: 'Hong Kong, the Important Facts Statement – Policy Replacement (IFS-PR), the form the Insurance Authority’s guideline GL27 requires, as HSBC Life prints it (form INHK107W): 10 items the seller must explain and both sign. Among them: the cash value from surrender or lapse “may be less than your total premium paid”; “a substantial part of the initial premium may be used to pay for policy administration costs incurred by insurers and remuneration for the licensed insurance intermediaries”; “You may lose the financial benefit accumulated over the years” (loyalty bonus, dividends, terminal bonus); “you may need to start a new waiting period in respect of certain benefits (e.g. medical, critical illness, suicide or incontestability)”. Its supplementary note: “you will be subject to a new lock-in period to breakeven”. Read 2026-12-10.',
          zh: '香港，《重要資料聲明書——轉保》（IFS-PR），即保險業監管局指引 GL27 要求嘅表格，按滙豐人壽印發嘅版本（表格 INHK107W）：賣單嘅人要解釋、雙方要簽名嘅 10 項。當中包括：退保或者斷供攞到嘅現金價值可能少過已付總保費（原文：“may be less than your total premium paid”）；首期保費好大部分可能用嚟支付保險公司嘅保單行政成本同持牌中介人嘅薪酬（“a substantial part of the initial premium may be used to pay for policy administration costs incurred by insurers and remuneration for the licensed insurance intermediaries”）；你可能失去多年累積嘅財務利益（“You may lose the financial benefit accumulated over the years”——忠誠紅利、分紅、終期紅利）；某啲保障可能要重新計等候期（“you may need to start a new waiting period in respect of certain benefits (e.g. medical, critical illness, suicide or incontestability)”）。補充說明：你會開始一個新嘅鎖定期先回本（“you will be subject to a new lock-in period to breakeven”）。2026-12-10 讀取。' },
        { label: 'official', src: 'hkmaRepl',
          en: 'Hong Kong Monetary Authority, circular to banks selling insurance, 20 October 2020: under paragraph 5.5 of GL27 the seller must assess and advise whether the new policy is in the customer’s best interests, “taking account of the reduction in the total cash value or sum insured under the existing life insurance policy, and any other adverse consequences”; the HKMA expects banks to check their records “for a period of at least 12 months immediately prior to the application date” for signs of a switch — surrender, policy loans, premium holidays, lapse, conversion to paid-up — including switches within the same insurer. It found cases where switches by surrender or lapse were not identified at the point of sale, so the implications were never explained.',
          zh: '香港金融管理局致賣保險嘅銀行通函，2020 年 10 月 20 日：按 GL27 第 5.5 段，賣單嘅人要評估並建議新保單係咪符合客人最佳利益，並考慮舊人壽保單總現金價值或者保額減少，同埋其他不利後果（原文：“taking account of the reduction in the total cash value or sum insured under the existing life insurance policy, and any other adverse consequences”）；金管局要求銀行翻查申請日之前最少 12 個月嘅紀錄（“for a period of at least 12 months immediately prior to the application date”），睇有冇轉保跡象——退保、保單貸款、保費假期、斷供、轉做減額繳清——同一間保險公司內轉保都計。佢發現有啲以退保或者斷供轉保嘅個案，銷售時冇被識別，後果從來冇解釋過。' },
        { label: 'market', src: 'chubbGtps',
          en: 'What a Hong Kong policy you leave early can cost, from step 10’s brochure (Chubb Life’s Golden Touch Premier Saver, its own example: US$6,500 a year for 20 years): end it in year 3 and the surrender charge is US$9,100 against US$19,500 paid in; in year 5, US$6,825 against US$32,500 paid in (charges computed by OpenInsurance from the brochure’s own rates, the year-5 figure matching its own worked example). The charge is taken from the account value; a new policy of the same kind carries its own charges from its year 1. One company, one product.',
          zh: '一張香港保單提早終止嘅代價，用第十步嘅小冊子（安達人壽香港 Golden Touch Premier Saver，佢自己嘅例子：每年 US$6,500，供 20 年）：第 3 年終止，退保費用 US$9,100，已供 US$19,500；第 5 年，US$6,825，已供 US$32,500（OpenInsurance 按小冊子自己嘅費率計算，第 5 年數字同佢自己嘅例子一樣）。費用喺戶口價值扣除；同類新保單由佢自己嘅第 1 年起又有自己嘅費用。一間公司、一個產品。' },
        { label: 'market', src: 'hklWp',
          en: 'Where a new Hong Kong policy starts, from step 10’s brochure (Hong Kong Life’s Wealth Prestige, single premium): its “Guaranteed Cash Value that starts from 83% of the premium paid” — on the guaranteed column alone, 83 of every 100 moved into it at the start, with non-guaranteed dividends only from the end of policy year 3. One company, one product.',
          zh: '一張香港新保單由邊度開始，用第十步嘅小冊子（香港人壽 Wealth Prestige Savings Insurance Plan，一筆過繳費）：保證現金價值由已繳保費嘅 83% 開始（原文：“Guaranteed Cash Value that starts from 83% of the premium paid”）——單計保證嗰欄，轉入去嘅每 100 開頭得返 83，非保證分紅要第 3 個保單年度完先有。一間公司、一個產品。' },
        { label: 'unverified',
          en: 'How many Hong Kong policies are replaced, and how many replacement complaints there are. Searched 2026-12-10: the Insurance Authority’s own GL27 and cooling-off guideline (GL29) texts and its complaint statistics are on ia.org.hk, which refuses automated reading (HTTP 403); the Authority’s open-data tables on data.gov.hk read in steps 9 to 12 carry no replacement count; the Insurance Complaints Bureau adjudicates claims disputes only, and its 2025 report has no replacement category.',
          zh: '香港有幾多保單被轉保、有幾多宗轉保投訴。2026-12-10 查過：保險業監管局自己嘅 GL27 同冷靜期指引（GL29）原文同投訴統計喺 ia.org.hk，網站拒絕自動讀取（HTTP 403）；第九至十二步讀過嘅監管局 data.gov.hk 開放數據表冇轉保數字；保險索償投訴局只處理索償爭議，佢 2025 年報告冇轉保類別。' },
        { label: 'official', src: 'abRepl',
          en: 'Alberta, Replacement of Life Insurance Contracts Regulation (AR 127/2001, consolidated up to AR 27/2026): a replacement includes a new purchase that makes an existing policy rescinded, lapsed, surrendered, paid-up, extended term, reduced, or borrowed against or drawn for more than 50% of its tabular cash value (s. 1). An insurer or agent must not induce or recommend a replacement “where it would be detrimental to the interests of the policyholder” (s. 2); an agent who sees a policy should change must try to have the same insurer amend or replace it so that “any values, credits or privileges in the existing contract are transferred” (s. 4); the agent must review a signed declaration with the applicant before taking the application (s. 5). The applicant may “withdraw the application within 20 days of the date on which the applicant signed the declaration statement” (s. 9), with premiums refunded (s. 10). Expires April 30, 2036 unless renewed.',
          zh: 'Alberta《人壽保險合約轉保規例》（AR 127/2001，綜合至 AR 27/2026）：轉保包括買新單令現有保單被撤銷、斷供、退保、轉做繳清或者展期定期、削減，或者借貸或提取超過表列現金價值 50%（第 1 條）。保險公司或者 agent 唔可以喺損害保單持有人利益嘅情況下慫恿或者建議轉保（原文：“where it would be detrimental to the interests of the policyholder”，第 2 條）；agent 見到保單要改，要試下由同一間保險公司修改或者替換，等現有合約嘅價值、積存同權益可以轉過去（“any values, credits or privileges in the existing contract are transferred”，第 4 條）；agent 接申請之前要同申請人過一份簽咗名嘅聲明（第 5 條）。申請人可以喺簽聲明之日起 20 日內撤回申請（“withdraw the application within 20 days of the date on which the applicant signed the declaration statement”，第 9 條），退返保費（第 10 條）。除非續期，2036 年 4 月 30 日屆滿。' },
        { label: 'official', src: 'abReplDecl',
          en: 'Alberta, the Life Insurance Replacement Declaration (October 2010, the form approved under s. 5): “Do not cancel your existing policy until the new policy is in force and you accept it.” Its questions include “When is your next annual dividend paid?” and, on the new policy, “Examples are suicide and contestable periods and contractual exclusions.” and “Are there cancellation charges on the new policy?” The agent signs that the client also received a written explanation of the advantages and disadvantages of replacing, before the application.',
          zh: 'Alberta《人壽保險轉保聲明》（2010 年 10 月，按第 5 條核准嘅表格）：新單未生效、你未接受之前，唔好取消現有保單（原文：“Do not cancel your existing policy until the new policy is in force and you accept it.”）。問題包括下次週年分紅幾時派（“When is your next annual dividend paid?”），講到新單：例如自殺同抗辯期同合約不保事項（“Examples are suicide and contestable periods and contractual exclusions.”），同埋新單有冇取消費用（“Are there cancellation charges on the new policy?”）。agent 要簽名確認申請之前客人亦收到轉保利弊嘅書面解釋。' },
        { label: 'official', src: 'abForm',
          en: 'Alberta, the Life Insurance Disclosure Form (May 2000, still listed by the government for replacements): “All new policies have some new costs, such as those for underwriting, administration and agent\'s commission.” It sets the old and the new policy side by side — premiums, death benefit, guaranteed cash value, suicide period and contestability period, which it says lasts “usually two years” — and warns: “DO NOT CANCEL YOUR OLD INSURANCE POLICY UNTIL THE NEW ONE IS IN FORCE AND DELIVERED.”',
          zh: 'Alberta《人壽保險披露表格》（2000 年 5 月，政府仍然列作轉保用）：每張新單都有新成本，包括核保、行政同 agent 佣金（原文：“All new policies have some new costs, such as those for underwriting, administration and agent\'s commission.”）。佢將舊單同新單並排比較——保費、身故賠償、保證現金價值、自殺期同抗辯期（佢話通常兩年，“usually two years”）——並警告：新單未生效同交付之前唔好取消舊單（“DO NOT CANCEL YOUR OLD INSURANCE POLICY UNTIL THE NEW ONE IS IN FORCE AND DELIVERED.”）。' },
        { label: 'official', src: 'abFpr',
          en: 'Alberta Fair Practices Regulation (AR 128/2001, current as of 25 Mar 2026), s. 5: a buyer of a life or accident and sickness policy “may rescind the contract within 10 days after receiving the insurance policy” (or longer if the contract says so) and gets the whole premium back; it does not apply to segregated funds or annuities. This undoes the new policy only — not an old policy already surrendered.',
          zh: 'Alberta《公平行事規例》（AR 128/2001，現行至 2026 年 3 月 25 日）第 5 條：買人壽或者意外及疾病保單嘅人，可以喺收到保單後 10 日內（或者合約訂明更長時間）撤銷合約（原文：“may rescind the contract within 10 days after receiving the insurance policy”），全數退回保費；分隔基金同年金不適用。呢個只係取消新單——已經退咗嘅舊單唔會返嚟。' },
        { label: 'official', src: 'abAct',
          en: 'Alberta Insurance Act ss. 652–653: non-disclosure stops making a life contract voidable once it “has been in effect for 2 years during the lifetime of the person whose life is insured”, unless there was fraud. The 2 years count per contract: an old policy past them is protected; a new policy that replaces it starts its own 2 years.',
          zh: 'Alberta《保險法》第 652–653 條：人壽合約喺受保人在生期間生效滿 2 年（原文：“has been in effect for 2 years during the lifetime of the person whose life is insured”），除非涉及欺詐，未披露就唔再令合約可被撤銷。2 年按每份合約計：過咗 2 年嘅舊單受保護；取代佢嘅新單由頭計自己嘅 2 年。' },
        { label: 'market', src: 'empireSol100',
          en: 'What a Canadian permanent policy left early gives back, from step 10’s sample contract (Empire Life, C$3,340 a year, guaranteed values as printed; Alberta not split out): replaced in year 5, C$16,700 paid in and a guaranteed cash value of C$0; in year 10, C$33,400 paid in and C$10,550 back, C$22,850 short (computed by OpenInsurance). On this sample the guaranteed cash value first reaches the premiums paid in year 18 — a replacement policy of the same kind starts that wait again from year 1. One company, one product.',
          zh: '一張加拿大終身保單提早終止攞返幾多，用第十步嘅樣本合約（Empire Life，每年 C$3,340，保證價值照印；冇分拆 Alberta）：第 5 年轉保，已供 C$16,700，保證現金價值 C$0；第 10 年，已供 C$33,400，攞返 C$10,550，少咗 C$22,850（OpenInsurance 計算）。呢個樣本嘅保證現金價值要第 18 年先追到已供保費——同類替換保單又由第 1 年重新等過。一間公司、一個產品。' },
        { label: 'official', src: 'olhiAr',
          en: 'OLHI (Canada’s life and health insurance ombudservice), 2026 Annual Report, year to 31 Mar 2026: of 486 complaints, 10 concerned marketing and 10 underwriting, 317 claims — it has no replacement category, so how many concerned a switch is not shown. A count of complaints that reached the ombudservice, not of switches.',
          zh: 'OLHI（加拿大人壽及健康保險申訴專員服務），2026 年報，截至 2026 年 3 月 31 日：486 宗投訴入面，10 宗關於銷售推廣、10 宗關於核保、317 宗關於索償——冇轉保類別，所以睇唔到幾多宗同轉保有關。係去到申訴專員嘅投訴數，唔係轉保數。' },
        { label: 'unverified',
          en: 'How many Canadian or Alberta policies are replaced, and how many replacements are found to harm the policyholder. Searched 2026-12-10: the Alberta regulation makes the agent state on every application whether a replacement is intended, but no count from those statements is published; OLHI has no replacement category; the CCIR and CISRO fair-treatment guidance (Sep 2018) has no replacement section; the Alberta Insurance Council’s disciplinary decisions were not counted here.',
          zh: '加拿大或者 Alberta 有幾多保單被轉保、幾多次轉保被認定損害保單持有人。2026-12-10 查過：Alberta 規例要求 agent 喺每份申請講明係咪轉保，但冇公布由呢啲聲明點出嚟嘅數字；OLHI 冇轉保類別；CCIR 同 CISRO 嘅公平對待客戶指引（2018 年 9 月）冇轉保章節；呢度未點算 Alberta 保險議會嘅紀律決定。' }
      ]
    },
    {
      id: 'borrowing-against-a-policy', jur: ['hk', 'ab'], checked: '2026-12-10',
      sources: [src('hsbcRepl'), src('hkmaRepl'), src('iaFin'), src('sunHkLoan'), src('hklLoan'), src('abActLoan'), src('abRepl'), src('osfi10q'), src('eqLoanQa'), src('eqDiv'), src('empireSol100')],
      en: {
        title: 'Borrowing against a policy: what policy loans, automatic premium loans and premium holidays cost',
        q: 'Our savings policy has some cash value and money is tight. Can we borrow from it, or stop paying for a while — and what does that cost us?',
        gist: 'A savings-type policy with cash value usually lets you borrow against it (a policy loan), and many pay a missed premium for you by lending it from that value (an automatic premium loan). Some plans let you pause premiums (a premium holiday) while charges keep coming out of the account. A policy loan is a loan: the insurer charges interest from the day you borrow, unpaid interest is added to the loan and charged interest in turn, so it compounds. If the loan and its interest grow past a set share of the cash value, the policy ends — and with it the cover the family bought it for. Whatever is owed comes off the death benefit or the surrender value. Both places treat heavy borrowing or stopping premiums as close to replacing a policy. Education, never advice.',
        body: [
          'The words: a policy loan is money the insurer lends you, with the policy’s cash value as security; an automatic premium loan is the insurer paying a premium you missed by lending it to you from that same value, so the policy does not lapse straight away; a premium holiday is a pause in premiums that some flexible plans allow, while their charges keep being taken from the account value. A pure protection policy, like term or medical, has no cash value to borrow against.',
          'What it costs: the insurer sets the interest rate and can change it, for new and existing loans alike; interest runs from the day the loan is paid out; unpaid interest is added to the loan at each anniversary (or daily) and is charged interest in turn. Nothing has to be repaid on a schedule, which is why a loan can sit quietly for years while it grows (see figures).',
          'How it ends the policy: each insurer sets a ceiling — a share of the cash or surrender value — and when the loan with its interest passes it, the policy is ended as a surrender and the cover stops. An automatic premium loan that keeps paying missed premiums borrows a little more every time, until the value runs out. Whatever is owed is taken first from any death benefit or surrender value paid out.',
          'Hong Kong: the form a seller must go through before a replacement warns that borrowing, withdrawing or stopping premiums usually means a loss, that interest may run from the day the loan is drawn, and that the policy may be terminated once the loan and interest pass a set level of the value. The banking regulator counts a policy loan, an automatic premium loan or a premium holiday as a sign that a switch may be under way. The rate itself is each insurer’s own (see figures).',
          'Alberta: the Insurance Act makes a life policy say whether it offers a loan, and a lapsed policy can only be reinstated by paying back overdue premiums and other debts on it with interest; it sets no loan rate or ceiling, which are the insurer’s. The replacement regulation counts borrowing more than a set share of a policy’s cash value as a replacement, with the same forms and duties (see figures).',
          'What this means for you: a policy loan can bridge a short gap, and an automatic premium loan can keep cover going through a missed payment. But a policy loan is a loan — the interest compounds, it is taken from what the family receives, and left alone it can end the policy and the cover. Before borrowing, ask the insurer for the rate, the ceiling and a projection of the balance; ask whether repaying, reducing the cover or a paid-up option fits better. Education, never advice.'
        ],
        deeper: [
          'Why insurers allow it: the loan is secured by money they already hold, so they carry little risk; the interest is income to them, and a participating fund counts it among the results that shape dividends.',
          'Why it can be a trap: the loan does not show up as a bill. A family that stops looking at its yearly statement can find, years later, that the loan has caught up with the value and the policy has ended — the lapse this pack warns about, arriving slowly.',
          'A premium holiday is not free: on a flexible plan the charges for the cover keep coming out of the account value while nothing goes in, and on a traditional plan a missed premium is usually turned into an automatic premium loan that charges interest.',
          'How many families borrow against their policies, and how many policies end because a loan outgrew them, is not published in either place in a form read here — see figures for what was searched.'
        ]
      },
      zh: {
        title: '用保單借錢：保單貸款、自動墊繳保費同保費假期嘅代價',
        q: '我哋張儲蓄保單有啲現金價值，而家手頭緊。可唔可以向佢借錢，或者停供一排——代價係咩？',
        gist: '有現金價值嘅儲蓄型保單，通常可以用佢做抵押借錢（保單貸款），好多仲會喺你漏供時，用嗰筆價值借錢幫你交保費（自動墊繳保費）。有啲計劃准你暫停供款（保費假期），但收費照樣由戶口扣。保單貸款係一筆貸款：保險公司由你借錢嗰日起計利息，未付嘅利息會加落貸款再計利息，即係利疊利。如果貸款連利息超過現金價值嘅指定比例，保單就會終止——家庭買佢要嘅保障亦一齊冇埋。欠落嘅錢會喺身故賠償或者退保價值度扣除。兩地都將大額借貸或者停供視為接近轉保。教育，唔係建議。',
        body: [
          '用字：保單貸款即係保險公司借錢畀你，用保單嘅現金價值做抵押；自動墊繳保費即係你漏咗一期保費，保險公司由同一筆價值借錢幫你交，保單唔會即刻斷；保費假期係某啲彈性計劃准你暫停供款，期間收費繼續由戶口價值扣。純保障保單，例如定期或者醫療，冇現金價值可以借。',
          '代價係咩：利率由保險公司定，可以改，新舊貸款一樣；利息由貸款發放嗰日起計；未付嘅利息每個保單週年（或者每日）加落貸款，再計利息。冇規定幾時要還，所以一筆貸款可以靜靜哋喺度擺好多年、越滾越大（見下面數據）。',
          '點樣令保單終止：每間保險公司都定咗上限——現金價值或者退保價值嘅一個比例——貸款連利息一超過，保單就當退保處理，保障停止。自動墊繳保費每次幫你交漏咗嘅保費，都會再借多啲，直到價值用晒。欠落嘅錢會喺任何身故賠償或者退保價值度先扣。',
          '香港：轉保之前賣單嘅人要同你過嘅表格警告，借錢、提取或者停供通常都會蒙受損失，利息可能由提取貸款嗰日起計，貸款連利息超過價值嘅指定水平，保單可能會終止。銀行監管機構將保單貸款、自動墊繳保費或者保費假期，視為可能轉保嘅跡象。利率本身由每間保險公司自己定（見下面數據）。',
          'Alberta：保險法要求人壽保單講明有冇貸款選擇；斷咗嘅保單要復效，要還清欠交保費同保單其他欠款連利息；法例冇定貸款利率或者上限，嗰啲由保險公司定。轉保規例將借超過保單現金價值指定比例嘅貸款視為轉保，同樣要過表格、負同樣責任（見下面數據）。',
          '對你嘅意思：保單貸款可以幫你過一段短時間，自動墊繳保費可以喺漏供時保住保障。但保單貸款係一筆貸款——利息利疊利，會喺家庭攞到嘅錢度扣，放住唔理可以令保單同保障一齊終止。借之前，問保險公司利率、上限同貸款結餘預測；問下還款、減保額或者轉做減額繳清會唔會更啱。教育，唔係建議。'
        ],
        deeper: [
          '點解保險公司肯借：貸款由佢哋本身已經持有嘅錢做抵押，風險好細；利息係佢哋嘅收入，分紅基金亦將佢計入影響分紅嘅結果。',
          '點解會變陷阱：貸款唔會以帳單形式出現。一個家庭唔再睇每年結單，可能幾年後先發現貸款已經追上價值，保單已經終止——即係呢個內容包警告嘅斷供，慢慢咁嚟。',
          '保費假期唔係免費：彈性計劃喺冇錢入嘅時候，保障收費照樣由戶口價值扣；傳統計劃漏咗一期保費，通常會變成一筆要計利息嘅自動墊繳保費貸款。',
          '幾多家庭用保單借錢、幾多保單因為貸款追上價值而終止，兩地都冇以呢度讀到嘅形式公布——查過啲咩，見下面數據。'
        ]
      },
      figures: [
        { label: 'reported', src: 'hsbcRepl',
          en: 'Hong Kong, the Important Facts Statement – Policy Replacement (IFS-PR), the form the Insurance Authority’s guideline GL27 requires, as HSBC Life prints it (the Authority’s own site refuses automated reading, HTTP 403). Item 1: if you take out a policy loan, withdraw values, or stop or reduce premiums, particularly in the early years, “you will usually suffer loss, including by way of having to pay charges”. Item 3, Policy Loan Interest: the insurer “may charge you interest starting from the loan drawdown date”, and your policy “may be terminated if the accumulated loan amount (and interest) exceeds a specified level of the account value/cash value”.',
          zh: '香港，《重要資料聲明書——轉保》（IFS-PR），即保險業監管局指引 GL27 要求嘅表格，按滙豐人壽印發嘅版本（監管局網站拒絕自動讀取，HTTP 403）。第 1 項：如果你提取保單貸款、提取價值、停供或者減少保費，特別係頭幾年，通常會蒙受損失，包括要付費用（原文：“you will usually suffer loss, including by way of having to pay charges”）。第 3 項，保單貸款利息：保險公司可能由提取貸款嗰日起收利息（“may charge you interest starting from the loan drawdown date”），貸款連利息超過戶口價值或者現金價值嘅指定水平，保單可能會終止（“may be terminated if the accumulated loan amount (and interest) exceeds a specified level of the account value/cash value”）。' },
        { label: 'official', src: 'hkmaRepl',
          en: 'Hong Kong Monetary Authority, circular to banks selling insurance, 20 October 2020, footnote 1 — signs that a policy is being replaced include “taking out of a policy loan (including automatic premium loan)”, using it as collateral for a loan, stopping premiums, “exercising of premium holiday”, reducing premiums, lapse and conversion to paid-up or extended term insurance. Borrowing against a policy is treated as close to giving it up.',
          zh: '香港金融管理局致賣保險嘅銀行通函，2020 年 10 月 20 日，註腳 1——轉保跡象包括提取保單貸款，包括自動墊繳保費（原文：“taking out of a policy loan (including automatic premium loan)”）、用保單做抵押借錢、停供、行使保費假期（“exercising of premium holiday”）、減少保費、斷供，同埋轉做減額繳清或者展期定期保險。用保單借錢，被當作接近放棄保單。' },
        { label: 'market', src: 'sunHkLoan',
          en: 'Hong Kong, Sun Life Hong Kong’s own policy loan rates page (undated, read 2026-12-10): for traditional life insurance plans, “Automatic Premium Loan and Policy Loan^ 8% per annum” (policies issued before 1985: ask the insurer); universal life plans at their crediting rate plus a margin. The rates “are set by Sun Life Hong Kong Limited and are subject to change from time to time”. One company; a rate, not a recommendation.',
          zh: '香港，永明金融香港自己嘅保單貸款利率網頁（冇日期，2026-12-10 讀取）：傳統人壽保險計劃，自動墊繳保費同保單貸款年利率 8%（原文：“Automatic Premium Loan and Policy Loan^ 8% per annum”；1985 年前發出嘅保單要問保險公司）；萬用壽險計劃按派息率加一個差額。利率由永明金融香港定，會不時更改（“are set by Sun Life Hong Kong Limited and are subject to change from time to time”）。一間公司；係一個利率，唔係建議。' },
        { label: 'market', src: 'hklLoan',
          en: 'Hong Kong, Hong Kong Life’s Policy Loan Application Form (PA-PLLV, 06/2020 edition): current rate printed as 7.5% a year, HKD and USD; “Interest on the loan shall accrue and compound daily from the date of loan”; “Any interest unpaid when due shall be added to the existing loan amount and shall bear interest at the same rate”; “The policy loan interest rates are not guaranteed and subject to change from time to time”; if the loan exceeds 90% of the surrender value, “the policy will be terminated as a full surrender”. Left unpaid at that rate, HK$100,000 borrowed grows to HK$145,493.54 after 5 years and HK$211,683.69 after 10; a loan of 50% of the value passes 90% in 7.8 years if the value stood still (computed by OpenInsurance, compounding daily as the form says, nothing repaid, rate unchanged). One company; the form is dated, so its rate may have moved.',
          zh: '香港，香港人壽嘅保單貸款申請表（PA-PLLV，2020 年 6 月版）：印明現行年利率 7.5%，港元同美元；貸款利息由貸款日起每日累計及複息計算（原文：“Interest on the loan shall accrue and compound daily from the date of loan”）；到期未付嘅利息會加落現有貸款，按同一利率計息（“Any interest unpaid when due shall be added to the existing loan amount and shall bear interest at the same rate”）；保單貸款利率唔保證，會不時更改（“The policy loan interest rates are not guaranteed and subject to change from time to time”）；貸款超過退保發還金額 90%，保單會當全數退保終止（“the policy will be terminated as a full surrender”）。按呢個利率唔還，借 HK$100,000，5 年後變 HK$145,493.54，10 年後 HK$211,683.69；一筆等於價值 50% 嘅貸款，如果價值唔變，7.8 年就超過 90%（OpenInsurance 計算，按表格講嘅每日複息，冇還款、利率不變）。一間公司；表格有日期，利率可能已經變咗。' },
        { label: 'official', src: 'iaFin',
          en: 'Hong Kong, Insurance Authority, provisional industry balance sheet at 31 Dec 2024 (step 12’s file, same pinned copy): long-term business held HK$68,019 million in “Loans and advances”, 1.45 of every 100 of its HK$4,695,723 million assets (computed by OpenInsurance); HK$56,168 million of it in participating business. Policy loans sit inside this line and are not split out, so how much families have borrowed against their policies is not shown.',
          zh: '香港，保險業監管局，2024 年 12 月 31 日臨時業界資產負債（第十二步嘅檔案，同一份固定副本）：長期業務「貸款及墊款」HK$68,019 million，佔佢 HK$4,695,723 million 資產每 100 有 1.45（OpenInsurance 計算）；其中 HK$56,168 million 屬分紅業務。保單貸款喺呢一行入面，冇分拆，所以睇唔到家庭用保單借咗幾多。' },
        { label: 'unverified',
          en: 'How many Hong Kong policies carry a policy loan or an automatic premium loan, how much is owed, and how many policies end because the loan outgrew the value; and any Insurance Authority rule on loan interest. Searched 2026-12-10: the Authority’s balance sheet on data.gov.hk counts loans and advances together; its lapse table read in steps 9 and 10 counts lapses and surrenders but not their cause; its own statistics and guidance are on ia.org.hk, which refuses automated reading (HTTP 403); no insurer read publishes a count.',
          zh: '香港有幾多保單有保單貸款或者自動墊繳保費、欠幾多、幾多保單因為貸款追上價值而終止；同埋保險業監管局有冇貸款利息規則。2026-12-10 查過：監管局喺 data.gov.hk 嘅資產負債表將貸款及墊款合埋計；第九、十步讀過嘅斷供表數斷供同退保，但唔分原因；佢自己嘅統計同指引喺 ia.org.hk，網站拒絕自動讀取（HTTP 403）；讀過嘅保險公司都冇公布數字。' },
        { label: 'official', src: 'abActLoan',
          en: 'Alberta Insurance Act: a life policy must set out its options, if any, “of obtaining a loan or an advance payment of the insurance money” (s. 643(2)(f)(ii)); a policy that lapsed can be reinstated within 2 years only by paying “all overdue premiums and other indebtedness under the contract together with interest” and showing good health (s. 658(3)) — not once the cash surrender value has been paid (s. 658(4)). The Act sets no loan interest rate or ceiling.',
          zh: 'Alberta《保險法》：人壽保單要列明佢有冇（原文）“of obtaining a loan or an advance payment of the insurance money”嘅選擇，即借錢或者預支保險金（第 643(2)(f)(ii) 條）；斷咗嘅保單要喺 2 年內復效，就要還清欠交保費同保單其他欠款連利息（“all overdue premiums and other indebtedness under the contract together with interest”），並證明健康良好（第 658(3) 條）——已經攞咗退保現金價值就唔得（第 658(4) 條）。法例冇定貸款利率或者上限。' },
        { label: 'official', src: 'abRepl',
          en: 'Alberta, Replacement of Life Insurance Contracts Regulation (AR 127/2001, s. 1): buying a new policy while borrowing against or drawing on an existing one for more than 50% of its tabular cash value counts as a replacement — the declaration, the duty not to recommend a harmful switch and the withdrawal window of step 15 all apply.',
          zh: 'Alberta《人壽保險合約轉保規例》（AR 127/2001，第 1 條）：買新單嘅同時，向現有保單借貸或者提取超過表列現金價值 50%，就算轉保——第十五步講嘅聲明、唔可以建議有害轉保嘅責任同撤回期全部適用。' },
        { label: 'official', src: 'osfi10q',
          en: 'Canada, OSFI’s quarterly return 10Q, Total Canadian Life Companies (worldwide business, not Alberta alone): policy and certificate loans of C$25,580 million at fiscal year-end 2014 and C$24,736 million at year-end 2022, 0.87 of every 100 of C$2,851,702 million total assets (millions and share computed by OpenInsurance from the C$ thousand OSFI publishes). 2022 is the last full year: from fiscal 2023 the large insurers report on returns LF1–LF3, whose data dictionary has no policy-loan line.',
          zh: '加拿大，OSFI 季度報表 10Q，加拿大人壽保險公司總計（全球業務，唔係單計 Alberta）：保單及證書貸款 2014 財政年度年底 C$25,580 million，2022 年底 C$24,736 million，佔 C$2,851,702 million 總資產每 100 有 0.87（million 同比例係 OpenInsurance 計算，按 OSFI 公布嘅 C$ 千元）。2022 係最後一個完整年度：由 2023 財政年度起，大型保險公司改用 LF1–LF3 報表，佢哋嘅數據字典冇保單貸款一行。' },
        { label: 'market', src: 'eqLoanQa',
          en: 'Canada, Equitable Life’s own policy-loan terms for its participating whole life (advisor Q&A, January 2020): “Interest is charged daily from the effective date of the policy loan”; “Any accrued interest will be added to the outstanding loan balance at the policy anniversary”; if the balance with interest “exceeds the available cash value the policy will lapse and the insurance coverage will terminate”; loans currently up to 90% of the available cash value. Its dividend page today: “The interest rate for most policy loans will remain at 6.50%” — “This applies to both new and existing policy loans, and automatic premium loans”; its dividend scale interest rate stays at 6.40%, a different rate and not a return. Left unpaid at 6.5%, C$10,000 borrowed grows to C$13,700.87 after 5 years and C$18,771.37 after 10 (computed by OpenInsurance, added once a year as the Q&A says, nothing repaid, rate unchanged). One company.',
          zh: '加拿大，Equitable Life 自己分紅終身壽險嘅保單貸款條款（顧問問答，2020 年 1 月）：利息由保單貸款生效日起每日計（原文：“Interest is charged daily from the effective date of the policy loan”）；累計利息喺保單週年加落未還貸款（“Any accrued interest will be added to the outstanding loan balance at the policy anniversary”）；結餘連利息超過可用現金價值，保單會斷、保障終止（“exceeds the available cash value the policy will lapse and the insurance coverage will terminate”）；而家最多借可用現金價值 90%。佢今日嘅分紅網頁：大部分保單貸款利率維持 6.50%（“The interest rate for most policy loans will remain at 6.50%”），新舊保單貸款同自動墊繳保費都適用（“This applies to both new and existing policy loans, and automatic premium loans”）；分紅表利率維持 6.40%，係另一個利率，唔係回報。按 6.5% 唔還，借 C$10,000，5 年後變 C$13,700.87，10 年後 C$18,771.37（OpenInsurance 計算，按問答講每年加一次，冇還款、利率不變）。一間公司。' },
        { label: 'market', src: 'empireSol100',
          en: 'Canada, step 10’s Empire Life sample contract (same pinned copy): if a premium is still unpaid 31 days after it was due and there is cash value, “The Company will automatically apply the Cash Value toward payment of the premium in default.” — an amount that “will constitute a loan by the Company on the security of the contract”; “Interest payable on Indebtedness will be compounded annually.”; “Indebtedness will be a first charge against the contract”, ahead of any beneficiary. On this sample the guaranteed cash value is C$0 in years 1 to 9, so there is nothing for an automatic premium loan to draw on and the grace period alone applies; in year 10 its C$10,550 covers 3 full annual premiums of C$3,340 before interest (computed by OpenInsurance). One company, one product.',
          zh: '加拿大，第十步嘅 Empire Life 樣本合約（同一份固定副本）：保費到期 31 日後仍未交，而保單有現金價值，公司會自動用現金價值交欠交保費（原文：“The Company will automatically apply the Cash Value toward payment of the premium in default.”）——呢筆錢會成為公司以合約做抵押嘅貸款（“will constitute a loan by the Company on the security of the contract”）；欠款利息每年複息（“Interest payable on Indebtedness will be compounded annually.”）；欠款係合約嘅第一押記（“Indebtedness will be a first charge against the contract”），排喺任何受益人之前。呢個樣本第 1 至 9 年保證現金價值係 C$0，自動墊繳保費冇嘢可以借，只得寬限期；第 10 年嘅 C$10,550，未計利息夠交 3 期 C$3,340 嘅全年保費（OpenInsurance 計算）。一間公司、一個產品。' },
        { label: 'unverified',
          en: 'How many Canadian or Alberta policies carry a loan, how much is owed since 2022, and how many policies lapse because a loan outgrew them. Searched 2026-12-10: OSFI’s returns LF1, LF2 and LF3 (fiscal 2023 on) and their data dictionary have no policy-loan line; the old 10Q return stops with fiscal 2022 and never split Alberta out; the Alberta Insurance Act sets no loan rate and requires no count; no regulator read publishes lapses by cause.',
          zh: '加拿大或者 Alberta 有幾多保單有貸款、2022 年之後欠幾多、幾多保單因為貸款追上價值而斷。2026-12-10 查過：OSFI 嘅 LF1、LF2、LF3 報表（2023 財政年度起）同佢哋嘅數據字典冇保單貸款一行；舊 10Q 報表去到 2022 財政年度為止，從來冇分拆 Alberta；Alberta《保險法》冇定貸款利率，亦冇要求點數；讀過嘅監管機構都冇按原因公布斷供數字。' }
      ]
    },
    {
      id: 'premium-financing', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('iaIfsPf'), src('iaPf26'), src('hkmaPf25'), src('hkmaPfIns'), src('hkmaHibor'), src('gpbPf'), src('hsbcPf'), src('hsbcPfKfs'), src('ccbPfKfs'), src('hklWp'), src('itaIns'), src('fcacLev'), src('abActAssign'), src('abFpr'), src('clIfa'), src('tdIfa'), src('eqbCsv'), src('empireSol100')],
      en: {
        title: 'Premium financing: borrowing from a bank to buy a policy',
        q: 'The bank says it can lend us most of the premium for a big savings policy, and the policy will earn more than the loan costs. What does that really cost, and what can go wrong?',
        gist: 'Premium financing is a loan on top of a policy: two separate contracts, one with a bank and one with an insurer. The policy is handed to the bank as security. It pays only while the policy grows faster than the loan charges, and much of that growth is usually not guaranteed, while the interest is owed whatever happens. Loan rates move. The bank can ask for more security, ask for its money back, or sell the policy back to the insurer. An early surrender loses money, and because the family put in only part of the premium, the whole loss lands on that smaller part. Education, never advice.',
        body: [
          'How it works: the family pays part of a large, often single, premium and a bank lends the rest. The policy is assigned to the bank. Interest is paid every month or added to the loan, and the loan is repaid at the end of its term, from a surrender, or from the death benefit. In Canada the same idea is called an immediate financing arrangement: pay the premium, then borrow against the policy straight away.',
          'What has to be true for it to pay: the policy’s real growth must beat the loan’s real cost, year after year, after fees. Borrowing multiplies the gap in both directions. If the policy falls short of the loan rate, the family loses more than it would have with no loan at all (see figures).',
          'What can go wrong: the loan rate rises; the bonuses come in below the illustration; the value of the policy is less than the lender requires, so it asks for more security or part of its money back; the loan is not renewed; the loan and the policy are in different currencies. If the family cannot pay, the lender can surrender the policy. The cover ends, new cover may be refused if health has changed, and any shortfall is still owed.',
          'Hong Kong: since the start of 2023 the seller must go through an Important Facts Statement on premium financing with the buyer, and must check that the family could repay if the bank called the loan early. The banking regulator says the loan is a payment option, separate from the policy, and must not be promoted as a way to raise returns. The insurance regulator has warned about sales material that showed the gain from borrowing and not the loss.',
          'Alberta and the rest of Canada: this is mostly sold to business owners and wealthy families. The income tax law allows a deduction for part of the premium only when a lender requires the policy as security and the interest itself is deductible, which means the borrowed money is used to earn income. A family borrowing for its own spending should not count on it.',
          'What this means for you: price the policy as if there were no loan first. If you would not buy it with your own money, a loan does not make it better. Then ask for the loan rate and how it is set, whether it is capped, what triggers a call for more security, how often the loan is renewed, and what you would get back if you ended both contracts in the early years. It is a loan on top of a policy, rates move, the bank can call for more or sell the policy, and leaving early loses money. Education, never advice.'
        ],
        deeper: [
          'The arithmetic is old and general: the return on your own money equals the policy’s return, plus the gap between that return and the loan rate multiplied by how much is borrowed for each unit of your own. A positive gap is multiplied; so is a negative one.',
          'The two sides are not equally certain. Interest is owed whatever happens. The guaranteed part of a savings policy usually starts below the premium paid, and the rest of the illustration depends on bonuses the insurer can cut.',
          'Why regulators worry about everyone else in the fund: families who borrowed tend to leave together when rates rise or the loan ends. The Insurance Authority says cutting bonuses to absorb that could also hurt policyholders who never borrowed.',
          'How this differs from a policy loan: a policy loan is money the insurer lends against value already built up. Premium financing is a bank’s loan taken on the first day, before the policy has built any value beyond what was paid in.'
        ]
      },
      zh: {
        title: '保費融資：向銀行借錢買保單',
        q: '銀行話可以借大部分保費畀我哋買張大額儲蓄保單，仲話保單賺得多過貸款利息。真正代價係咩？有咩可以出事？',
        gist: '保費融資係保單上面再加一筆貸款：兩份獨立合約，一份同銀行，一份同保險公司。保單會押畀銀行做抵押。只有保單增長快過貸款利息先會着數，而嗰啲增長通常有好大一部分唔保證，利息就一定要畀。貸款利率會變。銀行可以要求加抵押、要求還錢，或者將保單退保套現。提早退保會蝕錢，而因為家庭只係出咗一部分保費，成筆損失都落喺嗰一細份度。教育，唔係建議。',
        body: [
          '點運作：家庭付一筆大額（通常係一次過）保費嘅一部分，其餘由銀行借出。保單轉讓畀銀行做抵押。利息每月付，或者加落貸款；貸款到期就要還，用退保嘅錢或者身故賠償還都得。加拿大叫即時融資安排，道理一樣：交咗保費，即刻用保單做抵押借返錢。',
          '要乜嘢成立先會着數：保單實際增長要年年高過貸款實際成本，仲要計埋收費。借錢會將差距放大，兩個方向都係。如果保單追唔上貸款利率，家庭會蝕得比冇借錢更多（見下面數據）。',
          '有咩可以出事：貸款利率上升；紅利低過預期說明；保單價值低過銀行要求，要加抵押或者還一部分；貸款唔獲續期；貸款同保單用唔同貨幣。家庭畀唔到錢，貸款方可以將保單退保。保障會終止，健康變差就未必買得返，而唔夠還嘅差額仍然要還。',
          '香港：由 2023 年初起，賣單嘅人要同買家逐項過一份保費融資《重要資料聲明書》，仲要評估萬一銀行提早追數，家庭還唔還得起。銀行監管機構話，貸款只係一個付款選擇，同保單分開，唔可以當成提高回報嘅方法嚟推銷。保險業監管局亦警告過，有銷售資料只講借錢賺得多，冇講清楚會蝕。',
          'Alberta 同加拿大其他地方：主要賣畀生意人同富裕家庭。所得稅法只喺貸款方要求用保單做抵押、而利息本身又可以扣稅嘅時候，先准扣一部分保費，即係借嚟嘅錢要用嚟賺取收入。借錢自己使嘅家庭，唔好當有得扣。',
          '對你嘅意思：先當冇貸款咁睇張保單。如果用自己嘅錢都唔會買，借錢唔會令佢變好。之後問清楚：利率幾多、點樣定、有冇上限；咩情況會要求加抵押；貸款幾耐續期一次；頭幾年同時結束兩份合約，攞得返幾多。呢個係保單上面再加一筆貸款，利率會變，銀行可以要求加抵押或者將保單退保，提早離開會蝕錢。教育，唔係建議。'
        ],
        deeper: [
          '條數好舊亦好通用：你自己筆錢嘅回報，等於保單回報，加上（保單回報減貸款利率）乘以每一份自己嘅錢借咗幾多。差距係正數會放大，負數一樣會放大。',
          '兩邊嘅確定程度唔同。利息無論點都要畀。儲蓄保單嘅保證部分，開頭通常低過已付保費，其餘嘅預期就要靠保險公司可以減嘅紅利。',
          '點解監管機構會擔心基金入面其他人：借錢買嘅家庭，加息或者貸款到期嗰陣往往一齊走。保險業監管局話，用減紅利嚟吸收呢個影響，亦可能傷害從來冇借錢嘅保單持有人。',
          '同保單貸款有咩分別：保單貸款係保險公司用已經累積咗嘅價值做抵押借畀你；保費融資係第一日就向銀行借，嗰時保單仲未累積到任何多過已付保費嘅價值。'
        ]
      },
      figures: [
        { label: 'official', src: 'iaIfsPf',
          en: 'Hong Kong, the Insurance Authority’s Important Facts Statement – Premium Financing (IFS-PF; in force for applications from 1 January 2023; read on the Hong Kong Monetary Authority’s site). Item 2: “Premium financing is a stand-alone arrangement between you and the lender”. Item 6: “The lender may request you to provide additional collateral, or partially or fully repay the outstanding loan”. Item 7: “The lender may surrender the policy and recover the defaulted payment, causing you significant financial losses and loss of insurance coverage”, and “You shall remain liable for any shortfall between the amounts of the proceeds of the policy and the outstanding amount of the loan facility”. Cancelling within the cooling-off period may need the lender’s consent (item 15).',
          zh: '香港，保險業監管局《重要資料聲明書——保費融資》（IFS-PF；2023 年 1 月 1 日起嘅投保申請適用；喺金管局網站讀取）。第 2 項：保費融資係你同貸款方之間嘅獨立安排（原文：“Premium financing is a stand-alone arrangement between you and the lender”）。第 6 項：貸款方可以要求你加抵押品，或者還部分或全部欠款（“The lender may request you to provide additional collateral, or partially or fully repay the outstanding loan”）。第 7 項：貸款方可以將保單退保追回欠款，令你蒙受重大損失兼失去保障（“The lender may surrender the policy and recover the defaulted payment, causing you significant financial losses and loss of insurance coverage”），差額仍然由你負責（“You shall remain liable for any shortfall between the amounts of the proceeds of the policy and the outstanding amount of the loan facility”）。冷靜期內取消保單，可能要貸款方同意（第 15 項）。' },
        { label: 'official', src: 'iaPf26',
          en: 'Hong Kong, Insurance Authority circular to life insurers, 20 August 2026: a “marked increase” in the first half of 2026; for some insurers premium financing is now the major source of new sales, and for some products it is over 80% of policies or premiums. “The use of leveraging amplifies risks embedded in these insurance policies for policyholders”. Some sales materials suggested leverage of up to 9 times on 10% of the premium, without properly disclosing the downside. Families who borrowed are “more likely to surrender their policies once the targeted return has been achieved or the loan tenor has expired”. Another joint inspection with the HKMA was scheduled for the second half of 2026.',
          zh: '香港，保險業監管局致人壽保險公司通函，2026 年 8 月 20 日：2026 年上半年保費融資明顯增加（“marked increase”）；有啲保險公司嘅新單主要靠佢，有啲產品超過 80% 嘅保單或者保費係咁買。借錢會放大保單本身嘅風險（原文：“The use of leveraging amplifies risks embedded in these insurance policies for policyholders”）。有銷售資料話出 10% 保費就可以有高達 9 倍槓桿，但冇好好披露會蝕幾多。借錢買嘅人，賺到目標回報或者貸款到期之後更大機會退保（“more likely to surrender their policies once the targeted return has been achieved or the loan tenor has expired”）。2026 年下半年會同金管局再做聯合視察。' },
        { label: 'official', src: 'hkmaPf25',
          en: 'Hong Kong Monetary Authority, circular to banks, 19 November 2025: some staff bundled the loan with the policy application or promoted it for higher returns, and some deals used overdrafts or other short-term loans for a long-term policy. The standard: “Premium financing must be clearly presented as a payment option and a separate arrangement from the insurance policy”; “AIs should not promote premium financing as a strategy to enhance returns” (AIs are banks and other authorized institutions). It applies to loans from 1 January 2026.',
          zh: '香港金融管理局致銀行通函，2025 年 11 月 19 日：有職員將貸款同投保綑綁，或者話借錢可以提高回報；有啲交易用透支或者其他短期貸款去供長期保單。標準係：保費融資要清楚講明係付款選擇，同保單分開（原文：“Premium financing must be clearly presented as a payment option and a separate arrangement from the insurance policy”）；銀行唔應該將佢當成提高回報嘅策略嚟推銷（“AIs should not promote premium financing as a strategy to enhance returns”）。適用於 2026 年 1 月 1 日起嘅貸款。' },
        { label: 'official', src: 'hkmaPfIns',
          en: 'Complaints to the HKMA about premium financing: 4 in 2021, 34 in 2022 and 48 in 2023 (HKMA, 22 January 2024, which calls the absolute numbers relatively small). Some customers said they had not known they had taken a loan and thought the monthly interest was the premium.',
          zh: '金管局收到嘅保費融資投訴：2021 年 4 宗、2022 年 34 宗、2023 年 48 宗（金管局，2024 年 1 月 22 日；佢話絕對數字相對唔多）。有客戶話唔知道自己借咗錢，以為每月嘅利息係保費。' },
        { label: 'reported', src: 'gpbPf',
          en: 'Premium financing was around 36% of Hong Kong’s new business premiums in the first half of 2026, against 21% a year earlier, as the trade press reports it (Global Private Banker). The Insurance Authority’s circular itself gives no market share.',
          zh: '2026 年上半年，保費融資佔香港新造保費大約 36%，一年前係 21%，係業界傳媒報道（Global Private Banker）。保險業監管局份通函本身冇提市場佔比。' },
        { label: 'official', src: 'hkmaHibor',
          en: 'How far the rate under many of these loans moves: 1-month HIBOR at month end was 0.06339% in September 2021, 5.51673% in November 2023 and 3.27441% in November 2026 — the lowest, the highest and the latest in the HKMA’s monthly figures from August 2018 to November 2026. At HIBOR plus 2 points, a year’s interest on HK$1,000,000 would be HK$20,634, HK$75,167 and HK$52,744 at those three rates (computed by OpenInsurance, each rate held for a whole year).',
          zh: '好多呢類貸款跟嘅利率可以變幾多：1 個月 HIBOR 月底數字，2021 年 9 月 0.06339%，2023 年 11 月 5.51673%，2026 年 11 月 3.27441%——係金管局 2018 年 8 月至 2026 年 11 月每月數字入面嘅最低、最高同最新。按 HIBOR 加 2 個百分點，借 HK$1,000,000 一年利息分別係 HK$20,634、HK$75,167 同 HK$52,744（OpenInsurance 計算，假設成年都係嗰個利率）。' },
        { label: 'market', src: 'hsbcPf',
          en: 'Hong Kong, HSBC’s own worked example: a policy with a premium of US$744,000 and a guaranteed cash value of US$622,500. The bank lends 80% of that value, US$498,000 in US dollars; the family pays US$246,000. At the November 2026 rate (its US dollar best lending rate of 6.25% less 1.5 points, so 4.75%) a year’s interest is US$23,655, which is 9.62 for every 100 of the family’s own money; the guaranteed value would have to grow 3.8% that year just to match it. At the highest best lending rate of the past three years, 7.25%, the interest is US$28,635. If both contracts ended while the guaranteed value was still US$622,500, the family would get back US$124,500 and lose US$121,500 — 49.39 of every 100 it put in, before any interest. With no loan the same loss is 16.33 of every 100. For each 1 of its own money it has borrowed 2.02 (all computed by OpenInsurance, any bonus left out). One bank’s illustration; an example, not a recommendation.',
          zh: '香港，滙豐自己嘅示例：一張保費 US$744,000、保證現金價值 US$622,500 嘅保單。銀行借價值嘅 80%，即美元貸款 US$498,000；家庭自己出 US$246,000。按 2026 年 11 月嘅利率（美元最優惠利率 6.25% 減 1.5 個百分點，即 4.75%），一年利息 US$23,655，即家庭自己每出 100 就要畀 9.62；保證價值嗰年要增長 3.8% 先啱啱抵銷。按過去三年最高嘅最優惠利率 7.25% 計，利息係 US$28,635。如果喺保證價值仲係 US$622,500 嗰陣兩份合約一齊結束，家庭攞返 US$124,500，蝕 US$121,500——每出 100 蝕 49.39，仲未計利息。冇借錢嘅話，同一筆損失係每 100 蝕 16.33。自己每出 1，就借咗 2.02（全部由 OpenInsurance 計算，冇計紅利）。一間銀行嘅示例；係例子，唔係建議。' },
        { label: 'market', src: 'hsbcPfKfs',
          en: 'Hong Kong, HSBC’s Key Facts Statement (November 2026 edition): Hong Kong dollar loans at 1-month HIBOR + 0.75% to + 2%; “The interest rate for the loan is not subject to a cap”. On HK$100,000 a month’s interest is HK$278.52 to HK$381.26 with HIBOR at 2.63863%. At the three-year high it prints, 5.65946%, the same loan costs HK$526.80 to HK$629.54 a month (computed by OpenInsurance with the statement’s own 30-day month and 365-day year). If monthly interest is overdue for 90 days, “the policy will be surrendered to repay the outstanding loan balance”. One bank.',
          zh: '香港，滙豐產品資料概要（2026 年 11 月版）：港元貸款係 1 個月 HIBOR + 0.75% 至 + 2%；利率冇上限（原文：“The interest rate for the loan is not subject to a cap”）。HIBOR 係 2.63863% 嗰陣，借 HK$100,000 每月利息 HK$278.52 至 HK$381.26。按佢印嘅三年最高位 5.65946%，同一筆貸款每月要 HK$526.80 至 HK$629.54（OpenInsurance 計算，用概要自己嘅每月 30 日、每年 365 日）。每月利息逾期 90 日，保單會被退保還貸款（“the policy will be surrendered to repay the outstanding loan balance”）。一間銀行。' },
        { label: 'market', src: 'ccbPfKfs',
          en: 'Hong Kong, China Construction Bank (Asia)’s Key Facts Statement (May 2026): an overdraft at 1-month HIBOR + 1% to 2% (or a prime-based rate, whichever is lower, if applicable), “subject to annual renewal”; a yearly fee of 0.25% of the credit limit, at least HK$1,000; and prime + 10% on any amount over the limit. The highest 1-month HIBOR of the past three years is printed as 5.6595%. A loan renewed yearly can sit under a policy meant to be held for decades. One bank.',
          zh: '香港，中國建設銀行（亞洲）產品資料概要（2026 年 5 月）：透支形式，1 個月 HIBOR + 1% 至 2%（或者按最優惠利率計，如適用，以較低者為準），每年續期（原文：“subject to annual renewal”）；年費係信用額 0.25%，最少 HK$1,000；超出限額嘅部分收最優惠利率 + 10%。過去三年 1 個月 HIBOR 最高印明係 5.6595%。每年續期嘅貸款，可以壓喺一張打算揸幾十年嘅保單下面。一間銀行。' },
        { label: 'market', src: 'hklWp',
          en: 'The policy side, step 10’s Hong Kong Life brochure (same pinned copy): the guaranteed cash value starts from 83% of the premium. Its own example projects US$500,000 growing to US$7,630,739 at the end of policy year 55, guaranteed value and non-guaranteed bonuses together, not split out: 5.08% a year (computed by OpenInsurance). Put beside HSBC’s Hong Kong dollar loan, that is above the November 2026 range of 3.39% to 4.64% and below the 6.41% to 7.66% the same margins give at the three-year-high HIBOR. Two companies’ examples side by side, in different currencies, not a real deal: the point is that the gap can change sign.',
          zh: '保單嗰邊，第十步嘅香港人壽小冊子（同一份固定副本）：保證現金價值由保費嘅 83% 開始。佢自己嘅例子預期 US$500,000 到第 55 個保單年度完結時變成 US$7,630,739，保證價值同唔保證嘅紅利合埋計，冇分拆：即每年 5.08%（OpenInsurance 計算）。同滙豐港元貸款擺埋一齊睇，高過 2026 年 11 月嘅 3.39% 至 4.64%，但低過同一息差喺三年最高 HIBOR 之下嘅 6.41% 至 7.66%。兩間公司嘅例子並排，貨幣唔同，唔係真實交易：重點係個差距可以由正變負。' },
        { label: 'unverified',
          en: 'How many Hong Kong families have premium-financed policies, how much they owe, how many had to add security or were surrendered by a lender, and what they lost. Searched 2026-12-25: the Insurance Authority’s 2022 and 2026 circulars and the HKMA’s 2025 circular give no market totals; the Authority’s own site refuses automated reading (HTTP 403); the bank statements read give terms, not outcomes.',
          zh: '香港有幾多家庭用保費融資、總共欠幾多、幾多要加抵押或者俾貸款方退保，同埋蝕咗幾多。2026-12-25 查過：保險業監管局 2022 年同 2026 年嘅通函、金管局 2025 年嘅通函都冇市場總數；監管局自己嘅網站拒絕自動讀取（HTTP 403）；讀過嘅銀行概要只有條款，冇結果。' },
        { label: 'official', src: 'itaIns',
          en: 'Canada, Income Tax Act s. 20(1)(e.2): part of a life insurance premium can be deducted only if “an interest in the policy is assigned to a restricted financial institution in the course of a borrowing from the institution”, the assignment “is required by the institution as collateral for the borrowing”, and the loan’s interest is itself deductible. The deduction is the least of the premium, “the net cost of pure insurance in respect of the year”, and the share that relates to the loan. It is not the whole premium.',
          zh: '加拿大《所得稅法》第 20(1)(e.2) 條：要符合以下條件先可以扣一部分人壽保費：保單權益因借貸而轉讓畀受限制金融機構（原文：“an interest in the policy is assigned to a restricted financial institution in the course of a borrowing from the institution”）、轉讓係機構要求嘅抵押（“is required by the institution as collateral for the borrowing”），而且貸款利息本身可以扣稅。扣除額係三者之中最細：保費、該年嘅純保險淨成本（“the net cost of pure insurance in respect of the year”）、同貸款相關嘅部分。唔係成筆保費。' },
        { label: 'official', src: 'fcacLev',
          en: 'Canada, the Financial Consumer Agency’s own teaching module on borrowing to invest, in one line: “Increases risk as well as return”.',
          zh: '加拿大金融消費者管理局自己嘅教材，一句講借錢投資：風險同回報一齊增加（原文：“Increases risk as well as return”）。' },
        { label: 'official', src: 'abActAssign',
          en: 'Alberta, Insurance Act s. 670: once a lender gives the insurer written notice that the policy was assigned to it, “the assignee has priority of interest” over the beneficiary, unless that beneficiary was named irrevocably before the notice. If the policy was assigned as security, “the rights of a beneficiary under the contract are affected only to the extent necessary to give effect to the rights and interests of the assignee”. So the lender is paid what it is owed first, and the rest still goes to the beneficiary.',
          zh: 'Alberta《保險法》第 670 條：貸款方以書面通知保險公司保單已經轉讓畀佢之後，貸款方嘅權益排喺受益人之前（原文：“the assignee has priority of interest”），除非受益人喺通知之前已經被指定為不可撤銷。如果轉讓只係做抵押，受益人嘅權利只會喺滿足貸款方權益所需嘅範圍內受影響（“the rights of a beneficiary under the contract are affected only to the extent necessary to give effect to the rights and interests of the assignee”）。即係貸款方先攞返欠款，其餘仍然歸受益人。' },
        { label: 'official', src: 'abFpr',
          en: 'Alberta, Fair Practices Regulation (AR 128/2001) s. 4(b): when an insurer is asked for a loan, it may not make buying a policy the price of the loan. The banned practice is “informing the person that the person must purchase a product or service, including an insurance policy, from the insurer before the loan will be made”. This rule binds insurers that lend; it does not name banks.',
          zh: 'Alberta《公平行事規例》（AR 128/2001）第 4(b) 條：有人向保險公司借錢，保險公司唔可以用買保單做批出貸款嘅條件。禁止嘅做法係：話畀對方知，要先向該保險公司買產品或者服務（包括保單）先會批貸款（原文：“informing the person that the person must purchase a product or service, including an insurance policy, from the insurer before the loan will be made”）。呢條規則管借錢出去嘅保險公司，冇提到銀行。' },
        { label: 'market', src: 'clIfa',
          en: 'Canada, an insurer’s own words to advisors (Canada Life): if loan rates are higher or cash values lower than projected, “the borrower may unintentionally exceed the loan margins” and must add security or repay part. Otherwise “the lender can exercise their rights under the collateral assignment agreement and cause a partial or full surrender of the policy”, which can reduce or end the cover and may bring a tax bill. One company.',
          zh: '加拿大，一間保險公司對顧問嘅講法（Canada Life）：如果貸款利率高過預期，或者現金價值低過預期，借款人可能無意中超出貸款限額（原文：“the borrower may unintentionally exceed the loan margins”），要加抵押或者還一部分。唔係嘅話，貸款方可以行使權利，令保單部分或者全數退保（“the lender can exercise their rights under the collateral assignment agreement and cause a partial or full surrender of the policy”），保障會減少或者終止，仲可能要交稅。一間公司。' },
        { label: 'market', src: 'tdIfa',
          en: 'Canada, a lender’s own guide (TD Wealth, October 2019): lenders typically advance 90% to 100% of the cash surrender value on whole life. If the policy’s dividend rate falls while the floating loan rate rises, the borrower “must either post additional collateral, partially repay the line of credit, or surrender the policy”. Its rule of thumb: “a client should not consider an IFA unless they have the necessary assets required to support the annual premium, without borrowing”, or to repay the loan. One bank; the guide is dated.',
          zh: '加拿大，一間貸款方自己嘅指南（TD Wealth，2019 年 10 月）：終身壽險通常借到退保現金價值嘅 90% 至 100%。如果保單分紅率跌，而浮動貸款利率升，借款人要加抵押、還一部分，或者退保（原文：“must either post additional collateral, partially repay the line of credit, or surrender the policy”）。佢嘅經驗法則：客戶如果唔借錢就冇足夠資產供每年保費或者還貸款，就唔應該考慮（“a client should not consider an IFA unless they have the necessary assets required to support the annual premium, without borrowing”）。一間銀行；指南有日期。' },
        { label: 'market', src: 'eqbCsv',
          en: 'Canada, Equitable Bank’s reference rate for these loans, its CSV Prime Rate, was 4.95% as of 10 December 2026, before any margin; “Rates are subject to change at any time without notice”. The bank also says it “will no longer be accepting any new applications for insurance lending needs” (existing clients are still served), so a lender can leave this business while the policy runs on. One bank.',
          zh: '加拿大，Equitable Bank 呢類貸款嘅參考利率（CSV Prime Rate），2026 年 12 月 10 日係 4.95%，未計息差；利率可以隨時更改，唔使通知（原文：“Rates are subject to change at any time without notice”）。間銀行亦講明唔再接受新嘅保險貸款申請（“will no longer be accepting any new applications for insurance lending needs”），現有客戶照服務；即係保單仲行緊，貸款方可以退出呢門生意。一間銀行。' },
        { label: 'market', src: 'empireSol100',
          en: 'The arithmetic on step 10’s Empire Life sample contract (same pinned copy): borrowing every C$3,340 yearly premium at 4.95%, with interest added once a year and nothing repaid, leaves a loan of C$43,987 after 10 years; at 2 points more it is C$49,238. The guaranteed cash value then is C$10,550, and it is C$0 in years 1 to 9, so C$33,437 of the loan would need other security (computed by OpenInsurance). This sample is not built for financing: policies sold for it carry more early cash value. It shows why lenders ask for more than the policy. One company, one product.',
          zh: '用第十步嘅 Empire Life 樣本合約計（同一份固定副本）：每年借 C$3,340 保費，利率 4.95%，利息每年加一次，乜都唔還，10 年後欠 C$43,987；利率高 2 個百分點就係 C$49,238。嗰時保證現金價值係 C$10,550，第 1 至 9 年仲係 C$0，所以貸款入面 C$33,437 要靠其他抵押（OpenInsurance 計算）。呢個樣本唔係為融資而設：專為融資賣嘅保單，早期現金價值會高啲。佢顯示到點解貸款方唔會淨係收保單做抵押。一間公司、一個產品。' },
        { label: 'unverified',
          en: 'How many Canadian or Alberta families have an immediate financing arrangement, how much is owed, and how often a lender asks for more security or ends the policy. Searched 2026-12-25: no count was found from a regulator; the insurer’s and lenders’ pages read give terms and warnings, not outcomes. No Alberta guidance written for premium financing was found: the Alberta Insurance Act and the Fair Practices Regulation (AR 128/2001), searched in full, never use the words “premium financing”.',
          zh: '加拿大或者 Alberta 有幾多家庭做咗即時融資安排、總共欠幾多、貸款方幾常要求加抵押或者終止保單。2026-12-25 查過：搵唔到監管機構公布嘅數字；讀過嘅保險公司同貸款方網頁只有條款同警告，冇結果。亦搵唔到 Alberta 專為保費融資而寫嘅指引：全文搜尋過 Alberta《保險法》同《公平行事規例》（AR 128/2001），完全冇出現“premium financing”呢個詞。' }
      ]
    },
    {
      id: 'keeping-cover-when-money-is-tight', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('hsbcWlp'), src('hsbcWgip'), src('hkmaPh'), src('chubbIfs'), src('vhisTpl'), src('hkmaRepl'), src('iaLt'), src('abActKeep'), src('empireSol100'), src('clOffset'), src('fcacLife')],
      en: {
        title: 'Keeping cover when money is tight: what you can do before a policy lapses',
        q: 'We may not manage the next premium. Is there anything between paying in full and losing the policy?',
        gist: 'Usually, yes, if you ask in time. Depending on the policy you may be able to lower the cover and the premium, stop paying and keep a smaller policy, turn the value into cover for a set time, or pause premiums. If a payment is already missed there is a period of grace, and after a lapse there may be a way back. Less cover is still cover. Each option gives something up, and not every policy has every option. Ask the insurer in writing before a payment is missed. Education, never advice.',
        body: [
          'Before a payment is missed, any policy: ask whether the cover can be lowered, or an extra benefit dropped, to bring the premium down. You keep the policy, its start date and a smaller payout. You give up the part you cut, and getting it back later may mean new health questions.',
          'Before a payment is missed, a policy with cash value: two older options may be written in it. Reduced paid-up means you stop paying and keep a smaller policy for the rest of its term. Extended term means the cover amount stays, but only for as long as the value can buy; if you outlive it, there is nothing left. Extra benefits attached to the policy usually end in both.',
          'A policy with no cash value, such as most term and medical cover, has nothing inside it to pay with. Its choices are fewer: lower the cover, pay within the period of grace, or apply to have it back after a lapse.',
          'A premium holiday pauses payments on some flexible or investment-linked plans. The charges keep coming out of the policy’s value while nothing goes in, so it suits a short gap. If the value runs down, the policy can end. An automatic premium loan also fills a gap, but it is a debt that grows (see the dissection on borrowing against a policy).',
          'After a missed payment: the period of grace keeps life cover going for a short time, and an unpaid premium is normally taken from any payout. Medical cover may pay nothing until the premium is in. After a lapse, getting the policy back usually needs the missed premiums with interest and fresh proof of health, and someone whose health has changed may be refused.',
          'Hong Kong: these options come from the policy, not from a general right we could find in a rule. Two plans from the same insurer can differ: one lists reduced paid-up and extended term, the other does not. Alberta: the law sets a minimum period of grace, a short window to pay and get the policy back, and a longer one in which the insurer must take it back if the health proof is good. That way back closes once you have taken the cash value or a paid-up or extended option.',
          'What this means for you: write to the insurer before the premium date and ask for each option your policy has, in figures: the new cover, the new premium, how long it lasts, which benefits end, any charge or tax, and whether it can be undone. Do not cancel until you have the answers. Less cover is still cover, each option gives something up, and the family’s need decides which loss matters least. Education, never advice.'
        ],
        deeper: [
          'Where paid-up and extended cover come from: in the nineteenth century a missed premium could wipe out years of payments. Elizur Wright, the insurance commissioner of Massachusetts, argued that the value built up belonged to the policyholder and pressed for a law that kept it working as cover. The options in today’s policies descend from that idea.',
          'Paid-up and extended term are the same value cut in two shapes: a smaller amount for a long time, or the full amount for a short time. Neither is a gift. Which one leaves less of a gap depends on how long the family needs the money for.',
          'Why early years are the hard ones: a policy that has built no value yet has nothing to turn into paid-up cover. That is when lowering the cover, or buying less at the start, matters most.',
          'A warning from the replacement rules: regulators list paid-up and extended term conversions among the signs that a policy is being replaced. If someone suggests cutting this policy in order to buy a new one, that is a switch, with a switch’s costs, not a way of saving money.'
        ]
      },
      zh: {
        title: '手頭緊嗰陣點樣保住保障：保單斷之前可以做啲乜',
        q: '下一期保費可能畀唔到。喺「照畀足」同「冇咗張單」之間，仲有冇其他選擇？',
        gist: '通常有，但要趕得切問。視乎保單，你可能可以減保額兼減保費、停止供款而留低一張細啲嘅保單、將價值換成一段限定時間嘅保障，或者暫停供款。如果已經漏咗一期，有寬限期；斷咗之後，亦可能有路返轉頭。少啲保障都仍然係保障。每個選擇都要放棄啲嘢，亦唔係每張保單都有齊。漏供之前，用書面問保險公司。教育，唔係建議。',
        body: [
          '漏供之前，任何保單：問可唔可以減保額，或者取消附加保障，令保費降低。你保住張單、佢嘅生效日期同一筆細啲嘅賠償；放棄嘅係減咗嗰部分，將來想加返，可能要再答健康問題。',
          '漏供之前，有現金價值嘅保單：合約可能寫明兩個老牌選擇。減額繳清：停止供款，保留一張細啲嘅保單直到原本年期完結。展期定期：保額唔變，但只保到價值買得起嘅一段時間；過咗嗰段時間仍然在生，就乜都冇。兩種做法，附加保障通常都會終止。',
          '冇現金價值嘅保單，例如大部分定期壽險同醫療保險，入面冇錢可以用嚟頂。選擇少啲：減保額、喺寬限期內補交，或者斷咗之後申請復效。',
          '保費假期係部分靈活計劃或者投資相連計劃可以暫停供款。但收費會繼續喺保單價值度扣，而冇新錢入去，所以只適合短期周轉。價值跌得太低，保單可以終止。自動墊繳保費亦可以頂一陣，但佢係一筆會滾大嘅債（見「用保單借錢」嗰篇）。',
          '漏咗供款之後：寬限期內人壽保障會維持一段短時間，未交嘅保費通常喺賠償度扣。醫療保險可能要交咗保費先會賠。斷咗之後想攞返張單，通常要補交欠供連利息，再證明健康；健康變差咗嘅人可能會被拒絕。',
          '香港：呢啲選擇嚟自保單合約，我哋搵唔到有規例寫明嘅一般權利。同一間保險公司兩個計劃都可以唔同：一個列明減額繳清同展期定期，另一個冇。Alberta：法例定咗最短寬限期、一段短時間可以補交攞返保單，同一段較長時間，只要健康證明過關，保險公司就必須恢復。但一旦攞咗現金價值，或者用咗減額繳清或展期選擇，呢條返轉頭嘅路就會關閉。',
          '對你嘅意思：喺保費到期日之前寫信問保險公司，要佢逐個選擇用數字答：新保額、新保費、保幾耐、邊啲保障會終止、有冇收費或者稅、可唔可以還原。未有答案之前唔好取消。少啲保障都仍然係保障，每個選擇都要放棄啲嘢，邊種損失最輕，要睇屋企需要乜。教育，唔係建議。'
        ],
        deeper: [
          '減額繳清同展期定期點嚟：十九世紀嗰陣，漏一期保費可以令多年供款化為烏有。美國麻省保險專員 Elizur Wright 主張累積落嚟嘅價值屬於保單持有人，推動立法令佢繼續用嚟提供保障。今日保單入面嘅選擇，就係由呢個諗法傳落嚟。',
          '減額繳清同展期定期係同一筆價值嘅兩種切法：細啲但長，或者足額但短。兩樣都唔係送嘅。邊樣留低嘅缺口細啲，要睇屋企需要嗰筆錢幾耐。',
          '點解頭幾年最難：保單仲未累積到價值，就冇嘢可以換成繳清保障。嗰陣減保額，或者一開始就買少啲，先至最重要。',
          '轉保規則嘅提醒：監管機構將轉做減額繳清同展期定期列為轉保跡象。如果有人叫你縮細呢張單去買張新單，嗰個係轉保，有轉保嘅代價，唔係慳錢嘅方法。'
        ]
      },
      figures: [
        { label: 'market', src: 'hsbcWlp',
          en: 'Hong Kong, HSBC Life’s WholeLife Protection Plan brochure (January 2018 edition; it may no longer be on sale): if a premium is missed and the policy has value, the owner may choose surrender, “Reduced Paid-up Insurance” or “Extended Term Insurance”, “by written notice to the Company to be received by the Company before the end of the Grace Period” of 30 days. With no choice made, an automatic premium loan pays the premium while the value is enough; when it is not, “your Policy may be continued as a term insurance for a certain period”, and all the supplementary benefits end. One plan from one insurer.',
          zh: '香港，滙豐人壽 WholeLife Protection Plan 小冊子（2018 年 1 月版，可能已停售）：漏咗保費而保單有價值，持有人可以揀退保、減額繳清（“Reduced Paid-up Insurance”）或者展期定期（“Extended Term Insurance”），要喺 30 日寬限期完結前以書面通知送達（原文：“by written notice to the Company to be received by the Company before the end of the Grace Period”）。冇揀嘅話，價值夠就自動墊繳保費；唔夠，保單可能以定期壽險形式延續一段時間（“your Policy may be continued as a term insurance for a certain period”），所有附加保障終止。一間保險公司嘅一個計劃。' },
        { label: 'market', src: 'hsbcWgip',
          en: 'Hong Kong, the same insurer’s Wealth Goal plan (policy provisions WGIP-E-V02, 2026) has no paid-up or extended term option: its non-forfeiture section holds only surrender and an automatic premium loan. It does allow a smaller policy: “You may request to partially surrender this Policy by reducing the Sum insured”, within minimum amounts the insurer sets. The grace period is 30 days. After a lapse the owner may apply for reinstatement within 1 year, with proof of insurability and all overdue premiums and debts with interest, and “It will be at our sole discretion whether to accept any application for reinstatement of this Policy”. One plan from one insurer.',
          zh: '香港，同一間保險公司嘅 Wealth Goal 計劃（保單條款 WGIP-E-V02，2026 年）冇減額繳清或者展期定期：條款嘅不能作廢部分只有退保同自動墊繳保費。但可以縮細保單，即係透過減保額部分退保（原文：“You may request to partially surrender this Policy by reducing the Sum insured”），要符合保險公司定嘅最低金額。寬限期 30 日。斷咗之後可以喺 1 年內申請復效，要證明仍然受保，補交所有欠供同欠款連利息，而批唔批由保險公司全權決定（“It will be at our sole discretion whether to accept any application for reinstatement of this Policy”）。一間保險公司嘅一個計劃。' },
        { label: 'official', src: 'hkmaPh',
          en: 'Hong Kong Monetary Authority, tips on investment-linked policies (22 April 2013): a premium holiday is a temporary suspension meant for “unexpected short-term needs”. During it “all relevant fees and charges will continue to be deducted”, so the policy’s value may fall a lot. If the value drops below a set level the owner generally has to start paying again, or the policy may be ended early, with the surrender charge if it is still in the lock-in period.',
          zh: '香港金融管理局，投資相連保單提示（2013 年 4 月 22 日）：保費假期係暫時停供，用嚟應付突發嘅短期需要（原文：“unexpected short-term needs”）。期間所有相關收費會繼續扣（“all relevant fees and charges will continue to be deducted”），所以保單價值可以跌好多。價值跌穿指定水平，一般就要恢復供款，否則保單可能提早終止，仲喺鎖定期內就要畀退保收費。' },
        { label: 'market', src: 'chubbIfs',
          en: 'Hong Kong, Chubb Life’s Important Facts Statement for its Infinite regular-premium investment-linked plan (form NB339A 01/25): “Premium holiday is not allowed for first three policy years”. When one is taken, charges go on and “the value of your ILAS policy may be significantly reduced”; the policy establishment charge stays based on the original planned premium. One plan from one insurer.',
          zh: '香港，安達人壽 Infinite 定期供款投資相連計劃嘅《重要資料聲明書》（表格 NB339A 01/25）：頭三個保單年度唔准放保費假期（原文：“Premium holiday is not allowed for first three policy years”）。放假期間照收費，保單價值可能大幅減少（“the value of your ILAS policy may be significantly reduced”）；保單設立費仍然按原本嘅計劃保費計。一間保險公司嘅一個計劃。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong medical cover, the government’s VHIS Standard Plan template: the grace period must be at least 30 days. “This Policy shall continue to be in effect during the grace period but no benefits shall be payable unless the premium is paid”. If the premium is still unpaid at the end, the policy ends from the date it was due. The template has no reinstatement clause, so ask the insurer what a late payer can do.',
          zh: '香港醫療保險，政府自願醫保標準計劃範本：寬限期最少 30 日。寬限期內保單繼續有效，但未交保費就唔會賠（原文：“This Policy shall continue to be in effect during the grace period but no benefits shall be payable unless the premium is paid”）。寬限期完結仍未交，保單由到期日起終止。範本冇復效條款，遲咗交可以點做，要問保險公司。' },
        { label: 'official', src: 'hkmaRepl',
          en: 'Hong Kong Monetary Authority, circular to banks selling insurance, 20 October 2020, footnote 1: “conversion to reduced paid-up insurance” and “conversion to extended term insurance” are among the changes that can show an old policy is being replaced, next to lapse, policy loans, premium holidays and lower premiums. A bank selling a new policy has to look for them.',
          zh: '香港金融管理局致賣保險嘅銀行通函，2020 年 10 月 20 日，註腳 1：轉做減額繳清（原文：“conversion to reduced paid-up insurance”）同轉做展期定期（“conversion to extended term insurance”），同斷供、保單貸款、保費假期、減保費並列，都係舊保單可能被轉走嘅跡象。銀行賣新保單時要留意。' },
        { label: 'official', src: 'iaLt',
          en: 'How many Hong Kong policies end instead of being kept smaller: 607,890 individual policies lapsed or were surrendered in 2024 (total by OpenInsurance from the Insurance Authority’s file “LT QR (Lapse)”). The same file has a column headed “Cash Value Options”, which it does not define: 4,234 participating policies, minus 4,186 other policies, 48 in all. A negative count means corrections are mixed in, so it cannot tell us how many families kept a paid-up or extended policy.',
          zh: '香港有幾多保單係斷咗，而唔係縮細咗留低：2024 年有 607,890 張個人保單斷供或者退保（OpenInsurance 由保險業監管局檔案「LT QR (Lapse)」加總）。同一個檔案有一欄叫「Cash Value Options」，但冇解釋定義：分紅保單 4,234 張、其他保單負 4,186 張、合共 48 張。出現負數即係夾雜咗更正，所以講唔到有幾多家庭保留咗繳清或者展期保單。' },
        { label: 'unverified',
          en: 'How many Hong Kong families lower their cover, take paid-up or extended cover, pause premiums or get a lapsed policy back, and any Insurance Authority rule that obliges an insurer to offer these. Searched 2026-12-25: the Authority’s 2024 lapse file gives no usable count, its site refuses automated reading (HTTP 403), and the files it has on the banking regulator’s site that we read set no such duty.',
          zh: '香港有幾多家庭減保額、轉做繳清或者展期、暫停供款，或者攞返斷咗嘅保單；同埋保險業監管局有冇規定保險公司一定要提供呢啲選擇。2026-12-25 查過：監管局 2024 年斷供檔案冇可用嘅數，佢嘅網站拒絕自動讀取（HTTP 403），而我哋喺銀行監管機構網站讀過嘅監管局檔案冇定呢個責任。' },
        { label: 'official', src: 'abActKeep',
          en: 'Alberta Insurance Act. A policy must set out its options, if any, including “of obtaining paid-up or extended insurance” (s. 643(2)(f)(iii)); the law does not say every policy must have them. The period of grace is at least 30 days (28 for an industrial contract), and if the person dies in it “the contract is deemed to be in effect as if the premium had been paid at the time it was due”, less the premium (s. 651(3)–(4)). After it, a further 30 days to pay and get the policy back while the person is alive (s. 658(2)): 60 days from the due date in all, with no health proof asked (computed by OpenInsurance, using the minimum grace). Then up to 2 years in which the insurer must reinstate if premiums and debts are paid with interest and the proof of health is satisfactory (s. 658(3)). Neither applies if “the cash surrender value has been paid or an option of taking paid-up or extended insurance has been exercised” (s. 658(4)). Group and creditor’s group insurance are outside s. 658.',
          zh: 'Alberta《保險法》。保單要寫明有咩選擇（如有），包括取得繳清或者展期保險（原文：“of obtaining paid-up or extended insurance”，第 643(2)(f)(iii) 條）；法例冇話每張保單都一定要有。寬限期最少 30 日（industrial contract 係 28 日），期間身故，合約當作有效，好似準時交咗保費咁（“the contract is deemed to be in effect as if the premium had been paid at the time it was due”），再扣返保費（第 651(3)–(4) 條）。之後仲有 30 日，只要受保人在生，補交就攞得返保單（第 658(2) 條）：由到期日起計合共 60 日，唔使健康證明（OpenInsurance 計算，用最短寬限期）。再之後最多 2 年內，補交保費同欠款連利息，健康證明又令保險公司滿意，保險公司就必須恢復（第 658(3) 條）。如果已經攞咗現金退保價值，或者用咗繳清或展期選擇，兩條路都唔適用（“the cash surrender value has been paid or an option of taking paid-up or extended insurance has been exercised”，第 658(4) 條）。團體同債權人團體保險唔受第 658 條管。' },
        { label: 'market', src: 'empireSol100',
          en: 'What paid-up keeps, on step 10’s Empire Life sample contract (same pinned copy; C$500,000 paid on the second of two deaths, C$3,340 a year for 72 years). The paid-up option is taken “without any further evidence of insurability”, and afterwards “no premiums will be due or payable”. Stop after year 10: C$64,796 of cover stays, 12.96 of every 100, instead of C$10,550 in cash and no cover. After year 15: C$217,260 stays, 43.45 of every 100, instead of C$41,805. After year 20: C$312,432 stays, 62.49 of every 100, instead of C$71,500, and C$173,680 of later premiums are no longer due. After years 1 to 9 the paid-up value is C$0. Amounts are guaranteed in the contract, before any loan on the policy; the shares and premiums are computed by OpenInsurance. The insurer may refuse a paid-up amount under C$5,000. One company, one product.',
          zh: '繳清保險留得住幾多，用第十步嘅 Empire Life 樣本合約睇（同一份固定副本；兩人之中第二位身故時賠 C$500,000，每年供 C$3,340，供 72 年）。轉做繳清唔使再證明受保條件（原文：“without any further evidence of insurability”），之後唔使再交保費（“no premiums will be due or payable”）。第 10 年後停供：留低 C$64,796 保障，即每 100 留 12.96，而唔係攞 C$10,550 現金兼冇晒保障。第 15 年後：留低 C$217,260，每 100 留 43.45，而唔係 C$41,805。第 20 年後：留低 C$312,432，每 100 留 62.49，而唔係 C$71,500，之後 C$173,680 保費唔使再交。第 1 至 9 年後，繳清價值係 C$0。金額係合約保證，未扣保單貸款；比例同保費由 OpenInsurance 計算。繳清金額低過 C$5,000，保險公司可以拒絕。一間公司、一個產品。' },
        { label: 'market', src: 'empireSol100',
          en: 'The same contract when a payment is missed: a grace period of 31 days with the cover running, then an automatic premium loan if there is cash value, and a lapse if there is none. After a lapse the owner can apply for reinstatement within 2 years, with all overdue premiums and debts plus interest and proof of good health that satisfies the insurer. In this sample there is no cash value until year 10, so before that a missed premium leads straight from grace to lapse.',
          zh: '同一份合約，漏咗供款會點：31 日寬限期，期間保障照行；之後有現金價值就自動墊繳保費，冇就斷。斷咗之後可以喺 2 年內申請復效，要補交所有欠供同欠款連利息，健康證明亦要令保險公司滿意。呢個樣本去到第 10 年先有現金價值，所以之前漏供，寬限期一過就斷。' },
        { label: 'market', src: 'clOffset',
          en: 'Canada, an insurer’s own list for owners who must start paying again (Canada Life, participating whole life). You may be able to “decrease your base coverage to lower your premium payments, but you may have to pay taxes”. “You can request to change your policy to reduced paid-up”: no more base premiums and a smaller payout. Done too soon after buying, “your policy could lose its tax-exempt status”. One company.',
          zh: '加拿大，一間保險公司畀要重新供款嘅客戶嘅選擇清單（Canada Life，分紅終身壽險）。你可能可以減基本保額嚟降低保費，但可能要交稅（原文：“decrease your base coverage to lower your premium payments, but you may have to pay taxes”）。可以申請轉做減額繳清（“You can request to change your policy to reduced paid-up”）：唔使再交基本保費，賠償減少。買咗冇耐就做，保單可能失去免稅地位（“your policy could lose its tax-exempt status”）。一間公司。' },
        { label: 'official', src: 'fcacLife',
          en: 'Canada, the Financial Consumer Agency: “Term insurance policies don’t include cash value”. So a term policy has nothing to turn into paid-up or extended cover; lowering the cover, the period of grace and reinstatement are what is left.',
          zh: '加拿大金融消費者管理局：定期壽險冇現金價值（原文：“Term insurance policies don’t include cash value”）。所以定期保單冇嘢可以換成繳清或者展期保障；剩返減保額、寬限期同復效。' },
        { label: 'unverified',
          en: 'How many Canadian or Alberta families keep a smaller policy instead of losing it, and how many reinstatement requests are refused. Searched 2026-12-25: no count was found from a regulator, and the insurers’ documents read give terms, not outcomes. We did not read any insurer’s extended term table, so no length of time is given here for that option.',
          zh: '加拿大或者 Alberta 有幾多家庭係縮細保單而唔係失去保單，同埋幾多復效申請被拒絕。2026-12-25 查過：搵唔到監管機構公布嘅數字，讀過嘅保險公司文件只有條款，冇結果。我哋冇讀到任何保險公司嘅展期定期年期表，所以呢度唔會寫嗰個選擇保到幾耐。' }
      ]
    },
    {
      id: 'finding-and-claiming-a-policy', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('bowtieFind'), src('aiaFaq'), src('aiaList'), src('hsbcDeath'), src('sunDeath'), src('hkCap182'), src('hkCap10'), src('hkCap347'), src('icb'), src('olhiFind'), src('olhiAr'), src('fcacClaim'), src('abActClaim'), src('clDeath'), src('abUncl')],
      en: {
        title: 'Finding and claiming a policy after a death',
        q: 'Someone we love has died. Was there a policy, who can claim it, and what do we have to do, by when?',
        gist: 'Grief first: very little of this has to happen in the first days. When you are ready, look for signs of a policy, tell the insurer about the death, and ask in writing what it needs. The person named in the policy claims; if nobody is named, the estate usually does, and that takes court papers. Nothing pays out by itself, so somebody has to ask. None of the claim pages we read asks a family to hire a paid agent. Education, never advice.',
        body: [
          'First, look. Search papers, email and the phone for an insurer’s name; go through bank and card statements for regular premiums; ask the agent, the lawyer, the accountant, and every past employer, union or association, because cover through work leaves few papers at home. Premiums paid once a year are easy to miss, so look back at least a full year.',
          'If you find a sign but no policy. Hong Kong: we found no single place that searches every insurer, so a family asks them one by one. Canada: an ombudservice passes a family’s request to the insurers that take part. It needs real evidence that a policy existed, it opens only some months after the death and closes later, and it will not tell you if nothing was found.',
          'Who can claim. The named beneficiary claims directly from the insurer. If no one is named, or that person died first, the money usually goes to the policy’s owner or the owner’s estate, and the insurer will ask for the court’s grant: probate if there is a will, letters of administration if there is not. Wills and grants belong to OpenLaw; what to do in the first days belongs to OpenHealth.',
          'Which papers. Expect a claim form, proof of the death, identity papers for the person who died and for the claimant, often proof of the relationship, and bank details. A lost policy document is not the end: the insurers we read accept a signed declaration that it is lost. Order several certified copies of the death certificate, since each insurer may want one. A death soon after the policy began usually means more questions about health.',
          'How long. Report the death early, even with papers missing, and keep proof of the date. Hong Kong: the insurers we read give their own working-day targets, which start only when the papers are complete, and we found no legal deadline for paying. Alberta: the law sets a deadline for the insurer once it has enough proof, and a separate deadline for the family to go to court.',
          'What this means for you: make one list with each insurer, the date you told it, what it asked for and what you sent. Ask for any refusal in writing, with the policy term it relies on; free complaint bodies exist in both places. Be careful with anyone who asks for a fee or a share of the money before helping. And while everyone is well, tell the family which policies exist and where they are. Grief first, paperwork second. Education, never advice.'
        ],
        deeper: [
          'Why claims go missing: Pamela Herd and Donald Moynihan, who study administrative burden, name three costs that stop people getting what is already theirs: learning that it exists, doing the paperwork, and the stress of both. A death brings all three at once. One written list and one person making the calls lowers each of them.',
          'What a shared search looks like: in the United States the state regulators’ association runs a free online policy locator that passes a family’s request to insurers. Canada’s ombudservice does a similar job on a smaller scale. We found no Hong Kong equivalent.',
          'Hong Kong, spouse and children: an old law treats a policy written for the benefit of the insured’s husband, wife or child as held in trust for them, outside the estate and its debts. Whether a particular form of words meets that law is a question for a lawyer, and it does not speak for other beneficiaries, such as a parent, a partner or a friend.',
          'Two clocks that are easy to mix up: the insurer’s own date for sending in a claim, and the law’s date for starting a court case. Missing the first may only need an explanation; missing the second can end the right to sue. If a claim is disputed, ask a lawyer about the second one early, because complaining does not necessarily stop it.',
          'If the money was never claimed: in Alberta an insurer must in time hand unclaimed policy money to the province, which keeps a public register that anyone can search at no charge. That right ends too, after some years. We found no such public register for insurance money in Hong Kong.'
        ]
      },
      zh: {
        title: '有人過身之後：點樣搵保單同索償',
        q: '屋企人走咗。佢有冇買保險、邊個可以索償、要做啲乜、幾時之前要做？',
        gist: '先顧住傷心：頭幾日真係必須做嘅好少。準備好之後，搵吓有冇保單嘅痕跡，通知保險公司有人過身，用書面問佢要啲乜。保單寫明嘅受益人去索償；冇寫明，通常由遺產收，要法庭文件。錢唔會自己到，一定要有人開口問。我哋讀過嘅索償頁面，冇一個要家屬請收費代理。教育，唔係建議。',
        body: [
          '首先，搵。喺文件、電郵同電話度搵保險公司嘅名；睇銀行同信用卡月結單有冇定期保費；問保險 agent、律師、會計師，同每一個舊僱主、工會或者專業團體，因為公司提供嘅保障喺屋企好少留低文件。年繳保費好易睇漏，所以最少要睇返足一年。',
          '搵到痕跡但搵唔到保單。香港：我哋搵唔到有一個地方可以一次過查晒所有保險公司，所以家屬要逐間問。加拿大：有申訴服務會將家屬嘅要求轉交參與嘅保險公司。要有實在證據顯示有保單，過身幾個月之後先開始接受，過咗一段時間就截止，而且搵唔到係唔會通知你。',
          '邊個可以索償。寫明嘅受益人直接向保險公司索償。如果冇寫明，或者受益人先走一步，錢通常歸保單持有人或者佢嘅遺產，保險公司會要法庭嘅授予書：有遺囑就係遺囑認證，冇就係遺產管理書。遺囑同授予書屬於 OpenLaw；頭幾日要做乜屬於 OpenHealth。',
          '要乜文件。預咗要索償表格、死亡證明、死者同索償人嘅身份證明，好多時仲要關係證明同銀行戶口資料。唔見咗保單正本唔等於冇得索償：我哋讀過嘅保險公司接受簽署遺失聲明。死亡證可以申請多幾份認證副本，因為每間保險公司都可能要一份。保單生效冇耐就過身，通常會多啲關於健康嘅查問。',
          '要幾耐。就算文件未齊，都盡早通知，留低日期證明。香港：我哋讀過嘅保險公司各有自己嘅工作天目標，文件齊先開始計，而我哋搵唔到法例定明幾時之前要賠。Alberta：法例定明保險公司收到足夠證明之後要幾時之前賠，另外亦定明家屬要幾時之前入稟法庭。',
          '對你嘅意思：開一張清單，寫低每間保險公司、幾時通知、佢要乜、你交咗乜。俾人拒賠，要佢用書面講明根據邊條條款；兩地都有免費嘅投訴機構。有人未幫手就要收費或者要分成，要小心。趁大家都健康，話畀屋企人知有邊幾張保單、放喺邊。先顧傷心，後理文件。教育，唔係建議。'
        ],
        deeper: [
          '點解會冇人索償：研究行政負擔嘅學者 Pamela Herd 同 Donald Moynihan 指出，有三種代價令人攞唔到本來屬於自己嘅嘢：要知道有呢樣嘢、要做晒啲文件、同埋兩樣帶嚟嘅壓力。有人過身，三樣一齊嚟。一張清單、由一個人負責打電話，三樣都會輕啲。',
          '共用搜尋係點樣：美國各州監管機構嘅協會有免費網上保單搜尋，將家屬嘅要求轉交保險公司。加拿大嘅申訴服務做類似嘅事，規模細啲。香港，我哋搵唔到同類服務。',
          '香港，配偶同子女：有一條舊法例，將寫明為受保人丈夫、妻子或子女利益而設嘅保單，當作以信託形式為佢哋持有，唔入遺產，亦唔使用嚟還死者嘅債。某種寫法符唔符合呢條法例，要問律師；而佢亦冇講其他受益人，例如父母、伴侶或者朋友。',
          '兩個好易撈亂嘅限期：保險公司自己定嘅交表日期，同法例定嘅入稟日期。過咗第一個，可能解釋吓就得；過咗第二個，可以失去控告嘅權利。索償有爭拗，盡早問律師第二個限期，因為投訴唔一定會令佢停低。',
          '如果一直冇人索償：喺 Alberta，保險公司過咗一段時間就要將無人認領嘅保單款項交畀省政府，省政府有公開登記冊，任何人都可以免費查。呢個權利過咗若干年都會完。香港，我哋搵唔到保險款項嘅同類公開登記冊。'
        ]
      },
      figures: [
        { label: 'market', src: 'bowtieFind',
          en: 'Hong Kong, how to look: Bowtie, an insurer, tells families who do not know which company issued a policy that they will have to “check with each one individually”, using the Insurance Authority’s register of insurers for contact details. One insurer’s guide.',
          zh: '香港，點樣搵：保險公司 Bowtie 話畀唔知邊間公司出單嘅家屬聽，要逐間查（原文：“check with each one individually”），聯絡資料可以睇保險業監管局嘅保險公司登記冊。一間保險公司嘅指引。' },
        { label: 'market', src: 'aiaFaq',
          en: 'Hong Kong, AIA’s claims FAQ: send the form and papers within 90 days of the death; if later, “please supplement reason for our consideration”. “You may submit proof of death to us for recording first” and the rest when ready. A named beneficiary is paid; if the beneficiary died first, the policy’s owner; if there is no beneficiary and the owner has died, the owner’s estate, with a Grant of Probate or Letters of Administration, and for a policy issued in Hong Kong “we would only accept the legal document issued by the Judiciary of Hong Kong”. For a missing person, a court can be asked to presume death after 7 years. One insurer’s own rules.',
          zh: '香港，AIA 索償常見問題：過身後 90 日內交表格同文件；遲咗就要補充原因（“please supplement reason for our consideration”）。可以先交死亡證明備案（“You may submit proof of death to us for recording first”），其他齊咗再交。有指定受益人就賠畀受益人；受益人先走，就賠畀保單持有人；冇受益人而持有人亦已過身，就賠入持有人嘅遺產，要遺囑認證或者遺產管理書，而香港簽發嘅保單只接受香港司法機構發出嘅文件（“we would only accept the legal document issued by the Judiciary of Hong Kong”）。失蹤人士，7 年後可以向法庭申請推定死亡。一間保險公司自己嘅規則。' },
        { label: 'market', src: 'aiaList',
          en: 'Hong Kong, AIA’s document checklist for a death claim: the claim form, the death certificate (original or certified copy), the identity card of the person who died and of the beneficiary, and the “Original Policy or Policy Lost Declaration”. A doctor’s report is required if the death comes within 2 years after the policy was issued or reinstated, and a post-mortem or coroner’s report for an accidental or unnatural death. “We may ask for other documents on a case by case basis”. One insurer’s list.',
          zh: '香港，AIA 身故索償文件清單：索償表格、死亡證（正本或認證副本）、死者同受益人嘅身份證，同保單正本或者遺失聲明（“Original Policy or Policy Lost Declaration”）。保單簽發或復效後 2 年內過身，要醫生報告；意外或非自然死亡，要驗屍或死因裁判官報告。亦可能按個案要其他文件（“We may ask for other documents on a case by case basis”）。一間保險公司嘅清單。' },
        { label: 'market', src: 'hsbcDeath',
          en: 'Hong Kong, HSBC Life’s death claim form (INHK013R25): it aims to give the outcome within 7 business days “upon the receipt of all required documents”. It asks for proof of the relationship, for the doctors and hospitals seen in the last 5 years, and for the policy, or a tick beside “I declare loss of the Original Policy Document”. With no named beneficiary it asks for the probate or letters of administration, listing the policy number. One insurer’s form.',
          zh: '香港，滙豐人壽身故索償表格（INHK013R25）：目標係收齊所有文件之後（“upon the receipt of all required documents”）7 個工作天內通知結果。要關係證明、過去 5 年睇過嘅醫生同醫院，同保單正本，或者剔選遺失聲明（“I declare loss of the Original Policy Document”）。冇指定受益人，就要列明保單號碼嘅遺囑認證或遺產管理書。一間保險公司嘅表格。' },
        { label: 'market', src: 'sunDeath',
          en: 'Hong Kong, Sun Life: a claim is processed within 7 working days after the required papers arrive. Read the footnote: “Calculated from the date of claim received to the date of the first pending claim notice” or the claim result, so a request for more papers also meets the target. One insurer’s target, not a legal deadline.',
          zh: '香港，永明金融：收到所需文件後 7 個工作天內處理。要睇埋註腳：由收到索償起，計到第一次發出待補文件通知（“Calculated from the date of claim received to the date of the first pending claim notice”）或者索償結果為止，所以叫你補文件都當達標。一間保險公司嘅目標，唔係法定限期。' },
        { label: 'official', src: 'hkCap182',
          en: 'Hong Kong, Married Persons Status Ordinance (Cap. 182) s. 13: for a policy expressed to be for the benefit of the insured’s wife, husband or child, “The policy shall create a trust in favour of the objects therein named”, and while that trust is unperformed the money does not “form part of the estate of the insured or be subject to his or her debts”. Exception: if the policy was taken out to defraud creditors, they can recover the premiums paid. Other beneficiaries are not mentioned.',
          zh: '香港《已婚者地位條例》（第 182 章）第 13 條：保單寫明係為受保人嘅妻子、丈夫或子女嘅利益而設，就會為佢哋產生信託（“The policy shall create a trust in favour of the objects therein named”）；信託未履行完之前，保險金唔會成為受保人遺產嘅一部分，亦唔使用嚟還佢嘅債（原文否定：“form part of the estate of the insured or be subject to his or her debts”）。例外：如果買保單係為咗詐騙債權人，債權人可以追返已交嘅保費。條文冇提其他受益人。' },
        { label: 'official', src: 'hkCap10',
          en: 'Hong Kong, Probate and Administration Ordinance (Cap. 10) s. 60J: a person who, “without lawful authority or reasonable excuse, deals with” any part of an estate that is not set out in the schedule filed with the court or attached to the grant “commits an offence”. So when a policy pays into the estate, its number belongs in that schedule. Section 60K has a simpler route for estates that are only money, up to HK$50,000.',
          zh: '香港《遺囑認證及遺產管理條例》（第 10 章）第 60J 條：冇合法權限或合理辯解而處理遺產（“without lawful authority or reasonable excuse, deals with”），而嗰部分冇列喺交畀法庭或者附喺授予書嘅清單，即屬犯罪（“commits an offence”）。所以保單賠入遺產嘅話，保單號碼要寫入清單。第 60K 條對只有金錢、總額唔超過 HK$50,000 嘅遺產有簡單啲嘅做法。' },
        { label: 'official', src: 'hkCap347',
          en: 'Hong Kong, Limitation Ordinance (Cap. 347) s. 4(1)(a): “actions founded on simple contract or on tort” “shall not be brought after the expiration of 6 years from the date on which the cause of action accrued”. We found no separate period for life policies in that ordinance. When the clock starts on a particular claim, and whether the policy sets shorter dates, are questions for a lawyer.',
          zh: '香港《時效條例》（第 347 章）第 4(1)(a) 條：基於簡單合約或侵權嘅訴訟（“actions founded on simple contract or on tort”），由訴訟因由產生起計滿 6 年就唔可以再提出（“shall not be brought after the expiration of 6 years from the date on which the cause of action accrued”）。我哋喺呢條條例搵唔到人壽保單嘅特別期限。某宗索償幾時開始計、保單有冇更短嘅日期，要問律師。' },
        { label: 'official', src: 'icb',
          en: 'Hong Kong, if a claim is refused: the Insurance Complaints Bureau is free to complainants, takes personal policies only, handles disputes up to HK$1,500,000, and must be asked within 6 months of the insurer’s final decision.',
          zh: '香港，索償俾人拒絕：保險投訴局對投訴人免費，只處理個人保單，處理上限 HK$1,500,000 嘅爭議，要喺保險公司最終決定後 6 個月內投訴。' },
        { label: 'official', src: 'olhiFind',
          en: 'Canada, OLHI’s search for a deceased person’s policy: the death must be more than 3 months and less than 2 years ago, the policy a life policy issued in Canada, and the family must have searched first and hold “specific information suggesting that a policy exists”, such as a line in a will. “OLHI does not search insurers’ records directly”: it adds the name to a list sent monthly to the insurers that take part. If one finds a policy, “the insurer will contact the beneficiary or the estate directly”, if it is permitted to; otherwise you hear nothing (“OLHI does not follow up on search results”). Some group policies, and insurers that do not take part, are missed.',
          zh: '加拿大，OLHI 嘅已故人士保單搜尋：過身要超過 3 個月、少過 2 年；要係加拿大簽發嘅人壽保單；家屬要自己搵過先，並且有具體資料顯示有保單（“specific information suggesting that a policy exists”），例如遺囑提過。OLHI 唔會直接查保險公司紀錄（“OLHI does not search insurers’ records directly”），而係將名加入每月發畀參與公司嘅名單。搵到嘅話，保險公司會直接聯絡受益人或遺產（“the insurer will contact the beneficiary or the estate directly”），前提係佢獲准咁做；搵唔到就冇消息（“OLHI does not follow up on search results”）。部分團體保單同冇參與嘅公司會查漏。' },
        { label: 'official', src: 'olhiAr',
          en: 'Canada, how many families look: OLHI’s 2026 Annual Report counts 3,537 policy searches among 6,813 inquiries in the year ended 31 Mar 2026, next to 2,258 about complaints and 1,018 asking for help: about 52 in every 100 (computed by OpenInsurance). “Our services are free to consumers”. How many searches found a policy is not published, and Alberta’s searches are not split out.',
          zh: '加拿大，幾多家庭喺度搵：OLHI 2026 年報，截至 2026 年 3 月 31 日嘅年度，6,813 宗查詢之中 3,537 宗係搵保單，另外 2,258 宗關於投訴、1,018 宗求助：每 100 宗大約 52 宗（OpenInsurance 計算）。服務對消費者免費（“Our services are free to consumers”）。幾多宗真係搵到保單冇公布，Alberta 嘅搜尋亦冇分開列。' },
        { label: 'official', src: 'fcacClaim',
          en: 'Financial Consumer Agency of Canada: contact the insurer as soon as possible, because most insurers set a date for sending in a claim. “The limit usually varies from 90 days to 12 months from the date of the loss or event”; the policy says which. Expect to give “a death certificate for a life insurance claim”. The page covers all kinds of insurance, and points families with a lost policy to OLHI.',
          zh: '加拿大金融消費者局：盡快聯絡保險公司，因為大部分都有交索償嘅限期，通常由事發起計 90 日至 12 個月（“The limit usually varies from 90 days to 12 months from the date of the loss or event”），以保單為準。預咗要交死亡證（“a death certificate for a life insurance claim”）。呢頁講所有種類嘅保險，搵唔到保單嘅家屬就指去 OLHI。' },
        { label: 'official', src: 'abActClaim',
          en: 'Alberta Insurance Act s. 674: once the insurer has sufficient evidence of the death, the age of the person insured, the claimant’s right and the beneficiary’s name and age, it must “within 30 days after receiving the evidence, pay the insurance money to the person entitled to it”. If it does not, s. 688 lets anyone ask the court to order payment. Section 677: a court case over a death benefit “must be commenced not later than the earlier of” “2 years after the date evidence is furnished under section 674” and “6 years after the date of the death”. Section 680: a court may presume death when a person has not been heard of for 7 years.',
          zh: 'Alberta《保險法》第 674 條：保險公司收到足夠證據，證明有人過身、受保人年齡、索償人嘅權利同受益人姓名年齡之後，要喺 30 日內賠（“within 30 days after receiving the evidence, pay the insurance money to the person entitled to it”）。唔賠，第 688 條容許任何人向法庭申請命令付款。第 677 條：身故賠償嘅訴訟要喺兩個日期之中較早嗰個之前提出（“must be commenced not later than the earlier of”）：交證據後 2 年（“2 years after the date evidence is furnished under section 674”），或者過身後 6 年（“6 years after the date of the death”）。第 680 條：7 年冇音訊，法庭可以推定死亡。' },
        { label: 'market', src: 'clDeath',
          en: 'Canada, Canada Life: the money is not paid automatically. “Their beneficiary must file a claim with the insurer”, with a completed form and a copy of the death certificate. It says “90% of death benefits are paid to beneficiaries within 8 business days” of getting the information it needs (individual life claims paid in 2022). One insurer’s own figure.',
          zh: '加拿大，Canada Life：賠償唔會自動發放，受益人一定要提出索償（“Their beneficiary must file a claim with the insurer”），交填好嘅表格同死亡證副本。佢話收齊所需資料之後，90% 嘅身故賠償喺 8 個工作天內賠出（“90% of death benefits are paid to beneficiaries within 8 business days”；2022 年賠出嘅個人人壽索償）。一間保險公司自己嘅數字。' },
        { label: 'official', src: 'abUncl',
          en: 'Alberta’s unclaimed property register: “Amount owed by insurer on a life or endowment policy or an annuity” counts as abandoned after 3 years and must then be handed to the province. Searching costs nothing and “There is no charge to submit a claim”, though holding costs may be deducted. A claim must be made within 10 years after the province received the money. Someone paid to find it needs a written agreement and may take at most 10% of the value. On 31 March 2026 the register held about 325,631 items worth about C$178 million, all kinds of property; insurance is not split out.',
          zh: 'Alberta 無人認領財產登記冊：保險公司喺人壽、儲蓄壽險或年金保單欠嘅款項（“Amount owed by insurer on a life or endowment policy or an annuity”），3 年後當作被放棄，要交畀省政府。查冊免費，提出申領都唔收費（“There is no charge to submit a claim”），但可能扣保管成本。要喺省政府收到款項後 10 年內申領。收費幫人搵嘅，要有書面協議，最多收價值嘅 10%。2026 年 3 月 31 日，登記冊有大約 325,631 項，總值約 C$178 million（一億七千八百萬加元），包括所有種類嘅財產，保險冇分開列。' },
        { label: 'unverified',
          en: 'Hong Kong: how many policies are never claimed, how long death claims really take across the market, and whether any official body will search all insurers for a family. Searched 2026-12-25: the insurers’ federation’s home page, the insurers’ pages cited here, the Insurance Ordinance and open web search show no such count, legal payment deadline or shared search; the Insurance Authority’s website refuses automated reading, so ask it directly.',
          zh: '香港：幾多保單一直冇人索償、全市場身故索償實際要幾耐、有冇官方機構可以幫家屬查晒所有保險公司。2026-12-25 查過：保險業聯會主頁、本篇引用嘅保險公司頁面、《保險業條例》同公開網上搜尋，都見唔到呢啲數字、法定賠付限期或者共用搜尋；保險業監管局網站拒絕自動讀取，所以要直接問佢。' },
        { label: 'unverified',
          en: 'Canada and Alberta: how many life policies are never claimed, how often a search finds one, and how much of the unclaimed property register is insurance money. Searched 2026-12-25: OLHI’s annual report and search page, the consumer agency’s claim page and Alberta’s unclaimed property page publish none of these.',
          zh: '加拿大同 Alberta：幾多人壽保單一直冇人索償、搜尋有幾常搵到、無人認領財產登記冊入面有幾多係保險款項。2026-12-25 查過：OLHI 年報同搜尋頁、消費者局索償頁、Alberta 無人認領財產頁都冇公布。' }
      ]
    },
    {
      id: 'cover-through-work', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('ths84'), src('ldInsure'), src('ldGuide'), src('aiaExec'), src('aiaStep'), src('cignaConv'), src('icb'), src('scWork'), src('clhiaFacts'), src('abActGroup'), src('abGovPlan'), src('clConv')],
      en: {
        title: 'Cover through work',
        q: 'My job gives us life or medical cover. What does it really give, and what is left on the day the job ends?',
        gist: 'Cover through work is real cover, often with no health questions, so use it. But the contract belongs to the employer: it can change, and it usually ends with the job, sometimes just when the family’s health has changed. Some plans let a leaver keep part of it, for a few weeks only. Check the booklet, and ask HR in writing before the last day what ends, when, and what can be kept. Education, never advice.',
        body: [
          'What it gives. Medical cover through work helps with bills for the employee and, in some plans, the family. Life cover through work, where there is any, pays a sum if the employee dies, often tied to salary. Because the insurer takes the whole group at once, people whose own applications might be refused can be covered. That is worth a great deal to a family with an illness.',
          'What it leaves out. The amount is set by the plan, not by what your family needs. The plan can have limits, exclusions and waiting periods like any other. The employer can change insurer, cut the plan or stop it. And a job that offers medical cover may offer no life cover at all: they are two separate things, so ask about each.',
          'The insurance every Hong Kong employer must buy is something else. It pays for injury and death caused by work. It does not pay for an ordinary illness, or for a death that has nothing to do with the job. It is not life insurance and it is not medical insurance, even though it comes with every job.',
          'What ends with the job. Usually all of it, for the whole family, on the last day of work or soon after. The date is in the booklet. A new employer’s plan may start later, may be smaller, or may not exist, and a new policy of your own may ask about every illness since. The gap between the two is where a family is most exposed.',
          'What can be kept. Hong Kong: the insurers we read offer some leavers a personal medical plan without new health questions, inside a short window; in one plan only if the employer chose that option. Alberta: many group life plans let a leaver turn the cover into a personal policy without health questions, also inside a short window. The personal policy is priced for you alone and may give less. We found no law in either place that promises this to everyone.',
          'What this means for you: count cover through work, but do not lean on it alone. Now, while nothing is wrong, check the booklet for the amounts, the end date and any right to convert. Before the last day, ask HR in writing for the same things and for the name of the insurer, then ask the insurer for the form and the price. Do not cancel anything of your own until the new cover has started. Education, never advice.'
        ],
        deeper: [
          'Why the group gets in without health questions: Michael Rothschild and Joseph Stiglitz showed in 1976 what happens when buyers know their own risk better than the insurer does: people who expect to claim buy more, and prices or terms shift against everyone. A workplace group forms for another reason, the job, so the insurer worries less about who is joining.',
          'Why the window to convert is so short: the same reason in reverse. Leavers who are ill have the most to gain from converting, and healthy ones can shop elsewhere. A short window and a higher price are how insurers limit that. For a family with an illness the right can be worth far more than its price suggests, so the date matters most to those least able to miss it.',
          'Staying for the insurance: the economist Brigitte Madrian found in 1994 that Americans with health cover through work changed jobs less often when they had no other cover to fall back on. It is called job lock. Hong Kong and Alberta have public hospitals, so the pull should be weaker, but we found no measurement of it in either place.',
          'Alberta’s paper trail: the law makes the insurer issue a certificate for each employee, which must say when the cover ends and what rights, if any, remain. “If any” matters: the law asks for the rights to be written down, not for them to exist. The employee can also ask for a copy of the group policy, and can enforce the cover in their own name.',
          'If a claim is disputed: Hong Kong’s free complaints bureau takes personal policies only, so a dispute under an employer’s group policy falls outside it. Ask the insurer and HR for the reason in writing, and ask a lawyer or the Labour Department where the matter concerns the employment terms.'
        ]
      },
      zh: {
        title: '公司提供嘅保障：份工俾到啲乜，走嗰日剩返啲乜',
        q: '份工有人壽或者醫療保障。實際上保到啲乜？離職嗰日，仲剩低啲乜？',
        gist: '公司提供嘅保障係真保障，好多時唔使答健康問題，有就好好利用。但份合約屬於僱主：可以改，通常亦會同份工一齊完，有時偏偏係屋企人健康啱啱轉差嗰陣。有啲計劃容許離職嘅人留返一部分，但只有幾個星期時間。睇清楚福利手冊，喺最後一日之前用書面問人事部：邊啲會完、幾時完、邊啲可以留。教育，唔係建議。',
        body: [
          '俾到啲乜。公司醫療保障幫手俾員工嘅醫療費，有啲計劃連屋企人都保。公司人壽保障（如果有）喺員工過身時賠一筆錢，好多時同人工掛鈎。因為保險公司一次過收成班人，自己去買可能會俾人拒絕嘅人都可以受保。屋企有人有病，呢樣嘢好有價值。',
          '保唔到啲乜。保額由計劃定，唔係按你屋企嘅需要定。計劃同其他保險一樣，可以有上限、不保事項同等候期。僱主可以轉保險公司、削減計劃或者停咗佢。有醫療保障嘅工，亦可能完全冇人壽保障：呢兩樣係分開嘅，要逐樣問。',
          '香港每個僱主都一定要買嗰份保險，係另一回事。佢賠嘅係因工受傷同因工死亡。普通病唔賠，同份工無關嘅死亡都唔賠。雖然每份工都有，但佢唔係人壽保險，亦唔係醫療保險。',
          '份工完咗，邊啲會完。通常係全部，連屋企人嗰份，喺最後工作日或者之後好快就完。日期寫喺福利手冊。新僱主嘅計劃可能遲啲先開始、可能細啲、亦可能冇；自己買新保單，就可能要交代呢幾年所有病歷。兩份保障之間嘅空檔，就係一家人最冇遮掩嘅時候。',
          '邊啲可以留。香港：我哋讀過嘅保險公司，容許部分離職員工喺一段短時間內轉做個人醫療計劃，唔使再答健康問題；其中一個計劃，要僱主當初揀咗呢個選項先有。Alberta：好多團體人壽計劃容許離職員工喺短時間內轉做個人保單，亦唔使答健康問題。個人保單按你自己一個人計價，保障可能少啲。兩地我哋都搵唔到有法例保證人人都有呢個權利。',
          '對你嘅意思：公司保障要計入去，但唔好淨係靠佢。趁而家冇事，睇清楚福利手冊寫嘅保額、終止日期同有冇轉換權。最後一日之前，用書面問人事部同樣嘅嘢，連埋保險公司個名，再問保險公司攞表格同價錢。新保障未開始之前，唔好取消自己手上嘅保單。教育，唔係建議。'
        ],
        deeper: [
          '點解成班人入唔使答健康問題：Michael Rothschild 同 Joseph Stiglitz 喺 1976 年指出，如果買家比保險公司更清楚自己嘅風險，預計會索償嘅人就會買多啲，價錢或者條款就會變到對所有人都差咗。一間公司嘅員工係因為份工先走埋一齊，所以保險公司冇咁擔心係邊啲人加入。',
          '點解轉換嘅時間咁短：同一個道理，反轉嚟睇。有病嘅離職員工最著數，健康嘅可以去第二度買。時間短、價錢貴，就係保險公司限制呢件事嘅方法。對屋企有病人嘅家庭，呢個權利嘅價值可以遠高過佢個價錢，所以最唔可以錯過日期嘅，正正係佢哋。',
          '為咗保險而唔轉工：經濟學家 Brigitte Madrian 喺 1994 年發現，美國有公司醫療保障嘅人，如果冇其他保障可以依靠，就會少啲轉工。呢個現象叫 job lock。香港同 Alberta 都有公立醫院，影響理應細啲，但兩地我哋都搵唔到有人量度過。',
          'Alberta 嘅文件：法例要保險公司為每個員工發一份證明書，寫明保障幾時完，同埋之後仲有咩權利（如果有）。「如果有」好重要：法例要求寫低啲權利，冇要求一定要有。員工亦可以索取團體保單副本，並且用自己名義追討保障。',
          '索償有爭拗：香港免費嘅投訴機構只處理個人保單，所以僱主團體保單嘅爭議佢唔受理。用書面向保險公司同人事部問清楚理由；如果涉及僱傭條款，就問律師或者勞工處。'
        ]
      },
      figures: [
        { label: 'official', src: 'ths84',
          en: 'Hong Kong, how many people: in the household survey of October 2024 to January 2025, 3,632,100 people (51% of the population) had medical benefits from an employer, medical insurance they bought, or both. 1,176,800 had both, 1,112,900 had only the employer’s, 1,342,400 only their own. So of 2,289,700 people with an employer’s medical benefits, about 49 in every 100 had no medical insurance of their own (computed by OpenInsurance). The release does not count life cover.',
          zh: '香港，幾多人有：2024 年 10 月至 2025 年 1 月嘅住戶統計調查，3,632,100 人（人口嘅 51%）有僱主醫療福利、自己買嘅醫療保險，或者兩樣都有。1,176,800 人兩樣都有，1,112,900 人只有僱主嗰份，1,342,400 人只有自己買嗰份。即係 2,289,700 個有僱主醫療福利嘅人之中，每 100 個大約 49 個冇自己嘅醫療保險（OpenInsurance 計算）。新聞公報冇統計人壽保障。' },
        { label: 'official', src: 'ldInsure',
          en: 'Hong Kong, the insurance every employer must have: section 40 of the Employees’ Compensation Ordinance makes all employers insure their liability for injuries at work, for all employees, “irrespective of the length of employment contract or working hours, full-time or part-time”. An employer without it can be fined up to HK$100,000 and jailed for 2 years. It covers the employer’s liability for work injuries. It is not life or medical cover.',
          zh: '香港，每個僱主都要有嘅保險：《僱員補償條例》第 40 條規定所有僱主為所有員工嘅工傷責任投保，唔理合約長短、全職定兼職（“irrespective of the length of employment contract or working hours, full-time or part-time”）。冇買嘅僱主最高可以罰款 HK$100,000 同監禁 2 年。佢保嘅係僱主對工傷嘅責任，唔係人壽或者醫療保障。' },
        { label: 'official', src: 'ldGuide',
          en: 'Hong Kong, what is paid if work causes the death: for an accident or listed occupational disease “arising out of and in the course of” employment, the employer is liable “to pay compensation for death to his surviving members of the family”: 84 months’ earnings if the employee was under 40, 60 months’ from 40 to under 56, 36 months’ at 56 or above. The guide’s notes set floors and ceilings on these sums. A death with no link to work is outside it.',
          zh: '香港，因工死亡賠幾多：意外或者指明嘅職業病，要係因工並且喺受僱期間發生（“arising out of and in the course of”），僱主先要向家屬賠償（“to pay compensation for death to his surviving members of the family”）：員工未滿 40 歲，賠 84 個月收入；40 歲至未滿 56 歲，60 個月；56 歲或以上，36 個月。指南嘅附註為金額設咗上下限。同工作無關嘅死亡唔包。' },
        { label: 'market', src: 'aiaExec',
          en: 'Hong Kong, a right the employer has to choose: in AIA’s Executive Protect group plan, a company with 10 or more employees is told “you can select Conversion Option for your executives”. Then a leaver or retiree aged 65 or below who passed the health check on joining and was “covered in the same plan for at least two consecutive years” can move to a specified personal medical plan “without requiring additional health information”. If the employer did not select it, the brochure gives no such right. One insurer’s plan.',
          zh: '香港，要僱主揀先有嘅權利：AIA 嘅 Executive Protect 團體計劃，有 10 個或以上員工嘅公司可以為行政人員揀轉換選項（“you can select Conversion Option for your executives”）。咁樣，65 歲或以下、加入時通過健康審核、並且連續受保最少兩年（“covered in the same plan for at least two consecutive years”）嘅人，離職或者退休時可以轉去指定嘅個人醫療計劃，唔使再交健康資料（“without requiring additional health information”）。僱主冇揀，小冊子就冇寫有呢個權利。一間保險公司嘅計劃。' },
        { label: 'market', src: 'aiaStep',
          en: 'Hong Kong, a plan the employee buys: members of an AIA group medical scheme can apply for StepUp Medical Protection Plan 2 “Within 30 days prior to or after termination of their coverage”, among other windows. No health check applies if the room type is the “same as or lower than what the insured is entitled to” under the group scheme; a higher one needs a check. The member pays the premium. One insurer’s plan.',
          zh: '香港，員工自己買嘅計劃：AIA 團體醫療計劃成員可以喺團體保障終止前後 30 日內（“Within 30 days prior to or after termination of their coverage”）申請 StepUp Medical Protection Plan 2，另外仲有其他申請時段。病房級別同團體計劃一樣或者低啲（“same as or lower than what the insured is entitled to”），唔使健康審核；高啲就要。保費由成員自己俾。一間保險公司嘅計劃。' },
        { label: 'market', src: 'cignaConv',
          en: 'Hong Kong, Cigna’s Conversion Plan: leavers and their dependants apply “Within 30 days prior to or after termination” of the group cover, and must have been in Cigna’s group plan “for at least 12 months in total at the time of conversion”, at a company with at least 10 full-time employees. No health check if the room type is the same or lower. Family members on the group plan must move together with the employee, unless they already hold the top-up plan. The brochure’s code points to 2021: ask whether it is still offered.',
          zh: '香港，Cigna 嘅轉換計劃：離職員工同家屬要喺團體保障終止前後 30 日內申請（“Within 30 days prior to or after termination”），並且轉換時合共受 Cigna 團體計劃保障最少 12 個月（“for at least 12 months in total at the time of conversion”），公司要有最少 10 個全職員工。病房級別一樣或者低啲，唔使健康審核。團體計劃內嘅家屬要同員工一齊轉，除非已經有附加計劃。小冊子編號似係 2021 年：要問清楚而家仲有冇。' },
        { label: 'official', src: 'icb',
          en: 'Hong Kong, if a claim is disputed: the Insurance Complaints Bureau is free but takes personal insurance policies only, not group policies. A dispute under an employer’s group policy falls outside it.',
          zh: '香港，索償有爭拗：保險投訴局免費，但只處理個人保單，唔包團體保單。僱主團體保單嘅爭議佢唔受理。' },
        { label: 'official', src: 'scWork',
          en: 'Canada, how many employees: in July 2026, “63.8% of employees had access to either medical or dental benefits through their job and 52.8% had access to disability benefits” (aged 15 and older). Among the self-employed, 39.4% had supplementary health cover from any private plan. All provinces together: this release does not split out Alberta, and does not count life cover.',
          zh: '加拿大，幾多員工有：2026 年 7 月，63.8% 員工透過份工有醫療或者牙科福利，52.8% 有傷殘福利（“63.8% of employees had access to either medical or dental benefits through their job and 52.8% had access to disability benefits”；15 歲或以上）。自僱人士之中，39.4% 有私人補充醫療保障。全部省份合計：呢份公布冇分開列 Alberta，亦冇統計人壽保障。' },
        { label: 'market', src: 'clhiaFacts',
          en: 'Canada, the insurers’ trade body: “Ninety-two per cent of health insurance is purchased through a group plan”, and 27 million Canadians can get prescription drugs through workplace benefits. Life insurance is the other way round: 84% is bought by individuals, and individual policies hold 66% of the total cover in force. Figures for 2025, the industry’s own count, all provinces together.',
          zh: '加拿大，保險公司嘅行業公會：92% 嘅健康保險係經團體計劃買（“Ninety-two per cent of health insurance is purchased through a group plan”），2,700 萬（27 million）加拿大人透過公司福利攞到處方藥。人壽保險就倒轉：84% 由個人購買，個人保單佔有效總保額嘅 66%。2025 年數字，業界自己統計，全部省份合計。' },
        { label: 'official', src: 'abActGroup',
          en: 'Alberta Insurance Act: each employee must get a certificate that sets out “the circumstances in which the insurance terminates and the rights, if any, on termination of the insurance” (s. 645 for life, s. 703 for accident and sickness). A group life insured “may, in his or her own name, enforce a right given to the group life insured under a contract” (s. 671) and can ask for a copy of the group policy (s. 642(5)). If the group contract itself ends, the insurer stays liable for a disability that began before, if it is “reported to the insurer within the 6-month period following the termination” or a longer one in the contract (ss. 659, 702). We found no right to convert in the Act’s life or accident and sickness parts; we did not read every regulation.',
          zh: 'Alberta《保險法》：每個員工都要收到證明書，寫明保障幾時終止同終止時嘅權利（如果有）（“the circumstances in which the insurance terminates and the rights, if any, on termination of the insurance”；人壽第 645 條，意外及疾病第 703 條）。團體人壽受保人可以用自己名義追討合約俾佢嘅權利（“may, in his or her own name, enforce a right given to the group life insured under a contract”；第 671 條），亦可以索取團體保單副本（第 642(5) 條）。如果係成份團體合約終止，之前已經開始嘅傷殘，只要喺 6 個月內或者合約寫明嘅更長時間內通知（“reported to the insurer within the 6-month period following the termination”），保險公司仍然要負責（第 659、702 條）。我哋喺條例嘅人壽同意外及疾病部分搵唔到轉換權；規例就冇逐條讀晒。' },
        { label: 'official', src: 'abGovPlan',
          en: 'Alberta, one employer’s plan in full view: the province’s handbook for its own managers and non-union staff (July 2026). Core life cover is 1 or 2.5 times salary, up to C$400,000. Life, dental, medical and drug cover all end “on the last day of the pay period” in which the job ends. Life cover can become a personal policy with Canada Life “without providing evidence of insurability, if you apply within 31 days from the reduction or termination”, for employees aged 70 or younger, up to C$200,000 per policy and C$400,000 in total. If the employee dies, eligible dependants keep medical, dental and drug cover for 90 days. One employer’s plan, not a rule for others.',
          zh: 'Alberta，睇吓一個僱主嘅計劃：省政府俾自己管理層同非工會員工嘅福利手冊（2026 年 7 月）。基本人壽保障係年薪嘅 1 倍或者 2.5 倍，上限 C$400,000。人壽、牙科、醫療同藥物保障，全部喺離職嗰個支薪期嘅最後一日終止（“on the last day of the pay period”）。人壽保障可以轉做 Canada Life 個人保單，唔使健康證明，但要喺減少或者終止後 31 日內申請（“without providing evidence of insurability, if you apply within 31 days from the reduction or termination”），限 70 歲或以下，每張保單上限 C$200,000，合共 C$400,000。員工過身，合資格家屬嘅醫療、牙科同藥物保障保留 90 日。一個僱主嘅計劃，唔係其他僱主嘅規則。' },
        { label: 'market', src: 'clConv',
          en: 'Canada, Canada Life: “You may be able to convert your group life insurance coverage to an individual policy” when the job status changes or you reach a certain age. In most cases it must happen “within the first 31 days after the reduction or loss of your group coverage and before the age of 65”. One insurer’s page; the plan’s own booklet decides.',
          zh: '加拿大，Canada Life：工作狀況改變或者到咗某個年齡，你或者可以將團體人壽轉做個人保單（“You may be able to convert your group life insurance coverage to an individual policy”）。多數情況要喺保障減少或者失去後 31 日內，並且未滿 65 歲（“within the first 31 days after the reduction or loss of your group coverage and before the age of 65”）。一間保險公司嘅網頁；以計劃自己嘅手冊為準。' },
        { label: 'unverified',
          en: 'Hong Kong: how many people have life cover through work, how large it is, how many leavers convert their medical cover, and what the personal plan then costs them. Searched 2026-12-25: the survey release counts medical benefits only, the insurers’ brochures cited here give rules and not take-up, and we found no Hong Kong law that gives a leaver a right to convert. The Insurance Authority’s website refuses automated reading, so ask it directly.',
          zh: '香港：幾多人有公司人壽保障、保額幾大、幾多離職員工有轉換醫療保障，同埋轉咗之後個人計劃要幾錢。2026-12-25 查過：統計調查公報只計醫療福利，本篇引用嘅保險公司小冊子只講規則，冇講幾多人用；我哋亦搵唔到有香港法例俾離職員工轉換權。保險業監管局網站拒絕自動讀取，所以要直接問佢。' },
        { label: 'unverified',
          en: 'Alberta: how many employees have life cover through work, how many convert it in time, and how many are left with none. Searched 2026-12-25: the federal release, the trade body’s fact book, the Act and the pages cited here publish none of these. Statistics Canada has an article that splits medical and dental benefits by province, but it refuses automated reading, so it is not quoted.',
          zh: 'Alberta：幾多員工有公司人壽保障、幾多人趕得切轉換、幾多人最後乜都冇。2026-12-25 查過：聯邦統計公布、行業公會年報、保險法同本篇引用嘅網頁都冇公布。加拿大統計局有一篇文章按省份列出醫療同牙科福利，但佢拒絕自動讀取，所以呢度冇引用。' }
      ]
    },
    {
      id: 'what-public-cover-already-gives', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('haFees'), src('haCap'), src('haWaiver'), src('swdGuide'), src('swdSsa'), src('swdSsaAmt'), src('mpfaEarly'), src('cppDeath'), src('cppSurv'), src('cppAmt'), src('cppChild'), src('cppDis'), src('cppDisAmt'), src('eiSick'), src('eiRates'), src('ahcip'), src('aishSum'), src('aishElig'), src('abFuneral')],
      en: {
        title: 'What public cover already gives',
        q: 'If one of us dies, falls seriously ill or can no longer work, what does the government already give, before we buy any policy?',
        gist: 'More than many families expect, and less than most families live on. Public hospitals carry most of the cost of a serious illness in both places. After a death, Alberta families may get a monthly pension from the Canada Pension Plan; Hong Kong mainly offers means-tested help and the person’s own MPF savings. Amounts change, so check the official page. Little is automatic: apply, and apply early. Education, never advice.',
        body: [
          'Start here, not with a policy. Public cover is the floor your family already stands on. A policy is for the gap between that floor and what your family needs each month. If you do not know the floor, you can buy too much, or miss the one hole that matters.',
          'Illness. Hong Kong: a public hospital charges a small daily fee, a yearly cap limits what a patient pays, and families with low income and savings can have the fees waived. Drugs and devices the hospital lists as self-financed stay outside the cap. Alberta: the public plan pays for doctors and hospital stays. It leaves out most prescription drugs taken at home, ambulance trips and routine dental care.',
          'Not being able to work. Hong Kong: the Disability Allowance has no means test, but it is a modest monthly sum for severe disability, not a replacement for a salary. MPF savings can be taken out early for total incapacity or terminal illness. Alberta: federal sickness benefits pay part of a wage for some months, if you worked enough hours. After that there is a federal disability pension for people who paid in, and a provincial income for severe disability with a limit on assets.',
          'After a death. Alberta: if the person paid into the Canada Pension Plan long enough, the family can claim a one-time payment, a monthly pension for the spouse or partner, and a monthly amount for each child. Hong Kong: in the official pages we read, we found no monthly pension for a widow, widower or child that comes simply from the death. There is the MPF, which goes into the estate, and means-tested assistance if the family has little left.',
          'What it leaves out. The mortgage, the salary that stopped, the years until the children are grown. Waiting for treatment that is not urgent. Anyone who does not meet the residence, contribution or work rules, which matters most to newcomers, the self-employed and people who have been out of work. We found no page in either place that promises to keep a family at its old standard of living.',
          'What this means for you: write down which of these your family would qualify for today, and what each pays a month. Amounts change, many of them every January, February or April, so check the official page on the day. Little is automatic: someone has to apply, and applying late can lose months. Then look at the gap that is left, and only then at a policy. Education, never advice.'
        ],
        deeper: [
          'Where the idea of a floor comes from: William Beveridge’s 1942 report for the British government proposed social insurance that pays a national minimum, and deliberately left room for people to add more of their own. Both halves still matter: the floor is meant to be a floor, and it was never meant to be the whole house.',
          'Why governments carry these risks at all: in “When All Else Fails” (2002) the historian David Moss describes government as the ultimate risk manager. It can make everyone join and spread a loss over a whole country, which a private insurer cannot. That is why public cover asks no health questions, and also why its rules are the same for every family, whatever yours needs.',
          'Two kinds of public cover, and why it matters which one you have. The Canada Pension Plan and Employment Insurance are earned: you qualify because you paid in, and savings do not count against you. Hong Kong’s CSSA, the hospital fee waiver, Alberta’s AISH and its funeral benefit are tested: what you own and earn decides. Hong Kong’s Disability Allowance is a third kind, with neither contributions nor a means test.',
          'Policies and tested benefits touch each other. For CSSA, the cash value of an insurance policy counts as an asset, and a payout has to be reported. Alberta’s funeral benefit looks at a life insurance payout too. A private disability plan may pay less once the federal disability benefit is approved. Before buying or cashing in a policy while on a tested benefit, ask the benefit office first, in writing.',
          'MPF is savings, not insurance: what comes out is what went in, with gains, losses and fees. For someone who dies young it can be small. It also belongs to the estate, so the family needs a grant from the court before it is paid. Wills and grants are OpenLaw’s; the first days after a death are OpenHealth’s.'
        ]
      },
      zh: {
        title: '公共保障本身已經俾到啲乜',
        q: '如果我哋其中一個過身、患重病或者做唔到嘢，未買任何保單之前，政府本身已經俾到啲乜？',
        gist: '多過好多家庭以為，但少過大部分家庭嘅日常開支。兩地嘅公立醫院都承擔咗重病嘅大部分費用。有人過身之後，Alberta 家庭可能有加拿大退休金計劃（CPP）嘅每月撫恤金；香港主要係要審查入息資產嘅援助，同埋過身嗰位自己嘅強積金。金額會變，要睇返官方網頁。好少嘢會自動到手：要申請，而且要早。教育，唔係建議。',
        body: [
          '由呢度開始，唔係由保單開始。公共保障係你屋企已經踩住嘅地板。保單係用嚟補地板同每月實際需要之間嘅差距。唔知地板有幾高，就可能買多咗，或者漏咗最緊要嗰個窿。',
          '生病。香港：公立醫院按日收少少費用，每年有上限，入息同積蓄低嘅家庭可以申請豁免。醫院列為自費嘅藥物同儀器唔計入上限。Alberta：公共計劃俾醫生同住院嘅費用，但唔包大部分喺屋企食嘅處方藥、救護車同一般牙科。',
          '做唔到嘢。香港：傷殘津貼唔使審查入息資產，但只係俾嚴重殘疾人士嘅一筆細額月費，唔可以代替人工。完全喪失行為能力或者患末期疾病，可以提早攞強積金。Alberta：做夠工時嘅話，聯邦疾病福利會俾幾個月部分工資；之後，供過款嘅人有聯邦傷殘退休金，嚴重殘疾人士有省政府嘅入息支援，但資產有上限。',
          '有人過身之後。Alberta：如果過身嗰位供 CPP 供得夠耐，家人可以申請一筆過款項、配偶或伴侶嘅每月撫恤金，同每個子女嘅每月款項。香港：我哋讀過嘅官方網頁入面，搵唔到純粹因為有人過身就發俾配偶或子女嘅每月撫恤金。有嘅係強積金（會撥入遺產），同埋家庭所剩無幾時要經審查嘅援助。',
          '保唔到啲乜。按揭、停咗嘅人工、仔女大到自立之前嗰啲年。唔緊急嘅治療要等。唔符合居留、供款或者工作要求嘅人都攞唔到，對新來嘅人、自僱人士同停咗工一段時間嘅人影響最大。兩地我哋都搵唔到有網頁承諾會維持一家人原本嘅生活水平。',
          '對你嘅意思：寫低今日你屋企符合邊幾項、每項每月有幾多。金額會變，好多喺每年一月、二月或者四月調整，所以要即日睇返官方網頁。好少嘢會自動到手：要有人申請，遲咗申請可能會少咗幾個月。然後先睇剩返幾大差距，最後先睇保單。教育，唔係建議。'
        ],
        deeper: [
          '「地板」呢個概念點嚟：William Beveridge 喺 1942 年為英國政府寫嘅報告，提出用社會保險俾全國人一個最低保障，並且刻意留返空間俾人自己加上去。兩半到今日都仲重要：地板就係地板，從來冇打算做成間屋。',
          '點解要由政府承擔呢啲風險：歷史學家 David Moss 喺《When All Else Fails》（2002）形容政府係最終嘅風險管理人。佢可以要求所有人參加，將損失分攤到成個國家，私人保險公司做唔到。所以公共保障唔會問健康問題，亦所以佢嘅規則對每個家庭都一樣，唔理你屋企需要啲乜。',
          '公共保障分幾種，要知道自己嗰份係邊種。CPP 同就業保險係「賺返嚟」嘅：供過款就有資格，有積蓄都唔會扣。香港綜援、醫院費用豁免、Alberta 嘅 AISH 同殮葬福利就要審查：睇你有幾多資產同入息。香港傷殘津貼係第三種，唔使供款，亦唔使審查入息資產。',
          '保單同要審查嘅福利會互相影響。申請綜援時，保單嘅現金價值計作資產，收到賠償亦要申報。Alberta 殮葬福利都會睇人壽保險賠償。聯邦傷殘福利批咗之後，私人傷殘保險可能會賠少啲。正領取呢類福利嘅話，買保單或者套現之前，先用書面問清楚負責部門。',
          '強積金係積蓄，唔係保險：攞返嘅係供咗嘅錢，加減投資賺蝕同收費。後生就過身嘅人，可能得好少。佢亦屬於遺產，所以家人要先攞到法庭嘅授予書先收到。遺囑同授予書屬於 OpenLaw；頭幾日要做乜屬於 OpenHealth。'
        ]
      },
      figures: [
        { label: 'official', src: 'haFees',
          en: 'Hong Kong, what a public hospital charges since 1 January 2026: HK$300 a day for an acute general bed, HK$400 for an accident and emergency visit, HK$250 for a specialist clinic, HK$150 for a family medicine clinic; drugs are extra at clinics. “Patients triaged as Category I (critical) and II (emergency) will be fee exempted” from the emergency charge. For eligible persons, mainly Hong Kong Identity Card holders; others are charged on a separate scale.',
          zh: '香港，公立醫院由 2026 年 1 月 1 日起嘅收費：急症普通病床每日 HK$300，急症室每次 HK$400，專科門診 HK$250，家庭醫學門診 HK$150；門診藥費另計。急症室分流為危殆同危急嘅病人豁免急症室收費（“Patients triaged as Category I (critical) and II (emergency) will be fee exempted”）。只限符合資格人士，主要係香港身份證持有人；其他人用另一套收費。' },
        { label: 'official', src: 'haCap',
          en: 'Hong Kong, the yearly cap: once a patient has paid HK$10,000 in public hospital charges in a calendar year, no more is charged that year, “without requiring financial assessment”. It is not automatic: the patient applies. “Charges for self-financed drugs and medical devices are excluded”, and those can be the expensive part.',
          zh: '香港，每年上限：病人喺一個曆年內俾夠 HK$10,000 公立醫院收費，嗰年就唔使再俾，唔使審查入息資產（“without requiring financial assessment”）。但唔係自動：要自己申請。自費藥物同醫療儀器唔計（“Charges for self-financed drugs and medical devices are excluded”），而呢啲可以係最貴嗰部分。' },
        { label: 'official', src: 'haWaiver',
          en: 'Hong Kong, the fee waiver: open to a household whose monthly income is no more than 100% of the median for its size (150% for one person) and whose assets are within a limit. For four people with no elderly member that is HK$51,200 a month and HK$608,000 in assets; below 75% of the median, HK$38,400, the full fee can be waived. The home the family lives in “will not be counted towards this asset limit”. CSSA recipients are waived without a new test. Income limits as updated in November 2026.',
          zh: '香港，費用豁免：家庭每月入息唔超過同等人數住戶中位數嘅 100%（一人住戶係 150%），而且資產喺限額之內，就可以申請。四人家庭、冇長者，即係每月 HK$51,200 同資產 HK$608,000；低過中位數 75%，即係 HK$38,400，可以全數豁免。自住嗰個單位唔計入資產（“will not be counted towards this asset limit”）。綜援受助人唔使再審查。入息限額係 2026 年 11 月更新嘅數字。' },
        { label: 'official', src: 'swdGuide',
          en: 'Hong Kong, CSSA, the means-tested safety net: standard rates from 1 February 2026 give a single parent HK$3,310 and one child HK$3,045 a month, plus a HK$435 single parent supplement: HK$6,790 before rent allowance and before the family’s own income is taken off (computed by OpenInsurance). A single able-bodied adult may hold no more than HK$37,000 in assets, and “cash value of insurance policies” counts; “benefit payments from insurance policy” must be reported. The burial grant is up to HK$17,870. One year of residence is normally needed.',
          zh: '香港，綜援（要審查入息資產嘅安全網）：由 2026 年 2 月 1 日起，標準金額係單親家長每月 HK$3,310、一個小朋友 HK$3,045，另加單親補助金 HK$435，合共 HK$6,790，未計租金津貼，亦未扣家庭自己嘅入息（OpenInsurance 計算）。單身健全成人資產唔可以超過 HK$37,000，保單現金價值都計（“cash value of insurance policies”）；收到保險賠償要申報（“benefit payments from insurance policy”）。殮葬津貼上限 HK$17,870。一般要住滿一年。' },
        { label: 'official', src: 'swdSsa',
          en: 'Hong Kong, Disability Allowance, who qualifies: applicants “are not required to go through a means test”. A public doctor must certify severe disability, and that “his/her disabling condition will persist for at least 6 months”. An adult must have been a Hong Kong resident for at least 7 years. It cannot be drawn together with CSSA.',
          zh: '香港，傷殘津貼，邊個有資格：唔使審查入息資產（“are not required to go through a means test”）。要由公營醫生證明嚴重殘疾，並且會持續最少 6 個月（“his/her disabling condition will persist for at least 6 months”）。成人要做咗香港居民最少 7 年。唔可以同綜援一齊攞。' },
        { label: 'official', src: 'swdSsaAmt',
          en: 'Hong Kong, Disability Allowance, how much: HK$2,140 a month, or HK$4,280 for someone who needs constant attendance and is not in subsidised residential or hospital care. Rates from 1 February 2026.',
          zh: '香港，傷殘津貼有幾多：每月 HK$2,140；需要經常護理而又唔係住緊資助院舍或公立醫院嘅人，每月 HK$4,280。2026 年 2 月 1 日起嘅金額。' },
        { label: 'official', src: 'mpfaEarly',
          en: 'Hong Kong, MPF before 65: it can be taken out early for total incapacity (a certificate that the member is “permanently unfit to perform the particular kind of work of their previous jobs”) or terminal illness (life expectancy likely 12 months or less). After a death, “The MPF of a deceased scheme member is a part of the member’s estate”: the personal representative claims it, with probate or letters of administration. Trustees generally pay within 30 days of receiving every paper.',
          zh: '香港，65 歲前攞強積金：完全喪失行為能力（要有證明書，寫明永久不適合擔任之前嗰種工作：“permanently unfit to perform the particular kind of work of their previous jobs”）或者患末期疾病（預期壽命好可能只有 12 個月或更短）都可以提早攞。有人過身之後，強積金係遺產一部分（“The MPF of a deceased scheme member is a part of the member’s estate”），由遺產代理人憑遺囑認證或者遺產管理書申索。受託人收齊文件後一般 30 日內支付。' },
        { label: 'official', src: 'cppDeath',
          en: 'Alberta, CPP death benefit: one payment of C$2,500, plus a C$2,500 top-up in some cases, so C$5,000 at most. The top-up is for someone who never drew a CPP pension or disability benefit and leaves no spouse or partner entitled to a survivor’s pension. The person must have paid in for “one-third of the calendar years in their contributory period” and at least 3 years, or for 10 years. The executor should apply within 60 days.',
          zh: 'Alberta，CPP 死亡撫恤金：一筆過 C$2,500，部分情況加多 C$2,500，即係最多 C$5,000。加額係俾未攞過 CPP 退休金或傷殘福利，而又冇配偶或伴侶合資格攞撫恤金嘅人。過身嗰位要喺供款期內三分之一嘅年份有供款（“one-third of the calendar years in their contributory period”）而且最少 3 年，或者供滿 10 年。遺囑執行人應該喺 60 日內申請。' },
        { label: 'official', src: 'cppSurv',
          en: 'Alberta, CPP survivor’s pension, who and how: for a spouse or common-law partner. At 65 or older it is 60% of the contributor’s retirement pension; under 65, a flat amount plus 37.5% of it, if no other CPP benefit is drawn. It continues after remarriage. It is not automatic: “you are responsible for applying for your monthly pension”, and the plan “can only make back payments for up to 12 months”.',
          zh: 'Alberta，CPP 配偶撫恤金，邊個有、點計：俾配偶或者同居伴侶。65 歲或以上，係供款人退休金嘅 60%；未滿 65 歲，係一筆定額加退休金嘅 37.5%（冇攞其他 CPP 福利計）。再婚都繼續有。但唔係自動：要自己申請（“you are responsible for applying for your monthly pension”），而且最多只補發 12 個月（“can only make back payments for up to 12 months”）。' },
        { label: 'official', src: 'cppAmt',
          en: 'Alberta, CPP amounts in 2026, a month: a survivor under 65 gets at most C$803.54, and new ones averaged C$555.70 (July 2026); at 65 or older, at most C$904.59, average C$336.91. Each child gets C$307.81. So a parent under 65 with one child gets at most C$1,111.35 a month (computed by OpenInsurance). Same rules in every province except Quebec; new amounts each January.',
          zh: 'Alberta，CPP 2026 年每月金額：未滿 65 歲嘅配偶最多 C$803.54，新領取人平均 C$555.70（2026 年 7 月）；65 歲或以上最多 C$904.59，平均 C$336.91。每個子女 C$307.81。即係未滿 65 歲嘅家長加一個小朋友，每月最多 C$1,111.35（OpenInsurance 計算）。除咗 Quebec，各省規則一樣；每年 1 月更新金額。' },
        { label: 'official', src: 'cppChild',
          en: 'Alberta, CPP children’s benefit: for a child under 18, or a student up to 25, whose parent is on a CPP disability benefit or must “Have died after meeting the CPP contributory requirements for a CPP death benefit”. C$307.81 a month in 2026; C$153.91 for a part-time student aged 18 or over.',
          zh: 'Alberta，CPP 子女福利：俾未滿 18 歲嘅子女，或者 25 歲或以下嘅學生；父母要係領緊 CPP 傷殘福利，或者過身前已符合 CPP 供款要求（“Have died after meeting the CPP contributory requirements for a CPP death benefit”）。2026 年每月 C$307.81；18 歲或以上兼讀學生 C$153.91。' },
        { label: 'official', src: 'cppDis',
          en: 'Alberta, CPP disability benefit, who qualifies: under 65, with a long-term disability that “stops you from working at any job on a regular basis”, and enough contributions: usually “you contributed in 4 out of those 6 years” before the disability. Any job, not just your own: that is a strict test.',
          zh: 'Alberta，CPP 傷殘福利，邊個有資格：未滿 65 歲、有長期殘疾，令你經常做唔到任何工作（“stops you from working at any job on a regular basis”），而且供款足夠：一般係殘疾之前 6 年入面有 4 年供過款（“you contributed in 4 out of those 6 years”）。係任何工作，唔止係你原本嗰份：呢個標準好嚴。' },
        { label: 'official', src: 'cppDisAmt',
          en: 'Alberta, CPP disability benefit, how much in 2026: at most C$1,741.20 a month; new beneficiaries averaged C$1,236.32. The payments “do not cover medications, medical devices, or other health costs”. If you also have private or provincial disability income, “these other sources of income may change their payments if you are approved”.',
          zh: 'Alberta，CPP 傷殘福利 2026 年有幾多：每月最多 C$1,741.20；新領取人平均 C$1,236.32。唔包藥物、醫療儀器或者其他醫療費（“do not cover medications, medical devices, or other health costs”）。如果另外有私人或者省政府嘅傷殘入息，批咗之後嗰邊可能會調整（“these other sources of income may change their payments if you are approved”）。' },
        { label: 'official', src: 'eiSick',
          en: 'Alberta, EI sickness benefits, who qualifies: an employee whose weekly earnings fell by more than 40% for medical reasons, with a medical certificate and “600 insured hours of work in the 52 weeks before the start of your claim”, or since the last claim if that is shorter.',
          zh: 'Alberta，就業保險（EI）疾病福利，邊個有資格：因為健康理由每週收入跌咗超過 40% 嘅僱員，要有醫生證明，並且申請前 52 週內有 600 個受保工時（“600 insured hours of work in the 52 weeks before the start of your claim”），或者由上次申請起計（以較短者為準）。' },
        { label: 'official', src: 'eiRates',
          en: 'Alberta, EI sickness benefits, how much: 55% of insurable earnings for up to 26 weeks, with a weekly ceiling. “The maximum weekly benefit rate for 2027 is $749, an increase from $729 in 2026”, in Canadian dollars. Someone who earns more than the ceiling assumes gets a smaller share of their pay.',
          zh: 'Alberta，EI 疾病福利有幾多：受保收入嘅 55%，最長 26 週，每週有上限。2027 年每週上限係 749 加元，2026 年係 729 加元（“The maximum weekly benefit rate for 2027 is $749, an increase from $729 in 2026”）。人工高過上限嘅人，攞返嘅比例會更低。' },
        { label: 'official', src: 'ahcip',
          en: 'Alberta, the public health plan: registered residents get “full coverage for medically necessary physician services”, and hospital stays at standard level, with the drugs given there. Not covered: “prescription drugs provided in non-hospital settings”, “ambulance services (except inter-facility transfers)”, routine dental care, and eye exams from 19 to 64.',
          zh: 'Alberta，公共醫療計劃：登記咗嘅居民，醫療上必需嘅醫生服務全數受保（“full coverage for medically necessary physician services”），標準病房住院同住院期間嘅藥物都包。唔包：醫院以外嘅處方藥（“prescription drugs provided in non-hospital settings”）、救護車（“ambulance services (except inter-facility transfers)”，院與院之間轉送除外）、一般牙科，同 19 至 64 歲嘅驗眼。' },
        { label: 'official', src: 'aishSum',
          en: 'Alberta, income for severe disability: AISH pays a living allowance of up to C$1,979 a month from 1 January 2027 (C$1,940 until then). ADAP, the program started in July 2026 for people who can do some work, pays C$1,775 (C$1,740 until then). A first dependent child adds C$306. Both also carry health benefits, and other income can reduce the amount.',
          zh: 'Alberta，嚴重殘疾人士嘅入息支援：AISH 生活津貼由 2027 年 1 月 1 日起每月最多 C$1,979（之前係 C$1,940）。ADAP 係 2026 年 7 月開始、俾仲可以做到部分工作嘅人，每月 C$1,775（之前係 C$1,740）。第一個受養子女加 C$306。兩個計劃都附帶醫療福利，其他入息可以令金額減少。' },
        { label: 'official', src: 'aishElig',
          en: 'Alberta, AISH, who qualifies: an adult not yet entitled to Old Age Security, with “a severe disability that permanently prevents employment”. You must “apply for all other income you may be eligible for”, such as CPP disability, and your and your partner’s counted assets cannot be worth more than C$100,000. The home you live in and one vehicle are not counted.',
          zh: 'Alberta，AISH，邊個有資格：未符合老年保障金資格嘅成人，有嚴重殘疾，永久做唔到嘢（“a severe disability that permanently prevents employment”）。要先申請所有其他可能有資格嘅入息（“apply for all other income you may be eligible for”），例如 CPP 傷殘福利；你同伴侶計算在內嘅資產唔可以超過 C$100,000。自住物業同一架車唔計。' },
        { label: 'official', src: 'abFuneral',
          en: 'Alberta, help with a funeral: for people on AISH or Income Support, and residents with low income. Funeral expenses for burial or cremation are paid at actual cost up to C$4,601 (from 1 January 2026), with some other costs on top. For low-income applicants the province looks at income and assets first, including “a life insurance payout to the estate of the deceased individual or a responsible survivor”.',
          zh: 'Alberta，殮葬費幫助：俾領取 AISH 或者 Income Support 嘅人，同低收入居民。土葬或火化嘅殮葬開支按實際費用支付，上限 C$4,601（2026 年 1 月 1 日起），部分其他開支另計。低收入申請人要先審查入息同資產，包括人壽保險賠償（“a life insurance payout to the estate of the deceased individual or a responsible survivor”）。' },
        { label: 'unverified',
          en: 'Hong Kong: how many families who qualify for the fee waiver, CSSA or the Disability Allowance never apply, how long a family’s income falls short after a death, and whether any monthly survivor’s pension exists outside work injury and civil service schemes. Searched 2026-12-25: the Hospital Authority, Social Welfare Department and MPFA pages cited here do not say.',
          zh: '香港：幾多合資格嘅家庭從來冇申請費用豁免、綜援或者傷殘津貼，有人過身之後家庭入息會唔夠幾耐，同埋除咗工傷同公務員計劃之外有冇每月撫恤金。2026-12-25 查過：本篇引用嘅醫管局、社會福利署同積金局網頁都冇講。' },
        { label: 'unverified',
          en: 'Alberta: how many survivors and children who qualify never claim from the Canada Pension Plan, and what a family gets in total from all of these after a death or an illness. Searched 2026-12-25: the federal and Alberta pages cited here give rules and amounts, not how many people miss out.',
          zh: 'Alberta：幾多合資格嘅配偶同子女從來冇向 CPP 申請，同埋有人過身或者生病之後，一家人由所有計劃合共攞到幾多。2026-12-25 查過：本篇引用嘅聯邦同 Alberta 網頁只講規則同金額，冇講幾多人漏咗。' }
      ]
    },

    {
      id: 'insurance-and-tax', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('irdPam61'), src('irdVhis'), src('irdAnn'), src('mpfaTvc'), src('hkCap112'), src('craNotTaxed'), src('itaPolicy'), src('itaAccrual'), src('craT4130'), src('craWage'), src('abPremTax')],
      en: {
        title: 'Insurance and tax',
        q: 'What does the tax office give back, and what does it take, when our family buys a policy, cashes it in or is paid by it?',
        gist: 'Less than a sales pitch suggests, on both sides. Hong Kong lets you deduct some health and retirement premiums, up to a ceiling. Canada generally does not tax a death benefit, but it can tax the gain when you cash a policy in or borrow against it. Tax rules change each year, so ask the tax office or an accountant. Never buy a policy for the tax alone. Education, never advice.',
        body: [
          'Three moments matter: when you pay, when you take money out while alive, and when the policy pays. The two places treat them differently, so advice that is right in one can be wrong in the other.',
          'Paying, Hong Kong. Three things can lower salaries tax: premiums for a certified plan under the Voluntary Health Insurance Scheme, premiums for a qualifying deferred annuity, and extra contributions into a special MPF account. The last two share one ceiling. An ordinary life, critical illness or savings policy is not on that list. A deduction lowers the income that is taxed; it is not a refund of the premium. A family that pays no salaries tax saves nothing.',
          'Paying, Alberta. We found no such deduction for a family’s own life insurance in the federal pages we read. What you may not see is what your employer pays: its premiums for your group life or critical illness cover are added to your taxable income. Its premiums for a group plan that replaces your wage are not, but then the monthly benefit is taxed when you draw it.',
          'Taking money out, Canada. Each policy has a tax cost, called the adjusted cost basis. Roughly, it is the premiums paid, less the cost of the pure insurance and what you have already taken out. Cash the policy in for more than that, and the difference is added to your income for the year. A policy loan counts too: borrow more than the adjusted cost basis and the excess is income, even though you owe it back.',
          'Being paid. In Canada, most of what a family receives from a life policy after a death is not taxed; interest earned on it afterwards is. In Hong Kong, salaries tax reaches income from a job and pensions, and there is no estate duty (see “Passing a life on: insurance and legacy”). We did not find a page from the Hong Kong tax office that says in so many words that a family’s own policy pays out free of tax.',
          'What this means for you: before you sign, ask what the policy is worth to you with no tax benefit at all. Before you cash in or borrow in Canada, ask the insurer in writing for the adjusted cost basis and the taxable gain. Tax rules change each year, so ask the tax office or an accountant about your own case. Never buy a policy for the tax alone. Education, never advice.'
        ],
        deeper: [
          'Why a tax break can lead a family to buy too much: in 1977 the economists Martin Feldstein and Bernard Friedman studied how the tax treatment of health insurance in the United States encouraged people to hold more cover than they would otherwise choose. The lesson travels: a discount on the premium does not make cover you do not need worth having.',
          'What a fair tax on saving would look like: the Mirrlees Review (“Tax by Design”, 2011), a British study, argued that tax should not push people towards one form of saving over another without a good reason. Tax rules that favour money inside a policy do exactly that, so compare a savings policy with plain saving after fees and after tax.',
          'The price of a Hong Kong retirement deduction is time. Money in the special MPF account is generally locked until retirement age, and so is anything you put in above the ceiling, which earns no deduction. An annuity cancelled early can return less than you paid. If premiums are refunded after you claimed the deduction, you must tell the tax office.',
          'Exempt policies, Canada. Most of the tax advantage of permanent life insurance rests on one label: “exempt”. In an exempt policy the growth inside is not taxed each year; in a policy that is not exempt, it is. Insurers run the test. If a policy stops being exempt, the law treats it as sold at that moment. Ask the insurer to confirm the status in writing, above all before you pay in extra.',
          'A tax you never see on the bill: Alberta taxes insurers on the premiums they collect. The law puts it on the insurer, not on you, and the page does not say how much of it ends up in the price. The tax side of borrowing to pay premiums is in “Premium financing”; a policy loan’s other costs are in “Borrowing against a policy”.'
        ]
      },
      zh: {
        title: '保險同稅',
        q: '屋企買保單、套現或者收到賠償嗰陣，稅局會俾返啲乜、又會攞走啲乜？',
        gist: '兩邊都少過銷售講嘅咁多。香港容許部分醫療同退休保費扣稅，但有上限。加拿大一般唔會向身故賠償徵稅，但套現或者用保單借錢，賺咗嗰部分可能要交稅。稅例年年會變，要問稅局或者會計師。唔好淨係為咗慳稅而買保單。教育，唔係建議。',
        body: [
          '有三個時刻要留意：俾錢嗰陣、在生時攞錢出嚟嗰陣、保單賠錢嗰陣。兩地嘅處理唔同，所以喺一邊啱嘅講法，喺另一邊可以係錯。',
          '俾錢，香港。有三樣嘢可以減低薪俸稅：自願醫保認可產品嘅保費、合資格延期年金嘅保費，同埋存入特定強積金戶口嘅額外供款。後面兩樣共用一個上限。普通人壽、危疾或者儲蓄保單唔喺呢張名單。扣稅係減低要計稅嘅入息，唔係退返保費。本身唔使交薪俸稅嘅家庭，一蚊都慳唔到。',
          '俾錢，Alberta。喺我哋讀過嘅聯邦網頁入面，搵唔到家庭自己嘅人壽保險有呢類扣稅。你未必留意到嘅係僱主幫你俾嘅部分：佢為你俾嘅團體人壽或者危疾保費，會加入你嘅應稅收入。佢為補償工資嘅團體計劃俾嘅保費就唔會加，但你日後每月攞福利嗰陣要交稅。',
          '攞錢出嚟，加拿大。每份保單都有一個稅務成本，叫調整成本基礎（adjusted cost basis）。大致係已交保費，減去純保險成本同之前攞走咗嘅錢。套現多過呢個數，差額就加入嗰年嘅收入。保單貸款都計：借多過調整成本基礎，超出部分就係收入，就算筆錢遲早要還。',
          '收到賠償。喺加拿大，有人過身之後家人由人壽保單收到嘅錢，大部分唔使交稅；之後賺到嘅利息就要。喺香港，薪俸稅針對工作入息同退休金，亦冇遺產稅（見「保險點樣做傳承？」）。我哋搵唔到香港稅局有網頁白紙黑字講明，家庭自己保單嘅賠償唔使交稅。',
          '對你嘅意思：簽名之前，先問自己如果完全冇稅務好處，份保單仲值唔值。喺加拿大套現或者借錢之前，用書面問保險公司調整成本基礎同應稅收益係幾多。稅例年年會變，自己嘅情況要問稅局或者會計師。唔好淨係為咗慳稅而買保單。教育，唔係建議。'
        ],
        deeper: [
          '點解稅務優惠會令人買多咗：1977 年，經濟學家 Martin Feldstein 同 Bernard Friedman 研究美國醫療保險嘅稅務處理，點樣鼓勵人買多過自己本來會揀嘅保障。呢個教訓去到邊都啱：保費有折扣，唔會令你唔需要嘅保障變得值得買。',
          '公平嘅儲蓄稅應該係點：英國嘅 Mirrlees Review（《Tax by Design》，2011）主張，冇充分理由嘅話，稅制唔應該推人揀某一種儲蓄方式。偏幫保單入面啲錢嘅稅例，做嘅正正就係呢樣嘢，所以要用扣除收費同稅之後嘅數，將儲蓄保單同普通儲蓄比較。',
          '香港退休扣稅嘅代價係時間。存入特定強積金戶口嘅錢，一般鎖到退休年齡；超出上限、冇得扣稅嗰部分，一樣鎖住。提早取消年金，攞返嘅可能少過已交嘅。如果申報扣稅之後先收到退回保費，就要通知稅局。',
          '加拿大嘅「豁免保單」。終身人壽嘅稅務好處，大部分靠一個標籤：「exempt」（豁免）。豁免保單入面嘅增長唔使年年交稅；唔係豁免嘅就要。測試由保險公司做。保單一旦唔再豁免，法例當你嗰刻賣咗佢。要保險公司用書面確認狀態，尤其係額外加錢入去之前。',
          '賬單上見唔到嘅稅：Alberta 向保險公司收到嘅保費徵稅。法例係向保險公司收，唔係向你收；網頁冇講最後有幾多計咗入價錢。借錢交保費嘅稅務問題見「保費融資」；保單貸款嘅其他代價見「用保單借錢」。'
        ]
      },
      figures: [
        { label: 'official', src: 'irdPam61',
          en: 'Hong Kong, the ceilings for the 2026/27 year of assessment: HK$8,000 for each insured person under the Voluntary Health Insurance Scheme, and HK$60,000 for qualifying annuity premiums and tax deductible MPF contributions together. The dearest tax band is 17%, so the most a deduction can save is HK$1,360 a year for one insured person and HK$10,200 a year for the retirement pair (computed by OpenInsurance). In a lower band it saves less; people taxed at the standard rate pay 15% on most income.',
          zh: '香港，2026/27 課稅年度嘅上限：自願醫保每名受保人 HK$8,000；合資格年金保費同可扣稅強積金自願性供款合共 HK$60,000。最高稅階係 17%，所以扣稅最多每年慳到：每名受保人 HK$1,360，退休嗰兩樣合共 HK$10,200（OpenInsurance 計算）。稅階低啲就慳少啲；以標準稅率交稅嘅人，大部分入息按 15% 計。' },
        { label: 'official', src: 'irdVhis',
          en: 'Hong Kong, health premiums, who can claim: the deduction is “capped at $8,000 for each insured person”, in Hong Kong dollars, and you can claim for yourself and for specified relatives. Paying is not enough: “Only the taxpayer as policy holder or his spouse is eligible to lodge deduction claim”.',
          zh: '香港，醫療保費，邊個可以申報：每名受保人上限係 8,000 港元（“capped at $8,000 for each insured person”），可以為自己同指明親屬申報。淨係有份俾錢唔夠：要係保單持有人或者其配偶（“Only the taxpayer as policy holder or his spouse is eligible to lodge deduction claim”）。' },
        { label: 'official', src: 'irdAnn',
          en: 'Hong Kong, the shared ceiling, in the tax office’s own example: someone pays HK$50,000 of annuity premiums and HK$40,000 of tax deductible MPF contributions. The MPF part is allowed first, then only HK$20,000 of the annuity, HK$60,000 in all. If you cancel and get money back, “The deductible amount is net of the refunded premiums”.',
          zh: '香港，共用上限，稅局自己嘅例子：有人交咗 HK$50,000 年金保費同 HK$40,000 可扣稅強積金供款。先扣強積金嗰部分，年金只可以再扣 HK$20,000，合共 HK$60,000。如果取消保單而收返錢，可扣稅金額要減去退回嘅保費（“The deductible amount is net of the refunded premiums”）。' },
        { label: 'official', src: 'mpfaTvc',
          en: 'Hong Kong, tax deductible MPF contributions are locked in: “Withdrawal is allowed upon reaching the age of 65”, apart from a few grounds set by law. Paying in too much does not free it: “Contributions exceeding the tax deduction limit are not allowed to be withdrawn early”.',
          zh: '香港，可扣稅強積金自願性供款會鎖住：到 65 歲先可以提取（“Withdrawal is allowed upon reaching the age of 65”），法例訂明嘅少數情況除外。供多咗都唔會放返出嚟：“Contributions exceeding the tax deduction limit are not allowed to be withdrawn early”。' },
        { label: 'official', src: 'hkCap112',
          en: 'Hong Kong, the law: salaries tax is charged on income from “any office or employment of profit” and “any pension” (Inland Revenue Ordinance, s. 8). If a health premium you deducted is later refunded, you “must notify the Commissioner in writing of the refund within 3 months after the date of refund” (s. 26M).',
          zh: '香港，法例：薪俸稅針對受僱工作（“any office or employment of profit”）同退休金（“any pension”）嘅入息（《稅務條例》第 8 條）。已扣稅嘅醫療保費之後獲退回，要喺退款日期後 3 個月內用書面通知局長（“must notify the Commissioner in writing of the refund within 3 months after the date of refund”，第 26M 條）。' },
        { label: 'official', src: 'craNotTaxed',
          en: 'Canada, a death benefit: the Canada Revenue Agency lists “most amounts received from a life insurance policy following someone’s death” among the amounts you do not report. Income earned on that money afterwards, such as interest, is taxable. “Most”, not “all”: ask before you assume. The same rule applies in Alberta.',
          zh: '加拿大，身故賠償：加拿大稅務局將「有人過身之後由人壽保單收到嘅大部分款項」（“most amounts received from a life insurance policy following someone’s death”）列為唔使申報。之後用筆錢賺到嘅收入，例如利息，就要交稅。係「大部分」，唔係「全部」：唔好當定，問清楚先。Alberta 一樣適用。' },
        { label: 'official', src: 'itaPolicy',
          en: 'Canada, cashing in or borrowing (Income Tax Act, s. 148): what you receive is added to income so far as it “exceeds the adjusted cost basis to the policyholder of that interest immediately before the disposition”. A “disposition” includes “a surrender thereof” and “a policy loan made after March 31, 1978”. For policies last acquired after 1 December 1982 the adjusted cost basis is reduced by the “net cost of pure insurance”, so it can be well below the premiums you paid.',
          zh: '加拿大，套現或者借錢（《所得稅法》第 148 條）：收到嘅錢，超出調整成本基礎嘅部分要加入收入（“exceeds the adjusted cost basis to the policyholder of that interest immediately before the disposition”）。「處置」包括退保（“a surrender thereof”）同保單貸款（“a policy loan made after March 31, 1978”）。1982 年 12 月 1 日之後取得嘅保單，調整成本基礎要減去純保險成本（“net cost of pure insurance”），所以可以遠低過已交保費。' },
        { label: 'illustrative',
          en: 'Made-up numbers, Canada: a policy has an adjusted cost basis of C$30,000. Cash it in for C$45,000 and C$15,000 is added to that year’s income. Keep it and borrow C$35,000 from the insurer instead, and C$5,000 is added (computed by OpenInsurance). The tax itself depends on the rest of your income.',
          zh: '虛構數字，加拿大：一份保單嘅調整成本基礎係 C$30,000。套現攞 C$45,000，嗰年收入就加 C$15,000。改為保留保單、向保險公司借 C$35,000，收入就加 C$5,000（OpenInsurance 計算）。實際交幾多稅，要睇你其他收入。' },
        { label: 'official', src: 'itaAccrual',
          en: 'Canada, growth inside a policy (Income Tax Act, s. 12.2): for policies last acquired after 1989, growth above the adjusted cost basis is taxed each year, measured “on any anniversary day of the policy”, unless the policy is “an exempt policy” or one of two kinds of annuity arrangement.',
          zh: '加拿大，保單入面嘅增長（《所得稅法》第 12.2 條）：1989 年之後取得嘅保單，超出調整成本基礎嘅增長要年年交稅，以保單週年日計（“on any anniversary day of the policy”），除非係豁免保單（“an exempt policy”）或者兩類年金安排之一。' },
        { label: 'official', src: 'craT4130',
          en: 'Canada, premiums your employer pays: for group term life, the taxable benefit is in the simple case “the premiums payable for term insurance on the individual’s life”, plus certain taxes, less what you paid yourself. Premiums for group sickness or accident cover, critical illness included, are taxable too, “unless it is in respect of a wage-loss replacement benefit payable on a periodic basis”.',
          zh: '加拿大，僱主幫你俾嘅保費：團體定期人壽，簡單情況下嘅應稅福利就係你嗰份保費（“the premiums payable for term insurance on the individual’s life”），加某啲稅項，減去你自己俾咗嘅。團體疾病或者意外保險嘅保費，包括危疾，都要計稅，除非係定期發放嘅工資補償福利（“unless it is in respect of a wage-loss replacement benefit payable on a periodic basis”）。' },
        { label: 'official', src: 'craWage',
          en: 'Canada, disability income through work: money from a wage-loss replacement plan “must be reported as income on your return”, less contributions you made and have not already deducted. The exception: “If you pay the entire cost of the plan, the amounts you receive are not taxable”. So who pays the premium decides whether a disabled worker’s benefit is taxed.',
          zh: '加拿大，公司提供嘅傷殘入息：工資補償計劃發放嘅錢要申報為收入（“must be reported as income on your return”），可減去你自己供過而又未扣減過嘅供款。例外：“If you pay the entire cost of the plan, the amounts you receive are not taxable”，即係全部保費自己俾，收到嘅就唔使交稅。所以邊個俾保費，決定咗殘疾員工攞嘅錢使唔使交稅。' },
        { label: 'official', src: 'abPremTax',
          en: 'Alberta, the tax inside the price: insurers pay “3% on premiums receivable on contracts of life, accident and sickness insurance” and 4% on other insurance, such as home or car, since 1 April 2016. It is set by the Alberta Corporate Tax Act, s. 87, and charged to the insurer, not billed to you.',
          zh: 'Alberta，藏喺價錢入面嘅稅：保險公司要為人壽、意外同疾病保險嘅應收保費交 3%（“3% on premiums receivable on contracts of life, accident and sickness insurance”），其他保險，例如家居或者汽車，交 4%，由 2016 年 4 月 1 日起。由《Alberta 公司稅法》第 87 條訂明，向保險公司徵收，唔係直接向你收。' },
        { label: 'unverified',
          en: 'Hong Kong: that a payout or a cash-in from a family’s own life policy is free of tax. It is widely said, and it fits the scope of salaries tax quoted here, but we found no Inland Revenue Department page that states it for a family’s own policy. Searched 2026-12-25: the department’s pages cited here, a search of its site, and ss. 8 and 26I to 26M of the Ordinance.',
          zh: '香港：家庭自己嘅人壽保單，賠償或者套現都唔使交稅。坊間普遍咁講，亦同上面引用嘅薪俸稅範圍吻合，但我哋搵唔到稅務局有網頁就家庭自己嘅保單咁講。2026-12-25 查過：本篇引用嘅稅務局網頁、該局網站搜尋，同埋《稅務條例》第 8 條同第 26I 至 26M 條。' },
        { label: 'unverified',
          en: 'Canada and Alberta: how many families are surprised by a tax bill after cashing in a policy or borrowing against it, and how much of Alberta’s premium tax ends up in what a family pays. Searched 2026-12-25: the federal and Alberta pages cited here give rules and rates, no counts and no share.',
          zh: '加拿大同 Alberta：幾多家庭套現或者用保單借錢之後，先發現要交稅，同埋 Alberta 嘅保費稅有幾多最後計咗入家庭俾嘅價錢。2026-12-25 查過：本篇引用嘅聯邦同 Alberta 網頁只講規則同稅率，冇人數，亦冇比例。' }
      ]
    },

    {
      id: 'moving-with-a-policy', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('vhisTpl'), src('sunMove'), src('btMove'), src('btTermProv'), src('mpfaEarly'), src('haElig'), src('abMoveTo'), src('abElig'), src('abAway'), src('abCancel'), src('abHcir'), src('pmCiAbroad'), src('craArrive'), src('craT1135'), src('craLeave'), src('itaMove'), src('itaNonres')],
      en: {
        title: 'Moving with a policy',
        q: 'We are moving between Hong Kong and Alberta. What happens to the cover we already have, and when does the new place start to cover us?',
        gist: 'A policy you own usually moves with you; cover through a job or a government usually does not. Read your own policy, and ask the insurer in writing before you move. Do not cancel old cover before the new cover has started. Rules change, so check the official pages again close to the date. Education, never advice.',
        body: [
          'Sort your cover into three piles. A policy you own is a contract, and moving does not by itself end it. Cover through a job usually ends with the job (see “Cover through work”). Public cover follows where you live, or which card you hold, and each place has its own test. The gap between the old and the new is where a family is exposed.',
          'Hong Kong to Alberta, public cover. Alberta’s health plan can cover a newcomer from abroad from the day residency is established, but only if you apply in time and bring the right immigration papers. Apply late and the start date is decided later. The plan does not pay for everything: drugs at home, ambulances and most dental care are left out (see “What public cover already gives”).',
          'Hong Kong to Alberta, your policies. The government’s template for a standard VHIS plan covers treatment worldwide, apart from psychiatric care, which must be in Hong Kong. But it pays up to Hong Kong limits, so a bill abroad may be much larger than the benefit. Two life insurers we read say cover goes on after a move. Both ask to be told, and one may charge more. Other insurers may differ.',
          'Alberta to Hong Kong, public cover. You must cancel the Alberta plan when you leave for good. In Hong Kong, the lower public hospital charges are tied to holding a valid Hong Kong Identity Card, with a few other groups. A family member without one can be charged the full visitor rate. Check every person in the family, one by one, before you book the flight.',
          'Alberta to Hong Kong, your policies. We found no official page that says how a Canadian insurer must treat a policy after the owner moves away. One critical illness policy we read pays for a diagnosis made abroad only if extra conditions are met. Ask your insurer about claims from abroad, how to pay premiums, and what changes you can still make.',
          'What this means for you: before you move, ask the insurer in writing three things. Does the cover go on in the new place? Will the price or terms change? How do we claim from there? Do not cancel old cover before the new cover has started, because a new insurer can ask about your health again. Rules change, so check the official pages close to the date, and ask an accountant about tax. Education, never advice.'
        ],
        deeper: [
          'Why some protection travels and some does not: the economists Robert Holzmann and Johannes Koettl, in work first published in 2011, separated the parts of a social benefit. Money you have saved up can move with you. Being part of a shared pool, and help paid for by local taxpayers, are much harder to carry. That is why MPF savings can leave with you and a public hospital place cannot.',
          'Why a new insurer asks about your health again: Michael Rothschild and Joseph Stiglitz showed in 1976 what happens when buyers know their own risk better than the insurer does. A family that has been ill since it bought its old policy may find the old one impossible to replace. That is the strongest reason not to let it go in the rush of packing.',
          'Taking MPF out when leaving Hong Kong for good is a sworn statement, not a form. You declare that you do not intend to come back to work or to settle, and you show that another place allows you to live there. It can be done on this ground only once. A false statement is an offence.',
          'Tax, arriving in Canada with a Hong Kong policy. Canada treats certain property as bought at its market value on the day you become resident. A policy from a foreign insurer counts as foreign property, which may have to be reported once the total is large enough. Growth inside a policy that does not meet Canada’s “exempt” test can be taxed each year (see “Insurance and tax”). A Hong Kong insurer may never have run that test. Ask it, and ask an accountant, before the first tax return.',
          'Tax, leaving Canada. Many things you own are treated as sold on the day you leave. A life policy issued while the insured person lived in Canada is an exception, apart from any part invested in segregated funds. Cash it in later, from Hong Kong, and Canada can still tax the gain. A policy bought elsewhere is not covered by that exception, though people who lived in Canada only a few years have a separate one.'
        ]
      },
      zh: {
        title: '帶住保單搬屋：香港同 Alberta 之間',
        q: '我哋要喺香港同 Alberta 之間搬屋。手上嘅保障會點？新地方幾時先開始保我哋？',
        gist: '自己買嘅保單通常可以跟住你走；公司或者政府提供嘅保障，通常唔會。睇清楚自己份保單，搬之前用書面問保險公司。新保障未開始之前，唔好取消舊保障。規則會變，臨近出發要再睇一次官方網頁。教育，唔係建議。',
        body: [
          '先將保障分做三疊。自己買嘅保單係一份合約，搬屋本身唔會令佢終止。公司提供嘅保障，通常同份工一齊完（見「公司提供嘅保障」）。公共保障就睇你住喺邊、或者持有邊張證件，兩地各有準則。舊保障同新保障之間嘅空檔，就係一家人最冇遮掩嘅時候。',
          '香港搬去 Alberta，公共保障。由外地嚟嘅新居民，Alberta 醫療計劃可以由確立居民身分嗰日開始保，但要準時申請，亦要帶齊入境文件。遲咗申請，生效日期就要等處理嗰陣先決定。計劃唔係樣樣都包：喺屋企食嘅處方藥、救護車同大部分牙科都唔包（見「公共保障本身已經俾到啲乜」）。',
          '香港搬去 Alberta，自己嘅保單。政府嘅自願醫保標準計劃範本，保障全球適用，精神科治療除外，嗰樣一定要喺香港住院。但賠償上限係按香港嘅水平定，外地張單可以遠高過賠到嘅錢。我哋讀過嘅兩間人壽保險公司都話搬走之後保障繼續；兩間都要你通知佢，其中一間可能加保費。其他公司可以唔同。',
          'Alberta 搬去香港，公共保障。永久離開就一定要取消 Alberta 嘅醫療計劃。喺香港，公立醫院嘅較低收費，主要跟住有效嘅香港身份證，另加少數其他類別。冇身份證嘅家人，可能要俾非符合資格人士嘅全費。訂機票之前，全家逐個人查清楚。',
          'Alberta 搬去香港，自己嘅保單。我哋搵唔到官方網頁講明，保單持有人搬走之後，加拿大保險公司要點樣處理份保單。我哋讀過嘅一份危疾保單，喺外地確診要符合額外條件先賠。要問保險公司：喺外地點樣索償、點樣交保費、仲可以改啲乜。',
          '對你嘅意思：搬之前，用書面問保險公司三樣嘢。喺新地方保障係咪繼續？價錢或者條款會唔會變？喺嗰邊點樣索償？新保障未開始之前，唔好取消舊保障，因為新保險公司可以重新問你嘅健康狀況。規則會變，臨近出發要再睇官方網頁，稅務就問會計師。教育，唔係建議。'
        ],
        deeper: [
          '點解有啲保障帶得走，有啲帶唔走：經濟學家 Robert Holzmann 同 Johannes Koettl 喺 2011 年首次發表嘅研究，將社會福利拆開幾部分。你自己儲落嘅錢可以跟你走；大家夾份分擔風險嘅部分，同埋由當地納稅人資助嘅部分，就難帶走好多。所以強積金嘅積蓄可以跟你離開，公立醫院嘅資格就唔可以。',
          '點解新保險公司要重新問健康：Michael Rothschild 同 Joseph Stiglitz 喺 1976 年指出，當買家比保險公司更清楚自己嘅風險，市場會點樣。買咗舊保單之後先生病嘅家庭，可能再買唔返一份同樣嘅。所以執行李最亂嗰陣，最唔應該放棄嘅就係佢。',
          '永久離開香港而提取強積金，係宣誓聲明，唔係填張表咁簡單。你要聲明無意返嚟工作或者定居，亦要證明另一個地方准你居住。用呢個理由只可以攞一次。作虛假聲明係犯法。',
          '稅務，帶住香港保單去加拿大。加拿大會將某啲財產，當成你喺成為居民嗰日用市價買入。外地保險公司發出嘅保單算係外地財產，總額夠大就可能要申報。保單如果唔符合加拿大嘅「豁免」測試，入面嘅增長可能年年要交稅（見「保險同稅」）。香港嘅保險公司可能從來冇做過呢個測試。第一次報稅之前，要問保險公司，亦要問會計師。',
          '稅務，離開加拿大。你擁有嘅好多嘢，會當成喺離開嗰日賣咗。受保人住喺加拿大嗰陣發出嘅人壽保單係例外，投資喺獨立基金（segregated fund）嘅部分除外。之後喺香港先套現，加拿大仍然可以向收益徵稅。喺其他地方買嘅保單唔屬於呢個例外，不過只喺加拿大住過幾年嘅人另有一個例外。'
        ]
      },
      figures: [
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, the government’s VHIS Standard Plan template: apart from psychiatric treatment, all benefits “shall be applicable worldwide”; psychiatric treatment is covered only “during Confinement in Hong Kong”. An insurer may keep an optional right to assess the insured person again at renewal after a change of residence, if it said so when you applied. In the template, residence means a place where a person “legally has the right of abode”; permission to study, work or holiday somewhere does not count.',
          zh: '香港，政府嘅自願醫保標準計劃範本：除咗精神科治療，所有保障全球適用（“shall be applicable worldwide”）；精神科治療只保喺香港住院（“during Confinement in Hong Kong”）。保險公司可以選擇保留權利，喺居住地改變後嘅續保時重新核保，但要喺你投保時講明。範本所講嘅居住地，係指合法擁有居留權嘅地方（“legally has the right of abode”）；只係獲准讀書、工作或者度假嘅地方唔計。' },
        { label: 'market', src: 'sunMove',
          en: 'Hong Kong, one insurer, Sun Life: “Our policy provides you with worldwide coverage” and “You need not transfer your insurance policy to our overseas offices”. It asks for your new address, and lets you pay premiums at its offices in Canada. A general answer on its website; your own policy decides.',
          zh: '香港，其中一間保險公司 Sun Life：保單提供全球保障（“Our policy provides you with worldwide coverage”），唔使轉去海外辦事處（“You need not transfer your insurance policy to our overseas offices”）。佢要你通知新地址，亦可以喺加拿大嘅辦事處交保費。呢個係網站上嘅一般答案，最後以你自己份保單為準。' },
        { label: 'market', src: 'btMove',
          en: 'Hong Kong, another insurer, Bowtie: “None of Bowtie’s policies will be cancelled due to a change of residency”, except for places under sanctions. Forget to tell it, and “Bowtie may adjust the post-relocation premium when the policyholder makes a claim”. For its medical plan it asks to be told at renewal.',
          zh: '香港，另一間保險公司 Bowtie：唔會因為改變居住地而取消保單（“None of Bowtie’s policies will be cancelled due to a change of residency”），受制裁地區除外。如果冇通知，索償嗰陣可能要調整搬走之後嘅保費（“Bowtie may adjust the post-relocation premium when the policyholder makes a claim”）。醫療計劃就要喺續保時通知。' },
        { label: 'market', src: 'btTermProv',
          en: 'Hong Kong, the contract behind it: Bowtie’s 2022 term life provisions ask for at least 30 days’ notice before the next renewal, and allow “the application of any new Premium Loading” for the new place of residence. If the new place is under sanctions or at war, the insurer may decide not to renew.',
          zh: '香港，背後嘅合約：Bowtie 2022 年嘅定期人壽條款要求喺下次續保前最少 30 日通知，並容許因應新居住地加收附加保費（“the application of any new Premium Loading”）。新居住地如果受制裁或者有戰事，保險公司可以決定唔續保。' },
        { label: 'official', src: 'mpfaEarly',
          en: 'Hong Kong, taking MPF out before 65 on leaving for good: you make a statutory declaration that you have left or will leave “to reside elsewhere with no intention of returning for employment or to resettle in Hong Kong as a permanent resident”, and show you are “permitted to reside in a place outside Hong Kong”. Only once: people who used this ground before “will not be paid MPF again for all subsequent applications on the same grounds”.',
          zh: '香港，65 歲前因永久離開而提取強積金：要作法定聲明，講明已經或者將會離港到其他地方居住，無意返港工作或者以永久性居民身分定居（“to reside elsewhere with no intention of returning for employment or to resettle in Hong Kong as a permanent resident”），並證明獲准喺香港以外居住（“permitted to reside in a place outside Hong Kong”）。只限一次：用過呢個理由嘅人，之後再申請唔會再獲發（“will not be paid MPF again for all subsequent applications on the same grounds”）。' },
        { label: 'official', src: 'haElig',
          en: 'Hong Kong, who gets the lower public hospital charges: “holders of Hong Kong Identity Card issued under the Registration of Persons Ordinance”, unless the card came from a permission to stay and “such permission has expired or ceased to be valid”; children under 11 who are Hong Kong residents; and others the Hospital Authority approves. A general ward costs an eligible person HK$300 a day and anyone else HK$7,400 a day, about 25 times as much (computed by OpenInsurance). An emergency visit costs anyone else HK$2,100.',
          zh: '香港，邊個可以用較低嘅公立醫院收費：香港身份證持有人（“holders of Hong Kong Identity Card issued under the Registration of Persons Ordinance”），但身份證如果係憑逗留許可取得，而許可已經過期或者失效（“such permission has expired or ceased to be valid”）就唔計；未滿 11 歲嘅香港居民兒童；同埋醫管局批准嘅其他人。普通病房，符合資格人士每日 HK$300，其他人每日 HK$7,400，大約 25 倍（OpenInsurance 計算）。其他人睇一次急症 HK$2,100。' },
        { label: 'official', src: 'abMoveTo',
          en: 'Alberta, arriving from outside Canada: “you might be eligible for coverage from the date you established residency”. “You must apply within 3 months of establishing residency” with your documents; after that, the start date is decided when the application is processed. The page says “might”, so keep other cover until the province confirms yours.',
          zh: 'Alberta，由加拿大以外搬入：有機會由確立居民身分嗰日起受保（“you might be eligible for coverage from the date you established residency”）。要喺 3 個月內連同文件申請（“You must apply within 3 months of establishing residency”）；過咗期，生效日期就喺處理申請時先決定。網頁寫嘅係「有機會」，所以未收到省政府確認之前，要保留其他保障。' },
        { label: 'official', src: 'abElig',
          en: 'Alberta, who counts as a resident for the health plan: someone legally entitled to be in Canada who makes a permanent home in Alberta, is committed to being “physically present in Alberta for at least 183 days in any 12-month period”, and is “not claiming residency or obtaining benefits under a claim of residency in another province, territory or country”.',
          zh: 'Alberta，醫療計劃點樣先算居民：合法留喺加拿大、以 Alberta 為永久居所、承諾喺任何 12 個月內最少有 183 日身處 Alberta（“physically present in Alberta for at least 183 days in any 12-month period”），並且冇喺其他省、地區或者國家以居民身分申領福利（“not claiming residency or obtaining benefits under a claim of residency in another province, territory or country”）。' },
        { label: 'official', src: 'abAway',
          en: 'Alberta, going away for a while: you can keep the health plan while “staying outside Canada for less than 6 consecutive months”, if you then return to a permanent home in Alberta. Longer absences may be allowed, up to 48 months for work, but you must contact the plan first.',
          zh: 'Alberta，暫時離開：喺加拿大以外連續逗留少過 6 個月（“staying outside Canada for less than 6 consecutive months”），之後返嚟 Alberta 嘅永久居所，可以保留醫療計劃。更長時間亦可能獲准，因工作最長 48 個月，但要先聯絡計劃。' },
        { label: 'official', src: 'abCancel',
          en: 'Alberta, leaving for good: “If you are leaving Alberta permanently, you must cancel” your health plan coverage, at a registry agent or by contacting the plan. The page gives an end date only for a move inside Canada, not for a move abroad.',
          zh: 'Alberta，永久離開：一定要取消醫療計劃（“If you are leaving Alberta permanently, you must cancel”），可以去 registry agent 辦理或者聯絡計劃。網頁只有講搬去加拿大其他地方嘅終止日期，冇講搬去外國嘅。' },
        { label: 'official', src: 'abHcir',
          en: 'Alberta, the regulation on moving abroad (AR 76/2006, s. 8(5)): a resident who tells the Minister they wish to stay covered can be, for a period “ending one, 2 or 3 months, as prescribed by the Minister” after the month they stop being a resident. We could read only an archived copy, current as of 16 November 2022. Ask the plan for your own end date, in writing.',
          zh: 'Alberta，搬去外國嘅規例（AR 76/2006 第 8(5) 條）：居民如果通知部長想繼續受保，可以保到唔再係居民嗰個月之後嘅 1、2 或者 3 個月，由部長訂明（“ending one, 2 or 3 months, as prescribed by the Minister”）。我哋只讀到存檔版本，更新至 2022 年 11 月 16 日。自己嘅終止日期，要用書面問計劃。' },
        { label: 'market', src: 'pmCiAbroad',
          en: 'Canada, one critical illness policy, PolicyMe’s sample: a diagnosis made outside Canada is paid only if “complete medical records are made available to us” and the insurer is satisfied that “the same diagnosis would have been made” in Canada, among other conditions. A sample from one company; read your own.',
          zh: '加拿大，其中一份危疾保單，PolicyMe 嘅樣本：喺加拿大以外確診，要交齊醫療紀錄（“complete medical records are made available to us”），而保險公司信納喺加拿大亦會有同樣診斷（“the same diagnosis would have been made”），再加其他條件，先會賠。呢個係一間公司嘅樣本，要睇返你自己嗰份。' },
        { label: 'official', src: 'craArrive',
          en: 'Canada, arriving: for certain property you already owned, the tax office treats you as having sold it and “immediately reacquired it at a cost equal to the fair market value” on the day you became a resident. So ask your Hong Kong insurer for the policy’s value on that date, in writing.',
          zh: '加拿大，抵達：你本身擁有嘅某啲財產，稅務局當你喺成為居民嗰日賣咗，再即刻用市價買返（“immediately reacquired it at a cost equal to the fair market value”）。所以要用書面問香港嘅保險公司，份保單喺嗰日值幾多。' },
        { label: 'official', src: 'craT1135',
          en: 'Canada, a policy from abroad: “a life insurance policy issued by a foreign issuer meets the definition of specified foreign property”. If all such property cost more than C$100,000 in total at any time in the year, it must be reported on Form T1135. For a new resident the cost is the market value on arrival, and no form is due for the year of arrival.',
          zh: '加拿大，外地保單：外地公司發出嘅人壽保單屬於指明外地財產（“a life insurance policy issued by a foreign issuer meets the definition of specified foreign property”）。如果一年內任何時間，全部呢類財產嘅成本合共超過 C$100,000，就要用 T1135 表格申報。新居民嘅成本以抵達時嘅市價計，抵達嗰年唔使交呢張表。' },
        { label: 'official', src: 'craLeave',
          en: 'Canada, leaving: you are “deemed to have disposed of certain types of property at their fair market value” on the day you leave. If everything you own is worth more than C$25,000, apart from some excluded items, you also list it on Form T1161.',
          zh: '加拿大，離開：稅務上當你喺離開嗰日，用市價賣咗某啲財產（“deemed to have disposed of certain types of property at their fair market value”）。如果你擁有嘅財產總值超過 C$25,000（部分項目唔計），仲要用 T1161 表格列出。' },
        { label: 'official', src: 'itaMove',
          en: 'Canada, the exception for life policies (Income Tax Act, s. 128.1): the sale on leaving does not reach “an interest of the individual in a life insurance policy in Canada”, segregated fund parts apart. That means a policy “on the life of a person resident in Canada at the time the policy was issued or effected”. A separate rule spares property someone already owned on arrival, if they lived in Canada for 60 months or less in the last ten years.',
          zh: '加拿大，人壽保單嘅例外（《所得稅法》第 128.1 條）：離開時當作賣出嘅規則，唔適用於加拿大人壽保單嘅權益（“an interest of the individual in a life insurance policy in Canada”），獨立基金部分除外。意思係發出保單時，受保人係加拿大居民（“on the life of a person resident in Canada at the time the policy was issued or effected”）。另一條規則豁免抵達時已經擁有嘅財產，條件係過去十年喺加拿大居住唔超過 60 個月。' },
        { label: 'official', src: 'itaNonres',
          en: 'Canada, cashing in after you have left (Income Tax Act, s. 115): a non-resident is still taxed on “income in respect of a life insurance policy in Canada”, worked out as if they had stayed. Ask the insurer what it must hold back and which forms are due.',
          zh: '加拿大，離開之後先套現（《所得稅法》第 115 條）：非居民嘅加拿大人壽保單收入仍然要交稅（“income in respect of a life insurance policy in Canada”），計法同仍然係居民一樣。要問保險公司會預扣幾多、要交邊啲表格。' },
        { label: 'unverified',
          en: 'Hong Kong: how many families keep, lose or pay more for their policies after moving abroad, and any official rule on how an insurer must treat a life policy when its owner emigrates. Searched 2026-12-25: the pages cited here and a web search. Two insurers’ own terms are not a rule for all.',
          zh: '香港：幾多家庭移居之後保單繼續、失效或者加價，同埋有冇官方規則講明保單持有人移民之後，保險公司要點樣處理人壽保單。2026-12-25 查過：本篇引用嘅網頁，加網上搜尋。兩間保險公司自己嘅條款，唔代表全部。' },
        { label: 'unverified',
          en: 'Alberta: which of the one, two or three months the Minister has set for people moving abroad, and any official page on what a Canadian insurer must do when a policy owner leaves the country. Searched 2026-12-25: the Alberta and federal pages cited here and a web search.',
          zh: 'Alberta：搬去外國嘅人，部長訂明嘅係 1、2 定 3 個月，同埋有冇官方網頁講明保單持有人離開加拿大之後，保險公司要點做。2026-12-25 查過：本篇引用嘅 Alberta 同聯邦網頁，加網上搜尋。' }
      ]
    },

    {
      id: 'when-parents-grow-old', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('vhisRules'), src('vhisTpl'), src('btVhisStd'), src('btSenior'), src('swdSsa'), src('swdSsaAmt'), src('swdOalaLimit'), src('haWaiver'), src('hcvBg'), src('swdHome'), src('swdWait'), src('swdVoucher'), src('swdCopay'), src('swdDir'), src('abSeniors'), src('abCareFee'), src('abAsb'), src('caOas'), src('pmTerm'), src('ipLtc')],
      en: {
        title: 'When parents grow old',
        q: 'Mum and Dad are getting older. What cover can they still get, what should they hold on to, and who pays if they need daily care?',
        gist: 'New cover gets scarce and dear with age, so the policy a parent already has may be the best one they will ever hold. Do not cancel an old policy before asking what it would cost to replace. Daily care is mostly paid from public help and family money, not insurance. Amounts change, and older people are a target for sales pressure. Education, never advice.',
        body: [
          'Start with what they already have. List every policy, the insurer, the premium and what it pays. Then ask each insurer, in writing, how long the cover can go on and whether the price can rise. Do not cancel an old policy before asking what it would cost to replace: at their age the honest answer may be that nobody will replace it.',
          'What they can still buy in Hong Kong. Insurers selling the government’s standard medical plan must consider applications up to the age of eighty, but considering is not accepting. Health problems can bring a higher price, an exclusion or a refusal. Once a parent is in, renewal is guaranteed to one hundred even if their health gets worse. New life cover usually closes much earlier.',
          'What they can still buy in Canada. Term life cover is sold to a later age than many people think, at a price to match, and some existing policies can be renewed without new health questions. Insurance made for long-term care has almost vanished from the shops: the trade press counts one insurer still selling it on its own. Parents who already own such a policy keep it as long as they do not cancel.',
          'Public help in Hong Kong. There is an allowance from seventy with no means test, a larger one from sixty-five with limits on income and savings, and yearly vouchers for clinics. A subsidised care home place is cheap but needs an assessment and a wait. A home you pay for yourself is outside that waiting list and costs several times more, often more than the larger allowance pays.',
          'Public help in Alberta. From sixty-five a parent gets drug cover without a premium and is not billed for ambulances. In a public continuing care home, care is free and the resident pays for the room and meals, up to a maximum set by the province. The federal pension and its supplement cover much of that for someone with little else, and a provincial benefit can fill the rest. Newcomers and sponsored parents may not qualify for the federal part.',
          'What this means for you: sit down with your parents while everyone is well. Write down the policies, the public help they could claim today, and who would pay for a care home. Amounts change, so check the official pages on the day. Watch for sales pressure: nobody should sign on the spot, or alone, and a policy that must be bought today can wait until tomorrow. Education, never advice.'
        ],
        deeper: [
          'Why so few people insure long-term care: Jeffrey Brown and Amy Finkelstein asked this about the United States in 2007. Policies were poor value on average, but that alone did not explain the empty market. In related work they showed how public help for people with little money makes private cover less worth buying. The same question fits any place where the state pays once savings run low.',
          'Why many economists think the state has to be involved: in 2010 Nicholas Barr argued that long-term care suits social insurance. A person of forty cannot know what care will cost in forty years, and neither can an insurer, so a private promise that long is hard to price. Canada’s sellers leaving one by one fits that story, though it does not prove it.',
          'A policy’s cash value can count in one test and not in another. In Hong Kong the Old Age Living Allowance leaves the cash value of insurance out of a parent’s assets, while CSSA counts it (see “What public cover already gives”). So cashing in a policy can turn something that did not count into savings that do. Ask the social security office before, not after.',
          'Selling on fear is easy with older people. A common pattern is to be told that the old policy is out of date and should be swapped. A swap restarts waiting periods and brings new health questions, and it usually pays the seller (see “Switching policies”). If money is the problem, there are steps short of cancelling (see “Keeping cover when money is tight”).',
          'Moving a parent to live with you changes everything at once. Public cover follows residence or papers, not family ties, and a parent may be too old to buy new private cover in the new place. Read “Moving with a policy” before the tickets are booked. Powers of attorney and wills belong to OpenLaw, and are best done while a parent can still decide.'
        ]
      },
      zh: {
        title: '父母年紀大',
        q: '爸爸媽媽年紀愈來愈大。佢哋仲買到咩保障？邊啲應該留住？要人長期照顧嘅話，邊個俾錢？',
        gist: '年紀愈大，新保障愈少愈貴，所以父母手上嗰份，可能已經係佢哋一世買到最好嘅一份。未問清楚重新買要幾多錢之前，唔好取消舊保單。長期照顧主要靠公共援助同屋企嘅錢，唔係靠保險。金額會變，而長者好容易成為硬銷對象。教育，唔係建議。',
        body: [
          '由佢哋已經有嘅開始。逐份保單列出保險公司、保費同保啲乜，再用書面問每間公司：保障可以去到幾多歲、價錢會唔會升。未問清楚重新買要幾多錢之前，唔好取消舊保單：以佢哋嘅年紀，老實嘅答案可能係冇人肯再保。',
          '喺香港仲買到啲乜。賣政府標準醫保計劃嘅保險公司，要考慮八十歲或以下嘅申請，但「考慮」唔等於「接受」。健康有問題，可能要加價、唔保某啲病，或者被拒絕。一旦受保，就算之後健康變差，都保證續保到一百歲。新嘅人壽保障，通常早好多就唔再收。',
          '喺加拿大仲買到啲乜。定期人壽賣到嘅年紀，遲過好多人想像，價錢亦跟住高；有啲現有保單可以續保而唔使再答健康問題。專為長期護理而設嘅保險就差唔多絕跡：行業媒體數過，淨返一間公司仲有單獨出售。已經有呢種保單嘅父母，只要唔取消就保得住。',
          '香港嘅公共援助。七十歲起有一份唔使審查入息資產嘅津貼；六十五歲起有一份多啲錢、但入息同積蓄有上限嘅津貼；另外每年有醫療券睇醫生。資助院舍收費平，但要評估，亦要輪候。自費嘅院舍唔使排呢條隊，但收費貴幾倍，好多時多過嗰份較大嘅津貼。',
          'Alberta 嘅公共援助。六十五歲起，父母有唔使交保費嘅藥物保障，救護車亦唔會收到賬單。住公營持續護理院，護理免費，住客只俾住宿同膳食，上限由省政府定。冇乜其他收入嘅人，聯邦養老金連補助可以俾到大部分，省政府福利可以補返其餘。新移民同受擔保嘅父母，聯邦嗰份未必有資格。',
          '對你嘅意思：趁大家身體好，同父母坐低傾。寫低有邊啲保單、今日可以申請邊啲公共援助、住院舍嘅話邊個俾錢。金額會變，要即日睇返官方網頁。小心硬銷：任何人都唔應該當場簽，或者自己一個人簽；話今日一定要買嘅保單，等到聽日都得。教育，唔係建議。'
        ],
        deeper: [
          '點解咁少人為長期護理買保險：Jeffrey Brown 同 Amy Finkelstein 喺 2007 年研究過美國嘅情況。保單平均嚟講唔抵買，但單憑呢點解釋唔到市場咁細。佢哋另一份相關研究指出，政府幫助冇乜錢嘅人，會令私人保險冇咁值得買。凡係積蓄用得七七八八就由政府接手嘅地方，都可以問同一條問題。',
          '點解好多經濟學家認為政府一定要參與：Nicholas Barr 喺 2010 年提出，長期護理適合用社會保險處理。四十歲嘅人冇可能知道四十年後護理要幾多錢，保險公司都唔知，所以咁長嘅私人承諾好難定價。加拿大嘅賣家一間接一間離場，同呢個講法吻合，但唔算係證明。',
          '保單嘅現金價值，喺一個審查入面計，喺另一個可以唔計。香港嘅長者生活津貼唔會將保險現金價值計入父母資產，綜援就會計（見「公共保障本身已經俾到啲乜」）。所以套現一份保單，可能將本來唔計嘅嘢變成要計嘅積蓄。套現之前先問社會保障辦事處，唔好之後先問。',
          '對住長者，用恐懼嚟銷售好容易。常見手法係話份舊保單過時，要換過份新嘅。轉保會重新計等候期，要再答健康問題，而賣家通常有錢收（見「轉保」）。如果問題係錢，未到取消之前仲有其他做法（見「手頭緊嗰陣點樣保住保障」）。',
          '接父母過嚟同住，會一次過改變晒所有嘢。公共保障跟居留或者證件，唔係跟親屬關係；父母去到新地方，亦可能已經過咗可以買新私人保障嘅年紀。買機票之前，先睇「帶住保單搬屋」。授權書同遺囑屬於 OpenLaw，最好趁父母仲可以自己作決定嗰陣做。'
        ]
      },
      figures: [
        { label: 'official', src: 'vhisRules',
          en: 'Hong Kong, who can apply for a standard medical plan: companies offering the VHIS Standard Plan are “required to consider applications” for Hong Kong residents aged between 15 days and 80 years. To consider is not to accept: the insurer may still add to the price, exclude an illness or say no.',
          zh: '香港，邊個可以申請標準醫保計劃：提供自願醫保標準計劃嘅公司，要考慮 15 日至 80 歲香港居民嘅申請（“required to consider applications”）。考慮唔等於接受：保險公司仍然可以加價、唔保某種病，或者拒絕。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, why an old medical policy is worth keeping: the Standard Plan template promises “guaranteed renewal rights, despite changes to the health conditions of the insured”, up to the age of 100. The premium still rises with age.',
          zh: '香港，點解舊醫療保單值得留住：標準計劃範本承諾，就算受保人健康有變都保證續保（“guaranteed renewal rights, despite changes to the health conditions of the insured”），直至 100 歲。保費仍然會跟年齡上升。' },
        { label: 'market', src: 'btVhisStd',
          en: 'Hong Kong, one insurer’s price for that standard plan, Bowtie, per month, non-smoker, effective 29 December 2025: men HK$464 at 60, HK$782 at 70, HK$1,066 at 80; women HK$446, HK$731 and HK$997. At 80 it costs about 2 times the price at 60 (computed by OpenInsurance). “For Insured Persons from age 0 to 80 years at Policy commencement”; after that, renewal only. The levy and any loading for health are extra. An example, never a recommendation.',
          zh: '香港，其中一間保險公司 Bowtie 嘅標準計劃月費，非吸煙，2025 年 12 月 29 日生效：男 60 歲 HK$464、70 歲 HK$782、80 歲 HK$1,066；女分別係 HK$446、HK$731 同 HK$997。80 歲大約係 60 歲嘅 2 倍（OpenInsurance 計算）。投保時要 0 至 80 歲（“For Insured Persons from age 0 to 80 years at Policy commencement”），之後只限續保。徵費同因健康而加嘅保費另計。只作例子，唔係推介。' },
        { label: 'market', src: 'btSenior',
          en: 'Hong Kong, new life cover, as one insurer, Bowtie, counted a handful of companies’ terms: for term life, “most insurance companies set the maximum age for application at 65 years old”; for whole life, “some companies accepting seniors up to 75 years old”. A seller’s own comparison, not a market count.',
          zh: '香港，新買人壽保障，按其中一間保險公司 Bowtie 比較幾間公司條款嘅結果：定期人壽，大部分公司最高投保年齡係 65 歲（“most insurance companies set the maximum age for application at 65 years old”）；終身人壽，有啲公司收到 75 歲（“some companies accepting seniors up to 75 years old”）。係賣家自己做嘅比較，唔係全市場統計。' },
        { label: 'official', src: 'swdSsa',
          en: 'Hong Kong, two allowances for older people: the Old Age Allowance from 70, with no means test, and the Old Age Living Allowance from 65, with limits on income and assets. A person can receive only one, and must have been a Hong Kong resident for at least 7 years. For the Living Allowance, the home the person lives in and the “cash value of insurance schemes are excluded” from assets.',
          zh: '香港，兩種長者津貼：高齡津貼由 70 歲起，唔使審查入息資產；長者生活津貼由 65 歲起，入息同資產有上限。只可以攞其中一種，而且要做咗香港居民最少 7 年。長者生活津貼計資產嗰陣，自住物業同保險計劃嘅現金價值都唔計（“cash value of insurance schemes are excluded”）。' },
        { label: 'official', src: 'swdSsaAmt',
          en: 'Hong Kong, what they pay a month since 1 February 2026: Old Age Allowance HK$1,675; Old Age Living Allowance HK$4,345. The rates are usually revised every February.',
          zh: '香港，2026 年 2 月 1 日起每月金額：高齡津貼 HK$1,675；長者生活津貼 HK$4,345。金額通常每年 2 月調整。' },
        { label: 'official', src: 'swdOalaLimit',
          en: 'Hong Kong, the limits for the Old Age Living Allowance since 1 February 2026: a single person, income up to HK$10,900 a month and assets up to HK$415,000; a married couple, HK$16,680 and HK$630,000.',
          zh: '香港，長者生活津貼 2026 年 2 月 1 日起嘅上限：單身人士，每月入息 HK$10,900、資產 HK$415,000；夫婦，HK$16,680 同 HK$630,000。' },
        { label: 'official', src: 'haWaiver',
          en: 'Hong Kong, public hospital bills: “Old Age Living Allowance (OALA) recipients aged 75 or above” have public medical fees waived. Younger recipients can still ask for a waiver, which is assessed.',
          zh: '香港，公立醫院賬單：75 歲或以上嘅長者生活津貼受惠人（“Old Age Living Allowance (OALA) recipients aged 75 or above”）豁免公共醫療收費。未夠歲數嘅受惠人仍然可以申請豁免，但要經評估。' },
        { label: 'official', src: 'hcvBg',
          en: 'Hong Kong, health care vouchers: HK$2,000 a year from the age of 65, and unused amounts can build up to HK$8,000. They are for “primary care services including both curative and preventive care” from private providers who have joined.',
          zh: '香港，醫療券：65 歲起每年 HK$2,000，用剩可以累積到 HK$8,000。用嚟俾已參加計劃嘅私營服務提供者嘅基層醫療服務，包括治療同預防（“primary care services including both curative and preventive care”）。' },
        { label: 'official', src: 'swdHome',
          en: 'Hong Kong, a subsidised care home place: HK$1,660 to HK$2,060 a month in a subvented home, HK$2,060 in a contract home or a purchased nursing home place, HK$1,763 for a place the government buys in a private home. Only for people “assessed and recommended” for that level of care.',
          zh: '香港，資助院舍宿位：津助院舍每月 HK$1,660 至 HK$2,060，合約院舍同買位護養院 HK$2,060，政府向私營院舍買嘅宿位 HK$1,763。只限經評估並獲建議接受該級護理嘅人（“assessed and recommended”）。' },
        { label: 'official', src: 'swdWait',
          en: 'Hong Kong, the wait for one: 19,196 people were on the list on 31 July 2026. The average wait was 11 months for a care and attention place (20 months in subvented and contract homes, 6 months for a bought place in a private home) and 8 months for a nursing home place. Another 38,104 applications were marked inactive, for example because the person took home-based care instead.',
          zh: '香港，輪候情況：2026 年 7 月 31 日有 19,196 人輪候。護理安老宿位平均等 11 個月（津助同合約院舍 20 個月，私營院舍買位 6 個月），護養院宿位平均等 8 個月。另外有 38,104 宗申請列為非活躍，例如當事人改用咗社區照顧服務。' },
        { label: 'official', src: 'swdVoucher',
          en: 'Hong Kong, a voucher instead of waiting for a place: since 1 April 2026 it is worth up to HK$17,015 a month for a care and attention place and HK$21,982 for a nursing home place. It is for people already assessed and “waitlisting for care and attention places or nursing home places”. A family may add up to 150% of the voucher value for extra services, so ask the home for the whole bill.',
          zh: '香港，用服務券代替等宿位：2026 年 4 月 1 日起，護理安老宿位每月最多值 HK$17,015，護養院宿位 HK$21,982。只限已經評估、正在輪候嘅人（“waitlisting for care and attention places or nursing home places”）。家人可以自費加購額外服務，最多係券值嘅 150%，所以要問院舍攞齊全部收費。' },
        { label: 'official', src: 'swdCopay',
          en: 'Hong Kong, what the family still pays on that voucher: from nothing up to 75% of its value, by the parent’s own income and assets, which is at most HK$12,761 a month for a care and attention place. A parent with assets above HK$582,000 pays the top share.',
          zh: '香港，用服務券自己仲要俾幾多：按父母本人嘅入息同資產，由零至券值嘅 75%，護理安老宿位即每月最多 HK$12,761。資產超過 HK$582,000 就要俾最高嗰級。' },
        { label: 'official', src: 'swdDir',
          en: 'Hong Kong, what homes charge: the Social Welfare Department’s directory listed 867 homes on 25 December 2026, and 717 of them print a monthly basic fee, usually a range. The middle home’s range starts at HK$8,500 and the middle top price is HK$13,000 (medians computed by OpenInsurance). The homes report these fees themselves, some are for subsidised places, and extras such as diapers or nursing may be charged on top.',
          zh: '香港，院舍收費：社會福利署嘅名冊喺 2026 年 12 月 25 日列出 867 間院舍，其中 717 間有寫每月基本收費，通常係一個範圍。最低收費嘅中位數係 HK$8,500，最高收費嘅中位數係 HK$13,000（中位數由 OpenInsurance 計算）。收費由院舍自己申報，部分屬資助宿位，尿片同護理等額外項目可能另計。' },
        { label: 'official', src: 'abSeniors',
          en: 'Alberta, the Coverage for Seniors program: “premium-free coverage” from 65 for drugs on the province’s list. The patient pays 30% of a prescription, up to C$35 in most cases. Seniors in the program “do not receive a bill for ambulance services”. It “does not include travel insurance”, so a parent visiting Hong Kong needs that separately.',
          zh: 'Alberta，長者保障計劃：65 歲起，省政府藥物名單上嘅藥有免保費保障（“premium-free coverage”）。每張處方病人自付 30%，大多數情況最多 C$35。計劃內嘅長者唔會收到救護車賬單（“do not receive a bill for ambulance services”）。計劃唔包旅遊保險（“does not include travel insurance”），所以父母返香港探親要另外安排。' },
        { label: 'official', src: 'abCareFee',
          en: 'Alberta, a continuing care home: health care is “publicly funded at no cost to residents”, and the government “sets the maximum resident accommodation charge” for room and meals. Since 1 August 2026 that is C$71.85 a day for a shared room, C$83.05 for a private room and C$99.45 for a one-bedroom suite. A private room for 30 days comes to C$2,491.50 (computed by OpenInsurance). Low-income residents who qualify for help keep at least C$373 a month. Supportive living is different: the operator sets the price.',
          zh: 'Alberta，持續護理院：醫療護理由公帑支付，住客唔使俾（“publicly funded at no cost to residents”），食宿費就由省政府定上限（“sets the maximum resident accommodation charge”）。2026 年 8 月 1 日起，每日上限係共用房 C$71.85、私人房 C$83.05、一房套間 C$99.45。私人房住 30 日即係 C$2,491.50（OpenInsurance 計算）。合資格嘅低收入住客，每月最少留返 C$373 自己用。支援式住所就唔同：價錢由營辦者定。' },
        { label: 'official', src: 'abAsb',
          en: 'Alberta Seniors Benefit, for those on low incomes: since 1 July 2026, roughly C$32,690 a year or less for a single senior and C$53,800 for a couple. The most a single senior can get is C$3,946 a year at home, or C$12,466 in a continuing care home. It can be paid back for up to 11 months before the application. A parent who puts off the federal pension is shut out: “you are not eligible for seniors financial assistance programs”.',
          zh: 'Alberta 長者福利，為低收入長者而設：2026 年 7 月 1 日起，單身長者年收入大約 C$32,690 或以下，夫婦 C$53,800 或以下。單身長者最多每年 C$3,946（住屋企）或者 C$12,466（住持續護理院）。最多可以追溯申請前 11 個月。如果父母延遲領取聯邦養老金，就冇資格（“you are not eligible for seniors financial assistance programs”）。' },
        { label: 'official', src: 'caOas',
          en: 'Canada, the federal pension from 65, October to December 2026: Old Age Security pays up to C$762.50 a month, or C$838.75 from 75. Someone single with income under C$23,112 a year can also get up to C$1,138.90 from the Guaranteed Income Supplement, so at most C$1,901.40 together at 65 to 74 (computed by OpenInsurance). Living in Canada for 10 to 40 years as an adult gives only part of the pension. For the supplement, one condition is that “you are not currently under a sponsorship agreement”. The amounts are reviewed every January, April, July and October.',
          zh: '加拿大，65 歲起嘅聯邦養老金，2026 年 10 月至 12 月：老年保障金（OAS）每月最多 C$762.50，75 歲起 C$838.75。單身而年收入少過 C$23,112，仲可以攞最多 C$1,138.90 嘅保證入息補助（GIS），65 至 74 歲合共最多 C$1,901.40（OpenInsurance 計算）。成年後喺加拿大住 10 至 40 年，只有部分養老金。補助其中一個條件係冇受擔保協議約束（“you are not currently under a sponsorship agreement”）。金額每年 1 月、4 月、7 月同 10 月檢討。' },
        { label: 'market', src: 'pmTerm',
          en: 'Canada, one insurer’s term life, PolicyMe: sold to people aged 18 to 75. After the first term it renews year by year until 85, at a higher price: “No new medical underwriting is required, even if your health has changed”. It can be changed to lifetime cover until about 69. A long level term stops being offered much earlier (see “What does cover cost at each age?”). One company’s terms; read your parents’ own policy.',
          zh: '加拿大，其中一間保險公司 PolicyMe 嘅定期人壽：18 至 75 歲可以投保。首個保期之後逐年續保到 85 歲，價錢會高啲，但唔使重新核保（“No new medical underwriting is required, even if your health has changed”）。大約 69 歲之前可以轉做終身保障。長年期平準計劃就早好多停止接受（見「每個年齡嘅保費要幾多？」）。一間公司嘅條款，要睇返父母自己嗰份。' },
        { label: 'reported', src: 'ipLtc',
          en: 'Canada, insurance for long-term care, as the trade press counted in April 2026: “Only one insurer still offers this product as a standalone policy”, Sun Life, to people from the age of 45; ten years earlier there were 6. “long-term care policyholders remain protected by their policies as long as they do not cancel them”. Reported, because Sun Life’s own page refuses automated reading.',
          zh: '加拿大，長期護理保險，行業媒體 2026 年 4 月嘅點算：淨返一間公司仲有單獨出售（“Only one insurer still offers this product as a standalone policy”），係 Sun Life，45 歲起可以投保；十年前有 6 間。已經有保單嘅人，只要唔取消就繼續受保（“long-term care policyholders remain protected by their policies as long as they do not cancel them”）。標明轉述，因為 Sun Life 自己嘅網頁拒絕自動讀取。' },
        { label: 'unverified',
          en: 'Hong Kong: how many older applicants an insurer accepts, loads or turns away, what families really pay a home once extras are added, and whether any insurer sells a policy for long-term care from any cause. Searched 2026-12-25: the pages cited here and a web search, which showed plans for dementia but no general one we could confirm.',
          zh: '香港：保險公司接受、加價或者拒絕幾多年長申請人；計埋額外項目之後，家庭實際俾院舍幾多錢；同埋有冇公司賣唔限成因嘅長期護理保險。2026-12-25 查過：本篇引用嘅網頁，加網上搜尋；見到有針對認知障礙症嘅計劃，但搵唔到可以確認嘅一般長期護理計劃。' },
        { label: 'unverified',
          en: 'Alberta: how long people wait for a continuing care home, what supportive living costs on average, and what a long-term care policy costs at each age. Searched 2026-12-25: the Alberta and federal pages cited here and a web search. We found no current official count of the wait and no price table that can be read without asking for a quote.',
          zh: 'Alberta：入住持續護理院要等幾耐、支援式住所平均要幾多錢，同埋長期護理保單每個年齡要幾多錢。2026-12-25 查過：本篇引用嘅 Alberta 同聯邦網頁，加網上搜尋。搵唔到現時嘅官方輪候統計，亦冇唔使報價就睇到嘅價目表。' }
      ]
    },

    {
      id: 'cover-for-a-child', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('csdLife'), src('fhsFee'), src('dhStudent'), src('dhDental'), src('vhisTpl'), src('btVhisStd'), src('btKidCi'), src('hsbcKidEdu'), src('hkUgcFee'), src('scLife'), src('ahcipCovered'), src('abChildHealth'), src('caDental'), src('craCcb'), src('abChildBenefit'), src('caRespAdd'), src('caRespManage'), src('caRespPay'), src('pmKid'), src('clKid')],
      en: {
        title: 'Cover for a child',
        q: 'A baby arrives, and so do the offers: life cover, critical illness cover, an education plan. What does a child already have, and what does a policy add?',
        gist: 'Cover the earners first: a child is protected by the people who earn and care, so the parents’ own life, illness and disability cover comes before any policy on the child. Public health cover already does a good deal. A savings plan is not a promise of school fees. Amounts change, so check the official pages. Education, never advice.',
        body: [
          'Cover the earners first. Life insurance replaces money that stops when someone dies. Children rarely earn, and the chance of a child dying in any year is far lower than a parent’s. If a parent dies or cannot work, the child’s home, food and school are at risk. Work out that gap before anything else (see “How much cover does a family need?”).',
          'What a child already has in Hong Kong. Health checks and childhood vaccines are free for young children who are eligible, school pupils can join a free health service, and primary school dental care costs very little. Public hospitals charge an eligible child the same low fees as an adult (see “What public cover already gives”).',
          'What a child already has in Alberta. The health plan pays for doctors, hospitals and a yearly eye exam. Medicines and dentists are mostly outside it, but there are programs for families on lower incomes. Watch one trap: the federal dental plan shuts out anyone with access to private dental insurance, so a small dental policy can cost a child the larger public one.',
          'What a policy on a child’s health pays for. Medical cover can buy private care and shorter waits. Critical illness cover pays a lump sum, which mostly replaces the pay of a parent who stops work to give care. Read the list of illnesses, the waiting period, and what is said about conditions a child is born with: a standard medical plan in Hong Kong leaves out those that show before the age of eight.',
          'What an education plan promises. An insurance savings plan has charges, an early-exit penalty and a part that is only hoped for. Look at the guaranteed column alone and ask if you would still sign. In Canada, a Registered Education Savings Plan is an account, not a policy, and the government adds grants to it. For low-income families it adds money even if the parents put in nothing.',
          'What this means for you: list what your child already has, insure the parents, build an emergency fund, claim every public benefit, and only then look at a policy for the child. A savings plan is not a promise of school fees. Amounts change every year, so check the official pages on the day. Nobody needs to sign in the maternity ward. Education, never advice.'
        ],
        deeper: [
          'Whose life is life insurance for? In 1965 Menahem Yaari described how a person who does not know how long they will live, and who cares about the people they leave, would use life insurance. It moves money to the family in the case where the earner dies early. Read that way, a policy on a child covers a grief, not an income. It may still pay for a funeral or time off work.',
          'Is early money for a child well spent? James Heckman argued in 2006 that help in the first years of life, above all for disadvantaged children, brings returns that later schooling finds hard to match. His evidence is about care and teaching, not about policies. Still, it is a fair question to ask of a premium: would the same money do more for the child now?',
          'The best argument for a policy on a child is future health. An illness in childhood can make cover hard to buy as an adult, and some policies can be changed to adult cover without new health questions. That right has a price and small print: check whether it is guaranteed or only something the insurer “may” offer, and how much cover it gives.',
          'Ask what happens to the plan if you die. Some education plans stop asking for premiums when the paying parent dies or is disabled. That is useful, but it only finishes the plan’s own premiums. It does not pay the rent. Term life cover on the parent does both jobs, because the family can use the money for anything.',
          'Stopping early is the common way to lose on a savings plan (see “What does a lapse cost?” and “Bonuses promised and paid”). For tax on a child’s medical plan in Hong Kong, see “Insurance and tax”. If the family may move, see “Moving with a policy”: education accounts and policies do not always travel well. Naming a guardian and making a will belong to OpenLaw.'
        ]
      },
      zh: {
        title: '仔女嘅保障',
        q: 'BB 一出世，推銷就跟住嚟：人壽、危疾、教育基金。仔女本身已經有咩保障？一份保單又加到啲乜？',
        gist: '先保賺錢嗰個：保護仔女嘅，係賺錢同照顧佢哋嘅人，所以父母自己嘅人壽、疾病同傷殘保障，應該排喺仔女嘅保單之前。公共醫療本身已經做咗唔少。儲蓄計劃唔等於保證有學費。金額會變，要睇返官方網頁。教育，唔係建議。',
        body: [
          '先保賺錢嗰個。人壽保險係補返一個人過身之後停咗嘅錢。細路好少有收入，而每年過身嘅機會亦遠低過父母。如果係父母過身或者做唔到嘢，仔女嘅屋、食同讀書先至有危險。做其他嘢之前，先計清楚呢個缺口（見「一個家庭需要幾多保額？」）。',
          '香港嘅細路本身有啲乜。合資格嘅幼兒，健康檢查同兒童疫苗都免費；中小學生可以參加免費嘅學生健康服務；小學生牙科保健收費好平。合資格嘅細路去公立醫院，收費同大人一樣咁低（見「公共保障本身已經俾到啲乜」）。',
          'Alberta 嘅細路本身有啲乜。醫療計劃包睇醫生、住院同每年一次驗眼。藥物同牙醫大部分唔包，但收入較低嘅家庭有計劃幫手。小心一個陷阱：只要有私人牙科保險可用，就冇資格參加聯邦牙科計劃，所以一份細細哋嘅牙科保單，可能令仔女失去更大份嘅公共保障。',
          '仔女嘅健康保單係賠啲乜。醫療保險可以買到私家服務同短啲嘅輪候。危疾保險係一筆過賠償，主要係補返父母停工照顧嘅人工。要睇清楚包邊啲病、等候期，同埋點樣講出世已經有嘅病：香港嘅標準醫保計劃，唔包八歲之前出現嘅先天性疾病。',
          '教育計劃承諾啲乜。保險儲蓄計劃有收費、有提早退出嘅罰款，亦有一部分只係預期。淨係睇保證嗰欄，再問自己仲會唔會簽。喺加拿大，註冊教育儲蓄計劃（RESP）係一個戶口，唔係保單，政府會加津貼入去。低收入家庭就算自己一蚊都冇供，政府都會俾錢。',
          '對你嘅意思：寫低仔女已經有嘅保障，保好父母，儲應急錢，申請晒所有公共福利，之後先睇仔女嘅保單。儲蓄計劃唔等於保證有學費。金額年年會變，要即日睇返官方網頁。冇人需要喺產房簽保單。教育，唔係建議。'
        ],
        deeper: [
          '人壽保險係為邊個嘅命而設？Menahem Yaari 喺 1965 年描述過：一個人唔知自己有幾長命，又關心留低嘅人，會點樣用人壽保險。佢將錢搬去「賺錢嗰個早死」嘅情況，留俾家人。咁樣睇，仔女嘅人壽保單保嘅係傷痛，唔係收入。不過佢仍然可以幫手俾殯葬費，或者停工嗰段時間嘅開支。',
          '早啲使錢喺仔女身上值唔值？James Heckman 喺 2006 年提出，人生頭幾年嘅幫助，尤其對弱勢兒童，回報係之後嘅學校教育好難追得上。佢嘅證據係講照顧同教導，唔係講保單。但用嚟問保費都好公道：同一筆錢，而家直接用喺仔女身上會唔會更有用？',
          '買仔女保單最有力嘅理由，係將來嘅健康。細個有過大病，大個可能好難買保險，而有啲保單可以轉做成人保障，唔使再答健康問題。呢個權利有價錢，亦有細字：要睇清楚係保證，定係保險公司「可能」提供，同埋可以轉幾多保額。',
          '問清楚你過身之後份計劃會點。有啲教育計劃，供款嘅父母過身或者傷殘之後就唔使再供。呢樣有用，但只係供完份計劃自己嘅保費，唔會幫你交租。父母自己嘅定期人壽兩樣都做到，因為筆錢屋企可以用喺任何地方。',
          '儲蓄計劃最常見嘅蝕法係中途停供（見「斷供要蝕幾多？」同「紅利承諾同實際派發」）。香港幫仔女買醫保嘅扣稅，見「保險同稅」。屋企可能搬嘅話，見「帶住保單搬屋」：教育戶口同保單唔係次次都帶得走。指定監護人同立遺囑屬於 OpenLaw。'
        ]
      },
      figures: [
        { label: 'official', src: 'csdLife',
          en: 'Hong Kong, the chance of dying within a year, life table for 2025: at age 10, about 9 in 100,000 boys and 5 in 100,000 girls. At 40, a common age for a parent, about 94 in 100,000 men and 46 in 100,000 women (rounded by OpenInsurance).',
          zh: '香港，一年內過身嘅機會，2025 年生命表：10 歲，每 100,000 個男仔約 9 個，女仔約 5 個。40 歲（好多父母嘅年紀），每 100,000 個男人約 94 個，女人約 46 個（OpenInsurance 四捨五入）。' },
        { label: 'official', src: 'fhsFee',
          en: 'Hong Kong, Maternal and Child Health Centres: development checks and childhood vaccines from birth to 5 years are “free of charge to Eligible Persons”; for others a visit costs HK$365. Who counts as eligible is in “Moving with a policy”.',
          zh: '香港，母嬰健康院：初生至 5 歲嘅成長檢查同兒童疫苗，合資格人士免費（“free of charge to Eligible Persons”），其他人每次 HK$365。邊個算合資格，見「帶住保單搬屋」。' },
        { label: 'official', src: 'dhStudent',
          en: 'Hong Kong, the Student Health Service for primary and secondary pupils, fees dated 1 September 2026: “Annual fee for each student enrolled for student health service No charge” for an eligible pupil; HK$680 a year for others.',
          zh: '香港，中小學生嘅學生健康服務，2026 年 9 月 1 日收費表：合資格學生年費全免（“Annual fee for each student enrolled for student health service No charge”），其他人每年 HK$680。' },
        { label: 'official', src: 'dhDental',
          en: 'Hong Kong, school dental care for primary pupils, fees dated 1 September 2026: HK$45 a year for an eligible pupil, HK$970 for others (“Annual fee for each student enrolled for school dental care service”).',
          zh: '香港，小學生牙科保健服務，2026 年 9 月 1 日收費表：合資格學生每年 HK$45，其他人 HK$970（“Annual fee for each student enrolled for school dental care service”）。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, what a standard medical plan leaves out for a child: conditions a child is born with that have “manifested or been diagnosed before the Insured Person attained the Age of eight (8) years”. Those that first show from the age of 8 are not shut out by this rule.',
          zh: '香港，標準醫保計劃唔保細路啲乜：8 歲之前已經出現或者確診嘅先天性疾病（“manifested or been diagnosed before the Insured Person attained the Age of eight (8) years”）。8 歲或之後先出現嘅，唔會因為呢條而唔保。' },
        { label: 'market', src: 'btVhisStd',
          en: 'Hong Kong, one insurer’s price for that standard plan, Bowtie, per month, non-smoker, effective 29 December 2025: boys HK$146 at 0, HK$121 at 5, HK$96 at 10; girls HK$155, HK$110 and HK$95. The levy and any loading for health are extra. An example, never a recommendation.',
          zh: '香港，其中一間保險公司 Bowtie 嘅標準計劃月費，非吸煙，2025 年 12 月 29 日生效：男仔 0 歲 HK$146、5 歲 HK$121、10 歲 HK$96；女仔分別係 HK$155、HK$110 同 HK$95。徵費同因健康而加嘅保費另計。只作例子，唔係推介。' },
        { label: 'market', src: 'btKidCi',
          en: 'Hong Kong, one children’s critical illness policy, Bowtie: a lump sum of up to HK$500,000 for the most severe listed illnesses and HK$150,000 for others, HK$500,000 in all, then the policy ends. If bought after birth, most benefits start only after 90 days. If the child dies, it pays HK$20,000. It renews to 18; after that, “we may offer an option to convert” to adult cover, which is not a guarantee. An example, never a recommendation.',
          zh: '香港，其中一份兒童危疾保單，Bowtie：名單上最嚴重嘅病一筆過最多賠 HK$500,000，其他有啲賠 HK$150,000，合共最多 HK$500,000，賠滿就完約。出世之後先買，大部分保障要等 90 日。小朋友過身賠 HK$20,000。可以續保到 18 歲；之後公司「可能」提供轉做成人保障嘅選擇（“we may offer an option to convert”），唔係保證。只作例子，唔係推介。' },
        { label: 'market', src: 'hsbcKidEdu',
          en: 'Hong Kong, one insurer’s education savings plan, HSBC Life, July 2018 brochure still linked from its page: 6% is taken from every premium before it is invested. Leaving early costs 55% of the account in year 1 and 22% in year 2 when paying over 5 years, falling to nothing from year 9. The guaranteed interest rate is 2% a year for the first 8 years and 0% after that; anything above is not guaranteed. It runs to age 22. If the paying parent dies before 65, the insurer pays the remaining premiums. “The Plan is not equivalent or similar to any kind of deposit”. An example, never a recommendation.',
          zh: '香港，其中一間保險公司嘅教育儲蓄計劃，滙豐人壽，2018 年 7 月嘅小冊子，計劃網頁而家仍然連住：每期保費投資之前先扣 6%。分 5 年供款，第 1 年退出要扣戶口 55%，第 2 年 22%，逐年減少，第 9 年起唔使扣。保證利率頭 8 年係每年 2%，之後 0%；高過呢個數嘅都唔保證。計劃去到 22 歲。供款嘅父母 65 歲前過身，由保險公司供埋餘下保費。計劃唔等於亦唔類似任何存款（“The Plan is not equivalent or similar to any kind of deposit”）。只作例子，唔係推介。' },
        { label: 'official', src: 'hkUgcFee',
          en: 'Hong Kong, what the plan would be paying for: a publicly funded degree place for a local student costs HK$47,000 in 2026/27 and HK$49,500 in 2027/28. Four years at the 2027/28 fee is HK$198,000 (computed by OpenInsurance; later fees are not set, and living costs are extra). The government’s policy is that qualified students “will not be denied access to higher education because of financial difficulties”, through grants and loans.',
          zh: '香港，計劃想儲嘅係啲乜：本地學生嘅公帑資助學士學位，2026/27 學年學費 HK$47,000，2027/28 學年 HK$49,500。以 2027/28 學費計，4 年係 HK$198,000（OpenInsurance 計算；之後嘅學費未定，生活費另計）。政府政策係合資格學生唔會因為經濟困難而讀唔到大學（“will not be denied access to higher education because of financial difficulties”），靠助學金同貸款。' },
        { label: 'official', src: 'scLife',
          en: 'Alberta, the chance of dying within a year, life table for 2022 to 2024: at age 10, about 10 in 100,000 boys and 10 in 100,000 girls. At 40, about 239 in 100,000 men and 118 in 100,000 women.',
          zh: 'Alberta，一年內過身嘅機會，2022 至 2024 年生命表：10 歲，每 100,000 個男仔約 10 個，女仔約 10 個。40 歲，每 100,000 個男人約 239 個，女人約 118 個。' },
        { label: 'official', src: 'ahcipCovered',
          en: 'Alberta, eyes: the health plan pays for “one oculo-visual assessment (complete routine eye exam)” each benefit year for children aged 18 and younger, in Alberta only. An optometrist may charge more than the plan pays, so ask first.',
          zh: 'Alberta，眼睛：醫療計劃每個福利年度為 18 歲或以下嘅細路支付一次完整驗眼（“one oculo-visual assessment (complete routine eye exam)”），只限喺 Alberta 做。驗光師收費可以高過計劃支付嘅金額，所以要先問。' },
        { label: 'official', src: 'abChildHealth',
          en: 'Alberta Child Health Benefit, “health benefits for children in low-income households”: dental care, prescription drugs, glasses, emergency ambulance and diabetes supplies, up to the age of 18, or to 19 while at home and in high school. The family’s net income must be below C$26,023 for one adult with one child, or C$36,634 for a couple with two children. It needs an application.',
          zh: 'Alberta 兒童健康福利，為低收入家庭嘅細路而設（“health benefits for children in low-income households”）：牙科、處方藥、眼鏡、緊急救護車同糖尿用品，去到 18 歲；住屋企又讀緊高中就去到 19 歲。家庭淨收入要低過 C$26,023（一個大人一個細路）或者 C$36,634（夫婦兩個細路）。要自己申請。' },
        { label: 'official', src: 'caDental',
          en: 'Canada, the federal dental plan: family net income must be under C$90,000, and “you cannot have access to private dental insurance or coverage”. Having a policy through work, or buying one yourself, shuts the person out even if it is never used.',
          zh: '加拿大，聯邦牙科計劃：家庭淨收入要低過 C$90,000，而且唔可以有私人牙科保險可用（“you cannot have access to private dental insurance or coverage”）。公司提供嘅，或者自己買嘅，就算從來冇用過，都會令嗰個人冇資格。' },
        { label: 'official', src: 'craCcb',
          en: 'Canada child benefit, July 2026 to June 2027: up to C$8,157 a year for each child under 6 and C$6,883 for each child aged 6 to 17. Families with net income under C$38,237 get the most; above that it shrinks. It is “not taxable”, and it is worked out from the tax returns the family files each year, so file even with no income.',
          zh: '加拿大兒童福利金，2026 年 7 月至 2027 年 6 月：6 歲以下每個細路每年最多 C$8,157，6 至 17 歲最多 C$6,883。家庭淨收入低過 C$38,237 攞到最多，之後逐步減少。唔使交稅（“not taxable”）。金額按屋企每年嘅報稅表計，所以就算冇收入都要報稅。' },
        { label: 'official', src: 'abChildBenefit',
          en: 'Alberta Child and Family Benefit, July 2026 to June 2027, one child: up to C$1,529 a year, plus up to C$782 for families earning more than C$2,760 from work. No form: you are “automatically considered for the ACFB when you file your annual tax return” and qualify for the federal benefit.',
          zh: 'Alberta 兒童及家庭福利，2026 年 7 月至 2027 年 6 月，一個細路：每年最多 C$1,529，工作收入超過 C$2,760 嘅家庭再加最多 C$782。唔使填表：每年報稅而又合資格攞聯邦福利金，就會自動審核（“automatically considered for the ACFB when you file your annual tax return”）。' },
        { label: 'official', src: 'caRespAdd',
          en: 'Canada, what the government adds to a Registered Education Savings Plan. The grant: 20% of the first C$2,500 you put in each year, so C$500, up to C$7,200 for each child, until the end of the year they turn 17. Reaching that at the basic rate takes C$36,000 of your own money (computed by OpenInsurance). The Learning Bond, for families with income up to C$58,523 and one to three children: C$500 at first and C$100 a year after, up to C$2,000. “No contributions to the RESP are needed to get the CLB”.',
          zh: '加拿大，政府加幾多錢入註冊教育儲蓄計劃（RESP）。津貼：每年你供嘅頭 C$2,500 加 20%，即係 C$500，每個細路一世最多 C$7,200，去到滿 17 歲嗰年年底。以基本比率計，要自己供 C$36,000 先攞得盡（OpenInsurance 計算）。學習債券（CLB），俾收入唔超過 C$58,523、有一至三個細路嘅家庭：第一次 C$500，之後每年 C$100，最多 C$2,000，自己唔使供款（“No contributions to the RESP are needed to get the CLB”）。' },
        { label: 'official', src: 'caRespManage',
          en: 'Canada, the limits of that account: at most C$50,000 of contributions for each child over its life, and up to 35 years to use the money. Taking your own money out before the child is studying has a cost: “a withdrawal of contributions will require a repayment of the CESG”, with few exceptions.',
          zh: '加拿大，呢個戶口嘅限制：每個細路一世最多供 C$50,000，有最多 35 年去用啲錢。細路未開始讀書就攞返自己供嘅錢，要付代價：除咗少數例外，要退返津貼（“a withdrawal of contributions will require a repayment of the CESG”）。' },
        { label: 'official', src: 'caRespPay',
          en: 'Canada, if the child does not study after high school: your own contributions come back tax-free, but the growth paid out to you is taxed at your usual rate “plus an additional 20%”. If the child does study, the grants and growth are taxed as the student’s income, which is often low.',
          zh: '加拿大，如果細路中學之後冇再讀書：自己供嘅錢免稅攞返，但派返俾你嘅增值，要按你平時嘅稅率交稅，再加 20%（“plus an additional 20%”）。如果有讀，津貼同增值就當係學生嘅收入計稅，而學生收入通常好低。' },
        { label: 'market', src: 'pmKid',
          en: 'Canada, one insurer that says most children do not need it, PolicyMe: “Life insurance for kids typically isn\'t necessary for most Canadian families” and “Most parents should prioritize their own life insurance”. Its parents’ policies include C$10,000 of life cover for each child at no extra charge. It sells cover to parents, so it has its own interest too. An example, never a recommendation.',
          zh: '加拿大，有保險公司自己都話大部分細路唔需要，PolicyMe：“Life insurance for kids typically isn\'t necessary for most Canadian families”，又話大部分父母應該先買自己嗰份（“Most parents should prioritize their own life insurance”）。佢賣俾父母嘅保單，每個細路附送 C$10,000 人壽保障。佢係賣保險俾父母嘅，所以都有自己嘅利益。只作例子，唔係推介。' },
        { label: 'market', src: 'clKid',
          en: 'Canada, the case for it, from an insurer that sells it, Canada Life: money for a funeral (it says up to C$10,000) and time off work, and cover locked in early because “potential future health issues may make it harder for them to get life insurance later on”. A seller’s reasons, not a count of how often they come true.',
          zh: '加拿大，贊成買嘅理由，出自賣呢種保險嘅公司 Canada Life：有錢辦殯葬（佢話最多 C$10,000）同停工，亦可以趁早鎖定保障，因為將來健康出問題可能更難買（“potential future health issues may make it harder for them to get life insurance later on”）。係賣家講嘅理由，唔係有幾常發生嘅統計。' },
        { label: 'unverified',
          en: 'Hong Kong: how many children have a life, critical illness or education policy, how often a child’s policy pays a claim, and how many families keep an education plan to the end. Searched 2026-12-25: the pages cited here and a web search. We found no official count that separates children’s policies.',
          zh: '香港：有幾多細路有人壽、危疾或者教育保單，仔女嘅保單有幾常賠到，同埋有幾多家庭供得完份教育計劃。2026-12-25 查過：本篇引用嘅網頁，加網上搜尋。搵唔到有官方統計將兒童保單分開計。' },
        { label: 'unverified',
          en: 'Alberta: how many children have their own life policy, how often one pays a claim, and how often the right to change to adult cover is used. Searched 2026-12-25: the pages cited here and a web search, which showed only surveys of parents across Canada quoted by sellers.',
          zh: 'Alberta：有幾多細路有自己嘅人壽保單、有幾常賠到，同埋有幾多人真係用到轉做成人保障嘅權利。2026-12-25 查過：本篇引用嘅網頁，加網上搜尋；只見到賣家引用嘅全加拿大父母問卷。' }
      ]
    },

    {
      id: 'when-a-marriage-ends', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('csdDiv'), src('hkCap182'), src('hkCap30'), src('hkCap192'), src('hkLcqSplit'), src('hkCap485'), src('hsbcSplit'), src('btBenef'), src('scDiv'), src('abActBenef'), src('abWsa'), src('abFpa'), src('abGovPlan'), src('ahcipSplit'), src('cppSplit'), src('cppSurv'), src('caDivAct'), src('caCsg'), src('craMarital'), src('pmEx')],
      en: {
        title: 'When a marriage ends',
        q: 'A couple separates or divorces. Who owns the policies, who is still named to be paid, and what cover do the children and the lower earner lose?',
        gist: 'Divorce does not tidy up your insurance. A former partner can stay named on a policy for years, and cover that came through their job can stop. Check every named beneficiary in writing. Do not cancel cover before the replacement has started. Court orders come first, so ask a lawyer before you change anything. Education, never advice.',
        body: [
          'Divorce does not tidy up your insurance. In both places, divorce cancels gifts to a former spouse in a will, unless the will shows another wish. The insurance laws we read have no such rule for the name on a policy. If nobody changes it, the insurer may pay the person named years ago.',
          'Changing the name is easy for some policies and locked for others. A name you are free to change needs only your own request to the insurer. An irrevocable name needs that person’s consent. Hong Kong adds a twist: a policy expressed to benefit a husband, wife or child creates a trust for them (see “Finding and claiming a policy after a death”). Ask a lawyer before touching one of those.',
          'The owner and the person insured can be different people. The owner can cash in the policy, borrow on it or stop paying. If your former partner owns the policy on your life, or pays for yours, find out now. List each policy with its owner, the life insured, who pays and who is named.',
          'A policy with a cash value is part of the money picture. In Hong Kong the court looks at all the property and financial resources of both sides. In Alberta, property built up during the marriage is normally shared equally. Ask each insurer for a written cash value on a stated date. Do not cash in a policy to keep it out of the sharing: courts can act against that.',
          'The lower earner often loses the most. Cover through a partner’s job usually ends for the former spouse, while the children can often stay on. Pension rights may be split, and a survivor’s pension may be lost. A parent who receives support also depends on the payer staying alive and able to work, so ask your lawyer whether life cover should back the support.',
          'What this means for you: check every named beneficiary in writing, on work plans and pensions too. Do not cancel cover before the replacement has started, because new cover may ask about health. Court orders come first: a court order or signed agreement may say who must keep a policy, so ask a lawyer (OpenLaw has the wills side). Education, never advice.'
        ],
        deeper: [
          'Why does this catch people out? In 1977 Gary Becker, Elisabeth Landes and Robert Michael modelled divorce as the result of uncertainty: people marry on what they expect, and life turns out differently. A policy is signed in the expected world. The names on it stay there until somebody changes them.',
          'Whose name is on it matters even in a marriage that lasts. Shelly Lundberg and Robert Pollak described in 1993 how husband and wife bargain, and why it can matter which of them controls the money. Read that way, a policy owned by one partner is not simply “the family’s”. Both should know what it says while things are good.',
          'How much cover does a single parent need? The sum changes on the day the home splits in two: two rents, one income in each, and support that ends if the payer dies. Work it out again for each home (see “How much cover does a family need?”).',
          'If support rests on one person’s life, three questions help: who owns the policy, who is named, and who hears about it if a premium is missed. An owner can let a policy lapse without the other side knowing. Ask your lawyer whether the order or agreement should cover all three, with proof every year.',
          'Replace before you leave. A former spouse coming off a work plan may have only a short window to buy cover without health questions (see “Cover through work”). For what children already have from the public side, see “Cover for a child” and “What public cover already gives”. For the cost of stopping an old policy, see “What does a lapse cost?”.'
        ]
      },
      zh: {
        title: '婚姻完結嗰陣',
        q: '兩公婆分居或者離婚。啲保單係邊個嘅、仲寫住賠俾邊個，仔女同收入較低嗰個又會失去啲乜保障？',
        gist: '離婚唔會自動幫你執好啲保單。前度嘅名可以喺保單上面留好多年，而靠佢份工得嚟嘅保障就可能會停。逐份保單書面核對受益人。新保障未開始之前，唔好取消舊保障。法庭命令行先，改任何嘢之前先問律師。教育，唔係建議。',
        body: [
          '離婚唔會自動幫你執好啲保單。兩個地方嘅法例，離婚都會令遺囑入面留俾前配偶嘅嘢失效，除非遺囑顯示另有意思。但我哋睇過嘅保險法例，對保單上面個名冇同樣規定。冇人去改，保險公司就可能賠俾好多年前寫低嗰個人。',
          '改名有啲保單好易，有啲就鎖死咗。可以隨時改嘅受益人，自己向保險公司申請就得。不可撤銷嘅受益人，要嗰個人同意先改得。香港仲有一樣特別：寫明為丈夫、妻子或者仔女利益而設嘅保單，會為佢哋成立信託（見「有人過身之後：點樣搵保單同索償」）。掂呢類保單之前，先問律師。',
          '保單持有人同受保人可以係兩個人。持有人可以退保、用保單借錢，或者停止供款。如果保你條命嗰份保單係前度持有，或者你份保單係前度供緊，而家就要查清楚。逐份寫低：持有人、受保人、邊個供款、受益人係邊個。',
          '有現金價值嘅保單，都係財產嘅一部分。香港法庭會睇雙方所有財產同經濟來源。喺 Alberta，婚姻期間累積嘅財產通常平分。問每間保險公司攞書面現金價值，寫明係邊一日計。唔好為咗唔使分而退保：法庭可以對付呢種做法。',
          '收入較低嗰個往往失去最多。靠對方份工得嚟嘅保障，前配偶通常會冇咗，仔女就好多時可以留低。退休金權益可能要分，遺屬撫恤金亦可能會冇咗。收贍養費嗰個，仲要靠俾錢嗰個在生同做到嘢，所以要問律師：使唔使用人壽保障去托住筆贍養費。',
          '對你嘅意思：逐份保單書面核對受益人，公司計劃同退休金都要。新保障未開始之前，唔好取消舊保障，因為買新保障可能要答健康問題。法庭命令行先：法庭命令或者簽咗嘅協議，可能寫明邊個要保住邊份保單，所以要問律師（遺囑嗰邊見 OpenLaw）。教育，唔係建議。'
        ],
        deeper: [
          '點解咁多人中招？Gary Becker、Elisabeth Landes 同 Robert Michael 喺 1977 年將離婚理解為不確定嘅結果：結婚嗰陣靠嘅係預期，之後嘅人生可以好唔同。保單係喺預期嘅世界入面簽嘅，上面嘅名，冇人改就一直喺度。',
          '就算婚姻長久，寫邊個名都有分別。Shelly Lundberg 同 Robert Pollak 喺 1993 年描述過夫妻之間點樣議價，同埋點解由邊個掌握啲錢可以有分別。咁樣睇，一個人持有嘅保單，唔可以簡單當係「屋企嘅」。趁大家關係好，兩個人都應該知道份保單寫咩。',
          '單親要幾多保額？一頭家變兩頭家嗰日，條數就唔同咗：兩份租，每邊得一份收入，而俾贍養費嗰個過身，筆錢可能就停。兩頭家要分開重新計（見「一個家庭需要幾多保額？」）。',
          '如果贍養費全靠一個人條命，有三條問題好有用：保單係邊個持有、受益人係邊個、漏供嗰陣邊個會收到通知。持有人可以任由保單斷供，而另一邊完全唔知。問律師，命令或者協議應唔應該寫晒呢三樣，同埋每年要有證明。',
          '未走之前先搵好新保障。前配偶離開公司計劃之後，可能只有好短時間可以免答健康問題買保障（見「公司提供嘅保障」）。仔女本身有啲乜公共保障，見「仔女嘅保障」同「公共保障本身已經俾到啲乜」。停一份舊保單嘅代價，見「斷供要蝕幾多？」。'
        ]
      },
      figures: [
        { label: 'official', src: 'csdDiv',
          en: 'Hong Kong, how common it is: 19,399 divorce decrees in 2025, against 20,075 in 2015.',
          zh: '香港，有幾常見：2025 年有 19,399 宗離婚判令，2015 年係 20,075 宗。' },
        { label: 'official', src: 'hkCap182',
          en: 'Hong Kong, the policies that are not simply yours to change: the law on married persons sets up a trust when a policy is expressed to benefit “the wife, husband or child of the insured”. The section does not say what a later divorce does to that trust. Ask a lawyer.',
          zh: '香港，唔係你一個人話改就改嘅保單：已婚者地位嘅法例規定，寫明為受保人嘅妻子、丈夫或者仔女利益而設嘅保單（“the wife, husband or child of the insured”）會成立信託。嗰條冇講之後離婚對信託有咩影響。要問律師。' },
        { label: 'official', src: 'hkCap30',
          en: 'Hong Kong, a will: after a divorce “any devise or bequest to the former spouse shall lapse, except in so far as a contrary intention appears from the will”. This is a rule about wills. It does not mention insurance policies.',
          zh: '香港，遺囑：離婚之後，留俾前配偶嘅遺贈會失效，除非遺囑顯示有相反意思（“any devise or bequest to the former spouse shall lapse, except in so far as a contrary intention appears from the will”）。呢條係講遺囑，冇提保單。' },
        { label: 'official', src: 'hkCap192',
          en: 'Hong Kong, money in a divorce: the court looks at the “property and other financial resources which each of the parties to the marriage has or is likely to have in the foreseeable future”, and at any benefit, such as a pension, that “that party will lose the chance of acquiring”. It can order property to be transferred, and can stop or undo a dealing made “with the intention of defeating the claim for financial provision”. The Ordinance does not name insurance. That a policy’s cash value counts as property or a financial resource is OpenInsurance’s reading, so ask a lawyer.',
          zh: '香港，離婚點樣計錢：法庭會睇雙方而家同可見將來嘅財產同經濟來源（“property and other financial resources which each of the parties to the marriage has or is likely to have in the foreseeable future”），亦會睇因為離婚而失去機會得到嘅利益，例如退休金（“that party will lose the chance of acquiring”）。法庭可以命令轉讓財產；有人為咗令對方攞唔到錢而處置財產（“with the intention of defeating the claim for financial provision”），法庭可以制止或者撤銷。條例冇提保險。保單現金價值當係財產或者經濟來源，係 OpenInsurance 嘅理解，要問律師。' },
        { label: 'official', src: 'hkLcqSplit',
          en: 'Hong Kong, no fixed formula: the government told the Legislative Council on 19 February 2025 that “the court has broad discretionary powers” to divide property according to each case.',
          zh: '香港，冇固定公式：政府 2025 年 2 月 19 日答覆立法會，話法庭有廣泛酌情權（“the court has broad discretionary powers”），按每宗個案處理財產分配。' },
        { label: 'official', src: 'hkCap485',
          en: 'Hong Kong, MPF: benefits inside a scheme cannot “be the subject of any charge, pledge, lien, mortgage, transfer, assignment or alienation by or on behalf of the scheme member”. So a member cannot simply sign part of the account over to a former spouse. The court can still take its value into account as a financial resource (OpenInsurance’s reading of this rule beside Cap. 192).',
          zh: '香港，強積金：計劃入面嘅權益，成員唔可以抵押、轉讓或者讓與（“be the subject of any charge, pledge, lien, mortgage, transfer, assignment or alienation by or on behalf of the scheme member”）。即係話，唔可以簡單簽一部分戶口俾前配偶。法庭仍然可以將佢嘅價值當係經濟來源去考慮（OpenInsurance 將呢條同第 192 章一齊睇嘅理解）。' },
        { label: 'market', src: 'hsbcSplit',
          en: 'Hong Kong, one insurer’s rules in its bank’s separation guide, HSBC Life. A revocable beneficiary, if the policy allows changes: “You do not need consent from the revocable beneficiary to request this change”. An irrevocable one: you must “obtain written consent from them” before changing the owner or assigning the policy. If you pay for your former partner’s policy and ask to stop, “we will inform your former partner”. An example, never a recommendation.',
          zh: '香港，其中一間保險公司嘅做法，出自滙豐嘅分居指南，滙豐人壽。可撤銷受益人，如果保單容許更改：唔使對方同意（“You do not need consent from the revocable beneficiary to request this change”）。不可撤銷受益人：轉持有人或者轉讓保單之前，要攞到對方書面同意（“obtain written consent from them”）。如果你幫前度供緊保單而要求停供，公司會通知對方（“we will inform your former partner”）。只作例子，唔係推介。' },
        { label: 'market', src: 'btBenef',
          en: 'Hong Kong, a mistake one insurer warns about, Bowtie: if nobody reviews the policy after a divorce, “a former spouse may remain named”. An example, never a recommendation.',
          zh: '香港，有保險公司提醒嘅常見錯誤，Bowtie：離婚之後冇人覆核保單，前配偶可能仍然係受益人（“a former spouse may remain named”）。只作例子，唔係推介。' },
        { label: 'official', src: 'scDiv',
          en: 'Alberta, how common it is: 6,801 divorces in 2020, down from 8,673 in 2019. 2020 is the latest year Statistics Canada has published, and it was a pandemic year.',
          zh: 'Alberta，有幾常見：2020 年有 6,801 宗離婚，2019 年係 8,673 宗。2020 年係加拿大統計局已公布嘅最新一年，亦係疫情嗰年。' },
        { label: 'official', src: 'abActBenef',
          en: 'Alberta, the name on a life policy: the insured “may by declaration alter or revoke a designation”. If the name was made irrevocable and filed with the insurer, the insured “may not alter or revoke the designation without the consent of the beneficiary” while that person is alive. The Act never uses the word divorce.',
          zh: 'Alberta，人壽保單上面個名：受保人可以用聲明更改或者撤銷受益人（“may by declaration alter or revoke a designation”）。如果指定咗係不可撤銷，並且已經交咗俾保險公司，嗰個人在生期間，冇佢同意就改唔到（“may not alter or revoke the designation without the consent of the beneficiary”）。成條法例冇出現過「離婚」呢個字。' },
        { label: 'official', src: 'abWsa',
          en: 'Alberta, a will: a divorce cancels gifts to a former spouse in a will, unless the court finds another intention. The Act’s part on naming people for pensions and savings plans leaves insurance out: “This section does not apply to a contract or to a designation of a beneficiary to which the Insurance Act applies”. Read in an archived copy, current to 15 December 2022, because the official site was not answering.',
          zh: 'Alberta，遺囑：離婚會令遺囑入面留俾前配偶嘅嘢失效，除非法庭認為另有意思。同一條法例講退休金同儲蓄計劃受益人嗰部分，亦唔包保險（“This section does not apply to a contract or to a designation of a beneficiary to which the Insurance Act applies”）。官方網站當時開唔到，所以係睇截至 2022 年 12 月 15 日嘅存檔版本。' },
        { label: 'official', src: 'abFpa',
          en: 'Alberta, sharing property: for property a spouse acquired during the marriage, the court shall “distribute that property equally between the spouses unless it appears to the Court that it would not be just and equitable to do so”. Exempt from sharing: “the proceeds of an insurance policy that is not insurance in respect of property”, unless paid for a loss to both. The Act does not mention cash value, so ask a lawyer how yours counts. A claim must generally start within 2 years of the divorce judgment, and some claims run from the separation. Read in an archived copy, current to 16 November 2022.',
          zh: 'Alberta，分財產：婚姻期間得到嘅財產，法庭要平分，除非咁做唔公道（“distribute that property equally between the spouses unless it appears to the Court that it would not be just and equitable to do so”）。唔使分嘅有：非財物保險嘅賠償（“the proceeds of an insurance policy that is not insurance in respect of property”），除非係賠償雙方共同嘅損失。法例冇提現金價值，所以要問律師你嗰份點計。一般要喺離婚判決之後 2 年內提出，有啲申請就由分居嗰日起計。睇嘅係截至 2022 年 11 月 16 日嘅存檔版本。' },
        { label: 'official', src: 'abGovPlan',
          en: 'Alberta, one employer’s plan, the provincial government’s for managers and non-union staff: “Once divorced an employee cannot provide coverage for an ex-spouse under the GoA benefit plans”. If a court orders cover to continue, “the employee will need to purchase a private plan”. Changes must be made within 31 days. Other employers’ plans differ, so read yours.',
          zh: 'Alberta，其中一個僱主嘅計劃，省政府俾管理層同非工會員工嘅：離婚之後，員工唔可以再幫前配偶保（“Once divorced an employee cannot provide coverage for an ex-spouse under the GoA benefit plans”）。如果法庭命令要繼續保，員工要自己買私人計劃（“the employee will need to purchase a private plan”）。更改要喺 31 日內做。其他僱主嘅計劃可以唔同，要睇返自己嗰份。' },
        { label: 'official', src: 'ahcipSplit',
          en: 'Alberta, public health cover goes on, but the account changes: “Divorced spouses must register separately”. For the children, “the custodial parent registers the children”; with joint custody, they go on one parent’s account, not both.',
          zh: 'Alberta，公共醫療保障會繼續，但戶口要改：離婚嘅配偶要分開登記（“Divorced spouses must register separately”）。仔女由有監護權嘅一方登記（“the custodial parent registers the children”）；共同監護就放喺其中一方嘅戶口，唔可以兩邊都有。' },
        { label: 'official', src: 'cppSplit',
          en: 'Canada Pension Plan credits earned while living together can be divided equally: “Credits can be divided even if 1 spouse or common-law partner did not make contributions to the CPP”. It needs at least 12 months lived together and, for a couple who are separated and not divorced, 12 months apart. If a separated spouse dies, apply within 36 months. “The division of these credits is permanent”. Alberta lets couples agree in writing not to split, so read what you sign.',
          zh: '加拿大退休金計劃（CPP），一齊住嗰段時間嘅供款紀錄可以平分，就算其中一方冇供過都得（“Credits can be divided even if 1 spouse or common-law partner did not make contributions to the CPP”）。要一齊住滿 12 個月；分居而未離婚嘅，仲要分開住滿 12 個月。分居嘅配偶過身，要喺 36 個月內申請。分咗就係永久（“The division of these credits is permanent”）。Alberta 容許雙方書面協議唔分，所以簽名之前要睇清楚。' },
        { label: 'official', src: 'cppSurv',
          en: 'Canada, the survivor’s pension: to get it as a spouse you must have “been legally married to the deceased CPP contributor at the time of their death”, so a divorce ends that claim. A trap for couples who only separate: if a credit split was approved in January 2025 or later, the separated spouse does not qualify either, unless the two later lived together again. Amounts are in “What public cover already gives”.',
          zh: '加拿大，遺屬撫恤金：以配偶身分申請，對方過身嗰陣要仲係合法夫妻（“been legally married to the deceased CPP contributor at the time of their death”），所以離婚就冇咗。只係分居都有陷阱：如果 2025 年 1 月或之後批咗分供款紀錄，分居嘅配偶一樣冇資格，除非之後再一齊住。金額見「公共保障本身已經俾到啲乜」。' },
        { label: 'official', src: 'caDivAct',
          en: 'Canada, support for a former spouse: the court may order a spouse “to secure or pay, or to secure and pay, such lump sum or periodic sums”, and may add “terms, conditions or restrictions”. The Act does not mention life insurance. Whether a policy should back the support is a question for your lawyer.',
          zh: '加拿大，前配偶嘅贍養費：法庭可以命令一方提供擔保或者付款（“to secure or pay, or to secure and pay, such lump sum or periodic sums”），亦可以加條件（“terms, conditions or restrictions”）。法例冇提人壽保險。應唔應該用保單去托住贍養費，要問律師。' },
        { label: 'official', src: 'caCsg',
          en: 'Canada, the children’s medical and dental cover: when it is available through a parent’s job or at a reasonable rate, “the court may order that coverage be acquired or continued”.',
          zh: '加拿大，仔女嘅醫療同牙科保障：如果父母其中一方份工有得保，或者價錢合理，法庭可以命令去買或者繼續保（“the court may order that coverage be acquired or continued”）。' },
        { label: 'official', src: 'craMarital',
          en: 'Canada, benefits follow the new household: “You must tell the CRA that your marital status has changed” once you are divorced, or separated for more than 90 days. Child benefits are then worked out again on the new family income.',
          zh: '加拿大，福利跟新家庭計：離婚，或者分居超過 90 日，就要通知稅局婚姻狀況有變（“You must tell the CRA that your marital status has changed”）。之後兒童福利金會按新嘅家庭收入重新計。' },
        { label: 'market', src: 'pmEx',
          en: 'Canada, buying your own cover after leaving a partner’s health plan, PolicyMe: “Most insurers offer a 60-day window to apply for a new policy after being removed”. A seller’s summary, not a rule: ask the old insurer for its own deadline in writing. An example, never a recommendation.',
          zh: '加拿大，離開對方嘅醫療計劃之後自己買，PolicyMe：大部分保險公司俾 60 日時間申請新保單（“Most insurers offer a 60-day window to apply for a new policy after being removed”）。係賣家嘅概括講法，唔係規定：要問舊保險公司攞書面限期。只作例子，唔係推介。' },
        { label: 'unverified',
          en: 'Hong Kong: how many policies still name a former spouse, how the courts have treated a policy’s cash value, and official guidance on MPF in a divorce. Searched 2026-12-25: the pages cited here, a search of government and MPFA sites, and a web search. We found law firms’ articles, but no official count or guide.',
          zh: '香港：有幾多保單仲寫住前配偶做受益人、法庭以往點樣處理保單現金價值，同埋強積金喺離婚時點處理嘅官方指引。2026-12-25 查過：本篇引用嘅網頁、政府同積金局網站，加網上搜尋。搵到律師行文章，但搵唔到官方統計或者指引。' },
        { label: 'unverified',
          en: 'Alberta: how many life policies pay a former spouse, and how often support orders or agreements require a life policy. Searched 2026-12-25: the pages cited here and a web search. We found no official count.',
          zh: 'Alberta：有幾多人壽保單賠咗俾前配偶，同埋有幾多贍養令或者協議要求有人壽保單。2026-12-25 查過：本篇引用嘅網頁，加網上搜尋。搵唔到官方統計。' }
      ]
    },

    {
      id: 'when-you-work-for-yourself', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('csdOwn'), src('ldFse'), src('ldSep'), src('platBill'), src('mpfaOwnIn'), src('mpfaOwnPay'), src('msigCash'), src('scClass'), src('scWork'), src('wcbOwn'), src('wcbFact'), src('eiOwn'), src('eiOwnOut'), src('eiRates'), src('eiMar'), src('cppRates'), src('fcacDis'), src('paOwn'), src('clOwn')],
      en: {
        title: 'When you work for yourself',
        q: 'You leave a job to work for yourself, or you never had a boss. What cover is missing, and what does it take to fill each gap?',
        gist: 'Nobody arranges cover for you when you work for yourself: not for injury at work, not for sick pay, not for the family. Check whether the law sees you as an employee, whatever your contract says. Do not leave a job’s cover before the replacement has started. Amounts change, so check the official page. Education, never advice.',
        body: [
          'Nobody arranges cover for you when you work for yourself. An employee may get insurance for injury at work, sick pay, a health plan, some life cover and a pension share from the boss. On your own, each of those is yours to find, pay for and keep going, or to go without knowingly.',
          'First, check whether the law sees you as an employee. A contract that says “self-employed” does not settle it. In Hong Kong the courts look at who controls the work, who owns the tools and who carries the risk of loss. If you are really an employee, the boss still owes you an employee’s protection.',
          'Injury at work. In Hong Kong the insurance employers must buy covers employees only, and the Labour Department tells self-employed people to consider their own accident policy. A bill to cover delivery platform workers has been published, but we found no sign that it is law yet. In Alberta you can buy workers’ compensation cover for yourself, but nobody signs you up. Both kinds have edges: work cover pays only for work injuries, and an accident policy does not pay for an ordinary illness.',
          'Being ill for months. This is the gap most easily missed. Medical insurance pays the hospital, not the rent. Canada lets self-employed people join the sickness, parental and caring benefits of Employment Insurance, but you must join a year before you claim, and losing your customers is not among its benefits. We found no public scheme like it in the Hong Kong pages we read. Private disability cover pays part of the income you can prove, so tax papers matter.',
          'Retirement and death. You pay your own pension contributions: in Hong Kong with no employer’s share added, in Canada both shares. No group life cover comes with the work either. Work out what your family would need, then see how much of it is missing (see “How much cover does a family need?”).',
          'What this means for you: check whether the law sees you as an employee. Do not leave a job’s cover before the replacement has started, because new cover may ask about health and may have a waiting time. Fill the gap that would sink the family first, usually the loss of income. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'Frank Knight wrote in 1921 that a risk whose odds can be measured can be insured, while true uncertainty cannot, and that profit is the reward for carrying the second. A person in business for themselves carries both. Illness, injury and death have measurable odds, so an insurer will take them. Nobody will insure you against customers changing their minds: that part needs savings.',
          'Why is voluntary cover often dear, or full of conditions? In 1976 Michael Rothschild and Joseph Stiglitz showed what happens when buyers know their own risk better than the insurer does: those who expect to claim are the keenest to buy. A year’s wait before the first claim, health questions and proof of income are all answers to that problem. They also mean the time to join is while you are well.',
          'Proof of income cuts both ways. Claiming every expense lowers your tax bill, and it also lowers the income you can prove. Cover that pays the smaller of what you bought and what you can prove will then pay less than you expected. Before you buy a large amount, ask what papers a claim would need.',
          'The first months are the weakest. A new business has no income history, the old work cover has ended and the savings are being spent. Before you hand in your notice, ask what you can keep or convert (see “Cover through work”) and by what date.',
          'Some help does not depend on having a boss. Public hospitals, disability allowances and, in Canada, pension benefits for disability and death have their own rules (see “What public cover already gives”). For what you can deduct, see “Insurance and tax”. If money gets tight, see “Keeping cover when money is tight” before you stop paying.'
        ]
      },
      zh: {
        title: '自己做老闆嗰陣',
        q: '你辭職自己做，或者一直都冇老闆。少咗啲乜保障？每個窿要點樣補？',
        gist: '自己做老闆，冇人會幫你安排保障：工傷冇、病假錢冇、屋企人嗰份都冇。唔好理份合約點寫，先查清楚法律當唔當你係僱員。新保障未開始之前，唔好離開份工嘅保障。金額會變，要睇官方網頁。教育，唔係建議。',
        body: [
          '自己做老闆，冇人會幫你安排保障。打工嘅可能有老闆買嘅工傷保險、病假錢、醫療計劃、少少人壽保障，仲有老闆供嗰份退休金。自己做，每一樣都要自己搵、自己俾錢、自己維持，或者清清楚楚知道自己冇。',
          '第一步，查清楚法律當唔當你係僱員。合約寫「自僱」唔等於就係。香港法庭會睇邊個控制啲工作、工具係邊個嘅、蝕本邊個孭。如果你其實係僱員，老闆仍然欠你僱員應有嘅保障。',
          '做嘢受傷。香港僱主一定要買嗰份保險只保僱員，勞工處叫自僱人士考慮自己買意外保險。保障外賣同送貨平台工作者嘅草案已經刊憲，但我哋未見到佢成為法律。Alberta 可以自己買工傷保障，但冇人會幫你登記。兩種都有界線：工傷保障只賠做嘢受嘅傷，意外保險就唔賠普通疾病。',
          '一病幾個月。呢個窿最易睇漏。醫療保險賠醫院，唔賠租金。加拿大容許自僱人士參加就業保險嘅疾病、育兒同照顧家人福利，但要早一年參加先可以申領，而冇晒客唔喺福利範圍之內。香港嘅網頁我哋睇過，搵唔到類似嘅公共計劃。私人傷殘入息保障只賠你證明到嘅收入嘅一部分，所以報稅文件好重要。',
          '退休同身故。退休金要自己供：香港冇僱主嗰份加落去，加拿大就要一個人供兩份。工作亦唔會附送團體人壽保障。計清楚屋企需要幾多，再睇仲爭幾多（見「一個家庭需要幾多保額？」）。',
          '對你嘅意思：查清楚法律當唔當你係僱員。新保障未開始之前，唔好離開份工嘅保障，因為新保障可能要答健康問題，亦可能有等候期。先補會拖冧頭家嗰個窿，通常就係冇咗收入。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          'Frank Knight 喺 1921 年寫過：計得到機會率嘅風險可以買保險，真正嘅不確定就買唔到，而利潤就係承擔後者嘅回報。自己做生意嘅人兩樣都孭。生病、受傷同死亡計得到機會率，所以保險公司肯接。客人會唔會變心，就冇人會保：嗰部分要靠積蓄。',
          '點解自願買嘅保障好多時咁貴，或者咁多條件？Michael Rothschild 同 Joseph Stiglitz 喺 1976 年指出，買家比保險公司更清楚自己嘅風險時，預計會索償嘅人最想買。要等一年先申領、要答健康問題、要證明收入，都係應付呢個問題嘅方法。亦即係話，要趁健康嗰陣參加。',
          '收入證明係雙面刃。報盡開支可以慳稅，但同時亦拉低你證明到嘅收入。有啲保障賠「買咗嘅」同「證明到嘅」兩者之中細嗰個，到時就會賠少過你預期。買大額之前，先問清楚索償要交咩文件。',
          '頭幾個月最弱。新生意未有收入紀錄，舊公司保障已經完咗，積蓄又用緊。遞信之前，問清楚邊啲可以留低或者轉換（見「公司提供嘅保障」），同埋限期係幾時。',
          '有啲幫助唔睇你有冇老闆。公立醫院、傷殘津貼，同埋加拿大退休金計劃嘅傷殘同身故福利，各有自己嘅規則（見「公共保障本身已經俾到啲乜」）。咩可以扣稅，見「保險同稅」。手頭緊嘅話，停供之前先睇「手頭緊」嗰篇。'
        ]
      },
      figures: [
        { label: 'official', src: 'csdOwn',
          en: 'Hong Kong, how many: 200,800 people were self-employed in 2025, about 6.0% of the 3,326,400 in work (share computed by OpenInsurance). In 2015 it was 213,400. This table counts only people who work for themselves and employ nobody, and leaves out foreign domestic helpers.',
          zh: '香港，有幾多人：2025 年有 200,800 人自僱，佔 3,326,400 名就業人士約 6.0%（比例由 OpenInsurance 計算）。2015 年係 213,400 人。呢個表只計自己做、冇請人嘅，亦唔包外籍家庭傭工。' },
        { label: 'official', src: 'ldFse',
          en: 'Hong Kong, the label does not decide: where the relationship is really employer and employee, even if the contract calls the worker self-employed, “the employer is still required to fulfil his responsibilities under the relevant labour legislation”. An employer should not change an employee to self-employed without the employee’s consent.',
          zh: '香港，個稱呼唔算數：實質上係僱傭關係嘅話，就算合約寫自僱，僱主仍然要負勞工法例嘅責任（“the employer is still required to fulfil his responsibilities under the relevant labour legislation”）。未經僱員同意，僱主唔應該單方面將佢轉做自僱。' },
        { label: 'official', src: 'ldSep',
          en: 'Hong Kong, injury at work: the insurance employers must buy, employees’ compensation “insurance is only applicable to employees”. The Labour Department says a self-employed person should consider a “personal accident insurance policy with adequate coverage”. Its leaflet also tells of an air-conditioning worker who had called himself self-employed for MPF: the Court of Final Appeal still found he was an employee, and he was paid for his injury.',
          zh: '香港，工傷：僱主一定要買嗰份僱員補償保險只適用於僱員（“insurance is only applicable to employees”）。勞工處話自僱人士應該考慮自己買保額足夠嘅個人意外保險（“personal accident insurance policy with adequate coverage”）。單張仲講到一個冷氣技工，佢喺強積金上面報自己係自僱，終審法院一樣裁定佢係僱員，工傷有得賠。' },
        { label: 'official', src: 'platBill',
          en: 'Hong Kong, delivery platform workers: a bill published on 27 November 2026 would make platforms pay for work injuries and buy insurance, for people in “food and beverage delivery service or goods delivery service”. It was due to go to the Legislative Council on 9 December 2026 and would start in phases “if it is passed by the Legislative Council”. We found no page saying it had passed by 25 December 2026, so do not count on it yet.',
          zh: '香港，外賣同送貨平台工作者：2026 年 11 月 27 日刊憲嘅草案，會要求平台賠償工傷同買保險，對象係做餐飲或者貨品運送嘅人（“food and beverage delivery service or goods delivery service”）。草案預定 2026 年 12 月 9 日提交立法會，通過咗先會分階段實施（“if it is passed by the Legislative Council”）。截至 2026 年 12 月 25 日，我哋搵唔到網頁話已經通過，所以未好當有。' },
        { label: 'official', src: 'mpfaOwnIn',
          en: 'Hong Kong, MPF: a self-employed person aged 18 to 64 must join a scheme “within the first 60 days of becoming self-employed”, unless exempt. The days are calendar days, holidays included.',
          zh: '香港，強積金：18 至 64 歲嘅自僱人士，除非獲豁免，要喺自僱開始嘅 60 日內參加計劃（“within the first 60 days of becoming self-employed”）。係計曆日，假期都計。' },
        { label: 'official', src: 'mpfaOwnPay',
          en: 'Hong Kong, what you pay into MPF: 5% of your relevant income, with no employer’s share on top. Below HK$7,100 a month you need not contribute. Income above HK$30,000 a month is not counted, so the most you must pay is HK$1,500 a month (computed by OpenInsurance). If the business has “sustained a net loss”, you can declare it and stop until income recovers.',
          zh: '香港，強積金供幾多：有關入息嘅 5%，冇僱主嗰份加落去。每月低過 HK$7,100 唔使供。每月超過 HK$30,000 嘅部分唔計，所以最多要供每月 HK$1,500（由 OpenInsurance 計算）。如果生意蝕本（“sustained a net loss”），可以申報，暫停供款直到收入回升。' },
        { label: 'market', src: 'msigCash',
          en: 'Hong Kong, bills are not income, as one insurer puts it, MSIG: medical plans generally pay back costs but “do not cover the loss of personal income”. The hospital cash plan it describes pays “cash allowances based on the number of days of hospitalisation”, so months of illness at home would not count. An example, never a recommendation.',
          zh: '香港，醫藥費唔等於收入，其中一間保險公司 MSIG 咁講：醫療計劃一般只賠開支，唔賠個人收入損失（“do not cover the loss of personal income”）。佢介紹嘅住院現金計劃按住院日數賠（“cash allowances based on the number of days of hospitalisation”），所以喺屋企病幾個月唔會計。只作例子，唔係推介。' },
        { label: 'official', src: 'scClass',
          en: 'Alberta, how many: 351,300 people were self-employed in 2025, about 13.6% of the 2,590,100 in work (share computed by OpenInsurance). This count includes business owners who employ others, so it is not the same measure as Hong Kong’s.',
          zh: 'Alberta，有幾多人：2025 年有 351,300 人自僱，佔 2,590,100 名就業人士約 13.6%（比例由 OpenInsurance 計算）。呢個數包埋有請人嘅老闆，所以同香港嗰個數唔係同一種計法。' },
        { label: 'official', src: 'scWork',
          en: 'Canada, the gap in cover, July 2026: 39.4% of self-employed people had supplementary health cover from any private plan, 33.3% had dental cover and 22.9% had disability cover. Among employees, 52.8% had access to disability benefits through the job. All provinces together: this release does not split out Alberta.',
          zh: '加拿大，保障差幾遠，2026 年 7 月：自僱人士有 39.4% 有私人補充醫療保障，33.3% 有牙科保障，22.9% 有傷殘保障。僱員就有 52.8% 可以透過份工得到傷殘福利。係全國數字，呢份公布冇分開 Alberta。' },
        { label: 'official', src: 'wcbOwn',
          en: 'Alberta, injury at work: a business owner is “not automatically covered” by workers’ compensation, but can apply for optional personal coverage. For 2027 you choose an amount from C$34,900 to C$114,500 a year. The price depends on the industry; the minimum yearly premium on an account is C$200. It pays for work injuries only.',
          zh: 'Alberta，工傷：老闆自己唔會自動受工傷賠償保障（“not automatically covered”），但可以申請自願嘅個人保障。2027 年可以揀每年 C$34,900 至 C$114,500 嘅保額。價錢睇行業，每個戶口每年最低保費係 C$200。只賠做嘢受嘅傷。' },
        { label: 'official', src: 'wcbFact',
          en: 'Alberta, what that cover pays in 2027: about C$512.60 a week at the lowest amount and C$1,459.11 at the highest. If your tax records do not match what you bought, “compensation benefits will be based on the lesser amount of” the cover you bought and the earnings you can prove, though not below the minimum. Some industries have a guaranteed amount that needs no proof.',
          zh: 'Alberta，2027 年呢份保障賠幾多：最低保額每星期大約 C$512.60，最高大約 C$1,459.11。如果報稅紀錄同買嘅保額唔夾，就賠「買咗嘅」同「證明到嘅」之中細嗰個（“compensation benefits will be based on the lesser amount of”），但唔會低過最低保額。有啲行業有保證保額，唔使證明。' },
        { label: 'official', src: 'eiOwn',
          en: 'Canada, Employment Insurance is a choice for the self-employed: “Your agreement must be active for at least 12 months before you can receive any special benefits”. You must also have cut your time on the business by more than 40% for at least one week, and have earned at least C$9,254 net in 2025 for the claims this page describes. The benefits are for sickness, birth, adoption and family care, not for losing customers.',
          zh: '加拿大，就業保險對自僱人士係自願嘅：協議要生效滿 12 個月先可以攞特別福利（“Your agreement must be active for at least 12 months before you can receive any special benefits”）。仲要做生意嘅時間減少超過 40%，最少一個星期；按呢頁講嘅申請，2025 年淨收入要有最少 C$9,254。福利係為生病、生育、領養同照顧家人而設，冇客就唔包。' },
        { label: 'official', src: 'eiRates',
          en: 'Canada, what Employment Insurance costs and pays in 2027: “They must opt-in to the EI program and pay the employee premium rate”, which is C$1.64 for every C$100 earned, up to C$1,161.12 a year. A claim in 2027 needs self-employed earnings of at least C$9,515. The most it pays is C$749 a week; sickness benefits last up to 26 weeks.',
          zh: '加拿大，2027 年就業保險嘅價錢同賠償：自僱人士要自己選擇參加，俾僱員嗰個保費率（“They must opt-in to the EI program and pay the employee premium rate”），即係每賺 C$100 俾 C$1.64，一年最多 C$1,161.12。2027 年申請，自僱收入要有最少 C$9,515。每星期最多賠 C$749；疾病福利最長 26 個星期。' },
        { label: 'official', src: 'eiOwnOut',
          en: 'Canada, leaving Employment Insurance: withdraw within 60 days of joining and you pay nothing. After that you pay until the end of the year in which you withdraw. Once you have claimed, there is no way out while you stay self-employed: “If you have already received benefits, you must continue paying premiums”.',
          zh: '加拿大，退出就業保險：參加之後 60 日內退出，一蚊都唔使俾。過咗之後，要俾到退出嗰年年尾。一旦申領過，只要仲係自僱就退唔到（“If you have already received benefits, you must continue paying premiums”）。' },
        { label: 'official', src: 'eiMar',
          en: 'Canada, how few join: 61,433 self-employed people were registered for Employment Insurance at the end of 2024-25, and 5,410 joined that year. Statistics Canada counts about 2.7 million self-employed people in 2026. The dates differ, so read it as rough scale. Alberta is not split out here.',
          zh: '加拿大，參加嘅人好少：2024-25 年度完結時，有 61,433 名自僱人士登記咗就業保險，當年新加入 5,410 人。加拿大統計局數到 2026 年大約有 270 萬人自僱。兩個數日期唔同，只可以當大概比例睇。呢度冇分開 Alberta。' },
        { label: 'official', src: 'cppRates',
          en: 'Canada Pension Plan in 2027: a self-employed person pays both shares, 5.75% twice, on earnings between C$3,500 and C$76,700, so “they need to pay both the employer and employee contribution”. The most is C$8,418 a year, against C$4,209 for an employee. Higher earnings carry a further contribution. The same contributions count towards the disability, survivor’s and death benefits in “What public cover already gives”.',
          zh: '加拿大退休金計劃（CPP），2027 年：自僱人士要俾齊兩份，即係 5.75% 乘二，計 C$3,500 至 C$76,700 之間嘅收入（“they need to pay both the employer and employee contribution”）。一年最多 C$8,418，僱員就係 C$4,209。收入再高仲有額外供款。同一筆供款亦計入傷殘、遺屬同身故福利，見「公共保障本身已經俾到啲乜」。' },
        { label: 'official', src: 'fcacDis',
          en: 'Canada, private disability insurance: the federal consumer agency says that if you are self-employed, “you may want to consider getting disability insurance”. It generally replaces between 60% and 85% of income, up to a limit and for a set time. If you pay the whole premium yourself, generally “your disability benefits will be tax-free”.',
          zh: '加拿大，私人傷殘保險：聯邦消費者機構話，自僱人士可以考慮買（“you may want to consider getting disability insurance”）。一般賠返收入嘅 60% 至 85%，有上限，亦有年期。如果保費全部由自己俾，賠償一般唔使交稅（“your disability benefits will be tax-free”）。' },
        { label: 'market', src: 'paOwn',
          en: 'Canada, how income is proved, a broker’s guide, PolicyAdvisor: “business revenue is not necessarily the same as the amount an insurer will use to determine disability coverage”. Insurers may take off business expenses first, and may ask for tax returns, business accounts, invoices and bank statements. An example, never a recommendation.',
          zh: '加拿大，點樣證明收入，保險經紀 PolicyAdvisor 嘅指南：生意額唔一定等於保險公司計保障用嘅數（“business revenue is not necessarily the same as the amount an insurer will use to determine disability coverage”）。保險公司可能會先扣開支，亦可能要報稅表、生意帳目、發票同銀行月結單。只作例子，唔係推介。' },
        { label: 'market', src: 'clOwn',
          en: 'Canada, the wait before it pays, Canada Life: “The waiting period, chosen at the time you apply”, is the number of days from becoming disabled until the monthly payments start. Your savings must last that long. It also sells separate cover for the running costs of the business. An example, never a recommendation.',
          zh: '加拿大，開始賠之前要等，Canada Life：等候期喺申請嗰陣自己揀（“The waiting period, chosen at the time you apply”），即係由傷殘嗰日到開始每月賠償之間嘅日數。你嘅積蓄要捱得到嗰陣。佢仲有另一種保生意開支嘅保障。只作例子，唔係推介。' },
        { label: 'unverified',
          en: 'Hong Kong: how many self-employed people have their own accident, medical or life cover. Searched 2026-12-25: the pages cited here, the government’s 2025 paper on platform workers and a web search. We found counts of the workers, but no official count of their cover.',
          zh: '香港：有幾多自僱人士有自己嘅意外、醫療或者人壽保障。2026-12-25 查過：本篇引用嘅網頁、政府 2025 年關於平台工作者嘅文件，加網上搜尋。搵到人數，但搵唔到佢哋有幾多保障嘅官方統計。' },
        { label: 'unverified',
          en: 'Alberta: how many self-employed people buy workers’ compensation cover for themselves, and what private disability cover costs them. Searched 2026-12-25: the pages cited here, the Workers’ Compensation Board’s 2025 annual report and a web search. We found no count and no public price list.',
          zh: 'Alberta：有幾多自僱人士幫自己買工傷保障，同埋私人傷殘保險要幾多錢。2026-12-25 查過：本篇引用嘅網頁、Workers’ Compensation Board 2025 年年報，加網上搜尋。搵唔到統計，亦搵唔到公開價目表。' }
      ]
    },

    {
      id: 'when-you-take-a-mortgage', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('lcqOwn'), src('hkmaMort'), src('bankCode'), src('hkCap10m'), src('hsbcMortDeath'), src('hsbcMpp'), src('scMort'), src('cmhcMli'), src('fcacMort'), src('fcacCredit'), src('fcacTied'), src('fcacRelief'), src('abDeceased'), src('tdMort'), src('policyme')],
      en: {
        title: 'When you take a mortgage',
        q: 'You borrow for a home over twenty or thirty years. If the earner dies or cannot work, who pays the loan, and whom does the bank’s own insurance protect?',
        gist: 'A mortgage does not end when the earner dies or falls ill: the bank still has to be paid. Some insurance sold with a home loan protects the bank, not the family. Check whom the policy pays. Do not cancel old cover before the replacement has started. Amounts change, so check the official page. Education, never advice.',
        body: [
          'A mortgage does not end when the earner dies or falls ill. The loan stays, interest keeps running and the home stands behind it. So one question matters more than the price of any policy: if this income stopped, where would the next payments come from?',
          'Three things are called mortgage insurance, and they protect different people. Insurance on a small down payment protects the bank if you stop paying. Fire insurance protects the building. Only life or illness cover helps if the earner dies or falls ill, and even then, check whom the policy pays: the bank or your family.',
          'If the earner dies. In both places a home owned jointly with a right of survivorship passes to the surviving owner, and the loan has to be paid all the same. A home in one name goes through the estate. In Hong Kong the law says that whoever inherits a mortgaged flat takes it with the debt, unless the will or another document says otherwise. The bank may ask the new owner to apply again.',
          'If the earner cannot work. This gap is easily missed, because a plan that pays on death pays nothing while you are ill at home. Some plans add illness or disability cover, each with its own list of what counts. Savings and disability cover of your own carry the payments. Call the bank before you miss one, not after.',
          'The bank’s plan or your own? A bank’s plan is easy to join. In Canada it usually pays the lender, shrinks with the loan and may end if you move the loan to another bank. Cover you own pays the person you name, stays the same size for its term and moves with you. It may ask more about your health at the start, and that is better than finding out at a claim.',
          'What this means for you: check whom the policy pays, how the amount falls and what ends it. Do not cancel old cover before the replacement has started, because new cover may ask about health. Count the loan inside what the family needs, not on its own (see “How much cover does a family need?”). Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'John Campbell and João Cocco showed in 2003 that choosing a mortgage is a decision about risk, not only about the rate. A household with a large loan, unsteady income and little room for error is the one hurt most when payments jump. The same household is hurt most when an income stops. Look at both risks before you borrow the most a bank will lend.',
          'Menahem Yaari’s 1965 paper explains why life insurance has a buyer at all: people who do not know how long they will live, and who care about those they leave behind. A home loan makes that care concrete. If nobody depends on your income and the home could simply be sold, you may need no cover for the loan.',
          'Two borrowers, two incomes. Each of you usually owes the whole loan, not half. Ask what happens if either one is gone, not only the higher earner: the one who looks after the children may be costly to replace.',
          'Clearing the loan is not the only good use of the money. A family that holds the cash can pay the loan down, keep paying monthly, or first cover food and school. Money that goes straight to the bank has made that choice for them.',
          'When you refinance, move banks or sell, look at the cover again on the same day. For who gets a payout, see “Passing a life on: insurance and legacy”. If you have no payslip, see “When you work for yourself”. If money gets tight, see “Keeping cover when money is tight”. Wills belong to OpenLaw.'
        ]
      },
      zh: {
        title: '借錢買樓嗰陣',
        q: '你借錢買樓，一借就二三十年。如果搵錢嗰個過身，或者做唔到嘢，筆數邊個還？銀行嗰份保險，其實保邊個？',
        gist: '搵錢嗰個過身或者病倒，筆按揭唔會跟住完：銀行一樣要收錢。同按揭一齊賣嘅保險，有啲保銀行，唔係保屋企人。睇清楚份保單賠俾邊個。新保障未開始之前，唔好取消舊保障。金額會變，要睇官方網頁。教育，唔係建議。',
        body: [
          '搵錢嗰個過身或者病倒，筆按揭唔會跟住完。筆數仲喺度，利息照計，層樓就係抵押。所以有一條問題，重要過任何保單嘅價錢：如果呢份收入停咗，之後嘅供款邊度嚟？',
          '有三樣嘢都叫「按揭保險」，保嘅人唔同。首期俾得少要買嗰種，保嘅係銀行，防你供唔到。火險保座樓。只有人壽或者疾病保障，先會喺搵錢嗰個過身或者病倒嗰陣幫到手；就算係咁，都要睇清楚份保單賠俾邊個：銀行，定係你屋企人。',
          '搵錢嗰個過身。兩地都一樣：聯名而有生存者取得權嘅樓，會歸在生嗰個業主，但筆數照樣要還。得一個人名嘅樓，就要行遺產程序。香港法例講明，邊個承繼一層仲有按揭嘅樓，就連埋筆債一齊接，除非遺囑或者其他文件另有講明。銀行可能要新業主重新申請按揭。',
          '搵錢嗰個做唔到嘢。呢個窿好易睇漏，因為淨係身故先賠嘅計劃，你病喺屋企嗰陣一蚊都唔會賠。有啲計劃可以加疾病或者傷殘保障，但每份都有自己嘅定義。頂住供款嘅，係積蓄同你自己嘅傷殘入息保障。未脫供之前就要打俾銀行，唔好等到脫咗供先打。',
          '銀行嗰份，定係自己買？銀行嗰份好易參加。喺加拿大，佢通常賠俾貸款機構，保額跟住筆數一齊縮，轉銀行仲可能會完。自己買嗰份賠俾你指定嘅人，保期內保額不變，亦跟住你走。開頭可能要答多啲健康問題，但好過索償嗰陣先知有問題。',
          '對你嘅意思：睇清楚份保單賠俾邊個、保額點樣跌、乜嘢情況會完。新保障未開始之前，唔好取消舊保障，因為買新保障可能要答健康問題。計屋企需要幾多嗰陣，將筆按揭計埋入去，唔好分開計（見「一個家庭需要幾多保額？」）。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          'John Campbell 同 João Cocco 喺 2003 年指出，揀按揭係一個關於風險嘅決定，唔淨係睇利率。借得多、收入唔穩、冇乜餘地嘅家庭，供款急升嗰陣最傷。收入停咗嗰陣，最傷嘅又係同一個家庭。向銀行借到盡之前，兩樣風險都要睇。',
          'Menahem Yaari 1965 年嘅論文解釋咗點解會有人買人壽保險：人唔知自己有幾長命，又著緊留低嘅人。一筆按揭令呢份著緊變得好具體。如果冇人靠你份收入，層樓又可以就咁賣咗佢，你可能唔需要為筆數買保障。',
          '兩個人借，兩份收入。通常每個人都欠成筆數，唔係一人一半。要問任何一個唔喺度會點，唔好淨係問搵得多嗰個：湊仔女嗰個，要搵人代替可能好貴。',
          '還清筆數唔係筆錢唯一嘅好用途。現金喺屋企人手，可以還一部分、可以照月供，亦可以先顧住食飯同讀書。直接賠俾銀行嘅錢，已經幫佢哋揀咗。',
          '轉按、轉銀行或者賣樓，同一日就要睇返份保障。賠償歸邊個，見「保險點樣做傳承？」。冇糧單嘅話，見「自己做老闆嗰陣」。手頭緊嘅話，見「手頭緊」嗰篇。遺囑屬於 OpenLaw。'
        ]
      },
      figures: [
        { label: 'official', src: 'lcqOwn',
          en: 'Hong Kong, how many: 440,160 of the 1,298,222 households living in a home they own had a mortgage or loan to repay in 2021, about 33.9% (share computed by OpenInsurance). It is a census figure, so it is some years old.',
          zh: '香港，有幾多個家庭：2021 年，1,298,222 個住自己物業嘅家庭入面，有 440,160 個仲要還按揭或者貸款，約 33.9%（比例由 OpenInsurance 計算）。呢個係人口普查數字，已經有幾年。' },
        { label: 'official', src: 'hkmaMort',
          en: 'Hong Kong, the Mortgage Insurance Programme: HKMC Insurance Limited “provides mortgage insurance to banks”, so that they can lend a larger share of the price “without incurring additional credit risk”. A bank’s own limit is 70% of the home’s value. The insurance covers the bank’s risk; it is not life cover for the family.',
          zh: '香港，按揭保險計劃：香港按證保險有限公司係向銀行提供按揭保險（“provides mortgage insurance to banks”），等銀行可以借多啲，又唔使承擔額外信貸風險（“without incurring additional credit risk”）。銀行自己最多借到樓價嘅 70%。呢份保險保銀行嘅風險，唔係屋企人嘅人壽保障。' },
        { label: 'official', src: 'bankCode',
          en: 'Hong Kong, what the bank may ask for: the banks’ own Code of Banking Practice (voluntary, endorsed by the HKMA) deals with fire insurance on a mortgaged home. Banks should tell customers that “they may employ insurers not on the approved lists of institutions”, or use the building’s master fire policy where the bank accepts it. Its section on home loans says nothing about life insurance.',
          zh: '香港，銀行可以要求啲乜：銀行業自己嘅《銀行營運守則》（自願遵守，金管局認可）講到按揭物業嘅火險。銀行應該話俾客人知，可以用唔喺銀行認可名單上面嘅保險公司（“they may employ insurers not on the approved lists of institutions”），或者喺銀行接受嘅情況下用大廈嘅總火險保單。講住宅按揭嗰一節，冇提過人壽保險。' },
        { label: 'official', src: 'hkCap10m',
          en: 'Hong Kong, a mortgaged flat in an estate (Cap. 10, s. 64): between the people who inherit, the flat itself shall “be primarily liable for the payment of the charge”, unless the person who died said otherwise in a will, deed or other document. A general wish that “my debts be paid” is not enough. The bank keeps its own right to be paid.',
          zh: '香港，遺產入面仲有按揭嘅樓（第 10 章第 64 條）：喺承繼人之間，筆按揭首先由層樓自己承擔（“be primarily liable for the payment of the charge”），除非死者喺遺囑、契據或者其他文件另有講明。淨係寫「還清我嘅債」並唔足夠。銀行追數嘅權利不變。' },
        { label: 'market', src: 'hsbcMortDeath',
          en: 'Hong Kong, what one bank does after a death (HSBC): “The mortgage loan will not be frozen and the outstanding balance will continue to accrue interest”, but the dead person’s own account that paid it is frozen. Someone else may be allowed to pay for a time, typically up to 12 months. Surviving joint owners should keep paying “in full (and not just their own share)”. Someone who inherits usually has to apply for a new mortgage. An example, never a recommendation.',
          zh: '香港，一間銀行喺客人過身之後點做（滙豐）：筆按揭唔會凍結，利息照計（“The mortgage loan will not be frozen and the outstanding balance will continue to accrue interest”），但死者自己用嚟供款嘅戶口會凍結。銀行可能容許其他人暫時代供，通常最多 12 個月。在生嘅聯名業主要繼續供足全數，唔係淨係供自己嗰份（“in full (and not just their own share)”）。承繼人通常要重新申請按揭。只係例子，唔係推介。' },
        { label: 'market', src: 'hsbcMpp',
          en: 'Hong Kong, one mortgage life plan (HSBC Life, ages 19 to 60): it pays a lump sum to the family or other beneficiaries, not straight to the bank. The sum falls each year as if the loan charged 8% interest, so “The sum insured may not match the outstanding mortgage amount”. An example, never a recommendation.',
          zh: '香港，一份按揭人壽計劃（滙豐人壽，19 至 60 歲）：一筆過賠俾屋企人或者其他受益人，唔係直接賠俾銀行。保額每年跌，當筆按揭收 8% 利息咁計，所以保額可能同實際欠款唔夾（“The sum insured may not match the outstanding mortgage amount”）。只係例子，唔係推介。' },
        { label: 'official', src: 'scMort',
          en: 'Alberta, how many: 726,935 of 1,133,135 owner households had a mortgage in the 2021 census, about 64.2% (share computed by OpenInsurance). Hong Kong’s figure counts homes in much the same way, but the two censuses are not identical.',
          zh: 'Alberta，有幾多個家庭：2021 年人口普查，1,133,135 個自置居所家庭入面，有 726,935 個有按揭，約 64.2%（比例由 OpenInsurance 計算）。香港嗰個數計法差唔多，但兩個普查唔係完全一樣。' },
        { label: 'official', src: 'cmhcMli',
          en: 'Canada, mortgage loan insurance: with a down payment of less than 20% you need it. “This protects your lender” if you cannot make your payments. The lender pays the premium, and “Your lender will likely pass this cost on to you”. It pays nothing to your family.',
          zh: '加拿大，按揭貸款保險：首期少過 20% 就一定要有。佢保障嘅係貸款機構（“This protects your lender”），防你供唔到。保費由貸款機構俾，但好可能會轉嫁俾你（“Your lender will likely pass this cost on to you”）。佢唔會賠錢俾你屋企人。' },
        { label: 'official', src: 'fcacMort',
          en: 'Canada, the bank’s optional mortgage life insurance: “The lender cannot insist that you buy mortgage insurance” of this kind. “The mortgage lender receives the death benefit, not your family or heir(s)”. The amount falls as you pay the loan down, while the premium generally stays the same. Separate disability or illness cover may make payments if you cannot work; conditions you already have are usually not covered.',
          zh: '加拿大，銀行嘅自選按揭人壽保險：呢種保險，貸款機構唔可以夾硬要你買（“The lender cannot insist that you buy mortgage insurance”）。身故賠償由貸款機構收，唔係你屋企人或者承繼人收（“The mortgage lender receives the death benefit, not your family or heir(s)”）。筆數越還越少，保額跟住跌，保費就通常不變。另外嘅傷殘或者疾病保障，可以喺你做唔到嘢嗰陣幫手供款；但本身已有嘅病通常唔保。' },
        { label: 'official', src: 'fcacCredit',
          en: 'Canada, health questions: loan insurance often starts with a short yes-or-no questionnaire. “Your insurance won’t be valid if you don’t provide accurate answers to the questionnaire”. The agency suggests taking the papers home and asking a medical professional if you need help.',
          zh: '加拿大，健康問題：貸款保險好多時由一份簡短嘅「是／否」問卷開始。答得唔準確，份保險就無效（“Your insurance won’t be valid if you don’t provide accurate answers to the questionnaire”）。監管機構建議將文件帶返屋企填，有需要就問醫護人員。' },
        { label: 'official', src: 'fcacTied',
          en: 'Canada, no forced bundles: “a bank can’t require you to get another product or service to approve you for a mortgage”. It may offer a better price if you take a second product, which is allowed.',
          zh: '加拿大，唔可以夾硬綑綁：銀行唔可以要你買另一樣產品先批按揭（“a bank can’t require you to get another product or service to approve you for a mortgage”）。但佢可以俾更好嘅價錢，吸引你買多一樣，呢樣係容許嘅。' },
        { label: 'official', src: 'fcacRelief',
          en: 'Canada, if payments become hard: “contact your financial institution as soon as you can”. Options can include skipping or deferring payments, but interest usually still runs, so the loan can end up costing more.',
          zh: '加拿大，供款開始吃力：盡快聯絡你嘅金融機構（“contact your financial institution as soon as you can”）。可能有得暫停或者延遲供款，但利息通常照計，所以最後可能還多咗。' },
        { label: 'official', src: 'abDeceased',
          en: 'Alberta, after a death: where a home was owned jointly, “the property automatically falls to the surviving owner”, outside the estate. Otherwise it is part of the estate, and the person who administers it “must satisfy the debts and obligations of the estate” as far as the estate has funds.',
          zh: 'Alberta，有人過身之後：聯名擁有嘅物業自動歸在生嘅業主（“the property automatically falls to the surviving owner”），唔入遺產。唔係聯名嘅，就屬於遺產，管理遺產嘅人喺遺產有錢嘅範圍內要還清債項（“must satisfy the debts and obligations of the estate”）。' },
        { label: 'market', src: 'tdMort',
          en: 'Canada, one bank’s certificate (TD, life cover up to C$1,000,000): when a claim is approved, “we will pay the benefit amount to TD”. It pays what is still owed, less any missed payments. Cover can end before the loan does, for example when “Your Mortgage is transferred to a different lender”. An example, never a recommendation.',
          zh: '加拿大，一間銀行嘅保險證明書（TD，人壽保額最多 C$1,000,000）：索償獲批，賠償直接俾 TD（“we will pay the benefit amount to TD”）。賠嘅係仲欠嘅數，減去脫供嘅部分。筆數未還清，保障都可以先完，例如將按揭轉去另一間機構（“Your Mortgage is transferred to a different lender”）。只係例子，唔係推介。' },
        { label: 'market', src: 'policyme',
          en: 'Canada, bank plan beside owned term, on C$500,000: TD’s printed rates come to C$134.25 a month if you apply at 41 to 45 and C$62.65 at 31 to 35, the same for men and women (computed by OpenInsurance from the TD guide, before any tax). PolicyMe’s average for 20-year term, healthy non-smokers, is C$50.60 for men and C$36.97 for women at 40 to 44, and C$28.14 and C$19.82 at 30 to 34. Not like for like: the bank’s cover shrinks with the loan and pays the bank, the term cover stays the same for 20 years and pays the person you name, and people in poorer health may pay more or be refused. An example, never a recommendation.',
          zh: '加拿大，銀行計劃同自己買定期並排睇，保額 C$500,000：按 TD 印出嚟嘅費率，41 至 45 歲申請每月 C$134.25，31 至 35 歲 C$62.65，男女一樣（由 OpenInsurance 按 TD 指南計算，未計稅）。PolicyMe 20 年定期嘅平均月費，健康非吸煙人士，40 至 44 歲男 C$50.60、女 C$36.97；30 至 34 歲男 C$28.14、女 C$19.82。兩樣唔係同一種嘢：銀行嗰份保額跟筆數縮、賠俾銀行；定期嗰份 20 年不變、賠俾你指定嘅人；健康差啲嘅人可能要俾多啲，或者買唔到。只係例子，唔係推介。' },
        { label: 'unverified',
          en: 'How many families with a mortgage in Hong Kong or Alberta have enough life cover to clear it, and how often a claim on a bank’s mortgage life plan is refused: no official count found. Searched 2026-12-25.',
          zh: '香港或者 Alberta 有按揭嘅家庭，有幾多有足夠人壽保障還清筆數；銀行按揭人壽計劃嘅索償，有幾多被拒：搵唔到官方統計。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Whether a Hong Kong bank may make life insurance a condition of a home loan: we found no official page that says yes or no. If a bank asks for it, ask for the rule in writing. Searched 2026-12-25.',
          zh: '香港嘅銀行可唔可以將買人壽保險當成批按揭嘅條件：搵唔到官方網頁講可以定唔可以。如果銀行要求，就叫佢書面講明係邊條規定。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-you-stop-working', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('csdOld'), src('mpfaRetire'), src('mpfaEarly'), src('ldLsp'), src('aiaExec'), src('vhisTpl'), src('btVhisStd'), src('btSenior'), src('swdSsaAmt'), src('ifecAnn'), src('scOld'), src('cppWhen'), src('cppAmt'), src('cppElig'), src('oasWhen'), src('caOas'), src('abNonGroup'), src('abSeniors'), src('abGovPlan'), src('pmTerm'), src('fcacLife')],
      en: {
        title: 'When you stop working',
        q: 'The pay stops for good. Which cover stops with it, what takes over, and which policies are still worth paying for?',
        gist: 'When the pay stops, cover through work usually stops too, and public help may not start on the same day. Ask what ends on the last day of work, months before it comes. Do not cancel old cover before the replacement has started. Some life cover may have done its job by now; medical cover may matter more than ever. Amounts change. Education, never advice.',
        body: [
          'When the pay stops, cover through work usually stops too: medical, dental, life and disability, often for the whole family. Ask what ends on the last day of work, and ask in writing, months before. Some plans let a leaver keep part of it without new health questions, but the window is short and some rights end at a certain age.',
          'Public help does not always start on the day you stop. In Hong Kong the provident fund opens at sixty-five, or at sixty if you declare that you have stopped work for good. In Alberta the province’s drug cover for seniors and the federal Old Age Security both start at sixty-five; the Canada Pension Plan can start at sixty, for less. Someone who stops at sixty may have some years to bridge.',
          'What gets dearer. A medical policy of your own costs more as you age, just when the pay has gone. Write the later prices into the retirement budget now, not only this year’s. In Hong Kong, a policy under the government’s standard plan must be renewed even if your health gets worse. That promise is hard to buy again once it is dropped.',
          'What can no longer be bought, or only at a price. New term life cover closes at some age, and a policy that renews after its first term usually jumps in price. If you still need life cover, look at renewing or converting before the last date in the policy. That date does not move because you forgot it.',
          'Which policies still earn their premium? Life cover replaces an income that others live on. If the children are independent, the mortgage is paid and your partner would manage without your pension, the need may be small. If someone still depends on you, or your pension would stop with you, it may not be. Disability cover protects a salary, so ask whether it can still pay once there is none.',
          'What this means for you: make one page with every policy, what it pays, what it will cost in ten years and who would miss it. Ask what ends on the last day of work. Do not cancel old cover before the replacement has started, and ask for the cash value and the tax before you give up a savings policy. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'Franco Modigliani and Richard Brumberg described in 1954 how people try to spread spending over a whole life: borrow or save little when young, save in the working years, then live on it. Insurance on an income fits the middle part. When the earning years end, the thing it protected is gone, and a new risk takes its place: living longer than the money.',
          'Menahem Yaari showed in 1965 that, in a simple model, someone who does not know how long they will live, and has nobody to leave money to, would do best turning savings into an income for life. In 2005 Thomas Davidoff, Jeffrey Brown and Peter Diamond found that much weaker assumptions still favour turning at least part of it. Yet few people do. Real life has reasons the model leaves out: medical bills, family, and trust in the seller.',
          'You may already own a lifelong income. Canada’s two public pensions are paid for as long as you live, and waiting makes them larger. Hong Kong has a public annuity you can choose to buy with savings. The price of any such income is that the money is locked in, so keep enough aside for a hospital bill.',
          'When to start a pension is partly a question about health and about who is left behind. Waiting pays most to those who live long. Someone in poor health, or with little else to live on, may be right to start early. Read the survivor’s rules too, in “What public cover already gives”.',
          'Where to read on: for a leaver’s rights, see “Cover through work”. For the sum itself, see “How much cover does a family need?”. For the loan, see “When you take a mortgage”. For later years and care, see “When parents grow old”. If the premium no longer fits, see “Keeping cover when money is tight” before you cancel. Wills and powers of attorney belong to OpenLaw.'
        ]
      },
      zh: {
        title: '退休嗰陣',
        q: '份糧以後都冇喇。邊啲保障會跟住停？之後由邊個接手？邊啲保單仲值得繼續供？',
        gist: '份糧停咗，公司嗰份保障通常都會跟住停，而公共援助未必同一日開始。早幾個月就要問清楚，返工最後一日有啲乜會完。新保障未開始之前，唔好取消舊保障。有啲人壽保障可能已經完成任務；醫療保障就可能重要過以前。金額會變。教育，唔係建議。',
        body: [
          '份糧停咗，公司嗰份保障通常都會跟住停：醫療、牙科、人壽同傷殘，好多時連屋企人嗰份都一齊停。早幾個月就要用書面問清楚，返工最後一日有啲乜會完。有啲計劃容許離職嘅人留返一部分，唔使再答健康問題，但期限好短，有啲權利去到某個年紀就冇。',
          '公共援助唔一定喺你停工嗰日開始。喺香港，強積金六十五歲先攞得，或者六十歲而你聲明以後唔再做嘢。喺 Alberta，省政府俾長者嘅藥物保障同聯邦嘅老年保障金，都係六十五歲先開始；加拿大退休金計劃六十歲就攞得，但會少啲。六十歲就停工嘅人，中間可能有幾年要自己頂住。',
          '邊啲會貴咗。自己嗰份醫療保單，年紀愈大愈貴，偏偏份糧啱啱冇咗。做退休預算嗰陣，要將之後嘅價錢都寫埋入去，唔好淨係睇今年。喺香港，政府標準計劃嘅保單，就算你健康變差都一定要俾你續保。呢個承諾一放棄咗，好難再買返。',
          '邊啲買唔返，或者要好貴先買到。新嘅定期人壽去到某個年紀就唔再收，而首個保期之後續保，價錢通常會跳升。如果你仲需要人壽保障，就要喺保單寫明嘅最後日期之前，睇清楚續保或者轉換。唔會因為你唔記得，個日期就遲啲。',
          '邊啲保單仲值得供？人壽保障係用嚟代替一份有人靠住嘅收入。如果仔女已經獨立、按揭還清、另一半冇咗你份退休金都過到，需要可能好細。如果仲有人靠你，或者你份退休金會跟你一齊停，就未必。傷殘保障保嘅係份人工，所以要問清楚：冇咗份人工之後，佢仲會唔會賠。',
          '對你嘅意思：用一張紙寫低每份保單、賠啲乜、十年後要幾多錢、冇咗邊個會受影響。問清楚返工最後一日有啲乜會完。新保障未開始之前，唔好取消舊保障；放棄儲蓄保單之前，先問現金價值同稅。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          'Franco Modigliani 同 Richard Brumberg 喺 1954 年講過，人會想將使費攤勻一世：後生嗰陣借錢或者儲得少，做嘢嗰啲年儲錢，之後靠積蓄過日子。保住收入嘅保險，啱中間嗰段。做嘢嘅日子完咗，佢保嘅嘢都冇埋，換嚟另一個風險：人仲喺度，錢就用完。',
          'Menahem Yaari 喺 1965 年指出，喺一個簡單模型入面，如果人唔知自己有幾長命，又冇人要留錢俾佢，將積蓄換成一世嘅收入最好。2005 年 Thomas Davidoff、Jeffrey Brown 同 Peter Diamond 發現，就算假設放寬好多，至少換一部分都仲係有利。但好少人咁做。現實有啲原因係模型冇計嘅：醫藥費、屋企人，同埋信唔信得過個賣家。',
          '你可能本身已經有一份終身收入。加拿大兩份公共養老金都係俾到你過身為止，遲啲攞仲會多啲。香港就有一份公共年金，可以自己揀用積蓄去買。呢類收入嘅代價係筆錢鎖住咗，所以要留返足夠嘅錢應付入院。',
          '幾時開始攞養老金，一部分係健康問題，一部分係留低邊個嘅問題。遲攞對長命嘅人最着數。身體唔好，或者冇乜其他收入嘅人，早攞可能先啱。遺屬有啲乜，亦要睇埋「公共保障本身已經俾到啲乜」。',
          '想再睇：離職之後嘅權利，見「公司提供嘅保障」。條數點計，見「一個家庭需要幾多保額？」。筆按揭，見「借錢買樓嗰陣」。之後嘅日子同長期照顧，見「父母年紀大」。保費供得吃力，取消之前先睇「手頭緊」嗰篇。遺囑同授權書屬於 OpenLaw。'
        ]
      },
      figures: [
        { label: 'official', src: 'csdOld',
          en: 'Hong Kong, how many still work: 232,100 people aged 65 or over were working or looking for work in 2025, 13.5% of that age group. In 2015 it was 99,200, or 9.4%.',
          zh: '香港，有幾多人仲做緊嘢：2025 年，65 歲或以上有 232,100 人做緊嘢或者搵緊嘢做，佔呢個年齡組別 13.5%。2015 年係 99,200 人，即 9.4%。' },
        { label: 'official', src: 'mpfaRetire',
          en: 'Hong Kong, the MPF at 65: take it all at once, take it in parts, or leave it (“Remaining in the MPF scheme for continuous investment”). Each year trustees must process “at least the first four withdrawals free of charge”, apart from necessary dealing costs. Money left in still goes up and down and still pays fees.',
          zh: '香港，65 歲嘅強積金：可以一次過攞、分期攞，或者唔攞、留喺計劃繼續投資（“Remaining in the MPF scheme for continuous investment”）。受託人每年最少要免費處理頭 4 次提取（“at least the first four withdrawals free of charge”），必要嘅交易成本除外。留低嘅錢仍然會升跌，亦仍然要俾費用。' },
        { label: 'official', src: 'mpfaEarly',
          en: 'Hong Kong, the MPF from 60: only if you have stopped all work, and you must make a statutory declaration that “they have no intention of becoming employed or self-employed again”. A false statement can be prosecuted. If you may go back to part-time work, this door is not for you.',
          zh: '香港，60 歲起攞強積金：要停晒所有工作，仲要作法定聲明，話以後無意再受僱或者自僱（“they have no intention of becoming employed or self-employed again”）。虛假聲明可以被檢控。如果你可能會返去做兼職，就唔啱用呢條路。' },
        { label: 'official', src: 'ldLsp',
          en: 'Hong Kong, long service payment: an employee with at least 5 years under a continuous contract can claim it on leaving when “he is aged 65 or above and resigns”. It is due within 7 days after the contract ends. It is money, not cover, but it can help pay for the bridge.',
          zh: '香港，長期服務金：連續受僱滿 5 年嘅僱員，65 歲或以上自己辭職都可以攞（“he is aged 65 or above and resigns”）。合約終止後 7 日內要俾。佢係錢，唔係保障，但可以幫手頂住中間嗰段時間。' },
        { label: 'market', src: 'aiaExec',
          en: 'Hong Kong, keeping medical cover from work, one insurer’s plan (AIA): a retiree aged 65 or below can move to a personal plan “without requiring additional health information”, but only if the employer chose that option and the person was “covered in the same plan for at least two consecutive years”. An example, never a recommendation.',
          zh: '香港，留返公司嗰份醫療保障，一間保險公司嘅計劃（AIA）：65 歲或以下嘅退休員工可以轉去個人計劃，唔使再交健康資料（“without requiring additional health information”），但要僱主當初揀咗呢個選項，而且本人連續兩年受保於同一計劃（“covered in the same plan for at least two consecutive years”）。只係例子，唔係推介。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, a standard medical plan you already own: it carries “guaranteed renewal rights, despite changes to the health conditions of the insured”, up to the age of 100. Leaving work does not touch it, because the policy is yours. The premium still rises with age.',
          zh: '香港，你自己已經有嘅標準醫保計劃：就算健康有變都保證續保（“guaranteed renewal rights, despite changes to the health conditions of the insured”），直至 100 歲。份保單係你自己嘅，所以離職唔會影響佢。保費仍然會跟年齡上升。' },
        { label: 'market', src: 'btVhisStd',
          en: 'Hong Kong, what that costs later, one insurer’s standard plan (Bowtie), per month, non-smoker, effective 29 December 2025: men HK$464 at 60, HK$782 at 70 and HK$1,066 at 80; women HK$446, HK$731 and HK$997. The levy and any loading for health are extra. An example, never a recommendation.',
          zh: '香港，之後要俾幾多，一間保險公司嘅標準計劃（Bowtie），每月計，非吸煙，2025 年 12 月 29 日生效：男 60 歲 HK$464、70 歲 HK$782、80 歲 HK$1,066；女分別係 HK$446、HK$731 同 HK$997。徵費同因健康而加嘅保費另計。只係例子，唔係推介。' },
        { label: 'market', src: 'btSenior',
          en: 'Hong Kong, new life cover, as one insurer (Bowtie) compared a handful of companies: for term life, “most insurance companies set the maximum age for application at 65 years old”; for whole life, some accept people up to 75. A seller’s own comparison, not a market count. An example, never a recommendation.',
          zh: '香港，新買人壽保障，一間保險公司（Bowtie）比較幾間公司嘅結果：定期人壽，大部分公司最高投保年齡係 65 歲（“most insurance companies set the maximum age for application at 65 years old”）；終身人壽，有啲公司收到 75 歲。係賣家自己做嘅比較，唔係全市場統計。只係例子，唔係推介。' },
        { label: 'official', src: 'swdSsaAmt',
          en: 'Hong Kong, public allowances a month since 1 February 2026: the Old Age Living Allowance pays HK$4,345 from 65, with limits on income and assets; the Old Age Allowance pays HK$1,675 from 70, with no means test. You can receive only one. The limits are in “When parents grow old”.',
          zh: '香港，2026 年 2 月 1 日起每月嘅公共津貼：長者生活津貼 65 歲起 HK$4,345，入息同資產有上限；高齡津貼 70 歲起 HK$1,675，唔使審查入息資產。只可以攞其中一種。上限見「父母年紀大」。' },
        { label: 'official', src: 'ifecAnn',
          en: 'Hong Kong, the public annuity (HKMC Annuity Plan), for permanent residents aged 60 or above: one payment of HK$50,000 to HK$5,000,000 buys “monthly lifelong streams of guaranteed income”, with no health check. You or your family get back at least 105% of the premium in monthly payments. Leaving early can hurt: “the surrender value could be much lower than the total amount of the premiums paid”. The page is dated 2022, so check the terms and the monthly amount with the scheme.',
          zh: '香港，公共年金（香港年金計劃），60 歲或以上嘅永久性居民可以參加：一次過俾 HK$50,000 至 HK$5,000,000，換取終身每月保證收入（“monthly lifelong streams of guaranteed income”），唔使驗身。你或者屋企人每月攞到嘅錢，加埋最少有已繳保費嘅 105%。中途退出可以蝕好多（“the surrender value could be much lower than the total amount of the premiums paid”）。呢個網頁係 2022 年嘅，條款同每月金額要向計劃查清楚。' },
        { label: 'official', src: 'scOld',
          en: 'Alberta, how many still work: 129,700 people aged 65 or over were working or looking for work in 2025, 17.3% of that age group. In 2015 it was 91,800, or 20.2%: more people, but a smaller share. Hong Kong’s figure measures the same thing, though the two surveys are not identical.',
          zh: 'Alberta，有幾多人仲做緊嘢：2025 年，65 歲或以上有 129,700 人做緊嘢或者搵緊嘢做，佔呢個年齡組別 17.3%。2015 年係 91,800 人，即 20.2%：人數多咗，比例就細咗。香港嗰個數度嘅係同一樣嘢，但兩個統計調查唔係完全一樣。' },
        { label: 'official', src: 'cppWhen',
          en: 'Canada, when to start the Canada Pension Plan: any time from 60 to 70, with 65 as the standard age. “Starting earlier means smaller monthly payments”: 0.6% less for each month before 65, up to 36% less at 60. Each month after 65 adds 0.7%, up to 42% more at 70, and there is “no benefit to wait after age 70”.',
          zh: '加拿大，加拿大退休金計劃（CPP）幾時開始攞：60 至 70 歲之間都得，標準係 65 歲。早攞每月就少啲（“Starting earlier means smaller monthly payments”）：65 歲之前每早一個月少 0.6%，60 歲開始最多少 36%。65 歲之後每遲一個月多 0.7%，70 歲最多多 42%，再等都冇着數（“no benefit to wait after age 70”）。' },
        { label: 'official', src: 'cppAmt',
          en: 'Canada, what the Canada Pension Plan pays at 65: C$858.34 a month on average, and at most C$1,507.65 in 2026. Most people get less than the maximum, because it depends on how much and how long you paid in. Your own estimate is in your My Service Canada Account.',
          zh: '加拿大，CPP 65 歲開始攞有幾多：平均每月 C$858.34，2026 年最多 C$1,507.65。大部分人攞唔到最高金額，因為要睇你供過幾多、供咗幾耐。你自己嘅估算可以喺 My Service Canada Account 睇到。' },
        { label: 'official', src: 'cppElig',
          en: 'Canada, working on: “Your CPP retirement pension will not be reduced if you work while receiving it”. If you die before 70 without having applied, “it can’t be paid to anyone else”, though the family may qualify for the separate survivor’s benefits.',
          zh: '加拿大，一路攞一路做：攞緊 CPP 退休金嗰陣做嘢，金額唔會減（“Your CPP retirement pension will not be reduced if you work while receiving it”）。如果 70 歲之前過身而未申請，筆退休金唔可以俾其他人（“it can’t be paid to anyone else”），不過屋企人可能合資格攞另外嘅遺屬福利。' },
        { label: 'official', src: 'oasWhen',
          en: 'Canada, when to start Old Age Security: from 65, or as late as 70 for 0.6% more each month, up to 36%. “There is no benefit to wait” if you qualify for the Guaranteed Income Supplement. Someone still earning well may have to pay part of it back, once yearly income passes C$93,454 (2025).',
          zh: '加拿大，老年保障金（OAS）幾時開始攞：65 歲起，最遲可以等到 70 歲，每遲一個月多 0.6%，最多多 36%。如果你合資格攞保證入息補助，就唔好等（“There is no benefit to wait”）。仲有高收入嘅人，年收入超過 C$93,454（2025 年）可能要還返一部分。' },
        { label: 'official', src: 'caOas',
          en: 'Canada, what Old Age Security pays, October to December 2026: up to C$762.50 a month from 65 and C$838.75 from 75. Someone single with income under C$23,112 a year can also get up to C$1,138.90 a month from the Guaranteed Income Supplement. Fewer than 40 adult years in Canada gives only part of the pension.',
          zh: '加拿大，OAS 俾幾多，2026 年 10 月至 12 月：65 歲起每月最多 C$762.50，75 歲起 C$838.75。單身而年收入少過 C$23,112，仲可以每月攞最多 C$1,138.90 嘅保證入息補助（GIS）。成年後喺加拿大住唔夠 40 年，只有部分養老金。' },
        { label: 'official', src: 'abNonGroup',
          en: 'Alberta, stopping before 65: Non-Group Coverage is a public plan for drugs and some other health costs, open to residents under 65. “no medical review is required”. It costs C$63.50 a month for one person and C$118.00 for a family. It normally starts on “the first day of the fourth month after” the application arrives; apply within 30 days of losing the work plan and it may start the next month.',
          zh: 'Alberta，65 歲之前停工：Non-Group Coverage 係公營計劃，保藥物同部分其他醫療開支，65 歲以下居民可以參加，唔使驗身（“no medical review is required”）。一個人每月 C$63.50，一個家庭 C$118.00。通常要收到申請之後第四個月嘅 1 號先生效（“the first day of the fourth month after”）；如果喺公司計劃完咗 30 日內申請，可能下個月就開始。' },
        { label: 'official', src: 'abSeniors',
          en: 'Alberta, from 65: the Coverage for Seniors program gives “premium-free coverage” for drugs on the province’s list. The patient pays 30% of a prescription, up to C$35 in most cases. It “does not include travel insurance”, so a winter in Hong Kong needs cover of its own.',
          zh: 'Alberta，65 歲起：長者保障計劃為省政府藥物名單上嘅藥提供免保費保障（“premium-free coverage”）。每張處方病人自付 30%，大多數情況最多 C$35。計劃唔包旅遊保險（“does not include travel insurance”），所以返香港過冬要另外買保障。' },
        { label: 'official', src: 'abGovPlan',
          en: 'Alberta, one employer’s plan (the province’s own managers): life, dental, medical and drug cover end “on the last day of the pay period” in which the job ends. Life cover can become a personal policy “without providing evidence of insurability, if you apply within 31 days from the reduction or termination”, for people aged 70 or younger. One employer’s plan, not a rule for others.',
          zh: 'Alberta，一個僱主嘅計劃（省政府自己嘅管理人員）：人壽、牙科、醫療同藥物保障，喺離職嗰個發薪期最後一日完（“on the last day of the pay period”）。70 歲或以下，31 日內申請就可以將人壽保障轉做個人保單，唔使證明健康（“without providing evidence of insurability, if you apply within 31 days from the reduction or termination”）。一個僱主嘅計劃，唔係其他公司嘅規矩。' },
        { label: 'market', src: 'pmTerm',
          en: 'Canada, term life at this age, one insurer (PolicyMe): sold up to 75. After the first term it renews year by year until 85, at a higher price: “No new medical underwriting is required, even if your health has changed”. It can be changed to lifetime cover until about 69. An example, never a recommendation.',
          zh: '加拿大，呢個年紀嘅定期人壽，一間保險公司（PolicyMe）：最多 75 歲可以投保。首個保期之後逐年續保到 85 歲，價錢會高啲，但唔使重新核保（“No new medical underwriting is required, even if your health has changed”）。大約 69 歲之前可以轉做終身保障。只係例子，唔係推介。' },
        { label: 'official', src: 'fcacLife',
          en: 'Canada, what life insurance is for, in the federal consumer agency’s words: to “replace your income to allow your family to maintain their standard of living”, to provide for dependants, to pay debts or a funeral. If none of those is left, ask what the policy is still for. With term cover, “Once the term ends, the coverage ends”.',
          zh: '加拿大，人壽保險有咩用，聯邦消費者機構講：代替你嘅收入，等屋企人維持到生活水平（“replace your income to allow your family to maintain their standard of living”）、照顧受養人、還債或者俾殮葬費。如果呢幾樣都冇咗，就要問份保單仲用嚟做咩。定期保障，保期完咗，保障就完（“Once the term ends, the coverage ends”）。' },
        { label: 'unverified',
          en: 'Hong Kong: how many people lose medical or life cover on the day they retire, and how many turn it into a plan of their own. No official count found. Searched 2026-12-25.',
          zh: '香港：有幾多人退休嗰日冇咗醫療或者人壽保障，又有幾多人轉做自己嘅計劃。搵唔到官方統計。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many employers keep health cover going for retired staff, and how many people have no drug cover between the last day of work and 65. No official count found. Searched 2026-12-25.',
          zh: 'Alberta：有幾多僱主會為退休員工保留醫療保障，又有幾多人由停工嗰日到 65 歲之間冇藥物保障。搵唔到官方統計。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-you-already-have-an-illness', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('chpHbs'), src('vhisTpl'), src('icbAr'), src('legcoVhis'), src('ddoIns'), src('hkfiGene'), src('aiaStep'), src('yfGap'), src('haFees'), src('scIll'), src('abActIll'), src('gnda'), src('abNonGroup'), src('ahcip'), src('clConv'), src('pmGi')],
      en: {
        title: 'When you already have an illness',
        q: 'Someone in the family is already ill. What can they still buy, what must they tell the insurer, and what happens if something was left off the form?',
        gist: 'An illness does not close every door. An insurer may accept you as usual, charge more, leave the illness out of the cover, or refuse. Tell the insurer everything the form asks: an answer left out can undo the policy just when you need it. Do not cancel old cover before the replacement has started. Some cover asks no health questions at all. Amounts change. Education, never advice.',
        body: [
          'An illness does not close every door. After you apply, an insurer has four answers: accept you as usual, charge more, leave the illness out of the cover, or refuse. The extra charge is called a loading. Leaving the illness out is called an exclusion. One insurer’s answer does not bind the next, so a refusal from one is not a refusal from all.',
          'Tell the insurer everything the form asks, even if it seems small: a diagnosis, a symptom you saw a doctor about, a test you are waiting for, a medicine you take. If you are not sure, write it down and keep a copy. An answer left out can undo the policy just when you need it. The seller’s “no need to mention that” will not help you later.',
          'Keep what you already have. A policy bought while you were well was priced for a well person, and becoming ill later does not by itself undo it. In Hong Kong, a policy under the government’s standard plan must be renewed without a new health loading or exclusion. Replacing old cover means answering the health questions again, as you are today.',
          'Some cover asks no health questions. Public care in both places does not turn you away for being ill. In Alberta, a public drug plan for people under sixty-five takes everyone, though it starts after a wait. Cover through work often asks little or nothing, and some plans let you carry it out of the job if you act within weeks.',
          'Life cover sold with no health questions exists in both places. You pay for that in other ways: a higher price for each dollar of cover, a low maximum, and a small payout if you die of an illness in the first years. Ask for ordinary cover first. If that fails, read the table of what is paid in each year before you sign.',
          'What this means for you: list the illnesses, the dates, the doctors and the medicines on one page, and use it for every form. Tell the insurer everything the form asks. Do not cancel old cover before the replacement has started. If you are offered a loading or an exclusion, get the reason in writing and ask when it can be looked at again. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'George Akerlof showed in 1970 how a market can shrink when one side knows more than the other. His example was used cars, but he wrote about health insurance for older people too. If the seller cannot tell who is ill, the price rises for all, the healthy leave, and it rises again. The health questions are the insurer’s answer to that.',
          'Michael Rothschild and Joseph Stiglitz showed in 1976 how sellers can sort people without asking: offer a full policy at a high price and a thin one at a low price, and see who picks which. Cover with no health questions works in a similar way. The waiting years and the small payout are there because the insurer expects people who are ill to apply.',
          'Why refuse, and not simply charge more? In 2013 Nathaniel Hendren studied people whom insurers turn down. He found that they tend to know more about their own future health than the insurer can see. At any price high enough to cover the claims, too few of the lower-risk ones would buy. A refusal is about a group. It is not a forecast about you.',
          'That is also why public cover matters most to those who are ill. It can take everyone because it does not depend on who chooses to join. Hong Kong once planned to make insurers accept everyone under its voluntary scheme, with public money behind the costliest cases. That part was put off, and the scheme started without it.',
          'Where to read on: for refusals after a claim, see “Why claims are refused”. For what you lose by changing policy, see “Switching policies”. For leaving a job, see “Cover through work”. For hospitals and allowances, see “What public cover already gives”. For how an illness is defined, see “The definition trap in critical illness cover”. If someone may lose the ability to decide, powers of attorney belong to OpenLaw.'
        ]
      },
      zh: {
        title: '本身已經有病',
        q: '屋企有人本身已經有病。佢仲買到啲乜？要同保險公司講啲乜？如果張表漏咗嘢，會點？',
        gist: '有病唔等於每道門都閂咗。保險公司可以照常受保、加保費、唔保嗰個病，或者拒絕。張表問到嘅，全部照講：漏咗一樣，可能喺最需要嗰陣令成份保單冇效。新保障未開始之前，唔好取消舊保障。有啲保障完全唔問健康。金額會變。教育，唔係建議。',
        body: [
          '有病唔等於每道門都閂咗。你申請之後，保險公司有四個答案：照常受保、加保費、唔保嗰個病，或者拒絕。加保費叫「附加保費」，唔保某個病叫「不保事項」。一間公司嘅答案唔約束第二間，所以一間拒絕，唔等於間間都拒絕。',
          '張表問到嘅，全部照講，就算睇落好小事：確診過嘅病、因為唔舒服睇過醫生、等緊報告嘅檢查、食緊嘅藥。唔肯定就寫低，自己留副本。漏咗一樣，可能喺最需要嗰陣令成份保單冇效。賣家講「呢樣唔使寫」，到時幫你唔到。',
          '保住已經有嘅。健康嗰陣買嘅保單，係用健康嘅人嘅價錢計，之後先病，本身唔會令佢失效。喺香港，政府標準計劃嘅保單一定要俾你續保，而且唔可以因為健康變差而加新嘅附加保費或者不保事項。換走舊保障，即係要用今日嘅健康狀況由頭答過晒啲問題。',
          '有啲保障唔問健康。兩地嘅公共醫療都唔會因為你有病而拒絕你。喺 Alberta，有份公營藥物計劃俾六十五歲以下嘅人，個個都收，不過要等一段時間先開始。公司提供嘅保障好多時問得好少，甚至唔問；有啲計劃容許你離職嗰陣帶走，但要喺幾個星期內辦。',
          '唔問健康嘅人壽保險，兩地都有。代價喺第二啲地方：同樣保額要俾多啲錢、最高保額低，頭幾年因病過身就賠得好少。先試普通保障；唔得，先至考慮呢種，簽之前睇清楚每一年賠幾多嗰個表。',
          '對你嘅意思：用一張紙寫低有過咩病、日期、醫生同藥物，每張表都照住填。張表問到嘅，全部照講。新保障未開始之前，唔好取消舊保障。如果對方要加保費或者唔保某個病，要佢書面講原因，再問幾時可以重新審視。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          'George Akerlof 喺 1970 年指出，如果一邊知道嘅多過另一邊，成個市場可以愈縮愈細。佢用二手車做例子，但亦有講到長者嘅醫療保險。賣家分唔到邊個有病，就全部加價，健康嘅人走咗，跟住又再加。健康問題就係保險公司對付呢件事嘅方法。',
          'Michael Rothschild 同 Joseph Stiglitz 喺 1976 年指出，賣家唔問都分得到人：一份保得足但貴，一份保得少但平，睇吓邊個揀邊份。唔問健康嘅保障道理差唔多。要等幾年、頭幾年賠得少，就係因為保險公司預咗有病嘅人會嚟買。',
          '點解要拒絕，而唔係加價就算？2013 年 Nathaniel Hendren 研究過俾保險公司拒絕嘅人，發現佢哋對自己將來嘅健康，往往知道得多過保險公司睇到嘅。價錢要高到夠賠，風險較低嗰啲人就唔會買。拒絕係針對一類人，唔係預言你會點。',
          '所以公共保障對有病嘅人最重要。佢可以個個都收，因為唔使靠邊個自願參加。香港曾經打算喺自願醫保入面要保險公司個個都接受，最貴嗰批由公帑支持。呢部分後來押後咗，計劃就喺冇呢部分之下開始。',
          '想再睇：索償之後俾人拒絕，見「Claim 點解會被拒？」。換保單會冇咗啲乜，見「轉保」。離職，見「公司提供嘅保障」。醫院同津貼，見「公共保障本身已經俾到啲乜」。一個病點樣先算數，見「危疾保險嘅定義陷阱」。如果有人可能會冇能力自己決定，授權書屬於 OpenLaw。'
        ]
      },
      figures: [
        { label: 'official', src: 'chpHbs',
          en: 'Hong Kong, how many people: in the Department of Health’s 2023 survey, 31.4% of people aged 15 or above said a doctor had diagnosed at least one long-term illness that needs ongoing care. High blood pressure: 21.3%. Diabetes: 9.2%. People’s own answers, not medical records.',
          zh: '香港，有幾多人：衞生署 2023 年嘅調查，15 歲或以上嘅人有 31.4% 話醫生診斷過至少一種要持續睇醫生嘅長期病。高血壓 21.3%，糖尿病 9.2%。係受訪者自己答，唔係醫療紀錄。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, what an insurer may answer, in the government’s standard plan template (VHIS): it can charge a “Premium Loading”, set a “Case-based Exclusion” (“the exclusion of a particular Sickness or Disease”), or reject the application. An illness you told it about, and that it did not exclude, is covered under the normal terms.',
          zh: '香港，保險公司可以點答，政府標準計劃範本（自願醫保）咁寫：可以收「附加保費」（“Premium Loading”），可以加「個別不保項目」（“Case-based Exclusion”，即係 “the exclusion of a particular Sickness or Disease”），亦可以拒絕申請。你講咗、而佢冇剔走嘅病，就按正常條款保。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, the same template, an illness you did not know about and could not reasonably have known about: nothing is paid in policy year 1, 25% in year 2, 50% in year 3, and full cover from year 4. An illness counts as known if it was diagnosed, showed clear signs, or you had sought advice for it.',
          zh: '香港，同一份範本，你唔知道、亦冇理由會知道嘅病：第 1 個保單年度唔賠，第 2 年賠 25%，第 3 年賠 50%，第 4 年起全數保障。確診過、有明顯病徵，或者因為佢睇過醫生，就當你知道。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, the same template, once the policy has started: the insurer “shall not have the right to impose any additional Case-based Exclusion(s)” because your health got worse, and at renewal it cannot add a new loading for that reason. You may ask at renewal for a loading or an exclusion to be reviewed; if it says no, your policy still renews. Asking for more benefits lets it look at your health again, for the added part.',
          zh: '香港，同一份範本，保單開始咗之後：保險公司冇權因為你健康變差而加新嘅不保項目（“shall not have the right to impose any additional Case-based Exclusion(s)”），續保嗰陣亦唔可以因此加新嘅附加保費。你可以喺續保時要求重新審視附加保費或者不保項目；佢唔肯，保單一樣續。如果你要求加保障，佢就可以就加咗嗰部分再睇你嘅健康。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, the same template, if something was left out: when a health fact that would have changed the insurer’s decision is missing or wrong, it may cancel the policy from the first day and ask for paid benefits back. It must ask you about what matters to it, and it has to prove its case: “The burden of proving (a) and (b) shall rest with the Company”. Premiums are refunded, less a charge, unless there was fraud. These terms are for VHIS plans; other policies have their own.',
          zh: '香港，同一份範本，如果漏咗嘢：漏報或者報錯咗會影響保險公司決定嘅健康資料，佢可以由第一日起取消保單，並要求攞返賠咗嘅錢。但重要嘅事佢有責任問你，亦要由佢舉證（“The burden of proving (a) and (b) shall rest with the Company”）。除非係欺詐，保費會扣手續費後退還。呢啲係自願醫保嘅條款；其他保單有自己嗰套。' },
        { label: 'official', src: 'icbAr',
          en: 'Hong Kong, how often it ends in a dispute: of 447 claim complaints the Insurance Complaints Bureau closed in 2025, 60 were about something not disclosed. It counts complaints, not policies or refusals.',
          zh: '香港，有幾常鬧到要投訴：保險投訴局 2025 年完結咗 447 宗索償投訴，其中 60 宗係關於冇披露資料。呢個係投訴數目，唔係保單數目或者拒賠數目。' },
        { label: 'official', src: 'legcoVhis',
          en: 'Hong Kong, a promise that was put off: the government had proposed that insurers accept everyone, with the extra charge capped at 200% of the normal premium and a publicly funded pool for high-risk people. In January 2017 it told the Legislative Council that this “will be dealt with at a later stage”. We found no official page saying it has started. Searched 2026-12-25.',
          zh: '香港，一個押後咗嘅承諾：政府曾經建議保險公司個個都要接受，附加保費上限係正常保費嘅 200%，並用公帑設立高風險池。2017 年 1 月政府向立法會講，呢部分會遲啲先處理（“will be dealt with at a later stage”）。搵唔到官方網頁話已經開始。2026-12-25 查過。' },
        { label: 'official', src: 'ddoIns',
          en: 'Hong Kong, the law on disability discrimination (Cap. 487, s. 52): treating someone differently in insurance is not unlawful if it was done “by reference to actuarial or other data from a source on which it was reasonable to rely”, and was reasonable given that data and other relevant factors. So an insurer needs a basis. If you think there was none, the Equal Opportunities Commission handles complaints under this law.',
          zh: '香港，殘疾歧視嘅法例（第 487 章第 52 條）：保險上差別對待一個人，如果係根據合理可靠嘅精算或者其他數據（“by reference to actuarial or other data from a source on which it was reasonable to rely”），而且按數據同其他相關因素嚟睇係合理，就唔算違法。即係保險公司要有根據。如果你覺得冇，平等機會委員會處理呢條法例嘅投訴。' },
        { label: 'official', src: 'hkfiGene',
          en: 'Hong Kong, genetic tests: the insurers’ own voluntary rules since June 2020 say members will “not require applicants to undertake genetic testing for underwriting purposes”. They may ask for some predictive results only above HK$5,000,000 of life cover or HK$1,000,000 of critical illness cover; for medical cover, “no predictive genetic test results will be asked regardless of the sum insured”. We found no Hong Kong law that bans it. An illness already diagnosed is different: if the form asks, tell.',
          zh: '香港，基因測試：保險業 2020 年 6 月起嘅自願守則話，會員公司唔會要求申請人做基因測試（“not require applicants to undertake genetic testing for underwriting purposes”）。人壽保額超過 HK$5,000,000 或者危疾保額超過 HK$1,000,000，先可以問某啲預測性測試結果；醫療保險就無論保額幾多都唔問（“no predictive genetic test results will be asked regardless of the sum insured”）。搵唔到香港法例禁止。已經確診嘅病就唔同：張表問到就要講。' },
        { label: 'market', src: 'aiaStep',
          en: 'Hong Kong, no health check when leaving a job, one insurer’s plan (AIA): a member of its group scheme can apply for a personal plan “Within 30 days prior to or after termination of their coverage”. No health check applies if the room type is “same as or lower than what the insured is entitled to” at work. An example, never a recommendation.',
          zh: '香港，離職嗰陣唔使驗身，一間保險公司嘅計劃（AIA）：團體計劃成員可以喺保障終止前後 30 日內申請個人計劃（“Within 30 days prior to or after termination of their coverage”）。病房級別同公司嗰份一樣或者低啲（“same as or lower than what the insured is entitled to”），就唔使健康審核。只係例子，唔係推介。' },
        { label: 'market', src: 'yfGap',
          en: 'Hong Kong, life cover with no health questions, one insurer’s plan (YF Life), for ages 18 to 65, up to HK$1,000,000: “no need to fill in any health questionnaire”. If death comes from an illness in year 1, it pays 30% of the premiums paid; in years 2, 3 and 4, 10%, 30% and 60% of the sum insured; from year 5, 100%. From year 2 it pays at least 120% of the premiums paid, with a lower amount for HIV or AIDS. For each HK$100,000 of cover, a man aged 56–60 pays HK$9,200 a year and a woman HK$7,800. Ending it early may give back “considerably less than the total premium paid”. An example, never a recommendation.',
          zh: '香港，唔問健康嘅人壽保險，一間保險公司嘅計劃（萬通保險），18 至 65 歲，最高 HK$1,000,000：唔使填健康問卷（“no need to fill in any health questionnaire”）。第 1 年因病過身，賠已繳保費嘅 30%；第 2、3、4 年賠保額嘅 10%、30%、60%；第 5 年起 100%。第 2 年起最少賠已繳保費嘅 120%，HIV 或者愛滋病就賠少啲。每 HK$100,000 保額，56–60 歲男士每年 HK$9,200，女士 HK$7,800。提早退保，攞返嘅錢可能遠少過已繳保費（“considerably less than the total premium paid”）。只係例子，唔係推介。' },
        { label: 'official', src: 'haFees',
          en: 'Hong Kong, public hospitals set fees by service, not by illness: since 1 January 2026, HK$300 a day for an acute general bed, HK$250 for a specialist clinic visit and HK$400 for accident and emergency, for eligible persons. Drugs are extra at clinics. Waivers and the yearly cap are in “What public cover already gives”.',
          zh: '香港，公立醫院按服務收費，唔係按你有咩病：2026 年 1 月 1 日起，符合資格人士急症普通病床每日 HK$300，專科門診 HK$250，急症室 HK$400。門診藥費另計。減免同每年上限，見「公共保障本身已經俾到啲乜」。' },
        { label: 'official', src: 'scIll',
          en: 'Alberta, how many people: in 2025, 695,600 adults (18.5%) said they had high blood pressure and 312,300 (8.3%) said they had diabetes. This table has no single figure for “any long-term illness”. Hong Kong’s survey is from 2023 and starts at age 15, so compare the two with care.',
          zh: 'Alberta，有幾多人：2025 年，695,600 個成年人（18.5%）話自己有高血壓，312,300 人（8.3%）話有糖尿病。呢個表冇「任何長期病」嘅單一數字。香港嘅調查係 2023 年，由 15 歲計起，所以比較要小心。' },
        { label: 'official', src: 'abActIll',
          en: 'Alberta, what you must tell, life or health: “every fact within the applicant’s or person’s knowledge that is material to the insurance” (Insurance Act ss. 652, 719). If you do not, the insurer can undo the contract. After 2 years in force it can do so only for fraud. The 2 years do not protect a misstated age, disability benefits inside a life policy, or a health or disability claim that began before they were up (ss. 653, 720).',
          zh: 'Alberta，要講啲乜，人壽同健康保險都一樣：你知道而又對份保險重要嘅每件事（“every fact within the applicant’s or person’s knowledge that is material to the insurance”，《保險法》第 652、719 條）。唔講，保險公司可以撤銷合約。生效滿 2 年之後，要有欺詐先撤銷得。有三樣唔受呢 2 年保護：報錯年齡、人壽保單入面嘅傷殘保障，同埋滿 2 年之前已經開始嘅健康或者傷殘索償（第 653、720 條）。' },
        { label: 'official', src: 'abActIll',
          en: 'Alberta, an illness you had before (s. 722): a health policy’s general clause against past illnesses cannot be used for a loss that starts after 2 years of continuous cover, or “if the disease or physical condition was disclosed in the application for the contract”, unless there was fraud. An illness the policy excludes by name stays excluded. So telling protects you. In a group plan, only wrong answers to “evidence of insurability specifically requested by the insurer” can undo your cover.',
          zh: 'Alberta，之前已經有嘅病（第 722 條）：健康保單入面一句籠統嘅「過往疾病不保」，除非有欺詐，唔可以用嚟拒絕連續受保滿 2 年之後先發生嘅損失，亦唔可以用喺申請時已經披露嘅病（“if the disease or physical condition was disclosed in the application for the contract”）。保單寫明病名剔走嘅，就一直唔保。所以講咗係保護你自己。團體計劃入面，只有保險公司特登問你攞嘅健康證明（“evidence of insurability specifically requested by the insurer”）答錯咗，先可以撤銷你嗰份。' },
        { label: 'official', src: 'gnda',
          en: 'Canada, genetic tests: the Genetic Non-Discrimination Act makes it a crime to require someone to take a genetic test, or “to disclose the results of a genetic test”, as a condition of a contract, or to turn away a person who “has refused to undergo a genetic test”. The most serious penalty is a fine of up to C$1,000,000, 5 years in prison, or both. It covers tests of DNA, RNA or chromosomes. Other questions about your health are still allowed.',
          zh: '加拿大，基因測試：《基因不歧視法》訂明，以做基因測試或者披露結果（“to disclose the results of a genetic test”）做簽約條件係刑事罪行，因為對方拒絕做測試（“has refused to undergo a genetic test”）而拒絕佢亦一樣。最高罰款 C$1,000,000、監禁 5 年，或者兩樣一齊。範圍係 DNA、RNA 同染色體測試。其他健康問題仍然可以問。' },
        { label: 'official', src: 'abNonGroup',
          en: 'Alberta, drug cover that takes everyone under 65: Non-Group Coverage plans “cover pre-existing health conditions”, and “no medical review is required”. C$63.50 a month for one person, C$118.00 for a family. It normally starts on “the first day of the fourth month after” the application arrives, so apply before you need it.',
          zh: 'Alberta，65 歲以下個個都收嘅藥物保障：Non-Group Coverage 保已有嘅疾病（“cover pre-existing health conditions”），唔使驗身（“no medical review is required”）。一個人每月 C$63.50，一個家庭 C$118.00。通常要收到申請之後第四個月嘅 1 號先生效（“the first day of the fourth month after”），所以要早啲申請。' },
        { label: 'official', src: 'ahcip',
          en: 'Alberta, the public health plan: registered residents get “full coverage for medically necessary physician services”, and standard hospital care, whatever illness they have. It does not pay for “prescription drugs provided in non-hospital settings”, which is the gap most people with a long-term illness feel first.',
          zh: 'Alberta，公共醫療計劃：登記咗嘅居民，無論有咩病，醫療上必需嘅醫生服務全數受保（“full coverage for medically necessary physician services”），標準住院亦包。唔包醫院以外嘅處方藥（“prescription drugs provided in non-hospital settings”），長期病患者好多時最先感受到嘅就係呢個窿。' },
        { label: 'market', src: 'clConv',
          en: 'Canada, keeping life cover from work, one insurer’s page (Canada Life): “You may be able to convert your group life insurance coverage to an individual policy”, in most cases “within the first 31 days after the reduction or loss of your group coverage and before the age of 65”. Ask whether health questions apply; one public employer’s plan that asks none is in “Cover through work”. An example, never a recommendation.',
          zh: '加拿大，留返公司嗰份人壽保障，一間保險公司嘅網頁（Canada Life）：或者可以將團體人壽轉做個人保單（“You may be able to convert your group life insurance coverage to an individual policy”），大多數情況要喺保障減少或者冇咗之後 31 日內、65 歲之前辦（“within the first 31 days after the reduction or loss of your group coverage and before the age of 65”）。要問清楚使唔使答健康問題；一個公營僱主唔使答嘅計劃，見「公司提供嘅保障」。只係例子，唔係推介。' },
        { label: 'market', src: 'pmGi',
          en: 'Canada, life cover with no health questions, one seller (PolicyMe, sold in Alberta too): C$5,000 to C$100,000, or up to C$50,000 over age 70. “No health questions or medical exams needed to be approved”. If you die of natural causes in the first 2 years, the insurer “will generally return the premiums paid” and not the full sum. The seller itself says this kind is “usually more expensive per dollar of coverage”. An example, never a recommendation.',
          zh: '加拿大，唔問健康嘅人壽保險，一個賣家（PolicyMe，Alberta 都有賣）：C$5,000 至 C$100,000，70 歲以上最多 C$50,000。唔使答健康問題，亦唔使驗身（“No health questions or medical exams needed to be approved”）。頭 2 年內自然原因過身，通常只係退返已繳保費（“will generally return the premiums paid”），唔係賠全數。賣家自己都話，呢類保險同樣保額通常貴啲（“usually more expensive per dollar of coverage”）。只係例子，唔係推介。' },
        { label: 'unverified',
          en: 'Hong Kong: how many people who apply for medical or life cover are refused, charged more or given an exclusion because of an illness. No official count found. Searched 2026-12-25.',
          zh: '香港：申請醫療或者人壽保險嘅人，有幾多因為有病俾人拒絕、加保費或者剔走某個病。搵唔到官方統計。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many people are refused life, disability or health cover because of an illness, and how many policies are undone for something left off the form. No official count found. Searched 2026-12-25.',
          zh: 'Alberta：有幾多人因為有病買唔到人壽、傷殘或者健康保險，又有幾多保單因為張表漏咗嘢而俾人撤銷。搵唔到官方統計。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-a-claim-is-refused', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('hkfiCode'), src('icb'), src('icbPower'), src('icbAr'), src('vhisTpl'), src('hkSct'), src('hkDc'), src('hkCap347'), src('abInsComp'), src('abFprDeny'), src('abActDeny'), src('abActClaim'), src('olhiProc'), src('olhiFaq'), src('olhiAr'), src('abCourt')],
      en: {
        title: 'When a claim is refused',
        q: 'The insurer has said no. Who can look at it again, what does it cost, and how long does the family have?',
        gist: 'A refusal is not the last word. Ask for the reason in writing, and write down the deadline the same day. Then go in order: the insurer’s own complaint officer, the free complaint body, and a court if you must. The time limit for court can keep running while you complain. Amounts change. Education, never advice; for a legal question, ask a lawyer.',
        body: [
          'A refusal is not the last word. It is one company’s reading of one contract. Someone else can read it again, and in both places the first two readings are free: the insurer’s own complaint officer, then an outside complaint body.',
          'Start with paper. Ask for the reason in writing, and ask which clause of the policy it rests on. Keep the letter and its envelope or email, because the date matters. Then put the clause beside what happened. If the reason is a missing document, send it. If it is a medical word, ask your doctor to answer that exact word in a letter.',
          'Next, complain to the insurer and ask for its final decision in writing. This step can feel pointless, but it opens the next door: the complaint body in each place will not start without that final letter.',
          'Then the free complaint body. In Hong Kong it can order a member insurer to pay, and you may still go to court if you disagree. In Canada it can only recommend. Neither takes a case that is already in court, so think about the order before you file anything. In Hong Kong it does not take group policies from work.',
          'Watch two clocks, not one. The complaint body has its own deadline or can turn away an old case. The court has a separate one, set by law, and it may have started before the refusal. In Alberta the insurer must tell most people in writing what that limit is. Small claims courts exist in both places for smaller sums.',
          'What this means for you: ask for the reason in writing, and write down the deadline the same day. Keep one folder with the policy, the application form, the claim form, the letters and a note of every call. Use the free steps first, but do not let the court’s time limit pass while you wait. Amounts change, so check the official page. Education, never advice; for a legal question, ask a lawyer.'
        ],
        deeper: [
          'William Felstiner, Richard Abel and Austin Sarat described in 1980 how a loss becomes a dispute in three steps: naming it, blaming someone, and claiming. Most losses drop out along the way. A refusal letter is where many families stop, so the figures count only those who went on.',
          'Marc Galanter asked in 1974 why the side with more tends to come out ahead in court. One answer is practice. An insurer handles claims every day and can plan for the next case; a family may do it once. Free complaint bodies, plain forms and written reasons narrow that gap. So does a tidy folder.',
          'Why can one body bind and the other not? Hong Kong’s insurers agreed, by joining the bureau, to accept its panel’s decisions. The panel may look past the strict wording when the result would be unfair. Canada’s service relies on persuasion, and on naming any insurer that says no.',
          'The sum decides the court. The smallest court in Hong Kong keeps lawyers out of the hearing on both sides, which helps a family facing a company. You may drop the part of the claim above its limit to stay there, but you cannot split one claim into several. A larger sum goes to a higher court, where a lawyer’s help matters more and losing can cost more.',
          'Where to read on: for the causes, see “Why claims are refused”. For an answer left off the form, see “When you already have an illness”. For plans from an employer, see “Cover through work”. For a claim after a death, see “Finding and claiming a policy after a death”. Suing, legal aid and finding a lawyer belong to OpenLaw.'
        ]
      },
      zh: {
        title: '索償俾人拒絕',
        q: '保險公司話唔賠。仲有邊個可以再睇一次？要幾多錢？屋企人有幾多時間？',
        gist: '拒賠唔係最後一句。叫佢書面講原因，即日寫低限期。跟住順住次序行：保險公司自己嘅投訴主任、免費嘅投訴機構，真係要先至上法庭。你投訴緊嗰陣，上法庭嘅時限可能照樣計緊。金額會變。教育，唔係建議；法律問題要問律師。',
        body: [
          '拒賠唔係最後一句。嗰個只係一間公司對一份合約嘅理解。其他人可以再睇一次，而兩地頭兩次都係免費：先係保險公司自己嘅投訴主任，跟住係外面嘅投訴機構。',
          '由文件開始。叫佢書面講原因，再問係根據保單邊一條。封信連信封或者電郵都要留低，因為日期好重要。然後將嗰條條款同發生咗嘅事並排睇。如果話欠文件，就補交。如果爭緊一個醫學字眼，請醫生寫信，正正答返嗰個字。',
          '跟住向保險公司投訴，要佢書面俾最終決定。呢步睇落好似多餘，但下一道門要靠佢開：兩地嘅投訴機構，冇呢封最終信都唔會開始處理。',
          '之後先到免費嘅投訴機構。喺香港，佢可以裁定會員保險公司要賠，而你唔同意仍然可以上法庭。喺加拿大，佢只可以建議。已經上咗法庭嘅個案，兩邊都唔會接，所以入稟之前要諗清楚次序。香港嗰間唔處理公司嘅團體保單。',
          '要睇住兩個鐘，唔係一個。投訴機構有自己嘅限期，或者可以唔接太舊嘅個案。法庭另外有一個，由法律定，而且可能喺拒賠之前已經開始計。喺 Alberta，保險公司要書面話俾大部分人知個時限係點。細額嘅索償，兩地都有專門嘅法庭。',
          '對你嘅意思：叫佢書面講原因，即日寫低限期。用一個文件夾放齊保單、投保申請表、索償表、來往信件，同每次通話嘅紀錄。先用免費嘅步驟，但唔好等到過咗上法庭嘅時限。金額會變，要睇官方網頁。教育，唔係建議；法律問題要問律師。'
        ],
        deeper: [
          'William Felstiner、Richard Abel 同 Austin Sarat 喺 1980 年講過，一個損失點樣變成一場爭議，有三步：認得出、搵到邊個要負責、開口追討。大部分損失喺中途就冇咗下文。好多家庭收到拒賠信就停咗，所以啲數字只係計到繼續行落去嘅人。',
          'Marc Galanter 喺 1974 年問，點解上到法庭，有本錢嗰邊往往佔上風。其中一個答案係熟手。保險公司日日處理索償，可以為下一單預先打算；一個家庭可能一世先做一次。免費嘅投訴機構、淺白嘅表格同書面原因，可以拉近呢個距離。一個齊整嘅文件夾都得。',
          '點解一間機構有約束力，另一間冇？香港嘅保險公司加入投訴局，就係同意接受佢個委員會嘅裁決。如果照字面解釋會唔公平，委員會可以睇闊啲。加拿大嗰間靠游說，同埋公開唔肯接受建議嘅公司個名。',
          '去邊個法庭，睇金額。香港最細額嗰個，雙方都唔可以有律師出庭，對住一間公司嘅家庭會有利啲。你可以放棄超出上限嘅部分留喺嗰度，但唔可以將一宗索償拆開幾宗。金額大啲就要去高一級嘅法庭，律師嘅幫助更加重要，輸咗亦可能蝕得更多。',
          '想再睇：原因，見「Claim 點解會被拒？」。張表漏咗嘢，見「本身已經有病」。僱主嘅計劃，見「公司提供嘅保障」。有人過身之後嘅索償，見「有人過身之後：點樣搵保單同索償」。打官司、法律援助同搵律師，屬於 OpenLaw。'
        ]
      },
      figures: [
        { label: 'official', src: 'hkfiCode',
          en: 'Hong Kong, what the insurer should tell you, in the insurers’ own Code of Conduct: if a claim is rejected it should “advise the claimant of the grounds, in general terms at least, for this rejection” (clause 29). Its complaint process should be free, have a complaints officer, and see that you are “advised in writing of the outcome of the complaint” (clause 48). It should not refuse over a fact you “could not reasonably have been expected to disclose” (clause 24). This is the industry’s code, not a law, and its page says it may be updated.',
          zh: '香港，保險公司應該話你知啲乜，保險業自己嘅《承保商專業守則》咁寫：拒賠嘅話，最少要講個大概原因（“advise the claimant of the grounds, in general terms at least, for this rejection”，第 29 條）。投訴程序應該免費、有投訴主任，並且書面話你知結果（“advised in writing of the outcome of the complaint”，第 48 條）。如果嗰件事按理你唔會知道要講（“could not reasonably have been expected to disclose”），就唔應該因此拒賠（第 24 條）。呢份係行業守則，唔係法例，網頁亦話可能會更新。' },
        { label: 'official', src: 'icb',
          en: 'Hong Kong, the Insurance Complaints Bureau: free, for personal policies, for disputes up to HK$1,500,000. Complain within 6 months of being told the insurer’s final decision. It takes only “complaints which the insurer has made its final decision”, and none that are “subject to or have completed legal proceedings or arbitration”. A case takes about 4 to 6 months. Group policies from work are outside it. An agent’s misconduct goes to the Insurance Authority, not here.',
          zh: '香港，保險投訴局：免費，處理個人保單，爭議金額上限 HK$1,500,000。收到保險公司最終決定通知之後 6 個月內要投訴。佢只接保險公司已經有最終決定嘅投訴（“complaints which the insurer has made its final decision”），已經入咗法律程序或者仲裁嘅就唔接（“subject to or have completed legal proceedings or arbitration”）。一宗大約要 4 至 6 個月。公司嘅團體保單唔包。代理操守問題要搵保險業監管局，唔係呢度。' },
        { label: 'official', src: 'icbPower',
          en: 'Hong Kong, how the bureau’s panel decides: the policy’s words come first, unless the panel thinks they give a result that is unfair and unreasonable to you. Its members let it “to look beyond the strict interpretation of policy terms”. It is not bound by its own earlier decisions, so a past case is a guide and not a promise.',
          zh: '香港，投訴局個委員會點樣決定：先睇保單字眼，除非委員會認為結果對你唔公平、唔合理。會員公司容許佢睇得闊過條款嘅字面解釋（“to look beyond the strict interpretation of policy terms”）。佢唔受自己以前嘅裁決約束，所以舊個案係參考，唔係保證。' },
        { label: 'official', src: 'icbAr',
          en: 'Hong Kong, whom the decision binds: “Its decisions are binding on ICB Member Insurers only”. “Complainants retain full legal rights”, so you may still go to court. Of 447 claim complaints closed in 2025, 113 were settled and the panel ruled for the complainant in 11 of the 56 it decided: 124 people were paid, about 28 in every 100 (computed by OpenInsurance). These are people who complained, not everyone who was refused.',
          zh: '香港，裁決約束邊個：只係約束會員保險公司（“Its decisions are binding on ICB Member Insurers only”）。投訴人保留所有法律權利（“Complainants retain full legal rights”），仍然可以上法庭。2025 年完結嘅 447 宗索償投訴，113 宗和解；委員會裁決嘅 56 宗之中，11 宗投訴人得直：合共 124 人收到錢，每 100 宗大約 28 宗（OpenInsurance 計算）。呢啲係有去投訴嘅人，唔係所有俾人拒絕嘅人。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, the government’s standard medical plan (VHIS template): the insurer must give you at least 90 days after leaving hospital, or after the treatment, to send in a claim. You cannot sue in the first days after it has all your proof, a wait it may set at up to 60 days. A dispute “may (but is not obliged to) be referred to any form of alternative dispute resolution”, such as mediation, and each side pays its own costs for that. Other policies have their own terms.',
          zh: '香港，政府標準醫療計劃（自願醫保範本）：出院或者完成治療之後，保險公司最少要俾你 90 日交索償。佢收齊證明之後嘅頭一段日子你唔可以起訴，呢段等候期最長 60 日。有爭議可以但唔一定要用調解之類嘅方法（“may (but is not obliged to) be referred to any form of alternative dispute resolution”），費用各自負責。其他保單有自己嘅條款。' },
        { label: 'official', src: 'hkSct',
          en: 'Hong Kong, the Small Claims Tribunal: money claims up to HK$75,000. “No legal representation is allowed”, for you or the insurer. You may ask a lawyer for advice first, but that cost “will not be recoverable even if you win the case”. You may give up the part above the limit, but not split a claim. There is a filing fee, and it can take months.',
          zh: '香港，小額錢債審裁處：處理 HK$75,000 或以下嘅金錢申索。雙方都唔可以由律師代表出庭（“No legal representation is allowed”）。你可以事先搵律師俾意見，但嗰筆費用贏咗都攞唔返（“will not be recoverable even if you win the case”）。可以放棄超出上限嘅部分，但唔可以拆開幾宗。要交入稟費，亦可能要幾個月。' },
        { label: 'official', src: 'hkDc',
          en: 'Hong Kong, the District Court: contract claims over HK$75,000 and up to HK$3 million. Above that, the High Court. Lawyers may appear in both, and the loser may have to pay part of the other side’s costs, so ask a lawyer first.',
          zh: '香港，區域法院：超過 HK$75,000 至 HK$3 million（300 萬港元）嘅合約申索。再高就去高等法院。兩個法院都可以有律師出庭，輸咗可能要付對方部分訟費，所以要先問律師。' },
        { label: 'official', src: 'hkCap347',
          en: 'Hong Kong, the court’s clock (Cap. 347 s. 4): a case on a simple contract “shall not be brought after the expiration of 6 years from the date on which the cause of action accrued”. When that date is can be argued, and the policy may set shorter steps. We found nothing on the bureau’s pages saying that a complaint stops this clock.',
          zh: '香港，法庭嘅時限（第 347 章第 4 條）：簡單合約嘅訴訟，由訴訟因由產生起計滿 6 年就唔可以再提出（“shall not be brought after the expiration of 6 years from the date on which the cause of action accrued”）。邊日開始計可以有爭拗，保單亦可能有更短嘅步驟。我哋喺投訴局嘅網頁搵唔到話投訴會令呢個時限停低。' },
        { label: 'official', src: 'abInsComp',
          en: 'Alberta, the first steps: the adjuster, then the claims manager, then the complaint officer; “all insurers are required to have an ombudsperson”, and the province keeps the list. The free ombudservices “do not have the ability to order settlement of a claim”. The Superintendent of Insurance takes concerns about how a company behaves, and the Alberta Insurance Council those about an agent, broker or adjuster, but these offices “do not formally arbitrate or settle claims”.',
          zh: 'Alberta，頭幾步：先搵理賠員，再搵佢上司，然後搵投訴主任；所有保險公司都要有一位（“all insurers are required to have an ombudsperson”），名單由省政府保存。免費嘅申訴服務冇權命令公司賠錢（“do not have the ability to order settlement of a claim”）。公司嘅行為有問題，搵保險監理官（Superintendent of Insurance）；代理、經紀或者理賠員有問題，搵 Alberta Insurance Council。不過呢啲部門唔會正式仲裁或者解決索償（“do not formally arbitrate or settle claims”）。' },
        { label: 'official', src: 'abFprDeny',
          en: 'Alberta, the letter you are owed (Fair Practices Regulation s. 5.3): the insurer must tell you the time limit for suing in writing, “within 5 business days from the date the claimant’s claim is denied”, and within 60 days of your notice of claim if it is still not settled. If it does not, a court may “order that the applicable limitation period be extended”. No letter is owed if it knows you have a lawyer, or for a group health claim that is not about disability.',
          zh: 'Alberta，佢欠你嘅一封信（Fair Practices Regulation 第 5.3 條）：拒賠後 5 個工作天內（“within 5 business days from the date the claimant’s claim is denied”），保險公司要書面話你知起訴時限；如果由你通知索償起 60 日仲未解決，亦要通知。佢冇做，法庭可以延長時限（“order that the applicable limitation period be extended”）。如果佢知道你有律師，或者係傷殘以外嘅團體健康索償，就唔使發呢封信。' },
        { label: 'official', src: 'abActDeny',
          en: 'Alberta, the court’s clock when nobody has died (Insurance Act ss. 677, 708): 2 years from when you “knew or ought to have known of the first instance of the loss or occurrence”. That is the loss, not the refusal. For benefits paid month by month that then stop, you have until at least “2 years after the date the next payment would have been payable”.',
          zh: 'Alberta，冇人過身嘅索償，法庭嘅時限（《保險法》第 677、708 條）：由你知道或者應該知道第一次損失起計 2 年（“knew or ought to have known of the first instance of the loss or occurrence”）。係由損失計，唔係由拒賠計。如果係按月賠、後來停咗，最少有到下一期本來應付日之後 2 年（“2 years after the date the next payment would have been payable”）。' },
        { label: 'official', src: 'abActClaim',
          en: 'Alberta, the court’s clock after a death (s. 677): the earlier of 2 years after the proof was sent in and 6 years after the death. “Finding and claiming a policy after a death” has the details.',
          zh: 'Alberta，有人過身之後，法庭嘅時限（第 677 條）：交證據後 2 年，或者過身後 6 年，以較早嗰個為準。詳情見「有人過身之後：點樣搵保單同索償」。' },
        { label: 'official', src: 'abActDeny',
          en: 'Alberta, sent in late? For a personal health or disability policy (s. 705), proof is due within 90 days, but lateness does not end the claim if it was sent as soon as reasonably possible, no later than 1 year, and you can show why. The insurer must pay within 60 days of getting proof, sooner for lost income. For a group plan, a member may “in his or her own name, enforce a right” under it (ss. 671, 735).',
          zh: 'Alberta，遲咗交？個人健康或者傷殘保單（第 705 條），證明要喺 90 日內交，但如果你盡快交、唔遲過 1 年，又講得出原因，遲交本身唔會令索償失效。保險公司收到證明後 60 日內要賠，收入損失就更快。團體計劃嘅成員，可以用自己個名追討權利（“in his or her own name, enforce a right”，第 671、735 條）。' },
        { label: 'official', src: 'olhiProc',
          en: 'Canada, OLHI, the ombudservice for life and health insurance: “You must have a final position letter from your insurer”. It aims to finish a review within 120 days, and an officer’s investigation in 45. It does not take a plan the insurer “only administers on behalf of the employer”, a case already in court, or one where you have accepted the insurer’s offer. It may turn away a case that is too old.',
          zh: '加拿大，人壽及健康保險申訴服務 OLHI：一定要有保險公司嘅最終立場信（“You must have a final position letter from your insurer”）。目標係 120 日內完成審閱，如果要主任調查，目標 45 日。保險公司只係代僱主打理嘅計劃（“only administers on behalf of the employer”）、已經上咗法庭嘅，或者你已經接受咗保險公司提議嘅，佢都唔接。太舊嘅個案亦可能唔接。' },
        { label: 'official', src: 'olhiFaq',
          en: 'Canada, what OLHI’s answer is worth: “Our settlement recommendations are voluntary”, so neither side has to accept. It is free. You and the insurer are asked to “sign an agreement suspending the limitation period while OLHI reviews your complaint”. Until that is signed, assume the clock is running.',
          zh: '加拿大，OLHI 嘅答案有幾大效力：和解建議係自願（“Our settlement recommendations are voluntary”），雙方都可以唔接受。服務免費。佢會請你同保險公司簽一份協議，審閱期間暫停計算時限（“sign an agreement suspending the limitation period while OLHI reviews your complaint”）。未簽之前，當個時限照計。' },
        { label: 'official', src: 'olhiAr',
          en: 'Canada, how many go there: OLHI reviewed 486 complaints in the year ended 31 Mar 2026, 317 of them about a claim. At its last stage it makes a recommendation and names any insurer that refuses; its report says “Insurers have always accepted SAO recommendations” (SAO is its senior officer). It does not say how many complaints ended with money paid.',
          zh: '加拿大，有幾多人去到：截至 2026 年 3 月 31 日嘅年度，OLHI 審閱咗 486 宗投訴，317 宗關於索償。去到最後一步，佢會提出建議，並公開唔接受嘅公司個名；年報話保險公司一直都接受（“Insurers have always accepted SAO recommendations”，SAO 係佢嘅高級主任）。年報冇講有幾多宗最後有錢賠。' },
        { label: 'official', src: 'abCourt',
          en: 'Alberta, the Court of Justice: civil claims up to C$100,000. Filing costs C$100 for a claim up to C$7,500 and C$200 above that; you may apply to have it waived. You may drop the part above the limit; otherwise the Court of King’s Bench. For suing your own insurer after an accident, this page says “generally the time limit is one year”, shorter than the 2 years in the Insurance Act today. Do not guess: act by the earlier date and ask a lawyer.',
          zh: 'Alberta，Court of Justice：處理 C$100,000 或以下嘅民事申索。申索 C$7,500 或以下，入稟費 C$100，以上就 C$200，可以申請豁免。可以放棄超出上限嘅部分，唔係就去 Court of King’s Bench。意外之後告自己嘅保險公司，呢頁話時限一般係一年（“generally the time limit is one year”），短過而家《保險法》嘅 2 年。唔好估：以較早嗰日為準，再問律師。' },
        { label: 'unverified',
          en: 'Hong Kong: how many refusals an insurer reverses when asked again, how many families stop at the first letter, and how many sue. No official count found, and the Insurance Authority’s site refuses automated reading, so ask it directly. Searched 2026-12-25.',
          zh: '香港：再問一次之後，保險公司改變決定嘅有幾多；有幾多家庭收到第一封信就停低；又有幾多人上法庭。搵唔到官方統計；保險業監管局網站拒絕自動讀取，所以要直接問佢。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many claims are refused, how many refusals are reversed after a complaint, and how many people never get the letter about the time limit. No official count found. Searched 2026-12-25.',
          zh: 'Alberta：有幾多索償俾人拒絕，投訴之後改變決定嘅有幾多，又有幾多人從來冇收過嗰封講時限嘅信。搵唔到官方統計。2026-12-25 查過。' }
      ]
    },

    {
      id: 'reading-a-policy-before-you-sign', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('ifecLife'), src('vhisTpl'), src('hkfiCode'), src('icbAr'), src('abFprRead'), src('abActRead'), src('fcacHow')],
      en: {
        title: 'Reading a policy before you sign',
        q: 'The policy is long and the family is busy. Which pages decide what is paid, and how long is there to change your mind?',
        gist: 'You do not have to read every page with the same care. Read the page with your names and amounts, then what is covered, what is not, what the words mean, and how to claim. Read it inside the cooling-off period, while you can still cancel. Get promises in writing. Amounts change. Education, never advice.',
        body: [
          'You do not have to read every page with the same care. A few pages decide almost everything. Ask for the full policy wording before you sign, not only the brochure. A brochure helps to sell; the policy is what a claim is measured against.',
          'Read in this order. First the schedule: the page with your names, the amounts, the dates and the premium. Then the benefits: what is paid, and when. Then the exclusions: what is never paid. Then the definitions, because an everyday word can have a narrower meaning there. Last, how to claim and by when.',
          'Test it with one real event. Pick something your family fears, such as a stay in hospital. Follow it through the pages with a pencil: is it a benefit, does an exclusion take it out, what does each defined word require, is there a waiting time, what papers are needed? Where you get stuck is your question for the insurer.',
          'Get promises in writing. If the seller says “that is covered”, ask which clause says so, and ask for the answer by email. If a promise matters to you and is not in the policy, ask the insurer to add it in writing before the time to cancel runs out.',
          'Check your own answers too. The application form can be part of the contract. Read the copy that comes with the policy, even if someone else filled it in for you. If an answer is wrong, tell the insurer in writing at once.',
          'What this means for you: read it inside the cooling-off period, and put the last day to cancel in your calendar on the day it arrives. Get promises in writing. Do not cancel old cover before the replacement has started. Keep the policy, the application and the emails together, and tell your family where they are. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'Yannis Bakos, Florencia Marotta-Wurgler and David Trossen followed what visitors to software shops did online, and reported in 2014 that only one or two shoppers in every thousand opened the licence terms. That was software, not insurance. Still, if you have never read a policy, you are normal, not careless.',
          'Omri Ben-Shahar and Carl Schneider argued in 2011 that making companies disclose more often fails, because people cannot read, understand and use it all. That is why this page gives you a short order to read in, and one event to test, and not the advice to “read everything”.',
          'Why does the wording matter so much? A claim is decided by comparing what happened with the words. The seller’s explanation, the advertisement and what you believed may all help in a dispute, but the words come first.',
          'Questions worth asking in writing: Which clause pays for this event? Which exclusions apply to me by name? Which words are defined more narrowly than usual? What can the insurer change later, and what can it not? When does cover start, and is there a waiting time? What must I send, and by when?',
          'Where to read on: for exclusions and waiting periods, see “The fine print in medical insurance”. For illness definitions, see “The definition trap in critical illness cover”. For the health questions, see “When you already have an illness”. For the causes of refusals, see “Why claims are refused”, and for what to do next, “When a claim is refused”. What a contract means in law belongs to OpenLaw.'
        ]
      },
      zh: {
        title: '簽之前點樣睇一份保單',
        q: '份保單好長，屋企人又忙。邊幾頁決定賠幾多？仲有幾多時間改變主意？',
        gist: '唔使每一頁都用同一樣咁多心機睇。先睇有你哋個名同金額嗰頁，跟住睇包啲乜、唔包啲乜、啲字點解、點樣索償。冷靜期內睇晒佢，趁仲可以取消。承諾要寫低。金額會變。教育，唔係建議。',
        body: [
          '唔使每一頁都用同一樣咁多心機睇。幾頁紙已經決定咗差唔多所有嘢。簽之前要攞完整嘅保單條款，唔好淨係睇小冊子。小冊子係幫手賣嘢；索償嗰陣，對照嘅係保單。',
          '跟呢個次序睇。先睇附表：有你哋個名、金額、日期同保費嗰頁。跟住睇保障：賠啲乜、幾時賠。再睇不保事項：啲乜永遠唔賠。然後睇釋義，因為日常嘅字喺嗰度可能窄好多。最後睇點樣索償、幾時之前要交。',
          '用一件真事試一次。揀一件屋企人擔心嘅事，例如入醫院。攞支鉛筆，逐頁跟住佢行：係咪保障範圍？有冇不保事項剔走佢？每個有釋義嘅字要求啲乜？有冇等候期？要咩文件？喺邊度卡住，嗰度就係你要問保險公司嘅問題。',
          '承諾要寫低。賣嘅人話「呢樣有得賠」，就問佢邊一條條款咁講，再請佢用電郵答你。如果個承諾對你好重要，但保單冇寫，就要喺取消期限之前請保險公司書面加返落去。',
          '自己嘅答案都要檢查。投保申請表可以係合約一部分。保單附住嗰份副本要睇一次，就算係人哋幫你填都要。有答案錯咗，即刻書面話保險公司知。',
          '對你嘅意思：冷靜期內睇晒佢，收到保單嗰日就將最後可以取消嘅日子寫入日曆。承諾要寫低。新保障未開始之前，唔好取消舊保障。保單、申請表同電郵放埋一齊，話屋企人知擺喺邊。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          'Yannis Bakos、Florencia Marotta-Wurgler 同 David Trossen 追蹤過網上軟件店嘅訪客，2014 年發表結果：每一千個人，只有一兩個打開過使用條款。嗰個係軟件，唔係保險。不過，如果你從來冇睇過自己份保單，你係正常，唔係大意。',
          'Omri Ben-Shahar 同 Carl Schneider 喺 2011 年指出，強制公司披露更多資料，好多時都冇用，因為冇人可以全部睇完、睇明，再用得著。所以呢頁俾你一個短嘅次序同一件事去試，而唔係叫你「全部睇晒」。',
          '點解啲字眼咁重要？索償就係將發生咗嘅事同啲字對照。賣嘅人點解釋、廣告點講、你以為係點，有爭議嗰陣可能都有幫助，但係先睇字眼。',
          '值得書面問嘅問題：邊一條會賠呢件事？有邊啲不保事項係寫明針對我？邊啲字嘅釋義窄過平時？保險公司之後可以改啲乜，唔可以改啲乜？保障幾時開始，有冇等候期？我要交啲乜，幾時之前交？',
          '想再睇：不保事項同等候期，見「醫療保險嘅細字」。疾病定義，見「危疾保險嘅定義陷阱」。健康問題，見「本身已經有病」。拒賠嘅原因，見「Claim 點解會被拒？」；之後點做，見「索償俾人拒絕」。合約喺法律上點解，屬於 OpenLaw。'
        ]
      },
      figures: [
        { label: 'official', src: 'ifecLife',
          en: 'Hong Kong, the time to change your mind: new life policies must come with a cooling-off period of 21 days after the policy is delivered, or after a notice is issued to you or your representative, “whichever is the earlier”. Cancel in writing within it for a full refund of premiums, “subject to a market value adjustment where applicable”, so for some savings or investment policies less may come back. The same page says: “Make sure you know what is and is not covered”. This is the Investor and Financial Education Council’s summary; the Insurance Authority’s own guideline refuses automated reading.',
          zh: '香港，改變主意嘅時間：新嘅人壽保單一定要有冷靜期，由保單送到，或者通知書發俾你或者你代表之後起計 21 日，以較早嗰個為準（“whichever is the earlier”）。期內書面取消，可以攞返全部保費，但可能要扣市值調整（“subject to a market value adjustment where applicable”），所以有啲儲蓄或者投資保單攞返嘅會少啲。同一頁仲提你要清楚包啲乜、唔包啲乜（“Make sure you know what is and is not covered”）。呢個係投資者及理財教育委員會嘅摘要；保險業監管局自己嘅指引拒絕自動讀取。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, the cooling-off clause in the government’s standard medical plan (VHIS template): at least 21 days, not counting the day of delivery. The insurer must receive your signed request within that time, with the original policy returned. The whole premium comes back, but “no refund can be made if a benefit payment has been made, is to be made or impending”. It does not apply at renewal.',
          zh: '香港，政府標準醫療計劃（自願醫保範本）嘅冷靜期條款：最少 21 日，送到嗰日唔計。保險公司要喺期內收到你簽咗名嘅要求，連保單正本交回。保費全數退回，但如果已經賠過、將會賠或者就快賠，就冇得退（“no refund can be made if a benefit payment has been made, is to be made or impending”）。續保嗰陣唔適用。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, a worked example of where things are, in the same template: claims are in Part 5, benefits in Part 6, general exclusions in Part 7 and definitions in Part 8; your own details are in the policy schedule. A word with a capital letter has the meaning given in Part 8. “Headings are for convenience only”, so read the clause, not its title. Other policies are laid out in their own way.',
          zh: '香港，用同一份範本做例子，睇吓啲嘢喺邊：索償喺第 5 部分，保障喺第 6 部分，一般不保事項喺第 7 部分，釋義喺第 8 部分；你自己嘅資料喺保單附表。英文版入面大寫字頭嘅字，意思跟第 8 部分。標題只係方便查閱（“Headings are for convenience only”），所以要睇條文，唔好淨係睇標題。其他保單有自己嘅編排。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, if this plan contradicts itself: the English and Chinese versions are both official, and “Any inconsistency shall be interpreted in favour of the Policy Holder”. That is written into this template. Do not assume another policy says the same: look for its clause on language.',
          zh: '香港，如果呢個計劃自己前後矛盾：中文版同英文版都係正式版本，有出入就以對保單持有人有利嘅方式解釋（“Any inconsistency shall be interpreted in favour of the Policy Holder”）。呢條係寫喺呢份範本入面。唔好以為其他保單一樣：要搵返佢自己講語言版本嗰條。' },
        { label: 'official', src: 'hkfiCode',
          en: 'Hong Kong, how a policy should be written, in the insurers’ own Code of Conduct: so far as possible, “simply and in plain language” (clause 14). So it is fair to ask an insurer to explain a clause in plain words, in writing. This is the industry’s code, not a law.',
          zh: '香港，保單應該點寫，保險業自己嘅《承保商專業守則》咁講：盡可能簡單、用淺白文字（“simply and in plain language”，第 14 條）。所以請保險公司用淺白嘅字書面解釋一條條款，係合理要求。呢份係行業守則，唔係法例。' },
        { label: 'official', src: 'icbAr',
          en: 'Hong Kong, why the wording matters: of 447 claim complaints the Insurance Complaints Bureau closed in 2025, 244 were about how the policy terms applied, about 55 in every 100 (computed by OpenInsurance). Another 76 were about an excluded item. These are complaints that reached the bureau, not all claims.',
          zh: '香港，點解字眼咁重要：保險投訴局 2025 年完結嘅 447 宗索償投訴，244 宗係關於保單條款點樣應用，每 100 宗大約 55 宗（OpenInsurance 計算）。另外 76 宗關於不保事項。呢啲係去到投訴局嘅個案，唔係所有索償。' },
        { label: 'official', src: 'abFprRead',
          en: 'Alberta, the time to change your mind (Fair Practices Regulation s. 5): 10 days after you receive a life or accident and sickness policy, or “within any longer period specified in the contract”. You get “a refund of the whole premium”. It does not cover segregated funds, annuities, or travel insurance for a term of less than 190 days.',
          zh: 'Alberta，改變主意嘅時間（Fair Practices Regulation 第 5 條）：收到人壽或者意外及疾病保單之後 10 日內，如果合約寫明更長就跟合約（“within any longer period specified in the contract”）。保費全數退回（“a refund of the whole premium”）。分隔基金、年金，同埋保障期短過 190 日嘅旅遊保險都唔包。' },
        { label: 'official', src: 'abActRead',
          en: 'Alberta, what the policy must tell you (Insurance Act ss. 643, 700; not group plans): who is insured, the amount or how it is worked out, and “the conditions under which it becomes payable”; the premium and any period of grace; and how lapsed cover can be reinstated. If it limits your right to choose who is paid, the front page must say so “in conspicuous bold type”.',
          zh: 'Alberta，保單一定要寫明啲乜（《保險法》第 643、700 條；團體計劃除外）：保邊個、金額或者點樣計、喺咩情況下先會賠（“the conditions under which it becomes payable”）；保費同有冇寬限期；斷咗之後點樣復效。如果佢限制你揀邊個收錢，封面頁一定要用顯眼粗體寫明（“in conspicuous bold type”）。' },
        { label: 'official', src: 'abActRead',
          en: 'Alberta, why a spoken promise is not enough (ss. 642, 699, 705): the application, the policy, what was attached to it and “any amendment to the contract agreed on in writing after the policy is issued” together “constitute the entire contract”. For personal accident and sickness cover the policy must also say that “no agent has authority to change the contract or waive any of its provisions”. The insurer must give you the policy and a copy of your application. A seller may not “make a false or misleading statement” (s. 509).',
          zh: 'Alberta，點解口頭承諾唔夠（第 642、699、705 條）：申請表、保單、附件，同埋保單發出之後書面同意嘅修改（“any amendment to the contract agreed on in writing after the policy is issued”），加埋就係成份合約（“constitute the entire contract”）。個人意外及疾病保單仲要寫明，代理冇權改合約或者豁免任何條款（“no agent has authority to change the contract or waive any of its provisions”）。保險公司一定要俾你保單同申請表副本。賣嘅人唔可以作出虛假或者誤導嘅陳述（“make a false or misleading statement”，第 509 條）。' },
        { label: 'official', src: 'fcacHow',
          en: 'Canada, the federal consumer agency’s starting point: “An insurance policy is a legal contract between you” and the insurer. It sets out which risks are covered, when the insurer pays and how much. “Ask questions about anything you don\'t understand”.',
          zh: '加拿大，聯邦金融消費者局（FCAC）嘅起點：保單係你同保險公司之間嘅法律合約（“An insurance policy is a legal contract between you”），寫明保啲咩風險、幾時賠、賠幾多。有唔明就要問（“Ask questions about anything you don\'t understand”）。' },
        { label: 'unverified',
          en: 'Hong Kong: how many people read their policy, how many cancel inside the cooling-off period, and whether a seller must hand over the full wording before you sign. We found no readable official answer, and the Insurance Authority’s site refuses automated reading, so ask for the wording. Searched 2026-12-25.',
          zh: '香港：有幾多人睇過自己份保單、有幾多人喺冷靜期內取消，又賣嘅人係咪一定要喺你簽之前俾齊條款你睇。搵唔到讀得到嘅官方答案；保險業監管局網站拒絕自動讀取，所以要自己開口攞條款。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many people read their policy, and how many use the right to rescind. No official count found. Searched 2026-12-25.',
          zh: 'Alberta：有幾多人睇過自己份保單，又有幾多人用過撤銷合約嘅權利。搵唔到官方統計。2026-12-25 查過。' }
      ]
    },

    {
      id: 'checking-your-cover-each-year', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('vhisTpl'), src('hkfiCode'), src('ifecTips'), src('ifecFive'), src('abActYear'), src('fcacLife'), src('fcacGet')],
      en: {
        title: 'Checking your cover each year',
        q: 'The renewal letter arrives and the premium is paid without a second look. What should a family check once a year?',
        gist: 'Pick one day a year and check five things: what changed in the renewal letter, who is named to be paid, whether the amounts still fit, what you must tell the insurer, and whether every premium was paid. Most years the right answer is to change nothing. Do not cancel old cover before the replacement has started. Amounts change. Education, never advice.',
        body: [
          'Pick one day a year. The day the renewal letter comes is a good one. Put every policy on the table, with cover from work, and check five things. Most years the right answer is to change nothing. The point is that you decided, and did not just let it roll on.',
          'First, the renewal letter. Compare the price, the amounts, what you pay yourself and the exclusions with last year’s papers. If the wording changed, ask the insurer to list the changes in writing. A higher price is not proof that something is wrong; a benefit that quietly shrank is worth a question.',
          'Second, who is named to be paid. Ask each insurer to confirm the names in writing. An old name does not update itself after a wedding, a birth, a separation or a death. Check cover from work too: when the employer changes insurer, look at the name again.',
          'Third, whether the amounts still fit. A child, a mortgage or a parent who now depends on you can raise the need. A paid-off loan or a child who earns can lower it. Work it out again with your own numbers in the calculator on this page.',
          'Fourth, what you must tell the insurer. A new country, a new job or a new health problem may matter, or may not; the policy says which. Read what the letter asks, answer all of it, and keep a copy. Fifth, check that each premium really went through, above all after a new bank card or account.',
          'What this means for you: write the date, the answers and any question to the insurer on one page, and tell someone in the family where it is. If you do want to change something, do not cancel old cover before the replacement has started. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'Why a fixed day helps: William Samuelson and Richard Zeckhauser showed in 1988 that people tend to stay with what they already have. They saw it in experiments, and in how university staff chose health and retirement plans. Doing nothing feels safe because nobody has to decide.',
          'Benjamin Handel reported in 2013 how staff at one large firm in the United States stayed in health plans that no longer suited them after the choices and prices had changed, and that it cost them money. He also warned that moving everyone to a better choice can upset the prices for the whole group.',
          'But staying is not always a mistake. In those studies people could move without losing their place. A policy you bought yourself while healthy may be impossible to buy again at the same price. So check every year, and change rarely.',
          'Questions worth asking in writing: What changed since last year, in price and in wording? Who is named to be paid on each policy, and can I change it alone? Is there anything I should have told you? Which benefits end at a certain age, and when? When is the last day to say no to this renewal?',
          'Where to read on when life changed: “Cover for a child”, “When you take a mortgage”, “Cover through work”, “When you work for yourself”, “When a marriage ends” and “When you stop working”. For the price, see “Why premiums rise every year”. For the amounts, see “How much cover does a family need?”. Before you swap one policy for another, see “Switching policies: what replacing one policy with another costs”.'
        ]
      },
      zh: {
        title: '每年檢查一次保障',
        q: '續保信到咗，保費照交，冇人再睇多眼。一家人每年應該檢查啲乜？',
        gist: '每年揀一日，檢查五件事：續保信改咗啲乜、寫明邊個收錢、金額仲啱唔啱用、有啲乜要話保險公司知、每期保費係咪真係交咗。大部分年份，正確答案係乜都唔改。新保障未開始之前，唔好取消舊保障。金額會變。教育，唔係建議。',
        body: [
          '每年揀一日，收到續保信嗰日就啱啱好。將所有保單擺上枱，連埋公司提供嘅保障，檢查五件事。大部分年份，正確答案係乜都唔改。重點係你自己決定過，而唔係由得佢自動續落去。',
          '第一，續保信。將價錢、保額、自己要俾嘅部分同不保事項，同舊年啲文件對一次。如果條款改咗，請保險公司書面列出改咗啲乜。加價唔代表一定有問題；但係保障靜靜雞縮咗，就值得問。',
          '第二，寫明邊個收錢。請每間保險公司書面確認啲名。結婚、生仔、分開或者有人過身之後，舊名唔會自己更新。公司提供嘅保障都要睇：僱主轉咗保險公司，就要再睇一次個名。',
          '第三，金額仲啱唔啱用。多咗個小朋友、借錢買咗樓，或者父母開始靠你，需要可能多咗。還清咗貸款，或者仔女開始搵錢，需要可能少咗。用呢頁嘅計算機，放返自己嘅數字再計一次。',
          '第四，有啲乜要話保險公司知。搬咗去第個地方、轉咗工或者多咗個健康問題，可能有關，亦可能冇關，要睇保單點寫。睇清楚封信問啲乜，全部答晒，留返份副本。第五，查清楚每期保費係咪真係過到數，尤其係換咗銀行卡或者戶口之後。',
          '對你嘅意思：將日期、答案同要問保險公司嘅問題寫喺一張紙，話屋企人知擺喺邊。如果真係想改，新保障未開始之前，唔好取消舊保障。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解要定一日：William Samuelson 同 Richard Zeckhauser 喺 1988 年指出，人傾向留喺原有嘅選擇。佢哋喺實驗見到，喺大學教職員揀醫療同退休計劃嗰陣亦都見到。乜都唔做感覺好安全，因為唔使任何人做決定。',
          'Benjamin Handel 喺 2013 年發表，美國一間大公司嘅員工，喺選擇同價錢都變咗之後，仍然留喺唔再啱自己嘅醫療計劃，結果蝕咗錢。佢亦提醒，將所有人推去更好嘅選擇，可能會攪亂成個群體嘅價錢。',
          '但係留低唔一定係錯。嗰啲研究入面嘅人，轉計劃唔會冇咗個位。你健康嗰陣自己買落嘅保單，可能冇辦法用同一個價錢再買返。所以要年年檢查，但係少啲改動。',
          '值得書面問嘅問題：同舊年比，價錢同條款改咗啲乜？每份保單寫明邊個收錢，我自己一個人改唔改得？有冇啲乜我應該話你哋知但未講？邊啲保障去到某個年紀就完，幾時完？唔想續保，最遲幾時要講？',
          '生活有變，可以再睇：「仔女嘅保障」、「借錢買樓嗰陣」、「公司提供嘅保障：份工俾到啲乜，走嗰日剩返啲乜」、「自己做老闆嗰陣」、「婚姻完結嗰陣」同「退休嗰陣」。價錢，見「保費點解年年加？」。金額，見「一個家庭需要幾多保額？」。想用一張保單換另一張之前，見「轉保：用一張新單換走舊單要付出咩代價」。'
        ]
      },
      figures: [
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, what the renewal notice must say in the government’s standard medical plan (VHIS template, Part 4): it must come in writing at least 30 days before the renewal date and “shall specify the premium for Renewal and Renewal Date”. If the terms change, the new terms must come with it. The new price and terms start on the renewal date, so use the time before it. This is one standard plan; other policies set their own notice.',
          zh: '香港，政府標準醫療計劃（自願醫保範本第 4 部分）嘅續保通知一定要講啲乜：要喺續保日之前最少 30 日書面通知，寫明續保保費同續保日期（“shall specify the premium for Renewal and Renewal Date”）。條款有改，要連新條款一齊俾你。新價錢同新條款由續保日開始生效，所以要好好用之前嗰段時間。呢個係一個標準計劃，其他保單有自己嘅通知期。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, what that plan’s insurer can change without asking you, and what it cannot: it can change the standard price, and revise the terms, but only for everyone on the plan together (“on an overall Portfolio basis”). Its own revisions may not have the effect of “reducing the benefit limits or increasing the Coinsurance or Deductible”. It cannot add an extra charge or an exclusion for you “by reason of any change in the Insured Person\'s health conditions”.',
          zh: '香港，嗰個計劃嘅保險公司，唔使問你可以改啲乜、唔可以改啲乜：可以調整標準保費同修訂條款，但要成個組合一齊改（“on an overall Portfolio basis”）。公司自己嘅修訂，唔可以令賠償上限減少，或者令共同保險、自付費增加（“reducing the benefit limits or increasing the Coinsurance or Deductible”）。亦唔可以因為你健康變差而單獨加附加保費或者不保事項（“by reason of any change in the Insured Person\'s health conditions”）。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, what you may have to tell that plan’s insurer at renewal: a move to another place of residence, or a new occupation. This applies only if your policy includes the optional clause and you were told so when you applied. The insurer must ask, and you must then answer. The new assessment “may be more advantageous or adverse”: it can even end the cover. If you do not want to renew, you must say so in writing; the policy sets the notice, at most 30 days.',
          zh: '香港，嗰個計劃續保嗰陣，你可能要話保險公司知啲乜：居住地改變，或者轉咗職業。保單有寫呢條可選條款，而且投保嗰陣講明過，先至適用。保險公司要主動問，問到你就一定要答。重新評估嘅結果可以好咗，亦可以差咗（“may be more advantageous or adverse”），甚至可以終止保障。唔想續保就要書面通知；通知期由保單寫明，最多 30 日。' },
        { label: 'official', src: 'hkfiCode',
          en: 'Hong Kong, the insurers’ own Code of Conduct, clause 15: where you must tell the insurer important facts at renewal, “renewal notices should notify the policyholder of this duty to disclose”, including changes since the policy began or was last renewed. So read the letter for that line. This is the industry’s code, not a law, and a letter that forgets the line does not prove you have nothing to tell.',
          zh: '香港，保險業自己嘅《承保商專業守則》第 15 條：如果續保嗰陣你有責任披露重要事實，續保通知應該提你（“renewal notices should notify the policyholder of this duty to disclose”），包括由保單生效或者上次續保之後嘅改變。所以要喺封信度搵嗰句。呢份係行業守則，唔係法例；封信漏咗嗰句，唔等於你冇嘢要講。' },
        { label: 'official', src: 'ifecTips',
          en: 'Hong Kong, how often, as the Investor and Financial Education Council puts it: review a life policy periodically, “say every five years”, and again at each new stage of life. Once a year is this page’s own suggestion, because medical cover renews yearly. The council also says to contact the insurer to “ensure that beneficiaries are named in your policy”, and not to “casually surrender or replace a policy”.',
          zh: '香港，幾耐檢查一次，投資者及理財教育委員會咁講：人壽保單要定期檢討，例如每五年一次（“say every five years”），每去到人生新階段再睇過。每年一次係呢頁自己嘅提議，因為醫療保障係年年續。委員會亦提你聯絡保險公司，確保保單有寫明受益人（“ensure that beneficiaries are named in your policy”），同埋唔好隨便退保或者換保單（“casually surrender or replace a policy”）。' },
        { label: 'official', src: 'ifecFive',
          en: 'Hong Kong, why the amount drifts, from the same council: after a wedding, children, a home or a promotion, the sum insured on an old policy “may no longer be adequate”. It also works the other way: once you retire, the children finish school or the mortgage is paid, “the coverage you need may be reduced”. Inflation is a third reason to look again.',
          zh: '香港，點解金額會慢慢唔啱，同一個委員會咁講：結婚、生仔、買樓或者升職之後，舊保單嘅保額可能唔再夠（“may no longer be adequate”）。反過來亦得：退休、仔女讀完書或者還清按揭之後，需要嘅保障可能少咗（“the coverage you need may be reduced”）。通脹係第三個要再睇嘅原因。' },
        { label: 'official', src: 'abActYear',
          en: 'Alberta, the name on a group life plan (Insurance Act s. 660): when an employer’s plan moves to a new insurer, the old choice of who is paid can be carried over. Your new certificate must then say so, and say that you should “review the existing designation to ensure it reflects the group life insured’s current intentions”. Look for that line, then check the name.',
          zh: 'Alberta，團體人壽計劃寫明嘅名（《保險法》第 660 條）：僱主嘅計劃轉去新保險公司，原本揀咗邊個收錢可以照搬過去。咁新嘅證明書就一定要寫明，仲要提你檢查原有嘅指定係咪仲係你而家嘅意思（“review the existing designation to ensure it reflects the group life insured’s current intentions”）。搵到嗰句，就去睇個名。' },
        { label: 'official', src: 'abActYear',
          en: 'Alberta, a new job and a personal accident and sickness policy (s. 705, condition 3; not group plans): if you take paid work “classified by the insurer as more hazardous than that stated in the contract”, a claim can be cut to what your premium would have bought for that job. If the new job is safer and you say so in writing, the insurer must lower the price. A policy may leave this condition out if it has no such rule.',
          zh: 'Alberta，轉工同個人意外及疾病保單（第 705 條條件 3；團體計劃除外）：如果你做咗保險公司認為比合約寫明更危險嘅受薪工作（“classified by the insurer as more hazardous than that stated in the contract”），索償可能會減到你份保費喺嗰份工買到嘅金額。如果新工作安全啲，而你書面通知，保險公司就一定要減價。保單冇呢類規定嘅話，可以唔寫呢個條件。' },
        { label: 'official', src: 'abActYear',
          en: 'Alberta, whether the insurer can end a personal accident and sickness policy early (s. 705, condition 4; s. 706): only if the contract allows it. Then you get 15 days’ “notice of termination by recorded mail”, or 5 days if it is handed to you, and the unused premium back, less any minimum the contract keeps. Once a year, look for “Termination of insurance” in your policy. This condition is not about life insurance.',
          zh: 'Alberta，保險公司可唔可以提早終止個人意外及疾病保單（第 705 條條件 4、第 706 條）：合約准許先至得。咁樣佢要用掛號郵件俾你 15 日通知（“notice of termination by recorded mail”），親手交俾你就 5 日，仲要退返未用嘅保費，但可以扣起合約寫明嘅最低保費。每年喺保單搵一搵「Termination of insurance」呢個標題。呢個條件唔係講人壽保險。' },
        { label: 'official', src: 'fcacLife',
          en: 'Canada, who is paid, from the federal consumer agency: it is a good idea to “review your beneficiary designations from time to time” and update them if needed. A beneficiary named as irrevocable must agree in writing before you can change it.',
          zh: '加拿大，邊個收錢，聯邦金融消費者局（FCAC）咁講：最好不時檢查你指定嘅受益人（“review your beneficiary designations from time to time”），有需要就更新。如果受益人係「不可撤銷」，要佢書面同意先改得。' },
        { label: 'official', src: 'fcacGet',
          en: 'Canada, the same agency on renewing: consider “reviewing your insurance needs on a regular basis”; “Make sure to renew your policy on time”, following the steps in the policy. If the insurer will not renew, “Ask for the explanation in writing”; if the answer does not satisfy you, you can complain.',
          zh: '加拿大，同一個機構講續保：考慮定期檢討自己嘅保險需要（“reviewing your insurance needs on a regular basis”）；跟保單寫明嘅步驟準時續保（“Make sure to renew your policy on time”）。如果保險公司唔肯續，就叫佢書面解釋（“Ask for the explanation in writing”）；唔滿意個答案，可以投訴。' },
        { label: 'unverified',
          en: 'Hong Kong: how many families check their cover each year, how many policies still name the wrong person, and what the Insurance Authority requires in a renewal notice for policies outside the government’s medical scheme. We found no readable official answer. Searched 2026-12-25.',
          zh: '香港：有幾多家庭每年檢查保障、有幾多份保單仲寫住錯嘅人，又保險業監管局對政府醫保計劃以外嘅續保通知有咩要求。搵唔到讀得到嘅官方答案。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many families check their cover each year. No official count found. We also found no rule in the Insurance Act’s parts on life and on accident and sickness insurance that an insurer must send a renewal notice, so put the date in your own calendar. Searched 2026-12-25.',
          zh: 'Alberta：有幾多家庭每年檢查保障，搵唔到官方統計。《保險法》講人壽同意外及疾病保險嘅部分，亦搵唔到規定保險公司一定要寄續保通知，所以要自己將日期寫入日曆。2026-12-25 查過。' }
      ]
    },

    {
      id: 'who-you-are-buying-from', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('hkCap41Sell'), src('ifecReg'), src('abActSell'), src('abFprSell'), src('aicHome'), src('aicComp'), src('abGhost'), src('abNames'), src('fcacGet')],
      en: {
        title: 'Who you are buying from',
        q: 'Someone friendly offers us a policy. How do we check who they are, whom they work for, and what to do if something is wrong?',
        gist: 'Before you sign or pay, look the seller up in the official register, ask whom they act for, and ring the insurer on a number you found yourself. A licence is not a recommendation: it says the person may sell, not that the policy suits you. Pay the insurer, not a person. Amounts change. Education, never advice.',
        body: [
          'Do three checks before you sign or pay: the person, the firm behind them, and the insurance company. Each has its own official list. Search for it yourself. Do not use a link, a phone number or a screenshot the seller sends you.',
          'First, the person. Ask for the full name and the licence details, then compare every letter with the register. Look at whether the licence is still valid, what kind of insurance it covers, and which company is named. A similar name is not the same name.',
          'Second, whom they act for. In Hong Kong an agent acts for the insurer and a broker acts for you. In Alberta the law calls both of them insurance agents, and a broker is one who is free to deal with more than one insurer. Ask plainly: how many insurers can you offer me, and who are they?',
          'Third, the money. Pay the insurer, not a person, in a way that leaves a record. Then ring the insurer on a number you found yourself, and ask whether your application and your payment have arrived. Do it again when the policy comes, and give the policy number.',
          'If something is wrong, write down the names, dates and amounts, and keep every message. The way a seller behaved goes to the body that licenses sellers. A refused claim takes a different road: see “When a claim is refused”. If you think it is a fake, stop talking to the seller, and call the insurer and the police.',
          'What this means for you: a licence is not a recommendation. A licensed seller can still offer you the wrong policy, and is usually paid when you buy. So check the seller first, then check the policy. Pay the insurer, not a person. Amounts change, so read the official page. Education, never advice.'
        ],
        deeper: [
          'Why licences exist: George Akerlof wrote in 1970 about markets where the seller knows more than the buyer. When buyers cannot tell good from bad, bad goods can push out good ones. He named licences, for doctors, lawyers and barbers, as one thing that makes buyers less unsure.',
          'Why a licence is not enough: Michael Darby and Edi Karni wrote in 1973 about things a buyer cannot judge even after using them, such as whether a repair was needed at all. Insurance advice is like that. For years nothing happens, and good and bad advice look the same.',
          'So use the check for what it can do. It can show that the person is allowed to sell, and who stands behind them. It cannot show that the advice is good. For that you need the policy itself, and a second opinion from someone who is not paid when you buy.',
          'Questions worth asking in writing: What name are you licensed under, and with which firm? Which insurers can you offer, and which can you not? Do you have any conflict of interest here? Is there any fee besides the premium? Whom do I complain to about you?',
          'Where to read on: for what the seller earns, see “How are the people selling insurance paid?”. If the seller wants you to give up an old policy, see “Switching policies: what replacing one policy with another costs”. For the pages to read before you sign, see “Reading a policy before you sign”. If you worry about the insurer itself, see “What happens if the insurer fails?”.'
        ]
      },
      zh: {
        title: '邊個賣保險俾你',
        q: '有個好友善嘅人介紹份保單俾我哋。點樣查佢係邊個、幫邊個做嘢，出咗事又可以點做？',
        gist: '簽名或者俾錢之前，喺官方登記冊查吓個賣家，問清楚佢代表邊個，再用自己搵返嚟嘅電話打去保險公司。有牌唔等於推薦：個牌只係話佢可以賣，唔係話份保單啱你。錢要交俾保險公司，唔好交俾個人。金額會變。教育，唔係建議。',
        body: [
          '簽名或者俾錢之前查三樣：個人、佢背後嘅公司、保險公司。每樣都有自己嘅官方名單。要自己去搵，唔好用賣家傳俾你嘅連結、電話或者截圖。',
          '第一，個人。問佢攞全名同牌照資料，再同登記冊逐個字對。睇吓個牌仲有冇效、可以賣邊類保險、寫住邊間公司。個名似，唔等於係同一個名。',
          '第二，佢代表邊個。喺香港，代理人代表保險公司，經紀代表你。喺 Alberta，法例將兩者都叫做 insurance agent，而經紀係可以自由同多過一間保險公司做生意嗰種。直接問：你可以俾我揀幾多間保險公司，係邊幾間？',
          '第三，啲錢。錢要交俾保險公司，唔好交俾個人，仲要用留到紀錄嘅方法。之後用自己搵返嚟嘅電話打去保險公司，問吓你嘅申請同錢係咪收到。收到保單嗰陣再打一次，俾埋保單號碼佢查。',
          '如果有唔妥，寫低人名、日期同金額，所有訊息都要留底。賣家嘅行為，去搵發牌俾賣家嘅機構投訴。索償俾人拒絕就行另一條路：見「索償俾人拒絕」。如果你覺得係假嘢，即刻停止同賣家聯絡，打俾保險公司同警察。',
          '對你嘅意思：有牌唔等於推薦。持牌嘅賣家一樣可以介紹唔啱你嘅保單，而且通常你買咗佢就有錢收。所以先查賣家，再查保單。錢要交俾保險公司，唔好交俾個人。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解要有牌照：George Akerlof 喺 1970 年寫過賣家知得多過買家嘅市場。買家分唔到好壞，壞嘢就可能將好嘢逼走。佢舉醫生、律師同理髮師嘅牌照做例子，話牌照可以令買家冇咁唔確定。',
          '點解有牌仲未夠：Michael Darby 同 Edi Karni 喺 1973 年寫過一啲買家用完都判斷唔到好壞嘅嘢，例如嗰次維修到底需唔需要。保險意見就係咁。好多年都冇事發生，好意見同壞意見睇落一樣。',
          '所以要知道查牌做到啲乜。佢可以話你知呢個人准唔准賣，背後係邊個。佢話唔到你知意見好唔好。要知呢樣，就要睇份保單本身，再問多一個唔會因為你買而有錢收嘅人。',
          '值得書面問嘅問題：你用咩名持牌，屬於邊間公司？你可以賣邊幾間保險公司嘅產品，邊啲唔得？今次你有冇利益衝突？除咗保費仲有冇其他收費？我想投訴你，應該搵邊個？',
          '可以再睇：賣家賺幾多，見「賣保險嘅人點收錢？」。賣家想你放棄舊保單，見「轉保：用一張新單換走舊單要付出咩代價」。簽之前要睇邊幾頁，見「簽之前點樣睇一份保單」。擔心保險公司本身，見「如果保險公司出事，會點？」。'
        ]
      },
      figures: [
        { label: 'official', src: 'hkCap41Sell',
          en: 'Hong Kong, who needs a licence (Insurance Ordinance, s. 64G): anyone who arranges insurance, or urges you to buy it, as their business or job or for reward, with some exceptions. Doing it without a licence is a crime: up to HK$1,000,000 and 2 years in prison on indictment. The exceptions are narrow: office work, for example, or a solicitor’s advice as part of legal work (s. 123). If the name is not on the register, do not sign or pay.',
          zh: '香港，邊個要有牌（《保險業條例》第 64G 條）：以此為業務、工作或者為咗報酬，幫你安排保險或者叫你買保險嘅人都要，但有啲例外。無牌做係刑事罪行：循公訴程序定罪，最高罰 HK$1,000,000 同監禁 2 年。例外好窄，例如文書工作，或者律師喺法律工作入面附帶俾嘅意見（第 123 條）。登記冊搵唔到個名，就唔好簽名，亦唔好俾錢。' },
        { label: 'official', src: 'hkCap41Sell',
          en: 'Hong Kong, what the public register must show (s. 64O): the licensed name and number, how long the licence is valid, the kinds of insurance it covers, and the insurer, agency or broker company behind the person. It must also show “every disciplinary action (except a private reprimand)” of the last 5 years. Anyone may “inspect a reproduction in a legible form of any information recorded in the register free of charge”. The Insurance Authority keeps it; start from ia.org.hk.',
          zh: '香港，公開登記冊一定要有啲乜（第 64O 條）：持牌人嘅名同編號、牌照有效期、可以賣邊類保險，同埋背後嘅保險公司、代理機構或者經紀公司。仲要有過去 5 年嘅紀律行動，私下譴責除外（“every disciplinary action (except a private reprimand)”）。任何人都可以免費查閱（“inspect a reproduction in a legible form of any information recorded in the register free of charge”）。登記冊由保險業監管局備存，由 ia.org.hk 入去搵。' },
        { label: 'official', src: 'ifecReg',
          en: 'Hong Kong, whom the seller works for, from the Investor and Financial Education Council: a licensed agent “sells insurance products on behalf of that/those company(ies)” that appointed them; a licensed broker “acts on behalf of clients” to look for suitable products from different insurers. So an agent can show you only what their own insurers sell.',
          zh: '香港，賣家幫邊個做嘢，投資者及理財教育委員會咁講：持牌保險代理人代表委任佢嘅保險公司賣產品（“sells insurance products on behalf of that/those company(ies)”）；持牌保險經紀就代表客人（“acts on behalf of clients”），向唔同保險公司搵合適嘅產品。所以代理人只可以俾你睇佢自己嗰幾間公司賣嘅嘢。' },
        { label: 'official', src: 'hkCap41Sell',
          en: 'Hong Kong, how a licensed seller must behave (s. 90): they “must act honestly, fairly, in the best interests of the policy holder”, look at your circumstances, tell you what you need to know to decide, try to avoid a conflict of interest and, if there is one, they “must disclose any conflict”. This covers agents and brokers alike. It is a duty you can point to when you complain, not a promise that the policy is the best one.',
          zh: '香港，持牌賣家要點做（第 90 條）：要誠實、公平，以保單持有人嘅最佳利益行事（“must act honestly, fairly, in the best interests of the policy holder”），要考慮你嘅情況，講足你做決定要知嘅嘢，盡力避免利益衝突；有衝突就一定要講（“must disclose any conflict”）。代理人同經紀都一樣要守。投訴嗰陣你可以引用呢個責任，但佢唔係保證份保單係最好。' },
        { label: 'official', src: 'hkCap41Sell',
          en: 'Hong Kong, when the seller did wrong. If the seller was the insurer’s appointed agent, the general rule is that “the insurer is liable for any act of the person in relation to those dealings” (s. 68), with exceptions, for example where the agent clearly told you first that they had no authority. If an insurer took your business through someone unlicensed, the policy can be enforced or cancelled “at the option of the policy holder”, and cancelling gets back what you paid (s. 64N). Neither rule helps if no real insurer ever issued the policy.',
          zh: '香港，賣家做錯咗點算。如果賣家係保險公司委任嘅代理人，一般規則係保險公司要為佢喺呢單交易嘅行為負責（“the insurer is liable for any act of the person in relation to those dealings”，第 68 條），但有例外，例如代理人一早清楚話咗你知佢冇權咁做。如果保險公司經無牌嘅人做咗你單生意，份保單有效定取消由你揀（“at the option of the policy holder”），取消可以攞返已付嘅錢（第 64N 條）。如果根本冇真嘅保險公司出過份保單，兩條都幫唔到你。' },
        { label: 'official', src: 'ifecReg',
          en: 'Hong Kong, where to report a seller: the Insurance Authority has licensed and supervised sellers since 23 September 2019. “Complaints about the misconduct of insurance intermediaries are also handled by the IA”, as the council puts it. Disputes over a claim go to the Insurance Complaints Bureau instead.',
          zh: '香港，邊度投訴賣家：由 2019 年 9 月 23 日起，保險業監管局負責發牌同監管賣家，亦處理佢哋行為不當嘅投訴（委員會原文：“Complaints about the misconduct of insurance intermediaries are also handled by the IA”）。索償爭議就去保險投訴局。' },
        { label: 'official', src: 'abActSell',
          en: 'Alberta, who needs a licence (Insurance Act, s. 452): a person or firm selling insurance needs a “valid and subsisting insurance agent’s certificate of authority” for that class of insurance. Staff of a bank, travel agency, car dealer or similar business can sell under the business’s own restricted certificate (ss. 452, 454), and a fraternal society’s unpaid members are outside the rule (s. 453). So if you cannot find the person, look up the business.',
          zh: 'Alberta，邊個要有牌（《保險法》第 452 條）：賣保險嘅人同公司，都要有嗰類保險嘅有效牌照（“valid and subsisting insurance agent’s certificate of authority”）。銀行、旅行社、車行或者類似生意嘅員工，可以用公司自己嘅限制牌照去賣（第 452、454 條）；互助會嘅無薪會員亦唔受呢條管（第 453 條）。所以查唔到個人，就查間公司。' },
        { label: 'official', src: 'aicHome',
          en: 'Alberta, where to look: the Alberta Insurance Council licenses agents, brokers and independent adjusters, and its website has an Agent Lookup: “Look up your agent and confirm you\'re getting service from a licensed insurance professional”. Insurance companies are on a separate list, kept by the Superintendent of Insurance on alberta.ca.',
          zh: 'Alberta，去邊度查：Alberta Insurance Council 負責發牌俾代理人、經紀同獨立理賠員，網站有 Agent Lookup 俾你查（“Look up your agent and confirm you\'re getting service from a licensed insurance professional”）。保險公司就喺另一張名單，由 Superintendent of Insurance 放喺 alberta.ca。' },
        { label: 'official', src: 'abNames',
          en: 'Alberta, why every letter counts: in November 2026 the government warned about an unlicensed agency whose name looked like that of a licensed insurer with no connection to it. Its advice when you check the lists: “The names must match exactly”.',
          zh: 'Alberta，點解要逐個字對：2026 年 11 月，政府警告有間無牌代理公司，個名好似一間持牌保險公司，但兩者完全冇關係。政府提你查名單嗰陣，個名一定要完全一樣（“The names must match exactly”）。' },
        { label: 'official', src: 'abActSell',
          en: 'Alberta, whom the seller works for and what they must say: “No insurance agent may purport to be an insurance broker” unless they have contracts with at least 2 insurers and none of those contracts ties them to one insurer (s. 488). A person who sells for 2 or more businesses must tell you in writing, before you buy, “the name of the business the individual is representing” (s. 491).',
          zh: 'Alberta，賣家幫邊個做嘢、要講啲乜：除非同最少 2 間保險公司有合約，而且冇一份限佢只可以賣一間，否則唔可以自稱經紀（“No insurance agent may purport to be an insurance broker”，第 488 條）。幫 2 間或以上公司賣保險嘅人，要喺你買之前書面話你知佢代表邊間（“the name of the business the individual is representing”，第 491 條）。' },
        { label: 'official', src: 'abActSell',
          en: 'Alberta, your money: a premium paid to an agent who represents the insurer “is deemed a payment to the insurer” (s. 502). For life insurance an agent may not take a cheque or other “negotiable instrument payable to the agent”, with an exception for banks and similar institutions. An agent may charge a fee on top only if you “agreed in writing before the service is provided to pay the fee” (s. 505). None of this protects money given to someone who represents no insurer.',
          zh: 'Alberta，你啲錢：保費交咗俾代表保險公司嘅代理人，當作已經交咗俾保險公司（“is deemed a payment to the insurer”，第 502 條）。人壽保險嘅代理人唔可以收抬頭寫自己嘅支票或者類似票據（“negotiable instrument payable to the agent”），銀行一類機構例外。想另外收費，要你喺服務之前書面同意（“agreed in writing before the service is provided to pay the fee”，第 505 條）。如果對方根本唔代表任何保險公司，以上都保護唔到你啲錢。' },
        { label: 'official', src: 'abFprSell',
          en: 'Alberta, a sentence that is not allowed (Fair Practices Regulation, s. 4): when you ask for one policy, an insurer or agent may not tell you that you “must purchase another product or service” from them first. The rule for agents does not reach sellers with a restricted certificate.',
          zh: 'Alberta，有句說話唔准講（Fair Practices Regulation 第 4 條）：你想買一份保單，保險公司或者代理人唔可以話你一定要先買佢另一樣產品或者服務（“must purchase another product or service”）。呢條對代理人嘅規定，唔包持限制牌照嘅賣家。' },
        { label: 'official', src: 'abGhost',
          en: 'Alberta, warning signs, from the government’s 2024 notice about fake car insurance: avoid agents who ask for “payment in cash, personal accounts, or non-traditional methods like bitcoin or gift cards”, be careful with a personal email address, and contact the insurer named on the policy “to confirm the policy number is valid”. If you suspect fraud, “stop all contact immediately” and report it to the police. The notice is about car insurance; the same checks make sense for any policy.',
          zh: 'Alberta，危險訊號，出自政府 2024 年關於假汽車保險嘅通告：避開要你俾現金、入私人戶口，或者用比特幣、禮品卡俾錢嘅代理人（“payment in cash, personal accounts, or non-traditional methods like bitcoin or gift cards”）；對方用私人電郵就要小心；聯絡保單上面嗰間保險公司，確認保單號碼係真（“to confirm the policy number is valid”）。懷疑係詐騙，就即刻停止聯絡（“stop all contact immediately”），再報警。通告講嘅係汽車保險，但同樣嘅檢查用喺任何保單都合理。' },
        { label: 'official', src: 'aicComp',
          en: 'Alberta, where to report a seller: the Alberta Insurance Council has a complaint form. Give “a summary of your concerns, including the names of companies or individuals involved”, with your papers. It can look into whether the law was broken; “complaints about insurance companies are not investigated by AIC” and go to the Superintendent of Insurance.',
          zh: 'Alberta，邊度投訴賣家：Alberta Insurance Council 有投訴表格。寫低你擔心嘅事同涉及嘅公司或者人名（“a summary of your concerns, including the names of companies or individuals involved”），附埋文件。佢可以查有冇違反法例；投訴保險公司就唔歸佢查（“complaints about insurance companies are not investigated by AIC”），要去 Superintendent of Insurance。' },
        { label: 'official', src: 'fcacGet',
          en: 'Canada, the federal consumer agency on agents and brokers: an agent is “someone who represents an insurance company and sells its insurance products”; a broker “sells the products of several insurance companies”, and some life agents also represent several. Both must be licensed where they do business: “Confirm that they are before dealing with them”. It suggests asking for references, training and how long they have worked.',
          zh: '加拿大，聯邦金融消費者局（FCAC）講代理人同經紀：代理人代表一間保險公司賣佢嘅產品（“someone who represents an insurance company and sells its insurance products”）；經紀賣幾間保險公司嘅產品（“sells the products of several insurance companies”），有啲人壽保險代理人亦代表幾間。兩者都要喺做生意嘅地方有牌，同佢哋打交道之前要先確認（“Confirm that they are before dealing with them”）。佢建議你問推薦人、受過咩訓練同做咗幾耐。' },
        { label: 'unverified',
          en: 'Hong Kong: what the Insurance Authority’s online register looks like today, and its own steps for complaining about a seller. Its websites refuse automated reading (HTTP 403), so we describe the register from the law and have not opened the search page. We also found no readable official count of families sold a policy by someone unlicensed. Searched 2026-12-25.',
          zh: '香港：保險業監管局網上登記冊而家係咩樣，同埋佢自己嘅投訴賣家步驟。佢嘅網站拒絕自動讀取（HTTP 403），所以我哋係按法例描述登記冊，未開過個搜尋頁。亦搵唔到讀得到嘅官方統計，有幾多家庭向無牌嘅人買咗保單。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many families bought a policy from someone unlicensed, and how many check a licence before they buy. We found no official count. Searched 2026-12-25.',
          zh: 'Alberta：有幾多家庭向無牌嘅人買咗保單，又有幾多人買之前查過牌。搵唔到官方統計。2026-12-25 查過。' }
      ]
    },

    {
      id: 'what-the-insurer-can-know-about-you', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('hkCap486'), src('pcpdIns'), src('hkfiFile'), src('hkfiFileGov'), src('opcProv'), src('opcFind'), src('abPipa'), src('abHia'), src('pipeda'), src('mibGuide'), src('mibFile'), src('mibFix')],
      en: {
        title: 'What the insurer can know about you',
        q: 'The form asks about our health and wants permission to ask our doctors. What may the insurer find out, how long does it keep it, and can we see it?',
        gist: 'An insurer may ask for what it needs, and usually asks you to sign so it can check with others. Read a consent before you sign it, and never hide an answer the form asks for. You can ask to see what is held about you, and to correct what is wrong. Amounts change. Education, never advice.',
        body: [
          'An insurer sets a price on your risk, so it asks about your health, your work and your habits. The law in both places lets it ask, but only for what the purpose needs. If a question looks far from the policy you want, ask why it is there.',
          'The big step is the consent, the paragraph that lets the insurer ask your doctor, your hospital or a shared file. Before you sign, look for four things: who may be asked, what they may hand over, what it is for, and who else will receive it. Keep a copy.',
          'You may say no, or take a consent back later. That is your right, but it has a price: the insurer may then be unable to offer you cover or to pay a claim. Ask what will happen before you decide.',
          'You can ask to see your own file. Ask the insurer in writing for a copy of what it holds about you, including any medical report it paid for. If a fact is wrong, ask in writing for it to be corrected, and send the proof. A wrong note can follow you to the next form.',
          'Saying no to a consent is one thing. Hiding an answer is another. If the form asks, answer fully and truthfully. An answer left out can undo the policy when your family needs it: see “When you already have an illness”.',
          'What this means for you: read a consent before you sign it, keep a copy, and ask for your file when a decision surprises you. Never hide an answer the form asks for. Amounts and time limits change, so read the official page. Education, never advice.'
        ],
        deeper: [
          'Why insurers ask so much: Michael Rothschild and Joseph Stiglitz showed in 1976 what can happen when an insurer cannot tell high risks from low ones. It may offer choices that make people sort themselves, and careful, healthy people can end up with less cover than they want. Honest answers help to avoid that.',
          'Why more knowledge is not always better: Jack Hirshleifer pointed out in 1971 that news can destroy insurance. If everybody already knows whose house will burn, nobody can share that risk any more. So there is a reason for limits on what may be asked, and not only for the sake of privacy.',
          'A short letter that works: “Please send me a copy of all personal data you hold about me, including medical reports, notes on my application, and the names of anyone you gave it to.” Add your full name, policy or application number and date. Keep proof of the day you sent it.',
          'Look at your medical records before you apply, not after. If a note is wrong or unclear, talk to the clinic first. The insurer may read the same page, and it does not know what you meant.',
          'Where to read on: for what you must tell and for genetic tests, see “When you already have an illness”. If a claim was refused because of something in your file, see “When a claim is refused”. For the pages to read before you sign, see “Reading a policy before you sign”.'
        ]
      },
      zh: {
        title: '保險公司可以知你幾多嘢',
        q: '張表問我哋嘅健康，仲要我哋准佢去問醫生。保險公司可以查到啲乜、會留幾耐，我哋又可唔可以睇返？',
        gist: '保險公司可以問佢需要知嘅嘢，通常會叫你簽名，等佢可以向其他人查證。簽同意書之前要睇清楚，張表問到嘅嘢千祈唔好隱瞞。你可以要求睇返佢存咗你啲乜資料，錯嘅可以要求改。金額會變。教育，唔係建議。',
        body: [
          '保險公司要為你嘅風險定價，所以會問你嘅健康、工作同習慣。兩個地方嘅法例都准佢問，但只限達到目的所需要嘅資料。如果有條問題同你想買嘅保單好似冇乜關係，就問佢點解要問。',
          '最重要係同意書，即係准保險公司去問你醫生、醫院或者業界共用資料庫嗰段字。簽之前睇四樣嘢：可以問邊個、對方可以交出啲乜、用嚟做乜、仲有邊個會收到。自己要留一份副本。',
          '你可以唔同意，亦可以之後收回同意。呢個係你嘅權利，但係有代價：保險公司可能因此批唔到保單，或者賠唔到俾你。決定之前，先問清楚會有咩後果。',
          '你可以要求睇返自己嘅檔案。書面向保險公司攞一份佢持有嘅個人資料副本，包括佢出錢做嘅驗身報告。如果有事實寫錯，就書面要求更正，並附上證明。一句寫錯嘅紀錄，可能會跟住你去到下一張申請表。',
          '唔同意俾人查係一件事，隱瞞答案係另一件事。張表問到，就要完整同老實咁答。漏咗一個答案，可能喺屋企人最需要嗰陣令份保單作廢：見「本身已經有病」。',
          '對你嘅意思：簽同意書之前要睇清楚，留副本；保險公司嘅決定令你意外，就攞返自己嘅檔案嚟睇。張表問到嘅嘢千祈唔好隱瞞。金額同期限會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解保險公司問咁多：Michael Rothschild 同 Joseph Stiglitz 喺 1976 年指出，保險公司分唔到高風險同低風險嘅人，會發生咩事。佢可能會推出唔同選擇，等啲人自己分類，結果小心又健康嘅人，買到嘅保障可能少過佢哋想要嘅。老實答問題，有助避免呢種情況。',
          '點解知得多唔一定好：Jack Hirshleifer 喺 1971 年指出，消息可以令保險消失。如果人人都已經知道邊間屋會火燭，就再冇人可以一齊分擔呢個風險。所以限制保險公司可以問啲乜，唔單止係為咗私隱。',
          '一封有用嘅短信：「請將貴公司持有關於我嘅所有個人資料副本寄俾我，包括醫療報告、我份申請嘅筆記，同埋你哋曾經將資料交俾邊啲人。」寫埋全名、保單或者申請編號同日期。寄出嗰日嘅證明要留底。',
          '申請之前就睇自己嘅醫療紀錄，唔好等到之後。如果有紀錄寫錯或者唔清楚，先同診所傾。保險公司可能會睇到同一頁，而佢唔會知道你當時嘅意思。',
          '可以再睇：要講啲乜，同埋基因測試，見「本身已經有病」。因為檔案入面嘅嘢而俾人拒賠，見「索償俾人拒絕」。簽之前要睇邊幾頁，見「簽之前點樣睇一份保單」。'
        ]
      },
      figures: [
        { label: 'official', src: 'hkCap486',
          en: 'Hong Kong, what an insurer may ask (Personal Data (Privacy) Ordinance, Schedule 1): the data must be needed for its purpose and be “adequate but not excessive”. When it collects from you, it must tell you what the data is for, whether you have to answer and what happens if you do not, and “the classes of persons to whom the data may be transferred”.',
          zh: '香港，保險公司可以問啲乜（《個人資料（私隱）條例》附表 1）：資料要係達到目的所需要，足夠但唔可以超乎適度（“adequate but not excessive”）。向你收集嗰陣，要話你知用嚟做乜、係咪一定要答、唔答會點，同埋資料可能會轉交俾邊類人（“the classes of persons to whom the data may be transferred”）。' },
        { label: 'official', src: 'pcpdIns',
          en: 'Hong Kong, an example of asking too much, from the Privacy Commissioner’s 2012 guidance for insurers: for a claim about having your tonsils out, “it may not be necessary to collect medical data about a surgery on his knee ten years ago”, unless the insurer can show why it matters to the claim.',
          zh: '香港，問得太多嘅例子，出自私隱專員 2012 年俾保險業嘅指引：你索償割扁桃腺嘅費用，保險公司未必需要收集你十年前膝頭做手術嘅資料（“it may not be necessary to collect medical data about a surgery on his knee ten years ago”），除非佢講得出同索償有咩關係。' },
        { label: 'official', src: 'hkCap486',
          en: 'Hong Kong, asking your doctor: using your data for a new purpose needs your “prescribed consent”, which means “the express consent of the person given voluntarily” (s. 2(3), Schedule 1). It no longer counts once “withdrawn by notice in writing”, but what was already done stays done. The law has some exemptions, for example for crime prevention and legal proceedings.',
          zh: '香港，向你醫生查問：將你嘅資料用喺新目的，要有你嘅「訂明同意」，即係你自願俾嘅明示同意（“the express consent of the person given voluntarily”，第 2(3) 條同附表 1）。你書面撤回之後就唔再有效（“withdrawn by notice in writing”），但之前已經做咗嘅嘢唔會取消。法例有啲豁免，例如防止罪案同法律程序。' },
        { label: 'official', src: 'pcpdIns',
          en: 'Hong Kong, how long it may keep your data: the law gives no number of years. The Privacy Commissioner’s 2012 guidance says in general “not more than seven years after the end of the business relationship”, shorter or longer if there is a reason. If your application was refused and no money changed hands, “a retention period of two years will generally suffice”; if money was paid, generally no more than 7 years.',
          zh: '香港，資料可以留幾耐：法例冇寫明幾多年。私隱專員 2012 年嘅指引話，一般唔多過業務關係完結後 7 年（“not more than seven years after the end of the business relationship”），有理由就可以短啲或者長啲。申請俾人拒絕，又冇金錢往來，通常留 2 年就夠（“a retention period of two years will generally suffice”）；有俾過錢，一般唔應該超過 7 年。' },
        { label: 'official', src: 'hkCap486',
          en: 'Hong Kong, the rule behind it (Schedule 1): personal data must be “not kept longer than is necessary” for its purpose. You can ask an insurer how long it keeps the file of someone it turned down.',
          zh: '香港，背後嘅規則（附表 1）：個人資料唔可以留得耐過達到目的所需要嘅時間（“not kept longer than is necessary”）。你可以問保險公司，申請俾佢拒絕咗嘅人，檔案會留幾耐。' },
        { label: 'official', src: 'hkCap486',
          en: 'Hong Kong, seeing your own file (ss. 18, 19, 28): ask in writing, and the insurer must answer and give you a copy “within 40 days after receiving the request”, or tell you in writing by then why it cannot. “No fee imposed for complying with a data access request shall be excessive”. Health data can be held back if giving it would be “likely to cause serious harm to the physical or mental health” of you or someone else (s. 59).',
          zh: '香港，睇返自己嘅檔案（第 18、19、28 條）：書面提出，保險公司要喺收到要求後 40 日內回覆同俾副本你（“within 40 days after receiving the request”），做唔到就要喺限期內書面講原因。收費唔可以過高（“No fee imposed for complying with a data access request shall be excessive”）。如果交出健康資料好可能會嚴重損害你或者其他人嘅身心健康（“likely to cause serious harm to the physical or mental health”），就可以唔俾（第 59 條）。' },
        { label: 'official', src: 'pcpdIns',
          en: 'Hong Kong, the medical check-up the insurer paid for: the same guidance says that an insurer generally may not refuse you a copy of your data in a “pre-insurance medical check-up report” just because the doctor’s name is in it, and may not charge you for the check-up itself. It can black out other people’s details.',
          zh: '香港，保險公司出錢做嘅驗身：同一份指引話，保險公司一般唔可以因為報告有醫生個名，就拒絕俾你投保前驗身報告（“pre-insurance medical check-up report”）入面你自己嘅資料，亦唔可以向你收返驗身嘅費用。佢可以遮住其他人嘅資料。' },
        { label: 'official', src: 'hkCap486',
          en: 'Hong Kong, correcting it (ss. 22, 23): once you have your copy, you can ask for wrong data to be corrected. If the insurer agrees that it is wrong, it must correct it within 40 days, send you the corrected copy, and take all practicable steps to send it to anyone it gave the data to in the last 12 months who may still be using it.',
          zh: '香港，更正資料（第 22、23 條）：攞到副本之後，可以要求更正錯誤嘅資料。保險公司同意係錯，就要喺 40 日內改好、俾返更正後嘅副本你，並採取所有切實可行嘅步驟，將更正版本交俾過去 12 個月收過資料而可能仲用緊嘅人。' },
        { label: 'official', src: 'hkfiFile',
          en: 'Hong Kong, a file the insurers share: the Hong Kong Federation of Insurers runs an Insurance Fraud Prevention Claims Database (IFPCD). It holds claims, not applications: “no data will be transferred to the IFPCD unless there is a claim”. The federation says its code of practice has a rule “prohibiting insurance companies from using data in the IFPCD for underwriting”, that is, for deciding on a new application. You can ask to see your data there, but the request “must be made in person at our office”.',
          zh: '香港，保險公司共用嘅檔案：香港保險業聯會有一個「保險詐騙偵測系統」（Insurance Fraud Prevention Claims Database，IFPCD）。入面係索償，唔係投保申請：冇索償就唔會有資料交過去（“no data will be transferred to the IFPCD unless there is a claim”）。聯會話佢嘅實務守則禁止保險公司用呢啲資料做核保（“prohibiting insurance companies from using data in the IFPCD for underwriting”），即係唔可以用嚟決定批唔批新申請。你可以要求睇自己嘅資料，但要親身去辦事處申請（“must be made in person at our office”）。' },
        { label: 'official', src: 'hkfiFileGov',
          en: 'Hong Kong, how long that shared file lasts, and what is in it: the federation says data is “limited to 7 years”. It lists policy numbers, dates of accident and treatment, your name, identity number and date of birth, and who treated you. These are the industry’s own rules.',
          zh: '香港，呢個共用檔案留幾耐、有啲乜：聯會話資料最多留 7 年（“limited to 7 years”）。入面有保單號碼、意外同治療日期、你嘅姓名、身份證號碼同出生日期，同埋邊個幫你醫。呢啲係業界自己嘅規則。' },
        { label: 'official', src: 'pcpdIns',
          en: 'Hong Kong, being watched during a claim: the guidance says an insurer may use a private investigator, but by lawful and fair means, and answers for what they do. Following someone may be justified if there is “reasonable suspicion of a fraudulent insurance claim” and no realistic other way to get the evidence. Your private life outside the claim should not be collected.',
          zh: '香港，索償期間俾人跟：指引話保險公司可以請私家偵探，但手法要合法同公平，而且佢要為偵探做嘅嘢負責。有合理懷疑係詐騙索償（“reasonable suspicion of a fraudulent insurance claim”），又冇其他實際方法攞證據，跟蹤先可能有理由。同索償冇關嘅私生活唔應該收集。' },
        { label: 'official', src: 'hkCap486',
          en: 'Hong Kong, sales calls and complaints. You “may, at any time, require a data user to cease” using your data for marketing, free of charge (s. 35G). You can complain to the Privacy Commissioner, who may turn a complaint down if you knew about the matter for more than 2 years (ss. 37, 39). If a breach harmed you, you can claim compensation in the District Court, and that can include “injury to feelings” (s. 66).',
          zh: '香港，推銷電話同投訴：你可以隨時叫佢停止用你嘅資料做推銷（“may, at any time, require a data user to cease”），唔使俾錢（第 35G 條）。你可以向私隱專員投訴；如果件事你知道咗超過 2 年，專員可以唔受理（第 37、39 條）。違規令你受損，可以去區域法院索償，包括感情受到嘅傷害（“injury to feelings”，第 66 條）。' },
        { label: 'official', src: 'opcFind',
          en: 'Alberta, which privacy law covers an insurer: the federal Privacy Commissioner’s finder lists insurance with ordinary businesses (“retail store, service, hotel, restaurant, insurance, entertainment”). For those, Alberta’s own act may apply instead of the federal one when the information is “collected, used and disclosed entirely within that province”.',
          zh: 'Alberta，邊條私隱法例管保險公司：聯邦私隱專員嘅查詢頁將保險同一般生意放埋一齊（“retail store, service, hotel, restaurant, insurance, entertainment”）。呢類生意，如果資料嘅收集、使用同披露全部喺省內（“collected, used and disclosed entirely within that province”），就可能係用 Alberta 自己嘅法例，而唔係聯邦嗰條。' },
        { label: 'official', src: 'opcProv',
          en: 'Canada, when the federal act (PIPEDA) comes in: it still applies in Alberta to “transactions involving personal information transferred across borders”, and to federal businesses such as banks. Working out which law applies “must be done on a case-by-case basis”. So ask the insurer’s privacy officer which law it follows; the rights below look much alike.',
          zh: '加拿大，幾時用聯邦法例（PIPEDA）：喺 Alberta，資料跨境轉移（“transactions involving personal information transferred across borders”），同埋銀行一類聯邦管嘅生意，都仲係用佢。用邊條法例要逐單睇（“must be done on a case-by-case basis”）。所以直接問保險公司嘅私隱主任跟邊條；下面嘅權利兩邊都差唔多。' },
        { label: 'official', src: 'abPipa',
          en: 'Alberta, what a consent may cover (Personal Information Protection Act, ss. 7, 9): an organization needs your consent to collect information from you or “from a source other than the individual”, such as your doctor. It may not make you agree to anything “beyond what is necessary to provide the product or service”. With reasonable notice you may “at any time withdraw or vary consent”, but not so as to block a legal duty between you and the insurer.',
          zh: 'Alberta，同意書可以包啲乜（Personal Information Protection Act 第 7、9 條）：機構向你或者向其他來源（“from a source other than the individual”，例如你嘅醫生）收集資料，都要你同意。佢唔可以要你同意超出提供產品或者服務所需要嘅嘢（“beyond what is necessary to provide the product or service”）。你俾合理通知，就可以隨時收回或者更改同意（“at any time withdraw or vary consent”），但唔可以因此妨礙你同保險公司之間嘅法律責任。' },
        { label: 'official', src: 'abPipa',
          en: 'Alberta, when it does not need your consent: the Act treats you as having agreed when you are covered by someone else’s policy or plan, that is, when you have an interest in it and the person “is not the applicant for the policy, plan or contract” (s. 8). An organization may also collect without consent if that is “reasonable for the purposes of an investigation or a legal proceeding” (s. 14). So a partner’s work plan can hold your data without your signature.',
          zh: 'Alberta，幾時唔使你同意：如果你係受其他人嘅保單或者計劃保障，而你唔係申請人（“is not the applicant for the policy, plan or contract”），法例當你已經同意（第 8 條）。為咗調查或者法律程序而合理需要（“reasonable for the purposes of an investigation or a legal proceeding”），亦可以唔使同意就收集（第 14 條）。所以伴侶公司嘅計劃，可以冇你簽名都有你嘅資料。' },
        { label: 'official', src: 'abHia',
          en: 'Alberta, what a hospital, pharmacy or clinic under the Act must tell you before it hands over your records with your consent (Health Information Act, s. 34): which information, what for, to whom, “the risks and benefits to the individual of consenting or refusing to consent”, the dates it runs, and that you have “the right to revoke the consent at any time”. This Act binds those who hold health records, such as hospitals and pharmacies; insurers are not on its list.',
          zh: 'Alberta，受法例管嘅醫院、藥房或者診所，喺你同意之下交出紀錄之前，要話你知啲乜（Health Information Act 第 34 條）：交邊啲資料、用嚟做乜、交俾邊個、同意或者拒絕有咩風險同好處（“the risks and benefits to the individual of consenting or refusing to consent”）、有效日期，同埋你可以隨時撤回（“the right to revoke the consent at any time”）。呢條法例管持有健康紀錄嘅機構，例如醫院同藥房；保險公司唔喺佢張名單。' },
        { label: 'official', src: 'abHia',
          en: 'Alberta, your own medical records: you have “a right of access to any record containing health information about the individual”, meaning you, held by a hospital, pharmacy or other body under the Act (s. 7), with some exceptions. It must make every reasonable effort to answer within 30 days (s. 12). A fee may apply.',
          zh: 'Alberta，你自己嘅醫療紀錄：醫院、藥房或者其他受呢條法例管嘅機構持有關於你嘅健康紀錄，你有權查閱（“a right of access to any record containing health information about the individual”，第 7 條），但有啲例外。佢要盡合理努力喺 30 日內回覆（第 12 條）。可能要收費。' },
        { label: 'official', src: 'abPipa',
          en: 'Alberta, seeing and correcting your file at the insurer (Personal Information Protection Act): ask in writing and it must respond within 45 days, unless the time is extended (s. 28). You can also ask for “the names of the persons to whom” your data was given (s. 24). It may charge a reasonable fee for access after a written estimate, and nothing for a correction (s. 32). It “shall not correct or otherwise alter an opinion” (s. 25), so a doctor’s opinion stays; if it refuses a correction, it must note your request on the file.',
          zh: 'Alberta，喺保險公司睇同更正檔案（Personal Information Protection Act）：書面提出，佢要喺 45 日內回覆，除非延期（第 28 條）。你亦可以問資料交咗俾邊啲人（“the names of the persons to whom”，第 24 條）。查閱可以收合理費用，但要先俾書面估價；更正唔收錢（第 32 條）。佢唔可以改意見（“shall not correct or otherwise alter an opinion”，第 25 條），所以醫生嘅意見會留低；佢唔肯更正，就要喺檔案註明你要求過。' },
        { label: 'official', src: 'abPipa',
          en: 'Alberta, how long it may keep your data, and where to complain: “only for as long as the organization reasonably requires” it for legal or business purposes, with no number of years (s. 35). If it refuses to show or correct your file, you can ask Alberta’s Information and Privacy Commissioner in writing for a review within 30 days of being told (ss. 46, 47).',
          zh: 'Alberta，資料可以留幾耐、去邊度投訴：只可以留到法律或者業務上合理需要為止（“only for as long as the organization reasonably requires”），冇寫明幾多年（第 35 條）。佢唔肯俾你睇或者更正，你可以喺收到通知後 30 日內，書面要求 Alberta 嘅 Information and Privacy Commissioner 覆核（第 46、47 條）。' },
        { label: 'official', src: 'pipeda',
          en: 'Canada, if the federal act applies instead (PIPEDA): an answer within 30 days, which can be extended, “at minimal or no cost to the individual”. If the file “uses abbreviations or codes to record information, an explanation shall be provided”. The insurer may choose to “make sensitive medical information available through a medical practitioner”, so the answer may come through your doctor.',
          zh: '加拿大，如果用聯邦法例（PIPEDA）：30 日內回覆，可以延期，收費極少或者免費（“at minimal or no cost to the individual”）。檔案用咗縮寫或者代碼，就要解釋（“uses abbreviations or codes to record information, an explanation shall be provided”）。敏感嘅醫療資料，佢可以選擇經醫生交俾你（“make sensitive medical information available through a medical practitioner”）。' },
        { label: 'market', src: 'mibGuide',
          en: 'Canada, a file the insurers share when you apply: MIB, a body owned by its member insurers, keeps coded notes about health and risky hobbies from applications for life, disability, critical illness and similar cover. By its own guide a member cannot search or report “without first providing you notice and obtaining your written authorization”. It says that “No adverse underwriting decision can be made solely on the basis of the information in your MIB” record, and that notes are removed after 7 years, unless a law says otherwise.',
          zh: '加拿大，投保嗰陣保險公司共用嘅檔案：MIB 由會員保險公司擁有，將人壽、傷殘、危疾一類投保申請入面嘅健康同高危嗜好資料，用代碼記低。佢自己嘅指引話，會員要先通知你同攞到你書面授權，先可以查或者報資料（“without first providing you notice and obtaining your written authorization”）。佢話唔可以淨係憑 MIB 紀錄就做對你不利嘅核保決定（“No adverse underwriting decision can be made solely on the basis of the information in your MIB”），而紀錄 7 年後會刪除，除非法例另有規定。' },
        { label: 'market', src: 'mibFile',
          en: 'Canada, seeing your MIB file: you can ask for it “once a year at no charge”. You may have none: MIB says there is a file only if you applied to a member in the last 7 years and something that matters to the risk was found. It is an American company, so your data can cross the border.',
          zh: '加拿大，睇返自己嘅 MIB 檔案：每年可以免費攞一次（“once a year at no charge”）。你可能根本冇檔案：MIB 話，要過去 7 年向會員公司投保過，又搵到影響風險嘅資料，先至會有。佢係美國公司，所以你嘅資料可能會跨境。' },
        { label: 'market', src: 'mibFix',
          en: 'Canada, fixing your MIB file: say which item is wrong and why. “There is no charge for submitting a dispute”, and MIB says it may take up to 45 days. Do this before your next application if you can.',
          zh: '加拿大，更正 MIB 檔案：講明邊項錯、點解錯。提出爭議唔收費（“There is no charge for submitting a dispute”），MIB 話可能要最多 45 日。可以嘅話，下次投保之前搞掂佢。' },
        { label: 'unverified',
          en: 'Hong Kong: whether insurers share a file about people who apply, as MIB does in Canada, and how many people ask to see their insurance file. We found no official page on either. The Privacy Commissioner’s website does not serve its files to automated reading, so its guidance was read in an archived copy; it dates from 2012 and may have been updated. Searched 2026-12-25.',
          zh: '香港：保險公司有冇好似加拿大 MIB 咁，共用一份投保人檔案，同埋有幾多人要求睇返自己嘅保險檔案。兩樣都搵唔到官方網頁。私隱專員嘅網站唔俾自動讀取檔案，所以份指引係喺存檔副本睇嘅；佢係 2012 年出，之後可能有更新。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: a page that says plainly which privacy law covers an insurer licensed by the federal government, and how many people ask to see or correct their insurance file. We found neither. Searched 2026-12-25.',
          zh: 'Alberta：有冇網頁清楚講明，由聯邦政府發牌嘅保險公司用邊條私隱法例，同埋有幾多人要求睇或者更正自己嘅保險檔案。兩樣都搵唔到。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-two-policies-cover-the-same-bill', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('vhisTpl'), src('ccPhi'), src('ifecMed'), src('ifecCi'), src('clicTwo'), src('hkfiFile'), src('abActTwo'), src('clhiaG4'), src('clhiaCob'), src('abGovPlan'), src('abHcia'), src('abNonGroup'), src('caDental'), src('caDentalAb'), src('fcacHealth')],
      en: {
        title: 'When two policies cover the same bill',
        q: 'We have cover through work and a policy of our own. When a hospital or dental bill comes, which one pays first, can both pay, and what do we have to tell them?',
        gist: 'Policies that pay back what you spent will not pay the same cost twice: one pays, and the other may pay what is left. Policies that pay a fixed sum usually pay on their own. Tell each insurer about the other, and never claim the same cost twice. Amounts change. Education, never advice.',
        body: [
          'Some policies pay back what you spent, such as hospital, dental and drug cover. Others pay a fixed sum when something happens, such as life cover, critical illness cover or daily hospital cash. That difference decides nearly everything here, so find out which kind each of your policies is.',
          'Two policies that pay back costs do not double the money. One pays first. The other may pay some or all of what is left, up to its own limits. Together they should not pay more than the bill, and you can still be left with a part to pay.',
          'A fixed sum does not depend on the size of a bill, so holding a second policy does not usually reduce it. Check the terms all the same: a policy can set its own limits.',
          'Who pays first? In Hong Kong we found no official order for medical policies, so the terms of each policy decide. In Alberta insurers follow a shared guideline for plans through work, and since October 2026 a private plan pays before the government’s own drug plans.',
          'Claim in order. Send the first insurer the full claim and ask for a written statement of what it paid. Then send the second insurer that statement with copies of the bills. Each has its own deadline, so ask both on the same day and do not let one wait for the other.',
          'Two policies for one bill can mean two premiums and one payment. Before you renew, ask what the second policy would really have added. But be slow to drop your own cover because work gives you some: cover through work can end with the job.',
          'What this means for you: list your policies, mark each one “pays back costs” or “pays a fixed sum”, and keep the list where the family can find it. Tell each insurer about the other, and never claim the same cost twice. Amounts and rules change, so read the official page. Education, never advice.'
        ],
        deeper: [
          'Why cover often leaves you a share: Kenneth Arrow asked in 1963 why so much of the cost of medical care was not insured. Mark Pauly replied in 1968 that people use more care when it costs them nothing, and that everybody’s premium then pays for it. He called this “rational economic behavior”, not bad character.',
          'What that explains here: the share you pay yourself is partly there on purpose. A second policy that fills the gap removes it. That is one likely reason why insurers ask about your other cover and stop at the full bill. This is our reading, not a line from either paper.',
          'A short note that works: “I also have cover with another insurer. Its name and my policy number are below. Do you pay first or second? Which papers do you need, and by what date?” Keep proof of the day you sent it.',
          'Keep the original bills safe. One insurer may ask for originals while the other accepts copies. Ask before you hand them over, and keep a clear copy of every page.',
          'Where to read on: for what a plan at work gives and what ends with the job, see “Cover through work”. If one insurer says that the other should pay and you are stuck in between, see “When a claim is refused”. To look for cover you pay for twice, see “Checking your cover each year”.'
        ]
      },
      zh: {
        title: '兩份保單保同一張單',
        q: '公司有醫保，自己又買咗一份。收到醫院或者牙醫張單，邊份先賠？可唔可以兩份都賠？又要同佢哋講啲乜？',
        gist: '實報實銷嘅保單，唔會為同一筆錢賠兩次：一份賠咗，另一份可能賠剩低嗰部分。賠固定金額嘅保單，通常各賠各。要話俾每間保險公司知你有另一份保單，同一筆錢千祈唔好索償兩次。金額會變。教育，唔係建議。',
        body: [
          '有啲保單係你使幾多就賠返幾多，例如住院、牙科同藥費保障。有啲係發生咗某件事就賠一筆固定嘅錢，例如人壽、危疾或者每日住院現金。呢個分別差唔多決定晒之後所有嘢，所以先搞清楚你每份保單係邊一種。',
          '兩份實報實銷嘅保單，唔會令筆錢變雙倍。一份先賠，另一份可能賠剩低嘅一部分或者全部，但唔會超過佢自己嘅上限。兩份加埋唔應該多過張單，而你自己仲可能要俾一部分。',
          '固定金額同張單幾大冇關係，所以有第二份保單，通常唔會令佢賠少咗。不過都要睇條款，因為保單可以有自己嘅限制。',
          '邊份先賠？香港嘅醫療保單，我哋搵唔到官方次序，所以要睇每份保單嘅條款。Alberta 嘅保險公司對公司計劃有一份共同指引；而由 2026 年 10 月開始，私人計劃要賠先過政府自己嘅藥物計劃。',
          '跟次序索償。將成份申請交俾第一間保險公司，叫佢書面列明賠咗幾多。之後將呢份結算書同單據副本，交俾第二間。兩間各有限期，所以同一日問清楚兩邊，唔好等完一間先理另一間。',
          '兩份保單保同一張單，可能係俾兩份保費，但只係賠一次。續保之前，問清楚第二份其實會多賠幾多。但唔好因為公司有保障，就急住取消自己嗰份：公司嘅保障可能會跟份工一齊完結。',
          '對你嘅意思：列晒你有嘅保單，逐份寫低係「實報實銷」定「固定金額」，放喺屋企人搵到嘅地方。要話俾每間保險公司知你有另一份保單，同一筆錢千祈唔好索償兩次。金額同規則會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解保障成日要你自己俾一部分：Kenneth Arrow 喺 1963 年問，點解咁多醫療開支都冇保險保。Mark Pauly 喺 1968 年回應話，睇醫生唔使自己俾錢，人就會用多啲，而筆錢最後由所有人嘅保費分擔。佢話呢種係理性嘅經濟行為（“rational economic behavior”），唔係人品差。',
          '同呢度有咩關係：要你自己俾嗰部分，某程度上係特登咁設計。第二份保單填返個窿，呢個設計就冇咗作用。保險公司會問你有冇其他保障，又最多只賠到成張單，呢個好可能係其中一個原因。呢個係我哋嘅理解，唔係兩篇論文嘅原文。',
          '一封有用嘅短信：「我喺另一間保險公司都有保障，公司名同保單號碼寫喺下面。你哋係先賠定後賠？要啲乜文件？限期係幾時？」寄出嗰日嘅證明要留底。',
          '單據正本要收好。可能一間要正本，另一間收副本。交出去之前問清楚，每一頁都留一份清晰嘅副本。',
          '可以再睇：公司計劃俾到啲乜、離職之後咩會完結，見「公司提供嘅保障：份工俾到啲乜，走嗰日剩返啲乜」。一間話應該由另一間賠，你夾喺中間，見「索償俾人拒絕」。想搵下有冇重複俾錢嘅保障，見「每年檢查一次保障」。'
        ]
      },
      figures: [
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, a certified plan under the Voluntary Health Insurance Scheme (Standard Plan template, Part 2, s. 18): if you have other cover, you have “the right to claim under any such other insurance coverage or this Certified Plan”. If another policy has already paid all or part of the expenses, this one pays only the eligible part “not compensated by any such other insurance coverage”. So you may choose where to start.',
          zh: '香港，自願醫保認可產品（標準計劃範本第 2 部第 18 條）：你有其他保障，可以揀向另一份或者呢份索償（“the right to claim under any such other insurance coverage or this Certified Plan”）。如果另一份已經賠咗全部或者部分開支，呢份只會賠未獲補償嘅合資格部分（“not compensated by any such other insurance coverage”）。所以由邊份開始，你可以揀。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, why the same plan cannot pay twice: its benefits are paid “on a reimbursement basis of the actual amounts” of eligible expenses, up to the policy’s limits (Part 1). Part 7 also leaves out expenses already reimbursed under any law, medical program or insurance policy.',
          zh: '香港，點解同一份計劃唔會賠兩次：佢按合資格開支嘅實際金額實報實銷（“on a reimbursement basis of the actual amounts”），以保單上限為限（第 1 部）。第 7 部亦列明，已經由法例、醫療計劃或者保險賠返嘅開支唔保。' },
        { label: 'reported', src: 'clicTwo',
          en: 'Hong Kong, a worked example from the Community Legal Information Centre: two medical policies, each with a limit of HK$10,000, and a bill of HK$15,000. One pays HK$10,000 and the other HK$5,000, not HK$10,000 each. It says that “a policyholder can claim under all of his insurance policies”, but the terms may adjust what each one pays.',
          zh: '香港，社區法網嘅例子：兩份醫療保單，每份上限 HK$10,000，張單係 HK$15,000。一份賠 HK$10,000，另一份賠 HK$5,000，唔係每份都賠 HK$10,000。佢話你可以向所有保單索償（“a policyholder can claim under all of his insurance policies”），但條款可能會調整每份賠幾多。' },
        { label: 'official', src: 'ccPhi',
          en: 'Hong Kong, what the small print usually says: the Consumer Council read 18 medical policies for a report in 2019. In 14 of them the “other insurance” clause pays only what another policy does not cover. Another 3 use a different rule: no payment if another policy pays, or only a share. 1 has no such clause.',
          zh: '香港，細字通常點寫：消費者委員會 2019 年嘅報告睇咗 18 份醫療保單。其中 14 份嘅「其他保險」條款，只賠另一份保單冇賠到嘅部分。另外 3 份用其他規則：另一份有賠就唔賠，或者只賠一個比例。有 1 份冇呢類條款。' },
        { label: 'official', src: 'ccPhi',
          en: 'Hong Kong, the worst case, from the same 2019 report: when two policies each point to the other, a policyholder “may obtain no reimbursement from any policies at all for the same risk”. It says “The law on double insurance is unclear” and that each case turns on its own facts. In no case will you get “more than what he/she has actually lost”. So read both clauses before you buy a second policy.',
          zh: '香港，最壞嘅情況，出自同一份 2019 年報告：兩份保單互相推俾對方，投保人可能一份都賠唔到（“may obtain no reimbursement from any policies at all for the same risk”）。報告話雙重保險嘅法律並唔清晰（“The law on double insurance is unclear”），要逐單睇。無論點，你都唔會攞到多過實際損失嘅錢（“more than what he/she has actually lost”）。所以買第二份之前，兩份嘅條款都要睇。' },
        { label: 'official', src: 'ifecMed',
          en: 'Hong Kong, daily hospital cash is a different kind of cover: the Investor and Financial Education Council describes “a fixed cash benefit for every single day you stay in a hospital”. It counts days, not the bill.',
          zh: '香港，每日住院現金係另一種保障：投資者及理財教育委員會形容為住院每一日賠一筆固定現金（“a fixed cash benefit for every single day you stay in a hospital”）。佢計日數，唔係計張單。' },
        { label: 'official', src: 'ifecCi',
          en: 'Hong Kong, critical illness cover “pays out a lump-sum upon confirmed medical diagnosis”. But read which type you have. Some insurers sell another form: “They pay health providers directly for the treatment costs”. That form follows the bill, so it can overlap with your medical policy.',
          zh: '香港，危疾保險係確診之後賠一筆過（“pays out a lump-sum upon confirmed medical diagnosis”）。但要睇清楚你嗰份係邊一種。有啲保險公司有另一種形式，直接將治療費俾醫療機構（“They pay health providers directly for the treatment costs”）。呢種跟住張單行，所以可能同你份醫療保單重疊。' },
        { label: 'reported', src: 'clicTwo',
          en: 'Hong Kong, life cover: the Community Legal Information Centre says that if nothing is wrong with the claim, such as fraud, a life insurer pays in full “regardless of there being other policies under which claims could also be made”. So two life policies can both pay.',
          zh: '香港，人壽保險：社區法網話，只要索償冇詐騙一類問題，人壽保險公司就會全數賠償，唔理你有冇其他保單可以索償（“regardless of there being other policies under which claims could also be made”）。所以兩份人壽保單可以兩份都賠。' },
        { label: 'official', src: 'hkfiFile',
          en: 'Hong Kong, claiming the same cost twice: the Hong Kong Federation of Insurers says of insurance fraud that “the common ones are duplicated claims and fabricating the loss”, and that its shared claims database is there to find them. Asking a second insurer for the unpaid part, with the first one’s statement attached, is open. Hiding the first payment is not.',
          zh: '香港，同一筆錢索償兩次：香港保險業聯會話，常見嘅保險詐騙係重複索償同虛報損失（“the common ones are duplicated claims and fabricating the loss”），而佢哋共用嘅索償資料庫就係用嚟搵呢啲個案。附上第一間嘅結算書，向第二間索償未賠嘅部分，係公開透明；隱瞞第一間已經賠咗，就唔係。' },
        { label: 'official', src: 'abActTwo',
          en: 'Alberta, what the Insurance Act says: for insurance such as home cover, s. 544 makes insurers that cover the same loss each pay a “rateable proportion of the loss”. But s. 513 keeps that part of the Act away from life and from accident and sickness insurance. We found no rule in the accident and sickness part on which policy pays first. So for health and dental bills the order comes from the policies and the industry’s guideline.',
          zh: 'Alberta，Insurance Act 點講：家居保險一類，第 544 條要保障同一損失嘅保險公司按比例分擔（“rateable proportion of the loss”）。但第 513 條列明，嗰部分唔適用於人壽，亦唔適用於意外及疾病保險。喺意外及疾病嗰部分，我哋搵唔到邊份保單先賠嘅規則。所以醫療同牙科單嘅次序，係跟保單條款同業界指引。' },
        { label: 'market', src: 'clhiaG4',
          en: 'Canada, the insurers’ own guideline for plans through work (CLHIA Guideline G4, 2016): the plan where you are the employee pays first, and the plan where you are covered as a spouse or child pays second. With two jobs, full-time comes before part-time, and part-time before a retiree plan. The payments together “cannot exceed 100% of the Eligible Medical Expense or Eligible Dental Expense”, and “may be less than the submitted amount”.',
          zh: '加拿大，保險公司自己為公司計劃定嘅指引（CLHIA Guideline G4，2016 年）：你以僱員身份受保嗰份先賠，以配偶或者子女身份受保嗰份後賠。有兩份工，全職先過兼職，兼職先過退休計劃。加埋唔可以超過合資格開支嘅 100%（“cannot exceed 100% of the Eligible Medical Expense or Eligible Dental Expense”），亦可能少過你交嘅金額（“may be less than the submitted amount”）。' },
        { label: 'market', src: 'clhiaG4',
          en: 'Canada, the birthday rule for a child covered by both parents’ plans (same guideline): first comes “The Group Plan of the parent with the earlier birthdate (month/day)” in the calendar year. The year of birth does not matter. If the birthdays are the same, it goes by “the alphabetical order of the parents’ first names”. If only one parent has custody, first comes “The Group Plan of the parent with custody of the Dependent Child”.',
          zh: '加拿大，仔女同時受父母兩份計劃保障，用生日規則（同一份指引）：一年之中生日較早嗰位家長嘅計劃先賠（“The Group Plan of the parent with the earlier birthdate (month/day)”），只睇月日，唔睇出生年份。同一日生日，就按父母名字嘅字母次序（“the alphabetical order of the parents’ first names”）。如果只有一方有撫養權，就由有撫養權嗰方嘅計劃先賠（“The Group Plan of the parent with custody of the Dependent Child”）。' },
        { label: 'illustrative',
          en: 'Teaching example with made-up numbers: a C$1,000 dental bill, all of it eligible. The first plan pays 70%, so C$700. The second plan pays 80% when it is alone, which would be C$800, but only C$300 is left, so it pays C$300. Together they pay C$1,000, not C$1,500. If the second plan paid only 20%, it would add C$200 and you would pay C$100.',
          zh: '教學示範，數字係編出嚟：一張 C$1,000 牙科單，全部合資格。第一份計劃賠 70%，即係 C$700。第二份單獨計會賠 80%，即係 C$800，但只剩返 C$300 未賠，所以佢賠 C$300。兩份加埋賠 C$1,000，唔係 C$1,500。如果第二份只賠 20%，就會多賠 C$200，你自己俾 C$100。' },
        { label: 'market', src: 'clhiaCob',
          en: 'Canada, three questions families ask, answered by the insurers’ trade body. You cannot pick the better plan to go first: “insurers would not change the order of payers based on which plan offers better coverage”. A policy you bought yourself usually comes after the plan at work: “individual plans are generally considered secondary to group plans”, but its own wording decides. After a remarriage with joint custody, “stepparent plans do not override the birthday rule”.',
          zh: '加拿大，三條家庭常問嘅問題，由業界組織解答。你唔可以揀保障好啲嗰份先賠（“insurers would not change the order of payers based on which plan offers better coverage”）。自己買嘅保單通常排喺公司計劃之後（“individual plans are generally considered secondary to group plans”），但要睇佢自己嘅條款。再婚而又共同撫養，繼父母嘅計劃唔會改變生日規則（“stepparent plans do not override the birthday rule”）。' },
        { label: 'market', src: 'clhiaG4',
          en: 'Canada, the paper that links the two claims: under the same guideline the first plan gives you “a complete Explanation of Benefits (EOB)” with the charges and what it paid. The second plan asks for that and copies of the receipts. If you claim online or at the clinic, it is your job to name every plan you have.',
          zh: '加拿大，連住兩次索償嘅文件：按同一份指引，第一份計劃會俾一份完整嘅賠償說明（“a complete Explanation of Benefits (EOB)”），列明收費同賠咗幾多。第二份計劃會要呢份文件同收據副本。如果喺網上或者診所直接索償，你有責任講出你有嘅每一份計劃。' },
        { label: 'official', src: 'abGovPlan',
          en: 'Alberta, a real plan that works this way: the Government of Alberta’s own staff handbook says that you and your spouse “should submit claims under your own benefit plan first”, then send what is left to the other plan. For children it is “the plan of the parent with the birthday earliest in the calendar year”.',
          zh: 'Alberta，一份真係咁運作嘅計劃：Alberta 政府嘅員工手冊話，你同配偶應該先向自己嗰份計劃索償（“should submit claims under your own benefit plan first”），剩低嘅再交俾另一份。仔女就先用一年之中生日最早嗰位家長嘅計劃（“the plan of the parent with the birthday earliest in the calendar year”）。' },
        { label: 'official', src: 'abHcia',
          en: 'Alberta, a new order since 1 October 2026 (Alberta Health Care Insurance Act, s. 77): the government’s own drug and supplemental plans now pay last. If you can claim from a private plan, “no drug and supplemental benefit shall be paid under a public drug and supplemental benefits plan” until you have claimed there. After that the public plan may pay, by its own rules, no more than the part “not paid by the alternative payor”. Older guides may still show the government paying first.',
          zh: 'Alberta，由 2026 年 10 月 1 日起嘅新次序（Alberta Health Care Insurance Act 第 77 條）：政府自己嘅藥物同補充保障計劃，而家排最後。你可以向私人計劃索償嘅話，未索償之前公共計劃唔會賠（“no drug and supplemental benefit shall be paid under a public drug and supplemental benefits plan”）。之後公共計劃可以按自己嘅規則賠，但唔會多過私人計劃冇賠嘅部分（“not paid by the alternative payor”）。舊指南可能仲寫住政府先賠。' },
        { label: 'official', src: 'abNonGroup',
          en: 'Alberta, what that asks of you at the pharmacy: the government’s Non-Group Coverage page says that “where private or other coverage is available, it pays first”. Albertans are “required to inform their pharmacy about all drug and supplemental health benefit coverage” they have. So bring every benefit card.',
          zh: 'Alberta，去藥房要做啲乜：政府嘅 Non-Group Coverage 網頁話，有私人或者其他保障，就由佢先賠（“where private or other coverage is available, it pays first”）。你必須話俾藥房知你有嘅所有藥物同補充醫療保障（“required to inform their pharmacy about all drug and supplemental health benefit coverage”）。所以每張保障卡都要帶去。' },
        { label: 'official', src: 'abHcia',
          en: 'Alberta, doctors and hospitals (same Act, s. 26): an insurer may not sell residents “indemnification for all or part of the cost of any basic health services”, which include the doctor and hospital services the health plan insures. There are exceptions, such as costs outside Alberta above what the plan pays. So a private plan here mostly sits beside the public one and does not pay the same bill.',
          zh: 'Alberta，睇醫生同住院（同一條法例第 26 條）：保險公司唔可以賣保障，賠居民基本醫療服務嘅全部或者部分費用（“indemnification for all or part of the cost of any basic health services”），當中包括公共醫療計劃保嘅醫生同醫院服務。有例外，例如喺 Alberta 以外、超出公共計劃賠償嘅費用。所以呢度嘅私人計劃，多數係補公共計劃冇包嘅嘢，唔係賠同一張單。' },
        { label: 'official', src: 'caDental',
          en: 'Canada, the federal dental plan does not sit beside a private one: to join, “you cannot have access to private dental insurance or coverage”. That holds even if “you decided not to enroll in it” or “it does not cover the full cost of your dental care”. So check a plan at work before you apply.',
          zh: '加拿大，聯邦牙科計劃唔可以同私人計劃並存：要參加，就唔可以有私人牙科保障可用（“you cannot have access to private dental insurance or coverage”）。就算你自己揀咗唔參加（“you decided not to enroll in it”），或者嗰份保障賠唔晒（“it does not cover the full cost of your dental care”），都一樣。所以申請之前，先查清楚公司有冇牙科計劃。' },
        { label: 'official', src: 'caDentalAb',
          en: 'Alberta, the federal dental plan (CDCP) and the province’s dental help: “The CDCP will be the primary payor for Alberta’s low-income health benefits programs” and for its seniors’ dental program, and Alberta’s program may pay some of the rest. For patients with a private plan, “providers must not submit their claims to the CDCP”.',
          zh: 'Alberta，聯邦牙科計劃（CDCP）同省政府嘅牙科資助：低收入醫療福利計劃同長者牙科計劃，都係 CDCP 先賠（“The CDCP will be the primary payor for Alberta’s low-income health benefits programs”），Alberta 嘅計劃可能再賠一部分。病人有私人計劃，牙醫就唔可以向 CDCP 索償（“providers must not submit their claims to the CDCP”）。' },
        { label: 'official', src: 'fcacHealth',
          en: 'Canada, critical illness cover is usually a fixed sum: the federal consumer agency describes “a one-time lump-sum payment if you’re diagnosed with a critical illness”. It is not tied to a bill, so the order above, which is for health and dental plans, does not deal with it.',
          zh: '加拿大，危疾保險通常係固定金額：聯邦消費者機構形容為確診危疾之後一次過賠一筆錢（“a one-time lump-sum payment if you’re diagnosed with a critical illness”）。佢唔跟張單行，所以上面嗰個次序只係講醫療同牙科計劃，唔包佢。' },
        { label: 'unverified',
          en: 'Hong Kong: an official order for which medical policy pays first, and how many families pay for two policies that cover the same bill. We found neither. The Insurance Authority’s pages refuse automated reading, so we could not check what they say. The Consumer Council’s count is from 2019, so policy wording may have changed since. Searched 2026-12-25.',
          zh: '香港：邊份醫療保單先賠嘅官方次序，同埋有幾多家庭俾緊兩份保費去保同一張單。兩樣都搵唔到。保險業監管局嘅網頁拒絕自動讀取，所以我哋核對唔到佢點講。消費者委員會嘅統計係 2019 年，之後保單條款可能有變。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many families hold two plans, and how much goes unclaimed because nobody sent the rest to the second one. We found no official count. The insurers’ guideline dates from 2016 and says that government plans usually pay first unless a law says otherwise; Alberta’s law now does, for its drug and supplemental plans. Searched 2026-12-25.',
          zh: 'Alberta：有幾多家庭有兩份計劃，又有幾多錢因為冇人將剩低嘅單交俾第二份而冇索償到。搵唔到官方統計。業界指引係 2016 年出，話政府計劃通常先賠，除非法例另有規定；Alberta 嘅藥物同補充保障計劃，而家法例就係另有規定。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-a-baby-is-coming', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('haBaby'), src('haAnte'), src('ldMat'), src('ldPat'), src('csoBonus'), src('vhisTpl'), src('vhisRules'), src('tenBaby'), src('fwdBaby'), src('cignaBaby'), src('ahcipBaby'), src('ahsMidwife'), src('eiBaby'), src('eiRates'), src('eiBabyElig'), src('abLeave'), src('abBirth'), src('ahcipAdd'), src('ahcipKid'), src('abGovPlan')],
      en: {
        title: 'When a baby is coming',
        q: 'We are expecting, or hoping to be. What do public care and paid leave already give us, is maternity cover worth having, and when can the baby be covered?',
        gist: 'Public care and paid leave already do much of the work, but you have to claim them in time. Maternity cover often makes you wait nine months to two years, so it rarely helps once you are pregnant. Check the waiting period before you rely on a policy. Amounts change. Education, never advice.',
        body: [
          'Start with what you already have. In both places a resident can give birth in a public hospital for little or nothing. Paid leave comes from the employer in Hong Kong and from Employment Insurance in Canada. Neither replaces a full wage, so the gap to plan for is often the pay, not the hospital.',
          'Maternity cover pays for a choice, such as a private hospital or your own doctor. Hong Kong’s standard medical plan leaves pregnancy and birth out. The plans we found that include it cost a good deal and start paying only after a wait of nine months to two years. Some pay for listed complications and not for a normal birth.',
          'So the date matters more than the brochure. Ask three things: when does the waiting period start, must it be over before conception, before a complication is diagnosed or before the birth, and what is the most it pays. If you are already pregnant, assume this pregnancy is not covered until the insurer says otherwise in writing.',
          'The baby is a separate person to insure. A newborn is not on your medical policy just because you are. In Hong Kong a standard plan can be applied for from the age of fifteen days, and the insurer may still say no. In Alberta, add the baby to the health plan, and tell the plan at work within its time limit.',
          'Watch the deadlines. Hong Kong: tell the employer about the pregnancy, and ask for the baby bonus when you register the birth. Alberta: give the employer written notice before the leave, apply for the federal benefit soon after the last day of work, then register the birth.',
          'Your own cover comes first. A baby depends on the people who earn and care for it. If anyone will depend on your pay, look at life and disability cover for the parents before anything sold for the baby.',
          'What this means for you: write down the due date and count back. Mark the notice to the employer, the public benefits and any waiting period. Check the waiting period before you rely on a policy, and claim the public benefits in time. Amounts change, so read the official page. Education, never advice.'
        ],
        deeper: [
          'Why insurers make you wait: George Akerlof wrote in 1970 that as the price of medical insurance rises, the people who still buy it are those “increasingly certain that they will need the insurance”. A birth is a clear case, because a family can plan it and the insurer cannot see the plan.',
          'Has anyone measured it? In 2017 Yao, Schmit and Sydnor published a study of a small health insurance program in Pakistan. About two in five claims were for pregnancy, and they found strong signs that people joined and renewed because of it. They suggested that governments could pay for pregnancy care and leave the rest to insurers. That is close to what Hong Kong and Alberta do.',
          'What that explains here: a waiting period is a door that shuts once the need is known. It is not a judgment on you. It also means that the price of maternity cover is partly your own hospital bill, paid in advance. This is our reading, not a line from either paper.',
          'A sum worth doing before you buy: add up the premiums you would pay through the waiting period and the pregnancy, then set them beside the most the plan pays for a birth. If the two are close, you are mostly moving your own money. What may be left is help with a rare and expensive complication, so read that line first.',
          'Where to read on: for what a policy on the child adds, see “Cover for a child”. For the booklet at work, see “Cover through work”. If you have no employer, see “When you work for yourself”, because the federal benefit has to be joined well before a claim. If you have just moved, see “Moving with a policy”.'
        ]
      },
      zh: {
        title: '就快有BB',
        q: '我哋就快有BB，或者打算生。公立醫療同有薪假期本身已經俾到啲乜？生育保險值唔值得買？BB 幾時先可以有保障？',
        gist: '公立醫療同有薪假期本身已經做咗好多，但要趕喺期限之前申請。生育保險好多時要等九個月到兩年先開始賠，所以有咗先買，好少幫到手。靠保單之前，先查清楚等候期。金額會變。教育，唔係建議。',
        body: [
          '先睇已經有嘅嘢。兩個地方嘅居民都可以喺公立醫院生，收費好低，甚至唔使錢。有薪假期喺香港由僱主俾，喺加拿大由就業保險俾。兩樣都唔係全份人工，所以要準備嘅缺口，好多時係人工，唔係醫院單。',
          '生育保險買嘅係選擇，例如私家醫院或者自己揀嘅醫生。香港嘅標準醫保計劃唔包懷孕同分娩。我哋搵到有包嘅計劃都唔平，而且要等九個月到兩年先開始賠。有啲只賠列明嘅併發症，唔賠正常分娩。',
          '所以日期緊要過小冊子。問清楚三樣嘢：等候期由邊日開始計；要喺懷孕之前、確診併發症之前，定係出世之前等完；最多賠幾多。如果已經有咗，就當今次懷孕冇得保，除非保險公司用書面話有。',
          'BB 係另一個要投保嘅人。你有醫保，唔等於初生嬰兒都有。香港嘅標準計劃，出世滿十五日就可以申請，但保險公司仍然可以拒絕。喺 Alberta，要將 BB 加入公共醫療計劃，亦要喺期限之內通知公司嘅福利計劃。',
          '留意期限。香港：要通知僱主你有咗，登記出生嗰陣一齊申請新生嬰兒獎勵金。Alberta：放假之前要書面通知僱主，停工之後盡快申請聯邦福利，然後登記出生。',
          '先保好自己。BB 靠嘅係賺錢同照顧佢嘅人。如果有人要靠你份人工，先睇父母嘅人壽同傷殘保障，再睇賣俾 BB 嘅嘢。',
          '對你嘅意思：寫低預產期，由嗰日倒數返轉頭。記低幾時要通知僱主、幾時要申請公共福利，同埋等候期幾時完。靠保單之前，先查清楚等候期；公共福利要趕喺期限之前申請。金額會變，要睇返官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解保險公司要你等：George Akerlof 喺 1970 年寫過，醫療保險越貴，仲肯買嘅人，就越係肯定自己會用得着嘅人（“increasingly certain that they will need the insurance”）。生仔係好清楚嘅例子：一家人可以計劃，但保險公司睇唔到你嘅計劃。',
          '有冇人量度過？Yao、Schmit 同 Sydnor 喺 2017 年發表過一份研究，講巴基斯坦一個小額醫療保險計劃。大約五分之二嘅索償同懷孕有關，而且有好強嘅跡象顯示，有人係因為懷孕先加入同續保。佢哋提出可以由政府負責懷孕嘅醫療，其餘留俾保險公司。香港同 Alberta 嘅做法，同呢個諗法好接近。',
          '用嚟解釋呢度嘅嘢：等候期係一道門，需要一明朗就閂。唔係針對你。亦即係話，生育保險嘅保費，有部分其實係你自己嘅醫院單，只係預先俾咗。呢個係我哋嘅理解，唔係兩篇論文嘅原文。',
          '買之前值得計一計：將等候期加埋懷孕期間要俾嘅保費加起嚟，再同計劃最多賠幾多分娩費用比較。兩個數差唔多嘅話，你多數只係將自己嘅錢搬嚟搬去。剩低嘅價值，可能係罕見又貴嘅併發症，所以先睇嗰一行。',
          '想睇多啲：仔女嘅保單加到啲乜，見「仔女嘅保障」。公司嘅福利小冊子，見「公司提供嘅保障：份工俾到啲乜，走嗰日剩返啲乜」。冇僱主嘅話，見「自己做老闆嗰陣」，因為聯邦福利要喺索償之前好早就加入。啱啱搬嚟，見「帶住保單搬屋：香港同 Alberta 之間」。'
        ]
      },
      figures: [
        { label: 'official', src: 'haBaby',
          en: 'Hong Kong, giving birth in a public hospital as an eligible person, mainly a Hong Kong Identity Card holder: HK$300 a day for a general bed, fees since 1 January 2026. Days are counted to midnight, so a two-night stay is three days, HK$900 (computed by OpenInsurance). A baby who has to stay on is charged half: “babies who cannot be discharged at the same time as their mothers are charged half the maintenance fees”.',
          zh: '香港，合資格人士（主要係香港身份證持有人）喺公立醫院生仔：普通病床每日 HK$300，2026 年 1 月 1 日起嘅收費。日數計到半夜，所以住兩晚當三日，即係 HK$900（OpenInsurance 計算）。BB 要留院嘅話收半價（“babies who cannot be discharged at the same time as their mothers are charged half the maintenance fees”）。' },
        { label: 'official', src: 'haBaby',
          en: 'Hong Kong, the same birth for a mother who is not an eligible person: at least HK$74,000 with a confirmed booking and a check-up at the hospital, and HK$130,000 without. That covers the delivery and “three days (two nights) of hospitalisation”. The booked charge may be refunded, less what was used, if she becomes eligible “after payment of the minimum charge but before the delivery”.',
          zh: '香港，唔係合資格人士嘅媽媽，同一次分娩：已確認預約而又喺醫院做過產檢，最少 HK$74,000；冇嘅話 HK$130,000。包分娩同三日兩夜住院（“three days (two nights) of hospitalisation”）。如果俾咗錢之後、分娩之前變成合資格人士（“after payment of the minimum charge but before the delivery”），有預約嗰筆可以申請退款，但要扣返用咗嘅服務。' },
        { label: 'official', src: 'haAnte',
          en: 'Hong Kong, check-ups before the birth: since 6 July 2026 they are moving from the Maternal and Child Health Centres to the Hospital Authority, which “will provide one-stop antenatal services to all pregnant women planning to give birth in public hospitals”. The first visit is booked with the hospital, in person or in the “HA Go” app. Prince of Wales Hospital follows in 2027. The fee arrangements “will remain unchanged”. Older guides still send you to a health centre first.',
          zh: '香港，產前檢查：由 2026 年 7 月 6 日起，逐步由母嬰健康院轉去醫院管理局。醫管局會為所有打算喺公立醫院生嘅孕婦提供一站式產檢（“will provide one-stop antenatal services to all pregnant women planning to give birth in public hospitals”）。第一次要向醫院預約，可以親身去，或者用「HA Go」應用程式。威爾斯親王醫院 2027 年先轉。收費安排維持不變（“will remain unchanged”）。舊指南可能仲叫你先去健康院。' },
        { label: 'official', src: 'ldMat',
          en: 'Hong Kong, maternity leave: 14 weeks, for an employee on a continuous contract who has given notice. It is paid if she has worked “under a continuous contract for not less than 40 weeks” before the leave starts, at “four-fifths” of her average daily wage. The employer pays all of it, and the pay for weeks 11 to 14 is capped at HK$80,000, which the employer can claim back from the government.',
          zh: '香港，產假：連續性合約嘅僱員通知咗僱主，就有 14 個星期。放假之前做滿 40 個星期（“under a continuous contract for not less than 40 weeks”）就有薪，每日係平均工資嘅五分四（“four-fifths”）。全部由僱主先俾；第 11 至 14 個星期嘅產假薪酬上限係 HK$80,000，僱主可以向政府申請發還。' },
        { label: 'official', src: 'ldMat',
          en: 'Hong Kong, why the notice matters: “An employer is prohibited from dismissing a pregnant employee” from the day a medical certificate confirms the pregnancy, once she is on a continuous contract and has served notice. If she is dismissed before giving notice, she can give it straight away and the dismissal must be withdrawn. There are exceptions, such as serious misconduct. Keep a copy of the notice.',
          zh: '香港，點解要俾通知：有連續性合約而又通知咗僱主嘅孕婦，由醫生證明確認懷孕嗰日起，僱主唔可以解僱佢（“An employer is prohibited from dismissing a pregnant employee”）。如果未通知就俾人解僱，可以即刻補返通知，僱主就要收回解僱。有例外，例如嚴重過失。通知要留副本。' },
        { label: 'official', src: 'ldPat',
          en: 'Hong Kong, paternity leave: 5 days for each birth, together or apart, from 4 weeks before the expected date to 14 weeks from the birth. It is paid at four-fifths after 40 weeks of continuous work. Tell the employer “at least 3 months before the expected date of delivery”, or, failing that, give the date at least 5 days ahead. The father “is not required to be married to the mother”.',
          zh: '香港，侍產假：每次分娩 5 日，可以一次過放或者分開放，由預產期前 4 個星期到出世起計 14 個星期。連續做滿 40 個星期就有五分四人工。要喺預產期前最少 3 個月通知僱主（“at least 3 months before the expected date of delivery”）；趕唔切嘅話，放假前最少 5 日講明邊日放。爸爸唔使同媽媽結咗婚（“is not required to be married to the mother”）。' },
        { label: 'official', src: 'csoBonus',
          en: 'Hong Kong, the Newborn Baby Bonus: HK$20,000 for a baby born in Hong Kong up to 24 October 2029, and HK$30,000 for a second or later child born from 16 September 2026. Only earlier children born in Hong Kong are counted. One parent must be a permanent resident. Apply “within a period of 42 days after the day of the birth” when you register the birth; otherwise “within 6 calendar months”. It is not paid unless a parent applies.',
          zh: '香港，新生嬰兒獎勵金：2029 年 10 月 24 日或之前喺香港出世嘅 BB 有 HK$20,000；2026 年 9 月 16 日起出世嘅第二個或之後嘅仔女有 HK$30,000，只計喺香港出世嘅兄姊。父母其中一個要係永久性居民。出世後 42 日內（“within a period of 42 days after the day of the birth”）登記出生嗰陣一齊申請；趕唔切就要喺 6 個月內（“within 6 calendar months”）。要由父母申請先有。' },
        { label: 'official', src: 'vhisTpl',
          en: 'Hong Kong, the government’s standard medical plan (VHIS) leaves this out: costs “relating to maternity conditions and its complications”, including pregnancy tests, childbirth and miscarriage. For the baby, “any neo-natal abnormalities developed within six (6) months of birth” count as conditions it was born with. “Cover for a child” explains how the plan treats those.',
          zh: '香港，政府標準醫療計劃（自願醫保）唔包：同懷孕、分娩及其併發症有關嘅費用（“relating to maternity conditions and its complications”），包括驗孕、分娩同流產。至於 BB，出世 6 個月內出現嘅異常（“any neo-natal abnormalities developed within six (6) months of birth”）當係先天性疾病。計劃點處理先天性疾病，見「仔女嘅保障」。' },
        { label: 'official', src: 'vhisRules',
          en: 'Hong Kong, the earliest age for the baby’s own standard plan: 15 days. Insurers are “required to consider applications” from that age. That is not a promise to accept, and a plan starts on its own date, not at birth.',
          zh: '香港，BB 自己嘅標準計劃，最早 15 日大可以申請。保險公司要考慮申請（“required to consider applications”），但唔等於一定收，而且保障係由保單生效日開始，唔係由出世開始。' },
        { label: 'market', src: 'tenBaby',
          en: 'Hong Kong, four plans with maternity cover, compared by 10Life, a comparison site that also sells insurance, for a woman of 30 in April 2025. Waiting periods: 9, 9, 12 and 18 months. Premium for a year: HK$37,938 to HK$187,988 with the medical plan itself. Most they pay for a natural birth: HK$28,000 to HK$117,000. It says that “all maternity riders cost at least 70% more than the basic premium”. Examples, never a recommendation.',
          zh: '香港，四個包生育嘅計劃，由 10Life（亦有賣保險嘅比較網站）比較，以 30 歲女性計，2025 年 4 月數據。等候期：9、9、12 同 18 個月。一年保費連醫療計劃本身：HK$37,938 至 HK$187,988。自然分娩最多賠：HK$28,000 至 HK$117,000。佢話所有生育附加保障，都比基本保費貴最少 70%（“all maternity riders cost at least 70% more than the basic premium”）。只作例子，唔係推介。' },
        { label: 'market', src: 'fwdBaby',
          en: 'Hong Kong, a plan that covers trouble and not a normal birth: one level of FWD’s One-n-All medical plan (brochure code PMH252AE2507) pays for surgery for 12 listed complications, such as ectopic pregnancy and pre-eclampsia, and only if “diagnosis of such pregnancy complication is at least 12 months after the Policy Date”. An example, never a recommendation.',
          zh: '香港，有啲計劃保出事，唔保正常分娩：富衛 One-n-All 醫療計劃其中一個級別（小冊子編號 PMH252AE2507），賠 12 種列明併發症嘅手術費，例如宮外孕同先兆子癇，而且要喺保單日期最少 12 個月之後先確診（“diagnosis of such pregnancy complication is at least 12 months after the Policy Date”）。只作例子，唔係推介。' },
        { label: 'market', src: 'cignaBaby',
          en: 'Hong Kong, a longer wait: Cigna’s Global Health Options (summary of February 2025) starts maternity cover for treatment in Hong Kong only after the mother has been covered for 24 months, and leaves it out of its lowest level. Newborn care runs for up to 90 days, “once either parent has been covered by the policy for a continuous period of twenty four (24) months”, and the baby “may be required to be medically underwritten”. An example, never a recommendation.',
          zh: '香港，等得更耐嘅例子：信諾 Global Health Options（2025 年 2 月摘要），喺香港生，媽媽要受保滿 24 個月先有生育保障，最低級別冇呢樣。初生嬰兒護理最長 90 日，要父母其中一個連續受保滿 24 個月（“once either parent has been covered by the policy for a continuous period of twenty four (24) months”），而 BB 可能要核保（“may be required to be medically underwritten”）。只作例子，唔係推介。' },
        { label: 'illustrative',
          en: 'Teaching example with made-up wages, before any tax. Hong Kong: an average of HK$1,000 a day gives HK$800 a day, so HK$78,400 over the 98 days of maternity leave and HK$4,000 for 5 days of paternity leave. Alberta: C$1,000 a week gives C$550 a week, so C$27,500 over 15 weeks of maternity and 35 weeks of standard parental benefits. The extended choice pays C$330 a week for 61 weeks: C$20,130 in place of C$19,250, but spread over 26 more weeks.',
          zh: '教學示範，人工係編出嚟，未計稅。香港：平均每日 HK$1,000，即係每日有 HK$800，98 日產假共 HK$78,400，5 日侍產假共 HK$4,000。Alberta：每週 C$1,000，即係每週有 C$550，15 週生育福利加 35 週標準育兒福利共 C$27,500。揀延長嘅話，每週 C$330，共 61 週：C$20,130，標準就係 C$19,250，但要分多 26 週嚟使。' },
        { label: 'official', src: 'ahcipBaby',
          en: 'Alberta, the birth itself: the health plan gives registered residents “full coverage for medically necessary physician services” and hospital care, with “accommodations at a standard level and meals”. It does not pay for “private and semi-private hospital rooms (unless medically necessary)”. A room upgrade is the kind of cost a plan at work may pay, so check its booklet.',
          zh: 'Alberta，分娩本身：公共醫療計劃為已登記嘅居民全數支付必需嘅醫生服務（“full coverage for medically necessary physician services”）同住院，包標準病房同膳食（“accommodations at a standard level and meals”）。唔包私家同半私家病房，除非醫療上必需（“private and semi-private hospital rooms (unless medically necessary)”）。升級病房嘅錢，公司福利計劃可能會賠，要睇小冊子。' },
        { label: 'official', src: 'ahsMidwife',
          en: 'Alberta, a midwife instead of a doctor: “Midwifery care is publicly funded in Alberta.” You find one through the Alberta Association of Midwives. Check that the midwife is registered with the College of Midwives of Alberta.',
          zh: 'Alberta，想由助產士跟，唔用醫生：助產士服務由公帑資助（“Midwifery care is publicly funded in Alberta.”）。可以經 Alberta Association of Midwives 搵，並查清楚佢有冇喺 College of Midwives of Alberta 註冊。' },
        { label: 'official', src: 'eiBaby',
          en: 'Alberta, how long the federal benefit (Employment Insurance) pays: 15 weeks of maternity benefits for the mother, then parental benefits. Standard: up to 35 weeks for one parent, 40 if shared, at 55% of earnings. Extended: up to 61 weeks for one parent, 69 if shared, at 33%. For claims starting in 2026 the most is C$729 and C$437 a week. Once a parental payment is made, the choice “can\'t be changed”. Apply as soon as you stop work: “If you wait more than 4 weeks after your last day of work to apply, you may lose benefits.”',
          zh: 'Alberta，聯邦福利（就業保險，EI）俾幾耐：媽媽有 15 週生育福利，之後係育兒福利。標準：一位家長最多 35 週，分享就 40 週，收入嘅 55%。延長：一位家長最多 61 週，分享就 69 週，收入嘅 33%。2026 年開始嘅申請，每週最多 C$729 同 C$437。出咗第一筆育兒福利之後，就唔可以改（“can\'t be changed”）。一停工就要申請，等多過 4 週可能會少咗福利（“If you wait more than 4 weeks after your last day of work to apply, you may lose benefits.”）。' },
        { label: 'official', src: 'eiRates',
          en: 'Alberta, the same benefit for claims starting in 2027: the weekly maximum rises to C$749, because insurable earnings are counted up to “$70,800”. At 33%, the extended maximum comes to about C$449 a week (computed by OpenInsurance; check the official page for the final figure).',
          zh: 'Alberta，2027 年開始嘅申請：每週上限升到 C$749，因為受保收入計到 70,800 加元（“$70,800”）。以 33% 計，延長福利每週最多約 C$449（OpenInsurance 計算；最後數字要睇官方網頁）。' },
        { label: 'official', src: 'eiBabyElig',
          en: 'Alberta, who gets it: an employee with “at least 600 hours in the last 52 weeks” whose pay stops or falls by more than 40%. Self-employed people qualify only if they joined the program earlier.',
          zh: 'Alberta，邊個攞到：過去 52 週做滿 600 個鐘（“at least 600 hours in the last 52 weeks”），而人工停咗或者跌多過 40% 嘅僱員。自僱人士要早已加入計劃先有資格。' },
        { label: 'official', src: 'abLeave',
          en: 'Alberta, keeping the job: after 90 days with the same employer, up to 16 weeks of maternity leave and 62 weeks of parental leave. The law gives the time and not the pay: “Employers aren’t required to pay wages or benefits during leave” unless a contract says so. Each leave is one week longer than the federal benefit, because that benefit has a waiting period. Give “written notice at least 6 weeks before” it starts. Ask in writing what happens to your health and life cover while you are away.',
          zh: 'Alberta，保住份工：同一個僱主做滿 90 日，就有最多 16 週產假同 62 週育兒假。法例俾嘅係時間，唔係人工：除非合約有寫，僱主唔使出糧或者福利（“Employers aren’t required to pay wages or benefits during leave”）。兩種假都比聯邦福利長一週，因為嗰邊有等候期。開始之前最少 6 週要書面通知（“written notice at least 6 weeks before”）。用書面問清楚，放假期間你嘅醫療同人壽保障會點。' },
        { label: 'official', src: 'abBirth',
          en: 'Alberta, registering the birth: parents do it online, “as soon as is possible after the birth”. It takes about 3 weeks on average, and after a year a delayed registration process applies. On the same form you can apply for the Canada Child Benefit and a Social Insurance Number, and order a birth certificate for C$40.',
          zh: 'Alberta，登記出生：由父母網上辦，出世之後越快越好（“as soon as is possible after the birth”）。平均約 3 週，過咗一年就要行另一套逾期登記程序。同一張表可以申請 Canada Child Benefit 同社會保險號碼，亦可以訂出世紙，每張 C$40。' },
        { label: 'official', src: 'ahcipAdd',
          en: 'Alberta, the baby’s own health coverage: “Your children should be registered as dependants under your AHCIP account.” A family member is added with a Notice of Change form, through a registry agent or by sending it in. If the hospital gives you a form, ask whether it does this job.',
          zh: 'Alberta，BB 自己嘅公共醫療保障：仔女應該登記喺你嘅 AHCIP 戶口之下（“Your children should be registered as dependants under your AHCIP account.”）。要加家庭成員，就填 Notice of Change 表格，經登記代理交或者寄去。醫院俾咗表你嘅話，問清楚係咪已經包埋呢一步。' },
        { label: 'official', src: 'ahcipKid',
          en: 'Alberta, if the parents are not covered themselves, for example while papers are pending: a child who is a Canadian citizen “might be eligible for AHCIP coverage, regardless of the parent or guardian\'s eligibility”, if the parent lives in Alberta and intends to stay at least 12 months. There is a separate form. The mother’s own hospital bill is a different question, so ask before the birth.',
          zh: 'Alberta，父母自己冇公共醫療保障，例如仲等緊文件：加拿大公民嘅小朋友仍然可能有資格（“might be eligible for AHCIP coverage, regardless of the parent or guardian\'s eligibility”），條件係家長住喺 Alberta，並打算留最少 12 個月。要用另一張表。媽媽自己嘅醫院單係另一回事，出世之前就要問清楚。' },
        { label: 'official', src: 'abGovPlan',
          en: 'Alberta, one employer’s time limit, the government’s own staff plan (July 2026): the arrival of a first child is a “Life Event”, and “Benefit changes must be completed within 31 days”. After that you may have to wait for the next chance to change. If you already have its optional life cover for dependants, cover for a child is “effective upon live birth”. Other plans set their own limits: ask yours before the birth.',
          zh: 'Alberta，其中一個僱主嘅期限，省政府自己嘅員工計劃（2026 年 7 月）：第一個小朋友出世係「人生大事」（“Life Event”），要喺 31 日內改好福利（“Benefit changes must be completed within 31 days”）。過咗就可能要等下次可以改嘅時候。如果本身已經揀咗家屬人壽保障，小朋友一出世就生效（“effective upon live birth”）。其他計劃有自己嘅期限，出世之前就要問。' },
        { label: 'unverified',
          en: 'Hong Kong: how many families have maternity cover, how often it pays, and an official list of plans that include it. We found none of these. The insurers’ regulator refuses automated reading, so we could not check its pages. The prices above are a seller’s, from April 2025. Searched 2026-12-25.',
          zh: '香港：有幾多家庭有生育保險、有幾常賠到，同埋官方嘅計劃名單。三樣都搵唔到。保險業監管局嘅網頁拒絕自動讀取，所以我哋核對唔到。上面嘅價錢出自賣家，係 2025 年 4 月嘅數字。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: an official time limit for adding a newborn to the health plan, and one rule for every plan at work. We found neither on the pages cited here, only the advice to register the baby and one employer’s own limit. So do both in the first weeks. Searched 2026-12-25.',
          zh: 'Alberta：將初生嬰兒加入公共醫療計劃嘅官方期限，同埋適用於所有公司計劃嘅統一規則。喺本篇引用嘅網頁都搵唔到，只搵到要登記 BB 嘅提示，同其中一個僱主自己嘅期限。所以兩樣都要喺頭幾個星期做好。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-you-are-off-sick-for-a-long-time', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('ldSick'), src('ldEnd'), src('ldProt'), src('eocCode'), src('ldGuide'), src('yfIncome'), src('msigCare'), src('eiSickTop'), src('eiSick'), src('eiRates'), src('eiSickApply'), src('eiSickAfter'), src('abIllLeave'), src('fcacDis'), src('abIllDir'), src('abGovPlan'), src('cppDisGet')],
      en: {
        title: 'When you are off sick for a long time',
        q: 'One of us earns the money and is now too ill to work for months. Who pays, for how long, is the job safe, and when would a policy start to help?',
        gist: 'The first months are often covered in part: by the employer in Hong Kong, by an employer plan or a federal benefit in Alberta. Then the money can stop while the illness goes on. Get the medical certificate and apply in time. Check the waiting period of a policy, because many pay nothing for the first months. Amounts change. Education, never advice.',
        body: [
          'Think of a long illness as a line of payers, one after another. Each has a start day, an end day and a share of the wage. A family gets into trouble in the gaps between them, so draw the line before you look at any policy.',
          'Hong Kong: the employer pays first. An employee builds up paid sickness days with each month worked and gets four-fifths of the daily wage while they last. Someone new to a job has very few. After the paid days end, we found no public benefit that replaces part of a wage. What is left is savings, a policy, and the public help described in “What public cover already gives”.',
          'Alberta: ask about the plan at work first. If there is none, the federal sickness benefit pays part of a wage for up to 26 weeks, after one week with no pay. A long-term plan, if you have one, usually starts when those end. The federal disability pension is for a disability that is both severe and long, and has its own wait.',
          'Is the job safe? For a while. Hong Kong bars dismissal on a paid sickness day. Once the paid days are used up, that bar no longer helps, though the law on unfair dismissal and disability discrimination may. Alberta gives up to 27 weeks of leave in a calendar year with the job held open, but without pay. Do not resign before you know what you would give up.',
          'What a policy adds. Income cover pays a monthly sum when you cannot work, but only after a wait that is often counted in months. A shorter wait costs more. Daily hospital cash is a different thing: it counts days in a hospital bed, and most of a long illness is spent at home. Medical cover pays the bills and not the rent.',
          'The word “disabled” decides the claim. Many plans first ask whether you can do your own job, and later whether you can do any suitable job. The second test is much harder to meet. Many also take off what you get from elsewhere, so two sources seldom add up to two payments.',
          'What this means for you: write down how many paid days you have, when the next payer starts, and how many months your savings must carry. Get the medical certificate and apply in time. Check the waiting period of a policy before you count on it. Amounts change, so read the official page. Education, never advice.'
        ],
        deeper: [
          'Why there is a wait at all: David Autor, Mark Duggan and Jonathan Gruber studied long-term disability plans at American employers and published the results in 2014. They found that “a shorter waiting period and a higher replacement rate increase the incidence” of claims. Part of that is simple: with a long wait, short illnesses are over before it ends. The rest is people who decide not to claim.',
          'Why plans do not pay the full wage: Bruce Meyer, Kip Viscusi and David Durbin looked at Kentucky and Michigan, where the top weekly payment for a work injury rose by about half for higher earners. Those workers then stayed off longer, and workers whose payment did not change did not. We read the summary of their 1990 working paper, which came before the 1995 article.',
          'What that explains here: the wait and the missing share of the wage are there by design, in public schemes and in policies alike. It says nothing about whether you are really ill. It does mean that a family has to carry the first months and part of every month after. This is our reading, not a line from either paper.',
          'How to choose a wait: count the months that paid leave, a public benefit and savings can cover, then match the wait to that. Paying for a short wait that your employer already covers is money spent twice. A long wait with no savings behind it is a hole. Ask what happens if you go back to work and fall ill again.',
          'Where to read on: for the public floor under a lasting disability, see “What public cover already gives”. For the booklet at work, see “Cover through work”. If you have no employer, see “When you work for yourself”. If the premiums become hard to pay, see “Keeping cover when money is tight: what you can do before a policy lapses” before you stop anything.'
        ]
      },
      zh: {
        title: '病咗要停工一段時間',
        q: '屋企賺錢嗰個病到幾個月返唔到工。邊個出錢、出幾耐、份工保唔保得住、保單又要幾時先開始幫到手？',
        gist: '頭幾個月好多時有人俾返部分人工：香港係僱主，Alberta 係公司計劃或者聯邦福利。之後錢可以停咗，但病仲未好。醫生紙要攞齊，申請要趕喺期限之前。要查清楚保單嘅等候期，因為好多保單頭幾個月乜都唔賠。金額會變。教育，唔係建議。',
        body: [
          '將長病諗成一條隊，出錢嘅人一個接一個。每個都有開始日、完結日，同埋俾幾成人工。一家人出事，好多時就係喺兩個之間嘅空檔。所以未睇保單之前，先畫好呢條線。',
          '香港：僱主行先。僱員每做滿一個月就儲到有薪病假日數，有日數就有每日人工嘅五分四。啱啱轉工嘅人儲得好少。有薪日數用完之後，我哋搵唔到有公共福利會補返部分人工。剩低嘅就係積蓄、保單，同埋「公共保障本身已經俾到啲乜」講嘅公共援助。',
          'Alberta：先問公司有冇計劃。冇嘅話，聯邦疾病福利喺一週冇錢收之後，俾部分人工，最多 26 週。如果有長期傷殘計劃，通常喺呢啲完咗之後先開始。聯邦傷殘退休金係俾又嚴重又長期嘅傷殘，亦有自己嘅等候時間。',
          '份工保唔保得住？保得住一段時間。香港唔准喺有薪病假日解僱員工。有薪日數用完，呢條就幫唔到手，不過不合理解僱同殘疾歧視嘅法例仍然可能用得着。Alberta 每個曆年有最多 27 週假，保留職位，但冇人工。未搞清楚會冇咗啲乜之前，唔好辭職。',
          '保單加到啲乜。入息保障喺你做唔到嘢嗰陣每月賠一筆錢，但要先等，好多時係以月計。等得越短，保費越貴。每日住院現金係另一回事：佢計瞓醫院嘅日數，而長病大部分時間都係喺屋企。醫療保險俾嘅係醫藥費，唔係租金。',
          '「傷殘」兩個字決定賠唔賠。好多計劃初時問你做唔做到自己份工，之後就問你做唔做到任何適合嘅工。第二關難過好多。好多計劃仲會扣返你喺其他地方攞到嘅錢，所以有兩個來源，好少會等於有兩份錢。',
          '對你嘅意思：寫低你有幾多日有薪病假、下一個出錢嘅幾時開始、積蓄要捱幾多個月。醫生紙要攞齊，申請要趕喺期限之前。未靠保單之前，要查清楚保單嘅等候期。金額會變，要睇返官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解要等：David Autor、Mark Duggan 同 Jonathan Gruber 研究過美國僱主嘅長期傷殘計劃，2014 年發表。佢哋發現等候期短啲、賠嘅比例高啲，索償就會多啲（“a shorter waiting period and a higher replacement rate increase the incidence”）。部分原因好簡單：等候期長，短病未等完就好返。其餘就係有人決定唔索償。',
          '點解唔賠足人工：Bruce Meyer、Kip Viscusi 同 David Durbin 睇過 Kentucky 同 Michigan，嗰度高收入工人嘅工傷每週賠償上限加咗大約一半。之後呢班人停工耐咗，而賠償冇變嘅工人就冇變。我哋讀嘅係佢哋 1990 年工作論文嘅摘要，正式文章 1995 年先出。',
          '用嚟解釋呢度嘅嘢：等候期同唔賠足人工，都係特登咁設計，公共計劃同保單都一樣。呢樣嘢唔係話你詐病。但即係話，頭幾個月同之後每個月嘅一部分，都要一家人自己捱。呢個係我哋嘅理解，唔係兩篇論文嘅原文。',
          '點揀等候期：數吓有薪病假、公共福利同積蓄加埋捱到幾多個月，再揀差唔多長嘅等候期。僱主已經保咗嘅月份，再俾錢買短等候期，等於俾兩次。冇積蓄又揀長等候期，就係一個窿。仲要問清楚：返咗工之後再病，要唔要由頭等過。',
          '想睇多啲：長期傷殘嘅公共保障，見「公共保障本身已經俾到啲乜」。公司嘅福利小冊子，見「公司提供嘅保障：份工俾到啲乜，走嗰日剩返啲乜」。冇僱主嘅話，見「自己做老闆嗰陣」。保費開始難俾，停任何嘢之前先睇「手頭緊嗰陣點樣保住保障：保單斷之前可以做啲乜」。'
        ]
      },
      figures: [
        { label: 'official', src: 'ldSick',
          en: 'Hong Kong, what the employer must pay: sickness allowance, at “four-fifths of the average daily wages” of the past 12 months. It needs a continuous contract, sick leave of “not less than four consecutive days”, enough paid days built up, and a proper medical certificate. So a sick leave of one to three days carries no such right, unless your contract gives more.',
          zh: '香港，僱主一定要俾嘅：疾病津貼，係過去 12 個月平均每日工資嘅五分四（“four-fifths of the average daily wages”）。條件係連續性合約、連續病假最少 4 日（“not less than four consecutive days”）、儲夠有薪病假日數，同埋有合適嘅醫生證明書。所以病一至三日冇呢個權利，除非合約寫得好啲。' },
        { label: 'official', src: 'ldSick',
          en: 'Hong Kong, how many paid days: 2 for each month worked in the first 12 months, then 4 a month, and the total “shall not exceed 120 days at any one time”. With none used, that makes 24 days after one year, 72 after two and the full 120 after three (computed by OpenInsurance). Days you have already used come off. You have the right to see the employer’s record.',
          zh: '香港，有幾多日有薪：頭 12 個月每做滿一個月有 2 日，之後每個月 4 日，合共最多 120 日（“shall not exceed 120 days at any one time”）。完全冇用過嘅話，做滿一年有 24 日，兩年 72 日，三年就儲滿 120 日（OpenInsurance 計算）。用咗嘅會扣返。你有權睇僱主嘅紀錄。' },
        { label: 'official', src: 'ldSick',
          en: 'Hong Kong, the certificate gets stricter in a long illness. The first 36 paid days need a certificate from a registered doctor, Chinese medicine practitioner or dentist. For the other 84, the employer may ask for one from the practitioner who treats you “as an out-patient or in-patient in a hospital”, with a short record of the tests and treatment. Ask the hospital for it at the time.',
          zh: '香港，病得耐，醫生紙嘅要求會嚴啲。頭 36 日有薪病假，要註冊醫生、註冊中醫或者註冊牙醫嘅證明書。其餘 84 日，僱主可以要求由醫院門診或者住院時（“as an out-patient or in-patient in a hospital”）醫你嗰位發出，連埋檢查同治療嘅簡短紀錄。睇醫生嗰陣就要向醫院攞。' },
        { label: 'official', src: 'ldEnd',
          en: 'Hong Kong, the job during paid sick leave: an employer may not dismiss an employee “whilst the employee is on paid sick leave”, on pain of a fine of up to HK$100,000. Serious misconduct is an exception. The words that matter are “paid sick leave”. Once the paid days are used up, this rule no longer protects you.',
          zh: '香港，放有薪病假期間份工點：僱主唔可以喺員工放有薪病假嗰陣解僱佢（“whilst the employee is on paid sick leave”），違者最高罰款 HK$100,000。嚴重過失係例外。關鍵係「有薪病假」：有薪日數用完，呢條規則就保護唔到你。' },
        { label: 'official', src: 'ldProt',
          en: 'Hong Kong, after that: an employee with at least 24 months under a continuous contract can challenge a dismissal that has no valid reason. But “the capability or qualifications of the employee for performing his work” is one of the valid reasons, so a very long illness may count against you. Written notice of a claim is due within 3 months of the dismissal. Ask the Labour Department early.',
          zh: '香港，之後呢：連續性合約做滿 24 個月嘅員工，可以就冇正當理由嘅解僱提出申索。但員工嘅工作能力（“the capability or qualifications of the employee for performing his work”）係正當理由之一，所以病得好耐可能對你不利。要喺解僱後 3 個月內書面通知僱主。早啲問勞工處。' },
        { label: 'official', src: 'eocCode',
          en: 'Hong Kong, illness and discrimination: the Equal Opportunities Commission’s code says that adjusting for a disability, which includes a serious illness, “could take the form of sick leave afforded for recovery of illnesses and injuries”. It gives no number: “There is no empirical rule on the length of sick leave”. The test is what is reasonable without unjustifiable hardship for the employer. The Commission takes complaints.',
          zh: '香港，患病同歧視：平等機會委員會嘅實務守則話，為殘疾（包括嚴重疾病）作出遷就，可以係俾病假養病養傷（“could take the form of sick leave afforded for recovery of illnesses and injuries”）。守則冇講幾多日（“There is no empirical rule on the length of sick leave”），睇嘅係合唔合理，同埋會唔會令僱主有不合情理嘅困難。可以向平機會投訴。' },
        { label: 'official', src: 'ldGuide',
          en: 'Hong Kong, if work caused it, a different law pays: “during the period of temporary incapacity” the employer pays four-fifths of the difference between your earnings before and after the accident, for up to 24 months, or up to 12 more if the court allows. You cannot have sickness allowance for the same days. Report the injury at once, because an ordinary illness and a work injury follow separate rules.',
          zh: '香港，如果係因工受傷，就用另一條法例：暫時喪失工作能力期間（“during the period of temporary incapacity”），僱主要俾意外前後收入差額嘅五分四，最長 24 個月，法庭批准可以再加最多 12 個月。同一日唔可以再攞疾病津貼。受傷要即刻報告，因為普通病同工傷係兩套規則。' },
        { label: 'market', src: 'yfIncome',
          en: 'Hong Kong, a policy that replaces pay: YF Life’s Money-back Disability Income Protector (brochure of June 2026) lets you choose a wait of 90 or 180 days, and “No Total Disability Benefit will be paid during the waiting period”. The first payment comes 30 days after that. It pays at most 75% of the first HK$40,000 of monthly income and 50% of the rest, for up to 5 years or to age 65. You must be 18 to 50 to buy it. An example, never a recommendation.',
          zh: '香港，賠返人工嘅保單例子：萬通保險 Money-back Disability Income Protector（2026 年 6 月小冊子），等候期可以揀 90 日或者 180 日，等候期內唔賠（“No Total Disability Benefit will be paid during the waiting period”），之後再過 30 日先收到第一筆。每月最多賠月入頭 HK$40,000 嘅 75% 加其餘嘅 50%，最長 5 年或者到 65 歲。18 至 50 歲先買得。只作例子，唔係推介。' },
        { label: 'market', src: 'yfIncome',
          en: 'Hong Kong, the small print of the same policy: for the first 24 monthly payments the test is your own occupation, and after that any gainful job that suits your training. The total from this plan, other plans and work compensation “will not exceed 75% of the Insured’s pre-disability monthly earnings”. It leaves out conditions you already had, sickness in the first 30 days and diagnosed mental disorders. An example, never a recommendation.',
          zh: '香港，同一份保單嘅細字：頭 24 期每月賠償，睇你做唔做到自己嘅職業；之後就睇你做唔做到任何適合你學歷經驗嘅有薪工作。連埋其他計劃同工傷賠償，總數唔會多過傷殘之前每月收入嘅 75%（“will not exceed 75% of the Insured’s pre-disability monthly earnings”）。投保前已有嘅病、頭 30 日內出現嘅病，同已確診嘅精神病都唔賠。只作例子，唔係推介。' },
        { label: 'market', src: 'msigCare',
          en: 'Hong Kong, what daily hospital cash counts: with MSIG’s CarePlus, if you are in hospital “you will receive a daily cash benefit of up to HK$1,500 for as long as 750 days”; the lowest plan pays HK$500 a day. Sickness in the first 30 days is not covered. Seven months of illness with ten days in hospital would count as ten days. An example, never a recommendation.',
          zh: '香港，每日住院現金計啲乜：MSIG 嘅 CarePlus，住院嗰陣每日最多賠 HK$1,500，最長 750 日（“you will receive a daily cash benefit of up to HK$1,500 for as long as 750 days”）；最低級別每日 HK$500。頭 30 日內嘅病唔賠。病七個月，其中十日瞓醫院，就只計十日。只作例子，唔係推介。' },
        { label: 'illustrative',
          en: 'Teaching example with made-up wages, before any tax. Hong Kong: an average of HK$1,000 a day gives HK$800 for each paid sickness day, so HK$96,000 over the full 120 days. After one year in the job, with none used, there are 24 days: HK$19,200. Alberta: C$1,000 a week gives C$550 a week, so C$14,300 over 26 weeks. If the illness lasts a year of 52 weeks, 25 weeks of it have no federal payment, and the first week has none either.',
          zh: '教學示範，人工係編出嚟，未計稅。香港：平均每日 HK$1,000，即係每個有薪病假日有 HK$800，儲滿 120 日共 HK$96,000。做滿一年而冇用過，有 24 日：HK$19,200。Alberta：每週 C$1,000，即係每週有 C$550，26 週共 C$14,300。如果病足一年，即係 52 週，除咗第一週冇錢收，後面仲有 25 週冇聯邦福利。' },
        { label: 'official', src: 'eiSickTop',
          en: 'Alberta, start with the employer: the federal page says that before you apply for the sickness benefit (Employment Insurance), “check with your employer to find out if they have a plan in place”. The federal benefit runs for up to 26 weeks at 55% of earnings, at most C$729 a week for claims starting in 2026.',
          zh: 'Alberta，由僱主開始：聯邦網頁話，申請疾病福利（就業保險，EI）之前，先問清楚僱主有冇計劃（“check with your employer to find out if they have a plan in place”）。聯邦福利最長 26 週，俾收入嘅 55%，2026 年開始嘅申請每週最多 C$729。' },
        { label: 'official', src: 'eiRates',
          en: 'Alberta, the same benefit for claims starting in 2027: “The maximum weekly benefit rate for 2027 is $749, an increase from $729 in 2026”. Someone who earned C$1,800 a week would get C$749, about 42% of the wage and not 55% (computed by OpenInsurance).',
          zh: 'Alberta，2027 年開始嘅申請：每週上限係 C$749（“The maximum weekly benefit rate for 2027 is $749, an increase from $729 in 2026”）。每週賺 C$1,800 嘅人會攞到 C$749，大約係人工嘅 42%，唔係 55%（OpenInsurance 計算）。' },
        { label: 'official', src: 'eiSick',
          en: 'Alberta, who gets it: an employee with 600 insured hours in the last 52 weeks, or since the last claim if that is shorter, whose weekly earnings fell by more than 40%. You need a medical certificate “signed by the treating medical professional”. If it is not asked for, keep it for 6 years.',
          zh: 'Alberta，邊個攞到：過去 52 週（或者由上次申請起計，取較短）有 600 個受保工時，而每週收入跌多過 40% 嘅僱員。要有主診醫護人員簽名嘅醫生證明書（“signed by the treating medical professional”）。就算冇叫你交，都要留 6 年。' },
        { label: 'official', src: 'eiSickApply',
          en: 'Alberta, the deadline that costs money: “If you apply more than 4 weeks after your last day of work, you may lose benefits.” Apply before you have every paper, and send the rest later.',
          zh: 'Alberta，遲咗會蝕錢嘅期限：最後工作日之後過咗 4 週先申請，可能會少咗福利（“If you apply more than 4 weeks after your last day of work, you may lose benefits.”）。文件未齊都可以先申請，之後再補交。' },
        { label: 'official', src: 'eiSickAfter',
          en: 'Alberta, the first weeks without money: there is “1 week for which you won’t be paid”, and the first payment comes about 28 days after you apply. If you are refused, you have 30 days to ask for the decision to be looked at again. Keep at least a month of costs in savings.',
          zh: 'Alberta，頭幾週冇錢收：有 1 週係冇錢俾（“1 week for which you won’t be paid”），第一筆錢大約喺申請之後 28 日先到。俾人拒絕嘅話，有 30 日要求重新考慮。積蓄最少要捱到一個月開支。' },
        { label: 'official', src: 'abIllLeave',
          en: 'Alberta, keeping the job: after 90 days with the same employer, up to 27 weeks of long-term illness and injury leave each calendar year, “without pay without risk of losing their job”. The medical certificate “must be provided to the employer before the leave begins”, or as soon as is reasonable. Give at least 1 week’s written notice before you go back. If you do not, the employer need not take you back.',
          zh: 'Alberta，保住份工：同一個僱主做滿 90 日，每個曆年有最多 27 週長期病假或者傷假，冇人工，但唔會因此冇咗份工（“without pay without risk of losing their job”）。醫生證明書要喺放假之前交俾僱主（“must be provided to the employer before the leave begins”），趕唔切就要盡快。返工之前最少 1 週要書面通知，否則僱主可以唔俾你返去。' },
        { label: 'official', src: 'fcacDis',
          en: 'Canada, the order in which they pay, from the federal consumer agency. Short-term plan at work: up to 6 months, and if there is one “you must make your claims through that disability plan”. Long-term cover “generally begins when the following benefits end”: the short-term plan, sick leave or the federal benefit. Most long-term plans pay 60% to 70% of normal income, and some ask after 2 years whether you can do any job. Many “reduce your benefit amount as soon as you get other sources of disability income”.',
          zh: '加拿大，邊個先賠，聯邦金融消費者局咁講。公司短期計劃：最長 6 個月，有嘅話就一定要經佢索償（“you must make your claims through that disability plan”）。長期保障通常喺短期計劃、病假或者聯邦福利完咗之後先開始（“generally begins when the following benefits end”）。多數長期計劃賠平時收入嘅 60% 至 70%，有啲過咗 2 年就改問你做唔做到任何工作。好多計劃會因為你有其他傷殘收入而減少賠償（“reduce your benefit amount as soon as you get other sources of disability income”）。' },
        { label: 'official', src: 'abIllDir',
          en: 'Alberta, one employer’s sick pay, the province’s own rule for its managers and non-union staff: illness of more than 3 work days in a row, “to a maximum of 80 work days”. In months 2 to 12 of the job, 10 days are at full pay and 70 days at 70%. From the sixth year, 60 days are at full pay and 20 at 70%. Unionised staff have their own agreement. Other employers may give far less.',
          zh: 'Alberta，其中一個僱主嘅有薪病假，省政府對自己管理層同非工會員工嘅規則：連續病多過 3 個工作日，最多 80 個工作日（“to a maximum of 80 work days”）。入職第 2 至 12 個月，10 日全薪、70 日七成人工。由第六年起，60 日全薪、20 日七成人工。工會員工有自己嘅協議。其他僱主可能少好多。' },
        { label: 'official', src: 'abGovPlan',
          en: 'Alberta, the same employer’s long-term plan (July 2026): after 80 work days in a row off sick, it pays 70% of salary, and “your payments will begin AFTER the elimination period is over”. “Your LTDI entitlement will be reduced by the amount of income you receive” from the federal disability pension, work injury compensation and some other sources. It ends if you resign. It can also end once you are fit for another suitable job that pays at least 60% of your old salary.',
          zh: 'Alberta，同一個僱主嘅長期計劃（2026 年 7 月）：連續病足 80 個工作日之後，賠人工嘅 70%，等候期完咗先開始（“your payments will begin AFTER the elimination period is over”）。聯邦傷殘退休金、工傷賠償同部分其他收入會扣返（“Your LTDI entitlement will be reduced by the amount of income you receive”）。辭職就會完。如果你身體做到另一份適合嘅工，而人工有原本嘅最少 60%，都可以完。' },
        { label: 'official', src: 'cppDisGet',
          en: 'Alberta, if it turns out to be lasting: a federal disability pension (Canada Pension Plan) can follow, for people who paid in and cannot regularly do any job. “If you qualify, your benefit will start 4 months after your disability was found to be severe and prolonged”, and up to 11 months can be paid back from the date of your application. So apply early. The amounts and the test are in “What public cover already gives”.',
          zh: 'Alberta，如果發覺係長期：供過款而又長期做唔到任何工作嘅人，之後可以有聯邦傷殘退休金（加拿大退休金計劃，CPP）。喺確定傷殘屬嚴重而長期之後 4 個月開始（“your benefit will start 4 months after your disability was found to be severe and prolonged”），由申請日起計最多可以追返 11 個月，所以要早啲申請。金額同條件見「公共保障本身已經俾到啲乜」。' },
        { label: 'unverified',
          en: 'Hong Kong: how many employees run out of paid sickness days in a long illness, how many have cover that replaces income, and any public scheme that pays part of a wage during an ordinary illness. We found none of these in the official pages we read. The insurers’ regulator refuses automated reading, so we could not check its pages. Searched 2026-12-25.',
          zh: '香港：有幾多僱員長病期間用晒有薪病假、有幾多人有賠返人工嘅保障，同埋有冇公共計劃喺普通病期間補返部分人工。喺我哋讀過嘅官方網頁都搵唔到。保險業監管局嘅網頁拒絕自動讀取，所以我哋核對唔到。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many employees have short- or long-term disability cover, how long their plans make them wait, and what happens to the job when the protected leave runs out before the illness does. The federal count we use covers all of Canada, and the leave page does not say what follows. Ask the employer in writing. Searched 2026-12-25.',
          zh: 'Alberta：有幾多僱員有短期或者長期傷殘保障、佢哋嘅計劃要等幾耐，同埋病未好但受保護嘅假期已經用完，份工會點。我哋用嘅聯邦統計係全加拿大計，而假期網頁冇講之後點。用書面問僱主。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-you-can-no-longer-decide-for-yourself', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('hkCap501'), src('hkCap501A'), src('hkEpaReply'), src('hkEpaCount'), src('hkLrcPlan'), src('hkGbFaq'), src('hkCap136'), src('pruAppoint'), src('sunIncap'), src('abPoaAct'), src('abEpaPage'), src('caPoaGuide'), src('abTrustPage'), src('abAgta'), src('abActCannot')],
      en: {
        title: 'When you can no longer decide for yourself',
        q: 'The person who owns our policies has had a stroke, or has dementia, and can no longer decide. Who may pay the premiums, make a claim or change anything?',
        gist: 'Being the husband, wife or child does not by itself give you the right to act on someone’s policy. A paper called an enduring power of attorney can give it, but only if it was signed while the person could still decide. Without it, the family has to ask a court or a public body, and that takes months. Sign while you still can, keep the premiums paid, and ask a lawyer about the form. Education, never advice.',
        body: [
          'A policy belongs to its owner. When the owner can no longer decide, the policy does not stop, and neither do the premiums. What stops is anyone’s power to sign. So a family can hold a policy that would pay and still be unable to claim on it.',
          'The paper to have is an enduring power of attorney. In it you name someone you trust, called the attorney, to handle your money if you lose the ability to decide. The attorney need not be a lawyer. An ordinary power of attorney is not enough, because it ends just when you need it.',
          'Hong Kong: the form is fixed by law. You sign it before a doctor and a solicitor, and you must say which matters it covers, so think about your policies when you fill it in. Once you can no longer decide, the attorney has to register it with the High Court before using it, apart from a few urgent things.',
          'Hong Kong, if nothing was signed: there are two doors. The Guardianship Board can appoint a guardian, who may handle only a limited sum each month. For anything larger, such as a big claim or cashing in a policy, relatives apply to the High Court, which can appoint a committee. Despite the name, a committee can be one person, who manages the estate under the court’s orders.',
          'Alberta: an enduring power of attorney must be in writing, dated, signed and witnessed, and must say that it goes on, or begins, when you lose the ability to decide. Without one, someone has to ask the court to be made your trustee. The Public Trustee steps in only when there is nobody else.',
          'What the person you name may not do. In Canada, an attorney cannot change who is paid by your life insurance. In Hong Kong, an attorney must stay out of deals where their own interest clashes with yours. So choose your beneficiaries yourself, while you can.',
          'What this means for you: sign while you still can, and tell the person you name where the policies are. Keep the premiums paid, because a policy can lapse while the family waits for a court. Ask each insurer what it needs before it will deal with someone else, and ask a lawyer about the form. Education, never advice.'
        ],
        deeper: [
          'Why the trouble often starts before anyone notices: Lauren Hersch Nicholas and colleagues matched American credit records with medical claims for older people living alone, and published the results in JAMA Internal Medicine. Those later found to have dementia were a little more likely to miss payments as early as six years before the diagnosis. The gap was small, but it was there long before anyone had a name for it.',
          'Why later is a poor time to plan: Sumit Agarwal, John Driscoll, Xavier Gabaix and David Laibson studied ten kinds of credit in the United States in 2009. Costly mistakes were fewest at around age 53, and more common among both younger and older adults. They list “advance directives” among the ways to help. We read the summaries of both studies, not the full papers.',
          'What that means for a policy: neither study looked at insurance. But a premium is a bill, and a missed bill is how a policy lapses. Our reading is that a second pair of eyes on the premiums, agreed early, is worth more than a clever plan made late. Ask the insurer whether it can send reminders to someone you trust.',
          'Insurers’ own forms. Some insurers in Hong Kong let you name a relative in advance who may claim for you, or take over the policy. That can be quicker than a court. It covers only the policies the insurer lists, and it is not a power of attorney. Read how the two fit together: with some insurers, having one rules out the other.',
          'Where to read on: after a death different rules apply, see “Finding and claiming a policy after a death”. For what daily care costs, see “When parents grow old”. For lost pay, see “When you are off sick for a long time”. If a premium has already been missed, see “Keeping cover when money is tight: what you can do before a policy lapses” today and not next week.'
        ]
      },
      zh: {
        title: '自己決定唔到嗰陣',
        q: '保單持有人中風或者有認知障礙，已經決定唔到。邊個可以交保費、索償，或者改保單？',
        gist: '就算係丈夫、太太或者仔女，都唔會自動有權處理佢張保單。有份文件叫持久授權書，可以俾到呢個權，但一定要喺佢仲決定到嗰陣簽。冇簽嘅話，屋企人就要向法庭或者公營機構申請，要等好多個月。趁仲決定到就要簽好，保費要繼續交，份文件點寫要問律師。教育，唔係建議。',
        body: [
          '保單屬於持有人。持有人決定唔到，保單唔會停，保費亦唔會停。停咗嘅係簽名嘅權力。所以一家人可以揸住一份會賠嘅保單，但係索償唔到。',
          '要準備嘅文件叫持久授權書。你喺入面指定一個信得過嘅人（叫受權人），喺你決定唔到嗰陣幫你處理錢。受權人唔使係律師。普通授權書唔夠用，因為佢偏偏喺你最需要嗰陣失效。',
          '香港：表格由法例訂明。要喺醫生同律師面前簽，仲要寫明包括邊啲事項，所以填嗰陣要諗埋啲保單。到你決定唔到，受權人要先去高等法院登記，之後先用得，只有少數緊急嘅事例外。',
          '香港，如果乜都冇簽：有兩道門。監護委員會可以委任監護人，但監護人每個月只可以處理有限嘅一筆錢。再大嘅，例如一大筆賠償或者退保，親屬就要向高等法院申請，法院可以委任「產業受託監管人」，按法院命令管理財產。',
          'Alberta：持久授權書要用書面，有日期、簽名同見證人，並且寫明你決定唔到嗰陣繼續有效，或者嗰陣先生效。冇嘅話，就要有人向法庭申請做你嘅受託人（trustee）。公共受託人只會喺冇其他人嗰陣先出手。',
          '你指定嘅人唔可以做啲乜。喺加拿大，受權人唔可以改你人壽保險嘅受益人。喺香港，受權人唔可以做同你有利益衝突嘅交易。所以受益人要趁自己仲決定到，由自己揀。',
          '對你嘅意思：趁仲決定到就要簽好，仲要話俾你指定嗰個人知保單放喺邊。保費要繼續交，因為等法庭嗰陣，保單可以斷。問清楚每間保險公司要見到咩文件先肯同另一個人處理，份文件點寫要問律師。教育，唔係建議。'
        ],
        deeper: [
          '點解好多時未有人發覺就已經出事：Lauren Hersch Nicholas 同其他研究人員將美國獨居長者嘅信貸紀錄同醫療索償紀錄對埋，喺 JAMA Internal Medicine 發表。後來確診認知障礙嘅人，早喺確診前六年，漏交錢嘅機會已經高少少。差距好細，但係早喺有人知道係咩事之前就已經有。',
          '點解遲啲先計劃唔係好時機：Sumit Agarwal、John Driscoll、Xavier Gabaix 同 David Laibson 2009 年研究過美國十種信貸。蝕錢嘅錯喺 53 歲左右最少，後生啲同老啲嘅成年人都多啲。佢哋列出嘅幫助方法之一就係預先指示（“advance directives”）。兩份研究我哋都係讀摘要，唔係全文。',
          '對保單嘅意思：兩份研究都冇睇保險。但保費都係一張單，漏交就係保單斷嘅原因。我哋嘅理解係：早啲講好有多一個人幫手睇住保費，好過遲咗先諗一個好叻嘅計劃。可以問保險公司，肯唔肯將提示發埋俾你信得過嘅人。',
          '保險公司自己嘅表格：香港有啲保險公司俾你預先指定一位親屬，代你索償或者接手保單，可能快過去法庭。但只限公司列明嘅保單，亦唔係授權書。要睇清楚兩樣點夾：有啲公司，有咗其中一樣就用唔到另一樣。',
          '想睇多啲：過身之後係另一套規則，見「有人過身之後：點樣搵保單同索償」。日常照顧要幾多錢，見「父母年紀大」。冇咗人工，見「病咗要停工一段時間」。如果已經漏咗交保費，今日就要睇「手頭緊嗰陣點樣保住保障：保單斷之前可以做啲乜」，唔好等到下個星期。'
        ]
      },
      figures: [
        { label: 'official', src: 'hkEpaReply',
          en: 'Hong Kong, how it is signed: “a donor must sign the EPA before a registered medical practitioner and a solicitor” (the EPA is the enduring power of attorney, the donor is you). Any registered doctor will do: “there is no requirement that the doctor must be a specialist”. The doctor and the solicitor may not be the attorney, the attorney’s spouse, or related to you or the attorney. Keep copies of both their practising certificates. The court has asked for them since 2002, and an old one can be hard to get.',
          zh: '香港，點樣簽：你（授權人）一定要喺註冊醫生同律師面前簽持久授權書（“a donor must sign the EPA before a registered medical practitioner and a solicitor”）。任何註冊醫生都得，唔使係專科（“there is no requirement that the doctor must be a specialist”）。醫生同律師唔可以係受權人、受權人嘅配偶，或者同你或受權人有親屬關係。兩位嘅執業證書副本都要留低：法院由 2002 年起要求交，隔咗好耐先補好麻煩。' },
        { label: 'official', src: 'hkCap501A',
          en: 'Hong Kong, what to write in it: “You cannot give your attorney a general authority over all your property and financial affairs”, or the document is not valid. You tick powers from a list, or name particular property. Two boxes matter for a policy: “to spend any of my income”, for the premiums, and “to collect any capital due to me”, for a payout. That match is our reading, as the form does not mention insurance. Ask the solicitor whether to name each policy.',
          zh: '香港，入面要寫啲乜：唔可以將所有財產同財務一嘢交晒俾受權人（“You cannot give your attorney a general authority over all your property and financial affairs”），否則份文件無效。要喺清單剔選權力，或者寫明邊樣財產。同保單有關嘅有兩格：動用收入（“to spend any of my income”），用嚟交保費；收取應得嘅資本（“to collect any capital due to me”），用嚟收賠償。呢個係我哋嘅理解，表格冇提保險。要問律師使唔使逐份保單寫明。' },
        { label: 'official', src: 'hkCap501',
          en: 'Hong Kong, when it can be used: once you can no longer decide, “the attorney shall not do anything under the authority of the power unless or until it is registered”. While the registration is pending, the attorney may still act “to maintain the donor or prevent loss to his estate”. The solicitor’s signing must follow within 28 days of the doctor’s. An attorney also has a duty “not to enter into any transaction where a conflict of interest would arise” with you.',
          zh: '香港，幾時用得：你決定唔到之後，未登記之前受權人唔可以用（“the attorney shall not do anything under the authority of the power unless or until it is registered”）。申請咗登記、等緊嗰陣，仍然可以為咗供養你或者防止你嘅產業有損失而行事（“to maintain the donor or prevent loss to his estate”）。喺醫生面前簽咗之後，要喺 28 日內喺律師面前簽。受權人亦唔可以做有利益衝突嘅交易（“not to enter into any transaction where a conflict of interest would arise”）。' },
        { label: 'official', src: 'hkEpaCount',
          en: 'Hong Kong, how many are registered: 440 in 2018 and 1,401 in 2022, or 4,012 over the five years. Registration normally comes only when the person is losing the ability to decide, so this does not count how many people have signed one.',
          zh: '香港，登記咗幾多份：2018 年 440 份，2022 年 1,401 份，五年合共 4,012 份。通常到當事人開始決定唔到先會登記，所以呢個數唔等於有幾多人簽咗。' },
        { label: 'official', src: 'hkLrcPlan',
          en: 'Hong Kong, a wider paper is not coming soon. A draft law from 2017 would have let one document cover personal care as well as money. On the Law Reform Commission’s page on what became of its proposals, the Government says it “has no plan to implement LRC’s recommendation at this juncture”. So today’s enduring power of attorney covers property and money only.',
          zh: '香港，短期內唔會有範圍闊啲嘅文件。2017 年有條草案，想俾一份文件包埋個人照顧同錢。法律改革委員會講建議跟進情況嘅網頁寫明，政府現階段冇計劃落實（“has no plan to implement LRC’s recommendation at this juncture”）。所以而家嘅持久授權書只包財產同錢。' },
        { label: 'official', src: 'hkGbFaq',
          en: 'Hong Kong, a guardian and the monthly limit: the Guardianship Board can let a guardian handle a monthly sum of up to HK$21,000 (figure for the 2nd quarter of 2026, tied to median earnings). It cannot order the sale of property: “An application would have to be made to the Court of First Instance”. The guardian must keep the money apart from their own and keep records.',
          zh: '香港，監護人同每月上限：監護委員會可以俾監護人每月處理最多 HK$21,000（2026 年第二季數字，跟入息中位數）。委員會冇權下令賣財產，要向原訟法庭申請（“An application would have to be made to the Court of First Instance”）。監護人要將呢筆錢同自己嘅錢分開，仲要有紀錄。' },
        { label: 'official', src: 'hkCap136',
          en: 'Hong Kong, the High Court door: relatives can apply, and the application “shall be accompanied by 2 medical certificates”. The court may “appoint a committee of the estate” and can give orders about property, including “the carrying out of any contract entered into by the mentally incapacitated person”. A first guardianship order lasts at most 1 year, and a renewed one at most 3.',
          zh: '香港，高等法院嗰道門：親屬可以申請，要連埋 2 份醫生證明書（“shall be accompanied by 2 medical certificates”）。法院可以委任產業受託監管人（“appoint a committee of the estate”），亦可以就財產落命令，包括履行當事人之前訂立嘅合約（“the carrying out of any contract entered into by the mentally incapacitated person”）。至於監護令，第一次最長 1 年，續期最長 3 年。' },
        { label: 'market', src: 'pruAppoint',
          en: 'Hong Kong, one insurer’s own arrangement: Prudential’s SmartAppoint lets you name a family member aged 18 or over who can claim for you, with reports from 2 doctors. It is for selected medical and critical illness products, and “only applicable to policies where the policyholder and the insured are the same person”. It is not a power of attorney. Someone who already has an enduring power of attorney “must not apply for SmartAppoint”. An example, never a recommendation.',
          zh: '香港，其中一間保險公司自己嘅安排：保誠嘅 SmartAppoint 俾你指定一位年滿 18 歲嘅家人代你索償，要有 2 位醫生嘅報告。只限指定嘅醫療同危疾產品，而且持有人同受保人要係同一個人（“only applicable to policies where the policyholder and the insured are the same person”）。佢唔係授權書。已經有持久授權書嘅人唔可以申請（“must not apply for SmartAppoint”）。只作例子，唔係推介。' },
        { label: 'market', src: 'sunIncap',
          en: 'Hong Kong, another example: with Sun Life’s Incapacity Benefit you name up to 3 relatives aged 18 or over, in order, who may cash in part or all of the policy’s value. The claim must reach the insurer within 365 days of the loss of capacity or the diagnosis. The naming is cancelled once the insurer is told that “the Policy Owner has an enduring power of attorney covering the policy”, or that a guardian or committee is in place. An example, never a recommendation.',
          zh: '香港，另一個例子：永明嘅 Incapacity Benefit 俾你按次序指定最多 3 位年滿 18 歲嘅親屬，可以攞返保單一部分或者全部價值。要喺失去行為能力或者確診之後 365 日內向公司申請。如果公司知道持有人有涵蓋呢份保單嘅持久授權書（“the Policy Owner has an enduring power of attorney covering the policy”），或者已經有監護人或產業受託監管人，指定就會取消。只作例子，唔係推介。' },
        { label: 'illustrative',
          en: 'Teaching example with made-up costs. Hong Kong: care costs HK$25,000 a month and the premiums HK$3,000, so HK$28,000. A guardian who may handle HK$21,000 is HK$7,000 short every month, even if the money is there in the bank. Alberta: premiums of C$250 a month over a 6-month wait for the court come to C$1,500, due before anyone has the authority to pay them from the owner’s account.',
          zh: '教學示範，費用係編出嚟。香港：照顧每月 HK$25,000，保費 HK$3,000，合共 HK$28,000。監護人每月最多處理 HK$21,000，即係就算銀行有錢，每個月都差 HK$7,000。Alberta：每月保費 C$250，等法庭 6 個月就係 C$1,500，而嗰段時間未有人有權由持有人戶口交。' },
        { label: 'official', src: 'abPoaAct',
          en: 'Alberta, what the attorney can do: unless the document limits it, an attorney “has authority to do anything on behalf of the donor that the donor may lawfully do by an attorney”. The attorney, the attorney’s spouse or partner and your own spouse or partner may not be the witness. If the paper starts only when you lose the ability to decide and names nobody to confirm it, 2 medical practitioners must declare it in writing. It ends if the court appoints a trustee for you.',
          zh: 'Alberta，受權人可以做啲乜：除非文件有限制，凡係你可以合法授權人做嘅事，受權人都可以代你做（“has authority to do anything on behalf of the donor that the donor may lawfully do by an attorney”）。受權人、受權人嘅配偶或伴侶，同你自己嘅配偶或伴侶都唔可以做見證人。如果寫明決定唔到先生效，又冇指定由邊個確認，就要 2 位醫生書面聲明。法庭為你委任咗受託人，授權書就會終止。' },
        { label: 'official', src: 'abEpaPage',
          en: 'Alberta, the form: “There are no regulated forms for creating an enduring power of attorney”, and the province says it is safest to make one with a lawyer. Without one, a relative or friend may have to go to court to become your trustee. “This takes time and money.”',
          zh: 'Alberta，表格：冇官方指定表格（“There are no regulated forms for creating an enduring power of attorney”），省政府話同律師一齊做最穩陣。冇嘅話，親友可能要上法庭申請做你嘅受託人，要時間又要錢（“This takes time and money”）。' },
        { label: 'official', src: 'caPoaGuide',
          en: 'Canada, what an attorney may not do: the governments’ joint guide for older Canadians says your attorney cannot make or change your will, or “change a beneficiary on a life insurance plan”. If the person you named to be paid has died or you have separated, only you can put that right, and only while you can still decide.',
          zh: '加拿大，受權人唔可以做啲乜：各級政府合編嘅長者指南話，受權人唔可以幫你立或者改遺囑，亦唔可以改人壽保險嘅受益人（“change a beneficiary on a life insurance plan”）。如果你指定嘅受益人已經過身，或者你哋已經分開，只有你自己可以改，而且要趁仲決定到。' },
        { label: 'official', src: 'abTrustPage',
          en: 'Alberta, if nothing was signed: “A trusteeship application usually takes 6 months” from the time the papers are ready. The court filing fee is up to C$300, and the capacity assessment, the background check and any lawyer cost extra. If there is an immediate danger of serious financial loss, you can ask for an urgent order, which gives a temporary trustee up to 90 days.',
          zh: 'Alberta，如果乜都冇簽：文件齊備之後，受託人申請通常要 6 個月（“A trusteeship application usually takes 6 months”）。法庭存檔費最多 C$300，能力評估、背景審查同律師費另計。如果即時有嚴重財務損失嘅危險，可以申請緊急命令，臨時受託人最多有 90 日權力。' },
        { label: 'official', src: 'abAgta',
          en: 'Alberta, what a court-appointed trustee can do: unless the order says otherwise, “to do anything in relation to financial matters of the represented adult that the represented adult could do”. But a trustee cannot make for you “a will or other disposition that has testamentary effect”, and may give away your property only within limits. Before a trustee touches who is paid by a policy, get legal advice.',
          zh: 'Alberta，法庭委任嘅受託人可以做啲乜：除非命令另有規定，凡係當事人自己做到嘅財務事都可以做（“to do anything in relation to financial matters of the represented adult that the represented adult could do”）。但唔可以代你立遺囑，或者作其他有遺囑效力嘅處置（“a will or other disposition that has testamentary effect”），送走你嘅財產亦有限制。受託人想郁受益人之前，要先問律師。' },
        { label: 'official', src: 'abActCannot',
          en: 'Alberta, when the person to be paid cannot act: if “there is no person capable of giving and authorized to give a valid discharge for the insurance money” (nobody who can validly sign for it), a life or an accident and sickness insurer may, after 30 days, ask to pay it into court. If a beneficiary is a minor “or is otherwise under a legal disability”, the insurer may pay a representative whom the law where they live allows to accept it.',
          zh: 'Alberta，收錢嗰個人處理唔到嗰陣：如果冇人有能力又有權簽收（“there is no person capable of giving and authorized to give a valid discharge for the insurance money”），人壽同意外及疾病保險公司都可以喺 30 日之後申請將錢交俾法庭。如果受益人未成年或者喺法律上冇行為能力（“or is otherwise under a legal disability”），而佢居住地嘅法律容許代表代收，保險公司可以將錢俾嗰位代表。' },
        { label: 'unverified',
          en: 'Hong Kong: how many people have signed an enduring power of attorney, how long a High Court application for a committee takes and what it costs, whether an attorney may change a beneficiary, and whether insurers accept premiums paid by a relative. We found no official answer on the pages we read. Ask the insurer in writing. Searched 2026-12-25.',
          zh: '香港：有幾多人簽咗持久授權書、向高等法院申請產業受託監管人要幾耐同要幾多錢、受權人可唔可以改受益人，同埋保險公司收唔收親屬代交嘅保費。喺我哋讀過嘅網頁都搵唔到官方答案。用書面問保險公司。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many adults have an enduring power of attorney, how many policies lapse because the owner could no longer manage them, and what each insurer asks to see before it deals with an attorney. We found no count and no common rule. Show the insurer the document early and ask. Searched 2026-12-25.',
          zh: 'Alberta：有幾多成年人有持久授權書、有幾多保單係因為持有人處理唔到而斷，同埋每間保險公司要見到啲乜先肯同受權人處理。搵唔到統計，亦搵唔到統一規則。早啲將文件俾保險公司睇，問清楚。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-you-employ-someone-at-home', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('hkHelperLeaf'), src('hkHelperFaq'), src('hkCap282'), src('hkFdhGuide'), src('axaHelper'), src('chubbPartTime'), src('abWcReg'), src('wcbHome'), src('wcbOptional'), src('abDomestic'), src('abCaregiver'), src('craHome'), src('craT4001'), src('esdcCare'), src('tdHome')],
      en: {
        title: 'When you employ someone at home',
        q: 'We are hiring a domestic helper, a nanny or a carer. What must we insure, who pays if they fall ill or get hurt, and what does a helper or home policy add?',
        gist: 'When you hire someone to work in your home, you may become an employer, with an employer’s duties. Hong Kong makes you insure against work injuries, even for a few hours a week. Alberta does not, so an injury can become a claim against you unless you arrange cover. Insure before the first day of work, and read what the policy leaves out. Amounts change. Education, never advice.',
        body: [
          'Start with one question: who is the employer? If you choose the person, set the hours and tell them what to do, it is probably you. If an agency employs the person and sends them to you, it is probably the agency. An agency that only introduces someone to you does not take over your duties. Ask, and get the answer in writing.',
          'Two different risks are easy to mix up. One is an injury at work: a fall from a ladder, a burn in the kitchen. The other is ordinary illness, such as flu or appendicitis. The law, the contract and the policy treat them differently, so check that you have an answer for both.',
          'Hong Kong, injury at work: insurance is compulsory for every employee, including a part-time helper who comes once a week. You pay for it, and may not take the cost out of wages. Going without is a crime, and you would still owe the compensation yourself.',
          'Hong Kong, illness: for a foreign domestic helper, the standard contract makes you provide free medical treatment, whether or not the illness has anything to do with work. The contract sets no ceiling on that. The compulsory insurance does not cover it, which is why many families buy a wider helper policy. That contract is only for helpers from abroad; for a local helper, look at what you agreed.',
          'Alberta, injury at work: a private home does not have to join the workers’ compensation scheme. That sounds like good news, but it leaves a gap. A worker with no scheme to claim from may look to you instead. You can apply to join by choice, and once you are accepted, covered workers claim from the scheme and cannot sue you over a work injury.',
          'Alberta and Canada, the other duties: a nanny or housekeeper you employ has a minimum wage, rest days and other basic rights. You may also have to take tax, pension and employment insurance off the pay and send them in. If you bring a caregiver from abroad, you have to pay for health insurance until the public plan covers them.',
          'What this means for you: settle who the employer is, then insure before the first day of work. Read what the policy leaves out: the waiting days, the yearly limits, the illnesses and the jobs it does not cover. Put the agreement in writing. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'Why the law stepped in: Price Fishback and Shawn Kantor studied how American states adopted workers’ compensation between 1900 and 1930. Before it, an injured worker usually had to show that the employer was at fault. They found that employers, workers and insurers each expected to gain from replacing that system. Workers expected higher payments after an accident, and employers expected less uncertainty.',
          'Why make insurance compulsory: Steven Shavell has studied what happens when someone could cause more harm than they can pay for. In a 2004 paper he found that requiring insurance can lead people to take better decisions about risk, but it can also keep people with little money out, and it can weaken care if the insurer cannot see how careful they are. We read the summaries of both studies, not the full texts, and neither is about private homes.',
          'What that means for a family: few households could pay for a lifetime of lost earnings after one bad fall. Our reading is that this is the part to insure first, whatever the law says, and that small clinic bills matter much less. Look at the largest loss a policy would leave with you, not at the number of benefits on the leaflet.',
          'The promise and the policy are two papers. In Hong Kong the contract with the helper has no ceiling on medical treatment, but a helper policy has limits and a list of things it leaves out. Whatever falls between the two is yours to pay. The same goes for jobs: if the policy covers housework only, driving the children or nursing a parent may not be covered.',
          'Where to read on: sick pay and the rules on work injury are in “When you are off sick for a long time”. What care costs is in “When parents grow old”. If the worker says they are self-employed, see “When you work for yourself”. Cover that a larger employer provides is in “Cover through work”.'
        ]
      },
      zh: {
        title: '請人喺屋企做嘢',
        q: '我哋想請家庭傭工、保姆或者照顧員。有啲乜一定要買保險？佢病咗或者受傷邊個俾錢？家傭保險或者家居保險又多咗啲乜？',
        gist: '請人返屋企做嘢，你就可能係僱主，要負僱主嘅責任。香港規定一定要買工傷保險，每個星期做幾個鐘都要。Alberta 冇咁規定，所以如果冇安排保障，工傷可以變成向你追討。開工第一日之前就要買好保險，亦要睇清楚保單唔包啲乜。金額會變。教育，唔係建議。',
        body: [
          '先問一條問題：邊個係僱主？如果人係你揀、時間係你定、做乜係你吩咐，僱主好可能就係你。如果係中介公司請咗佢再派嚟你屋企，僱主好可能係中介。淨係介紹人俾你嘅中介，唔會代你負起責任。要問清楚，仲要有書面答覆。',
          '有兩種風險好易撈亂。一種係工傷：喺梯度跌落嚟、煮飯燙親。另一種係普通病，例如流感或者盲腸炎。法例、合約同保單對兩種嘅處理都唔同，所以兩種都要有答案。',
          '香港，工傷：每個僱員都一定要買保險，包括一個星期嚟一次嘅兼職家傭。錢由你俾，唔可以喺人工度扣。唔買係刑事罪行，而且賠償仍然要你自己負責。',
          '香港，生病：請外籍家庭傭工，標準合約要你提供免費醫療，唔理個病同工作有冇關係。合約冇寫上限。強制嗰份保險唔包呢樣，所以好多家庭會買範圍闊啲嘅家傭保險。呢份合約只適用於由外地嚟嘅家傭；本地家傭就要睇你哋點樣講好。',
          'Alberta，工傷：私人住宅唔一定要加入工傷補償計劃。聽落好似好消息，其實留低咗個窿：冇計劃可以索償嘅人，可能會轉過頭向你追討。你可以自願申請加入；獲批之後，受保嘅人向計劃索償，唔可以因為工傷告你。',
          'Alberta 同加拿大，其他責任：你請嘅保姆或者家務助理有最低工資、休息日同其他基本權利。你亦可能要喺人工度扣起稅、退休金同就業保險供款，再交俾政府。如果由外地請照顧員嚟，喺公共醫療計劃保障到佢之前，要由你俾錢買醫療保險。',
          '對你嘅意思：先搞清楚邊個係僱主，然後喺開工第一日之前就要買好保險。要睇清楚保單唔包啲乜：等候日數、每年上限、唔包嘅病同唔包嘅工作。協議要寫低。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解法例要出手：Price Fishback 同 Shawn Kantor 研究過美國各州喺 1900 至 1930 年之間點樣採用工傷補償制度。之前，受傷嘅工人通常要證明僱主有錯。佢哋發現，僱主、工人同保險公司都預期換咗制度會有著數：工人預期意外之後賠多啲，僱主預期少啲不確定。',
          '點解要強制買保險：Steven Shavell 研究過，當一個人可以造成嘅損害大過佢賠得起，會點。佢喺 2004 年嘅論文發現，規定買保險可以令人對風險作出好啲嘅決定，但亦可能將冇乜錢嘅人拒諸門外；如果保險公司睇唔到佢有幾小心，仲可能令人冇咁小心。兩份研究我哋都係讀摘要，唔係全文，而且兩份都唔係講私人住宅。',
          '對一家人嘅意思：一次嚴重跌傷，可能要賠人哋一世嘅收入，冇幾多家庭賠得起。我哋嘅理解係：唔理法例點講，呢部分都應該先保，細細張嘅診所單就冇咁緊要。要睇保單最多會留低幾大嘅損失俾你，唔好數宣傳單張上面有幾多項保障。',
          '承諾同保單係兩份文件。喺香港，同家傭簽嘅合約對醫療冇寫上限，但家傭保險有上限，亦有一張唔包嘅清單。兩者之間嘅差額就由你俾。工作都一樣：如果保單只包家務，接送仔女揸車或者護理老人家就可能唔包。',
          '想睇多啲：病假錢同工傷規則，見「病咗要停工一段時間」。照顧要幾多錢，見「父母年紀大」。如果對方話自己係自僱，見「自己做老闆嗰陣」。大啲嘅僱主提供嘅保障，見「公司提供嘅保障：份工俾到啲乜，走嗰日剩返啲乜」。'
        ]
      },
      figures: [
        { label: 'official', src: 'hkHelperLeaf',
          en: 'Hong Kong, who must be insured: all employees, “including full-time or part-time domestic helpers”. Going without can bring a fine of up to HK$100,000 and 2 years in prison. “An employer must bear the full cost of the insurance”, with no deduction from wages. If the helper asks in writing, you have to show them the policy.',
          zh: '香港，邊個一定要有保險：所有僱員，包括全職同兼職家傭（“including full-time or part-time domestic helpers”）。唔買最高可以罰 HK$100,000 同監禁 2 年。保費全部由僱主俾（“An employer must bear the full cost of the insurance”），唔可以喺人工度扣。家傭用書面要求，你就要俾佢睇保單。' },
        { label: 'official', src: 'hkHelperFaq',
          en: 'Hong Kong, how much and for whom: at least HK$100 million of cover per event for an employer with up to 200 employees, “irrespective of the length of employment contract or working hours”. That minimum “is not the maximum liability” you could face. An uninsured employer also “is liable to pay a surcharge” to the Employees Compensation Assistance Fund Board.',
          zh: '香港，要保幾多、保邊個：僱員唔超過 200 人嘅僱主，每宗事故最少要有 HK$100 million（一億港元）保障，唔理合約幾長、做幾多個鐘（“irrespective of the length of employment contract or working hours”）。呢個係最低要求，唔係你要負責嘅上限（“is not the maximum liability”）。冇買保險嘅僱主仲要向僱員補償援助基金管理局交附加費（“is liable to pay a surcharge”）。' },
        { label: 'official', src: 'hkCap282',
          en: 'Hong Kong, the law itself: it leaves out most casual work that is not for a business, but only for a person “not being a part-time domestic helper”. So your part-time helper is covered by the law. The policy must cover what you owe under the Ordinance and “independently of this Ordinance”, meaning a claim for damages in court. An injured helper may in some cases claim “directly from the insurer”. Report an injury that stops them working within 14 days, and a death within 7 days.',
          zh: '香港，法例原文：同生意無關嘅臨時工大多唔計，但呢個例外寫明唔包兼職家傭（“not being a part-time domestic helper”），所以家傭有保障。保單要包你根據條例要負嘅責任，亦要包條例以外嘅責任（“independently of this Ordinance”），即係上法庭追討嘅損害賠償。受傷嘅家傭喺某啲情況可以直接向保險公司追討（“directly from the insurer”）。工傷令佢做唔到嘢，要喺 14 日內呈報；死亡要喺 7 日內。' },
        { label: 'official', src: 'hkFdhGuide',
          en: 'Hong Kong, foreign domestic helpers and illness: you provide free medical treatment “whether or not it is attributable to his/her employment”. That includes “medical consultation, maintenance in hospital and emergency dental treatment”, but not while the helper is away from Hong Kong on their own trip. If a doctor certifies that the helper is unfit for further service, you may end the contract within the law and “shall immediately take steps to repatriate the Helper”. You also pay the passage home at the end of the contract and, if the helper dies, the cost of taking them home.',
          zh: '香港，外籍家傭生病：你要提供免費醫療，唔理同工作有冇關係（“whether or not it is attributable to his/her employment”）。包括診症、住院同緊急牙科治療（“medical consultation, maintenance in hospital and emergency dental treatment”），但家傭因私人原因離開香港嗰段時間就唔計。如果醫生證明佢唔再適合工作，你可以依法終止合約，並且要即刻安排送佢返原居地（“shall immediately take steps to repatriate the Helper”）。合約完結嘅回程旅費都係你俾；如果家傭過身，運送遺體返鄉嘅費用亦係你俾。' },
        { label: 'market', src: 'axaHelper',
          en: 'Hong Kong, what a wider policy adds: HelperShield (AXA, sold by HSBC) puts the compulsory cover together with hospital bills of up to HK$25,000 or HK$35,000 a year, depending on the plan, after the first HK$300 of each admission. The dearer plan adds clinic visits of up to HK$3,000 a year. Sending a helper home on medical grounds is covered up to HK$20,000. Illness is not covered in the first 14 days. The hospital and clinic parts leave out “heart disease or cancer”, and the policy leaves out pregnancy. The helper’s work is general housework, “excluding gardening, driving vehicles and postnatal works”. An example, never a recommendation.',
          zh: '香港，範圍闊啲嘅保單多咗啲乜：HelperShield（安盛承保，滙豐銷售）將強制保障同住院費放埋一齊，視乎計劃，每年最多 HK$25,000 或者 HK$35,000，每次入院首 HK$300 自己俾。貴啲嗰個計劃加埋門診，每年最多 HK$3,000。因健康理由送家傭返鄉，最多 HK$20,000。頭 14 日生病唔包。住院同門診部分唔包心臟病同癌症（“heart disease or cancer”），保單亦唔包懷孕。家傭嘅工作係一般家務，唔包園藝、揸車同陪月（“excluding gardening, driving vehicles and postnatal works”）。只作例子，唔係推介。' },
        { label: 'market', src: 'chubbPartTime',
          en: 'Hong Kong, a policy for a part-time helper: this one (Chubb, sold by Hang Seng Bank) covers the employer’s legal liability only, not the helper’s ordinary illness. The helper must be between 18 and 60, “cannot work more than 20 hours a week” and may not earn more than HK$60,000 a year. You need no written agreement to buy it, but “the written agreement is required for claims application”. So write one before the first day. An example, never a recommendation.',
          zh: '香港，兼職家傭嘅保單：呢份（Chubb 承保，恒生銀行銷售）只包僱主嘅法律責任，唔包家傭嘅普通病。家傭要喺 18 至 60 歲之間，每星期唔可以做多過 20 個鐘（“cannot work more than 20 hours a week”），一年收入唔可以多過 HK$60,000。買嗰陣唔使有書面協議，但索償就要有（“the written agreement is required for claims application”）。所以開工之前就要寫低。只作例子，唔係推介。' },
        { label: 'illustrative',
          en: 'Teaching example with made-up bills. Hong Kong: a helper’s operation and hospital stay cost HK$60,000. A policy that pays at most HK$35,000 a year leaves the employer at least HK$25,000, because the contract sets no ceiling. Canada: a nanny earning C$600 a week is hurt and off work for 26 weeks. Two-thirds of the wage is C$400, but a home policy capped at C$200 a week pays C$5,200 in all, against C$15,600 of lost wages.',
          zh: '教學示範，帳單係編出嚟。香港：家傭做手術同住院要 HK$60,000。保單每年最多賠 HK$35,000，僱主最少仲要俾 HK$25,000，因為合約冇寫上限。加拿大：保姆每星期賺 C$600，受傷停工 26 個星期。人工嘅三分之二係 C$400，但家居保單每星期最多賠 C$200，合共 C$5,200，而冇咗嘅人工係 C$15,600。' },
        { label: 'official', src: 'abWcReg',
          en: 'Alberta, no duty to join the scheme: employers and workers in a listed industry “are exempt from the application of the Act”, unless the board approves an application or the work is part of an industry that is covered. The list includes “domestic help, provision of” and “baby sitting services, provision of”.',
          zh: 'Alberta，冇責任加入計劃：名單上行業嘅僱主同工人唔受法例約束（“are exempt from the application of the Act”），除非委員會批准咗申請，或者嗰份工屬於受規管行業嘅一部分。名單包括家務幫工（“domestic help, provision of”）同托兒（“baby sitting services, provision of”）。' },
        { label: 'official', src: 'wcbHome',
          en: 'Alberta, who fits the household class: it applies when “the homeowner is the direct employer of workers” who clean, cook, look after children or do similar jobs at the home. If you use a cleaning company, the company has to be covered: “A maid service is classified on a compulsory basis”. The class does not take “any type of work relating to renovation, construction or trade specific work”. Personal care, such as nursing or bathing an older person, belongs to a different class. Ask the board which one fits.',
          zh: 'Alberta，邊啲人入到家務類別：要由屋主直接僱用（“the homeowner is the direct employer of workers”），喺屋企清潔、煮飯、湊仔或者做類似工作。如果你用清潔公司，就要由公司負責投保（“A maid service is classified on a compulsory basis”）。裝修、建造同專門工程唔入呢個類別（“any type of work relating to renovation, construction or trade specific work”）。個人護理，例如幫老人家護理或者沖涼，屬於另一個類別。要問委員會邊個啱用。' },
        { label: 'official', src: 'wcbOptional',
          en: 'Alberta, joining by choice: cover “will not be made effective prior to the date of application”, so an accident before you apply is not covered. Once cover is in place, employers and workers under it are “protected from civil action” for personal injury at work. Someone who is not covered by the scheme can still sue.',
          zh: 'Alberta，自願加入：保障唔會早過申請日生效（“will not be made effective prior to the date of application”），所以申請之前嘅意外唔包。保障生效之後，計劃內嘅僱主同工人唔會因為工傷俾人民事起訴（“protected from civil action”）。唔受計劃保障嘅人就仍然可以告。' },
        { label: 'official', src: 'abDomestic',
          en: 'Alberta, basic rights: a domestic employee is “a person employed to do work in the employer’s residence”, for the people who live there. The minimum wage is C$2,848 a month for someone who lives in, or C$15 an hour for someone who does not. They get “at least one day of rest each week”, but the overtime rules do not apply. “Casual babysitting is not considered domestic employment.”',
          zh: 'Alberta，基本權利：家務僱員係受僱喺僱主屋企做嘢、照顧住喺嗰度嘅人（“a person employed to do work in the employer’s residence”）。最低工資：留宿每月 C$2,848，唔留宿每小時 C$15。每星期最少有一日休息（“at least one day of rest each week”），但超時規則唔適用。偶然幫手湊仔唔算家務僱傭（“Casual babysitting is not considered domestic employment”）。' },
        { label: 'official', src: 'abCaregiver',
          en: 'Alberta, agency or you: “Individuals employed directly by their clients to provide home care services in their client’s home are domestic employees”, so the family is the employer. Home care workers who are not hired by the family are “usually employed by third parties, usually agencies”, such as a nanny on an agency’s payroll. This is the rule for employment standards. Other laws may draw the line elsewhere.',
          zh: 'Alberta，中介定係你：由客人直接僱用、喺客人屋企提供家居照顧嘅人係家務僱員（“Individuals employed directly by their clients to provide home care services in their client’s home are domestic employees”），即係家庭就係僱主。唔係由家庭請嘅家居照顧員，通常由第三方僱用，多數係中介（“usually employed by third parties, usually agencies”），例如由中介出糧嘅保姆。呢個係僱傭標準嘅分法，其他法例可能唔同。' },
        { label: 'official', src: 'craHome',
          en: 'Canada, the pay slip: when you hire a caregiver, babysitter or domestic worker, “you may be considered to be the employer of the worker”. If so, “You must withhold the following deductions”: income tax, Canada Pension Plan contributions and employment insurance premiums, and you report the pay on a T4 slip. If the worker is truly self-employed, you do not. Either of you can ask the agency for a ruling.',
          zh: '加拿大，出糧：請照顧員、保姆或者家務工，你可能會被當成僱主（“you may be considered to be the employer of the worker”）。係嘅話就要扣起（“You must withhold the following deductions”）入息稅、加拿大退休金計劃供款同就業保險保費，仲要用 T4 表申報人工。如果對方真係自僱，就唔使扣。你哋任何一方都可以向稅務局申請裁定。' },
        { label: 'official', src: 'craT4001',
          en: 'Canada, when you are the employer: the tax agency’s guide says you are one when you hire a person, “establish regular working hours” and “assign and supervise the tasks performed”. If you should have taken pension and insurance contributions off the pay and did not, you owe both shares “even if you cannot recover the amounts from the employee”. The penalty can be 10% of what you did not deduct (2025 edition of the guide).',
          zh: '加拿大，幾時算僱主：稅務局指南話，你請咗人、定咗固定工作時間（“establish regular working hours”）、又分配同監督工作（“assign and supervise the tasks performed”），你就係僱主。應該扣退休金同保險供款但冇扣，兩份都由你俾，就算向僱員追唔返（“even if you cannot recover the amounts from the employee”）。罰款可以係冇扣嗰筆錢嘅 10%（指南 2025 年版）。' },
        { label: 'official', src: 'esdcCare',
          en: 'Canada, a caregiver hired from abroad through the federal programme: “you must obtain and pay for private health insurance that covers emergency medical care” for any time the public plan does not yet cover them, from the first day of work. “Under no circumstances can an employer recover the health insurance costs” from the worker. Workplace injury cover is needed where the province’s law requires it.',
          zh: '加拿大，經聯邦計劃由外地請照顧員：公共醫療計劃未保障到佢嗰段時間，你要俾錢買包緊急醫療嘅私人保險（“you must obtain and pay for private health insurance that covers emergency medical care”），由開工第一日起計。保費無論如何都唔可以向佢攞返（“Under no circumstances can an employer recover the health insurance costs”）。省法例有規定嘅話，亦要有工傷保障。' },
        { label: 'market', src: 'tdHome',
          en: 'Canada, what one home policy says: TD Insurance’s homeowner wording covers damages you legally owe a “residence employee” hurt while working for you. If you ask, it also pays set benefits “even if you are not legally liable”: two-thirds of the weekly wage, at most C$200 a week, for up to 26 weeks when the worker cannot work for a time, and up to C$1,000 of medical care. The worker must release you from liability. It does not cover “liability imposed upon or assumed by you under any workers\' compensation statute”, or people working under a service agreement. An example, never a recommendation. Ask your insurer what its Alberta policy says.',
          zh: '加拿大，其中一份家居保單點寫：TD Insurance 嘅屋主保單包你依法要賠俾受傷「住宅僱員」（“residence employee”）嘅損害賠償。如果你提出要求，就算你冇法律責任都會按表賠償（“even if you are not legally liable”）：每週人工嘅三分之二，每週最多 C$200，暫時做唔到嘢最多賠 26 個星期，醫療費最多 C$1,000。對方要免除你嘅責任。工傷補償法例加俾你嘅責任唔包（“liability imposed upon or assumed by you under any workers\' compensation statute”），按服務合約做嘢嘅人亦唔包。只作例子，唔係推介。要問保險公司 Alberta 嘅保單點寫。' },
        { label: 'unverified',
          en: 'Hong Kong: how many households employ a helper without insurance, how much an ordinary helper’s hospital stay costs, and an official page that says who the employer is when an agency or an app sends a part-time helper. We did not find these. Ask the agency in writing who the employer is and who holds the policy. Searched 2026-12-25.',
          zh: '香港：有幾多家庭請家傭但冇買保險、家傭普通住院一次要幾多錢，同埋由中介或者手機程式派嚟嘅兼職家傭，官方話邊個係僱主。呢啲都搵唔到。用書面問中介：邊個係僱主、保單喺邊個手。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many homes employ someone, how many have joined the workers’ compensation scheme by choice, and how often a hurt nanny or cleaner sues a family. We found no count. We also did not find what most home policies in the province say about a worker hurt at home. Searched 2026-12-25.',
          zh: 'Alberta：有幾多個家庭請人喺屋企做嘢、有幾多自願加入咗工傷補償計劃，同埋受傷嘅保姆或者清潔工有幾常告僱主。搵唔到統計。省內大部分家居保單對喺屋企受傷嘅工人點寫，亦搵唔到。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-you-rent-your-home', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('hkCap344'), src('hkCap344b'), src('ccHomeIns'), src('clicLeak'), src('lcqPrhClaim'), src('lcqPrhLeak'), src('axaHome'), src('qbeHome'), src('abRta'), src('abStartTen'), src('abFireTen'), src('fcacHome'), src('tdTenant')],
      en: {
        title: 'When you rent your home',
        q: 'We rent the home we live in. If there is a fire or a leak, who pays for our things, for the neighbour’s ceiling and for somewhere to stay, and what should we insure ourselves?',
        gist: 'Do not count on the landlord’s or the building’s insurance to replace your belongings. Three losses can land on a tenant: your own things, harm you cause to other people or their homes, and the cost of living elsewhere while the home is repaired. Check who carries each one, and read what the policy leaves out. Amounts change. Education, never advice.',
        body: [
          'Split the problem into three losses. Your own things: furniture, clothes, a computer. Harm to others: a guest who is hurt, or water that runs into the flat below. Somewhere to stay: a room and meals while your home cannot be lived in. For each one, ask who would pay today.',
          'Hong Kong, the building: an owners’ corporation must insure against injury and death in the shared parts of the building. The law does not make that policy cover the things inside your flat. As the person living there, you may ask to see it. Some buildings have no owners’ corporation, so ask the manager or your landlord what there is.',
          'Hong Kong, a leak into the flat below: the owner is usually the first person to be held responsible, even when a tenant lives there. But a tenant can be sued too, for example if they caused the leak or let it go on. Tell your landlord in writing on the day you notice it, take photos, and let people in to inspect.',
          'Hong Kong, public housing: the Housing Authority is your landlord. In 2008 the government said that the tenancy agreement protects the Authority from claims over overflowing water. Some tenants were still paid. When a claim comes in, the Authority’s insurer also looks at whether the Authority was careless. Read your own agreement, and report a leak to the estate office at once.',
          'Alberta: the province says that tenants are usually responsible for their own belongings and for the cost of somewhere else to stay, unless the rental agreement says otherwise. The landlord, or the landlord’s insurer, usually pays to repair the unit. The tenancies law itself says nothing about insurance, but your agreement can ask for it. Look for that line before you sign.',
          'What a tenant’s policy adds is those three things: your belongings, your liability to others, and extra living costs. It has gaps. Slow leaks and wear are commonly left out, and in Canada flood often is too. The policies we read treat the rented home itself differently, so ask one question: if I damage the flat I rent, does this pay the landlord?',
          'What this means for you: do not count on the landlord’s insurance to replace your belongings. List what you own, ask the landlord what is insured, and settle your own cover before moving day. Read what the policy leaves out, and what you pay first on each claim. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'Why tenants go without: John Hood, William Stein and Claire McCann looked at Scottish councils that let tenants pay for contents insurance together with the rent. The cover was good and fairly priced, yet few tenants took it. Their 2005 paper concluded that the councils had to promote it harder. So a fair price alone may not be enough.',
          'Why people buy late: Mark Browne and Robert Hoyt studied flood insurance in the United States from 1983 to 1993. Income and price both mattered, and purchases in a state rose and fell with the flood losses of the year before. People seem to buy after they have seen the damage. We read the summaries of both studies, not the full texts, and neither is about Hong Kong or Alberta.',
          'What that means for a family: decide while nothing has happened. Moving day is a good moment, because you are already handling everything you own. Our reading is that harm to others deserves the first look. You can choose to live without a sofa, but you cannot choose how large a neighbour’s claim will be.',
          'How to size it: go from room to room, film what is there and add up what it would cost to buy again. Keep the list outside the home. If you share with friends, check whose name is on the policy. One person’s policy often covers relatives in the same home, but not a flatmate.',
          'Where to read on: the owner’s fire insurance and what a bank asks for are in “When you take a mortgage”. A helper or nanny hurt in your home is in “When you employ someone at home”. How to check the wording is in “Reading a policy before you sign”. If the insurer says no, see “When a claim is refused”.'
        ]
      },
      zh: {
        title: '租屋住嗰陣',
        q: '我哋租屋住。如果火燭或者漏水，自己啲嘢、樓下個天花、暫住嘅地方，邊個俾錢？我哋自己要保啲乜？',
        gist: '唔好指望業主或者大廈嘅保險賠返你啲家當。租客要諗三種損失：自己嘅財物、整傷人或者整壞人哋屋企、間屋維修期間喺第二度住嘅開支。逐樣睇清楚邊個負責，亦要睇清楚保單唔包啲乜。金額會變。教育，唔係建議。',
        body: [
          '將問題拆成三種損失。自己嘅財物：傢俬、衫、電腦。對人哋嘅損害：客人受傷，或者水流到樓下單位。暫住嘅地方：屋企住唔到人嗰陣，要租房同出街食。逐樣問：如果今日出事，邊個俾錢？',
          '香港，大廈：業主立案法團一定要為大廈公用部分嘅傷亡買保險。法例冇規定嗰份保單要包你單位入面嘅嘢。你住喺嗰度，就可以要求睇份保單。有啲大廈冇業主立案法團，就要問管理處或者業主有啲乜保險。',
          '香港，漏水去樓下：就算單位租咗俾人，通常首先要負責嘅都係業主。但租客一樣可以俾人告，例如漏水係佢整出嚟，或者佢任由佢漏落去。發現嗰日就要用書面通知業主、影低相，亦要俾人入屋檢查。',
          '香港，公屋：房委會就係你嘅業主。政府喺 2008 年講過，租約訂明水浸或者渠水滿瀉造成嘅損失，房委會唔使負責。但仍然有租客獲得賠償。有人索償嗰陣，房委會嘅保險公司亦會睇房委會有冇疏忽。要睇返自己份租約，漏水就要即刻通知屋邨辦事處。',
          'Alberta：省政府話，租客通常要自己負責自己嘅財物，亦要自己俾暫住嘅開支，除非租約另有講明。維修單位通常由業主或者業主嘅保險公司俾錢。租務法例本身冇提保險，但你份租約可以要求你買。簽之前要搵嗰一句。',
          '租客保險多咗嘅，就係嗰三樣：自己嘅財物、對人哋嘅責任、額外生活開支。佢都有窿。慢慢漏嘅水同自然損耗通常唔包，喺加拿大水浸亦好多時唔包。我哋睇過嘅保單，對租嚟嗰間屋本身嘅處理都唔同，所以要問一條問題：如果我整壞咗租嚟嘅單位，呢份保單會唔會賠俾業主？',
          '對你嘅意思：唔好指望業主嘅保險賠返你啲家當。列低自己有啲乜，問業主保咗啲乜，搬屋之前就要搞掂自己嘅保障。要睇清楚保單唔包啲乜，同埋每次索償自己要先俾幾多。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解租客冇買：John Hood、William Stein 同 Claire McCann 研究過蘇格蘭嘅地方政府，佢哋俾租客將家居財物保險同租金一齊交。保障唔錯，價錢亦合理，但好少租客參加。佢哋 2005 年嘅論文結論係，地方政府要更加落力推廣。所以淨係價錢合理，可能都唔夠。',
          '點解人哋遲咗先買：Mark Browne 同 Robert Hoyt 研究過美國 1983 至 1993 年嘅水浸保險。收入同價錢都有影響，而一個州買幾多，就跟住前一年嘅水浸損失上落。睇嚟人係見過損失先會買。兩份研究我哋都係讀摘要，唔係全文，而且兩份都唔係講香港或者 Alberta。',
          '對一家人嘅意思：趁未有事就要決定。搬屋嗰日係好時機，因為你本身就要逐件執自己啲嘢。我哋嘅理解係，對人哋嘅損害要睇先。冇咗張梳化，你可以揀住頂住先；鄰居向你追討幾多，就唔到你揀。',
          '點樣計要保幾多：逐間房行一次，拍低有啲乜，再加埋重新買過要幾多錢。張清單唔好淨係放喺屋企。如果同朋友合租，要睇保單寫邊個名。一個人嘅保單好多時包同住嘅親屬，但唔包合租嘅朋友。',
          '想睇多啲：業主嘅火險同銀行要求啲乜，見「借錢買樓嗰陣」。家傭或者保姆喺你屋企受傷，見「請人喺屋企做嘢」。點樣睇保單條文，見「簽之前點樣睇一份保單」。如果保險公司唔賠，見「索償俾人拒絕」。'
        ]
      },
      figures: [
        { label: 'official', src: 'hkCap344',
          en: 'Hong Kong, the building’s policy: an owners’ corporation must keep third party risks insurance “in relation to the common parts of the building” and its own property. It may also insure those parts against fire, but the law does not make it. The people allowed to inspect the policy include “an occupier, an owner”, so a tenant can ask. If you ask in writing for a copy, it has to be supplied within 28 days; a paper copy may carry a reasonable charge.',
          zh: '香港，大廈嘅保單：業主立案法團一定要為大廈公用部分同法團自己嘅財產買第三者風險保險（“in relation to the common parts of the building”）。佢亦可以為呢啲部分買火險，但法例冇強制。可以查閱保單嘅人包括佔用人同業主（“an occupier, an owner”），所以租客都可以要求睇。用書面要副本，法團要喺 28 日內提供；紙本可以收合理費用。' },
        { label: 'official', src: 'hkCap344b',
          en: 'Hong Kong, how much that policy must cover: at least HK$10 million for one event, for “the death of, or the bodily injury to, any person”. The minimum in the law is about people who are hurt. It does not require cover for damaged belongings.',
          zh: '香港，嗰份保單最少要保幾多：每宗事故最少 HK$10 million（一千萬港元），保嘅係任何人死亡或者身體受傷（“the death of, or the bodily injury to, any person”）。法例嘅最低要求係關於受傷嘅人，冇要求包整壞咗嘅財物。' },
        { label: 'official', src: 'ccHomeIns',
          en: 'Hong Kong, two policies people mix up: the Consumer Council says home insurance “only protects your household contents”, while walls, ceilings and pipes “are generally not covered in home insurance” and belong to building insurance. It compared 22 schemes in 2018. The limit for somewhere else to stay ran from HK$15,000 to HK$300,000 a year. The part you pay first on a liability claim ran from HK$250 to HK$10,000. The figures are some years old, so use them only to see how far policies differ.',
          zh: '香港，兩種成日撈亂嘅保險：消費者委員會話，家居保險只保屋企嘅財物（“only protects your household contents”）；牆身、天花同喉管一般唔包（“are generally not covered in home insurance”），屬於樓宇保險。佢喺 2018 年比較過 22 個計劃。暫住開支嘅上限由每年 HK$15,000 至 HK$300,000 不等。責任索償自己要先俾嘅部分，由 HK$250 至 HK$10,000 不等。數字已經有幾年，只適合用嚟睇保單可以差幾遠。' },
        { label: 'reported', src: 'clicLeak',
          en: 'Hong Kong, who answers for a leak: the Community Legal Information Centre says the registered owner of the flat where the leak starts is “usually the principal defendant”. Where the flat is let, the neighbour may sue both, and “the tenant may be sued in private nuisance and negligence”. The owner may then try to recover from the tenant, depending on the tenancy agreement and the facts. This is a legal information site, not the law itself.',
          zh: '香港，漏水邊個負責：社區法網話，漏水源頭單位嘅註冊業主通常係主要被告（“usually the principal defendant”）。如果單位租咗出去，鄰居可以兩個一齊告，而租客可以因為私人妨擾同疏忽俾人告（“the tenant may be sued in private nuisance and negligence”）。業主之後可能再向租客追討，要睇租約同事實。呢個係法律資訊網站，唔係法例原文。' },
        { label: 'official', src: 'lcqPrhClaim',
          en: 'Hong Kong, public housing: the tenancy agreement quoted in 2008 says that for damage from overflowing water or drains the landlord “shall not be under any liability whatsoever to the Tenant”. The Authority’s loss adjuster “would also consider if the HA has been negligent”. Of the 462 claims closed over three years to 2006-07, 38 were paid (added up by OpenInsurance). That covers every kind of claim, from burst pipes to falls. It is old, so read your own agreement.',
          zh: '香港，公屋：2008 年引述嘅租約寫明，水或者渠水滿瀉造成嘅損失，業主對租客完全唔使負責（“shall not be under any liability whatsoever to the Tenant”）。但房委會嘅公證行亦會考慮房委會有冇疏忽（“would also consider if the HA has been negligent”）。截至 2006-07 年度嘅三年，462 宗已完結嘅索償入面，有 38 宗獲賠（由 OpenInsurance 加總）。呢個數包括所有種類，由爆水喉到跌親都有。資料已經好舊，要睇返自己份租約。' },
        { label: 'official', src: 'lcqPrhLeak',
          en: 'Hong Kong, leaks in public rental flats: the Housing Department received 9,203 cases in 2025. It aims to inspect “within three working days” of a report. Causes include ageing waterproofing and damage “during renovations arranged by tenants”. A tenant who refuses to let inspectors or workers in loses seven points under the estate marking scheme.',
          zh: '香港，公屋單位漏水：房屋署喺 2025 年收到 9,203 宗個案。目標係收到通知後三個工作天內上門檢查（“within three working days”）。成因包括防水層老化，同埋租客自己裝修整壞（“during renovations arranged by tenants”）。租客拒絕俾人入屋檢查或者維修，會喺屋邨管理扣分制扣七分。' },
        { label: 'market', src: 'axaHome',
          en: 'Hong Kong, one home policy: ResidenceSurance (AXA, sold by HSBC) has four plans for people who live in the home, tenants included. Belongings are covered up to HK$300,000 to HK$2,000,000. Somewhere else to stay is covered up to HK$500 a day and HK$15,000 in all on the smallest plan, and up to HK$2,000 a day and HK$60,000 on the largest. Liability to others is covered up to HK$10,000,000 or HK$20,000,000. For water damage you pay the first HK$1,000, or HK$10,000 if the building is 41 to 60 years old. For a water claim against you in a building over 40 years old, you pay the first HK$7,500. Damage from “any other gradually operating cause” is left out, and the liability part leaves out “property belonging to or under the custody or control of You”. Ask how that applies to the flat you rent. An example, never a recommendation.',
          zh: '香港，其中一份家居保單：ResidenceSurance（安盛承保，滙豐銷售）有四個計劃俾住喺單位嘅人，包括租客。財物最多保 HK$300,000 至 HK$2,000,000。暫住開支，最細嘅計劃每日最多 HK$500、合共最多 HK$15,000；最大嘅每日最多 HK$2,000、合共最多 HK$60,000。對人哋嘅責任最多保 HK$10,000,000 或者 HK$20,000,000。水造成嘅損失，首 HK$1,000 自己俾；樓齡 41 至 60 年就係首 HK$10,000。樓齡超過 40 年，因為水俾人追討，首 HK$7,500 自己俾。慢慢形成嘅損壞唔包（“any other gradually operating cause”），責任部分亦唔包屬於你或者由你保管控制嘅財物（“property belonging to or under the custody or control of You”）。要問清楚呢句對你租嘅單位點樣計。只作例子，唔係推介。' },
        { label: 'market', src: 'qbeHome',
          en: 'Hong Kong, a second wording (QBE, Home Plus): its liability part leaves out property “rented by or leased by You”, but it does include “Your liability to Your Landlord in respect of any contents, Fixtures or Fittings” left in the home for you to use. If damage it covers makes the home unlivable, it pays the reasonable cost of temporary accommodation for up to 6 months. An example, never a recommendation.',
          zh: '香港，第二份條文（昆士蘭聯保，Home Plus）：責任部分唔包你租用嘅財產（“rented by or leased by You”），但就包業主留低俾你用嘅財物同裝置，你對業主要負嘅責任（“Your liability to Your Landlord in respect of any contents, Fixtures or Fittings”）。如果受保嘅損壞令屋企住唔到人，合理嘅暫住開支最長賠 6 個月。只作例子，唔係推介。' },
        { label: 'illustrative',
          en: 'Teaching example with made-up bills. Hong Kong: after a fire, a family rents a room for 40 nights at HK$900, which is HK$36,000. A plan that pays up to HK$500 a day and HK$15,000 in all leaves them HK$21,000. A neighbour’s water claim of HK$20,000 in a building over 40 years old, with the first HK$7,500 to pay, leaves the insurer HK$12,500. Alberta: C$30,000 of belongings and 45 nights at C$140 come to C$36,300. With no policy and nobody else at fault, the tenant pays it all, even if the landlord’s insurer rebuilds the unit.',
          zh: '教學示範，帳單係編出嚟。香港：火燭之後，一家人租房住 40 晚，每晚 HK$900，即係 HK$36,000。計劃每日最多賠 HK$500、合共最多 HK$15,000，自己仲要俾 HK$21,000。樓齡超過 40 年，鄰居因為漏水追討 HK$20,000，首 HK$7,500 自己俾，保險公司俾 HK$12,500。Alberta：C$30,000 嘅財物，加 45 晚、每晚 C$140，合共 C$36,300。冇保單而又冇其他人有錯，就全部由租客俾，就算業主嘅保險公司會重建個單位都一樣。' },
        { label: 'official', src: 'abRta',
          en: 'Alberta, the law: the Residential Tenancies Act, in the version we read (current as of 15 May 2025), does not contain the word “insurance” at all. So it neither makes a tenant insure nor bans a lease from asking. It does say that “Any waiver or release by a tenant” of rights under the Act is void. An agreement is frustrated, meaning it cannot go on, if the home is destroyed or so damaged that “a reasonable tenant would not be willing to remain as a tenant”.',
          zh: 'Alberta，法例：我哋讀到嘅《Residential Tenancies Act》版本（截至 2025 年 5 月 15 日）全文冇出現過「保險」（“insurance”）呢個字，所以冇規定租客要買，亦冇禁止租約要求你買。法例講明，租客放棄法例俾佢嘅權利（“Any waiver or release by a tenant”）係無效。如果間屋冇咗，或者爛到一個合理嘅租客唔會願意再住（“a reasonable tenant would not be willing to remain as a tenant”），租約就會因為無法繼續而受挫失效（frustrated）。' },
        { label: 'official', src: 'abStartTen',
          en: 'Alberta, can a lease ask for it: the province lists “insurance requirements” among the things a written tenancy agreement should set out. So look for that line, ask what proof the landlord wants, and ask what happens if the policy lapses. We found no official page that answers the last question.',
          zh: 'Alberta，租約可唔可以要求你買：省政府列出書面租約應該寫明嘅項目，當中有保險要求（“insurance requirements”）。所以要搵嗰一句，問業主要睇咩證明，亦要問保單斷咗會點。最後呢條問題，我哋搵唔到官方網頁解答。' },
        { label: 'official', src: 'abFireTen',
          en: 'Alberta, after a fire (the province’s tips for wildfires): “Tenants are usually responsible for their belongings”. Tenants also pay for somewhere else to stay “unless otherwise stated in their rental agreement”. In most cases the landlord or the landlord’s insurer “will pay for repairs to the unit”. The landlord “cannot use the security deposit to pay for repairs due to fire damage”. If you both agree that the tenancy cannot go on, you may not have to keep paying rent. Get that in writing before you stop.',
          zh: 'Alberta，火災之後（省政府嘅山火貼士）：租客通常要負責自己嘅財物（“Tenants are usually responsible for their belongings”）。暫住開支亦係租客俾，除非租約另有講明（“unless otherwise stated in their rental agreement”）。多數情況由業主或者業主嘅保險公司俾錢維修單位（“will pay for repairs to the unit”）。業主唔可以用按金維修火災造成嘅損壞（“cannot use the security deposit to pay for repairs due to fire damage”）。如果雙方同意租約繼續唔到，你可能唔使再交租。停交之前要有書面確認。' },
        { label: 'official', src: 'fcacHome',
          en: 'Canada, what tenant’s insurance may pay for: your possessions, “accidental damage you cause to any part of the apartment building or home” you rent, injury to visitors, and extra living costs up to a limit. The federal agency says to have enough for the “cost of replacing everything in your home”. It warns that “earthquakes and floods are usually not covered” unless you buy more cover.',
          zh: '加拿大，租客保險可能賠啲乜：你嘅財物、你意外整壞租住嘅大廈或者單位（“accidental damage you cause to any part of the apartment building or home”）、訪客受傷，同埋有上限嘅額外生活開支。聯邦機構話，保額要夠買返屋企所有嘢（“cost of replacing everything in your home”）。佢提醒，地震同水浸通常唔包（“earthquakes and floods are usually not covered”），要另外加錢買。' },
        { label: 'market', src: 'tdTenant',
          en: 'Canada, what one tenant policy says: TD Insurance’s wording pays extra living costs if damage it covers “makes your dwelling unfit for occupancy”, and for up to 30 days if the authorities order you out. It covers damage you are legally liable for in the rented home when the cause is fire, explosion, smoke or water damage it covers. It leaves out loss “caused directly or indirectly by flood”, and water from “continuous or repeated escape, overflow or backing up of water”. It covers a spouse and relatives who live with you, but not a flatmate who is not named. An example, never a recommendation. Ask your insurer what its Alberta policy says.',
          zh: '加拿大，其中一份租客保單點寫：TD Insurance 嘅條文，如果受保嘅損壞令你間屋住唔到人（“makes your dwelling unfit for occupancy”），會賠額外生活開支；政府下令疏散，就最多賠 30 日。火災、爆炸、煙或者受保嘅水損整壞租住嘅單位，而你依法要負責，佢都包。水浸直接或者間接造成嘅損失唔包（“caused directly or indirectly by flood”），持續或者反覆漏水、滿瀉同倒灌亦唔包（“continuous or repeated escape, overflow or backing up of water”）。同住嘅配偶同親屬有保障，但冇寫名嘅合租朋友就冇。只作例子，唔係推介。要問保險公司 Alberta 嘅保單點寫。' },
        { label: 'unverified',
          en: 'Hong Kong: an official count of how many tenants have home insurance, the public housing tenancy agreement in force today, and an official page that tells tenants what a private landlord’s own policy covers. We did not find these. Insurers have published surveys of their own, and we did not use them. Searched 2026-12-25.',
          zh: '香港：有幾多租客買咗家居保險嘅官方統計、而家公屋租約嘅全文，同埋講明私人業主自己份保單包啲乜嘅官方網頁。呢啲都搵唔到。保險公司有做過自己嘅調查，我哋冇採用。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many tenants in the province have insurance, how often a landlord’s insurer goes after a tenant who caused a fire or a leak, and what happens to a tenancy if the tenant lets a required policy lapse. We found no official count and no official page. Ask the landlord before you sign. Searched 2026-12-25.',
          zh: 'Alberta：省內有幾多租客買咗保險、業主嘅保險公司有幾常向引致火災或者漏水嘅租客追討，同埋租約要求嘅保單斷咗會點。搵唔到官方統計，亦搵唔到官方網頁。簽之前要問業主。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-you-drive', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('hkCap272'), src('hkCap272a'), src('tdMotor'), src('mibHelp'), src('mibStats'), src('ccMotor'), src('axaCar'), src('qbeCar'), src('abAutoPage'), src('abInsAuto'), src('abTsaIns'), src('abSpf1'), src('abCare25'), src('abReform'), src('abBenefits'), src('abMvac'), src('abMvacOwe')],
      en: {
        title: 'When you drive',
        q: 'We have a car. What does the law make us insure, what can we choose, and who pays when someone is hurt?',
        gist: 'The cover the law demands is there first for people you may hurt. It will not repair your own car after a crash you caused: that is cover you choose and pay extra for. Never let anyone drive your car uninsured. Read what the policy leaves out. Amounts change, and Alberta’s rules change for accidents from 1 January 2027. Education, never advice.',
        body: [
          'Split a crash into four bills. People you hurt. Other people’s property, such as their car or a wall. Your own injuries. Your own car. For each one, ask whether the law makes you insure it, whether you chose to, and who pays if nobody did.',
          'Hong Kong, what the law demands: cover for death or injury you cause to other people, your passengers included. The law stops there. It does not require cover for other people’s property, for your own injuries or for your own car. Using a car without this cover is a crime, and so is letting someone else use it.',
          'Hong Kong, what you choose: third party cover usually adds damage to other people’s property. Some insurers sell a middle level that adds fire and theft of your car. Comprehensive cover adds accidental damage to your own car. Every level has limits, and an excess, which is the first part of a claim that you pay yourself.',
          'Hong Kong, when the other driver has no insurance: the Motor Insurers’ Bureau can pay a court judgment for injury or death that stays unpaid. If the driver cannot be found, it may pay, but does not have to. It does not pay for property damage. Report the accident to the police and get legal help early, because the Bureau must be told in time.',
          'Alberta, what the law demands: cover for harm you cause to others, and accident benefits, which pay for injuries whoever was at fault. When another insured driver is at fault, your own insurer also pays for your car, for the share that was not your fault. Your own share needs collision cover, and theft, hail or fire needs comprehensive cover. Both are optional.',
          'Alberta, the date matters. For an accident up to 31 December 2026, accident benefits are limited, and an injured person can sue the driver at fault for more. For an accident from 1 January 2027, a new system called Care-First pays much wider benefits whoever was at fault, and the right to sue is much narrower. The date of the accident decides, not the date you renew.',
          'What this means for you: the cover the law demands will not repair your own car after a crash you caused. Check who is allowed to drive, how much is covered for other people’s property, and what you pay first. Never drive uninsured, not even for one day between two policies. Read what the policy leaves out. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'Why the law steps in: the person who is hurt did not choose your policy and may never have met you. If you cannot pay, they carry the loss. So both places make you insure the harm to others, and both keep a last-resort fund for victims of drivers who did not. That fund is not a free policy for the driver: in Alberta the driver owes the money back.',
          'A driver’s cost to others: William Vickrey, who later won the Nobel prize in economics, wrote about car accidents, the law and insurance in 1968. His point, as the economist Aaron Edlin describes it, is that one more car on the road raises the risk for everyone else, even when its driver is careful. We read Edlin’s account, not Vickrey’s full paper.',
          'Insurance can change driving: Alma Cohen and Rajeev Dehejia studied the United States from 1970 to 1998. They found that more insurance, and no-fault laws that make it harder to sue, went together with more deaths on the road. They also noted that insurance pays victims. We read the summary. It is not about Hong Kong or Alberta, and it is no reason to drive uninsured. It is a reason to drive as if you had no cover.',
          'How to choose: start with the bill that could ruin you. A very large claim from others matters more than a dent in your own car. Then ask what your car is worth today. For an old car, the extra price of comprehensive cover may be close to what it could ever pay back. For a new or borrowed-for car, losing it could hurt for years, and the lender may demand cover.',
          'After a crash: stop, help, call the police if anyone is hurt, take photos, and swap names and insurer details. Do not admit fault or promise to pay before you speak to your insurer, because a policy may forbid it. Tell the insurer the same day. If you drank, the insurer may refuse to pay for your car and may claim back from you what it had to pay others.',
          'Where to read on: how to spot a fake policy is in “Who you are buying from”. How to check the wording is in “Reading a policy before you sign”. If an injury keeps you off work, see “When you are off sick for a long time”. If the insurer says no, see “When a claim is refused”.'
        ]
      },
      zh: {
        title: '揸車嗰陣',
        q: '我哋有架車。法例要我哋保啲乜？邊啲可以自己揀？有人受傷嗰陣，邊個俾錢？',
        gist: '法例強制嘅保險，首先係為咗俾你撞傷嘅人。如果意外係你造成，佢唔會賠錢整返你架車：嗰部分要自己揀、另外俾錢買。千祈唔好俾人喺冇保險嘅情況下揸你架車。要睇清楚保單唔包啲乜。金額會變，而 Alberta 由 2027 年 1 月 1 日起嘅意外會用新規則。教育，唔係建議。',
        body: [
          '將一單車禍拆成四張單：俾你撞傷嘅人、人哋嘅財物（例如佢架車或者一幅牆）、你自己嘅傷、你自己架車。逐張問：法例有冇強制你保？你自己有冇揀到要保？兩樣都冇嘅話，邊個俾錢？',
          '香港，法例強制嘅：你令其他人死亡或者受傷嘅責任，包括你車上嘅乘客。法例就去到呢度。佢冇規定要保人哋嘅財物、你自己嘅傷，或者你自己架車。冇呢份保險而用車係犯法，俾人用你架冇保險嘅車一樣係犯法。',
          '香港，自己揀嘅：第三者保險通常會加埋人哋嘅財物損失。有啲保險公司有中間嗰級，再加你架車嘅火燭同失竊。綜合保險（俗稱全保）就再加你架車嘅意外損毀。每一級都有上限，亦有自負額（墊底費），即係每次索償自己要先俾嗰部分。',
          '香港，對方冇保險：如果法庭判咗傷亡賠償而對方冇俾，汽車保險局可以代為支付。如果搵唔到個司機，佢可以酌情俾錢，但冇責任一定要俾。財物損失佢唔賠。要報警，亦要及早搵法律協助，因為一定要趕得切通知汽車保險局。',
          'Alberta，法例強制嘅：你對其他人造成嘅損害，加上意外福利；意外福利係唔理邊個錯，都會賠受傷嘅開支。如果係另一個有保險嘅司機錯，你自己嘅保險公司亦會賠你架車，賠嘅係唔關你事嗰個比例。你自己有錯嗰份，要有碰撞保險先賠；失竊、冰雹或者火燭，就要有綜合保險。兩樣都係自選。',
          'Alberta，日期好緊要。2026 年 12 月 31 日或之前嘅意外，意外福利有上限，傷者可以告有錯嘅司機攞多啲。2027 年 1 月 1 日起嘅意外，會用叫 Care-First 嘅新制度：唔理邊個錯，福利都闊好多，但可以告人嘅情況就少好多。睇嘅係意外嗰日，唔係你續保嗰日。',
          '對你嘅意思：如果意外係你造成，法例強制嘅保險唔會賠錢整返你架車。要查清楚邊個可以揸、人哋嘅財物保到幾多、自己要先俾幾多。千祈唔好冇保險揸車，兩份保單之間爭一日都唔得。要睇清楚保單唔包啲乜。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '點解法例要插手：受傷嗰個人冇份揀你張保單，可能亦從來唔識你。如果你冇錢賠，損失就由佢承受。所以兩個地方都強制你為對人哋嘅損害買保險，亦都留咗一個最後嘅基金，幫俾冇保險司機撞傷嘅人。嗰個基金唔係送俾司機嘅免費保單：喺 Alberta，司機要還返筆錢。',
          '揸車嘅人令其他人承受幾多：後來攞到諾貝爾經濟學獎嘅 William Vickrey，喺 1968 年寫過車禍、法律同保險。照經濟學家 Aaron Edlin 嘅講法，佢嘅重點係：路上多一架車，就算個司機好小心，其他人嘅風險都會高咗。我哋讀嘅係 Edlin 嘅轉述，唔係 Vickrey 篇文嘅全文。',
          '保險可以改變人點揸車：Alma Cohen 同 Rajeev Dehejia 研究過美國 1970 至 1998 年嘅情況。佢哋發現，多咗人有保險，同埋令人難啲告人嘅「無過失」法例，都同路上多咗人死一齊出現。佢哋亦指出保險令傷者有錢賠。我哋讀嘅係摘要。研究唔係講香港或者 Alberta，亦唔係叫你冇保險揸車，而係提你要當自己冇保險咁小心揸。',
          '點樣揀：由可以搞到你破產嗰張單開始諗。人哋向你追討一筆好大嘅錢，緊要過你架車凹咗一笪。之後再問架車今日值幾多。如果係舊車，綜合保險貴咗嗰截，可能同佢最多賠到嘅錢差唔多。如果係新車或者借錢買嘅車，冇咗可能會痛好多年，而且貸款機構可能要求你買。',
          '撞咗車之後：停車、救人，有人受傷就報警，影相，交換姓名同保險公司資料。未同保險公司講之前，唔好認錯，亦唔好應承賠錢，因為保單可能唔准。即日通知保險公司。如果你飲咗酒，保險公司可以唔賠你架車，亦可能向你追返佢賠咗俾人哋嘅錢。',
          '想睇多啲：點樣認出假保單，見「邊個賣保險俾你」。點樣睇保單條文，見「簽之前點樣睇一份保單」。如果受傷返唔到工，見「病咗要停工一段時間」。如果保險公司唔賠，見「索償俾人拒絕」。'
        ]
      },
      figures: [
        { label: 'official', src: 'hkCap272',
          en: 'Hong Kong, the law: nobody may use a motor vehicle on a road, or “to cause or permit any other person to use” one, without insurance for third party risks. The policy must cover liability for “the death of or bodily injury to any person” arising from the use of the car on a road. An employee hurt at work is dealt with by other insurance. The penalty is a fine and up to 12 months in prison, and the court normally bans the person from driving for 12 months to 3 years.',
          zh: '香港，法例：冇第三者風險保險，任何人都唔可以喺路上用車，亦唔可以令或者准許其他人用（“to cause or permit any other person to use”）。保單要保嘅，係喺路上用車令任何人死亡或者身體受傷嘅責任（“the death of or bodily injury to any person”）。僱員工作期間受傷，屬於另一種保險。罰則係罰款同最長監禁 12 個月，法庭通常仲會停牌 12 個月至 3 年。' },
        { label: 'official', src: 'hkCap272a',
          en: 'Hong Kong, how much: “the amount of $100 million is prescribed”. So the policy has to cover at least HK$100 million for one event. That minimum is for people who are killed or hurt. It says nothing about damaged property.',
          zh: '香港，要保幾多：法例訂明嘅金額係一億港元（“the amount of $100 million is prescribed”），即係每宗事故最少要保 HK$100 million。呢個下限係為咗死傷嘅人，冇提財物損失。' },
        { label: 'official', src: 'tdMotor',
          en: 'Hong Kong, the fine: up to HK$10,000, on top of prison and the driving ban. The Transport Department says this applies to the people concerned, “including the registered vehicle owner”, and that it may refuse or cancel the vehicle licence. If you doubt your policy is real, it says to “contact and confirm with the relevant insurer direct”.',
          zh: '香港，罰款：最高 HK$10,000，另加監禁同停牌。運輸署話，涉及嘅人都會犯法，包括登記車主（“including the registered vehicle owner”），署方仲可以拒絕發出或者取消車輛牌照。如果懷疑張保單係假，就要直接向保險公司查證（“contact and confirm with the relevant insurer direct”）。' },
        { label: 'official', src: 'mibHelp',
          en: 'Hong Kong, when the driver has no insurance: if a Hong Kong court judgment against the owner or driver is not paid within 28 days, “MIB will settle the judgment”. If the vehicle cannot be traced, the Bureau “may consider to make ex-gratia payments” to victims, which means it has a choice. It does not pay for property damage. Write to it before court proceedings start, or within 7 days after. It is for injury and death, and it tells victims to get advice from a solicitor or the Legal Aid Department.',
          zh: '香港，對方冇保險：如果香港法庭判咗車主或者司機要賠，而 28 日內都冇俾，汽車保險局就會支付（“MIB will settle the judgment”）。如果搵唔到架車，佢可以考慮發放恩恤金（“may consider to make ex-gratia payments”），即係佢有權決定俾唔俾。財物損失佢唔賠。要喺法律程序開始之前，或者開始後 7 日內，用書面通知佢。佢處理嘅係傷亡，亦叫傷者搵律師或者法律援助署幫手。' },
        { label: 'official', src: 'mibStats',
          en: 'Hong Kong, how often: in its 2025 figures the Bureau counted 33 cases under “No Insurance”, for about HK$21.2 million, and 6 under “Hit and Run”, for about HK$3.7 million. These are claims that reached the Bureau, not every accident with an uninsured driver, and the amounts for a case can change in later years.',
          zh: '香港，有幾常見：汽車保險局 2025 年嘅數字，冇保險（“No Insurance”）有 33 宗，涉及約 HK$21.2 million（二千一百二十萬港元）；不顧而去（“Hit and Run”）有 6 宗，涉及約 HK$3.7 million（三百七十萬港元）。呢啲係去到汽車保險局嘅索償，唔係所有涉及冇保險司機嘅意外，而每宗嘅金額之後仲可以變。' },
        { label: 'official', src: 'ccMotor',
          en: 'Hong Kong, how far policies differ: in 2017 the Consumer Council compared comprehensive cover for private cars. For the same driver and car, quotes could differ by nearly 1.4 times. For one car model, the excess for theft ran from HK$1,000 to HK$34,993. The limit for other people’s property ran from HK$2 million to HK$5 million. Its advice was to “never solely focus on policy premium”. The figures are old, so use them only to see how far policies differ.',
          zh: '香港，保單可以差幾遠：消費者委員會喺 2017 年比較過私家車綜合保險。同一個司機、同一款車，報價可以相差近 1.4 倍。其中一款車嘅失竊自負額，由 HK$1,000 至 HK$34,993 不等。人哋財物損失嘅上限，由 HK$2 million（二百萬）至 HK$5 million（五百萬）不等。佢提醒，唔好淨係睇保費（“never solely focus on policy premium”）。數字已經好舊，只適合用嚟睇保單可以差幾遠。' },
        { label: 'market', src: 'axaCar',
          en: 'Hong Kong, one policy (AXA, sold by HSBC): both levels cover injury to others up to HK$100,000,000 and other people’s property up to HK$2,000,000 for one event. Only comprehensive cover pays for your own car, up to its “reasonable Market Value”, and medical costs for people in the car, up to HK$6,000 in all. Property of “a member of the same household” is left out. You pay a larger first part if the driver is not named, is under 25, or has held a licence for less than 2 years. Nothing is covered if the driver’s alcohol “exceeds the prescribed limit”. If the law still makes the insurer pay a victim, you “shall forthwith repay such amount to Us”. Years without a claim cut the next premium, from 20% after one year to 60% after five. An example, never a recommendation.',
          zh: '香港，其中一份保單（安盛承保，滙豐銷售）：兩級都保其他人傷亡，每宗事故最多 HK$100,000,000，人哋嘅財物最多 HK$2,000,000。只有綜合保險先賠你自己架車，最多賠到合理市值（“reasonable Market Value”），同埋車上人士嘅醫療費，合共最多 HK$6,000。同住家人嘅財物唔包（“a member of the same household”）。如果揸車嗰個唔係記名司機、未夠 25 歲，或者攞牌未夠 2 年，自負額會高啲。司機酒精超標就乜都唔保（“exceeds the prescribed limit”）。如果法例仍然要保險公司賠俾傷者，你就要即刻還返筆錢（“shall forthwith repay such amount to Us”）。冇索償嘅年數可以減下一年保費，由一年減 20% 到五年減 60%。只作例子，唔係推介。' },
        { label: 'market', src: 'qbeCar',
          en: 'Hong Kong, a second wording (QBE, Motor Supersurance): it has a middle level, third party, fire and theft. There, your own car is covered only for loss “resulting from fire self-ignition lightning explosion theft or attempted theft”, not for a crash. Other people’s property is covered up to HK$2,000,000 for one event. An example, never a recommendation.',
          zh: '香港，第二份條文（昆士蘭聯保，Motor Supersurance）：佢有中間嗰級，即係第三者、火險同盜竊。喺呢級，你自己架車只保火燭、自燃、雷擊、爆炸同失竊（“resulting from fire self-ignition lightning explosion theft or attempted theft”），撞車唔保。人哋嘅財物每宗事故最多保 HK$2,000,000。只作例子，唔係推介。' },
        { label: 'illustrative',
          en: 'Teaching example with made-up bills. Hong Kong: you hit a shop front and two cars, and the damage is HK$2,300,000. A policy that pays up to HK$2,000,000 for other people’s property leaves you HK$300,000. Your own repair costs HK$60,000: a third party policy pays none of it, and a comprehensive one with the first HK$8,000 to pay leaves the insurer HK$52,000. Alberta, an accident in 2026: a court awards C$1,200,000 against you. The legal minimum of C$200,000 leaves C$1,000,000; cover of C$2,000,000 leaves nothing. If you earned C$1,000 a week, 80% is C$800, but the accident benefit stops at C$600.',
          zh: '教學示範，帳單係編出嚟。香港：你撞爛舖面同兩架車，損失 HK$2,300,000。保單對人哋嘅財物最多賠 HK$2,000,000，自己仲要俾 HK$300,000。你自己架車維修要 HK$60,000：第三者保險一蚊都唔賠；綜合保險如果首 HK$8,000 自己俾，保險公司就俾 HK$52,000。Alberta，2026 年嘅意外：法庭判你要賠 C$1,200,000。法例下限 C$200,000 仲差 C$1,000,000；保額有 C$2,000,000 就夠賠。如果你每週賺 C$1,000，80% 係 C$800，但意外福利最多去到 C$600。' },
        { label: 'official', src: 'abAutoPage',
          en: 'Alberta, what is required: basic automobile insurance, meaning “accident benefits and third-party liability”, is required by law. Additional cover, “such as collision and comprehensive”, is not. Insurers use standard policy forms approved by the Superintendent of Insurance, so the main wording is the same from one company to the next.',
          zh: 'Alberta，咩係強制：法例規定要有基本汽車保險，即係意外福利同第三者責任（“accident benefits and third-party liability”）。額外保障，例如碰撞同綜合保險（“such as collision and comprehensive”），就唔係強制。保險公司用嘅係保險監督批准嘅標準保單，所以主要條文間間都一樣。' },
        { label: 'official', src: 'abInsAuto',
          en: 'Alberta, how much for harm to others: a liability policy covers, “in respect of any one accident, to a limit of not less than” C$200,000, for injury, death and property together. That is the minimum in the Insurance Act as we read it (current as of 14 May 2026). It is one amount for everyone hurt in the accident. If the claims are larger, the rest can fall on you.',
          zh: 'Alberta，對其他人嘅責任要保幾多：責任保險每宗意外嘅上限唔可以少過 C$200,000（“in respect of any one accident, to a limit of not less than”），傷亡同財物加埋計。呢個係我哋讀到嘅《Insurance Act》版本（截至 2026 年 5 月 14 日）嘅下限，而且係同一宗意外所有傷者一齊分。索償大過呢個數，差額就可能要你自己俾。' },
        { label: 'official', src: 'abTsaIns',
          en: 'Alberta, driving uninsured: the Traffic Safety Act says not to drive, or let someone drive your car, “unless the motor vehicle is an insured motor vehicle”. On a finding of guilt, the fine is C$2,500 to C$10,000 the first time, and C$5,000 to C$20,000 for another within 5 years, with jail if it is not paid. The Registrar may also stop the person from driving until they prove they are insured. We read the version current as of 2 July 2026.',
          zh: 'Alberta，冇保險揸車：《Traffic Safety Act》規定，除非架車有保險（“unless the motor vehicle is an insured motor vehicle”），否則唔可以揸，亦唔可以俾人揸你架車。一經定罪，初犯罰款 C$2,500 至 C$10,000；5 年內再犯罰 C$5,000 至 C$20,000，唔交罰款可以坐監。登記官亦可以唔准佢揸車，直到證明有保險為止。我哋讀嘅係截至 2026 年 7 月 2 日嘅版本。' },
        { label: 'official', src: 'abSpf1',
          en: 'Alberta, accidents up to 31 December 2026 (the standard policy in force since 2022): medical costs are covered up to C$50,000 a person, for 2 years after the accident. If you cannot work, you get 80% of your average gross weekly pay, up to C$600 a week, for up to 104 weeks, but nothing for the first seven days. For your own car, your insurer pays “the percentage to which the Insured or driver was not at fault”, less any deductible. The optional cover for your car does not pay if you drive “while under the influence of alcohol or drugs” to the point where you cannot control it, or if you are convicted of impaired driving.',
          zh: 'Alberta，2026 年 12 月 31 日或之前嘅意外（2022 年起生效嘅標準保單）：醫療費每人最多賠 C$50,000，計到意外後 2 年。返唔到工，就賠平均每週稅前人工嘅 80%，每週最多 C$600，最長 104 週，但頭七日冇得賠。你自己架車，保險公司按唔係你錯嗰個比例賠（“the percentage to which the Insured or driver was not at fault”），再減自負額。如果你受酒精或者藥物影響（“while under the influence of alcohol or drugs”）到控制唔到架車，或者因為咁樣揸車被定罪，自選嗰部分就唔會賠你架車。' },
        { label: 'official', src: 'abReform',
          en: 'Alberta, the new system: Care-First applies to “accidents that occur on or after January 1, 2027”. The government says “Benefits are available no matter who caused the accident”. Earlier accidents stay under the old rules. Tell your insurer about an accident as soon as you can, and say whether you were hurt.',
          zh: 'Alberta，新制度：Care-First 適用於 2027 年 1 月 1 日或之後嘅意外（“accidents that occur on or after January 1, 2027”）。政府話，唔理邊個造成意外，都有福利（“Benefits are available no matter who caused the accident”）。之前嘅意外仍然跟舊規則。有意外就要盡快通知保險公司，亦要講明有冇受傷。' },
        { label: 'official', src: 'abBenefits',
          en: 'Alberta, accidents from 1 January 2027: “No overall coverage limit for medical expenses”. If you cannot work, you get 90% of net income, “in excess of other insurance you may have”, counted on gross income of up to C$128,000 a year. The government adjusts these amounts every year, and conditions apply to each benefit.',
          zh: 'Alberta，2027 年 1 月 1 日起嘅意外：醫療開支冇整體上限（“No overall coverage limit for medical expenses”）。返唔到工，就賠淨收入嘅 90%，會先扣你其他保險賠嘅部分（“in excess of other insurance you may have”），而計算用嘅稅前年薪最多去到 C$128,000。政府每年都會調整金額，每項福利都有條件。' },
        { label: 'official', src: 'abCare25',
          en: 'Alberta, your own car and the right to sue (the government’s paper of August 2025): cover for your own share of fault is “only available through optional collision coverage”, and that stays the same under Care-First. Most drivers choose C$1,000,000 or C$2,000,000 of liability cover, not the minimum. From 2027 Albertans “will still be able to sue an at-fault driver in certain cases”, such as when the driver is convicted of certain serious offences, or for costs above the benefit limits. The paper says its contents may change, so ask a lawyer about a real case.',
          zh: 'Alberta，你自己架車同告人嘅權利（政府 2025 年 8 月嘅文件）：你自己有錯嗰份，要有自選嘅碰撞保險先賠（“only available through optional collision coverage”），Care-First 之下都一樣。多數司機揀 C$1,000,000 或者 C$2,000,000 嘅責任保額，唔係得最低嗰個數。2027 年起，喺某啲情況仍然可以告有錯嘅司機（“will still be able to sue an at-fault driver in certain cases”），例如對方被裁定犯咗某啲嚴重罪行，或者開支超過福利上限。文件講明內容可能會改，真係有事就要問律師。' },
        { label: 'official', src: 'abMvac',
          en: 'Alberta, when the driver is uninsured or unknown: the province’s accident claims program is “a last resort for victims”. It pays up to C$200,000 in all, shared if more than one person is hurt, and “property damage is not eligible”. After a hit and run, notify the program within 90 days. The page describes claims made through a lawsuit. For an accident from 1 January 2027, talk to your own insurer first and ask the program what has changed.',
          zh: 'Alberta，司機冇保險或者搵唔到：省政府嘅車禍索償計劃係傷者最後嘅依靠（“a last resort for victims”）。合共最多賠 C$200,000，多過一個人受傷就要分，財物損失唔賠（“property damage is not eligible”）。對方不顧而去，就要喺 90 日內通知計劃。網頁講嘅係經訴訟索償。如果係 2027 年 1 月 1 日起嘅意外，先問自己嘅保險公司，再問計劃有啲乜改咗。' },
        { label: 'official', src: 'abMvacOwe',
          en: 'Alberta, if you are the uninsured driver: when the program pays the person you hurt, “the amount paid to the victim is a debt you will owe”. If you do not pay, the province can suspend your licence and registration, and take money from your pay or bank account.',
          zh: 'Alberta，如果冇保險嘅司機係你：計劃賠咗俾傷者，嗰筆錢就係你欠嘅債（“the amount paid to the victim is a debt you will owe”）。唔還嘅話，省政府可以暫停你嘅車牌同車輛登記，亦可以由你份人工或者銀行戶口扣錢。' },
        { label: 'unverified',
          en: 'Hong Kong: how many cars on the road have no insurance today, how many private cars have comprehensive cover, and what a typical family pays. We found no current official count on the pages we could read. The Insurance Authority’s site refuses automated reading. Searched 2026-12-25.',
          zh: '香港：而家路上有幾多架車冇保險、有幾多私家車買咗綜合保險，同埋一般家庭要俾幾多保費。喺我哋讀到嘅網頁，搵唔到最新嘅官方統計。保險業監管局嘅網站拒絕自動讀取。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many drivers have no insurance, the full list of offences that will let an injured person sue from 2027, and whether the minimum for harm to others changes under the new Act. The King’s Printer site did not answer, so we could not read the new Act and its regulations. Ask your insurer. Searched 2026-12-25.',
          zh: 'Alberta：有幾多司機冇保險、2027 年起邊啲罪行會令傷者可以告人嘅完整清單，同埋新法例之下對其他人責任嘅下限有冇改。King’s Printer 網站冇回應，所以我哋讀唔到新法例同規例。要問保險公司。2026-12-25 查過。' }
      ]
    },

    {
      id: 'when-you-travel', jur: ['hk', 'ab'], checked: '2026-12-25',
      sources: [src('immdAbroad'), src('ccTrip'), src('ccTripCase'), src('axaTrip'), src('qbeTrip'), src('ahcipOut'), src('ahcipIn'), src('ahcipClaim'), src('gacTrip'), src('tdTrip')],
      en: {
        title: 'When you travel',
        q: 'We are going on a trip. If someone falls ill or the trip falls through, who pays, and what does a travel policy leave out?',
        gist: 'Away from home, public help may pay little or nothing, and a hospital may want money first. The bill that can hurt a family is a hospital stay or a medical flight home, not a lost bag. Call the insurer’s emergency line before treatment if you can. Read what the policy leaves out, above all for an illness you already have. Amounts change. Education, never advice.',
        body: [
          'Sort the risks by size. A hospital stay abroad, or a medical flight home, can cost more than a family has. A cancelled trip costs what you have already paid. A late bag costs a few clothes. Look at the first one first, even though advertisements often talk about the last.',
          'Hong Kong, what the government can do: the Immigration Department has a hotline that is open day and night. It can contact your family, help with lost travel papers and tell you where to turn. It says plainly that it cannot pay your medical, hotel or travel bills. Chinese consulates abroad say the same.',
          'Hong Kong, what a policy can do: every plan in the Consumer Council’s survey paid for medical costs on the trip, but the limits were very far apart. Many plans cut the limits for older people and children, even at the same price. So check the limit for each person in the family, not only for yourself.',
          'Alberta, elsewhere in Canada: the provincial health plan covers insured doctor and hospital care, and in most cases you show your card and pay nothing. Quebec doctors may ask you to pay first. The plan does not pay for travel, food or a place to stay.',
          'Alberta, outside Canada: the plan pays a small fixed amount for each day in hospital, and for a doctor no more than an Alberta doctor would get. You pay first and claim later. It pays nothing for an ambulance or for a private hospital. The federal government says it will not pay your medical bills either.',
          'What policies often leave out: an illness you had before the trip, pregnancy and birth, drinking too much, some risky sports, and places your government has warned against. Cancellation is paid only for the reasons on the policy’s list. Changing your mind is not on the lists we read. Neither is something that had already happened when you applied.',
          'What this means for you: away from home, public help may pay little or nothing, so decide before you leave who would pay a large hospital bill. Carry the emergency number, call it early, keep every receipt and claim in time. Read what the policy leaves out. Amounts change, so check the official page. Education, never advice.'
        ],
        deeper: [
          'An illness you already have is the hardest part. One Hong Kong policy leaves out an illness you knew about, or should have known about. Another leaves it out even if you could not have known. The Canadian policy we read asks whether the illness was stable for a set time before you left, and a change of medicine can be enough to break that. Ask the insurer in writing, and keep the answer.',
          'Why the emergency number matters: the insurer often wants to choose the hospital and must approve a medical flight. If you arrange it yourself, it may pay less or nothing. If you cannot call, ask someone travelling with you to do it. In real danger, get help first and call as soon as you can.',
          'When to buy: cancellation cover starts only once you have the policy, and it does not pay for something that had already happened. So buying soon after you book protects the deposit for longer. Medical cover usually starts when you leave.',
          'Why we fear the wrong thing: Eric Johnson, John Hershey, Jacqueline Meszaros and Howard Kunreuther showed in 1993 that the way a risk is described changes what people choose to insure, even against the basic rules of probability. A vivid danger can win over a wider and more useful cover. We read the summary, not the full paper.',
          'Why travellers end up with too little: Carlo Caponecchia and David Tan argued in 2019 that travel insurance is unusually hard to judge, because the length, the place, the activities and the cover change with every trip. We read the summary. It is a commentary, and it is not about Hong Kong or Alberta.',
          'Where to read on: cover from a credit card or from work may overlap, see “When two policies cover the same bill”. For a long illness, see “When you already have an illness”. For older parents, see “When parents grow old”. If you will be away for many months, see “Moving with a policy”. For driving at home, see “When you drive”. If the insurer says no, see “When a claim is refused”.'
        ]
      },
      zh: {
        title: '去旅行嗰陣',
        q: '我哋一家去旅行。如果有人病咗，或者去唔成，邊個俾錢？旅遊保險又唔包啲乜？',
        gist: '離開咗屋企，公共幫助可能只俾好少，甚至一蚊都唔俾，而醫院可能要你先俾錢。真係傷到一個家庭嘅，係住院或者用醫療專機送返嚟嗰張單，唔係唔見咗件行李。可以嘅話，睇醫生之前先打保險公司嘅緊急熱線。要睇清楚保單唔包啲乜，尤其係你本身已經有嘅病。金額會變。教育，唔係建議。',
        body: [
          '將風險由大排到細。喺外地住院，或者用醫療專機送返嚟，可以貴過成個家庭嘅積蓄。去唔成旅行，蝕嘅係已經俾咗嘅錢。行李遲到，蝕嘅係幾件衫。先睇第一樣，雖然廣告成日講最後嗰樣。',
          '香港，政府可以做嘅：入境事務處有日夜都開嘅熱線。佢可以幫你聯絡屋企人、處理唔見咗嘅旅行證件，同埋話你知可以搵邊個。佢講得好清楚，唔可以幫你俾醫療、酒店或者交通嘅費用。中國駐外地嘅領事館都係咁講。',
          '香港，保單可以做嘅：消費者委員會調查過嘅每個計劃，都賠旅途中嘅醫療費，但上限差好遠。好多計劃會將長者同小朋友嘅上限調低，就算保費一樣。所以要逐個家人查上限，唔好淨係睇自己嗰份。',
          'Alberta，喺加拿大其他地方：省嘅醫療計劃包受保嘅醫生同醫院服務，多數情況出示張卡就唔使俾錢。魁北克嘅醫生可能要你先俾錢。計劃唔包交通、食飯同住宿。',
          'Alberta，喺加拿大以外：住院每日只賠一個好細嘅固定金額；睇醫生最多賠到 Alberta 醫生收到嘅價錢。你要先俾錢，之後先申請。救護車同私家醫院就一蚊都唔賠。聯邦政府亦講明唔會幫你俾醫療費。',
          '保單通常唔包嘅：出發之前已經有嘅病、懷孕同生仔、飲酒過量、某啲高風險運動，同埋政府已經發出警告嘅地方。取消行程，只會按保單列明嘅原因賠。改變主意，唔喺我哋讀過嘅清單入面。申請保險嗰陣已經發生咗嘅事，亦唔賠。',
          '對你嘅意思：離開咗屋企，公共幫助可能只俾好少，甚至一蚊都唔俾，所以出發之前要諗好，一張大額嘅醫院賬單邊個俾。帶住緊急熱線號碼，早啲打，留低所有收據，喺期限之內索償。要睇清楚保單唔包啲乜。金額會變，要睇官方網頁。教育，唔係建議。'
        ],
        deeper: [
          '本身已經有嘅病，係最難嗰部分。一份香港保單唔包你知道或者應該知道嘅病。另一份就算你冇可能知道，都一樣唔包。我哋讀過嘅加拿大保單，會問個病喺出發之前一段指定時間內係咪穩定，淨係改過藥都可能唔算穩定。要用書面問保險公司，並且留低答覆。',
          '點解緊急熱線咁重要：保險公司通常想揀醫院，而醫療專機一定要佢批准。自己安排嘅話，佢可能賠少啲，甚至唔賠。如果你打唔到，就叫同行嘅人打。真係危急，就先求救，之後盡快打。',
          '幾時買：取消行程嘅保障，要有咗保單先開始，而且唔賠已經發生咗嘅事。所以訂咗行程就早啲買，筆訂金就保得耐啲。醫療保障通常由你出發嗰刻開始。',
          '點解我哋會驚錯嘢：Eric Johnson、John Hershey、Jacqueline Meszaros 同 Howard Kunreuther 喺 1993 年指出，同一個風險，講法唔同，就會改變人揀保啲乜，甚至違反概率嘅基本規則。一個好鮮明嘅危險，可以贏過一份更闊、更有用嘅保障。我哋讀嘅係摘要，唔係全文。',
          '點解旅客成日保得唔夠：Carlo Caponecchia 同 David Tan 喺 2019 年指出，旅遊保險特別難判斷，因為每次旅行嘅長短、地點、活動同保障都唔同。我哋讀嘅係摘要。嗰篇係評論，亦唔係講香港或者 Alberta。',
          '想睇多啲：信用卡或者公司嘅保障可能重疊，見「兩份保單保同一張單」。長期病，見「本身已經有病」。年紀大嘅父母，見「父母年紀大」。如果要離開好多個月，見「帶住保單搬屋：香港同 Alberta 之間」。喺本地揸車，見「揸車嗰陣」。如果保險公司唔賠，見「索償俾人拒絕」。'
        ]
      },
      figures: [
        { label: 'official', src: 'immdAbroad',
          en: 'Hong Kong, what the government cannot do: in the Mainland, it cannot “Pay hotel, legal, medical or travelling expenses”, or any other bills, for a resident. Elsewhere abroad, a resident who is a Chinese citizen can ask a Chinese consulate for help, but it cannot pay for lawyers, translators, “hotel, medical and travel” costs or other expenses. They can tell your family and suggest a doctor. The Immigration Department’s hotline is (852) 1868, 24 hours a day.',
          zh: '香港，政府做唔到嘅：喺內地，政府唔可以幫居民俾酒店、法律、醫療或者交通費（“Pay hotel, legal, medical or travelling expenses”），或者任何其他賬單。喺其他國家，中國公民身分嘅居民可以搵中國領事館幫手，但佢唔可以俾律師、翻譯、酒店、醫療同交通費（“hotel, medical and travel”），或者其他開支。佢哋可以通知你屋企人，亦可以介紹醫生。入境事務處嘅熱線係 (852) 1868，24 小時都有人聽。' },
        { label: 'official', src: 'ccTrip',
          en: 'Hong Kong, how far plans differ: the Consumer Council compared 27 single-trip plans in February and March 2025. The medical limit for an adult ran from HK$100,000 to HK$1,500,000. 22 plans lowered the medical or accident limit for older people or children. Most plans had a highest joining age, usually from 79 to 85. Cancellation limits ran from HK$3,500 to HK$50,000. Call the insurer’s hotline for a medical flight, “otherwise the related expenses might not be reimbursed”. Buy “as soon as air tickets and/or hotel accommodations are confirmed”.',
          zh: '香港，計劃可以差幾遠：消費者委員會喺 2025 年 2 月至 3 月比較過 27 個單次旅遊計劃。成人醫療費上限由 HK$100,000 至 HK$1,500,000 不等。有 22 個計劃調低長者或者小朋友嘅醫療或者意外上限。大部分計劃有最高投保年齡，通常由 79 至 85 歲。取消行程嘅上限由 HK$3,500 至 HK$50,000 不等。要用醫療專機就要打保險公司熱線，否則可能唔賠（“otherwise the related expenses might not be reimbursed”）。機票或者酒店一確認就應該買（“as soon as air tickets and/or hotel accommodations are confirmed”）。' },
        { label: 'official', src: 'ccTripCase',
          en: 'Hong Kong, three claims that went wrong (Consumer Council, November 2025). A bag came home 31 hours late: the insurer said “baggage delay on return flights was not covered”. A flight was cancelled by a strike, but it was bought after the trip began, and “only flights booked before the start of the journey were eligible”; the insurer later paid as a goodwill gesture. A driver was stuck in snow for over 8 hours: “the rented vehicle was not public transport”, so it was not a travel delay.',
          zh: '香港，三宗出咗問題嘅索償（消費者委員會，2025 年 11 月）。返港航班嘅行李遲咗 31 小時：保險公司話回程行李延誤唔包（“baggage delay on return flights was not covered”）。航班因為罷工取消，但張機票係出發之後先買，而保單只包出發之前訂嘅航班（“only flights booked before the start of the journey were eligible”）；保險公司之後酌情賠咗。有人揸車俾雪困咗超過 8 小時：租嘅車唔係公共交通工具（“the rented vehicle was not public transport”），所以唔算旅程延誤。' },
        { label: 'market', src: 'axaTrip',
          en: 'Hong Kong, one policy (AXA’s TravelSurance, sold by HSBC): medical and related costs are covered up to HK$600,000 a trip on the Basic plan in Asia, HK$1,000,000 on Basic worldwide and HK$5,000,000 on Standard. It leaves out an illness from before the trip if the insured person “was aware or should have reasonably been aware” of its signs. It leaves out a medical flight “not approved and arranged by the Emergency Assistance Service”, though it may make an exception if you could not call. Cancellation is not paid for something that “existed before or at the time of the insurance application date”. A government Red Alert pays up to 50% of lost deposits. Diving below 40 metres is out. Give written notice within 31 days after the trip. An example, never a recommendation.',
          zh: '香港，其中一份保單（安盛嘅 TravelSurance，滙豐銷售）：每次旅程嘅醫療同相關開支，Basic 計劃喺亞洲最多賠 HK$600,000，Basic 全球最多 HK$1,000,000，Standard 最多 HK$5,000,000。出發之前已經有徵狀，而你知道或者應該知道嘅病，唔包（“was aware or should have reasonably been aware”）。唔係由緊急支援服務批准同安排嘅醫療運送，唔包（“not approved and arranged by the Emergency Assistance Service”）；如果你當時冇辦法通知，佢可以酌情破例。投保之前或者投保嗰陣已經存在嘅事，取消行程唔賠（“existed before or at the time of the insurance application date”）。政府發出紅色外遊警示，最多賠返損失訂金嘅 50%。潛水深過 40 米唔包。旅程完結後 31 日內要書面通知。只作例子，唔係推介。' },
        { label: 'market', src: 'qbeTrip',
          en: 'Hong Kong, a second wording (QBE, single trip): medical costs are covered up to HK$300,000, HK$500,000 or HK$1,000,000, by plan. Over 70 years of age, only 50% of the limit applies. It leaves out an illness from before the trip “irrespective of whether the Insured Person is or should have reasonably been aware” of it. It also leaves out “Childbirth, pregnancy, miscarriage”, trekking above 5,000 metres and scuba diving below 30 metres; skiing is covered. Report a claim online within 30 days of the event. An example, never a recommendation.',
          zh: '香港，第二份條文（昆士蘭聯保，單次旅遊）：醫療費按計劃最多賠 HK$300,000、HK$500,000 或者 HK$1,000,000。年過 70 歲，上限只得 50%。出發之前已經有嘅病，無論你知唔知道，都唔包（“irrespective of whether the Insured Person is or should have reasonably been aware”）。懷孕、生仔同流產（“Childbirth, pregnancy, miscarriage”）、喺海拔 5,000 米以上行山，同埋水肺潛水深過 30 米，都唔包；滑雪就包。事發後 30 日內要喺網上報告索償。只作例子，唔係推介。' },
        { label: 'illustrative',
          en: 'Teaching example with made-up bills. Alberta: five nights in a hospital in the United States cost C$60,000. The provincial plan pays C$100 a day, so C$500, and C$59,500 is left. With a policy like the one below, not calling when you could have called limits the insurer to 80% of the bill, C$48,000, and then to C$25,000 at most, so C$35,000 of the C$60,000 is outside the policy. Hong Kong: a hospital bill of HK$900,000. A limit of HK$500,000 leaves HK$400,000. For a traveller over 70 on the same plan, the limit is HK$250,000 and HK$650,000 is left.',
          zh: '教學示範，帳單係編出嚟。Alberta：喺美國住院五晚，收 C$60,000。省嘅計劃每日賠 C$100，即係 C$500，仲差 C$59,500。用下面嗰類保單，如果可以打電話而冇打，保險公司最多計 80%，即係 C$48,000，再封頂喺 C$25,000，所以 C$60,000 入面有 C$35,000 唔喺保單範圍。香港：醫院賬單 HK$900,000。上限 HK$500,000 就仲差 HK$400,000。同一個計劃，年過 70 歲嘅旅客上限只得 HK$250,000，仲差 HK$650,000。' },
        { label: 'official', src: 'ahcipOut',
          en: 'Alberta, outside Canada: the provincial plan “covers only limited physician and hospital costs”, and only for an emergency. For a hospital stay it pays C$100 a day, not counting the day you leave, and that covers everything the hospital provides. An outpatient visit gets C$50 a day. A doctor is paid back at the Alberta rate or the amount claimed, whichever is less. It does not pay for “air or ground ambulance services” or a private hospital. The province says travel medical insurance “is strongly recommended”.',
          zh: 'Alberta，喺加拿大以外：省嘅計劃只包有限嘅醫生同醫院費用（“covers only limited physician and hospital costs”），而且只限急症。住院每日賠 C$100，出院嗰日唔計，醫院提供嘅所有嘢都計喺入面。門診每日賠 C$50。睇醫生就按 Alberta 嘅收費或者你申請嘅金額，邊個少賠邊個。空中同地面救護車（“air or ground ambulance services”）同私家醫院都唔賠。省政府話，強烈建議買旅遊醫療保險（“is strongly recommended”）。' },
        { label: 'official', src: 'ahcipIn',
          en: 'Alberta, elsewhere in Canada: in most cases, if you show a valid health card and the service is insured, “there is no cost to you”. In Quebec, for a doctor, “you may have to pay up front”. The plan “does not cover food, travel, accommodation” or other costs of getting care outside Alberta. What the plan leaves out at home, it also leaves out away.',
          zh: 'Alberta，喺加拿大其他地方：多數情況，出示有效嘅醫療卡，而服務係受保，你就唔使俾錢（“there is no cost to you”）。喺魁北克睇醫生，可能要先俾錢（“you may have to pay up front”）。計劃唔包食飯、交通同住宿（“does not cover food, travel, accommodation”），或者喺 Alberta 以外求醫嘅其他開支。喺本省唔包嘅嘢，去到外面一樣唔包。' },
        { label: 'official', src: 'ahcipClaim',
          en: 'Alberta, the deadline: claims “from outside Alberta must be submitted within” 365 days of the service. The page prints that rule under care elsewhere in Canada, so for care abroad do not wait: claim early and ask the plan. For care outside Canada, papers in another language “must be translated into English”, and hospitals and doctors must give an itemized statement. Keep copies of everything, because your travel insurer will ask for papers too.',
          zh: 'Alberta，期限：喺 Alberta 以外接受服務，要喺服務日期起計 365 日內申請（“from outside Alberta must be submitted within”）。網頁將呢條規則寫喺加拿大其他地方嗰部分，所以如果係外國嘅服務，唔好等，早啲申請，亦要問清楚計劃。加拿大以外嘅文件，如果唔係英文就要翻譯（“must be translated into English”），醫院同醫生亦要出逐項列明嘅單。所有文件都要留副本，因為旅遊保險公司都會問你攞文件。' },
        { label: 'official', src: 'gacTrip',
          en: 'Canada, the federal advice: a provincial plan may pay “none, or only a small part”, of care abroad. “It will never pay your bills up front”. The Government of Canada “will not pay your medical bills”. Get a written agreement that an illness you already have is covered, or the claim could be “null and void”. The page says to buy cover even for a day in the United States, and that many policies do not cover places under a federal “avoid” advisory.',
          zh: '加拿大，聯邦政府嘅提醒：省嘅計劃對外地醫療，可能一蚊都唔賠，或者只賠好少（“none, or only a small part”），而且永遠唔會預先幫你俾（“It will never pay your bills up front”）。加拿大政府唔會幫你俾醫療費（“will not pay your medical bills”）。本身已經有嘅病，要攞到書面同意話受保，否則索償可能作廢（“null and void”）。網頁話，就算去美國一日都應該買；亦話好多保單唔包聯邦政府勸喻避免前往嘅地方。' },
        { label: 'market', src: 'tdTrip',
          en: 'Canada, one policy (TD Insurance, Multi-Trip Medical Plan): an illness you already have is covered only if it was stable for 90 or 365 days before each departure, by rate category. Stable means, among other things, “no change in treatment or change in medication”. Call the assistance line “prior to seeking treatment” if you reasonably can. If you do not, a hospital stay is paid at 80%, up to C$25,000. It leaves out skiing “outside marked trails”, and pregnancy and birth in the 9 weeks before or after the due date. Send the papers within 90 days. From age 60 there are medical questions. An example, never a recommendation.',
          zh: '加拿大，其中一份保單（TD Insurance，Multi-Trip Medical Plan）：本身已經有嘅病，按收費類別，要喺每次出發之前 90 日或者 365 日內穩定先包。穩定嘅意思，包括治療同藥物都冇改過（“no change in treatment or change in medication”）。合理地做得到嘅話，要喺求醫之前先打支援熱線（“prior to seeking treatment”）。冇打嘅話，住院只賠 80%，最多 C$25,000。喺指定雪道以外滑雪（“outside marked trails”），同埋預產期前後 9 週內嘅懷孕同生產，都唔包。文件要喺 90 日內交。60 歲起要答健康問題。只作例子，唔係推介。' },
        { label: 'unverified',
          en: 'Hong Kong: how many residents travel with no insurance, and what the travel industry’s fund for accidents on package tours pays today. We found private surveys, but no official count. The Travel Industry Council’s page on the fund refused automated reading. Ask your travel agent. Searched 2026-12-25.',
          zh: '香港：有幾多居民冇買保險就去旅行，同埋旅行團意外嗰個業界基金而家賠幾多。搵到私人調查，但搵唔到官方統計。香港旅遊業議會講嗰個基金嘅網頁拒絕自動讀取。要問旅行社。2026-12-25 查過。' },
        { label: 'unverified',
          en: 'Alberta: how many Albertans leave Canada without travel medical insurance, and how large their unpaid hospital bills are. The surveys we found were private, mostly from sellers of insurance, and they disagree widely. We found no official count. Searched 2026-12-25.',
          zh: 'Alberta：有幾多 Alberta 人冇買旅遊醫療保險就離開加拿大，同埋佢哋要自己承受嘅醫院賬單有幾大。搵到嘅都係私人調查，多數由賣保險嘅公司做，結果相差好遠。搵唔到官方統計。2026-12-25 查過。' }
      ]
    }
  ];


  // ---------------------------------------------------------------- rules
  function parseUrl(u) {
    if (typeof u !== 'string') return null;
    var m = /^https:\/\/([a-z0-9.-]+)(\/[^\s]*)?$/i.exec(u);
    if (!m) return null;
    return { host: m[1].toLowerCase().replace(/^www\./, ''), rest: m[2] || '/' };
  }
  function hostAllowed(u, kind) {
    var p = parseUrl(u), list = SOURCE_HOSTS[kind];
    if (!p || !list) return false;
    for (var i = 0; i < list.length; i++) {
      var h = list[i];
      if (p.host === h || p.host.slice(-(h.length + 1)) === '.' + h) return true;
    }
    return false;
  }
  // A real calendar day: 2026-02-31 is refused (Date.parse would roll it to 3 March).
  function validDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(Date.parse(s)).toISOString().slice(0, 10) === s; }
  var FUTURE_SLACK_DAYS = 2; // time zones: a page checked "today" in Hong Kong is still tomorrow for no one past this
  function nonEmpty(s) { return typeof s === 'string' && s.trim().length > 0; }

  var PROSE_NUMBER = /%|HK\$|US\$|C\$|％/;
  var SALES = /buy now|sign up today|limited[- ]time|立即投保|限時優惠|[?&](utm_|ref=|aff|affiliate)/i;

  function dissectionProblems(d, now) {
    var p = [];
    if (!d || typeof d !== 'object') return ['not an object'];
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.id || '')) p.push('id must be kebab-case');
    if (!Array.isArray(d.jur) || !d.jur.length || d.jur.some(function (j) { return !JURS.hasOwnProperty(j); })) p.push('jur must list known jurisdictions');
    if (!validDate(d.checked)) p.push('checked must be a YYYY-MM-DD date');
    else if (((now || new Date()) - Date.parse(d.checked)) / 864e5 > REVIEW_DAYS) p.push('stale: checked more than ' + REVIEW_DAYS + ' days ago');
    else if ((Date.parse(d.checked) - (now || new Date())) / 864e5 > FUTURE_SLACK_DAYS) p.push('checked date is in the future (a typo would never go stale)');
    var srcIds = Object.create(null); // no prototype keys: a figure citing "constructor" finds no source
    if (!Array.isArray(d.sources) || !d.sources.length) p.push('needs at least one source');
    else d.sources.forEach(function (s) {
      if (!s || !nonEmpty(s.title)) p.push('source needs a title');
      if (!s || !hostAllowed(s.url, s.kind)) p.push('source not https on an allowed ' + (s && s.kind) + ' host: ' + (s && s.url));
      if (s && SALES.test(s.url)) p.push('source url carries tracking/affiliate params');
      if (s && s.id in srcIds) p.push('duplicate source id: ' + s.id);
      if (s) srcIds[s.id] = s;
    });
    ['en', 'zh'].forEach(function (l) {
      var t = d[l];
      if (!t) { p.push('missing ' + l); return; }
      ['title', 'q', 'gist'].forEach(function (k) { if (!nonEmpty(t[k])) p.push(l + '.' + k + ' empty'); });
      if (!Array.isArray(t.body) || t.body.length < 2) p.push(l + '.body needs at least 2 points');
      if (!Array.isArray(t.deeper) || t.deeper.length < 2) p.push(l + '.deeper needs at least 2 points');
      var prose = [t.title, t.q, t.gist].concat(t.body || [], t.deeper || []).join('\n');
      if (PROSE_NUMBER.test(prose)) p.push(l + ': prose carries a number with % or currency — put it in a labelled figure');
      if (SALES.test(prose)) p.push(l + ': sales language');
    });
    if (d.en && d.zh) {
      ['body', 'deeper'].forEach(function (k) {
        if ((d.en[k] || []).length !== (d.zh[k] || []).length) p.push(k + ': EN and 繁中 must have the same number of points');
      });
    }
    if (!Array.isArray(d.figures) || !d.figures.length) p.push('needs at least one labelled figure');
    else d.figures.forEach(function (f, i) {
      var tag = 'figure ' + i + ': ';
      if (!f || typeof f !== 'object') { p.push(tag + 'not an object'); return; }
      if (!LABELS.hasOwnProperty(f.label)) { p.push(tag + 'unknown truth label'); return; }
      if (!nonEmpty(f.en) || !nonEmpty(f.zh)) p.push(tag + 'needs EN and 繁中');
      if (SALES.test((f.en || '') + (f.zh || ''))) p.push(tag + 'sales language');
      if (f.label === 'unverified' || f.label === 'illustrative') {
        if (f.src) p.push(tag + f.label + ' must not cite a source');
      } else {
        var s = srcIds[f.src];
        if (!s) p.push(tag + f.label + ' must cite a source on this dissection');
        else if (f.label === 'official' && s.kind !== 'official') p.push(tag + 'official figure cites a non-official source');
        else if (f.label === 'market' && s.kind !== 'market') p.push(tag + 'market figure must cite a market source');
        else if (f.label === 'reported' && s.kind === 'official') p.push(tag + 'reported figure should be labelled official');
      }
    });
    return p;
  }

  function live(now) { return DISSECTIONS.filter(function (d) { return dissectionProblems(d, now).length === 0; }); }

  function unverifiedList(now) {
    var out = [];
    live(now).forEach(function (d) { d.figures.forEach(function (f) { if (f.label === 'unverified') out.push({ d: d, f: f }); }); });
    return out;
  }

  // ---------------------------------------------------------------- render
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var UI = {
    en: { contents: 'The forty-seven dissections', question: 'The question', gist: 'In one line', figures: 'The numbers, labelled', deeper: 'Go deeper', sources: 'Sources', checked: 'Checked', legend: 'Truth labels', notVerified: 'Not verified — declared honestly', notVerifiedLead: 'Every unverified claim in the pack, in one place. Do not quote these as fact.', top: 'Back to the list', cite: 'source', more: 'Read the whole dissection', allNv: 'Show all {n}' },
    zh: { contents: '四十七篇拆解', question: '問題', gist: '一句講晒', figures: '數字，逐個貼標籤', deeper: '再深入啲', sources: '來源', checked: '核實日期', legend: '真理標籤', notVerified: '未核實——老實申報', notVerifiedLead: '成個內容包入面所有未核實講法，集中喺呢度。唔好當事實引用。', top: '返回目錄', cite: '來源', more: '睇晒成篇拆解', allNv: '睇晒全部 {n} 項' }
  };
  function pill(label, l) { var L = LABELS[label]; return '<span class="tl ' + L.cls + '" title="' + esc(L.hint[l]) + '">' + esc(L[l]) + '</span>'; }

  function renderHTML(lang, now) {
    var l = lang === 'zh' ? 'zh' : 'en', u = UI[l], ds = live(now), h = [];
    h.push('<div class="dx-legend"><h3>' + esc(u.legend) + '</h3><ul>');
    Object.keys(LABELS).forEach(function (k) { h.push('<li>' + pill(k, l) + '<span>' + esc(LABELS[k].hint[l]) + '</span></li>'); });
    h.push('</ul></div>');
    h.push('<nav class="dx-index" aria-label="' + esc(u.contents) + '"><ol>');
    ds.forEach(function (d) { h.push('<li><a href="#d-' + d.id + '">' + esc(d[l].title) + '</a></li>'); });
    h.push('<li><a href="#d-not-verified">' + esc(u.notVerified) + '</a></li></ol></nav>');
    ds.forEach(function (d) {
      var t = d[l];
      h.push('<article class="card dx" id="d-' + d.id + '">');
      h.push('<h3><a class="anchor" href="#d-' + d.id + '">' + esc(t.title) + '</a></h3>');
      h.push('<p class="dx-meta">' + d.jur.map(function (j) { return '<span class="jur">' + esc(JURS[j][l]) + '</span>'; }).join('') +
        '<span>' + esc(u.checked) + ' <time datetime="' + d.checked + '">' + d.checked + '</time></span></p>');
      h.push('<p class="dx-q">' + esc(t.q) + '</p>');
      h.push('<p class="dx-gist">' + esc(t.gist) + '</p>');
      // preview = title, meta, question, gist; the rest opens in place (T17, conv-463: a card shows ≤12 lines, full text behind open)
      h.push('<details class="dx-more"><summary>' + esc(u.more) + '</summary>');
      h.push('<ul class="dx-body">' + t.body.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
      h.push('<h4>' + esc(u.figures) + '</h4><ul class="dx-figs">');
      d.figures.forEach(function (f) {
        var s = f.src ? d.sources.filter(function (x) { return x.id === f.src; })[0] : null;
        h.push('<li data-label="' + f.label + '">' + pill(f.label, l) + '<span>' + esc(f[l]) +
          (s ? ' <a class="cite" href="' + esc(s.url) + '" rel="noopener">[' + esc(u.cite) + ']</a>' : '') + '</span></li>');
      });
      h.push('</ul>');
      h.push('<details><summary>' + esc(u.deeper) + '</summary><ul class="dx-body">' + t.deeper.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>');
      h.push('<h4>' + esc(u.sources) + '</h4><ol class="dx-src">' + d.sources.map(function (s) { return '<li><a href="' + esc(s.url) + '" rel="noopener">' + esc(s.title) + '</a></li>'; }).join('') + '</ol>');
      h.push('</details></article>');
    });
    var uv = unverifiedList(now);
    h.push('<article class="card dx" id="d-not-verified"><h3><a class="anchor" href="#d-not-verified">' + esc(u.notVerified) + '</a></h3><p class="dx-gist">' + esc(u.notVerifiedLead) + '</p><details class="dx-more"><summary>' + esc(u.allNv.replace('{n}', uv.length)) + '</summary><ul class="dx-figs">');
    uv.forEach(function (x) { h.push('<li data-label="unverified">' + pill('unverified', l) + '<span>' + esc(x.f[l]) + ' <a class="cite cite-title" href="#d-' + x.d.id + '">' + esc(x.d[l].title) + '</a></span></li>'); });
    h.push('</ul></details></article>');
    return h.join('');
  }

  // ---- The how-much-cover method: ONE owner. The dissection `how-much-cover` teaches it with the worked family
  // below, and the teaching calculator (calc.js) computes the family's own numbers through this same function;
  // test.js fails if the worked family's figure text and coverGap(WORKED_FAMILY) disagree.
  // Needs analysis: yearly amount the family depends on × years of dependency + debts + education (large planned
  // costs) − savings − cover already held. A teaching method, never a verdict.
  var METHOD_INPUTS = ['income', 'years', 'debts', 'education', 'savings', 'cover'];
  var WORKED_FAMILY = { currency: 'HKD', income: 420000, years: 15, debts: 2400000, education: 500000, savings: 300000, cover: 600000 };
  // n: { income, years, debts, education, savings, cover } — finite numbers >= 0. A missing input is never guessed:
  // it is listed in `missing` and no total is given.
  function coverGap(n) {
    n = n || {};
    var missing = METHOD_INPUTS.filter(function (k) { var v = n[k]; return typeof v !== 'number' || !isFinite(v) || v < 0; });
    if (missing.length) return { missing: missing };
    var yearsTotal = n.income * n.years;
    var needs = yearsTotal + n.debts + n.education;
    var has = n.savings + n.cover;
    var gap = needs - has;
    if (![yearsTotal, needs, has, gap].every(isFinite)) return { missing: [], tooLarge: true };
    return { missing: [], yearsTotal: yearsTotal, needs: needs, has: has, gap: gap };
  }

  var api = {
    DISSECTIONS: DISSECTIONS, LABELS: LABELS, JURS: JURS, SOURCE_HOSTS: SOURCE_HOSTS, REVIEW_DAYS: REVIEW_DAYS,
    METHOD_INPUTS: METHOD_INPUTS, WORKED_FAMILY: WORKED_FAMILY, coverGap: coverGap,
    financeCase: financeCase, daysInterest: daysInterest, yearlyGrowth: yearlyGrowth, borrowedPremiums: borrowedPremiums, keepCase: keepCase, taxSaved: taxSaved, secondPays: secondPays, leavePay: leavePay, eiWeekly: eiWeekly, paidSickDays: paidSickDays, policyGain: policyGain,
    REAL_DATA: REAL_DATA, per100k: per100k, bankLoanPrice: bankLoanPrice, per100: per100, surrenderCharge: surrenderCharge, breakevenYear: breakevenYear, millions: millions, times: times, perPolicy: perPolicy, sum: sum, sumRows: sumRows, dieBefore65: dieBefore65, pctChange: pctChange, ppsPays: ppsPays, assurisKeeps: assurisKeeps, fulfilTally: fulfilTally, scaleMoves: scaleMoves, replaceAt: replaceAt, loanBalance: loanBalance, loanYears: loanYears,
    dissectionProblems: dissectionProblems, hostAllowed: hostAllowed, live: live, unverifiedList: unverifiedList, renderHTML: renderHTML
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenInsuranceDissections = api;
})(typeof window !== 'undefined' ? window : null);
