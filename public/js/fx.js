/* EmpireOne 3D motion: card tilt, scroll reveal, hero parallax, interactive 3D bottle.
   Skipped entirely for users who prefer reduced motion. */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
    document.querySelectorAll('.p-card').forEach(function (c) { tilt(c, 7); });
    document.querySelectorAll('.kpi, .gallery .main').forEach(function (c) { tilt(c, 4); });
  }

  // ── Scroll reveal with stagger ─────────────────────────
  var targets = document.querySelectorAll('.p-card, .section-head, .cat-tile, .trust .item, .kpi, .prose > h2, .newsletter, .showcase, .review, .cart-line, .auth-card');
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

  // ── Hero orb parallax ──────────────────────────────────
  var hero = document.querySelector('.hero-carousel');
  if (hero && fine) {
    var orbs = hero.querySelectorAll('.orb');
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      orbs.forEach(function (o, i) {
        var k = (i + 1) * 18;
        o.style.setProperty('--px', (x * k).toFixed(1) + 'px');
        o.style.setProperty('--py', (y * k).toFixed(1) + 'px');
      });
    });
  }

  // ── Interactive 3D bottle (follows the pointer) ────────
  var stage = document.querySelector('.stage');
  if (stage && fine) {
    var rig = stage.querySelector('.rig');
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      rig.style.setProperty('--sry', (x * 40).toFixed(1) + 'deg');
      rig.style.setProperty('--srx', (-10 - y * 24).toFixed(1) + 'deg');
    });
    stage.addEventListener('pointerleave', function () {
      rig.style.setProperty('--sry', '0deg');
      rig.style.setProperty('--srx', '-10deg');
    });
  }
})();
