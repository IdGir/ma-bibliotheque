---
applyTo: "src/**/*.test.{ts,tsx}"
---

# Conventions pour les tests Vitest

- Utiliser **Vitest** (`describe`, `it`, `expect`, `vi`) — jamais Jest.
- Placer les tests dans un sous-dossier `__tests__/` proche du module testé (ex. `src/engine/__tests__/`).
- Couvrir les cas limites (valeurs nulles, formats élèves avec espaces/virgules, erreurs).
- Éviter les dépendances au DOM si la logique peut être testée en TypeScript pur (`src/engine/`, `src/storage/`, `src/store/`).
- Exécuter `npm test` (`vitest run`) pour valider.
