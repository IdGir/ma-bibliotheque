---
mode: agent
description: Générer des tests unitaires Vitest pour le fichier ou module ciblé
---

Analyse le fichier ou module sélectionné et crée (ou complète) sa suite de tests unitaires avec **Vitest** dans le sous-dossier `__tests__/` correspondant.

Consignes :
1. Respecte les conventions de `.github/instructions/tests.instructions.md`.
2. Couvre les cas nominaux, les cas limites (entrées vides, formats élèves avec virgules/espaces, erreurs) et les régressions éventuelles.
3. Exécute `npm test` après création pour vérifier que tous les tests passent.
