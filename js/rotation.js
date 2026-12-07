/* =========================================================================
   MOTEUR DE ROTATION — Verrerie d'Albi
   =========================================================================
   Règle extraite de la photographie du planning papier de DÉCEMBRE 2026
   et validée par l'utilisateur le 04/12/2026 :

   1. Le poste ne change que les LUNDI, MERCREDI, VENDREDI et SAMEDI.
      Aucun changement les MARDI, JEUDI et DIMANCHE.
   2. Cycle à 5 phases par équipe :  M -> A -> N -> repos -> repos -> M
   3. Les 5 équipes sont décalées d'une phase les unes des autres.
   4. Ancre : mercredi 2 décembre 2026 = phase 0 (équipe 1 = Matin).
   5. Le roulement est CONTINU : pas de remise à zéro, il ne s'arrête
      jamais (jours fériés compris).

   Ce module est PUR : aucune dépendance au DOM, testable sous Node.
   ========================================================================= */
(function (root) {
  'use strict';

  var MS_DAY = 86400000;

  /** Les 5 phases du cycle d'une équipe. */
  var CYCLE = ['M', 'A', 'N', '-', '-'];

  /** Jours de changement de poste : 1=lundi 3=mercredi 5=vendredi 6=samedi */
  var CHANGE_WEEKDAYS = [1, 3, 5, 6];

  /** Jour d'ancrage du compteur de phases (phase 0). */
  var ANCHOR_ISO = '2026-12-02';

  /** Libellés français des affectations. */
  var LABELS = {
    'M': 'Matin',
    'A': 'Après-midi',
    'N': 'Nuit',
    '-': 'Repos'
  };

  /* ---------------------------------------------------------------- utils */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /** Présence d'une valeur dans un tableau (sans dépendre d'ES5). */
  function contains(arr, v) {
    for (var i = 0; i < arr.length; i++) if (arr[i] === v) return true;
    return false;
  }

  /** Nombre de jours entiers depuis l'époque (UTC, insensible au fuseau). */
  function dayNumber(iso) {
    var p = iso.split('-');
    return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / MS_DAY);
  }

  function isoFromDay(n) {
    var d = new Date(n * MS_DAY);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function addDays(iso, n) { return isoFromDay(dayNumber(iso) + n); }

  function weekdayFromNum(n) { return new Date(n * MS_DAY).getUTCDay(); }

  function weekday(iso) { return weekdayFromNum(dayNumber(iso)); }

  /** true si le poste change le jour donné. */
  function isChangeDay(iso) {
    return contains(CHANGE_WEEKDAYS, weekday(iso));
  }

  /**
   * Nombre SIGNÉ de jours de changement dans l'intervalle ouvert/fermé
   * (from, to]. Retourne un négatif si to < from.
   */
  function countChangeDays(fromIso, toIso) {
    var a = dayNumber(fromIso);
    var b = dayNumber(toIso);
    if (a === b) return 0;
    if (a > b) return -countChangeDays(toIso, fromIso);

    var days = b - a;
    var weeks = Math.floor(days / 7);
    var rem = days - weeks * 7;
    var count = weeks * 4; // 4 jours de changement par semaine
    for (var i = 1; i <= rem; i++) {
      if (contains(CHANGE_WEEKDAYS, weekdayFromNum(a + i))) count++;
    }
    return count;
  }

  /** Phase globale (0..4) à une date donnée. */
  function phase(iso) {
    var diff = countChangeDays(ANCHOR_ISO, iso);
    return ((diff % 5) + 5) % 5;
  }

  /* ------------------------------------------------------------ API publique */

  /**
   * Affectation d'une équipe à une date.
   * @param {string} iso      'YYYY-MM-DD'
   * @param {number} team     1..5
   * @param {object} [overrides] Corrections manuelles { 'YYYY-MM-DD': { '1':'A', ... } }
   */
  function stateFor(iso, team, overrides) {
    if (overrides) {
      var day = overrides[iso];
      if (day && day[team] != null) return day[team];
    }
    return CYCLE[(phase(iso) + team - 1) % 5];
  }

  /** Les 5 affectations du jour, index 0 = équipe 1. */
  function allStates(iso, overrides) {
    var out = [];
    for (var t = 1; t <= 5; t++) out.push(stateFor(iso, t, overrides));
    return out;
  }

  /** Détail complet du jour : [{team, state, label, overridden}] */
  function dayDetail(iso, overrides) {
    var p = phase(iso);
    var out = [];
    for (var t = 1; t <= 5; t++) {
      var overridden = !!(overrides && overrides[iso] && overrides[iso][t] != null);
      var st = stateFor(iso, t, overrides);
      out.push({
        team: t,
        state: st,
        label: LABELS[st],
        theoretical: CYCLE[(p + t - 1) % 5],
        overridden: overridden
      });
    }
    return out;
  }

  /** true si la date comporte exactement 1 M, 1 A, 1 N et 2 repos. */
  function isValidDay(iso, overrides) {
    var s = allStates(iso, overrides);
    var m = 0, a = 0, n = 0, r = 0;
    for (var i = 0; i < 5; i++) {
      if (s[i] === 'M') m++;
      else if (s[i] === 'A') a++;
      else if (s[i] === 'N') n++;
      else r++;
    }
    return m === 1 && a === 1 && n === 1 && r === 2;
  }

  /** Tableau des jours d'un mois : [{iso, day, weekday, weekend, ...}] */
  function monthDays(year, month /* 1..12 */) {
    var first = year + '-' + pad2(month) + '-01';
    var start = dayNumber(first);
    var daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    var out = [];
    for (var i = 0; i < daysInMonth; i++) {
      var iso = isoFromDay(start + i);
      var wd = weekdayFromNum(start + i);
      out.push({
        iso: iso,
        day: i + 1,
        weekday: wd,
        weekend: wd === 0 || wd === 6
      });
    }
    return out;
  }

  root.Rotation = {
    CYCLE: CYCLE,
    LABELS: LABELS,
    CHANGE_WEEKDAYS: CHANGE_WEEKDAYS,
    ANCHOR_ISO: ANCHOR_ISO,
    dayNumber: dayNumber,
    isoFromDay: isoFromDay,
    addDays: addDays,
    weekday: weekday,
    isChangeDay: isChangeDay,
    countChangeDays: countChangeDays,
    phase: phase,
    stateFor: stateFor,
    allStates: allStates,
    dayDetail: dayDetail,
    isValidDay: isValidDay,
    monthDays: monthDays
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
