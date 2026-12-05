---
mode: ask
description: Relire les modifications selon les règles du projet (TS strict, local-first, accessibilité)
---

Effectue une revue de code concise en français sur les fichiers modifiés ou sélectionnés :
1. **TypeScript strict** : absence de `any` injustifié, respect de `noUnusedLocals` / `noUnusedParameters`.
2. **Local-first & confidentialité** : aucun appel réseau externe/CDN ajouté, aucune fuite de réponses en clair dans les données élève, aucun secret en dur.
3. **Qualité & accessibilité** : interface claire en français, utilisable sur Chromebook tactile et lecteur d'écran.
4. **Tests** : indique quels tests Vitest manquent ou doivent être mis à jour.
