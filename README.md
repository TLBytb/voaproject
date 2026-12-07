# Planning Verrerie d'Albi

Application web (PWA) qui remplace le carnet de planning papier des 5 équipes de la
Verrerie d'Albi : roulement automatique **M / A / N / repos** sur toute l'année,
événements personnels, sections du cahier, thèmes clair et sombre.

> **Fonctionne hors connexion**, installable sur Android et sur iOS (Ajouter à l'écran d'accueil).
> Aucun framework, aucune étape de compilation : HTML, CSS et JavaScript purs.

---

## Règle de roulement

La règle a été relevée sur le planning papier de **décembre 2026** puis validée à l'identique
pour toute l'année et pour toutes les années :

| | |
|---|---|
| **Changement de poste** | lundi, mercredi, vendredi, samedi |
| **Poste stable** | mardi, jeudi, dimanche |
| **Cycle d'une équipe** | `M → A → N → repos → repos` (5 phases) |
| **Décalage entre équipes** | d'une phase (l'équipe 2 est toujours décalée d'un cran sur l'équipe 1) |
| **Ancre** | mercredi **2 décembre 2026** = phase 0, équipe 1 = Matin |
| **Période** | le motif se répète tous les **35 jours** (7 matins + 7 après-midis + 7 nuits + 14 repos) |
| **Continuité** | le roulement ne s'arrête jamais : jours fériés inclus, **aucune remise à zéro au 1<sup>er</sup> janvier** |

Soit, sur 35 jours et par équipe : **7 matins, 7 après-midi, 7 nuits, 14 repos.**

---

## Fonctionnalités

- **Vues mois / semaine / jour**, navigation rapide par mois et par année.
- **5 équipes affichées simultanément**, avec sélection de l'équipe préférée (la vue par défaut
  ne montre alors que celle-ci).
- **Jours fériés français** intégrés, week-ends surlignés, jour courant marqué.
- **Événements personnels** : titre, description, date, horaires, catégorie, couleur libre —
  ajout, édition, déplacement, suppression. Ils **ne modifient jamais le roulement professionnel**.
- **Sections du cahier** : journal quotidien (avec notes), réunions / formations, congés, notes générales.
- **Corrections manuelles** : affecter un poste à un jour précis, avec retour au roulement théorique.
- **Thèmes clair et sombre**, couleurs des 5 équipes (jaune, rose, orange, bleu, vert).
- **Sauvegarde / restauration** en JSON, persistance locale, notifications.

---

## Captures

| | |
|---|---|
| ![Version claire — mobile 420 px](tests/shots/clair-mobile.png) | ![Version sombre — mobile 420 px](tests/shots/sombre-mobile.png) |
| **Clair — 420 px** | **Sombre — 420 px** |
| ![Version claire — bureau](tests/shots/clair-bureau.png) | ![Version sombre — bureau](tests/shots/sombre-bureau.png) |
| **Clair — bureau** | **Sombre — bureau** |
| ![Bannière d'installation sur iPhone](tests/shots/iphone.png) | |

---

## Installer l'application

### Sur iPhone / iPad — sans App Store

iOS n'autorise pas l'installation d'un site depuis n'importe quel navigateur : elle passe
par le menu de partage de **Safari**. L'application s'ouvre alors en plein écran, avec son
icône sur l'écran d'accueil, et fonctionne hors connexion.

1. Ouvrir **Safari** et se rendre sur l'adresse HTTPS de l'application.
2. Toucher le bouton **Partager** (carré avec la flèche vers le haut).
3. Choisir **« Ajouter à l'écran d'accueil »** (défiler la liste si nécessaire).
4. Conserver le nom **Planning VOA** → **Ajouter**.

> **iOS 16.4 minimum** pour les notifications, et l'application doit être installée :
> un onglet Safari ne suffit pas. L'application rappelle d'elle-même cette procédure
> tant qu'elle n'a pas été ajoutée à l'écran d'accueil.

### Sur Chrome (Android, Windows, macOS, Linux)

La bannière **« Installer l'application »** s'affiche automatiquement dans le calendrier ;
il suffit de toucher **Installer**. Chrome propose aussi l'installation de son côté :
**icône d'installation dans la barre d'adresse** ou menu **⋮ → Installer l'application**.

L'application s'ouvre alors dans sa **propre fenêtre**, sans barre d'adresse, et rejoint
la liste des applications de Chrome (`chrome://apps`). Sur Android, elle rejoint le menu
des applications et peut être placée sur l'écran d'accueil.

> **Chrome sur iPhone** : tous les navigateurs iOS reposent sur le moteur de Safari et
> n'exposent aucune invite automatique. La bannière **iOS** ci-dessus s'y affiche donc
> aussi, et la procédure est la même (Partager → Ajouter à l'écran d'accueil).

### ⚠️ Stockage sur iPhone

Safari peut vider le stockage local d'une application web installée après environ
**7 jours sans utilisation**. Exportez régulièrement la sauvegarde JSON
(**Réglages → Sauvegarder**) puis réimportez-la si besoin (**Réglages → Restaurer**).

---

## Lancer en local

Le service worker exige un vrai serveur HTTP (ouvrir `index.html` en `file://` ne suffit pas).

```powershell
# 1. serveur statique sur http://localhost:8765/
powershell -NoProfile -ExecutionPolicy Bypass -File tests\serve.ps1

# 2. puis, dans un autre terminal
start http://localhost:8765/
```

---

## Tests

```powershell
# Moteur de rotation (21 tests, sans navigateur — Windows cscript)
powershell -NoProfile -ExecutionPolicy Bypass -File tests\run-tests.ps1

# Interface complète dans Chrome headless (13 ressources, 420 px, 1160 px, 67 assertions)
# La bannière iOS se teste avec un user-agent iPhone :
#   mobile.html?theme=light&page=shot-light.html
powershell -NoProfile -ExecutionPolicy Bypass -File tests\run-smoke.ps1

# Captures d'écran (clair/sombre × mobile/bureau)
powershell -NoProfile -ExecutionPolicy Bypass -File tests\screenshots.ps1
```

Résultat de référence :

| Suite | Résultat |
|---|---|
| Moteur de rotation | **21/21** — photo de décembre 2026, 2020→2040 (7 671 jours), bissextiles, frontières d'année, corrections |
| Ressources PWA (HTTP 200) | **13/13** |
| Rendu de `index.html` | conforme |
| Mobile 420 px | **10/10** — aucun débordement horizontal, 7 jours, 155 bandes, bannière iOS |
| Bureau 1160 px | **16/16** — conteneur cadré à 820 px, grille contenue |
| Parcours interface | **67/67** — 5 mois consécutifs UI ↔ moteur, 31 déc. → 1 janv., événements, congés, notes, corrections |

La **comparaison avec la photo d'origine** est couverte par `tests/rotation-tests-core.js`
(les 155 cellules de décembre 2026) ; la chaîne **interface ↔ moteur** par le parcours de mois
consécutifs de `tests/smoke.js`.

---

## Structure du projet

```
index.html            coquille de l'application (PWA)
manifest.webmanifest  manifeste d'installation
sw.js                 service worker (mise en cache, hors connexion)
css/styles.css        thèmes clair/sombre, mise en page mobile d'abord
js/rotation.js        moteur de roulement (pur, sans DOM) — validé par les tests
js/holidays.js        jours fériés français
js/store.js           persistance locale, sauvegarde / restauration
js/app.js             interface : vues, cahier, événements, réglages
icons/                icônes SVG et PNG (192, 512, masquée, Apple)
tests/                moteur, tests d'interface, captures, serveur statique
```

---

## Notes de conception

- **La précision du calendrier prime sur la beauté de l'interface.**
- Animations discrètes, respect de `prefers-reduced-motion`.
- Interface entièrement en français, mobile d'abord (testée à 420 px réels).
