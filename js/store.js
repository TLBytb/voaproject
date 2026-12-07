/* =========================================================================
   STOCKAGE LOCAL — événements, notes, congés, corrections, préférences
   Aucune de ces données n'influence le moteur de rotation.
   ========================================================================= */
(function (root) {
  'use strict';

  var KEY = 'voa-planning-v1';

  var CATEGORIES = [
    { id: 'rdv',       label: 'Rendez-vous',  color: '#5B8DEF' },
    { id: 'evenement', label: 'Événement',    color: '#9B6DFF' },
    { id: 'note',      label: 'Note',         color: '#8A94A6' },
    { id: 'rappel',    label: 'Rappel',       color: '#E8593F' },
    { id: 'reunion',   label: 'Réunion',      color: '#0FA3A3' },
    { id: 'formation', label: 'Formation',    color: '#D68A00' },
    { id: 'conge',     label: 'Congé',        color: '#2FA96B' }
  ];

  function defaults() {
    return {
      version: 1,
      prefs: {
        team: 0,              // 0 = toutes les équipes, 1..5 = mon équipe
        theme: 'auto',        // auto | light | dark
        mode: 'month',        // month | week | day
        notifications: false,
        reminder: 30           // minutes avant l'événement
      },
      overrides: {},          // { 'YYYY-MM-DD': { '1': 'A', ... } }
      events: [],             // { id, title, desc, date, start, end, category, color, reminder, notified }
      leaves: [],             // { id, start, end, label, type }
      dayNotes: {},           // { 'YYYY-MM-DD': 'texte' }
      notes: []               // { id, title, text, updatedAt }
    };
  }

  var data = null;

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function load() {
    if (data) return data;
    var d = defaults();
    try {
      var raw = root.localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          for (var k in d) if (parsed[k] === undefined) parsed[k] = d[k];
          for (var p in d.prefs) if (parsed.prefs[p] === undefined) parsed.prefs[p] = d.prefs[p];
          data = parsed;
        }
      }
    } catch (e) { /* données corrompues : on repart proprement */ }
    if (!data) data = d;
    return data;
  }

  function save() {
    try { root.localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* quota */ }
  }

  function get() { return load(); }

  function prefs() { return load().prefs; }

  function setPref(k, v) { load().prefs[k] = v; save(); }

  /* ------------------------------------------------------ événements */

  function events() { return load().events; }

  function eventsOn(iso) {
    var out = [];
    var list = events();
    for (var i = 0; i < list.length; i++) if (list[i].date === iso) out.push(list[i]);
    out.sort(function (a, b) {
      var sa = a.start || 'zz', sb = b.start || 'zz';
      return sa < sb ? -1 : sa > sb ? 1 : 0;
    });
    return out;
  }

  function findEvent(id) {
    var list = events();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function saveEvent(ev) {
    var d = load();
    if (!ev.id) {
      ev.id = uid();
      d.events.push(ev);
    } else {
      for (var i = 0; i < d.events.length; i++) {
        if (d.events[i].id === ev.id) { d.events[i] = ev; break; }
      }
    }
    save();
    return ev;
  }

  function deleteEvent(id) {
    var d = load();
    var out = [];
    for (var i = 0; i < d.events.length; i++) if (d.events[i].id !== id) out.push(d.events[i]);
    d.events = out;
    save();
  }

  function sortedEvents() {
    var list = events().slice();
    list.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      var sa = a.start || 'zz', sb = b.start || 'zz';
      return sa < sb ? -1 : sa > sb ? 1 : 0;
    });
    return list;
  }

  /* ----------------------------------------------------------- congés */

  function leaves() {
    var list = load().leaves.slice();
    list.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
    return list;
  }

  function saveLeave(l) {
    var d = load();
    if (!l.id) {
      l.id = uid();
      d.leaves.push(l);
    } else {
      for (var i = 0; i < d.leaves.length; i++) {
        if (d.leaves[i].id === l.id) { d.leaves[i] = l; break; }
      }
    }
    save();
    return l;
  }

  function deleteLeave(id) {
    var d = load();
    var out = [];
    for (var i = 0; i < d.leaves.length; i++) if (d.leaves[i].id !== id) out.push(d.leaves[i]);
    d.leaves = out;
    save();
  }

  function leavesOn(iso) {
    var list = leaves(), out = [];
    for (var i = 0; i < list.length; i++) {
      if (iso >= list[i].start && iso <= list[i].end) out.push(list[i]);
    }
    return out;
  }

  /* ------------------------------------------------------ notes (jour) */

  function dayNote(iso) {
    var n = load().dayNotes;
    return n[iso] || '';
  }

  function setDayNote(iso, text) {
    var d = load();
    if (text) d.dayNotes[iso] = text;
    else delete d.dayNotes[iso];
    save();
  }

  /* ------------------------------------------------- notes générales */

  function notes() {
    var list = load().notes.slice();
    list.sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    return list;
  }

  function saveNote(n) {
    var d = load();
    n.updatedAt = Date.now();
    if (!n.id) {
      n.id = uid();
      d.notes.push(n);
    } else {
      for (var i = 0; i < d.notes.length; i++) {
        if (d.notes[i].id === n.id) { d.notes[i] = n; break; }
      }
    }
    save();
    return n;
  }

  function deleteNote(id) {
    var d = load();
    var out = [];
    for (var i = 0; i < d.notes.length; i++) if (d.notes[i].id !== id) out.push(d.notes[i]);
    d.notes = out;
    save();
  }

  /* --------------------------------------------------- corrections */

  function overrides() { return load().overrides; }

  function setOverride(iso, team, state) {
    var d = load();
    if (!d.overrides[iso]) d.overrides[iso] = {};
    d.overrides[iso][team] = state;
    save();
  }

  function clearOverride(iso, team) {
    var d = load();
    if (d.overrides[iso]) {
      delete d.overrides[iso][team];
      if (!hasKeys(d.overrides[iso])) delete d.overrides[iso];
      save();
    }
  }

  function clearAllOverrides() {
    var d = load();
    d.overrides = {};
    save();
  }

  function hasKeys(o) { for (var k in o) if (o.hasOwnProperty(k)) return true; return false; }

  /* -------------------------------------------- sauvegarde / restauration */

  function exportJSON() {
    return JSON.stringify(load(), null, 2);
  }

  function importJSON(text) {
    var parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !parsed.prefs) {
      throw new Error('Fichier de sauvegarde invalide');
    }
    var d = defaults();
    for (var k in d) if (parsed[k] === undefined) parsed[k] = d[k];
    for (var p in d.prefs) if (parsed.prefs[p] === undefined) parsed.prefs[p] = d.prefs[p];
    data = parsed;
    save();
    return true;
  }

  function factoryReset() {
    data = defaults();
    save();
  }

  function categoryById(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i];
    return CATEGORIES[0];
  }

  root.Store = {
    CATEGORIES: CATEGORIES,
    categoryById: categoryById,
    uid: uid,
    get: get,
    prefs: prefs,
    setPref: setPref,
    events: events,
    eventsOn: eventsOn,
    sortedEvents: sortedEvents,
    findEvent: findEvent,
    saveEvent: saveEvent,
    deleteEvent: deleteEvent,
    leaves: leaves,
    saveLeave: saveLeave,
    deleteLeave: deleteLeave,
    leavesOn: leavesOn,
    dayNote: dayNote,
    setDayNote: setDayNote,
    notes: notes,
    saveNote: saveNote,
    deleteNote: deleteNote,
    overrides: overrides,
    setOverride: setOverride,
    clearOverride: clearOverride,
    clearAllOverrides: clearAllOverrides,
    exportJSON: exportJSON,
    importJSON: importJSON,
    factoryReset: factoryReset
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
