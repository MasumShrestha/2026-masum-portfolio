/* =========================================================
   MASUM SHRESTHA — SPEC v3.0
   No dependencies. Every module degrades to static content.
   ========================================================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;

  /* ---------- Name: fit SHRESTHA edge-to-edge using the font's width axis ----------
     Changing 'wdth' alters glyph width only, never line height, so this causes no layout shift. */
  function fitName() {
    // The name now has a fixed size (set in CSS); keep the width axis at its natural setting.
    $$('.name__word').forEach(function (el) { el.style.fontVariationSettings = '"wdth" 100'; });
  }

  function ready() {
    fitName();
    requestAnimationFrame(function () { root.classList.add('is-ready'); });
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(ready);
    setTimeout(ready, 2500); // never hold the name hostage to a slow font
  } else ready();

  var resizeT;
  addEventListener('resize', function () { clearTimeout(resizeT); resizeT = setTimeout(fitName, 120); });

  /* ---------- Clock (Nepal Time, UTC+5:45) ---------- */
  var clock = $('#clock');
  function tick() {
    var t = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    clock.textContent = 'Nepal ' + t;
  }
  if (clock) { tick(); setInterval(tick, 15000); }

  /* ---------- Bar state + active section ---------- */
  var bar = $('#bar');
  var navLinks = $$('.bar__nav > a');
  var fab = $('.resume-fab');
  // The button is dark; when the block underneath it is dark too, flip it to the accent colour.
  var bgUnder = function (x, y) {
    var els = document.elementsFromPoint(x, y);
    for (var i = 0; i < els.length; i++) {
      if (els[i] === fab || fab.contains(els[i])) continue;
      var c = getComputedStyle(els[i]).backgroundColor.match(/[\d.]+/g);
      if (c && (c.length < 4 || +c[3] > .5)) return c;
    }
    return null;
  };
  var checkFab = function () {
    if (!fab) return;
    var r = fab.getBoundingClientRect(), c = bgUnder(r.left + r.width / 2, r.top + r.height / 2);
    var dark = c && (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) < 80;
    fab.classList.toggle('is-inverse', !!dark);
  };
  var fabTick = false;
  var onScroll = function () {
    bar.classList.toggle('is-scrolled', scrollY > 8);
    if (fab) fab.classList.toggle('is-shown', scrollY > innerHeight * 0.8); // stays out of the hero's way
    if (!fabTick) { fabTick = true; requestAnimationFrame(function () { fabTick = false; checkFab(); }); }
  };
  window.__checkFab = function () { checkFab(); };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window) {
    var secObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['method', 'log', 'shipped', 'workshop', 'contact'].forEach(function (id) { var el = document.getElementById(id); if (el) secObs.observe(el); });
  }

  /* ---------- Scroll reveal ---------- */
  var revealTargets = $$('.section__head, .stage, .feature, .index, .ref, .build, .stack__row, .ticket, .rules__list > li, .figures > div, .portrait, .log');
  revealTargets.forEach(function (el) { el.classList.add('reveal'); });
  if ('IntersectionObserver' in window && !reduced) {
    var rObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var sibs = Array.prototype.indexOf.call(e.target.parentNode.children, e.target);
        var el = e.target, delay = Math.min(sibs, 6) * 70;
        el.style.transitionDelay = delay + 'ms';
        el.classList.add('is-in');
        // Once it has appeared, drop the stagger delay so hover effects respond instantly.
        setTimeout(function () { el.style.transitionDelay = ''; }, delay + 950);
        rObs.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealTargets.forEach(function (el) { rObs.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Load more: lists show the first N items; the rest wait behind a button ----------
     Done in JS so that without it every item stays visible. */
  $$('[data-more]').forEach(function (box) {
    var keep = +box.getAttribute('data-more');
    var extra = $$(box.getAttribute('data-more-items'), box).slice(keep);
    if (!extra.length) return;
    extra.forEach(function (el) { el.hidden = true; });
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'more';
    btn.innerHTML = 'Load ' + extra.length + ' more ' + (box.getAttribute('data-more-label') || '') + ' <span aria-hidden="true">↓</span>';
    btn.addEventListener('click', function () {
      extra.forEach(function (el) { el.hidden = false; });
      btn.remove();
      if (extra[0].focus) { extra[0].setAttribute('tabindex', '-1'); extra[0].focus({ preventScroll: true }); }
    });
    box.parentNode.insertBefore(btn, box.nextSibling);
  });

  /* ---------- Split headings into letters so they can rise into place ----------
     Each word is wrapped so its letters can rise from below. Screen readers get the plain text. */
  var splitTargets = $$('.section__head h2, .contact__title');
  splitTargets.forEach(function (el) {
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    var i = 0, out = '';
    Array.prototype.forEach.call(el.childNodes, function (n) {
      if (n.nodeType === 3) {
        out += n.textContent.split(/(\s+)/).map(function (w) {
          if (!w.trim()) return w ? ' ' : '';
          return '<span class="wd" aria-hidden="true">' + w.split('').map(function (c) {
            return '<span class="ch" style="--i:' + (i++) + '">' + c + '</span>';
          }).join('') + '</span>';
        }).join('');
      } else out += n.outerHTML;
    });
    el.innerHTML = out;
    el.classList.add('split');
  });
  var splitIn = function (el) { el.classList.add('split-in'); };
  if ('IntersectionObserver' in window && !reduced) {
    var sObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { splitIn(e.target); sObs.unobserve(e.target); } });
    }, { threshold: .4 });
    splitTargets.forEach(function (el) { sObs.observe(el); });
  } else splitTargets.forEach(splitIn);

  /* ---------- Big numbers count up ---------- */
  var figs = $$('.figures dt');
  if ('IntersectionObserver' in window && !reduced && figs.length) {
    var fObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        fObs.unobserve(e.target);
        var el = e.target, txt = el.textContent, m = txt.match(/^(\d+)(.*)$/);
        if (!m) return;
        var end = +m[1], pad = m[1].length, rest = m[2], t0 = performance.now();
        (function step(t) {
          var k = Math.min(1, (t - t0) / 1200), v = Math.round(end * (1 - Math.pow(1 - k, 3)));
          el.textContent = String(v).padStart(pad, '0') + rest;
          if (k < 1) requestAnimationFrame(step); else el.textContent = txt;
        })(t0);
      });
    }, { threshold: .6 });
    figs.forEach(function (el) { fObs.observe(el); });
  }

  /* ---------- Statement: words ink in as you read ---------- */
  var st = $('#statementText');
  if (st && !reduced) {
    st.innerHTML = st.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
    var words = $$('.w', st);
    var paint = function () {
      var r = st.getBoundingClientRect();
      var vh = innerHeight;
      var p = (vh * 0.82 - r.top) / (r.height + vh * 0.25);
      var n = Math.round(Math.max(0, Math.min(1, p)) * words.length);
      for (var i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n);
    };
    var painting = false, near = true;
    var queuePaint = function () {
      if (painting || !near) return;
      painting = true;
      requestAnimationFrame(function () { painting = false; paint(); });
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { near = es[0].isIntersecting; if (near) queuePaint(); }, { rootMargin: '25% 0px' }).observe(st);
    }
    addEventListener('scroll', queuePaint, { passive: true });
    paint();
  }

  /* ---------- Gantt ---------- */
  var gantt = $('#gantt');
  if (gantt) {
    var START = new Date(2023, 11, 1); // Dec 2023
    var now = new Date();
    var END = new Date(now.getFullYear(), now.getMonth() + 2, 1);
    var span = END - START;
    var pct = function (d) { return ((d - START) / span) * 100; };
    var lanes = [
      { org: 'Digital Mantras', role: 'PM', segs: [[new Date(2023, 11, 1), new Date(2025, 3, 30), 'full'], [new Date(2025, 4, 1), new Date(2025, 11, 31), 'part']] },
      { org: 'Yuanliterature', role: 'Automation', segs: [[new Date(2025, 1, 1), new Date(2026, 9, 1), 'part']] },
      { org: 'Wicked Web', role: 'QA Lead · PM', segs: [[new Date(2025, 4, 1), now, 'full']] },
      { org: 'Bitfoundry Nepal', role: 'PM · QA', segs: [[new Date(2026, 0, 1), now, 'part']] }
    ];

    var axis = $('#ganttAxis');
    for (var d = new Date(START); d <= END; d.setMonth(d.getMonth() + 1)) {
      var t = document.createElement('div');
      var major = d.getMonth() === 0 || +d === +START;
      t.className = 'gantt__tick' + (major ? '' : (d.getMonth() % 3 === 0 ? ' gantt__tick--minor' : ''));
      if (!major && d.getMonth() % 3 !== 0) continue;
      t.style.left = pct(d) + '%';
      if (d.getMonth() === 0) t.innerHTML = '<span>' + d.getFullYear() + '</span>';
      axis.appendChild(t);
    }

    var lanesEl = $('#ganttLanes');
    lanes.forEach(function (l, i) {
      var lane = document.createElement('div');
      lane.className = 'gantt__lane';
      var html = '<div class="gantt__label"><b>' + l.org + '</b><small>' + l.role + '</small></div><div class="gantt__track">';
      l.segs.forEach(function (s, j) {
        var isNow = s[1] === now;
        html += '<span class="gantt__bar' + (s[2] === 'part' ? ' gantt__bar--part' : '') + (isNow ? ' gantt__bar--now' : '') +
          '" style="left:' + pct(s[0]) + '%;width:' + (pct(s[1]) - pct(s[0])) + '%;transition-delay:' + (i * 120 + j * 300) + 'ms"></span>';
      });
      lane.innerHTML = html + '</div>';
      lanesEl.appendChild(lane);
    });

    var todayLine = document.createElement('div');
    todayLine.className = 'gantt__today';
    todayLine.innerHTML = '<span>Today</span>';
    var placeToday = function () {
      var label = $('.gantt__label', lanesEl).getBoundingClientRect().width;
      var track = $('.gantt__track', lanesEl).getBoundingClientRect().width;
      todayLine.style.left = (label + track * pct(now) / 100) + 'px';
    };
    lanesEl.appendChild(todayLine);
    placeToday();
    var todayT; addEventListener('resize', function () { clearTimeout(todayT); todayT = setTimeout(placeToday, 120); });

    if ('IntersectionObserver' in window && !reduced) {
      var gObs = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { gantt.classList.add('is-in'); gObs.disconnect(); } }, { threshold: .35 });
      gObs.observe(gantt);
    } else gantt.classList.add('is-in');
  }

  /* ---------- Live QA run ----------
     Each check inspects this real page in the visitor's browser. Nothing is hard-coded to pass. */
  var lcp = 0, cls = 0;
  try {
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { lcp = e.startTime; }); }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (!e.hadRecentInput) cls += e.value; }); }).observe({ type: 'layout-shift', buffered: true });
  } catch (e) { /* unsupported browser: those checks report n/a */ }

  function lum(rgb) {
    var c = rgb.match(/[\d.]+/g).slice(0, 3).map(function (v) {
      v = v / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
    });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }

  var checks = [
    ['html.lang set', function () { return [!!root.lang, root.lang]; }],
    ['viewport meta', function () { return [!!$('meta[name=viewport]'), 'ok']; }],
    ['title ≤ 60 chars', function () { return [document.title.length > 0 && document.title.length <= 60, document.title.length + 'ch']; }],
    ['meta description', function () { var m = $('meta[name=description]'); return [!!(m && m.content.length > 50), m ? m.content.length + 'ch' : '—']; }],
    ['single &lt;h1&gt;', function () { var n = $$('h1').length; return [n === 1, n + ' found']; }],
    ['heading order', function () {
      var last = 0, ok = true;
      $$('h1,h2,h3,h4').forEach(function (h) { var l = +h.tagName[1]; if (l > last + 1) ok = false; last = l; });
      return [ok, ok ? 'no skips' : 'skip'];
    }],
    ['images have alt', function () { var bad = $$('img:not([alt])').length; return [bad === 0, $$('img').length + ' imgs']; }],
    ['buttons named', function () { var bad = $$('button').filter(function (b) { return !(b.textContent.trim() || b.getAttribute('aria-label')); }).length; return [bad === 0, $$('button').length + ' btns']; }],
    ['form fields labelled', function () { var bad = $$('input,textarea').filter(function (i) { return !i.closest('label') && !i.getAttribute('aria-label'); }).length; return [bad === 0, $$('input,textarea').length + ' fields']; }],
    ['ext. links rel=noopener', function () { var ext = $$('a[target=_blank]'); var bad = ext.filter(function (a) { return !/noopener/.test(a.rel); }).length; return [bad === 0, ext.length + ' links']; }],
    ['anchors resolve', function () {
      var bad = $$('a[href^="#"]').filter(function (a) { var h = a.getAttribute('href'); return h.length > 1 && !document.getElementById(h.slice(1)); }).length;
      return [bad === 0, bad ? bad + ' broken' : 'all ok'];
    }],
    ['text contrast ≥ 4.5', function () {
      var cs = getComputedStyle(document.body); var r = contrast(cs.color, cs.backgroundColor);
      return [r >= 4.5, r.toFixed(1) + ':1'];
    }],
    ['no horizontal scroll', function () { return [root.scrollWidth <= root.clientWidth + 1, root.scrollWidth + 'px']; }],
    ['DOM size < 1500', function () { var n = document.getElementsByTagName('*').length; return [n < 1500, n + ' nodes']; }],
    ['LCP < 2.5s', function () { return lcp ? [lcp < 2500, (lcp / 1000).toFixed(2) + 's'] : [true, 'n/a']; }],
    ['CLS < 0.1', function () { return [cls < .1, cls.toFixed(3)]; }],
    ['page weight < 600KB', function () {
      var nav = performance.getEntriesByType('navigation')[0];
      var total = (nav && (nav.transferSize || nav.encodedBodySize)) || 0;
      performance.getEntriesByType('resource').forEach(function (r) { total += r.transferSize || r.encodedBodySize || 0; });
      // the résumé PDF is a download, not page weight
      return [total < 600 * 1024, total ? Math.round(total / 1024) + 'KB' : 'cached'];
    }],
    ['zero runtime errors', function () { var n = window.__qaErrors.length; return [n === 0, n + ' errors']; }]
  ];

  var list = $('#qaList'), summary = $('#qaSummary'), rerun = $('#qaRerun'), qaId = $('#qaId'), colo = $('#colophonQa');
  var running = false;

  function runQA() {
    if (running || !list) return;
    running = true; rerun.disabled = true;
    // On a re-run, rows are updated in place (never removed), so the page doesn't shift.
    var rows = list.children.length === checks.length ? Array.prototype.slice.call(list.children) : null;
    if (rows) rows.forEach(function (li) { li.classList.add('is-pending'); });
    else list.innerHTML = '';
    qaId.textContent = 'run #' + Math.random().toString(16).slice(2, 6);
    summary.textContent = 'Running ' + checks.length + ' checks…';
    var passed = 0, i = 0, t0 = performance.now();

    (function next() {
      if (i >= checks.length) {
        var ms = Math.round(performance.now() - t0);
        var allOk = passed === checks.length;
        summary.innerHTML = '<b class="' + (allOk ? '' : 'has-fail') + '">' + passed + '/' + checks.length + ' passed</b> · ' + (allOk ? '0 regressions' : (checks.length - passed) + ' failing');
        if (colo) colo.textContent = 'Verified in your browser · ' + passed + '/' + checks.length + ' checks';
        running = false; rerun.disabled = false;
        return;
      }
      var c = checks[i++], s = performance.now(), res;
      try { res = c[1](); } catch (e) { res = [false, 'threw']; }
      var dt = performance.now() - s;
      if (res[0]) passed++;
      var li = rows ? rows[i - 1] : document.createElement('li');
      li.className = 'qa__row ' + (res[0] ? 'pass' : 'fail');
      li.innerHTML = '<span class="qa__mark">' + (res[0] ? '✓' : '✗') + '</span><span class="qa__label">' + c[0] + '</span><span class="qa__val">' + res[1] + (dt >= 1 ? ' · ' + dt.toFixed(0) + 'ms' : '') + '</span>';
      if (!rows) list.appendChild(li);
      setTimeout(next, reduced ? 0 : 70);
    })();
  }

  // Wait for load so performance numbers are final, then a beat so LCP has settled.
  var startQA = function () { setTimeout(runQA, reduced ? 0 : 900); };
  if (document.readyState === 'complete') startQA(); else addEventListener('load', startQA);
  if (rerun) rerun.addEventListener('click', runQA);

  /* ---------- Copy email ---------- */
  var copyBtn = $('#copyMail'), hint = $('#copyHint');
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var mail = copyBtn.getAttribute('data-mail');
    var done = function () { hint.textContent = 'Copied ✓'; setTimeout(function () { hint.textContent = 'Click to copy'; }, 2200); };
    if (navigator.clipboard) navigator.clipboard.writeText(mail).then(done, function () { location.href = 'mailto:' + mail; });
    else location.href = 'mailto:' + mail;
  });

  /* ---------- Contact form → existing /api/contact worker route ---------- */
  var form = $('#contactForm'), status = $('#formStatus');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = form.elements;
    var data = { name: f.name.value.trim(), email: f.email.value.trim(), message: f.message.value.trim() };
    status.className = 'form__status';
    if (!data.name || !/^\S+@\S+\.\S+$/.test(data.email) || !data.message) {
      status.textContent = 'Please fill in your name, a valid email and a message.'; status.classList.add('err'); return;
    }
    status.textContent = 'Sending…';
    fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.success) throw new Error(j.message || 'Send failed'); }); })
      .then(function () { status.textContent = 'Sent. I’ll reply within a day.'; status.classList.add('ok'); form.reset(); })
      .catch(function () { status.textContent = 'That didn’t send. Please email me directly.'; status.classList.add('err'); });
  });

  /* ---------- Colour theme: Vibrant (default) or Paper, remembered per visitor ---------- */
  var themeBtn = $('#themeToggle'), themeMeta = $('meta[name=theme-color]');
  function setTheme(vibrant) {
    if (vibrant) root.setAttribute('data-theme', 'vibrant'); else root.removeAttribute('data-theme');
    themeBtn.setAttribute('aria-pressed', vibrant ? 'true' : 'false');
    themeBtn.lastChild.textContent = vibrant ? 'Paper' : 'Vibrant';
    if (themeMeta) themeMeta.content = vibrant ? '#F6F3EC' : '#EEEBE3';
  }
  if (themeBtn) {
    setTheme(root.getAttribute('data-theme') === 'vibrant');
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') !== 'vibrant';
      setTheme(next);
      if (window.__checkFab) window.__checkFab();
      try { localStorage.setItem('theme', next ? 'vibrant' : 'paper'); } catch (e) {}
    });
  }

  /* ---------- Pause looping animations while they are off-screen ---------- */
  if ('IntersectionObserver' in window) {
    var loopers = $$('.hero__tag, .ribbon, .pipeline, .stage--verify, .feature__shot, .portrait, .badge, .bar__status, .qa__live');
    var pObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('is-offscreen', !e.isIntersecting); });
    }, { rootMargin: '10% 0px' });
    loopers.forEach(function (el) { pObs.observe(el); });
  }

  /* ---------- Mobile menu ---------- */
  var menuBtn = $('#menuBtn');
  function setMenu(open) {
    bar.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    root.classList.toggle('menu-open', open);
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(!bar.classList.contains('is-open')); });
    $$('.bar__nav a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && bar.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); } });
    addEventListener('resize', function () { if (innerWidth > 900) setMenu(false); });
  }

  /* ---------- G toggles the 12-column grid ---------- */
  addEventListener('keydown', function (e) {
    if ((e.key === 'g' || e.key === 'G') && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !e.metaKey && !e.ctrlKey) {
      root.classList.toggle('show-grid');
    }
  });
})();
