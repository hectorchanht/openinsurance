/* OpenInsurance teaching calculator — roadmap step 4.
 * The family's own Space numbers in, the pack's how-much-cover method out, line by line, in this browser.
 *  - One method: every sum goes through OpenInsuranceDissections.coverGap (dissections.js), the same function
 *    the dissection's worked family is checked against. This file computes nothing of its own.
 *  - One source of the numbers: the Space (space.js on the shared Dawn Space module). The calculator reads the
 *    Space's own fields as rendered on the page and parses them with the Space's own setNumber; it keeps no copy
 *    and stores nothing.
 *  - Labelled teaching example, never a verdict. Blank inputs are named plainly and never guessed: no total
 *    until all six are filled in.
 *  - Private: no network call, no analytics hook, no data-cta.
 * Not built here (GRILLING Q1c / Q1d, OPEN, wait for the founder): the lapse-trap view (premium as a share of
 * income) and any depth beyond one screen (inflation, returns, tax).
 * Exposes window.OpenInsuranceCalc and module.exports for tests.
 */
(function (root) {
  'use strict';

  var UI = {
    en: {
      label: 'Teaching example', notAdvice: 'One method, worked through your own numbers. Not advice, and not a verdict on what to buy.',
      yearsUnit: 'years', blank: 'blank',
      yearsTotal: 'Income replaced over those years', needs: 'What the family would need, by this method', gap: 'The gap this method counts',
      missing: 'Blank in your Space, so no total is shown (the calculator does not guess): ',
      fill: 'Fill them in under “Our numbers” above — enter 0 where the family has none.',
      tooLarge: 'These numbers are too large to add up here. Check them in your Space.',
      gapPos: 'By this method, the gap is ', gapPosEnd: ': cover this method counts as missing.',
      gapNeg: 'By this method, what the family already holds is ', gapNegEnd: ' more than it counts as needed.',
      leavesOut: 'What it leaves out: inflation, investment returns, tax, and whether the family can keep paying a premium. The method itself is explained in ',
      dissection: 'How much cover does a family need?',
      worked: 'Check the method on the pack’s worked family (made-up numbers)',
      workedLead: 'The same function, fed the dissection’s worked family. It must land on the dissection’s own answer.',
      noSpace: 'The calculator reads your Space, which could not load. Nothing was computed.'
    },
    zh: {
      label: '教學例子', notAdvice: '一種計法，用你自己嘅數字逐行計。唔係建議，亦唔係叫你買乜嘅結論。',
      yearsUnit: '年', blank: '未填',
      yearsTotal: '呢幾年要替代嘅收入', needs: '按呢個計法，屋企需要嘅錢', gap: '按呢個計法嘅缺口',
      missing: '你嘅 Space 入面仲有未填嘅數，所以唔計總數（計算機唔會估）：',
      fill: '喺上面「我哋嘅數字」填返——冇嘅就填 0。',
      tooLarge: '呢啲數大到喺度加唔到。喺你嘅 Space 再核對一次。',
      gapPos: '按呢個計法，缺口係 ', gapPosEnd: '：即係呢個計法認為未有嘅保額。',
      gapNeg: '按呢個計法，屋企已有嘅比需要嘅多 ', gapNegEnd: '。',
      leavesOut: '冇計到嘅：通脹、投資回報、稅，同屋企係咪長期供得起保費。計法本身喺拆解度解釋：',
      dissection: '一個家庭需要幾多保額？',
      worked: '用內容包嘅示範家庭（教學編作）驗證計法',
      workedLead: '同一個 function，輸入拆解入面嘅示範家庭，一定要計到拆解自己嘅答案。',
      noSpace: '計算機要讀你嘅 Space，但 Space 載入唔到，所以乜都冇計。'
    }
  };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return n.toLocaleString('en-US', { maximumFractionDigits: 2 }); }

  // The Space's numbers as the page shows them, parsed by the Space's own rules (no second parser).
  function read(spEl, SP) {
    var s = SP.empty();
    if (spEl && spEl.querySelectorAll) {
      Array.prototype.forEach.call(spEl.querySelectorAll('[data-num]'), function (i) { SP.setNumber(s, i.getAttribute('data-num'), i.value); });
      var c = spEl.querySelector('[data-sp="currency"]');
      if (c) SP.setCurrency(s, c.value);
    }
    return { numbers: s.numbers, currency: s.currency };
  }

  // One worked sum, line by line. deps: { D: OpenInsuranceDissections, SP: OpenInsuranceSpace }.
  function lines(lang, input, deps) {
    var l = lang === 'zh' ? 'zh' : 'en', u = UI[l], n = input.numbers || {}, cur = input.currency || '';
    var g = deps.D.coverGap(n), miss = {};
    (g.missing || []).forEach(function (k) { miss[k] = true; });
    var label = function (id) { var f = deps.SP.NUMBERS.filter(function (x) { return x.id === id; })[0]; return f ? f[l] : id; };
    var money = function (v) { return cur + ' ' + num(v); };
    var row = function (op, text, val, cls) {
      return '<li class="calc-row' + (cls ? ' ' + cls : '') + '"><span class="calc-op" aria-hidden="true">' + op + '</span><span class="calc-label">' + esc(text) +
        '</span><span class="calc-val">' + val + '</span></li>';
    };
    var input1 = function (op, id) {
      return row(op, label(id), miss[id] ? '<span class="calc-blank">' + esc(u.blank) + '</span>' :
        esc(id === 'years' ? num(n[id]) + ' ' + u.yearsUnit : money(n[id])), miss[id] ? 'is-blank' : '');
    };
    var total = function (text, v) { return row('=', text, typeof v === 'number' ? '<strong>' + esc(money(v)) + '</strong>' : '<span class="calc-blank">—</span>', 'is-total'); };
    var h = ['<ol class="calc-lines">',
      input1('', 'income'), input1('×', 'years'), total(u.yearsTotal, g.yearsTotal),
      input1('+', 'debts'), input1('+', 'education'), total(u.needs, g.needs),
      input1('−', 'savings'), input1('−', 'cover'), total(u.gap, g.gap), '</ol>'];
    return { html: h.join(''), g: g, money: money, label: label };
  }

  function renderHTML(lang, input, deps) {
    var l = lang === 'zh' ? 'zh' : 'en', u = UI[l];
    if (!deps || !deps.D || !deps.SP) return '<p class="sp-warn" role="status">' + esc(UI[l].noSpace) + '</p>';
    var L = lines(l, input, deps), g = L.g, h = [];
    h.push('<p class="calc-tag"><span class="tl t-illustrative">' + esc(u.label) + '</span><span>' + esc(u.notAdvice) + '</span></p>');
    h.push(L.html);
    if (g.missing && g.missing.length) {
      h.push('<p class="calc-say is-missing" role="status">' + esc(u.missing) + esc(g.missing.map(L.label).join(l === 'zh' ? '、' : ', ')) +
        (l === 'zh' ? '。' : '. ') + '<a href="#space">' + esc(u.fill) + '</a></p>');
    } else if (g.tooLarge) {
      h.push('<p class="calc-say is-missing" role="status">' + esc(u.tooLarge) + '</p>');
    } else if (g.gap > 0) {
      h.push('<p class="calc-say" role="status">' + esc(u.gapPos) + '<strong>' + esc(L.money(g.gap)) + '</strong>' + esc(u.gapPosEnd) + '</p>');
    } else {
      h.push('<p class="calc-say" role="status">' + esc(u.gapNeg) + '<strong>' + esc(L.money(-g.gap)) + '</strong>' + esc(u.gapNegEnd) + '</p>');
    }
    h.push('<p class="calc-note">' + esc(u.leavesOut) + '<a href="#d-how-much-cover">' + esc(u.dissection) + '</a>' + (l === 'zh' ? '。' : '.') + '</p>');
    var W = deps.D.WORKED_FAMILY;
    h.push('<details class="calc-worked" data-calc="worked"><summary>' + esc(u.worked) + '</summary><p class="calc-note">' + esc(u.workedLead) + '</p>' +
      lines(l, { numbers: W, currency: W.currency }, deps).html + '</details>');
    return h.join('');
  }

  var current = null;
  function mount(el, lang, spEl, deps) {
    current = function () { el.innerHTML = deps && deps.D && deps.SP ? renderHTML(lang, read(spEl, deps.SP), deps) : renderHTML(lang, {}, null); };
    current();
    if (spEl && !spEl.__openinsuranceCalc) { // wire once; a language switch only swaps `current`
      spEl.__openinsuranceCalc = true;
      // Registered after the Space's own handler, so the Space has already parsed and saved the number.
      if (spEl.addEventListener) spEl.addEventListener('change', function () { current(); });
      // A load / forget / language switch redraws the Space: follow it.
      if (root && root.MutationObserver) new root.MutationObserver(function () { current(); }).observe(spEl, { childList: true });
    }
  }

  var api = { UI: UI, read: read, renderHTML: renderHTML, mount: mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenInsuranceCalc = api;
})(typeof window !== 'undefined' ? window : null);
