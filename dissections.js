/* OpenInsurance seed content pack v1 — the eight dissections.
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
    official: ['ird.gov.hk', 'vhis.gov.hk', 'canada.ca', 'kings-printer.alberta.ca', 'icb.org.hk'],
    market:   ['bowtie.com.hk', 'policygenius.com'],
    reported: ['alea.care']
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
    ird:      { url: 'https://www.ird.gov.hk/eng/tax/edu.htm', kind: 'official', title: 'Inland Revenue Department (Hong Kong) — Estate duty' }
  };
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
      id: 'term-vs-whole', jur: ['general'], checked: CHECKED,
      sources: [src('pg'), src('fcacLife')],
      en: {
        title: 'Term life vs whole life',
        q: 'The same cover costs a little a month on one policy and many times more on another. Is the dear one better — and why is it the one agents usually push?',
        gist: 'Term life rents protection: cheap, pure, ends on a date. Whole life buys protection plus savings: far dearer, lasts for life, builds cash value. For most families, term cover across the heaviest years is the cheapest way to fill the gap.',
        body: [
          'Why the price gap: term covers a set period and most people outlive it, so the insurer usually pays nothing. Whole life will almost certainly pay, and part of each premium builds cash value — so the premium is many times higher.',
          'Follow the commission: agents are commonly paid a share of the premium, so a much larger premium means a much larger commission. That does not make the agent wrong; it tells you where the incentive sits.',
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
          '跟住佣金睇：agent 佣金通常按保費比例計，保費大好多，佣金就大好多。唔代表 agent 講錯，但你要知道佢嘅誘因企喺邊。',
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
        { label: 'unverified',
          en: 'Exact commission rates by company and product — including the claim that first-year commission on whole life is especially high — are widely said but not published by any primary source we could check.',
          zh: '逐間公司、逐個產品嘅確實佣金率——包括「終身單首年佣金特別高」——坊間廣泛咁講，但我哋查唔到公開一手來源。' }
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
          en: 'Hong Kong medical inflation, from the WTW Global Medical Trends Survey as reported by Alea: 10.3% in 2024, 9.8% forecast for 2025. WTW’s own page refused automated reading on 2026-12-06, so this is second-hand.',
          zh: '香港醫療通脹（WTW 全球醫療趨勢調查，經 Alea 轉述）：2024 年 10.3%，2025 年預測 9.8%。WTW 原頁 2026-12-06 拒絕自動讀取，所以屬第二手。' },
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
      id: 'why-claims-are-refused', jur: ['hk', 'ab'], checked: CHECKED,
      sources: [src('icb'), src('abAct')],
      en: {
        title: 'Why claims are refused',
        q: 'Years of premiums, one claim, refused for “non-disclosure”. Is refusal the insurer’s habit — or are there mines you can clear in advance?',
        gist: 'Most refusals trace to four causes: facts not disclosed, a claim inside the waiting period, an exclusion, or missing documents. The first three can be avoided on the day you apply.',
        body: [
          'Non-disclosure: the application asks about your health. Leave something out — forgot, thought it minor, or the agent said not to bother — and the insurer may reduce the claim, refuse it, or void the policy. You signed the form; what an agent said out loud is hard to prove.',
          'Waiting period: a term of the contract, not a conspiracy.',
          'Exclusions: for example injuries linked to alcohol or high-risk activity, or treatment the policy lists as excluded.',
          'Documents: missing medical reports, a disputed cause of death, an unverified beneficiary — usually fixable, only slow.',
          'If you believe a refusal is wrong, Hong Kong’s Insurance Complaints Bureau handles personal-policy disputes free of charge before any court case (see figures).'
        ],
        deeper: [
          'Utmost good faith: you must disclose every material fact — anything that would change whether, or at what price, the insurer accepts you. Unsure? Write it down, let underwriting decide, and keep a copy.',
          'Incontestability: in Alberta a life policy in force for two years can no longer be voided for non-disclosure unless there was fraud (see figures). Medical policies and other places may differ.',
          'Checklist: fill in the form yourself and answer every question; when in doubt, declare doctor visits; keep the application and the underwriting result; get an agent’s promises in writing; review cover and beneficiaries every year.',
          'Refusal-rate figures that circulate online come from mixed sources; none could be verified, so none is shown here.'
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
          '覺得拒賠唔合理，香港保險投訴局免費處理個人保單爭議，唔使一嚟就打官司（見下面數據）。'
        ],
        deeper: [
          '最高誠信原則：你要披露所有重要事實——即係會影響保險公司接唔接、收幾多錢嘅事實。唔肯定？寫低，畀核保部決定，留副本。',
          '不可爭議：喺 Alberta，人壽保單生效滿兩年，除非涉及欺詐，唔可以再以未披露為由令保單無效（見下面數據）。醫療保單同其他地區可能唔同。',
          '清單：自己填表、逐題答；有疑問嘅求診紀錄照報；保留申請表同核保結果；agent 承諾要書面；每年檢討保障同受益人。',
          '網上流傳嘅「拒賠率」來源混雜，冇一個核實到，所以呢度唔顯示。'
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
        { label: 'unverified',
          en: 'Industry-wide claim refusal rates: figures circulate, but none could be traced to a primary source.',
          zh: '全行業拒賠率：坊間有數字流傳，但冇一個追溯到一手來源。' }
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
          en: 'Hong Kong medical inflation (WTW survey, as reported by Alea): 10.3% in 2024, 9.8% forecast for 2025.',
          zh: '香港醫療通脹（WTW 調查，經 Alea 轉述）：2024 年 10.3%，2025 年預測 9.8%。' },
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
          en: 'Hong Kong: that a death benefit paid to a named beneficiary sits outside the estate and is paid without waiting for probate is widely stated by insurers; we found no Hong Kong statute or regulator page we could read to cite it.',
          zh: '香港：「指定受益人嘅身故賠償唔屬遺產、唔使等遺產承辦」係保險公司普遍講法；我哋搵唔到可以讀到並引用嘅香港法例或監管頁面。' }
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
    en: { contents: 'The eight dissections', question: 'The question', gist: 'In one line', figures: 'The numbers, labelled', deeper: 'Go deeper', sources: 'Sources', checked: 'Checked', legend: 'Truth labels', notVerified: 'Not verified — declared honestly', notVerifiedLead: 'Every unverified claim in the pack, in one place. Do not quote these as fact.', top: 'Back to the list', cite: 'source' },
    zh: { contents: '八篇拆解', question: '問題', gist: '一句講晒', figures: '數字，逐個貼標籤', deeper: '再深入啲', sources: '來源', checked: '核實日期', legend: '真理標籤', notVerified: '未核實——老實申報', notVerifiedLead: '成個內容包入面所有未核實講法，集中喺呢度。唔好當事實引用。', top: '返回目錄', cite: '來源' }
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
      h.push('</article>');
    });
    var uv = unverifiedList(now);
    h.push('<article class="card dx" id="d-not-verified"><h3><a class="anchor" href="#d-not-verified">' + esc(u.notVerified) + '</a></h3><p class="dx-gist">' + esc(u.notVerifiedLead) + '</p><ul class="dx-figs">');
    uv.forEach(function (x) { h.push('<li data-label="unverified">' + pill('unverified', l) + '<span>' + esc(x.f[l]) + ' <a class="cite" href="#d-' + x.d.id + '">' + esc(x.d[l].title) + '</a></span></li>'); });
    h.push('</ul></article>');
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
    dissectionProblems: dissectionProblems, hostAllowed: hostAllowed, live: live, unverifiedList: unverifiedList, renderHTML: renderHTML
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenInsuranceDissections = api;
})(typeof window !== 'undefined' ? window : null);
