/* ==========================================================================
   OS Final — interactive sandboxes (no libraries, all maths computed live)
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var T = function (v) { return '(' + v.join(', ') + ')'; };

  /* ======================================================================
     BANKER SANDBOX
     ====================================================================== */
  function initBanker(box) {
    var N = +box.getAttribute('data-n');
    var M = +box.getAttribute('data-m');
    var letters = ['A', 'B', 'C', 'D'];
    var seed = { max: [], alloc: [], av: [] };

    function readCells(kind, i, j) {
      var el = box.querySelector('input[data-k="' + kind + '"][data-p="' + i + '"][data-r="' + j + '"]');
      return el ? Math.max(0, Math.min(99, parseInt(el.value, 10) || 0)) : 0;
    }
    function readAvail(j) {
      var el = box.querySelector('input[data-k="av"][data-r="' + j + '"]');
      return el ? Math.max(0, Math.min(99, parseInt(el.value, 10) || 0)) : 0;
    }
    function readState() {
      var max = [], alloc = [], av = [];
      for (var i = 0; i < N; i++) {
        max.push([]); alloc.push([]);
        for (var j = 0; j < M; j++) { max[i].push(readCells('max', i, j)); alloc[i].push(readCells('alloc', i, j)); }
      }
      for (var k = 0; k < M; k++) av.push(readAvail(k));
      return { max: max, alloc: alloc, av: av };
    }
    function needOf(st) {
      return st.max.map(function (row, i) { return row.map(function (v, j) { return Math.max(0, v - st.alloc[i][j]); }); });
    }
    function le(a, b) { for (var i = 0; i < a.length; i++) { if (a[i] > b[i]) return false; } return true; }

    /* safety run, with the reason for every pick */
    function safety(av, alloc, need) {
      var work = av.slice(), done = [], order = [], steps = [];
      for (var i = 0; i < alloc.length; i++) done.push(false);
      while (true) {
        var pick = -1;
        for (var p = 0; p < alloc.length; p++) {
          if (!done[p] && le(need[p], work)) { pick = p; break; }
        }
        if (pick < 0) break;
        var blocked = [];
        for (var q = 0; q < alloc.length; q++) {
          if (!done[q] && q !== pick) {
            var bad = -1;
            for (var r = 0; r < M; r++) if (need[q][r] > work[r]) { bad = r; break; }
            if (bad >= 0) blocked.push({ p: q, r: bad, need: need[q][bad], have: work[bad] });
          }
        }
        var before = work.slice();
        work = work.map(function (v, k) { return v + alloc[pick][k]; });
        done[pick] = true;
        order.push(pick);
        steps.push({ p: pick, need: need[pick].slice(), before: before, after: work.slice(), blocked: blocked.slice(0, 2) });
      }
      return { safe: done.every(Boolean), order: order, steps: steps };
    }

    function pill(txt, cls) { return '<span class="pg-pill ' + cls + '">' + txt + '</span>'; }

    function render() {
      var st = readState();
      var need = needOf(st);

      /* --- Need table */
      var h = '<div class="tbl-wrap"><table class="tbl play-tbl"><thead><tr><th>العملية</th>';
      for (var j = 0; j < M; j++) h += '<th class="pg-h">Need ' + letters[j] + '</th>';
      h += '<th class="pg-h">Need</th></tr></thead><tbody>';
      for (var i = 0; i < N; i++) {
        h += '<tr><th>P' + i + '</th>';
        for (var j2 = 0; j2 < M; j2++) h += '<td class="num">' + need[i][j2] + '</td>';
        h += '<td class="num pg-tuple">' + T(need[i]) + '</td></tr>';
      }
      h += '</tbody></table></div>';
      $('#pgNeed', box).innerHTML = h;

      /* --- safety run */
      var res = safety(st.av, st.alloc, need);
      var out = '';
      if (!res.steps.length) {
        out += '<div class="pg-verdict bad">' + pill('Unsafe', 'bad') +
               '<span>مفيش ولا عملية واحدة Need بتاعتها ≤ Work = ' + T(st.av) + '، فمفيش safe sequence.</span></div>';
      } else {
        out += '<div class="pg-verdict ' + (res.safe ? 'ok' : 'bad') + '">' +
               pill(res.safe ? 'Safe' : 'Unsafe', res.safe ? 'ok' : 'bad') +
               '<span>' + (res.safe
                 ? 'كل العمليات قدرت تخلص. التسلسل: <b>&lt;' + res.order.map(function (p) { return 'P' + p; }).join(', ') + '&gt;</b>'
                 : 'العمليات ' + res.order.map(function (p) { return 'P' + p; }).join(', ') + ' خلصت، والباقي مش قادر يتحرك.') +
               '</span></div>';
        out += '<ol class="pg-steps">';
        res.steps.forEach(function (s, k) {
          out += '<li><div class="pgs-top"><b>P' + s.p + '</b>' +
                 '<span class="pgs-need">Need ' + T(s.need) + '</span></div>' +
                 '<div class="pgs-flow"><span class="num">' + T(s.before) + '</span>' +
                 '<span class="arrow">+</span><span class="num dim">' + T(st.alloc[s.p]) + '</span>' +
                 '<span class="arrow">=</span><span class="num ok">' + T(s.after) + '</span></div>';
          if (s.blocked.length) {
            out += '<div class="pgs-why">' + s.blocked.map(function (b) {
              return 'P' + b.p + ' مش نافعة: ' + letters[b.r] + ' محتاجة ' + b.need + ' والمتاح ' + b.have;
            }).join(' · ') + '</div>';
          }
          out += '</li>';
        });
        out += '</ol>';
      }
      $('#pgSafety', box).innerHTML = out;
    }

    /* --- request */
    function runRequest() {
      var st = readState();
      var need = needOf(st);
      var p = parseInt($('#pgProc', box).value.replace('P', ''), 10) || 0;
      var req = [];
      for (var j = 0; j < M; j++) {
        var el = box.querySelector('input[data-k="req"][data-r="' + j + '"]');
        req.push(el ? Math.max(0, Math.min(99, parseInt(el.value, 10) || 0)) : 0);
      }
      var out = '';
      var overNeed = req.some(function (v, k) { return v > need[p][k]; });
      var overAvail = req.some(function (v, k) { return v > st.av[k]; });

      out += '<div class="pg-check"><span class="pg-n">1</span>' +
             '<span class="ck">Request ' + T(req) + ' ≤ Need[P' + p + '] ' + T(need[p]) + '?</span>' +
             (overNeed ? pill('لأ', 'bad') : pill('أيوة', 'ok')) + '</div>';
      if (overNeed) {
        out += '<div class="pg-verdict bad">' + pill('Error', 'bad') +
               '<span>الطلب أكبر من اللي العملية أعلنته، فده خطأ مش انتظار.</span></div>';
        $('#pgReqOut', box).innerHTML = out; return;
      }
      out += '<div class="pg-check"><span class="pg-n">2</span>' +
             '<span class="ck">Request ' + T(req) + ' ≤ Available ' + T(st.av) + '?</span>' +
             (overAvail ? pill('لأ', 'bad') : pill('أيوة', 'ok')) + '</div>';
      if (overAvail) {
        out += '<div class="pg-verdict bad">' + pill('تستنى', 'bad') +
               '<span>مفيش موارد كفاية دلوقتي، فالعملية تستنى من غير ما نلمس الحالة.</span></div>';
        $('#pgReqOut', box).innerHTML = out; return;
      }

      var av2 = st.av.map(function (v, k) { return v - req[k]; });
      var al2 = st.alloc.map(function (r) { return r.slice(); });
      al2[p] = al2[p].map(function (v, k) { return v + req[k]; });
      var nd2 = need.map(function (r) { return r.slice(); });
      nd2[p] = nd2[p].map(function (v, k) { return v - req[k]; });

      out += '<div class="pg-check"><span class="pg-n">3</span><span class="ck-ar">تخصيص مؤقت للحالة الجديدة:</span>' +
             '<span class="ck-list">' +
             '<span>Available <span class="op">' + T(av2) + '</span></span>' +
             '<span>Allocation[P' + p + '] <span class="op">' + T(al2[p]) + '</span></span>' +
             '<span>Need[P' + p + '] <span class="op">' + T(nd2[p]) + '</span></span>' +
             '</span></div>';

      var res = safety(av2, al2, nd2);
      out += '<div class="pg-check"><span class="pg-n">4</span>' +
             '<span class="ck-ar">خوارزمية السلامة على الحالة الجديدة:</span>' +
             (res.safe ? pill('Safe', 'ok') : pill('Unsafe', 'bad')) + '</div>';
      if (res.safe) {
        out += '<div class="pg-verdict ok">' + pill('يتنفذ', 'ok') +
               '<span>الحالة بعد التخصيص safe، والتسلسل <b class="op">&lt;' + res.order.map(function (x) { return 'P' + x; }).join(', ') + '&gt;</b>، فالطلب بيتنفذ فورًا.</span></div>';
      } else {
        var done = res.order.map(function (x) { return 'P' + x; }).join(', ');
        out += '<div class="pg-verdict bad">' + pill('يترفض', 'bad') +
               '<span>' + (done
                 ? 'الحالة بقت unsafe: <b class="op">' + done + '</b> بس اللي قدرت تخلص. فالعملية تستنى والحالة ترجع زي ما كانت.'
                 : 'الحالة بقت unsafe: مفيش أي عملية قدرت تخلص بالموارد الفاضلة. فالعملية تستنى والحالة ترجع زي ما كانت.') +
               '</span></div>';
      }
      $('#pgReqOut', box).innerHTML = out;
    }

    /* remember the doctor's numbers for the reset button */
    for (var i = 0; i < N; i++) {
      seed.max.push([]); seed.alloc.push([]);
      for (var j = 0; j < M; j++) { seed.max[i].push(readCells('max', i, j)); seed.alloc[i].push(readCells('alloc', i, j)); }
    }
    for (var k = 0; k < M; k++) seed.av.push(readAvail(k));

    box.addEventListener('input', function (e) {
      if (e.target.classList.contains('pin')) render();
    });
    box.addEventListener('change', function (e) {
      if (e.target.classList.contains('pin')) render();
    });
    $('#pgReset', box).addEventListener('click', function () {
      for (var i = 0; i < N; i++) {
        for (var j = 0; j < M; j++) {
          box.querySelector('input[data-k="max"][data-p="' + i + '"][data-r="' + j + '"]').value = seed.max[i][j];
          box.querySelector('input[data-k="alloc"][data-p="' + i + '"][data-r="' + j + '"]').value = seed.alloc[i][j];
        }
      }
      for (var k = 0; k < M; k++) box.querySelector('input[data-k="av"][data-r="' + k + '"]').value = seed.av[k];
      render();
      $('#pgReqOut', box).innerHTML = '<p class="pg-idle">اختار عملية واكتب طلب، وبعدين اضغط «جرّب الطلب».</p>';
    });
    $('#pgReq', box).addEventListener('click', runRequest);
    $('#pgReqOut', box).innerHTML = '<p class="pg-idle">اختار عملية واكتب طلب، وبعدين اضغط «جرّب الطلب».</p>';
    render();
  }

  /* ======================================================================
     PAGE REPLACEMENT STEPPER
     ====================================================================== */
  function initPr(box) {
    var algo = 'fifo', at = 0, run = null;

    function parseRef() {
      return ($('#prRef', box).value || '').split(/[^0-9]+/).filter(function (x) { return x !== ''; })
        .map(function (x) { return parseInt(x, 10); }).slice(0, 40);
    }
    function frames() { return Math.max(1, Math.min(7, parseInt($('#prFrames', box).value, 10) || 3)); }

    function build(rs, nf, kind) {
      var fr = [], steps = [], faults = 0, hits = 0, entered = {}, lastUse = {};
      rs.forEach(function (p, idx) {
        var step = { p: p, idx: idx, hit: false, victim: null, why: '', fr: null, at: idx + 1 };
        if (fr.indexOf(p) > -1) {
          step.hit = true; hits++;
          lastUse[p] = idx + 1;
          step.why = 'الصفحة ' + p + ' موجودة أصلاً في الذاكرة، مفيش تغيير ومفيش fault.';
          if (kind === 'lru') fr.sort(function (a, b) { return lastUse[a] - lastUse[b]; });
        } else {
          faults++;
          if (fr.length < nf) {
            fr.push(p); entered[p] = idx + 1; lastUse[p] = idx + 1;
            step.why = 'فيه فريم فاضي، فالصفحة ' + p + ' دخلت من غير ما تخرج حاجة.';
          } else if (kind === 'fifo') {
            var v = fr[0], vAt = entered[v];
            fr.shift(); fr.push(p);
            delete entered[v]; entered[p] = idx + 1;
            step.victim = v;
            step.why = 'FIFO بيخرّج أقدم صفحة دخلت: ' + v + ' (دخلت في الخطوة ' + vAt + ')، فالصفحة ' + p + ' خدت مكانها.';
          } else if (kind === 'lru') {
            fr.sort(function (a, b) { return lastUse[a] - lastUse[b]; });
            var v2 = fr[0], used = lastUse[v2];
            fr.shift(); fr.push(p); lastUse[p] = idx + 1;
            step.victim = v2;
            step.why = 'LRU بيخرّج أقدم صفحة اتستخدمت: ' + v2 + ' (آخر استخدام في الخطوة ' + used + ')، فالصفحة ' + p + ' خدت مكانها.';
          } else {
            var best = -1, bi = 0;
            for (var i = 0; i < fr.length; i++) {
              var nx = rs.indexOf(fr[i], idx + 1);
              var d = nx === -1 ? Infinity : nx + 1;
              if (d > best) { best = d; bi = i; }
            }
            var v3 = fr[bi];
            fr[bi] = p;
            step.victim = v3;
            step.why = (best === Infinity)
              ? 'Optimal بيخرّج الصفحة اللي مش هتتستخدم تاني خالص: ' + v3 + '.'
              : 'Optimal بيخرّج أبعد صفحة عن الاستخدام الجاي: ' + v3 + ' (أقرب استخدام ليها عند الخطوة ' + best + ').';
          }
        }
        step.fr = fr.slice();
        step.faults = faults;
        step.hits = hits;
        steps.push(step);
      });
      return { steps: steps, faults: faults, hits: hits, nf: nf };
    }

    function render() {
      var rs = parseRef();
      var nf = frames();
      run = build(rs, nf, algo);
      if (at > run.steps.length) at = run.steps.length;
      if (at < 1 && run.steps.length) at = 1;

      var strip = '';
      rs.forEach(function (p, i) {
        var cls = 'rf' + (i + 1 === at ? ' now' : '') + (i + 1 < at ? ' done' : '');
        strip += '<span class="' + cls + '">' + p + '</span>';
      });
      $('#prStrip', box).innerHTML = strip;

      var cur = run.steps[at - 1];
      var fh = '';
      for (var i = 0; i < nf; i++) {
        var val = cur && i < cur.fr.length ? cur.fr[i] : '·';
        var isNew = cur && !cur.hit && cur.fr[i] === cur.p;
        fh += '<div class="fbox' + (val === '·' ? ' empty' : '') + (isNew ? ' new' : '') + '">' +
              '<span class="fb-k">F' + (i + 1) + '</span><span class="fb-v">' + val + '</span></div>';
      }
      $('#prFramesBox', box).innerHTML = fh;

      if (!cur) {
        $('#prVerdict', box).innerHTML = '<span class="pg-pill">لسه ما بدأتش</span>';
        $('#prWhy', box).textContent = 'اكتب string فيه أرقام واضغط «التالي».';
        $('#prCounts', box).textContent = '';
        return;
      }
      $('#prVerdict', box).innerHTML = cur.hit
        ? '<span class="pg-pill ok">Hit</span><span class="vline">الصفحة ' + cur.p + ' كانت موجودة</span>'
        : '<span class="pg-pill bad">Fault</span>' + (cur.victim !== null
            ? '<span class="vline">خرج <b>' + cur.victim + '</b> ودخل <b>' + cur.p + '</b></span>'
            : '<span class="vline">دخلت <b>' + cur.p + '</b> في فريم فاضي</span>');
      $('#prWhy', box).textContent = cur.why;
      $('#prCounts', box).innerHTML =
        '<span class="cnt">page faults: <b>' + cur.faults + '</b></span>' +
        '<span class="cnt">page hits: <b>' + cur.hits + '</b></span>' +
        '<span class="cnt dim">خطوة ' + at + ' من ' + run.steps.length + '</span>';
      $('#prNext', box).disabled = at >= run.steps.length;
      $('#prPrev', box).disabled = at <= 1;
    }

    $$('.seg-b', box).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.seg-b', box).forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        algo = b.getAttribute('data-algo');
        at = 0; render();
      });
    });
    ['#prFrames', '#prRef'].forEach(function (sel) {
      var el = $(sel, box);
      el.addEventListener('input', function () { at = 0; render(); });
      el.addEventListener('change', function () { at = 0; render(); });
    });
    $('#prNext', box).addEventListener('click', function () {
      if (at < run.steps.length) { at++; render(); }
    });
    $('#prPrev', box).addEventListener('click', function () {
      if (at > 1) { at--; render(); }
    });
    $('#prReset', box).addEventListener('click', function () { at = 1; render(); });
    at = 1; render();
  }


  /* ======================================================================
     LECTURE 8: address split + first/best/worst fit
     ====================================================================== */
  function initL8(box) {
    var psEl = $('#l8Ps', box), laEl = $('#l8La', box), reqEl = $('#l8Req', box);
    var holesEls = box.querySelectorAll('[data-l8h]');

    function p2(n) { return n > 0 && (n & (n - 1)) === 0; }

    function renderAddr() {
      var ps = parseInt(psEl.value, 10), la = parseInt(laEl.value, 10);
      var out = $('#l8AddrOut', box);
      if (!(ps > 0) || !(la >= 0)) {
        out.innerHTML = '<p class="pg-idle">اكتب مقاس صفحة أكبر من صفر، وعنوان من صفر وطالع.</p>';
        return;
      }
      var p = Math.floor(la / ps), d = la % ps;
      var bits = p2(ps) ? Math.round(Math.log(ps) / Math.LN2) : null;
      var h = '<div class="pg-check"><span class="ck-ar">رقم الصفحة p =</span>' +
              '<span class="ck">' + la + ' ÷ ' + ps + ' = ' + p + '</span></div>' +
              '<div class="pg-check"><span class="ck-ar">الـ offset d =</span>' +
              '<span class="ck">' + la + ' mod ' + ps + ' = ' + d + '</span></div>' +
              '<div class="pg-check"><span class="ck-ar">يعني العنوان في الصفحة</span>' +
              '<span class="ck">' + p + '</span><span class="ck-ar">عند البايت</span>' +
              '<span class="ck">' + d + '</span><span class="ck-ar">جواها.</span></div>';
      if (bits !== null) {
        h += '<div class="pg-check"><span class="ck-ar">ومقاس الصفحة قوة للـ 2، فالـ offset بياخد</span>' +
             '<span class="ck">' + bits + ' bits</span></div>';
      } else {
        h += '<div class="pg-check"><span class="ck-ar">ملاحظة: ' + ps +
             ' مش قوة للـ 2، وده مش مسموح في الـ paging الحقيقي.</span></div>';
      }
      out.innerHTML = h;
    }

    function renderFit() {
      var req = parseInt(reqEl.value, 10);
      var holes = [];
      for (var i = 0; i < holesEls.length; i++) {
        holes.push(parseInt(holesEls[i].value, 10) || 0);
      }
      var out = $('#l8FitOut', box);
      if (!(req > 0)) {
        out.innerHTML = '<p class="pg-idle">اكتب حجم طلب أكبر من صفر.</p>';
        return;
      }
      var fits = [], maxH = -1, maxI = -1;
      for (var k = 0; k < holes.length; k++) {
        if (holes[k] >= req) fits.push(k);
        if (holes[k] > maxH) { maxH = holes[k]; maxI = k; }
      }
      function line(name, idx, why) {
        return '<div class="pg-check"><span class="ck-ar">' + name + '</span>' +
               '<span class="ck">' + (idx === -1 ? 'مفيش hole تكفي' : 'H' + (idx + 1) + ' (' + holes[idx] + ')') +
               '</span><span class="ck-ar">' + why + '</span></div>';
      }
      var h = '';
      if (!fits.length) {
        h += '<div class="pg-check"><span class="ck-ar">مفيش أي hole كبيرة كفاية للطلب ده، فالعملية تستنى.</span></div>';
      } else {
        var first = fits[0], best = fits[0];
        for (var j = 1; j < fits.length; j++) if (holes[fits[j]] < holes[best]) best = fits[j];
        h += line('First-fit:', first, 'أول hole في الترتيب تكفي، والباقي فيها ' + (holes[first] - req));
        h += line('Best-fit:', best, 'أصغر hole تكفي، والباقي فيها ' + (holes[best] - req));
        h += line('Worst-fit:', maxI >= req ? maxI : -1,
                  maxI >= req ? 'أكبر hole موجودة، والباقي فيها ' + (holes[maxI] - req)
                              : 'أكبر hole مش كفاية');
      }
      out.innerHTML = h;
    }

    box.addEventListener('input', function (e) {
      if (e.target === psEl || e.target === laEl) renderAddr();
      else if (e.target === reqEl || e.target.hasAttribute('data-l8h')) renderFit();
    });
    box.addEventListener('change', function (e) {
      if (e.target === psEl || e.target === laEl) renderAddr();
      else if (e.target === reqEl || e.target.hasAttribute('data-l8h')) renderFit();
    });
    $('#l8Reset', box).addEventListener('click', function () {
      psEl.value = 1024; laEl.value = 2500; reqEl.value = 300;
      var seed = [150, 400, 250, 350, 700];
      for (var i = 0; i < holesEls.length; i++) holesEls[i].value = seed[i];
      renderAddr(); renderFit();
    });
    renderAddr(); renderFit();
  }

  var b = document.getElementById('bankerPlay');
  if (b) initBanker(b);
  var p = document.getElementById('prPlay');
  if (p) initPr(p);
  var l8 = document.getElementById('l8Play');
  if (l8) initL8(l8);
})();
