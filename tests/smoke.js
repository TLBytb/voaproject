/* Test de fumée de l'interface : pilote l'application comme un utilisateur
   et écrit le bilan dans <pre id="out">. Lancé par tests/run-smoke.ps1. */
(function () {
  var out = [];

  function L(pass, name, info) {
    out.push((pass ? '[OK]   ' : '[FAIL] ') + name +
      (info !== undefined && info !== null && info !== '' ? '  -- ' + info : ''));
    return !!pass;
  }

  function q(s, root) { return (root || document).querySelector(s); }
  function qa(s, root) { return (root || document).querySelectorAll(s); }

  function click(sel) {
    var el = typeof sel === 'string' ? q(sel) : sel;
    if (!el) throw new Error('element introuvable : ' + sel);
    el.click();
    return el;
  }

  function fill(sel, value) {
    var el = q(sel);
    if (!el) throw new Error('champ introuvable : ' + sel);
    el.value = value;
    return el;
  }

  function change(sel, value) {
    var el = typeof sel === 'string' ? q(sel) : sel;
    if (!el) throw new Error('champ introuvable : ' + sel);
    if (value !== undefined) el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el;
  }

  function submit(sel) {
    var f = q(sel);
    if (!f) throw new Error('formulaire introuvable : ' + sel);
    f.requestSubmit();
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function view() { return document.getElementById('view'); }
  function viewLen() { return view().innerHTML.length; }
  function sub() { return document.getElementById('brand-sub').textContent; }
  function sheet() { return q('#modal-root .sheet'); }

  /* Ferme la fenêtre et attend la fin de l'animation (260 ms). */
  async function closeSheet() {
    var b = q('#modal-root [data-act="closeSheet"]');
    if (b) b.click();
    await sleep(340);
  }

  async function run() {
    var S = window.Store, R = window.Rotation, H = window.Holidays;

    /* ---------------------------------------------------------- modules */
    L(!!(S && R && H), 'Modules charges : Rotation, Holidays, Store');

    /* ------------------------------------------------- rendu initial */
    L(viewLen() > 500, 'Vue initiale rendue', viewLen() + ' caracteres');

    var cells = qa('.cell').length;
    L(cells >= 28 && cells <= 42, 'Grille mensuelle presente', cells + ' cases');

    var days = qa('.cell:not(.out)').length;
    var stripes = qa('.cell:not(.out) .stripes .s').length;
    L(stripes === days * 5, 'Cinq bandes de poste par jour',
       days + ' jours x 5 = ' + (days * 5) + ' attendues, ' + stripes + ' trouvees');

    L(qa('.cell.today').length === 1, 'Jour courant surligne');
    L(qa('.dow div').length === 7, 'Sept jours de la semaine', qa('.dow div').length);
    L(qa('.tchip[data-act="setTeam"]').length === 6, 'Barre des 5 equipes + Toutes',
       qa('.tchip[data-act="setTeam"]').length + ' puces');
    L(q('.legend') !== null, 'Legende M / A / N / repos');

    var sub0 = sub();
    L(sub0.indexOf('2026') >= 0, 'Mois et annee affiches', sub0);

    /* ---------------------------------------------------- navigation */
    click('[data-act="next"]');
    var subNext = sub();
    L(subNext !== sub0, 'Mois suivant', subNext);

    click('[data-act="prev"]');
    click('[data-act="prev"]');
    var subPrev = sub();
    L(subPrev !== subNext, 'Mois precedent', subPrev);

    click('[data-act="next"]');
    L(sub() === sub0, 'Retour au mois initial', sub());

    click('[data-act="today"]');
    L(sub() === sub0, 'Bouton Aujourd hui', sub());

    /* ---------------------------------------------------- selecteur */
    click('[data-act="picker"]');
    L(!!sheet(), 'Selecteur de date ouvert');
    L(qa('#modal-root [data-act="pickMonth"]').length === 12, 'Selecteur : 12 mois',
       qa('#modal-root [data-act="pickMonth"]').length);
    L(qa('#modal-root [data-act="pickYear"]').length >= 2, 'Selecteur : navigation par annee');

    click('#modal-root [data-act="pickYear"][data-delta="1"]');
    click('#modal-root [data-act="pickMonth"][data-month="1"]');
    L(sub().indexOf('2027') >= 0 && sub().toLowerCase().indexOf('janv') >= 0,
       'Aller a janvier 2027', sub());
    await sleep(340);

    click('[data-act="picker"]');
    click('#modal-root [data-act="pickYear"][data-delta="-1"]');
    click('#modal-root [data-act="pickMonth"][data-month="12"]');
    L(sub() === sub0, 'Retour decembre 2026', sub());
    await sleep(340);

    /* ------------------------------------------------------- modes */
    click('[data-act="setMode"][data-mode="week"]');
    L(qa('.dayline').length === 7, 'Vue semaine : 7 jours', qa('.dayline').length);

    click('[data-act="setMode"][data-mode="day"]');
    L(qa('.assign').length === 5, 'Vue jour : 5 equipes', qa('.assign').length);

    click('[data-act="setMode"][data-mode="month"]');
    L(qa('.cell').length >= 28, 'Retour a la vue mois', qa('.cell').length + ' cases');

    /* ---------------------------------------------------- fiche jour */
    click('[data-act="openDay"][data-iso="2026-12-25"]');
    L(!!sheet(), 'Fiche du jour ouverte');
    L(qa('#modal-root .assign').length === 5, 'Fiche jour : 5 equipes',
       qa('#modal-root .assign').length);
    var headSub = q('#modal-root .sheet-head p');
    L(!!headSub && headSub.textContent.indexOf('Noël') >= 0, 'Jour ferie Noel affiche',
       headSub ? headSub.textContent : 'absent');
    await closeSheet();
    L(!sheet(), 'Fiche fermee');

    /* ------------------------------------------------------ onglets */
    var tabs = ['journal', 'agenda', 'leaves', 'notes', 'settings'];
    for (var i = 0; i < tabs.length; i++) {
      click('[data-act="view"][data-view="' + tabs[i] + '"]');
      L(viewLen() > 300, 'Onglet ' + tabs[i] + ' rendu', viewLen() + ' caracteres');
    }

    /* ------------------------------------------------------- journal */
    click('[data-act="view"][data-view="journal"]');
    L(qa('.dayline.journal').length === 31, 'Journal : 31 jours de decembre',
       qa('.dayline.journal').length);
    L(qa('.dayline.journal .stripes').length === 31, 'Journal : bandes de poste affichees',
       qa('.dayline.journal .stripes').length);

    /* ---------------------------------------------------- diagnostic */
    var diag = { submit: 0, invalid: [], target: null, prevented: null };
    document.addEventListener('submit', function () { diag.submit++; }, true);
    document.addEventListener('invalid', function (e) {
      var t = e.target;
      diag.invalid.push((t.name || t.tagName) + '(' + (t.value || 'vide') + ')');
    }, true);
    /* Enregistré après le gestionnaire de l'application : indique s'il a traité la soumission. */
    document.addEventListener('submit', function (e) {
      var t = e.target;
      diag.target = Object.prototype.toString.call(t) +
                    ' id=' + JSON.stringify(t.getAttribute ? t.getAttribute('id') : null) +
                    ' tag=' + t.tagName +
                    ' name=' + (t.name || '-');
      diag.prevented = e.defaultPrevented;
      diag.eventsAfter = S.events().length;
      diag.leavesAfter = S.leaves().length;
      diag.notesAfter = S.notes().length;
    }, false);

    function fdInfo(sel) {
      var f = q(sel);
      if (!f) return 'formulaire absent';
      var fd = new FormData(f);
      return 'title=' + JSON.stringify(fd.get('title')) +
             ' date=' + JSON.stringify(fd.get('date')) +
             ' label=' + JSON.stringify(fd.get('label')) +
             ' text=' + JSON.stringify(fd.get('text'));
    }

    /* ------------------------------------------------------- agenda */
    click('[data-act="view"][data-view="agenda"]');
    var ev0 = S.events().length;
    click('[data-act="newEvent"][data-cat="reunion"]');
    L(!!q('#event-form'), 'Formulaire evenement ouvert');
    fill('#event-form [name=title]', 'Reunion test');
    fill('#event-form [name=date]', '2026-12-15');
    fill('#event-form [name=start]', '09:00');
    fill('#event-form [name=end]', '10:30');
    fill('#event-form [name=desc]', 'Contenu de test');
    var evFd = fdInfo('#event-form');
    submit('#event-form');
    await sleep(80);
    L(diag.submit > 0, 'Evenement submit declenche', diag.submit);
    L(diag.target.indexOf('id="event-form"') >= 0 && diag.prevented === true,
       'Gestionnaire de soumission traite', diag.target + ' empeche=' + diag.prevented);
    L(diag.invalid.length === 0, 'Validation HTML du formulaire',
       diag.invalid.length ? diag.invalid.join(', ') : 'aucun champ invalide');
    L(S.events().length === ev0 + 1, 'Evenement enregistre',
       'apres=' + S.events().length + ' pendant=' + diag.eventsAfter +
       ' | FormData: ' + evFd + ' | ' + diag.target + ' empeche=' + diag.prevented);
    L(view().innerHTML.indexOf('Reunion test') >= 0, 'Evenement visible dans l agenda');

    if (S.events().length > ev0) {
      click('[data-act="editEvent"]');
      L(!!q('#event-form [name=id]') && q('#event-form [name=id]').value !== '',
         'Edition : identifiant renseigne');
      click('#modal-root [data-act="deleteEvent"]');
      await sleep(340);
      L(S.events().length === ev0, 'Evenement supprime', S.events().length);
    }

    /* ------------------------------------------------------- conges */
    click('[data-act="view"][data-view="leaves"]');
    var lv0 = S.leaves().length;
    click('[data-act="newLeave"]');
    fill('#leave-form [name=label]', 'Conge test');
    fill('#leave-form [name=start]', '2026-12-21');
    fill('#leave-form [name=end]', '2026-12-25');
    submit('#leave-form');
    await sleep(80);
    L(S.leaves().length === lv0 + 1, 'Periode de conge enregistree', S.leaves().length);

    if (S.leaves().length > lv0) {
      click('[data-act="editLeave"]');
      click('#modal-root [data-act="deleteLeave"]');
      await sleep(340);
      L(S.leaves().length === lv0, 'Conge supprime', S.leaves().length);
    }

    /* -------------------------------------------------------- notes */
    click('[data-act="view"][data-view="notes"]');
    var nt0 = S.notes().length;
    click('[data-act="newNote"]');
    fill('#note-form [name=title]', 'Note test');
    fill('#note-form [name=text]', 'Contenu de la note');
    submit('#note-form');
    await sleep(80);
    L(S.notes().length === nt0 + 1, 'Note enregistree', S.notes().length);
    L(view().innerHTML.indexOf('Contenu de la note') >= 0, 'Note visible dans la liste');

    if (S.notes().length > nt0) {
      click('[data-act="editNote"]');
      click('#modal-root [data-act="deleteNote"]');
      await sleep(340);
      L(S.notes().length === nt0, 'Note supprimee', S.notes().length);
    }

    /* ----------------------------------------------------- reglages */
    click('[data-act="view"][data-view="settings"]');
    L(view().innerHTML.indexOf('Mon équipe') >= 0, 'Page des reglages rendue');

    click('[data-act="setTheme"][data-theme="dark"]');
    L(document.documentElement.getAttribute('data-theme') === 'dark', 'Theme sombre active');
    click('[data-act="setTheme"][data-theme="light"]');
    L(document.documentElement.getAttribute('data-theme') === 'light', 'Theme clair restaure');

    click('[data-act="setTeam"][data-team="3"]');
    L(S.prefs().team === 3, 'Equipe preferee enregistree', S.prefs().team);
    click('[data-act="setTeam"][data-team="0"]');

    var json = S.exportJSON();
    var parsed = JSON.parse(json);
    L(!!parsed && typeof parsed === 'object', 'Sauvegarde JSON valide', json.length + ' octets');

    /* ------------------------------------------ correction manuelle */
    click('[data-act="view"][data-view="calendar"]');
    click('[data-act="openDay"][data-iso="2026-12-09"]');
    var sel = q('#modal-root .assign select');
    L(!!sel, 'Selecteur de correction present');
    change(sel, 'M');
    L(Object.keys(S.overrides()).length > 0, 'Correction manuelle enregistree',
       JSON.stringify(S.overrides()));
    L(!!q('#modal-root .assign .corrected'), 'Badge corrige affiche');
    change(q('#modal-root .assign select'), '');
    L(Object.keys(S.overrides()).length === 0, 'Retour au roulement theorique');
    await closeSheet();

    /* ------------------- 6. MOIS CONSECUTIFS AFFICHES PAR L'INTERFACE */
    /* Chaîne UI↔moteur : ce que l'écran affiche doit être exactement ce que
       le moteur calcule, mois après mois, y compris à travers le changement
       d'année et une année bissextile. Le moteur lui-même est confronté à la
       photographie de décembre 2026 par tests/rotation-tests-core.js. */
    click('[data-act="setTeam"][data-team="0"]');

    async function gotoMonth(y, m) {
      click('[data-act="picker"]');
      for (var guard = 0; guard < 40; guard++) {
        var cur = +q('#modal-root .period-label').textContent;
        if (cur === y) break;
        click('#modal-root [data-act="pickYear"][data-delta="' + (cur < y ? 1 : -1) + '"]');
      }
      click('#modal-root [data-act="pickMonth"][data-month="' + m + '"]');
      await sleep(340);
    }

    function monthMismatch(y, m) {
      var cells = qa('.cell:not(.out)');
      var bad = [];
      var expected = R.monthDays(y, m).length;
      if (cells.length !== expected) bad.push('nombre de jours ' + cells.length + '/' + expected);
      for (var i = 0; i < cells.length; i++) {
        var iso = cells[i].getAttribute('data-iso');
        var spans = qa('.stripes .s', cells[i]);
        var got = '';
        for (var k = 0; k < spans.length; k++) got += spans[k].textContent;
        var want = R.allStates(iso).join('');
        if (got !== want) bad.push(iso + ' attendu=' + want + ' obtenu=' + got);
      }
      return bad;
    }

    var journey = [[2026, 11], [2026, 12], [2027, 1], [2027, 2], [2028, 2]];
    for (var ji = 0; ji < journey.length; ji++) {
      var ym = journey[ji];
      await gotoMonth(ym[0], ym[1]);
      var bad2 = monthMismatch(ym[0], ym[1]);
      L(bad2.length === 0,
         'Mois affiche conforme au moteur : ' + ym[0] + '-' + (ym[1] < 10 ? '0' + ym[1] : ym[1]) +
         (ym[0] === 2028 ? ' (bissextile)' : (ym[1] === 1 ? ' (apres le 31 dec.)' : '')),
         bad2.length ? bad2.slice(0, 3).join(' | ') : R.monthDays(ym[0], ym[1]).length + ' jours conformes');
    }

    /* Aucune remise a zero a la frontiere d'annee, vue cote a cote. */
    await gotoMonth(2026, 12);
    var boundary = R.allStates('2026-12-31').join('') !== R.allStates('2027-01-01').join('');
    L(boundary && R.isChangeDay('2027-01-01'),
       'Frontiere 31 dec. -> 1er janv. : changement attendu le 1er janv.');
    await gotoMonth(2026, 12);

    /* ------------------------------------------- pas de debordement */
    /* Un planning mobile-first ne doit jamais imposer de defillement
       horizontal : on mesure la page et on identifie les coupables. */
    function overflowReport() {
      var vw = document.documentElement.clientWidth;
      var sw = document.documentElement.scrollWidth;
      var bad = [];
      if (sw > vw + 1) {
        var els = document.querySelectorAll('#view *');
        for (var i = 0; i < els.length && bad.length < 6; i++) {
          var el = els[i];
          var r = el.getBoundingClientRect();
          if (r.right <= vw + 1 || r.width <= 0) continue;
          var p = el.parentElement, inScroller = false;
          while (p && p !== document.body) {
            var ov = window.getComputedStyle(p).overflowX;
            if (ov === 'auto' || ov === 'scroll') { inScroller = true; break; }
            p = p.parentElement;
          }
          if (!inScroller) {
            bad.push(el.tagName.toLowerCase() + '.' + (el.className || '-') +
                     ' (' + Math.round(r.right) + 'px)');
          }
        }
      }
      return { vw: vw, sw: sw, bad: bad };
    }

    var ov = overflowReport();
    L(ov.sw <= ov.vw + 1, 'Aucun debordement horizontal',
       'largeur=' + ov.sw + ' viewport=' + ov.vw +
       ' inner=' + window.innerWidth + ' dpr=' + window.devicePixelRatio +
       (ov.sw <= ov.vw + 1 ? '' : ' -> ' + ov.bad.join(', ')));

    /* ------------------------------------ controles du moteur en page */
    L(R.monthDays(2028, 2).length === 29, 'Annee bissextile 2028 : 29 fevrier',
       R.monthDays(2028, 2).length);
    L(R.monthDays(2100, 2).length === 28, '2100 non bissextile : 28 fevrier',
       R.monthDays(2100, 2).length);
    L(H.get('2027-01-01') === "Jour de l'an", 'Ferie du 1er janvier 2027', H.get('2027-01-01'));
    L(R.isValidDay('2026-12-31') && R.isValidDay('2027-01-01'),
       'Passage d annee : composition du jour valide');
    L(R.stateFor('2026-12-02', 1, null) === 'M', 'Ancre : 2 decembre 2026 equipe 1 = Matin',
       R.stateFor('2026-12-02', 1, null));
  }

  /* Les boites de dialogue bloqueraient le test en headless. */
  window.confirm = function () { return true; };
  window.prompt = function () { return ''; };
  window.alert = function () { };

  function finish(fatal) {
    if (fatal) L(false, 'Execution interrompue', String((fatal && fatal.message) || fatal));

    var errs = window.__errs || [];
    L(errs.length === 0, 'Aucune erreur JS capturee', errs.join(' | '));

    var pass = 0, fail = 0;
    for (var i = 0; i < out.length; i++) {
      if (out[i].indexOf('[OK]') === 0) pass++; else fail++;
    }
    var summary = pass + '/' + out.length + ' reussis';

    var pre = document.getElementById('out');
    pre.style.display = 'block';
    pre.textContent = out.join('\n') + '\n\n' + summary;

    document.title = (fail === 0 ? 'SMOKE OK ' : 'SMOKE KO ') + summary;
    document.documentElement.setAttribute('data-smoke', fail === 0 ? 'done' : 'failed');
  }

  window.addEventListener('load', function () {
    run().then(function () { finish(null); },
               function (e) { finish(e); });
  });
})();
