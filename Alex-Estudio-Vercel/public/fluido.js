(function () {
  // Desplazamiento suave con inercia para rueda y trackpad; el táctil y el teclado quedan nativos.
  if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  var root = document.scrollingElement || document.documentElement;
  var target = root.scrollTop, current = target, raf = 0;
  function maxY() { return root.scrollHeight - window.innerHeight; }
  function step() {
    current += (target - current) * 0.085;
    if (Math.abs(target - current) < 0.4) current = target;
    root.scrollTop = current;
    raf = current === target ? 0 : window.requestAnimationFrame(step);
  }
  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey || maxY() <= 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    var unit = e.deltaMode === 1 ? 32 : (e.deltaMode === 2 ? window.innerHeight : 1);
    if (!raf) current = target = root.scrollTop;
    target = Math.max(0, Math.min(maxY(), target + e.deltaY * unit));
    if (!raf) raf = window.requestAnimationFrame(step);
  }, { passive: false });
  window.addEventListener('scroll', function () { if (!raf) target = current = root.scrollTop; }, { passive: true });
})();
