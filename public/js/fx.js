/* EmpireOne motion: counters, card tilt, scroll reveal, headline reveal, photo parallax.
   Skipped entirely for users who prefer reduced motion. */
(function () {
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Animated counters (final value shown immediately if motion is reduced) ──
  var counters = document.querySelectorAll('[data-count]');
  function finish(el) { el.textContent = el.dataset.count + (el.dataset.suffix || ''); }
  if (reduced || !('IntersectionObserver' in window)) counters.forEach(finish);
  else {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        cio.unobserve(en.target);
        var el = en.target, to = parseFloat(el.dataset.count) || 0, t0 = performance.now(), dur = 1600;
        (function step(now) {
          var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
          el.textContent = Math.round(to * e) + (el.dataset.suffix || '');
          if (k < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { cio.observe(el); });
  }
  if (reduced) return;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ── 3D tilt with moving glare ──────────────────────────
  function tilt(el, max) {
    var raf = 0;
    el.classList.add('tilt');
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        el.classList.add('is-tilting');
        el.style.setProperty('--ry', ((x - 0.5) * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - y) * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      });
    });
    el.addEventListener('pointerleave', function () {
      cancelAnimationFrame(raf);
      el.classList.remove('is-tilting');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    });
  }
  if (fine) {
    document.querySelectorAll('.p-card').forEach(function (c) { tilt(c, 4); });
    document.querySelectorAll('.kpi, .gallery .main').forEach(function (c) { tilt(c, 3); });
  }

  // ── Scroll reveal with stagger ─────────────────────────
  var targets = document.querySelectorAll('.p-card, .section-head, .cat-tile, .trust .item, .kpi, .prose > h2, .newsletter, .banner, .spot > div, .review, .cart-line, .auth-card');
  if ('IntersectionObserver' in window) {
    var groups = new Map();
    targets.forEach(function (el) {
      var parent = el.parentElement;
      var i = groups.get(parent) || 0;
      groups.set(parent, i + 1);
      el.style.setProperty('--d', Math.min(i, 8) * 0.07 + 's');
      el.classList.add('reveal');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.classList.add('in');
        io.unobserve(el);
        setTimeout(function () { el.style.setProperty('--d', '0s'); }, 1200); // so hover tilt isn't delayed
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    targets.forEach(function (el) { io.observe(el); });
  }

  // ── Masked headline reveal ─────────────────────────────
  document.querySelectorAll('[data-lines]').forEach(function (el) {
    setTimeout(function () { el.classList.add('in'); }, 60);
  });

  // ── Parallax photos (spotlight) ───────────────────────
  var par = document.querySelectorAll('[data-speed]');
  if (par.length) {
    var ticking = false;
    var update = function () {
      ticking = false;
      var vh = window.innerHeight;
      par.forEach(function (el) {
        var r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var off = (r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.speed);
        el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)';
      });
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
})();
