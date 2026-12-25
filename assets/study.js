/* Cloud study layer: immediate MCQ feedback, per-item rating, spaced repetition queue. */
(function () {
  'use strict';
  var KEY = 'osfinal.v1.study';
  var DAY = 86400000;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function now() { return Date.now(); }

  function mark(id, state, label) {
    var s = load();
    s[id] = { st: state, t: now(), lb: label || (s[id] && s[id].lb) || '' };
    save(s);
  }
  function stateOf(id) { var s = load(); return s[id] || null; }

  /* ---------- rating buttons ---------- */
  function buildRate(id, label) {
    var wrap = document.createElement('div');
    wrap.className = 'rate';
    wrap.setAttribute('data-rate-for', id);
    [['again', 'راجع تاني'], ['ok', 'تمام'], ['easy', 'سهل']].forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'r-' + p[0];
      b.textContent = p[1];
      b.addEventListener('click', function () {
        mark(id, p[0], label);
        paint(wrap, p[0]);
      });
      wrap.appendChild(b);
    });
    var cur = stateOf(id);
    paint(wrap, cur ? cur.st : null);
    return wrap;
  }
  function paint(wrap, st) {
    Array.prototype.forEach.call(wrap.querySelectorAll('button'), function (b) {
      var on = (st === 'again' && b.classList.contains('r-again')) ||
               (st === 'ok' && b.classList.contains('r-ok')) ||
               (st === 'easy' && b.classList.contains('r-easy'));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ---------- MCQ immediate feedback ---------- */
  var wrongNow = [];
  function wireQa(box, page) {
    var opts = Array.prototype.slice.call(box.querySelectorAll('.opt'));
    if (!opts.length) return;
    var sec = box.closest('section');
    var qIdx = Array.prototype.indexOf.call(document.querySelectorAll('.qa-box'), box) + 1;
    var qid = page + '#' + (sec ? sec.id : 'q') + ':mcq-' + qIdx;
    var fb = document.createElement('p');
    fb.className = 'fb';
    var body = box.querySelector('.qa-body');
    var sum = box.querySelector('summary');

    function choose(li) {
      if (box.classList.contains('answered')) return;
      box.classList.add('answered');
      var right = li.classList.contains('right');
      li.classList.add(right ? 'pick-right' : 'pick-wrong');
      fb.className = 'fb ' + (right ? 'ok' : 'no');
      fb.textContent = right ? 'صح' : 'غلط، الإجابة الصح معلّمة فوق';
      if (body) body.appendChild(fb);
      box.open = true;
      if (!right) wrongNow.push(box);
      var host = box.closest('section') || document;
      if (host.querySelector) {
        var target = host.querySelector('.retry-wrong');
        if (target) target.hidden = false;
      }
      mark(qid, right ? 'ok' : 'again', 'سؤال ' + qIdx + ' · ' + ((sec && sec.querySelector('h2')) ? sec.querySelector('h2').textContent : ''));
    }
    opts.forEach(function (li) { li.addEventListener('click', function () { choose(li); }); });
    var rateHost = body || box;
    rateHost.appendChild(buildRate(qid + ':mcq'));
  }

  /* ---------- retry only the wrong ones ---------- */
  function wireRetry(page) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'retry-wrong';
    btn.textContent = 'راجع الغلط بس';
    btn.hidden = true;
    btn.addEventListener('click', function () {
      wrongNow.forEach(function (box) {
        box.classList.remove('answered');
        box.open = false;
        Array.prototype.forEach.call(box.querySelectorAll('.opt'), function (li) {
          li.classList.remove('pick-right', 'pick-wrong');
        });
        var fb = box.querySelector('.fb');
        if (fb) fb.remove();
      });
      wrongNow = [];
      btn.hidden = true;
      if (wrongNow.length === 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    var qa = document.querySelector('.qa-box');
    if (qa) {
      var sec = qa.closest('section');
      var head = sec ? sec.querySelector('.sec-head') : null;
      if (head && head.parentNode) head.parentNode.insertBefore(btn, head.nextSibling);
    }
  }

  /* ---------- active recall blocks ---------- */
  function wireAsk(page) {
    Array.prototype.forEach.call(document.querySelectorAll('.ask'), function (a, i) {
      var sec = a.closest('section');
      var id = page + '#' + (sec ? sec.id : 'ask' + i) + ':recall';
      var label = 'تذكّر · ' + (sec && sec.querySelector('h2') ? sec.querySelector('h2').textContent : 'سؤال');
      var d = a.querySelector('details');
      if (d) d.addEventListener('toggle', function () { if (d.open) mark(id, stateOf(id) ? stateOf(id).st : 'ok', label); });
      var rate = buildRate(id, label);
      a.appendChild(rate);
    });
  }


  /* ---------- term clips: play in view, pause out of view ---------- */
  function wireTerms() {
    var io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var box = en.target, v = box.querySelector('video');
          if (!v) return;
          if (en.isIntersecting) {
            if (!box.dataset.audioOn) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
          } else { v.pause(); }
        });
      }, { threshold: 0.35 });
    }
    Array.prototype.forEach.call(document.querySelectorAll('.termvid'), function (box) {
      if (io) io.observe(box);
      var btn = box.querySelector('.sound');
      var v = box.querySelector('video');
      var audio = null;
      if (btn) {
        btn.addEventListener('click', function () {
          var src = btn.getAttribute('data-audio');
          if (!src) return;
          if (!audio) {
            audio = new Audio(src);
            audio.addEventListener('ended', function () {
              btn.setAttribute('aria-pressed', 'false');
              btn.textContent = btn.getAttribute('data-label') || 'اسمع الشرح';
              delete box.dataset.audioOn;
              if (v) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
            });
          }
          if (!audio.paused) {
            audio.pause();
            btn.setAttribute('aria-pressed', 'false');
            btn.textContent = btn.getAttribute('data-label') || 'اسمع الشرح';
            delete box.dataset.audioOn;
            if (v) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
            return;
          }
          box.dataset.audioOn = '1';
          if (v) v.pause();
          btn.setAttribute('aria-pressed', 'true');
          btn.textContent = 'اقفل الصوت';
          audio.currentTime = 0;
          var pp = audio.play(); if (pp && pp.catch) pp.catch(function () {});
        });
      }
    });
  }

  /* ---------- home queue ---------- */
  function wireQueue() {
    var host = document.querySelector('[data-queue]');
    if (!host) return;
    var s = load(), items = [];
    Object.keys(s).forEach(function (k) {
      var it = s[k];
      if (!it || !it.t) return;
      var age = now() - it.t;
      if (it.st === 'again' || (it.st === 'ok' && age > 2 * DAY) || (it.st === 'easy' && age > 7 * DAY)) {
        items.push({ id: k, st: it.st, age: age, lb: it.lb || '' });
      }
    });
    items.sort(function (a, b) { return (a.st === 'again' ? 0 : 1) - (b.st === 'again' ? 0 : 1) || b.age - a.age; });
    items = items.slice(0, 6);
    if (!items.length) {
      host.innerHTML = '<p class="due-empty">مفيش حاجة مستنية النهاردة. علّم على أي سؤال بـ«راجع تاني» وهيظهر هنا.</p>';
      return;
    }
    var ul = document.createElement('ul');
    ul.className = 'due';
    items.forEach(function (it) {
      var parts = it.id.split('#');
      var page = parts[0], anchor = parts[1] || '';
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = page + '.html' + (anchor ? '#' + anchor : '');
      a.textContent = it.lb || (anchor ? anchor.replace(/:mcq.*/, ' · سؤال').replace(':recall', ' · تذكّر') : page);
      var w = document.createElement('span');
      w.className = 'd-when';
      w.textContent = it.st === 'again' ? 'محتاج مراجعة' : 'من فترة';
      li.appendChild(a); li.appendChild(w);
      ul.appendChild(li);
    });
    host.innerHTML = '';
    host.appendChild(ul);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var page = (document.body && document.body.getAttribute('data-page')) || 'page';
    Array.prototype.forEach.call(document.querySelectorAll('.qa-box'), function (b) { wireQa(b, page); });
    wireRetry(page);
    wireAsk(page);
    wireTerms();
    wireQueue();
  });
})();
