/* =========================================================================
   JOURS FÉRIÉS FRANÇAIS
   ========================================================================= */
(function (root) {
  'use strict';

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /** Dimanche de Pâques (algorithme de Meeus/Jones/Butcher, calendrier grégorien) */
  function easterISO(y) {
    var a = y % 19;
    var b = Math.floor(y / 100);
    var c = y % 100;
    var d = Math.floor(b / 4);
    var e = b % 4;
    var f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4);
    var k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return y + '-' + pad2(month) + '-' + pad2(day);
  }

  function addDaysISO(iso, n) {
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  var cache = {};

  /** Liste des fériés d'une année : [{ iso, name }] */
  function list(year) {
    if (cache[year]) return cache[year];
    var e = easterISO(year);
    var out = [
      { iso: year + '-01-01', name: "Jour de l'an" },
      { iso: addDaysISO(e, 1),  name: 'Lundi de Pâques' },
      { iso: year + '-05-01', name: 'Fête du travail' },
      { iso: year + '-05-08', name: 'Victoire 1945' },
      { iso: addDaysISO(e, 39), name: 'Ascension' },
      { iso: addDaysISO(e, 50), name: 'Lundi de Pentecôte' },
      { iso: year + '-07-14', name: 'Fête nationale' },
      { iso: year + '-08-15', name: 'Assomption' },
      { iso: year + '-11-01', name: 'Toussaint' },
      { iso: year + '-11-11', name: 'Armistice 1918' },
      { iso: year + '-12-25', name: 'Noël' }
    ];
    var seen = {}, clean = [];
    for (var i = 0; i < out.length; i++) {
      if (seen[out[i].iso]) continue;
      seen[out[i].iso] = true;
      clean.push(out[i]);
    }
    cache[year] = clean;
    return clean;
  }

  function mapFor(year) {
    var m = {};
    var l = list(year);
    for (var i = 0; i < l.length; i++) m[l[i].iso] = l[i].name;
    return m;
  }

  /** Nom du férié pour une date, ou null. */
  function get(iso) {
    var y = +iso.slice(0, 4);
    var m = mapFor(y);
    if (m[iso]) return m[iso];
    // couvre le 1er janvier consulté depuis décembre de l'année précédente
    var prev = mapFor(y - 1);
    return prev[iso] || null;
  }

  root.Holidays = {
    easter: easterISO,
    list: list,
    mapFor: mapFor,
    get: get,
    isHoliday: function (iso) { return !!get(iso); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
