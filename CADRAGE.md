# Cadrage — Application « Ceintures de calcul mental »

*Phase 0, mise à jour le 28/11/2026. Prompt de référence : `../PROMPT-OPUS-ceintures-app.md`.*

## Réponses de l'enseignant

| Sujet | Réponse |
|---|---|
| Nuage | Pas de réponse → hypothèse par défaut : Nextcloud Apps Éducation (à confirmer en Phase 1) |
| Chromebooks | **5 par classe**, 7 classes (35 appareils), **pas de console d'administration Google** (réseau de la commune), **wifi limité : difficile au-delà de 10 Chromebooks connectés en même temps dans une classe** |
| Organisation | **7 classes, environ 190 élèves** ; un **groupe** peut réunir des élèves de **plusieurs classes** (groupes de niveau) |
| Scan | **Photocopieur multifonction** |
| Test de passage | **15 calculs en 3 minutes** (attendus de fluence) |
| Accès | **Direction** et **enseignants** ont accès |

## Ce que dit le classeur (`classeur.ods`, feuille « Les ceintures »)

- Ceintures de l'école, de la plus basse à la plus haute : arc-en-ciel (?), **blanche, bleue** (CP), **rose, violette** (CE1), **jaune, rouge** (CE2), **orange, marron** (CM1), **verte** (fin CM2).
- « Pour chaque compétence une évaluation permet de valider la compétence. »
- Feuille de suivi individuelle par élève, doublée par l'enseignant.
- **En octobre**, chaque classe passe les évaluations des ceintures (positionnement) ; orientation vers une ceinture inférieure en cas de lacunes.
- Organisation possible : **un collègue par ceinture**, groupes qui évoluent dans l'année.
- Matériel déjà généré (`items.json`, `gens.py`) : **violette → verte uniquement** (28 items). Blanche, bleue, rose : intitulés seuls dans le classeur, **pas de générateurs**.

## Conséquences retenues

1. **Le papier est le canal principal** (5 Chromebooks pour ~27 élèves) → la chaîne scan + reconnaissance + validation est prioritaire, pas un « bonus ».
2. **Chromebook = atelier tournant** de 5 élèves ; passation **entièrement hors ligne**, envoi différé et groupé, jamais plus de quelques connexions simultanées.
3. **Pas d'installation imposée** : l'enseignant ajoute une fois un raccourci (ou installe la PWA) sur chacun des 5 Chromebooks de sa classe. À vérifier : session invité (données locales effacées à la fermeture) ou compte partagé.
4. **Test de passage chronométré** : 3 minutes, 15 cases. Sur Chromebook, compte à rebours et arrêt automatique ; sur papier, l'enseignant chronomètre la classe. Feuille d'une page à 15 cases → reconnaissance plus simple.
5. **Une séance papier mélange les ceintures** (chaque élève passe la sienne) → QR code par feuille indispensable, tri automatique au scan.
6. **Modèle** : Classe et Groupe indépendants (élève = 1 classe + 1 groupe à une date, historique conservé) ; rôles **enseignant** (modifie son groupe, lit tout) et **direction** (lit tout, gère élèves et groupes).

## Questions restantes

Voir le message de fin de Phase 0 (seuil de réussite et contenu des 15 calculs, ceintures concernées, mode des Chromebooks, sortie du photocopieur, comptes Nuage).
