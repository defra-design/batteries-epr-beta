// v1-0-0 file-upload loading screens — redirect after a short delay.
// Reads the target and delay from #loading-redirect so one script serves every
// loading page (keeps the v2/testing loading scripts untouched).
document.addEventListener('DOMContentLoaded', function () {
  var el = document.getElementById('loading-redirect')
  if (!el) { return }
  var next = el.getAttribute('data-next')
  var delay = parseInt(el.getAttribute('data-delay') || '700', 10)
  window.setTimeout(function () { location.href = next }, delay)
})
