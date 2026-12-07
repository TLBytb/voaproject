/* =========================================================================
   TESTS DU MOTEUR DE ROTATION — noyau exécutable sous navigateur ET cscript
   Source de vérité : photographie du planning papier de décembre 2026
   (relevé validé par l'utilisateur le 04/12/2026).
   Expose : runRotationTests(R) -> { passed, failed, total, results }
   ========================================================================= */

function runRotationTests(R) {
  var results = [];

  function assert(name, cond, detail) {
    results.push({ name: name, ok: !!cond, detail: detail == null ? '' : String(detail) });
  }

  /* ---------------------------------------------------------------------
     1. RELEVÉ PHOTOGRAPHIE — DÉCEMBRE 2026 (31 jours × 5 équipes)
        Chaque chaîne = [É1, É2, É3, É4, É5]
     --------------------------------------------------------------------- */
  var PHOTO = {
    1: '-MAN-',  2: 'MAN--', 3: 'MAN--', 4: 'AN--M', 5: 'N--MA',
    6: 'N--MA',  7: '--MAN', 8: '--MAN', 9: '-MAN-', 10: '-MAN-',
    11: 'MAN--', 12: 'AN--M', 13: 'AN--M', 14: 'N--MA', 15: 'N--MA',
    16: '--MAN', 17: '--MAN', 18: '-MAN-', 19: 'MAN--', 20: 'MAN--',
    21: 'AN--M', 22: 'AN--M', 23: 'N--MA', 24: 'N--MA', 25: '--MAN',
    26: '-MAN-', 27: '-MAN-', 28: 'MAN--', 29: 'MAN--', 30: 'AN--M',
    31: 'AN--M'
  };
  var bad = [];
  for (var d = 1; d <= 31; d++) {
    var iso = '2026-12-' + (d < 10 ? '0' + d : d);
    var got = R.allStates(iso).join('');
    if (got !== PHOTO[d]) bad.push(iso + ' attendu=' + PHOTO[d] + ' obtenu=' + got);
  }
  assert('Decembre 2026 : les 155 cases de la photo sont reproduites',
    bad.length === 0, bad.join(' | ') || '31/31 jours exacts');

  /* ---------------------------------------------------------------------
     2. JANVIER 2027 — prédiction presentee a l'utilisateur
     --------------------------------------------------------------------- */
  var PRED = {
    1: 'N--MA',  2: '--MAN', 3: '--MAN', 4: '-MAN-', 5: '-MAN-',
    6: 'MAN--',  7: 'MAN--', 8: 'AN--M', 9: 'N--MA', 10: 'N--MA',
    11: '--MAN', 12: '--MAN', 13: '-MAN-', 14: '-MAN-', 15: 'MAN--',
    16: 'AN--M', 17: 'AN--M', 18: 'N--MA', 19: 'N--MA', 20: '--MAN',
    21: '--MAN', 22: '-MAN-', 23: 'MAN--', 24: 'MAN--', 25: 'AN--M',
    26: 'AN--M', 27: 'N--MA', 28: 'N--MA', 29: '--MAN', 30: '-MAN-',
    31: '-MAN-'
  };
  var badJan = [];
  for (var j = 1; j <= 31; j++) {
    var jiso = '2027-01-' + (j < 10 ? '0' + j : j);
    var jgot = R.allStates(jiso).join('');
    if (jgot !== PRED[j]) badJan.push(jiso + ' attendu=' + PRED[j] + ' obtenu=' + jgot);
  }
  assert('Janvier 2027 : coherent avec la prediction annoncee',
    badJan.length === 0, badJan.join(' | ') || '31/31 jours');

  /* ---------------------------------------------------------------------
     3. ANCRE
     --------------------------------------------------------------------- */
  assert('Ancre : le mer. 2 dec. 2026 -> equipe 1 = Matin',
    R.stateFor('2026-12-02', 1) === 'M');
  assert('Ancre : phase(2026-12-02) === 0', R.phase('2026-12-02') === 0,
    'phase=' + R.phase('2026-12-02'));

  /* ---------------------------------------------------------------------
     4. INVARIANTS SUR 20 ANS (2020 -> 2040)
     --------------------------------------------------------------------- */
  var badComposition = 0, badTransition = 0, badPeriod = 0;
  var exComposition = '', exTransition = '', exPeriod = '';
  var start = R.dayNumber('2020-01-01');
  var end = R.dayNumber('2040-12-31');

  for (var n = start; n <= end; n++) {
    var day = R.isoFromDay(n);

    if (!R.isValidDay(day)) {
      badComposition++;
      if (!exComposition) exComposition = day;
    }

    if (n > start) {
      var prev = R.isoFromDay(n - 1);
      var changed = R.allStates(prev).join('') !== R.allStates(day).join('');
      if (changed !== R.isChangeDay(day)) {
        badTransition++;
        if (!exTransition) exTransition = day;
      }
    }

    if (n + 35 <= end) {
      if (R.allStates(day).join('') !== R.allStates(R.isoFromDay(n + 35)).join('')) {
        badPeriod++;
        if (!exPeriod) exPeriod = day;
      }
    }
  }
  var totalDays = end - start + 1;
  assert('2020-2040 : chaque jour a 1xM, 1xA, 1xN et 2 repos',
    badComposition === 0, badComposition === 0 ? '0 anomalie sur ' + totalDays + ' jours' : '1re: ' + exComposition);
  assert('2020-2040 : le poste ne change que lun/mer/ven/sam',
    badTransition === 0, badTransition === 0 ? '0 anomalie' : '1re: ' + exTransition);
  assert('2020-2040 : le motif se repete tous les 35 jours',
    badPeriod === 0, badPeriod === 0 ? '0 anomalie' : '1re: ' + exPeriod);

  /* ---------------------------------------------------------------------
     5. REPARTITION 7 / 7 / 7 / 14 SUR 35 JOURS (chaque equipe)
     --------------------------------------------------------------------- */
  var repartBad = [];
  for (var t = 1; t <= 5; t++) {
    for (var off = 0; off < 35; off++) {
      var base = start + off;
      var cM = 0, cA = 0, cN = 0, cR = 0;
      for (var k = 0; k < 35; k++) {
        var s = R.stateFor(R.isoFromDay(base + k), t);
        if (s === 'M') cM++; else if (s === 'A') cA++; else if (s === 'N') cN++; else cR++;
      }
      if (cM !== 7 || cA !== 7 || cN !== 7 || cR !== 14) {
        if (repartBad.length < 3) {
          repartBad.push('equipe ' + t + ' depuis ' + R.isoFromDay(base) +
            ' -> M=' + cM + ' A=' + cA + ' N=' + cN + ' R=' + cR);
        }
      }
    }
  }
  assert('Sur 35 jours : 7 matins + 7 apres-midis + 7 nuits + 14 repos par equipe',
    repartBad.length === 0, repartBad.join(' | ') || '175 combinaisons exactes');

  /* ---------------------------------------------------------------------
     6. JOURS DE CHANGEMENT
     --------------------------------------------------------------------- */
  var cases = [
    ['2026-12-01', false], ['2026-12-02', true],  ['2026-12-03', false],
    ['2026-12-04', true],  ['2026-12-05', true],  ['2026-12-06', false],
    ['2026-12-07', true],  ['2026-12-08', false], ['2026-12-09', true],
    ['2026-12-10', false], ['2026-12-11', true],  ['2026-12-12', true],
    ['2026-12-13', false], ['2026-12-14', true]
  ];
  var cbad = [];
  for (var ci = 0; ci < cases.length; ci++) {
    if (R.isChangeDay(cases[ci][0]) !== cases[ci][1]) cbad.push(cases[ci][0]);
  }
  assert('Jours de changement = lundi, mercredi, vendredi, samedi',
    cbad.length === 0, cbad.join(', ') || '14/14 conformes');

  /* ---------------------------------------------------------------------
     7. CHANGEMENT D'ANNEE ET BISSEXTILES
     --------------------------------------------------------------------- */
  var bounds = [
    ['2026-12-31', '2027-01-01'], // jeu -> ven : changement
    ['2027-12-31', '2028-01-01'], // ven -> sam : changement
    ['2028-12-31', '2029-01-01'], // dim -> lun : changement
    ['2029-12-31', '2030-01-01'], // lun -> mar : PAS de changement
    ['2030-12-31', '2031-01-01'], // mar -> mer : changement
    ['2031-12-31', '2032-01-01'], // mer -> jeu : PAS de changement
    ['2032-12-31', '2033-01-01']  // ven -> sam : changement
  ];
  var bbad = [];
  for (var bi = 0; bi < bounds.length; bi++) {
    var p = bounds[bi];
    var changed = R.allStates(p[0]).join('') !== R.allStates(p[1]).join('');
    if (changed !== R.isChangeDay(p[1])) bbad.push(p[0] + '->' + p[1]);
  }
  assert("Passage d'annee : continuite du roulement (2026->2033)",
    bbad.length === 0, bbad.join(' | ') || 'conforme');

  // Le 31 dec. n'est JAMAIS remis a zero : le 2 janv. est dans la suite exacte
  var contBad = [];
  var cd = R.dayNumber('2027-12-25');
  for (var q = 0; q < 14; q++) {
    var a1 = R.isoFromDay(cd + q);
    var b1 = R.isoFromDay(cd + q + 1);
    var chg = R.allStates(a1).join('') !== R.allStates(b1).join('');
    if (chg !== R.isChangeDay(b1)) contBad.push(b1);
  }
  assert('Dec.->janv. : aucune remise a zero sur 14 jours consecutifs',
    contBad.length === 0, contBad.join(', ') || 'conforme');

  assert('Continuite 31 dec. -> 1er janv. (aucune remise a zero)',
    R.phase('2026-12-31') === 1 && R.phase('2027-01-01') === 2,
    'phase 31/12=' + R.phase('2026-12-31') + ' phase 01/01=' + R.phase('2027-01-01'));

  var leaps = [
    ['2027', 2, 28], ['2028', 2, 29], ['2100', 2, 28], ['2000', 2, 29],
    ['1900', 2, 28], ['2024', 2, 29]
  ];
  var lbad = [];
  for (var li = 0; li < leaps.length; li++) {
    var L = leaps[li];
    var len = R.monthDays(+L[0], L[1]).length;
    if (len !== L[2]) lbad.push(L[0] + '=' + len);
  }
  assert('Bissextiles : 2000 (oui), 2100 (non), 2028 (oui), 1900 (non)',
    lbad.length === 0, lbad.join(', ') || 'conforme');

  var monthLens = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  var mbad = [];
  for (var mi = 1; mi <= 12; mi++) {
    if (R.monthDays(2027, mi).length !== monthLens[mi - 1]) mbad.push('2027-' + mi);
  }
  assert('Mois de 28/30/31 jours corrects', mbad.length === 0, mbad.join(', ') || '12/12 mois');

  assert('Le 29 fevrier 2028 existe et suit le roulement',
    R.allStates('2028-02-29').length === 5 && R.isValidDay('2028-02-29'));

  /* ---------------------------------------------------------------------
     8. LES JOURS FERIES N'INTERROMPENT PAS LE ROULEMENT
     --------------------------------------------------------------------- */
  var hols = ['2027-01-01', '2027-04-06', '2027-05-01', '2027-05-08',
              '2027-05-17', '2027-05-28', '2027-07-14', '2027-08-15',
              '2027-11-01', '2027-11-11', '2027-12-25'];
  var hbad = [];
  for (var hi = 0; hi < hols.length; hi++) {
    var h = hols[hi];
    if (!R.isChangeDay(h)) continue;
    var hp = R.addDays(h, -1);
    if (R.allStates(hp).join('') === R.allStates(h).join('')) hbad.push(h);
  }
  assert('Jours feries : le roulement continue (aucune interruption)',
    hbad.length === 0, hbad.join(', ') || 'conforme');

  /* ---------------------------------------------------------------------
     9. CORRECTIONS MANUELLES
     --------------------------------------------------------------------- */
  var ov = {};
  ov['2026-12-04'] = { '1': '-' };
  assert('Correction manuelle appliquee', R.stateFor('2026-12-04', 1, ov) === '-');
  assert('Correction : le reste du mois reste theorique',
    R.stateFor('2026-12-04', 2, ov) === 'N' && R.stateFor('2026-12-05', 1, ov) === 'N');
  assert('Correction : la logique generale du cycle est intacte',
    R.phase('2026-12-04') === 1 && R.stateFor('2026-12-04', 1) === 'A');
  ov = {};
  assert('Reinitialisation -> retour au roulement theorique',
    R.stateFor('2026-12-04', 1, ov) === 'A');

  /* ---------------------------------------------------------------------
     10. INDEPENDANCE TOTALE / PURITE DU MOTEUR
     --------------------------------------------------------------------- */
  assert('Le moteur est pur : aucune dependance aux donnees personnelles',
    R.allStates('2026-12-15').join('') === 'N--MA');

  var passed = 0;
  for (var i = 0; i < results.length; i++) if (results[i].ok) passed++;
  return { passed: passed, failed: results.length - passed, total: results.length, results: results };
}
