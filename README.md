# Ceintures de calcul mental (CP → CM2)

Application scolaire **local-first**, sans serveur à administrer, pour gérer le système des ceintures de calcul mental d’une école complète (**blanche, bleue, rose, violette, jaune, rouge, orange, marron, verte**).

## Ce qui est inclus

1. **Banque unifiée CP → CM2 (`generator/`)** :
   - 9 ceintures, **38 items**, **152 compétences** issus du classeur `classeur.ods`.
   - Générateurs Python pour `violette → verte` (`gens.py`) + nouveaux générateurs CP/CE1 `blanche`, `bleue`, `rose` (`gens_cp_ce1.py`).
   - **Double vérification indépendante** (`verify_bank.py`) : 0 écart constaté sur les 2 634 questions générées.
   - Générateur PDF A4 N&B « 15 calculs en 3 minutes » (`pdf_sheets.py`) avec **QR code** et **4 carrés de calage**.
2. **Mode papier (canal principal)** :
   - Impression en lot par groupe/classe depuis le tableau de bord (chaque élève reçoit sa ceinture).
   - Import d’un **PDF multi-pages du photocopieur** ou de photos → redressement via les 4 coins + lecture du QR code (y compris feuille scannée à l’envers 180°) → découpe des 15 cases → OCR local 100 % navigateur (zéro CDN, zéro envoi externe) → écran de validation rapide + **mode repli juste/faux**.
3. **Mode élève Chromebook hors ligne** :
   - Tuiles « Qui es-tu ? » par classe ou groupe, clavier tactile adapté, chronomètre 3 min (ou entraînement 1 min), sauvegarde automatique locale et envoi différé avec étalement aléatoire (jitter) pour ménager le wifi.
   - Les réponses du mode élève sont vérifiées par **empreintes SHA-256 normalisées** (`bank-student.json` ne contient aucune réponse en clair).
4. **Tableau de bord, bilans & livret** :
   - Vues **Mon groupe** / **Vue école**, indicateurs « Prêts à passer », « À reprendre », « Stagnants (4+ sem.) », « Jamais évalués ».
   - Listes par ceinture, tableau de bilan de classe, diplômes imprimables, livret longitudinal CP → CM2, lien vers les supports `Memos-A5` / `Cartes-A6` / `Cartes-Leitner`.
   - Import CSV (`eleves-*.csv`) et export CSV + JSON compatible Notes & Suivi.

## Lancement rapide (moins de 10 minutes)

```bash
cd ceintures-app
npm install
npm run dev      # développement local
npm test         # tests unitaires Vitest
npm run build    # produit dist/ (PWA statique prête à publier sur GitHub Pages ou ouvrir en local)
```

Pour régénérer la banque de questions après modification de `classeur.ods` ou des générateurs :

```bash
cd ceintures-app/generator
python parse_all.py
python build_bank.py
python verify_bank.py
```

## Honnêteté technique & sécurité

- **Ce que protège le mode élève** : `bank-student.json` n’embarque que des empreintes SHA-256 tronquées (16 hex) des réponses normalisées, pas les réponses en clair. Un élève curieux ouvrant les outils développeur ne lit pas directement les corrigés, même si une attaque par force brute sur de petits entiers reste théoriquement possible côté client.
- **Ce qui protège les données nominatives** : stockage local IndexedDB et, si configuré, votre propre Nextcloud Apps Éducation (WebDAV ou dossier local synchronisé). Aucun secret n’est stocké dans le dépôt.
- **Ce qui n’a pas pu être testé automatiquement ici** : la connexion réelle au Nextcloud de votre école (CORS WebDAV depuis GitHub Pages vs dossier synchronisé), le comportement sur un vrai Chromebook en session invité, et le taux de reconnaissance OCR sur de vraies copies manuscrites d’élèves passées dans votre photocopieur. Un bouton **« Tester la connexion Nuage »** et un bouton **« Tester avec une copie simulée »** sont intégrés dans l’interface pour vérifier ces points chez vous.
