// OpenInsurance seam tests. `node test.js` (offline) or `node test.js --live` (also checks the deployed site).
// Fails if a dissection loses a source or truth label, cites a non-official source as official, puts an
// unlabelled number in prose, goes stale, drifts between EN and 繁中; if the page stops loading or
// rendering the pack; or if STATUS drifts from what shipped.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const D = require('./dissections.js');

let failed = 0, passed = 0;
function ok(cond, name) { if (cond) passed++; else { failed++; console.error('FAIL ' + name); } }
const NOW = new Date();

// --- rules on fixtures (prove the guards bite) ---------------------------------
const good = JSON.parse(JSON.stringify(D.DISSECTIONS.find(d => d.id === 'why-claims-are-refused')));
ok(D.dissectionProblems(good, NOW).length === 0, 'fixture: a good dissection passes');
const mut = f => { const d = JSON.parse(JSON.stringify(good)); f(d); return D.dissectionProblems(d, NOW); };
ok(mut(d => { d.sources = []; }).length > 0, 'unsourced dissection is rejected');
ok(mut(d => { d.sources[0].url = 'https://insurance-blog.example/x'; }).length > 0, 'source on a non-allowed host is rejected');
ok(mut(d => { d.sources[0].url = 'http://www.icb.org.hk/en/faq.html'; }).length > 0, 'non-https source is rejected');
ok(mut(d => { d.sources[0].url = 'https://icb.org.hk.evil.example/x'; }).length > 0, 'look-alike host is rejected');
ok(mut(d => { d.sources[0].url += '?utm_source=agent'; }).length > 0, 'tracking/affiliate params are rejected');
ok(mut(d => { d.sources[0].kind = 'market'; }).length > 0, 'official host passed off as market / official figure on non-official source is rejected');
ok(mut(d => { d.figures[0].src = 'nope'; }).length > 0, 'figure citing a missing source is rejected');
ok(mut(d => { delete d.figures[0].src; }).length > 0, 'official figure without a source is rejected');
ok(mut(d => { d.figures[2].src = 'icb'; }).length > 0, 'unverified figure claiming a source is rejected');
ok(mut(d => { d.figures[0].label = 'trust-me'; }).length > 0, 'unknown truth label is rejected');
ok(mut(d => { d.figures = []; }).length > 0, 'dissection with no labelled figure is rejected');
ok(mut(d => { d.en.body.push('Claims are refused 30% of the time.'); d.zh.body.push('x'); }).some(p => /prose carries a number/.test(p)), 'unlabelled % in prose is rejected');
ok(mut(d => { d.zh.gist += ' HK$1,000'; }).some(p => /prose carries a number/.test(p)), 'unlabelled HK$ in 繁中 prose is rejected');
ok(mut(d => { d.en.gist += ' Buy now!'; }).some(p => /sales/.test(p)), 'sales language is rejected');
ok(mut(d => { d.zh.deeper.pop(); }).some(p => /same number/.test(p)), 'EN / 繁中 drift is rejected');
ok(mut(d => { delete d.zh; }).length > 0, 'dissection missing 繁中 is rejected');
ok(mut(d => { d.jur = ['mars']; }).length > 0, 'unknown jurisdiction is rejected');
ok(mut(d => { d.checked = '2020-01-01'; }).some(p => /stale/.test(p)), 'stale dissection is rejected');
ok(mut(d => { d.figures.push({ label: 'market', src: 'icb', en: 'a', zh: 'b' }); }).length > 0, 'market figure citing an official source is rejected');
ok(D.hostAllowed('https://www.vhis.gov.hk/x', 'official') && !D.hostAllowed('https://vhis.gov.hk.example/x', 'official') && !D.hostAllowed('https://www.bowtie.com.hk/x', 'official'), 'host allow-list match');

// --- the shipped pack ------------------------------------------------------------
const PACK = 57; // eight seed (step 1) + two real-data (step 5) + one (step 6) + one money-flows (step 7) + one on lapse (step 9) + one on what a lapse costs (step 10) + one on what comes back as claims (step 11) + one on where the rest goes (step 12) + one on if the insurer fails (step 13) + one on bonuses promised and paid (step 14) + one on switching policies (step 15) + one on borrowing against a policy (step 16) + one on premium financing (step 17) + one on keeping cover when money is tight (step 18) + one on finding and claiming a policy (step 19) + one on cover through work (step 20) + one on what public cover already gives (step 21) + one on insurance and tax (step 22) + one on moving with a policy (step 23) + one on when parents grow old (step 24) + one on cover for a child (step 25) + one on when a marriage ends (step 26) + one on when you work for yourself (step 27) + one on when you take a mortgage (step 28) + one on when you stop working (step 29) + one on when you already have an illness (step 30) + one on when a claim is refused (step 31) + one on reading a policy before you sign (step 32) + one on checking your cover each year (step 33) + one on who you are buying from (step 34) + one on what the insurer can know about you (step 35) + one on when two policies cover the same bill (step 36) + one on when a baby is coming (step 37) + one on when you are off sick for a long time (step 38) + one on when you can no longer decide for yourself (step 39) + one on when you employ someone at home (step 40) + one on when you rent your home (step 41) + one on when you drive (step 42) + one on when you travel (step 43) + one on when disaster hits your home (step 44) + one on when you own a flat in a shared building (step 45) + one on when you rent out your home (step 46) + one on when you renovate your home (step 47) + one on when someone else injures you (step 48) + one on when a child studies away from home (step 49) + one on when relatives come to visit (step 50) + one on when you share a home with a partner (step 51) + one on when you keep a pet (step 52) + one on when a scam takes your money (step 53); STATUS and the index heading say fifty-seven
ok(D.DISSECTIONS.length === PACK, 'pack has the fifty-seven dissections (STATUS says fifty-seven): ' + D.DISSECTIONS.length);
D.DISSECTIONS.forEach(d => ok(D.dissectionProblems(d, NOW).length === 0, 'dissection ' + d.id + ' valid: ' + D.dissectionProblems(d, NOW).join('; ')));
// A key written twice in an object literal is legal JavaScript and the last one silently wins: step 28 once took over a step 19 source that way.
{
  const twice = (text, open) => { const from = text.indexOf(open); if (from < 0) return null; const keys = [...text.slice(from, text.indexOf('\n  };', from)).matchAll(/^    (\w+):/gm)].map(m => m[1]); return { n: keys.length, dup: keys.filter((k, i) => keys.indexOf(k) !== i) }; };
  const pack = fs.readFileSync(path.join(__dirname, 'dissections.js'), 'utf8');
  [['source', '  var S = {', 200], ['REAL_DATA', '  var REAL_DATA = {', 200]].forEach(([what, open, least]) => { const r = twice(pack, open); ok(!!r && r.n >= least && !r.dup.length, 'no ' + what + ' key is defined twice (' + (r ? r.n + ' keys read; twice: ' + (r.dup.join(', ') || 'none') : 'block not found') + ')'); });
  ok(twice('  var S = {\n    a: 1,\n    b: 2,\n    a: 3\n  };', '  var S = {').dup.join() === 'a', 'the duplicate-key guard bites on a key written twice');
}
const ids = D.DISSECTIONS.map(d => d.id);
ok(new Set(ids).size === ids.length, 'dissection ids unique');
['hk', 'ab'].forEach(j => ok(D.DISSECTIONS.some(d => d.jur.includes(j)), 'jurisdiction ' + j + ' is covered'));
const txt = id => { const d = D.DISSECTIONS.find(x => x.id === id); return d.figures.map(f => f.en).join(' '); };
// verified facts, pinned (checked 2026-12-06 against the cited pages)
ok(/HK\$1,500,000/.test(txt('why-claims-are-refused')) && !/1,200,000|1\.2 million/.test(txt('why-claims-are-refused')), 'ICB limit is HK$1.5M (corrected from 1.2M)');
ok(/2 years/.test(txt('why-claims-are-refused')) && /652/.test(txt('why-claims-are-refused')), 'Alberta 2-year incontestability cites ss. 652–653');
ok(/11 February 2006/.test(txt('legacy-beneficiaries')), 'HK estate duty abolition date');
ok(/s\. 666/.test(txt('legacy-beneficiaries')), 'Alberta s. 666 (not part of estate / exempt from seizure)');
ok(/up to age 100/.test(txt('medical-fine-print')) && /25%.*50%/.test(txt('medical-fine-print')), 'VHIS renewal to 100 and the 0/25/50/100 phase-in');
ok(/8 to 22 times/.test(txt('term-vs-whole')) && !/6 to 18/.test(txt('term-vs-whole')), 'term vs whole ratio is the verified 8–22× (draft 6–18× dropped)');
ok(/10\.3%/.test(txt('medical-fine-print')) && D.DISSECTIONS.find(d => d.id === 'medical-fine-print').figures.find(f => /10\.3%/.test(f.en)).label === 'reported', 'medical inflation is labelled reported (second-hand), not official');
ok(/HK\$8,300,000/.test(txt('how-much-cover')) && 420000 * 15 + 2400000 + 500000 - 300000 - 600000 === 8300000, 'worked-family arithmetic adds up');
const uv = D.unverifiedList(NOW);
ok(uv.length === D.DISSECTIONS.reduce((n, d) => n + d.figures.filter(f => f.label === 'unverified').length, 0) && uv.length >= 5, 'every unverified figure is listed in Not verified: ' + uv.length);

// --- rendering ---------------------------------------------------------------------
['en', 'zh'].forEach(l => {
  const html = D.renderHTML(l, NOW);
  ok((html.match(/<article class="card dx" id="d-/g) || []).length === PACK + 1, l + ': ' + PACK + ' dissections + Not verified render');
  ids.forEach(id => ok(html.includes('id="d-' + id + '"') && html.includes('href="#d-' + id + '"'), l + ': anchor + index link d-' + id));
  ok((html.match(/<details>/g) || []).length === PACK, l + ': every dissection has Go deeper');
  ok((html.match(/class="dx-src"/g) || []).length === PACK, l + ': every dissection lists sources');
  Object.keys(D.LABELS).forEach(k => ok(html.includes('class="tl ' + D.LABELS[k].cls + '"'), l + ': label ' + k + ' renders'));
  ok(!/<script/i.test(html), l + ': rendered pack contains no script');
});
ok(/保險究竟係咩/.test(D.renderHTML('zh', NOW)) && /What is insurance, really/.test(D.renderHTML('en', NOW)), 'language switch changes the pack text');
const stale = JSON.parse(JSON.stringify(D.DISSECTIONS[0])); stale.id = 'stale-fixture'; stale.checked = '2019-01-01';
D.DISSECTIONS.push(stale);
ok(!D.renderHTML('en', NOW).includes('d-stale-fixture'), 'a stale dissection is never rendered');
D.DISSECTIONS.pop();
const future = new Date(Date.parse('2026-12-06') + 400 * 864e5);
ok(D.live(future).length === 0, 'the whole pack goes dark (and CI red) if not re-checked within a year');

// --- the shared Dawn Space module: load the exact pinned bytes, or fail loudly ---------------
// The Space is https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js (repo dawn-studio). This pin turns red
// the moment the shared copy changes, so every change there is re-read here before it is called fine.
// DAWN_SPACE_FILE=<path> tests against a local checkout; DAWN_SPACE_URL=<url> against a preview.
const SHARED_URL = 'https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js';
const SHARED_MD5 = 'b8cab9dd3a1ec3bad361a68d1af46e52';
function loadShared() {
  let src;
  if (process.env.DAWN_SPACE_FILE) src = fs.readFileSync(process.env.DAWN_SPACE_FILE);
  else src = require('child_process').execFileSync(process.execPath, ['-e',
    'fetch(process.argv[1],{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.arrayBuffer()}).then(b=>process.stdout.write(Buffer.from(b))).catch(e=>{console.error(e.message);process.exit(1)})',
    (process.env.DAWN_SPACE_URL || SHARED_URL) + '?v=' + Date.now()]);
  const md5 = crypto.createHash('md5').update(src).digest('hex');
  ok(md5 === SHARED_MD5, 'shared Dawn Space md5 ' + md5 + ' == pinned ' + SHARED_MD5);
  const m = { exports: {} };
  new Function('module', 'window', src.toString('utf8'))(m, undefined);
  return m.exports;
}
global.DawnSpace = loadShared();

// --- roadmap step 4, part 1: the how-much-cover method has one owner ------------------------------
{
  const W = D.WORKED_FAMILY, g = D.coverGap(W);
  const hk = n => 'HK$' + n.toLocaleString('en-US');
  const fig = D.DISSECTIONS.find(d => d.id === 'how-much-cover').figures.find(f => f.label === 'illustrative');
  ok(g.missing.length === 0 && g.gap === 8300000, 'coverGap(worked family) == HK$8,300,000 (the dissection\'s answer): ' + g.gap);
  ['en', 'zh'].forEach(l => [W.income, W.debts, W.education, W.savings, W.cover, g.yearsTotal, g.needs, g.gap].forEach(n =>
    ok(fig[l].includes(hk(n)), l + ': worked-family figure text shows ' + hk(n) + ' (method and dissection agree)')));
  ok(fig.en.includes('× ' + W.years + ' years') && fig.zh.includes('× ' + W.years + ' 年'), 'worked-family figure text shows the years: ' + W.years);
  ok(D.METHOD_INPUTS.join() === 'income,years,debts,education,savings,cover', 'method inputs are the six named in GRILLING Q1b');
  const m = D.coverGap({ income: 1, years: 2 });
  ok(m.missing.join() === 'debts,education,savings,cover' && !('gap' in m), 'blank inputs are listed, never guessed: no total');
  ok(D.coverGap(Object.assign({}, W, { debts: -1 })).missing.join() === 'debts' && D.coverGap(Object.assign({}, W, { cover: NaN })).missing.join() === 'cover' && D.coverGap(Object.assign({}, W, { years: '15' })).missing.join() === 'years', 'negative, NaN or string input counts as missing');
  ok(D.coverGap(Object.assign({}, W, { cover: 20000000 })).gap === 8300000 + 600000 - 20000000, 'a negative gap is returned as plain arithmetic, not clamped');
  ok(D.coverGap(Object.assign({}, W, { income: 1e308, years: 10 })).tooLarge === true, 'overflow is said, not shown as Infinity');
  ok(D.coverGap(null).missing.length === 6, 'no numbers at all: all six listed missing');
}

// --- roadmap step 5: real data — one owner (REAL_DATA), every figure shows it, every number labelled ----------
{
  const R = D.REAL_DATA, byId = id => D.DISSECTIONS.find(d => d.id === id);
  const odds = byId('death-and-illness-by-age'), cost = byId('cost-by-age');
  ok(!!odds && !!cost, 'step 5 ships two real-data dissections: death-and-illness-by-age, cost-by-age');
  ok(['hk', 'ab'].every(j => odds.jur.includes(j) && cost.jur.includes(j)), 'step 5 covers both places (Hong Kong, Alberta) in each real-data dissection');
  const fig = (d, src) => d.figures.find(f => f.src === src);
  const n = (x, dp = 0) => x.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  // life tables: official, from an official host, per-100,000 one-year deaths and the 40→65 count match the block
  [['hkLife', 'csdLife'], ['abLife', 'scLife']].forEach(([k, s]) => {
    const t = R[k], f = fig(odds, s), src = odds.sources.find(x => x.id === s);
    ok(f && f.label === 'official' && src.kind === 'official' && D.hostAllowed(src.url, 'official'), k + ': life-table figure is official, on an official host');
    ['m', 'f'].forEach(sex => {
      const per = D.per100k(t.qx[sex]);
      R.ages.forEach((a, i) => {
        ok(new RegExp('\\b' + per[i] + ' at (age )?' + a + '\\b').test(f.en), k + ' ' + sex + ' en shows ' + per[i] + ' at ' + a + ' (from q(x) ' + t.qx[sex][i] + ')');
        ok(f.zh.includes(a + ' 歲 ' + per[i]), k + ' ' + sex + ' 繁中 shows ' + a + ' 歲 ' + per[i]);
      });
      const b = D.dieBefore65(t, sex);
      ok(f.en.includes((sex === 'm' ? 'Of men alive at 40, about ' : 'of women, about ') + b + ' in 100') && f.zh.includes((sex === 'm' ? '約有 ' : '約 ') + b + ' 個'), k + ' ' + sex + ': about ' + b + ' in 100 alive at 40 die before 65 (1 − l65/l40)');
    });
    ok(f.en.includes(t.table) && f.zh.includes(t.table), k + ': figure names the table ' + t.table);
  });
  ok(D.per100k(R.hkLife.qx.m).join() === '44,94,253,602' && D.dieBefore65(R.abLife, 'm') === 12, 'per100k / dieBefore65 arithmetic pinned (HK men 44…602; Alberta men 12 in 100)');
  ok(R.ages.every((a, i) => i === 0 || ['hkLife', 'abLife'].every(k => ['m', 'f'].every(s => R[k].qx[s][i] > R[k].qx[s][i - 1]))), 'the life tables rise with age at every step quoted (a typo that breaks the curve fails)');
  // cancer
  { const f = fig(odds, 'scCancer'), c = R.abCancer;
    ['m', 'f'].forEach(sex => c.per100k[sex].forEach(v => ok(f.en.includes(n(v, 1)) && f.zh.includes(n(v, 1)), 'Alberta cancer ' + sex + ' ' + n(v, 1) + ' shown EN + 繁中')));
    ok(f.label === 'official' && f.en.includes(c.table), 'Alberta cancer figure is official and names ' + c.table); }
  { const f = fig(odds, 'hkcar'), c = R.hkCancer;
    ok(f.label === 'official' && [c.cases.m, c.cases.f].every(v => f.en.includes(n(v)) && f.zh.includes(n(v))) && f.en.includes('70 for men, 64 for women') && f.en.includes('1 in ' + c.before75.m), 'HK cancer registry figure shows cases, median ages, 1 in 4 before 75'); }
  ok(odds.figures.some(f => f.label === 'unverified' && /morbidity/.test(f.en)), 'no all-illness morbidity table is published: said plainly, labelled not verified, no number');
  // prices: market examples, dated, never a recommendation
  [['yearly', 'btYearly'], ['level20', 'btLevel']].forEach(([k, s]) => { const f = fig(cost, s), p = R.hkPrice[k];
    ok(f && f.label === 'market' && D.hostAllowed(cost.sources.find(x => x.id === s).url, 'market'), 'HK ' + k + ' price is a market example on a market host');
    ['m', 'f'].forEach(sex => p[sex].forEach((v, i) => ok(f.en.includes('HK$' + n(v) + ' at ' + R.ages[i]) && f.zh.includes(R.ages[i] + ' 歲 HK$' + n(v)), 'HK ' + k + ' ' + sex + ' HK$' + n(v) + ' at ' + R.ages[i]))); });
  { const f = fig(cost, 'btYearly'), y = R.hkPrice.yearly;
    ok(f.en.includes('about ' + Math.round(y.m[3] / y.m[0]) + ' times') && f.en.includes('about ' + Math.round(y.f[3] / y.f[0]) + ' times'), 'the 60-vs-30 price ratio in the text is the ratio of the block (' + Math.round(y.m[3] / y.m[0]) + ', ' + Math.round(y.f[3] / y.f[0]) + ')');
    ok(/dated 4 Sep 2024/.test(f.en) && /dated 7 Jul 2026/.test(fig(cost, 'btLevel').en) && /not a recommendation/.test(f.en), 'HK prices are dated and say not a recommendation'); }
  { const f = fig(cost, 'policyme'), p = R.caPrice;
    ok(f && f.label === 'market' && /updated 3 Dec 2026/.test(f.en) && /not a recommendation/.test(f.en) && /no Alberta-only table/.test(f.en), 'Canada price is a dated market example and says it is Canada-wide, not Alberta-only');
    ['m', 'f'].forEach(sex => p[sex].forEach(v => v === null ? 0 : ok(f.en.includes('C$' + n(v, 2)) && f.zh.includes('C$' + n(v, 2)), 'Canada ' + sex + ' C$' + n(v, 2) + ' shown EN + 繁中')));
    ok(p.m[3] === null && /not offered from age 55/.test(f.en), 'a price the seller does not offer is said, never guessed'); }
  ok(cost.figures.some(f => f.label === 'unverified' && /Whole life/.test(f.en)), 'no readable whole-life price table: said plainly, no number');
  // hosts added for step 5 must be allow-listed for their kind only
  ok(['https://www.censtatd.gov.hk/x', 'https://www150.statcan.gc.ca/x', 'https://www3.ha.org.hk/x'].every(u => D.hostAllowed(u, 'official')) && !D.hostAllowed('https://www.policyme.com/x', 'official') && D.hostAllowed('https://www.policyme.com/x', 'market') && !D.hostAllowed('https://statcan.gc.ca.example/x', 'official'), 'step 5 hosts: C&SD, Statistics Canada, Hospital Authority official; PolicyMe market only');
  ok(R.read === '2026-12-07' && odds.checked === R.read && cost.checked === R.read, 'real-data dissections are checked on the day the tables were read');
}

// --- roadmap step 6, part 1: why claims are refused — the complaint bodies' own counts, one owner (REAL_DATA) ----------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'why-claims-are-refused');
  const n = x => x.toLocaleString('en-US');
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const figs = s => d.figures.filter(f => f.src === s);
  // the block adds up the way the report's own tables do (a typo in one cell fails here)
  ok(sum(R.icb.nature) === R.icb.closed && sum(R.icb.policy) === R.icb.closed, 'ICB 2025: causes and policy types each add up to the ' + R.icb.closed + ' claim complaints closed (Table 2)');
  ok(R.icb.outcome.settled + R.icb.outcome.noCase + R.icb.outcome.withdrawn + R.icb.outcome.panel === R.icb.closed && R.icb.outcome.panelForComplainant + R.icb.outcome.panelForInsurer === R.icb.outcome.panel, 'ICB 2025: outcomes add up to 447 and the panel rulings to 56 (Table 3)');
  ok(sum(R.olhi.product) === R.olhi.complaints && R.olhi.claim < R.olhi.complaints && R.olhi.abInquiries < R.olhi.inquiries, 'OLHI 2025-2026: complaints by product add up to ' + R.olhi.complaints);
  // every block value is shown, EN and 繁中, on an official source from an official host
  const [cause, outcome, survey] = figs('icbAr'), olhi = figs('olhiAr')[0];
  [cause, outcome, survey, olhi].forEach((f, i) => { const s = d.sources.find(x => x.id === f.src);
    ok(f.label === 'official' && s.kind === 'official' && D.hostAllowed(s.url, 'official'), 'step 6 claims figure ' + i + ' is official, on an official host (' + s.url + ')'); });
  const causeEn = { terms: 'how a policy term applies', excluded: 'excluded items', nondisclosure: 'non-disclosure', amount: 'amount of indemnity', conditions: 'breach of policy conditions', other: 'other' };
  const causeZh = { terms: '保單條款點樣套用', excluded: '不保事項', nondisclosure: '未披露事實', amount: '賠償金額', conditions: '違反保單條件', other: '其他' };
  Object.keys(R.icb.nature).forEach(k => ok(cause.en.includes(causeEn[k] + ' ' + R.icb.nature[k]) && cause.zh.includes(causeZh[k] + ' ' + R.icb.nature[k]), 'ICB cause ' + k + ' ' + R.icb.nature[k] + ' shown EN + 繁中'));
  const polEn = { medical: 'hospitalization / medical', travel: 'travel', ci: 'critical illness', pa: 'personal accident / disability', fire: 'fire / household', other: 'other', life: 'life', motor: 'motor' };
  Object.keys(R.icb.policy).forEach(k => ok(cause.en.includes(polEn[k] + ' ' + R.icb.policy[k]) && cause.zh.includes(' ' + R.icb.policy[k]), 'ICB policy type ' + k + ' ' + R.icb.policy[k] + ' shown'));
  ok(Object.keys(R.icb.nature).sort((a, b) => R.icb.nature[b] - R.icb.nature[a])[0] === 'terms' && /how the policy’s own wording applies/.test(d.en.body.join(' ')) && /條款點樣套用/.test(d.zh.body.join(' ')), 'the prose names the largest cause the block holds (policy wording), EN + 繁中, without a number');
  const o = R.icb.outcome;
  [[o.settled, 'settled'], [o.noCase, 'no prima facie'], [o.withdrawn, 'withdrawn'], [o.panel, 'Complaints Panel'], [o.panelForComplainant, 'complainant in'], [o.panelForInsurer, 'insurer in']].forEach(([v, w]) => ok(new RegExp('\\b' + v + '\\b').test(outcome.en) && outcome.en.includes(w) && new RegExp('(^|[^0-9])' + v + ' 宗').test(outcome.zh), 'ICB outcome ' + w + ' ' + v + ' shown EN + 繁中'));
  ok(outcome.en.includes(R.icb.paidTo + ' complainants received about HK$' + R.icb.paidHKDm + ' million') && outcome.zh.includes(R.icb.paidTo + ' 位投訴人收到約 HK$' + R.icb.paidHKDm + ' million'), 'ICB: 124 complainants, HK$13.6 million');
  const sv = R.icb.survey;
  ok(survey.en.includes('nearly ' + sv.claimsM + ' million') && survey.en.includes('HK$' + sv.paidHKDbn + ' billion') && survey.en.includes('close to ' + sv.settledPct + '%') && survey.en.includes(sv.responsePct + '% answered') && survey.en.includes('over ' + sv.marketPct + '% of the market') && survey.zh.includes('接近 ' + sv.settledPct + '%') && survey.zh.includes('HK$' + sv.paidHKDbn + ' billion'), 'ICB survey: 4 million claims, HK$44.1 billion, close to 91%, 66% answered, over 90% of market');
  ok(survey.en.includes('the other ' + (100 - sv.settledPct) + ' in 100 (computed by OpenInsurance)') && survey.zh.includes('100 宗嘅 ' + (100 - sv.settledPct) + ' 宗') && /not all refusals/.test(survey.en) && /insurers’ own figures/.test(survey.en), 'the settlement rate is said as the insurers’ own, undefined, and the remainder is not called a refusal rate');
  const polOl = { disability: 'disability', life: 'life', ehcDental: 'extended health / dental', travel: 'travel', accidentSickness: 'accident and sickness', retirement: 'retirement', investment: 'investment', other: 'other' };
  Object.keys(R.olhi.product).forEach(k => ok(olhi.en.includes(polOl[k] + ' ' + R.olhi.product[k]) && olhi.zh.includes(' ' + R.olhi.product[k]), 'OLHI product ' + k + ' ' + R.olhi.product[k] + ' shown EN + 繁中'));
  ok([R.olhi.complaints, R.olhi.claim, R.olhi.abInquiries].every(v => olhi.en.includes(n(v)) && olhi.zh.includes(n(v))) && olhi.en.includes(n(R.olhi.inquiries)) && olhi.zh.includes(n(R.olhi.inquiries)), 'OLHI 486 / 317 / 565 of 6,813 shown EN + 繁中');
  ok(/not by cause/.test(olhi.en) && /Alberta is not split out/.test(olhi.en) && /year ended 31 Mar 2026/.test(olhi.en), 'OLHI says it is Canada-wide, by product not cause, and dated');
  // the old not-verified line is replaced where a primary count exists; what is still missing is said, no number
  ok(!d.figures.some(f => /^Industry-wide claim refusal rates/.test(f.en)), 'the "industry-wide refusal rates" not-verified line is gone (ICB publishes a primary figure)');
  ok(d.figures.some(f => f.label === 'unverified' && /Alberta or Canada/.test(f.en) && /403/.test(f.en) && !/\d+%/.test(f.en)), 'no Alberta / Canada refusal rate and no readable IA count: said plainly, labelled not verified, no number');
  ok(d.checked === '2026-12-07' && R.read === d.checked, 'why-claims-are-refused re-checked on the day the reports were read');
  ok(D.hostAllowed('https://olhi-oap.ca/x', 'official') && !D.hostAllowed('https://olhi-oap.ca.example/x', 'official') && !D.hostAllowed('https://olhi-oap.ca/x', 'market'), 'step 6 host: OLHI official only');
}

// --- roadmap step 6, part 2: how fast medical costs rise — three measures, each from its owner, one block ----------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'how-fast-medical-costs-rise'), p = D.pctChange;
  ok(!!d && ['hk', 'ab'].every(j => d.jur.includes(j)) && d.checked === R.read, 'step 6 ships how-fast-medical-costs-rise, Hong Kong + Alberta, checked the day the tables were read');
  const fig = s => d.figures.find(f => f.src === s), n = (x, dp = 0) => x.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  ['csdCpi', 'dha', 'scCpi', 'cihi'].forEach(s => { const f = fig(s), src = d.sources.find(x => x.id === s);
    ok(f && f.label === 'official' && src.kind === 'official' && D.hostAllowed(src.url, 'official'), 'medical-cost figure ' + s + ' is official, on an official host'); });
  ok(D.pctChange(100, 103.04, 1) === 3 && D.pctChange(84, 105.7) === 26 && D.pctChange(1058, 1153.6, 1) === 9, 'pctChange arithmetic pinned');
  // Hong Kong CPI: index values, the table's own year-on-year, and the 10-year change computed from the block
  { const f = fig('csdCpi'), c = R.hkCpi;
    [2015, 2024, 2025].forEach(y => ok(f.en.includes(n(c.health[y], 1) + ' in ' + y) && f.zh.includes(y + ' 年 ' + n(c.health[y], 1)), 'HK CPI health ' + y + ' = ' + c.health[y] + ' shown EN + 繁中'));
    [2024, 2025].forEach(y => ok(f.en.includes(c.yoy[y] + '% in ' + y) && f.zh.includes(y + ' 年升 ' + c.yoy[y] + '%'), 'HK CPI health year-on-year ' + y + ' ' + c.yoy[y] + '% shown'));
    ok(Math.abs(p(c.health[2024], c.health[2025], 1) - c.yoy[2025]) <= 0.15, 'HK CPI: the published 2025 change agrees with the index values (within rounding: C&SD computes it from the unrounded index)');
    const h10 = p(c.health[2015], c.health[2025]), a10 = p(c.all[2015], c.all[2025]);
    ok(f.en.includes('health prices rose about ' + h10 + '%') && f.en.includes('all consumer prices rose about ' + a10 + '%') && f.zh.includes('醫療價錢升約 ' + h10 + '%') && f.zh.includes('整體消費物價升約 ' + a10 + '%') && f.en.includes(n(c.all[2015], 1) + ' to ' + n(c.all[2025], 1)), 'HK 10-year changes (' + h10 + '%, ' + a10 + '%) are computed from the block');
    ok(f.en.includes(c.table) && f.zh.includes(c.table), 'HK CPI figure names table ' + c.table); }
  // Hong Kong health accounts
  { const f = fig('dha'), h = R.hkDha;
    ok([h.che.prev, h.che.last, h.perHead, h.privIns.first, h.privIns.last].every(v => f.en.includes('HK$' + n(v)) && f.zh.includes('HK$' + n(v))), 'HK DHA values shown EN + 繁中');
    ok(f.en.includes('up ' + p(h.che.prev, h.che.last, 1).toFixed(1) + '%') && f.zh.includes('升 ' + p(h.che.prev, h.che.last, 1).toFixed(1) + '%'), 'HK DHA year change computed from the block');
    ok(f.en.includes('about ' + (h.privIns.last / h.privIns.first).toFixed(1) + ' times') && f.zh.includes('約 ' + (h.privIns.last / h.privIns.first).toFixed(1) + ' 倍') && /number of people insured/.test(f.en), 'HK spending through private insurance: ratio from the block, and says it grows with the number insured'); }
  // Alberta CPI: index values and changes computed from the block
  { const f = fig('scCpi'), c = R.abCpi;
    [2015, 2023, 2024, 2025].forEach(y => ok(f.en.includes(n(c.health[y], 1) + ' in ' + y) && f.zh.includes(y + ' 年 ' + n(c.health[y], 1)), 'Alberta CPI health care ' + y + ' = ' + c.health[y] + ' shown'));
    [[2023, 2024], [2024, 2025]].forEach(([a, b]) => { const v = p(c.health[a], c.health[b], 1).toFixed(1); ok(f.en.includes(v + '% in ' + b) && f.zh.includes(b + ' 年升 ' + v + '%'), 'Alberta CPI ' + b + ' change ' + v + '% computed from the block'); });
    const h10 = p(c.health[2015], c.health[2025]), a10 = p(c.all[2015], c.all[2025]);
    ok(f.en.includes('health care prices rose about ' + h10 + '%') && f.en.includes('rose about ' + a10 + '%') && f.zh.includes('升約 ' + h10 + '%') && f.zh.includes('升約 ' + a10 + '%'), 'Alberta 10-year changes (' + h10 + '%, ' + a10 + '%) are computed from the block');
    ok(f.en.includes(c.table) && f.zh.includes(c.table), 'Alberta CPI figure names table ' + c.table); }
  // CIHI: values, and the published % agrees with the values
  { const f = fig('cihi'), c = R.cihi;
    ok([c.abPerHead[2025], c.abPerHead[2026]].every(v => f.en.includes('C$' + n(v)) && f.zh.includes('C$' + n(v))) && [c.caPrivInsPerHead[2023], c.caPrivInsPerHead[2024]].every(v => f.en.includes('C$' + n(v, 1)) && f.zh.includes('C$' + n(v, 1))), 'CIHI values shown EN + 繁中');
    ok(p(c.abPerHead[2025], c.abPerHead[2026], 1) === c.abPct && p(c.caPrivInsPerHead[2023], c.caPrivInsPerHead[2024], 1) === c.caPrivPct && f.en.includes('up ' + c.abPct + '%') && f.en.includes('up ' + c.caPrivPct.toFixed(1) + '%') && f.zh.includes('升 ' + c.abPct + '%') && f.zh.includes('升 ' + c.caPrivPct.toFixed(1) + '%'), 'CIHI published changes (4.4%, 9.0%) agree with the values');
    ok(/forecasts/.test(f.en) && /Canada-wide, not Alberta-only/.test(f.en), 'CIHI: forecasts said, Canada-wide said'); }
  // the survey rate: kept, labelled reported, and the reason is said wherever it appears
  const wtw = D.DISSECTIONS.reduce((a, x) => a.concat(x.figures.filter(f => /10\.3%/.test(f.en)).map(f => ({ id: x.id, f }))), []);
  ok(wtw.length === 3 && wtw.every(w => w.f.label === 'reported' && w.f.src === 'alea'), 'the WTW 10.3% figure appears 3 times, each labelled reported (no official series to replace it)');
  ok(wtw.every(w => /claim cost per insured person/.test(w.f.en) && /(no Hong Kong government body publishes|no official series)/.test(w.f.en) && /賠款成本/.test(w.f.zh)), 'each reported WTW figure says what it measures and why it stays reported');
  ok(wtw.filter(w => w.id !== d.id).every(w => w.f.en.includes('“' + d.en.title + '”') && w.f.zh.includes('「' + d.zh.title + '」')), 'the seed dissections point to the official series by the new dissection’s own title');
  ok(d.figures.some(f => f.label === 'unverified' && /claim-cost/.test(f.en) && !/\d+(\.\d+)?%/.test(f.en)), 'no official insurer claim-cost rate: said plainly, labelled not verified, no number');
  ok(['https://www.healthbureau.gov.hk/x', 'https://www.cihi.ca/x'].every(u => D.hostAllowed(u, 'official')) && !D.hostAllowed('https://www.cihi.ca/x', 'market') && !D.hostAllowed('https://cihi.ca.example/x', 'official'), 'step 6 hosts: Health Bureau, CIHI official only');
}

// --- roadmap step 7: money flows — what the people selling insurance are paid, from the regulators' own rules ----------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'how-sellers-are-paid'), tw = D.DISSECTIONS.find(x => x.id === 'term-vs-whole');
  ok(!!d && ['hk', 'ab'].every(j => d.jur.includes(j)) && d.checked === R.hkSpread.read && tw.checked === R.hkSpread.read, 'step 7 ships how-sellers-are-paid (Hong Kong + Alberta) and re-checks term-vs-whole, both on the day the rules were read');
  const fig = (x, s) => x.figures.find(f => f.src === s);
  // Hong Kong: the IA cap is reported (ia.org.hk refuses automated reading), and every block value is shown, EN + 繁中, in both places it appears
  const h = R.hkSpread;
  [fig(d, 'dlaIa'), fig(tw, 'dlaIa')].forEach((f, i) => {
    const where = i ? 'term-vs-whole' : 'how-sellers-are-paid';
    ok(f && f.label === 'reported', where + ': the IA first-year cap is labelled reported, not official');
    ok(f.en.includes('no more than ' + h.firstYearMaxPct + '% of the total commission') && f.zh.includes('總佣金嘅 ' + h.firstYearMaxPct + '%'), where + ': first-year cap ' + h.firstYearMaxPct + '% shown EN + 繁中 from the block');
    ok(f.en.includes('at least ' + h.spreadYears + ' years') && f.zh.includes('最少 ' + h.spreadYears + ' 年'), where + ': spread over at least ' + h.spreadYears + ' years, EN + 繁中');
    ok(f.en.includes(h.effective) && f.zh.includes(h.effective) && f.en.includes(h.issued), where + ': in force ' + h.effective + ', issued ' + h.issued);
    ok(/participating/.test(f.en) && /分紅/.test(f.zh), where + ': the cap is scoped to participating policies, not claimed for all life insurance');
  });
  ok(/refuses automated reading \(HTTP 403\)/.test(fig(d, 'dlaIa').en) && /HTTP 403/.test(fig(d, 'dlaIa').zh), 'the reported label says why: the IA page refuses automated reading');
  ok(fig(tw, 'dlaIa').en.includes('“' + d.en.title + '”') && fig(tw, 'dlaIa').zh.includes('「' + d.zh.title + '」') && tw.en.body.join(' ').includes('“' + d.en.title + '”') && tw.zh.body.join(' ').includes('「' + d.zh.title + '」'), 'term-vs-whole points to the new dissection by its own title, EN + 繁中');
  // the old not-verified line is gone from term-vs-whole; the rate gap is said once, with what was searched
  ok(!tw.figures.some(f => f.label === 'unverified'), 'term-vs-whole no longer carries the old not-verified commission line (replaced by the reported IA rule)');
  const uvC = D.unverifiedList(NOW).filter(x => /commission rates/i.test(x.f.en));
  ok(uvC.length === 1 && uvC[0].d.id === d.id && /Searched 2026-12-07 and 2026-12-08/.test(uvC[0].f.en) && /ia\.org\.hk refuses automated reading, HTTP 403/.test(uvC[0].f.en) && /none publishes a rate/.test(uvC[0].f.en) && !/\d+%/.test(uvC[0].f.en), 'exact commission rates: said once, not verified, no number, with what was searched');
  // Alberta / Canada: official, on official hosts, quoting the block's own text
  ['abIaar', 'abForm', 'ccirFtc'].forEach(s => { const f = fig(d, s), src = d.sources.find(x => x.id === s);
    ok(f && f.label === 'official' && src.kind === 'official' && D.hostAllowed(src.url, 'official'), 'step 7 figure ' + s + ' is official, on an official host (' + src.url + ')'); });
  ok(fig(d, 'abForm').en.includes('“' + R.abForm.quote + '”') && fig(d, 'abForm').zh.includes(R.abForm.quote), 'Alberta replacement form quoted verbatim from the block, EN + 繁中');
  ok(fig(d, 'abIaar').en.includes(R.abPay.reg) && fig(d, 'abIaar').en.includes(R.abPay.section) && fig(d, 'abIaar').zh.includes(R.abPay.section) && fig(d, 'abIaar').en.includes(R.abPay.consolidatedTo), 'Alberta regulation figure names ' + R.abPay.reg + ' ' + R.abPay.section + ', consolidated to ' + R.abPay.consolidatedTo);
  ok(/sets no commission rate and does not require the amount to be told/.test(fig(d, 'abIaar').en), 'Alberta: the regulation’s silence on rates and amounts is said plainly');
  ok(fig(d, 'ccirFtc').en.includes('“' + R.ccir.quote + '”') && fig(d, 'ccirFtc').zh.includes(R.ccir.quote) && fig(d, 'ccirFtc').en.includes(R.ccir.published), 'CCIR / CISRO guidance quoted verbatim from the block (' + R.ccir.published + ')');
  // hosts added for step 7: allow-listed for their kind only
  ok(['https://www.alberta.ca/x', 'https://www.ccir-ccrra.org/x'].every(u => D.hostAllowed(u, 'official')) && D.hostAllowed('https://www.dlapiper.com/x', 'reported') && !D.hostAllowed('https://www.dlapiper.com/x', 'official') && !D.hostAllowed('https://www.alberta.ca/x', 'market') && !D.hostAllowed('https://ccir-ccrra.org.example/x', 'official') && !D.hostAllowed('https://evilalberta.ca/x', 'official'), 'step 7 hosts: Alberta, CCIR official only; DLA Piper reported only');
  // the page's own promise: Dawn takes no commission, said in the dissection
  ok(/Dawn takes no commission/.test(d.en.body[0]) && /Dawn 唔收佣金/.test(d.zh.body[0]), 'the dissection says Dawn takes no commission, EN + 繁中');
}

// --- roadmap step 8: money flows, part 2 — what commission costs in total, one owner (REAL_DATA) ----------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'how-sellers-are-paid');
  const fig = s => d.figures.find(f => f.src === s), n = v => v.toLocaleString('en-US');
  // Canada: Statistics Canada 33-10-0227-01, life, health and medical insurance carriers, the four quarters of 2025
  const c = R.caComm, f = fig('scQfs'), src = d.sources.find(x => x.id === 'scQfs');
  ok(f && f.label === 'official' && src.kind === 'official' && D.hostAllowed(src.url, 'official') && src.url.endsWith('pid=' + c.table.replace(/-/g, '')), 'step 8 Canada figure is official, on Statistics Canada, table ' + c.table);
  ok(c.quarters.length === 4 && c.commissions.length === 4 && c.revenue.length === 4 && c.quarters.every(q => q.startsWith(c.period)), 'step 8 Canada block holds the four quarters of ' + c.period);
  const cs = D.sum(c.commissions), rs = D.sum(c.revenue), r100 = D.per100(cs, rs, 1);
  ok(cs === 5416 && rs === 57734 && r100 === 9.4, 'step 8 Canada totals computed from the block: ' + cs + ' / ' + rs + ' -> ' + r100 + ' per 100');
  ['en', 'zh'].forEach(l => {
    ok(f[l].includes('C$' + n(cs) + ' million') && f[l].includes('C$' + n(rs) + ' million') && f[l].includes('C$9.4') && f[l].includes(c.table), l + ': Canada totals and the computed share are shown from the block');
    ok(f[l].includes(c.commissions.map(n).join(' / ')) && f[l].includes(c.revenue.map(n).join(' / ')), l + ': every quarterly value of the block is shown');
    ok(f[l].includes('Alberta'), l + ': says Alberta is not split out');
  });
  ok(/computed by OpenInsurance/.test(f.en) && /OpenInsurance 計算/.test(f.zh), 'step 8 Canada share is named as computed by OpenInsurance');
  ok(d.en.body.length === d.zh.body.length && /What it costs in total/.test(d.en.body.join(' ')) && /總共要幾多錢/.test(d.zh.body.join(' ')), 'step 8 adds the total-cost point, EN + 繁中');
  // Hong Kong: one insurer's audited own figures, labelled market (README: an insurer's statement of its own figures is not official)
  const h = R.hkHsic, hf = fig('hsic'), hs = d.sources.find(x => x.id === 'hsic');
  ok(hf && hf.label === 'market' && hs.kind === 'market' && D.hostAllowed(hs.url, 'market') && !D.hostAllowed(hs.url, 'official'), 'step 8 Hong Kong insurer figure is market, never official (' + hs.url + ')');
  [2025, 2024].forEach(y => {
    const share = D.per100(h.acquisition[y], h.premiums[y], 1);
    ['en', 'zh'].forEach(l => ok(hf[l].includes('HK$' + n(h.acquisition[y]) + ' thousand') && hf[l].includes('HK$' + n(h.premiums[y]) + ' thousand') && hf[l].includes('HK$' + share), l + ': Hong Kong ' + y + ' acquisition / premiums / computed share ' + share + ' shown from the block'));
  });
  ok(D.per100(h.acquisition[2025], h.premiums[2025], 1) === 5.8 && D.per100(h.acquisition[2024], h.premiums[2024], 1) === 5.1, 'step 8 Hong Kong shares computed from the block: 5.8 (2025), 5.1 (2024)');
  ok(/commission is part of this, not all of it/.test(hf.en) && /唔係全部/.test(hf.zh) && /not the market/.test(hf.en) && /唔代表成個市場/.test(hf.zh), 'step 8 Hong Kong figure says acquisition costs are more than commission, and one insurer is not the market');
  const uvT = D.unverifiedList(NOW).filter(x => /Total commission paid by all Hong Kong life insurers/.test(x.f.en));
  ok(uvT.length === 1 && uvT[0].d.id === d.id && /HTTP 403/.test(uvT[0].f.en) && /data\.gov\.hk/.test(uvT[0].f.en) && !/\d+%|HK\$/.test(uvT[0].f.en), 'Hong Kong market-wide commission total: said once, not verified, no number, with what was searched');
  ok(D.hostAllowed('https://www.hangseng.com/x', 'market') && !D.hostAllowed('https://hangseng.com.example/x', 'market'), 'step 8 host: Hang Seng market only');
}

// --- roadmap step 9: lapse in real data, one owner (REAL_DATA) --------------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'how-often-policies-lapse'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-08', 'step 9 dissection how-often-policies-lapse is published, Hong Kong + Alberta, checked 2026-12-08');
  const figs = s => d.figures.filter(f => f.src === s);
  // Hong Kong: the IA's own files read byte for byte through data.gov.hk's archive — official (AUTO, README "Lapse in real data")
  const h = R.hkLapse, src = d.sources.find(x => x.id === 'iaLt'), [f1, f2, f3] = figs('iaLt');
  ok(src.kind === 'official' && D.hostAllowed(src.url, 'official') && src.url.endsWith(h.dataset) && [f1, f2, f3].every(f => f && f.label === 'official'), 'step 9 Hong Kong figures are official, cited on data.gov.hk, dataset ' + h.dataset);
  ok(Object.values(h.files).every(x => /^https:\/\/www\.ia\.org\.hk\/en\/infocenter\/statistics\/files\/4q24_long_/.test(x.url) && /^[0-9a-f]{32}$/.test(x.md5) && /^\d{8}-\d{4}$/.test(x.archived)), 'step 9 block names each IA file, its archive time and its md5');
  ok(h.lapsed.length === 3 && h.par.length === 3 && h.par.every((v, i) => v < h.lapsed[i]), 'step 9 block: three duration bands; participating is part of the total');
  const t = D.sum(h.lapsed), e = h.lapsed[0] + h.lapsed[1], p = D.sum(h.par), ended = h.maturity + h.death;
  ok(t === 607890 && e === 130899 && p === 270759 && Math.round(t / ended * 10) / 10 === 2.9 && D.per100(p, t, 0) === 45 && D.per100(t, h.inforce, 1) === 3.9 && D.per100(e, h.newRegular, 1) === 13.1,
    'step 9 Hong Kong totals and ratios computed from the block: ' + [t, e, p, D.per100(p, t, 0), D.per100(t, h.inforce, 1), D.per100(e, h.newRegular, 1)].join(' / '));
  ['en', 'zh'].forEach(l => {
    ok(h.lapsed.every(v => f1[l].includes(n(v))) && f1[l].includes(n(t)) && f1[l].includes(n(h.maturity)) && f1[l].includes(n(h.death)) && f1[l].includes('2.9') && f1[l].includes(h.dataset), l + ': Hong Kong lapse counts by band, total, maturity / death and the computed ratio shown from the block');
    ok(h.par.every(v => f2[l].includes(n(v))) && f2[l].includes(n(p)) && f2[l].includes(' 45 '), l + ': participating lapse counts, total and share shown from the block');
    ok(f3[l].includes(n(h.inforce)) && f3[l].includes(n(h.newRegular)) && f3[l].includes(n(t)) && f3[l].includes(n(e)) && f3[l].includes('3.9') && f3[l].includes('13.1'), l + ': in-force / new-business scale and both ratios shown from the block');
    [f1, f2, f3].forEach((f, i) => ok(/computed by OpenInsurance/.test(f.en) && /OpenInsurance 計算/.test(f.zh), 'step 9 Hong Kong figure ' + (i + 1) + ' names what OpenInsurance computed'));
  });
  ok(/not a lapse rate/.test(f3.en) && /唔係斷供率/.test(f3.zh), 'step 9 scale ratio says it is not a lapse rate, EN + 繁中');
  // Canada: the CIA / SOA study — pooled insurer experience, market (README: an insurer's own figures are not official)
  const c = R.caLapse, cs = d.sources.find(x => x.id === 'soaShock'), [g10, g20] = figs('soaShock');
  ok(cs.kind === 'market' && D.hostAllowed(cs.url, 'market') && !D.hostAllowed(cs.url, 'official') && g10.label === 'market' && g20.label === 'market', 'step 9 Canada study is market, never official (' + cs.url + ')');
  [['t10', g10], ['t20', g20]].forEach(([k, g]) => Object.keys(c[k]).filter(x => x !== 'jump').forEach(b => {
    const r = c[k][b];
    ok(D.per100(r.lapses, r.exposed, 1) === r.rate, 'step 9 Canada ' + k + ' ' + b + ': published rate ' + r.rate + ' == lapses / exposed from the block');
    ['en', 'zh'].forEach(l => ok(g[l].includes(n(r.lapses)) && g[l].includes(n(r.exposed)) && g[l].includes(r.rate + '%') && g[l].includes(c[k].jump + (l === 'en' ? ' times' : ' 倍')), l + ': Canada ' + k + ' ' + b + ' values and the premium jump shown from the block'));
  }));
  ok(/Alberta not split out/.test(g10.en) && /冇分拆 Alberta/.test(g10.zh) && /not a government count/.test(g10.en) && /唔係政府點算/.test(g10.zh) && g10.en.includes(c.period) && g10.en.includes(c.companies + ' Canadian insurers'), 'step 9 Canada study says its scope: period, insurers, no Alberta split, not a government count');
  const uvL = D.unverifiedList(NOW).filter(x => x.d.id === d.id);
  ok(uvL.length === 1 && /OSFI/.test(uvL[0].f.en) && /Statistics Canada/.test(uvL[0].f.en) && !/\d+%|C\$/.test(uvL[0].f.en), 'Canada / Alberta lapse count: said once, not verified, no number, with what was searched');
  ok(d.en.body.length === d.zh.body.length && d.en.deeper.length === d.zh.deeper.length, 'step 9 EN and 繁中 have the same points');
  ok(D.hostAllowed('https://data.gov.hk/x', 'official') && D.hostAllowed('https://www.soa.org/x', 'market') && !D.hostAllowed('https://www.soa.org/x', 'official') && !D.hostAllowed('https://data.gov.hk.example/x', 'official'), 'step 9 hosts: data.gov.hk official only; soa.org market only');
}

// --- roadmap step 10: what a lapse costs, one owner (REAL_DATA) ---------------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'what-a-lapse-costs'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-09' && D.live(NOW).includes(d), 'step 10 dissection what-a-lapse-costs is published, Hong Kong + Alberta, checked 2026-12-09');
  const figs = s => d.figures.filter(f => f.src === s);
  // Hong Kong: the money columns of the same IA file as step 9 — official
  const h = R.hkLapsePaid, c = R.hkLapse, [f1, f2, f3] = figs('iaLt');
  ok(h.src === 'iaLt' && h.file === 'lapse' && c.files[h.file].md5 === 'da718a307e4e29f0d2089cbff8d421e3' && [f1, f2, f3].every(f => f && f.label === 'official'), 'step 10 Hong Kong money is the step-9 IA lapse file (one pinned copy), official');
  ok(h.paid.length === 3 && h.par.length === 3 && h.par.every((v, i) => v < h.paid[i]), 'step 10 block: three duration bands of money; participating is part of the total');
  const avg = h.paid.map((k, i) => D.perPolicy(k, c.lapsed[i])), pavg = h.par.map((k, i) => D.perPolicy(k, c.par[i]));
  const t = D.sum(h.paid), pt = D.sum(h.par), ratio = Math.round(t / (h.maturity + h.death) * 10) / 10;
  ok(avg.join() === '33421,36051,286115' && pavg.join() === '40735,36583,257782' && D.millions(t) === 141041 && D.per100(pt, t, 0) === 43 && ratio === 1.7,
    'step 10 Hong Kong averages, total, participating share and the lapse-vs-maturity-and-death ratio computed from the block: ' + [avg, pavg, D.millions(t), D.per100(pt, t, 0), ratio].join(' / '));
  ['en', 'zh'].forEach(l => {
    ok(h.paid.every((k, i) => f1[l].includes('HK$' + n(D.millions(k)) + ' million') && f1[l].includes(n(c.lapsed[i])) && f1[l].includes('HK$' + n(avg[i]))) && f1[l].includes(c.dataset), l + ': Hong Kong money paid back by band, policy counts and averages shown from the block');
    ok(h.par.every((k, i) => f2[l].includes('HK$' + n(D.millions(k)) + ' million') && f2[l].includes(n(c.par[i])) && f2[l].includes('HK$' + n(pavg[i]))) && f2[l].includes('HK$' + n(D.millions(pt)) + ' million') && f2[l].includes(' 43 '), l + ': participating money, averages and share shown from the block');
    ok(f3[l].includes('HK$' + n(D.millions(t)) + ' million') && f3[l].includes('HK$' + n(D.millions(h.maturity)) + ' million') && f3[l].includes('HK$' + n(D.millions(h.death)) + ' million') && f3[l].includes(String(ratio)), l + ': all-policy total against maturity and death shown from the block');
  });
  [f1, f2, f3].forEach((f, i) => ok(/computed by OpenInsurance|added by OpenInsurance/.test(f.en) && /OpenInsurance (計算|加埋)/.test(f.zh), 'step 10 Hong Kong figure ' + (i + 1) + ' names what OpenInsurance computed'));
  ok(/does not say what the lapsed policies had paid in/.test(f3.en) && /冇講斷咗嘅保單之前畀咗幾多/.test(f3.zh), 'step 10 says the IA table has no premiums paid in, EN + 繁中');
  // Hong Kong market examples: insurers' own brochures — market, never official
  const sc = R.hkSurrenderCharge, [g] = figs('chubbGtps'), gs = d.sources.find(x => x.id === 'chubbGtps');
  ok(gs.kind === 'market' && D.hostAllowed(gs.url, 'market') && !D.hostAllowed(gs.url, 'official') && g.label === 'market' && /^[0-9a-f]{32}$/.test(sc.md5), 'step 10 Chubb brochure is market, pinned by md5');
  ok(D.surrenderCharge(sc, sc.term, sc.workedYear) === sc.worked, 'step 10 surrender-charge method reproduces the brochure’s own worked figure (year ' + sc.workedYear + ': US$' + sc.worked + ')');
  ok(Object.values(sc.rates).every(r => r.length === 10 && r.every((x, i) => i === 0 || x < r[i - 1])), 'step 10 surrender-charge rates: ten years, falling every year, each term');
  const y1 = D.surrenderCharge(sc, 20, 1), y2 = D.surrenderCharge(sc, 20, 2);
  ok(y1 > sc.annual && y1 === 11375 && y2 === 10237.5, 'step 10 year-1 charge (US$' + y1 + ') is larger than the year-1 premium (US$' + sc.annual + ')');
  ['en', 'zh'].forEach(l => ok([1, 2, 3, 5, 10].every(y => g[l].includes(sc.rates[20][y - 1].toFixed(2) + '%')) && g[l].includes('US$' + n(y1)) && g[l].includes('US$10,237.50') && g[l].includes('US$' + n(sc.worked)) && [1, 2, 5].every(y => g[l].includes('US$' + n(sc.annual * y))), l + ': Chubb rates, charges and premiums paid shown from the block'));
  const gv = R.hkGcvStart, [w] = figs('hklWp'), ws = d.sources.find(x => x.id === 'hklWp');
  ok(ws.kind === 'market' && D.hostAllowed(ws.url, 'market') && w.label === 'market' && w.en.includes('starts from ' + gv.startPct + '% of the premium paid') && w.zh.includes(gv.startPct + '%') && w.en.includes(gv.startPct + ' of every 100') && w.en.includes('policy year ' + gv.dividendFromYear), 'step 10 Hong Kong Life brochure quoted verbatim from the block, market');
  // Canada: Empire Life's published sample contract — market
  const cv = R.caCashValue, [e] = figs('empireSol100'), es = d.sources.find(x => x.id === 'empireSol100'), be = D.breakevenYear(cv.cv, cv.annual);
  ok(es.kind === 'market' && D.hostAllowed(es.url, 'market') && !D.hostAllowed(es.url, 'official') && e.label === 'market' && cv.cv.length === 20 && cv.cv.slice(0, 9).every(x => x === 0), 'step 10 Empire Life sample is market; no guaranteed cash value in years 1 to 9');
  ok(be === 18 && cv.cv[be - 1] >= be * cv.annual && cv.cv[be - 2] < (be - 1) * cv.annual, 'step 10 first year the guaranteed cash value reaches premiums paid, computed: ' + be);
  ['en', 'zh'].forEach(l => ok(e[l].includes('C$' + n(cv.annual)) && e[l].includes('C$' + n(cv.sum)) && e[l].includes('C$' + n(9 * cv.annual)) && [10, be, 20].every(y => e[l].includes('C$' + n(cv.cv[y - 1])) && e[l].includes('C$' + n(y * cv.annual))) && e[l].includes(String(be)), l + ': Empire Life cash values, premiums paid and the first year shown from the block'));
  ok(/Alberta not split out/.test(e.en) && /冇分拆 Alberta/.test(e.zh), 'step 10 Canada sample says it is not Alberta-specific');
  // Alberta: the Insurance Act — official
  const a = R.abLapseRules, [r] = figs('abActLapse'), as = d.sources.find(x => x.id === 'abActLapse');
  ok(as.kind === 'official' && D.hostAllowed(as.url, 'official') && r.label === 'official', 'step 10 Alberta Insurance Act is official');
  ['en', 'zh'].forEach(l => ok(['651(3)', '658(2)', '658(3)', '658(4)', '643(2)'].every(x => r[l].includes(x)) && r[l].includes(a.graceDays + (l === 'en' ? ' days' : ' 日')) && r[l].includes(a.industrialGraceDays + (l === 'en' ? ' days' : ' 日')) && r[l].includes(a.reinstateYears + (l === 'en' ? ' years' : ' 年')), l + ': Alberta lapse rules cite their sections and show the block’s days and years'));
  // said plainly, no number
  const uv = D.unverifiedList(NOW).filter(x => x.d.id === d.id);
  ok(uv.length === 2 && uv.every(x => !/\d+%|HK\$|C\$|US\$/.test(x.f.en)) && /1q25 to 4q25/.test(uv[0].f.en) && /OSFI/.test(uv[1].f.en), 'step 10: market-wide loss (Hong Kong) and Canadian surrender money said plainly as unpublished, no number');
  ok(d.en.body.length === d.zh.body.length && d.en.deeper.length === d.zh.deeper.length, 'step 10 EN and 繁中 have the same points');
  ok(['chubb.com', 'chbank.com', 'empire.ca'].every(x => D.hostAllowed('https://www.' + x + '/x', 'market') && !D.hostAllowed('https://www.' + x + '/x', 'official') && !D.hostAllowed('https://' + x + '.example/x', 'market')), 'step 10 hosts: insurer / distributor sites are market only');
}

// --- roadmap step 11: what comes back as claims, one owner (REAL_DATA) --------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'what-comes-back-as-claims'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-09' && D.live(NOW).includes(d), 'step 11 dissection what-comes-back-as-claims is published, Hong Kong + Alberta, checked 2026-12-09');
  const figs = s => d.figures.filter(f => f.src === s);
  // Hong Kong: the two pinned step-9 IA files (premiums from LT QR (IF), payments from LT QR (Lapse)) — official, one copy each
  const h = R.hkClaims, L9 = R.hkLapse, [f1, f2, f3, f4] = figs('iaLt'), S = (g, f, i) => D.sumRows(h, g, f, i), M = D.millions;
  ok(h.src === 'iaLt' && h.files.every(k => /^[0-9a-f]{32}$/.test(L9.files[k].md5)) && h.files.join() === 'inforce,lapse' && [f1, f2, f3, f4].every(f => f && f.label === 'official'), 'step 11 Hong Kong figures are official and read from the pinned step-9 IA files (IF + Lapse)');
  ok(Object.values(h.rows).every(r => r.prem.length === 3 && r.paid.length === 5 && typeof r.name === 'string') && Object.values(h.groups).every(g => g.every(k => h.rows[k])), 'step 11 block: every row has 3 premium and 5 payment columns; every group names real rows');
  // one owner across steps: the lapse money in this block must be the step-10 block's money, and the participating lapse total its three bands
  ok(M(S('all', 'paid', 0)) === M(D.sum(R.hkLapsePaid.paid)) && Math.abs(h.rows.par.paid[0] - D.sum(R.hkLapsePaid.par)) < 1e-6, 'step 11 lapse/surrender money == step 10 block (HK$' + n(M(S('all', 'paid', 0))) + ' million)');
  const all = { p: M(S('all', 'prem')), b: M(S('all', 'paid')), prem: [0, 1, 2].map(i => M(S('all', 'prem', i))), paid: [0, 1, 2, 3, 4].map(i => M(S('all', 'paid', i))), claims: S('all', 'paid', 2) + S('all', 'paid', 4) };
  ok(all.p === 501697 && all.b === 315940 && D.per100(S('all', 'paid'), S('all', 'prem')) === 63 && D.per100(all.claims, S('all', 'prem')) === 21 && M(all.claims) === 107317, 'step 11 Hong Kong totals computed from the block: ' + [all.p, all.b, D.per100(S('all', 'paid'), S('all', 'prem')), D.per100(all.claims, S('all', 'prem'))].join(' / '));
  const has = (f, xs) => xs.every(x => f.en.includes(x) && f.zh.includes(x));
  ok(has(f1, [all.p, all.b, M(all.claims)].concat(all.prem, all.paid).map(v => 'HK$' + n(v) + ' million')) && f1.en.includes('about 63 dollars') && f1.zh.includes('63 蚊') && f1.en.includes('about 21 of them') && f1.zh.includes('21 蚊'), 'step 11 figure 1 (all business) text == block, EN + 繁中');
  const med = [S('medical', 'prem'), S('medical', 'paid'), S('medical', 'paid', 4)];
  ok(has(f2, med.map(v => 'HK$' + n(M(v)) + ' million')) && f2.en.includes('about ' + D.per100(med[1], med[0]) + ' dollars') && f2.en.includes(D.per100(med[2], med[0]) + ' of them') && f2.zh.includes(D.per100(med[1], med[0]) + ' 蚊') && f2.zh.includes(D.per100(med[2], med[0]) + ' 蚊喺嗰欄'), 'step 11 figure 2 (medical) text == block: ' + med.map(M).join(' / ') + ', ' + D.per100(med[1], med[0]) + ' per 100');
  const ci = [S('ci', 'prem'), S('ci', 'paid'), S('ci', 'paid', 2)], ciPar = D.per100(D.sum(h.rows.parCi.prem), ci[0]);
  ok(has(f3, ci.map(v => 'HK$' + n(M(v)) + ' million')) && f3.en.includes('about ' + ciPar + ' of every 100') && f3.zh.includes(ciPar + ' 蚊係分紅') && f3.en.includes('about ' + D.per100(ci[1], ci[0]) + ' dollars') && f3.en.includes(D.per100(ci[2], ci[0]) + ' of them'), 'step 11 figure 3 (critical illness) text == block: ' + ci.map(M).join(' / ') + ', participating ' + ciPar + ' per 100');
  const tm = [S('term', 'prem'), S('term', 'paid', 2)];
  ok(has(f4, tm.map(v => 'HK$' + n(M(v)) + ' million')) && f4.en.includes('about ' + D.per100(tm[0], S('all', 'prem'), 1) + ' of every 100') && f4.en.includes('about ' + D.per100(tm[1], tm[0]) + ' dollars') && f4.zh.includes(D.per100(tm[1], tm[0]) + ' 蚊'), 'step 11 figure 4 (term) text == block');
  // protection vs savings, the dissection's own claim: medical pays back a far larger share in the year than critical illness
  ok(D.per100(med[1], med[0]) > 2 * D.per100(ci[1], ci[0]) && ciPar > 50, 'step 11: medical pays back more than twice the critical-illness share in the year; critical illness is mostly participating (body point 3 holds)');
  [f1, f2, f3, f4].forEach((f, i) => ok(/computed by OpenInsurance/.test(f.en) && /OpenInsurance 計算/.test(f.zh), 'step 11 Hong Kong figure ' + (i + 1) + ' names what OpenInsurance computed'));
  ok(/are not the same policies/.test(f1.en) && /唔係同一批保單/.test(f1.zh), 'step 11 says premiums and payments of a year are not the same policies, EN + 繁中');
  // Canada: Statistics Canada claims and benefits against the step-8 revenue (one owner: caComm.revenue)
  const c = R.caClaims, cc = R.caComm, [g] = figs('scQfs'), src = d.sources.find(x => x.id === 'scQfs');
  ok(g && g.label === 'official' && src.kind === 'official' && c.table === cc.table && c.period === cc.period && c.claims.length === 4 && c.reserves.length === 4 && c.investment.length === 4, 'step 11 Canada figure is official, same table and quarters as step 8');
  const cl = D.sum(c.claims), rv = D.sum(cc.revenue), rs = D.sum(c.reserves), iv = D.sum(c.investment);
  ok(cl === 41727 && rv === 57734 && D.per100(cl, rv) === 72 && rs === 17218 && iv === 16637, 'step 11 Canada totals computed from the block: ' + [cl, rv, D.per100(cl, rv), rs, iv].join(' / '));
  ok(has(g, [cl, rv, rs, iv].map(v => 'C$' + n(v) + ' million')) && g.en.includes('about ' + D.per100(cl, rv) + ' dollars') && g.zh.includes(D.per100(cl, rv) + ' 蚊'), 'step 11 Canada figure text == block, EN + 繁中');
  ok(/Alberta not split out/.test(g.en) && /冇分拆 Alberta/.test(g.zh) && /computed by OpenInsurance/.test(g.en), 'step 11 Canada figure says Alberta is not split out and names what was computed');
  // said plainly, no number
  const uv = D.unverifiedList(NOW).filter(x => x.d.id === d.id);
  ok(uv.length === 2 && uv.every(x => !/\d+%|HK\$|C\$|US\$/.test(x.f.en + x.f.zh)) && /no split by product or province/.test(uv[0].f.en) && /no public table follows the same policies/.test(uv[1].f.en), 'step 11: product claims ratios in Canada and one family’s lifetime return said plainly as unpublished, no number');
  ok(d.en.body.length === d.zh.body.length && d.en.deeper.length === d.zh.deeper.length, 'step 11 EN and 繁中 have the same points');
  ok(d.en.deeper.some(x => /reserves|investment/.test(x)) || d.en.body.some(x => /reserves and earn investment income/.test(x)), 'step 11 caveat: a year’s benefits are not matched to its premiums (reserves, investment income)');
}

// --- roadmap step 12: where the rest goes, one owner (REAL_DATA) --------------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'where-the-rest-goes'), n = v => v.toLocaleString('en-US'), P = D.per100;
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-09' && D.live(NOW).includes(d), 'step 12 dissection where-the-rest-goes is published, Hong Kong + Alberta, checked 2026-12-09');
  const figs = s => d.figures.filter(f => f.src === s), has = (f, xs) => xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const both = (f, en, zh) => f.en.includes(en) && f.zh.includes(zh);
  // Hong Kong market: the IA's industry balance sheet, official (a regulator's file read byte for byte through the government archive)
  const h = R.hkFin, lt = h.longTerm, [f1] = figs('iaFin'), s1 = d.sources.find(x => x.id === 'iaFin'), M = Math.round;
  ok(f1 && f1.label === 'official' && s1.kind === 'official' && D.hostAllowed(s1.url, 'official') && s1.url.endsWith(h.dataset) && /^[0-9a-f]{32}$/.test(h.file.md5) && /^\d{8}-\d{4}$/.test(h.file.archived), 'step 12 Hong Kong balance sheet is official, cites its data.gov.hk dataset, file md5 + archive time pinned');
  ok(Math.abs(lt.assets - lt.liabilities - lt.net) < 0.01 && lt.insurance < lt.liabilities && lt.debt + lt.equities + lt.linked < lt.assets && h.par.insurance < lt.insurance, 'step 12 block adds up the way the IA file does (assets − liabilities = net assets; parts below totals)');
  const hkPaid = D.millions(D.sumRows(R.hkClaims, 'all', 'paid'));
  ok(has(f1, [lt.assets, lt.debt, lt.equities, lt.linked, lt.insurance, h.par.insurance, lt.net].map(v => 'HK$' + n(M(v)) + ' million')) && has(f1, ['HK$' + n(hkPaid) + ' million']), 'step 12 figure 1 (Hong Kong balance sheet) text == block, EN + 繁中, and the payments are step 11’s (HK$' + n(hkPaid) + ' million)');
  const hs = [['insurance', 78], ['net', 13], ['debt', 51], ['equities', 26], ['linked', 8]];
  ok(hs.every(([k, v]) => P(lt[k], lt.assets) === v && f1.en.includes('about ' + v) && f1.zh.includes(v + ' 蚊')) && D.times(lt.insurance, hkPaid) === 12 && f1.en.includes('about 12 times') && f1.zh.includes('12 倍'), 'step 12 Hong Kong shares and years-of-payments computed from the block: ' + hs.map(([k]) => k + ' ' + P(lt[k], lt.assets)).join(', ') + ', ×' + D.times(lt.insurance, hkPaid));
  ok(/rough scale only/.test(f1.en) && /粗略規模/.test(f1.zh) && /unaudited/.test(f1.en) && /未經審計/.test(f1.zh), 'step 12 Hong Kong figure says unaudited and rough scale, EN + 繁中');
  // one Hong Kong insurer: market, the same pinned step-8 block (no second copy), its lines add up as printed
  const [f2] = figs('hsic'), hr = R.hkHsic.results;
  ok(f2 && f2.label === 'market' && d.sources.find(x => x.id === 'hsic').kind === 'market' && R.hkHsic.src === 'hsic', 'step 12 insurer figure is market and reads the step-8 block (hkHsic), not a second copy');
  [2025, 2024].forEach(y => { const r = hr[y]; ok(r.investment - r.financeToPolicy === r.investResult && r.beforeTax - r.tax === r.profit && r.liabilities < r.assets && r.equity < r.assets, 'step 12 Hang Seng ' + y + ' lines add up as printed (investment − owed to policyholders = investment result; before tax − tax = profit)'); });
  const r5 = hr[2025];
  ok(has(f2, [r5.investment, r5.financeToPolicy, r5.investResult, r5.service, r5.profit, r5.tax, hr[2024].profit, r5.liabilities, r5.equity].map(v => 'HK$' + n(v) + ' thousand')), 'step 12 figure 2 (Hang Seng) text == block, EN + 繁中');
  ok(P(r5.financeToPolicy, r5.investment) === 95 && both(f2, 'about 95 of every 100', '大約 95 蚊') && both(f2, '2024: about ' + P(hr[2024].financeToPolicy, hr[2024].investment), '2024 年：大約 ' + P(hr[2024].financeToPolicy, hr[2024].investment)) && both(f2, 'about ' + P(r5.profit, r5.liabilities, 1) + ' dollars', P(r5.profit, r5.liabilities, 1) + ' 蚊'), 'step 12 Hang Seng shares computed from the block: ' + P(r5.financeToPolicy, r5.investment) + ' / ' + P(r5.profit, r5.liabilities, 1));
  ok(/not the market/.test(f2.en) && /唔係市場/.test(f2.zh), 'step 12 says one company is not the market, EN + 繁中');
  // Canada: Statistics Canada, official; claims / reserves / investment / commissions / insurance revenue reused from steps 8 and 11
  const c = R.caRest, cl = R.caClaims, cc = R.caComm, [g1, g2] = figs('scQfs'), S = D.sum;
  ok(g1 && g2 && g1.label === 'official' && g2.label === 'official' && c.table === cc.table && c.period === cc.period && ['totalRevenue', 'totalExpenses', 'netIncome'].every(k => c[k].length === 4) && c.q4 === cc.quarters[3], 'step 12 Canada figures are official, same table and quarters as steps 8 and 11');
  const TR = S(c.totalRevenue), TE = S(c.totalExpenses), IR = S(cc.revenue), IV = S(cl.investment), CL = S(cl.claims), RS = S(cl.reserves), CO = S(cc.commissions), NI = S(c.netIncome);
  const parts = { 'claims and benefits': CL, 'increase in insurance and investment contract liabilities': RS, 'insurance commissions': CO, 'all other expenses': TE - CL - RS - CO, 'left before tax': TR - TE };
  ok(TE - CL - RS - CO > 0 && TR - IR - IV > 0 && TR > TE, 'step 12 Canada remainders are positive (the reused lines fit inside the totals)');
  ok(has(g1, [TR, IR, IV, TR - IR - IV, CL, RS, CO, TE - CL - RS - CO, TE, TR - TE, NI].map(v => 'C$' + n(v) + ' million')), 'step 12 figure 3 (Canada, where each dollar went) text == block, EN + 繁中: ' + [TR, TE, TR - TE, NI].join(' / '));
  const shares = Object.entries(parts).map(([k, v]) => P(v, TR));
  ok(Object.entries(parts).every(([k, v]) => g1.en.includes(k + ' C$' + n(v) + ' million (about ' + P(v, TR))) && Math.abs(S(shares) - 100) <= 1 && both(g1, 'about ' + P(NI, TR) + ' of every 100 dollars of revenue', '每 100 蚊收入大約 ' + P(NI, TR) + ' 蚊'), 'step 12 Canada split of every 100 of revenue computed from the block: ' + shares.join(' + ') + ' = ' + S(shares));
  ok(has(g2, [c.assets, c.insurance, c.segregated, c.equity].map(v => 'C$' + n(v) + ' million')) && D.times(c.insurance, CL) === 11 && both(g2, 'about 11 times', '11 倍') && [['insurance', 35], ['segregated', 45], ['equity', 11]].every(([k, v]) => P(c[k], c.assets) === v && g2.en.includes('about ' + v)), 'step 12 figure 4 (Canada balance sheet) text == block; reserves ×' + D.times(c.insurance, CL) + ' the year’s claims');
  [g1, g2].forEach((g, i) => ok(/Alberta not split out/.test(g.en) && /冇分拆 Alberta/.test(g.zh) && /computed by OpenInsurance/.test(g.en) && /OpenInsurance 計算/.test(g.zh), 'step 12 Canada figure ' + (i + 1) + ' says Alberta is not split out and names what was computed'));
  [f1, f2].forEach((f, i) => ok(/computed by OpenInsurance/.test(f.en) && /OpenInsurance 計算/.test(f.zh), 'step 12 Hong Kong figure ' + (i + 1) + ' names what OpenInsurance computed'));
  // said plainly, no number; caveats in every copy
  const uv = d.figures.filter(f => f.label === 'unverified');
  ok(uv.length === 1 && !/\d+%|HK\$|C\$|US\$/.test(uv[0].en + uv[0].zh) && /HTTP 403/.test(uv[0].en) && /no income statement/.test(uv[0].en) && D.unverifiedList(NOW).some(x => x.f === uv[0]), 'step 12: Hong Kong market-wide profit said plainly as unpublished (HTTP 403), no number, listed in Not verified');
  ok(d.en.body.length === d.zh.body.length && d.en.deeper.length === d.zh.deeper.length, 'step 12 EN and 繁中 have the same points');
  ok(/owes to policyholders/.test(d.en.body[0]) && /not profit/.test(d.en.body[0]) && /欠保單持有人/.test(d.zh.body[0]) && /唔係利潤/.test(d.zh.body[0]), 'step 12 caveat: reserves are owed to policyholders, not profit, EN + 繁中');
  ok(/Investment income mostly belongs to policyholders/.test(d.en.body[2]) && /投資收入大部分亦屬於保單持有人/.test(d.zh.body[2]), 'step 12 caveat: investment income on reserves mostly funds policyholders’ benefits, EN + 繁中');
  ok(/one company in one year, not the market/.test(d.en.body[2]) && /一間公司一年嘅數，唔係市場/.test(d.zh.body[2]), 'step 12 caveat: one company is not the market, in the body too, EN + 繁中');
}

// --- roadmap step 13: if the insurer fails, one owner (REAL_DATA) ---------------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'if-the-insurer-fails'), n = v => v.toLocaleString('en-US'), P = D.per100, M = Math.round;
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-09' && D.live(NOW).includes(d), 'step 13 dissection if-the-insurer-fails is published, Hong Kong + Alberta, checked 2026-12-09');
  const fig = s => d.figures.filter(f => f.src === s), has = (f, xs) => xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const both = (f, en, zh) => f.en.includes(en) && f.zh.includes(zh);
  const srcOf = id => d.sources.find(x => x.id === id);
  // every step-13 source is official on an allow-listed host (a law text, a regulator, the government, or the body stating its own rules)
  const ids = ['hkCap41', 'fstbRbc', 'ppsConc', 'ppsPaper', 'pa2025', 'osfiLicat', 'osfiLcq', 'assuris', 'assurisMoo', 'wura', 'abActFail'];
  ok(ids.every(id => srcOf(id) && srcOf(id).kind === 'official' && D.hostAllowed(srcOf(id).url, 'official')), 'step 13 sources are official, on allow-listed hosts: ' + ids.join(', '));
  ok(d.figures.filter(f => f.label !== 'unverified').every(f => f.label === 'official'), 'step 13 figures are all official except the one said plainly as not verified');
  // Hong Kong capital rules: figure text == block
  const c = R.hkCap, [k1, k3] = fig('hkCap41');
  ok(k1 && has(k1, [c.minPct + '%', 'HK$' + n(c.floor)]) && both(k1, 'version of 16 Nov 2026', '2026 年 11 月 16 日版本') && c.versions.cap41.date === '2026-11-16' && c.versions.cap41R.date === '2025-08-24', 'step 13 figure 1 (HK capital rules) text == block: ' + c.minPct + '% of PCR, HK$' + n(c.floor) + ' floor, versions dated');
  ok(['s. 35AA(2)', 's. 35AA(4)', 's. 42', 's. 44'].every(s => k1.en.includes(s)) && ['第 35AA(2) 條', '第 35AA(4) 條', '第 42 條', '第 44 條'].every(s => k1.zh.includes(s)), 'step 13 figure 1 cites the ladder (restoration plan, short-term scheme, deemed insolvent, petition), EN + 繁中');
  ok(k3 && ['s. 27', 's. 35(2)(b)', 's. 45(2)', 's. 46(2)', 's. 46(5)', 's. 48'].every(s => k3.en.includes(s)) && ['第 27 條', '第 35(2)(b) 條', '第 45(2) 條', '第 46(2) 條', '第 46(5) 條', '第 48 條'].every(s => k3.zh.includes(s)), 'step 13 figure 3 (what happens to HK policies) cites ss. 27, 35, 45, 46, 48, EN + 繁中');
  ok(Object.values(c.quotes).every(q => typeof q === 'string' && q.length > 5), 'step 13 HK law block carries the phrases --live re-reads');
  const [rb] = fig('fstbRbc');
  ok(rb && both(rb, c.rbcFrom, '2024 年 7 月 1 日'), 'step 13 RBC start date (' + c.rbcFrom + ') == block, EN + 繁中');
  // Hong Kong PPS: NOT law; formula computed from the block and must reproduce the government's own cap figure
  const p = R.hkPps, [pp] = fig('ppsConc'), [lg] = fig('ppsPaper'), [pa] = fig('pa2025');
  ok(p.law === false && /NOT law/.test(pp.en) && /未立法/.test(pp.zh) && /not law/.test(pa.en) && /未立法/.test(pa.zh) && /not law/.test(d.en.body[3]) && /未立法/.test(d.zh.body[3]), 'step 13 says plainly the HK protection scheme is NOT law, in the figures and the body, EN + 繁中');
  ok(D.ppsPays(p.capReachedAt, p) === p.limit && D.ppsPays(p.capReachedAt - 1000, p) < p.limit, 'step 13 PPS formula reproduces the paper’s own figure: the cap is reached at HK$' + n(p.capReachedAt));
  ok(D.ppsPays(500000, p) === 420000, 'step 13 PPS formula reproduces the paper’s own example (footnote 11): HK$500,000 → HK$420,000');
  ok(has(pp, ['HK$' + n(p.limit), 'HK$' + n(p.full), p.beyondPct + '%', 'HK$500,000', 'HK$' + n(D.ppsPays(500000, p)), 'HK$' + n(p.capReachedAt)]) && both(pp, 'Computed by OpenInsurance', 'OpenInsurance 按呢條公式計算'), 'step 13 PPS figure text == block, example computed: HK$500,000 → HK$' + n(D.ppsPays(500000, p)));
  ok(has(lg, [p.levyPct + '%', p.extraLevyMaxPct + '%', p.insolvencies + ' ']) && D.ppsPays(50000, p) === 50000, 'step 13 consultation-paper figure text == block (levy ' + p.levyPct + '%, +' + p.extraLevyMaxPct + '%, ' + p.insolvencies + ' insolvencies)');
  ok(Object.values(p.md5).every(h => /^[0-9a-f]{32}$/.test(h)) && R.assuris.memoMd5.length === 32, 'step 13 PDFs pinned by MD5 (conclusions, consultation paper, Policy Address, Assuris memorandum)');
  // reused blocks, not copies
  const [fa] = fig('iaFin'), [fq] = fig('scQfs'), lt = R.hkFin.longTerm;
  ok(fa && has(fa, ['HK$' + n(M(lt.net)) + ' million']) && P(lt.net, lt.assets) === 13 && both(fa, 'about 13 of every 100', '大約 13 蚊') && srcOf('iaFin') && srcOf('iaFin').kind === 'official', 'step 13 HK cushion reads the step-12 block (hkFin net assets ' + n(M(lt.net)) + ', ' + P(lt.net, lt.assets) + ' per 100), not a copy');
  ok(fq && has(fq, ['C$' + n(R.caRest.equity) + ' million']) && P(R.caRest.equity, R.caRest.assets) === 11 && both(fq, 'about 11 of every 100', '大約 11 蚊'), 'step 13 Canada equity reads the step-12 block (caRest), not a copy');
  ok(both(fa, 'not the risk-based capital ratio', '唔係風險為本資本比率') && both(fq, 'not OSFI’s capital measure', '唔係 OSFI 嘅資本量度'), 'step 13 says book net assets / equity are not the regulators’ capital measure, EN + 繁中');
  // Canada LICAT rules and OSFI's own industry total
  const L = R.caLicat, [lr] = fig('osfiLicat');
  ok(L.minTotal < L.targetTotal && L.minCore < L.targetCore && has(lr, [L.minTotal + '%', L.minCore + '%', L.targetTotal + '%', L.targetCore + '%', 'C$' + n(L.floor), L.cte + '%']), 'step 13 LICAT rules figure text == block (min ' + L.minTotal + '/' + L.minCore + ', targets ' + L.targetTotal + '/' + L.targetCore + ')');
  const q = R.caLcq, [lq] = fig('osfiLcq'), mil = v => 'C$' + n(M(v / 1000)) + ' million';
  const recomputed = Math.round((q.available + q.surplus + q.deposits) / q.buffer * 1e4) / 100;
  ok(recomputed === q.total, 'step 13 OSFI total ratio recomputed from its parts == the file’s own: ' + recomputed);
  ok(has(lq, [q.total + '%', q.core + '%', mil(q.available), mil(q.surplus), mil(q.deposits), mil(q.buffer), q.companies + ' ', q.lowest + '%', q.latest.total + '%', String(q.latest.core)]) && q.lowest > L.targetTotal, 'step 13 OSFI industry figure text == block; every company above the target (lowest ' + q.lowest + ')');
  ok(both(lq, 'One ratio is not a rating', '一個比率唔係評級') && both(lq, 'Alberta not split out', '冇分拆 Alberta'), 'step 13 caveat: one capital ratio is not a rating, in the data figure, EN + 繁中');
  // Assuris: own rules, examples recomputed
  const A = R.assuris, [as] = fig('assuris'), [am] = fig('assurisMoo'), C = v => 'C$' + n(v);
  ok(has(as, [C(A.limits.death), C(A.limits.health), C(A.limits.income), C(A.limits.cash), A.pct + '%']) && A.limits.cash === A.limits.accumulated && A.limits.cash === A.limits.segregated, 'step 13 Assuris figure text == block (limits by benefit)');
  ok(A.examples.every(e => D.assurisKeeps(e.benefit, A.limits.death, A.pct) === e.kept && has(as, [C(e.benefit), C(e.kept)])), 'step 13 Assuris’s own examples recomputed by assurisKeeps: ' + A.examples.map(e => e.benefit + '→' + e.kept).join(', '));
  ok(am && both(am, 'per covered person per policy', '每個受保人、每張保單') && both(am, 'separately to each member insurer', '逐間成員保險公司分開') && both(am, A.memo, '2026 年 5 月 20 日'), 'step 13 caveat: Assuris limits are per person, per policy, per insurer (memorandum ' + A.memo + '), EN + 繁中');
  // Canada / Alberta law
  const [w] = fig('wura'), [ab] = fig('abActFail');
  ok(w && ['s. 161(1)', 's. 161(2.1)', 's. 162'].every(s => w.en.includes(s)) && ['第 161(1) 條', '第 161(2.1) 條', '第 162 條'].every(s => w.zh.includes(s)), 'step 13 WURA figure cites ss. 161, 162, EN + 繁中');
  ok(ab && ['s. 182', 's. 57', 's. 817', 's. 819'].every(s => ab.en.includes(s)) && ['第 182 條', '第 57 條', '第 817 條', '第 819 條'].every(s => ab.zh.includes(s)) && srcOf('abActFail').url === D.DISSECTIONS.flatMap(x => x.sources).find(x => x.id === 'abActLapse').url, 'step 13 Alberta figure cites ss. 57, 182, 817–819 from the same Act PDF as step 10');
  // said plainly, no number
  const uv = d.figures.filter(f => f.label === 'unverified');
  ok(uv.length === 1 && !/\d+%|HK\$|C\$|US\$/.test(uv[0].en + uv[0].zh) && /HTTP 403/.test(uv[0].en) && /no capital-adequacy file/.test(uv[0].en) && D.unverifiedList(NOW).some(x => x.f === uv[0]), 'step 13: Hong Kong insurers’ capital ratios said plainly as unreadable (HTTP 403), no number, listed in Not verified');
  // caveats in every copy
  ok(d.en.body.length === d.zh.body.length && d.en.deeper.length === d.zh.deeper.length, 'step 13 EN and 繁中 have the same points');
  ok(/per person and per policy at each insurer/.test(d.en.body[5]) && /按每人、每張單、每間保險公司計/.test(d.zh.body[5]) && /differ by product/.test(d.en.body[5]) && /逐種產品唔同/.test(d.zh.body[5]), 'step 13 caveat: limits per person per insurer, differ by product, EN + 繁中');
  ok(/not a rating/.test(d.en.body[5]) && /唔係評級/.test(d.zh.body[5]) && /one capital ratio is not a rating/.test(d.en.gist) && /一個資本比率唔係評級/.test(d.zh.gist), 'step 13 caveat: one capital ratio is not a rating, gist and body, EN + 繁中');
  ok(/Education, never advice/.test(d.en.body[5]) && /教育，唔係建議/.test(d.zh.body[5]), 'step 13 caveat: education, never advice, EN + 繁中');
}

// --- roadmap step 14: bonuses promised and paid, one owner (REAL_DATA) ----------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'bonuses-promised-and-paid'), n = v => v.toLocaleString('en-US'), P = D.per100, M = Math.round;
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-10' && D.live(NOW).includes(d), 'step 14 dissection bonuses-promised-and-paid is published, Hong Kong + Alberta, checked 2026-12-10');
  const fig = s => d.figures.filter(f => f.src === s), has = (f, xs) => xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const both = (f, en, zh) => f.en.includes(en) && f.zh.includes(zh);
  const srcOf = id => d.sources.find(x => x.id === id);
  // labels: insurers' own files = market; the IA rule read through an insurer / a consultancy = reported; Canadian law and OSFI = official
  const kinds = { hsbcFr: 'reported', millimanFr: 'reported', aiaFr: 'market', chubbFr: 'market', eqDsir: 'market', eqDiv: 'market', clFacts: 'market', icaDir: 'official', icaPar: 'official', osfiE16: 'official', abActPar: 'official', osfiLf2: 'official' };
  ok(Object.entries(kinds).every(([id, k]) => srcOf(id) && srcOf(id).kind === k && D.hostAllowed(srcOf(id).url, k) && fig(id).every(f => f.label === k)), 'step 14 sources and figures wear the right label on allow-listed hosts: ' + Object.keys(kinds).join(', '));
  ok(['aia.com.hk', 'equitable.ca', 'canadalife.com'].every(x => D.hostAllowed('https://www.' + x + '/x', 'market') && !D.hostAllowed('https://www.' + x + '/x', 'official')) && ['hsbc.com.hk', 'milliman.com'].every(x => D.hostAllowed('https://www.' + x + '/x', 'reported') && !D.hostAllowed('https://www.' + x + '/x', 'official')), 'step 14 hosts: insurers are market only, the rule read second-hand is reported only');
  // Hong Kong rule, reported
  const Q = R.hkFrRule, [hs] = fig('hsbcFr'), [ml] = fig('millimanFr');
  ok(hs && hs.en.includes(Q.hsbcQuote) && hs.zh.includes(Q.hsbcQuote) && both(hs, 'HTTP 403', 'HTTP 403') && /^[0-9a-f]{32}$/.test(Q.hsbcMd5), 'step 14 HK rule quoted verbatim from the block (HSBC leaflet, md5 pinned), says why it is reported');
  ok(ml && has(ml, [Q.peak + '%', Q.y2023 + '%', Q.y2024 + '%', Q.sharePct + '%', String(Q.peakYear), String(Q.insurers) + ' ']) && both(ml, Q.since, '2017 年 1 月') && both(ml, Q.capsFrom, '2025 年 7 月 1 日') && Q.peak > Q.y2023 && Q.y2023 > Q.y2024, 'step 14 Milliman index figure text == block (' + Q.peak + ' in ' + Q.peakYear + ' → ' + Q.y2024 + ' in 2024)');
  // Hong Kong insurers, market: AIA tally + rows, Chubb rows
  const A = R.hkFr, T = A.tally, TA = A.tallyAll, [ai] = fig('aiaFr');
  ok([T, TA].every(t => t.below + t.at + t.above === t.cells && t.min <= t.median && t.median <= t.max) && T.cells < TA.cells && A.rows.every(r => r.ratios.length === A.years.length) && /^[0-9a-f]{32}$/.test(A.md5), 'step 14 AIA block adds up (below + at + above = ratios counted; min ≤ middle ≤ max; rows have one ratio per issue year; md5 pinned)');
  ok(has(ai, [T.min + '%', T.median + '%', T.max + '%']) && ai.en.includes(T.cells + ' ratios for policies issued in ' + A.upTo + ' or earlier') && ai.en.includes(T.below + ' are below 100%, ' + T.at + ' at 100% and ' + T.above + ' above') && ai.en.includes(TA.cells + ' ratios, ' + TA.below + ' below 100%, ' + TA.at + ' at 100%, ' + TA.above + ' above') && ai.zh.includes(T.cells + ' 個實現率：' + T.below + ' 個低過 100%、' + T.at + ' 個等於 100%、' + T.above + ' 個高過'), 'step 14 AIA tally text == block, EN + 繁中: ' + [T.cells, T.below, T.at, T.above, T.min, T.median, T.max].join(' / '));
  ok(A.rows.every(r => ai.en.includes(r.en + ': ' + r.ratios.join(', ')) && ai.zh.includes(r.zh + '：' + r.ratios.map(x => ({ 'Closed to sales': '已停售' })[x] || x).join('、'))), 'step 14 AIA rows printed exactly as the block, every issue year, EN + 繁中');
  ok(both(ai, 'counted by OpenInsurance', 'OpenInsurance 由檔案點算') && both(ai, 'may not represent the situation of each individual participating policy', '未必反映每張分紅保單') && both(ai, 'one product’s ratio is not the company', '一個產品嘅實現率唔代表間公司'), 'step 14 AIA figure names what was counted and carries the insurer’s own caveat and one-product-is-not-the-company, EN + 繁中');
  const C = R.hkFrChubb, [ch] = fig('chubbFr'), cr = C.rows;
  ok(ch && Object.values(cr).every(r => r.length === 11 && ch.en.includes(r.join(', ')) && ch.zh.includes(r.join('、'))) && both(ch, C.dated, '2023 年 3 月 31 日') && /^[0-9a-f]{32}$/.test(C.md5), 'step 14 Chubb rows == block (four rows, eleven issue-year columns each), EN + 繁中, PDF md5 pinned');
  ok(both(ch, 'should not be taken as indicator of future performance', '唔應該當係將來表現嘅指標') && both(ch, 'could not be read here', '呢度讀唔到'), 'step 14 Chubb figure carries its own caveat and says why the 2022 edition is used');
  // Canada / Alberta law, official — quoted phrases from the block
  const K = R.caPar.quotes, [i1] = fig('icaDir'), [i2] = fig('icaPar'), [e16] = fig('osfiE16'), [ab] = fig('abActPar');
  ok(i1 && i1.en.includes(K.s165) && i1.zh.includes(K.s165) && i1.en.includes('s. 165(2)(e)') && i1.zh.includes('第 165(2)(e) 條'), 'step 14 ICA s. 165(2)(e) quoted from the block, EN + 繁中');
  ok(i2 && i2.en.includes(K.s464) && i2.zh.includes(K.s464) && both(i2, K.s464b, K.s464b) && ['s. 464(1)', 's. 464(2)'].every(s => i2.en.includes(s)) && both(i2, 'declared, not owed', '係宣布，唔係欠落'), 'step 14 ICA s. 464 quoted from the block: a dividend is declared, not owed, EN + 繁中');
  ok(e16 && [K.e16a, K.e16b, K.e16c].every(q => e16.en.includes(q) && e16.zh.includes(q)) && both(e16, R.caPar.e16Date, '2023 年 1 月 18 日'), 'step 14 OSFI E-16 quoted from the block (cannot be guaranteed; may be reduced; illustrations at sale), EN + 繁中');
  ok(ab && ab.en.includes(K.ab300) && ab.zh.includes(K.ab300) && both(ab, 's. 300(1)', '第 300(1) 條') && srcOf('abActPar').url === D.DISSECTIONS.flatMap(x => x.sources).find(x => x.id === 'abActFail').url, 'step 14 Alberta s. 300 quoted from the block, same Act PDF as steps 10 and 13');
  // OSFI LF2 dividends paid, official
  const V = R.caDiv.years, [lf] = fig('osfiLf2'), mil = v => 'C$' + n(M(v / 1000)) + ' million';
  ok(lf && has(lf, [mil(V[2025].total), mil(V[2025].canada), mil(V[2025].alberta), mil(V[2024].total), mil(V[2024].alberta), mil(V[2023].total), mil(V[2023].alberta)]) && [2023, 2024, 2025].every(y => V[y].alberta < V[y].canada && V[y].canada <= V[y].total), 'step 14 OSFI dividends figure text == block (2025 ' + mil(V[2025].total) + ', Alberta ' + mil(V[2025].alberta) + ')');
  ok(P(V[2025].alberta, V[2025].canada) === 12 && both(lf, 'about 12 of every 100', '每 100 蚊大約 12 蚊') && both(lf, 'computed by OpenInsurance', 'OpenInsurance 計算') && both(lf, 'group experience refunds', '團體經驗退款') && both(lf, 'not what was illustrated', '唔講當初預期幾多'), 'step 14 Alberta share computed from the block (' + P(V[2025].alberta, V[2025].canada) + ' per 100); says the line includes group refunds and is not illustrated-vs-paid');
  // Canadian insurers, market
  const E = R.eqDsir, mv = D.scaleMoves(E.rates), [eq] = fig('eqDsir'), [ed] = fig('eqDiv');
  ok(E.rates.length === 30 && E.from === 1991 && eq.en.includes(E.rates.map(x => x.toFixed(1) + '%').join(', ')) && eq.zh.includes(E.rates.map(x => x.toFixed(1) + '%').join('、')) && /^[0-9a-f]{32}$/.test(E.md5), 'step 14 Equitable series == block, all thirty years 1991–2020, EN + 繁中, md5 pinned');
  ok(mv.down === 14 && mv.up === 1 && mv.down + mv.up + mv.same === E.rates.length - 1 && both(eq, 'lowered in ' + mv.down + ' of the ' + (E.rates.length - 1) + ' changes of year, raised in ' + mv.up, mv.down + ' 次調低、' + mv.up + ' 次調高') && both(eq, 'counted by OpenInsurance', 'OpenInsurance 點算') && /fourteen of its twenty-nine/.test(d.en.body[4]) && /二十九次轉年入面有十四次/.test(d.zh.body[4]), 'step 14 Equitable scale moves computed by scaleMoves (down ' + mv.down + ', up ' + mv.up + '), figure and body agree, EN + 繁中');
  ok(ed && both(ed, E.quotes.now, '6.40%') && both(ed, E.quotes.illus, E.quotes.illus) && E.now === 6.40, 'step 14 Equitable page phrases == block (6.40%; an illustration is not a projection), EN + 繁中');
  const L = R.clDsir, [cl] = fig('clFacts');
  ok(cl && has(cl, [L.y2025.toFixed(2) + '%', L.next.toFixed(2) + '%', 'C$' + L.paidBillion + ' billion'].concat(Object.values(L.avg).map(v => v.toFixed(2) + '%'))) && L.avg[60] > L.avg[30] && L.avg[30] > L.avg[20] && /^[0-9a-f]{32}$/.test(L.md5), 'step 14 Canada Life figure text == block (2025 ' + L.y2025 + ', 60-year average ' + L.avg[60] + ')');
  [eq, ed, cl, ai, ch].forEach(f => ok(both(f, 'One company', '一間公司') || both(f, 'one company', '一間公司'), 'step 14 market figure says one company: ' + f.src));
  // said plainly, no number
  const uv = d.figures.filter(f => f.label === 'unverified');
  ok(uv.length === 2 && uv.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && D.unverifiedList(NOW).some(x => x.f === f)) && /HTTP 403/.test(uv[0].en) && /no fulfilment-ratio or dividend dataset/.test(uv[0].en) && /none publishes illustrated against paid/.test(uv[1].en), 'step 14: the IA’s own rule text / a market-wide ratio and Canadian illustrated-vs-paid said plainly as unpublished, no number, listed in Not verified');
  // caveats in every copy
  ok(d.en.body.length === d.zh.body.length && d.en.deeper.length === d.zh.deeper.length, 'step 14 EN and 繁中 have the same points');
  const last = [d.en.body[5], d.zh.body[5]];
  ok(/Past fulfilment is not a promise/.test(last[0]) && /以往嘅實現率唔係承諾/.test(last[1]) && /one product’s ratio is not the company/.test(last[0]) && /一個產品嘅實現率唔代表間公司/.test(last[1]) && /an illustration is not a guarantee/.test(last[0]) && /利益說明唔係保證/.test(last[1]) && /Education, never advice/.test(last[0]) && /教育，唔係建議/.test(last[1]), 'step 14 caveats in the body: past fulfilment is not a promise, one product is not the company, an illustration is not a guarantee, education never advice, EN + 繁中');
  ok(/Illustrations are not guarantees; past fulfilment is not a promise/.test(d.en.gist) && /預期唔係保證；以往嘅實現率唔係承諾/.test(d.zh.gist) && /one product’s ratio is not the company/.test(d.en.body[2]) && /一個產品嘅實現率唔代表間公司/.test(d.zh.body[2]), 'step 14 caveats in the gist and the how-to-read point, EN + 繁中');
  ok(/covers only the non-guaranteed part/.test(d.en.body[2]) && /只計非保證部分/.test(d.zh.body[2]), 'step 14 caveat: a fulfilment ratio covers only the non-guaranteed part, EN + 繁中');
}

// --- no horizontal scroll at 390 px: a dissection title cited in "Not verified" must be allowed to wrap (step 14's long title
// overflowed the page to 479 px when every .cite was nowrap) -------------------------------------------------------------
{
  const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'), nv = D.renderHTML('en', NOW).split('id="d-not-verified"')[1] || '';
  const titleLinks = (nv.match(/<a class="[^"]*" href="#d-[^"]+">/g) || []).filter(x => !/class="anchor"/.test(x));
  ok(titleLinks.length === D.unverifiedList(NOW).length && titleLinks.every(x => /class="cite cite-title"/.test(x)) && /\.cite-title\{white-space:normal;overflow-wrap:anywhere\}/.test(page), 'Not verified: every cited dissection title is a wrapping link (cite-title), so long titles never widen the page');
}

// --- T17 preview truncation (conv-463): a dissection card shows a preview, the full text opens in place ---------------
{
  const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  for (const l of ['en', 'zh']) {
    const arts = D.renderHTML(l, NOW).split('<article class="card dx"').slice(1);
    const pre = arts.map(a => a.split('<details class="dx-more">')[0]);
    ok(arts.length === PACK + 1 && arts.every(a => (a.match(/<details class="dx-more"><summary>/g) || []).length === 1 && /<\/details><\/article>$/.test(a)), l + ': every dissection card (and Not verified) ends in one dx-more <details> that holds the rest');
    ok(pre.slice(0, PACK).every(x => /<h3>/.test(x) && /class="dx-meta"/.test(x) && /class="dx-q"/.test(x) && /class="dx-gist"/.test(x) && !/dx-body|dx-figs|dx-src|<h4>/.test(x)), l + ': a closed card shows only title, meta, question and gist (body, figures, Go deeper and sources sit behind dx-more)');
    ok(/class="dx-gist"/.test(pre[PACK]) && !/dx-figs/.test(pre[PACK]) && new RegExp('<summary>[^<]*' + D.unverifiedList(NOW).length + '[^<]*</summary><ul class="dx-figs">').test(arts[PACK]), l + ': Not verified shows its lead; its list, counted in the summary, opens behind dx-more');
  }
  ok(/\.dx:has\(>\.dx-more:not\(\[open\]\)\)>\.dx-q\{[^}]*line-clamp:3[^}]*overflow:hidden\}/.test(page) && /\.dx:has\(>\.dx-more:not\(\[open\]\)\)>\.dx-gist\{[^}]*line-clamp:4[^}]*overflow:hidden\}/.test(page), 'closed card clamps the question to 3 lines and the gist to 4 (≤12 lines at 360px), opened card shows them whole');
  ok(/function reveal\(h,scroll\)\{[^}]*querySelector\('details\.dx-more'\)[^}]*m\.open=true/.test(page) && /addEventListener\('click',[^;]*a\[href\^="#d-"\][^;]*;if\(a\)reveal\(/.test(page) && /addEventListener\('hashchange',\(\)=>reveal\(location\.hash,true\)\)/.test(page), 'a #d- link, a hashchange or a load with #d- opens the target card before scrolling to it');
  ok((page.match(/data-design-lint="skip"/g) || []).length === 1 && /<!-- design-lint T17 skip: [^>]+-->\n<section class="block" data-design-lint="skip"><h2 data-i="k8">/.test(page), 'the only design-lint opt-out is the principles section, with its reason beside it');
}

// --- roadmap step 15: switching policies, one owner (REAL_DATA) ----------------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'switching-policies'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-10' && D.live(NOW).includes(d), 'step 15 dissection switching-policies is published, Hong Kong + Alberta, checked 2026-12-10');
  const fig = s => d.figures.filter(f => f.src === s), both = (f, en, zh) => !!f && f.en.includes(en) && f.zh.includes(zh), q2 = (f, q) => both(f, q, q);
  const srcOf = id => d.sources.find(x => x.id === id), anySrc = id => D.DISSECTIONS.filter(x => x !== d).flatMap(x => x.sources).find(x => x.id === id);
  // labels: the IA's leaflet and form reprinted by an insurer = reported; the HKMA's own circular and Alberta law / forms = official; insurers' products = market
  const kinds = { hsbcRepl: 'reported', hkmaRepl: 'official', chubbGtps: 'market', hklWp: 'market', icbAr: 'official', abRepl: 'official', abReplDecl: 'official', abForm: 'official', abFpr: 'official', abAct: 'official', empireSol100: 'market', olhiAr: 'official' };
  ok(Object.entries(kinds).every(([id, k]) => srcOf(id) && srcOf(id).kind === k && D.hostAllowed(srcOf(id).url, k) && fig(id).every(f => f.label === k)) && d.sources.length === Object.keys(kinds).length, 'step 15 sources and figures wear the right label on allow-listed hosts: ' + Object.keys(kinds).join(', '));
  ok(D.hostAllowed('https://brdr.hkma.gov.hk/x', 'official') && !D.hostAllowed('https://hkma.gov.hk.example/x', 'official') && !D.hostAllowed('https://www.hsbc.com.hk/x', 'official'), 'step 15 hosts: the HKMA is official, the insurer reprinting the IA is not');
  // reused, never copied: the step-10 / step-7 / step-6 sources are the same objects' URLs
  ok(['chubbGtps', 'hklWp', 'empireSol100', 'abForm', 'abAct', 'olhiAr', 'icbAr'].every(id => anySrc(id) && anySrc(id).url === srcOf(id).url), 'step 15 reuses the step 6/7/10 sources (same URLs, one owner in S)');
  // Hong Kong, reported: leaflet + IFS-PR, phrases from the block
  const H = R.hkRepl, [lf, ifs] = fig('hsbcRepl');
  ok(lf && ifs && /^[0-9a-f]{32}$/.test(H.md5) && ['leaflet', 'cv', 'incont', 'conflict'].every(k => q2(lf, H.quotes[k])) && ['ifs2', 'ifs5', 'ifs7', 'ifs10', 'lockIn'].every(k => q2(ifs, H.quotes[k])), 'step 15 HK leaflet and IFS-PR phrases quoted verbatim from the block, EN + 繁中 (md5 pinned)');
  ok(both(lf, H.coolingOffDays + ' days', H.coolingOffDays + ' 天') && both(lf, H.coolingOffFrom, '2010 年 2 月 1 日') && both(lf, 'after ' + H.suicideWaitYears + ' year', H.suicideWaitYears + ' 年後') && both(lf, H.leaflet, '2020 年 6 月') && both(lf, 'HTTP 403', 'HTTP 403') && both(ifs, H.items + ' items', H.items + ' 項') && both(ifs, 'GL27', 'GL27'), 'step 15 HK figures: cooling-off ' + H.coolingOffDays + ' days since ' + H.coolingOffFrom + ', suicide wait ' + H.suicideWaitYears + ' year, ' + H.items + ' IFS-PR items == block; says why it is reported');
  const K = R.hkmaRepl, [hk] = fig('hkmaRepl');
  ok(hk && q2(hk, K.quotes.p55) && q2(hk, K.quotes.lookback) && K.quotes.lookback.includes(K.lookbackMonths + ' months') && both(hk, K.dated, '2020 年 10 月 20 日') && both(hk, 'paragraph 5.5 of GL27', 'GL27 第 5.5 段') && /^[0-9a-f]{32}$/.test(K.md5), 'step 15 HKMA circular quoted from the block (GL27 para 5.5; ' + K.lookbackMonths + '-month look-back), EN + 繁中');
  // Hong Kong market: step 10's blocks reused through step 10's functions
  const sc = R.hkSurrenderCharge, [ch] = fig('chubbGtps'), c3 = D.surrenderCharge(sc, sc.term, 3), c5 = D.surrenderCharge(sc, sc.term, 5);
  ok(c5 === sc.worked && c3 === 9100 && both(ch, 'US$' + n(c3), 'US$' + n(c3)) && both(ch, 'US$' + n(c5), 'US$' + n(c5)) && [3, 5].every(y => both(ch, 'US$' + n(y * sc.annual), 'US$' + n(y * sc.annual))) && both(ch, 'US$' + n(sc.annual), 'US$' + n(sc.annual)) && both(ch, 'computed by OpenInsurance', 'OpenInsurance 按'), 'step 15 Chubb charges computed by surrenderCharge from step 10’s block (year 3 US$' + c3 + ', year 5 US$' + c5 + ' == its own example), EN + 繁中');
  const gv = R.hkGcvStart, [wp] = fig('hklWp');
  ok(wp && q2(wp, 'Guaranteed Cash Value that starts from ' + gv.startPct + '% of the premium paid') && both(wp, gv.startPct + ' of every 100', '每 100 開頭得返 ' + gv.startPct) && both(wp, 'policy year ' + gv.dividendFromYear, '第 ' + gv.dividendFromYear + ' 個保單年度'), 'step 15 Hong Kong Life start quoted from step 10’s block');
  // Alberta, official
  const A = R.abRepl, [ar] = fig('abRepl');
  ok(ar && ['s2', 's4', 's9'].every(k => q2(ar, A.quotes[k])) && A.quotes.s9.includes(A.withdrawDays + ' days') && both(ar, A.loanPct + '%', A.loanPct + '%') && both(ar, A.consolidatedTo, A.consolidatedTo) && both(ar, A.expires, '2036 年 4 月 30 日') && ['s. 1', 's. 2', 's. 4', 's. 5', 's. 9', 's. 10'].every(s => ar.en.includes('(' + s + ')')) && /^[0-9a-f]{32}$/.test(A.md5), 'step 15 AR 127/2001 quoted from the block (no detrimental recommendation; values carried over; ' + A.withdrawDays + '-day withdrawal; ' + A.loanPct + '% loans count), EN + 繁中');
  const De = R.abDecl, [dc] = fig('abReplDecl');
  ok(dc && Object.values(De.quotes).every(q => q2(dc, q)) && both(dc, De.dated, '2010 年 10 月') && /^[0-9a-f]{32}$/.test(De.md5), 'step 15 replacement declaration quoted from the block, EN + 繁中');
  const F = R.abForm, [fm] = fig('abForm');
  ok(fm && q2(fm, F.quote) && q2(fm, F.contest) && q2(fm, F.dontCancel) && both(fm, F.dated, '2000 年 5 月') && /^[0-9a-f]{32}$/.test(F.md5), 'step 15 disclosure form: step 7’s quote plus the contest period and do-not-cancel, from the one abForm block');
  const P = R.abFpr, [fp] = fig('abFpr');
  ok(fp && q2(fp, P.quote) && P.quote.includes(P.rescindDays + ' days') && both(fp, 'not an old policy already surrendered', '已經退咗嘅舊單唔會返嚟') && both(fp, P.currentAs, '2026 年 3 月 25 日'), 'step 15 Fair Practices s. 5: ' + P.rescindDays + '-day rescission undoes the new policy only, EN + 繁中');
  const C = R.abContest, [ac] = fig('abAct');
  ok(ac && q2(ac, C.quote) && C.quote.includes(C.years + ' years') && both(ac, 'starts its own ' + C.years + ' years', '由頭計自己嘅 ' + C.years + ' 年') && both(ac, 'ss. 652–653', '第 652–653 條'), 'step 15 Insurance Act ss. 652–653: the ' + C.years + ' years run per contract, EN + 繁中');
  // Canada market: step 10's Empire sample, the shortfall by replaceAt and the restarted wait by breakevenYear
  const cv = R.caCashValue, [em] = fig('empireSol100'), r5 = D.replaceAt(cv.cv, cv.annual, 5), r10 = D.replaceAt(cv.cv, cv.annual, 10), be = D.breakevenYear(cv.cv, cv.annual);
  ok(r5.paid === 16700 && r5.back === 0 && r10.paid === 33400 && r10.back === 10550 && r10.short === r10.paid - r10.back && be === 18, 'step 15 replaceAt on step 10’s Empire block: year 5 paid ' + r5.paid + ' back ' + r5.back + '; year 10 short ' + r10.short + '; breakeven year ' + be);
  ['en', 'zh'].forEach(l => ok(['C$' + n(cv.annual), 'C$' + n(r5.paid), 'C$' + n(r5.back), 'C$' + n(r10.paid), 'C$' + n(r10.back), 'C$' + n(r10.short)].every(x => em[l].includes(x)) && em[l].includes(String(be)), l + ': step 15 Empire figure text == replaceAt / breakevenYear on the block'));
  ok(both(em, 'computed by OpenInsurance', 'OpenInsurance 計算') && both(em, 'Alberta not split out', '冇分拆 Alberta'), 'step 15 Empire figure names what was computed and that it is not Alberta-specific');
  [ch, wp, em].forEach(f => ok(both(f, 'One company', '一間公司'), 'step 15 market figure says one company: ' + f.src));
  // OLHI by function: reuse of step 6's block; the parts add up to the complaint total
  const O = R.olhi, bf = O.byFunction, [ol] = fig('olhiAr');
  ok(Object.values(bf).reduce((a, b) => a + b, 0) === O.complaints && bf.claim === O.claim && both(ol, O.complaints + ' complaints', '486 宗投訴') && both(ol, bf.marketing + ' concerned marketing', bf.marketing + ' 宗關於銷售推廣') && both(ol, 'no replacement category', '冇轉保類別'), 'step 15 OLHI by function adds up to step 6’s total (' + O.complaints + '); marketing ' + bf.marketing + '; no replacement category');
  // said plainly, no number
  const uv = d.figures.filter(f => f.label === 'unverified');
  ok(uv.length === 2 && uv.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && D.unverifiedList(NOW).some(x => x.f === f)) && /HTTP 403/.test(uv[0].en) && /claims disputes only/.test(uv[0].en) && /no count from those statements is published/.test(uv[1].en) && /no replacement section/.test(uv[1].en), 'step 15: replacement counts said plainly as unpublished in both places, no number, listed in Not verified');
  // caveats in every copy
  ok(d.en.body.length === d.zh.body.length && d.en.deeper.length === d.zh.deeper.length, 'step 15 EN and 繁中 have the same points');
  const g = [d.en.gist, d.zh.gist], last = [d.en.body[5], d.zh.body[5]];
  [g, last].forEach((x, i) => ok(/Switching is sometimes right/.test(x[0]) && /轉保有時係啱嘅/.test(x[1]) && /the costs are real and front-loaded/.test(x[0]) && /代價係真嘅，而且集中喺開頭/.test(x[1]) && /Education, never advice/.test(x[0]) && /教育，唔係建議/.test(x[1]), 'step 15 caveats in the ' + (i ? 'body' : 'gist') + ': switching is sometimes right, the costs are real and front-loaded, education never advice, EN + 繁中'));
  ok(/Do not cancel the old policy until the new one is in force/.test(d.en.body[5]) && /唔好取消舊單/.test(d.zh.body[5]), 'step 15 body: do not cancel the old policy first, EN + 繁中');
}

// --- roadmap step 16: borrowing against a policy, one owner (REAL_DATA) -------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'borrowing-against-a-policy'), n = v => v.toLocaleString('en-US'), m2 = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-10' && D.live(NOW).includes(d), 'step 16 dissection borrowing-against-a-policy is published, Hong Kong + Alberta, checked 2026-12-10');
  const fig = s => d.figures.filter(f => f.src === s), both = (f, en, zh) => !!f && f.en.includes(en) && f.zh.includes(zh), q2 = (f, q) => both(f, q, q);
  const srcOf = id => d.sources.find(x => x.id === id), anySrc = id => D.DISSECTIONS.filter(x => x !== d).flatMap(x => x.sources).find(x => x.id === id);
  // labels: the IA's form reprinted by an insurer = reported; the HKMA, the IA's own file, Alberta law and OSFI = official; insurers = market
  const kinds = { hsbcRepl: 'reported', hkmaRepl: 'official', iaFin: 'official', sunHkLoan: 'market', hklLoan: 'market', abActLoan: 'official', abRepl: 'official', osfi10q: 'official', eqLoanQa: 'market', eqDiv: 'market', empireSol100: 'market' };
  ok(Object.entries(kinds).every(([id, k]) => srcOf(id) && srcOf(id).kind === k && D.hostAllowed(srcOf(id).url, k) && fig(id).every(f => f.label === k)) && d.sources.length === Object.keys(kinds).length, 'step 16 sources and figures wear the right label on allow-listed hosts: ' + Object.keys(kinds).join(', '));
  ok(D.hostAllowed('https://www.sunlife.com.hk/x', 'market') && D.hostAllowed('https://www.hklife.com.hk/x', 'market') && !D.hostAllowed('https://www.sunlife.com.hk/x', 'official') && !D.hostAllowed('https://www.hklife.com.hk/x', 'official'), 'step 16 hosts: the two Hong Kong insurers are market, never official');
  // reused, never copied: steps 10, 12, 14 and 15 sources are the same URLs; the Alberta Act is the one PDF every step cites
  ok(['hsbcRepl', 'hkmaRepl', 'iaFin', 'abRepl', 'eqDiv', 'empireSol100'].every(id => anySrc(id) && anySrc(id).url === srcOf(id).url) && srcOf('abActLoan').url === anySrc('abAct').url && srcOf('osfi10q').url === anySrc('osfiLf2').url, 'step 16 reuses the step 10/12/14/15 sources and the one Alberta Act PDF (same URLs, one owner in S)');
  // Hong Kong, reported: IFS-PR items 1 and 3 from the step-15 block (same md5-pinned pack)
  const H = R.hkRepl.quotes, [ifs] = fig('hsbcRepl');
  ok(ifs && ['ifs1', 'ifs3a', 'ifs3b'].every(k => q2(ifs, H[k])) && both(ifs, 'HTTP 403', 'HTTP 403') && both(ifs, 'Item 3, Policy Loan Interest', '第 3 項，保單貸款利息'), 'step 16 IFS-PR items 1 and 3 quoted verbatim from the step-15 block, EN + 繁中; says why it is reported');
  const K = R.hkmaRepl, [hk] = fig('hkmaRepl');
  ok(hk && q2(hk, K.quotes.fnLoan) && q2(hk, K.quotes.fnHoliday) && both(hk, K.dated, '2020 年 10 月 20 日') && both(hk, 'footnote 1', '註腳 1'), 'step 16 HKMA footnote: policy loans, automatic premium loans, premium holidays as signs of replacement, from the block');
  // Hong Kong, market: Sun Life and Hong Kong Life; the growth computed by loanBalance / loanYears from the block
  const Su = R.hkLoanSun, [su] = fig('sunHkLoan');
  ok(su && q2(su, Su.quotes.rate) && q2(su, Su.quotes.set) && Su.quotes.rate.includes(Su.rate + '% per annum') && both(su, 'One company', '一間公司'), 'step 16 Sun Life HK rate ' + Su.rate + '% quoted from the block, one company');
  const Hl = R.hkLoanHkl, [hl] = fig('hklLoan'), b5 = D.loanBalance(Hl.example.principal, Hl.rate, 5, Hl.perYear), b10 = D.loanBalance(Hl.example.principal, Hl.rate, 10, Hl.perYear), yr = D.loanYears(Hl.endPct / Hl.example.startPct, Hl.rate, Hl.perYear);
  ok(b5 === 145493.54 && b10 === 211683.69 && yr === 7.8, 'step 16 loanBalance / loanYears on Hong Kong Life’s block: HK$100,000 at ' + Hl.rate + '% daily → ' + b5 + ' (5 y), ' + b10 + ' (10 y); ' + Hl.example.startPct + '→' + Hl.endPct + ' of value in ' + yr + ' y');
  ['en', 'zh'].forEach(l => ok(hl && ['HK$' + n(Hl.example.principal), 'HK$' + m2(b5), 'HK$' + m2(b10), yr + ' ', Hl.rate + '%', Hl.endPct + '%', Hl.example.startPct + '%'].every(x => hl[l].includes(x)), l + ': step 16 Hong Kong Life figure text == loanBalance / loanYears on the block'));
  ok(hl && Object.values(Hl.quotes).every(q => q2(hl, q)) && both(hl, Hl.form, Hl.form) && both(hl, Hl.edition, '2020 年 6 月') && both(hl, 'computed by OpenInsurance', 'OpenInsurance 計算') && both(hl, 'One company', '一間公司') && /^[0-9a-f]{32}$/.test(Hl.md5), 'step 16 Hong Kong Life terms quoted from the block (md5 pinned), computed named, one company');
  // Hong Kong, official: loans and advances from step 12's one block
  const F = R.hkFin, [ia] = fig('iaFin'), sh = D.per100(F.longTerm.loans, F.longTerm.assets, 2);
  ok(sh === 1.45 && ia && ['HK$' + n(Math.round(F.longTerm.loans)) + ' million', 'HK$' + n(Math.round(F.longTerm.assets)) + ' million', 'HK$' + n(Math.round(F.par.loans)) + ' million', String(sh)].every(x => both(ia, x, x)) && both(ia, F.asAt, '2024 年 12 月 31 日') && both(ia, 'not split out', '冇分拆'), 'step 16 IA loans and advances (HK$' + Math.round(F.longTerm.loans) + 'm, ' + sh + ' per 100 of long-term assets) == step 12’s block; policy loans not split out');
  // Alberta, official: the Act and AR 127/2001
  const A = R.abLoanLaw, [aa] = fig('abActLoan');
  ok(aa && Object.values(A.quotes).every(q => q2(aa, q)) && both(aa, 'within ' + R.abLapseRules.reinstateYears + ' years', R.abLapseRules.reinstateYears + ' 年內') && ['s. 643(2)(f)(ii)', 's. 658(3)', 's. 658(4)'].every(x => aa.en.includes(x)) && both(aa, 'sets no loan interest rate or ceiling', '冇定貸款利率或者上限'), 'step 16 Alberta Insurance Act ss. 643(2)(f)(ii), 658(3)–(4) quoted from the block; reinstatement years from step 10’s block');
  const [ar] = fig('abRepl');
  ok(ar && both(ar, R.abRepl.loanPct + '%', R.abRepl.loanPct + '%') && both(ar, R.abRepl.reg, R.abRepl.reg), 'step 16 AR 127/2001 s. 1: loans over ' + R.abRepl.loanPct + '% of tabular cash value count as replacement, from step 15’s block');
  // Canada, official: OSFI 10Q, millions and share computed from the block
  const C = R.caLoans, [os] = fig('osfi10q'), cs = D.per100(C.loans[2022], C.assets2022, 2);
  ok(cs === 0.87 && D.millions(C.loans[2022]) === 24736 && D.millions(C.loans[2014]) === 25580 && os && ['C$' + n(D.millions(C.loans[2014])) + ' million', 'C$' + n(D.millions(C.loans[2022])) + ' million', 'C$' + n(D.millions(C.assets2022)) + ' million', String(cs), 'LF1–LF3'].every(x => both(os, x, x)) && both(os, 'not Alberta alone', '唔係單計 Alberta') && both(os, 'computed by OpenInsurance', 'OpenInsurance 計算') && Object.keys(C.loans).length === 9 && /^[0-9a-f]{32}$/.test(C.dictMd5), 'step 16 OSFI 10Q policy loans (2014 C$' + D.millions(C.loans[2014]) + 'm, 2022 C$' + D.millions(C.loans[2022]) + 'm, ' + cs + ' per 100 of assets) == block; not Alberta; LF1–LF3 named');
  // Canada, market: Equitable (rate from its dividend page, the step-14 source) and Empire's APL (step 10's block)
  const E = R.caLoanEq, [eq] = fig('eqLoanQa'), e5 = D.loanBalance(E.example.principal, E.rate, 5, E.perYear), e10 = D.loanBalance(E.example.principal, E.rate, 10, E.perYear);
  ok(e5 === 13700.87 && e10 === 18771.37 && E.quotes.rate.includes(E.rate.toFixed(2) + '%') && eq && Object.values(E.quotes).every(q => q2(eq, q)) && ['C$' + n(E.example.principal), 'C$' + m2(e5), 'C$' + m2(e10), E.maxPct + '%', R.eqDsir.now.toFixed(2) + '%'].every(x => both(eq, x, x)) && both(eq, 'a different rate and not a return', '係另一個利率，唔係回報') && both(eq, 'computed by OpenInsurance', 'OpenInsurance 計算') && both(eq, E.dated, '2020 年 1 月') && E.rateSrc === 'eqDiv' && srcOf('eqDiv') && /^[0-9a-f]{32}$/.test(E.md5), 'step 16 Equitable terms and ' + E.rate + '% rate quoted from the block; C$10,000 → ' + e5 + ' / ' + e10 + ' by loanBalance; scale rate ' + R.eqDsir.now + ' from step 14 named as different');
  const cv = R.caCashValue, [em] = fig('empireSol100'), zeros = cv.cv.findIndex(x => x > 0), cover = Math.floor(cv.cv[zeros] / cv.annual);
  ok(zeros === 9 && cover === 3 && em && Object.values(R.caApl.quotes).every(q => q2(em, q)) && ['C$0', 'C$' + n(cv.cv[zeros]), 'C$' + n(cv.annual), 'years 1 to ' + zeros, cover + ' full annual premiums'].every(x => em.en.includes(x)) && ['C$0', 'C$' + n(cv.cv[zeros]), 'C$' + n(cv.annual), '第 1 至 ' + zeros + ' 年', cover + ' 期'].every(x => em.zh.includes(x)) && both(em, 'computed by OpenInsurance', 'OpenInsurance 計算') && both(em, 'One company', '一間公司'), 'step 16 Empire APL quoted from the block; no cash value in years 1–' + zeros + ', year-10 value covers ' + cover + ' premiums (from step 10’s block)');
  // said plainly: counts unpublished in both places, no number, listed in Not verified
  const uv = d.figures.filter(f => f.label === 'unverified');
  ok(uv.length === 2 && uv.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && D.unverifiedList(NOW).some(x => x.f === f)) && /HTTP 403/.test(uv[0].en) && /loans and advances together/.test(uv[0].en) && /no policy-loan line/.test(uv[1].en) && /stops with fiscal 2022/.test(uv[1].en), 'step 16: loan counts said plainly as unpublished in both places, no number, listed in Not verified');
  ok(d.en.body.length === d.zh.body.length && d.en.deeper.length === d.zh.deeper.length, 'step 16 EN and 繁中 have the same points');
  // caveats in every copy: a policy loan is a loan (the interest compounds), it can end the policy and the cover, education never advice
  const g = [d.en.gist, d.zh.gist], last = [d.en.body[5], d.zh.body[5]];
  ok(/A policy loan is a loan/.test(g[0]) && /保單貸款係一筆貸款/.test(g[1]) && /so it compounds/.test(g[0]) && /利疊利/.test(g[1]) && /the policy ends — and with it the cover/.test(g[0]) && /保單就會終止——家庭買佢要嘅保障亦一齊冇埋/.test(g[1]) && /Education, never advice/.test(g[0]) && /教育，唔係建議/.test(g[1]), 'step 16 caveats in the gist: a loan, it compounds, it can end the policy and the cover, education never advice, EN + 繁中');
  ok(/a policy loan is a loan — the interest compounds/.test(last[0]) && /保單貸款係一筆貸款——利息利疊利/.test(last[1]) && /end the policy and the cover/.test(last[0]) && /令保單同保障一齊終止/.test(last[1]) && /Education, never advice/.test(last[0]) && /教育，唔係建議/.test(last[1]), 'step 16 caveats in the body: a loan, it compounds, it can end the policy and the cover, education never advice, EN + 繁中');
  // seam guard bites: a figure whose number drifts from the block is caught
  const drift = Object.assign({}, hl, { en: hl.en.replace('HK$' + m2(b10), 'HK$211,000.00') });
  ok(!['HK$' + m2(b10)].every(x => drift.en.includes(x)), 'step 16 seam guard bites when a figure drifts from loanBalance');
}

// --- roadmap step 17: premium financing, one owner (REAL_DATA) ----------------------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'premium-financing'), n = v => v.toLocaleString('en-US'), m2 = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 17 dissection premium-financing is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.filter(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x)), quoted = (f, b) => both(f, Object.values(b.quotes));
  const srcOf = id => d.sources.find(x => x.id === id), anySrc = id => D.DISSECTIONS.filter(x => x !== d).flatMap(x => x.sources).find(x => x.id === id);
  const kinds = { iaIfsPf: 'official', iaPf26: 'official', hkmaPf25: 'official', hkmaPfIns: 'official', hkmaHibor: 'official', gpbPf: 'reported', hsbcPf: 'market', hsbcPfKfs: 'market', ccbPfKfs: 'market', hklWp: 'market', itaIns: 'official', fcacLev: 'official', abActAssign: 'official', abFpr: 'official', clIfa: 'market', tdIfa: 'market', eqbCsv: 'market', empireSol100: 'market' };
  ok(Object.entries(kinds).every(([id, k]) => srcOf(id) && srcOf(id).kind === k && fig(id).length === 1 && fig(id)[0].label === k) && d.sources.length === Object.keys(kinds).length, 'step 17 labels: regulators and law official, banks and insurers market, the press figure reported; every source cited once');
  ok(['hsbc.com.hk', 'asia.ccb.com', 'td.com', 'equitablebank.ca'].every(h => D.hostAllowed('https://www.' + h + '/x', 'market') && !D.hostAllowed('https://www.' + h + '/x', 'official')) && D.hostAllowed('https://globalprivatebanker.net/x', 'reported') && !D.hostAllowed('https://globalprivatebanker.net/x', 'official'), 'step 17 hosts: lenders are market only, the trade press reported only');
  ok(['hklWp', 'empireSol100'].every(id => anySrc(id).url === srcOf(id).url), 'step 17 reuses the step 10 brochure and sample contract (same URLs, one owner)');
  const [ifs] = fig('iaIfsPf'), [ia] = fig('iaPf26'), [hm] = fig('hkmaPf25'), [cp] = fig('hkmaPfIns'), [hb] = fig('hkmaHibor'), [gp] = fig('gpbPf'), [hs] = fig('hsbcPf'), [kf] = fig('hsbcPfKfs'), [cc] = fig('ccbPfKfs'), [wp] = fig('hklWp');
  ok(quoted(ifs, R.hkIfsPf), 'step 17 IFS-PF: stand-alone loan, more collateral, surrender by the lender and shortfall quoted, EN + 繁中');
  ok(quoted(ia, R.hkPf) && both(ia, [R.hkPf.times + ' ', R.hkPf.ownPct + '%', R.hkPf.productPct + '%']) && ia.en.includes(R.hkPf.dated), 'step 17 IA circular figures and quotes == block');
  ok(quoted(hm, R.hkmaPf) && hm.en.includes(R.hkmaPf.dated), 'step 17 HKMA circular quotes == block');
  ok(Object.entries(R.hkmaPf.complaints).every(([y, c]) => cp.en.includes(c + ' in ' + y) && cp.zh.includes(y + ' 年 ' + c + ' 宗')), 'step 17 HKMA complaint counts == block');
  const H = R.hkHibor, y2 = r => 'HK$' + n(Math.round(H.example * (r[1] + 2) / 100));
  ok(both(hb, [H.low, H.high, H.latest].flatMap(r => [r[1] + '%', y2(r)]).concat('HK$' + n(H.example))) && H.low[1] < H.latest[1] && H.latest[1] < H.high[1], 'step 17 HIBOR low / high / latest and a year’s interest at HIBOR + 2 computed from the block');
  ok(both(gp, [R.hkPfShare.pct + '%', R.hkPfShare.before + '%']) && /circular itself gives no market share/.test(gp.en) && /冇提市場佔比/.test(gp.zh), 'step 17 financed share is the press figure, and the copy says the circular does not give it');
  const B = R.hkPfHsbc, now = D.financeCase(B.premium, B.gcv, B.ltv, B.blr - B.less), peak = D.financeCase(B.premium, B.gcv, B.ltv, B.peakBlr - B.less), us = v => 'US$' + n(v);
  ok(now.loan === B.loan && now.own === B.own, 'step 17 financeCase reproduces HSBC’s own loan and customer share: ' + now.loan + ' / ' + now.own);
  ok(now.interest === 23655 && peak.interest === 28635 && now.left === 124500 && now.lost === 121500 && now.gear === 2.02, 'step 17 financeCase arithmetic: ' + JSON.stringify(now));
  ok(both(hs, [B.premium, B.gcv, now.loan, now.own, now.interest, peak.interest, now.left, now.lost].map(us).concat([B.ltv + '%', B.blr + '%', B.peakBlr + '%', (B.blr - B.less) + '%', D.per100(now.interest, B.gcv, 1) + '%', String(D.per100(now.interest, now.own, 2)), String(D.per100(now.lost, now.own, 2)), String(D.per100(now.lost, B.premium, 2)), String(now.gear), 'OpenInsurance'])), 'step 17 HSBC example text == financeCase on the block');
  const M = B.monthly, mi = (h, k) => D.daysInterest(M.principal, h + B.margin[k], M.days, M.basis);
  ok(mi(B.hibor, 0) === M.low && mi(B.hibor, 1) === M.high, 'step 17 daysInterest reproduces the statement’s own monthly interest: ' + mi(B.hibor, 0) + ' / ' + mi(B.hibor, 1));
  ok(both(kf, [M.low, M.high, mi(B.peakHibor, 0), mi(B.peakHibor, 1)].map(v => 'HK$' + m2(v)).concat([B.hibor + '%', B.peakHibor + '%', B.margin[0] + '%', B.margin[1] + '%', B.overdueDays + ' '], Object.values(B.kfsQuotes))) && kf.en.includes(B.edition), 'step 17 Key Facts Statement text == block, and the peak case is computed');
  const C = R.hkPfCcb;
  ok(quoted(cc, C) && both(cc, [C.margin[0] + '%', C.margin[1] + '%', C.feePct + '%', 'HK$' + n(C.feeMin), C.overPct + '%', C.peakHibor + '%']) && cc.en.includes(C.edition), 'step 17 CCB (Asia) terms == block');
  const G = R.hkGcvStart, P = G.projection, g = D.yearlyGrowth(P.premium, P.value, P.year), lo = r => (r).toFixed(2) + '%';
  ok(g === 5.08 && g > B.hibor + B.margin[1] && g < B.peakHibor + B.margin[0] && both(wp, [G.startPct + '%', us(P.premium), us(P.value), ' ' + P.year, g + '%', lo(B.hibor + B.margin[0]), lo(B.hibor + B.margin[1]), lo(B.peakHibor + B.margin[0]), lo(B.peakHibor + B.margin[1])]) && /not a real deal/.test(wp.en) && /唔係真實交易/.test(wp.zh), 'step 17 projected growth ' + g + '% a year sits above today’s loan range and below the peak range, and the copy says it is not a real deal');
  const [tx] = fig('itaIns'), [fc] = fig('fcacLev'), [cl] = fig('clIfa'), [td] = fig('tdIfa'), [eb] = fig('eqbCsv'), [em] = fig('empireSol100'), E = R.caPfEqb, cv = R.caCashValue;
  ok(quoted(tx, R.caPfTax) && both(tx, ['20(1)(e.2)']) && /not the whole premium/.test(tx.en) && /唔係成筆保費/.test(tx.zh), 'step 17 ITA s. 20(1)(e.2) conditions quoted, and the deduction is not the whole premium');
  ok(both(fc, [R.caPfFcac.quote]) && quoted(cl, R.caPfCl) && quoted(td, R.caPfTd) && both(td, R.caPfTd.csvPct.map(x => x + '%')) && td.en.includes(R.caPfTd.dated), 'step 17 FCAC, Canada Life and TD words == block');
  ok(quoted(eb, E) && both(eb, [E.rate + '%']) && /10 December 2026/.test(eb.en) && /2026 年 12 月 10 日/.test(eb.zh), 'step 17 Equitable Bank reference rate, its date and its closed door == block');
  const [aa] = fig('abActAssign'), [af] = fig('abFpr'), AL = R.abPfLaw;
  ok(quoted(aa, AL.act) && aa.en.includes('s. 670') && aa.zh.includes('第 670 條') && srcOf('abActAssign').url === anySrc('abActKeep').url && srcOf('abFpr').url === anySrc('abFpr').url, 'step 17 Alberta Act s. 670 (a policy assigned as security) quoted from the block, EN + 繁中, from the one Act PDF');
  ok(quoted(af, AL.fpr) && af.en.includes('s. 4(b)') && af.zh.includes('第 4(b) 條') && /binds insurers that lend; it does not name banks/.test(af.en) && /冇提到銀行/.test(af.zh), 'step 17 AR 128/2001 s. 4(b) (no policy as the price of an insurer’s loan) quoted, and the copy says it does not name banks');
  ok(d.figures.some(f => f.label === 'unverified' && /never use the words “premium financing”/.test(f.en) && /完全冇出現“premium financing”/.test(f.zh)), 'step 17 says the Act and AR 128/2001 were read and never name premium financing');
  const b1 = D.borrowedPremiums(cv.annual, E.rate, E.years), b2 = D.borrowedPremiums(cv.annual, E.rate + E.up, E.years), v10 = cv.cv[E.years - 1];
  ok(b1 === 43987 && b2 === 49238 && both(em, [cv.annual, b1, b2, v10, b1 - v10].map(v => 'C$' + n(v)).concat('C$0', E.rate + '%')), 'step 17 premiums borrowed for ' + E.years + ' years: C$' + b1 + ' owed against C$' + v10 + ' of guaranteed value');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 17 says plainly, without a number, what is unpublished in both places');
  // the caveats in every copy: gist and the closing point, EN + 繁中
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/a loan on top of a policy/.test(en) && /rates move/i.test(en) && /(ask for more security|call for more)/.test(en) && /sell the policy/.test(en) && /(early surrender loses money|leaving early loses money)/.test(en) && /Education, never advice/.test(en)
    && /保單上面再加一筆貸款/.test(zh) && /利率會變/.test(zh) && /要求加抵押/.test(zh) && /將保單退保/.test(zh) && /蝕錢/.test(zh) && /教育，唔係建議/.test(zh), 'step 17 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 18: keeping cover when money is tight, one owner (REAL_DATA) --------------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'keeping-cover-when-money-is-tight'), n = v => v.toLocaleString('en-US'), c$ = v => 'C$' + n(v);
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 18 dissection keeping-cover-when-money-is-tight is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.filter(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x)), quoted = (f, b) => both(f, Object.values(b.quotes));
  const srcOf = id => d.sources.find(x => x.id === id), anySrc = id => D.DISSECTIONS.filter(x => x !== d).flatMap(x => x.sources).find(x => x.id === id);
  const kinds = { hsbcWlp: 'market', hsbcWgip: 'market', hkmaPh: 'official', chubbIfs: 'market', vhisTpl: 'official', hkmaRepl: 'official', iaLt: 'official', abActKeep: 'official', empireSol100: 'market', clOffset: 'market', fcacLife: 'official' };
  ok(Object.entries(kinds).every(([id, k]) => srcOf(id) && srcOf(id).kind === k && fig(id).length === (id === 'empireSol100' ? 2 : 1) && fig(id).every(f => f.label === k)) && d.sources.length === Object.keys(kinds).length, 'step 18 labels: law, regulators and the VHIS template official, insurers market; every source is cited');
  ok(['vhisTpl', 'hkmaRepl', 'iaLt', 'empireSol100', 'fcacLife'].every(id => anySrc(id) && anySrc(id).url === srcOf(id).url) && srcOf('abActKeep').url === anySrc('abActLapse').url, 'step 18 reuses the earlier sources and the one Alberta Act PDF (same URLs, one owner in S)');
  const W = R.hkKeepWlp, G = R.hkKeepWgip, C = R.hkKeepChubb, V = R.hkVhisGrace, H = R.hkHoliday, [w] = fig('hsbcWlp'), [g] = fig('hsbcWgip'), [cb] = fig('chubbIfs'), [vh] = fig('vhisTpl'), [ph] = fig('hkmaPh'), [rp] = fig('hkmaRepl'), [ia] = fig('iaLt');
  ok(quoted(w, W) && both(w, [W.graceDays + ' ']) && w.en.includes(W.edition), 'step 18 HSBC WholeLife: paid-up, extended term, written notice and the fallback term cover == block');
  ok(quoted(g, G) && both(g, [G.graceDays + ' ', G.reinstateYears + ' ', G.form]) && /has no paid-up or extended term option/.test(g.en) && /冇減額繳清或者展期定期/.test(g.zh), 'step 18 HSBC Wealth Goal: smaller sum insured, reinstatement at its discretion, and no paid-up option said plainly');
  ok(quoted(cb, C) && cb.en.includes(C.form) && C.noHolidayYears === 3 && quoted(ph, H) && ph.en.includes(H.dated), 'step 18 premium holiday: Chubb’s limit and the HKMA’s warning == block');
  ok(quoted(vh, V) && both(vh, [V.graceDays + ' ']) && /no reinstatement clause/.test(vh.en) && /冇復效條款/.test(vh.zh), 'step 18 VHIS template: grace days, no benefit until paid, no reinstatement clause');
  ok(quoted(rp, R.hkKeepSign) && rp.en.includes(R.hkmaRepl.dated), 'step 18 HKMA footnote names both conversions as signs of replacement');
  const O = R.hkCvo, L18 = R.hkLapse;
  ok(O.par + O.other + O.linked === O.total && O.other < 0 && both(ia, [n(D.sum(L18.lapsed)), n(O.par), n(-O.other), ' ' + O.total + ' ', 'Cash Value Options', 'OpenInsurance']) && /cannot tell us/.test(ia.en) && /講唔到/.test(ia.zh), 'step 18 IA column adds up to the file’s total, holds a negative, and the copy refuses to use it as a count');
  const A = R.abLapseRules, [ab] = fig('abActKeep');
  ok(quoted(ab, R.abKeep) && both(ab, [A.graceDays + ' ', A.industrialGraceDays + ' ', (A.graceDays + A.reinstateDays) + ' ', A.reinstateYears + ' ', '658(4)', '651(3)', '643(2)(f)(iii)']), 'step 18 Alberta: days and years from abLapseRules, ' + (A.graceDays + A.reinstateDays) + ' days without health proof, and when the way back closes');
  const cv = R.caCashValue, K = R.caKeep, [pu, gr] = fig('empireSol100'), k = K.example.map(y => D.keepCase(cv, y));
  ok(cv.paidUp.length === cv.cv.length && cv.paidUp.every((v, i) => (v > 0) === (cv.cv[i] > 0) && v >= cv.cv[i] && v < cv.sum && (i === 0 || v >= cv.paidUp[i - 1])), 'step 18 paid-up column: same years as the cash values, 0 where there is no value, rising, never above the original cover');
  ok(k[0].cash === 10550 && k[0].cover === 64796 && k[0].keptPct === 12.96 && k[1].keptPct === 43.45 && k[2].keptPct === 62.49 && k[2].premiumsSaved === 52 * 3340 && D.keepCase(cv, 1).perCash === null, 'step 18 keepCase arithmetic: ' + JSON.stringify(k));
  ok(both(pu, k.flatMap(x => [c$(x.cash), c$(x.cover), String(x.keptPct)]).concat([c$(cv.sum), c$(cv.annual), ' ' + cv.premiums + ' ', c$(k[2].premiumsSaved), c$(K.minPaidUp), 'C$0', 'OpenInsurance'], Object.values(K.quotes))), 'step 18 paid-up text == keepCase on the block');
  ok(both(gr, [K.graceDays + ' ', K.reinstateYears + ' ']) && gr.en.includes('until year ' + (cv.cv.findIndex(v => v > 0) + 1)) && gr.zh.includes('第 ' + (cv.cv.findIndex(v => v > 0) + 1) + ' 年'), 'step 18 missed payment on the sample contract: grace, reinstatement and the first year with value == block');
  const [cl] = fig('clOffset'), [fc] = fig('fcacLife');
  ok(quoted(cl, R.caKeepCl) && both(fc, [R.caKeepFcac.quote]), 'step 18 Canada Life and FCAC words == block');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 18 says plainly, without a number, what is unpublished in both places');
  // the caveats in every copy: gist and the closing point, EN + 繁中
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/less cover is still cover/i.test(en) && /each option gives something up/i.test(en) && /(Ask the insurer in writing before a payment is missed|write to the insurer before the premium date)/.test(en) && /Education, never advice/.test(en)
    && /少啲保障都仍然係保障/.test(zh) && /每個選擇都要放棄啲嘢/.test(zh) && /(漏供之前，用書面問保險公司|保費到期日之前寫信問保險公司)/.test(zh) && /教育，唔係建議/.test(zh), 'step 18 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 19: finding and claiming a policy after a death, one owner (REAL_DATA) ------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'finding-and-claiming-a-policy'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 19 dissection finding-and-claiming-a-policy is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x)), quoted = (f, q) => both(f, Object.values(q));
  const srcOf = id => d.sources.find(x => x.id === id), anySrc = id => D.DISSECTIONS.filter(x => x !== d).flatMap(x => x.sources).find(x => x.id === id);
  const kinds = { bowtieFind: 'market', aiaFaq: 'market', aiaList: 'market', hsbcDeath: 'market', sunDeath: 'market', hkCap182: 'official', hkCap10: 'official', hkCap347: 'official', icb: 'official', olhiFind: 'official', olhiAr: 'official', fcacClaim: 'official', abActClaim: 'official', clDeath: 'market', abUncl: 'official' };
  ok(Object.entries(kinds).every(([id, k]) => srcOf(id) && srcOf(id).kind === k && d.figures.filter(f => f.src === id).length === 1 && fig(id).label === k) && d.sources.length === Object.keys(kinds).length, 'step 19 labels: law, government and the complaint bodies official, insurers market; every source is cited once');
  ok(['icb', 'olhiAr'].every(id => anySrc(id) && anySrc(id).url === srcOf(id).url) && srcOf('abActClaim').url === anySrc('abActKeep').url, 'step 19 reuses the earlier ICB, OLHI and Alberta Act sources (same URLs, one owner in S)');
  const H = R.hkClaimLaw;
  ok([182, 10, 347].every(c => quoted(fig('hkCap' + c), H.quotes[c]) && fig('hkCap' + c).en.includes('Cap. ' + c) && fig('hkCap' + c).zh.includes('第 ' + c + ' 章')) && fig('hkCap347').en.includes(H.limitYears + ' years') && fig('hkCap347').zh.includes(H.limitYears + ' 年') && both(fig('hkCap10'), ['HK$' + n(H.moneyOnly)]), 'step 19 Hong Kong law: words, years and the money-only limit == block');
  ok(/Other beneficiaries are not mentioned/.test(fig('hkCap182').en) && /冇提其他受益人/.test(fig('hkCap182').zh), 'step 19 Cap. 182 s. 13 is not stretched beyond spouse and children');
  const A = R.hkClaimAia, AL = R.hkClaimAiaList, HS = R.hkClaimHsbc, SL = R.hkClaimSun;
  ok(quoted(fig('bowtieFind'), R.hkFindBowtie.quotes) && quoted(fig('aiaFaq'), A.quotes) && both(fig('aiaFaq'), [A.submitDays + ' ', A.missingYears + ' ']) && quoted(fig('aiaList'), AL.quotes) && both(fig('aiaList'), [AL.earlyYears + ' ']), 'step 19 Bowtie and AIA words and dates == block');
  ok(quoted(fig('hsbcDeath'), HS.quotes) && both(fig('hsbcDeath'), [HS.form, HS.days + ' ', HS.historyYears + ' ']) && quoted(fig('sunDeath'), SL.quotes) && both(fig('sunDeath'), [SL.days + ' ']) && /not a legal deadline/.test(fig('sunDeath').en) && /唔係法定限期/.test(fig('sunDeath').zh), 'step 19 HSBC Life and Sun Life targets == block, and said to be targets, not law');
  const F = R.caFind, C = R.caFindCount, FC = R.caClaimFcac;
  ok(quoted(fig('olhiFind'), F.quotes) && both(fig('olhiFind'), [F.minMonths + ' ', F.maxYears + ' ']), 'step 19 OLHI search: conditions and silence on results == block');
  ok(C.searches + C.assistance + C.complaints === R.olhi.inquiries && both(fig('olhiAr'), [n(C.searches), n(C.assistance), n(C.complaints), n(R.olhi.inquiries), ' ' + D.per100(C.searches, R.olhi.inquiries) + ' ', C.quote, 'OpenInsurance']), 'step 19 OLHI policy searches add up to step 6’s inquiries; share computed: ' + D.per100(C.searches, R.olhi.inquiries));
  ok(quoted(fig('fcacClaim'), FC.quotes) && both(fig('fcacClaim'), [FC.fromDays + ' ', FC.toMonths + ' ']), 'step 19 FCAC claim dates == block');
  const B = R.abClaim, ab = fig('abActClaim');
  ok(quoted(ab, B.quotes) && both(ab, ['674', '677', '680', '688']) && ['pay', 'proof', 'death'].every((k, i) => B.quotes[k].includes([B.payDays + ' days', B.afterProofYears + ' years', B.afterDeathYears + ' years'][i])) && ['後 ' + B.afterProofYears + ' 年', '後 ' + B.afterDeathYears + ' 年', B.payDays + ' 日', B.missingYears + ' 年'].every(x => ab.zh.includes(x)) && ab.en.includes('for ' + B.missingYears + ' years'), 'step 19 Alberta: ' + B.payDays + ' days to pay, the earlier of ' + B.afterProofYears + ' and ' + B.afterDeathYears + ' years to sue == block');
  const K = R.caClaimCl, U = R.abUnclaimed;
  ok(quoted(fig('clDeath'), K.quotes) && both(fig('clDeath'), [K.pct + '%', K.days + ' ', String(K.year)]), 'step 19 Canada Life’s own figure == block');
  ok(quoted(fig('abUncl'), U.quotes) && both(fig('abUncl'), [U.afterYears + ' ', U.claimYears + ' ', U.feeCapPct + '%', n(U.items), 'C$' + U.valueM + ' million']) && /insurance is not split out/.test(fig('abUncl').en) && /保險冇分開列/.test(fig('abUncl').zh), 'step 19 Alberta register == block, and said to be all kinds of property');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 19 says plainly, without a number, what is unpublished in both places');
  ok(/OpenLaw/.test(d.en.body.join()) && /OpenHealth/.test(d.en.body.join()) && /OpenLaw/.test(d.zh.body.join()) && /OpenHealth/.test(d.zh.body.join()), 'step 19 names the bridges to OpenLaw and OpenHealth, EN + 繁中');
  ok(/Cap\. 182 s\. 13/.test(txt('legacy-beneficiaries')) && /第 182 章第 13 條/.test(JSON.stringify(D.DISSECTIONS.find(x => x.id === 'legacy-beneficiaries').figures)) && !/no Hong Kong statute or regulator page we could read/.test(txt('legacy-beneficiaries')), 'legacy-beneficiaries no longer says no Hong Kong statute was found: it names Cap. 182 s. 13 and its limits');
  // the caveats in every copy: gist and the closing point, EN + 繁中
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Grief first/.test(en) && /(paid agent|asks for a fee)/.test(en) && /in writing/.test(en) && /Education, never advice/.test(en)
    && /先顧(住)?傷心/.test(zh) && /(收費代理|就要收費)/.test(zh) && /書面/.test(zh) && /教育，唔係建議/.test(zh), 'step 19 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 20: cover through work, one owner (REAL_DATA) ------------------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'cover-through-work'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 20 dissection cover-through-work is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x)), quoted = (f, q) => both(f, Object.values(q));
  const kinds = { ths84: 'official', ldInsure: 'official', ldGuide: 'official', aiaExec: 'market', aiaStep: 'market', cignaConv: 'market', icb: 'official', scWork: 'official', clhiaFacts: 'market', abActGroup: 'official', abGovPlan: 'official', clConv: 'market' };
  ok(d.sources.length === Object.keys(kinds).length && Object.entries(kinds).every(([id, k]) => d.sources.some(x => x.id === id && x.kind === k) && d.figures.filter(f => f.src === id).length === 1 && fig(id).label === k), 'step 20 labels: government, law and the complaints body official, insurers and their trade body market; every source is cited once');
  ok(d.sources.find(x => x.id === 'abActGroup').url === D.DISSECTIONS.flatMap(x => x.sources).find(x => x.id === 'abActKeep').url, 'step 20 cites the same Alberta Act as step 18, whose archived copy is pinned');
  const H = R.hkWorkCover, work = H.both + H.workOnly, share = D.per100(H.workOnly, work);
  ok(H.both + H.workOnly + H.ownOnly === H.covered && both(fig('ths84'), [H.covered, H.both, H.workOnly, H.ownOnly, work].map(n).concat([H.coveredPct + '%', ' ' + share + ' ', 'OpenInsurance'])), 'step 20 Hong Kong: the three parts add up; ' + share + ' in 100 with employer benefits have nothing of their own (computed)');
  ok(/does not count life cover/.test(fig('ths84').en) && /冇統計人壽保障/.test(fig('ths84').zh), 'step 20 says the Hong Kong count leaves life cover out');
  const I = R.hkWorkInjury, G = R.hkWorkDeath;
  ok(quoted(fig('ldInsure'), I.quotes) && both(fig('ldInsure'), ['HK$' + n(I.maxFine), I.prisonYears + ' ', ' ' + I.section + ' ']) && /not life or medical cover/.test(fig('ldInsure').en) && /唔係人壽或者醫療保障/.test(fig('ldInsure').zh), 'step 20 employees’ compensation insurance == block, and said to be neither life nor medical cover');
  ok(quoted(fig('ldGuide'), G.quotes) && both(fig('ldGuide'), Object.values(G.months).map(m => m + ' ')) && /no link to work is outside it/.test(fig('ldGuide').en) && /同工作無關嘅死亡唔包/.test(fig('ldGuide').zh), 'step 20 death at work: months of earnings == block');
  const X = R.hkWorkAiaExec, T = R.hkWorkAiaStep, C = R.hkWorkCigna;
  ok(quoted(fig('aiaExec'), X.quotes) && both(fig('aiaExec'), [X.minStaff + ' ', X.maxAge + ' ']) && quoted(fig('aiaStep'), T.quotes) && T.quotes.window.includes(T.days + ' days') && fig('aiaStep').zh.includes(T.days + ' 日') && quoted(fig('cignaConv'), C.quotes) && C.quotes.window.includes(C.days + ' days') && both(fig('cignaConv'), [C.minMonths + ' ', C.minStaff + ' ']) && fig('cignaConv').zh.includes(C.days + ' 日'), 'step 20 AIA and Cigna leaver terms == block');
  const E = R.caWorkCover, L20 = R.caWorkClhia;
  ok(both(fig('scWork'), [E.quote, E.medDentalPct + '%', E.disabilityPct + '%', E.selfHealthPct + '%']) && /does not split out Alberta/.test(fig('scWork').en) && /冇分開列 Alberta/.test(fig('scWork').zh), 'step 20 Statistics Canada == block, and said not to split out Alberta');
  ok(quoted(fig('clhiaFacts'), L20.quotes) && both(fig('clhiaFacts'), [L20.drugPeopleM + ' million', L20.lifeIndividualPct + '%', L20.lifeValueIndividualPct + '%', String(L20.year)]) && fig('clhiaFacts').zh.includes(L20.healthGroupPct + '%'), 'step 20 trade body counts == block');
  const A = R.abWork, V = R.abGov, K = R.caWorkCl, ab = fig('abActGroup');
  ok(quoted(ab, A.quotes) && A.quotes.report.includes(A.reportMonths + '-month') && ab.zh.includes(A.reportMonths + ' 個月') && both(ab, ['642(5)', '645', '659', '671', '702', '703']) && /no right to convert/.test(ab.en) && /搵唔到轉換權/.test(ab.zh), 'step 20 Alberta Act == block, and no right to convert is claimed');
  ok(quoted(fig('abGovPlan'), V.quotes) && V.quotes.convert.includes(V.days + ' days') && fig('abGovPlan').zh.includes(V.days + ' 日') && both(fig('abGovPlan'), V.coreTimes.map(x => x + ' ').concat(['C$' + n(V.coreMax), 'C$' + n(V.perPolicy), 'C$' + n(V.total), V.maxAge + ' ', V.survivorDays + ' '])) && /One employer’s plan, not a rule for others/.test(fig('abGovPlan').en) && /唔係其他僱主嘅規則/.test(fig('abGovPlan').zh), 'step 20 Government of Alberta plan == block, and said to be one employer’s plan');
  ok(quoted(fig('clConv'), K.quotes) && K.quotes.window.includes(K.days + ' days') && K.quotes.window.includes('age of ' + K.beforeAge) && both(fig('clConv'), [K.days + ' ', String(K.beforeAge)]), 'step 20 Canada Life conversion == block');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 20 says plainly, without a number, what is unpublished in both places');
  ok(/Rothschild/.test(d.en.deeper.join()) && /Madrian/.test(d.en.deeper.join()) && /Rothschild/.test(d.zh.deeper.join()) && /Madrian/.test(d.zh.deeper.join()), 'step 20 names the studies it leans on, EN + 繁中');
  // the caveats in every copy: gist and the closing point, EN + 繁中
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/check the booklet/i.test(en) && /ask HR in writing/.test(en) && /before the last day/i.test(en) && /Education, never advice/.test(en)
    && /睇清楚福利手冊/.test(zh) && /用書面問人事部/.test(zh) && /最後一日之前/.test(zh) && /教育，唔係建議/.test(zh), 'step 20 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 21: what public cover already gives, one owner (REAL_DATA) ------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'what-public-cover-already-gives'), n = v => v.toLocaleString('en-US'), c2 = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 21 dissection what-public-cover-already-gives is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const keys = ['hkPubFees', 'hkPubCap', 'hkPubWaiver', 'hkPubCssa', 'hkPubDa', 'hkPubDaAmt', 'hkPubMpf', 'caPubDeath', 'caPubSurv', 'caPubAmt', 'caPubChild', 'caPubDis', 'caPubDisAmt', 'caPubEi', 'caPubEiAmt', 'abPubHealth', 'abPubAish', 'abPubAishElig', 'abPubFuneral'];
  ok(d.sources.length === keys.length && keys.every(k => d.sources.some(x => x.id === R[k].src && x.kind === 'official') && d.figures.filter(f => f.src === R[k].src && f.label === 'official').length === 1), 'step 21: every source is official, has one block and is cited by one figure');
  keys.forEach(k => ok(both(fig(R[k].src), Object.values(R[k].quotes || {})), 'step 21 ' + k + ': the quoted words in both languages == block'));
  const HK = v => 'HK$' + n(v), CA = v => 'C$' + (Number.isInteger(v) ? n(v) : c2(v));
  const W = R.hkPubWaiver, C = R.hkPubCssa, S = R.caPubAmt, A = R.abPubAish, Dt = R.caPubDeath;
  const want = {
    haFees: [R.hkPubFees.ae, R.hkPubFees.bedDay, R.hkPubFees.specialist, R.hkPubFees.familyClinic].map(HK), haCap: [HK(R.hkPubCap.cap)],
    haWaiver: [W.soloPct + '%', W.familyPct + '%', W.fullPct + '%', HK(W.income4), HK(W.full4), HK(W.asset4)],
    swdGuide: [C.parent, C.child, C.singleParent, C.parent + C.child + C.singleParent, C.assetSingle, C.burial].map(HK).concat('OpenInsurance'),
    swdSsa: [R.hkPubDa.months + ' ', R.hkPubDa.years + ' '], swdSsaAmt: [HK(R.hkPubDaAmt.normal), HK(R.hkPubDaAmt.higher)], mpfaEarly: [R.hkPubMpf.days + ' ', R.hkPubMpf.lifeMonths + ' '],
    cppDeath: [CA(Dt.basic), CA(Dt.max), Dt.minYears + ' ', Dt.orYears + ' ', Dt.execDays + ' '], cppSurv: [R.caPubSurv.olderPct + '%', R.caPubSurv.youngerPct + '%'],
    cppAmt: [S.survUnder65.max, S.survUnder65.avg, S.surv65.max, S.surv65.avg, S.child, S.survUnder65.max + S.child].map(c2).map(x => 'C$' + x).concat(String(S.year), 'OpenInsurance'),
    cppChild: [CA(R.caPubChild.full), CA(R.caPubChild.part), String(R.caPubChild.under), String(R.caPubChild.student)], cppDisAmt: ['C$' + c2(R.caPubDisAmt.max), 'C$' + c2(R.caPubDisAmt.avg)],
    eiSick: [R.caPubEi.dropPct + '%', R.caPubEi.hours + ' '], eiRates: [R.caPubEiAmt.pct + '%', R.caPubEiAmt.weeks + ' '],
    aishSum: [A.aish, A.adap, A.child, A.aishWas, A.adapWas].map(CA), aishElig: [CA(R.abPubAishElig.assets)], abFuneral: [CA(R.abPubFuneral.max)]
  };
  Object.keys(want).forEach(id => { const f = fig(id), miss = want[id].filter(x => !both(f, [x])); ok(!miss.length, 'step 21 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(Dt.basic + Dt.topUp === Dt.max && R.caPubChild.full === S.child, 'step 21 CPP death benefit adds up, and the child amount is the same on both CPP pages');
  ok(['swdGuide', 'swdSsaAmt'].every(id => /1 February 2026/.test(fig(id).en) && /2026 年 2 月 1 日/.test(fig(id).zh)) && /1 January 2026/.test(fig('haFees').en) && /1 January 2027/.test(fig('aishSum').en) && /November 2026/.test(fig('haWaiver').en) && /in 2026/.test(fig('cppDisAmt').en), 'step 21 amounts carry their effective dates');
  ok(/in the official pages we read, we found no monthly pension/.test(d.en.body.join()) && /我哋讀過嘅官方網頁入面，搵唔到/.test(d.zh.body.join()), 'step 21 says "found none in the pages we read" about a Hong Kong survivor’s pension, never "there is none"');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 21 says plainly, without a number, what is unpublished in both places');
  ok([d.en, d.zh].every(t => /Beveridge/.test(t.deeper.join()) && /Moss/.test(t.deeper.join())), 'step 21 names the studies it leans on, EN + 繁中');
  // the caveats in every copy: gist and the closing point, EN + 繁中
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Amounts change/.test(en) && /check the official page/.test(en) && /Little is automatic/.test(en) && /apply/.test(en) && /Education, never advice/.test(en)
    && /金額會變/.test(zh) && /睇返官方網頁/.test(zh) && /好少嘢會自動到手/.test(zh) && /要(有人)?申請/.test(zh) && /教育，唔係建議/.test(zh), 'step 21 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 22: insurance and tax, one owner (REAL_DATA) ------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'insurance-and-tax'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 22 dissection insurance-and-tax is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const keys = ['hkTaxTable', 'hkTaxVhis', 'hkTaxAnn', 'hkTaxTvc', 'hkTaxLaw', 'caTaxDeath', 'caTaxPolicy', 'caTaxAccrual', 'caTaxGroup', 'caTaxWage', 'abTaxPrem'];
  ok(d.sources.length === keys.length && keys.every(k => d.sources.some(x => x.id === R[k].src && x.kind === 'official') && d.figures.filter(f => f.src === R[k].src && f.label === 'official').length === 1), 'step 22: every source is official, has one block and is cited by one figure');
  keys.forEach(k => ok(both(fig(R[k].src), Object.values(R[k].quotes || {})), 'step 22 ' + k + ': the quoted words in both languages == block'));
  const HK = v => 'HK$' + n(v), CA = v => 'C$' + n(v), T = R.hkTaxTable, A = R.hkTaxAnn, C = R.caTaxCase;
  const want = {
    irdPam61: [T.year, HK(T.vhis), HK(T.retire), T.topPct + '%', T.stdPct + '%', HK(D.taxSaved(T.vhis, T.topPct)), HK(D.taxSaved(T.retire, T.topPct)), 'OpenInsurance'],
    irdAnn: [HK(A.annuity), HK(A.tvc), HK(A.annuityLeft), HK(A.cap)], mpfaTvc: [String(R.hkTaxTvc.age)], hkCap112: [String(R.hkTaxLaw.months)], abPremTax: [R.abTaxPrem.lifePct + '%', R.abTaxPrem.otherPct + '%', '2016']
  };
  Object.keys(want).forEach(id => { const f = fig(id), miss = want[id].filter(x => !both(f, [x])); ok(!miss.length, 'step 22 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(D.taxSaved(8000, 17) === 1360 && D.taxSaved(60000, 17) === 10200 && R.hkTaxVhis.cap === T.vhis && A.cap === T.retire && A.tvc + A.annuityLeft === A.cap, 'step 22 ceilings agree across the tax office’s pages, its own example adds up, and taxSaved computes the most a deduction saves');
  ok(D.policyGain(45000, 30000) === 15000 && D.policyGain(20000, 30000) === 0, 'step 22 policyGain: only the part over the adjusted cost basis, never below zero');
  const te = d.figures.filter(f => f.label === 'illustrative');
  ok(te.length === 1 && both(te[0], [CA(C.acb), CA(C.cash), CA(C.loan), CA(D.policyGain(C.cash, C.acb)), CA(D.policyGain(C.loan, C.acb)), 'OpenInsurance']) && /Made-up numbers/.test(te[0].en) && /虛構數字/.test(te[0].zh), 'step 22 worked cash-in and loan are labelled teaching examples and equal policyGain');
  ok(!d.sources.some(s => s.id === 'ird') && !d.figures.some(f => /11 February 2006/.test(f.en)) && /Passing a life on: insurance and legacy/.test(d.en.body.join()) && /保險點樣做傳承/.test(d.zh.body.join()), 'step 22 points to the legacy dissection for estate duty and holds no second copy');
  ok(/an ordinary life, critical illness or savings policy is not on that list/i.test(d.en.body.join()) && /普通人壽、危疾或者儲蓄保單唔喺呢張名單/.test(d.zh.body.join()), 'step 22 says an ordinary life or savings policy earns no Hong Kong deduction, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /we found no Inland Revenue Department page/.test(u[0].en), 'step 22 says plainly, without a number, what is unpublished, and never states the Hong Kong payout rule as found');
  ok([d.en, d.zh].every(t => /Feldstein/.test(t.deeper.join()) && /Friedman/.test(t.deeper.join()) && /Mirrlees/.test(t.deeper.join())), 'step 22 names the studies it leans on, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Tax rules change each year/.test(en) && /ask the tax office or an accountant/.test(en) && /Never buy a policy for the tax alone/.test(en) && /Education, never advice/.test(en)
    && /稅例年年會變/.test(zh) && /問稅局或者會計師/.test(zh) && /唔好淨係為咗慳稅而買保單/.test(zh) && /教育，唔係建議/.test(zh), 'step 22 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 23: moving with a policy, one owner (REAL_DATA) ------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'moving-with-a-policy'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 23 dissection moving-with-a-policy is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const market = ['hkMoveSun', 'hkMoveBt', 'hkMoveBtProv', 'caMovePm'];
  const keys = ['hkMoveVhis', 'hkMoveMpf', 'hkMoveHa', 'abMoveIn', 'abMoveElig', 'abMoveAway', 'abMoveOut', 'abMoveReg', 'caMoveArrive', 'caMoveForeign', 'caMoveLeave', 'caMoveLaw', 'caMoveNonres'].concat(market);
  ok(d.sources.length === keys.length && keys.every(k => { const want = market.includes(k) ? 'market' : 'official'; return d.sources.some(x => x.id === R[k].src && x.kind === want) && d.figures.filter(f => f.src === R[k].src && f.label === want).length === 1; }), 'step 23: every source has one block and one figure; insurers’ own terms are market, the rest official');
  keys.forEach(k => ok(both(fig(R[k].src), Object.values(R[k].quotes)), 'step 23 ' + k + ': the quoted words in both languages == block'));
  const H = R.hkMoveHa, F = R.hkPubFees;
  const want = {
    btTermProv: [String(R.hkMoveBtProv.noticeDays), '2022'], haElig: ['HK$' + n(F.bedDay), 'HK$' + n(H.nepDay), 'HK$' + n(H.nepAe), String(H.childUnder), String(D.times(H.nepDay, F.bedDay)), 'OpenInsurance'],
    abMoveTo: [String(R.abMoveIn.applyMonths)], abElig: [String(R.abMoveElig.days)], abAway: [String(R.abMoveAway.months), String(R.abMoveAway.workMonths)], abHcir: ['76/2006', '8(5)', '2022', '16'],
    craT1135: ['C$' + n(R.caMoveForeign.over), 'T1135'], craLeave: ['C$' + n(R.caMoveLeave.over), 'T1161'], itaMove: ['128.1', String(R.caMoveLaw.months)], itaNonres: ['115']
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(x => !both(fig(id), [x])); ok(!miss.length, 'step 23 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(!('bedDay' in H) && !('md5' in R.hkMoveVhis), 'step 23 reuses the ward charge (hkPubFees) and the VHIS pin (hkVhisGrace), never a second copy');
  ok(/We could read only an archived copy, current as of 16 November 2022/.test(fig('abHcir').en) && /只讀到存檔版本，更新至 2022 年 11 月 16 日/.test(fig('abHcir').zh), 'step 23 says the Alberta regulation was read in a 2022 archived copy');
  ok(/“might”, so keep other cover/.test(fig('abMoveTo').en) && /「有機會」，所以未收到省政府確認之前，要保留其他保障/.test(fig('abMoveTo').zh), 'step 23 never promises that Alberta cover starts on arrival');
  ok([['Cover through work', 'What public cover already gives', 'Insurance and tax'], ['公司提供嘅保障', '公共保障本身已經俾到啲乜', '保險同稅']].every((ts, i) => { const t = i ? d.zh : d.en, all = t.body.concat(t.deeper).join(); return ts.every(x => all.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }), 'step 23 points to the work, public-cover and tax dissections by titles that exist');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 23 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['Holzmann', 'Koettl', 'Rothschild', 'Stiglitz'].every(g => t.deeper.join().includes(g))), 'step 23 names the studies it leans on, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/ask the insurer in writing/.test(en) && /Do not cancel old cover before the new cover has started/.test(en) && /Rules change/.test(en) && /Education, never advice/.test(en)
    && /用書面問保險公司/.test(zh) && /新保障未開始之前，唔好取消舊保障/.test(zh) && /規則會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 23 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 24: when parents grow old, one owner (REAL_DATA) ------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-parents-grow-old'), n = v => v.toLocaleString('en-US'), h$ = v => 'HK$' + n(v), c$ = v => 'C$' + (Number.isInteger(v) ? n(v) : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 24 dissection when-parents-grow-old is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const kind = { hkOldPrice: 'market', hkOldLife: 'market', caOldTerm: 'market', caOldLtc: 'reported' };
  const keys = ['hkOldRules', 'hkOldRenew', 'hkOldPrice', 'hkOldLife', 'hkOldAllow', 'hkOldAmt', 'hkOldLimit', 'hkOldWaiver', 'hkOldVoucher', 'hkOldHome', 'hkOldWait', 'hkOldCare', 'hkOldCopay', 'hkOldDir', 'abOldCover', 'abOldFee', 'abOldBenefit', 'caOldOas', 'caOldTerm', 'caOldLtc'];
  ok(d.sources.length === keys.length && keys.every(k => { const want = kind[k] || 'official'; return d.sources.some(x => x.id === R[k].src && x.kind === want) && d.figures.filter(f => f.src === R[k].src && f.label === want).length === 1; }), 'step 24: every source has one block and one figure; insurers’ own terms are market, the trade press reported, the rest official');
  keys.forEach(k => ok(both(fig(R[k].src), Object.values(R[k].quotes || {})), 'step 24 ' + k + ': the quoted words in both languages == block'));
  const P = R.hkOldPrice, F = R.abOldFee, B = R.abOldBenefit, O = R.caOldOas, W = R.hkOldWait, G = R.hkOldDir, X = R.hkOldLimit;
  ok(D.times(P.men[2], P.men[0]) === D.times(P.women[2], P.women[0]), 'step 24: the 80-against-60 price ratio is the same whole number for men and women, so one figure can say it');
  const want = {
    vhisRules: [R.hkOldRules.fromDays, R.hkOldRules.toAge].map(String), vhisTpl: [String(R.hkOldRenew.toAge)],
    btVhisStd: P.men.concat(P.women).map(h$).concat(P.ages.map(String), String(D.times(P.men[2], P.men[0])), 'OpenInsurance', '2025'), btSenior: [String(R.hkOldLife.term), String(R.hkOldLife.whole)],
    swdSsa: [R.hkOldAllow.oaa, R.hkOldAllow.oala, R.hkOldAllow.years].map(String), swdSsaAmt: [h$(R.hkOldAmt.oaa), h$(R.hkOldAmt.oala)], swdOalaLimit: [X.single.income, X.single.assets, X.couple.income, X.couple.assets].map(h$),
    haWaiver: [String(R.hkOldWaiver.age)], hcvBg: [h$(R.hkOldVoucher.year), h$(R.hkOldVoucher.max), String(R.hkOldVoucher.age)], swdHome: [R.hkOldHome.low, R.hkOldHome.high, R.hkOldHome.bought].map(h$),
    swdWait: [n(W.people), n(W.inactive), String(W.subvented), String(W.bought), String(W.overall), String(W.nursing), '31'], swdVoucher: [h$(R.hkOldCare.care), h$(R.hkOldCare.nursing), R.hkOldCare.topUpPct + '%'],
    swdCopay: [R.hkOldCopay.topPct + '%', h$(R.hkOldCopay.top), h$(R.hkOldCopay.assets)], swdDir: [String(G.homes), String(G.priced), h$(G.lowMedian), h$(G.highMedian), 'OpenInsurance'],
    abSeniors: [String(R.abOldCover.age), R.abOldCover.copayPct + '%', c$(R.abOldCover.copayMax)], abCareFee: [c$(F.shared), c$(F.priv), c$(F.suite), c$(F.priv * F.days), c$(F.left), 'OpenInsurance'],
    abAsb: [B.single, B.couple, B.home, B.care].map(c$).concat(String(B.backMonths)), caOas: [c$(O.oas65), c$(O.oas75), c$(O.gis), c$(O.oas65 + O.gis), c$(O.gisIncome), String(O.minYears), String(O.fullYears), 'OpenInsurance', '2026'],
    pmTerm: [R.caOldTerm.issueTo, R.caOldTerm.renewTo, R.caOldTerm.convertTo].map(String), ipLtc: [String(R.caOldLtc.before), String(R.caOldLtc.fromAge), 'Sun Life', '2026']
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(x => !both(fig(id), [x])); ok(!miss.length, 'step 24 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(Object.keys(want).length === keys.length, 'step 24: every figure with a source has its numbers checked');
  ok(Math.abs(R.hkOldCare.care * R.hkOldCopay.topPct / 100 - R.hkOldCopay.top) < 1, 'step 24: the top co-payment is the table’s top share of the voucher value');
  ok(!('md5' in R.hkOldRenew) && !('md5' in R.hkOldAllow) && d.figures.every(f => !f.en.includes('HK$' + R.hkPubFees.bedDay + ' a day')), 'step 24 reuses the VHIS pin (hkVhisGrace), the pamphlet pin (hkPubDa) and the hospital charges (hkPubFees), never a second copy');
  ok(/To consider is not to accept/.test(fig('vhisRules').en) && /考慮唔等於接受/.test(fig('vhisRules').zh) && /considering is not accepting/.test(d.en.body[1]), 'step 24 never writes "must consider" as "must accept"');
  ok(/homes report these fees themselves/.test(fig('swdDir').en) && /由院舍自己申報/.test(fig('swdDir').zh), 'step 24 says the directory’s fees are the homes’ own');
  ok(['hcv.gov.hk'].every(h => D.hostAllowed('https://www.' + h + '/x', 'official') && !D.hostAllowed('https://www.' + h + '/x', 'market')) && D.hostAllowed('https://insurance-portal.ca/x', 'reported') && !D.hostAllowed('https://insurance-portal.ca/x', 'official') && !D.hostAllowed('https://insurance-portal.ca.example/x', 'reported'), 'step 24 hosts: the voucher scheme official only, the trade press reported only');
  ok([['What public cover already gives', 'Switching policies', 'Keeping cover when money is tight', 'Moving with a policy'], ['公共保障本身已經俾到啲乜', '轉保', '手頭緊嗰陣點樣保住保障', '帶住保單搬屋']].every((ts, i) => { const t = i ? d.zh : d.en, all = t.body.concat(t.deeper).join(); return ts.every(x => all.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }), 'step 24 points to the public-cover, switching, money-tight and moving dissections by titles that exist');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 24 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['Brown', 'Finkelstein', 'Barr'].every(g => t.deeper.join().includes(g))), 'step 24 names the studies it leans on, EN + 繁中');
  ok(/Do not cancel an old policy before asking what it would cost to replace/.test(d.en.gist) && /Do not cancel an old policy before asking what it would cost to replace/.test(d.en.body[0]) && /未問清楚重新買要幾多錢之前，唔好取消舊保單/.test(d.zh.gist) && /未問清楚重新買要幾多錢之前，唔好取消舊保單/.test(d.zh.body[0]), 'step 24 says to ask the replacement cost before cancelling, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Amounts change/.test(en) && /sales pressure/.test(en) && /Education, never advice/.test(en) && /金額會變/.test(zh) && /硬銷/.test(zh) && /教育，唔係建議/.test(zh), 'step 24 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 25: cover for a child, one owner (REAL_DATA) ------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'cover-for-a-child'), n = v => v.toLocaleString('en-US'), h$ = v => 'HK$' + n(v), c$ = v => 'C$' + n(v);
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 25 dissection cover-for-a-child is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const market = ['hkKidPrice', 'hkKidCi', 'hkKidEdu', 'caKidPm', 'caKidCl'];
  const keys = ['hkKidLife', 'hkKidClinic', 'hkKidStudent', 'hkKidDental', 'hkKidVhis', 'hkKidPrice', 'hkKidCi', 'hkKidEdu', 'hkKidFee', 'abKidLife', 'abKidEyes', 'abKidHealth', 'caKidDental', 'caKidCcb', 'abKidBenefit', 'caKidGrant', 'caKidResp', 'caKidUnused', 'caKidPm', 'caKidCl'];
  ok(d.sources.length === keys.length && keys.every(k => { const want = market.includes(k) ? 'market' : 'official'; return d.sources.some(x => x.id === R[k].src && x.kind === want) && d.figures.filter(f => f.src === R[k].src && f.label === want).length === 1; }), 'step 25: every source has one block and one figure; insurers’ own terms are market, the rest official');
  keys.forEach(k => ok(both(fig(R[k].src), Object.values(R[k].quotes || {})), 'step 25 ' + k + ': the quoted words in both languages == block'));
  const at40 = R.ages.indexOf(40), per = q => D.per100k([q.m, q.f]).map(String), CI = R.hkKidCi, E = R.hkKidEdu, F = R.hkKidFee, G = R.caKidGrant, P = R.hkKidPrice, H = R.abKidHealth, C = R.caKidCcb, B = R.abKidBenefit;
  const parent = t => ({ m: t.qx.m[at40], f: t.qx.f[at40] });
  ok([['hkKidLife', 'hkLife'], ['abKidLife', 'abLife']].every(([k, a]) => ['m', 'f'].every(s => R[a].qx[s][at40] > 10 * R[k].qx[s])), 'step 25: “far lower than a parent’s” holds: in both places a 40-year-old’s chance of dying in a year is over 10 times a 10-year-old’s');
  const want = {
    csdLife: per(R.hkKidLife.qx).concat(per(parent(R.hkLife)), String(R.kidAge), '40', R.hkLife.period), fhsFee: [String(R.hkKidClinic.toAge), h$(R.hkKidClinic.nep)], dhStudent: [h$(R.hkKidStudent.nep)], dhDental: [h$(R.hkKidDental.year), h$(R.hkKidDental.nep)],
    vhisTpl: [String(R.hkKidVhis.age)], btVhisStd: P.boys.concat(P.girls).map(h$).concat(P.ages.map(String), '2025'), btKidCi: [h$(CI.max), h$(CI.mid), h$(CI.death), String(CI.waitDays), String(CI.toAge)],
    hsbcKidEdu: [E.premiumPct + '%', E.surrenderPct[0] + '%', E.surrenderPct[1] + '%', E.floorPct + '%', E.laterPct + '%', String(E.floorYears), String(E.surrenderPct.length + 1), String(E.toAge), String(E.waiveTo), '2018'],
    hkUgcFee: [h$(F.y2026), h$(F.y2027), h$(F.y2027 * F.years), 'OpenInsurance'], scLife: per(R.abKidLife.qx).concat(per(parent(R.abLife)), '2022', '2024'), ahcipCovered: [String(R.abKidEyes.toAge)], abChildHealth: [c$(H.one), c$(H.couple2), String(H.toAge)],
    caDental: [c$(R.caKidDental.income)], craCcb: [c$(C.young), c$(C.older), c$(C.full), '2027'], abChildBenefit: [c$(B.base), c$(B.working), c$(B.earn), '2027'],
    caRespAdd: [G.pct + '%', c$(G.onFirst), c$(G.year), c$(G.life), c$(G.life * 100 / G.pct), String(G.toAge), c$(G.bond), c$(G.bondFirst), c$(G.bondYear), c$(G.bondIncome), 'OpenInsurance'], caRespManage: [c$(R.caKidResp.life), String(R.caKidResp.openYears)], caRespPay: [R.caKidUnused.extraPct + '%'],
    pmKid: [c$(R.caKidPm.free)], clKid: [c$(R.caKidCl.funeral)]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(x => !both(fig(id), [x])); ok(!miss.length, 'step 25 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(Object.keys(want).length === keys.length, 'step 25: every figure with a source has its numbers checked');
  ok(G.onFirst * G.pct / 100 === G.year, 'step 25: the yearly grant is the grant’s share of the first contribution');
  ok(E.surrenderPct.every((v, i) => i === 0 || v < E.surrenderPct[i - 1]), 'step 25: the exit charge falls every year, as the figure says');
  ok(!('md5' in R.hkKidVhis) && !('md5' in R.hkKidPrice) && !('at40' in R.hkKidLife), 'step 25 reuses the VHIS pin (hkVhisGrace), Bowtie’s price pin (hkOldPrice) and the parent’s side of the life tables, never a second copy');
  ok(/which is not a guarantee/.test(fig('btKidCi').en) && /唔係保證/.test(fig('btKidCi').zh) && /anything above is not guaranteed/.test(fig('hsbcKidEdu').en) && /都唔保證/.test(fig('hsbcKidEdu').zh), 'step 25 says which part of a child’s policy is not guaranteed, EN + 繁中');
  ok(market.slice(0, 4).every(k => /An example, never a recommendation/.test(fig(R[k].src).en) && /唔係推介/.test(fig(R[k].src).zh)) && /A seller’s reasons/.test(fig('clKid').en) && /賣家講嘅理由/.test(fig('clKid').zh), 'step 25 market figures say they are examples or a seller’s reasons');
  ok(['fhs.gov.hk', 'dh.gov.hk'].every(h => D.hostAllowed('https://www.' + h + '/x', 'official') && !D.hostAllowed('https://www.' + h + '/x', 'market') && !D.hostAllowed('https://www.' + h + '.example/x', 'official')), 'step 25 hosts: the Department of Health official only');
  ok([['How much cover does a family need?', 'What public cover already gives', 'What does a lapse cost?', 'Bonuses promised and paid', 'Insurance and tax', 'Moving with a policy'], ['一個家庭需要幾多保額？', '公共保障本身已經俾到啲乜', '斷供要蝕幾多？', '紅利承諾同實際派發', '保險同稅', '帶住保單搬屋']].every((ts, i) => { const t = i ? d.zh : d.en, all = t.body.concat(t.deeper).join(); return ts.every(x => all.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }), 'step 25 points to the how-much, public-cover, lapse, bonuses, tax and moving dissections by titles that exist');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 25 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['Yaari', 'Heckman'].every(g => t.deeper.join().includes(g))), 'step 25 names the studies it leans on, EN + 繁中');
  ok(/^Cover the earners first/.test(d.en.gist) && /^Cover the earners first/.test(d.en.body[0]) && /^先保賺錢嗰個/.test(d.zh.gist) && /^先保賺錢嗰個/.test(d.zh.body[0]), 'step 25 opens with the earners first, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/A savings plan is not a promise of school fees/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /儲蓄計劃唔等於保證有學費/.test(zh) && /金額(年年)?會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 25 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 26: when a marriage ends, one owner (REAL_DATA) ------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-a-marriage-ends'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 26 dissection when-a-marriage-ends is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const market = ['hkSplitHsbc', 'hkSplitBowtie', 'caSplitPm'];
  const keys = ['hkSplitCount', 'hkSplitTrust', 'hkSplitWill', 'hkSplitCourt', 'hkSplitReply', 'hkSplitMpf', 'hkSplitHsbc', 'hkSplitBowtie', 'abSplitCount', 'abSplitName', 'abSplitWill', 'abSplitProp', 'abSplitWork', 'abSplitHealth', 'caSplitCredit', 'caSplitSurv', 'caSplitSupport', 'caSplitChild', 'caSplitStatus', 'caSplitPm'];
  ok(d.sources.length === keys.length && keys.every(k => { const want = market.includes(k) ? 'market' : 'official'; return d.sources.some(x => x.id === R[k].src && x.kind === want) && d.figures.filter(f => f.src === R[k].src && f.label === want).length === 1; }), 'step 26: every source has one block and one figure; insurers’ own terms are market, the rest official');
  keys.forEach(k => ok(both(fig(R[k].src), Object.values(R[k].quotes || {})), 'step 26 ' + k + ': the quoted words in both languages == block'));
  const H = R.hkSplitCount, A = R.abSplitCount, C = R.caSplitCredit;
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    csdDiv: [[n(H.decrees), n(H.decrees)], [n(H.was), n(H.was)], ['in ' + H.year, H.year + ' 年'], ['in ' + H.wasYear, H.wasYear + ' 年']], scDiv: [[n(A.divorces), n(A.divorces)], [n(A.was), n(A.was)], ['in ' + A.year, A.year + ' 年'], ['in ' + A.wasYear, A.wasYear + ' 年']],
    abFpa: [['within ' + R.abSplitProp.years + ' years of the divorce judgment', '離婚判決之後 ' + R.abSplitProp.years + ' 年內']], abGovPlan: [['within ' + R.abSplitWork.days + ' days', R.abSplitWork.days + ' 日內']],
    cppSplit: [['at least ' + C.liveMonths + ' months lived together', '一齊住滿 ' + C.liveMonths + ' 個月'], [C.apartMonths + ' months apart', '分開住滿 ' + C.apartMonths + ' 個月'], ['within ' + C.deathMonths + ' months', C.deathMonths + ' 個月內']],
    cppSurv: [['January ' + R.caSplitSurv.from + ' or later', R.caSplitSurv.from + ' 年 1 月或之後']], craMarital: [['more than ' + R.caSplitStatus.days + ' days', '超過 ' + R.caSplitStatus.days + ' 日']], pmEx: [[R.caSplitPm.days + '-day', R.caSplitPm.days + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !fig(id).en.includes(en) || !fig(id).zh.includes(zh)); ok(!miss.length, 'step 26 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(H.decrees < H.was && A.divorces < A.was && /latest year/.test(fig('scDiv').en) && /pandemic/.test(fig('scDiv').en) && /最新一年/.test(fig('scDiv').zh) && /疫情/.test(fig('scDiv').zh), 'step 26: both counts fell, and Alberta’s says it is an old, pandemic year');
  ok(!('md5' in R.abSplitName) && !('md5' in R.abSplitWork) && !('version' in R.hkSplitTrust) && !('olderPct' in R.caSplitSurv), 'step 26 reuses the Insurance Act, staff handbook and Cap. 182 pins and the survivor’s pension amounts, never a second copy');
  ok(['hkCap192', 'hkCap485'].every(id => /OpenInsurance’s reading/.test(fig(id).en) && /OpenInsurance[^。]*理解/.test(fig(id).zh)), 'step 26: our own conclusions from a law are called OpenInsurance’s reading, EN + 繁中');
  ok(['hkCap182', 'hkCap192', 'abFpa', 'caDivAct'].every(id => /[Aa]sk a lawyer|question for your lawyer/.test(fig(id).en) && /問律師/.test(fig(id).zh)), 'step 26: where the law is silent the figure sends the family to a lawyer, EN + 繁中');
  ok(['abWsa', 'abFpa'].every(id => /archived copy, current to/.test(fig(id).en) && /存檔版本/.test(fig(id).zh)), 'step 26: laws read in an archived copy say so, with the date');
  ok(market.every(k => /An example, never a recommendation/.test(fig(R[k].src).en) && /唔係推介/.test(fig(R[k].src).zh)) && /one employer’s plan/.test(fig('abGovPlan').en) && /其中一個僱主/.test(fig('abGovPlan').zh), 'step 26 market figures say they are examples; the staff plan is one employer’s');
  ok(D.hostAllowed('https://www.elegislation.gov.hk/hk/cap192', 'official') && !D.hostAllowed('https://www.hsbc.com.hk/x', 'official'), 'step 26: laws are official, a bank’s guide never is');
  ok([['Finding and claiming a policy after a death', 'How much cover does a family need?', 'Cover through work', 'Cover for a child', 'What public cover already gives', 'What does a lapse cost?'], ['有人過身之後：點樣搵保單同索償', '一個家庭需要幾多保額？', '公司提供嘅保障', '仔女嘅保障', '公共保障本身已經俾到啲乜', '斷供要蝕幾多？']].every((ts, i) => { const t = i ? d.zh : d.en, all = t.body.concat(t.deeper).join(); return ts.every(x => all.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }), 'step 26 points to the claiming, how-much, work, child, public-cover and lapse dissections by titles that exist');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 26 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['Becker', 'Landes', 'Michael', 'Lundberg', 'Pollak'].every(g => t.deeper.join().includes(g))), 'step 26 names the studies it leans on, EN + 繁中');
  ok(/^Divorce does not tidy up your insurance/.test(d.en.gist) && /^Divorce does not tidy up your insurance/.test(d.en.body[0]) && /^離婚唔會自動幫你執好啲保單/.test(d.zh.gist) && /^離婚唔會自動幫你執好啲保單/.test(d.zh.body[0]), 'step 26 opens with the point: divorce does not tidy up the policies, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/[Cc]heck every named beneficiary in writing/.test(en) && /Do not cancel cover before the replacement has started/.test(en) && /Court orders come first/.test(en) && /ask a lawyer/.test(en) && /Education, never advice/.test(en) && /逐份保單書面核對受益人/.test(zh) && /新保障未開始之前，唔好取消舊保障/.test(zh) && /法庭命令行先/.test(zh) && /問律師/.test(zh) && /教育，唔係建議/.test(zh), 'step 26 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 27: when you work for yourself, one owner (REAL_DATA) ------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-work-for-yourself'), n = v => v.toLocaleString('en-US'), c2 = v => v.toLocaleString('en-US', { minimumFractionDigits: 2 });
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 27 dissection when-you-work-for-yourself is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const market = ['hkOwnMsig', 'caOwnPa', 'caOwnCl'];
  const keys = ['hkOwnCount', 'hkOwnStatus', 'hkOwnInjury', 'hkOwnPlatform', 'hkOwnEnrol', 'hkOwnMpf', 'hkOwnMsig', 'abOwnCount', 'caOwnCover', 'abOwnWcb', 'abOwnWcbPay', 'caOwnEi', 'caOwnEiOut', 'caOwnEiRate', 'caOwnEiCount', 'caOwnCpp', 'caOwnDis', 'caOwnPa', 'caOwnCl'];
  ok(d.sources.length === keys.length && keys.every(k => { const want = market.includes(k) ? 'market' : 'official'; return d.sources.some(x => x.id === R[k].src && x.kind === want) && d.figures.filter(f => f.src === R[k].src && f.label === want).length === 1; }), 'step 27: every source has one block and one figure; insurers and the broker are market, the rest official');
  const quoted = { hkOwnEnrol: ['days'], abOwnWcb: ['not'] }; // the other words of these two are re-read live but paraphrased on the page
  keys.forEach(k => ok(both(fig(R[k].src), Object.keys(R[k].quotes || {}).filter(q => !quoted[k] || quoted[k].includes(q)).map(q => R[k].quotes[q])), 'step 27 ' + k + ': the quoted words in both languages == block'));
  const H = R.hkOwnCount, A = R.abOwnCount, M = R.hkOwnMpf, W = R.abOwnWcb, P = R.abOwnWcbPay, E = R.caOwnEi, T = R.caOwnEiRate, C = R.caOwnCpp, V = R.caOwnCover, B = R.caPubEiAmt;
  const share = x => D.per100(x.self, x.all, 1).toFixed(1) + '%', weekly = /for 2027 is \$(\d+)/.exec(B.quotes.max)[1];
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    csdOwn: [[n(H.self) + ' people', n(H.self) + ' 人'], [n(H.all), n(H.all)], [share(H), share(H)], ['In ' + H.wasYear + ' it was ' + n(H.was), H.wasYear + ' 年係 ' + n(H.was)], ['in ' + H.year, H.year + ' 年'], ['computed by OpenInsurance', '由 OpenInsurance 計算']],
    scClass: [[n(A.self) + ' people', n(A.self) + ' 人'], [n(A.all), n(A.all)], [share(A), share(A)], ['in ' + A.year, A.year + ' 年'], ['computed by OpenInsurance', '由 OpenInsurance 計算']],
    mpfaOwnIn: [['aged ' + R.hkOwnEnrol.from + ' to ' + R.hkOwnEnrol.to, R.hkOwnEnrol.from + ' 至 ' + R.hkOwnEnrol.to + ' 歲'], [R.hkOwnEnrol.days + ' days', R.hkOwnEnrol.days + ' 日內']],
    mpfaOwnPay: [[M.pct + '% of your relevant income', '有關入息嘅 ' + M.pct + '%'], ['Below HK$' + n(M.minMonth), '低過 HK$' + n(M.minMonth)], ['above HK$' + n(M.maxMonth), '超過 HK$' + n(M.maxMonth)], ['HK$' + n(M.maxMonth * M.pct / 100) + ' a month (computed by OpenInsurance)', '每月 HK$' + n(M.maxMonth * M.pct / 100) + '（由 OpenInsurance 計算）']],
    scWork: [[R.caWorkCover.selfHealthPct + '%', R.caWorkCover.selfHealthPct + '%'], [V.dentalPct + '% had dental', V.dentalPct + '% 有牙科'], [V.disabilityPct + '% had disability', V.disabilityPct + '% 有傷殘'], [R.caWorkCover.disabilityPct + '%', R.caWorkCover.disabilityPct + '%']],
    wcbOwn: [['For ' + W.year, W.year + ' 年'], ['C$' + n(W.min) + ' to C$' + n(W.max), 'C$' + n(W.min) + ' 至 C$' + n(W.max)], ['C$' + W.premium, 'C$' + W.premium]],
    wcbFact: [['in ' + P.year, P.year + ' 年'], ['C$' + c2(P.minWeek) + ' a week at the lowest', '最低保額每星期大約 C$' + c2(P.minWeek)], ['C$' + c2(P.maxWeek) + ' at the highest', '最高大約 C$' + c2(P.maxWeek)]],
    eiOwn: [['at least ' + E.months + ' months', '滿 ' + E.months + ' 個月'], ['more than ' + E.dropPct + '%', '超過 ' + E.dropPct + '%'], ['C$' + n(E.earned) + ' net in ' + E.earnedYear, E.earnedYear + ' 年淨收入要有最少 C$' + n(E.earned)]],
    eiOwnOut: [['within ' + R.caOwnEiOut.days + ' days', R.caOwnEiOut.days + ' 日內']],
    eiRates: [['in ' + T.year, T.year + ' 年'], ['C$' + T.per100 + ' for every C$100', '每賺 C$100 俾 C$' + T.per100], ['C$' + c2(T.max) + ' a year', '一年最多 C$' + c2(T.max)], ['at least C$' + n(T.earned), '最少 C$' + n(T.earned)], ['C$' + weekly + ' a week', '每星期最多賠 C$' + weekly], [B.weeks + ' weeks', B.weeks + ' 個星期']],
    eiMar: [[n(R.caOwnEiCount.registered), n(R.caOwnEiCount.registered)], [n(R.caOwnEiCount.joined) + ' joined', '新加入 ' + n(R.caOwnEiCount.joined)], [R.caOwnEiCount.year, R.caOwnEiCount.year], ['about ' + V.selfMillions + ' million', '大約有 ' + V.selfMillions * 100 + ' 萬人'], ['rough scale', '大概比例']],
    cppRates: [['in ' + C.year, C.year + ' 年'], [C.eachPct + '% twice', C.eachPct + '% 乘二'], ['C$' + n(C.exempt) + ' and C$' + n(C.ceiling), 'C$' + n(C.exempt) + ' 至 C$' + n(C.ceiling)], ['C$' + n(C.max) + ' a year', '一年最多 C$' + n(C.max)], ['C$' + n(C.employeeMax) + ' for an employee', '僱員就係 C$' + n(C.employeeMax)]],
    fcacDis: [['between ' + R.caOwnDis.lowPct + '% and ' + R.caOwnDis.highPct + '%', R.caOwnDis.lowPct + '% 至 ' + R.caOwnDis.highPct + '%']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !fig(id).en.includes(en) || !fig(id).zh.includes(zh)); ok(!miss.length, 'step 27 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(C.max === 2 * C.employeeMax && Math.abs((C.ceiling - C.exempt) * 2 * C.eachPct / 100 - C.max) < 0.01, 'step 27: the self-employed CPP maximum is both shares of the 2027 rate on the 2027 earnings');
  ok(!('selfHealthPct' in V) && !('weeks' in T) && !('weekly' in T), 'step 27 reuses the work-cover and EI blocks, never a second copy');
  ok(/employs? nobody/.test(fig('csdOwn').en) && /冇請人/.test(fig('csdOwn').zh) && /not the same measure/.test(fig('scClass').en) && /唔係同一種計法/.test(fig('scClass').zh), 'step 27: the two counts say they measure different things, EN + 繁中');
  ok(/bill/.test(fig('platBill').en) && /no page saying it had passed/.test(fig('platBill').en) && /do not count on it yet/.test(fig('platBill').en) && /草案/.test(fig('platBill').zh) && /未好當有/.test(fig('platBill').zh), 'step 27: the platform workers’ bill is a bill, not a right, EN + 繁中');
  ok(['scWork', 'eiMar'].every(id => /not split out/.test(fig(id).en) && /冇分開 Alberta/.test(fig(id).zh)) || (/does not split out Alberta/.test(fig('scWork').en) && /Alberta is not split out/.test(fig('eiMar').en)), 'step 27: national figures say they do not split out Alberta');
  ok(market.every(k => /An example, never a recommendation/.test(fig(R[k].src).en) && /唔係推介/.test(fig(R[k].src).zh)), 'step 27 market figures say they are examples');
  ok(D.hostAllowed('https://www.wcb.ab.ca/x', 'official') && !D.hostAllowed('https://www.policyadvisor.com/x', 'official') && !D.hostAllowed('https://www.msig.com.hk/x', 'official'), 'step 27: WCB-Alberta is official, a broker or an insurer never is');
  ok([['How much cover does a family need?', 'Cover through work', 'What public cover already gives', 'Insurance and tax', 'Keeping cover when money is tight'], ['一個家庭需要幾多保額？', '公司提供嘅保障', '公共保障本身已經俾到啲乜', '保險同稅', '手頭緊']].every((ts, i) => { const t = i ? d.zh : d.en, all = t.body.concat(t.deeper).join(); return ts.every(x => all.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }), 'step 27 points to the how-much, work, public-cover, tax and money-is-tight dissections by titles that exist');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 27 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['Frank Knight', 'Rothschild', 'Stiglitz'].every(g => t.deeper.join().includes(g))), 'step 27 names the studies it leans on, EN + 繁中');
  ok(/^Nobody arranges cover for you/.test(d.en.gist) && /^Nobody arranges cover for you/.test(d.en.body[0]) && /^自己做老闆，冇人會幫你安排保障/.test(d.zh.gist) && /^自己做老闆，冇人會幫你安排保障/.test(d.zh.body[0]), 'step 27 opens with the point: nobody arranges cover for you, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/[Cc]heck whether the law sees you as an employee/.test(en) && /Do not leave a job’s cover before the replacement has started/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /查清楚法律當唔當你係僱員/.test(zh) && /新保障未開始之前，唔好離開份工嘅保障/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 27 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 28: when you take a mortgage, one owner (REAL_DATA) --------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-take-a-mortgage'), n = v => v.toLocaleString('en-US'), c2 = v => v.toLocaleString('en-US', { minimumFractionDigits: 2 });
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 28 dissection when-you-take-a-mortgage is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const market = ['hkMortBank', 'hkMortPlan', 'caMortTd', 'caPrice'];
  const keys = ['hkMortCount', 'hkMortMip', 'hkMortCode', 'hkMortLaw', 'hkMortBank', 'hkMortPlan', 'abMortCount', 'caMortMli', 'caMortOpt', 'caMortHealth', 'caMortTied', 'caMortRelief', 'abMortEstate', 'caMortTd', 'caPrice'];
  ok(d.sources.length === keys.length && keys.every(k => { const want = market.includes(k) ? 'market' : 'official'; return d.sources.some(x => x.id === R[k].src && x.kind === want) && d.figures.filter(f => f.src === R[k].src && f.label === want).length === 1; }), 'step 28: every source has one block and one figure; a bank or insurer on its own plan is market, the rest official');
  keys.forEach(k => ok(both(fig(R[k].src), Object.values(R[k].quotes || {})), 'step 28 ' + k + ': the quoted words in both languages == block'));
  const H = R.hkMortCount, A = R.abMortCount, P = R.hkMortPlan, T = R.caMortTd, C = R.caPrice, share = x => D.per100(x.withLoan, x.owners, 1).toFixed(1) + '%', bank = age => 'C$' + c2(D.bankLoanPrice(500000, T.rate[age], T.bands));
  ok(D.bankLoanPrice(T.sample.loan, T.rate[T.sample.age], T.bands) === T.sample.month && D.bankLoanPrice(0, 0.3, T.bands) === 0 && D.bankLoanPrice(150000, 0.3, T.bands) === 45, 'step 28: bankLoanPrice gives TD’s own printed sample (C$700,000 at 34 = C$80.85), nothing on no loan, the full rate on the first band');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    lcqOwn: [[n(H.withLoan) + ' of the ' + n(H.owners) + ' households', n(H.owners) + ' 個住自己物業'], [n(H.withLoan), '有 ' + n(H.withLoan) + ' 個'], ['in ' + H.year, H.year + ' 年'], ['about ' + share(H), '約 ' + share(H)], ['computed by OpenInsurance', '由 OpenInsurance 計算']],
    scMort: [[n(A.withLoan) + ' of ' + n(A.owners) + ' owner households', n(A.owners) + ' 個自置居所家庭'], [n(A.withLoan), '有 ' + n(A.withLoan) + ' 個'], ['the ' + A.year + ' census', A.year + ' 年人口普查'], ['about ' + share(A), '約 ' + share(A)], ['computed by OpenInsurance', '由 OpenInsurance 計算']],
    hkmaMort: [[R.hkMortMip.maxLtvPct + '% of the home’s value', '樓價嘅 ' + R.hkMortMip.maxLtvPct + '%']],
    hsbcMortDeath: [['up to ' + R.hkMortBank.months + ' months', '最多 ' + R.hkMortBank.months + ' 個月']],
    hsbcMpp: [['ages ' + P.from + ' to ' + P.to, P.from + ' 至 ' + P.to + ' 歲'], ['charged ' + P.assumedPct + '% interest', '收 ' + P.assumedPct + '% 利息']],
    cmhcMli: [['less than ' + R.caMortMli.downPct + '%', '少過 ' + R.caMortMli.downPct + '%']],
    tdMort: [['up to C$' + n(T.max), '最多 C$' + n(T.max)]],
    policyme: [[bank('41-45') + ' a month if you apply at 41 to 45', '41 至 45 歲申請每月 ' + bank('41-45')], [bank('31-35') + ' at 31 to 35', '31 至 35 歲 ' + bank('31-35')], ['C$' + c2(C.m[1]) + ' for men and C$' + c2(C.f[1]) + ' for women at 40 to 44', '40 至 44 歲男 C$' + c2(C.m[1]) + '、女 C$' + c2(C.f[1])], ['C$' + c2(C.m[0]) + ' and C$' + c2(C.f[0]) + ' at 30 to 34', '30 至 34 歲男 C$' + c2(C.m[0]) + '、女 C$' + c2(C.f[0])], ['Not like for like', '兩樣唔係同一種嘢'], ['computed by OpenInsurance', '由 OpenInsurance']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !fig(id).en.includes(en) || !fig(id).zh.includes(zh)); ok(!miss.length, 'step 28 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(H.withLoan < H.owners && A.withLoan < A.owners && !Object.keys(R).some(k => /^(hk|ab|ca)Mort/.test(k) && ('m' in R[k] || 'f' in R[k])), 'step 28: a count never passes its total, and term prices are reused from caPrice, never copied');
  ok(/not life cover for the family/.test(fig('hkmaMort').en) && /唔係屋企人嘅人壽保障/.test(fig('hkmaMort').zh) && /pays nothing to your family/.test(fig('cmhcMli').en) && /唔會賠錢俾你屋企人/.test(fig('cmhcMli').zh), 'step 28: both places’ mortgage insurance is said to protect the lender, not the family, EN + 繁中');
  ok(/voluntary, endorsed by the HKMA/.test(fig('bankCode').en) && /自願遵守，金管局認可/.test(fig('bankCode').zh) && /says nothing about life insurance/.test(fig('bankCode').en) && /冇提過人壽保險/.test(fig('bankCode').zh), 'step 28: the banks’ code is voluntary and silent on life insurance, EN + 繁中');
  ok(market.every(k => /An example, never a recommendation/.test(fig(R[k].src).en) && /唔係推介/.test(fig(R[k].src).zh)), 'step 28 market figures say they are examples');
  ok(D.hostAllowed('https://www.cmhc-schl.gc.ca/x', 'official') && !D.hostAllowed('https://www.td.com/x', 'official') && !D.hostAllowed('https://www.hsbc.com.hk/x', 'official'), 'step 28: CMHC is official, a bank never is');
  ok([['How much cover does a family need?', 'Passing a life on: insurance and legacy', 'When you work for yourself', 'Keeping cover when money is tight'], ['一個家庭需要幾多保額？', '保險點樣做傳承？', '自己做老闆嗰陣', '手頭緊']].every((ts, i) => { const t = i ? d.zh : d.en, all = t.body.concat(t.deeper).join(); return ts.every(x => all.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }) && [d.en, d.zh].every(t => /OpenLaw/.test(t.deeper.join())), 'step 28 points to the how-much, legacy, work-for-yourself and money-is-tight dissections by titles that exist, and to OpenLaw');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 28 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['John Campbell', 'João Cocco', 'Yaari'].every(g => t.deeper.join().includes(g))), 'step 28 names the studies it leans on, EN + 繁中');
  ok(/^A mortgage does not end when the earner dies or falls ill/.test(d.en.gist) && /^A mortgage does not end when the earner dies or falls ill/.test(d.en.body[0]) && /^搵錢嗰個過身或者病倒，筆按揭唔會跟住完/.test(d.zh.gist) && /^搵錢嗰個過身或者病倒，筆按揭唔會跟住完/.test(d.zh.body[0]), 'step 28 opens with the point: the mortgage does not end, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/[Cc]heck whom the policy pays/.test(en) && /Do not cancel old cover before the replacement has started/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /睇清楚份保單賠俾邊個/.test(zh) && /新保障未開始之前，唔好取消舊保障/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 28 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 29: when you stop working, one owner (REAL_DATA) --------------
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-stop-working'), n = v => v.toLocaleString('en-US'), c2 = v => 'C$' + v.toLocaleString('en-US', { minimumFractionDigits: 2 });
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 29 dissection when-you-stop-working is published, Hong Kong + Alberta, checked 2026-12-25');
  const fig = s => d.figures.find(f => f.src === s), both = (f, xs) => !!f && xs.every(x => f.en.includes(x) && f.zh.includes(x));
  const market = ['hkWorkAiaExec', 'hkOldPrice', 'hkOldLife', 'caOldTerm'];
  const own = ['hkStopCount', 'hkStopMpf', 'hkStopEarly', 'hkStopLsp', 'hkStopAnnuity', 'abStopCount', 'caStopCpp', 'caStopPay', 'caStopWork', 'caStopOas', 'abStopDrug', 'caStopLife'], reused = ['hkWorkAiaExec', 'hkOldRenew', 'hkOldPrice', 'hkOldLife', 'hkOldAmt', 'caOldOas', 'abOldCover', 'abGov', 'caOldTerm'];
  const keys = own.concat(reused);
  ok(d.sources.length === keys.length && keys.every(k => { const want = market.includes(k) ? 'market' : 'official'; return d.sources.some(x => x.id === R[k].src && x.kind === want) && d.figures.filter(f => f.src === R[k].src && f.label === want).length === 1; }), 'step 29: every source has one block and one figure; an insurer on its own plan is market, the rest official');
  own.forEach(k => ok(both(fig(R[k].src), Object.values(R[k].quotes || {})), 'step 29 ' + k + ': the quoted words in both languages == block'));
  const H = R.hkStopCount, A = R.abStopCount, P = R.hkOldPrice, W = R.caStopCpp, O = R.caStopOas, G = R.caOldOas, N = R.abStopDrug, Y = R.hkStopAnnuity, B = R.hkOldAmt;
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    csdOld: [[n(H.force) + ' people aged 65 or over', '有 ' + n(H.force) + ' 人'], ['in ' + H.year + ', ' + H.pct + '%', H.year + ' 年'], [H.pct + '%', H.pct + '%'], ['In ' + H.wasYear + ' it was ' + n(H.was) + ', or ' + H.wasPct + '%', H.wasYear + ' 年係 ' + n(H.was) + ' 人，即 ' + H.wasPct + '%']],
    scOld: [[n(A.force) + ' people aged 65 or over', '有 ' + n(A.force) + ' 人'], ['in ' + A.year + ', ' + A.pct + '%', A.year + ' 年'], [A.pct + '%', A.pct + '%'], ['In ' + A.wasYear + ' it was ' + n(A.was) + ', or ' + A.wasPct + '%', A.wasYear + ' 年係 ' + n(A.was) + ' 人，即 ' + A.wasPct + '%']],
    mpfaRetire: [['the MPF at ' + R.hkStopMpf.age, R.hkStopMpf.age + ' 歲嘅強積金'], ['first four', '頭 ' + R.hkStopMpf.freeTimes + ' 次']],
    mpfaEarly: [['the MPF from ' + R.hkStopEarly.age, R.hkStopEarly.age + ' 歲起攞強積金'], ['can be prosecuted', '可以被檢控']],
    ldLsp: [['at least ' + R.hkStopLsp.years + ' years', '滿 ' + R.hkStopLsp.years + ' 年'], ['within ' + R.hkStopLsp.days + ' days', R.hkStopLsp.days + ' 日內'], ['aged ' + R.hkStopLsp.age, R.hkStopLsp.age + ' 歲或以上']],
    aiaExec: [['aged ' + R.hkWorkAiaExec.maxAge + ' or below', R.hkWorkAiaExec.maxAge + ' 歲或以下']],
    vhisTpl: [['up to the age of ' + R.hkOldRenew.toAge, '直至 ' + R.hkOldRenew.toAge + ' 歲']],
    btVhisStd: [['men HK$' + n(P.men[0]) + ' at ' + P.ages[0] + ', HK$' + n(P.men[1]) + ' at ' + P.ages[1] + ' and HK$' + n(P.men[2]) + ' at ' + P.ages[2], P.ages.map((a, i) => a + ' 歲 HK$' + n(P.men[i])).join('、')], ['women HK$' + P.women[0] + ', HK$' + P.women[1] + ' and HK$' + P.women[2], '女分別係 HK$' + P.women[0] + '、HK$' + P.women[1] + ' 同 HK$' + P.women[2]]],
    btSenior: [[R.hkOldLife.term + ' years old', '最高投保年齡係 ' + R.hkOldLife.term + ' 歲'], ['up to ' + R.hkOldLife.whole, '收到 ' + R.hkOldLife.whole + ' 歲']],
    swdSsaAmt: [['HK$' + n(B.oala) + ' from ' + R.hkOldAllow.oala, R.hkOldAllow.oala + ' 歲起 HK$' + n(B.oala)], ['HK$' + n(B.oaa) + ' from ' + R.hkOldAllow.oaa, R.hkOldAllow.oaa + ' 歲起 HK$' + n(B.oaa)]],
    ifecAnn: [['aged ' + Y.age + ' or above', Y.age + ' 歲或以上'], ['HK$' + n(Y.min) + ' to HK$' + n(Y.max), 'HK$' + n(Y.min) + ' 至 HK$' + n(Y.max)], [Y.backPct + '%', Y.backPct + '%'], ['dated 2022', '2022 年']],
    cppWhen: [['from ' + W.from + ' to ' + W.to, W.from + ' 至 ' + W.to + ' 歲'], [W.downPct + '% less for each month before ' + W.usual, '每早一個月少 ' + W.downPct + '%'], ['up to ' + W.downMax + '% less at ' + W.from, '最多少 ' + W.downMax + '%'], ['adds ' + W.upPct + '%', '每遲一個月多 ' + W.upPct + '%'], ['up to ' + W.upMax + '% more at ' + W.to, W.to + ' 歲最多多 ' + W.upMax + '%']],
    cppAmt: [[c2(R.caStopPay.avg) + ' a month on average', '平均每月 ' + c2(R.caStopPay.avg)], ['at most ' + c2(R.caStopPay.max), '最多 ' + c2(R.caStopPay.max)]],
    cppElig: [['die before ' + R.caStopWork.age, R.caStopWork.age + ' 歲之前過身']],
    oasWhen: [['from ' + O.from + ', or as late as ' + O.to + ' for ' + O.upPct + '% more', O.from + ' 歲起，最遲可以等到 ' + O.to + ' 歲，每遲一個月多 ' + O.upPct + '%'], ['up to ' + O.upMax + '%', '最多多 ' + O.upMax + '%'], ['C$' + n(O.taxOver) + ' (' + O.taxYear + ')', 'C$' + n(O.taxOver) + '（' + O.taxYear + ' 年）']],
    caOas: [['up to ' + c2(G.oas65) + ' a month from 65', '65 歲起每月最多 ' + c2(G.oas65)], [c2(G.oas75) + ' from 75', '75 歲起 ' + c2(G.oas75)], ['up to ' + c2(G.gis), '最多 ' + c2(G.gis)], ['under C$' + n(G.gisIncome), '少過 C$' + n(G.gisIncome)], ['Fewer than ' + G.fullYears, '住唔夠 ' + G.fullYears + ' 年']],
    abNonGroup: [[c2(N.single) + ' a month for one person', '一個人每月 ' + c2(N.single)], [c2(N.family) + ' for a family', '一個家庭 ' + c2(N.family)], ['residents under ' + N.under, N.under + ' 歲以下居民'], ['within ' + N.days + ' days', N.days + ' 日內']],
    abSeniors: [['from ' + R.abOldCover.age, R.abOldCover.age + ' 歲起'], [R.abOldCover.copayPct + '% of a prescription, up to C$' + R.abOldCover.copayMax, '自付 ' + R.abOldCover.copayPct + '%，大多數情況最多 C$' + R.abOldCover.copayMax]],
    abGovPlan: [['aged ' + R.abGov.maxAge + ' or younger', R.abGov.maxAge + ' 歲或以下'], ['within ' + R.abGov.days + ' days', R.abGov.days + ' 日內']],
    pmTerm: [['sold up to ' + R.caOldTerm.issueTo, '最多 ' + R.caOldTerm.issueTo + ' 歲可以投保'], ['until ' + R.caOldTerm.renewTo, '續保到 ' + R.caOldTerm.renewTo + ' 歲'], ['until about ' + R.caOldTerm.convertTo, '大約 ' + R.caOldTerm.convertTo + ' 歲之前']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !fig(id).en.includes(en) || !fig(id).zh.includes(zh)); ok(!miss.length, 'step 29 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(Object.keys(want).length === keys.length - 1 && !want.fcacLife, 'step 29: every figure but the FCAC’s (words only) has its numbers checked');
  ok(Math.round((W.usual - W.from) * 12 * W.downPct) === W.downMax && Math.round((W.to - W.usual) * 12 * W.upPct) === W.upMax && Math.round((O.to - O.from) * 12 * O.upPct) === O.upMax, 'step 29: the monthly pension steps add up to the printed limits (36%, 42%, 36%)');
  ok(!own.some(k => ['men', 'women', 'oas65', 'gis', 'oala', 'copayPct', 'issueTo'].some(x => x in R[k])), 'step 29: prices, allowances and entry ages are reused from their owners, never copied');
  ok(/more people, but a smaller share/.test(fig('scOld').en) && /人數多咗，比例就細咗/.test(fig('scOld').zh) && A.force > A.was && A.pct < A.wasPct && /two surveys are not identical/.test(fig('scOld').en) && /唔係完全一樣/.test(fig('scOld').zh), 'step 29: Alberta’s count rose while the share fell, and the two surveys are said not to be identical, EN + 繁中');
  ok(market.every(k => /An example, never a recommendation/.test(fig(R[k].src).en) && /唔係推介/.test(fig(R[k].src).zh)), 'step 29 market figures say they are examples');
  ok(D.hostAllowed('https://www.ifec.org.hk/x', 'official') && !D.hostAllowed('https://ifec.org.hk.example/x', 'official') && !D.hostAllowed('https://www.policyme.com/x', 'official'), 'step 29: the IFEC is official, a seller never is');
  ok([['Cover through work', 'How much cover does a family need?', 'When you take a mortgage', 'When parents grow old', 'Keeping cover when money is tight', 'What public cover already gives'], ['公司提供嘅保障', '一個家庭需要幾多保額？', '借錢買樓嗰陣', '父母年紀大', '手頭緊', '公共保障本身已經俾到啲乜']].every((ts, i) => { const t = i ? d.zh : d.en, all = t.body.concat(t.deeper).join(); return ts.every(x => all.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }) && [d.en, d.zh].every(t => /OpenLaw/.test(t.deeper.join())), 'step 29 points to six dissections by titles that exist, and to OpenLaw');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 29 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['Franco Modigliani', 'Richard Brumberg', 'Menahem Yaari', 'Thomas Davidoff', 'Jeffrey Brown', 'Peter Diamond'].every(g => t.deeper.join().includes(g))), 'step 29 names the studies it leans on, EN + 繁中');
  ok(/^When the pay stops, cover through work usually stops too/.test(d.en.gist) && /^When the pay stops, cover through work usually stops too/.test(d.en.body[0]) && /^份糧停咗，公司嗰份保障通常都會跟住停/.test(d.zh.gist) && /^份糧停咗，公司嗰份保障通常都會跟住停/.test(d.zh.body[0]), 'step 29 opens with the point: cover through work stops with the pay, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Ask what ends on the last day of work/.test(en) && /Do not cancel old cover before the replacement has started/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /返工最後一日有啲乜會完/.test(zh) && /新保障未開始之前，唔好取消舊保障/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 29 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 30: when you already have an illness, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-already-have-an-illness'), n = v => v.toLocaleString('en-US'), c2 = v => 'C$' + v.toFixed(2);
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 30 dissection when-you-already-have-an-illness is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const market = ['hkWorkAiaStep', 'hkIllYf', 'caWorkCl', 'caIllPm'];
  const own = ['hkIllCount', 'hkIllRules', 'hkIllPool', 'hkIllLaw', 'hkIllGene', 'hkIllYf', 'abIllCount', 'abIllAct', 'caIllGene', 'abIllDrug', 'caIllPm'], reused = ['icb', 'hkWorkAiaStep', 'hkPubFees', 'abPubHealth', 'caWorkCl', 'abStopDrug'];
  const srcs = [...new Set(own.concat(reused).map(k => R[k].src))];
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s)) && own.concat(reused).every(k => { const l = market.includes(k) ? 'market' : 'official'; return figs(R[k].src).length > 0 && figs(R[k].src).every(f => f.label === l); }), 'step 30: every source has a block and a figure; an insurer or seller on its own plan is market, the rest official');
  own.concat(['hkWorkAiaStep', 'caWorkCl', 'abStopDrug']).forEach(k => ok(Object.values(R[k].quotes || {}).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 30 ' + k + ': the quoted words in both languages == block'));
  const H = R.hkIllCount, A = R.abIllCount, V = R.hkIllRules, Y = R.hkIllYf, G = R.hkIllGene, C = R.caIllGene, P = R.caIllPm, F = R.hkPubFees, I = R.icb, N = R.abStopDrug, y = R.abIllAct.years;
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    chpHbs: [[H.year + ' survey, ' + H.anyPct + '% of people aged ' + H.from + ' or above', H.year + ' 年嘅調查，' + H.from + ' 歲或以上嘅人有 ' + H.anyPct + '%'], ['High blood pressure: ' + H.bpPct + '%', '高血壓 ' + H.bpPct + '%'], ['Diabetes: ' + H.dmPct + '%', '糖尿病 ' + H.dmPct + '%']],
    vhisTpl: [['nothing is paid in policy year 1, ' + V.backPct[1] + '% in year 2, ' + V.backPct[2] + '% in year 3, and full cover from year ' + V.fullFrom, '第 1 個保單年度唔賠，第 2 年賠 ' + V.backPct[1] + '%，第 3 年賠 ' + V.backPct[2] + '%，第 ' + V.fullFrom + ' 年起全數保障']],
    icbAr: [['of ' + I.closed + ' claim complaints', '完結咗 ' + I.closed + ' 宗'], [I.nature.nondisclosure + ' were about something not disclosed', '其中 ' + I.nature.nondisclosure + ' 宗係關於冇披露資料'], ['in ' + I.period, I.period + ' 年']],
    legcoVhis: [['capped at ' + R.hkIllPool.capPct + '%', R.hkIllPool.capPct + '%'], ['January ' + R.hkIllPool.year, R.hkIllPool.year + ' 年 1 月']],
    ddoIns: [['Cap. ' + R.hkIllLaw.cap + ', s. ' + R.hkIllLaw.section, '第 ' + R.hkIllLaw.cap + ' 章第 ' + R.hkIllLaw.section + ' 條']],
    hkfiGene: [['above HK$' + n(G.lifeOver) + ' of life cover or HK$' + n(G.ciOver) + ' of critical illness', '人壽保額超過 HK$' + n(G.lifeOver) + ' 或者危疾保額超過 HK$' + n(G.ciOver)], ['since June ' + G.year, G.year + ' 年 6 月起']],
    aiaStep: [['Within ' + R.hkWorkAiaStep.days + ' days', '前後 ' + R.hkWorkAiaStep.days + ' 日內']],
    yfGap: [['ages ' + Y.from + ' to ' + Y.to + ', up to HK$' + n(Y.max), Y.from + ' 至 ' + Y.to + ' 歲，最高 HK$' + n(Y.max)], ['pays ' + Y.firstPct + '% of the premiums paid', '賠已繳保費嘅 ' + Y.firstPct + '%'], ['in years 2, 3 and 4, ' + Y.laterPct[0] + '%, ' + Y.laterPct[1] + '% and ' + Y.laterPct[2] + '% of the sum insured; from year 5, ' + Y.laterPct[3] + '%', '第 2、3、4 年賠保額嘅 ' + Y.laterPct.slice(0, 3).map(v => v + '%').join('、') + '；第 5 年起 ' + Y.laterPct[3] + '%'], ['at least ' + Y.floorPct + '% of the premiums paid', '最少賠已繳保費嘅 ' + Y.floorPct + '%'], ['each HK$' + n(Y.per) + ' of cover, a man aged ' + Y.ages + ' pays HK$' + n(Y.men) + ' a year and a woman HK$' + n(Y.women), '每 HK$' + n(Y.per) + ' 保額，' + Y.ages + ' 歲男士每年 HK$' + n(Y.men) + '，女士 HK$' + n(Y.women)]],
    haFees: [['HK$' + F.bedDay + ' a day', '每日 HK$' + F.bedDay], ['HK$' + F.specialist + ' for a specialist', '專科門診 HK$' + F.specialist], ['HK$' + F.ae + ' for accident', '急症室 HK$' + F.ae]],
    scIll: [['in ' + A.year + ', ' + n(A.bp) + ' adults (' + A.bpPct + '%)', A.year + ' 年，' + n(A.bp) + ' 個成年人（' + A.bpPct + '%）'], [n(A.dm) + ' (' + A.dmPct + '%)', n(A.dm) + ' 人（' + A.dmPct + '%）'], ['from ' + H.year + ' and starts at age ' + H.from, H.year + ' 年，由 ' + H.from + ' 歲計起']],
    abActIll: [['After ' + y + ' years in force', '生效滿 ' + y + ' 年之後'], ['after ' + y + ' years of continuous cover', '連續受保滿 ' + y + ' 年'], ['(s. 722)', '（第 722 條）']],
    gnda: [['up to C$' + n(C.fine) + ', ' + C.jail + ' years in prison', '最高罰款 C$' + n(C.fine) + '、監禁 ' + C.jail + ' 年']],
    abNonGroup: [['everyone under ' + N.under, N.under + ' 歲以下'], [c2(N.single) + ' a month for one person', '一個人每月 ' + c2(N.single)], [c2(N.family) + ' for a family', '一個家庭 ' + c2(N.family)]],
    clConv: [['first ' + R.caWorkCl.days + ' days', R.caWorkCl.days + ' 日內'], ['age of ' + R.caWorkCl.beforeAge, R.caWorkCl.beforeAge + ' 歲之前']],
    pmGi: [['C$' + n(P.min) + ' to C$' + n(P.max) + ', or up to C$' + n(P.maxOver70) + ' over age 70', 'C$' + n(P.min) + ' 至 C$' + n(P.max) + '，70 歲以上最多 C$' + n(P.maxOver70)], ['first ' + P.waitYears + ' years', '頭 ' + P.waitYears + ' 年內']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 30 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(srcs.filter(s => !want[s]).join() === 'ahcip', 'step 30: every figure but the public health plan’s (words only) has its numbers checked: ' + srcs.filter(s => !want[s]).join());
  ok(!own.some(k => ['closed', 'bedDay', 'single', 'family', 'archived'].some(x => x in R[k])) && !R.hkIllRules.md5 && !R.abIllAct.md5, 'step 30: fees, counts, premiums and pins are reused from their owners, never copied');
  ok(R.hkIllRules.src === R.hkVhisGrace.src && d.sources.find(x => x.id === 'abActIll').url === D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === R.abKeep.src).url, 'step 30 reads the VHIS template and the Alberta Act its owners pin (same files)');
  ok(/compare the two with care/.test(all('scIll', 'en')) && /比較要小心/.test(all('scIll', 'zh')) && /no single figure/.test(all('scIll', 'en')) && /冇「任何長期病」/.test(all('scIll', 'zh')), 'step 30: the two counts are said not to be the same measure, EN + 繁中');
  ok(/own voluntary rules/.test(all('hkfiGene', 'en')) && /自願守則/.test(all('hkfiGene', 'zh')) && /We found no Hong Kong law/.test(all('hkfiGene', 'en')) && /搵唔到香港法例/.test(all('hkfiGene', 'zh')), 'step 30: Hong Kong’s genetic-test rules are said to be voluntary, not law, EN + 繁中');
  ok(/complaints, not policies or refusals/.test(all('icbAr', 'en')) && /唔係保單數目或者拒賠數目/.test(all('icbAr', 'zh')), 'step 30: the complaint count is never written as a refusal rate');
  ok(market.every(k => /An example, never a recommendation/.test(all(R[k].src, 'en')) && /唔係推介/.test(all(R[k].src, 'zh'))), 'step 30 market figures say they are examples');
  ok(['https://www.chp.gov.hk/x', 'https://www.legco.gov.hk/x', 'https://www.hkfi.org.hk/x'].every(u => D.hostAllowed(u, 'official')) && !D.hostAllowed('https://www.yflife.com/x', 'official') && D.hostAllowed('https://www.yflife.com/x', 'market') && !D.hostAllowed('https://hkfi.org.hk.example/x', 'official'), 'step 30: the new hosts, a seller never official');
  ok([['Why claims are refused', 'Switching policies', 'Cover through work', 'What public cover already gives', 'The definition trap in critical illness cover'], ['Claim 點解會被拒？', '轉保', '公司提供嘅保障', '公共保障本身已經俾到啲乜', '危疾保險嘅定義陷阱']].every((ts, i) => { const t = i ? d.zh : d.en, a = t.body.concat(t.deeper).join(); return ts.every(x => a.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }) && [d.en, d.zh].every(t => /OpenLaw/.test(t.deeper.join())), 'step 30 points to five dissections by titles that exist, and to OpenLaw');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 30 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['George Akerlof', 'Michael Rothschild', 'Joseph Stiglitz', 'Nathaniel Hendren'].every(g => t.deeper.join().includes(g))), 'step 30 names the studies it leans on, EN + 繁中');
  ok(/^An illness does not close every door/.test(d.en.gist) && /^An illness does not close every door/.test(d.en.body[0]) && /^有病唔等於每道門都閂咗/.test(d.zh.gist) && /^有病唔等於每道門都閂咗/.test(d.zh.body[0]), 'step 30 opens with the point: an illness does not close every door, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Tell the insurer everything the form asks/.test(en) && /Do not cancel old cover before the replacement has started/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /張表問到嘅，全部照講/.test(zh) && /新保障未開始之前，唔好取消舊保障/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 30 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 31: when a claim is refused, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-a-claim-is-refused'), n = v => v.toLocaleString('en-US');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 31 dissection when-a-claim-is-refused is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkDenyCode', 'hkDenyIcb', 'hkDenyPanel', 'hkDenyBind', 'hkDenyVhis', 'hkDenySct', 'hkDenyDc', 'abDenyRoute', 'abDenyNotice', 'abDenyAct', 'caDenyOlhi', 'caDenyFaq', 'caDenyAccept', 'abDenyCourt'];
  const srcs = [...new Set(own.map(k => R[k].src).concat(R.icb.src, R.olhi.src, R.abClaim.src, 'hkCap347'))];
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === 'official')), 'step 31: every source has a block and a figure, and all are official (law, courts, complaint bodies, the industry on its own code)');
  own.forEach(k => ok(Object.values(R[k].quotes || {}).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 31 ' + k + ': the quoted words in both languages == block'));
  ok(all('hkCap347', 'en').includes(R.hkClaimLaw.quotes[347].six) && all('hkCap347', 'zh').includes(R.hkClaimLaw.quotes[347].six), 'step 31: Cap. 347’s words come from their owner, hkClaimLaw');
  const B = R.hkDenyIcb, V = R.hkDenyVhis, I = R.icb, O = I.outcome, N = R.abDenyNotice, A = R.abDenyAct, P = R.caDenyOlhi, C = R.abDenyCourt, E = R.abClaim, S = R.hkDenySct, T = R.hkDenyDc;
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkfiCode: R.hkDenyCode.clauses.map(c => ['clause ' + c + ')', '第 ' + c + ' 條）']),
    icb: [['up to HK$' + n(B.limit), '上限 HK$' + n(B.limit)], ['within ' + B.months + ' months of being told', B.months + ' 個月內要投訴'], [B.takes.join(' to ') + ' months', B.takes.join(' 至 ') + ' 個月']],
    icbAr: [['Of ' + I.closed + ' claim complaints closed in ' + I.period + ', ' + O.settled + ' were settled', I.period + ' 年完結嘅 ' + I.closed + ' 宗索償投訴，' + O.settled + ' 宗和解'], ['in ' + O.panelForComplainant + ' of the ' + O.panel, O.panel + ' 宗之中，' + O.panelForComplainant + ' 宗投訴人得直'], [I.paidTo + ' people were paid, about ' + D.per100(I.paidTo, I.closed, 0) + ' in every 100 (computed by OpenInsurance)', I.paidTo + ' 人收到錢，每 100 宗大約 ' + D.per100(I.paidTo, I.closed, 0) + ' 宗（OpenInsurance 計算）']],
    vhisTpl: [['at least ' + V.claimDays + ' days', '最少要俾你 ' + V.claimDays + ' 日'], ['up to ' + V.suitDays + ' days', '最長 ' + V.suitDays + ' 日']],
    hkSct: [['up to HK$' + n(S.limit), 'HK$' + n(S.limit) + ' 或以下']],
    hkDc: [['over HK$' + n(T.over) + ' and up to HK$' + T.upToM + ' million', '超過 HK$' + n(T.over) + ' 至 HK$' + T.upToM + ' million（' + T.upToM + '00 萬港元）']],
    hkCap347: [['expiration of ' + R.hkClaimLaw.limitYears + ' years', '滿 ' + R.hkClaimLaw.limitYears + ' 年']],
    abFprDeny: [['within ' + N.deniedDays + ' business days', '拒賠後 ' + N.deniedDays + ' 個工作天內'], ['within ' + N.openDays + ' days of your notice of claim', '起 ' + N.openDays + ' 日仲未解決']],
    abActDeny: [[A.years + ' years from when you', '損失起計 ' + A.years + ' 年'], ['due within ' + A.proofDays + ' days', '要喺 ' + A.proofDays + ' 日內交'], ['no later than ' + A.lateYears + ' year', '唔遲過 ' + A.lateYears + ' 年'], ['pay within ' + A.payDays + ' days', '證明後 ' + A.payDays + ' 日內要賠']],
    abActClaim: [['the earlier of ' + E.afterProofYears + ' years after the proof', '交證據後 ' + E.afterProofYears + ' 年'], [E.afterDeathYears + ' years after the death', '過身後 ' + E.afterDeathYears + ' 年']],
    olhiProc: [['within ' + P.days + ' days, and an officer’s investigation in ' + P.officerDays, P.days + ' 日內完成審閱，如果要主任調查，目標 ' + P.officerDays + ' 日']],
    olhiAr: [['reviewed ' + R.olhi.complaints + ' complaints', '審閱咗 ' + R.olhi.complaints + ' 宗投訴'], [R.olhi.claim + ' of them about a claim', R.olhi.claim + ' 宗關於索償']],
    abCourt: [['up to C$' + n(C.limit), 'C$' + n(C.limit) + ' 或以下'], ['costs C$' + C.fees[0] + ' for a claim up to C$' + n(C.feeStep) + ' and C$' + C.fees[1] + ' above', 'C$' + n(C.feeStep) + ' 或以下，入稟費 C$' + C.fees[0] + '，以上就 C$' + C.fees[1]], ['shorter than the ' + A.years + ' years', '嘅 ' + A.years + ' 年']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 31 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(srcs.filter(s => !want[s]).sort().join() === 'abInsComp,icbPower,olhiFaq', 'step 31: only the three words-only sources have no number check: ' + srcs.filter(s => !want[s]).join());
  ok(!own.some(k => ['closed', 'complaints', 'limitYears', 'afterDeathYears', 'archived', 'fprMd5'].some(x => x in R[k])) && own.filter(k => R[k].md5).join() === 'hkDenyCode', 'step 31: counts, the six years and shared pins are reused from their owners, never copied');
  const url = id => D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === id).url;
  ok(url('abActDeny') === url(R.abKeep.src) && url('abFprDeny') === url(R.abPfLaw.regSrc), 'step 31 reads the Alberta Act and AR 128/2001 its owners pin (same files)');
  // the dangerous mistakes: calling a recommendation an order, a code a law, or saying the court's clock stops
  ok(/It can only recommend|it can only recommend/.test(d.en.body.join()) && /佢只可以建議/.test(d.zh.body.join()) && /neither side has to accept/.test(all('olhiFaq', 'en')) && /雙方都可以唔接受/.test(all('olhiFaq', 'zh')) && /只係約束會員保險公司/.test(all('icbAr', 'zh')), 'step 31: whom each body binds is said, EN + 繁中');
  ok(/not a law/.test(all('hkfiCode', 'en')) && /唔係法例/.test(all('hkfiCode', 'zh')), 'step 31: the insurers’ code is said not to be law');
  ok(/We found nothing on the bureau’s pages saying that a complaint stops this clock/.test(all('hkCap347', 'en')) && /搵唔到話投訴會令呢個時限停低/.test(all('hkCap347', 'zh')) && /Until that is signed, assume the clock is running/.test(all('olhiFaq', 'en')) && /未簽之前，當個時限照計/.test(all('olhiFaq', 'zh')) && /do not let the court’s time limit pass while you wait/.test(d.en.body.join()) && /唔好等到過咗上法庭嘅時限/.test(d.zh.body.join()), 'step 31: complaining is never said to stop the court’s clock, EN + 繁中');
  ok(/That is the loss, not the refusal/.test(all('abActDeny', 'en')) && /唔係由拒賠計/.test(all('abActDeny', 'zh')) && /act by the earlier date and ask a lawyer/.test(all('abCourt', 'en')) && /以較早嗰日為準，再問律師/.test(all('abCourt', 'zh')), 'step 31: Alberta’s clock runs from the loss, and where the two texts differ the earlier date is the safe one');
  ok(/Group policies from work are outside it/.test(all('icb', 'en')) && /團體保單唔包/.test(all('icb', 'zh')) && /group health claim that is not about disability/.test(all('abFprDeny', 'en')) && /傷殘以外嘅團體健康索償/.test(all('abFprDeny', 'zh')), 'step 31: what a group policy changes is said for both places');
  ok(/not everyone who was refused/.test(all('icbAr', 'en')) && /唔係所有俾人拒絕嘅人/.test(all('icbAr', 'zh')) && /does not say how many complaints ended with money paid/.test(all('olhiAr', 'en')), 'step 31: complaint outcomes are never written as a chance of winning');
  ok(['https://www.judiciary.hk/x', 'https://albertacourts.ca/x', 'https://files.hkfi.org.hk/x'].every(u => D.hostAllowed(u, 'official')) && !D.hostAllowed('https://judiciary.hk.example/x', 'official') && !D.hostAllowed('https://albertacourts.ca/x', 'market'), 'step 31: the new hosts, official only');
  ok([['Why claims are refused', 'When you already have an illness', 'Cover through work', 'Finding and claiming a policy after a death'], ['Claim 點解會被拒？', '本身已經有病', '公司提供嘅保障', '有人過身之後：點樣搵保單同索償']].every((ts, i) => { const t = i ? d.zh : d.en, a = t.body.concat(t.deeper).join(); return ts.every(x => a.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title.startsWith(x))); }) && [d.en, d.zh].every(t => /OpenLaw/.test(t.deeper.join())), 'step 31 points to four dissections by titles that exist, and to OpenLaw');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 31 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(t => ['William Felstiner', 'Richard Abel', 'Austin Sarat', 'Marc Galanter'].every(g => t.deeper.join().includes(g))), 'step 31 names the studies it leans on, EN + 繁中');
  ok(/^A refusal is not the last word/.test(d.en.gist) && /^A refusal is not the last word/.test(d.en.body[0]) && /^拒賠唔係最後一句/.test(d.zh.gist) && /^拒賠唔係最後一句/.test(d.zh.body[0]), 'step 31 opens with the point: a refusal is not the last word, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/[Aa]sk for the reason in writing, and write down the deadline the same day/.test(en) && /Amounts change/.test(en) && /Education, never advice; for a legal question, ask a lawyer/.test(en) && /叫佢書面講原因，即日寫低限期/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議；法律問題要問律師/.test(zh), 'step 31 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 32: reading a policy before you sign, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'reading-a-policy-before-you-sign');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 32 dissection reading-a-policy-before-you-sign is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkReadCool', 'hkReadVhis', 'hkReadCode', 'abReadAct', 'abReadFpr', 'caReadFcac'], srcs = own.map(k => R[k].src).concat(R.icb.src);
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === 'official')), 'step 32: every source has a block and a figure, and all are official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 32 ' + k + ': the quoted words in both languages == block'));
  const V = R.hkReadVhis, P = V.parts, I = R.icb, N = I.nature, per = D.per100(N.terms, I.closed, 0);
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    ifecLife: [['cooling-off period of ' + R.hkReadCool.days + ' days', '起計 ' + R.hkReadCool.days + ' 日']],
    vhisTpl: [['at least ' + V.coolMinDays + ' days', '最少 ' + V.coolMinDays + ' 日'], ['claims are in Part ' + P.claims, '索償喺第 ' + P.claims + ' 部分'], ['benefits in Part ' + P.benefits, '保障喺第 ' + P.benefits + ' 部分'], ['general exclusions in Part ' + P.exclusions, '一般不保事項喺第 ' + P.exclusions + ' 部分'], ['definitions in Part ' + P.definitions, '釋義喺第 ' + P.definitions + ' 部分']],
    hkfiCode: [['clause ' + R.hkReadCode.clause + ')', '第 ' + R.hkReadCode.clause + ' 條）']],
    icbAr: [['of ' + I.closed + ' claim complaints', I.closed + ' 宗索償投訴'], [N.terms + ' were about how the policy terms applied, about ' + per + ' in every 100 (computed by OpenInsurance)', N.terms + ' 宗係關於保單條款點樣應用，每 100 宗大約 ' + per + ' 宗（OpenInsurance 計算）'], ['Another ' + N.excluded + ' were about an excluded item', '另外 ' + N.excluded + ' 宗關於不保事項'], ['closed in ' + I.period, I.period + ' 年完結']],
    abFprRead: [[R.abFpr.rescindDays + ' days after you receive', '之後 ' + R.abFpr.rescindDays + ' 日內'], ['less than ' + R.abReadFpr.travelDays + ' days', '短過 ' + R.abReadFpr.travelDays + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 32 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(srcs.filter(s => !want[s]).sort().join() === 'abActRead,fcacHow', 'step 32: only the two words-only sources have no number check');
  ok(!own.some(k => ['md5', 'closed', 'nature', 'rescindDays', 'archived', 'fprMd5'].some(x => x in R[k])), 'step 32: counts, the ten days and the pins are reused from their owners, never copied');
  const url = id => D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === id).url;
  ok(url('abActRead') === url(R.abKeep.src) && url('abFprRead') === url(R.abPfLaw.regSrc) && R.hkVhisGrace.src === V.src && R.hkDenyCode.src === R.hkReadCode.src, 'step 32 reads the four PDFs their owners pin (same files)');
  // the dangerous mistakes: a clock that starts too late, a refund promised whole, one plan's clause read as a rule for all, a code called a law
  ok(/or after a notice is issued/.test(all('ifecLife', 'en')) && /以較早嗰個為準/.test(all('ifecLife', 'zh')) && /less may come back/.test(all('ifecLife', 'en')) && /攞返嘅會少啲/.test(all('ifecLife', 'zh')), 'step 32: the Hong Kong clock starts at the earlier event and the refund may be less, EN + 繁中');
  ok(/must receive your signed request within that time/.test(all('vhisTpl', 'en')) && /期內收到你簽咗名嘅要求/.test(all('vhisTpl', 'zh')) && /Do not assume another policy says the same/.test(all('vhisTpl', 'en')) && /唔好以為其他保單一樣/.test(all('vhisTpl', 'zh')), 'step 32: the request must arrive in time, and the template is one plan, not a rule for all');
  ok(/not a law/.test(all('hkfiCode', 'en')) && /唔係法例/.test(all('hkfiCode', 'zh')) && /not all claims/.test(all('icbAr', 'en')) && /唔係所有索償/.test(all('icbAr', 'zh')), 'step 32: the code is said not to be law, the complaints not to be all claims');
  ok(/does not cover segregated funds, annuities/.test(all('abFprRead', 'en')) && /分隔基金、年金/.test(all('abFprRead', 'zh')) && /not group plans/.test(all('abActRead', 'en')) && /團體計劃除外/.test(all('abActRead', 'zh')), 'step 32: what Alberta’s rules leave out is said, EN + 繁中');
  ok([['The fine print in medical insurance', 'The definition trap in critical illness cover', 'When you already have an illness', 'Why claims are refused', 'When a claim is refused'], ['醫療保險嘅細字', '危疾保險嘅定義陷阱', '本身已經有病', 'Claim 點解會被拒？', '索償俾人拒絕']].every((ts, i) => { const a = (i ? d.zh : d.en).deeper.join(); return ts.every(x => a.includes(x) && D.DISSECTIONS.some(o => o !== d && (i ? o.zh : o.en).title === x)); }) && [d.en, d.zh].every(x => /OpenLaw/.test(x.deeper.join())), 'step 32 points to five dissections by titles that exist, and to OpenLaw');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 32 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(x => ['Yannis Bakos', 'Florencia Marotta-Wurgler', 'David Trossen', 'Omri Ben-Shahar', 'Carl Schneider'].every(g => x.deeper.join().includes(g))) && /That was software, not insurance/.test(d.en.deeper[0]) && /嗰個係軟件，唔係保險/.test(d.zh.deeper[0]), 'step 32 names the studies it leans on and says the first was about software, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/[Rr]ead it inside the cooling-off period/.test(en) && /Get promises in writing/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /冷靜期內睇晒佢/.test(zh) && /承諾要寫低/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 32 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 33: checking your cover each year, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'checking-your-cover-each-year');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 33 dissection checking-your-cover-each-year is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkYearVhis', 'hkYearCode', 'hkYearHabit', 'hkYearFit', 'abYearAct', 'caYearName', 'caYearFcac'], srcs = own.map(k => R[k].src);
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === 'official')), 'step 33: every source has a block and a figure, and all are official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 33 ' + k + ': the quoted words in both languages == block'));
  const V = R.hkYearVhis, A = R.abYearAct, words = { 5: 'five', zh5: '五' };
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    vhisTpl: [['Part ' + V.part + ')', '第 ' + V.part + ' 部分）'], ['at least ' + V.noticeMinDays + ' days before the renewal date', '續保日之前最少 ' + V.noticeMinDays + ' 日'], ['at most ' + V.leaveMaxDays + ' days', '最多 ' + V.leaveMaxDays + ' 日']],
    hkfiCode: [['clause ' + R.hkYearCode.clause + ':', '第 ' + R.hkYearCode.clause + ' 條：']],
    ifecTips: [['every ' + words[R.hkYearHabit.years] + ' years', '每' + words['zh' + R.hkYearHabit.years] + '年一次']],
    abActYear: [['get ' + A.mailDays + ' days’', '俾你 ' + A.mailDays + ' 日通知'], ['or ' + A.handDays + ' days if it is handed to you', '親手交俾你就 ' + A.handDays + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 33 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(srcs.filter(s => !want[s]).sort().join() === 'fcacGet,fcacLife,ifecFive', 'step 33: only the three words-only sources have no number check');
  ok(!own.some(k => ['md5', 'archived', 'toAge', 'graceDays'].some(x => x in R[k])), 'step 33: pins, the renewal age and the grace period stay with their owners, never copied');
  const url = id => D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === id).url;
  ok(url('abActYear') === url(R.abKeep.src) && R.hkVhisGrace.src === V.src && R.hkDenyCode.src === R.hkYearCode.src, 'step 33 reads the three PDFs their owners pin (same files)');
  // the dangerous mistakes: one plan read as a rule for all, an optional clause as a duty, a code as a law, an accident and sickness rule as a life rule
  ok(/one standard plan; other policies set their own notice/.test(all('vhisTpl', 'en')) && /其他保單有自己嘅通知期/.test(all('vhisTpl', 'zh')) && /only if your policy includes the optional clause/.test(all('vhisTpl', 'en')) && /可選條款/.test(all('vhisTpl', 'zh')), 'step 33: the template is one plan, and the re-assessment clause is optional, EN + 繁中');
  ok(/It cannot add an extra charge or an exclusion for you/.test(all('vhisTpl', 'en')) && /唔可以因為你健康變差而單獨加/.test(all('vhisTpl', 'zh')) && /can even end the cover/.test(all('vhisTpl', 'en')) && /甚至可以終止保障/.test(all('vhisTpl', 'zh')), 'step 33: worse health adds no charge in that plan, but a re-assessment can end cover, EN + 繁中');
  ok(/not a law/.test(all('hkfiCode', 'en')) && /唔係法例/.test(all('hkfiCode', 'zh')) && /this page’s own suggestion/.test(all('ifecTips', 'en')) && /呢頁自己嘅提議/.test(all('ifecTips', 'zh')), 'step 33: the code is said not to be law, and “once a year” to be this page’s own suggestion');
  ok(/condition 3; not group plans/.test(all('abActYear', 'en')) && /條件 3；團體計劃除外/.test(all('abActYear', 'zh')) && /only if the contract allows it/.test(all('abActYear', 'en')) && /合約准許先至得/.test(all('abActYear', 'zh')) && /not about life insurance/.test(all('abActYear', 'en')) && /唔係講人壽保險/.test(all('abActYear', 'zh')), 'step 33: what Alberta’s two conditions do not reach is said, EN + 繁中');
  const points = ['cover-for-a-child', 'when-you-take-a-mortgage', 'cover-through-work', 'when-you-work-for-yourself', 'when-a-marriage-ends', 'when-you-stop-working', 'why-premiums-rise', 'how-much-cover', 'switching-policies'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(points.every(o => o && d.en.deeper.join().includes('“' + o.en.title) && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 33 points to nine dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)), 'step 33 says plainly, without a number, what is unpublished');
  ok([d.en, d.zh].every(x => ['William Samuelson', 'Richard Zeckhauser', 'Benjamin Handel'].every(g => x.deeper.join().includes(g))) && /staying is not always a mistake/.test(d.en.deeper.join()) && /留低唔一定係錯/.test(d.zh.deeper.join()), 'step 33 names the studies it leans on and says staying can be right, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/[Dd]o not cancel old cover before the replacement has started/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /新保障未開始之前，唔好取消舊保障/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 33 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
  ok(/Most years the right answer is to change nothing/.test(d.en.gist) && /大部分年份，正確答案係乜都唔改/.test(d.zh.gist), 'step 33: the gist says a check is not a push to switch, EN + 繁中');
}

// --- roadmap step 34: who you are buying from, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'who-you-are-buying-from');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 34 dissection who-you-are-buying-from is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkSellLaw', 'hkSellWho', 'abSellAct', 'abSellTied', 'abSellLook', 'abSellComp', 'abSellGhost', 'abSellNames', 'caSellFcac'], srcs = own.map(k => R[k].src);
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === 'official')), 'step 34: every source has a block and a figure, and all are official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 34 ' + k + ': the quoted words in both languages == block'));
  const H = R.hkSellLaw, [day, month, year] = R.hkSellWho.since.split(' ');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap41Sell: [['up to HK$' + H.fine.toLocaleString('en-US') + ' and ' + H.jailYears + ' years in prison', '最高罰 HK$' + H.fine.toLocaleString('en-US') + ' 同監禁 ' + H.jailYears + ' 年'], ['of the last ' + H.recordYears + ' years', '過去 ' + H.recordYears + ' 年']],
    ifecReg: [['since ' + R.hkSellWho.since, '由 ' + year + ' 年 ' + { September: 9 }[month] + ' 月 ' + day + ' 日起']],
    abActSell: [['at least ' + R.abSellAct.brokerInsurers + ' insurers', '最少 ' + R.abSellAct.brokerInsurers + ' 間保險公司']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 34 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  const url = id => D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === id).url;
  ok(url('abActSell') === url(R.abKeep.src) && url('abFprSell') === url(R.abPfLaw.regSrc) && url('hkCap41Sell') === url(R.hkCap.src), 'step 34 reads the two Alberta PDFs and the ordinance their owners pin (same files)');
  ok(own.filter(k => 'md5' in R[k]).join() === 'abSellGhost,abSellNames' && !own.some(k => 'versions' in R[k] || 'archived' in R[k]), 'step 34 pins only its own two notices; the other pins stay with their owners');
  // the dangerous mistakes: a licence read as advice, an exception read as a loophole, a protection that needs a real insurer promised to everyone
  ok(/do not sign or pay/.test(all('hkCap41Sell', 'en')) && /唔好簽名，亦唔好俾錢/.test(all('hkCap41Sell', 'zh')) && /The exceptions are narrow/.test(all('hkCap41Sell', 'en')) && /例外好窄/.test(all('hkCap41Sell', 'zh')), 'step 34: a name missing from the Hong Kong register means stop, EN + 繁中');
  ok(/Neither rule helps if no real insurer ever issued the policy/.test(all('hkCap41Sell', 'en')) && /根本冇真嘅保險公司出過份保單/.test(all('hkCap41Sell', 'zh')) && /None of this protects money given to someone who represents no insurer/.test(all('abActSell', 'en')) && /根本唔代表任何保險公司/.test(all('abActSell', 'zh')), 'step 34: what the money rules do not protect is said for both places, EN + 繁中');
  ok(/with exceptions, for example/.test(all('hkCap41Sell', 'en')) && /但有例外/.test(all('hkCap41Sell', 'zh')) && /restricted certificate/.test(all('abActSell', 'en')) && /限制牌照/.test(all('abActSell', 'zh')) && /look up the business/.test(all('abActSell', 'en')) && /就查間公司/.test(all('abActSell', 'zh')), 'step 34: the insurer’s answer for its agent has exceptions, and Alberta’s restricted sellers are explained, EN + 繁中');
  ok(/The notice is about car insurance/.test(all('abGhost', 'en')) && /通告講嘅係汽車保險/.test(all('abGhost', 'zh')), 'step 34: the ghost-broker notice is said to be about car insurance');
  const points = ['how-sellers-are-paid', 'switching-policies', 'reading-a-policy-before-you-sign', 'if-the-insurer-fails'].map(id => D.DISSECTIONS.find(x => x.id === id)), refused = D.DISSECTIONS.find(x => x.id === 'when-a-claim-is-refused');
  ok(points.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')) && d.en.body.join().includes('“' + refused.en.title + '”') && d.zh.body.join().includes('「' + refused.zh.title + '」'), 'step 34 points to five dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /have not opened the search page/.test(u[0].en) && /未開過個搜尋頁/.test(u[0].zh), 'step 34 says plainly, without a number, what is unpublished and that Hong Kong’s register page was not opened');
  ok([d.en, d.zh].every(x => ['George Akerlof', 'Michael Darby', 'Edi Karni'].every(g => x.deeper.join().includes(g))), 'step 34 names the studies it leans on, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/[Aa] licence is not a recommendation/.test(en) && /Pay the insurer, not a person/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /有牌唔等於推薦/.test(zh) && /錢要交俾保險公司，唔好交俾個人/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 34 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 35: what the insurer can know about you, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'what-the-insurer-can-know-about-you');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 35 dissection what-the-insurer-can-know-about-you is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkKnowLaw', 'hkKnowGuide', 'hkKnowFile', 'hkKnowFileGov', 'caKnowWhich', 'caKnowFind', 'abKnowPipa', 'abKnowHia', 'caKnowPipeda', 'caKnowMib', 'caKnowMibFile', 'caKnowMibFix'], srcs = own.map(k => R[k].src), mib = ['mibGuide', 'mibFile', 'mibFix'];
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (mib.includes(s) ? 'market' : 'official'))), 'step 35: every source has a block and a figure; MIB, describing itself, is market and the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 35 ' + k + ': the quoted words in both languages == block'));
  const L5 = R.hkKnowLaw, G = R.hkKnowGuide, P = R.abKnowPipa, words = { 7: 'seven', 2: 'two' };
  ok(G.quotes.keep.includes(words[G.keepYears] + ' years') && G.quotes.two.includes(words[G.noMoneyYears] + ' years') && L5.quotes.copy.includes(L5.days + ' days') && R.hkKnowFileGov.quotes.keep.includes(R.hkKnowFileGov.years + ' years'), 'step 35: the numbers kept beside a quote are the ones in it');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap486: [['must correct it within ' + L5.days + ' days', '喺 ' + L5.days + ' 日內改好'], ['in the last ' + L5.passMonths + ' months', '過去 ' + L5.passMonths + ' 個月'], ['for more than ' + L5.lateYears + ' years', '超過 ' + L5.lateYears + ' 年']],
    pcpdIns: [['generally no more than ' + G.keepYears + ' years', '一般唔應該超過 ' + G.keepYears + ' 年'], ['Privacy Commissioner’s ' + G.year + ' guidance', '私隱專員 ' + G.year + ' 年']],
    hkfiFileGov: [[R.hkKnowFileGov.years + ' years', '最多留 ' + R.hkKnowFileGov.years + ' 年']],
    abPipa: [['respond within ' + P.days + ' days', '喺 ' + P.days + ' 日內回覆'], ['within ' + P.reviewDays + ' days of being told', '通知後 ' + P.reviewDays + ' 日內']],
    abHia: [['answer within ' + R.abKnowHia.days + ' days', '喺 ' + R.abKnowHia.days + ' 日內回覆']],
    pipeda: [['an answer within ' + R.caKnowPipeda.days + ' days', R.caKnowPipeda.days + ' 日內回覆']],
    mibGuide: [['removed after ' + R.caKnowMib.years + ' years', '紀錄 ' + R.caKnowMib.years + ' 年後會刪除']],
    mibFix: [['up to ' + R.caKnowMibFix.days + ' days', '最多 ' + R.caKnowMibFix.days + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 35 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  const arch = ['hkKnowGuide', 'abKnowPipa', 'abKnowHia'], src35 = id => d.sources.find(x => x.id === id);
  ok(arch.every(k => { const m = /^https:\/\/web\.archive\.org\/web\/\d{14}id_\/(https:\/\/.+)$/.exec(R[k].archived); return m && m[1].replace('.hk//', '.hk/') === src35(R[k].src).url && /^[0-9a-f]{32}$/.test(R[k].md5) && /Internet Archive/.test(src35(R[k].src).title); }), 'step 35: each archived copy is of the document cited, is pinned, and its title says it was read there');
  // the dangerous mistakes: guidance read as law, two shared files mixed up, a refusal shown without its price
  ok(/the law gives no number of years/.test(all('pcpdIns', 'en')) && /法例冇寫明幾多年/.test(all('pcpdIns', 'zh')) && /no number of years/.test(all('abPipa', 'en')) && /冇寫明幾多年/.test(all('abPipa', 'zh')), 'step 35: the years are guidance and neither law names a number, EN + 繁中');
  ok(/It holds claims, not applications/.test(all('hkfiFile', 'en')) && /入面係索償，唔係投保申請/.test(all('hkfiFile', 'zh')) && /from applications for life/.test(all('mibGuide', 'en')) && /投保申請入面/.test(all('mibGuide', 'zh')) && !/MIB/.test(all('hkfiFile', 'en') + all('hkfiFileGov', 'en')), 'step 35: Hong Kong’s claims database and MIB’s application notes are never mixed up, EN + 繁中');
  ok(/it has a price: the insurer may then be unable to offer you cover or to pay a claim/.test(d.en.body.join()) && /係有代價：保險公司可能因此批唔到保單，或者賠唔到俾你/.test(d.zh.body.join()), 'step 35: refusing a consent is shown with its price, EN + 繁中');
  const [ill, no, sign] = ['when-you-already-have-an-illness', 'when-a-claim-is-refused', 'reading-a-policy-before-you-sign'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok([ill, no, sign].every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')) && d.en.body.join().includes('“' + ill.en.title + '”') && d.zh.body.join().includes('「' + ill.zh.title + '」'), 'step 35 points to three dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /read in an archived copy; it dates from 2012/.test(u[0].en) && /存檔副本睇嘅；佢係 2012 年出/.test(u[0].zh) && /licensed by the federal government/.test(u[1].en) && /由聯邦政府發牌/.test(u[1].zh), 'step 35 says plainly, without a number, what is unpublished, that the guidance is old and archived, and that the federal question is open');
  ok([d.en, d.zh].every(x => ['Michael Rothschild', 'Joseph Stiglitz', 'Jack Hirshleifer'].every(g => x.deeper.join().includes(g))), 'step 35 names the studies it leans on, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/[Rr]ead a consent before you sign it/.test(en) && /[Nn]ever hide an answer the form asks for/.test(en) && /Amounts (and time limits )?change/.test(en) && /Education, never advice/.test(en) && /簽同意書之前要睇清楚/.test(zh) && /張表問到嘅嘢千祈唔好隱瞞/.test(zh) && /金額(同期限)?會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 35 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 36: when two policies cover the same bill, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-two-policies-cover-the-same-bill');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 36 dissection when-two-policies-cover-the-same-bill is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkTwoVhis', 'hkTwoCc', 'hkTwoCash', 'hkTwoCi', 'hkTwoClic', 'hkTwoFraud', 'abTwoAct', 'caTwoG4', 'caTwoCob', 'abTwoGov', 'abTwoLast', 'abTwoTell', 'caTwoDental', 'caTwoDentalAb', 'caTwoCi'], srcs = own.map(k => R[k].src);
  const labelOf = { clhiaG4: 'market', clhiaCob: 'market', clicTwo: 'reported' };
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (labelOf[s] || 'official'))), 'step 36: every source has a block and a figure; the trade body is market, the legal information centre reported, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 36 ' + k + ': the quoted words in both languages == block'));
  const url = id => d.sources.find(x => x.id === id).url, C = R.hkTwoCc, K = R.hkTwoClic, L36 = R.abTwoLast, hk = n => 'HK$' + n.toLocaleString('en-US'), ca = n => 'C$' + n.toLocaleString('en-US');
  ok(R.hkTwoVhis.src === R.hkVhisGrace.src && url('abActTwo') === D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === R.abKeep.src).url && R.abTwoGov.src === R.abGov.src, 'step 36 reads the three PDFs their owners pin (same files)');
  ok(C.excess + C.others + C.none === C.policies, 'step 36: the Consumer Council’s clause counts add up to the policies it read');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    vhisTpl: [['s. ' + R.hkTwoVhis.section + ')', '第 ' + R.hkTwoVhis.section + ' 條']],
    ccPhi: [['read ' + C.policies + ' medical policies', '睇咗 ' + C.policies + ' 份醫療保單'], ['in ' + C.year, C.year + ' 年'], ['In ' + C.excess + ' of them', '其中 ' + C.excess + ' 份'], ['Another ' + C.others + ' use', '另外 ' + C.others + ' 份'], [C.none + ' has no such clause', '有 ' + C.none + ' 份冇']],
    clicTwo: [['a limit of ' + hk(K.limit) + ', and a bill of ' + hk(K.bill), '每份上限 ' + hk(K.limit) + '，張單係 ' + hk(K.bill)], ['the other ' + hk(K.bill - K.limit) + ',', '另一份賠 ' + hk(K.bill - K.limit)]],
    abActTwo: [['s. ' + R.abTwoAct.share + ' makes', '第 ' + R.abTwoAct.share + ' 條'], ['s. ' + R.abTwoAct.scope + ' keeps', '第 ' + R.abTwoAct.scope + ' 條']],
    clhiaG4: [['Guideline G4, ' + R.caTwoG4.year, 'Guideline G4，' + R.caTwoG4.year + ' 年']],
    abHcia: [['s. ' + L36.last + ')', '第 ' + L36.last + ' 條'], ['s. ' + L36.ban + ')', '第 ' + L36.ban + ' 條'], ['since 1 October 2026', '由 2026 年 10 月 1 日起']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 36 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(L36.from === '2026-10-01' && [d.en, d.zh].every((x, i) => x.body.join().includes(i ? '2026 年 10 月' : 'October 2026')), 'step 36: the date Alberta’s order changed is in the text, EN + 繁中');
  // the teaching example is computed by the rule, not typed
  const T = d.figures.find(f => f.label === 'illustrative'), a = D.secondPays(1000, 70, 80), b = D.secondPays(1000, 70, 20);
  ok(!!T && a.first === 700 && a.second === 300 && b.second === 200 && [T.en, T.zh].every(x => [1000, a.first, 800, a.second, 1500, b.second, 1000 - b.first - b.second].every(n => x.includes(ca(n)))), 'step 36 teaching example == secondPays, EN + 繁中');
  ok([[1000, 100, 100], [1000, 0, 80], [70, 90, 80], [1000, 50, 50]].every(([bill, p, q]) => { const r = D.secondPays(bill, p, q); return r.first + r.second <= bill && r.second <= bill * q / 100 && r.second >= 0; }), 'step 36 secondPays: never more than the bill, never more than the second plan would pay alone');
  const m = /^https:\/\/web\.archive\.org\/web\/\d{14}id_\/(https:\/\/.+)$/.exec(L36.archived);
  ok(m && m[1] === url('abHcia') && [L36.md5, C.md5, R.caTwoG4.md5].every(x => /^[0-9a-f]{32}$/.test(x)) && /Internet Archive/.test(d.sources.find(x => x.id === 'abHcia').title), 'step 36: the archived copy is of the act cited, the three new PDFs are pinned, and the title says it was read there');
  // the dangerous mistakes: public plan first in Alberta, a fixed sum treated like a bill, a second claim that hides the first
  ok(/plans now pay last/.test(all('abHcia', 'en')) && /而家排最後/.test(all('abHcia', 'zh')) && /a private plan pays before the government’s own drug plans/.test(d.en.body.join()) && /私人計劃要賠先過政府自己嘅藥物計劃/.test(d.zh.body.join()), 'step 36: in Alberta the private plan pays first and the public drug plan last, EN + 繁中');
  ok(/It counts days, not the bill/.test(all('ifecMed', 'en')) && /唔係計張單/.test(all('ifecMed', 'zh')) && /That form follows the bill/.test(all('ifecCi', 'en')) && /呢種跟住張單行/.test(all('ifecCi', 'zh')), 'step 36: fixed sums are kept apart from bills, and the critical illness type that follows the bill is named, EN + 繁中');
  ok(/Hiding the first payment is not/.test(all('hkfiFile', 'en')) && /隱瞞第一間已經賠咗，就唔係/.test(all('hkfiFile', 'zh')) && /be slow to drop your own cover/.test(d.en.body.join()) && /唔好因為公司有保障，就急住取消自己嗰份/.test(d.zh.body.join()), 'step 36: hiding the first payment is wrong, and nobody is told to drop their own cover, EN + 繁中');
  const to = ['cover-through-work', 'when-a-claim-is-refused', 'checking-your-cover-each-year'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 36 points to three dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /an official order for which medical policy pays first/.test(u[0].en) && /邊份醫療保單先賠嘅官方次序/.test(u[0].zh) && /dates from 2016/.test(u[1].en) && /2016 年出/.test(u[1].zh), 'step 36 says plainly, without a number, what is unpublished and that the guideline is older than Alberta’s new law');
  ok([d.en, d.zh].every(x => ['Kenneth Arrow', 'Mark Pauly'].every(g => x.deeper.join().includes(g))), 'step 36 names the studies it leans on, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Tell each insurer about the other/.test(en) && /never claim the same cost twice/.test(en) && /Amounts (and rules )?change/.test(en) && /Education, never advice/.test(en) && /要話俾每間保險公司知你有另一份保單/.test(zh) && /同一筆錢千祈唔好索償兩次/.test(zh) && /金額(同規則)?會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 36 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 37: when a baby is coming, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-a-baby-is-coming');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 37 dissection when-a-baby-is-coming is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkBabyFee', 'hkBabyAnte', 'hkBabyLeave', 'hkBabyDad', 'hkBabyBonus', 'hkBabyVhis', 'hkBabyAge', 'hkBabyTen', 'hkBabyFwd', 'hkBabyCigna', 'abBabyCare', 'abBabyMidwife', 'caBabyEi', 'caBabyEiNext', 'caBabyElig', 'abBabyLeave', 'abBabyBirth', 'abBabyAdd', 'abBabyKid', 'abBabyWork'], srcs = own.map(k => R[k].src);
  const market = ['tenBaby', 'fwdBaby', 'cignaBaby'];
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 37: every source has a block and a figure; insurers and the comparison site are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 37 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const F = R.hkBabyFee, M = R.hkBabyLeave, P = R.hkBabyDad, B = R.hkBabyBonus, T = R.hkBabyTen, W = R.hkBabyFwd, C = R.hkBabyCigna, E = R.caBabyEi, X = R.caBabyEiNext, L37 = R.abBabyLeave, bed = R.hkPubFees.bedDay;
  ok([M, P, W, C].every(x => /^[0-9a-f]{32}$/.test(x.md5)) && R.hkBabyVhis.src === R.hkVhisGrace.src && R.hkBabyAge.src === R.hkOldRules.src && R.abBabyWork.src === R.abGov.src, 'step 37: four new PDFs are pinned, three keep their owners’ pins');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    haBaby: [[hk(bed) + ' a day', '每日 ' + hk(bed)], ['three days, ' + hk(bed * F.days), '即係 ' + hk(bed * F.days)], ['at least ' + hk(F.booked), '最少 ' + hk(F.booked)], [hk(F.unbooked) + ' without', '冇嘅話 ' + hk(F.unbooked)]],
    haAnte: [['since 6 July 2026', '由 2026 年 7 月 6 日起']],
    ldMat: [['maternity leave: ' + M.weeks + ' weeks', '就有 ' + M.weeks + ' 個星期'], ['capped at ' + hk(M.cap), '上限係 ' + hk(M.cap)], ['not less than ' + M.after + ' weeks', '做滿 ' + M.after + ' 個星期']],
    ldPat: [['paternity leave: ' + P.days + ' days', '每次分娩 ' + P.days + ' 日'], ['from ' + P.before + ' weeks before the expected date to ' + P.until + ' weeks from the birth', '預產期前 ' + P.before + ' 個星期到出世起計 ' + P.until + ' 個星期'], ['after ' + P.after + ' weeks', '做滿 ' + P.after + ' 個星期']],
    csoBonus: [[hk(B.first) + ' for a baby', '嘅 BB 有 ' + hk(B.first)], [hk(B.second) + ' for a second', '仔女有 ' + hk(B.second)], [B.days + ' days after', B.days + ' 日內'], [B.months + ' calendar months', B.months + ' 個月內']],
    vhisTpl: [['six (' + R.hkBabyVhis.months + ') months', '出世 ' + R.hkBabyVhis.months + ' 個月內']],
    vhisRules: [[R.hkOldRules.fromDays + ' days', '最早 ' + R.hkOldRules.fromDays + ' 日']],
    tenBaby: [['9, 9, 12 and 18 months', '9、9、12 同 18 個月'], [hk(T.premiums[0]) + ' to ' + hk(T.premiums[3]), hk(T.premiums[0]) + ' 至 ' + hk(T.premiums[3])], [hk(T.natural[0]) + ' to ' + hk(T.natural[3]), hk(T.natural[0]) + ' 至 ' + hk(T.natural[3])], ['in April 2025', '2025 年 4 月']],
    fwdBaby: [['for ' + W.listed + ' listed complications', '賠 ' + W.listed + ' 種列明併發症'], ['at least ' + W.months + ' months', '最少 ' + W.months + ' 個月']],
    cignaBaby: [['covered for ' + C.months + ' months', '受保滿 ' + C.months + ' 個月'], ['up to ' + C.newbornDays + ' days', '最長 ' + C.newbornDays + ' 日']],
    eiBaby: [[E.mother + ' weeks of maternity', E.mother + ' 週生育福利'], ['up to ' + E.standard.weeks + ' weeks for one parent, ' + E.standard.shared + ' if shared, at ' + E.standard.pct + '%', '最多 ' + E.standard.weeks + ' 週，分享就 ' + E.standard.shared + ' 週，收入嘅 ' + E.standard.pct + '%'], ['up to ' + E.extended.weeks + ' weeks for one parent, ' + E.extended.shared + ' if shared, at ' + E.extended.pct + '%', '最多 ' + E.extended.weeks + ' 週，分享就 ' + E.extended.shared + ' 週，收入嘅 ' + E.extended.pct + '%'], [ca(E.standard.max) + ' and ' + ca(E.extended.max) + ' a week', ca(E.standard.max) + ' 同 ' + ca(E.extended.max)]],
    eiRates: [['rises to ' + ca(X.max), '升到 ' + ca(X.max)], ['about ' + ca(D.eiWeekly(X.insurable, E.extended.pct)), '約 ' + ca(D.eiWeekly(X.insurable, E.extended.pct))]],
    eiBabyElig: [['at least ' + R.caPubEi.hours + ' hours', '做滿 ' + R.caPubEi.hours + ' 個鐘'], ['more than ' + R.caPubEi.dropPct + '%', '多過 ' + R.caPubEi.dropPct + '%']],
    abLeave: [['after ' + L37.after + ' days', '做滿 ' + L37.after + ' 日'], [L37.mother + ' weeks of maternity leave and ' + L37.parent + ' weeks of parental leave', L37.mother + ' 週產假同 ' + L37.parent + ' 週育兒假']],
    abBirth: [['about ' + R.abBabyBirth.weeks + ' weeks', '約 ' + R.abBabyBirth.weeks + ' 週'], [ca(R.abBabyBirth.cert), ca(R.abBabyBirth.cert)]],
    ahcipKid: [['at least ' + R.abBabyKid.months + ' months', '最少 ' + R.abBabyKid.months + ' 個月']],
    abGovPlan: [['within ' + R.abBabyWork.days + ' days', R.abBabyWork.days + ' 日內']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 37 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(D.eiWeekly(E.insurable, E.standard.pct) === E.standard.max && D.eiWeekly(E.insurable, E.extended.pct) === E.extended.max && D.eiWeekly(X.insurable, E.standard.pct) === X.max && R.caPubEiAmt.quotes.max.includes('$' + X.max), 'step 37 eiWeekly gives the three published weekly maximums, so the computed fourth stands');
  ok(L37.mother === E.mother + 1 && L37.parent === E.extended.weeks + 1, 'step 37: Alberta’s leaves are one week longer than the federal benefit, as the figure says');
  // the teaching example is computed by the rule, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), std = D.leavePay(1000, E.standard.pct, E.standard.weeks), ext = D.leavePay(1000, E.extended.pct, E.extended.weeks);
  ok(!!t && [t.en, t.zh].every(x => [hk(D.leavePay(1000, M.pct, 1)), hk(D.leavePay(1000, M.pct, M.weeks * 7)), hk(D.leavePay(1000, P.pct, P.days)), ca(D.leavePay(1000, E.standard.pct, 1)), ca(D.leavePay(1000, E.standard.pct, E.mother) + std), ca(D.leavePay(1000, E.extended.pct, 1)), ca(ext), ca(std)].every(v => x.includes(v)) && x.includes(' ' + (E.extended.weeks - E.standard.weeks) + ' ')), 'step 37 teaching example == leavePay, EN + 繁中');
  ok(D.leavePay(1000, E.standard.pct, 1) <= E.standard.max && D.leavePay(1000, M.pct, 28) <= M.cap, 'step 37 teaching example stays under the weekly maximum and Hong Kong’s cap, so no ceiling is hidden');
  // the dangerous mistakes: a policy bought once pregnant, complications sold as a birth, a newborn thought to be covered, a missed deadline
  ok(/assume this pregnancy is not covered until the insurer says otherwise in writing/.test(d.en.body.join()) && /就當今次懷孕冇得保，除非保險公司用書面話有/.test(d.zh.body.join()), 'step 37: a policy bought during a pregnancy is not relied on, EN + 繁中');
  ok(/covers trouble and not a normal birth/.test(all('fwdBaby', 'en')) && /保出事，唔保正常分娩/.test(all('fwdBaby', 'zh')), 'step 37: cover for complications is not called cover for a birth, EN + 繁中');
  ok(/A newborn is not on your medical policy just because you are/.test(d.en.body.join()) && /你有醫保，唔等於初生嬰兒都有/.test(d.zh.body.join()) && /not a promise to accept/.test(all('vhisRules', 'en')) && /唔等於一定收/.test(all('vhisRules', 'zh')), 'step 37: the baby needs its own cover and may be refused, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation|Examples, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))), 'step 37: every insurer’s plan is an example, never a recommendation, EN + 繁中');
  const to = ['cover-for-a-child', 'cover-through-work', 'when-you-work-for-yourself', 'moving-with-a-policy'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 37 points to four dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /how many families have maternity cover/.test(u[0].en) && /有幾多家庭有生育保險/.test(u[0].zh) && /time limit for adding a newborn/.test(u[1].en) && /初生嬰兒加入公共醫療計劃嘅官方期限/.test(u[1].zh), 'step 37 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['George Akerlof', 'Schmit', 'Sydnor'].every(g => x.deeper.join().includes(g))), 'step 37 names the studies it leans on, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Check the waiting period before you rely on a policy/.test(en) && /claim (them|the public benefits) in time/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /靠保單之前，先查清楚等候期/.test(zh) && /要趕喺期限之前申請/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 37 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 38: when you are off sick for a long time, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-are-off-sick-for-a-long-time');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 38 dissection when-you-are-off-sick-for-a-long-time is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkSickPay', 'hkSickEnd', 'hkSickProt', 'hkSickEoc', 'hkSickWork', 'hkSickYf', 'hkSickMsig', 'caSickEi', 'caSickCert', 'caSickApply', 'caSickWait', 'abSickLeave', 'caSickOrder', 'abSickDir', 'abSickLtd', 'caSickCpp'], srcs = own.map(k => R[k].src).concat('eiRates');
  const market = ['yfIncome', 'msigCare'];
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 38: every source has a block and a figure; the two insurers are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 38 ' + k + ': the quoted words in both languages == block'));
  ok([all('eiRates', 'en'), all('eiRates', 'zh')].every(x => x.includes(R.caPubEiAmt.quotes.max)), 'step 38: the 2027 maximum is quoted from its owner, caPubEiAmt');
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const P = R.hkSickPay, E = R.hkSickEnd, V = R.hkSickProt, I = R.hkSickWork, Y = R.hkSickYf, M = R.hkSickMsig, A = R.caPubEiAmt, Q = R.caPubEi, W = R.caSickWait, L38 = R.abSickLeave, O = R.caSickOrder, G = R.abSickDir, T = R.abSickLtd, C = R.caSickCpp;
  const max26 = R.caBabyEi.standard.max, max27 = R.caBabyEiNext.max;
  ok([P, E, V, R.hkSickEoc, Y].every(x => /^[0-9a-f]{32}$/.test(x.md5)) && I.src === R.hkWorkDeath.src && T.src === R.abGov.src && !I.md5 && !T.md5, 'step 38: five new PDFs are pinned, two keep their owners’ pins');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    ldSick: [['past ' + P.firstMonths + ' months', '過去 ' + P.firstMonths + ' 個月'], [P.first + ' for each month worked in the first ' + P.firstMonths + ' months, then ' + P.later + ' a month', '頭 ' + P.firstMonths + ' 個月每做滿一個月有 ' + P.first + ' 日，之後每個月 ' + P.later + ' 日'], [D.paidSickDays(12) + ' days after one year, ' + D.paidSickDays(24) + ' after two and the full ' + D.paidSickDays(36) + ' after three', '做滿一年有 ' + D.paidSickDays(12) + ' 日，兩年 ' + D.paidSickDays(24) + ' 日，三年就儲滿 ' + D.paidSickDays(36) + ' 日'], ['first ' + P.open + ' paid days', '頭 ' + P.open + ' 日'], ['other ' + P.checked + ',', '其餘 ' + P.checked + ' 日'], ['one to three days', '一至三日']],
    ldEnd: [['up to ' + hk(E.fine), '最高罰款 ' + hk(E.fine)]],
    ldProt: [['at least ' + V.months + ' months', '做滿 ' + V.months + ' 個月'], ['within ' + V.claimMonths + ' months', V.claimMonths + ' 個月內']],
    ldGuide: [['up to ' + I.months + ' months, or up to ' + I.more + ' more', '最長 ' + I.months + ' 個月，法庭批准可以再加最多 ' + I.more + ' 個月'], ['four-fifths of the difference', '差額嘅五分四']],
    yfIncome: [['wait of ' + Y.waits.join(' or ') + ' days', '可以揀 ' + Y.waits.join(' 日或者 ') + ' 日'], [Y.arrears + ' days after that', '再過 ' + Y.arrears + ' 日'], [Y.pct + '% of the first ' + hk(Y.upTo) + ' of monthly income and ' + Y.restPct + '% of the rest', '頭 ' + hk(Y.upTo) + ' 嘅 ' + Y.pct + '% 加其餘嘅 ' + Y.restPct + '%'], ['up to ' + Y.years + ' years or to age ' + Y.toAge, '最長 ' + Y.years + ' 年或者到 ' + Y.toAge + ' 歲'], [Y.ages.join(' to ') + ' to buy', Y.ages.join(' 至 ') + ' 歲'], ['first ' + Y.ownMonths + ' monthly payments', '頭 ' + Y.ownMonths + ' 期'], ['first ' + Y.newDays + ' days', '頭 ' + Y.newDays + ' 日']],
    msigCare: [[hk(M.high), hk(M.high)], [M.days + ' days', M.days + ' 日'], [hk(M.low) + ' a day', '每日 ' + hk(M.low)], ['first ' + M.wait + ' days', '頭 ' + M.wait + ' 日']],
    eiSickTop: [['up to ' + A.weeks + ' weeks at ' + A.pct + '%', '最長 ' + A.weeks + ' 週，俾收入嘅 ' + A.pct + '%'], [ca(max26) + ' a week', '每週最多 ' + ca(max26)]],
    eiRates: [['would get ' + ca(max27) + ', about ' + Math.round(max27 / 1800 * 100) + '%', '攞到 ' + ca(max27) + '，大約係人工嘅 ' + Math.round(max27 / 1800 * 100) + '%']],
    eiSick: [[Q.hours + ' insured hours', Q.hours + ' 個受保工時'], ['more than ' + Q.dropPct + '%', '多過 ' + Q.dropPct + '%']],
    eiSickApply: [['more than ' + R.caSickApply.weeks + ' weeks', '過咗 ' + R.caSickApply.weeks + ' 週']],
    eiSickAfter: [['about ' + W.firstDays + ' days', '之後 ' + W.firstDays + ' 日'], [W.reviewDays + ' days to ask', '有 ' + W.reviewDays + ' 日要求'], ['“' + W.wait + ' week', '有 ' + W.wait + ' 週']],
    abIllLeave: [['after ' + L38.after + ' days', '做滿 ' + L38.after + ' 日'], ['up to ' + L38.weeks + ' weeks', '最多 ' + L38.weeks + ' 週'], ['at least ' + L38.backWeeks + ' week’s', '最少 ' + L38.backWeeks + ' 週']],
    fcacDis: [['up to ' + O.shortMonths + ' months', '最長 ' + O.shortMonths + ' 個月'], [O.lowPct + '% to ' + O.highPct + '%', O.lowPct + '% 至 ' + O.highPct + '%'], ['after ' + O.ownYears + ' years', '過咗 ' + O.ownYears + ' 年']],
    abIllDir: [[G.firstYear[0] + ' days are at full pay and ' + G.firstYear[1] + ' days at ' + G.lowPct + '%', G.firstYear[0] + ' 日全薪、' + G.firstYear[1] + ' 日七成人工'], [G.sixthYear[0] + ' days are at full pay and ' + G.sixthYear[1] + ' at ' + G.lowPct + '%', G.sixthYear[0] + ' 日全薪、' + G.sixthYear[1] + ' 日七成人工']],
    abGovPlan: [['after ' + T.wait + ' work days', '病足 ' + T.wait + ' 個工作日'], [T.pct + '% of salary', '人工嘅 ' + T.pct + '%'], ['at least ' + T.otherJobPct + '%', '最少 ' + T.otherJobPct + '%']],
    cppDisGet: [['up to ' + C.back + ' months', '最多可以追返 ' + C.back + ' 個月'], ['start ' + C.wait + ' months', '之後 ' + C.wait + ' 個月']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 38 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(P.open + P.checked === P.cap && D.paidSickDays(0) === 0 && D.paidSickDays(35) === 116 && D.paidSickDays(36) === P.cap && D.paidSickDays(500) === P.cap, 'step 38 paidSickDays builds up and stops at the cap; the two classes of paid day add up to it');
  ok(L38.weeks === A.weeks + W.wait && G.days === T.wait && G.firstYear[0] + G.firstYear[1] === G.days && G.sixthYear[0] + G.sixthYear[1] === G.days, 'step 38: Alberta’s leave is as long as the federal benefit and its unpaid week; the staff sick pay runs to the day the long-term plan starts');
  // the teaching example is computed by the rule, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), rest = 52 - A.weeks - W.wait;
  ok(!!t && [t.en, t.zh].every(x => [hk(D.leavePay(1000, P.pct, 1)), hk(D.leavePay(1000, P.pct, P.cap)), hk(D.leavePay(1000, P.pct, D.paidSickDays(12))), ca(D.leavePay(1000, A.pct, 1)), ca(D.leavePay(1000, A.pct, A.weeks))].every(v => x.includes(v))) && t.en.includes(rest + ' weeks of it have no federal payment') && t.zh.includes('後面仲有 ' + rest + ' 週冇聯邦福利'), 'step 38 teaching example == leavePay and paidSickDays, EN + 繁中');
  ok(D.leavePay(1000, A.pct, 1) <= max26 && D.leavePay(1800, A.pct, 1) > max27, 'step 38: the C$1,000 example stays under the weekly maximum, the C$1,800 one is over it');
  // the dangerous mistakes: thinking the job is safe throughout, resigning, hospital cash for months at home, a work injury paid twice
  ok(/Once the paid days are used up, this rule no longer protects you/.test(all('ldEnd', 'en')) && /有薪日數用完，呢條規則就保護唔到你/.test(all('ldEnd', 'zh')), 'step 38: Hong Kong’s bar on dismissal is tied to paid days, EN + 繁中');
  ok(/but without pay/.test(d.en.body.join()) && /保留職位，但冇人工/.test(d.zh.body.join()) && /Do not resign before you know what you would give up/.test(d.en.body.join()) && /未搞清楚會冇咗啲乜之前，唔好辭職/.test(d.zh.body.join()), 'step 38: Alberta’s leave is unpaid, and nobody is nudged to resign, EN + 繁中');
  ok(/it counts days in a hospital bed/.test(d.en.body.join()) && /佢計瞓醫院嘅日數/.test(d.zh.body.join()), 'step 38: hospital cash is not called cover for months at home, EN + 繁中');
  ok(/You cannot have sickness allowance for the same days/.test(all('ldGuide', 'en')) && /同一日唔可以再攞疾病津貼/.test(all('ldGuide', 'zh')), 'step 38: a work injury and an ordinary illness are kept apart, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))), 'step 38: every insurer’s plan is an example, never a recommendation, EN + 繁中');
  const to = ['what-public-cover-already-gives', 'cover-through-work', 'when-you-work-for-yourself', 'keeping-cover-when-money-is-tight'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')) && d.zh.body.join().includes('「' + to[0].zh.title + '」') && all('cppDisGet', 'zh').includes('「' + to[0].zh.title + '」'), 'step 38 points to four dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /run out of paid sickness days/.test(u[0].en) && /用晒有薪病假/.test(u[0].zh) && /protected leave runs out before the illness does/.test(u[1].en) && /受保護嘅假期已經用完/.test(u[1].zh), 'step 38 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['David Autor', 'Mark Duggan', 'Jonathan Gruber', 'Bruce Meyer', 'Kip Viscusi', 'David Durbin'].every(g => x.deeper.join().includes(g))), 'step 38 names the studies it leans on, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/Get the medical certificate and apply in time/.test(en) && /Check the waiting period of a policy/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /醫生紙要攞齊，申請要趕喺期限之前/.test(zh) && /要查清楚保單嘅等候期/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 38 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 39: when you can no longer decide for yourself, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-can-no-longer-decide-for-yourself');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 39 dissection when-you-can-no-longer-decide-for-yourself is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkDecideLaw', 'hkDecideForm', 'hkDecideSign', 'hkDecideCount', 'hkDecidePlan', 'hkDecideGuard', 'hkDecideCourt', 'hkDecidePru', 'hkDecideSun', 'abDecideAct', 'abDecidePage', 'caDecideBenef', 'abDecideTrust', 'abDecideAgta', 'abDecidePay'], srcs = own.map(k => R[k].src), market = ['pruAppoint', 'sunIncap'];
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 39: every source has a block and a figure; the two insurers are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 39 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const W = R.hkDecideLaw, C = R.hkDecideCount.registered, G = R.hkDecideGuard, J = R.hkDecideCourt, P = R.hkDecidePru, S = R.hkDecideSun, A = R.abDecideAct, T = R.abDecideTrust, Y = R.abDecidePay;
  ok([R.hkDecideCount, S, A, R.abDecideAgta].every(x => /^[0-9a-f]{32}$/.test(x.md5)) && !Y.md5 && d.sources.find(x => x.id === Y.src).url === d.sources.find(x => x.id === 'abActCannot').url && /Acts\/I03\.pdf$/.test(R.abKeep.archived), 'step 39: four PDFs are pinned, the Insurance Act keeps its owner’s pin');
  const total = D.sum(Object.values(C));
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap501: [['within ' + W.signDays + ' days', W.signDays + ' 日內']],
    hkEpaReply: [['since ' + R.hkDecideSign.since, '由 ' + R.hkDecideSign.since + ' 年起']],
    hkEpaCount: [[n(C[2018]) + ' in 2018 and ' + n(C[2022]) + ' in 2022, or ' + n(total) + ' over the five years', '2018 年 ' + n(C[2018]) + ' 份，2022 年 ' + n(C[2022]) + ' 份，五年合共 ' + n(total) + ' 份']],
    hkGbFaq: [['up to ' + hk(G.monthly), '最多 ' + hk(G.monthly)]],
    hkCap136: [['at most ' + J.firstYears + ' year, and a renewed one at most ' + J.renewYears, '第一次最長 ' + J.firstYears + ' 年，續期最長 ' + J.renewYears + ' 年'], [J.certs + ' medical certificates', J.certs + ' 份醫生證明書']],
    pruAppoint: [['aged ' + P.age + ' or over', '年滿 ' + P.age + ' 歲'], ['reports from ' + P.doctors + ' doctors', P.doctors + ' 位醫生嘅報告']],
    sunIncap: [['up to ' + S.people + ' relatives aged ' + S.age + ' or over', '最多 ' + S.people + ' 位年滿 ' + S.age + ' 歲'], ['within ' + S.days + ' days', S.days + ' 日內']],
    abPoaAct: [[A.doctors + ' medical practitioners', A.doctors + ' 位醫生']],
    abTrustPage: [['up to ' + ca(T.fee), '最多 ' + ca(T.fee)], ['up to ' + T.urgentDays + ' days', '最多有 ' + T.urgentDays + ' 日'], ['takes ' + T.months + ' months', '要 ' + T.months + ' 個月']],
    abActCannot: [['after ' + Y.days + ' days', Y.days + ' 日之後']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 39 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), need = 25000 + 3000;
  ok(!!t && need > G.monthly && [t.en, t.zh].every(x => [hk(25000), hk(3000), hk(need), hk(G.monthly), hk(need - G.monthly), ca(250), ca(250 * T.months)].every(v => x.includes(v))) && t.en.includes(T.months + '-month wait') && t.zh.includes('等法庭 ' + T.months + ' 個月'), 'step 39 teaching example == the guardian’s limit and the trusteeship wait, EN + 繁中');
  // the dangerous mistakes: thinking a spouse may sign, an unregistered paper, an insurer’s form taken for a power of attorney, an attorney who changes the beneficiary, premiums left unpaid
  ok(/does not by itself give you the right to act on someone’s policy/.test(d.en.gist) && /都唔會自動有權處理佢張保單/.test(d.zh.gist), 'step 39: being family is not enough to act, EN + 繁中');
  ok(/has to register it with the High Court before using it/.test(d.en.body.join()) && /要先去高等法院登記，之後先用得/.test(d.zh.body.join()), 'step 39: Hong Kong’s power is registered before it is used, EN + 繁中');
  ok(/It is not a power of attorney/.test(all('pruAppoint', 'en')) && /佢唔係授權書/.test(all('pruAppoint', 'zh')) && /it is not a power of attorney/.test(d.en.deeper.join()) && /亦唔係授權書/.test(d.zh.deeper.join()), 'step 39: an insurer’s own form is never called a power of attorney, EN + 繁中');
  ok(/In Canada, an attorney cannot change who is paid by your life insurance/.test(d.en.body.join()) && /喺加拿大，受權人唔可以改你人壽保險嘅受益人/.test(d.zh.body.join()) && /only you can put that right/.test(all('caPoaGuide', 'en')) && /只有你自己可以改/.test(all('caPoaGuide', 'zh')), 'step 39: the beneficiary rule is stated for Canada, EN + 繁中');
  ok(/this does not count how many people have signed one/.test(all('hkEpaCount', 'en')) && /唔等於有幾多人簽咗/.test(all('hkEpaCount', 'zh')), 'step 39: registered is not the same as signed, EN + 繁中');
  ok(/That match is our reading, as the form does not mention insurance/.test(all('hkCap501A', 'en')) && /呢個係我哋嘅理解，表格冇提保險/.test(all('hkCap501A', 'zh')), 'step 39: what the form means for a policy is marked as our reading, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))), 'step 39: every insurer’s arrangement is an example, never a recommendation, EN + 繁中');
  const to = ['finding-and-claiming-a-policy', 'when-parents-grow-old', 'when-you-are-off-sick-for-a-long-time', 'keeping-cover-when-money-is-tight'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 39 points to four dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /whether an attorney may change a beneficiary/.test(u[0].en) && /受權人可唔可以改受益人/.test(u[0].zh) && /how many adults have an enduring power of attorney/.test(u[1].en) && /有幾多成年人有持久授權書/.test(u[1].zh), 'step 39 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['Lauren Hersch Nicholas', 'Sumit Agarwal', 'John Driscoll', 'Xavier Gabaix', 'David Laibson'].every(g => x.deeper.join().includes(g))) && /neither study looked at insurance/.test(d.en.deeper.join()) && /兩份研究都冇睇保險/.test(d.zh.deeper.join()), 'step 39 names the studies it leans on and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/sign while you still can/i.test(en) && /keep the premiums paid/i.test(en) && /ask a lawyer about the form/.test(en) && /Education, never advice/.test(en) && /趁仲決定到就要簽好/.test(zh) && /保費要繼續交/.test(zh) && /份文件點寫要問律師/.test(zh) && /教育，唔係建議/.test(zh), 'step 39 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 40: when you employ someone at home, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-employ-someone-at-home');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 40 dissection when-you-employ-someone-at-home is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkHomeMust', 'hkHomeCover', 'hkHomeLaw', 'hkHomeSec', 'hkHomeAxa', 'hkHomeChubb', 'abHomeReg', 'abHomeWcb', 'abHomeOpt', 'abHomeStd', 'abHomeAgency', 'caHomeCra', 'caHomeGuide', 'caHomeTfw', 'caHomeTd'], srcs = own.map(k => R[k].src), market = ['axaHelper', 'chubbPartTime', 'tdHome'];
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 40: every source has a block and a figure; the three policies are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 40 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const M = R.hkHomeMust, C = R.hkHomeCover, W = R.hkHomeLaw, A = R.hkHomeAxa, P = R.hkHomeChubb, S = R.abHomeStd, G = R.caHomeGuide, T = R.caHomeTd;
  ok([M, R.hkHomeSec, A, R.abHomeReg, R.abHomeOpt, T].every(x => /^[0-9a-f]{32}$/.test(x.md5)) && /^https:\/\/web\.archive\.org\//.test(R.abHomeReg.archived), 'step 40: six PDFs are pinned, the Alberta regulation through its archived copy');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkHelperLeaf: [['up to ' + hk(M.fine) + ' and ' + M.prison + ' years in prison', '罰 ' + hk(M.fine) + ' 同監禁 ' + M.prison + ' 年']],
    hkHelperFaq: [['at least HK$' + C.millions + ' million of cover per event', '最少要有 HK$' + C.millions + ' million（一億港元）保障']],
    hkCap282: [['within ' + W.reportDays + ' days, and a death within ' + W.deathDays + ' days', W.reportDays + ' 日內呈報；死亡要喺 ' + W.deathDays + ' 日內']],
    axaHelper: [[A.hospital.map(hk).join(' or ') + ' a year', '每年最多 ' + A.hospital.map(hk).join(' 或者 ')], ['the first ' + hk(A.excess) + ' of each admission', '每次入院首 ' + hk(A.excess)], ['up to ' + hk(A.clinic) + ' a year', '每年最多 ' + hk(A.clinic)], ['up to ' + hk(A.back), '最多 ' + hk(A.back)], ['in the first ' + A.wait + ' days', '頭 ' + A.wait + ' 日']],
    chubbPartTime: [['between ' + P.ages.join(' and '), P.ages.join(' 至 ') + ' 歲'], [P.hours + ' hours a week', '多過 ' + P.hours + ' 個鐘'], ['more than ' + hk(P.income) + ' a year', '多過 ' + hk(P.income)]],
    abDomestic: [[ca(S.month) + ' a month', '每月 ' + ca(S.month)], [ca(S.hour) + ' an hour', '每小時 ' + ca(S.hour)]],
    craT4001: [['can be ' + G.penaltyPct + '% of', '嘅 ' + G.penaltyPct + '%']],
    tdHome: [['at most ' + ca(T.maxWeek) + ' a week', '每週最多 ' + ca(T.maxWeek)], ['up to ' + T.weeks + ' weeks', '最多賠 ' + T.weeks + ' 個星期'], ['up to ' + ca(T.medical) + ' of medical care', '醫療費最多 ' + ca(T.medical)]]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 40 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), bill = 60000, wage = 600, top = Math.max(...A.hospital), third = wage * 2 / 3;
  ok(!!t && third > T.maxWeek && bill > top && [t.en, t.zh].every(x => [hk(bill), hk(top), hk(bill - top), ca(wage), ca(third), ca(T.maxWeek), ca(T.maxWeek * T.weeks), ca(wage * T.weeks)].every(v => x.includes(v))) && t.en.includes(T.weeks + ' weeks') && t.zh.includes(T.weeks + ' 個星期'), 'step 40 teaching example == the hospital limit and the weekly cap, EN + 繁中');
  // the dangerous mistakes: a part-time helper left uninsured, the compulsory policy taken for medical cover, no duty taken for no risk, an accident before the application
  ok(/including a part-time helper who comes once a week/.test(d.en.body.join()) && /包括一個星期嚟一次嘅兼職家傭/.test(d.zh.body.join()), 'step 40: a part-time helper is inside Hong Kong’s duty to insure, EN + 繁中');
  ok(/The compulsory insurance does not cover it/.test(d.en.body.join()) && /強制嗰份保險唔包呢樣/.test(d.zh.body.join()), 'step 40: the compulsory policy is not medical cover, EN + 繁中');
  ok(/That contract is only for helpers from abroad/.test(d.en.body.join()) && /呢份合約只適用於由外地嚟嘅家傭/.test(d.zh.body.join()), 'step 40: free medical treatment belongs to the contract for helpers from abroad, EN + 繁中');
  ok(/it leaves a gap/.test(d.en.body.join()) && /留低咗個窿/.test(d.zh.body.join()) && /an accident before you apply is not covered/.test(all('wcbOptional', 'en')) && /申請之前嘅意外唔包/.test(all('wcbOptional', 'zh')), 'step 40: no duty in Alberta is not no risk, and joining covers nothing before the application, EN + 繁中');
  ok(/An agency that only introduces someone to you does not take over your duties/.test(d.en.body.join()) && /淨係介紹人俾你嘅中介，唔會代你負起責任/.test(d.zh.body.join()) && /Other laws may draw the line elsewhere/.test(all('abCaregiver', 'en')) && /其他法例可能唔同/.test(all('abCaregiver', 'zh')), 'step 40: who the employer is comes first, and the Alberta line is for employment standards only, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))) && /Ask your insurer what its Alberta policy says/.test(all('tdHome', 'en')) && /要問保險公司 Alberta 嘅保單點寫/.test(all('tdHome', 'zh')), 'step 40: every policy is an example, never a recommendation, EN + 繁中');
  const to = ['when-you-are-off-sick-for-a-long-time', 'when-parents-grow-old', 'when-you-work-for-yourself', 'cover-through-work'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 40 points to four dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /how many households employ a helper without insurance/.test(u[0].en) && /有幾多家庭請家傭但冇買保險/.test(u[0].zh) && /how many homes employ someone/.test(u[1].en) && /有幾多個家庭請人喺屋企做嘢/.test(u[1].zh), 'step 40 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['Price Fishback', 'Shawn Kantor', 'Steven Shavell'].every(g => x.deeper.join().includes(g))) && /neither is about private homes/.test(d.en.deeper.join()) && /兩份都唔係講私人住宅/.test(d.zh.deeper.join()), 'step 40 names the studies it leans on and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/insure before the first day of work/i.test(en) && /read what the policy leaves out/i.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /開工第一日之前就要買好保險/.test(zh) && /要睇清楚保單唔包啲乜/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 40 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 41: when you rent your home, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-rent-your-home');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 41 dissection when-you-rent-your-home is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = ['hkRentLaw', 'hkRentReg', 'hkRentCc', 'hkRentLeak', 'hkRentPrh', 'hkRentPrhLeak', 'hkRentAxa', 'hkRentQbe', 'abRentAct', 'abRentStart', 'abRentFire', 'caRentFcac', 'caRentTd'], srcs = own.map(k => R[k].src), market = ['axaHome', 'qbeHome', 'tdTenant'];
  ok(d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : s === 'clicLeak' ? 'reported' : 'official'))), 'step 41: every source has a block and a figure; three policies are market, the legal information site is reported, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes(q) && all(R[k].src, 'zh').includes(q)), 'step 41 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v), sum = a => a.reduce((x, y) => x + y, 0);
  const W = R.hkRentLaw, G = R.hkRentReg, C = R.hkRentCc, P = R.hkRentPrh, K = R.hkRentPrhLeak, A = R.hkRentAxa, Q = R.hkRentQbe, T = R.caRentTd;
  ok([A, Q, R.abRentAct, R.abRentFire, T].every(x => /^[0-9a-f]{32}$/.test(x.md5)) && /^https:\/\/web\.archive\.org\//.test(R.abRentAct.archived), 'step 41: five PDFs are pinned, the tenancies Act through its archived copy');
  const paid = sum(P.paid), closed = paid + sum(P.unpaid), top = A.stay.length - 1;
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap344: [['supplied within ' + W.copyDays + ' days', '喺 ' + W.copyDays + ' 日內提供']],
    hkCap344b: [['at least HK$' + G.millions + ' million for one event', '每宗事故最少 HK$' + G.millions + ' million（一千萬港元）']],
    ccHomeIns: [['compared ' + C.schemes + ' schemes in ' + C.year, '喺 ' + C.year + ' 年比較過 ' + C.schemes + ' 個計劃'], ['from ' + C.stay.map(hk).join(' to ') + ' a year', '每年 ' + C.stay.map(hk).join(' 至 ') + ' 不等'], ['from ' + C.excess.map(hk).join(' to '), '由 ' + C.excess.map(hk).join(' 至 ') + ' 不等']],
    lcqPrhClaim: [['Of the ' + closed + ' claims closed', closed + ' 宗已完結嘅索償'], [paid + ' were paid', '有 ' + paid + ' 宗獲賠']],
    lcqPrhLeak: [[n(K.cases) + ' cases in ' + K.year, K.year + ' 年收到 ' + n(K.cases) + ' 宗'], ['loses ' + K.points + ' points', '扣七分']],
    axaHome: [['up to ' + hk(A.things[0]) + ' to ' + hk(A.things[top]), '最多保 ' + hk(A.things[0]) + ' 至 ' + hk(A.things[top])], ['up to ' + hk(A.stayDay[0]) + ' a day and ' + hk(A.stay[0]) + ' in all', '每日最多 ' + hk(A.stayDay[0]) + '、合共最多 ' + hk(A.stay[0])], ['up to ' + hk(A.stayDay[top]) + ' a day and ' + hk(A.stay[top]), '每日最多 ' + hk(A.stayDay[top]) + '、合共最多 ' + hk(A.stay[top])], [A.liability.map(hk).join(' or '), A.liability.map(hk).join(' 或者 ')], ['the first ' + hk(A.first) + ', or ' + hk(A.old) + ' if the building is 41 to 60 years old', '首 ' + hk(A.first) + ' 自己俾；樓齡 41 至 60 年就係首 ' + hk(A.old)], ['over 40 years old, you pay the first ' + hk(A.liabOld), '首 ' + hk(A.liabOld) + ' 自己俾']],
    qbeHome: [['up to ' + Q.months + ' months', '最長賠 ' + Q.months + ' 個月']],
    tdTenant: [['up to ' + T.evacDays + ' days', '最多賠 ' + T.evacDays + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 41 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), nights = 40, rate = 900, room = nights * rate, pays = Math.min(A.stay[0], nights * Math.min(rate, A.stayDay[0])), claim = 20000, things = 30000, stay = 45 * 140;
  ok(!!t && room > pays && claim > A.liabOld && [t.en, t.zh].every(x => [hk(rate), hk(room), hk(A.stayDay[0]), hk(A.stay[0]), hk(room - pays), hk(claim), hk(A.liabOld), hk(claim - A.liabOld), ca(things), ca(140), ca(things + stay)].every(v => x.includes(v))) && t.en.includes(nights + ' nights') && t.zh.includes(nights + ' 晚') && t.en.includes('45 nights') && t.zh.includes('45 晚'), 'step 41 teaching example == the plan’s daily and total limits and the first part of a water claim, EN + 繁中');
  // the dangerous mistakes: the building's policy taken for cover of your things, only the owner answering for a leak, an old clause read as today's, a silent law read as a ban or a duty, rent stopped without paper
  ok(/The law does not make that policy cover the things inside your flat/.test(d.en.body.join()) && /法例冇規定嗰份保單要包你單位入面嘅嘢/.test(d.zh.body.join()) && /It does not require cover for damaged belongings/.test(all('hkCap344b', 'en')) && /冇要求包整壞咗嘅財物/.test(all('hkCap344b', 'zh')), 'step 41: the building’s compulsory policy is not cover for a tenant’s things, EN + 繁中');
  ok(/the owner is usually the first person to be held responsible/.test(d.en.body.join()) && /But a tenant can be sued too/.test(d.en.body.join()) && /通常首先要負責嘅都係業主/.test(d.zh.body.join()) && /但租客一樣可以俾人告/.test(d.zh.body.join()), 'step 41: a leak can land on the owner and on the tenant, EN + 繁中');
  ok(/In 2008 the government said/.test(d.en.body.join()) && /政府喺 2008 年講過/.test(d.zh.body.join()) && /It is old, so read your own agreement/.test(all('lcqPrhClaim', 'en')) && /資料已經好舊，要睇返自己份租約/.test(all('lcqPrhClaim', 'zh')), 'step 41: the public housing clause is dated and sends the reader to their own agreement, EN + 繁中');
  ok(/neither makes a tenant insure nor bans a lease from asking/.test(all('abRta', 'en')) && /current as of 15 May 2025/.test(all('abRta', 'en')) && /冇規定租客要買，亦冇禁止租約要求你買/.test(all('abRta', 'zh')) && /截至 2025 年 5 月 15 日/.test(all('abRta', 'zh')), 'step 41: Alberta’s Act is silent, which is neither a ban nor a duty, in the version read, EN + 繁中');
  ok(/Get that in writing before you stop/.test(all('abFireTen', 'en')) && /停交之前要有書面確認/.test(all('abFireTen', 'zh')), 'step 41: rent is not stopped before it is in writing, EN + 繁中');
  ok(/if I damage the flat I rent, does this pay the landlord\?/.test(d.en.body.join()) && /如果我整壞咗租嚟嘅單位，呢份保單會唔會賠俾業主？/.test(d.zh.body.join()), 'step 41: the reader is told to ask about damage to the rented home, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))) && /Ask your insurer what its Alberta policy says/.test(all('tdTenant', 'en')) && /要問保險公司 Alberta 嘅保單點寫/.test(all('tdTenant', 'zh')), 'step 41: every policy is an example, never a recommendation, EN + 繁中');
  const to = ['when-you-take-a-mortgage', 'when-you-employ-someone-at-home', 'reading-a-policy-before-you-sign', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 41 points to four dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /how many tenants have home insurance/.test(u[0].en) && /有幾多租客買咗家居保險/.test(u[0].zh) && /how many tenants in the province have insurance/.test(u[1].en) && /省內有幾多租客買咗保險/.test(u[1].zh), 'step 41 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['John Hood', 'William Stein', 'Claire McCann', 'Mark Browne', 'Robert Hoyt'].every(g => x.deeper.join().includes(g))) && /neither is about Hong Kong or Alberta/.test(d.en.deeper.join()) && /兩份都唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 41 names the studies it leans on and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/do not count on the landlord’s/i.test(en) && /insurance to replace your belongings/.test(en) && /read what the policy leaves out/i.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /唔好指望業主/.test(zh) && /賠返你啲家當/.test(zh) && /要睇清楚保單唔包啲乜/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 41 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 42: when you drive, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-drive');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 42 dissection when-you-drive is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hkCar|abCar)[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaCar', 'qbeCar'];
  ok(own.length === 17 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 42: every source has a block and a figure; two policies are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 42 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v), mil = t => 'HK$' + (t / 1000).toFixed(1) + ' million';
  const W = R.hkCarLaw, B = R.hkCarMib, S = R.hkCarMibStats, C = R.hkCarCc, A = R.hkCarAxa, Q = R.hkCarQbe, F = R.abCarFine, P = R.abCarForm, N = R.abCarNew, V = R.abCarFund, U = R.abCarPaper;
  ok([S, A, Q, R.abCarMin, F, P, U, N].every(x => /^[0-9a-f]{32}$/.test(x.md5)) && [R.abCarMin, F].every(x => /^https:\/\/web\.archive\.org\//.test(x.archived)), 'step 42: eight PDFs are pinned, the two Alberta Acts through their archived copies');
  const top = A.discount.length - 1;
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap272: [['up to ' + W.jailMonths + ' months in prison', '最長監禁 ' + W.jailMonths + ' 個月'], ['for ' + W.banMonths + ' months to ' + W.banYears + ' years', '停牌 ' + W.banMonths + ' 個月至 ' + W.banYears + ' 年']],
    hkCap272a: [['at least HK$' + R.hkCarReg.millions + ' million for one event', '每宗事故最少要保 HK$' + R.hkCarReg.millions + ' million']],
    tdMotor: [['up to ' + hk(R.hkCarTd.fine), '最高 ' + hk(R.hkCarTd.fine)]],
    mibHelp: [['not paid within ' + B.unpaidDays + ' days', B.unpaidDays + ' 日內都冇俾'], ['or within ' + B.writeDays + ' days after', '開始後 ' + B.writeDays + ' 日內']],
    mibStats: [[S.none.cases + ' cases under “No Insurance”, for about ' + mil(S.none.thousands), '（“No Insurance”）有 ' + S.none.cases + ' 宗，涉及約 ' + mil(S.none.thousands)], [S.run.cases + ' under “Hit and Run”, for about ' + mil(S.run.thousands), '（“Hit and Run”）有 ' + S.run.cases + ' 宗，涉及約 ' + mil(S.run.thousands)], ['its ' + S.year + ' figures', S.year + ' 年嘅數字']],
    ccMotor: [['in ' + C.year, '喺 ' + C.year + ' 年'], ['nearly ' + C.times + ' times', '近 ' + C.times + ' 倍'], ['from ' + C.theft.map(hk).join(' to '), '由 ' + C.theft.map(hk).join(' 至 ') + ' 不等'], ['from HK$' + C.property[0] + ' million to HK$' + C.property[1] + ' million', '由 HK$' + C.property[0] + ' million（二百萬）至 HK$' + C.property[1] + ' million（五百萬）']],
    axaCar: [['injury to others up to ' + hk(A.injury), '傷亡，每宗事故最多 ' + hk(A.injury)], ['property up to ' + hk(A.property), '財物最多 ' + hk(A.property)], ['up to ' + hk(A.medical) + ' in all', '合共最多 ' + hk(A.medical)], ['under ' + A.youngAge + ', or has held a licence for less than ' + A.newYears + ' years', '未夠 ' + A.youngAge + ' 歲，或者攞牌未夠 ' + A.newYears + ' 年'], ['from ' + A.discount[0] + '% after one year to ' + A.discount[top] + '% after five', '由一年減 ' + A.discount[0] + '% 到五年減 ' + A.discount[top] + '%']],
    qbeCar: [['up to ' + hk(Q.property) + ' for one event', '每宗事故最多保 ' + hk(Q.property)]],
    abInsAuto: [[ca(R.abCarMin.least) + ', for injury, death and property together', '唔可以少過 ' + ca(R.abCarMin.least)]],
    abTsaIns: [[F.first.map(ca).join(' to ') + ' the first time', '初犯罰款 ' + F.first.map(ca).join(' 至 ')], [F.again.map(ca).join(' to ') + ' for another within ' + F.againYears + ' years', F.againYears + ' 年內再犯罰 ' + F.again.map(ca).join(' 至 ')]],
    abSpf1: [['up to ' + ca(P.medical) + ' a person, for ' + P.medicalYears + ' years', '每人最多賠 ' + ca(P.medical) + '，計到意外後 ' + P.medicalYears + ' 年'], [P.pct + '% of your average gross weekly pay, up to ' + ca(P.week) + ' a week, for up to ' + P.weeks + ' weeks, but nothing for the first seven days', P.pct + '%，每週最多 ' + ca(P.week) + '，最長 ' + P.weeks + ' 週，但頭七日冇得賠']],
    abCare25: [[U.usual.map(ca).join(' or '), U.usual.map(ca).join(' 或者 ')]],
    abBenefits: [[N.pct + '% of net income', '淨收入嘅 ' + N.pct + '%'], ['up to ' + ca(N.gross) + ' a year', '最多去到 ' + ca(N.gross)]],
    abMvac: [['up to ' + ca(V.most) + ' in all', '合共最多賠 ' + ca(V.most)], ['within ' + V.runDays + ' days', V.runDays + ' 日內']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 42 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), harm = 2300000, repair = 60000, first = 8000, award = 1200000, pay = 1000, weekly = pay * P.pct / 100;
  ok(!!t && harm > A.property && weekly > P.week && U.usual[1] > award && [t.en, t.zh].every(x => [hk(harm), hk(A.property), hk(harm - A.property), hk(repair), hk(first), hk(repair - first), ca(award), ca(R.abCarMin.least), ca(award - R.abCarMin.least), ca(U.usual[1]), ca(pay), P.pct + '%', ca(weekly), ca(P.week)].every(v => x.includes(v))) && /an accident in 2026/.test(t.en) && /2026 年嘅意外/.test(t.zh), 'step 42 teaching example == the property limit, the legal minimum and the weekly benefit, dated 2026, EN + 繁中');
  // the dangerous mistakes: compulsory cover read as cover for your car, old and new Alberta rules mixed, a fund read as the driver's own cover, "may pay" read as "will pay"
  ok(/It does not require cover for other people’s property, for your own injuries or for your own car/.test(d.en.body.join()) && /佢冇規定要保人哋嘅財物、你自己嘅傷，或者你自己架車/.test(d.zh.body.join()), 'step 42: Hong Kong’s compulsory cover stops at injury and death of others, EN + 繁中');
  ok(/for the share that was not your fault/.test(d.en.body.join()) && /唔係你錯嗰個比例/.test(all('abSpf1', 'zh')) && /Both are optional/.test(d.en.body.join()) && /兩樣都係自選/.test(d.zh.body.join()), 'step 42: Alberta pays for your car only for the share not your fault; collision and comprehensive are optional, EN + 繁中');
  ok(/^Alberta, accidents up to 31 December 2026/.test(all('abSpf1', 'en')) && /^Alberta，2026 年 12 月 31 日或之前嘅意外/.test(all('abSpf1', 'zh')) && /^Alberta, accidents from 1 January 2027/.test(all('abBenefits', 'en')) && /^Alberta，2027 年 1 月 1 日起嘅意外/.test(all('abBenefits', 'zh')) && /The date of the accident decides, not the date you renew/.test(d.en.body.join()) && /睇嘅係意外嗰日，唔係你續保嗰日/.test(d.zh.body.join()), 'step 42: Alberta’s old limits and Care-First each carry their dates, and the accident date decides, EN + 繁中');
  ok(/it may pay, but does not have to/.test(d.en.body.join()) && /佢可以酌情俾錢，但冇責任一定要俾/.test(d.zh.body.join()) && ['mibHelp', 'abMvac'].every(s => /property damage/.test(all(s, 'en')) && /財物損失/.test(all(s, 'zh'))), 'step 42: an unknown driver means the Bureau may pay, not must; neither fund pays for property, EN + 繁中');
  ok(/That fund is not a free policy for the driver/.test(d.en.deeper.join()) && /唔係送俾司機嘅免費保單/.test(d.zh.deeper.join()), 'step 42: the last-resort fund is for victims, EN + 繁中');
  ok(/no reason to drive uninsured/.test(d.en.deeper.join()) && /亦唔係叫你冇保險揸車/.test(d.zh.deeper.join()) && [d.en.gist, d.en.body[d.en.body.length - 1]].every(x => /[Nn]ever (let anyone drive your car|drive) uninsured/.test(x)) && [d.zh.gist, d.zh.body[d.zh.body.length - 1]].every(x => /千祈唔好/.test(x)), 'step 42: never read as a reason to drive uninsured, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))) && /The figures are old/.test(all('ccMotor', 'en')) && /數字已經好舊/.test(all('ccMotor', 'zh')), 'step 42: a policy is an example, never a recommendation, and the 2017 survey is called old, EN + 繁中');
  const to = ['who-you-are-buying-from', 'reading-a-policy-before-you-sign', 'when-you-are-off-sick-for-a-long-time', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 42 points to four dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /how many cars on the road have no insurance/.test(u[0].en) && /有幾多架車冇保險/.test(u[0].zh) && /how many drivers have no insurance/.test(u[1].en) && /有幾多司機冇保險/.test(u[1].zh), 'step 42 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['William Vickrey', 'Aaron Edlin', 'Alma Cohen', 'Rajeev Dehejia'].every(g => x.deeper.join().includes(g))) && /We read Edlin’s account, not Vickrey’s full paper/.test(d.en.deeper.join()) && /唔係 Vickrey 篇文嘅全文/.test(d.zh.deeper.join()) && /It is not about Hong Kong or Alberta/.test(d.en.deeper.join()) && /研究唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 42 names the studies it leans on, how they were read and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/will not repair your own car after a crash you caused/.test(en) && /[Rr]ead what the policy leaves out/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /如果意外係你造成/.test(zh) && /唔會賠錢整返你架車/.test(zh) && /要睇清楚保單唔包啲乜/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 42 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 43: when you travel, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-travel');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 43 dissection when-you-travel is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hkTrip|abTrip|caTrip)[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaTrip', 'qbeTrip', 'tdTrip'];
  ok(own.length === 10 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 43: every source has a block and a figure; three policies are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 43 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const C = R.hkTripCc, K = R.hkTripCase, A = R.hkTripAxa, Q = R.hkTripQbe, O = R.abTripOut, T = R.caTripTd;
  ok([A, Q, T].every(x => /^[0-9a-f]{32}$/.test(x.md5)), 'step 43: the three policies are pinned');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    immdAbroad: [['(852) ' + R.hkTripGov.hotline, '(852) ' + R.hkTripGov.hotline]],
    ccTrip: [[C.plans + ' single-trip plans', C.plans + ' 個單次旅遊計劃'], ['from ' + C.medical.map(hk).join(' to '), '醫療費上限由 ' + C.medical.map(hk).join(' 至 ')], [C.cut + ' plans lowered', '有 ' + C.cut + ' 個計劃調低'], ['from ' + C.oldest.join(' to '), '由 ' + C.oldest.join(' 至 ') + ' 歲'], ['Cancellation limits ran from ' + C.cancel.map(hk).join(' to '), '取消行程嘅上限由 ' + C.cancel.map(hk).join(' 至 ')]],
    ccTripCase: [[K.bagHours + ' hours late', '遲咗 ' + K.bagHours + ' 小時'], ['over ' + K.stuckHours + ' hours', '超過 ' + K.stuckHours + ' 小時']],
    axaTrip: [[hk(A.medical[0]) + ' a trip on the Basic plan in Asia, ' + hk(A.medical[1]) + ' on Basic worldwide and ' + hk(A.medical[2]) + ' on Standard', '亞洲最多賠 ' + hk(A.medical[0]) + '，Basic 全球最多 ' + hk(A.medical[1]) + '，Standard 最多 ' + hk(A.medical[2])], ['Red Alert pays up to ' + A.redPct + '%', '損失訂金嘅 ' + A.redPct + '%'], ['below ' + A.dive + ' metres', '深過 ' + A.dive + ' 米'], ['within ' + A.noticeDays + ' days after the trip', '旅程完結後 ' + A.noticeDays + ' 日內']],
    qbeTrip: [[hk(Q.medical[0]) + ', ' + hk(Q.medical[1]) + ' or ' + hk(Q.medical[2]), hk(Q.medical[0]) + '、' + hk(Q.medical[1]) + ' 或者 ' + hk(Q.medical[2])], ['Over ' + Q.overAge + ' years of age, only ' + Q.overPct + '%', '年過 ' + Q.overAge + ' 歲，上限只得 ' + Q.overPct + '%'], ['above ' + n(Q.climb) + ' metres', n(Q.climb) + ' 米以上'], ['below ' + Q.dive + ' metres', '深過 ' + Q.dive + ' 米'], ['within ' + Q.noticeDays + ' days of the event', '事發後 ' + Q.noticeDays + ' 日內']],
    ahcipOut: [[ca(O.bed) + ' a day, not counting the day you leave', '每日賠 ' + ca(O.bed) + '，出院嗰日唔計'], [ca(O.visit) + ' a day', '門診每日賠 ' + ca(O.visit)]],
    ahcipClaim: [[R.abTripClaim.days + ' days of the service', '服務日期起計 ' + R.abTripClaim.days + ' 日內']],
    tdTrip: [[T.stable.join(' or ') + ' days before each departure', T.stable.join(' 日或者 ') + ' 日內穩定'], ['paid at ' + T.callPct + '%, up to ' + ca(T.callMost), '只賠 ' + T.callPct + '%，最多 ' + ca(T.callMost)], [T.birthWeeks + ' weeks before or after the due date', '預產期前後 ' + T.birthWeeks + ' 週'], ['within ' + T.paperDays + ' days', '文件要喺 ' + T.paperDays + ' 日內交'], ['From age ' + T.formAge, T.formAge + ' 歲起']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 43 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), nights = 5, us = 60000, plan = nights * O.bed, part = us * T.callPct / 100, bill = 900000, lim = Q.medical[1], old = lim * Q.overPct / 100;
  ok(!!t && part > T.callMost && bill > lim && [t.en, t.zh].every(x => [ca(us), ca(O.bed), ca(plan), ca(us - plan), T.callPct + '%', ca(part), ca(T.callMost), ca(us - T.callMost), hk(bill), hk(lim), hk(bill - lim), hk(old), hk(bill - old)].every(v => x.includes(v))) && /five nights/.test(t.en) && /住院五晚/.test(t.zh), 'step 43 teaching example == Alberta’s daily rate, the no-call limit and the over-70 limit, EN + 繁中');
  // the dangerous mistakes: public cover read as enough, an old illness read as covered, waiting to call when life is at risk, a claim rule for Canada read as one for abroad
  ok(/It pays nothing for an ambulance or for a private hospital/.test(d.en.body.join()) && /救護車同私家醫院就一蚊都唔賠/.test(d.zh.body.join()) && /only for an emergency/.test(all('ahcipOut', 'en')) && /只限急症/.test(all('ahcipOut', 'zh')), 'step 43: outside Canada Alberta’s plan is for emergencies, and pays no ambulance or private hospital, EN + 繁中');
  ok(/In real danger, get help first and call as soon as you can/.test(d.en.deeper.join()) && /真係危急，就先求救，之後盡快打/.test(d.zh.deeper.join()) && /before treatment if you can/.test(d.en.gist) && /可以嘅話/.test(d.zh.gist), 'step 43: calling the insurer never comes before getting help in real danger, EN + 繁中');
  ok(/Another leaves it out even if you could not have known/.test(d.en.deeper.join()) && /就算你冇可能知道，都一樣唔包/.test(d.zh.deeper.join()) && /Ask the insurer in writing/.test(d.en.deeper.join()) && /要用書面問保險公司/.test(d.zh.deeper.join()), 'step 43: the two wordings on an earlier illness are told apart, EN + 繁中');
  ok(/prints that rule under care elsewhere in Canada/.test(all('ahcipClaim', 'en')) && /寫喺加拿大其他地方嗰部分/.test(all('ahcipClaim', 'zh')), 'step 43: the claim deadline says where the page prints it, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))), 'step 43: a policy is an example, never a recommendation, EN + 繁中');
  const to = ['when-two-policies-cover-the-same-bill', 'when-you-already-have-an-illness', 'when-parents-grow-old', 'moving-with-a-policy', 'when-you-drive', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 43 points to six dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /how many residents travel with no insurance/.test(u[0].en) && /有幾多居民冇買保險就去旅行/.test(u[0].zh) && /how many Albertans leave Canada without/.test(u[1].en) && /有幾多 Alberta 人冇買旅遊醫療保險/.test(u[1].zh), 'step 43 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['Eric Johnson', 'John Hershey', 'Jacqueline Meszaros', 'Howard Kunreuther', 'Carlo Caponecchia', 'David Tan'].every(g => x.deeper.join().includes(g))) && /We read the summary, not the full paper/.test(d.en.deeper.join()) && /我哋讀嘅係摘要，唔係全文/.test(d.zh.deeper.join()) && /it is not about Hong Kong or Alberta/.test(d.en.deeper.join()) && /亦唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 43 names the studies it leans on, how they were read and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/away from home, public help may pay little or nothing/i.test(en) && /[Rr]ead what the policy leaves out/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /公共幫助可能只俾好少，甚至一蚊都唔俾/.test(zh) && /要睇清楚保單唔包啲乜/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 43 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 44: when disaster hits your home, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-disaster-hits-your-home');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 44 dissection when-disaster-hits-your-home is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hkDis|abDis|caDis)[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaFire', 'axaHome', 'qbeHome', 'tdHome'];
  ok(own.length === 13 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 44: every source has a block and a figure; four policies are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 44 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const F = R.hkDisFire, A = R.hkDisAxa, W = R.hkRentAxa, G = R.hkDisFund, P = R.hkDisRep, H = R.abDisHarp, E = R.abDisEvac, equip4 = G.equip[0] + 2 * G.equip[1];
  ok([F, A, R.hkDisQbe, G, P, R.abDisRule, R.caDisTd].every(x => /^[0-9a-f]{32}$/.test(x.md5)) && A.md5 === W.md5 && R.hkDisQbe.md5 === R.hkRentQbe.md5 && R.caDisTd.md5 === R.caHomeTd.md5, 'step 44: seven PDFs are pinned, and a policy also used by another step carries the same pin');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    ifecAsk: [[R.hkDisAsk.emptyDays + ' days in a row', '連續 ' + R.hkDisAsk.emptyDays + ' 日']],
    axaFire: [['For storm and flood you pay the first ' + hk(F.first), '風暴同水浸，你要先俾頭 ' + hk(F.first)], ['For landslide you pay the first ' + hk(F.slide) + ' or ' + F.slidePct + '% of the loss, whichever is more', '山泥傾瀉，你要先俾頭 ' + hk(F.slide) + ' 或者損失嘅 ' + F.slidePct + '%，邊個多計邊個']],
    axaHome: [['for ' + A.cutHours + ' hours in a row', '連續 ' + A.cutHours + ' 小時'], ['up to ' + A.stayDays + ' days a year', '每年最多 ' + A.stayDays + ' 日'], ['you pay the first ' + hk(W.first) + ', or ' + hk(W.old) + ' in a building 41 to 60 years old', '你要先俾頭 ' + hk(W.first) + '；樓齡 41 至 60 年就係 ' + hk(W.old)]],
    qbeHome: [['up to ' + R.hkDisQbe.openPct + '% of the contents limit', '財物保額嘅 ' + R.hkDisQbe.openPct + '%']],
    landsdErf: [[hk(G.lost[0]) + ' for one person or ' + hk(G.lost[1]) + ' for a family of four; apply within ' + G.lostWorkDays + ' working days', '一個人 ' + hk(G.lost[0]) + '，四人家庭 ' + hk(G.lost[1]) + '；要喺 ' + G.lostWorkDays + ' 個工作天內申請'], ['a family of four gets ' + hk(G.move4) + ' to resettle, and ' + hk(equip4) + ' more', '四人家庭有 ' + hk(G.move4) + ' 安置，如果冇咗財物再加 ' + hk(equip4)], ['apply within ' + G.moveMonths + ' months', '要喺 ' + G.moveMonths + ' 個月內申請'], ['added up by OpenInsurance', '由 OpenInsurance 加總']],
    erfReport: [['HK$' + P.all + ' million in all', '總共俾咗 HK$' + P.all + ' million'], ['HK$' + P.homes + ' million of it was for homes', 'HK$' + P.homes + ' million 係俾住屋']],
    harpPage: [[H.pays[0] + '% of accepted costs the first time, ' + H.pays[1] + '% the second and ' + H.pays[2] + '% the third', '第一次賠接納開支嘅 ' + H.pays[0] + '%，第二次 ' + H.pays[1] + '%，第三次 ' + H.pays[2] + '%'], ['The most for 2026 is ' + ca(H.most), '2026 年上限係 ' + ca(H.most)], ['have ' + H.applyDays + ' days to apply once a program is approved', '計劃獲批之後，居民有 ' + H.applyDays + ' 日申請'], ['approved on 17 February 2026', '喺 2026 年 2 月 17 日先獲批']],
    abEvac: [['lasts ' + E.days + ' days or more', '維持 ' + E.days + ' 日或以上'], [ca(E.adult) + ' for each adult and ' + ca(E.child) + ' for each child under 18', '每個成人 ' + ca(E.adult) + '，每個未滿 18 歲嘅子女 ' + ca(E.child)], ['within ' + E.applyDays + ' days of the start of the order', '疏散令開始後 ' + E.applyDays + ' 日內申請']],
    tdHome: [['for up to ' + R.caDisTd.evacDays + ' days', '最多 ' + R.caDisTd.evacDays + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 44 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), things = 80000, slip = 200000, self = Math.max(F.slide, slip * F.slidePct / 100), flood = 80000, one = flood * H.pays[0] / 100, two = flood * H.pays[1] / 100, roof = 25000;
  ok(!!t && [t.en, t.zh].every(x => [hk(things), hk(G.lost[1]), hk(things - G.lost[1]), hk(slip), hk(self), hk(slip - self), ca(flood), H.pays[0] + '%, ' + ca(one), H.pays[1] + '%, ' + ca(two), ca(flood - two), ca(roof)].every(v => x.replace(/%，即係 /g, '%, ').includes(v))) && /nobody insured it: the program pays nothing/.test(t.en) && /冇買保險：計劃一蚊都唔賠/.test(t.zh), 'step 44 teaching example == the relief schedule, the landslide share and Alberta’s shares, EN + 繁中');
  // the dangerous mistakes: public help read as insurance, the old program name read as current, hail or landslide read as covered, a grant deadline missed
  const EN = JSON.stringify([d.en, d.figures.map(f => f.en)]), ZH = JSON.stringify([d.zh, d.figures.map(f => f.zh)]);
  ok((EN.match(/Disaster Recovery Program/g) || []).length === 1 && /the Disaster Recovery Program is now called the Hazard Assistance and Resilience Program/.test(EN) && (ZH.match(/Disaster Recovery Program/g) || []).length === 1 && /以前嘅 Disaster Recovery Program，而家叫 Hazard Assistance and Resilience Program/.test(ZH), 'step 44: the Disaster Recovery Program is named once, as the former name, EN + 繁中');
  ok(/only for dangers the province counts as uninsurable, and only after your municipality has applied and been approved/.test(d.en.body.join()) && /只賠省政府認為買唔到保險嘅天災，而且要你嘅市政府申請咗、獲批咗先有/.test(d.zh.body.join()), 'step 44: Alberta’s program needs an uninsurable hazard and an approved municipality, EN + 繁中');
  ok(/landslide is a separate item from typhoon and flood/.test(all('axaFire', 'en')) && /山泥傾瀉同颱風、水浸係分開嘅項目/.test(all('axaFire', 'zh')) && /only if your schedule names them|count only if your schedule names them/.test(all('axaFire', 'en')) && /要寫咗喺你嘅承保表先算/.test(all('axaFire', 'zh')), 'step 44: landslide is its own item and counts only if the schedule names it, EN + 繁中');
  ok(/look at your own coverage summary/.test(all('tdHome', 'en')) && /要睇返自己嘅保障摘要/.test(all('tdHome', 'zh')), 'step 44: the hail exclusion sends the reader to their own coverage summary, EN + 繁中');
  ok(/make sure everyone is safe first/.test(d.en.deeper.join()) && /先確保人人安全/.test(d.zh.deeper.join()), 'step 44: safety comes before photos and claims, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))), 'step 44: a policy is an example, never a recommendation, EN + 繁中');
  const to = ['when-you-rent-your-home', 'when-you-take-a-mortgage', 'when-you-drive', 'reading-a-policy-before-you-sign', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 44 points to five dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /how many homes have insurance for the building/.test(u[0].en) && /有幾多住宅嘅樓宇有保/.test(u[0].zh) && /how many homes have overland flood cover/.test(u[1].en) && /有幾多住宅有地面洪水保障/.test(u[1].zh), 'step 44 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['Howard Kunreuther', 'Mark Pauly', 'Paul Raschky', 'Hannelore Weck-Hannemann'].every(g => x.deeper.join().includes(g))) && (d.en.deeper.join().match(/We read the abstract, not the full paper/g) || []).length === 2 && (d.zh.deeper.join().match(/我哋讀嘅係摘要，唔係全文/g) || []).length === 2 && /it is not about Hong Kong or Alberta/.test(d.en.deeper.join()) && /亦唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 44 names the studies it leans on, how they were read and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/public help after a disaster is not insurance/i.test(en) && /Read what the policy leaves out/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /災後嘅公共援助唔係保險/.test(zh) && /要睇清楚保單唔包啲乜/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 44 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 45: when you own a flat in a shared building, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-own-a-flat-in-a-shared-building');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 45 dissection when-you-own-a-flat-in-a-shared-building is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Flat[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['aigHome', 'qbeHome', 'tdCondo'];
  const labelOf = s => market.includes(s) ? 'market' : s === 'clicAlbert' ? 'reported' : 'official';
  ok(own.length === 14 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === labelOf(s))), 'step 45: every source has a block and a figure; three policies are market, the court case is reported, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 45 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const N = R.hkFlatNil, B = R.abFlatNew, T = R.caFlatTd, min = R.hkRentReg.millions;
  ok(['hkFlatAig', 'hkFlatQbe', 'abFlatAct', 'abFlatDed', 'abFlatTip', 'abFlatUnit', 'caFlatTd'].every(k => /^[0-9a-f]{32}$/.test(R[k].md5)) && R.hkFlatQbe.md5 === R.hkRentQbe.md5, 'step 45: seven PDFs are pinned, and the policy also used by step 41 carries the same pin');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap344Own: [['above ' + R.hkFlatLaw.risePct + '% of the last one', '高過上一次嘅 ' + R.hkFlatLaw.risePct + '%']],
    hkCap344bOwn: [['at least HK$' + min + ' million for one event, for death and injury only', '最少要保 HK$' + min + ' million（一千萬港元），但只限死亡同受傷']],
    lcqNil: [['about ' + n(N.count) + ' “three-nil” buildings', '大約有 ' + n(N.count) + ' 座「三無大廈」'], ['In ' + N.beforeYear + ' there were about ' + n(N.before), N.beforeYear + ' 年大約有 ' + n(N.before) + ' 座']],
    clicAlbert: [['more than HK$' + R.hkFlatCase.millions + ' million', '超過 HK$' + R.hkFlatCase.millions + ' million']],
    abCondoAct: [['within ' + R.abFlatAct.noticeDays + ' days', R.abFlatAct.noticeDays + ' 日內']],
    abCondoNew: [['whichever is less, and never more than ' + ca(B.most), '邊個少計邊個，而且唔會多過 ' + ca(B.most)], ['within ' + B.tellDays + ' days of learning', '知道問題之後 ' + B.tellDays + ' 日內'], ['at least ' + B.replyDays + ' days, not counting holidays', '最少 ' + B.replyDays + ' 日回覆，假期唔計'], ['you have ' + B.appealDays + ' days to appeal', '你有 ' + B.appealDays + ' 日向']],
    abCondoDed: [[R.abFlatDed.year + ' fact sheet', '省政府 ' + R.abFlatDed.year + ' 年嘅資料單張']],
    abCondoUnit: [['September ' + R.abFlatUnit.year, R.abFlatUnit.year + ' 年 9 月']],
    tdCondo: [['up to ' + ca(T.most) + ', which is half of the most', '最多賠 ' + ca(T.most)], ['half of the most that Alberta lets', '上限嘅一半']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 45 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(T.most * 2 === B.most, 'step 45: TD’s limit is half of Alberta’s ceiling, as the page says');
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), award = 16e6, shares = 200, paid = min * 1e6, repair = 80000, ded = 100000, charged = Math.min(repair, ded, B.most);
  ok(!!t && [t.en, t.zh].every(x => [hk(award), hk(paid), hk(award - paid), hk((award - paid) / shares), hk(award / shares), ca(repair), ca(ded), ca(charged), ca(T.most), ca(charged - T.most)].every(v => x.includes(v)) && x.includes(String(shares))) && /its insurer pays nothing/.test(t.en) && /保險公司一蚊都唔賠/.test(t.zh), 'step 45 teaching example == the legal minimum, Alberta’s ceiling and the policy’s limit, EN + 繁中');
  // the dangerous mistakes: fire cover for the shared parts read as compulsory, the ceiling read as covering levies, the old regulation read as current, a neighbour's share read as covered
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/people who are killed or hurt because of the shared parts\. That is all the law demands/.test(en) && /Insuring the shared parts themselves against fire and other damage is a choice/.test(en) && /法例要求嘅就係咁多/.test(zh) && /買火險同其他損毀保障，係自願嘅/.test(zh) && /so that is a choice/.test(all('hkCap344Own', 'en')) && /即係自願/.test(all('hkCap344Own', 'zh')), 'step 45: only death and injury are compulsory in Hong Kong; fire cover for the shared parts is a choice, EN + 繁中');
  ok(/Our reading: if a neighbour cannot pay/.test(all('hkCap344Own', 'en')) && /我哋嘅理解：如果有鄰居俾唔到/.test(all('hkCap344Own', 'zh')), 'step 45: the reading of joint liability is marked as ours, EN + 繁中');
  ok(!all('abCondoLevy', 'en').includes(ca(B.most)) && !all('abCondoLevy', 'zh').includes(ca(B.most)) && /The law caps what one owner can be charged towards that deductible/.test(en) && /每個業主要分擔嘅自付額定咗上限/.test(zh), 'step 45: the ceiling is on the deductible, never on a special levy, EN + 繁中');
  ok(/amended in 2026 and we could not open the new regulation/.test(all('abCondoDed', 'en')) && /2026 年修訂過，而我哋打唔開新規例/.test(all('abCondoDed', 'zh')), 'step 45: the 2020 fact sheet says the rules have changed since, EN + 繁中');
  ok(/not with a neighbour’s/.test(all('aigHome', 'en')) && /幫唔到鄰居嗰份/.test(all('aigHome', 'zh')), 'step 45: a home policy helps with your own share only, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /An example, never a recommendation/.test(f.en) && /只作例子，唔係推介/.test(f.zh))), 'step 45: a policy is an example, never a recommendation, EN + 繁中');
  const to = ['when-you-rent-your-home', 'when-you-take-a-mortgage', 'when-disaster-hits-your-home', 'reading-a-policy-before-you-sign', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 45 points to five dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /how many still have no compulsory policy/.test(u[0].en) && /有幾多法團到而家都冇強制嗰份保單/.test(u[0].zh) && /how often owners are charged for a deductible/.test(u[1].en) && /業主有幾常俾人追收自付額/.test(u[1].zh), 'step 45 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['Mancur Olson', 'Yung Yau'].every(g => x.deeper.join().includes(g))) && /did not read it ourselves/.test(d.en.deeper.join()) && /We read the abstract and the introduction, not the whole paper/.test(d.en.deeper.join()) && /自己冇讀過/.test(d.zh.deeper.join()) && /我哋讀咗摘要同引言，冇讀全文/.test(d.zh.deeper.join()) && /not about insurance/.test(d.en.deeper.join()) && /唔係保險/.test(d.zh.deeper.join()), 'step 45 names the studies it leans on, how they were read and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/the building’s policy does not replace your own/i.test(en) && /Read what (the|each) policy leaves out/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /大廈嘅保單代替唔到你自己嗰份/.test(zh) && /要睇清楚(每份)?保單唔包啲乜/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 45 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 46: when you rent out your home, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-rent-out-your-home');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 46 dissection when-you-rent-out-your-home is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Let[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaHome', 'axaFire', 'qbeHome', 'tdHome', 'intactRent', 'ibcRent'];
  const labelOf = s => market.includes(s) ? 'market' : s === 'clicRepair' ? 'reported' : 'official';
  ok(own.length === 17 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === labelOf(s))), 'step 46: every source has a block and a figure; policies and the insurers’ association are market, the legal information site is reported, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 46 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const A = R.hkLetAxa, B = R.hkLetQbe, M = R.hkLetMip, W = R.hkLetWin, U = R.abLetUnit, I = R.caLetForm;
  ok(['hkLetAxa', 'hkLetFire', 'hkLetQbe', 'abLetAct', 'abLetRta', 'abLetStd', 'abLetBurn', 'caLetTd', 'caLetForm'].every(k => /^[0-9a-f]{32}$/.test(R[k].md5)) && [['hkLetAxa', 'hkRentAxa'], ['hkLetFire', 'hkDisFire'], ['hkLetQbe', 'hkRentQbe'], ['abLetRta', 'abRentAct'], ['abLetBurn', 'abRentFire'], ['caLetTd', 'caDisTd']].every(([a, b]) => R[a].md5 === R[b].md5), 'step 46: nine PDFs are pinned, and the six also used by earlier steps carry the same pin');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap7Let: [['within ' + R.hkLetLaw.freeMonths + ' month and for a fee', R.hkLetLaw.freeMonths + ' 個月內免費']],
    hkCap123Let: [['aged ' + W.years + ' years or more', '樓齡 ' + W.years + ' 年或以上'], ['up to ' + W.jailMonths + ' months in prison', '監禁最多 ' + W.jailMonths + ' 個月']],
    hkCap228Let: [['up to ' + R.hkLetDrop.jailMonths + ' months in prison', '最高監禁 ' + R.hkLetDrop.jailMonths + ' 個月']],
    lcqMipLet: [['about ' + n(M.applied) + ' applications, and ' + n(M.approved) + ' had been approved', '大約有 ' + n(M.applied) + ' 宗申請，其中 ' + n(M.approved) + ' 宗已經批准'], ['at least ' + M.liveMonths + ' months', '最少 ' + M.liveMonths + ' 個月']],
    axaHome: [['contents up to ' + A.things.map(hk).join(' or '), '財物最多保 ' + A.things.map(hk).join(' 或者 ')], ['liability up to ' + hk(A.liability), '責任最多保 ' + hk(A.liability)], ['rent up to ' + A.rentMonth.map(hk).join(' or ') + ' a month for up to ' + A.rentMonths + ' months, but not the first ' + A.firstWeeks + ' weeks', '每月最多賠 ' + A.rentMonth.map(hk).join(' 或者 ') + '，最長 ' + A.rentMonths + ' 個月，但頭 ' + A.firstWeeks + ' 個星期唔賠'], ['For unpaid rent they pay up to ' + hk(A.unpaid), '欠租最多賠 ' + hk(A.unpaid)], ['more than ' + A.emptyDays + ' days in a row', '連續超過 ' + A.emptyDays + ' 日']],
    axaFire: [['empty for more than ' + R.hkLetFire.emptyDays + ' days', '空置超過 ' + R.hkLetFire.emptyDays + ' 日']],
    qbeHome: [['up to ' + B.rentMonths + ' months', '最長賠 ' + B.rentMonths + ' 個月'], ['at least ' + B.leaseYears + ' year', '最少 ' + B.leaseYears + ' 年'], ['at least ' + B.depositMonths + ' months’ rent', '最少 ' + B.depositMonths + ' 個月租金'], ['within ' + B.sueDays + ' days', B.sueDays + ' 日內']],
    abActRisk: [['within ' + R.abLetAct.payDays + ' days', R.abLetAct.payDays + ' 日內']],
    abRtaLet: [['more than ' + R.abLetRta.depositMonths + ' month’s rent', '多過 ' + R.abLetRta.depositMonths + ' 個月租金']],
    abHousingStd: [['the ' + R.abLetStd.year + ' revision', R.abLetStd.year + ' 年修訂版']],
    abRights: [['within ' + U.noticeDays + ' days of the start', '租約開始 ' + U.noticeDays + ' 日內'], ['up to ' + ca(U.deposit) + ' or one month’s rent, whichever is more', '最多 ' + ca(U.deposit) + ' 或者一個月租金，邊個多計邊個']],
    tdHome: [['more than ' + R.caLetTd.days + ' days in a calendar year', '一個曆年出租超過 ' + R.caLetTd.days + ' 日']],
    intactRent: [['above ' + I.vandalTimes + ' times the deductible', '自付額 ' + I.vandalTimes + ' 倍'], ['more than ' + I.emptyDays + ' days in a row', '連續空置超過 ' + I.emptyDays + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 46 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), rent = 18000, late = 4, owed = rent * late, held = rent * B.depositMonths, gap = owed - held;
  const fix = 60000, lost = 5, caRent = 1900, ded = 1000, loss = fix + lost * caRent, smash = 5000;
  ok(!!t && [t.en, t.zh].every(x => [hk(rent), hk(owed), hk(held), hk(A.unpaid), hk(gap - A.unpaid), hk(gap), ca(fix), ca(caRent), ca(loss), ca(ded), ca(loss - ded), ca(smash), ca(smash - I.vandalTimes * ded)].every(v => new RegExp(v.replace(/\$/g, '\\$') + '(?![\\d,]*\\d)').test(x))) && t.en.includes('for ' + late + ' months') && t.zh.includes(late + ' 個月冇交租') && /may pay nothing/.test(t.en) && /可能一蚊都唔賠/.test(t.zh), 'step 46 teaching example == the plan’s limit, the deposit and the tenant-damage deductible, EN + 繁中');
  // the dangerous mistakes: silence read as harmless, unpaid rent read as covered without a judgment, the law read as naming letting, a landlord's duty to repair overstated, the industry's view read as neutral
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/Do both before the tenant moves in/.test(en) && /兩樣都要喺租客搬入之前做好/.test(zh), 'step 46: tell the insurer and the bank before the tenant moves in, EN + 繁中');
  ok(/pay for unpaid rent only after a court has ruled against the tenant/.test(en) && /都要法庭判咗租客輸，先會賠欠租/.test(zh) && /no promise to pay when a tenant simply does not pay/.test(all('intactRent', 'en')) && /搵唔到佢承諾會賠租客單純唔交租/.test(all('intactRent', 'zh')), 'step 46: unpaid rent needs a court judgment, and the Canadian form does not promise it, EN + 繁中');
  ok(/The Act does not name letting; our reading/.test(all('abActRisk', 'en')) && /法例冇點名講出租；我哋嘅理解/.test(all('abActRisk', 'zh')) && /does not say whether a tenant counts as more risk/.test(all('axaFire', 'en')) && /冇講有租客算唔算風險增加/.test(all('axaFire', 'zh')), 'step 46: that letting is a change to report is marked as our reading, EN + 繁中');
  ok(/Repairs inside an ordinary flat depend mostly on the tenancy agreement/.test(en) && /普通單位入面嘅維修，主要睇租約/.test(zh) && /For subdivided units/.test(all('hkCap7Let', 'en')) && /如果係劏房/.test(all('hkCap7Let', 'zh')), 'step 46: the legal duty to repair in Hong Kong is for subdivided units, not for every flat, EN + 繁中');
  ok(/It speaks for insurers, who sell those policies/.test(all('ibcRent', 'en')) && /佢代表保險公司/.test(all('ibcRent', 'zh')), 'step 46: the insurers’ association is named as an interested voice, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /never a recommendation/.test(f.en) && /唔係推介/.test(f.zh))) && ['tdHome', 'intactRent'].every(s => /Ask what an Alberta policy says/.test(all(s, 'en')) && /要問 Alberta 嘅保單點寫/.test(all(s, 'zh'))), 'step 46: a policy is an example, never a recommendation, and a Canadian wording is not called an Alberta one, EN + 繁中');
  const to = ['when-you-rent-your-home', 'when-you-own-a-flat-in-a-shared-building', 'when-you-take-a-mortgage', 'when-disaster-hits-your-home', 'reading-a-policy-before-you-sign', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 46 points to six dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /We found no official count/.test(f.en) && /搵唔到官方統計/.test(f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /^Hong Kong: how many landlords/.test(u[0].en) && /^Alberta: how many landlords/.test(u[1].en), 'step 46 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['Shinichiro Iwata', 'Hisaki Yamaga', 'J. Vernon Henderson', 'Yannis Ioannides'].every(g => x.deeper.join().includes(g))) && /We read the abstract, not the whole paper/.test(d.en.deeper.join()) && /did not read it ourselves/.test(d.en.deeper.join()) && /我哋讀咗摘要，冇讀全文/.test(d.zh.deeper.join()) && /自己冇讀過/.test(d.zh.deeper.join()) && /Neither study is about insurance/.test(d.en.deeper.join()) && /兩份研究都唔係講保險/.test(d.zh.deeper.join()), 'step 46 names the studies it leans on, how they were read and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/a home policy may stop paying once a tenant moves in/i.test(en) && /Read what the policy leaves out/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /租客搬入之後，家居保單可能唔再賠/.test(zh) && /要睇清楚保單唔包啲乜/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 46 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 47: when you renovate your home, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-renovate-your-home');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-25' && D.live(NOW).includes(d), 'step 47 dissection when-you-renovate-your-home is published, Hong Kong + Alberta, checked 2026-12-25');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Reno[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaHome', 'qbeHome', 'msigDeco', 'tdHome'];
  ok(own.length === 16 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 47: every source has a block and a figure; policies are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 47 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v), or = (a, w) => a.slice(0, -1).map(hk).join(w === 'or' ? ', ' : '、') + (w === 'or' ? ' or ' : ' 或者 ') + hk(a[a.length - 1]);
  const L4 = R.hkRenoLaw, E = R.hkRenoEci, C = R.hkRenoCc, A = R.hkRenoAxa, Q = R.hkRenoQbe, M = R.hkRenoMsig, X = R.abRenoCancel;
  ok(['hkRenoEci', 'hkRenoCc', 'hkRenoAxa', 'hkRenoQbe', 'hkRenoMsig', 'abRenoOwe', 'abRenoOwn', 'abRenoCancel', 'abRenoTips', 'caRenoTd'].every(k => /^[0-9a-f]{32}$/.test(R[k].md5)) && [['hkRenoAxa', 'hkLetAxa'], ['hkRenoQbe', 'hkLetQbe'], ['caRenoTd', 'caLetTd']].every(([a, b]) => R[a].md5 === R[b].md5), 'step 47: ten PDFs are pinned, and the three also used by earlier steps carry the same pin');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap282Reno: [['at least ' + hk(L4.minCover) + ' per event with up to ' + L4.staff + ' employees', '唔超過 ' + L4.staff + ' 人，每宗事故最少要保 ' + hk(L4.minCover)], ['up to ' + L4.jailYears + ' years in prison', '最高監禁 ' + L4.jailYears + ' 年']],
    ldEci: [['November ' + E.year, E.year + ' 年 11 月'], ['a fine of up to ' + hk(E.fine) + ' and up to ' + E.jailYears + ' years in prison', '最高罰款 ' + hk(E.fine) + ' 同監禁 ' + E.jailYears + ' 年']],
    ccReno: [['received ' + n(C.complaints) + ' complaints about home renovation companies from ' + C.from + ' to ' + C.to, C.from + ' 至 ' + C.to + ' 年收到 ' + n(C.complaints) + ' 宗'], ['about ' + hk(C.average), '大約 ' + hk(C.average)], ['closely at ' + C.sample + ' of them: in ' + C.left + ' the work was abandoned or not finished, and in ' + C.gone + ' the company disappeared', '其中 ' + C.sample + ' 宗：' + C.left + ' 宗係工程爛尾或者未完成，' + C.gone + ' 宗係公司失蹤'], ['generally ' + C.depositPct + '% of the price', '總價嘅 ' + C.depositPct + '%'], ['collected ' + C.offers + ' test quotations. ' + C.both + '% mentioned both', '收集咗 ' + C.offers + ' 份測試報價。' + C.both + '% 有提到工人保險'], [C.none + '% mentioned no insurance at all', C.none + '% 完全冇提過保險']],
    axaHome: [['Plans 2 to 4 cover belongings up to ' + or(A.things, 'or'), 'Plan 2 至 Plan 4 最多保 ' + or(A.things)], ['Plans A and B up to ' + or(A.landlord, 'or'), 'Plan A 同 Plan B 最多保 ' + or(A.landlord)], ['stops ' + A.months + ' months after the start', '開工 ' + A.months + ' 個月後就停']],
    qbeHome: [['a job worth ' + hk(Q.work), '工程值 ' + hk(Q.work)], ['during work up to ' + hk(Q.work), '財物最多保 ' + hk(Q.work)]],
    msigDeco: [['up to ' + hk(M.most) + ' for one accident', '每宗意外最多 ' + hk(M.most)], ['For a job up to ' + hk(M.job) + ' without scaffolding, liability cover of ' + hk(M.liab) + ' is priced at ' + M.ratePct + '% of the contract, at least ' + hk(M.min) + ', and workers’ cover at ' + M.ecPct + '%, at least ' + hk(M.ecMin), '工程唔超過 ' + hk(M.job) + '、唔使搭棚，' + hk(M.liab) + ' 嘅責任保障收合約價嘅 ' + M.ratePct + '%，最少 ' + hk(M.min) + '；工人保障收 ' + M.ecPct + '%，最少 ' + hk(M.ecMin)], ['the first ' + hk(M.excess) + ' or ' + M.excessPct + '% of the loss is not paid', '頭 ' + hk(M.excess) + ' 或者損失嘅 ' + M.excessPct + '% 唔賠']],
    wcbOwe: [['issued January ' + R.abRenoOwe.year, R.abRenoOwe.year + ' 年 1 月發出']],
    abCpaReno: [['up to ' + X.days + ' days after', '合約之後 ' + X.days + ' 日內'], ['up to ' + X.years + ' year if', '最多 ' + X.years + ' 年時間'], ['within ' + X.lateDays + ' days of the agreed start date', '開工日 ' + X.lateDays + ' 日都未開始']],
    abImprove: [['October ' + R.abRenoTips.year, R.abRenoTips.year + ' 年 10 月']],
    abWarrReno: [['more than ' + R.abRenoWarr.newPct + '% of the finished home', '間屋超過 ' + R.abRenoWarr.newPct + '%']],
    tdHome: [['more than ' + R.caRenoTd.emptyDays + ' days in a row', '連續空置超過 ' + R.caRenoTd.emptyDays + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 47 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), job = 300000, flood = 80000, done = 50000, pct = (v, p) => Math.round(v * p / 100);
  const liab = Math.max(M.min, pct(job, M.ratePct)), ec = Math.max(M.ecMin, pct(job, M.ecPct)), cut = Math.max(M.excess, pct(flood, M.excessPct)), dep = pct(job, C.depositPct);
  const caJob = 40000, rate = 3, fire = 30000, redo = 5000, ded = 1000;
  ok(!!t && job <= M.job && [t.en, t.zh].every(x => [hk(job), hk(liab), hk(ec), hk(liab + ec), hk(flood), hk(cut), hk(flood - cut), hk(dep), hk(done), hk(dep - done), ca(caJob), ca(pct(caJob / 2, rate)), ca(fire), ca(redo), ca(ded), ca(fire - ded), ca(redo + ded), C.depositPct + '%', rate + '%'].every(v => new RegExp(v.replace(/\$/g, '\\$') + '(?![\\d,]*\\d)').test(x))), 'step 47 teaching example == MSIG’s rates and deduction, the usual deposit, and the wages-times-rate rule, EN + 繁中');
  // the dangerous mistakes: a policy read as a promise to finish, a family read as always (or never) the employer, complaints read as a rate, a principal read as naming homeowners
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/Neither pays to put bad work right/.test(en) && /兩份都唔會俾錢執返啲差嘅手工/.test(zh) && /we found no insurance in our sources that pays you back/.test(en) && /搵唔到有保險會賠返俾你/.test(zh) && /not a promise that the job gets finished/.test(all('msigDeco', 'en')) && /冇承諾工程一定做得完/.test(all('msigDeco', 'zh')), 'step 47: no policy is read as paying for bad or unfinished work, EN + 繁中');
  ok(/Our reading is that a family fixing its own home is not normally such a contractor/.test(all('hkCap282Reno', 'en')) && /我哋嘅理解係，一家人整自己間屋，通常唔算呢種承建商/.test(all('hkCap282Reno', 'zh')) && /If you hire workers yourself, you may be the employer/.test(en) && /如果你自己請工人，你就可能係僱主/.test(zh) && /may have no cover under it at all/.test(all('hkCap282Reno', 'en')) && /可能完全冇呢條法例嘅保障/.test(all('hkCap282Reno', 'zh')), 'step 47: who the employer is, is marked as our reading, and a casual worker is not called covered, EN + 繁中');
  ok(/These are complaints, not a share of all renovations/.test(all('ccReno', 'en')) && /唔係所有裝修入面嘅比例/.test(all('ccReno', 'zh')), 'step 47: complaints are not a rate, EN + 繁中');
  ok(/does not say that a family at home is left out, and does not say it is included; our reading/.test(all('wcbOwe', 'en')) && /政策冇講明自住家庭唔使負責，亦冇講明要負責；我哋嘅理解/.test(all('wcbOwe', 'zh')), 'step 47: that a family may be billed for premiums is marked as our reading, EN + 繁中');
  ok(/does not define “under construction”, so ask/.test(all('tdHome', 'en')) && /冇定義點先算施工，所以要問/.test(all('tdHome', 'zh')) && /Ask what an Alberta policy says/.test(all('tdHome', 'en')) && /要問 Alberta 嘅保單點寫/.test(all('tdHome', 'zh')) && market.every(s => figs(s).every(f => /never a recommendation/.test(f.en) && /唔係推介/.test(f.zh))), 'step 47: a policy is an example, never a recommendation, and a Canadian wording is not called an Alberta one, EN + 繁中');
  const to = ['when-you-rent-your-home', 'when-you-own-a-flat-in-a-shared-building', 'when-you-rent-out-your-home', 'when-you-employ-someone-at-home', 'reading-a-policy-before-you-sign', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 47 points to six dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /We found no official count/.test(f.en) && /搵唔到官方統計/.test(f.zh) && /Searched 2026-12-25/.test(f.en) && /2026-12-25 查過/.test(f.zh)) && /^Hong Kong: how many renovation/.test(u[0].en) && /^Alberta: how large/.test(u[1].en), 'step 47 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['Chiara Farronato', 'Andrey Fradkin', 'Bradley Larsen', 'Erik Brynjolfsson', 'Michael Darby', 'Edi Karni'].every(g => x.deeper.join().includes(g))) && /We read the abstract, not the whole paper/.test(d.en.deeper.join()) && /did not read it ourselves/.test(d.en.deeper.join()) && /我哋讀咗摘要，冇讀全文/.test(d.zh.deeper.join()) && /自己冇讀過/.test(d.zh.deeper.join()) && /Neither study is about insurance/.test(d.en.deeper.join()) && /兩份研究都唔係講保險/.test(d.zh.deeper.join()), 'step 47 names the studies it leans on, how they were read and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/a home policy may leave out damage from the work itself/i.test(en) && /Ask for the contractor’s insurance certificate before work starts/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /家居保單可能唔包工程本身造成嘅損毀/.test(zh) && /開工之前，要承建商交出保險證明/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 47 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 48: when someone else injures you, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-someone-else-injures-you');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-26' && D.live(NOW).includes(d), 'step 48 dissection when-someone-else-injures-you is published, Hong Kong + Alberta, checked 2026-12-26');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Hurt[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaAccident', 'qbeAccident', 'qbeHome', 'tdHome'];
  ok(own.length === 18 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 48: every source has a block and a figure; policies are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 48 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v), or = (a, zh) => a.slice(0, -1).map(hk).join(zh ? '、' : ', ') + (zh ? ' 或者 ' : ' or ') + hk(a[a.length - 1]);
  const W = R.hkHurtLaw, C = R.hkHurtCrime, P = R.hkHurtPay, Y = R.hkHurtYear, G = R.hkHurtLad, A = R.hkHurtAxa, Q = R.hkHurtQbe, B = R.abHurtLaw, F = R.abHurtFee;
  const pinned = ['hkHurtPay', 'hkHurtDoc', 'hkHurtYear', 'hkHurtLad', 'hkHurtAxa', 'hkHurtQbe', 'hkHurtHome', 'abHurtLaw', 'abHurtAct', 'abHurtFee', 'caHurtTd'];
  ok(pinned.every(k => /^[0-9a-f]{32}$/.test(R[k].md5)) && own.filter(k => R[k].md5).length === pinned.length && R.hkHurtHome.md5 === R.hkRenoQbe.md5 && R.caHurtTd.md5 === R.caRenoTd.md5, 'step 48: eleven PDFs are pinned, and the two also used by earlier steps carry the same pin');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap347Hurt: [[W.years + ' years from the day it happened', '由出事嗰日起計 ' + W.years + ' 年'], ['For a child, the ' + W.years + ' years start at adulthood', '小朋友嘅 ' + W.years + ' 年，由成年開始計']],
    swdCrime: [['within ' + C.years + ' years of the incident', '事發後 ' + C.years + ' 年內'], ['at least ' + C.sickDays + ' days in hospital', '最少有 ' + C.sickDays + ' 日住院']],
    swdCrimePay: [['from 1 April ' + P.year, P.year + ' 年 4 月 1 日起'], ['injury grant from ' + P.injury.map(hk).join(' to '), '受傷補助金由 ' + P.injury.map(hk).join(' 至 ')], ['up to ' + P.days + ' days', '最多 ' + P.days + ' 日'], ['disability grant from ' + P.disability.map(hk).join(' to ') + ', cut to two thirds from age ' + P.old, '傷殘補助金由 ' + P.disability.map(hk).join(' 至 ') + '，' + P.old + ' 歲起減到三分之二'], ['only earner, up to ' + hk(P.death) + ', and ' + hk(P.burial) + ' for a burial', '最多 ' + hk(P.death) + '，另加殮葬 ' + hk(P.burial)]],
    swdCrimeYear: [['received ' + Y.applied + ' new applications for criminal injuries, while the police counted ' + n(Y.cases), '收到 ' + Y.applied + ' 宗刑事傷亡新申請，而警方記錄咗 ' + n(Y.cases) + ' 宗'], ['Of ' + Y.decided + ' first decisions, ' + Y.paid + ' were paid, ' + Y.refused + ' were refused and ' + Y.later + ' were put off', '喺 ' + Y.decided + ' 宗首次決定入面，' + Y.paid + ' 宗獲發、' + Y.refused + ' 宗被拒、' + Y.later + ' 宗押後']],
    ldTout: [['up to ' + R.hkHurtAgent.jailYears + ' years in prison', '監禁最多 ' + R.hkHurtAgent.jailYears + ' 年']],
    hkCap159Fee: [['Cap. ' + R.hkHurtFee.cap, '第 ' + R.hkHurtFee.cap + ' 章']],
    ladSheet: [['means of up to ' + hk(G.limit) + ', and the supplementary scheme goes up to ' + hk(G.limitTwo), '唔超過 ' + hk(G.limit) + ' 嘅人；輔助計劃去到 ' + hk(G.limitTwo)], ['likely to exceed ' + hk(G.claim), '很可能超過 ' + hk(G.claim)], ['pay ' + hk(G.fee) + ' to apply and ' + hk(G.interim) + ' on acceptance', '申請要俾 ' + hk(G.fee) + '，接受時再俾 ' + hk(G.interim)], ['plus ' + G.cut + '% of what you recover if it settles early enough before trial, or ' + G.cutLate + '% otherwise', '另加攞到金額嘅 ' + G.cut + '%（審訊前夠早和解），否則係 ' + G.cutLate + '%']],
    axaAccident: [[or(A.death) + ' for accidental death', '意外死亡賠 ' + or(A.death, 1)], [or(A.ear) + ' for losing the hearing in one ear', '一隻耳失聰賠 ' + or(A.ear, 1)], ['stops at ' + hk(A.visit) + ' a visit', '每次最多 ' + hk(A.visit)], ['covered for ' + A.childPct + '% of', '金額嘅 ' + A.childPct + '%']],
    qbeAccident: [['up to ' + or(Q.death) + ' for death or permanent disablement within ' + Q.months + ' months', '意外後 ' + Q.months + ' 個月內死亡或者永久傷殘，最多賠 ' + or(Q.death, 1)], ['medical costs up to ' + or(Q.medical), '醫療費每宗意外最多 ' + or(Q.medical, 1)]],
    abLimHurt: [[B.years + ' years from the day you', '嗰日起計 ' + B.years + ' 年'], ['no more than ' + B.most + ' years after the claim arose', '申索出現之後最多 ' + B.most + ' 年']],
    abCrimeHelp: [['within ' + R.abHurtCrime.years + ' years of the crime', '罪案後 ' + R.abHurtCrime.years + ' 年內']],
    abRulesFee: [['within ' + F.serveDays + ' days of signing', '簽咗之後 ' + F.serveDays + ' 日內'], ['within ' + F.leaveDays + ' days after that', '之後 ' + F.leaveDays + ' 日內']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 48 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(Y.paid + Y.refused + Y.later === Y.decided, 'step 48: the scheme’s first decisions add up');
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), pct = (v, p) => Math.round(v * p / 100), won = 600000, costs = 30000, grant = 20000, agent = 25, caWon = 90000, share = 30, experts = 4000, award = 10000;
  const kept = won - pct(won, G.cut) - costs, caKept = caWon - pct(caWon, share) - experts + award - pct(award, share);
  ok(!!t && won > G.claim && grant >= P.injury[0] && grant <= P.injury[1] && [t.en, t.zh].every(x => [hk(won), G.cut + '%', hk(pct(won, G.cut)), hk(costs), hk(kept), hk(grant), hk(kept - grant), agent + '%', hk(pct(won, agent)), hk(A.ear[0]), ca(caWon), share + '%', ca(pct(caWon, share)), ca(experts), ca(award), ca(pct(award, share)), ca(caKept)].every(v => new RegExp(v.replace(/\$/g, '\\$') + '(?![\\d,]*\\d)').test(x))), 'step 48 teaching example == legal aid’s share, the public grant paid back, and one written share, EN + 繁中');
  // the dangerous mistakes: a court’s choice read as a right, a low count read as families who missed out, harm on purpose read as insured, a lawful share merged with an agent’s
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/that is the court’s choice, not your right/.test(all('hkCap347Hurt', 'en')) && /由法庭決定，唔係你嘅權利/.test(all('hkCap347Hurt', 'zh')) && /Other time limits exist/.test(all('hkCap347Hurt', 'en')) && /仲有其他期限/.test(all('hkCap347Hurt', 'zh')), 'step 48: more time is the court’s choice, and other limits exist, EN + 繁中');
  ok(/this is not a count of families who missed out/.test(all('swdCrimeYear', 'en')) && /唔係有幾多家庭走漏咗嘅數字/.test(all('swdCrimeYear', 'zh')) && /It is not what a court might award/.test(all('swdCrimePay', 'en')) && /唔係法庭可能會判嘅金額/.test(all('swdCrimePay', 'zh')), 'step 48: the scheme’s count and scale are not read as more than they are, EN + 繁中');
  ok(/not written to pay for harm that person meant to do/.test(en) && /唔係為佢有心傷人而設/.test(zh) && /an attack by the insured person is left out/.test(all('qbeHome', 'en')) && /受保人自己襲擊人就唔包/.test(all('qbeHome', 'zh')) && /Our reading is that you claim against the person/.test(all('qbeHome', 'en')) && /我哋嘅理解係，你係向整傷你嘅人追討/.test(all('qbeHome', 'zh')), 'step 48: harm done on purpose is not read as insured, EN + 繁中');
  ok(/this can be a crime/.test(en) && /可以係犯法/.test(zh) && /A lawyer may work for a share, under written rules/.test(en) && /律師可以分成收費，但要跟成文規則/.test(zh) && /We found no fixed maximum percentage in these rules/.test(all('abRulesFee', 'en')) && /搵唔到固定嘅最高百分比/.test(all('abRulesFee', 'zh')), 'step 48: a Hong Kong agent and an Alberta lawyer’s share are kept apart, EN + 繁中');
  ok(/claims from the person who did wrong, not from you/.test(all('abCrownAct', 'en')) && /向做錯嘅人追討，唔係向你/.test(all('abCrownAct', 'zh')) && [['abLimHurt', '15 December 2022', '2022 年 12 月 15 日'], ['abCrownAct', '16 November 2022', '2022 年 11 月 16 日'], ['abRulesFee', '1 June 2026', '2026 年 6 月 1 日']].every(([s, e, z]) => all(s, 'en').includes('current as of ' + e) && all(s, 'zh').includes(z)), 'step 48: the province claims from the wrongdoer, and each Alberta law carries its date, EN + 繁中');
  ok(/ask what an Alberta policy says/.test(all('tdHome', 'en')) && /要問 Alberta 嘅保單點寫/.test(all('tdHome', 'zh')) && market.every(s => figs(s).every(f => /never a recommendation/.test(f.en) && /唔係推介/.test(f.zh))), 'step 48: a policy is an example, never a recommendation, and a Canadian wording is not called an Alberta one, EN + 繁中');
  const to = ['when-you-drive', 'when-you-employ-someone-at-home', 'when-you-are-off-sick-for-a-long-time', 'when-two-policies-cover-the-same-bill', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 48 points to five dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /We found no official count/.test(f.en) && /搵唔到官方統計/.test(f.zh) && /Searched 2026-12-26/.test(f.en) && /2026-12-26 查過/.test(f.zh)) && /^Hong Kong: how many injured/.test(u[0].en) && /^Alberta: the highest amounts/.test(u[1].en), 'step 48 says plainly, without a number, what was not found');
  ok([d.en, d.zh].every(x => ['Deborah Hensler', 'Robert MacCoun', 'Eric Helland', 'Alexander Tabarrok'].every(g => x.deeper.join().includes(g))) && (d.en.deeper.join().match(/We read the abstract, not the whole/g) || []).length === 2 && (d.zh.deeper.join().match(/我哋讀咗摘要，冇讀全/g) || []).length === 2 && /Neither study is about Hong Kong or Alberta/.test(d.en.deeper.join()) && /兩份研究都唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 48 names the studies it leans on, how they were read and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/the time limit starts running early, so ask early/i.test(en) && /Before you sign with anyone, ask what share they keep/.test(en) && /Amounts change/.test(en) && /Education, never advice/.test(en) && /追討期限好早就開始計，要及早問/.test(zh) && /同任何人簽約之前，要問清楚佢會抽幾多成/.test(zh) && /金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 48 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 49: when a child studies away from home, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-a-child-studies-away-from-home');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-26' && D.live(NOW).includes(d), 'step 49 dissection when-a-child-studies-away-from-home is published, Hong Kong + Alberta, checked 2026-12-26');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Study[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaStudy', 'axaTrip', 'axaHome', 'tdHome', 'tdTrip'];
  ok(own.length === 17 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 49: every source has a block and a figure; policies are market, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 49 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v), gb = v => '£' + n(v);
  const H = R.hkStudyHa, C = R.hkStudyCc, U = R.hkStudyUkPay, A = R.hkStudyAxa, V = R.hkStudyTrip, S = R.abStudyRule, I = R.abStudyIn, T = R.caStudyTrip;
  const twins = { hkStudyAxa: null, hkStudyTrip: 'hkTripAxa', hkStudyHome: 'hkRentAxa', caStudyTd: 'caHurtTd', caStudyTrip: 'caTripTd' };
  ok(Object.keys(twins).every(k => /^[0-9a-f]{32}$/.test(R[k].md5) && (!twins[k] || R[k].md5 === R[twins[k]].md5)) && own.filter(k => R[k].md5).length === 5, 'step 49: five PDFs are pinned, and the four also used by earlier steps carry the same pin');
  ok(H.nepDay === R.hkMoveHa.nepDay && H.day === R.hkPubFees.bedDay && H.quotes.card === R.hkMoveHa.quotes.card && R.abStudyLong.months === R.abMoveAway.months, 'step 49: the hospital charges and the absence limit are the ones earlier steps carry');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    haElig: [['costs ' + hk(H.day) + ' with that right and ' + hk(H.nepDay) + ' without it', '有資格收 ' + hk(H.day) + '，冇資格收 ' + hk(H.nepDay)]],
    ccStudy: [['in ' + C.year + ' the Consumer Council reviewed ' + C.plans + ' overseas study plans from ' + C.insurers + ' insurers', C.year + ' 年檢視過 ' + C.insurers + ' 間保險公司嘅 ' + C.plans + ' 個'], ['from ' + hk(C.low) + ' to US$' + n(C.highUsd), '由 ' + hk(C.low) + ' 至 US$' + n(C.highUsd)]],
    ukIhsPay: [['pays ' + gb(U.gbp) + ' for each year of the visa', '每一年收 ' + gb(U.gbp)], ['a visa of ' + U.freeMonths + ' months or less', U.freeMonths + ' 個月或以下嘅簽證']],
    axaStudy: [['aged ' + A.ages.join(' to '), A.ages.join(' 至 ') + ' 歲'], ['up to ' + hk(A.medical) + ', with at most ' + A.visits + ' outpatient visits', '最多賠 ' + hk(A.medical) + '，門診最多 ' + A.visits + ' 次'], ['up to ' + hk(A.home) + ', within ' + A.homeDays + ' days of coming home', '返香港之後 ' + A.homeDays + ' 日內嘅跟進治療，最多賠 ' + hk(A.home)], ['up to ' + hk(A.fees) + ' if, for example, the student is in hospital for more than ' + A.feesDays + ' days', '學費最多賠 ' + hk(A.fees) + '，例如學生住院超過 ' + A.feesDays + ' 日']],
    axaTrip: [['at most ' + V.single + ' days', '單次旅程最多 ' + V.single + ' 日'], ['each trip on the yearly plan at most ' + V.multi + ' days', '全年計劃每次最多 ' + V.multi + ' 日']],
    hkuHealth: [['more than ' + R.hkStudyHku.cardDays + ' days in Hong Kong', '留港超過 ' + R.hkStudyHku.cardDays + ' 日']],
    ahcipStudents: [['by ' + S.by, '限期係 11 月 30 日'], ['until ' + S.age + ', or until ' + S.studentAge + ' in full-time study', '到 ' + S.age + ' 歲，全日制讀書就到 ' + S.studentAge + ' 歲'], ['a ' + S.months + '-month study permit', S.months + ' 個月學習許可'], ['more than ' + S.shortMonths + ' but less than ' + S.months + ' months', '多過 ' + S.shortMonths + ' 個月但少過 ' + S.months + ' 個月']],
    abAway: [['less than ' + R.abStudyLong.months + ' months in a row outside Canada', '連續少過 ' + R.abStudyLong.months + ' 個月']],
    abStudyCare: [['within ' + I.applyMonths + ' months of arriving', '到埗後 ' + I.applyMonths + ' 個月內'], ['within ' + I.buyDays + ' days of arriving in Canada', '到達加拿大 ' + I.buyDays + ' 日內']],
    ucPlan: [['within ' + R.abStudyPlan.applyDays + ' days', R.abStudyPlan.applyDays + ' 日內']],
    tdTrip: [['a longest trip of ' + T.days.slice(0, -1).join(', ') + ' or ' + T.days[T.days.length - 1] + ' days', '每次最長 ' + T.days.slice(0, -1).join('、') + ' 或者 ' + T.days[T.days.length - 1] + ' 日']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 49 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), years = 3, seen = 32, visit = 700, stay = 3, nights = 4, bill = 48000, plan = nights * R.abTripOut.bed;
  const sums = [gb(U.gbp), gb(years * U.gbp), hk(visit), hk(seen * visit), hk(A.visits * visit), hk((seen - A.visits) * visit), hk(stay * H.nepDay), hk(stay * H.day), ca(bill), ca(R.abTripOut.bed), ca(plan), ca(bill - plan)];
  ok(!!t && seen > A.visits && [t.en, t.zh].every(x => sums.every(v => new RegExp(v.replace(/\$/g, '\\$') + '(?![\\d,]*\\d)').test(x))) && t.en.includes(A.visits + ' visits') && t.zh.includes(A.visits + ' 次'), 'step 49 teaching example == the visa charge, the visit limit, the two hospital prices and the small daily amount, EN + 繁中');
  // the dangerous mistakes: a hospital price read as cover abroad, a "might" read as automatic, our reading passed off as the wording, a price that is years old
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/It is not cover that travels with them/.test(en) && /唔係會跟住佢走嘅保障/.test(zh) && /about public hospitals in Hong Kong only/.test(all('haElig', 'en')) && /只關香港公立醫院事/.test(all('haElig', 'zh')) && /Our reading is that going abroad to study/.test(all('haElig', 'en')) && /我哋嘅理解係/.test(all('haElig', 'zh')), 'step 49: the low price is a price in Hong Kong, not cover abroad, EN + 繁中');
  ok(/has to send proof of enrolment every autumn/.test(en) && /每年秋天都要交在學證明/.test(zh) && /says you “might” be eligible/.test(all('abAway', 'en')) && /只係話「可能」合資格/.test(all('abAway', 'zh')) && /only small fixed amounts/.test(en) && /只賠細額定額/.test(zh), 'step 49: an Alberta student keeps the plan only with proof, and it pays little abroad, EN + 繁中');
  ok(/may be able to join the provincial plan, but must apply/.test(en) && /可能可以加入省嘅計劃，但要自己申請/.test(zh) && /says health insurance is not required, but strongly advises/.test(en) && /醫療保險唔係必須，但強烈建議/.test(zh), 'step 49: a student who arrives must apply, and Hong Kong advises rather than requires, EN + 繁中');
  ok(/Our reading is that you should not rely on it/.test(all('axaTrip', 'en')) && /我哋嘅理解係，唔好靠佢/.test(all('axaTrip', 'zh')) && /does not say what happens/.test(all('axaHome', 'en')) && /條文冇講明/.test(all('axaHome', 'zh')) && /some years old/.test(all('ccStudy', 'en')) && /幾年前/.test(all('ccStudy', 'zh')), 'step 49: what a wording does not say is marked, and old prices are called old, EN + 繁中');
  ok(/ask what an Alberta policy says/.test(all('tdHome', 'en')) && /要問 Alberta 嘅保單點寫/.test(all('tdHome', 'zh')) && market.every(s => figs(s).every(f => /never a recommendation/.test(f.en) && /唔係推介/.test(f.zh))), 'step 49: a policy is an example, never a recommendation, and a Canadian wording is not called an Alberta one, EN + 繁中');
  const to = ['when-you-travel', 'moving-with-a-policy', 'cover-for-a-child', 'when-you-rent-your-home', 'when-two-policies-cover-the-same-bill', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 49 points to six dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$|£/.test(f.en + f.zh) && /We found no official count/.test(f.en) && /搵唔到官方統計/.test(f.zh) && /Searched 2026-12-26/.test(f.en) && /2026-12-26 查過/.test(f.zh)) && /^Hong Kong: how many students/.test(u[0].en) && /^Alberta: how many students/.test(u[1].en) && !d.sources.some(x => /ualberta/.test(x.url)), 'step 49 says plainly, without a number, what was not found, and quotes nothing from the site that refuses automated reading');
  ok([d.en, d.zh].every(x => ['Echu Liu', 'Chidimma Azubuike', 'Seun Ajoseh', 'Monika Ardelt'].every(g => x.deeper.join().includes(g))) && (d.en.deeper.join().match(/We read the abstract, not the whole/g) || []).length === 2 && (d.zh.deeper.join().match(/我哋讀咗摘要，冇讀全/g) || []).length === 2 && /Neither study is about Hong Kong or Alberta/.test(d.en.deeper.join()) && /兩份研究都唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 49 names the studies it leans on, how they were read and what they did not cover, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/check before your child leaves, and do not assume that a policy at home still counts/i.test(en) && /Rules and amounts change/.test(en) && /Education, never advice/.test(en) && /仔女出發之前就要查清楚，唔好當屋企嘅保單一定仲算數/.test(zh) && /規則同金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 49 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 50: when relatives come to visit, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-relatives-come-to-visit');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-26' && D.live(NOW).includes(d), 'step 50 dissection when-relatives-come-to-visit is published, Hong Kong + Alberta, checked 2026-12-26');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Visit[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['bcVisit', 'bcVisitLeaf', 'axaHome', 'qbeHome', 'gmsVisit', 'tdHome'];
  ok(own.length === 16 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : s === 'amaVisit' ? 'reported' : 'official'))), 'step 50: every source has a block and a figure; policies are market, the members-only guideline is reported, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 50 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const H = R.hkVisitHa, P = R.hkVisitPlan, F = R.hkVisitLeaf, A = R.hkVisitHome, E = R.abVisitCar, B = R.abVisitDoc, S = R.caVisitSuper, Y = R.caVisitStay, G = R.caVisitGms;
  const twins = { hkVisitHome: 'hkRentAxa', hkVisitQbe: 'hkRentQbe', caVisitTd: 'caHurtTd' }, pins = own.filter(k => R[k].md5);
  ok(pins.length === 7 && pins.every(k => /^[0-9a-f]{32}$/.test(R[k].md5)) && Object.keys(twins).every(k => R[k].md5 === R[twins[k]].md5), 'step 50: seven PDFs are pinned, and the three also used by earlier steps carry the same pin');
  ok(H.day === R.hkMoveHa.nepDay && H.ae === R.hkMoveHa.nepAe && A.liability.join() === R.hkRentAxa.liability.join(), 'step 50: the visitor prices and the liability limits are the ones earlier steps carry');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    haElig: [[hk(H.ae) + ' for one visit to accident and emergency', '急症一次 ' + hk(H.ae)], [hk(H.day) + ' a day in a general ward', '普通病房一日 ' + hk(H.day)], [hk(H.icu) + ' a day in intensive care', '深切治療一日 ' + hk(H.icu)]],
    immdDep: [['aged ' + R.hkVisitStay.age + ' or above', R.hkVisitStay.age + ' 歲或以上嘅父母']],
    bcVisit: [['people up to ' + P.oldest, '最大到 ' + P.oldest + ' 歲'], ['at most ' + P.days + ' days in a row', '最長連續 ' + P.days + ' 日'], ['the first ' + hk(P.first) + ' of each claim', '自己俾頭 ' + hk(P.first)], ['up to ' + hk(P.room) + ' a day', '每日最多 ' + hk(P.room)], ['a hospital day up to ' + hk(P.dayNoList) + ' if the bill has no detailed breakdown', '冇詳細分項，住院每日最多 ' + hk(P.dayNoList)], ['up to ' + hk(P.home) + ' to take a patient home', '送病人返原居地最多賠 ' + hk(P.home)], ['up to ' + hk(P.deposit) + ' towards a hospital deposit', '入院按金最多 ' + hk(P.deposit)]],
    bcVisitLeaf: [['up to ' + hk(F.medical) + ' for the whole visit', '醫療費最多賠 ' + hk(F.medical)], ['within ' + F.buyHours + ' hours after', '到埗後 ' + F.buyHours + ' 小時內']],
    axaHome: [['up to ' + A.liability.map(hk).join(' or ') + ' depending on the plan', '最多 ' + A.liability.map(hk).join(' 或者 ')]],
    abEms: [[ca(E.ride) + ' with a ride to hospital or ' + ca(E.look) + ' without one, and ' + ca(E.more) + ' more', '送去醫院收 ' + ca(E.ride) + '，唔使送收 ' + ca(E.look) + '，唔係住喺 Alberta 嘅人再加 ' + ca(E.more)]],
    amaVisit: [[B.times.join(' to ') + ' times the fee', B.times.join(' 至 ') + ' 倍']],
    irccSuper: [['at least ' + ca(S.least), '最少 ' + ca(S.least)], ['at least ' + S.years + ' year from the date of entry', '由入境日起最少有效 ' + S.years + ' 年']],
    irccSuperStay: [['up to ' + Y.years + ' years at a time', '每次最多住 ' + Y.years + ' 年'], ['up to ' + Y.more + ' years more', '延長最多 ' + Y.more + ' 年'], ['covers ' + S.years + ' year', '保險證明只係 ' + S.years + ' 年']],
    gmsVisit: [['aged ' + G.from + ' or older', G.from + ' 歲或以上'], ['stable for ' + G.stable + ' days', '穩定咗 ' + G.stable + ' 日'], ['only after ' + G.wait[0] + ' days, or after ' + G.wait[1] + ' days if you waited more than ' + G.early + ' days', '等 ' + G.wait[0] + ' 日先有保障；遲過 ' + G.early + ' 日先買，就要等 ' + G.wait[1] + ' 日'], ['within ' + G.callHours + ' hours of treatment', '治療後 ' + G.callHours + ' 小時內'], ['only ' + G.latePct + '% of the usual cost or ' + ca(G.lateMost) + ', whichever is less', G.latePct + '% 或者 ' + ca(G.lateMost) + '，以較低者為準']],
    tdHome: [['within ' + R.caVisitTd.months + ' months', R.caVisitTd.months + ' 個月內']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 50 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), ward = 3, icu = 2, long = 6, fee = 100, bill = 90000, late = Math.min(bill * G.latePct / 100, G.lateMost);
  const sums = [hk(H.ae), hk(ward * H.day), hk(icu * H.icu), hk(H.ae + ward * H.day + icu * H.icu), hk(long * H.icu), hk(long * H.icu - F.medical), hk(F.medical), ca(E.ride), ca(E.more), ca(E.ride + E.more), ca(fee), ca(fee * B.times[0]), ca(fee * B.times[1]), ca(bill), ca(late), ca(bill - late)];
  ok(!!t && long * H.icu > F.medical && [t.en, t.zh].every(x => sums.every(v => new RegExp(v.replace(/\$/g, '\\$') + '(?![\\d,]*\\d)').test(x))), 'step 50 teaching example == the visitor prices, the policy limit, the ambulance charge, the doctor’s multiple and the late-call limit, EN + 繁中');
  // the dangerous mistakes: a silent visa page read as "no cover needed", the two Canadian visas mixed up, a home policy read as health cover
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/does not mention insurance\. That does not mean cover is not needed/.test(en) && /咁唔代表唔需要保障/.test(zh) && /can ask for more papers/.test(all('immdVisit', 'en')) && /可以要求更多文件/.test(all('immdVisit', 'zh')) && /not for residents of the Mainland/.test(all('immdVisit', 'en')) && /唔適用於內地居民/.test(all('immdVisit', 'zh')), 'step 50: a visa checklist without insurance is not "no cover needed", EN + 繁中');
  ok(/super visa must show medical insurance/.test(en) && /An ordinary visitor visa has no such rule on the page we read/.test(en) && /超級簽證，要證明醫療保險/.test(zh) && /普通訪客簽證，我哋讀嘅網頁冇呢條規定/.test(zh) && /In both cases the visitor is outside the provincial plan/.test(en) && /兩種情況下，訪客都唔入省嘅計劃/.test(zh) && /did not check whether it meets the super visa rules/.test(all('gmsVisit', 'en')) && /符唔符合超級簽證規定，我哋冇查過/.test(all('gmsVisit', 'zh')), 'step 50: only the super visa requires insurance, and no policy is said to meet it, EN + 繁中');
  ok(/it does not pay because a guest falls ill/.test(en) && /客人自己病，佢唔會賠/.test(zh) && /when you are legally to blame/.test(all('axaHome', 'en')) && /要法律上責任喺你先會賠/.test(all('axaHome', 'zh')) && /Our reading is that a parent on a short visit is a guest/.test(all('axaHome', 'en')) && /我哋嘅理解係/.test(all('axaHome', 'zh')) && /does not say when a long visit becomes living with you/.test(all('tdHome', 'en')) && /條文冇講明/.test(all('tdHome', 'zh')), 'step 50: a home policy is not health cover for a guest, and guest or family is marked, EN + 繁中');
  ok(/get help first and sort out the money after/.test(en) && /先求救，錢之後先算/.test(zh) && /for members only/.test(all('amaVisit', 'en')) && /只俾會員睇/.test(all('amaVisit', 'zh')) && /ask what an Alberta policy says/.test(all('tdHome', 'en')) && /要問 Alberta 嘅保單點寫/.test(all('tdHome', 'zh')) && market.every(s => figs(s).every(f => /never a recommendation/.test(f.en) && /唔係推介/.test(f.zh))), 'step 50: help comes before money, the reported label says why, and a policy is never a recommendation, EN + 繁中');
  const to = ['when-you-travel', 'moving-with-a-policy', 'when-parents-grow-old', 'when-you-already-have-an-illness', 'when-two-policies-cover-the-same-bill', 'when-a-claim-is-refused'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 50 points to six dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /Searched 2026-12-26/.test(f.en) && /2026-12-26 查過/.test(f.zh)) && /We found no official count/.test(u[0].en) && /搵唔到有關探親訪客嘅官方統計/.test(u[0].zh) && /We found no official price/.test(u[1].en) && /搵唔到官方價錢/.test(u[1].zh) && /We found no published price for a hospital day/.test(en) && /搵唔到公開價目/.test(zh), 'step 50 says plainly, without a number, that an Alberta hospital day for a visitor has no published price');
  ok([d.en, d.zh].every(x => ['Ivy Li', 'Sepali Guruge', 'Charlotte Lee', 'Soichiro Saeki'].every(g => x.deeper.join().includes(g))) && (d.en.deeper.join().match(/not the whole paper/g) || []).length === 2 && (d.zh.deeper.join().match(/冇讀全文/g) || []).length === 2 && /Only nine bills were unpaid/.test(d.en.deeper.join()) && /只有九張/.test(d.zh.deeper.join()) && /Neither study is about Hong Kong or Alberta/.test(d.en.deeper.join()) && /兩份研究都唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 50 names the studies it leans on, how they were read and how weak or far they are, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/check before they book, and tell the insurer the whole health history/i.test(en) && /Rules and amounts change/.test(en) && /Education, never advice/.test(en) && /佢哋訂機票之前就要查清楚，並且將成個病歷話俾保險公司知/.test(zh) && /規則同金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 50 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 51: when you share a home with a partner, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-share-a-home-with-a-partner');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-26' && D.live(NOW).includes(d), 'step 51 dissection when-you-share-a-home-with-a-partner is published, Hong Kong + Alberta, checked 2026-12-26');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Pair[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['hsbcPair', 'pruPair', 'aiaExec', 'axaHome', 'qbeHome', 'tdHome'], told = ['clicPair', 'clicJoint'];
  ok(own.length === 23 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : told.includes(s) ? 'reported' : 'official'))), 'step 51: every source has a block and a figure; policies are market, the community legal site is reported, the rest official');
  own.forEach(k => ok(Object.values(R[k].quotes || {}).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 51 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const W = R.hkPairWill, K = R.hkPairAsk, J = R.hkPairWork, U = R.hkPairSue, I = R.abPairWho, Q = R.abPairWill, G = R.abPairWork, N = R.abPairCount, C = R.caPairCredit, X = R.caPairTax, T = R.caPairTd, V = R.caPairSurv;
  const twins = { hkPairAia: 'hkWorkAiaExec', hkPairAxa: 'hkRentAxa', hkPairQbe: 'hkRentQbe', caPairTd: 'caHurtTd', abPairWork: 'abGov', abPairLife: 'abKeep', abPairWill: 'abSplitWill', abPairProp: 'abSplitProp' }, pins = own.filter(k => R[k].md5);
  ok(pins.length === 9 && pins.every(k => /^[0-9a-f]{32}$/.test(R[k].md5)) && Object.keys(twins).every(k => !!R[k].md5 && R[k].md5 === R[twins[k]].md5), 'step 51: nine PDFs are pinned, and the eight also used by earlier steps carry the same pin');
  const share = Math.round(100 * N.partners / (N.partners + N.married));
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap73Pair: [['the first ' + hk(W.first) + ' and ' + W.restPct + '% of the rest', '頭 ' + hk(W.first) + '，同埋餘額嘅 ' + W.restPct + '%']],
    hkCap481Pair: [['The time limit is ' + K.months + ' months', '起 ' + K.months + ' 個月']],
    hkCap41Pair: [['a child under ' + R.hkPairInterest.age, R.hkPairInterest.age + ' 歲以下嘅子女']],
    hkCap282Pair: [[J.kidsPct + '% goes to the cohabitee and ' + (100 - J.kidsPct) + '% to the children', J.kidsPct + '% 歸同居者，' + (100 - J.kidsPct) + '% 歸子女']],
    hkCap22Pair: [['at least ' + U.years + ' years', '最少 ' + U.years + ' 年'], ['The fixed sum for grief, ' + hk(U.sum), '定額賠償係 ' + hk(U.sum)]],
    hsbcPair: [['at least ' + R.hkPairHsbc.months + ' months', '最少 ' + R.hkPairHsbc.months + ' 個月']],
    pruPair: [['at least ' + R.hkPairPru.months + ' months', '最少 ' + R.hkPairPru.months + ' 個月']],
    aiaExec: [['age ' + R.hkPairAia.age + ' or below', R.hkPairAia.age + ' 歲或以下嘅配偶']],
    abAirPair: [['not less than ' + I.years + ' years', '最少 ' + I.years + ' 年'], ['more than ' + I.apart + ' year apart', '分開超過 ' + I.apart + ' 年']],
    abWsaPair: [['a set amount or ' + Q.restPct + '%, whichever is more', '指定金額或者 ' + Q.restPct + '%，以較多者為準'], ['stay for ' + Q.homeDays + ' days', '住多 ' + Q.homeDays + ' 日']],
    abFpaPair: [['within ' + R.abPairProp.years + ' years', R.abPairProp.years + ' 年內']],
    abGovPlan: [['after ' + G.declared + ' months together if', '一齊住滿 ' + G.declared + ' 個月就計'], ['after ' + G.plain + ' months without that', '冇聲明就要 ' + G.plain + ' 個月'], ['within ' + G.days + ' days', G.days + ' 日內']],
    scPair: [['about ' + n(N.partners) + ' people', '大約 ' + n(N.partners) + ' 人'], [n(N.married) + ' who were married', n(N.married) + ' 人已婚'], ['1 July ' + N.year, N.year + ' 年 7 月 1 日'], ['about ' + share + ' in every 100', '大約有 ' + share + ' 個']],
    cppSurv: [['at least ' + V.years + ' year', '最少 ' + V.years + ' 年']],
    cppSplit: [['together for at least ' + C.live + ' months', '一齊住滿最少 ' + C.live + ' 個月'], ['apart for at least ' + C.apart + ' months', '分開滿最少 ' + C.apart + ' 個月'], ['within ' + C.apply + ' months', C.apply + ' 個月內申請']],
    craMarital: [['at least ' + X.months + ' continuous months', '最少 ' + X.months + ' 個月'], ['more than ' + X.apartDays + ' days apart', '分開超過 ' + X.apartDays + ' 日']],
    tdHome: [['at least ' + T.years + ' year in the same household', '同一住戶住滿最少 ' + T.years + ' 年']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 51 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), estate = 1600000, rest = estate - W.first, wife = W.first + rest * W.restPct / 100, so = 18, ab = 200000, y = v => 12 * v;
  const money = [hk(estate), hk(W.first), hk(rest), hk(wife), hk(estate - wife), ca(ab)];
  const tests = [['home policy below (' + y(T.years) + ' months), the tax office (' + X.months + ' months) and the federal pension (' + y(V.years) + ' months)', '家居保單（' + y(T.years) + ' 個月）、稅局（' + X.months + ' 個月）同聯邦退休金（' + y(V.years) + ' 個月）'], ['lived together for ' + so + ' months', '一齊住咗 ' + so + ' 個月'], ['(' + G.declared + ' months with a declaration) needs ' + (G.declared - so) + ' more months', '（有聲明要 ' + G.declared + ' 個月）仲差 ' + (G.declared - so) + ' 個月'], ['(' + y(I.years) + ' months) needs ' + (y(I.years) - so) + ' more', '（' + y(I.years) + ' 個月）仲差 ' + (y(I.years) - so) + ' 個月']];
  ok(!!t && [y(T.years), X.months, y(V.years)].every(v => v <= so) && G.declared > so && [t.en, t.zh].every(x => money.every(v => new RegExp(v.replace(/\$/g, '\\$') + '(?![\\d,]*\\d)').test(x))) && tests.every(([en, zh]) => t.en.includes(en) && t.zh.includes(zh)), 'step 51 teaching example == the no-will rule in Hong Kong and each clock in Canada, EN + 繁中');
  // the dangerous mistakes: living together read as marriage, one office's answer carried to another, silence read as a refusal or as cover
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/A partner is not on its list, however long you lived together/.test(en) && /伴侶唔喺名單上面，一齊住咗幾耐都一樣/.test(zh) && /that is a court case, not a right to a share/.test(en) && /唔係有權分一份/.test(zh) && /The section does not name unmarried partners/.test(all('hkCap481Pair', 'en')) && /條文冇點名未婚伴侶/.test(all('hkCap481Pair', 'zh')), 'step 51: in Hong Kong time together gives no share without a will, and the court route is not a right, EN + 繁中');
  ok(/It does not make you partners under Alberta’s law on estates/.test(all('craMarital', 'en')) && /唔會令你哋成為 Alberta 遺產法例下嘅伴侶/.test(all('craMarital', 'zh')) && /Do not carry an answer from one office to another/.test(d.en.deeper.join()) && /唔好將一個部門嘅答案搬去另一個部門/.test(d.zh.deeper.join()) && /That is a rule about wills, not policies/.test(all('abWsaPair', 'en')) && /呢條係講遺囑，唔係講保單/.test(all('abWsaPair', 'zh')) && /This is only for deaths from work/.test(all('hkCap282Pair', 'en')) && /只適用於因工死亡/.test(all('hkCap282Pair', 'zh')), 'step 51: each rule stays in its own field (tax, wills, work deaths), EN + 繁中');
  ok(/That does not prove a partner is refused/.test(all('aiaExec', 'en')) && /咁唔代表一定唔收/.test(all('aiaExec', 'zh')) && /Our reading is that you would have to show what you stand to lose/.test(all('hkCap41Pair', 'en')) && /我哋嘅理解係，你要證明自己會有幾多損失/.test(all('hkCap41Pair', 'zh')) && /Our reading is that a partner who moves out is no longer covered/.test(all('axaHome', 'en')) && /我哋嘅理解係，搬走咗嘅伴侶就唔再有保障/.test(all('axaHome', 'zh')) && /does not say whether a partner is “family”/.test(all('qbeHome', 'en')) && /伴侶算唔算「家人」，條文冇講/.test(all('qbeHome', 'zh')), 'step 51: what a text does not say is said as that, and our readings are marked, EN + 繁中');
  ok(/Do not cancel old cover before the new cover has started/.test(en) && /新保障未開始之前，唔好取消舊保障/.test(zh) && /It is not the law text itself/.test(all('clicPair', 'en')) && /唔係法例原文/.test(all('clicPair', 'zh')) && /1 September 2019/.test(all('abAirPair', 'en')) && /2019 年 9 月 1 日/.test(all('abAirPair', 'zh')) && ['abWsaPair', 'abFpaPair'].every(s => /archived copy/.test(all(s, 'en')) && /存檔版本/.test(all(s, 'zh'))) && /ask what an Alberta policy says/.test(all('tdHome', 'en')) && /要問 Alberta 嘅保單點寫/.test(all('tdHome', 'zh')) && market.every(s => figs(s).every(f => /never a recommendation/.test(f.en) && /唔係推介/.test(f.zh))), 'step 51: no gap in cover, old copies carry their date, and a policy is never a recommendation, EN + 繁中');
  const to = ['when-a-marriage-ends', 'legacy-beneficiaries', 'finding-and-claiming-a-policy', 'cover-through-work', 'when-you-rent-your-home', 'what-public-cover-already-gives'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 51 points to six dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /We found no official count/.test(f.en) && /搵唔到官方統計/.test(f.zh) && /Searched 2026-12-26/.test(f.en) && /2026-12-26 查過/.test(f.zh)) && /live together without marrying/.test(u[0].en) && /同居而冇結婚/.test(u[0].zh), 'step 51 says plainly, without a number, that nobody counts unmarried couples in Hong Kong');
  ok([d.en, d.zh].every(x => ['Anne Barlow', 'Céline Le Bourdais', 'Sung-Hee Jeon', 'Shelley Clark', 'Évelyne Lapierre-Adamcyk'].every(g => x.deeper.join().includes(g))) && (d.en.deeper.join().match(/not the whole paper/g) || []).length === 2 && (d.zh.deeper.join().match(/冇讀全文/g) || []).length === 2 && /Neither study is about Hong Kong/.test(d.en.deeper.join()) && /兩份研究都唔係講香港/.test(d.zh.deeper.join()), 'step 51 names the studies it leans on, how they were read and how far they are, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/name the person in writing, and do not assume that the law treats you as married/i.test(en) && /Rules and amounts change/.test(en) && /Education, never advice/.test(en) && /要用書面寫明個人名，唔好當法律一定視你哋為已婚/.test(zh) && /規則同金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 51 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 52: when you keep a pet, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-you-keep-a-pet');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-26' && D.live(NOW).includes(d), 'step 52 dissection when-you-keep-a-pet is published, Hong Kong + Alberta, checked 2026-12-26');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Pet[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaHome', 'qbeHome', 'lovePet', 'lovePetLeaf', 'msigPet', 'tdHome', 'tdTenant', 'ppuPet'], told = ['clicPetBite', 'clicPetHome', 'lawyerPet'];
  ok(own.length === 22 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : told.includes(s) ? 'reported' : 'official'))), 'step 52: every source has a block and a figure; policies are market, the legal site and the legal magazine are reported, the rest official');
  own.forEach(k => ok(R[k].read === '2026-12-26' && Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 52 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const L1 = R.hkPetLicence, B = R.hkPetBig, P = R.hkPetPlan, H = R.hkPetHome, K = R.hkPetCc, A = R.hkPetAxa, V = R.hkPetLove, G = R.hkPetAge, M = R.hkPetMsig, C = R.abPetCity, U = R.caPetPlus;
  const twins = { hkPetAxa: 'hkRentAxa', hkPetQbe: 'hkRentQbe', caPetTd: 'caHurtTd', caPetTenant: 'caRentTd', abPetRent: 'abRentAct' }, pins = own.filter(k => R[k].md5);
  ok(pins.length === 10 && pins.every(k => /^[0-9a-f]{32}$/.test(R[k].md5)) && Object.keys(twins).every(k => !!R[k].md5 && R[k].md5 === R[twins[k]].md5), 'step 52: ten PDFs are pinned, and the five also used by earlier steps carry the same pin');
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    hkCap421aPet: [['lasts ' + L1.years + ' years', '牌照有效 ' + L1.years + ' 年'], ['a rabies shot at ' + L1.months + ' months and then at least every ' + L1.years + ' years', '要喺 ' + L1.months + ' 個月大打瘋狗針，之後最少每 ' + L1.years + ' 年一次']],
    hkCap167dPet: [['a dog of ' + B.kg + ' kg or more', B.kg + ' 公斤或以上'], ['not more than ' + B.leash + ' m', '唔長過 ' + B.leash + ' 米']],
    legcoPet: [['up to ' + hk(P.fine) + ' today', '而家最高罰 ' + hk(P.fine)], ['of ' + B.kg + ' kg or more off its leash, up to ' + hk(P.big) + ' and ' + P.bigMonths + ' months in prison', B.kg + ' 公斤或以上嘅狗冇用狗帶，最高罰 ' + hk(P.big) + ' 同監禁 ' + P.bigMonths + ' 個月'], ['raise all of these to ' + hk(P.next), '全部加到 ' + hk(P.next)], ['a fixed penalty of ' + hk(P.ticket), '定額罰款 ' + hk(P.ticket)]],
    clicPetHome: [['since 1 August ' + H.year, H.year + ' 年 8 月 1 日起']],
    ccPet: [[K.plans + ' plans from ' + K.insurers + ' insurers', K.insurers + ' 間保險公司嘅 ' + K.plans + ' 個計劃'], [hk(K.premium[0]) + ' to ' + hk(K.premium[1]), hk(K.premium[0]) + ' 至 ' + hk(K.premium[1])], [K.capped + ' plans take no new pet older than ' + K.capAge, K.capped + ' 個計劃唔收超過 ' + K.capAge + ' 歲'], [K.liability + ' include cover for harm', K.liability + ' 個包埋整傷其他人']],
    axaHome: [[A.liability.map(hk).join(' or '), A.liability.map(hk).join(' 或者 ')]],
    lovePet: [[hk(V.limit[0]) + ', ' + hk(V.limit[1]) + ' or ' + hk(V.limit[2]) + ' a year', hk(V.limit[0]) + '、' + hk(V.limit[1]) + ' 或者 ' + hk(V.limit[2])], ['You pay ' + V.share[0] + '% of each claim, and ' + V.share[1] + '% once the pet is ' + V.fromAge + ' or older', '自己要俾 ' + V.share[0] + '%，寵物 ' + V.fromAge + ' 歲或以上就要俾 ' + V.share[1] + '%'], [V.wait[0] + ' days for illness, ' + V.wait[1] + ' days for injury, and ' + V.wait[2] + ' days for cancer', '病要等 ' + V.wait[0] + ' 日先有保障，受傷要等 ' + V.wait[1] + ' 日，癌症或者慢性腎病要等 ' + V.wait[2] + ' 日'], ['up to ' + hk(V.liability) + ', and you pay the first ' + hk(V.first), '最多賠 ' + hk(V.liability) + '，頭 ' + hk(V.first)], ['one of ' + B.kg + ' kg or more', B.kg + ' 公斤或以上就係大型狗隻']],
    lovePetLeaf: [['from ' + G.months + ' months to ' + G.join + ' years', G.months + ' 個月至 ' + G.join + ' 歲可以加入'], ['After ' + G.renew + ' the insurer decides', G.renew + ' 歲之後由保險公司決定']],
    msigPet: [['You pay ' + M.share[0] + '% if the pet joined before age ' + M.before[0] + ', ' + M.share[1] + '% before ' + M.before[1] + ' and ' + M.share[2] + '% before ' + M.before[2], M.before[0] + ' 歲前加入，你自己俾 ' + M.share[0] + '%；' + M.before[1] + ' 歲前係 ' + M.share[1] + '%；' + M.before[2] + ' 歲前係 ' + M.share[2] + '%'], ['Illness waits ' + M.waitDays + ' days, and listed inherited conditions ' + M.waitMonths + ' months', '病要等 ' + M.waitDays + ' 日，指定遺傳病要等 ' + M.waitMonths + ' 個月'], [hk(M.liability[0]) + ' to ' + hk(M.liability[1]), hk(M.liability[0]) + ' 至 ' + hk(M.liability[1])]],
    abDogAct: [['no more than ' + ca(R.abPetAct.fine) + ' a day', '每日最多 ' + ca(R.abPetAct.fine)]],
    edmPet: [['at least ' + ca(C.insure) + ' of liability insurance', '最少 ' + ca(C.insure) + ' 嘅責任保險'], ['not having it is ' + ca(C.noCover), '冇買就罰 ' + ca(C.noCover)], [ca(C.fines[0]) + ' to ' + ca(C.fines[1]), ca(C.fines[0]) + ' 至 ' + ca(C.fines[1])]],
    ppuPet: [['from day ' + U.from[0] + ' and an illness from day ' + U.from[1], '意外由第 ' + U.from[0] + ' 日起計，病由第 ' + U.from[1] + ' 日起計'], ['at least ' + U.weeks + ' weeks old', '最少要 ' + U.weeks + ' 個星期大'], ['you pay ' + U.share + '% of the bill and then a ' + ca(U.deductible) + ' deductible', '你俾帳單嘅 ' + U.share + '%，再俾 ' + ca(U.deductible) + ' 自付額'], ['within ' + U.claimDays + ' days', U.claimDays + ' 日內要索償']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !all(id, 'en').includes(en) || !all(id, 'zh').includes(zh)); ok(!miss.length, 'step 52 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), op = 30000, bill = 5000, young = op * V.share[0] / 100, old = op * V.share[1] / 100, part = bill * U.share / 100, pays = part + U.deductible;
  const tests = [['is on the ' + hk(V.limit[1]) + ' plan', hk(V.limit[1]) + ' 嗰個計劃'], ['The family pays ' + V.share[0] + '%, ' + hk(young) + ', and the plan ' + hk(op - young), '屋企俾 ' + V.share[0] + '%，即係 ' + hk(young) + '，計劃賠 ' + hk(op - young)], ['At ' + V.fromAge + ' years old the family’s part of the same bill would be ' + V.share[1] + '%, ' + hk(old), 'Mochi ' + V.fromAge + ' 歲，同一張單屋企要俾 ' + V.share[1] + '%，即係 ' + hk(old)], ['on day 20, inside the ' + V.wait[0] + ' days of waiting, the family pays all ' + hk(op), '喺第 20 日發病，仲喺 ' + V.wait[0] + ' 日等候期之內，屋企要俾晒 ' + hk(op)], ['a share of ' + U.share + '% and a deductible of ' + ca(U.deductible), '自己俾 ' + U.share + '%，自付額 ' + ca(U.deductible)], ['The share comes first, ' + ca(part), '即係 ' + ca(part)], ['The family pays ' + ca(pays) + ' and the policy ' + ca(bill - pays), '屋企俾 ' + ca(pays) + '，保單賠 ' + ca(bill - pays)], ['on day 10, the family pays all ' + ca(bill), '喺第 10 日發病，屋企要俾晒 ' + ca(bill)]];
  const lost = t ? tests.filter(([en, zh]) => !t.en.includes(en) || !t.zh.includes(zh)) : tests;
  ok(!lost.length && op - young <= V.limit[1] && 20 < V.wait[0] && 10 < U.from[1] && 5 < V.fromAge && 8 < B.kg, 'step 52 teaching example == each policy’s own share, limit and waiting time, EN + 繁中' + (lost.length ? '; missing: ' + lost.join(' | ') : ''));
  // the dangerous mistakes: a fine read as compensation, silence read as cover or as a ban, a proposal read as law
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/A fine goes to the government\. The person who was bitten must claim from you separately/.test(en) && /罰款係俾政府。俾狗咬親嗰個人，要另外向你追討/.test(zh) && /A fine does not pay the person who was bitten/.test(all('legcoPet', 'en')) && /罰款唔會賠俾俾狗咬親嗰個人/.test(all('legcoPet', 'zh')) && /does not say who pays the person who was bitten/.test(all('abDogAct', 'en')) && /冇講邊個賠俾俾狗咬親嗰個人/.test(all('abDogAct', 'zh')), 'step 52: a fine is never compensation, EN + 繁中');
  ok(/so it is not law yet/.test(all('legcoPet', 'en')) && /所以仲未係法律/.test(all('legcoPet', 'zh')) && /we found no duty to insure an ordinary pet dog/.test(all('hkCap167Pet', 'en')) && /我哋搵唔到普通寵物狗一定要買保險嘅規定/.test(all('hkCap167Pet', 'zh')) && ['clicPetBite', 'clicPetHome'].every(s => /not the law text/.test(all(s, 'en')) && /唔係法例原文/.test(all(s, 'zh'))) && /not a court ruling/.test(all('lawyerPet', 'en')) && /唔係法庭判決/.test(all('lawyerPet', 'zh')), 'step 52: a proposal is not law, no duty to insure was found, and an explanation is not the law text, EN + 繁中');
  ok(/a grown Labrador can fall outside the whole plan, vet bills and liability alike/.test(all('lovePet', 'en')) && /成年嘅拉布拉多可能成個計劃都唔包，獸醫費同法律責任都一樣/.test(all('lovePet', 'zh')) && /one plan here leaves out large dogs/.test(en) && /其中一個計劃唔包大型狗/.test(zh), 'step 52 says that a dog of 20 kg can fall outside a whole pet plan, EN + 繁中');
  ok(['axaHome', 'lovePet', 'tdTenant', 'abOlaPet', 'abRta'].every(s => /Our reading is that/.test(all(s, 'en')) && /我哋嘅理解係/.test(all(s, 'zh'))) && /We found no list of breeds/.test(all('tdHome', 'en')) && /搵唔到狗隻品種名單/.test(all('tdHome', 'zh')) && /We found no cover in it for harm to other people/.test(all('ppuPet', 'en')) && /搵唔到整傷其他人嘅保障/.test(all('ppuPet', 'zh')) && /The Act does not mention pets/.test(all('abRta', 'en')) && /法例冇提寵物/.test(all('abRta', 'zh')), 'step 52: what a text does not say is said as that, and our readings are marked, EN + 繁中');
  ok(['abDogAct', 'abOlaPet', 'abRta'].every(s => /archived copy/.test(all(s, 'en')) && /存檔版本/.test(all(s, 'zh'))) && ['tdHome', 'tdTenant'].every(s => /ask what an Alberta policy says/.test(all(s, 'en')) && /要問 Alberta 嘅保單點寫/.test(all(s, 'zh'))) && market.every(s => figs(s).every(f => /never a recommendation/.test(f.en) && /唔係推介/.test(f.zh))) && /do not admit fault or promise money before you speak to the insurer/.test(en) && /未同保險公司講之前，唔好認錯或者應承賠錢/.test(zh), 'step 52: old copies say so, a policy is never a recommendation, and nobody admits fault first, EN + 繁中');
  ok(/the keeper can be the person whose home it lives in, not only the owner/.test(en) && /畜養人唔一定係狗主，亦可以係隻狗平時住嗰個屋企嘅住戶/.test(zh) && /its keeper commits an offence/.test(all('hkCap421Pet', 'en')) && /喺嗰度咬傷人，畜養人就犯法/.test(all('hkCap421Pet', 'zh')), 'step 52: in Hong Kong the duty is on the keeper, not only the owner, EN + 繁中');
  const to = ['when-you-rent-your-home', 'when-someone-else-injures-you', 'when-you-own-a-flat-in-a-shared-building', 'when-you-travel', 'when-you-employ-someone-at-home'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 52 points to five dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /We found no official count/.test(f.en) && /搵唔到官方統計/.test(f.zh) && /Searched 2026-12-26/.test(f.en) && /2026-12-26 查過/.test(f.zh)) && /how many pets are insured/.test(u[0].en) && /幾多寵物有保險/.test(u[0].zh), 'step 52 says plainly, without a number, that nobody counts insured pets or dog-bite claims');
  ok([d.en, d.zh].every(x => ['Manuel Boller', 'Angelica Williams', 'Brian Williams', 'Charlotte Hansen', 'Keith Coble'].every(g => x.deeper.join().includes(g))) && (d.en.deeper.join().match(/not the whole paper/g) || []).length === 2 && (d.zh.deeper.join().match(/冇讀全文/g) || []).length === 2 && /Two of the authors worked for a pet insurer/.test(d.en.deeper.join()) && /兩位作者喺寵物保險公司做嘢/.test(d.zh.deeper.join()) && /Neither study is about Hong Kong or Alberta/.test(d.en.deeper.join()) && /兩份研究都唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 52 names the studies it leans on, how they were read, who paid their authors and how far they are, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/read what the policy leaves out before the pet falls ill/i.test(en) && /Rules and amounts change/.test(en) && /Education, never advice/.test(en) && /寵物未病之前，就要睇清楚保單唔包啲乜/.test(zh) && /規則同金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 52 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- roadmap step 53: when a scam takes your money, one owner (REAL_DATA) ----
{
  const R = D.REAL_DATA, d = D.DISSECTIONS.find(x => x.id === 'when-a-scam-takes-your-money');
  ok(!!d && d.jur.join() === 'hk,ab' && d.checked === '2026-12-26' && D.live(NOW).includes(d), 'step 53 dissection when-a-scam-takes-your-money is published, Hong Kong + Alberta, checked 2026-12-26');
  const figs = s => d.figures.filter(f => f.src === s), all = (s, l) => figs(s).map(f => f[l]).join('\n');
  const own = Object.keys(R).filter(k => /^(hk|ab|ca)Scam[A-Z]/.test(k)), srcs = own.map(k => R[k].src), market = ['axaHome', 'qbeHome', 'zurichScam', 'tdHome', 'tdTenant', 'ctmScam'];
  ok(own.length === 22 && d.sources.length === srcs.length && srcs.every(s => d.sources.some(x => x.id === s) && figs(s).length > 0 && figs(s).every(f => f.label === (market.includes(s) ? 'market' : 'official'))), 'step 53: every source has a block and a figure; policies are market, the rest official');
  own.forEach(k => ok(R[k].read === '2026-12-26' && Object.values(R[k].quotes).every(q => all(R[k].src, 'en').includes('“' + q + '”') && all(R[k].src, 'zh').includes('“' + q + '”')), 'step 53 ' + k + ': the quoted words in both languages == block'));
  const n = v => v.toLocaleString('en-US'), hk = v => 'HK$' + n(v), ca = v => 'C$' + n(v);
  const N = R.hkScamCount, B = R.hkScamCode, F = R.hkScamFdrs, A = R.hkScamAxa, Z = R.hkScamZurich, C = R.caScamCard, L3 = R.caScamLaw, P = R.caScamComp, T = R.caScamTd, U = R.caScamTenant;
  const twins = { hkScamCode: 'hkMortCode', hkScamAxa: 'hkRentAxa', hkScamQbe: 'hkRentQbe', caScamTd: 'caHurtTd', caScamTenant: 'caRentTd' }, pins = own.filter(k => R[k].md5);
  ok(pins.length === 9 && pins.every(k => /^[0-9a-f]{32}$/.test(R[k].md5)) && Object.keys(twins).every(k => !!R[k].md5 && R[k].md5 === R[twins[k]].md5), 'step 53: nine PDFs are pinned, and the five also used by earlier steps carry the same pin');
  // the text holds the number and it ends there: C$50 must not pass on C$500 or C$50,000
  const has = (text, s) => text.split(s).slice(1).some(rest => !/\d$/.test(s) || !/^[,.]?\d/.test(rest));
  // [English, 繁中] so a number is checked with its unit, never as a loose digit
  const want = {
    adccScam: [['Anti-Scam Helpline, ' + R.hkScamTell.line, '熱線 ' + R.hkScamTell.line]],
    polScam: [[n(N.cases) + ' deception cases in ' + N.year + ', with about HK$' + N.lostBn + ' billion lost', N.year + ' 年錄得 ' + n(N.cases) + ' 宗詐騙案，損失大約 HK$' + N.lostBn + ' billion'], ['of HK$' + N.stoppedM + ' million', '截住咗 HK$' + N.stoppedM + ' million']],
    bankScam: [['within ' + B.reportDays + ' days of its date', '結單日起計 ' + B.reportDays + ' 日內'], ['within ' + B.probeDays + ' days', B.probeDays + ' 日內完成調查'], ['should not exceed ' + hk(B.cap), '唔應該超過 ' + hk(B.cap)]],
    fdrsScam: [['raised to ' + hk(F.max) + ' a claim', '上限加到 ' + hk(F.max)], ['to ' + F.months + ' months', '到 ' + F.months + ' 個月']],
    axaHome: [['up to ' + A.money.map(hk).join(' or ') + ' by plan', '最多 ' + A.money.map(hk).join(' 或者 ')], ['at least the first ' + hk(A.first), '最少要自己俾頭 ' + hk(A.first)], ['within ' + A.hours + ' hours', A.hours + ' 小時內報警']],
    zurichScam: [[hk(Z.each) + ' each time, for this or for hacking, and ' + hk(Z.year) + ' a year in all', '每次最多賠 ' + hk(Z.each) + '，全年合共最多 ' + hk(Z.year)], ['police within ' + Z.hours + ' hours and the insurer within ' + Z.tellDays + ' days', Z.hours + ' 小時內報警，' + Z.tellDays + ' 日內通知保險公司']],
    fcacScam: [['at most ' + ca(C.cap), '最多承擔 ' + ca(C.cap)], ['usually have ' + C.days + ' days after the statement', '結單之後 ' + C.days + ' 日內']],
    debitScam: [['within ' + R.caScamDebit.days + ' business days', R.caScamDebit.days + ' 個工作天內']],
    gazScam: [['1 July ' + L3.starts, L3.starts + ' 年 7 月 1 日'], ['C$' + L3.lostM + ' million in ' + L3.year, L3.year + ' 年嘅詐騙損失係 C$' + L3.lostM + ' million'], ['only ' + L3.share[0] + '% to ' + L3.share[1] + '% of the real total', '真實總數嘅 ' + L3.share[0] + '% 至 ' + L3.share[1] + '%']],
    fcacCompScam: [['in writing within ' + P.bankDays + ' days', P.bankDays + ' 日內書面答覆'], ['within ' + P.obsiDays + ' days', P.obsiDays + ' 日內作出建議']],
    atbScam: [['its ' + R.abScamAtb.levels + ' levels', R.abScamAtb.levels + ' 級覆核']],
    tdHome: [['up to ' + ca(T.credit) + ' for misuse of your credit card, ' + ca(T.debit) + ' for a debit card, and ' + ca(T.online), '信用卡俾人盜用最多賠 ' + ca(T.credit) + '，扣帳卡 ' + ca(T.debit)], ['and ' + ca(T.online) + ' for', '最多賠 ' + ca(T.online) + '。']],
    tdTenant: [[ca(U.credit) + ', ' + ca(U.debit) + ' and ' + ca(U.online), ca(U.credit) + '、' + ca(U.debit) + ' 同 ' + ca(U.online)]],
    ctmScam: [['within ' + R.caScamCtm.days + ' days', R.caScamCtm.days + ' 日內通知保險公司']]
  };
  Object.keys(want).forEach(id => { const miss = want[id].filter(([en, zh]) => !has(all(id, 'en'), en) || !has(all(id, 'zh'), zh)); ok(!miss.length, 'step 53 ' + id + ' numbers == block, EN + 繁中' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  // the teaching example is computed from the blocks, not typed
  const t = d.figures.find(f => f.label === 'illustrative'), spent = 8000, sent = 30000, card = 4000, taken = 3000, ded = 1000;
  const tests = [[hk(spent) + ' is spent', '碌咗 ' + hk(spent)], ['at most ' + hk(B.cap) + ' and the bank ' + hk(spent - B.cap), '最多承擔 ' + hk(B.cap) + '，銀行承擔 ' + hk(spent - B.cap)], ['pays at most ' + hk(Z.each) + ', and he bears at least ' + hk(sent - Z.each), '最多賠 ' + hk(Z.each) + '，佢自己最少承擔 ' + hk(sent - Z.each)], ['a fake investment, he bears all ' + hk(sent), '承擔晒 ' + hk(sent)], [ca(card) + ' is spent', '碌咗 ' + ca(card)], ['By law she bears at most ' + ca(C.cap), '按法例佢最多承擔 ' + ca(C.cap)], ['a deductible of ' + ca(ded) + ', it pays ' + ca(taken - ded), '自付額係 ' + ca(ded) + '，就賠 ' + ca(taken - ded)], ['sending the ' + ca(taken) + ' herself, she would bear all of it', '自己過咗 ' + ca(taken) + '，就要自己承擔晒']];
  const lost = t ? tests.filter(([en, zh]) => !has(t.en, en) || !has(t.zh, zh)) : tests;
  ok(!lost.length && spent > B.cap && Z.each <= Z.year && taken - ded <= T.online && card > C.cap, 'step 53 teaching example == the code, the law and each policy’s own limit, EN + 繁中' + (lost.length ? '; missing: ' + lost.join(' | ') : ''));
  // the dangerous mistakes: a tricked payment read as refundable, a proposal read as law, a helpline read as a report
  const en = d.en.body.join('\n'), zh = d.zh.body.join('\n');
  ok(/A payment you were tricked into making is different/.test(en) && /俾人呃到自己過數就唔同/.test(zh) && /does not say that a payment you were tricked into sending is refunded/.test(all('bankScam', 'en')) && /冇講俾人呃到自己過數會退錢/.test(all('bankScam', 'zh')) && /that you are held liable/.test(en) && /聯邦政府話要由你承擔/.test(zh), 'step 53: a payment you were tricked into sending is never written as refunded, EN + 繁中');
  ok(/It is not a law/.test(all('bankScam', 'en')) && /唔係法例/.test(all('bankScam', 'zh')) && /It does not promise victims a refund, and it is not law yet/.test(all('gazScam', 'en')) && /冇應承退錢俾受害人，而且仲未係法律/.test(all('gazScam', 'zh')) && /We found no final version/.test(all('hkmaLcScam', 'en')) && /搵唔到最後版本/.test(all('hkmaLcScam', 'zh')) && /under a voluntary code/.test(all('debitScam', 'en')) && /自願守則/.test(all('debitScam', 'zh')), 'step 53: a code, a consultation and a proposal are not law, EN + 繁中');
  ok(/not the same as making a report/.test(all('adccScam', 'en')) && /打過熱線唔等於報咗案/.test(all('adccScam', 'zh')) && /cannot judge your dispute/.test(all('hkmaCompScam', 'en')) && /唔可以裁決你同銀行嘅爭議/.test(all('hkmaCompScam', 'zh')) && /It cannot force one/.test(all('fcacCompScam', 'en')) && /唔可以強制執行/.test(all('fcacCompScam', 'zh')), 'step 53: a helpline is not a police report, and who can order a refund is not overstated, EN + 繁中');
  ok(['axaHome', 'zurichScam', 'debitScam', 'ctmScam'].every(s => /Our reading is that|our reading is that/.test(all(s, 'en')) && /我哋嘅理解係/.test(all(s, 'zh'))) && /We found nothing in it that pays when you send money to a cheat/.test(all('qbeHome', 'en')) && /搵唔到你自己過錢俾騙徒都會賠嘅字眼/.test(all('qbeHome', 'zh')) && /we found no mention of a phone call or a chat app/.test(all('zurichScam', 'en')) && /搵唔到有提電話或者聊天 app/.test(all('zurichScam', 'zh')), 'step 53: what a text does not say is said as that, and our readings are marked, EN + 繁中');
  ok(market.every(s => figs(s).every(f => /never a recommendation/.test(f.en) && /唔係推介/.test(f.zh))) && ['tdHome', 'tdTenant', 'ctmScam'].every(s => /ask what an Alberta policy says/.test(all(s, 'en')) && /要問 Alberta 嘅保單點寫/.test(all(s, 'zh'))) && /It is an Ontario insurer’s form/.test(all('ctmScam', 'en')) && /Ontario 保險公司嘅條文/.test(all('ctmScam', 'zh')) && /How that fits with cover for online payments is not explained/.test(all('tdHome', 'en')) && /條文冇解釋/.test(all('tdHome', 'zh')), 'step 53: a policy is never a recommendation, an Ontario form is not called Albertan, and a clash inside one wording is shown, EN + 繁中');
  ok(/never on a number from a message/.test(en) && /千祈唔好打訊息俾你嘅號碼/.test(zh) && /Do not pay anyone who promises to get the money back/.test(en) && /有人話可以幫你攞返筆錢，唔好俾錢佢/.test(zh), 'step 53 warns about the fake number and the second scam, EN + 繁中');
  const to = ['who-you-are-buying-from', 'what-the-insurer-can-know-about-you', 'when-you-travel', 'when-a-claim-is-refused', 'when-you-can-no-longer-decide-for-yourself'].map(id => D.DISSECTIONS.find(x => x.id === id));
  ok(to.every(o => o && d.en.deeper.join().includes('“' + o.en.title + '”') && d.zh.deeper.join().includes('「' + o.zh.title + '」')), 'step 53 points to five dissections by their real titles, EN + 繁中');
  const u = d.figures.filter(f => f.label === 'unverified');
  ok(u.length === 2 && u.every(f => !/\d+%|HK\$|C\$|US\$/.test(f.en + f.zh) && /We found no official count/.test(f.en) && /搵唔到官方統計/.test(f.zh) && /Searched 2026-12-26/.test(f.en) && /2026-12-26 查過/.test(f.zh)), 'step 53 says plainly, without a number, that nobody publishes how much victims get back');
  ok([d.en, d.zh].every(x => ['Adam Levitin', 'Payment Systems Regulator'].every(g => x.deeper.join().includes(g))) && /We read the abstract, not the whole paper/.test(d.en.deeper.join()) && /We read parts of the report, not all of it/.test(d.en.deeper.join()) && (d.zh.deeper.join().match(/冇讀全文/g) || []).length === 2 && /which made that rule/.test(d.en.deeper.join()) && /訂立呢條規則嘅/.test(d.zh.deeper.join()) && /neither Hong Kong nor Alberta/.test(d.en.deeper.join()) && /唔係講香港或者 Alberta/.test(d.zh.deeper.join()), 'step 53 names the studies it leans on, how they were read, who ran them and how far they are, EN + 繁中');
  [[d.en.gist, d.zh.gist], [d.en.body[d.en.body.length - 1], d.zh.body[d.zh.body.length - 1]]].forEach(([en, zh], i) => ok(/tell the bank and the police at once/i.test(en) && /a payment you sent yourself is treated differently/i.test(en) && /Rules and amounts change/.test(en) && /Education, never advice/.test(en) && /即刻通知銀行同警方/.test(zh) && /自己過出去嘅錢/.test(zh) && /規則同金額會變/.test(zh) && /教育，唔係建議/.test(zh), 'step 53 caveats in ' + (i ? 'the closing point' : 'the gist') + ', EN + 繁中'));
}

// --- the Space (roadmap step 2) ---------------------------------------------------------
const SP = require('./space.js');
const spSrc = fs.readFileSync(path.join(__dirname, 'space.js'), 'utf8');
ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bDA\.|posthog|navigator\.|document\.cookie|import\s*\(/i.test(spSrc.replace(/\/\*[\s\S]*?\*\//, '')), 'privacy: space.js makes no network call and never touches analytics or cookies');
const packIds = D.live(NOW).map(d => d.id);
const pack = l => D.live(NOW).map(d => ({ id: d.id, title: d[l].title }));
// one source: the Space carries no dissection text of its own
D.DISSECTIONS.forEach(d => ok(!spSrc.includes(d.en.title) && !spSrc.includes(d.zh.title) && !spSrc.includes("'" + d.id + "'"), 'one source: space.js holds no copy of ' + d.id));
// model
let st = SP.empty();
SP.setDone(st, packIds[0], true); SP.setNote(st, packIds[1], 'talk to mum'); SP.setNumber(st, 'income', '420,000'); SP.setNumber(st, 'years', '15');
ok(SP.progress(st, packIds).done === 1 && SP.progress(st, packIds).total === PACK, 'progress counts done dissections');
// step 4: every input the method needs is a Space field (the calculator reads the Space, nothing else)
ok(D.METHOD_INPUTS.every(k => SP.NUMBERS.some(n => n.id === k)), 'every method input is a Space number field: ' + D.METHOD_INPUTS.join());
ok(['education', 'savings'].every(k => SP.NUMBERS.find(n => n.id === k && n.en && n.zh)), 'Space gains education + savings fields, EN and 繁中');
{ const s2 = SP.empty(); SP.setNumber(s2, 'education', '500,000'); SP.setNumber(s2, 'savings', '300000');
  ok(s2.numbers.education === 500000 && s2.numbers.savings === 300000, 'education + savings parse like the other numbers');
  const old = SP.parse('{"v":1,"progress":{},"numbers":{"income":420000,"years":15},"currency":"HKD"}');
  ok(old.state && old.state.numbers.income === 420000 && !('education' in old.state.numbers), 'a step-2 copy (no education / savings) still loads whole');
  const rt = SP.parse(SP.serialize(s2)); ok(rt.state && rt.state.numbers.education === 500000 && rt.state.numbers.savings === 300000, 'education + savings survive download / load'); }
ok(!/roadmap step 3/.test(spSrc) && !/第三步/.test(spSrc), 'Space copy no longer says the calculator is step 3');
ok(st.numbers.income === 420000 && st.numbers.years === 15, 'numbers parse with thousands separators');
SP.setNumber(st, 'income', '-5'); ok(st.numbers.income === 420000, 'negative number refused, old value kept');
SP.setNumber(st, 'income', 'abc'); ok(st.numbers.income === 420000, 'garbage number refused, old value kept');
SP.setNumber(st, 'bogus', '1'); ok(!('bogus' in st.numbers), 'unknown number field refused');
SP.setNumber(st, 'years', ''); ok(!('years' in st.numbers), 'clearing a number removes it');
SP.setNote(st, packIds[1], ''); ok(!(packIds[1] in st.progress), 'empty entry is tidied away');
ok(SP.setNote(SP.empty(), 'x', 'y'.repeat(5000)).progress.x.note.length === 2000, 'notes are capped');
// round trip + import guard
const rt = SP.parse(SP.serialize(st)); ok(!rt.error && JSON.stringify(rt.state) === JSON.stringify(st), 'export -> import round-trips exactly');
['nope', '[]', '{"v":2,"progress":{},"numbers":{}}', '{"v":1}', '{"v":1,"progress":{"Bad Id":{}},"numbers":{}}',
 '{"v":1,"progress":{},"numbers":{"income":-1}}', '{"v":1,"progress":{},"numbers":{"income":"1"}}', '{"v":1,"progress":{},"numbers":{"salary":1}}',
 '{"v":1,"progress":{"a":{"done":"yes"}},"numbers":{}}', '{"v":1,"progress":{},"numbers":{},"currency":"BTC"}'
].forEach(bad => ok(!!SP.parse(bad).error && !SP.parse(bad).state, 'malformed import refused whole: ' + bad));
// orphans kept, counted
const orph = SP.parse('{"v":1,"progress":{"retired-dissection":{"done":true,"note":"kept"}},"numbers":{}}').state;
ok(orph && SP.progress(orph, packIds).orphans === 1 && orph.progress['retired-dissection'].note === 'kept', 'entries for unpublished dissections are kept and counted, not dropped');
// storage: fails soft and says so
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };
const ls = mem(); const store = SP.store(ls);
ok(store.persistent && store.save(st) && JSON.stringify(SP.store(ls).load()) === JSON.stringify(st), 'store saves and reloads');
ls.m[SP.KEY] = '{corrupt'; const cs = SP.store(ls); ok(JSON.stringify(cs.load()) === JSON.stringify(SP.empty()) && cs.bad, 'corrupt storage loads an empty Space, flagged, never throws');
ok(cs.save(SP.setDone(SP.empty(), packIds[0], true)) === false && ls.m[SP.KEY] === '{corrupt', 'no silent loss: a tick never overwrites unreadable stored data');
ok(SP.renderHTML('en', SP.empty(), pack('en'), { persistent: true, bad: true }).includes('sp-bad'), 'the page says when the stored Space could not be read');
store.clear(); ok(!(SP.KEY in ls.m), 'forget erases the stored Space');
const dead = SP.store({ getItem() { throw new Error('x'); }, setItem() { throw new Error('blocked'); }, removeItem() {} });
ok(!dead.persistent && dead.save(st) === false && JSON.stringify(dead.load()) === JSON.stringify(SP.empty()), 'blocked storage is detected, not silently assumed');
ok(SP.renderHTML('en', st, pack('en'), false).includes('class="sp-warn"') && !SP.renderHTML('en', st, pack('en'), true).includes('class="sp-warn"'), 'the page warns when the browser keeps nothing');
// render
['en', 'zh'].forEach(l => {
  const html = SP.renderHTML(l, st, pack(l), true);
  ok((html.match(/class="sp-row"/g) || []).length === PACK, l + ': one Space row per published dissection');
  packIds.forEach(id => ok(html.includes('href="#d-' + id + '"'), l + ': Space row links to #d-' + id));
  ok(SP.NUMBERS.every(n => html.includes('data-num="' + n.id + '"')), l + ': every private number field renders');
  ok(SP.BRIDGES.every(b => html.includes('href="' + b.url + '"')), l + ': bridges to OpenLaw and OpenHealth render');
  ok(!/<script|data-cta/i.test(html), l + ': Space has no script and no analytics hooks');
  ok(/ checked>/.test(html) && html.includes('420000'), l + ': saved state is shown back');
});
ok(SP.renderHTML('en', SP.empty(), pack('en'), true).includes('<strong id="sp-done">0</strong>'), 'empty Space renders 0 done');
const xss = SP.setNote(SP.empty(), packIds[0], '</textarea><img src=x onerror=alert(1)>');
ok(!SP.renderHTML('en', xss, pack('en'), true).includes('<img'), 'family notes are escaped');
ok(Object.keys(SP.UI.en).every(k => SP.UI.zh[k]), 'every Space string has 繁中');
ok(SP.BRIDGES.some(b => /openlaw\.dawnstudio\.app/.test(b.url) && /will/.test(b.anchor)) && SP.BRIDGES.some(b => /openhealth\.dawnstudio\.app/.test(b.url) && b.anchor === 'hall-si'), 'triad bridges named: OpenLaw wills, OpenHealth 死 hall');


// --- roadmap step 4: the teaching calculator (calc.js) ------------------------------------------------
{
  const C = require('./calc.js');
  const cSrc = fs.readFileSync(path.join(__dirname, 'calc.js'), 'utf8');
  const deps = { D, SP };
  ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bDA\.|posthog|navigator\.|document\.cookie|localStorage|import\s*\(/i.test(cSrc.replace(/\/\*[\s\S]*?\*\//, '')), 'privacy: calc.js makes no network call, never touches analytics, cookies or storage');
  ok(Object.keys(C.UI.en).every(k => C.UI.zh[k]) && Object.keys(C.UI.zh).every(k => C.UI.en[k]), 'every calculator string has EN and 繁中');
  const W = D.WORKED_FAMILY;
  const full = { numbers: { income: 420000, years: 15, debts: 2400000, education: 500000, savings: 300000, cover: 600000 }, currency: 'HKD' };
  ['en', 'zh'].forEach(l => {
    const h = C.renderHTML(l, full, deps);
    const yours = h.split('<details')[0];
    ok(yours.includes('<strong>HKD 8,300,000</strong>') && yours.includes('HKD 6,300,000') && yours.includes('HKD 9,200,000'), l + ': the family\'s numbers are worked line by line to the gap');
    ok(h.includes('class="tl t-illustrative">' + (l === 'zh' ? '教學例子' : 'Teaching example') + '<'), l + ': labelled teaching example');
    ok(h.includes(C.UI[l].notAdvice), l + ': says not advice, not a verdict');
    ok((yours.match(/class="calc-row/g) || []).length === 9, l + ': nine lines: six inputs, three totals');
    D.METHOD_INPUTS.forEach(k => ok(yours.includes(SP.NUMBERS.find(n => n.id === k)[l]), l + ': line label for ' + k + ' comes from the Space field'));
    ok(!/<script|data-cta|on\w+=/i.test(h), l + ': calculator markup has no script, no analytics hook, no inline handler');
    ok(h.includes('href="#d-how-much-cover"') && h.includes('href="#space"') === false, l + ': links the method\'s dissection; no fill-in nag when complete');
    const part = C.renderHTML(l, { numbers: { income: 420000, years: 15 }, currency: 'CAD' }, deps);
    const py = part.split('<details')[0];
    ok(py.includes('class="calc-say is-missing"') && !py.includes('<strong>CAD') && (py.match(/calc-blank/g) || []).length >= 4 + 3, l + ': blank inputs: shown blank, no total guessed');
    ['debts', 'education', 'savings', 'cover'].forEach(k => ok(py.includes(SP.NUMBERS.find(n => n.id === k)[l]) && py.split('is-missing')[1].includes(SP.NUMBERS.find(n => n.id === k)[l]), l + ': blank ' + k + ' is named plainly'));
    ok(py.includes('href="#space"'), l + ': blank inputs point back to the Space');
    ok(C.renderHTML(l, { numbers: Object.assign({}, full.numbers, { cover: 20000000 }), currency: 'USD' }, deps).includes(C.UI[l].gapNeg + '<strong>USD 11,100,000</strong>'), l + ': more held than counted is said as arithmetic, not hidden');
    ok(C.renderHTML(l, { numbers: Object.assign({}, full.numbers, { income: 1e308, years: 10 }), currency: 'HKD' }, deps).includes(C.UI[l].tooLarge) && !C.renderHTML(l, { numbers: Object.assign({}, full.numbers, { income: 1e308, years: 10 }), currency: 'HKD' }, deps).includes('Infinity'), l + ': overflow is said, never Infinity');
    const wk = h.split('<details')[1] || '';
    ok(wk.includes('<strong>HKD 8,300,000</strong>'), l + ': the worked family, through the same function, lands on the dissection\'s HK$8,300,000');
    ok(C.renderHTML(l, {}, null).includes(C.UI[l].noSpace), l + ': no Space → says nothing was computed');
  });
  // one method: the calculator's sum is D.coverGap's, whatever that returns
  const spy = { D: Object.assign({}, D, { coverGap: () => ({ missing: [], yearsTotal: 1, needs: 2, has: 3, gap: 424242 }) }), SP };
  ok(C.renderHTML('en', full, spy).includes('<strong>HKD 424,242</strong>'), 'one method: the calculator shows whatever dissections.js coverGap computes (no second formula)');
  ok(!/\*\s*n\.|n\.income\s*\*|\+\s*n\.debts/.test(cSrc), 'calc.js holds no arithmetic of the method');
  // read(): the Space's rendered fields, parsed by the Space's own rules
  const inp = (id, v) => ({ getAttribute: () => id, value: v });
  const spEl = (vals, cur) => ({ querySelectorAll: () => Object.entries(vals).map(([k, v]) => inp(k, v)), querySelector: () => (cur ? { value: cur } : null) });
  const r = C.read(spEl({ income: '420,000', years: '15', debts: 'abc', cover: '-3', savings: '' }, 'CAD'), SP);
  ok(r.numbers.income === 420000 && r.numbers.years === 15 && !('debts' in r.numbers) && !('cover' in r.numbers) && !('savings' in r.numbers) && r.currency === 'CAD', 'read(): Space fields parsed by the Space\'s rules; garbage, negative and blank stay blank');
  ok(C.read(spEl({}, 'BTC'), SP).currency === 'HKD', 'read(): unknown currency falls back to the Space default');
  ok(Object.keys(C.read(null, SP).numbers).length === 0, 'read(): no Space element → no numbers, no throw');
  // mount(): follows the Space as the family types; a language switch does not double-wire
  {
    const vals = { income: '420000' }, listeners = [];
    const sp = Object.assign(spEl(vals, 'HKD'), { addEventListener: (t, f) => listeners.push([t, f]) });
    const el = { innerHTML: '' };
    C.mount(el, 'en', sp, deps);
    ok(el.innerHTML.includes('HKD 420,000') && el.innerHTML.includes('is-missing'), 'mount(): first draw reads the Space');
    Object.assign(vals, { years: '15', debts: '2400000', education: '500000', savings: '300000', cover: '600000' });
    listeners.forEach(([t, f]) => t === 'change' && f());
    ok(el.innerHTML.split('<details')[0].includes('<strong>HKD 8,300,000</strong>'), 'mount(): a Space change redraws the calculator');
    C.mount(el, 'zh', sp, deps);
    ok(listeners.length === 1 && el.innerHTML.includes('教學例子'), 'mount(): language switch redraws in 繁中 and wires the Space only once');
    const el2 = { innerHTML: '' }; C.mount(el2, 'en', sp, null);
    ok(el2.innerHTML.includes(C.UI.en.noSpace), 'mount(): Space missing → says so, never throws');
  }
}

// --- page wiring + STATUS ------------------------------------------------------------
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
ok(/<script src="\/dissections\.js"><\/script>/.test(page), 'page loads dissections.js');
ok(/OpenInsuranceDissections\.renderHTML\(l/.test(page), 'page renders the pack on language switch');
ok(/id="dissections"/.test(page) && /id="dx"/.test(page), 'page has the dissections section');
ok(/<script src="\/space\.js"><\/script>/.test(page) && page.indexOf('/dissections.js') < page.indexOf('/space.js'), 'page loads space.js after the pack');
ok(page.includes('<script src="' + SHARED_URL + '"></script>') && page.indexOf(SHARED_URL) < page.indexOf('src="/space.js"'), 'page loads the one shared Dawn Space module (by URL, never a copy) before space.js');
ok(SP.KEY === 'openinsurance-space-v1', 'storage key unchanged since step 2: no family loses its Space');
ok(!/function parse|getItem|setItem|createObjectURL/.test(spSrc), 'space.js is config only: the storage / import / export rules live in the shared module');
ok(/getElementById\('sp'\)/.test(spSrc) && /could not load/.test(spSrc), 'if the shared module fails to load, the Space section says so');
ok(/OpenInsuranceSpace\.mount\(sp,l,OpenInsuranceDissections\.live\(/.test(page), 'page mounts the Space from the live pack on language switch');
ok(/id="space"/.test(page) && /id="sp"/.test(page), 'page has the Space section (#space deep link)');
ok(/<section class="block" id="calculator">[^]*?<div id="calc"><\/div>/.test(page) && page.indexOf('id="space"') < page.indexOf('id="calculator"'), 'page has the calculator section (#calculator), after the Space');
ok(/<script src="\/calc\.js"><\/script>/.test(page) && page.indexOf('src="/space.js"') < page.indexOf('src="/calc.js"'), 'page loads calc.js after space.js');
ok(/OpenInsuranceCalc\.mount\(calc,l,sp,\{D:window\.OpenInsuranceDissections,SP:window\.OpenInsuranceSpace\}\)/.test(page), 'page mounts the calculator on the Space, with the pack\'s method, on language switch');
ok(/URLSearchParams\(location\.search\)\.get\('lang'\)/.test(page), 'URL = state: ?lang= is read');
ok(/history\.replaceState/.test(page), 'URL = state: language is written to the URL');
ok(/scrollIntoView/.test(page), 'URL = state: #d-<id> deep link scrolls after render');
const lMatch = /const L=(\{.*?\});function setLang/s.exec(page);
ok(!!lMatch, 'i18n block found');
const L = lMatch ? JSON.parse(lMatch[1]) : {};
ok(Object.values(L).every(v => Array.isArray(v) && v.length === 2 && v[0] && v[1]), 'every i18n key has EN and 繁中');
ok(/fifty-seven dissections/.test(L.k7[0]) && /五十七篇拆解/.test(L.k7[1]) && D.DISSECTIONS.length === PACK && D.renderHTML('en', NOW).includes('The fifty-seven dissections') && D.renderHTML('zh', NOW).includes('五十七篇拆解'), 'STATUS pill and the index heading match the shipped pack (fifty-seven)');
// design lint T15 (text wall): the first screen opens with a TL;DR right under the title, ahead of the founder's promise and the STATUS pill
ok(/<h1 data-i="k5"><\/h1><p class="tldr" data-tldr><b data-i="k21"><\/b> <span data-i="k20"><\/span><\/p><p class="promise"/.test(page) && /\.hero \.tldr\{/.test(page), 'hero: a .tldr / [data-tldr] line sits directly under the h1, before the promise');
ok(L.k21 && L.k21[0] === 'TL;DR' && L.k21[1] === '重點' && L.k20 && /sells no insurance and takes no commission/.test(L.k20[0]) && /唔賣保險、唔收佣金/.test(L.k20[1]) && L.k20.every(x => x.length <= 220 && !/%|HK\$|US\$|C\$/.test(x)), 'TL;DR (k20/k21): labelled TL;DR / 重點, says no insurance sold and no commission, EN + 繁中, short and number-free');
ok(L.k14[0] === 'The fifty-seven dissections' && L.k14[1] === '五十七篇拆解', 'the section heading (k14) says fifty-seven, like the pack');
ok(/step 1 done \(2026-12-06\)/.test(L.k13[0]) && /第一步已完成/.test(L.k13[1]), 'STATUS body records step 1 done');
ok(!/first release in preparation/.test(page) && !/No features are live yet/.test(page), 'STATUS no longer claims nothing is live');
ok(/Done 2026-12-06/.test(page), 'ROADMAP marks step 1 done');
ok(/Prototype live 2026-12-06/.test(page), 'ROADMAP marks step 2 prototype live');
ok(/Real data live/.test(L.k7[0]) && /teaching calculator/.test(L.k7[0]) && /Space/.test(L.k7[0]) && /真實數據已上線/.test(L.k7[1]) && /教學計算機/.test(L.k7[1]) && /Space/.test(L.k7[1]), 'STATUS pill names the real data, the calculator and the Space');
ok(/step 2 prototype live \(2026-12-06\)/.test(L.k13[0]) && /第二步原型已上線/.test(L.k13[1]) && /no account yet/.test(L.k13[0]), 'STATUS body records step 2 and says there is no account yet');
ok(!/not live yet: the Space/.test(L.k13[0]), 'STATUS no longer lists the Space as not live');
ok(/k10/.test(page) && /continuity triad/.test(page), 'founding END GOAL kept');
ok(/property="og:image" content="https:\/\/openinsurance\.dawnstudio\.app\/og\.png"/.test(page) && fs.existsSync(path.join(__dirname, 'og.png')), 'media card (og.png) linked and present');
ok(/rel="canonical"/.test(page), 'canonical link present');

// --- roadmap step 3: the grilling record (GRILLING.md) ------------------------------------------
const grillPath = path.join(__dirname, 'GRILLING.md');
const grill = fs.existsSync(grillPath) ? fs.readFileSync(grillPath, 'utf8') : '';
ok(!!grill, 'GRILLING.md exists (ROADMAP says step 3 is done)');
ok(/<a href="\/GRILLING\.md">Done 2026-12-07/.test(page), 'ROADMAP marks step 3 done and links the record');
const decisions = [...grill.matchAll(/^- \*\*(Q\d[a-z]) — [^*]+\*\* \*\*(AUTO|OPEN|SETTLED)\b[^*]*\*\*(.*)$/gm)];
const dLines = grill.split('\n').filter(x => /^- \*\*Q\d[a-z] — /.test(x));
ok(dLines.length > 0 && decisions.length === dLines.length, 'every GRILLING decision carries a state (AUTO / OPEN / SETTLED): ' + decisions.length + '/' + dLines.length);
ok(['Q1', 'Q2', 'Q3', 'Q4', 'Q5'].every(q => decisions.some(d => d[1].startsWith(q))), 'GRILLING.md answers all five questions from the ticket');
decisions.filter(d => d[2] === 'OPEN').forEach(d => ok(/Recommended:/.test(d[3]), 'OPEN ' + d[1] + ' states a recommendation'));
decisions.filter(d => d[2] === 'SETTLED').forEach(d => ok(/by the page/.test(d[3]) && /\(F\d+\)/.test(d[3]), 'SETTLED ' + d[1] + ' cites the page fact it rests on'));
ok(/Step 4 = \*\*the teaching calculator\*\*/.test(grill) && /<div class="n">Step 4<\/div><h3>Teaching calculator<\/h3>/.test(page), 'GRILLING step 4 == ROADMAP step 4 (the teaching calculator)');
ok(/step 3 done \(2026-12-07\)/.test(L.k13[0]) && /第三步已完成/.test(L.k13[1]), 'STATUS records step 3');
ok(/step 4 done \(2026-12-07\)/.test(L.k13[0]) && /第四步已完成/.test(L.k13[1]), 'STATUS records step 4 done');
ok(/step 5 done \(2026-12-07\)/.test(L.k13[0]) && /第五步已完成/.test(L.k13[1]) && !/Next: step 5\b/.test(L.k13[0]), 'STATUS records step 5 done');
ok(!/the calculator, and any review/.test(L.k13[0]) && !/課程、計算機/.test(L.k13[1]), 'STATUS no longer lists the calculator as not live');
ok(/<div class="n">Step 4<\/div><h3>Teaching calculator<\/h3><p>[^<]*<a href="#calculator">Done 2026-12-07/.test(page), 'ROADMAP marks step 4 done and links #calculator');
ok(/<div class="n">Step 5<\/div><h3>Real data<\/h3><p>[^<]*<a href="#d-death-and-illness-by-age">Done 2026-12-07/.test(page) && D.renderHTML('en', NOW).includes('id="d-death-and-illness-by-age"'), 'ROADMAP marks step 5 done and links a real-data dissection that exists');
ok(/<div class="n">Step 6<\/div><h3>Real data, part 2<\/h3><p>[^<]*<a href="#d-how-fast-medical-costs-rise">Done 2026-12-07/.test(page) && D.renderHTML('en', NOW).includes('id="d-how-fast-medical-costs-rise"') && D.renderHTML('en', NOW).includes('id="d-why-claims-are-refused"'), 'ROADMAP marks step 6 done and links a dissection that renders');
ok(/<div class="n">Step 7<\/div><h3>Money flows<\/h3><p>[^<]*<a href="#d-how-sellers-are-paid">Done 2026-12-08/.test(page) && D.renderHTML('en', NOW).includes('id="d-how-sellers-are-paid"'), 'ROADMAP marks step 7 done and links the money-flows dissection that renders');
ok(/<div class="n">Step 8<\/div><h3>Money flows, part 2<\/h3><p>[^<]*<a href="#d-how-sellers-are-paid">Done 2026-12-08/.test(page), 'ROADMAP marks step 8 done and links the dissection that carries the totals');
ok(/<div class="n">Step 9<\/div><h3>Lapse in real data<\/h3><p>[^<]*<a href="#d-how-often-policies-lapse">Done 2026-12-08/.test(page) && D.renderHTML('en', NOW).includes('id="d-how-often-policies-lapse"'), 'ROADMAP marks step 9 done and links the lapse dissection that renders');
ok(/<div class="n">Step 10<\/div><h3>What a lapse costs<\/h3><p>[^<]*<a href="#d-what-a-lapse-costs">Done 2026-12-09/.test(page) && D.renderHTML('en', NOW).includes('id="d-what-a-lapse-costs"'), 'ROADMAP marks step 10 done and links the lapse-cost dissection that renders');
ok(/<div class="n">Step 11<\/div><h3>What comes back as claims<\/h3><p>[^<]*<a href="#d-what-comes-back-as-claims">Done 2026-12-09/.test(page) && D.renderHTML('en', NOW).includes('id="d-what-comes-back-as-claims"'), 'ROADMAP marks step 11 done and links the claims dissection that renders');
ok(/<div class="n">Step 12<\/div><h3>Where the rest goes<\/h3><p>[^<]*<a href="#d-where-the-rest-goes">Done 2026-12-09/.test(page) && D.renderHTML('en', NOW).includes('id="d-where-the-rest-goes"'), 'ROADMAP marks step 12 done and links the where-the-rest-goes dissection that renders');
ok(/<div class="n">Step 13<\/div><h3>If the insurer fails<\/h3><p>[^<]*<a href="#d-if-the-insurer-fails">Done 2026-12-09/.test(page) && D.renderHTML('en', NOW).includes('id="d-if-the-insurer-fails"'), 'ROADMAP marks step 13 done and links the if-the-insurer-fails dissection that renders');
ok(/<div class="n">Step 14<\/div><h3>Bonuses promised and paid<\/h3><p>[^<]*<a href="#d-bonuses-promised-and-paid">Done 2026-12-10/.test(page) && D.renderHTML('en', NOW).includes('id="d-bonuses-promised-and-paid"'), 'ROADMAP marks step 14 done and links the bonuses dissection that renders');
ok(/<div class="n">Step 15<\/div><h3>Switching policies<\/h3><p>[^<]*<a href="#d-switching-policies">Done 2026-12-10/.test(page) && D.renderHTML('en', NOW).includes('id="d-switching-policies"'), 'ROADMAP marks step 15 done and links the switching-policies dissection that renders');
ok(/<div class="n">Step 16<\/div><h3>Borrowing against a policy<\/h3><p>[^<]*<a href="#d-borrowing-against-a-policy">Done 2026-12-10/.test(page) && D.renderHTML('en', NOW).includes('id="d-borrowing-against-a-policy"'), 'ROADMAP marks step 16 done and links the borrowing-against-a-policy dissection that renders');
ok(/<div class="n">Step 17<\/div><h3>Premium financing<\/h3><p>[^<]*<a href="#d-premium-financing">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-premium-financing"'), 'ROADMAP marks step 17 done and links the premium-financing dissection that renders');
ok(/<div class="n">Step 18<\/div><h3>Keeping cover when money is tight<\/h3><p>[^<]*<a href="#d-keeping-cover-when-money-is-tight">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-keeping-cover-when-money-is-tight"'), 'ROADMAP marks step 18 done and links the keeping-cover dissection that renders');
ok(/<div class="n">Step 19<\/div><h3>Finding and claiming a policy after a death<\/h3><p>[^<]*<a href="#d-finding-and-claiming-a-policy">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-finding-and-claiming-a-policy"'), 'ROADMAP marks step 19 done and links the finding-and-claiming dissection that renders');
ok(/<div class="n">Step 20<\/div><h3>Cover through work<\/h3><p>[^<]*<a href="#d-cover-through-work">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-cover-through-work"'), 'ROADMAP marks step 20 done and links the cover-through-work dissection that renders');
ok(/<div class="n">Step 21<\/div><h3>What public cover already gives<\/h3><p>[^<]*<a href="#d-what-public-cover-already-gives">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-what-public-cover-already-gives"'), 'ROADMAP marks step 21 done and links the public-cover dissection that renders');
ok(/<div class="n">Step 22<\/div><h3>Insurance and tax<\/h3><p>[^<]*<a href="#d-insurance-and-tax">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-insurance-and-tax"'), 'ROADMAP marks step 22 done and links the insurance-and-tax dissection that renders');
ok(/<div class="n">Step 23<\/div><h3>Moving with a policy<\/h3><p>[^<]*<a href="#d-moving-with-a-policy">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-moving-with-a-policy"'), 'ROADMAP marks step 23 done and links the moving-with-a-policy dissection that renders');
ok(/<div class="n">Step 24<\/div><h3>When parents grow old<\/h3><p>[^<]*<a href="#d-when-parents-grow-old">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-parents-grow-old"'), 'ROADMAP marks step 24 done and links the when-parents-grow-old dissection that renders');
ok(/<div class="n">Step 25<\/div><h3>Cover for a child<\/h3><p>[^<]*<a href="#d-cover-for-a-child">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-cover-for-a-child"'), 'ROADMAP marks step 25 done and links the cover-for-a-child dissection that renders');
ok(/<div class="n">Step 26<\/div><h3>When a marriage ends<\/h3><p>[^<]*<a href="#d-when-a-marriage-ends">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-a-marriage-ends"'), 'ROADMAP marks step 26 done and links the when-a-marriage-ends dissection that renders');
ok(/<div class="n">Step 27<\/div><h3>When you work for yourself<\/h3><p>[^<]*<a href="#d-when-you-work-for-yourself">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-work-for-yourself"'), 'ROADMAP marks step 27 done and links the when-you-work-for-yourself dissection that renders');
ok(/<div class="n">Step 28<\/div><h3>When you take a mortgage<\/h3><p>[^<]*<a href="#d-when-you-take-a-mortgage">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-take-a-mortgage"'), 'ROADMAP marks step 28 done and links the when-you-take-a-mortgage dissection that renders');
ok(/<div class="n">Step 29<\/div><h3>When you stop working<\/h3><p>[^<]*<a href="#d-when-you-stop-working">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-stop-working"'), 'ROADMAP marks step 29 done and links the when-you-stop-working dissection that renders');
ok(/<div class="n">Step 30<\/div><h3>When you already have an illness<\/h3><p>[^<]*<a href="#d-when-you-already-have-an-illness">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-already-have-an-illness"'), 'ROADMAP marks step 30 done and links the when-you-already-have-an-illness dissection that renders');
ok(/<div class="n">Step 31<\/div><h3>When a claim is refused<\/h3><p>[^<]*<a href="#d-when-a-claim-is-refused">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-a-claim-is-refused"'), 'ROADMAP marks step 31 done and links the when-a-claim-is-refused dissection that renders');
ok(/<div class="n">Step 32<\/div><h3>Reading a policy before you sign<\/h3><p>[^<]*<a href="#d-reading-a-policy-before-you-sign">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-reading-a-policy-before-you-sign"'), 'ROADMAP marks step 32 done and links the reading-a-policy-before-you-sign dissection that renders');
ok(/<div class="n">Step 33<\/div><h3>Checking your cover each year<\/h3><p>[^<]*<a href="#d-checking-your-cover-each-year">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-checking-your-cover-each-year"'), 'ROADMAP marks step 33 done and links the checking-your-cover-each-year dissection that renders');
ok(/<div class="n">Step 34<\/div><h3>Who you are buying from<\/h3><p>[^<]*<a href="#d-who-you-are-buying-from">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-who-you-are-buying-from"'), 'ROADMAP marks step 34 done and links the who-you-are-buying-from dissection that renders');
ok(/<div class="n">Step 35<\/div><h3>What the insurer can know about you<\/h3><p>[^<]*<a href="#d-what-the-insurer-can-know-about-you">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-what-the-insurer-can-know-about-you"'), 'ROADMAP marks step 35 done and links the what-the-insurer-can-know-about-you dissection that renders');
ok(/<div class="n">Step 36<\/div><h3>When two policies cover the same bill<\/h3><p>[^<]*<a href="#d-when-two-policies-cover-the-same-bill">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-two-policies-cover-the-same-bill"'), 'ROADMAP marks step 36 done and links the when-two-policies-cover-the-same-bill dissection that renders');
ok(/<div class="n">Step 37<\/div><h3>When a baby is coming<\/h3><p>[^<]*<a href="#d-when-a-baby-is-coming">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-a-baby-is-coming"'), 'ROADMAP marks step 37 done and links the when-a-baby-is-coming dissection that renders');
ok(/<div class="n">Step 38<\/div><h3>When you are off sick for a long time<\/h3><p>[^<]*<a href="#d-when-you-are-off-sick-for-a-long-time">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-are-off-sick-for-a-long-time"'), 'ROADMAP marks step 38 done and links the when-you-are-off-sick-for-a-long-time dissection that renders');
ok(/<div class="n">Step 39<\/div><h3>When you can no longer decide for yourself<\/h3><p>[^<]*<a href="#d-when-you-can-no-longer-decide-for-yourself">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-can-no-longer-decide-for-yourself"'), 'ROADMAP marks step 39 done and links the when-you-can-no-longer-decide-for-yourself dissection that renders');
ok(/<div class="n">Step 40<\/div><h3>When you employ someone at home<\/h3><p>[^<]*<a href="#d-when-you-employ-someone-at-home">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-employ-someone-at-home"'), 'ROADMAP marks step 40 done and links the when-you-employ-someone-at-home dissection that renders');
ok(/<div class="n">Step 41<\/div><h3>When you rent your home<\/h3><p>[^<]*<a href="#d-when-you-rent-your-home">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-rent-your-home"'), 'ROADMAP marks step 41 done and links the when-you-rent-your-home dissection that renders');
ok(/<div class="n">Step 42<\/div><h3>When you drive<\/h3><p>[^<]*<a href="#d-when-you-drive">Done 2026-12-25/.test(page), 'ROADMAP step 42 is done and links to its dissection');
ok(/<div class="n">Step 43<\/div><h3>When you travel<\/h3><p>[^<]*<a href="#d-when-you-travel">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-travel"'), 'ROADMAP marks step 43 done and links the when-you-travel dissection that renders');
ok(/<div class="n">Step 44<\/div><h3>When disaster hits your home<\/h3><p>[^<]*<a href="#d-when-disaster-hits-your-home">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-disaster-hits-your-home"'), 'ROADMAP marks step 44 done and links the when-disaster-hits-your-home dissection that renders');
ok(/<div class="n">Step 45<\/div><h3>When you own a flat in a shared building<\/h3><p>[^<]*<a href="#d-when-you-own-a-flat-in-a-shared-building">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-own-a-flat-in-a-shared-building"'), 'ROADMAP marks step 45 done and links the when-you-own-a-flat-in-a-shared-building dissection that renders');
ok(/<div class="n">Step 46<\/div><h3>When you rent out your home<\/h3><p>[^<]*<a href="#d-when-you-rent-out-your-home">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-rent-out-your-home"'), 'ROADMAP marks step 46 done and links the when-you-rent-out-your-home dissection that renders');
ok(/<div class="n">Step 47<\/div><h3>When you renovate your home<\/h3><p>[^<]*<a href="#d-when-you-renovate-your-home">Done 2026-12-25/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-renovate-your-home"'), 'ROADMAP marks step 47 done and links the when-you-renovate-your-home dissection that renders');
ok(/<div class="n">Step 48<\/div><h3>When someone else injures you<\/h3><p>[^<]*<a href="#d-when-someone-else-injures-you">Done 2026-12-26/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-someone-else-injures-you"'), 'ROADMAP marks step 48 done and links the when-someone-else-injures-you dissection that renders');
ok(/<div class="n">Step 49<\/div><h3>When a child studies away from home<\/h3><p>[^<]*<a href="#d-when-a-child-studies-away-from-home">Done 2026-12-26/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-a-child-studies-away-from-home"'), 'ROADMAP marks step 49 done and links the when-a-child-studies-away-from-home dissection that renders');
ok(/<div class="n">Step 50<\/div><h3>When relatives come to visit<\/h3><p>[^<]*<a href="#d-when-relatives-come-to-visit">Done 2026-12-26/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-relatives-come-to-visit"'), 'ROADMAP marks step 50 done and links the when-relatives-come-to-visit dissection that renders');
ok(/<div class="n">Step 51<\/div><h3>When you share a home with a partner<\/h3><p>[^<]*<a href="#d-when-you-share-a-home-with-a-partner">Done 2026-12-26/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-share-a-home-with-a-partner"'), 'ROADMAP marks step 51 done and links the when-you-share-a-home-with-a-partner dissection that renders');
ok(/<div class="n">Step 52<\/div><h3>When you keep a pet<\/h3><p>[^<]*<a href="#d-when-you-keep-a-pet">Done 2026-12-26/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-you-keep-a-pet"'), 'ROADMAP marks step 52 done and links the when-you-keep-a-pet dissection that renders');
ok(/<div class="n">Step 53<\/div><h3>When a scam takes your money<\/h3><p>[^<]*<a href="#d-when-a-scam-takes-your-money">Done 2026-12-26/.test(page) && D.renderHTML('en', NOW).includes('id="d-when-a-scam-takes-your-money"'), 'ROADMAP marks step 53 done and links the when-a-scam-takes-your-money dissection that renders');
ok(/<div class="n">Step 54<\/div><h3>When you hurt someone by accident<\/h3><p>Next:/.test(page) && (page.match(/<p>Next:/g) || []).length === 1, 'ROADMAP names step 54 (when you hurt someone by accident) as the one next step');
ok(/Roadmap step 8 done \(2026-12-08\)/.test(L.k13[0]) && /路線圖第八步已完成（2026-12-08）/.test(L.k13[1]) && /step 9, lapse in real data|step 9 done/.test(L.k13[0]) && !/Next: step 8/.test(L.k13[0]), 'STATUS records step 8 done');
ok(/Roadmap step 9 done \(2026-12-08\)/.test(L.k13[0]) && /路線圖第九步已完成（2026-12-08）/.test(L.k13[1]) && /step 10, what a lapse costs|step 10 done/.test(L.k13[0]) && !/Next: step 9/.test(L.k13[0]), 'STATUS records step 9 done');
ok(/Roadmap step 10 done \(2026-12-09\)/.test(L.k13[0]) && /路線圖第十步已完成（2026-12-09）/.test(L.k13[1]) && !/Next: step 10/.test(L.k13[0]) && !/下一步：第十步/.test(L.k13[1]), 'STATUS records step 10 done');
ok(/Roadmap step 11 done \(2026-12-09\)/.test(L.k13[0]) && /路線圖第十一步已完成（2026-12-09）/.test(L.k13[1]) && !/Next: step 11/.test(L.k13[0]) && !/下一步：第十一步/.test(L.k13[1]), 'STATUS records step 11 done');
ok(/Roadmap step 12 done \(2026-12-09\)/.test(L.k13[0]) && /路線圖第十二步已完成（2026-12-09）/.test(L.k13[1]) && !/Next: step 12/.test(L.k13[0]) && !/下一步：第十二步/.test(L.k13[1]), 'STATUS records step 12 done');
ok(/Roadmap step 13 done \(2026-12-09\)/.test(L.k13[0]) && /路線圖第十三步已完成（2026-12-09）/.test(L.k13[1]) && !/Next: step 13/.test(L.k13[0]) && !/下一步：第十三步/.test(L.k13[1]) && /still not law/.test(L.k13[0]) && /仍然未立法/.test(L.k13[1]) && /One capital ratio is not a rating/.test(L.k13[0]) && /一個資本比率唔係評級/.test(L.k13[1]), 'STATUS records step 13 done (protection scheme not law; a ratio is not a rating)');
ok(/Roadmap step 14 done \(2026-12-10\)/.test(L.k13[0]) && /路線圖第十四步已完成（2026-12-10）/.test(L.k13[1]) && !/Next: step 14/.test(L.k13[0]) && !/下一步：第十四步/.test(L.k13[1]) && /Past fulfilment is not a promise/.test(L.k13[0]) && /以往嘅實現率唔係承諾/.test(L.k13[1]), 'STATUS records step 14 done (past fulfilment is not a promise)');
ok(/Roadmap step 15 done \(2026-12-10\)/.test(L.k13[0]) && /路線圖第十五步已完成（2026-12-10）/.test(L.k13[1]) && !/Next: step 15/.test(L.k13[0]) && !/下一步：第十五步/.test(L.k13[1]) && /Switching is sometimes right; the costs are real and front-loaded/.test(L.k13[0]) && /轉保有時係啱嘅；但代價係真嘅，而且集中喺開頭/.test(L.k13[1]), 'STATUS records step 15 done (switching is sometimes right; costs real and front-loaded)');
ok(/Roadmap step 16 done \(2026-12-10\)/.test(L.k13[0]) && /路線圖第十六步已完成（2026-12-10）/.test(L.k13[1]) && !/Next: step 16/.test(L.k13[0]) && !/下一步：第十六步/.test(L.k13[1]) && /A policy loan is a loan: the interest compounds, and it can end the policy and the cover/.test(L.k13[0]) && /保單貸款係一筆貸款：利息利疊利，可以令保單同保障一齊終止/.test(L.k13[1]), 'STATUS records step 16 done (a policy loan is a loan; it compounds; it can end the cover)');
ok(/Roadmap step 17 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第十七步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 17/.test(L.k13[0]) && !/下一步：第十七步/.test(L.k13[1]) && /It is a loan on top of a policy: rates move/.test(L.k13[0]) && /呢個係保單上面再加一筆貸款：利率會變/.test(L.k13[1]), 'STATUS records step 17 done (a loan on top of a policy)');
ok(/Roadmap step 18 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第十八步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 18/.test(L.k13[0]) && !/下一步：第十八步/.test(L.k13[1]) && /Less cover is still cover, each option gives something up/.test(L.k13[0]) && /少啲保障都仍然係保障，每個選擇都要放棄啲嘢/.test(L.k13[1]), 'STATUS records step 18 done (less cover is still cover)');
ok(/Roadmap step 19 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第十九步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 19/.test(L.k13[0]) && !/下一步：第十九步/.test(L.k13[1]) && /Grief first; nothing pays out by itself, so somebody has to ask/.test(L.k13[0]) && /先顧住傷心；錢唔會自己到，一定要有人開口問/.test(L.k13[1]), 'STATUS records step 19 done (grief first; somebody has to ask)');
ok(/Roadmap step 20 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 20/.test(L.k13[0]) && !/下一步：第二十步/.test(L.k13[1]) && /the contract belongs to the employer; ask HR in writing before the last day/.test(L.k13[0]) && /份合約屬於僱主；最後一日之前，用書面問人事部/.test(L.k13[1]), 'STATUS records step 20 done (the contract belongs to the employer)');
ok(/Roadmap step 21 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十一步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 21/.test(L.k13[0]) && !/下一步：第二十一步/.test(L.k13[1]) && /Public cover is a floor, not a salary; amounts change and little is automatic/.test(L.k13[0]) && /公共保障係地板，唔係人工；金額會變，好少嘢會自動到手/.test(L.k13[1]), 'STATUS records step 21 done (a floor, not a salary)');
ok(/Roadmap step 22 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十二步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 22/.test(L.k13[0]) && !/下一步：第二十二步/.test(L.k13[1]) && /never buy a policy for the tax alone/.test(L.k13[0]) && /唔好淨係為咗慳稅而買保單/.test(L.k13[1]), 'STATUS records step 22 done (never for the tax alone)');
ok(/Roadmap step 23 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十三步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 23/.test(L.k13[0]) && !/下一步：第二十三步/.test(L.k13[1]) && /do not cancel old cover before the new cover has started/.test(L.k13[0]) && /新保障未開始之前，唔好取消舊保障/.test(L.k13[1]), 'STATUS records step 23 done (never cancel before the new cover starts)');
ok(/Roadmap step 24 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十四步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 24/.test(L.k13[0]) && !/下一步：第二十四步/.test(L.k13[1]) && /Do not cancel an old policy before asking what it would cost to replace/.test(L.k13[0]) && /未問清楚重新買要幾多錢之前，唔好取消舊保單/.test(L.k13[1]), 'STATUS records step 24 done (ask the replacement cost first)');
ok(/Roadmap step 25 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十五步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 25/.test(L.k13[0]) && !/下一步：第二十五步/.test(L.k13[1]) && /Cover the earners first; a savings plan is not a promise of school fees/.test(L.k13[0]) && /先保賺錢嗰個；儲蓄計劃唔等於保證有學費/.test(L.k13[1]), 'STATUS records step 25 done (the earners first)');
ok(/Roadmap step 26 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十六步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 26/.test(L.k13[0]) && !/下一步：第二十六步/.test(L.k13[1]) && /Check every named beneficiary in writing; court orders come first/.test(L.k13[0]) && /逐份保單書面核對受益人；法庭命令行先/.test(L.k13[1]), 'STATUS records step 26 done (check every name, court orders first)');
ok(/Roadmap step 27 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十七步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 27/.test(L.k13[0]) && !/下一步：第二十七步/.test(L.k13[1]) && /Check whether the law sees you as an employee; do not leave a job’s cover before the replacement has started/.test(L.k13[0]) && /查清楚法律當唔當你係僱員；新保障未開始之前，唔好離開份工嘅保障/.test(L.k13[1]), 'STATUS records step 27 done (employee or not, replacement first)');
ok(/Roadmap step 28 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十八步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 28/.test(L.k13[0]) && !/下一步：第二十八步/.test(L.k13[1]) && /Check whom the policy pays; do not cancel old cover before the replacement has started/.test(L.k13[0]) && /睇清楚份保單賠俾邊個；新保障未開始之前，唔好取消舊保障/.test(L.k13[1]), 'STATUS records step 28 done (whom it pays, replacement first)');
ok(/Roadmap step 29 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第二十九步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 29/.test(L.k13[0]) && !/下一步：第二十九步/.test(L.k13[1]) && /Ask what ends on the last day of work; do not cancel old cover before the replacement has started/.test(L.k13[0]) && /問清楚返工最後一日有啲乜會完；新保障未開始之前，唔好取消舊保障/.test(L.k13[1]), 'STATUS records step 29 done (ask what ends, replacement first)');
ok(/Roadmap step 30 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十步已完成（2026-12-25）/.test(L.k13[1]) && /Tell the insurer everything the form asks; do not cancel old cover before the replacement has started/.test(L.k13[0]) && /張表問到嘅，全部照講；新保障未開始之前，唔好取消舊保障/.test(L.k13[1]), 'STATUS records step 30 done (tell everything, replacement first)');
ok(/Roadmap step 31 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十一步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 31/.test(L.k13[0]) && !/下一步：第三十一步/.test(L.k13[1]) && /Ask for the reason in writing; write down the deadline the same day/.test(L.k13[0]) && /叫佢書面講原因；即日寫低限期/.test(L.k13[1]), 'STATUS records step 31 done (reason in writing, deadline the same day)');
ok(/Roadmap step 32 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十二步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 32/.test(L.k13[0]) && !/下一步：第三十二步/.test(L.k13[1]) && /Read it inside the cooling-off period; get promises in writing/.test(L.k13[0]) && /冷靜期內睇晒佢；承諾要寫低/.test(L.k13[1]), 'STATUS records step 32 done (read in time, promises in writing)');
ok(/Roadmap step 33 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十三步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 33/.test(L.k13[0]) && !/下一步：第三十三步/.test(L.k13[1]) && /Most years the right answer is to change nothing; do not cancel old cover before the replacement has started/.test(L.k13[0]) && /正確答案係乜都唔改；新保障未開始之前，唔好取消舊保障/.test(L.k13[1]), 'STATUS records step 33 done (change nothing is fine, replacement first)');
ok(/Roadmap step 34 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十四步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 34/.test(L.k13[0]) && !/下一步：第三十四步/.test(L.k13[1]) && /A licence is not a recommendation; pay the insurer, not a person/.test(L.k13[0]) && /有牌唔等於推薦；錢要交俾保險公司，唔好交俾個人/.test(L.k13[1]), 'STATUS records step 34 done (a licence is not a recommendation, pay the insurer)');
ok(/Roadmap step 35 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十五步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 35/.test(L.k13[0]) && !/下一步：第三十五步/.test(L.k13[1]) && /Read a consent before you sign it; never hide an answer the form asks for/.test(L.k13[0]) && /簽同意書之前要睇清楚；張表問到嘅嘢千祈唔好隱瞞/.test(L.k13[1]), 'STATUS records step 35 done (read the consent, hide nothing)');
ok(/Roadmap step 36 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十六步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 36/.test(L.k13[0]) && !/下一步：第三十六步/.test(L.k13[1]) && /Tell each insurer about the other; never claim the same cost twice/.test(L.k13[0]) && /要話俾每間保險公司知你有另一份保單；同一筆錢千祈唔好索償兩次/.test(L.k13[1]), 'STATUS records step 36 done (tell each insurer, never the same cost twice)');
ok(/Roadmap step 37 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十七步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 37/.test(L.k13[0]) && !/下一步：第三十七步/.test(L.k13[1]) && /Check the waiting period before you rely on a policy; claim the public benefits in time/.test(L.k13[0]) && /靠保單之前，先查清楚等候期；公共福利要趕喺期限之前申請/.test(L.k13[1]), 'STATUS records step 37 done (check the waiting period, claim in time)');
ok(/Roadmap step 38 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十八步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 38/.test(L.k13[0]) && !/下一步：第三十八步/.test(L.k13[1]) && /Get the medical certificate and apply in time; check the waiting period of a policy/.test(L.k13[0]) && /醫生紙要攞齊，申請要趕喺期限之前；要查清楚保單嘅等候期/.test(L.k13[1]), 'STATUS records step 38 done (certificate in time, check the waiting period)');
ok(/Roadmap step 39 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第三十九步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 39/.test(L.k13[0]) && !/下一步：第三十九步/.test(L.k13[1]) && /Sign while you still can; keep the premiums paid; ask a lawyer about the form/.test(L.k13[0]) && /趁仲決定到就要簽好；保費要繼續交；份文件點寫要問律師/.test(L.k13[1]), 'STATUS records step 39 done (sign while you can, keep the premiums paid, ask a lawyer)');
ok(/Roadmap step 40 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第四十步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 40/.test(L.k13[0]) && !/下一步：第四十步/.test(L.k13[1]) && /Insure before the first day of work; read what the policy leaves out/.test(L.k13[0]) && /開工第一日之前就要買好保險；要睇清楚保單唔包啲乜/.test(L.k13[1]), 'STATUS records step 40 done (insure before the first day, read what is left out)');
ok(/Roadmap step 41 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第四十一步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 41/.test(L.k13[0]) && !/下一步：第四十一步/.test(L.k13[1]) && /Do not count on the landlord’s insurance to replace your belongings; read what the policy leaves out/.test(L.k13[0]) && /唔好指望業主嘅保險賠返你啲家當；要睇清楚保單唔包啲乜/.test(L.k13[1]), 'STATUS records step 41 done (do not count on the landlord’s insurance, read what is left out)');
ok(/Roadmap step 42 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第四十二步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 42/.test(L.k13[0]) && !/下一步：第四十二步/.test(L.k13[1]) && /The cover the law demands will not repair your own car after a crash you caused; read what the policy leaves out/.test(L.k13[0]) && /如果意外係你造成，法例強制嘅保險唔會賠錢整返你架車；要睇清楚保單唔包啲乜/.test(L.k13[1]), 'STATUS records step 42 done (compulsory cover will not repair your own car)');
ok(/Roadmap step 43 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第四十三步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 43/.test(L.k13[0]) && !/下一步：第四十三步/.test(L.k13[1]) && /Away from home, public help may pay little or nothing; read what the policy leaves out/.test(L.k13[0]) && /離開咗屋企，公共幫助可能只俾好少，甚至一蚊都唔俾；要睇清楚保單唔包啲乜/.test(L.k13[1]), 'STATUS records step 43 done (public help may pay little away from home)');
ok(/Roadmap step 44 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第四十四步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 44/.test(L.k13[0]) && !/下一步：第四十四步/.test(L.k13[1]) && /Public help after a disaster is not insurance; read what the policy leaves out/.test(L.k13[0]) && /災後嘅公共援助唔係保險；要睇清楚保單唔包啲乜/.test(L.k13[1]), 'STATUS records step 44 done (public help is not insurance)');
ok(/Roadmap step 45 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第四十五步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 45/.test(L.k13[0]) && !/下一步：第四十五步/.test(L.k13[1]) && /The building’s policy does not replace your own; read what the policy leaves out/.test(L.k13[0]) && /大廈嘅保單代替唔到你自己嗰份；要睇清楚保單唔包啲乜/.test(L.k13[1]), 'STATUS records step 45 done (the building’s policy does not replace your own)');
ok(/Roadmap step 46 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第四十六步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 46/.test(L.k13[0]) && !/下一步：第四十六步/.test(L.k13[1]) && /A home policy may stop paying once a tenant moves in; read what the policy leaves out/.test(L.k13[0]) && /租客搬入之後，家居保單可能唔再賠；要睇清楚保單唔包啲乜/.test(L.k13[1]), 'STATUS records step 46 done (a home policy may stop paying once a tenant moves in)');
ok(/Roadmap step 47 done \(2026-12-25\)/.test(L.k13[0]) && /路線圖第四十七步已完成（2026-12-25）/.test(L.k13[1]) && !/Next: step 47/.test(L.k13[0]) && !/下一步：第四十七步/.test(L.k13[1]) && /A home policy may leave out damage from the work itself; ask for the contractor’s certificate before work starts/.test(L.k13[0]) && /家居保單可能唔包工程本身造成嘅損毀；開工之前要承建商交出保險證明/.test(L.k13[1]), 'STATUS records step 47 done (a home policy may leave out damage from the work itself)');
ok(/Roadmap step 48 done \(2026-12-26\)/.test(L.k13[0]) && /路線圖第四十八步已完成（2026-12-26）/.test(L.k13[1]) && !/Next: step 48/.test(L.k13[0]) && !/下一步：第四十八步/.test(L.k13[1]) && /The time limit starts running early, so ask early; ask what share they keep before you sign/.test(L.k13[0]) && /追討期限好早就開始計，要及早問；簽約之前要問清楚佢會抽幾多成/.test(L.k13[1]), 'STATUS records step 48 done (ask early, and ask what share they keep)');
ok(/Roadmap step 49 done \(2026-12-26\)/.test(L.k13[0]) && /路線圖第四十九步已完成（2026-12-26）/.test(L.k13[1]) && !/Next: step 49/.test(L.k13[0]) && !/下一步：第四十九步/.test(L.k13[1]) && /Check before your child leaves; do not assume that a policy at home still counts/.test(L.k13[0]) && /仔女出發之前就要查清楚；唔好當屋企嘅保單一定仲算數/.test(L.k13[1]), 'STATUS records step 49 done (check before your child leaves)');
ok(/Roadmap step 50 done \(2026-12-26\)/.test(L.k13[0]) && /路線圖第五十步已完成（2026-12-26）/.test(L.k13[1]) && !/Next: step 50/.test(L.k13[0]) && !/下一步：第五十步/.test(L.k13[1]) && /Check before they book; tell the insurer the whole health history/.test(L.k13[0]) && /佢哋訂機票之前就要查清楚；將成個病歷話俾保險公司知/.test(L.k13[1]), 'STATUS records step 50 done (check before they book)');
ok(/Roadmap step 51 done \(2026-12-26\)/.test(L.k13[0]) && /路線圖第五十一步已完成（2026-12-26）/.test(L.k13[1]) && !/Next: step 51/.test(L.k13[0]) && !/下一步：第五十一步/.test(L.k13[1]) && /Name the person in writing; do not assume that the law treats you as married/.test(L.k13[0]) && /要用書面寫明個人名；唔好當法律一定視你哋為已婚/.test(L.k13[1]), 'STATUS records step 51 done (name the person in writing)');
ok(/Roadmap step 52 done \(2026-12-26\)/.test(L.k13[0]) && /路線圖第五十二步已完成（2026-12-26）/.test(L.k13[1]) && !/Next: step 52/.test(L.k13[0]) && !/下一步：第五十二步/.test(L.k13[1]) && /Read what the policy leaves out before the pet falls ill/.test(L.k13[0]) && /寵物未病之前就要睇清楚保單唔包啲乜/.test(L.k13[1]), 'STATUS records step 52 done (read what the policy leaves out)');
ok(/Roadmap step 53 done \(2026-12-26\)/.test(L.k13[0]) && /路線圖第五十三步已完成（2026-12-26）/.test(L.k13[1]) && /Next: step 54, when you hurt someone by accident/.test(L.k13[0]) && /下一步：第五十四步，唔小心整傷人嗰陣/.test(L.k13[1]) && !/Next: step 53/.test(L.k13[0]) && !/下一步：第五十三步/.test(L.k13[1]) && /Tell the bank and the police at once; a payment you sent yourself is treated differently/.test(L.k13[0]) && /即刻通知銀行同警方；自己過出去嘅錢會用另一套方法處理/.test(L.k13[1]), 'STATUS records step 53 done (tell the bank and the police at once) and names step 54');
ok(/when a scam takes your money/.test(L.k7[0]) && /俾人呃錢嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when a scam takes your money, EN + 繁中');
ok(/when you keep a pet/.test(L.k7[0]) && /養寵物嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you keep a pet, EN + 繁中');
ok(/when you share a home with a partner/.test(L.k7[0]) && /同伴侶同住嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you share a home with a partner, EN + 繁中');
ok(/when relatives come to visit/.test(L.k7[0]) && /親戚嚟探你嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when relatives come to visit, EN + 繁中');
ok(/when a child studies away from home/.test(L.k7[0]) && /仔女去外地讀書/.test(L.k7[1]), 'STATUS headline (k7) names when a child studies away from home, EN + 繁中');
ok(/when someone else injures you/.test(L.k7[0]) && /俾人整傷嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when someone else injures you, EN + 繁中');
ok(/when you renovate your home/.test(L.k7[0]) && /裝修屋企嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you renovate your home, EN + 繁中');
ok(/when disaster hits your home/.test(L.k7[0]) && /屋企遇上天災/.test(L.k7[1]), 'STATUS headline (k7) names when disaster hits your home, EN + 繁中');
ok(/when you travel/.test(L.k7[0]) && /去旅行嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you travel, EN + 繁中');
ok(/when you rent your home/.test(L.k7[0]) && /租屋住嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you rent your home, EN + 繁中');
ok(/when you employ someone at home/.test(L.k7[0]) && /請人喺屋企做嘢/.test(L.k7[1]), 'STATUS headline (k7) names when you employ someone at home, EN + 繁中');
ok(/when you can no longer decide for yourself/.test(L.k7[0]) && /自己決定唔到嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you can no longer decide for yourself, EN + 繁中');
ok(/when you are off sick for a long time/.test(L.k7[0]) && /病咗要停工一段時間/.test(L.k7[1]), 'STATUS headline (k7) names when you are off sick for a long time, EN + 繁中');
ok(/when a baby is coming/.test(L.k7[0]) && /就快有BB/.test(L.k7[1]), 'STATUS headline (k7) names when a baby is coming, EN + 繁中');
ok(/when two policies cover the same bill/.test(L.k7[0]) && /兩份保單保同一張單/.test(L.k7[1]), 'STATUS headline (k7) names when two policies cover the same bill, EN + 繁中');
ok(/what the insurer can know about you/.test(L.k7[0]) && /保險公司可以知你幾多嘢/.test(L.k7[1]), 'STATUS headline (k7) names what the insurer can know about you, EN + 繁中');
ok(/who you are buying from/.test(L.k7[0]) && /邊個賣保險俾你/.test(L.k7[1]), 'STATUS headline (k7) names who you are buying from, EN + 繁中');
ok(/checking your cover each year/.test(L.k7[0]) && /每年檢查一次保障/.test(L.k7[1]), 'STATUS headline (k7) names checking your cover each year, EN + 繁中');
ok(/reading a policy before you sign/.test(L.k7[0]) && /簽之前點樣睇一份保單/.test(L.k7[1]), 'STATUS headline (k7) names reading a policy before you sign, EN + 繁中');
ok(/when you already have an illness/.test(L.k7[0]) && /本身已經有病/.test(L.k7[1]), 'STATUS headline (k7) names when you already have an illness, EN + 繁中');
ok(/when you stop working/.test(L.k7[0]) && /退休嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you stop working, EN + 繁中');
ok(/when you take a mortgage/.test(L.k7[0]) && /借錢買樓嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you take a mortgage, EN + 繁中');
ok(/when you work for yourself/.test(L.k7[0]) && /自己做老闆嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when you work for yourself, EN + 繁中');
ok(/when a marriage ends/.test(L.k7[0]) && /婚姻完結嗰陣/.test(L.k7[1]), 'STATUS headline (k7) names when a marriage ends, EN + 繁中');
ok(/cover for a child/.test(L.k7[0]) && /仔女嘅保障/.test(L.k7[1]), 'STATUS headline (k7) names cover for a child, EN + 繁中');
ok(/when parents grow old/.test(L.k7[0]) && /父母年紀大/.test(L.k7[1]), 'STATUS headline (k7) names when parents grow old, EN + 繁中');
ok(/moving with a policy/.test(L.k7[0]) && /帶住保單搬屋/.test(L.k7[1]), 'STATUS headline (k7) names moving with a policy, EN + 繁中');
ok(/insurance and tax/.test(L.k7[0]) && /保險同稅/.test(L.k7[1]), 'STATUS headline (k7) names insurance and tax, EN + 繁中');
ok(/what public cover already gives/.test(L.k7[0]) && /公共保障本身俾到啲乜/.test(L.k7[1]), 'STATUS headline (k7) names what public cover already gives, EN + 繁中');
ok(/cover through work/.test(L.k7[0]) && /公司提供嘅保障/.test(L.k7[1]), 'STATUS headline (k7) names cover through work, EN + 繁中');
ok(/finding and claiming a policy after a death/.test(L.k7[0]) && /有人過身之後點樣搵保單同索償/.test(L.k7[1]), 'STATUS headline (k7) names finding and claiming a policy, EN + 繁中');
ok(/keeping cover when money is tight/.test(L.k7[0]) && /手頭緊點樣保住保障/.test(L.k7[1]), 'STATUS headline (k7) names keeping cover when money is tight, EN + 繁中');
ok(/premium financing/.test(L.k7[0]) && /保費融資/.test(L.k7[1]), 'STATUS headline (k7) names premium financing, EN + 繁中');
ok(/borrowing against a policy/.test(L.k7[0]) && /用保單借錢/.test(L.k7[1]), 'STATUS headline (k7) names borrowing against a policy, EN + 繁中');
ok(/switching policies/.test(L.k7[0]) && /轉保代價/.test(L.k7[1]), 'STATUS headline (k7) names switching policies, EN + 繁中');
ok(/bonuses promised and paid/.test(L.k7[0]) && /紅利承諾同實際派發/.test(L.k7[1]), 'STATUS headline (k7) names bonuses promised and paid, EN + 繁中');
ok(/what happens if the insurer fails/.test(L.k7[0]) && /保險公司出事會點/.test(L.k7[1]), 'STATUS headline (k7) names what happens if the insurer fails, EN + 繁中');
ok(/where the rest goes/.test(L.k7[0]) && /其餘嘅錢去咗邊/.test(L.k7[1]), 'STATUS headline (k7) names where the rest goes, EN + 繁中');
ok(/what comes back as claims/.test(L.k7[0]) && /索償攞返幾多/.test(L.k7[1]), 'STATUS headline (k7) names what comes back as claims, EN + 繁中');
ok(/what a lapse costs/.test(L.k7[0]) && /斷供代價/.test(L.k7[1]), 'STATUS headline (k7) names what a lapse costs, EN + 繁中');
ok(/lapse tables/.test(L.k7[0]) && /斷供數據表/.test(L.k7[1]), 'STATUS headline (k7) names the lapse tables, EN + 繁中');
ok(/what commission costs in total/.test(L.k7[0]) && /佣金總共幾多錢/.test(L.k7[1]), 'STATUS headline (k7) names the commission totals, EN + 繁中');
{ const rm = fs.readFileSync(path.join(__dirname, 'README.en.md'), 'utf8'); ok(/step 8 \(money flows, part 2\) is done/.test(rm) && /step 9 \(lapse in real data\) is done/.test(rm) && /step 10 \(what a lapse costs\) is done/.test(rm) && /step 11 \(what comes back as claims\) is done/.test(rm) && /step 12 \(where the rest goes\) is done/.test(rm) && /step 13 \(if the insurer fails\) is done/.test(rm) && /step 14 \(bonuses promised and paid\) is done/.test(rm) && /step 15 \(switching policies\) is done/.test(rm) && /step 16 \(borrowing against a policy\) is done/.test(rm) && /step 17 \(premium financing\) is done/.test(rm) && /step 18 \(keeping cover when money is tight\) is done/.test(rm) && /step 19 \(finding and claiming a policy after a death\) is done/.test(rm) && /step 20 \(cover through work\) is done/.test(rm) && /step 21 \(what public cover already gives\) is done/.test(rm) && /step 22 \(insurance and tax\) is done/.test(rm) && /step 23 \(moving with a policy\) is done/.test(rm) && /step 24 \(when parents grow old\) is done/.test(rm) && /step 25 \(cover for a child\) is done/.test(rm) && /step 26 \(when a marriage ends\) is done/.test(rm) && /step 27 \(when you work for yourself\) is done/.test(rm) && /step 28 \(when you take a mortgage\) is done/.test(rm) && /step 29 \(when you stop working\) is done/.test(rm) && /step 30 \(when you already have an illness\) is done/.test(rm) && /step 31 \(when a claim is refused\) is done/.test(rm) && /step 32 \(reading a policy before you sign\) is done/.test(rm) && /step 33 \(checking your cover each year\) is done/.test(rm) && /step 34 \(who you are buying from\) is done/.test(rm) && /step 35 \(what the insurer can know about you\) is done/.test(rm) && /step 36 \(when two policies cover the same bill\) is done/.test(rm) && /step 37 \(when a baby is coming\) is done/.test(rm) && /step 38 \(when you are off sick for a long time\) is done/.test(rm) && /step 39 \(when you can no longer decide for yourself\) is done/.test(rm) && /step 40 \(when you employ someone at home\) is done/.test(rm) && /step 41 \(when you rent your home\) is done/.test(rm) && /step 42 \(when you drive\) is done/.test(rm) && /step 43 \(when you travel\) is done/.test(rm) && /step 44 \(when disaster hits your home\) is done/.test(rm) && /step 45 \(when you own a flat in a shared building\) is done/.test(rm) && /step 46 \(when you rent out your home\) is done/.test(rm) && /step 47 \(when you renovate your home\) is done/.test(rm) && /step 48 \(when someone else injures you\) is done/.test(rm) && /step 49 \(when a child studies away from home\) is done/.test(rm) && /step 50 \(when relatives come to visit\) is done/.test(rm) && /step 51 \(when you share a home with a partner\) is done/.test(rm) && /step 52 \(when you keep a pet\) is done/.test(rm) && /step 53 \(when a scam takes your money\) is done/.test(rm) && /next is step 54/.test(rm) && !/next is step 53/.test(rm), 'README Status line matches STATUS (step 53 done, step 54 next)'); }
ok(/step 6 done \(2026-12-07\)/.test(L.k13[0]) && /第六步已完成/.test(L.k13[1]) && /step 7 done \(2026-12-08\)/.test(L.k13[0]) && /第七步已完成（2026-12-08）/.test(L.k13[1]) && /step 8, money flows part 2/.test(L.k13[0]) && /第八步，錢點流第二部分/.test(L.k13[1]) && !/Next: step 7/.test(L.k13[0]), 'STATUS records step 7 done and names step 8');
{ const rm = fs.readFileSync(path.join(__dirname, 'README.en.md'), 'utf8'); ok(/step 6 \(real data, part 2\) is done/.test(rm) && /step 7 \(money flows\) is done/.test(rm), 'README Status line matches STATUS (step 7 done)'); }
ok(/step 4 \(the teaching calculator\) is done/.test(fs.readFileSync(path.join(__dirname, 'README.en.md'), 'utf8')) && /step 5 \(real data\) is done/.test(fs.readFileSync(path.join(__dirname, 'README.en.md'), 'utf8')), 'README Status line matches STATUS (step 5 done)');
ok(/step 3 \(grilling\) is done/.test(fs.readFileSync(path.join(__dirname, 'README.en.md'), 'utf8')), 'README Status line matches STATUS (step 3 done)');
ok(!/[0-9a-f]{40}|password|api[_-]?key|secret[_-]?key/i.test(grill), 'GRILLING.md carries no secret-shaped string');
// Q2b: never claim a licensed review that does not exist. A review needs a REVIEWS.md record (reviewer, licence, place, date).
const readme = fs.readFileSync(path.join(__dirname, 'README.en.md'), 'utf8');
const claimsReview = t => /\b(reviewed|checked|approved) by (a |an )?(licensed|qualified|registered)\b|經持牌[^，。]*審閱/i.test(t.replace(/(No|not|未經|亦未經)[^.。]{0,60}(licensed|持牌)[^.。]*[.。]/gi, ''));
ok(!claimsReview(readme) && !claimsReview(L.k13[0]) && !claimsReview(L.k13[1]) || fs.existsSync(path.join(__dirname, 'REVIEWS.md')), 'no licensed-review claim without a REVIEWS.md record (GRILLING Q2b)');
// README.md is the Traditional Chinese default (agent-board lint R5); the English record, Status line included, is README.en.md.
const readmeZh = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8'), switcher = '**[繁體中文](README.md) | [English](README.en.md)**';
ok(readmeZh.split('\n')[2] === switcher && readme.split('\n')[2] === switcher, 'README.md and README.en.md carry the language switcher under the title');
ok((readmeZh.match(/[\u4e00-\u9fff]/g) || []).length > 1000 && !claimsReview(readmeZh), 'README.md is Chinese and claims no licensed review');
{ const ids = (readmeZh.match(/`#d-[a-z-]+`/g) || []).map(x => x.slice(4, -1)).sort(), live = D.DISSECTIONS.map(d => d.id).sort();
  ok(ids.join() === live.join() && readmeZh.includes('現有 ' + live.length + ' 篇拆解'), 'README.md lists every dissection once (' + ids.length + ' of ' + live.length + ')'); }
ok(claimsReview('Reviewed by a licensed adviser in Hong Kong.') && claimsReview('內容經持牌顧問審閱。') && !claimsReview('No licensed professional has reviewed the pack yet.') && !claimsReview('亦未經持牌專業人士審閱。'), 'review-claim guard bites on a claim and passes the honest negative');

// --- coverage burn 2026-12-07: guard edges, render escaping, the page's own script -------------------
// known(): a guard gap this suite found. It prints KNOWN BUG and does not turn CI red; when the product
// code is fixed it prints FIXED, and the line should then move to ok(). See .planning/audits/coverage-2026-12-07.md.
let knownBugs = 0;
function known(fixed, name) { if (fixed) console.log('FIXED (move to ok): ' + name); else { knownBugs++; console.log('KNOWN BUG ' + name); } }

// rules: branches the fixtures above never reached
ok(D.dissectionProblems(null, NOW)[0] === 'not an object' && D.dissectionProblems('x', NOW)[0] === 'not an object', 'non-object dissection is rejected, not thrown on');
ok(mut(d => { d.id = 'Bad_Id'; }).some(p => /kebab/.test(p)) && mut(d => { d.id = '-lead'; }).some(p => /kebab/.test(p)), 'non-kebab id is rejected');
ok(mut(d => { d.checked = '6 Dec 2026'; }).some(p => /YYYY-MM-DD/.test(p)) && mut(d => { delete d.checked; }).some(p => /YYYY-MM-DD/.test(p)), 'checked must be an ISO date');
ok(mut(d => { d.jur = []; }).some(p => /jur/.test(p)), 'empty jurisdiction list is rejected');
ok(mut(d => { d.sources[0].title = '  '; }).some(p => /title/.test(p)), 'untitled source is rejected');
ok(mut(d => { d.en.title = ''; }).some(p => /en\.title empty/.test(p)) && mut(d => { d.zh.q = ' '; }).some(p => /zh\.q empty/.test(p)), 'empty title / question is rejected');
ok(mut(d => { d.en.body = ['one']; d.zh.body = ['一']; }).some(p => /body needs at least 2/.test(p)), 'a body of one point is rejected');
ok(mut(d => { d.zh.deeper = ['一']; d.en.deeper = ['one']; }).some(p => /deeper needs at least 2/.test(p)), 'a deeper of one point is rejected');
ok(mut(d => { d.zh.gist += ' 一成半％'; }).some(p => /prose carries a number/.test(p)), 'full-width ％ in prose is rejected');
ok(mut(d => { d.en.body[0] += ' US$5'; }).some(p => /prose/.test(p)) && mut(d => { d.en.body[0] += ' C$5'; }).some(p => /prose/.test(p)), 'US$ / C$ in prose are rejected');
ok(mut(d => { d.zh.gist += ' 立即投保'; }).some(p => /sales/.test(p)) && mut(d => { d.en.deeper[0] += ' Limited-time offer'; }).some(p => /sales/.test(p)), '繁中 and hyphenated sales language is rejected');
ok(mut(d => { d.figures[0].en += ' Sign up today.'; }).some(p => /figure 0: sales/.test(p)), 'sales language inside a figure is rejected');
ok(mut(d => { d.figures[0].zh = ''; }).some(p => /needs EN and 繁中/.test(p)), 'figure missing 繁中 is rejected');
ok(mut(d => { d.sources[0].url += '?ref=agent'; }).some(p => /tracking/.test(p)) && mut(d => { d.sources[0].url += '&aff=1'; }).length > 0, 'ref= / aff params are rejected');
ok(mut(d => { d.figures.push({ label: 'illustrative', src: 'icb', en: 'a', zh: 'b' }); }).some(p => /illustrative must not cite/.test(p)), 'teaching example claiming a source is rejected');
ok(mut(d => { d.sources.push({ id: 'alea', url: 'https://alea.care/x', kind: 'reported', title: 'r' }); d.figures.push({ label: 'official', src: 'alea', en: 'a', zh: 'b' }); }).some(p => /non-official/.test(p)), 'official figure on a reported source is rejected');
ok(mut(d => { d.figures.push({ label: 'reported', src: 'icb', en: 'a', zh: 'b' }); }).some(p => /should be labelled official/.test(p)), 'reported figure on an official source is rejected');
ok(mut(d => { d.sources.push({ id: 'alea', url: 'https://alea.care/x', kind: 'reported', title: 'r' }); d.figures.push({ label: 'reported', src: 'alea', en: 'a', zh: 'b' }); }).length === 0, 'reported figure on a reported source passes');
ok(mut(d => { d.sources[0].kind = 'blog'; }).some(p => /allowed blog host/.test(p)), 'unknown source kind is rejected');
const staleAt = days => mut(d => { d.checked = '2026-01-01'; }).length === 0 && D.dissectionProblems(Object.assign(JSON.parse(JSON.stringify(good)), { checked: '2026-01-01' }), new Date(Date.parse('2026-01-01') + days * 864e5)).some(p => /stale/.test(p));
ok(!staleAt(365) && staleAt(366), 'review window: day 365 still live, day 366 stale');
// host allow-list edges
[['https://WWW.ICB.ORG.HK/en/faq.html', true], ['https://icb.org.hk', true], ['https://sub.canada.ca/x', true],
 ['https://evilicb.org.hk/x', false], ['https://www.icb.org.hk@evil.example/x', false], ['https://icb.org.hk:8443/x', false],
 ['https://icb.org.hk./x', false], ['https://icb.org.hk/a b', false], ['javascript:alert(1)//icb.org.hk', false], ['ftp://icb.org.hk/x', false]
].forEach(([u, want]) => ok(D.hostAllowed(u, 'official') === want, 'hostAllowed(' + u + ') === ' + want));
ok(!D.hostAllowed(undefined, 'official') && !D.hostAllowed('https://icb.org.hk/', 'nope') && !D.hostAllowed('https://alea.care/', 'official'), 'hostAllowed: no url / unknown kind / wrong kind is refused');

// guard gaps found by the 2026-12-07 coverage burn, fixed in step 5 (were known(); now they must hold)
ok(mut(d => { d.checked = '2099-01-01'; }).some(p => /future/.test(p)), 'a checked date in the future is rejected (a typo 2062 for 2026 would never go stale)');
ok(mut(d => { d.checked = NOW.toISOString().slice(0, 10); }).length === 0 && D.dissectionProblems(Object.assign(JSON.parse(JSON.stringify(good)), { checked: '2026-12-08' }), new Date('2026-12-07T00:00:00Z')).length === 0, 'today, or tomorrow across a time zone, is not "future"');
ok(mut(d => { d.checked = '2026-02-31'; }).some(p => /YYYY-MM-DD/.test(p)) && mut(d => { d.checked = '2024-02-29'; }).every(p => !/YYYY-MM-DD/.test(p)), 'an impossible calendar date (2026-02-31) is rejected; a real leap day is not');
ok(['constructor', 'toString', '__proto__'].every(k => mut(d => { d.figures.push({ label: 'reported', src: k, en: 'a', zh: 'b' }); }).some(p => /must cite a source/.test(p))), 'a figure citing a prototype key ("constructor") is rejected');
ok(mut(d => { d.sources.push(JSON.parse(JSON.stringify(d.sources[0]))); }).some(p => /duplicate source id/.test(p)), 'two sources with the same id are rejected');
ok((() => { try { return mut(d => { d.figures.push(null); }).some(p => /not an object/.test(p)); } catch (e) { return false; } })(), 'a null figure is reported, not thrown on (the pack never blanks)');

// render: escaping, fallback, citations
{
  const evil = JSON.parse(JSON.stringify(good)); evil.id = 'escape-fixture';
  evil.en.title = 'A <b>bold</b> "title" & \'quote\''; evil.en.body[0] = '<img src=x onerror=alert(1)>';
  evil.sources[0].title = '</a><script>alert(1)</script>';
  D.DISSECTIONS.push(evil);
  const h = D.renderHTML('en', NOW);
  D.DISSECTIONS.pop();
  ok(h.includes('id="d-escape-fixture"'), 'render fixture is live');
  ok(h.includes('A &lt;b&gt;bold&lt;/b&gt; &quot;title&quot; &amp; &#39;quote&#39;') && !h.includes('<b>bold'), 'dissection title is HTML-escaped');
  ok(!/<img|<script/i.test(h), 'dissection body and source titles are HTML-escaped');
}
ok(D.renderHTML('fr', NOW) === D.renderHTML('en', NOW) && D.renderHTML(undefined, NOW) === D.renderHTML('en', NOW), 'unknown language falls back to English');
{
  const h = D.renderHTML('en', NOW);
  const figs = D.live(NOW).reduce((a, d) => a.concat(d.figures), []);
  ok((h.match(/<li data-label="(official|market|reported)">[^]*?class="cite" href="https:/g) || []).length >= figs.filter(f => f.src).length && (h.match(/class="cite" href="https:/g) || []).length === figs.filter(f => f.src).length, 'every sourced figure carries a [source] link, unsourced ones none: ' + figs.filter(f => f.src).length);
  ok((h.match(/<time datetime="\d{4}-\d{2}-\d{2}">/g) || []).length === PACK, 'every dissection shows its checked date');
  ok((h.match(/<li data-label="unverified">/g) || []).length === 2 * D.unverifiedList(NOW).length, 'each unverified figure renders in its dissection and again in Not verified');
}
{
  const s2 = JSON.parse(JSON.stringify(D.DISSECTIONS.find(d => d.figures.some(f => f.label === 'unverified')))); s2.id = 'stale-uv'; s2.checked = '2019-01-01';
  D.DISSECTIONS.push(s2);
  const n = D.unverifiedList(NOW).length;
  D.DISSECTIONS.pop();
  ok(n === D.unverifiedList(NOW).length, 'Not verified list skips a stale dissection (no dangling #d- link)');
}
ok(D.live().length === D.live(NOW).length, 'live() with no date uses today');

// the page's own inline script: run it against a stub DOM
{
  const vm = require('vm');
  const m = /<script>(const L=[\s\S]*?)<\/script>/.exec(page);
  ok(!!m, 'page inline script found');
  const boot = (search, hash, storage) => {
    const els = {}, el = id => (els[id] = els[id] || { id, attrs: {}, innerHTML: '', scrolled: false, more: { open: false }, parentElement: null, querySelector(q) { return q === 'details.dx-more' ? this.more : null; }, setAttribute(k, v) { this.attrs[k] = String(v); }, scrollIntoView() { this.scrolled = true; } });
    ['b-en', 'b-zh', 'dx', 'sp', 'calc', 'd-term-vs-whole'].forEach(el);
    const texts = [{ dataset: { i: 'k14' }, textContent: '' }, { dataset: { i: 'nope' }, textContent: 'keep' }];
    const mounts = [], replaced = [], calcs = [];
    const href = 'https://openinsurance.dawnstudio.app/' + search + hash;
    const win = {
      OpenInsuranceDissections: D,
      OpenInsuranceSpace: { mount: (node, l, rows, ls, doc) => mounts.push({ node, l, rows, ls }) },
      OpenInsuranceCalc: { mount: (node, l, spNode, deps) => calcs.push({ node, l, spNode, deps }) },
      get localStorage() { if (storage === 'blocked') throw new Error('SecurityError'); return storage; }
    };
    const ctx = {
      window: win, URL, URLSearchParams, Date, console,
      location: { href, search, hash, pathname: '/' },
      history: { replaceState: (a, b, u) => replaced.push(u) },
      document: { documentElement: {}, querySelectorAll: () => texts, getElementById: id => els[id] || null }
    };
    ctx.OpenInsuranceDissections = win.OpenInsuranceDissections; ctx.OpenInsuranceSpace = win.OpenInsuranceSpace; ctx.OpenInsuranceCalc = win.OpenInsuranceCalc;
    vm.runInNewContext(m[1], ctx);
    return { els, texts, mounts, replaced, calcs, doc: ctx.document };
  };
  const en = boot('', '', {});
  ok(en.doc.documentElement.lang === 'en' && en.texts[0].textContent === 'The fifty-seven dissections' && en.texts[1].textContent === 'keep', 'page boots in English; unknown i18n keys are left alone');
  ok(en.els['b-en'].attrs['aria-pressed'] === 'true' && en.els['b-zh'].attrs['aria-pressed'] === 'false', 'language buttons report aria-pressed');
  ok(en.els.dx.innerHTML === D.renderHTML('en', NOW), 'page renders the pack into #dx');
  ok(en.mounts.length === 1 && en.mounts[0].l === 'en' && en.mounts[0].rows.length === PACK && en.mounts[0].rows[0].title === D.live(NOW)[0].en.title && Object.keys(en.mounts[0].rows[0]).join() === 'id,title', 'Space mounts with id + title rows from the live pack');
  ok(en.replaced.length === 0, 'boot does not rewrite the URL');
  ok(en.calcs.length === 1 && en.calcs[0].node === en.els.calc && en.calcs[0].spNode === en.els.sp && en.calcs[0].l === 'en' && en.calcs[0].deps.D === D && en.calcs[0].deps.SP === en.calcs[0].deps.SP && en.calcs[0].deps.SP.mount, 'page mounts the calculator into #calc, reading #sp, with the pack\'s method');
  const zh = boot('?lang=zh', '#d-term-vs-whole', {});
  ok(zh.doc.documentElement.lang === 'zh-Hant' && zh.texts[0].textContent === '五十七篇拆解' && zh.mounts[0].l === 'zh' && zh.mounts[0].rows[0].title === D.live(NOW)[0].zh.title, '?lang=zh boots in 繁中 (pack, Space, html lang)');
  ok(zh.els['d-term-vs-whole'].scrolled, '#d-<id> deep link scrolls into view');
  ok(zh.els['d-term-vs-whole'].more.open && !en.els['d-term-vs-whole'].more.open, '#d-<id> deep link opens that card\'s full text (T17: closed by default)');
  ok(boot('?lang=fr', '', {}).doc.documentElement.lang === 'en', 'unknown ?lang= falls back to English');
  ok(!boot('', '#d-missing', {}).els['d-term-vs-whole'].scrolled, 'a deep link to a missing id does not throw or scroll elsewhere');
  zh.els['b-en'].onclick();
  ok(zh.replaced[0] === '/#d-term-vs-whole' && zh.doc.documentElement.lang === 'en', 'switching to EN drops ?lang and keeps the #hash');
  en.els['b-zh'].onclick();
  ok(en.replaced[0] === '/?lang=zh' && en.mounts.length === 2 && en.mounts[1].l === 'zh', 'switching to 繁中 writes ?lang=zh and remounts the Space');
  ok(en.calcs.length === 2 && en.calcs[1].l === 'zh', 'switching to 繁中 redraws the calculator in 繁中');
  const blocked = boot('', '', 'blocked').mounts[0].ls;
  let threw = false; try { blocked.getItem('k'); } catch (e) { threw = true; }
  ok(threw && typeof blocked.removeItem === 'function', 'blocked localStorage: the Space gets a storage that throws, so it can say nothing is kept');
}

// --- Space explanations behind <details> (design-lint T7, conv-427): the surface beside the inputs carries
// one short line each (the privacy promise stays visible); the full text sits in details.sp-about ---
{
  const weight = s => [...s].reduce((n, ch) => n + (/[　-鿿豈-﫿]/.test(ch) ? 2 : 1), 0);
  const L = JSON.parse(page.match(/const L=(\{.*?\});/s)[1]);
  const spSrc = fs.readFileSync(path.join(__dirname, 'space.js'), 'utf8');
  for (const k of ['privacy', 'numbersLead', 'account']) {
    const vals = [...spSrc.matchAll(new RegExp('\\b' + k + ": '([^']*)'", 'g'))].map(m => m[1]);
    ok(vals.length === 2 && vals.every(v => v && weight(v) < 80), 'T7: Space surface line "' + k + '" is short in EN and 繁中 (' + vals.map(weight).join(', ') + ' < 80 weighted chars)');
  }
  ok(L.k22.every(v => weight(v) < 80), 'T7: the Space lead on the surface is one short line');
  const sec = (page.match(/<section class="block" id="space">[\s\S]*?<\/section>/) || [''])[0];
  ok(/<details class="sp-about"><summary data-i="k23"><\/summary>(<p data-i="k(17|24|25|26)"><\/p>){4}<\/details><div id="sp"><\/div>/.test(sec), 'T7: the full Space intro, privacy, numbers and account text sit in one closed details.sp-about before the Space');
  ok(/\.sp-about:not\(\[open\]\)>:not\(summary\)\{display:none\}/.test(page), 'T7: a closed details.sp-about body is display:none (not measured as visible)');
  ok(/not even to our anonymous page analytics/.test(L.k24[0]) && /匿名嘅網頁分析/.test(L.k24[1]) && /not advice/.test(L.k25[0]) && /唔係建議/.test(L.k25[1]) && /planned, not built/.test(L.k26[0]), 'T7: no disclosure was lost — full privacy, not-advice and account text kept behind the details');
  ok(/nothing you enter here is sent anywhere/.test(spSrc) && /乜都唔會傳出去/.test(spSrc), 'privacy promise stays on the surface beside the inputs, in both languages');
}

// --- installable icons (design-lint T3, conv-411): art centred on opaque black, a maskable icon of its own ---
{
  // minimal PNG reader: 8-bit RGB / RGBA, non-interlaced (what scripts/icons.mjs writes through Chrome)
  function png(file) {
    const b = fs.readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), depth = b[24], type = b[25];
    if (depth !== 8 || (type !== 2 && type !== 6) || b[28] !== 0) throw new Error(file + ': not 8-bit RGB/RGBA non-interlaced');
    const parts = []; for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8); if (t === 'IDAT') parts.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n; }
    const raw = require('zlib').inflateSync(Buffer.concat(parts)), bpp = type === 6 ? 4 : 3, stride = w * bpp, px = Buffer.alloc(h * stride);
    for (let y = 0; y < h; y++) {
      const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
      for (let x = 0; x < stride; x++) {
        const a = x >= bpp ? px[y * stride + x - bpp] : 0, up = y ? px[(y - 1) * stride + x] : 0, c = y && x >= bpp ? px[(y - 1) * stride + x - bpp] : 0;
        const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
        px[y * stride + x] = (src[x] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f]) & 255;
      }
    }
    return { w, h, at: (x, y) => { const o = y * stride + x * bpp; return [px[o], px[o + 1], px[o + 2], bpp === 4 ? px[o + 3] : 255]; } };
  }
  // ring: share of the outer 4% band that is opaque near-black; cover: art bounding box / side; offset from centre
  function judge(img) {
    const dark = p => p[3] >= 250 && 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] <= 48, band = Math.max(1, Math.round(img.w * 0.04));
    let n = 0, d = 0, x0 = img.w, y0 = img.h, x1 = -1, y1 = -1;
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      const p = img.at(x, y);
      if (x < band || y < band || x >= img.w - band || y >= img.h - band) { n++; if (dark(p)) d++; }
      if (!dark(p)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    return { ring: d / n, cover: Math.max((x1 - x0 + 1) / img.w, (y1 - y0 + 1) / img.h), offset: Math.max(Math.abs((x0 + x1) / 2 - (img.w - 1) / 2) / img.w, Math.abs((y0 + y1) / 2 - (img.h - 1) / 2) / img.h) };
  }
  const man = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.webmanifest'), 'utf8'));
  const mask = man.icons.filter(i => /maskable/.test(i.purpose || '')), any = man.icons.filter(i => !/maskable/.test(i.purpose || ''));
  ok(mask.length >= 1 && mask.every(m => !any.some(a => a.src === m.src)), 'manifest lists a maskable icon of its own (not the regular icon file)');
  ok(any.some(i => i.sizes === '512x512') && any.some(i => i.sizes === '192x192'), 'manifest lists 192 and 512 regular icons');
  ok(/<link rel="manifest" href="\/site\.webmanifest">/.test(page) && /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png"/.test(page), 'page links the manifest and the apple-touch-icon');
  for (const ic of man.icons.concat([{ src: '/apple-touch-icon.png', sizes: '180x180', purpose: 'any' }])) {
    const file = path.join(__dirname, ic.src), m = /maskable/.test(ic.purpose || '');
    if (!fs.existsSync(file)) { ok(false, ic.src + ' exists'); continue; }
    const img = png(file), j = judge(img), [lo, hi] = m ? [0.35, 0.8] : [0.5, 0.82];
    ok(img.w + 'x' + img.h === ic.sizes, ic.src + ' is ' + ic.sizes + ' as the manifest says (' + img.w + 'x' + img.h + ')');
    ok(j.ring >= 0.97 && j.cover >= lo && j.cover <= hi && j.offset <= 0.08, ic.src + ': art on opaque black (' + (j.ring * 100).toFixed(0) + '%), covers ' + (j.cover * 100).toFixed(0) + '% (' + lo * 100 + '–' + hi * 100 + '%), off-centre ' + (j.offset * 100).toFixed(1) + '%');
  }
}

// Justice Laws refuses automated reading (HTTP 403, 2026-12-13), so --live re-reads its sections from Justice Canada's XML by act
// code: every justice.gc.ca source must name an act the XML path can be built from, and be one of the re-read ones (a new one
// added without a re-read turns this red).
{
  const jl = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).filter(s => /justice\.gc\.ca/.test(s.url));
  ok(jl.length > 0 && jl.every(s => /^https:\/\/laws-lois\.justice\.gc\.ca\/eng\/(acts|regulations)\/[A-Za-z0-9.-]+\//.test(s.url)), 'every Justice Laws source names an act code the XML re-read can use: ' + jl.map(s => s.url).join(' '));
  ok(jl.every(s => ['wura', 'icaDir', 'icaPar', 'itaIns', 'itaPolicy', 'itaAccrual', 'itaMove', 'itaNonres', 'caDivAct', 'caCsg', 'gnda', 'pipeda'].includes(s.id)), 'every Justice Laws source is re-read by --live through Justice Canada XML: ' + jl.map(s => s.id).join(', '));
}

// Bowtie's article pages (/learn/) sit behind a bot check: after many automated reads they answer HTTP 202 with an empty body and
// `x-amzn-waf-action: challenge` (seen 2026-12-25). We do not work around it. That answer is its own case: a NOTE that the words were
// not re-read, never a pass. Every other answer goes to the word check, so an empty 200, a 404, a curl error or missing words stay red.
const REFUSED = Symbol('refused'), refusedPages = [];
const isBowtiePage = u => /^https:\/\/www\.bowtie\.com\.hk\/learn\//.test(u);
const botAnswer = (st, waf, body) => st === 202 && (waf === 'challenge' || !body.length) ? REFUSED : body;
// url -> REFUSED, the body, or null when curl fails (network error, 4xx, 5xx)
const readGuarded = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '-A', 'Mozilla/5.0', '--retry', '2', '-m', '60', '-w', '%{stderr}\n%{http_code} %header{x-amzn-waf-action}', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out, err) => {
  const m = String(err).match(/(\d{3}) (\S*)\s*$/); res(e || !m ? null : botAnswer(Number(m[1]), m[2], out)); }));
const readPage = (u, read) => isBowtiePage(u) ? readGuarded(u) : read(u);
const skipRefused = (b, what) => b === REFUSED && (refusedPages.push(what), console.log('NOTE: ' + what + ' refused: bot challenge (HTTP 202), quoted words not re-read'), true);
// the seam, through real curl against a local server: only the bot check is REFUSED
async function botCheckSeam() {
  const words = 'the quoted words', answers = { challenge: [202, { 'x-amzn-waf-action': 'challenge' }, ''], challengeBody: [202, { 'x-amzn-waf-action': 'challenge' }, '<script></script>'], empty202: [202, {}, ''], other202: [202, {}, 'accepted'], empty200: [200, {}, ''], gone: [404, {}, ''], changed: [200, {}, 'other words'], good: [200, {}, words] };
  const srv = require('http').createServer((q, r) => { const a = answers[q.url.slice(1)]; r.writeHead(a[0], a[1]); r.end(a[2]); });
  await new Promise(res => srv.listen(0, '127.0.0.1', res));
  const port = srv.address().port, got = {};
  for (const k of Object.keys(answers)) got[k] = await readGuarded('http://127.0.0.1:' + port + '/' + k);
  await new Promise(res => srv.close(res));
  const dead = await readGuarded('http://127.0.0.1:' + port + '/good'), holds = b => !!b && b !== REFUSED && b.toString().includes(words);
  ok(['challenge', 'challengeBody', 'empty202'].every(k => got[k] === REFUSED), 'bot check: a 202 challenge, or an empty 202, is "refused"');
  ok(['other202', 'empty200', 'gone', 'changed'].every(k => got[k] !== REFUSED && !holds(got[k])) && got.gone === null && dead === null, 'bot check: another 202, an empty 200, a 404, changed words and a curl error are not "refused" and fail the word check');
  ok(holds(got.good), 'bot check: a page that answers is read');
  const urls = D.DISSECTIONS.flatMap(x => x.sources).filter(x => ['bowtieFind', 'btMove', 'btSenior', 'btBenef'].includes(x.id)).map(x => x.url), other = Buffer.from('x');
  ok(urls.length >= 4 && urls.every(isBowtiePage) && await readPage('https://www.bowtie.com.hk.example/learn/x/', () => other) === other, 'bot check: the four Bowtie pages go through it, other sites keep their own reader');
}

// --- live --------------------------------------------------------------------------------
async function live() {
  const md5 = b => crypto.createHash('md5').update(b).digest('hex');
  // a fetch retried up to 3 times on a network error or a non-2xx answer (one "fetch failed" used to abort the whole live suite,
  // seen 2026-12-09); the last answer is returned, so a real outage still turns the check red
  const rfetch = async (u, o) => { let last; for (let i = 0; i < 3; i++) { try { const r = await fetch(u, o); if (r.ok) return r; last = r; } catch (e) { last = e; } } if (last instanceof Error) throw last; return last; };
  // Justice Laws (laws-lois.justice.gc.ca) refuses automated clients: every page, and its own XML endpoint, answer HTTP 403
  // (seen 2026-12-13, any User-Agent). Its sections are re-read instead from Justice Canada's own XML publication
  // (github.com/justicecanada/laws-lois-xml: same publisher, same consolidated text); the cited page must still answer,
  // 200 or 403 (= refuses bots), anything else is a dead citation. justice(url) -> { st, body, current } for the act the url cites.
  const JL_XML = 'https://raw.githubusercontent.com/justicecanada/laws-lois-xml/main/eng/acts/';
  const justice = async url => {
    const act = ((url.match(/^https:\/\/laws-lois\.justice\.gc\.ca\/eng\/acts\/([A-Za-z0-9.-]+)\//) || [])[1] || '').toUpperCase();
    let st = 0; for (let k = 0; k < 3 && st !== 200 && st !== 403; k++) { try { st = (await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })).status; } catch (e) {} }
    let xml = ''; if (act) for (let k = 0; k < 3 && !xml; k++) { try { const r = await fetch(JL_XML + act + '.xml', { cache: 'no-store' }); if (r.ok) xml = await r.text(); } catch (e) {} }
    const body = xml.replace(/<[^>]*>/g, ' ').replace(/&#8217;|&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    return { act, st, body, current: (xml.match(/lims:current-date="([\d-]+)"/) || [, '?'])[1] };
  };
  const base = 'https://openinsurance.dawnstudio.app/';
  for (const f of ['index.html', 'dissections.js', 'space.js', 'calc.js', 'GRILLING.md']) {
    const r = await rfetch(base + (f === 'index.html' ? '' : f) + '?v=' + Date.now(), { cache: 'no-store' });
    const body = Buffer.from(await r.arrayBuffer());
    ok(r.status === 200, 'live ' + f + ' 200: ' + r.status);
    const local = md5(fs.readFileSync(path.join(__dirname, f)));
    ok(md5(body) === local, 'live ' + f + ' md5 ' + md5(body) + ' == repo ' + local);
  }
  { const r = await rfetch(SHARED_URL + '?v=' + Date.now(), { cache: 'no-store' }); const b = Buffer.from(await r.arrayBuffer());
    ok(r.status === 200 && md5(b) === SHARED_MD5, 'live shared Dawn Space ' + r.status + ' md5 ' + md5(b) + ' == pinned ' + SHARED_MD5); }
  const jobs = [], job = f => jobs.push(f); // each step below re-reads its own sources, so the steps run side by side
  // step 5: re-read the official tables the pack quotes; a revision there turns this red until the pack is re-checked
  job(async () => {
    const R = D.REAL_DATA;
    const r = await rfetch('https://www.censtatd.gov.hk/api/get.php?id=115-01021&lang=en&full_series=1', { cache: 'no-store' });
    const ds = r.ok ? (await r.json()).dataSet || [] : [];
    const q = (sex, age) => (ds.find(x => x.period === R.hkLife.period && x.SEX === sex.toUpperCase() && x.sv === 'QX' && x.AGEDesc === String(age)) || {}).figure;
    const l = (sex, age) => (ds.find(x => x.period === R.hkLife.period && x.SEX === sex.toUpperCase() && x.sv === 'LX' && x.AGEDesc === String(age)) || {}).figure;
    ['m', 'f'].forEach(s => {
      ok(R.ages.every((a, i) => q(s, a) === R.hkLife.qx[s][i]), 'live C&SD 115-01021 ' + R.hkLife.period + ' q(x) ' + s + ' == pack: ' + R.ages.map(a => q(s, a)).join(','));
      ok(l(s, 40) === R.hkLife.l40[s] && l(s, 65) === R.hkLife.l65[s], 'live C&SD l(40), l(65) ' + s + ' == pack');
    });
    const vecs = [].concat(R.abLife.qxVectors.m, R.abLife.qxVectors.f, R.abCancer.vectors.m, R.abCancer.vectors.f);
    const w = await rfetch('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(vecs.map(v => ({ vectorId: v, latestN: 6 }))) });
    const wj = w.ok ? await w.json() : [];
    const val = (v, ref) => { const o = wj.find(x => x.object && x.object.vectorId === v); const p = o && o.object.vectorDataPoint.find(d => d.refPer === ref); return p ? p.value : undefined; };
    ['m', 'f'].forEach(s => {
      ok(R.abLife.qxVectors[s].every((v, i) => val(v, '2022-01-01') === R.abLife.qx[s][i]), 'live Statistics Canada 13-10-0114-01 2022/2024 q(x) ' + s + ' == pack: ' + R.abLife.qxVectors[s].map(v => val(v, '2022-01-01')).join(','));
      ok(R.abCancer.vectors[s].every((v, i) => val(v, '2023-01-01') === R.abCancer.per100k[s][i]), 'live Statistics Canada 13-10-0111-01 2023 cancer ' + s + ' == pack: ' + R.abCancer.vectors[s].map(v => val(v, '2023-01-01')).join(','));
    });
    // every step-5 source still answers (a moved price list or table page is a dead citation)
    // Statistics Canada's table viewer refuses automated clients (HTTP 403, seen 2026-12-07); its numbers are checked
    // above through Statistics Canada's own data API (WDS) instead, so a 403 there is not a dead citation.
    for (const s of D.DISSECTIONS.filter(d => d.id === 'death-and-illness-by-age' || d.id === 'cost-by-age').reduce((a, d) => a.concat(d.sources), [])) {
      if (/^https:\/\/www150\.statcan\.gc\.ca\/t1\/tbl1\/en\/tv\.action\?pid=\d+$/.test(s.url)) { ok(wj.length === vecs.length && wj.every(x => x.status === 'SUCCESS'), 'live step-5 source ' + s.id + ': table viewer refuses bots; its data answered through the WDS API'); continue; }
      let st = 0; for (let i = 0; i < 3 && st !== 200; i++) { try { st = (await fetch(s.url, { headers: { 'User-Agent': 'Mozilla/5.0' } })).status; } catch (e) {} }
      ok(st === 200, 'live step-5 source ' + s.id + ' answers 200: ' + st);
    }
  });
  // step 6: re-read the medical-cost tables (C&SD API, Statistics Canada WDS, Health Bureau CSV) and pin the reports'
  // PDFs by MD5 — a revised table or a re-issued report turns this red until the pack is re-checked.
  job(async () => {
    const R = D.REAL_DATA;
    const r = await rfetch('https://www.censtatd.gov.hk/api/get.php?id=510-60003&lang=en&full_series=1', { cache: 'no-store' });
    const ds = r.ok ? (await r.json()).dataSet || [] : [];
    const g = (div, y, sv) => (ds.find(x => x.freq === 'Y' && x.period === String(y) && x.sv === 'CC_CM_1920' && x.COICOPDesc === div && x.svDesc === sv) || {}).figure;
    ok([2015, 2024, 2025].every(y => g('Health', y, 'Index') === R.hkCpi.health[y]) && [2024, 2025].every(y => g('Health', y, 'Year-on-year % change') === R.hkCpi.yoy[y]) && [2015, 2025].every(y => g('Total', y, 'Index') === R.hkCpi.all[y]),
      'live C&SD 510-60003 health / total index == pack: ' + [2015, 2024, 2025].map(y => g('Health', y, 'Index')).join(','));
    const vecs = [R.abCpi.vectors.health, R.abCpi.vectors.all];
    const w = await rfetch('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(vecs.map(v => ({ vectorId: v, latestN: 20 }))) });
    const wj = w.ok ? await w.json() : [];
    const val = (v, y) => { const o = wj.find(x => x.object && x.object.vectorId === v); const pt = o && o.object.vectorDataPoint.find(q => q.refPer === y + '-01-01'); return pt ? pt.value : undefined; };
    ok(wj.length === 2 && wj.every(x => x.status === 'SUCCESS'), 'live step-6 source scCpi: table viewer refuses bots; its data answered through the WDS API');
    ok([2015, 2023, 2024, 2025].every(y => val(R.abCpi.vectors.health, y) === R.abCpi.health[y]) && [2015, 2025].every(y => val(R.abCpi.vectors.all, y) === R.abCpi.all[y]),
      'live Statistics Canada 18-10-0005-01 Alberta health care / all-items == pack: ' + [2015, 2023, 2024, 2025].map(y => val(R.abCpi.vectors.health, y)).join(','));
    // Health Bureau DHA CSVs are UTF-16, tab-separated; the 2024/25 row and the privately purchased insurance row must still read the same
    const csv = async n => { const x = await rfetch('https://www.healthbureau.gov.hk/statistics/download/dha/en/Table_' + n + '.csv', { cache: 'no-store' }); return x.ok ? new TextDecoder('utf-16le').decode(await x.arrayBuffer()) : ''; };
    const m = s => n(s) + ' Mn', n = v => v.toLocaleString('en-US');
    const t1 = (await csv(1)).split(/\r?\n/), row = t1.find(l => l.startsWith('2024/25')) || '', prev = t1.find(l => l.startsWith('2023/24')) || '';
    ok(row.includes(m(R.hkDha.che.last)) && row.includes('"' + n(R.hkDha.perHead) + '"') && prev.includes(m(R.hkDha.che.prev)), 'live Health Bureau DHA Table 1: 2024/25 CHE ' + m(R.hkDha.che.last) + ', per head ' + n(R.hkDha.perHead) + ', 2023/24 ' + m(R.hkDha.che.prev));
    const t2 = (await csv(2)).split(/\r?\n/), ins = t2.find(l => /Privately purchased insurance schemes/.test(l)) || '', cells = ins.split('\t');
    const i = cells.findIndex(c => /Privately purchased/.test(c));
    ok(cells[i + 1] === '"' + m(R.hkDha.privIns.last) + '"' && cells[i + 11] === '"' + m(R.hkDha.privIns.first) + '"', 'live Health Bureau DHA Table 2: privately purchased insurance 2024/25 ' + cells[i + 1] + ', 2014/15 ' + cells[i + 11]);
    // the PDFs: ICB annual report, OLHI annual report, CIHI data in brief — pinned as read on 2026-12-07
    for (const [id, want] of [['icbAr', 'd39994bd76eee475397cb0caa233f262'], ['olhiAr', '3aca62502a903d29b1c2d5a89366a291'], ['cihi', 'fa3261d1e99e684f0fee8f811dfc12ab']]) {
      const s = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === id);
      let st = 0, h = ''; for (let k = 0; k < 3 && st !== 200; k++) { try { const x = await fetch(s.url, { cache: 'no-store' }); st = x.status; if (x.ok) h = md5(Buffer.from(await x.arrayBuffer())); } catch (e) {} }
      ok(st === 200 && h === want, 'live step-6 report ' + id + ' answers 200 (' + st + ') and is the copy read 2026-12-07 (md5 ' + h + ')');
    }
    for (const id of ['csdCpi', 'dha']) { const s = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === id);
      let st = 0; for (let k = 0; k < 3 && st !== 200; k++) { try { st = (await fetch(s.url)).status; } catch (e) {} }
      ok(st === 200, 'live step-6 source ' + id + ' answers 200: ' + st); }
  });
  // step 7: the rules on how sellers are paid. The Alberta regulation, the Alberta form and the CCIR guidance are pinned by MD5 as
  // read 2026-12-08 (an amended regulation or re-issued guidance turns this red until re-read). DLA Piper refuses automated
  // clients (HTTP 429, seen 2026-12-08); a 200 or 429 means the page is there, anything else is a dead citation.
  job(async () => {
    const all = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []);
    for (const [id, want] of [['abIaar', 'e44a152c6bfe1ad549db80ef3b3943a0'], ['abForm', 'b4c675e938f31d6c6bf058f0124cf236'], ['ccirFtc', 'c3b16ae5e84a4b89dc5180ee987b8bbe']]) {
      const s = all.find(x => x.id === id);
      let st = 0, h = ''; for (let k = 0; k < 3 && st !== 200; k++) { try { const x = await fetch(s.url, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0' } }); st = x.status; if (x.ok) h = md5(Buffer.from(await x.arrayBuffer())); } catch (e) {} }
      ok(st === 200 && h === want, 'live step-7 source ' + id + ' answers 200 (' + st + ') and is the copy read 2026-12-08 (md5 ' + h + ')');
    }
    const s = all.find(x => x.id === 'dlaIa');
    let st = 0; for (let k = 0; k < 3 && st !== 200 && st !== 429; k++) { try { st = (await fetch(s.url, { headers: { 'User-Agent': 'Mozilla/5.0' } })).status; } catch (e) {} }
    ok(st === 200 || st === 429, 'live step-7 source dlaIa answers (200, or 429 = refuses bots): ' + st);
  });
  // step 8: what commission costs in total. Statistics Canada 33-10-0227-01 re-read through WDS (a revised quarter turns this red
  // until the pack is re-checked); the Hang Seng Insurance 2025 audited statements pinned by MD5 as read 2026-12-08.
  job(async () => {
    const c = D.REAL_DATA.caComm;
    const w = await rfetch('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify([c.vectors.commissions, c.vectors.revenue].map(v => ({ vectorId: v, latestN: 16 }))) });
    const wj = w.ok ? await w.json() : [];
    const val = (v, q) => { const o = wj.find(x => x.object && x.object.vectorId === v); const pt = o && o.object.vectorDataPoint.find(p => p.refPer === q); return pt ? pt.value : undefined; };
    ok(wj.length === 2 && wj.every(x => x.status === 'SUCCESS'), 'live step-8 source scQfs: table viewer refuses bots; its data answered through the WDS API');
    ok(c.quarters.every((q, i) => val(c.vectors.commissions, q) === c.commissions[i] && val(c.vectors.revenue, q) === c.revenue[i]),
      'live Statistics Canada ' + c.table + ' commissions / revenue ' + c.period + ' == pack: ' + c.quarters.map(q => val(c.vectors.commissions, q) + '/' + val(c.vectors.revenue, q)).join(','));
    const s = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === 'hsic'), want = '093c40e277251ea87edb0a5624723fdb';
    let st = 0, h = ''; for (let k = 0; k < 3 && st !== 200; k++) { try { const x = await fetch(s.url, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0' } }); st = x.status; if (x.ok) h = md5(Buffer.from(await x.arrayBuffer())); } catch (e) {} }
    ok(st === 200 && h === want, 'live step-8 source hsic answers 200 (' + st + ') and is the copy read 2026-12-08 (md5 ' + h + ')');
  });
  // step 9: lapse in real data. The IA's three 2024 CSVs are re-read through data.gov.hk's archive API (list-file-versions, then
  // get-file) and pinned by MD5 as read 2026-12-08; the lapse table is parsed and must still hold the block's values. The CIA / SOA
  // study PDF is pinned by MD5. A re-archived file, or a moved PDF, turns this red until the pack is re-checked.
  job(async () => {
    const h = D.REAL_DATA.hkLapse, api = 'https://api.data.gov.hk/v1/historical-archive/';
    for (const [k, f] of Object.entries(h.files)) {
      let body = null, ts = [];
      for (let i = 0; i < 3 && body === null; i++) { try {
        // the archive refuses an `end` later than yesterday (its clock is Hong Kong's), so ask up to two days ago
        const end = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
        const v = await (await fetch(api + 'list-file-versions?url=' + encodeURIComponent(f.url) + '&start=20180101&end=' + end, { cache: 'no-store' })).json();
        ts = v.timestamps || [];
        // get-file answers with JSON { location } (S3), or follows through to the file itself; take either
        const g = await fetch(api + 'get-file?url=' + encodeURIComponent(f.url) + '&time=' + f.archived, { cache: 'no-store' });
        let b = Buffer.from(await g.arrayBuffer());
        if (/^\s*\{/.test(b.slice(0, 20).toString('utf8'))) { const x = await fetch(JSON.parse(b.toString('utf8')).location, { cache: 'no-store' }); b = x.ok ? Buffer.from(await x.arrayBuffer()) : null; }
        if (g.ok && b) body = b;
      } catch (e) {} }
      ok(ts.includes(f.archived) && ts[ts.length - 1] === f.archived, 'live data.gov.hk archive: IA ' + k + ' file latest version is ' + f.archived + ' (versions: ' + ts.join(',') + ')');
      ok(body && md5(body) === f.md5, 'live data.gov.hk archive: IA ' + k + ' file md5 ' + (body && md5(body)) + ' == pinned ' + f.md5);
      if (k === 'lapse' && body) {
        const rows = body.toString('utf8').replace(/^﻿/, '').split(/\r?\n/).map(r => r.split(','));
        const row = name => (rows.find(r => r[0] === name) || []).slice(1).map(Number);
        const tot = row('Total'), par = row('Participating Business-Total of Participating Business');
        ok(tot.slice(0, 3).join() === h.lapsed.join() && par.slice(0, 3).join() === h.par.join() && tot[3] === h.maturity && tot[4] === h.death, 'live IA lapse table 2024 == pack: ' + tot.slice(0, 5).join(','));
      }
    }
    const s = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === 'soaShock'), want = D.REAL_DATA.caLapse.md5;
    let st = 0, hh = ''; for (let k = 0; k < 3 && hh !== want; k++) /* retry until the body is read: a 200 whose body read failed (2026-12-09) is not a re-issued file */ { try { const x = await fetch(s.url, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0' } }); st = x.status; if (x.ok) hh = md5(Buffer.from(await x.arrayBuffer())); } catch (e) {} }
    ok(st === 200 && hh === want, 'live step-9 source soaShock answers 200 (' + st + ') and is the copy read 2026-12-08 (md5 ' + hh + ')');
    const ia = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === 'iaLt');
    let st2 = 0; for (let k = 0; k < 3 && st2 !== 200; k++) { try { st2 = (await fetch(ia.url, { headers: { 'User-Agent': 'Mozilla/5.0' } })).status; } catch (e) {} }
    ok(st2 === 200, 'live step-9 source iaLt (data.gov.hk dataset page) answers 200: ' + st2);
    // step 10: the same lapse file's money columns must still hold the block's values; 2025 quarters are pinned as not yet
    // archived (red when they arrive: re-read the pack for 2025); the three brochures / sample contract are pinned by MD5.
    {
      const pd = D.REAL_DATA.hkLapsePaid, f = h.files.lapse;
      let body = null;
      for (let i = 0; i < 3 && body === null; i++) { try {
        const g = await fetch(api + 'get-file?url=' + encodeURIComponent(f.url) + '&time=' + f.archived, { cache: 'no-store' });
        let b = Buffer.from(await g.arrayBuffer());
        if (/^\s*\{/.test(b.slice(0, 20).toString('utf8'))) { const x = await fetch(JSON.parse(b.toString('utf8')).location, { cache: 'no-store' }); b = x.ok ? Buffer.from(await x.arrayBuffer()) : null; }
        if (g.ok && b) body = b;
      } catch (e) {} }
      const rows = body ? body.toString('utf8').replace(/^﻿/, '').split(/\r?\n/).map(r => r.split(',')) : [];
      const row = name => (rows.find(r => r[0] === name) || []).slice(1).map(Number);
      const tot = row('Total'), par = row('Participating Business-Total of Participating Business');
      ok(tot.slice(8, 11).join() === pd.paid.join() && par.slice(8, 11).join() === pd.par.join() && tot[12] === pd.maturity && tot[13] === pd.death, 'live IA lapse table 2024 money columns == pack: ' + tot.slice(8, 14).join(','));
      const end = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
      for (const q of ['1q25', '2q25', '3q25', '4q25']) {
        let vc = null;
        for (let i = 0; i < 3 && vc === null; i++) { try { vc = (await (await fetch(api + 'list-file-versions?url=' + encodeURIComponent(f.url.replace('4q24', q)) + '&start=20180101&end=' + end, { cache: 'no-store' })).json())['version-count']; } catch (e) {} }
        ok(vc === 0, 'live data.gov.hk archive: IA ' + q + ' lapse file still not archived (version-count ' + vc + '); when this turns red, read 2025 into the pack');
      }
      for (const [id, want] of [['chubbGtps', D.REAL_DATA.hkSurrenderCharge.md5], ['hklWp', D.REAL_DATA.hkGcvStart.md5], ['empireSol100', D.REAL_DATA.caCashValue.md5]]) {
        const s = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === id);
        let st = 0, hh = ''; for (let k = 0; k < 3 && st !== 200; k++) { try { const x = await fetch(s.url, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0' } }); st = x.status; if (x.ok) hh = md5(Buffer.from(await x.arrayBuffer())); } catch (e) {} }
        ok(st === 200 && hh === want, 'live step-10 source ' + id + ' answers 200 (' + st + ') and is the copy read 2026-12-09 (md5 ' + hh + ')');
      }
      const ab = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []).find(x => x.id === 'abActLapse');
      let st3 = 0; for (let k = 0; k < 3 && st3 !== 200; k++) { try { st3 = (await fetch(ab.url, { headers: { 'User-Agent': 'Mozilla/5.0' } })).status; } catch (e) {} }
      ok(st3 === 200, 'live step-10 source abActLapse (Alberta Insurance Act PDF) answers 200: ' + st3);
    }
  });
  // step 11: what comes back as claims. The two pinned IA files (IF, Lapse) are re-read through the data.gov.hk archive; every
  // block row's premium and payment columns must still read the same, and the IF file's own "Total" premiums must equal the block's
  // sum (no row left out). Statistics Canada's claims / reserves / investment vectors are re-read through WDS.
  job(async () => {
    const h = D.REAL_DATA.hkClaims, L9 = D.REAL_DATA.hkLapse, api = 'https://api.data.gov.hk/v1/historical-archive/';
    const read = async f => { for (let i = 0; i < 3; i++) { try {
      const g = await fetch(api + 'get-file?url=' + encodeURIComponent(f.url) + '&time=' + f.archived, { cache: 'no-store' });
      let b = Buffer.from(await g.arrayBuffer());
      if (/^\s*\{/.test(b.slice(0, 20).toString('utf8'))) { const x = await fetch(JSON.parse(b.toString('utf8')).location, { cache: 'no-store' }); b = x.ok ? Buffer.from(await x.arrayBuffer()) : null; }
      if (g.ok && b && md5(b) === f.md5) return b.toString('utf8').replace(/^﻿/, '').split(/\r?\n/).map(r => r.split(','));
    } catch (e) {} } return []; };
    const ifRows = await read(L9.files.inforce), lpRows = await read(L9.files.lapse);
    const row = (rows, name) => (rows.find(r => r[0] === name) || []).slice(1).map(Number);
    for (const [k, r] of Object.entries(h.rows)) {
      const p = row(ifRows, r.name).slice(3, 6), q = row(lpRows, r.name).slice(11, 16);
      ok(p.join() === r.prem.join() && q.join() === r.paid.join(), 'live IA 2024 ' + k + ' premiums (IF) and payments (Lapse) == pack: ' + p.join('/') + ' | ' + q.join('/'));
    }
    const tot = row(ifRows, 'Total').slice(3, 6);
    ok(tot.length === 3 && Math.abs(D.sum(tot) - D.sumRows(h, 'all', 'prem')) < 1, 'live IA IF "Total" premiums ' + D.sum(tot) + ' == the block’s all-business sum (no class left out)');
    const c = D.REAL_DATA.caClaims, vecs = Object.values(c.vectors);
    let wj = [];
    for (let i = 0; i < 3 && !(wj.length === vecs.length && wj.every(x => x.status === 'SUCCESS')); i++) { try {
      const w = await fetch('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(vecs.map(v => ({ vectorId: v, latestN: 16 }))) });
      wj = w.ok ? await w.json() : [];
    } catch (e) {} }
    const val = (v, q) => { const o = wj.find(x => x.object && x.object.vectorId === v); const pt = o && o.object.vectorDataPoint.find(p => p.refPer === q); return pt ? pt.value : undefined; };
    for (const k of ['claims', 'reserves', 'investment'])
      ok(D.REAL_DATA.caComm.quarters.every((q, i) => val(c.vectors[k], q) === c[k][i]), 'live Statistics Canada ' + c.table + ' ' + k + ' ' + c.period + ' == pack: ' + D.REAL_DATA.caComm.quarters.map(q => val(c.vectors[k], q)).join(','));
  });
  // step 12: where the rest goes. The IA's industry balance sheet (XLSX) is re-read through the data.gov.hk archive: the latest
  // archived version must still be the one read and its bytes must match the md5 pin (the values live in the block; a re-issued file
  // turns this red until re-read). Its 2025 quarters are pinned as not yet archived (red when they arrive). The seven new Statistics
  // Canada vectors are re-read through WDS.
  job(async () => {
    const h = D.REAL_DATA.hkFin, api = 'https://api.data.gov.hk/v1/historical-archive/';
    const end = new Date(Date.now() - 2 * 864e5 + 8 * 36e5).toISOString().slice(0, 10).replace(/-/g, '');
    const versions = async u => { for (let i = 0; i < 3; i++) { try { const v = await (await fetch(api + 'list-file-versions?url=' + encodeURIComponent(u) + '&start=20180101&end=' + end, { cache: 'no-store' })).json(); if (v && 'version-count' in v) return v; } catch (e) {} } return null; };
    const v = await versions(h.file.url), ts = v && v.timestamps ? v.timestamps[v.timestamps.length - 1] : null;
    let got = '';
    for (let i = 0; i < 3 && got !== h.file.md5; i++) { try {
      const g = await fetch(api + 'get-file?url=' + encodeURIComponent(h.file.url) + '&time=' + h.file.archived, { cache: 'no-store' });
      let b = Buffer.from(await g.arrayBuffer());
      if (/^\s*\{/.test(b.slice(0, 20).toString('utf8'))) { const x = await fetch(JSON.parse(b.toString('utf8')).location, { cache: 'no-store' }); b = x.ok ? Buffer.from(await x.arrayBuffer()) : Buffer.alloc(0); }
      got = md5(b);
    } catch (e) {} }
    ok(ts === h.file.archived && got === h.file.md5, 'live IA industry balance sheet (' + h.dataset + '): latest archived ' + ts + ' == read ' + h.file.archived + ', md5 ' + got);
    for (const q of ['1q25', '2q25', '3q25', '4q25']) {
      const w = await versions(h.file.url.replace('4q24', q));
      ok(w && w['version-count'] === 0, 'live data.gov.hk archive: IA ' + q + ' industry balance sheet still not archived (version-count ' + (w && w['version-count']) + '); when this turns red, read 2025 into the pack');
    }
    const c = D.REAL_DATA.caRest, vecs = Object.values(c.vectors);
    let wj = [];
    for (let i = 0; i < 3 && !(wj.length === vecs.length && wj.every(x => x.status === 'SUCCESS')); i++) { try {
      const w = await fetch('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(vecs.map(x => ({ vectorId: x, latestN: 16 }))) });
      wj = w.ok ? await w.json() : [];
    } catch (e) {} }
    const val = (vec, q) => { const o = wj.find(x => x.object && x.object.vectorId === vec); const pt = o && o.object.vectorDataPoint.find(p => p.refPer === q); return pt ? pt.value : undefined; };
    const qs = D.REAL_DATA.caComm.quarters;
    for (const k of ['totalRevenue', 'totalExpenses', 'netIncome'])
      ok(qs.every((q, i) => val(c.vectors[k], q) === c[k][i]), 'live Statistics Canada ' + c.table + ' ' + k + ' ' + c.period + ' == pack: ' + qs.map(q => val(c.vectors[k], q)).join(','));
    for (const k of ['assets', 'insurance', 'segregated', 'equity'])
      ok(val(c.vectors[k], c.q4) === c[k], 'live Statistics Canada ' + c.table + ' ' + k + ' at ' + c.q4 + ' == pack: ' + val(c.vectors[k], c.q4));
  });
  // step 13: if the insurer fails. Hong Kong law text is re-read from HKLII's latest consolidated versions of Cap. 41 / 41R (every
  // quoted phrase must still be there; Cap. 41 must still hold no protection scheme — red when a scheme is enacted: re-read the pack);
  // e-Legislation must answer. The four PDFs are pinned by MD5 (a re-issued file turns it red until re-read). The FSTB, OSFI and
  // Assuris pages must still state the quoted rules. OSFI's LCQ CSV is re-read: fiscal Q4 2025 values must be unchanged.
  job(async () => {
    const all = D.DISSECTIONS.reduce((a, x) => a.concat(x.sources), []), S13 = id => all.find(x => x.id === id), R = D.REAL_DATA;
    const UA = { 'User-Agent': 'Mozilla/5.0' };
    const text = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#8217;|&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const page = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { cache: 'no-store', headers: UA }); if (r.ok) return text(await r.text()); } catch (e) {} } return ''; };
    const json = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) return await r.json(); } catch (e) {} } return null; };
    const law = async cap => { const v = await json('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + cap); if (!v || !v.length) return { id: null, body: '' };
      const toc = await json('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id); return { id: v[0].id, date: v[0].date, body: toc ? text(toc.map(x => x.content).join(' ')) : '' }; };
    const c41 = await law('41'), c41r = await law('41R'), q = R.hkCap.quotes, body = c41.body + ' ' + c41r.body;
    for (const [k, s] of Object.entries(q)) ok(body.includes(s), 'live HKLII Cap. 41 (version ' + c41.id + ') / 41R (version ' + c41r.id + ') still say [' + k + ']: “' + s + '”');
    ok(c41.body.length > 100000 && !/protection scheme/i.test(c41.body), 'live HKLII Cap. 41 (version ' + c41.id + ', ' + c41.date + ') still holds no policy holders’ protection scheme (red when enacted: re-read the pack)');
    let st = 0; for (let k = 0; k < 3 && st !== 200; k++) { try { st = (await fetch(S13('hkCap41').url, { headers: UA })).status; } catch (e) {} }
    ok(st === 200, 'live step-13 source hkCap41 (e-Legislation) answers 200: ' + st);
    for (const [id, want] of [['ppsConc', R.hkPps.md5.ppsConc], ['ppsPaper', R.hkPps.md5.ppsPaper], ['pa2025', R.hkPps.md5.pa2025], ['assurisMoo', R.assuris.memoMd5]]) {
      let s2 = 0, hh = ''; for (let k = 0; k < 3 && hh !== want; k++) { try { const x = await fetch(S13(id).url, { cache: 'no-store', headers: UA }); s2 = x.status; if (x.ok) hh = md5(Buffer.from(await x.arrayBuffer())); } catch (e) {} }
      ok(s2 === 200 && hh === want, 'live step-13 source ' + id + ' answers 200 (' + s2 + ') and is the copy read 2026-12-09 (md5 ' + hh + ')');
    }
    const fstb = await page(S13('fstbRbc').url);
    ok(fstb.includes('RBC regime for the Hong Kong insurance industry on ' + R.hkCap.rbcFrom), 'live FSTB page still dates the RBC regime ' + R.hkCap.rbcFrom);
    const L = R.caLicat, licat = await page(S13('osfiLicat').url);
    ok(licat.includes('Supervisory Target Total Ratio of ' + L.targetTotal + '% and a Supervisory Target Core Ratio of ' + L.targetCore + '%') && licat.includes('Total Ratio of ' + L.minTotal + '% and a Core Ratio of ' + L.minCore + '%') && licat.includes('$' + L.floor / 1e6 + ' million') && licat.includes('(CTE) of ' + L.cte + '%'), 'live OSFI LICAT ch. 1 still states min ' + L.minTotal + '/' + L.minCore + ', targets ' + L.targetTotal + '/' + L.targetCore + ', floor, CTE ' + L.cte);
    const A = R.assuris, as = await page(S13('assuris').url), C = v => '$' + v.toLocaleString('en-US');
    ok([C(A.limits.death), C(A.limits.health), C(A.limits.income) + '/month', C(A.limits.cash), A.pct + '%'].every(s => as.includes(s)), 'live Assuris page still states its limits (' + [A.limits.death, A.limits.health, A.limits.income, A.limits.cash].join(' / ') + ', ' + A.pct + '%)');
    const wu = await justice(S13('wura').url);
    ok(wu.st === 200 || wu.st === 403, 'live step-13 source wura (Justice Laws) answers (200, or 403 = refuses bots): ' + wu.st);
    ok(wu.body.includes('claims of policyholders of the company ranking as follows') && wu.body.includes('without the consent of the policyholders, arrange for the transfer or reinsurance'), 'live Justice Canada XML ' + wu.act + ' (current to ' + wu.current + ') still holds WURA s. 161(1)(c) and s. 162(1)');
    const Q = R.caLcq; let csv = '';
    for (let i = 0; i < 3 && !csv; i++) { try { const r = await fetch(Q.csv, { cache: 'no-store' }); if (r.ok) csv = await r.text(); } catch (e) {} }
    const rows = csv.replace(/^﻿/, '').split(/\r?\n/).map(l => (l.match(/"([^"]*)"/g) || []).map(s => s.slice(1, -1)));
    const v = (id, qtr, pt) => { const r = rows.find(r => r[3] === id && r[1] === qtr && r[11] === pt); return r ? Number(r[15]) : undefined; };
    const P = Q.points, got = { total: v('1000008', Q.quarter, P.total), core: v('1000008', Q.quarter, P.core), available: v('1000008', Q.quarter, P.available), surplus: v('1000008', Q.quarter, P.surplus), deposits: v('1000008', Q.quarter, P.deposits), buffer: v('1000008', Q.quarter, P.buffer) };
    ok(Object.entries(got).every(([k, x]) => x === Q[k]), 'live OSFI LCQ Total Canadian Life Companies ' + Q.quarter + ' == pack: ' + JSON.stringify(got));
    const per = rows.filter(r => r[1] === Q.quarter && r[11] === P.total && r[6] === 'Canadian Life Companies' && !/^100000/.test(r[3]) && r[15] !== '').map(r => Number(r[15]));
    ok(per.length === Q.companies && Math.min(...per) === Q.lowest, 'live OSFI LCQ ' + Q.quarter + ': ' + per.length + ' Canadian life companies, lowest ' + Math.min(...per) + ' == pack');
  });
  // step 14: AIA's fulfilment-ratio file re-read (md5 pinned; the tally recomputed by fulfilTally must equal the block); the
  // insurer, leaflet and consultancy PDFs pinned by md5; the law, OSFI and Equitable pages re-read for the quoted phrases; OSFI's
  // LF2 CSV (117 MB, streamed) re-read for the three dividend lines, fiscal Q4 2023–2025.
  job(async () => {
    const R = D.REAL_DATA, S14 = id => D.DISSECTIONS.find(x => x.id === 'bonuses-promised-and-paid').sources.find(x => x.id === id);
    const UA = { 'User-Agent': 'Mozilla/5.0' };
    const bytes = async u => { for (let k = 0; k < 3; k++) { try { const x = await fetch(u, { cache: 'no-store', headers: UA }); if (x.ok) return Buffer.from(await x.arrayBuffer()); } catch (e) {} } return null; };
    const text = async u => { const b = await bytes(u); return b ? b.toString('utf8').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ') : ''; };
    const A = R.hkFr, aj = await bytes(A.json);
    ok(!!aj && md5(aj) === A.md5, 'live AIA fulfilment-ratio file is the copy read 2026-12-10 (md5 ' + (aj && md5(aj)) + '); when this turns red, AIA has published a new year — re-read it into the pack');
    if (aj) { const j = JSON.parse(aj.toString('utf8')), t = D.fulfilTally(j, A.kind, A.upTo), ta = D.fulfilTally(j, A.kind);
      ok(JSON.stringify(t) === JSON.stringify(A.tally) && JSON.stringify(ta) === JSON.stringify(A.tallyAll) && j.report_year === A.reportYear && j.pData.length === A.products, 'live AIA tally recomputed by fulfilTally == pack: ' + JSON.stringify(t));
      ok(A.rows.every(r => { const p = j.pData.find(p => p.productNm.en === r.en); return p && p.productNm['zh-hk'] === r.zh && p.AD[0].data.map(d => d.ratio.replace(/<[^>]*>/g, '').replace(/\(\d+\)$/, '')).join() === r.ratios.join(); }), 'live AIA rows (' + A.rows.map(r => r.en).join(', ') + ') == pack, every issue year');
      ok(j.pData.filter(p => (p.AD || []).length).length === A.withAD, 'live AIA: ' + A.withAD + ' product series with annual dividends'); }
    for (const [id, want] of [['chubbFr', R.hkFrChubb.md5], ['hsbcFr', R.hkFrRule.hsbcMd5], ['millimanFr', R.hkFrRule.millimanMd5], ['eqDsir', R.eqDsir.md5], ['clFacts', R.clDsir.md5]]) {
      const b = await bytes(S14(id).url);
      ok(!!b && md5(b) === want, 'live step-14 source ' + id + ' is the copy read 2026-12-10 (md5 ' + (b && md5(b)) + ')');
    }
    const K = R.caPar.quotes, i15 = await justice(S14('icaDir').url), i37 = await justice(S14('icaPar').url), e16 = await text(S14('osfiE16').url), eqp = await text(S14('eqDiv').url);
    for (const [id, j] of [['icaDir', i15], ['icaPar', i37]]) ok(j.st === 200 || j.st === 403, 'live step-14 source ' + id + ' (Justice Laws) answers (200, or 403 = refuses bots): ' + j.st);
    ok(i15.body.includes(K.s165), 'live Justice Canada XML ' + i15.act + ' (current to ' + i15.current + ') still holds ICA s. 165(2)(e)');
    ok(i37.body.includes(K.s464) && i37.body.includes(K.s464b + ' of a proposed dividend'), 'live Justice Canada XML ' + i37.act + ' (current to ' + i37.current + ') still holds ICA s. 464(1) and (2)');
    ok([K.e16a, K.e16b, K.e16c].every(q => e16.includes(q)), 'live OSFI E-16 still holds the quoted phrases');
    ok(eqp.includes(R.eqDsir.quotes.now) && eqp.includes(R.eqDsir.quotes.illus), 'live Equitable dividend page still says the scale ' + R.eqDsir.quotes.now + ' and that an illustration is not a projection');
    const ab = await bytes(S14('abActPar').url);
    ok(!!ab, 'live step-14 source abActPar (Alberta Insurance Act PDF) answers 200');
    const V = R.caDiv, want = new Set(Object.values(V.points)), got = {};
    for (let i = 0; i < 3 && Object.keys(got).length < 9; i++) { try {
      const r = await fetch(V.csv, { cache: 'no-store' }); if (!r.ok || /html/.test(r.headers.get('content-type') || '')) continue; // open.canada.ca's firewall refuses a bare browser User-Agent; Node's own passes, as for LCQ
      const dec = new TextDecoder(); let rest = '';
      for await (const chunk of r.body) { const lines = (rest + dec.decode(chunk, { stream: true })).split(/\r?\n/); rest = lines.pop();
        for (const l of lines) { if (!l.includes('"' + V.id + '"') || !l.includes('P95010850')) continue; const c = (l.match(/"([^"]*)"/g) || []).map(s => s.slice(1, -1));
          if (c[3] === V.id && /^Q4 - 202[345]$/.test(c[1]) && want.has(c[11])) got[c[0] + ':' + c[11]] = Number(c[15]); } }
    } catch (e) {} }
    const exp = {}; for (const y of [2023, 2024, 2025]) for (const [k, pt] of Object.entries(V.points)) exp[y + ':' + pt] = V.years[y][k];
    ok(Object.keys(exp).every(k => got[k] === exp[k]), 'live OSFI LF2 policyholder dividends (Total Canadian Life Companies, fiscal Q4 2023–2025) == pack: ' + JSON.stringify(got));
  });
  // step 15: the replacement sources pinned by md5 (a new edition or consolidation turns this red: re-read it into the pack) —
  // HSBC Life's reprint of the IA leaflet + IFS-PR, the HKMA annex, AR 127/2001, the declaration and disclosure forms, AR 128/2001.
  job(async () => {
    const R = D.REAL_DATA, S15 = id => D.DISSECTIONS.find(x => x.id === 'switching-policies').sources.find(x => x.id === id);
    const get15 = async u => { for (let k = 0; k < 3; k++) { try { const x = await fetch(u, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0' } }); if (x.ok) return Buffer.from(await x.arrayBuffer()); } catch (e) {} } return null; };
    for (const [id, want] of [['hsbcRepl', R.hkRepl.md5], ['hkmaRepl', R.hkmaRepl.md5], ['abRepl', R.abRepl.md5], ['abReplDecl', R.abDecl.md5], ['abForm', R.abForm.md5], ['abFpr', '1df3662d3fce0927e9127fcd13505fda']]) {
      const b = await get15(S15(id).url);
      ok(!!b && md5(b) === want, 'live step-15 source ' + id + ' is the copy read 2026-12-10 (md5 ' + (b && md5(b)) + ')');
    }
    const ia = await fetch('https://www.ia.org.hk/en/legislative_framework/files/GL27.pdf', { headers: { 'User-Agent': 'Mozilla/5.0' } }).then(r => r.status).catch(() => 0);
    ok(ia !== 200, 'live ia.org.hk GL27 still refuses automated reading (HTTP ' + ia + '); when this turns red, read GL27 itself and move the HK rule from reported to official');
    const act = await get15(S15('abAct').url);
    ok(!!act, 'live step-15 source abAct (Alberta Insurance Act PDF) answers 200');
  });
  // step 16: borrowing against a policy. Hong Kong Life's form, Equitable's Q&A and OSFI's data dictionary pinned by md5 (a new
  // edition turns this red: re-read it into the pack); Sun Life HK's and Equitable's pages re-read for the quoted rates; OSFI's 10Q
  // CSV (80 MB, streamed) re-read for policy loans fiscal Q4 2014–2022 and 2022 total assets; the Alberta Act must answer.
  job(async () => {
    const R = D.REAL_DATA, S16 = id => D.DISSECTIONS.find(x => x.id === 'borrowing-against-a-policy').sources.find(x => x.id === id);
    const get16 = async (u, h) => { for (let k = 0; k < 3; k++) { try { const x = await fetch(u, { cache: 'no-store', headers: h || { 'User-Agent': 'Mozilla/5.0' } }); if (x.ok) return Buffer.from(await x.arrayBuffer()); } catch (e) {} } return null; };
    const text16 = b => b ? b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ') : '';
    for (const [id, want] of [['hklLoan', R.hkLoanHkl.md5], ['eqLoanQa', R.caLoanEq.md5]]) {
      const b = await get16(S16(id).url);
      ok(!!b && md5(b) === want, 'live step-16 source ' + id + ' is the copy read 2026-12-10 (md5 ' + (b && md5(b)) + ')');
    }
    const dict = await get16(R.caLoans.dict, {}); // open.canada.ca refuses a bare browser User-Agent; Node's own passes
    ok(!!dict && md5(dict) === R.caLoans.dictMd5, 'live OSFI life data dictionary is the copy read 2026-12-10 (md5 ' + (dict && md5(dict)) + '); when this turns red, check whether LF1–LF3 now carry a policy-loan line');
    const sun = text16(await get16(S16('sunHkLoan').url));
    ok(Object.values(R.hkLoanSun.quotes).every(q => sun.includes(q)), 'live Sun Life HK page still states “' + R.hkLoanSun.quotes.rate + '” and that the rates are its own and may change');
    const eqp = text16(await get16(S16('eqDiv').url));
    ok(eqp.includes(R.caLoanEq.quotes.rate) && eqp.includes(R.caLoanEq.quotes.apl), 'live Equitable dividend page still says the policy-loan rate is ' + R.caLoanEq.rate + '% for policy loans and automatic premium loans');
    const C = R.caLoans, got = {};
    for (let i = 0; i < 3 && Object.keys(got).length < 10; i++) { try {
      const r = await fetch(C.csv, { cache: 'no-store' }); if (!r.ok || /html/.test(r.headers.get('content-type') || '')) continue;
      const dec = new TextDecoder(); let rest = '';
      for await (const chunk of r.body) { const lines = (rest + dec.decode(chunk, { stream: true })).split(/\r?\n/); rest = lines.pop();
        for (const l of lines) { if (!l.includes('"' + C.id + '"') || !l.includes('"Q4 - 20')) continue; const c = (l.match(/"([^"]*)"/g) || []).map(x => x.slice(1, -1));
          if (c[3] !== C.id) continue;
          if (c[11] === C.points.loans && /^Q4 - 20(1[4-9]|2[0-2])$/.test(c[1])) got[c[1].slice(-4)] = Number(c[15]);
          if (c[11] === C.points.assets && c[1] === 'Q4 - 2022') got.assets = Number(c[15]); } }
    } catch (e) {} }
    ok(Object.entries(C.loans).every(([y, v]) => got[y] === v) && got.assets === C.assets2022, 'live OSFI 10Q Total Canadian Life Companies policy loans fiscal Q4 2014–2022 and 2022 total assets == pack: ' + JSON.stringify(got));
    const act = await get16(S16('abActLoan').url);
    ok(!!act, 'live step-16 source abActLoan (Alberta Insurance Act PDF) answers 200');
  });
  // step 17: premium financing. Regulator PDFs, FCAC module and TD's guide pinned by md5 (a new edition turns this red: re-read it into
  // the pack); HKMA, HSBC, Canada Life and Equitable Bank pages re-read for the quoted words; three HIBOR months unchanged; ITA from XML.
  // Banks reissue their Key Facts Statements as rates move: a new edition is a NOTE (the figure names the edition it was read from).
  job(async () => {
    const R = D.REAL_DATA, S17 = id => D.DISSECTIONS.find(x => x.id === 'premium-financing').sources.find(x => x.id === id).url;
    const get17 = async u => { for (let k = 0; k < 3; k++) { try { const x = await fetch(u, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(45000) }); if (x.ok) return Buffer.from(await x.arrayBuffer()); } catch (e) {} } return null; };
    // www.canada.ca resets Node's connections (HTTP/2 stream error, 2026-12-25); plain curl reads the same public file
    const curl17 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '2', '-m', '45', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out) => res(e ? null : out)));
    const text17 = b => b ? b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|’/g, "'").replace(/\s+/g, ' ') : '';
    const pins = [['iaPf26', R.hkPf.md5], ['iaIfsPf', R.hkIfsPf.md5], ['hkmaPf25', R.hkmaPf.md5], ['fcacLev', R.caPfFcac.md5], ['tdIfa', R.caPfTd.md5]], kfs = [['hsbcPfKfs', R.hkPfHsbc.kfsMd5], ['ccbPfKfs', R.hkPfCcb.md5]];
    const ids = [...pins, ...kfs].map(x => x[0]).concat('hkmaPfIns', 'hkmaHibor', 'gpbPf', 'hsbcPf', 'clIfa', 'eqbCsv'), got = {};
    await Promise.all(ids.map(async id => { got[id] = await (id === 'fcacLev' ? curl17 : get17)(S17(id)); }));
    for (const [id, want] of pins) ok(!!got[id] && md5(got[id]) === want, 'live step-17 source ' + id + ' is the copy read 2026-12-25 (md5 ' + (got[id] && md5(got[id])) + ')');
    for (const [id, want] of kfs) { const b = got[id]; ok(!!b && b.slice(0, 4).toString() === '%PDF', 'live step-17 Key Facts Statement ' + id + ' answers as a PDF'); if (b && md5(b) !== want) console.log('NOTE ' + id + ' is a new edition (md5 ' + md5(b) + '): the figure keeps the edition it names; re-read when the dissection is next checked'); }
    ok(text17(got.hkmaPfIns).includes(R.hkmaPf.complaintsQuote), 'live HKMA inSight still gives the complaint counts');
    let rec = []; try { rec = JSON.parse(got.hkmaHibor).result.records; } catch (e) {}
    ok([R.hkHibor.low, R.hkHibor.high, R.hkHibor.latest].every(([m, v]) => (rec.find(r => r.end_of_month === m) || {})[R.hkHibor.field] === v), 'live HKMA month-end HIBOR for the three quoted months == pack');
    const pr = text17(got.gpbPf); ok(pr.includes('around ' + R.hkPfShare.pct + '%') && pr.includes(R.hkPfShare.before + '%'), 'live trade-press page still reports the financed share');
    const hp = text17(got.hsbcPf); ok(Object.values(R.hkPfHsbc.quotes).every(q => hp.includes(q)), 'live HSBC page still shows its worked example and rate formulas');
    const cp = text17(got.clIfa); ok(Object.values(R.caPfCl.quotes).every(q => cp.includes(q)), 'live Canada Life page still says what happens past the loan margins');
    const eb = got.eqbCsv ? got.eqbCsv.toString('utf8') : ''; ok(Object.values(R.caPfEqb.quotes).every(q => eb.includes(q)), 'live Equitable Bank page still closes insurance lending to new applicants and says rates can change');
    // Alberta: the King's Printer's own Act and AR 128/2001 must be the consolidations read; a new one turns this red: re-read s. 670 and
    // s. 4(b), and search it again for "premium financing". The archived copy of AR 128/2001 keeps the words readable in an outage
    // (plain curl: the Internet Archive answered Node's fetch 429 and curl 200, 2026-12-25).
    const [act17, fpr17, fprA] = await Promise.all([get17(S17('abActAssign')), get17(S17('abFpr')), curl17(R.abPfLaw.fprArchived)]);
    ok(!!act17 && md5(act17) === R.abKeep.md5, 'live step-17 source abActAssign (Alberta Insurance Act) is the consolidation read (md5 ' + (act17 && md5(act17)) + ')');
    ok(!!fpr17 && md5(fpr17) === R.abPfLaw.fprMd5, 'live step-17 source abFpr (AR 128/2001) is the consolidation read (md5 ' + (fpr17 && md5(fpr17)) + ')');
    ok(!!fprA && md5(fprA) === R.abPfLaw.fprMd5, 'live archived copy of AR 128/2001 is the one read 2026-12-25 (md5 ' + (fprA && md5(fprA)) + ')');
    const it = await justice(S17('itaIns'));
    ok((it.st === 200 || it.st === 403) && Object.values(R.caPfTax.quotes).every(q => it.body.includes(q)), 'live Justice Canada XML ' + it.act + ' (current to ' + it.current + ', page ' + it.st + ') still holds ITA s. 20(1)(e.2) as quoted');
  });
  // step 18: keeping cover when money is tight. The Hong Kong PDFs and the Internet Archive's copy of the Alberta Act (read while the
  // King's Printer answered 503) pinned by md5; Canada Life's and the FCAC's pages re-read for the quoted words (canada.ca through
  // plain curl: it resets Node and any curl that calls itself Mozilla, 2026-12-25).
  job(async () => {
    const R = D.REAL_DATA, S18 = id => D.DISSECTIONS.find(x => x.id === 'keeping-cover-when-money-is-tight').sources.find(x => x.id === id).url;
    const curl18 = (u, ua) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(ua ? ['-A', ua] : []), '--retry', '2', '-m', '90', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out) => res(e ? null : out)));
    const text18 = b => b ? b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#0?39;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ') : '';
    const pins = [['hsbcWlp', S18('hsbcWlp'), R.hkKeepWlp.md5], ['hsbcWgip', S18('hsbcWgip'), R.hkKeepWgip.md5], ['chubbIfs', S18('chubbIfs'), R.hkKeepChubb.md5], ['hkmaPh', S18('hkmaPh'), R.hkHoliday.md5], ['vhisTpl', S18('vhisTpl'), R.hkVhisGrace.md5], ['abActKeep (archived copy)', R.abKeep.archived, R.abKeep.md5]];
    const [bufs, cl, fc] = await Promise.all([Promise.all(pins.map(p => curl18(p[1], 'Mozilla/5.0'))), curl18(S18('clOffset'), 'Mozilla/5.0'), curl18(S18('fcacLife'))]);
    pins.forEach(([id, , want], i) => ok(!!bufs[i] && md5(bufs[i]) === want, 'live step-18 source ' + id + ' is the copy read 2026-12-25 (md5 ' + (bufs[i] && md5(bufs[i])) + ')'));
    ok(Object.values(R.caKeepCl.quotes).every(q => text18(cl).includes(q)), 'live Canada Life page still lists a lower base coverage and reduced paid-up, with the tax warnings');
    ok(text18(fc).includes(R.caKeepFcac.quote.replace(/’/g, "'")), 'live FCAC page still says term policies have no cash value');
  });
  // step 19: finding and claiming a policy after a death. The two form PDFs pinned by md5; the insurers', OLHI's, FCAC's and Alberta's
  // pages and the three ordinances (HKLII) re-read for the quoted words; the archived Act (step 18's pin) re-read by the md5 above.
  job(async () => {
    const R = D.REAL_DATA, S19 = id => D.DISSECTIONS.find(x => x.id === 'finding-and-claiming-a-policy').sources.find(x => x.id === id).url;
    const curl19 = (u, ua) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(ua ? ['-A', ua] : []), '--retry', '2', '-m', '60', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ');
    const text19 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
    const UA19 = 'Mozilla/5.0', pages = { bowtieFind: R.hkFindBowtie.quotes, aiaFaq: R.hkClaimAia.quotes, sunDeath: R.hkClaimSun.quotes, olhiFind: R.caFind.quotes, fcacClaim: R.caClaimFcac.quotes, clDeath: R.caClaimCl.quotes, abUncl: R.abUnclaimed.quotes };
    const law19 = async c => { try { const v = JSON.parse(await curl19('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c, UA19)); return { id: v[0].id, body: flat(JSON.parse(await curl19('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id, UA19)).map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) }; } catch (e) { return { id: null, body: '' }; } };
    const pk = Object.keys(pages), caps = Object.keys(R.hkClaimLaw.quotes);
    const [aia, hsbc, bodies, laws, cites] = await Promise.all([curl19(S19('aiaList'), UA19), curl19(S19('hsbcDeath'), UA19), Promise.all(pk.map(id => readPage(S19(id), u => curl19(u, id === 'fcacClaim' ? '' : UA19)))), Promise.all(caps.map(law19)), Promise.all(caps.map(c => curl19(S19('hkCap' + c), UA19)))]);
    ok(!!aia && md5(aia) === R.hkClaimAiaList.md5, 'live step-19 source aiaList is the copy read 2026-12-25 (md5 ' + (aia && md5(aia)) + ')');
    ok(!!hsbc && md5(hsbc) === R.hkClaimHsbc.md5, 'live step-19 source hsbcDeath is the copy read 2026-12-25 (md5 ' + (hsbc && md5(hsbc)) + ')');
    pk.forEach((id, i) => { if (skipRefused(bodies[i], 'live step-19 page ' + id)) return; const b = text19(bodies[i]), miss = Object.values(pages[id]).filter(q => !b.includes(flat(q))); ok(!miss.length, 'live step-19 page ' + id + ' still holds every quoted line' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
    caps.forEach((c, i) => { const miss = Object.values(R.hkClaimLaw.quotes[c]).filter(q => !laws[i].body.includes(flat(q))); ok(!miss.length, 'live HKLII Cap. ' + c + ' (version ' + laws[i].id + ', read ' + R.hkClaimLaw.versions[c] + ') still says it' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); ok(!!cites[i], 'live step-19 source hkCap' + c + ' (e-Legislation) answers'); });
    const un = text19(bodies[pk.indexOf('abUncl')]), U = R.abUnclaimed;
    ok(un.includes(U.quotes.row + ' ' + U.afterYears + ' ') && un.includes('within ' + U.claimYears + ' years') && un.includes('cannot be greater than ' + U.feeCapPct + '%'), 'live Alberta page still says ' + U.afterYears + ' years to abandonment, ' + U.claimYears + ' to claim, a locator fee of at most ' + U.feeCapPct + '%');
    if (!un.includes(U.items.toLocaleString('en-US'))) console.log('NOTE: Alberta has updated its unclaimed-property count since ' + U.asOf + ': re-read abUnclaimed');
  });
  // step 20: cover through work. Six PDFs pinned by md5; four pages re-read for the quoted words and numbers; the archived Act is step 18's pin.
  job(async () => {
    const R = D.REAL_DATA, S20 = id => D.DISSECTIONS.find(x => x.id === 'cover-through-work').sources.find(x => x.id === id).url, n = v => v.toLocaleString('en-US').replace(/,/g, ' ');
    const curl20 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '-A', 'Mozilla/5.0', '--retry', '2', '-m', '60', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ');
    const text20 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
    const pins = ['hkWorkDeath', 'hkWorkAiaExec', 'hkWorkAiaStep', 'hkWorkCigna', 'caWorkClhia', 'abGov'], H = R.hkWorkCover;
    const pages = { ths84: [H.covered, H.both, H.workOnly, H.ownOnly].map(n).concat([H.coveredPct.toFixed(1) + '% of the total population']), ldInsure: Object.values(R.hkWorkInjury.quotes).concat(['HK$100,000 and imprisonment for two years']), scWork: [R.caWorkCover.quote, R.caWorkCover.selfHealthPct + '%'], clConv: Object.values(R.caWorkCl.quotes) }, pk = Object.keys(pages);
    const [pdfs, bodies] = await Promise.all([Promise.all(pins.map(k => curl20(R[k].pdf || S20(R[k].src)))), Promise.all(pk.map(id => curl20(S20(id))))]);
    pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-20 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
    pk.forEach((id, i) => { const b = text20(bodies[i]), miss = pages[id].filter(q => !b.includes(flat(q))); ok(!miss.length, 'live step-20 page ' + id + ' still holds every quoted line' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  });
  // step 21: what public cover already gives. PDFs pinned by md5; pages re-read. A changed rule fails; a changed yearly amount prints a NOTE.
  job(async () => {
    const R = D.REAL_DATA, S21 = id => D.DISSECTIONS.find(x => x.id === 'what-public-cover-already-gives').sources.find(x => x.id === id).url;
    // www.canada.ca hangs on a browser User-Agent (2026-12-25); plain curl reads the same public page
    const curl21 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '40', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ');
    const text21 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
    const n = v => v.toLocaleString('en-US'), c2 = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const W = R.hkPubWaiver, S = R.caPubAmt, A = R.abPubAish, Dt = R.caPubDeath;
    const pins = [['haFees', S21('haFees'), R.hkPubFees.md5], ['swdGuide', S21('swdGuide'), R.hkPubCssa.md5], ['swdSsa', S21('swdSsa'), R.hkPubDa.md5], ['aishSum', A.pdf, A.md5]];
    const rules = { // block -> other rule words and numbers its page must still hold
      hkPubCap: ['HK$' + n(R.hkPubCap.cap) + ' cap'], hkPubWaiver: ['does not exceed ' + W.soloPct + '%', W.familyPct + '% of the MMDHI for household size', 'is below ' + W.fullPct + '% of the MMDHI'], hkPubDaAmt: [], hkPubMpf: ['within ' + R.hkPubMpf.days + ' days', R.hkPubMpf.lifeMonths + ' months or less'],
      caPubDeath: ['basic amount of $' + n(Dt.basic), 'top-up of $' + n(Dt.topUp), 'maximum benefit is $' + n(Dt.max), 'within ' + Dt.execDays + ' days', Dt.orYears + ' calendar years'], caPubSurv: [R.caPubSurv.olderPct + '% of the contributor', R.caPubSurv.youngerPct + '% of the contributor'], caPubAmt: [], caPubChild: ['aged 18 to ' + R.caPubChild.student],
      caPubDis: [], caPubDisAmt: [], caPubEi: ['more than ' + R.caPubEi.dropPct + '%'], caPubEiAmt: [], abPubHealth: [], abPubAishElig: ['$' + n(R.abPubAishElig.assets)], abPubFuneral: [] };
    const yearly = { hkPubWaiver: [W.income4, W.full4, W.asset4].map(n), hkPubDaAmt: [n(R.hkPubDaAmt.normal), n(R.hkPubDaAmt.higher), R.hkPubDaAmt.from], caPubAmt: [S.survUnder65.max, S.survUnder65.avg, S.surv65.max, S.surv65.avg, S.child].map(c2), caPubChild: [c2(R.caPubChild.full), c2(R.caPubChild.part)], caPubDisAmt: [c2(R.caPubDisAmt.max), c2(R.caPubDisAmt.avg)], abPubFuneral: [n(R.abPubFuneral.max)] };
    const rk = Object.keys(rules);
    const [pdfs, bodies, ei, was] = await Promise.all([Promise.all(pins.map(p => curl21(p[1]))), Promise.all(rk.map(k => curl21(S21(R[k].src)))), curl21(R.caPubEiAmt.page), curl21(A.pdfWas)]);
    pins.forEach((p, i) => ok(!!pdfs[i] && md5(pdfs[i]) === p[2], 'live step-21 source ' + p[0] + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
    rk.forEach((k, i) => {
      const b = text21(bodies[i]), miss = Object.values(R[k].quotes || {}).concat(rules[k]).filter(q => !b.includes(flat(q)));
      ok(b.length > 500 && !miss.length, 'live step-21 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
      const old = (yearly[k] || []).filter(x => !b.includes(x)); if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    });
    const e = text21(ei); ok(e.includes('up to ' + R.caPubEiAmt.weeks + ' weeks') && e.includes(R.caPubEiAmt.pct + '% of your earnings'), 'live EI sickness page still says up to ' + R.caPubEiAmt.weeks + ' weeks at ' + R.caPubEiAmt.pct + '%');
    if (!was || md5(was) !== A.md5Was) console.log('NOTE: Alberta has withdrawn or changed the July 2026 AISH summary: drop the "until then" amounts from abPubAish');
  });
  // step 22: insurance and tax. The rate table and the archived Alberta Act pinned by md5; pages, Cap. 112 (HKLII) and the Income Tax Act
  // (Justice Canada XML) re-read for the quoted words.
  job(async () => {
    const R = D.REAL_DATA, S22 = id => D.DISSECTIONS.find(x => x.id === 'insurance-and-tax').sources.find(x => x.id === id).url;
    const curl22 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '40', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ');
    const text22 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
    const n = v => v.toLocaleString('en-US'), A = R.hkTaxAnn, P = R.abTaxPrem;
    const rules = { hkTaxVhis: [], hkTaxAnn: ['maximum deduction of $' + n(A.cap), 'deduction of $' + n(A.tvc) + ' for tax deductible MPF voluntary contribution should be firstly allowed', 'remaining of $' + n(A.annuityLeft)], hkTaxTvc: ['$' + n(A.cap) + ' per year'], caTaxDeath: ['Income earned on any of the above amounts is'], caTaxGroup: ['critical illness insurance'], caTaxWage: [], abTaxPrem: [P.otherPct + '% on all other contracts of insurance', 'April 1, 2016'] };
    const rk = Object.keys(rules), law22 = async () => { try { const v = JSON.parse(await curl22('https://www.hklii.hk/api/getcapversions?lang=en&cap=112')); const secs = JSON.parse(await curl22('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v[0].id, body: flat(secs.map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) }; } catch (e) { return { id: null, body: '' }; } };
    const [table, act, bodies, law, cite, ita, acc] = await Promise.all([curl22(S22('irdPam61')), curl22(P.actArchived), Promise.all(rk.map(k => curl22(S22(R[k].src)))), law22(), curl22(S22('hkCap112')), justice(S22('itaPolicy')), justice(S22('itaAccrual'))]);
    ok(!!table && md5(table) === R.hkTaxTable.md5, 'live step-22 source irdPam61 is the copy read 2026-12-25 (md5 ' + (table && md5(table)) + ')');
    ok(!!act && md5(act) === P.md5Act, 'live archived Alberta Corporate Tax Act is the copy read 2026-12-25 (md5 ' + (act && md5(act)) + ')');
    rk.forEach((k, i) => { const b = text22(bodies[i]), miss = Object.values(R[k].quotes).concat(rules[k]).filter(q => !b.includes(flat(q))); ok(b.length > 500 && !miss.length, 'live step-22 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
    { const miss = Object.values(R.hkTaxLaw.quotes).filter(q => !law.body.includes(flat(q))); ok(!!law.id && !miss.length, 'live HKLII Cap. 112 (version ' + law.id + ', read ' + R.hkTaxLaw.version + ') still says it' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); ok(!!cite, 'live step-22 source hkCap112 (e-Legislation) answers'); }
    [['caTaxPolicy', ita], ['caTaxAccrual', acc]].forEach(([k, j]) => { const b = flat(j.body), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))); ok((j.st === 200 || j.st === 403) && !miss.length, 'live Income Tax Act ' + R[k].src + ' (page ' + j.st + ', XML current to ' + j.current + ') still says it' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  });
  // step 23: moving with a policy. Bowtie's provisions and the archived Alberta regulation pinned by md5 (the VHIS template is pinned in step 18);
  // pages and the Income Tax Act (Justice Canada XML) re-read for the quoted words and numbers.
  job(async () => {
    const R = D.REAL_DATA, S23 = id => D.DISSECTIONS.find(x => x.id === 'moving-with-a-policy').sources.find(x => x.id === id).url;
    const curl23 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '40', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ');
    const text23 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
    const n = v => v.toLocaleString('en-US'), H = R.hkMoveHa;
    const rules = { hkMoveSun: ['overseas offices in Canada'], hkMoveBt: ['May 28, 2022'], hkMoveMpf: [], hkMoveHa: ['$' + n(H.nepDay) + ' per day', '$' + n(H.nepAe) + ' per attendance', '$' + n(R.hkPubFees.bedDay) + ' per day', 'under ' + H.childUnder + ' years of age'], abMoveIn: [], abMoveElig: [], abMoveAway: [R.abMoveAway.workMonths + ' months'], abMoveOut: [],
      caMoveArrive: [], caMoveForeign: ['$' + n(R.caMoveForeign.over), 'its fair market value at the time he or she first became resident in Canada'], caMoveLeave: ['$' + n(R.caMoveLeave.over)], caMovePm: ['Coverage outside of Canada'] };
    const rk = Object.keys(rules), [prov, reg, bodies, mv, nr] = await Promise.all([curl23(S23('btTermProv')), curl23(R.abMoveReg.archived), Promise.all(rk.map(k => readPage(S23(R[k].src), u => curl23(u)))), justice(S23('itaMove')), justice(S23('itaNonres'))]);
    ok(!!prov && md5(prov) === R.hkMoveBtProv.md5, 'live step-23 source btTermProv is the copy read 2026-12-25 (md5 ' + (prov && md5(prov)) + ')');
    ok(!!reg && md5(reg) === R.abMoveReg.md5, 'live archived Alberta Health Care Insurance Regulation is the copy read 2026-12-25 (md5 ' + (reg && md5(reg)) + ')');
    rk.forEach((k, i) => { if (skipRefused(bodies[i], 'live step-23 page ' + R[k].src)) return; const b = text23(bodies[i]), miss = Object.values(R[k].quotes).concat(rules[k]).filter(q => !b.includes(flat(q))); ok(b.length > 500 && !miss.length, 'live step-23 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
    [['caMoveLaw', mv, ['during the 120-month period', 'for more than ' + R.caMoveLaw.months + ' months']], ['caMoveNonres', nr, []]].forEach(([k, j, more]) => { const b = flat(j.body), miss = Object.values(R[k].quotes).concat(more).filter(q => !b.includes(flat(q))); ok((j.st === 200 || j.st === 403) && !miss.length, 'live Income Tax Act ' + R[k].src + ' (page ' + j.st + ', XML current to ' + j.current + ') still says it' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  });
  // step 24: when parents grow old. Four PDFs pinned by md5 (the VHIS template and the allowance pamphlet are pinned in steps 18 and 21); pages re-read:
  // a changed rule fails, a changed yearly or quarterly amount prints a NOTE. The care home directory is counted again, whole.
  job(async () => {
    const R = D.REAL_DATA, S24 = id => D.DISSECTIONS.find(x => x.id === 'when-parents-grow-old').sources.find(x => x.id === id).url;
    const curl24 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '40', u], { encoding: 'buffer', maxBuffer: 32e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const text24 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
    const n = v => v.toLocaleString('en-US'), c = v => '$' + (Number.isInteger(v) ? n(v) : v.toLocaleString('en-US', { minimumFractionDigits: 2 }));
    const G = R.hkOldDir, X = R.hkOldLimit, F = R.abOldFee, B = R.abOldBenefit, O = R.caOldOas, T = R.caOldTerm, V = R.hkOldVoucher;
    const pins = ['hkOldRules', 'hkOldPrice', 'hkOldWait', 'hkOldCopay'];
    const rules = { hkOldLife: [], hkOldAmt: ['Old Age Living Allowance'], hkOldLimit: ['Asset Limit'], hkOldWaiver: [], hkOldVoucher: ['annual voucher amount of $' + n(V.year), 'increased to $' + n(V.max), 'from 70 to ' + V.age], hkOldHome: [], hkOldCare: ['up to ' + R.hkOldCare.topUpPct + '%'],
      abOldCover: [R.abOldCover.copayPct + '% to a maximum of'], abOldFee: ['Private room'], abOldBenefit: ['up to ' + B.backMonths + ' months'], caOldOas: ['at least ' + O.minYears + ' years, but less than ' + O.fullYears + ' years'], caOldTerm: ['18-' + T.issueTo, 'until age ' + T.renewTo, 'nearest to age ' + T.convertTo], caOldLtc: ['Sun Life', 'starting at age ' + R.caOldLtc.fromAge] };
    const amounts = { hkOldAmt: [n(R.hkOldAmt.oaa), n(R.hkOldAmt.oala)], hkOldLimit: [X.single.income, X.single.assets, X.couple.income, X.couple.assets].map(n), hkOldHome: [R.hkOldHome.low, R.hkOldHome.high, R.hkOldHome.bought].map(c), hkOldCare: [c(R.hkOldCare.care), c(R.hkOldCare.nursing)],
      abOldCover: [c(R.abOldCover.copayMax)], abOldFee: [F.shared, F.priv, F.suite, F.left].map(c), abOldBenefit: [B.single, B.couple, B.home, B.care].map(c), caOldOas: [O.oas65, O.oas75, O.gis, O.gisIncome].map(c) };
    const dirPage = async i => { const b = text24(await curl24(S24('swdDir') + '?page=' + i)); return { total: Number((b.match(/out of (\d+)/) || [])[1]), fees: [...b.matchAll(/Monthly Basic Fee: ?(-|\$[\d,]+(?: - \$[\d,]+)?)/g)].map(m => (m[1].match(/[\d,]+/g) || []).map(x => Number(x.replace(/,/g, '')))) }; };
    const directory = async () => { const first = await dirPage(0), pages = [first], last = Math.ceil((first.total || 0) / 10); let next = 1; await Promise.all(Array.from({ length: 8 }, async () => { while (next < last) { const i = next++; pages[i] = await dirPage(i); } })); return { total: first.total, fees: pages.flatMap(p => p.fees) }; };
    const rk = Object.keys(rules), [pdfs, bodies, dir] = await Promise.all([Promise.all(pins.map(k => curl24(S24(R[k].src)))), Promise.all(rk.map(k => readPage(S24(R[k].src), u => curl24(u)))), directory()]);
    pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-24 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
    rk.forEach((k, i) => {
      if (skipRefused(bodies[i], 'live step-24 page ' + R[k].src)) return;
      const b = text24(bodies[i]), miss = Object.values(R[k].quotes || {}).concat(rules[k]).filter(q => !b.includes(flat(q)));
      ok(b.length > 300 && !miss.length, 'live step-24 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
      const old = (amounts[k] || []).filter(x => !b.includes(x)); if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    });
    const priced = dir.fees.filter(f => f.length && f[f.length - 1] > 0), median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    const lo = median(priced.map(f => f[0])), hi = median(priced.map(f => f[f.length - 1])), near = (a, b) => Math.abs(a / b - 1) <= 0.1;
    ok(dir.total > 0 && dir.fees.length === dir.total && near(lo, G.lowMedian) && near(hi, G.highMedian), 'live care home directory: every home counted (' + dir.fees.length + ' of ' + dir.total + ', read ' + G.homes + '), median fees ' + lo + ' to ' + hi + ' within a tenth of the block (' + G.lowMedian + ' to ' + G.highMedian + ')');
  });
  // step 25: cover for a child. Two PDFs pinned by md5 (the VHIS template and Bowtie's price table are pinned in steps 18 and 24); the child's side of both life
  // tables re-read; pages re-read: a changed rule fails, a changed yearly amount prints a NOTE.
  job(async () => {
    const R = D.REAL_DATA, S25 = id => D.DISSECTIONS.find(x => x.id === 'cover-for-a-child').sources.find(x => x.id === id).url;
    const curl25 = (u, more = []) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '60', ...more, u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const text25 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
    const c = v => '$' + v.toLocaleString('en-US'), G = R.caKidGrant, H = R.abKidHealth, C = R.caKidCcb, B = R.abKidBenefit, json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
    const pins = ['hkKidCi', 'hkKidEdu'];
    const rules = { hkKidClinic: ['from birth to ' + R.hkKidClinic.toAge + ' years'], hkKidStudent: [], hkKidDental: [], hkKidFee: ['2026/27 ' + c(R.hkKidFee.y2026), '2027/28 ' + c(R.hkKidFee.y2027)], abKidEyes: ['children ' + R.abKidEyes.toAge + ' years old and younger'], abKidHealth: ['up to ' + H.toAge + ' years of age'], caKidDental: [], caKidCcb: ['6 to 17 years of age'], abKidBenefit: [],
      caKidGrant: ['up to ' + G.pct + '% of the first ' + c(G.onFirst), c(G.life) + ' maximum per eligible child', c(G.bond) + ' maximum per eligible child'], caKidResp: [c(R.caKidResp.life) + ' per beneficiary', 'up to ' + R.caKidResp.openYears + ' years to use the money'], caKidUnused: [], caKidPm: ['$10,000 of free life insurance for each of your kids'], caKidCl: ['up to ' + c(R.caKidCl.funeral)] };
    const amounts = { hkKidClinic: ['HK$' + R.hkKidClinic.nep], hkKidStudent: [String(R.hkKidStudent.nep)], hkKidDental: [String(R.hkKidDental.year), String(R.hkKidDental.nep)], abKidHealth: [H.one, H.couple2].map(c), caKidDental: [c(R.caKidDental.income)], caKidCcb: [C.young, C.older, C.full].map(c), abKidBenefit: [B.base, B.working, B.earn].map(c), caKidGrant: [c(G.bondIncome)] };
    const rk = Object.keys(rules), vec = R.abKidLife.qxVectors, [pdfs, bodies, hk, ab] = await Promise.all([Promise.all(pins.map(k => curl25(S25(R[k].src)))), Promise.all(rk.map(k => curl25(S25(R[k].src)))), curl25('https://www.censtatd.gov.hk/api/get.php?id=115-01021&lang=en&full_series=1'),
      curl25('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', ['-H', 'Content-Type: application/json', '-d', JSON.stringify([vec.m, vec.f].map(v => ({ vectorId: v, latestN: 6 })))])]);
    pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-25 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
    const ds = (json(hk) || {}).dataSet || [], sc = json(ab) || [];
    ['m', 'f'].forEach(s => {
      const h = (ds.find(x => x.period === R.hkLife.period && x.SEX === s.toUpperCase() && x.sv === 'QX' && x.AGEDesc === String(R.kidAge)) || {}).figure;
      const a = ((((sc.find(x => x.object && x.object.vectorId === vec[s]) || {}).object || {}).vectorDataPoint || []).find(p => p.refPer === '2022-01-01') || {}).value;
      ok(h === R.hkKidLife.qx[s] && a === R.abKidLife.qx[s], 'live life tables, age ' + R.kidAge + ' ' + s + ' == pack (Hong Kong ' + h + ', Alberta ' + a + ')');
    });
    rk.forEach((k, i) => {
      const b = text25(bodies[i]), miss = Object.values(R[k].quotes || {}).concat(rules[k]).filter(q => !b.includes(flat(q)));
      ok(b.length > 300 && !miss.length, 'live step-25 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
      const old = (amounts[k] || []).filter(x => !b.includes(x)); if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    });
  });
  // step 26: when a marriage ends. PDFs pinned by md5 (the Insurance Act and the staff handbook keep their owners' pins); four ordinances re-read through
  // HKLII, two federal texts through Justice Canada's XML, both divorce tables and the pages re-read; a newer year of divorces prints a NOTE.
  job(async () => {
    const R = D.REAL_DATA, S26 = id => D.DISSECTIONS.find(x => x.id === 'when-a-marriage-ends').sources.find(x => x.id === id).url;
    const curl26 = (u, more = []) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '60', ...more, u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const text26 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '', json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
    const H = R.hkSplitCount, A = R.abSplitCount, C = R.caSplitCredit;
    const pins = [['hsbcSplit', S26('hsbcSplit'), R.hkSplitHsbc.md5], ['abWsa (archived copy)', R.abSplitWill.archived, R.abSplitWill.md5], ['abFpa (archived copy)', R.abSplitProp.archived, R.abSplitProp.md5], ['abActBenef (archived copy)', R.abKeep.archived, R.abKeep.md5], ['abGovPlan', S26('abGovPlan'), R.abGov.md5]];
    const caps = ['hkSplitTrust', 'hkSplitWill', 'hkSplitCourt', 'hkSplitMpf'];
    const law26 = async c => { const v = json(await curl26('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)); if (!v || !v.length) return { id: null, body: '' }; const t = json(await curl26('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)) || []; return { id: v[0].id, body: flat(t.map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) }; };
    const JL = 'https://raw.githubusercontent.com/justicecanada/laws-lois-xml/main/eng/', fed = [['caSplitSupport', JL + 'acts/D-3.4.xml'], ['caSplitChild', JL + 'regulations/SOR-97-175.xml']];
    const rules = { hkSplitReply: [], hkSplitBowtie: [], abSplitHealth: ['but not both'], caSplitCredit: ['at least ' + C.liveMonths + ' consecutive months', 'living apart for at least ' + C.apartMonths + ' consecutive months', 'within ' + C.deathMonths + ' months of the date of death', 'British Columbia and Alberta that have a provincial law allowing couples to agree not to split'], caSplitSurv: ['January ' + R.caSplitSurv.from + ' or later'], caSplitStatus: ['separated for more than ' + R.caSplitStatus.days + ' days'], caSplitPm: [] }, rk = Object.keys(rules);
    const [pdfs, laws, cites, xmls, fcites, bodies, hk, ab] = await Promise.all([Promise.all(pins.map(p => curl26(p[1]))), Promise.all(caps.map(k => law26(R[k].cap))), Promise.all(caps.map(k => curl26(S26(R[k].src)))), Promise.all(fed.map(f => curl26(f[1]))),
      Promise.all(fed.map(f => fetch(S26(R[f[0]].src), { headers: { 'User-Agent': 'Mozilla/5.0' } }).then(r => r.status, () => 0))), Promise.all(rk.map(k => readPage(S26(R[k].src), u => curl26(u)))), curl26('https://www.censtatd.gov.hk/api/get.php?id=115-92001&lang=en&full_series=1'),
      curl26('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', ['-H', 'Content-Type: application/json', '-d', JSON.stringify([{ vectorId: A.vector, latestN: 6 }])])]);
    pins.forEach(([id, , want], i) => ok(!!pdfs[i] && md5(pdfs[i]) === want, 'live step-26 source ' + id + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
    caps.forEach((k, i) => { const miss = Object.values(R[k].quotes).filter(q => !laws[i].body.includes(flat(q))); ok(laws[i].body.length > 500 && !miss.length && !!cites[i], 'live HKLII Cap. ' + R[k].cap + ' (version ' + laws[i].id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
    ok(!/insurance/i.test(laws[1].body + laws[2].body) && laws[1].body && laws[2].body, 'live Cap. 30 and Cap. 192 still do not name insurance, as the figures say');
    fed.forEach(([k], i) => { const b = text26(xmls[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))); ok(b.length > 500 && !miss.length && [200, 403].includes(fcites[i]), 'live Justice Canada text of ' + R[k].src + ' still says it (cited page ' + fcites[i] + ')' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
    ok(!!xmls[0] && !/insur/i.test(text26(xmls[0])), 'live Divorce Act still does not mention insurance, as the figure says');
    rk.forEach((k, i) => { if (skipRefused(bodies[i], 'live step-26 page ' + R[k].src)) return; const b = text26(bodies[i]), miss = Object.values(R[k].quotes).concat(rules[k]).filter(q => !b.includes(flat(q))); ok(b.length > 500 && !miss.length, 'live step-26 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
    const ds = ((json(hk) || {}).dataSet || []).filter(x => x.TYPE_DIVDesc === 'Divorce decrees'), dec = y => (ds.find(x => x.period === String(y)) || {}).figure;
    ok(dec(H.year) === H.decrees && dec(H.wasYear) === H.was, 'live C&SD 115-92001 divorce decrees ' + H.wasYear + ', ' + H.year + ' == pack: ' + dec(H.wasYear) + ', ' + dec(H.year));
    const pts = ((((json(ab) || [])[0] || {}).object || {}).vectorDataPoint || []), div = y => (pts.find(p => p.refPer === y + '-01-01') || {}).value;
    ok(div(A.year) === A.divorces && div(A.wasYear) === A.was, 'live Statistics Canada 39-10-0051-01 Alberta divorces ' + A.wasYear + ', ' + A.year + ' == pack: ' + div(A.wasYear) + ', ' + div(A.year));
    if (ds.some(x => +x.period > H.year) || pts.some(p => p.refPer > A.year + '-01-01')) console.log('NOTE: a newer year of divorces is out: re-read hkSplitCount / abSplitCount');
  });
  // step 27: when you work for yourself. Two PDFs pinned by md5; both counts and the pages re-read. A quoted word that is gone fails; a yearly amount that is
  // gone, or a newer year of either count, prints a NOTE to re-read the block (EI, CPP and WCB amounts move each January).
  job(async () => {
    const R = D.REAL_DATA, S27 = id => D.DISSECTIONS.find(x => x.id === 'when-you-work-for-yourself').sources.find(x => x.id === id).url, n = v => v.toLocaleString('en-US');
    const curl27 = (u, more = []) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '60', ...more, u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const text27 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '', json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
    const H = R.hkOwnCount, A = R.abOwnCount, M = R.hkOwnMpf, W = R.abOwnWcb, E = R.caOwnEi, T = R.caOwnEiRate, C = R.caOwnCpp, Q = R.caOwnEiCount, V = R.caOwnCover;
    const amounts = { hkOwnStatus: [], hkOwnPlatform: [], hkOwnEnrol: [], hkOwnMpf: [M.pct + '% of their relevant income', '$' + n(M.minMonth) + ' per month', '$' + n(M.maxMonth) + ' per month'], hkOwnMsig: [], caOwnCover: [V.dentalPct + '%', V.disabilityPct + '%', V.selfMillions + ' million Canadians were self-employed'],
      abOwnWcb: ['For ' + W.year + ', $' + n(W.min), '$' + n(W.max), '$' + W.premium], caOwnEi: ['$' + n(E.earned), 'December 31, ' + E.earnedYear, 'more than ' + E.dropPct + '%'], caOwnEiOut: ['within ' + R.caOwnEiOut.days + ' days'], caOwnEiRate: ['$' + T.per100 + ' per $100', '$' + n(T.max), 'For ' + T.year + ', the minimum amount of self-employed earnings is $' + n(T.earned)],
      caOwnEiCount: [n(Q.registered), n(Q.joined)], caOwnCpp: ['$' + n(C.ceiling), '$' + n(C.max) + '.00'], caOwnDis: [R.caOwnDis.lowPct + '% and ' + R.caOwnDis.highPct + '%'], caOwnPa: [], caOwnCl: [] }, ks = Object.keys(amounts);
    const pins = ['hkOwnInjury', 'abOwnWcbPay'];
    const [pdfs, bodies, hk, ab] = await Promise.all([Promise.all(pins.map(k => curl27(S27(R[k].src)))), Promise.all(ks.map(k => curl27(S27(R[k].src)))), curl27('https://www.censtatd.gov.hk/api/get.php?id=210-06303A&lang=en&full_series=1'),
      curl27('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', ['-H', 'Content-Type: application/json', '-d', JSON.stringify([{ vectorId: A.vector, latestN: 4 }, { vectorId: A.allVector, latestN: 4 }])])]);
    pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-27 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
    ks.forEach((k, i) => {
      const b = text27(bodies[i]), miss = Object.values(R[k].quotes || {}).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(flat(q)));
      ok(b.length > 500 && !miss.length, 'live step-27 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
      if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    });
    const rows = ((json(hk) || {}).dataSet || []).filter(x => x.freq === 'Y' && x.AGE === '' && x.SEX === '' && /^No\./.test(x.svDesc)), hv = (y, who) => { const x = rows.find(r => r.period === String(y) && r.EMACTDesc === who); return x && Math.round(x.figure * 1000); };
    ok(hv(H.year, 'Self-employed') === H.self && hv(H.year, 'Total') === H.all && hv(H.wasYear, 'Self-employed') === H.was, 'live C&SD 210-06303A self-employed ' + H.wasYear + ', ' + H.year + ' == pack: ' + hv(H.wasYear, 'Self-employed') + ', ' + hv(H.year, 'Self-employed'));
    const series = v => ((((json(ab) || []).find(x => x.object && x.object.vectorId === v) || {}).object || {}).vectorDataPoint || []), av = v => { const p = series(v).find(x => x.refPer === A.year + '-01-01'); return p && Math.round(p.value * 1000); };
    ok(av(A.vector) === A.self && av(A.allVector) === A.all, 'live Statistics Canada 14-10-0027-01 Alberta self-employed ' + A.year + ' == pack: ' + av(A.vector) + ' of ' + av(A.allVector));
    if (rows.some(r => +r.period > H.year) || series(A.vector).some(p => p.refPer > A.year + '-01-01')) console.log('NOTE: a newer year of self-employment is out: re-read hkOwnCount / abOwnCount');
  });
  // step 28: when you take a mortgage. Three PDFs pinned by md5; Alberta's census count, Cap. 10 s. 64 (HKLII) and the pages re-read. A quoted word that is
  // gone fails; a quoted amount that is gone, or a newer version of Cap. 10, prints a NOTE to re-read the block.
  job(async () => {
    const R = D.REAL_DATA, S28 = id => D.DISSECTIONS.find(x => x.id === 'when-you-take-a-mortgage').sources.find(x => x.id === id).url;
    const curl28 = (u, more = []) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/www\.canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '60', ...more, u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const text28 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '', json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
    const amounts = { hkMortMip: ['standardised at ' + R.hkMortMip.maxLtvPct + '%'], hkMortBank: ['up to ' + R.hkMortBank.months + ' months'], hkMortPlan: ['interest rate of ' + R.hkMortPlan.assumedPct + '%', 'Age ' + R.hkMortPlan.from + ' to ' + R.hkMortPlan.to], caMortMli: ['less than ' + R.caMortMli.downPct + '%'], caMortOpt: [], caMortHealth: [], caMortTied: [], caMortRelief: [], abMortEstate: [] }, ks = Object.keys(amounts);
    const pins = ['hkMortCount', 'hkMortCode', 'caMortTd'], A = R.abMortCount, hklii = async () => { const v = json(await curl28('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + R.hkMortLaw.cap)); const t = v && v[0] && json(await curl28('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? flat(t.map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) : '' }; };
    const [pdfs, bodies, law, ab] = await Promise.all([Promise.all(pins.map(k => curl28(S28(R[k].src)))), Promise.all(ks.map(k => curl28(S28(R[k].src)))), hklii(),
      curl28('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods', ['-H', 'Content-Type: application/json', '-d', JSON.stringify(Object.values(A.coords).map(coordinate => ({ productId: A.product, coordinate, latestN: 1 })))])]);
    pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-28 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
    ks.forEach((k, i) => {
      const b = text28(bodies[i]), miss = Object.values(R[k].quotes || {}).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(flat(q)));
      ok(b.length > 500 && !miss.length, 'live step-28 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
      if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    });
    ok(law.body.includes(R.hkMortLaw.quotes.flat), 'live HKLII Cap. 10 (version ' + law.id + ') still says a mortgaged flat carries its own charge (s. 64)');
    if (law.id && law.id !== R.hkMortLaw.version) console.log('NOTE: Cap. 10 has a newer version (' + law.id + '): re-read s. 64 and hkMortLaw');
    const val = c => { const x = (json(ab) || []).find(o => o.object && o.object.coordinate === c), p = x && x.object.vectorDataPoint[0]; return p && p.value; };
    ok(val(A.coords.withLoan) === A.withLoan && val(A.coords.owners) === A.owners, 'live Statistics Canada 98-10-0255-01 Alberta owners with a mortgage == pack: ' + val(A.coords.withLoan) + ' of ' + val(A.coords.owners));
  });
  // bridges: the sibling anchors the Space links to must exist on the live sibling sites
  job(async () => {
  const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' }); if (r.ok) return await r.text(); } catch (e) {} } return ''; };
  for (const b of require('./space.js').BRIDGES) {
    const body = await get(b.url.split('#')[0]);
    let found = body.includes('id="' + b.anchor + '"');
    if (!found && b.anchor === 'hall-si') { // OpenHealth renders its halls from cards.js
      const cards = await get('https://openhealth.dawnstudio.app/cards.js');
      found = body.includes('href="#hall-si"') && /id: 'si'/.test(cards) && /id="hall-' \+ h\.id/.test(cards);
    }
    ok(found, 'live bridge ' + b.id + ': #' + b.anchor + ' exists at ' + b.url);
  }
  });
  // step 29: when you stop working. Both labour-force counts and every page with its own block re-read; the reused PDFs and pages (AIA, VHIS, Bowtie, the
  // Alberta staff plan, PolicyMe, SWD, OAS amounts, Coverage for Seniors) are re-read by their owners' steps. A quoted word that is gone fails; an amount
  // that is gone, or a newer year, prints a NOTE.
  job(async () => {
    const R = D.REAL_DATA, S29 = id => D.DISSECTIONS.find(x => x.id === 'when-you-stop-working').sources.find(x => x.id === id).url;
    const curl29 = (u, more = []) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/www\.canada\.ca/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '60', ...more, u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const text29 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '', json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
    const n = v => '$' + v.toLocaleString('en-US'), c = v => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2 }), W = R.caStopCpp, O = R.caStopOas, Y = R.hkStopAnnuity, H = R.hkStopCount, A = R.abStopCount;
    const amounts = { hkStopMpf: ['reach the age of ' + R.hkStopMpf.age], hkStopEarly: ['at least ' + R.hkStopEarly.age + ' years old'], hkStopLsp: ['not less than ' + R.hkStopLsp.years + ' years', 'within ' + R.hkStopLsp.days + ' days'], hkStopAnnuity: ['aged ' + Y.age + ' or above', Y.backPct + '% of premiums paid', Y.min.toLocaleString('en-US'), Y.max.toLocaleString('en-US')],
      caStopCpp: ['decrease by ' + W.downPct + '%', 'maximum reduction of ' + W.downMax + '%', 'increase by ' + W.upPct + '%', 'up to ' + W.upMax + '% at age ' + W.to], caStopPay: [c(R.caStopPay.avg), c(R.caStopPay.max)], caStopWork: ['under age ' + R.caStopWork.age], caStopOas: ['increase by ' + O.upPct + '%', 'up to ' + O.upMax + '% at age ' + O.to, n(O.taxOver) + ' in ' + O.taxYear], abStopDrug: [c(R.abStopDrug.single), c(R.abStopDrug.family), 'under ' + R.abStopDrug.under + ' years of age', 'within ' + R.abStopDrug.days + ' days'], caStopLife: [] }, ks = Object.keys(amounts);
    const [bodies, hk, ab] = await Promise.all([Promise.all(ks.map(k => curl29(S29(R[k].src)))), curl29('https://www.censtatd.gov.hk/api/get.php?id=210-06201&lang=en&full_series=1'),
      curl29('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods', ['-H', 'Content-Type: application/json', '-d', JSON.stringify(Object.values(A.coords).map(coordinate => ({ productId: A.product, coordinate, latestN: 16 })))])]);
    ks.forEach((k, i) => {
      const b = text29(bodies[i]), miss = Object.values(R[k].quotes || {}).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(flat(q)));
      ok(b.length > 500 && !miss.length, 'live step-29 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
      if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    });
    const rows = ((json(hk) || {}).dataSet || []).filter(x => x.freq === 'Y' && x.AGE === '65_and_over' && x.SEX === ''), hv = (y, sv) => (rows.find(x => x.period === String(y) && x.sv === sv) || {}).figure;
    ok(Math.round(hv(H.year, 'LF') * 1000) === H.force && hv(H.year, 'LFPR') === H.pct && Math.round(hv(H.wasYear, 'LF') * 1000) === H.was && hv(H.wasYear, 'LFPR') === H.wasPct, 'live C&SD 210-06201 labour force 65+ ' + H.wasYear + ', ' + H.year + ' == pack: ' + hv(H.wasYear, 'LF') + ', ' + hv(H.year, 'LF') + ' thousand');
    const pts = co => { const x = (json(ab) || []).find(o => o.object && o.object.coordinate === co); return x ? x.object.vectorDataPoint : []; }, av = (co, y) => (pts(co).find(p => p.refPer === y + '-01-01') || {}).value;
    ok(Math.round(av(A.coords.force, A.year) * 1000) === A.force && av(A.coords.pct, A.year) === A.pct && Math.round(av(A.coords.force, A.wasYear) * 1000) === A.was && av(A.coords.pct, A.wasYear) === A.wasPct, 'live Statistics Canada 14-10-0327-01 Alberta labour force 65+ ' + A.wasYear + ', ' + A.year + ' == pack: ' + av(A.coords.force, A.wasYear) + ', ' + av(A.coords.force, A.year) + ' thousand');
    if (rows.some(x => +x.period > H.year) || pts(A.coords.force).some(p => p.refPer > A.year + '-01-01')) console.log('NOTE: a newer year of the labour force at 65 and over is out: re-read hkStopCount / abStopCount');
  });
  // step 30: when you already have an illness. Three PDFs pinned by md5 (the VHIS template and the Alberta Act keep their owners' pins); Alberta's counts,
  // Cap. 487 s. 52 (HKLII), the Genetic Non-Discrimination Act (Justice Canada XML) and the pages re-read. A quoted word that is gone fails; an amount that
  // is gone, or a newer year or version, prints a NOTE.
  job(async () => {
    const R = D.REAL_DATA, S30 = id => D.DISSECTIONS.find(x => x.id === 'when-you-already-have-an-illness').sources.find(x => x.id === id).url;
    const curl30 = (u, more = []) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '-A', 'Mozilla/5.0', '--retry', '2', '-m', '60', ...more, u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const text30 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '', json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
    const A = R.abIllCount, L30 = R.hkIllLaw, P = R.caIllPm, n = v => '$' + v.toLocaleString('en-US'), pins = ['hkIllCount', 'hkIllPool', 'hkIllYf'];
    const amounts = { hkIllGene: ['HKD$' + R.hkIllGene.lifeOver / 1e6 + 'M', 'HKD$' + R.hkIllGene.ciOver / 1e6 + 'M'], abIllDrug: [], caIllPm: [n(P.min), n(P.max), n(P.maxOver70)] }, ks = Object.keys(amounts);
    const hklii = async () => { const v = json(await curl30('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + L30.cap)), t = v && v[0] && json(await curl30('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? flat(t.map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) : '' }; };
    const [pdfs, bodies, law, act, ab] = await Promise.all([Promise.all(pins.map(k => curl30(S30(R[k].src)))), Promise.all(ks.map(k => curl30(S30(R[k].src)))), hklii(), justice(S30('gnda')),
      curl30('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods', ['-H', 'Content-Type: application/json', '-d', JSON.stringify(Object.values(A.coords).map(coordinate => ({ productId: A.product, coordinate, latestN: 3 })))])]);
    pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-30 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
    ks.forEach((k, i) => {
      const b = text30(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
      ok(b.length > 500 && !miss.length, 'live step-30 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
      if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    });
    ok(law.body.includes(L30.quotes.data), 'live HKLII Cap. 487 (version ' + law.id + ') still says when insurance may treat someone differently (s. 52)');
    if (law.id && law.id !== L30.version) console.log('NOTE: Cap. 487 has a newer version (' + law.id + '): re-read s. 52 and hkIllLaw');
    const C = R.caIllGene, g = flat(act.body);
    ok([200, 403].includes(act.st) && Object.values(C.quotes).every(q => g.includes(q)) && g.includes(n(C.fine)) && /not exceeding five years/.test(g), 'live Genetic Non-Discrimination Act (Justice Canada XML, current to ' + act.current + ') still says its bans and its penalty; the page answers ' + act.st);
    const pts = co => { const x = (json(ab) || []).find(o => o.object && o.object.coordinate === co); return x ? x.object.vectorDataPoint : []; }, av = k => (pts(A.coords[k]).find(p => p.refPer === A.year + '-01-01') || {}).value;
    ok(['bp', 'bpPct', 'dm', 'dmPct'].every(k => av(k) === A[k]), 'live Statistics Canada 13-10-0905-01 Alberta high blood pressure and diabetes ' + A.year + ' == pack: ' + ['bp', 'bpPct', 'dm', 'dmPct'].map(av).join(', '));
    if (pts(A.coords.bp).some(p => p.refPer > A.year + '-01-01')) console.log('NOTE: a newer year of Alberta’s health indicators is out: re-read abIllCount');
  });
  // step 31: when a claim is refused. The insurers' code pinned by md5 (the VHIS template, the Alberta Act, AR 128/2001 and the two annual reports keep
  // their owners' pins, Cap. 347 step 19's re-read); the bureau, court, Alberta and OLHI pages re-read. A quoted word that is gone fails; an amount that
  // is gone prints a NOTE. icb.org.hk answers 406 to the user agent "Mozilla/5.0", so it is read with curl's own.
  job(async () => {
    const R = D.REAL_DATA, S31 = id => D.DISSECTIONS.find(x => x.id === 'when-a-claim-is-refused').sources.find(x => x.id === id).url;
    const curl31 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', ...(/icb\.org\.hk/.test(u) ? [] : ['-A', 'Mozilla/5.0']), '--retry', '2', '-m', '60', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
    const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const text31 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '', n = v => '$' + v.toLocaleString('en-US');
    const B = R.hkDenyIcb, S = R.hkDenySct, T = R.hkDenyDc, P = R.caDenyOlhi, C = R.abDenyCourt;
    const amounts = { hkDenyIcb: ['HK' + n(B.limit), 'within ' + B.months + ' months', 'about ' + B.takes.join(' to ') + ' months', 'group insurance'], hkDenyPanel: [], hkDenySct: ['not exceeding ' + n(S.limit)], hkDenyDc: ['over ' + n(T.over) + ' but not more than $' + T.upToM + ' million'],
      abDenyRoute: [], caDenyOlhi: ['within ' + P.days + ' days', 'in ' + P.officerDays + ' days'], caDenyFaq: [], abDenyCourt: ['up to ' + n(C.limit), n(C.fees[0]) + ' for Civil Claims up to and including ' + n(C.feeStep), n(C.fees[1]) + ' for Civil Claims over ' + n(C.feeStep)] }, ks = Object.keys(amounts);
    const [code, bodies] = await Promise.all([curl31(S31('hkfiCode')), Promise.all(ks.map(k => curl31(S31(R[k].src))))]);
    ok(!!code && md5(code) === R.hkDenyCode.md5, 'live step-31 source hkfiCode is the copy read 2026-12-25 (md5 ' + (code && md5(code)) + ')');
    ks.forEach((k, i) => {
      const b = text31(bodies[i]), miss = Object.values(R[k].quotes || {}).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
      ok(b.length > 500 && !miss.length, 'live step-31 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
      if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    });
  });
  // step 32: reading a policy before you sign. The four PDFs keep their owners' pins (steps 17, 18 and 31); the IFEC and FCAC pages are re-read here.
  job(live32);
  // step 33: checking your cover each year. The three PDFs keep their owners' pins (steps 18 and 31); the IFEC and FCAC pages are re-read here.
  job(live33);
  // step 34: who you are buying from. Its own two notices are pinned; the Alberta Act and AR 128/2001 keep their owners' pins (steps 17 and 18).
  job(live34);
  // step 35: what the insurer can know about you. Three archived documents and MIB's guide are pinned; the pages, Cap. 486 and PIPEDA are re-read.
  job(live35);
  // step 36: when two policies cover the same bill. Three new PDFs are pinned; the VHIS template, the Insurance Act and the staff handbook keep their owners' pins; the pages are re-read.
  job(live36);
  // step 37: when a baby is coming. Four new PDFs are pinned; the VHIS papers and the staff handbook keep their owners' pins; the pages are re-read.
  job(live37);
  // step 38: when you are off sick for a long time. Five new PDFs are pinned; the work-injury guide and the staff handbook keep their owners' pins; the pages are re-read.
  job(live38);
  // step 39: when you can no longer decide for yourself. Four PDFs are pinned (two Acts through their archived copies); three Hong Kong laws and the pages are re-read.
  job(live39);
  // step 40: when you employ someone at home. Six PDFs are pinned (the Alberta regulation through its archived copy); one Hong Kong law and the pages are re-read.
  job(live40);
  // step 41: when you rent your home. Five PDFs are pinned (the tenancies Act through its archived copy); two Hong Kong laws and the pages are re-read.
  job(live41);
  // step 42: when you drive. Eight PDFs are pinned (two Alberta Acts through archived copies); two Hong Kong laws are read through HKLII; seven pages are searched for their words. A new amount on a page is a NOTE.
  job(live42);
  // step 43: when you travel. Three policies are pinned; seven pages are searched for their words. A new amount on a page is a NOTE.
  job(live43);
  // step 44: when disaster hits your home. Seven PDFs are pinned; six pages are searched for their words. A new amount on a page is a NOTE.
  job(live44);
  // step 45: when you own a flat in a shared building. Seven PDFs are pinned (the Condominium Property Act through its archived copy); two Hong Kong laws are read through HKLII; five pages are searched for their words. A new amount on a page is a NOTE.
  job(live45);
  // step 46: when you rent out your home. Nine PDFs are pinned (the Insurance Act and the Residential Tenancies Act through their archived copies); three Hong Kong laws are read through HKLII; five pages are searched for their words. A new amount on a page is a NOTE.
  job(live46);
  // step 47: when you renovate your home. Ten PDFs are pinned (the Consumer Protection Act and the consumer tips through their archived copies); two Hong Kong laws are read through HKLII; four pages are searched for their words. A new amount on a page is a NOTE.
  job(live47);
  // step 48: when someone else injures you. Eleven PDFs are pinned (three King’s Printer ones through their archived copies); two Hong Kong laws are read through HKLII; five pages are searched for their words. A new amount on a page is a NOTE.
  job(live48);
  // step 49: when a child studies away from home. Five PDFs are pinned; twelve pages are searched for their words. A new amount on a page is a NOTE.
  job(live49);
  // step 50: when relatives come to visit. Seven PDFs are pinned; nine pages are searched for their words. A new amount on a page is a NOTE.
  job(live50);
  // step 51: when you share a home with a partner. Nine PDFs are pinned (four in archived copies); five ordinances, eight pages and one table are re-read. A new amount is a NOTE.
  job(live51);
  // step 52: when you keep a pet. Ten PDFs are pinned (three in archived copies); four Hong Kong laws and eight pages are re-read, and three more rules are checked for not asking for insurance. A new amount is a NOTE.
  job(live52);
  // step 53: when a scam takes your money. Nine PDFs are pinned; thirteen pages are re-read. A new amount is a NOTE.
  job(live53);
  // `--live --part=1/3` runs every third block, starting with the first, so 1/3, 2/3 and 3/3 side by side are the whole suite. A part that does not exist is a FAIL, never a silent skip.
  const part = process.argv.find(a => a.startsWith('--part='));
  if (part) {
    const [, i, of] = part.match(/^--part=(\d+)\/(\d+)$/) || [], total = jobs.length;
    ok(+i >= 1 && +i <= +of && +of <= total, 'live ' + part + ' names a part that exists');
    jobs.splice(0, total, ...jobs.filter((_, k) => k % of === i - 1));
    console.log('live part ' + i + '/' + of + ': ' + jobs.length + ' of ' + total + ' blocks');
  }
  // Four at a time: the blocks share nothing but the counters. One block that throws is one FAIL; the others still run.
  const work = async () => { while (jobs.length) { const f = jobs.shift(); try { await f(); } catch (e) { ok(false, 'live: ' + e.message); } } };
  await Promise.all([work(), work(), work(), work()]);
}
async function live32() {
  const R = D.REAL_DATA, S32 = id => D.DISSECTIONS.find(x => x.id === 'reading-a-policy-before-you-sign').sources.find(x => x.id === id).url;
  // canada.ca drops HTTP/2 streams for the user agent "Mozilla/5.0", so both pages are read with curl's own
  const curl32 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '2', '-m', '40', u], { encoding: 'utf8', maxBuffer: 64e6 }, (e, out) => res(e ? '' : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ');
  const pages = { hkReadCool: ['cooling-off period is ' + R.hkReadCool.days + ' days after the delivery'], caReadFcac: [] }, ks = Object.keys(pages);
  const bodies = await Promise.all(ks.map(k => curl32(S32(R[k].src))));
  ks.forEach((k, i) => {
    const b = flat(bodies[i].replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = pages[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-32 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
}
async function live33() {
  const R = D.REAL_DATA, S33 = id => D.DISSECTIONS.find(x => x.id === 'checking-your-cover-each-year').sources.find(x => x.id === id).url;
  const curl33 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '2', '-m', '40', u], { encoding: 'utf8', maxBuffer: 64e6 }, (e, out) => res(e ? '' : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ');
  const ks = ['hkYearHabit', 'hkYearFit', 'caYearName', 'caYearFcac'], bodies = await Promise.all(ks.map(k => curl33(S33(R[k].src))));
  ks.forEach((k, i) => {
    const b = flat(bodies[i].replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q)));
    ok(b.length > 500 && !miss.length, 'live step-33 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
  });
}
async function live34() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S34 = id => D.DISSECTIONS.find(x => x.id === 'who-you-are-buying-from').sources.find(x => x.id === id).url;
  const curl34 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '2', '-m', '40', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ').replace(/ ([,.;)])/g, '$1');
  const text34 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
  const json = b => { try { return JSON.parse(b); } catch (e) { return null; } };
  const law = async () => { const v = json(await curl34('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + R.hkSellLaw.cap)), t = v && v[0] && json(await curl34('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? text34(Buffer.from(t.map(x => x.content || '').join(' '))) : '' }; };
  const ks = ['hkSellWho', 'abSellLook', 'abSellComp', 'caSellFcac'], pins = ['abSellGhost', 'abSellNames'];
  const [bodies, pdfs, cap] = await Promise.all([Promise.all(ks.map(k => curl34(S34(R[k].src)))), Promise.all(pins.map(k => curl34(S34(R[k].src)))), law()]);
  ks.forEach((k, i) => { const b = text34(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))); ok(b.length > 500 && !miss.length, 'live step-34 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  ok(!!bodies[1] && bodies[1].toString('utf8').includes(R.abSellLook.lookup), 'live Alberta Insurance Council page still links its Agent Lookup');
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-34 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  const miss = Object.values(R.hkSellLaw.quotes).filter(q => !cap.body.includes(flat(q)));
  ok(!!cap.id && !miss.length, 'live HKLII Cap. 41 (version ' + cap.id + ') still says step 34’s rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
  if (cap.id && cap.id !== R.hkCap.versions.cap41.id) console.log('NOTE: Cap. 41 has a newer version (' + cap.id + '): re-read ss. 64G, 64N, 64O, 68, 90 and hkSellLaw');
}

async function live35() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S35 = id => D.DISSECTIONS.find(x => x.id === 'what-the-insurer-can-know-about-you').sources.find(x => x.id === id).url;
  const curl35 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ').replace(/ ([,.;)])/g, '$1');
  // inline tags sit inside words on HKLII, so only block tags become a space there (`inWord` = '')
  const text35 = (b, inWord = ' ') => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, inWord)) : '';
  const json = b => { try { return JSON.parse(b); } catch (e) { return null; } };
  const law = async () => { const v = json(await curl35('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + R.hkKnowLaw.cap)), t = v && v[0] && json(await curl35('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? text35(Buffer.from(t.map(x => x.content || '').join(' ')), '') : '' }; };
  const ks = ['hkKnowFile', 'hkKnowFileGov', 'caKnowWhich', 'caKnowFind', 'caKnowMibFile', 'caKnowMibFix'], pins = ['hkKnowGuide', 'abKnowPipa', 'abKnowHia', 'caKnowMib'];
  const pinned = async () => { const out = []; for (const k of pins) out.push(await curl35(R[k].archived || S35(R[k].src))); return out; }; // one at a time: the Internet Archive refuses bursts
  const [bodies, pdfs, cap, act] = await Promise.all([Promise.all(ks.map(k => curl35(S35(R[k].src)))), pinned(), law(), curl35('https://raw.githubusercontent.com/justicecanada/laws-lois-xml/main/eng/acts/' + R.caKnowPipeda.act + '.xml')]);
  const said = (k, b, what) => { const miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))); ok(b.length > 500 && !miss.length, 'live step-35 ' + what + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); };
  ks.forEach((k, i) => said(k, text35(bodies[i]), 'page ' + R[k].src));
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-35 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  said('hkKnowLaw', cap.body, 'HKLII Cap. 486 (version ' + cap.id + ')');
  said('caKnowPipeda', text35(act), 'PIPEDA (Justice Canada XML)');
  if (cap.id && cap.id !== R.hkKnowLaw.version.id) console.log('NOTE: Cap. 486 has a newer version (' + cap.id + '): re-read ss. 18 to 28, 35G, 37, 39, 59, 66, Schedule 1 and hkKnowLaw');
}

async function live36() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S36 = id => D.DISSECTIONS.find(x => x.id === 'when-two-policies-cover-the-same-bill').sources.find(x => x.id === id).url;
  const curl36 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/\s+/g, ' ');
  const text36 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const ks = ['hkTwoCash', 'hkTwoCi', 'hkTwoClic', 'hkTwoFraud', 'caTwoCob', 'abTwoTell', 'caTwoDental', 'caTwoDentalAb', 'caTwoCi'];
  const pins = [['ccPhi', S36('ccPhi'), R.hkTwoCc.md5], ['clhiaG4', R.caTwoG4.pdf, R.caTwoG4.md5], ['abHcia (archived copy)', R.abTwoLast.archived, R.abTwoLast.md5], ['vhisTpl', S36('vhisTpl'), R.hkVhisGrace.md5], ['abGovPlan', S36('abGovPlan'), R.abGov.md5]];
  const [bodies, pdfs] = await Promise.all([Promise.all(ks.map(k => curl36(S36(R[k].src)))), Promise.all(pins.map(p => curl36(p[1])))]);
  ks.forEach((k, i) => { const b = text36(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))); ok(b.length > 500 && !miss.length, 'live step-36 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
  pins.forEach((p, i) => ok(!!pdfs[i] && md5(pdfs[i]) === p[2], 'live step-36 source ' + p[0] + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  ok(!!bodies[ks.indexOf('caTwoCob')] && bodies[ks.indexOf('caTwoCob')].includes(R.caTwoG4.pdf), 'live step-36: the trade body’s page still links the pinned Guideline G4');
  if (!text36(bodies[ks.indexOf('hkTwoClic')]).includes('sum insured for medical expenses is $10,000')) ok(false, 'live step-36: the legal information centre’s worked example changed');
}

async function live37() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S37 = id => D.DISSECTIONS.find(x => x.id === 'when-a-baby-is-coming').sources.find(x => x.id === id).url;
  // canada.ca refuses a browser user agent, so every page is read with curl's own
  const curl37 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text37 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const n = v => '$' + v.toLocaleString('en-US'), F = R.hkBabyFee, T = R.hkBabyTen, E = R.caBabyEi, L37 = R.abBabyLeave;
  const amounts = { hkBabyFee: [n(R.hkPubFees.bedDay) + ' per day', n(F.booked), n(F.unbooked)], hkBabyAnte: [], hkBabyBonus: [n(R.hkBabyBonus.first), n(R.hkBabyBonus.second), 'October 24, 2029'], hkBabyTen: [...T.premiums, ...T.natural].map(n).concat(T.waits.map(m => m + ' months')), abBabyCare: [], abBabyMidwife: [],
    caBabyEi: [n(E.standard.max) + ' a week', n(E.extended.max) + ' a week', E.mother + ' weeks of maternity benefits', E.standard.weeks + ' weeks of standard parental benefits, for a maximum of ' + E.standard.shared, E.extended.weeks + ' weeks of extended parental benefits, for a maximum of ' + E.extended.shared], caBabyEiNext: [n(R.caBabyEiNext.max)], caBabyElig: ['more than ' + R.caPubEi.dropPct + '%'],
    abBabyLeave: ['at least ' + L37.after + ' days', 'maternity leave is ' + L37.mother + ' weeks', 'parental leave is ' + L37.parent + ' weeks'], abBabyBirth: ['about ' + R.abBabyBirth.weeks + ' weeks', n(R.abBabyBirth.cert)], abBabyAdd: [], abBabyKid: ['minimum of ' + R.abBabyKid.months + ' months'] };
  const ks = Object.keys(amounts), pins = ['hkBabyLeave', 'hkBabyDad', 'hkBabyFwd', 'hkBabyCigna'];
  const [bodies, pdfs] = await Promise.all([Promise.all(ks.map(k => curl37(S37(R[k].src)))), Promise.all(pins.map(k => curl37(S37(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text37(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-37 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-37 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
}

async function live38() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S38 = id => D.DISSECTIONS.find(x => x.id === 'when-you-are-off-sick-for-a-long-time').sources.find(x => x.id === id).url;
  // canada.ca refuses a browser user agent, so every page is read with curl's own
  const curl38 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text38 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const L = R.abSickLeave, O = R.caSickOrder, G = R.abSickDir, W = R.caSickWait, A = R.caPubEiAmt;
  const amounts = { hkSickMsig: ['A ' + R.hkSickMsig.wait + '-day Waiting Period'], caSickEi: ['up to ' + A.weeks + ' weeks', A.pct + '% of your earnings up to a maximum of $' + R.caBabyEi.standard.max], caSickCert: [R.caPubEi.hours + ' insured hours', 'more than ' + R.caPubEi.dropPct + '%', 'keep it for 6 years'], caSickApply: [], caSickWait: ['about ' + W.firstDays + ' days after you apply', 'within ' + W.reviewDays + ' days'],
    abSickLeave: ['at least ' + L.after + ' days', 'up to ' + L.weeks + ' weeks', 'at least ' + L.backWeeks + ' week'], caSickOrder: ['up to ' + O.shortMonths + ' months', O.lowPct + '% to ' + O.highPct + '%', 'After ' + O.ownYears + ' years'], abSickDir: ['2 to 12 months -- ' + G.firstYear.join(' '), '6th and subsequent years -- ' + G.sixthYear.join(' ')], caSickCpp: ['up to ' + R.caSickCpp.back + ' months'] };
  const ks = Object.keys(amounts), pins = ['hkSickPay', 'hkSickEnd', 'hkSickProt', 'hkSickEoc', 'hkSickYf'];
  const [bodies, pdfs] = await Promise.all([Promise.all(ks.map(k => curl38(S38(R[k].src)))), Promise.all(pins.map(k => curl38(S38(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text38(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-38 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-38 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
}

async function live39() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S39 = id => D.DISSECTIONS.find(x => x.id === 'when-you-can-no-longer-decide-for-yourself').sources.find(x => x.id === id).url;
  // canada.ca refuses a browser user agent, so every page is read with curl's own
  const curl39 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text39 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law39 = async c => { const v = json(await curl39('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)), t = v && v[0] && json(await curl39('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? flat(t.map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) : '' }; };
  const T = R.abDecideTrust, n = v => '$' + v.toLocaleString('en-US');
  const amounts = { hkDecidePlan: [], hkDecideSign: ['since ' + R.hkDecideSign.since], hkDecideGuard: ['HK' + n(R.hkDecideGuard.monthly)], hkDecidePru: ['two registered medical practitioners'], abDecidePage: [], caDecideBenef: [], abDecideTrust: ['up to ' + n(T.fee), 'up to ' + T.urgentDays + ' days'] };
  const ks = Object.keys(amounts), pins = ['hkDecideCount', 'hkDecideSun', 'abDecideAct', 'abDecideAgta'], caps = ['hkDecideLaw', 'hkDecideForm', 'hkDecideCourt'];
  const [bodies, pdfs, laws, cites] = await Promise.all([Promise.all(ks.map(k => curl39(S39(R[k].src)))), Promise.all(pins.map(k => curl39(R[k].archived || S39(R[k].src)))), Promise.all(caps.map(k => law39(R[k].cap))), Promise.all(caps.map(k => curl39(S39(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text39(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-39 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-39 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  caps.forEach((k, i) => { const miss = Object.values(R[k].quotes).filter(q => !laws[i].body.includes(flat(q))); ok(laws[i].body.length > 500 && !miss.length && !!cites[i], 'live HKLII Cap. ' + R[k].cap + ' (version ' + laws[i].id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
}

async function live40() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S40 = id => D.DISSECTIONS.find(x => x.id === 'when-you-employ-someone-at-home').sources.find(x => x.id === id).url;
  // canada.ca refuses a browser user agent, so every page is read with curl's own
  const curl40 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text40 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law40 = async c => { const v = json(await curl40('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)), t = v && v[0] && json(await curl40('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? flat(t.map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) : '' }; };
  const n = v => v.toLocaleString('en-US'), P = R.hkHomeChubb, S = R.abHomeStd, W = R.hkHomeLaw;
  const amounts = { hkHomeCover: ['not less than $' + R.hkHomeCover.millions + ' million'], hkHomeChubb: ['between the age of ' + P.ages.join(' and '), 'HKD' + n(P.income)], abHomeWcb: [], abHomeStd: ['$' + n(S.month) + ' per month', '$' + S.hour + ' per hour'], abHomeAgency: [], caHomeCra: [], caHomeGuide: ['penalty of ' + R.caHomeGuide.penaltyPct + '% of the amount of CPP'], caHomeTfw: [] };
  const ks = Object.keys(amounts), pins = ['hkHomeMust', 'hkHomeSec', 'hkHomeAxa', 'abHomeReg', 'abHomeOpt', 'caHomeTd'];
  const [bodies, pdfs, law, cite] = await Promise.all([Promise.all(ks.map(k => curl40(S40(R[k].src)))), Promise.all(pins.map(k => curl40(R[k].archived || S40(R[k].src)))), law40(W.cap), curl40(S40(W.src))]);
  ks.forEach((k, i) => {
    const b = text40(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-40 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-40 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  const miss = Object.values(W.quotes).concat('not later than ' + W.reportDays + ' days after the accident', 'not later than ' + W.deathDays + ' days after the accident').filter(q => !law.body.includes(flat(q)));
  ok(law.body.length > 500 && !miss.length && !!cite, 'live HKLII Cap. ' + W.cap + ' (version ' + law.id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
}

async function live41() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S41 = id => D.DISSECTIONS.find(x => x.id === 'when-you-rent-your-home').sources.find(x => x.id === id).url;
  // canada.ca refuses a browser user agent, so every page is read with curl's own
  const curl41 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text41 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law41 = async c => { const v = json(await curl41('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)), t = v && v[0] && json(await curl41('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? text41(Buffer.from(t.map(x => x.content || '').join(' '))) : '' }; };
  const n = v => v.toLocaleString('en-US'), C = R.hkRentCc, K = R.hkRentPrhLeak, P = R.hkRentPrh;
  const amounts = { hkRentCc: ['compared ' + C.schemes + ' household insurance schemes', 'from ' + C.stay.map(v => '$' + n(v)).join(' to '), 'from ' + C.excess.map(v => '$' + n(v)).join(' to ')], hkRentLeak: [], hkRentPrh: [P.paid.join(' '), P.unpaid.join(' ')], hkRentPrhLeak: [n(K.cases).replace(',', ' '), 'a deduction of ' + K.points + ' points'], abRentStart: [], caRentFcac: [] };
  const ks = Object.keys(amounts), pins = ['hkRentAxa', 'hkRentQbe', 'abRentAct', 'abRentFire', 'caRentTd'], laws = ['hkRentLaw', 'hkRentReg'];
  const need = { hkRentLaw: ['within ' + R.hkRentLaw.copyDays + ' days after the date on which the request is made'], hkRentReg: ['not less than $' + R.hkRentReg.millions + ' million'] };
  const [bodies, pdfs, texts, cites] = await Promise.all([Promise.all(ks.map(k => curl41(S41(R[k].src)))), Promise.all(pins.map(k => curl41(R[k].archived || S41(R[k].src)))), Promise.all(laws.map(k => law41(R[k].cap))), Promise.all(laws.map(k => curl41(S41(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text41(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-41 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-41 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  laws.forEach((k, i) => { const miss = Object.values(R[k].quotes).concat(need[k]).filter(q => !texts[i].body.includes(flat(q))); ok(texts[i].body.length > 500 && !miss.length && !!cites[i], 'live HKLII Cap. ' + R[k].cap + ' (version ' + texts[i].id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
}

async function live42() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S42 = id => D.DISSECTIONS.find(x => x.id === 'when-you-drive').sources.find(x => x.id === id).url;
  // canada.ca refuses a browser user agent, so every page is read with curl's own
  const curl42 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text42 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law42 = async c => { const v = json(await curl42('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)), t = v && v[0] && json(await curl42('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? text42(Buffer.from(t.map(x => x.content || '').join(' '))) : '' }; };
  const n = v => v.toLocaleString('en-US'), B = R.hkCarMib, C = R.hkCarCc, W = R.hkCarLaw, V = R.abCarFund;
  const amounts = { hkCarTd: ['fine of $' + n(R.hkCarTd.fine)], hkCarMib: ['within ' + B.unpaidDays + ' days', 'within ' + B.writeDays + ' days'], hkCarCc: [C.times + ' times', '$' + n(C.theft[1])], abCarMust: [], abCarDate: [], abCarFund: ['up to $' + n(V.most), 'within ' + V.runDays + ' days'], abCarOwe: [] };
  const ks = Object.keys(amounts), pins = ['hkCarMibStats', 'hkCarAxa', 'hkCarQbe', 'abCarMin', 'abCarFine', 'abCarForm', 'abCarPaper', 'abCarNew'], laws = ['hkCarLaw', 'hkCarReg'];
  const need = { hkCarLaw: ['imprisonment for ' + W.jailMonths + ' months', 'not less than ' + W.banMonths + ' months nor more than ' + W.banYears + ' years'], hkCarReg: [] };
  const [bodies, pdfs, texts, cites] = await Promise.all([Promise.all(ks.map(k => curl42(S42(R[k].src)))), Promise.all(pins.map(k => curl42(R[k].archived || S42(R[k].src)))), Promise.all(laws.map(k => law42(R[k].cap))), Promise.all(laws.map(k => curl42(S42(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text42(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-42 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-42 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  laws.forEach((k, i) => { const miss = Object.values(R[k].quotes).concat(need[k]).filter(q => !texts[i].body.includes(flat(q))); ok(texts[i].body.length > 500 && !miss.length && !!cites[i], 'live HKLII Cap. ' + R[k].cap + ' (version ' + texts[i].id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
}

async function live43() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S43 = id => D.DISSECTIONS.find(x => x.id === 'when-you-travel').sources.find(x => x.id === id).url;
  const curl43 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text43 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const n = v => v.toLocaleString('en-US'), to = a => 'from $' + a.map(n).join(' to $'), C = R.hkTripCc, K = R.hkTripCase, O = R.abTripOut;
  const amounts = { hkTripGov: ['(852)' + R.hkTripGov.hotline], hkTripCc: [C.plans + ' single trip', to(C.medical), '(' + C.cut + ')', 'from ' + C.oldest.join(' to '), to(C.cancel)], hkTripCase: [K.bagHours + ' hours', 'over ' + K.stuckHours + ' hours'], abTripOut: ['$' + O.bed + ' (Canadian) per day', '$' + O.visit + ' (Canadian) per day'], abTripIn: [], abTripClaim: ['within ' + R.abTripClaim.days + ' days'], caTripGov: [] };
  const ks = Object.keys(amounts), pins = ['hkTripAxa', 'hkTripQbe', 'caTripTd'];
  const [bodies, pdfs] = await Promise.all([Promise.all(ks.map(k => curl43(S43(R[k].src)))), Promise.all(pins.map(k => curl43(S43(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text43(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-43 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-43 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
}

async function live44() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S44 = id => D.DISSECTIONS.find(x => x.id === 'when-disaster-hits-your-home').sources.find(x => x.id === id).url;
  const curl44 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text44 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const n = v => v.toLocaleString('en-US'), H = R.abDisHarp, E = R.abDisEvac;
  const amounts = { hkDisIfec: [], hkDisAsk: [R.hkDisAsk.emptyDays + ' consecutive days'], hkDisShelter: [], abDisHarp: H.pays.map(p => p + ':' + (100 - p) + ' cost-sharing').concat('$' + n(H.most), H.applyDays + ' days from the program approval date', H.approved), abDisIns: [], abDisEvac: ['$' + n(E.adult) + ' for each adult', '$' + E.child + ' for each dependent', E.days + ' days or more', 'up to ' + E.applyDays + ' days'] };
  const ks = Object.keys(amounts), pins = ['hkDisFire', 'hkDisAxa', 'hkDisQbe', 'hkDisFund', 'hkDisRep', 'abDisRule', 'caDisTd'];
  const [bodies, pdfs] = await Promise.all([Promise.all(ks.map(k => curl44(S44(R[k].src)))), Promise.all(pins.map(k => curl44(S44(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text44(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-44 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-44 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
}

async function live45() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S45 = id => D.DISSECTIONS.find(x => x.id === 'when-you-own-a-flat-in-a-shared-building').sources.find(x => x.id === id).url;
  const curl45 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text45 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law45 = async c => { const v = json(await curl45('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)), t = v && v[0] && json(await curl45('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? text45(Buffer.from(t.map(x => x.content || '').join(' '))) : '' }; };
  const n = v => v.toLocaleString('en-US'), N = R.hkFlatNil, B = R.abFlatNew;
  const amounts = { hkFlatHad: [], hkFlatNil: ['about ' + n(N.count).replace(',', ' ') + ' "three-nil buildings"', 'about ' + n(N.before).replace(',', ' ') + ' in ' + N.beforeYear], hkFlatCase: ['more than HK$' + R.hkFlatCase.millions + ' million'], abFlatNew: ['up to $' + n(B.most), 'within ' + B.tellDays + ' days', 'at least ' + B.replyDays + ' days', 'within ' + B.appealDays + ' days'], abFlatLevy: [] };
  const ks = Object.keys(amounts), pins = ['hkFlatAig', 'hkFlatQbe', 'abFlatAct', 'abFlatDed', 'abFlatTip', 'abFlatUnit', 'caFlatTd'], laws = ['hkFlatLaw', 'hkFlatReg'];
  const need = { hkFlatLaw: ['a sum equivalent to ' + R.hkFlatLaw.risePct + '% of the preceding amount', 'A corporation may insure and keep insured'], hkFlatReg: ['not less than $' + R.hkRentReg.millions + ' million'] };
  const [bodies, pdfs, texts, cites] = await Promise.all([Promise.all(ks.map(k => curl45(S45(R[k].src)))), Promise.all(pins.map(k => curl45(R[k].archived || S45(R[k].src)))), Promise.all(laws.map(k => law45(R[k].cap))), Promise.all(laws.map(k => curl45(S45(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text45(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-45 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-45 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  laws.forEach((k, i) => { const miss = Object.values(R[k].quotes).concat(need[k]).filter(q => !texts[i].body.includes(flat(q))); ok(texts[i].body.length > 500 && !miss.length && !!cites[i], 'live HKLII Cap. ' + R[k].cap + ' (version ' + texts[i].id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
}

async function live46() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S46 = id => D.DISSECTIONS.find(x => x.id === 'when-you-rent-out-your-home').sources.find(x => x.id === id).url;
  // the Insurance Act is 2 MB and the archive is slow: its two copies get 120 seconds
  const curl46 = (u, secs) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', String(secs || 50), u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text46 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law46 = async c => { const v = json(await curl46('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)), t = v && v[0] && json(await curl46('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? text46(Buffer.from(t.map(x => x.content || '').join(' '))) : '' }; };
  const n = v => v.toLocaleString('en-US'), M = R.hkLetMip, U = R.abLetUnit;
  const amounts = { hkLetBank: [], hkLetMip: [n(M.approved).replace(',', ' ') + ' applications were approved', 'about ' + n(M.applied).replace(',', ' ') + ' applications', 'not less than ' + M.liveMonths + ' months'], hkLetFix: [], abLetUnit: ['within ' + U.noticeDays + ' days of the tenancy starting', 'no more than $' + n(U.deposit) + " or one month's rent"], caLetIbc: [] };
  const ks = Object.keys(amounts), pins = ['hkLetAxa', 'hkLetFire', 'hkLetQbe', 'abLetAct', 'abLetRta', 'abLetStd', 'abLetBurn', 'caLetTd', 'caLetForm'], laws = ['hkLetLaw', 'hkLetWin', 'hkLetDrop'];
  const need = { hkLetLaw: ['within ' + R.hkLetLaw.freeMonths + ' month after the event notified'], hkLetWin: ['aged ' + R.hkLetWin.years + ' years or above', 'imprisonment for ' + R.hkLetWin.jailMonths + ' months'], hkLetDrop: ['imprisonment for ' + R.hkLetDrop.jailMonths + ' months'] };
  const [bodies, pdfs, texts, cites] = await Promise.all([Promise.all(ks.map(k => curl46(S46(R[k].src)))), Promise.all(pins.map(k => R[k].archived ? curl46(R[k].archived, 120) : curl46(S46(R[k].src)))), Promise.all(laws.map(k => law46(R[k].cap))), Promise.all(laws.map(k => curl46(S46(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text46(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-46 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-46 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  laws.forEach((k, i) => { const miss = Object.values(R[k].quotes).concat(need[k]).filter(q => !texts[i].body.includes(flat(q))); ok(texts[i].body.length > 500 && !miss.length && !!cites[i], 'live HKLII Cap. ' + R[k].cap + ' (version ' + texts[i].id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
}

async function live47() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S47 = id => D.DISSECTIONS.find(x => x.id === 'when-you-renovate-your-home').sources.find(x => x.id === id).url;
  // the archive is slow and the Consumer Council’s report is 11 MB: they get 120 seconds
  const curl47 = (u, secs) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', String(secs || 50), u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text47 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law47 = async c => { const v = json(await curl47('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)), t = v && v[0] && json(await curl47('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? text47(Buffer.from(t.map(x => x.content || '').join(' '))) : '' }; };
  const amounts = { hkRenoWin: [], abRenoHire: [], abRenoClear: [], abRenoWarr: ['over ' + R.abRenoWarr.newPct + '% of the completed home'] };
  const ks = Object.keys(amounts), pins = ['hkRenoEci', 'hkRenoCc', 'hkRenoAxa', 'hkRenoQbe', 'hkRenoMsig', 'abRenoOwe', 'abRenoOwn', 'abRenoCancel', 'abRenoTips', 'caRenoTd'], laws = ['hkRenoLaw', 'hkRenoMinor'];
  const need = { hkRenoLaw: ['does not exceed ' + R.hkRenoLaw.staff + ' $' + R.hkRenoLaw.minCover / 1e6 + ' million per event', 'imprisonment for ' + R.hkRenoLaw.jailYears + ' years'], hkRenoMinor: ['an offence under section 4A(2) or 9AA(2) shall be liable on conviction to a fine at level 6'] };
  const [bodies, pdfs, texts, cites] = await Promise.all([Promise.all(ks.map(k => curl47(S47(R[k].src)))), Promise.all(pins.map(k => curl47(R[k].archived || S47(R[k].src), R[k].archived || k === 'hkRenoCc' ? 120 : 50))), Promise.all(laws.map(k => law47(R[k].cap))), Promise.all(laws.map(k => curl47(S47(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text47(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-47 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-47 source ' + R[k].src + ' is the copy read 2026-12-25 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  laws.forEach((k, i) => { const miss = Object.values(R[k].quotes).concat(need[k]).filter(q => !texts[i].body.includes(flat(q))); ok(texts[i].body.length > 500 && !miss.length && !!cites[i], 'live HKLII Cap. ' + R[k].cap + ' (version ' + texts[i].id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
}

async function live48() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S48 = id => D.DISSECTIONS.find(x => x.id === 'when-someone-else-injures-you').sources.find(x => x.id === id).url;
  // the archive is slow: it gets 120 seconds
  const curl48 = (u, secs) => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', String(secs || 50), u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text48 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law48 = async c => { const v = json(await curl48('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)), t = v && v[0] && json(await curl48('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)); return { id: v && v[0] && v[0].id, body: t ? text48(Buffer.from(t.map(x => x.content || '').join(' '))) : '' }; };
  const G = R.hkHurtLad, n = v => '$' + v.toLocaleString('en-US');
  const amounts = { hkHurtCrime: ['within ' + R.hkHurtCrime.years + ' years after the date of the incident', 'at least ' + R.hkHurtCrime.sickDays + " days' hospitalization"], hkHurtAgent: ['up to seven years'], hkHurtLadFaq: [n(G.limit), n(G.limitTwo), n(G.interim), 'you will pay ' + G.cutLate + '% of the damages'], abHurtCrime: ['within ' + R.abHurtCrime.years + ' years of the date of the crime'], abHurtCrown: [] };
  const ks = Object.keys(amounts), pins = Object.keys(R).filter(k => /^(hk|ab|ca)Hurt[A-Z]/.test(k) && R[k].md5), laws = ['hkHurtLaw', 'hkHurtFee'];
  const need = { hkHurtLaw: ['the said period is ' + R.hkHurtLaw.years + ' years from', 'there were substituted the words "' + R.hkHurtLaw.years + ' years"'], hkHurtFee: ['by which a solicitor retained or employed to prosecute any action'] };
  const [bodies, pdfs, texts, cites] = await Promise.all([Promise.all(ks.map(k => curl48(S48(R[k].src)))), Promise.all(pins.map(k => curl48(R[k].archived || S48(R[k].src), R[k].archived ? 120 : 50))), Promise.all(laws.map(k => law48(R[k].cap))), Promise.all(laws.map(k => curl48(S48(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text48(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = amounts[k].filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-48 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-48 source ' + R[k].src + ' is the copy read 2026-12-26 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  laws.forEach((k, i) => { const body = texts[i].body.replace(/[“”]/g, '"'), miss = Object.values(R[k].quotes).concat(need[k]).filter(q => !body.includes(flat(q))); ok(body.length > 500 && !miss.length && !!cites[i], 'live HKLII Cap. ' + R[k].cap + ' (version ' + texts[i].id + ') still says it and e-Legislation answers' + (miss.length ? '; missing: ' + miss.join(' | ') : '')); });
}

async function live49() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S49 = id => D.DISSECTIONS.find(x => x.id === 'when-a-child-studies-away-from-home').sources.find(x => x.id === id).url;
  const curl49 = u => new Promise(res => require('child_process').execFile('curl', ['-sSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&pound;/g, '£').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text49 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const n = v => v.toLocaleString('en-US'), C = R.hkStudyCc, S = R.abStudyRule, H = R.hkStudyHa;
  const amounts = {
    hkStudyHa: ['$' + n(H.day) + ' per day', '$' + n(H.nepDay) + ' per day'], hkStudyHku: ['more than ' + R.hkStudyHku.cardDays + ' days'],
    hkStudyCc: [C.plans + ' overseas study insurance plans offered by ' + C.insurers + ' insurance companies', 'HKD $' + n(C.low), 'USD $' + n(C.highUsd)],
    hkStudyUkPay: ['£' + R.hkStudyUkPay.gbp + ' per year for students', 'for ' + R.hkStudyUkPay.freeMonths + ' months or less'],
    abStudyRule: ['by ' + S.by, 'under ' + S.age + ' years of age', 'under ' + S.studentAge + ' years of age', S.months + '-month study permit', 'more than ' + S.shortMonths + ' but less than ' + S.months + ' months'],
    abStudyLong: ['less than ' + R.abStudyLong.months + ' consecutive months'], abStudyIn: ['within ' + R.abStudyIn.applyMonths + ' months of', 'within five days of arriving in Canada'], abStudyPlan: ['within ' + R.abStudyPlan.applyDays + ' days']
  };
  const mine = Object.keys(R).filter(k => /^(hk|ab|ca)Study[A-Z]/.test(k)), pins = mine.filter(k => R[k].md5), ks = mine.filter(k => !R[k].md5);
  ok(ks.length === 12 && Object.keys(amounts).every(k => ks.includes(k)), 'live step 49 reads twelve pages');
  const [bodies, pdfs] = await Promise.all([Promise.all(ks.map(k => curl49(S49(R[k].src)))), Promise.all(pins.map(k => curl49(S49(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text49(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = (amounts[k] || []).filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-49 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-49 source ' + R[k].src + ' is the copy read 2026-12-26 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
}

async function live50() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S50 = id => D.DISSECTIONS.find(x => x.id === 'when-relatives-come-to-visit').sources.find(x => x.id === id).url;
  const curl50 = u => new Promise(res => require('child_process').execFile('curl', ['-gsSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text50 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?(p|div|br|tr|td|th|li|table|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')) : '';
  const n = v => v.toLocaleString('en-US'), H = R.hkVisitHa, E = R.abVisitCar, Y = R.caVisitStay;
  const amounts = {
    hkVisitHa: ['$' + n(H.day) + ' per day', '$' + n(H.ae) + ' per attendance', '$' + n(H.icu) + ' per day'],
    abVisitCar: ['$' + E.look + ': Patient assessment without transport', '$' + E.ride + ': Patient assessment with transport', '$' + E.more + ' surcharge for non-Alberta residents'],
    abVisitDoc: [R.abVisitDoc.times.join('-') + ' times the Schedule of Medical Benefits fee'],
    caVisitSuper: ['minimum coverage of $' + n(R.caVisitSuper.least), 'minimum of ' + R.caVisitSuper.years + ' year from the date of entry'],
    caVisitStay: ['stay for ' + Y.years + ' years at a time', 'for up to ' + Y.more + ' years']
  };
  const mine = Object.keys(R).filter(k => /^(hk|ab|ca)Visit[A-Z]/.test(k)), pins = mine.filter(k => R[k].md5), ks = mine.filter(k => !R[k].md5);
  ok(ks.length === 9 && Object.keys(amounts).every(k => ks.includes(k)), 'live step 50 reads nine pages');
  const [bodies, pdfs] = await Promise.all([Promise.all(ks.map(k => curl50(S50(R[k].src)))), Promise.all(pins.map(k => curl50(S50(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text50(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = (amounts[k] || []).filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-50 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
    // this page is cited for what it does not say
    if (k === 'caVisitPlain') ok(!!b && !/insurance/i.test(b), 'live step-50 page irccVisitor still does not mention insurance');
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-50 source ' + R[k].src + ' is the copy read 2026-12-26 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
}

async function live51() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S51 = id => D.DISSECTIONS.find(x => x.id === 'when-you-share-a-home-with-a-partner').sources.find(x => x.id === id).url;
  const curl51 = (u, more = []) => new Promise(res => require('child_process').execFile('curl', ['-gsSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', ...more, u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text51 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '', json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law = async c => { const v = json(await curl51('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)); if (!v || !v.length) return { id: null, body: '' }; return { id: v[0].id, body: flat((json(await curl51('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)) || []).map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) }; };
  const n = v => v.toLocaleString('en-US'), N = R.abPairCount, C = R.caPairCredit;
  const mine = Object.keys(R).filter(k => /^(hk|ab|ca)Pair[A-Z]/.test(k)), pins = mine.filter(k => R[k].md5), caps = mine.filter(k => R[k].cap), ks = mine.filter(k => !R[k].md5 && !R[k].cap && k !== 'abPairCount');
  const amounts = {
    hkPairWill: ['a net sum of $' + n(R.hkPairWill.first)], hkPairAsk: ['period of ' + R.hkPairAsk.months + ' months from the date on which representation'], hkPairInterest: ['a ward under ' + R.hkPairInterest.age + ' years of age'],
    hkPairWork: [R.hkPairWork.kidsPct + '% of the compensation shall be paid to all of those spouses'], hkPairSue: ['shall be $' + n(R.hkPairSue.sum)],
    hkPairHsbc: ['minimum period of ' + R.hkPairHsbc.months + ' months'], hkPairPru: ['at least ' + R.hkPairPru.months + ' months'],
    caPairCredit: ['at least ' + C.live + ' consecutive months', 'living apart for at least ' + C.apart + ' consecutive months'], caPairTax: ['separated for more than ' + R.caPairTax.apartDays + ' days']
  };
  ok(pins.length === 9 && caps.length === 5 && ks.length === 8 && Object.keys(amounts).every(k => caps.concat(ks).includes(k)), 'live step 51 reads nine PDFs, five ordinances and eight pages');
  // the Internet Archive refuses several reads at once, so its four copies are read one after another
  const pdf51 = async () => { const got = {}; const old = pins.filter(k => R[k].archived); await Promise.all([Promise.all(pins.filter(k => !R[k].archived).map(async k => { got[k] = await curl51(S51(R[k].src)); })), (async () => { for (const k of old) got[k] = await curl51(R[k].archived, ['--retry-all-errors']); })()]); return pins.map(k => got[k]); };
  const [pdfs, laws, bodies, sc] = await Promise.all([pdf51(), Promise.all(caps.map(k => law(R[k].cap))), Promise.all(ks.map(k => curl51(S51(R[k].src)))),
    curl51('https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods', ['-H', 'Content-Type: application/json', '-d', JSON.stringify([N.vector, N.marriedVector].map(v => ({ vectorId: v, latestN: 3 })))])]);
  const read = (k, b, what) => {
    const miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = (amounts[k] || []).filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-51 ' + what + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  };
  caps.forEach((k, i) => read(k, laws[i].body, 'HKLII Cap. ' + R[k].cap + ' (version ' + laws[i].id + ')'));
  // these two are cited for what they do not say
  ['hkPairWill', 'hkPairInterest'].forEach(k => { const b = laws[caps.indexOf(k)].body; ok(!!b && !/cohabitee|cohabitant|cohabiting|unmarried partner|domestic partner/i.test(b), 'live Cap. ' + R[k].cap + ' still does not mention a cohabitee'); });
  ks.forEach((k, i) => read(k, text51(bodies[i]), 'page ' + R[k].src));
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-51 source ' + R[k].src + ' is the copy read 2026-12-26 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
  const pts = v => (((json(sc) || []).find(x => x.object && x.object.vectorId === v) || { object: {} }).object.vectorDataPoint || []), at = v => (pts(v).find(p => p.refPer === N.year + '-01-01') || {}).value;
  ok(at(N.vector) === N.partners && at(N.marriedVector) === N.married, 'live Statistics Canada 17-10-0060-01 Alberta ' + N.year + ' == pack: ' + at(N.vector) + ', ' + at(N.marriedVector));
  if (pts(N.vector).some(p => p.refPer > N.year + '-12-31')) console.log('NOTE: 17-10-0060-01 has a newer year: re-read abPairCount');
}

async function live52() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S52 = id => D.DISSECTIONS.find(x => x.id === 'when-you-keep-a-pet').sources.find(x => x.id === id).url;
  const curl52 = (u, more = []) => new Promise(res => require('child_process').execFile('curl', ['-gsSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', ...more, u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text52 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '', json = b => { try { return JSON.parse(b.toString('utf8')); } catch (e) { return null; } };
  const law = async c => { const v = json(await curl52('https://www.hklii.hk/api/getcapversions?lang=en&cap=' + c)); if (!v || !v.length) return { id: null, body: '' }; return { id: v[0].id, body: flat((json(await curl52('https://www.hklii.hk/api/getcapversiontoc?id=' + v[0].id)) || []).map(x => x.content || '').join(' ').replace(/<[^>]+>/g, ' ')) }; };
  const n = v => v.toLocaleString('en-US'), K = R.hkPetCc, V = R.hkPetLove, M = R.hkPetMsig, C = R.abPetCity;
  const mine = Object.keys(R).filter(k => /^(hk|ab|ca)Pet[A-Z]/.test(k)), pins = mine.filter(k => R[k].md5), caps = mine.filter(k => R[k].cap), ks = mine.filter(k => !R[k].md5 && !R[k].cap);
  const amounts = {
    hkPetLicence: ['shall be valid for a period of ' + R.hkPetLicence.years + ' years'], hkPetBig: [R.hkPetBig.kg + ' kg or above'],
    hkPetCc: ['compared ' + K.plans + ' pet insurance plans', K.liability + ' plans included third-party liability', K.capped + ' plans capped it at ' + K.capAge, '$' + n(K.premium[0]) + ' to $' + n(K.premium[1])],
    hkPetLove: V.limit.map(v => '$' + n(v)).concat('$' + n(V.liability), 'the first HK$' + n(V.first), 'above: ' + V.wait[0] + ' days', 'injury: ' + V.wait[1] + ' days', 'disease: ' + V.wait[2] + ' days', V.share[0] + '%', V.share[1] + '%'),
    hkPetMsig: M.share.map((v, i) => v + '% - Pet enrolled before Age ' + M.before[i]).concat(M.waitMonths + ' months', M.liability.map(v => '$' + n(v))),
    abPetCity: ['minimum of $' + C.insure / 1e6 + ' million', '$' + C.fines[0] + ' - $' + n(C.fines[1])]
  };
  ok(pins.length === 10 && caps.length === 4 && ks.length === 8 && Object.keys(amounts).every(k => caps.concat(ks).includes(k)), 'live step 52 reads ten PDFs, four Hong Kong laws and eight pages');
  // the Internet Archive refuses several reads at once, so its three copies are read one after another
  const pdf52 = async () => { const got = {}; const old = pins.filter(k => R[k].archived); await Promise.all([Promise.all(pins.filter(k => !R[k].archived).map(async k => { got[k] = await curl52(S52(R[k].src)); })), (async () => { for (const k of old) got[k] = await curl52(R[k].archived, ['--retry-all-errors']); })()]); return pins.map(k => got[k]); };
  // these are the other rules made under Cap. 167: read only to see that none asks for insurance
  const others = ['167A', '167E', '167F'];
  const [pdfs, laws, bodies, more] = await Promise.all([pdf52(), Promise.all(caps.map(k => law(R[k].cap))), Promise.all(ks.map(k => curl52(S52(R[k].src)))), Promise.all(others.map(law))]);
  const read = (k, b, what) => {
    const miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = (amounts[k] || []).filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-52 ' + what + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  };
  caps.forEach((k, i) => read(k, laws[i].body, 'HKLII Cap. ' + R[k].cap + ' (version ' + laws[i].id + ')'));
  // cited for what they do not say: no rule on dogs asks for insurance
  const silent = ['hkPetBite', 'hkPetLicence', 'hkPetBig'].map(k => [R[k].cap, laws[caps.indexOf(k)].body]).concat(others.map((c, i) => [c, more[i].body]));
  silent.forEach(([c, b]) => ok(b.length > 500 && !/insur/i.test(b), 'live Cap. ' + c + ' still does not mention insurance'));
  ks.forEach((k, i) => read(k, text52(bodies[i]), 'page ' + R[k].src));
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-52 source ' + R[k].src + ' is the copy read 2026-12-26 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
}

async function live53() {
  const md5 = b => require('crypto').createHash('md5').update(b).digest('hex');
  const R = D.REAL_DATA, S53 = id => D.DISSECTIONS.find(x => x.id === 'when-a-scam-takes-your-money').sources.find(x => x.id === id).url;
  const curl53 = u => new Promise(res => require('child_process').execFile('curl', ['-gsSfL', '--retry', '3', '--retry-delay', '4', '-m', '50', u], { encoding: 'buffer', maxBuffer: 64e6 }, (e, out) => res(e ? null : out)));
  const flat = s => s.replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const text53 = b => b ? flat(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')) : '';
  const N = R.hkScamCount, L3 = R.caScamLaw, P = R.caScamComp;
  const mine = Object.keys(R).filter(k => /^(hk|ab|ca)Scam[A-Z]/.test(k)), pins = mine.filter(k => R[k].md5), ks = mine.filter(k => !R[k].md5);
  const amounts = {
    hkScamTell: ['Helpline ' + R.hkScamTell.line], hkScamCount: [N.cases.toLocaleString('en-US').replace(',', ' ') + ' cases', '$' + N.lostBn + ' billion', '$' + N.stoppedM + ' million'],
    hkScamFdrs: ['to $' + R.hkScamFdrs.max / 1e6 + ' million', 'to ' + R.hkScamFdrs.months + ' months'], caScamCard: ['$' + R.caScamCard.cap + '.00', R.caScamCard.days + ' days after the date of your statement'],
    caScamDebit: ['no later than ' + R.caScamDebit.days + ' business days'], caScamLaw: ['$' + L3.lostM + ' million in ' + L3.year, L3.share[0] + ' to ' + L3.share[1] + ' per cent', 'July 1, ' + L3.starts],
    caScamComp: ['within ' + P.bankDays + ' calendar days', 'within ' + P.obsiDays + ' calendar days'], abScamAtb: ['Level ' + R.abScamAtb.levels]
  };
  ok(pins.length === 9 && ks.length === 13 && Object.keys(amounts).every(k => ks.includes(k)), 'live step 53 reads nine PDFs and thirteen pages');
  const [pdfs, bodies] = await Promise.all([Promise.all(pins.map(k => curl53(S53(R[k].src)))), Promise.all(ks.map(k => curl53(S53(R[k].src))))]);
  ks.forEach((k, i) => {
    const b = text53(bodies[i]), miss = Object.values(R[k].quotes).filter(q => !b.includes(flat(q))), old = (amounts[k] || []).filter(q => !b.includes(q));
    ok(b.length > 500 && !miss.length, 'live step-53 page ' + R[k].src + ' still says its rules' + (miss.length ? '; missing: ' + miss.join(' | ') : ''));
    if (b && old.length) console.log('NOTE: ' + R[k].src + ' has new amounts (gone: ' + old.join(', ') + '): re-read ' + k);
  });
  pins.forEach((k, i) => ok(!!pdfs[i] && md5(pdfs[i]) === R[k].md5, 'live step-53 source ' + R[k].src + ' is the copy read 2026-12-26 (md5 ' + (pdfs[i] && md5(pdfs[i])) + ')'));
}

// --- coverage burn 2026-12-14: the pure helpers' edges, fulfilTally offline, the Space's no-module fallback ---
// See .planning/audits/coverage-2026-12-14.md. known() lines are bugs found, product code untouched.
{
  // fulfilTally ran only under --live (network); its parsing rules never ran in CI. A synthetic file in AIA's layout:
  const aia = { pData: [
    { div: [{ data: [{ year: 'Before 2015', ratio: '95%' }, { year: '2015', ratio: '<b>100%</b>' }, { year: '2019', ratio: ' 103%(1) ' }, { year: '2020', ratio: '88%' }] },
            { data: [{ year: '2016', ratio: 'N/A' }, { year: '2017', ratio: '-' }, { year: '2018', ratio: '80%' }] }],
      rev: [{ data: [{ year: '2015', ratio: '120%' }] }] },
    { div: [{}] }, {}
  ] };
  const t = D.fulfilTally(aia, 'div', 2019);
  ok(t.cells === 4 && t.below === 2 && t.at === 1 && t.above === 1 && t.min === 80 && t.max === 103, 'fulfilTally: "Before 2015" counts as early, tags stripped, "103%(1)" footnote kept, N/A / - skipped, upTo drops 2020: ' + JSON.stringify(t));
  ok(t.median === 95, 'fulfilTally: median of an even count is the lower middle (80, 95 | 100, 103)');
  const all = D.fulfilTally(aia, 'div');
  ok(all.cells === 5 && all.below === 3 && all.median === 95 && all.max === 103, 'fulfilTally: no upTo counts every year; odd count takes the middle (80, 88, 95, 100, 103): ' + JSON.stringify(all));
  ok(D.fulfilTally(aia, 'rev').cells === 1 && D.fulfilTally(aia, 'rev').above === 1, 'fulfilTally: each kind is counted on its own');
  const empty = D.fulfilTally({}, 'div');
  ok(empty.cells === 0 && empty.below === 0 && empty.min === undefined && empty.median === undefined, 'fulfilTally: a file with no pData counts nothing, never throws');
  known(D.fulfilTally({ pData: [{ div: [{ data: [{ year: '2015', ratio: '97.5%' }] }] }] }, 'div').cells === 1,
    'fulfilTally drops a decimal ratio ("97.5%") silently — the regex takes whole per cents only, so a file that starts printing decimals undercounts with no error (the --live tally compare would catch a changed AIA file, but not one read for the first time)');

  // the money helpers: documented contracts at their edges
  ok(D.breakevenYear([500, 1000, 1600], 500) === 1 && D.breakevenYear([400, 1000], 500) === 2 && D.breakevenYear([100, 200], 500) === 0 && D.breakevenYear([], 500) === 0, 'breakevenYear: equal counts as reached; none in the table → 0');
  ok(JSON.stringify(D.replaceAt([100, 300, 900], 400, 3)) === JSON.stringify({ paid: 1200, back: 900, short: 300 }) && D.replaceAt([100, 300], 50, 2).short === -200, 'replaceAt: year counted from 1; a cash value above premiums gives a negative shortfall');
  known(Number.isFinite(D.replaceAt([100, 300], 400, 3).short) || D.replaceAt([100, 300], 400, 3).back !== undefined,
    'replaceAt past the end of the table (or year 0) returns back: undefined, short: NaN instead of refusing — a figure built from it would print "NaN"');
  const h = { limit: 1000000, full: 100000, beyondPct: 80 };
  ok(D.ppsPays(100000, h) === 100000 && D.ppsPays(100001, h) === 100001 && D.ppsPays(200000, h) === 180000 && D.ppsPays(5e6, h) === 1000000 && D.ppsPays(0, h) === 0, 'ppsPays: whole up to full, share above, never above the limit');
  ok(D.assurisKeeps(50000, 60000, 85) === 50000 && D.assurisKeeps(60000, 60000, 85) === 60000 && D.assurisKeeps(100000, 60000, 85) === 85000 && D.assurisKeeps(70000, 60000, 85) === 60000, 'assurisKeeps: never more than the benefit; the higher of limit and the share');
  ok(D.loanBalance(1000, 0, 10, 12) === 1000 && D.loanBalance(1000, 12, 1, 1) === 1120 && D.loanBalance(1000, 12, 1, 12) === 1126.83, 'loanBalance: zero rate keeps the principal; monthly compounding beats yearly, cents kept');
  ok(D.loanYears(2, 8, 1) === 9 && D.loanYears(1, 8, 1) === 0, 'loanYears: doubling at 8% yearly takes 9.0 years; ratio 1 takes none');
  known(Number.isFinite(D.loanYears(2, 0, 12)), 'loanYears at a 0% rate returns Infinity (log(1) = 0 divides) — a figure would print "Infinity years"');
  ok(JSON.stringify(D.scaleMoves([])) === '{"down":0,"up":0,"same":0}' && JSON.stringify(D.scaleMoves([5])) === '{"down":0,"up":0,"same":0}' && JSON.stringify(D.scaleMoves([5, 4, 4, 6, 3])) === '{"down":2,"up":1,"same":1}', 'scaleMoves: one comparison per step; an empty or one-year scale has none');
  ok(D.per100(1, 3) === 33 && D.per100(1, 3, 1) === 33.3 && D.per100(2, 3, 2) === 66.67 && D.pctChange(100, 110) === 10 && D.pctChange(3, 2, 1) === -33.3, 'per100 / pctChange: dp rounding, a fall is negative');
  ok(D.millions(1499) === 1 && D.millions(1500) === 2 && D.times(10, 4) === 3 && D.perPolicy(1, 3) === 333 && D.sum([]) === 0 && D.sum([1, 2, 3]) === 6, 'millions / times / perPolicy / sum: half rounds up, empty sum is 0');
  ok(JSON.stringify(D.per100k([0.000123, 0.5])) === '[12,50000]' && D.dieBefore65({ l40: { m: 100000 }, l65: { m: 88000 } }, 'm') === 12, 'per100k / dieBefore65: per 100,000 and 1 − l65/l40 as whole numbers');

  // coverGap: never coerces, never guesses
  const W = D.WORKED_FAMILY;
  ok(D.coverGap(null).missing.length === 6 && D.coverGap(undefined).missing.length === 6, 'coverGap: no input → every input listed missing, no throw');
  ok(D.coverGap(Object.assign({}, W, { income: '420000' })).missing.join() === 'income', 'coverGap: a number as text is missing, not coerced');
  ok(D.coverGap(Object.assign({}, W, { years: NaN, debts: Infinity, cover: -1 })).missing.join() === 'years,debts,cover', 'coverGap: NaN, Infinity and negative are missing');
  ok(D.coverGap(Object.assign({}, W, { income: 0, years: 0, debts: 0, education: 0, savings: 0, cover: 0 })).gap === 0, 'coverGap: all zeros is a real answer (gap 0), not missing');

  // calc.js: a gap of exactly zero (needs == has) — renders "-0" and calls it "more"
  const C = require('./calc.js');
  const even = { numbers: { income: 100000, years: 1, debts: 0, education: 0, savings: 100000, cover: 0 }, currency: 'HKD' };
  ['en', 'zh'].forEach(l => {
    const say = C.renderHTML(l, even, { D, SP }).split('<details')[0];
    ok(say.includes('<strong>HKD 100,000</strong>'), l + ': calculator, needs == has: totals still shown');
    known(!/HKD -0\b/.test(say), l + ': calculator, gap exactly 0 prints "HKD -0" (money(-g.gap) of 0 is -0, and toLocaleString keeps the sign) and says the family holds that much "more" than needed — calc.js renderHTML has no gap === 0 branch');
  });

  // space.js with no shared module: the fallback runs (it was checked by source regex only)
  const vm = require('vm');
  const spSrc2 = fs.readFileSync(path.join(__dirname, 'space.js'), 'utf8');
  const el = { innerHTML: '' }, mod = { exports: {} };
  vm.runInNewContext(spSrc2, { window: { document: { getElementById: id => (id === 'sp' ? el : null) } }, module: mod });
  ok(/could not load/.test(el.innerHTML) && /role="status"/.test(el.innerHTML) && /載入唔到/.test(el.innerHTML), 'space.js, shared module missing: #sp says the Space could not load, in EN and 繁中');
  ok(Object.keys(mod.exports).length === 0, 'space.js, shared module missing: exports nothing (no half-made Space)');
  let threw = false; try { vm.runInNewContext(spSrc2, { window: { document: { getElementById: () => null } }, module: { exports: {} } }); vm.runInNewContext(spSrc2, { window: null, module: { exports: {} } }); } catch (e) { threw = true; }
  ok(!threw, 'space.js, shared module missing and no #sp (or no window): no throw');
}

// --- coverage burn 2026-12-21: the page's analytics script and its live listeners, executed ---------------
// Until now nothing ran the analytics <script>; a leak or a dead opt-out there would ship silently. No network: the
// beacon is a stub. See .planning/audits/coverage-2026-12-21.md. known() lines are bugs found, product code untouched.
{
  const vm = require('vm');
  const src = (/<script>(\s*\/\* Dawn Game Analytics[\s\S]*?)<\/script>/.exec(page) || [])[1];
  ok(!!src, 'analytics script found in the page');
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  // o: { store, dnt, beacon: 'ok' | 'refuses' | 'none', blocked, url }
  const run = (o = {}) => {
    const store = o.store || {}, sent = [], fetched = [], on = {}, clock = { now: Date.parse('2026-12-21T00:00:00Z') };
    const add = (t, f) => (on[t] = on[t] || []).push(f);
    const loc = new URL(o.url || 'https://openinsurance.dawnstudio.app/?lang=zh&token=SECRETQ#d-term-vs-whole');
    const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
    class FakeDate extends Date { constructor(...a) { super(...(a.length ? a : [clock.now])); } static now() { return clock.now; } }
    const document = { documentElement: { lang: 'en' }, visibilityState: 'visible', addEventListener: add };
    const crypto = { randomUUID: require('crypto').randomUUID };
    const window = { innerWidth: 1200, addEventListener: add, crypto, get localStorage() { if (o.blocked) throw new Error('SecurityError'); return ls; } };
    const navigator = { doNotTrack: o.dnt ? '1' : null };
    if (o.beacon !== 'none') navigator.sendBeacon = (url, blob) => { if (o.beacon === 'refuses') return false; sent.push({ url, body: JSON.parse(blob.parts[0]) }); return true; };
    const timers = [];
    vm.runInNewContext(src, {
      get DA() { return window.DA; }, // a window property is a global in a browser
      window, document, navigator, crypto, URL, location: loc, Date: FakeDate,
      Blob: class { constructor(parts) { this.parts = parts; } },
      fetch: (url, init) => { fetched.push({ url, body: JSON.parse(init.body) }); return Promise.resolve(); },
      setInterval: f => timers.push(f), clearInterval: id => { timers[id - 1] = null; }
    });
    const fire = (t, e) => (on[t] || []).forEach(f => f(e));
    const events = () => sent.concat(fetched).flatMap(s => s.body.batch);
    return { DA: window.DA, store, sent, fetched, fire, on, events, clock, document, window, tick: () => timers.forEach(f => f && f()), names: () => events().map(e => e.event).join() };
  };
  const link = href => { const a = { href, getAttribute: () => null, parentNode: null }; a.closest = () => a; return a; };

  // what a visit sends
  const v = run(); v.tick();
  ok(v.names() === 'session_start,pageview' && v.sent[0].url === 'https://us.i.posthog.com/batch/', 'analytics: a first visit sends session_start + pageview, nothing else');
  ok(v.events().every(e => e.properties.$ip === '0.0.0.0' && e.properties.$geoip_disable === true && e.properties.$process_person_profile === false && UUID.test(e.distinct_id)), 'analytics: every event blanks the IP, makes no person profile and carries only a random ID');
  ok(v.events()[1].properties.page === '/' && v.events()[0].properties.game === 'openinsurance' && v.events()[0].properties.product_type === 'site' && !/SECRETQ|d-term/.test(JSON.stringify(v.sent)), 'analytics: the page path is sent without its query or #hash');
  v.tick(); ok(v.sent.length === 1, 'analytics: an empty queue sends nothing');

  // off switches
  const dnt = run({ dnt: true }); dnt.tick(); dnt.fire('pagehide'); dnt.fire('error', { message: 'x', error: null });
  ok(!dnt.events().length && !Object.keys(dnt.store).length, 'analytics: Do-Not-Track sends nothing and stores no ID');
  const off = run({ store: { 'dawn-analytics-off': '1' } }); off.tick(); off.fire('pagehide');
  ok(!off.events().length && !off.store['dawn-anon-id'], 'analytics: a stored opt-out sends nothing and makes no ID');
  const out = run(); out.DA.setOptOut(true); const nOut = out.events().length;
  out.DA.track('later', {}); out.tick(); out.fire('pagehide'); out.fire('unhandledrejection', { reason: 'x' }); out.DA.flush();
  ok(/analytics_optout$/.test(out.names()) && out.events().length === nOut && !out.store['dawn-anon-id'] && out.store['dawn-analytics-off'] === '1', 'analytics: opting out sends one last event, erases the ID, then nothing more');
  ok(out.DA.resetId() === '' && !out.store['dawn-anon-id'], 'analytics: resetId after opt-out makes no new ID');
  out.DA.setOptOut(false); ok(!('dawn-analytics-off' in out.store), 'analytics: opting back in clears the flag');
  const other = run(); other.tick(); const nTab = other.events().length;
  other.store['dawn-analytics-off'] = '1'; other.fire('pagehide'); // opted out in another tab, then this one closes
  known(other.events().length === nTab, 'analytics: opt-out made in another tab: this tab still sends session_end when it closes (endSession and flush check state.enabled, never optedOut())');
  known(/setOptOut\s*\(/.test(page.replace(src, '')) || /data-(dawn-)?opt-?out/.test(page.replace(src, '')), 'analytics: the page comment says "opt-out in footer/settings", but index.html has no control that calls DA.setOptOut: a visitor can only opt out through Do-Not-Track');

  // identity
  const old = run({ store: { 'dawn-anon-id': 'old-id', 'dawn-last-visit': String(Date.parse('2026-12-18T00:00:00Z')) } }); old.tick();
  ok(old.names() === 'session_start,return_visit,pageview' && old.events()[1].properties.days_since_last === 3 && old.events()[0].distinct_id === 'old-id' && old.events()[0].properties.is_returning === true, 'analytics: a returning visit keeps its random ID and counts whole days');
  old.DA.track('before', {}); const fresh = old.DA.resetId(); old.DA.track('after', {}); old.tick();
  const by = n => old.events().find(e => e.event === n);
  ok(UUID.test(fresh) && by('before').distinct_id === 'old-id' && by('after').distinct_id === fresh && old.store['dawn-anon-id'] === fresh, 'analytics: resetId sends what was pending under the old ID, then only the new one');
  const smug = run(); smug.DA.track('x', { $ip: '1.2.3.4', $set: { email: 'a' }, fine: 1 }); smug.tick();
  const sp = smug.events().find(e => e.event === 'x').properties;
  ok(sp.$ip === '0.0.0.0' && !('$set' in sp) && sp.fine === 1, 'analytics: caller props cannot override the IP blank or set a person');

  // error capture: one event, scrubbed
  const err = run(); err.tick();
  const errs = () => err.events().filter(e => e.event === 'error').map(e => e.properties);
  const boom = (message, filename, lineno) => err.fire('error', { message, filename, lineno, colno: 2 });
  boom('Uncaught Bad "my note" for me@home.com at https://x.org/p?token=abc income 420000', 'https://openinsurance.dawnstudio.app/calc.js?v=1#z', 7);
  ok(errs().length === 1 && errs()[0].message === 'Bad "..." for [email] at https://x.org/p income #' && errs()[0].source === '/calc.js' && errs()[0].line === 7 && errs()[0].page_path === '/', 'analytics: an error is sent at once with quotes, e-mail, URL query and long numbers stripped: ' + JSON.stringify(errs()[0]));
  boom('Uncaught Bad "other" for me@home.com at https://x.org/p?token=abc income 999999', 'https://openinsurance.dawnstudio.app/calc.js', 7);
  err.fire('error', {}); err.fire('error', { message: '', error: null });
  ok(errs().length === 1, 'analytics: the same error once; a bare resource-load Event is not an error');
  err.fire('unhandledrejection', { reason: { name: 'TypeError', message: 'no' } }); err.fire('unhandledrejection', { reason: { secret: 'note' } });
  ok(errs()[1].message === 'TypeError: no' && errs()[2].message === 'non-error rejection' && errs()[1].error_kind === 'rejection', 'analytics: a rejection sends name + message; an arbitrary object is never serialised');
  for (let i = 0; i < 9; i++) boom('e' + i, '', i);
  ok(errs().length === 5, 'analytics: at most 5 errors per page load');
  // a real JSON.parse message quotes the text it read, that text's own quotes included (V8: whole when short, else
  // about 10 characters each side of the fault). Both the engine's own error and V8's wording of it, for other engines.
  const leak = run(); let real; try { JSON.parse('{"a":"Mum","b":x}'); } catch (e) { real = e; }
  ok(real instanceof SyntaxError, 'fixture: that text really fails JSON.parse');
  leak.fire('error', { message: real.message, error: real });
  leak.fire('error', { message: 'Unexpected token \'x\', "{"a":"Mum","b":x}" is not valid JSON' });
  known(!/Mum/.test(JSON.stringify(leak.events())), 'analytics: scrub() leaks short text that itself holds quotes: the JSON.parse message for {"a":"Mum","b":x} pairs the wrong quotes and sends Mum (latent: only an uncaught parse error reaches it)');
  const comma = run(); comma.fire('error', { message: 'bad amount 2,400,000' });
  known(!/2,400,000/.test(JSON.stringify(comma.events())), 'analytics: scrub() keeps a grouped amount ("2,400,000"): only runs of 5+ digits are stripped, though its comment says amounts go');

  // delivery
  const end = run(); end.clock.now += 120000; end.fire('pagehide'); end.fire('pagehide');
  ok(end.names() === 'session_start,pageview,session_end' && end.events()[2].properties.duration_bucket === '60-300', 'analytics: leaving sends the queue and one session_end with a coarse duration');
  const hide = run(); hide.fire('visibilitychange'); const n0 = hide.sent.length; hide.document.visibilityState = 'hidden'; hide.fire('visibilitychange');
  ok(n0 === 0 && hide.sent.length === 1, 'analytics: hiding the tab flushes, showing it does not');
  ['refuses', 'none'].forEach(b => { const f = run({ beacon: b }); f.tick(); ok(!f.sent.length && f.fetched.length === 1, 'analytics: beacon ' + b + ' → one fetch instead, not both'); });
  let threw = false; try { const b = run({ blocked: true }); b.tick(); ok(b.names() === 'session_start,pageview', 'analytics: blocked storage still counts the visit'); } catch (e) { threw = true; }
  ok(!threw, 'analytics: blocked storage never throws into the page');

  // clicks
  const c = run(); c.tick(); const base = c.events().length;
  c.fire('click', { target: link('https://openinsurance.dawnstudio.app/#d-how-much-cover') }); c.fire('click', { target: link('mailto:someone@home.com') }); c.fire('click', { target: null }); c.tick();
  ok(c.events().length === base, 'analytics: a same-site or mailto click sends nothing');
  c.fire('click', { target: link('https://www.ia.org.hk/en/file.html?q=private') });
  const btn = { getAttribute: k => (k === 'data-cta' ? 'go' : null), parentNode: null };
  c.fire('click', { target: { getAttribute: () => null, parentNode: btn } }); c.tick();
  const got = c.events().slice(base);
  ok(got.length === 2 && got[0].event === 'outbound' && got[0].properties.dest === 'www.ia.org.hk' && !/private/.test(JSON.stringify(got)) && got[1].properties.cta_id === 'go', 'analytics: an outbound click sends the host only; a data-cta is found from a child');
  const sc = run(); // the Space's inputs: typing is never listened to
  ok(!['input', 'change', 'keydown', 'keyup', 'submit', 'paste'].some(t => sc.on[t]), 'analytics: no listener on typing, so the Space\'s "not even to our analytics" promise holds');
}
{
  // the page's own #d- click and hashchange listeners, executed (they were checked by source regex only)
  const vm = require('vm');
  const src = /<script>(const L=[\s\S]*?)<\/script>/.exec(page)[1], on = {};
  const add = (t, f) => { on[t] = f; };
  const outer = { tagName: 'DETAILS', open: false, parentElement: null };
  const card = { more: { open: false }, scrolled: 0, parentElement: outer, querySelector() { return this.more; }, scrollIntoView() { this.scrolled++; } };
  const btn = () => ({ setAttribute() {} }), els = { 'b-en': btn(), 'b-zh': btn(), 'd-lapse': card };
  const location = { href: 'https://openinsurance.dawnstudio.app/', search: '', hash: '', pathname: '/' };
  vm.runInNewContext(src, { window: { addEventListener: add }, URL, URLSearchParams, Date, location, history: {}, document: { documentElement: {}, querySelectorAll: () => [], getElementById: id => els[id] || null, addEventListener: add } });
  ok(!card.more.open, 'page boots with the pack, Space and calculator scripts all missing: no throw, cards closed');
  on.click({ target: { closest: () => ({ getAttribute: () => '#d-lapse' }) } });
  ok(card.more.open && outer.open && card.scrolled === 0, 'a click on a #d- link opens the card and any details around it; the browser does the scroll');
  card.more.open = false; location.hash = '#d-lapse'; on.hashchange();
  ok(card.more.open && card.scrolled === 1, 'back / forward to #d-<id> opens the card and scrolls to it');
  let threw = false; try { on.click({ target: { closest: () => null } }); on.click({}); location.hash = '#gone'; on.hashchange(); location.hash = ''; on.hashchange(); } catch (e) { threw = true; }
  ok(!threw && card.scrolled === 1, 'other clicks, an unknown hash or no hash: nothing opens, nothing throws');
}
{
  // calc.js in a browser: it must follow a Space that is redrawn whole (load a copy / forget), not only typing
  const vm = require('vm'), observers = [];
  const window = { MutationObserver: class { constructor(f) { this.f = f; } observe(el, opt) { observers.push({ f: this.f, el, opt }); } } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'calc.js'), 'utf8'), { window });
  let vals = { income: '100', years: '2', debts: '0', education: '0', savings: '0', cover: '0' };
  const spEl = { addEventListener() {}, querySelectorAll: () => Object.entries(vals).map(([k, value]) => ({ getAttribute: () => k, value })), querySelector: () => ({ value: 'CAD' }) };
  const el = { innerHTML: '' }, yours = () => el.innerHTML.split('<details')[0];
  window.OpenInsuranceCalc.mount(el, 'en', spEl, { D, SP });
  ok(yours().includes('<strong>CAD 200</strong>') && observers.length === 1 && observers[0].el === spEl && observers[0].opt.childList === true, 'calculator: exposed on window and watches the Space element for redraws');
  vals = {}; observers[0].f();
  ok(!yours().includes('200') && yours().includes('is-missing'), 'calculator: after "Forget everything" the old numbers leave the screen');
  window.OpenInsuranceCalc.mount(el, 'zh', spEl, { D, SP }); vals = { income: '7' }; observers[0].f();
  ok(observers.length === 1 && yours().includes('CAD 7') && yours().includes('教學例子'), 'calculator: after a language switch the one observer redraws in the new language');
}

botCheckSeam().catch(e => ok(false, 'bot check: ' + e.message)).then(() => process.argv.includes('--live') ? live() : process.argv.includes('--live32') ? live32() : process.argv.includes('--live33') ? live33() : process.argv.includes('--live34') ? live34() : process.argv.includes('--live35') ? live35() : process.argv.includes('--live36') ? live36() : process.argv.includes('--live37') ? live37() : process.argv.includes('--live38') ? live38() : process.argv.includes('--live39') ? live39() : process.argv.includes('--live40') ? live40() : process.argv.includes('--live41') ? live41() : process.argv.includes('--live42') ? live42() : process.argv.includes('--live43') ? live43() : process.argv.includes('--live44') ? live44() : process.argv.includes('--live45') ? live45() : process.argv.includes('--live46') ? live46() : process.argv.includes('--live47') ? live47() : process.argv.includes('--live48') ? live48() : process.argv.includes('--live49') ? live49() : process.argv.includes('--live50') ? live50() : process.argv.includes('--live51') ? live51() : process.argv.includes('--live52') ? live52() : process.argv.includes('--live53') ? live53() : null).catch(e => ok(false, 'live: ' + e.message)).then(() => {
  console.log(passed + ' passed, ' + failed + ' failed' + (knownBugs ? ', ' + knownBugs + ' known bugs (not failing)' : '') + (refusedPages.length ? ', ' + refusedPages.length + ' pages refused, not re-read' : ''));
  process.exit(failed ? 1 : 0);
});
