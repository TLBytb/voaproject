/* Exécuteur sous cscript (JScript / Windows) — voir tests/run-tests.ps1 */
var res = runRotationTests(Rotation);
var lines = [];
for (var i = 0; i < res.results.length; i++) {
  var r = res.results[i];
  lines.push((r.ok ? '[OK]    ' : '[ECHEC] ') + r.name + (r.detail ? '   -- ' + r.detail : ''));
}
WScript.Echo(lines.join('\r\n'));
WScript.Echo('');
WScript.Echo(res.passed + '/' + res.total + ' tests reussis' +
  (res.failed ? '  -- ' + res.failed + ' ECHEC(S)' : ''));
WScript.Quit(res.failed ? 1 : 0);
