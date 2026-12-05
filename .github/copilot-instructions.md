# Instructions projet — Ceintures de calcul mental (`ceintures-app`)

## Contexte
Application scolaire **local-first** (CP → CM2) sans serveur à administrer :
- Interface enseignant (`index.html`) et interface élève (`eleve.html`).
- 9 ceintures (`blanche`, `bleue`, `rose`, `violette`, `jaune`, `rouge`, `orange`, `marron`, `verte`).
- Mode papier (impression PDF avec QR code + 4 carrés de calage, OCR local navigateur) et mode élève Chromebook hors ligne (vérification par empreintes SHA-256 dans `bank-student.json`).
- Stockage local IndexedDB + synchronisation optionnelle Nextcloud Apps Éducation (WebDAV ou dossier local).

## Stack technique
- **Frontend** : React 18, TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`), Vite 6, `vite-plugin-pwa`.
- **Style** : Tailwind CSS v4 (`@tailwindcss/vite`), icônes `lucide-react`, police `@fontsource/lexend`.
- **État** : Zustand v5 (`src/store/`).
- **Tests** : Vitest v3 (`src/**/__tests__/*.test.ts`).
- **Générateur de banque** : scripts Python dans `generator/` (`parse_all.py`, `build_bank.py`, `verify_bank.py`, `pdf_sheets.py`).

## Structure des dossiers (`src/`)
- `src/components/` : composants UI réutilisables.
- `src/config/` : configuration de l'application.
- `src/data/` : données et chargement de la banque.
- `src/engine/` : logique métier et calcul/validation des ceintures.
- `src/pages/` : pages principales (enseignant & élève).
- `src/paper/` : génération/analyse des feuilles papier (QR, cadrage, OCR).
- `src/storage/` : persistance locale (IndexedDB, Nextcloud/WebDAV).
- `src/store/` : stores Zustand.
- `src/types/` : types TypeScript partagés.

## Commandes essentielles
- Développement : `npm run dev`
- Vérification TypeScript + build PWA : `npm run build` (`tsc -b && vite build`)
- Tests unitaires : `npm test` (`vitest run`)

## Règles de développement & revue de code
1. **Langue** : interfaces utilisateur, textes visibles, commentaires de logique métier et messages de commit en **français** (identifiants de code en anglais ou cohérents avec l'existant).
2. **TypeScript strict** : zéro `any` implicite ou non justifié ; respecter `noUnusedLocals` et `noUnusedParameters`.
3. **Local-first & confidentialité** :
   - Ne jamais ajouter d'appel réseau externe, télémétrie ou CDN.
   - Ne jamais exposer les réponses en clair dans `bank-student.json` (utiliser les empreintes SHA-256 normalisées).
   - Ne jamais stocker de secrets ou identifiants Nextcloud en dur.
4. **Validation obligatoire** : avant toute PR ou fin de tâche, vérifier que `npm run build` et `npm test` passent sans erreur.
