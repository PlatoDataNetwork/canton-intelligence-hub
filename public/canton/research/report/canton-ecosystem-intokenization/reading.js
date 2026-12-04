(function () {
  // Measure the real content instead of shrinking fixed-height print pages.
  function fit() {
    var frame;
    try { frame = window.frameElement; } catch (_) { return; }
    if (!frame) return;
    var height = Math.ceil(document.body.getBoundingClientRect().height);
    if (height > 0 && frame.style.height !== height + 'px') {
      frame.style.height = height + 'px';
      frame.style.aspectRatio = 'auto';
    }
  }
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; fit(); });
  }
  new ResizeObserver(schedule).observe(document.body);
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  if (document.fonts) document.fonts.ready.then(schedule);
  schedule();
})();