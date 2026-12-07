/* =========================================================================
   PLANNING VERRERIE D'ALBI — Application
   Le moteur de rotation (js/rotation.js) est strictement séparé de
   l'affichage et des données personnelles.
   ========================================================================= */
(function () {
  'use strict';

  var R = window.Rotation;
  var H = window.Holidays;
  var S = window.Store;

  var MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin',
                'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
                      'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var DOW = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var DOW_SHORT = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
  var POSTS = [
    { v: 'M', label: 'Matin' },
    { v: 'A', label: 'Après-midi' },
    { v: 'N', label: 'Nuit' },
    { v: '-', label: 'Repos' }
  ];
  var PALETTE = ['#5B8DEF', '#9B6DFF', '#E8593F', '#0FA3A3', '#D68A00',
                 '#2FA96B', '#D6459B', '#8A94A6'];

  var state = {
    view: 'calendar',
    mode: 'month',
    team: 0,
    year: 2026,
    month: 12,
    selected: '2026-12-04'
  };

  var deferredInstall = null;
  var toastTimer = null;

  /* ------------------------------------------------------------- outils */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtLong(iso) {
    var p = iso.split('-');
    return DOW[R.weekday(iso)] + ' ' + (+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0];
  }

  function fmtMedium(iso) {
    var p = iso.split('-');
    return DOW_SHORT[R.weekday(iso)] + '. ' + (+p[2]) + ' ' + MONTHS_SHORT[+p[1] - 1];
  }

  function fmtRange(a, b) {
    var pa = a.split('-'), pb = b.split('-');
    if (a === b) return fmtMedium(a);
    if (pa[0] === pb[0] && pa[1] === pb[1]) {
      return (+pa[2]) + ' → ' + (+pb[2]) + ' ' + MONTHS_SHORT[+pa[1] - 1] + ' ' + pa[0];
    }
    if (pa[0] === pb[0]) {
      return (+pa[2]) + ' ' + MONTHS_SHORT[+pa[1] - 1] + ' → ' +
             (+pb[2]) + ' ' + MONTHS_SHORT[+pb[1] - 1] + ' ' + pa[0];
    }
    return fmtMedium(a) + ' ' + pa[0] + ' → ' + fmtMedium(b) + ' ' + pb[0];
  }

  function teamColorClass(t) { return 't' + t; }

  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2400);
  }

  /* ------------------------------------------------------- affectations */

  function stripesHTML(iso) {
    if (state.team > 0) {
      var st = R.stateFor(iso, state.team, S.overrides());
      return '<div class="mystripe ' + teamColorClass(state.team) + '">' + st + '</div>';
    }
    var all = R.allStates(iso, S.overrides());
    var out = '';
    for (var i = 0; i < 5; i++) {
      out += '<span class="s ' + teamColorClass(i + 1) + '">' + all[i] + '</span>';
    }
    return '<div class="stripes">' + out + '</div>';
  }

  function stripesPlain(iso) {
    var all = R.allStates(iso, S.overrides());
    var out = '';
    for (var i = 0; i < 5; i++) {
      out += '<span class="s ' + teamColorClass(i + 1) + '">' + all[i] + '</span>';
    }
    return '<div class="stripes">' + out + '</div>';
  }

  /* ------------------------------------------------------- calendrier */

  function weekStart(iso) {
    var wd = R.weekday(iso);
    return R.addDays(iso, -((wd + 6) % 7));
  }

  function weekDays(iso) {
    var s = weekStart(iso), out = [];
    for (var i = 0; i < 7; i++) out.push(R.addDays(s, i));
    return out;
  }

  function teamBarHTML() {
    var out = '<div class="teambar">';
    out += '<button class="tchip' + (state.team === 0 ? ' on' : '') + '" data-act="setTeam" data-team="0">Toutes</button>';
    for (var t = 1; t <= 5; t++) {
      out += '<button class="tchip' + (state.team === t ? ' on' : '') + '" data-act="setTeam" data-team="' + t + '">' +
             '<span class="dot" style="background:var(--' + teamColorClass(t) + ')"></span>' +
             'Équipe ' + t + '</button>';
    }
    out += '</div>';
    return out;
  }

  function legendHTML() {
    var out = '<div class="legend">';
    for (var t = 1; t <= 5; t++) {
      out += '<span><i style="background:var(--' + teamColorClass(t) + ')"></i>Équipe ' + t + '</span>';
    }
    out += '<span style="margin-left:auto">M matin · A après-midi · N nuit · – repos</span>';
    out += '</div>';
    return out;
  }

  function toolbarHTML() {
    var label = state.mode === 'week'
      ? 'Semaine du ' + fmtMedium(weekStart(state.selected))
      : MONTHS[state.month - 1];
    return '' +
      '<div class="toolbar">' +
        '<button class="iconbtn" data-act="prev" aria-label="Période précédente">‹</button>' +
        '<div class="period">' +
          '<button class="period-label" data-act="picker">' + esc(label) + '</button>' +
          '<button class="period-year" data-act="picker">' + state.year + ' ▾</button>' +
        '</div>' +
        '<button class="iconbtn" data-act="next" aria-label="Période suivante">›</button>' +
        '<button class="iconbtn" data-act="today" aria-label="Aujourd’hui" title="Aujourd’hui">◎</button>' +
      '</div>' +
      '<div class="seg">' +
        '<button data-act="setMode" data-mode="month" class="' + (state.mode === 'month' ? 'active' : '') + '">Mois</button>' +
        '<button data-act="setMode" data-mode="week" class="' + (state.mode === 'week' ? 'active' : '') + '">Semaine</button>' +
        '<button data-act="setMode" data-mode="day" class="' + (state.mode === 'day' ? 'active' : '') + '">Jour</button>' +
      '</div>';
  }

  function cellHTML(d, idx) {
    if (!d) return '<div class="cell out" aria-hidden="true"></div>';
    var iso = d.iso;
    var hol = H.get(iso);
    var isToday = iso === todayISO();
    var evs = S.eventsOn(iso);
    var dots = '';
    for (var i = 0; i < Math.min(evs.length, 4); i++) dots += '<i></i>';
    var corr = S.overrides()[iso] ? '<span class="badge-corr" title="Correction manuelle">✎</span>' : '';

    var cls = 'cell';
    if (d.weekend) cls += ' we';
    if (isToday) cls += ' today';
    if (hol) cls += ' holiday';

    return '<button class="' + cls + '" data-act="openDay" data-iso="' + iso + '" ' +
           'style="animation-delay:' + (idx * 6) + 'ms" ' +
           'aria-label="' + esc(fmtLong(iso)) + '">' +
             corr +
             '<span class="dnum"><b>' + d.day + '</b></span>' +
             '<span class="hol">' + esc(hol || '') + '</span>' +
             '<div class="dots">' + dots + '</div>' +
             stripesHTML(iso) +
           '</button>';
  }

  function monthViewHTML() {
    var days = R.monthDays(state.year, state.month);
    var lead = (days[0].weekday + 6) % 7;
    var cells = [], i;
    for (i = 0; i < lead; i++) cells.push(null);
    for (i = 0; i < days.length; i++) cells.push(days[i]);
    while (cells.length % 7 !== 0) cells.push(null);

    var dow = '';
    var order = [1, 2, 3, 4, 5, 6, 0];
    for (i = 0; i < 7; i++) {
      dow += '<div class="' + (order[i] === 0 || order[i] === 6 ? 'we' : '') + '">' +
             DOW_SHORT[order[i]] + '</div>';
    }

    var html = '';
    for (i = 0; i < cells.length; i++) html += cellHTML(cells[i], i);

    return '<div class="dow">' + dow + '</div><div class="grid">' + html + '</div>';
  }

  function weekViewHTML() {
    var days = weekDays(state.selected);
    var out = '<div class="card">';
    for (var i = 0; i < 7; i++) {
      var iso = days[i];
      var hol = H.get(iso);
      var evs = S.eventsOn(iso);
      var cls = 'dayline' + (R.weekday(iso) % 6 === 0 ? ' we' : '') +
                (iso === todayISO() ? ' today' : '');
      out += '<button class="' + cls + '" data-act="openDay" data-iso="' + iso + '">' +
               '<div class="lbl"><b>' + (+iso.slice(8, 10)) + '</b>' +
                 '<span>' + DOW_SHORT[R.weekday(iso)] + '. ' + MONTHS_SHORT[+iso.slice(5, 7) - 1] + '</span></div>' +
               '<div>' + stripesPlain(iso) +
                 (hol ? '<div style="font-size:10.5px;color:var(--danger);font-weight:700;margin-top:3px">' + esc(hol) + '</div>' : '') +
                 (evs.length ? '<div style="font-size:11.5px;color:var(--muted);margin-top:3px">' +
                    esc(evs.slice(0, 2).map(function (e) { return e.title; }).join(' · ')) +
                    (evs.length > 2 ? ' +' + (evs.length - 2) : '') + '</div>' : '') +
               '</div>' +
             '</button>';
    }
    return out + '</div>';
  }

  function assignRowHTML(iso, team, interactive) {
    var detail = R.dayDetail(iso, S.overrides())[team - 1];
    var color = 'var(--' + teamColorClass(team) + ')';
    var sel = '<select class="mini-select" data-act="override" data-iso="' + iso + '" data-team="' + team + '">';
    sel += '<option value=""' + (detail.overridden ? '' : ' selected') + '>Théorique (' + detail.theoretical + ')</option>';
    for (var i = 0; i < POSTS.length; i++) {
      sel += '<option value="' + POSTS[i].v + '"' +
             (detail.overridden && detail.state === POSTS[i].v ? ' selected' : '') + '>' +
             POSTS[i].label + '</option>';
    }
    sel += '</select>';

    return '<div class="assign">' +
      '<span class="swatch-team" style="background:' + color + '">' + team + '</span>' +
      '<span class="who">Équipe ' + team + '<small>' + detail.label + '</small></span>' +
      '<span class="pill ' + (detail.state === '-' ? 'rest' : detail.state) + '">' + detail.state + '</span>' +
      (detail.overridden ? '<span class="corrected">corrigé</span>' : '') +
      (interactive !== false ? sel : '') +
    '</div>';
  }

  function dayBodyHTML(iso) {
    var hol = H.get(iso);
    var evs = S.eventsOn(iso);
    var leaves = S.leavesOn(iso);
    var note = S.dayNote(iso);
    var out = '';

    out += '<div class="section-title">Affectations du jour</div>';
    out += '<div class="card">';
    for (var t = 1; t <= 5; t++) out += assignRowHTML(iso, t, true);
    out += '</div>';
    out += '<div style="font-size:11.5px;color:var(--muted);margin:7px 2px 0">' +
           'Le roulement est calculé automatiquement. Une correction reste locale et ne modifie jamais le cycle des autres jours.</div>';

    if (leaves.length) {
      out += '<div class="section-title">Congés en cours</div><div class="card">';
      for (var l = 0; l < leaves.length; l++) {
        out += '<div class="row"><span class="grow"><span class="t">' + esc(leaves[l].label) + '</span>' +
               '<span class="s">' + fmtRange(leaves[l].start, leaves[l].end) + '</span></span></div>';
      }
      out += '</div>';
    }

    out += '<div class="section-title">Événements</div>';
    if (evs.length) {
      out += '<div class="card">';
      for (var i = 0; i < evs.length; i++) out += eventRowHTML(evs[i]);
      out += '</div>';
    } else {
      out += '<div class="card"><div class="empty" style="padding:20px">Aucun événement</div></div>';
    }
    out += '<div class="actions"><button class="btn primary block" data-act="newEvent" data-iso="' + iso + '">＋ Ajouter un événement</button></div>';

    out += '<div class="section-title">Note du jour</div>';
    out += '<div class="card" style="padding:11px">' +
             '<textarea class="textarea" id="daynote" placeholder="Notes personnelles pour cette journée…" style="min-height:70px">' + esc(note) + '</textarea>' +
             '<div class="actions"><button class="btn sm" data-act="saveDayNote" data-iso="' + iso + '">Enregistrer la note</button></div>' +
           '</div>';

    if (hol) {
      out += '<div class="offline-note">Jour férié : ' + esc(hol) + '</div>';
    }
    return out;
  }

  function dayViewHTML() {
    var iso = state.selected;
    return '<div class="card" style="padding:13px;margin-bottom:12px">' +
             '<div style="font-size:19px;font-weight:750;letter-spacing:-.02em">' + esc(fmtLong(iso)) + '</div>' +
             (H.get(iso) ? '<div style="font-size:12.5px;color:var(--danger);font-weight:700;margin-top:3px">' + esc(H.get(iso)) + '</div>' : '') +
           '</div>' + dayBodyHTML(iso);
  }

  function renderCalendar() {
    var body = state.mode === 'month' ? monthViewHTML()
             : state.mode === 'week' ? weekViewHTML()
             : dayViewHTML();
    return installBannerHTML() + toolbarHTML() + teamBarHTML() + legendHTML() + body;
  }

  /* --------------------------------------------------------- journal */

  function renderJournal() {
    var days = R.monthDays(state.year, state.month);
    var out = toolbarHTML();
    out += '<div class="section-title">Planning quotidien — ' + MONTHS[state.month - 1] + ' ' + state.year + '</div>';
    out += '<div class="card">';
    for (var i = 0; i < days.length; i++) {
      var iso = days[i].iso;
      var note = S.dayNote(iso);
      var corr = S.overrides()[iso] ? ' <span class="corrected">corrigé</span>' : '';
      out += '<button class="dayline journal' + (days[i].weekend ? ' we' : '') +
             (iso === todayISO() ? ' today' : '') + '" data-act="openDay" data-iso="' + iso + '">' +
               '<div class="lbl"><b>' + days[i].day + '</b><span>' + DOW_SHORT[days[i].weekday] + '. ' + MONTHS_SHORT[state.month - 1] + '</span></div>' +
               '<div>' + stripesPlain(iso) + corr + '</div>' +
               '<div class="note-ind" title="' + esc(note) + '">' + (note ? '✎' : '') + '</div>' +
             '</button>';
    }
    out += '</div>';
    out += '<div class="offline-note">Touchez une ligne pour ouvrir le détail et modifier la note.</div>';
    return out;
  }

  /* ------------------------------------------------------------ agenda */

  function eventRowHTML(ev) {
    var cat = S.categoryById(ev.category);
    var color = ev.color || cat.color;
    var time = ev.start ? (ev.end ? ev.start + ' – ' + ev.end : ev.start) : '—';
    return '<button class="row" data-act="editEvent" data-id="' + ev.id + '">' +
      '<span class="swatch-team" style="background:' + esc(color) + ';color:#fff;font-size:11px">•</span>' +
      '<span class="grow">' +
        '<span class="t">' + esc(ev.title) + '</span>' +
        '<span class="s">' + esc(cat.label) + ' · ' + fmtMedium(ev.date) +
          (ev.desc ? ' · ' + esc(ev.desc.slice(0, 60)) : '') + '</span>' +
      '</span>' +
      '<span class="time">' + esc(time) + '</span>' +
    '</button>';
  }

  function renderAgenda() {
    var all = S.sortedEvents().filter(function (e) {
      return e.category === 'reunion' || e.category === 'formation';
    });
    var out = '<div class="actions" style="margin-bottom:12px">' +
                '<button class="btn primary" data-act="newEvent" data-cat="reunion">＋ Réunion</button>' +
                '<button class="btn" data-act="newEvent" data-cat="formation">＋ Formation</button>' +
              '</div>';
    out += '<div class="section-title">Réunions &amp; formations</div>';
    if (!all.length) {
      return out + '<div class="card"><div class="empty"><span class="big">🗓️</span>' +
        'Aucune réunion ni formation enregistrée.<br>Ajoutez-en une pour les retrouver ici.</div></div>';
    }
    var lastKey = '';
    out += '<div class="card">';
    for (var i = 0; i < all.length; i++) {
      var key = all[i].date.slice(0, 7);
      if (key !== lastKey) {
        lastKey = key;
        out += '<div class="row" style="background:var(--surface-2);pointer-events:none">' +
                 '<span class="grow"><span class="t" style="font-size:12.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--faint)">' +
                 MONTHS[+key.slice(5, 7) - 1] + ' ' + key.slice(0, 4) + '</span></span></div>';
      }
      out += eventRowHTML(all[i]);
    }
    out += '</div>';
    return out;
  }

  /* ------------------------------------------------------------ congés */

  function renderLeaves() {
    var list = S.leaves();
    var out = '<div class="actions" style="margin-bottom:12px">' +
                '<button class="btn primary block" data-act="newLeave">＋ Ajouter une période de congé</button>' +
              '</div>';
    out += '<div class="section-title">Congés</div>';
    if (!list.length) {
      return out + '<div class="card"><div class="empty"><span class="big">🏖️</span>' +
        'Aucun congé enregistré.<br>Conservez ici vos périodes de vacances et d’absence.</div></div>';
    }
    out += '<div class="card">';
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      out += '<div class="row">' +
        '<span class="grow">' +
          '<span class="t">' + esc(l.label) + '</span>' +
          '<span class="s"><span class="tag-period">' + fmtRange(l.start, l.end) + '</span>' +
          (l.type ? ' · ' + esc(l.type) : '') + '</span>' +
        '</span>' +
        '<button class="btn sm" data-act="editLeave" data-id="' + l.id + '">Modifier</button>' +
        '<button class="btn sm danger" data-act="deleteLeave" data-id="' + l.id + '">Suppr.</button>' +
      '</div>';
    }
    out += '</div>';
    return out;
  }

  /* ------------------------------------------------------------- notes */

  function renderNotes() {
    var list = S.notes();
    var out = '<div class="actions" style="margin-bottom:12px">' +
                '<button class="btn primary block" data-act="newNote">＋ Nouvelle note</button>' +
              '</div>';
    out += '<div class="section-title">Notes générales</div>';
    if (!list.length) {
      return out + '<div class="card"><div class="empty"><span class="big">📝</span>' +
        'Aucune note.<br>Espace libre, indépendant des journées et du roulement.</div></div>';
    }
    out += '<div class="card">';
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      out += '<div class="note-card">' +
        '<h4>' + esc(n.title || 'Sans titre') + '</h4>' +
        '<p>' + esc(n.text) + '</p>' +
        '<div class="meta">Modifiée le ' + new Date(n.updatedAt).toLocaleDateString('fr-FR') + '</div>' +
        '<div class="actions">' +
          '<button class="btn sm" data-act="editNote" data-id="' + n.id + '">Modifier</button>' +
          '<button class="btn sm danger" data-act="deleteNote" data-id="' + n.id + '">Supprimer</button>' +
        '</div>' +
      '</div>';
    }
    out += '</div>';
    return out;
  }

  /* ---------------------------------------------------------- réglages */

  function correctionsHTML() {
    var ov = S.overrides();
    var keys = [];
    for (var k in ov) if (ov.hasOwnProperty(k)) keys.push(k);
    keys.sort();
    if (!keys.length) {
      return '<div class="card"><div class="empty" style="padding:22px">Aucune correction manuelle.</div></div>';
    }
    var out = '<div class="card">';
    for (var i = 0; i < keys.length; i++) {
      var iso = keys[i];
      var parts = [];
      for (var t in ov[iso]) if (ov[iso].hasOwnProperty(t)) parts.push('É' + t + ' → ' + ov[iso][t]);
      out += '<div class="row">' +
        '<span class="grow"><span class="t">' + esc(fmtMedium(iso)) + ' ' + iso.slice(0, 4) + '</span>' +
        '<span class="s">' + esc(parts.join('  ·  ')) + '</span></span>' +
        '<button class="btn sm danger" data-act="clearOverride" data-iso="' + iso + '">Réinitialiser</button>' +
      '</div>';
    }
    out += '</div>';
    return out;
  }

  function renderSettings() {
    var p = S.prefs();
    var out = '';

    out += '<div class="section-title">Mon équipe</div>';
    out += '<div class="card" style="padding:13px"><div class="teamgrid">';
    for (var t = 0; t <= 5; t++) {
      out += '<button class="tchip' + (p.team === t ? ' on' : '') + '" data-act="setTeam" data-team="' + t + '">' +
             (t === 0 ? 'Toutes' : t) + '</button>';
    }
    out += '</div><div class="s" style="font-size:12px;color:var(--muted);margin-top:9px">' +
           'Par défaut, le calendrier n’affiche que le planning de votre équipe.</div></div>';

    out += '<div class="section-title">Apparence</div>';
    out += '<div class="card"><div class="seg" style="margin:0;border:0;border-radius:0">' +
      '<button data-act="setTheme" data-theme="auto" class="' + (p.theme === 'auto' ? 'active' : '') + '">Automatique</button>' +
      '<button data-act="setTheme" data-theme="light" class="' + (p.theme === 'light' ? 'active' : '') + '">Clair</button>' +
      '<button data-act="setTheme" data-theme="dark" class="' + (p.theme === 'dark' ? 'active' : '') + '">Sombre</button>' +
    '</div></div>';

    out += '<div class="section-title">Rappels</div>';
    out += '<div class="card">' +
      '<div class="setting"><div class="grow"><div class="t">Notifications</div>' +
        '<div class="s">Rappels pour vos rendez-vous et événements. Les notifications fonctionnent tant que l’application est ouverte.</div></div>' +
        '<button class="switch' + (p.notifications ? ' on' : '') + '" data-act="toggleNotif" aria-label="Notifications"></button></div>' +
      '<div class="setting"><div class="grow"><div class="t">Anticipation par défaut</div>' +
        '<div class="s">Délai appliqué à la création d’un événement.</div></div>' +
        '<select class="mini-select" data-act="setReminder">' +
          [0, 5, 15, 30, 60, 1440].map(function (m) {
            var lbl = m === 0 ? 'Aucun' : m < 60 ? m + ' min' : m === 60 ? '1 h' : '1 jour';
            return '<option value="' + m + '"' + (p.reminder === m ? ' selected' : '') + '>' + lbl + '</option>';
          }).join('') +
        '</select></div>' +
    '</div>';

    out += '<div class="section-title">Corrections du planning</div>' + correctionsHTML();
    out += '<div class="actions" style="margin-top:8px">' +
             '<button class="btn danger block" data-act="clearAllOverrides">Réinitialiser toutes les corrections</button>' +
           '</div>';

    out += '<div class="section-title">Sauvegarde</div>';
    out += '<div class="card">' +
      '<button class="row" data-act="exportData"><span class="grow"><span class="t">Exporter les données</span>' +
        '<span class="s">Télécharger un fichier JSON (événements, notes, congés, préférences)</span></span><span class="time">⇩</span></button>' +
      '<button class="row" data-act="importData"><span class="grow"><span class="t">Restaurer une sauvegarde</span>' +
        '<span class="s">Importer un fichier JSON précédemment exporté</span></span><span class="time">⇧</span></button>' +
      '<button class="row" data-act="resetData"><span class="grow"><span class="t" style="color:var(--danger)">Effacer toutes les données</span>' +
        '<span class="s">Réinitialisation complète de l’application</span></span></button>' +
    '</div>';
    out += '<input type="file" id="import-file" accept="application/json,.json" style="display:none">';

    out += '<div class="section-title">À propos</div>';
    out += '<div class="card" style="padding:13px;font-size:13px;color:var(--muted);line-height:1.6">' +
      '<b style="color:var(--text)">Moteur de rotation</b><br>' +
      'Cycle de 5 phases : M → A → N → repos → repos → M. ' +
      'Le poste change les lundi, mercredi, vendredi et samedi ; il reste stable les mardi, jeudi et dimanche. ' +
      'Les 5 équipes sont décalées d’une phase. Le motif complet se répète tous les 35 jours, ' +
      'en continu, sans remise à zéro et sans interruption les jours fériés.<br><br>' +
      '<b style="color:var(--text)">Données</b><br>' +
      'Enregistrées localement sur cet appareil. Le roulement professionnel n’est jamais modifié par vos événements personnels.' +
    '</div>';

    return out;
  }

  /* ------------------------------------------------------------- bandeau */

  /* Sur iOS il n'existe aucun équivalent de beforeinstallprompt : l'installation
     se fait depuis le menu de partage de Safari. Tant que l'app n'est pas ajoutée
     à l'écran d'accueil, on rappelle la procédure. */
  function isIOS() {
    return /iP(hone|ad|od)/.test(navigator.userAgent) ||
           (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function isStandalone() {
    if (navigator.standalone === true) return true;
    return !!(window.matchMedia &&
              window.matchMedia('(display-mode: standalone)').matches);
  }

  function installBannerHTML() {
    if (deferredInstall) {
      return '<div class="install-banner"><span class="grow">' +
        '<b>Installer l’application</b><br>Ajoutez le planning à votre écran d’accueil pour l’utiliser hors connexion.' +
        '</span><button class="btn sm primary" data-act="install">Installer</button>' +
        '<button class="iconbtn" data-act="dismissInstall" aria-label="Masquer">×</button></div>';
    }
    if (isIOS() && !isStandalone() && !S.prefs().installDismissed) {
      return '<div class="install-banner"><span class="grow">' +
        '<b>Installer sur iPhone</b><br>' +
        'Touchez <b>Partager</b> ⬆ puis <b>Ajouter à l’écran d’accueil</b>.' +
        '</span><button class="iconbtn" data-act="dismissInstall" aria-label="Masquer">×</button></div>';
    }
    return '';
  }

  /* -------------------------------------------------------------- modale */

  var closeTimer = null;

  function openSheet(html) {
    var root = document.getElementById('modal-root');
    // Une fermeture en cours effacerait la fenêtre qu'on vient d'ouvrir.
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    root.innerHTML = '<div class="backdrop" data-act="closeSheet"></div>' +
                     '<div class="sheet"><div class="sheet-grip"></div>' + html + '</div>';
    root.style.pointerEvents = 'auto';
    requestAnimationFrame(function () {
      root.querySelector('.backdrop').classList.add('on');
      root.querySelector('.sheet').classList.add('on');
    });
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    var root = document.getElementById('modal-root');
    var bd = root.querySelector('.backdrop');
    var sh = root.querySelector('.sheet');
    if (!bd) { root.style.pointerEvents = 'none'; return; }
    bd.classList.remove('on');
    if (sh) sh.classList.remove('on');
    document.body.style.overflow = '';
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      closeTimer = null;
      root.innerHTML = '';
      root.style.pointerEvents = 'none';
    }, 260);
  }

  function sheetHead(title, sub) {
    return '<div class="sheet-head"><div class="grow"><h2>' + esc(title) + '</h2>' +
           (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' +
           '<button class="iconbtn" data-act="closeSheet" aria-label="Fermer">×</button></div>';
  }

  function openDay(iso) {
    state.selected = iso;
    var p = iso.split('-');
    state.year = +p[0];
    state.month = +p[1];
    render();
    openSheet(daySheetHTML(iso));
  }

  function daySheetHTML(iso) {
    return sheetHead(fmtLong(iso), H.get(iso) || '') + dayBodyHTML(iso);
  }

  /** Reconstruit le contenu de la fenêtre sans refermer ni réanimer. */
  function replaceSheet(html) {
    var root = document.getElementById('modal-root');
    var sh = root.querySelector('.sheet');
    if (!sh) { openSheet(html); return; }
    var top = sh.scrollTop;
    sh.innerHTML = '<div class="sheet-grip"></div>' + html;
    sh.scrollTop = top;
  }

  /* ------------------------------------------------ formulaire événement */

  function eventFormHTML(ev, presetDate, presetCat) {
    ev = ev || {};
    var cat = ev.category || presetCat || 'rdv';
    var color = ev.color || S.categoryById(cat).color;
    var reminder = ev.reminder == null ? S.prefs().reminder : ev.reminder;

    var cats = S.CATEGORIES.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === cat ? ' selected' : '') + '>' + esc(c.label) + '</option>';
    }).join('');

    var sw = PALETTE.map(function (c) {
      return '<button type="button" class="swatch' + (c === color ? ' on' : '') + '" ' +
             'data-act="pickColor" data-color="' + c + '" style="background:' + c + '"></button>';
    }).join('');

    var remOpts = [[0, 'Aucun'], [5, '5 minutes'], [15, '15 minutes'], [30, '30 minutes'],
                   [60, '1 heure'], [1440, '1 jour']].map(function (o) {
      return '<option value="' + o[0] + '"' + (+reminder === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('');

    return '<form id="event-form">' +
      '<input type="hidden" name="id" value="' + esc(ev.id || '') + '">' +
      '<input type="hidden" name="color" value="' + esc(color) + '">' +
      '<div class="field"><label>Titre</label>' +
        '<input class="input" name="title" maxlength="140" required placeholder="Ex. Rendez-vous dentiste" value="' + esc(ev.title || '') + '"></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>Date</label><input class="input" type="date" name="date" required value="' + esc(ev.date || presetDate || state.selected) + '"></div>' +
        '<div class="field"><label>Catégorie</label><select class="select" name="category">' + cats + '</select></div>' +
      '</div>' +
      '<div class="grid2">' +
        '<div class="field"><label>Heure début</label><input class="input" type="time" name="start" value="' + esc(ev.start || '') + '"></div>' +
        '<div class="field"><label>Heure fin</label><input class="input" type="time" name="end" value="' + esc(ev.end || '') + '"></div>' +
      '</div>' +
      '<div class="actions" style="margin:-4px 0 13px">' +
        '<button type="button" class="btn sm ghost" data-act="moveEvent" data-delta="-1">◀ Déplacer d’un jour</button>' +
        '<button type="button" class="btn sm ghost" data-act="moveEvent" data-delta="1">Déplacer d’un jour ▶</button>' +
      '</div>' +
      '<div class="field"><label>Description</label>' +
        '<textarea class="textarea" name="desc" placeholder="Facultatif…">' + esc(ev.desc || '') + '</textarea></div>' +
      '<div class="field"><label>Couleur</label><div class="swatches" id="swatches">' + sw + '</div></div>' +
      '<div class="field"><label>Rappel</label><select class="select" name="reminder">' + remOpts + '</select></div>' +
      '<div class="actions">' +
        (ev.id ? '<button type="button" class="btn danger" data-act="deleteEvent" data-id="' + ev.id + '">Supprimer</button>' : '<button type="button" class="btn ghost" data-act="closeSheet">Annuler</button>') +
        '<button type="submit" class="btn primary">Enregistrer</button>' +
      '</div>' +
    '</form>';
  }

  function openEventForm(ev, presetDate, presetCat) {
    openSheet(sheetHead(ev ? 'Modifier l’événement' : 'Nouvel événement',
                        ev ? fmtLong(ev.date) : fmtLong(presetDate || state.selected)) +
              eventFormHTML(ev, presetDate, presetCat));
  }

  /* -------------------------------------------------------- formulaire congé */

  function leaveFormHTML(l) {
    l = l || {};
    var types = ['Congé payé', 'Congé maladie', 'RTT', 'Congé sans solde', 'Autre'];
    return '<form id="leave-form">' +
      '<input type="hidden" name="id" value="' + esc(l.id || '') + '">' +
      '<div class="field"><label>Libellé</label>' +
        '<input class="input" name="label" required maxlength="120" placeholder="Ex. Vacances d’été" value="' + esc(l.label || '') + '"></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>Début</label><input class="input" type="date" name="start" required value="' + esc(l.start || state.selected) + '"></div>' +
        '<div class="field"><label>Fin</label><input class="input" type="date" name="end" required value="' + esc(l.end || state.selected) + '"></div>' +
      '</div>' +
      '<div class="field"><label>Type</label><select class="select" name="type">' +
        types.map(function (t) { return '<option' + (l.type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="actions">' +
        (l.id ? '<button type="button" class="btn danger" data-act="deleteLeave" data-id="' + l.id + '">Supprimer</button>'
              : '<button type="button" class="btn ghost" data-act="closeSheet">Annuler</button>') +
        '<button type="submit" class="btn primary">Enregistrer</button>' +
      '</div></form>';
  }

  function noteFormHTML(n) {
    n = n || {};
    return '<form id="note-form">' +
      '<input type="hidden" name="id" value="' + esc(n.id || '') + '">' +
      '<div class="field"><label>Titre</label>' +
        '<input class="input" name="title" maxlength="140" placeholder="Ex. Idées, listes, rappels…" value="' + esc(n.title || '') + '"></div>' +
      '<div class="field"><label>Note</label>' +
        '<textarea class="textarea" name="text" style="min-height:150px" required placeholder="Votre note…">' + esc(n.text || '') + '</textarea></div>' +
      '<div class="actions">' +
        (n.id ? '<button type="button" class="btn danger" data-act="deleteNote" data-id="' + n.id + '">Supprimer</button>'
              : '<button type="button" class="btn ghost" data-act="closeSheet">Annuler</button>') +
        '<button type="submit" class="btn primary">Enregistrer</button>' +
      '</div></form>';
  }

  /* --------------------------------------------------------- sélecteur */

  function pickerHTML() {
    var out = sheetHead('Aller à', 'Choisissez une année puis un mois');
    out += '<div class="toolbar"><button class="iconbtn" data-act="pickYear" data-delta="-1">‹</button>' +
           '<div class="period"><span class="period-label">' + state.year + '</span></div>' +
           '<button class="iconbtn" data-act="pickYear" data-delta="1">›</button></div>';
    out += '<div class="grid" style="grid-template-columns:repeat(3,1fr)">';
    for (var m = 1; m <= 12; m++) {
      out += '<button class="cell" style="min-height:56px;justify-content:center" data-act="pickMonth" data-month="' + m + '">' +
             '<span class="dnum" style="font-size:13.5px">' + MONTHS[m - 1] + '</span></button>';
    }
    out += '</div>';
    out += '<div class="section-title">Années</div><div class="grid" style="grid-template-columns:repeat(4,1fr)">';
    var base = state.year - 4;
    for (var y = base; y < base + 9; y++) {
      out += '<button class="cell" style="min-height:46px;justify-content:center" data-act="pickYearTo" data-year="' + y + '">' +
             '<span class="dnum" style="font-size:13.5px' + (y === state.year ? ';color:var(--accent)' : '') + '">' + y + '</span></button>';
    }
    out += '</div><div class="actions"><button class="btn block" data-act="closeSheet">Fermer</button></div>';
    return out;
  }

  /* ------------------------------------------------------------- rendu */

  function renderNav() {
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-view') === state.view);
    }
  }

  function render() {
    var html = '';
    if (state.view === 'calendar') html = renderCalendar();
    else if (state.view === 'journal') html = renderJournal();
    else if (state.view === 'agenda') html = renderAgenda();
    else if (state.view === 'leaves') html = renderLeaves();
    else if (state.view === 'notes') html = renderNotes();
    else if (state.view === 'settings') html = renderSettings();

    var main = document.getElementById('view');
    main.innerHTML = html;
    main.style.animation = 'none';
    void main.offsetWidth;
    main.style.animation = '';
    renderNav();

    var sub = document.getElementById('brand-sub');
    if (sub) {
      sub.textContent = state.view === 'calendar' || state.view === 'journal'
        ? MONTHS[state.month - 1] + ' ' + state.year
        : ({ journal: 'Planning quotidien', agenda: 'Réunions & formations',
             leaves: 'Congés', notes: 'Notes', settings: 'Réglages' })[state.view] || '';
    }
  }

  function applyTheme() {
    var t = S.prefs().theme;
    if (t === 'auto') {
      t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0D0F13' : '#FFFFFF');
  }

  /* --------------------------------------------------- notifications */

  function fireTime(ev) {
    if (!ev.date) return 0;
    var hm = ev.start || '09:00';
    var p = ev.date.split('-');
    var t = new Date(+p[0], +p[1] - 1, +p[2], +hm.slice(0, 2), +hm.slice(3, 5), 0, 0);
    return t.getTime() - (ev.reminder || 0) * 60000;
  }

  function scheduleReminders() {
    if (!S.prefs().notifications) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    var now = Date.now();
    var list = S.events();
    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      if (!ev.reminder) continue;
      var t = fireTime(ev);
      if (!t) continue;
      if (now >= t && now - t < 5 * 60000 && ev.notified !== t) {
        ev.notified = t;
        S.saveEvent(ev);
        notify('Rappel : ' + ev.title, (ev.desc || S.categoryById(ev.category).label) +
          (ev.start ? ' — ' + ev.start : '') + ' · ' + fmtMedium(ev.date));
      }
    }
  }

  function notify(title, body) {
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(function (reg) {
          reg.showNotification(title, { body: body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
        }).catch(function () { new Notification(title, { body: body }); });
      } else {
        new Notification(title, { body: body });
      }
    } catch (e) { /* ignoré */ }
  }

  /* ------------------------------------------------------- interactions */

  function shiftPeriod(delta) {
    if (state.mode === 'week') {
      state.selected = R.addDays(state.selected, delta * 7);
      var p = state.selected.split('-');
      state.year = +p[0]; state.month = +p[1];
      return;
    }
    if (state.mode === 'day') {
      state.selected = R.addDays(state.selected, delta);
      var q = state.selected.split('-');
      state.year = +q[0]; state.month = +q[1];
      return;
    }
    var m = state.month + delta;
    var y = state.year;
    while (m < 1) { m += 12; y--; }
    while (m > 12) { m -= 12; y++; }
    state.month = m; state.year = y;
    var first = y + '-' + pad2(m) + '-01';
    if (state.selected.slice(0, 7) !== first) state.selected = first;
  }

  function handleClick(e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    var iso, id, ev;

    switch (act) {
      case 'view':
        state.view = el.getAttribute('data-view');
        render();
        window.scrollTo(0, 0);
        break;

      case 'prev': shiftPeriod(-1); render(); break;
      case 'next': shiftPeriod(1); render(); break;

      case 'today': {
        var t = todayISO();
        state.selected = t;
        state.year = +t.slice(0, 4);
        state.month = +t.slice(5, 7);
        render();
        break;
      }

      case 'setMode':
        state.mode = el.getAttribute('data-mode');
        S.setPref('mode', state.mode);
        render();
        break;

      case 'setTeam':
        state.team = +el.getAttribute('data-team');
        S.setPref('team', state.team);
        render();
        break;

      case 'openDay':
        openDay(el.getAttribute('data-iso'));
        break;

      case 'picker':
        openSheet(pickerHTML());
        break;

      case 'pickYear':
        state.year += +el.getAttribute('data-delta');
        openSheet(pickerHTML());
        break;

      case 'pickYearTo':
        state.year = +el.getAttribute('data-year');
        openSheet(pickerHTML());
        break;

      case 'pickMonth':
        state.month = +el.getAttribute('data-month');
        state.selected = state.year + '-' + pad2(state.month) + '-01';
        closeSheet();
        render();
        break;

      case 'closeSheet': closeSheet(); break;

      case 'newEvent':
        openEventForm(null, el.getAttribute('data-iso') || state.selected, el.getAttribute('data-cat'));
        break;

      case 'editEvent':
        ev = S.findEvent(el.getAttribute('data-id'));
        if (ev) openEventForm(ev);
        break;

      case 'deleteEvent':
        id = el.getAttribute('data-id');
        if (window.confirm('Supprimer cet événement ?')) {
          S.deleteEvent(id);
          closeSheet();
          render();
          toast('Événement supprimé');
        }
        break;

      case 'moveEvent': {
        var form = document.getElementById('event-form');
        if (!form) break;
        var dEl = form.querySelector('[name=date]');
        dEl.value = R.addDays(dEl.value, +el.getAttribute('data-delta'));
        break;
      }

      case 'pickColor': {
        var f = document.getElementById('event-form');
        if (!f) break;
        f.querySelector('[name=color]').value = el.getAttribute('data-color');
        var sws = document.querySelectorAll('#swatches .swatch');
        for (var i = 0; i < sws.length; i++) sws[i].classList.remove('on');
        el.classList.add('on');
        break;
      }

      case 'saveDayNote': {
        var ta = document.getElementById('daynote');
        S.setDayNote(el.getAttribute('data-iso'), ta ? ta.value.trim() : '');
        render();
        toast('Note enregistrée');
        break;
      }

      case 'newLeave':
        openSheet(sheetHead('Nouveau congé') + leaveFormHTML(null));
        break;

      case 'editLeave': {
        var list = S.leaves(), lv = null;
        for (var j = 0; j < list.length; j++) if (list[j].id === el.getAttribute('data-id')) lv = list[j];
        if (lv) openSheet(sheetHead('Modifier le congé') + leaveFormHTML(lv));
        break;
      }

      case 'deleteLeave':
        if (window.confirm('Supprimer cette période de congé ?')) {
          S.deleteLeave(el.getAttribute('data-id'));
          closeSheet(); render(); toast('Congé supprimé');
        }
        break;

      case 'newNote':
        openSheet(sheetHead('Nouvelle note') + noteFormHTML(null));
        break;

      case 'editNote': {
        var nl = S.notes(), nt = null;
        for (var k = 0; k < nl.length; k++) if (nl[k].id === el.getAttribute('data-id')) nt = nl[k];
        if (nt) openSheet(sheetHead('Modifier la note') + noteFormHTML(nt));
        break;
      }

      case 'deleteNote':
        if (window.confirm('Supprimer cette note ?')) {
          S.deleteNote(el.getAttribute('data-id'));
          closeSheet(); render(); toast('Note supprimée');
        }
        break;

      case 'clearOverride': {
        var coIso = el.getAttribute('data-iso');
        for (var ct = 1; ct <= 5; ct++) S.clearOverride(coIso, ct);
        render();
        toast('Roulement théorique rétabli');
        break;
      }

      case 'clearAllOverrides':
        if (window.confirm('Réinitialiser toutes les corrections manuelles ?')) {
          S.clearAllOverrides(); render(); toast('Corrections réinitialisées');
        }
        break;

      case 'setTheme':
        S.setPref('theme', el.getAttribute('data-theme'));
        applyTheme(); render();
        break;

      case 'toggleNotif':
        toggleNotifications();
        break;

      case 'exportData': exportData(); break;
      case 'importData':
        document.getElementById('import-file').click();
        break;

      case 'resetData':
        if (window.confirm('Effacer TOUTES les données (événements, notes, congés, préférences) ? Cette action est irréversible.')) {
          S.factoryReset();
          state.team = 0; state.mode = 'month';
          applyTheme(); render(); toast('Données effacées');
        }
        break;

      case 'install':
        if (deferredInstall) {
          deferredInstall.prompt();
          deferredInstall.userChoice.then(function () { deferredInstall = null; render(); });
        }
        break;

      case 'dismissInstall':
        // Sur iOS il n'y a pas d'invite système : la fermeture est donc
        // mémorisée pour ne pas reposer la question à chaque visite.
        // Sur Android, on se contente de masquer pour cette session.
        if (!deferredInstall) S.setPref('installDismissed', true);
        deferredInstall = null;
        render();
        break;
    }
  }

  function handleChange(e) {
    var target = e.target;

    // La couleur suit la catégorie, sauf si l'utilisateur en a choisi une.
    if (target && target.name === 'category') {
      var f = document.getElementById('event-form');
      if (f) {
        var cat = S.categoryById(target.value);
        var colorInput = f.querySelector('[name=color]');
        var current = colorInput.value;
        var isDefault = false;
        for (var i = 0; i < S.CATEGORIES.length; i++) {
          if (S.CATEGORIES[i].color === current) isDefault = true;
        }
        if (isDefault || !current) {
          colorInput.value = cat.color;
          var sws = document.querySelectorAll('#swatches .swatch');
          for (var j = 0; j < sws.length; j++) {
            sws[j].classList.toggle('on', sws[j].getAttribute('data-color') === cat.color);
          }
        }
      }
    }

    var el = target && target.closest ? target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');

    if (act === 'override') {
      var iso = el.getAttribute('data-iso');
      var team = el.getAttribute('data-team');
      if (el.value) S.setOverride(iso, team, el.value);
      else S.clearOverride(iso, team);
      render();
      replaceSheet(daySheetHTML(iso));
      toast(el.value ? 'Correction appliquée' : 'Roulement théorique rétabli');
    }

    if (act === 'setReminder') {
      S.setPref('reminder', +el.value);
    }
  }

  function handleSubmit(e) {
    var form = e.target;
    if (!form || !form.getAttribute) return;
    // Attention : sur un <form>, la propriété .id est masquée par le getter nommé
    // qui renvoie l'<input name="id">. On lit donc l'attribut.
    var formId = form.getAttribute('id');
    if (!formId) return;
    e.preventDefault();
    var fd = new FormData(form);
    var get = function (n) { var v = fd.get(n); return v == null ? '' : String(v).trim(); };

    if (formId === 'event-form') {
      var ev = {
        id: get('id') || null,
        title: get('title'),
        date: get('date'),
        start: get('start') || null,
        end: get('end') || null,
        category: get('category') || 'rdv',
        color: get('color'),
        desc: get('desc'),
        reminder: get('reminder') === '0' ? null : +get('reminder'),
        notified: null
      };
      if (!ev.title || !ev.date) return;
      if (ev.end && ev.start && ev.end < ev.start) {
        toast('L’heure de fin doit être après le début');
        return;
      }
      S.saveEvent(ev);
      closeSheet();
      render();
      toast('Événement enregistré');
      scheduleReminders();
      return;
    }

    if (formId === 'leave-form') {
      var l = {
        id: get('id') || null,
        label: get('label'),
        start: get('start'),
        end: get('end'),
        type: get('type')
      };
      if (!l.label || !l.start || !l.end) return;
      if (l.end < l.start) { toast('La fin doit être après le début'); return; }
      S.saveLeave(l);
      closeSheet(); render(); toast('Congé enregistré');
      return;
    }

    if (formId === 'note-form') {
      var n = { id: get('id') || null, title: get('title'), text: get('text') };
      if (!n.text) return;
      S.saveNote(n);
      closeSheet(); render(); toast('Note enregistrée');
    }
  }

  /* ------------------------------------------------------- fonctionnalités */

  function toggleNotifications() {
    var p = S.prefs();
    if (p.notifications) {
      S.setPref('notifications', false);
      render();
      return;
    }
    if (!('Notification' in window)) {
      toast('Notifications non prises en charge');
      return;
    }
    Notification.requestPermission().then(function (perm) {
      if (perm === 'granted') {
        S.setPref('notifications', true);
        render();
        toast('Rappels activés');
        scheduleReminders();
      } else {
        toast('Autorisation refusée');
      }
    });
  }

  function exportData() {
    var blob = new Blob([S.exportJSON()], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'sauvegarde-planning-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('Sauvegarde téléchargée');
  }

  function handleImport(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        S.importJSON(reader.result);
        state.team = S.prefs().team;
        state.mode = S.prefs().mode;
        applyTheme();
        render();
        toast('Sauvegarde restaurée');
      } catch (err) {
        toast('Fichier de sauvegarde invalide');
      }
    };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------- démarrage */

  function init() {
    var p = S.prefs();
    state.team = p.team || 0;
    state.mode = p.mode || 'month';
    var t = todayISO();
    state.selected = t;
    state.year = +t.slice(0, 4);
    state.month = +t.slice(5, 7);

    applyTheme();
    render();

    document.addEventListener('click', handleClick);
    document.addEventListener('change', handleChange);
    document.addEventListener('submit', handleSubmit);

    document.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'import-file' && e.target.files && e.target.files[0]) {
        handleImport(e.target.files[0]);
        e.target.value = '';
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeSheet();
      if (e.key === 'ArrowLeft' && (e.ctrlKey || e.metaKey)) { shiftPeriod(-1); render(); }
      if (e.key === 'ArrowRight' && (e.ctrlKey || e.metaKey)) { shiftPeriod(1); render(); }
    });

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onScheme = function () { if (S.prefs().theme === 'auto') applyTheme(); };
      if (mq.addEventListener) mq.addEventListener('change', onScheme);
      else if (mq.addListener) mq.addListener(onScheme);
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstall = e;
      if (state.view === 'calendar') render();
    });

    window.addEventListener('appinstalled', function () {
      deferredInstall = null;
      render();
      toast('Application installée');
    });

    window.addEventListener('online', function () { toast('Connexion rétablie'); });
    window.addEventListener('offline', function () { toast('Hors ligne — planning disponible'); });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { /* servi en local */ });
      });
    }

    setInterval(scheduleReminders, 30000);
    scheduleReminders();

    if ('Notification' in window && Notification.permission === 'granted' && !S.prefs().notifications) {
      S.setPref('notifications', true);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
