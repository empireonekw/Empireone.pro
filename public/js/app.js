(function () {
  // Theme toggle (light/dark) — initial theme is set inline in <head> to avoid a flash.
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var root = document.documentElement;
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('eo-theme', next); } catch (e) {}
      btn.setAttribute('aria-pressed', String(next === 'dark'));
    });
  });

  // Quantity steppers
  document.querySelectorAll('.qty').forEach(function (q) {
    var input = q.querySelector('input');
    q.querySelectorAll('button[data-step]').forEach(function (b) {
      b.addEventListener('click', function () {
        var max = parseInt(input.max, 10) || 10;
        var v = Math.min(max, Math.max(1, (parseInt(input.value, 10) || 1) + parseInt(b.dataset.step, 10)));
        input.value = v;
        if (q.dataset.autosubmit) q.closest('form').submit();
      });
    });
  });

  // Product gallery thumbs
  var main = document.querySelector('.gallery .main img');
  document.querySelectorAll('.thumbs button').forEach(function (t) {
    t.addEventListener('click', function () {
      main.src = t.dataset.src;
      document.querySelectorAll('.thumbs button').forEach(function (x) { x.classList.remove('on'); });
      t.classList.add('on');
    });
  });

  // Auto-submit selects
  document.querySelectorAll('select[data-autosubmit]').forEach(function (s) {
    s.addEventListener('change', function () { s.form.submit(); });
  });

  // Confirm dangerous actions
  document.querySelectorAll('form[data-confirm]').forEach(function (f) {
    f.addEventListener('submit', function (e) { if (!confirm(f.dataset.confirm)) e.preventDefault(); });
  });

  // Cookie notice (essential cookies only — no tracking by default)
  var c = document.getElementById('cookie');
  try { if (c && !localStorage.getItem('eo-cookie')) c.classList.add('show'); } catch (e) {}
  document.querySelectorAll('[data-cookie]').forEach(function (b) {
    b.addEventListener('click', function () {
      try { localStorage.setItem('eo-cookie', b.dataset.cookie); } catch (e) {}
      c.classList.remove('show');
    });
  });
})();
