/* Glue navigateur : exécute le noyau de tests et affiche le résultat. */
(function () {
  'use strict';
  var res = runRotationTests(window.Rotation);
  window.__TEST_RESULTS__ = res;

  var html = '<div>' + res.results.map(function (r) {
    return '<div class="' + (r.ok ? 'ok' : 'ko') + '">' +
      (r.ok ? '[OK] ' : '[ÉCHEC] ') + r.name +
      (r.detail ? ' — <span style="color:#888">' + r.detail + '</span>' : '') + '</div>';
  }).join('') + '</div>';
  html += '<div style="margin-top:16px;font-size:18px" class="' + (res.failed ? 'ko' : 'ok') + '">' +
    res.passed + '/' + res.total + ' tests réussis' +
    (res.failed ? ' — ' + res.failed + ' ÉCHEC(S)' : '') + '</div>';
  document.getElementById('out').innerHTML = html;
})();
