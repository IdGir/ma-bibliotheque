# Guide pas à pas — lancer les Ceintures depuis le nuage

Adresse de l'application (à confirmer, voir étape A) : `https://idgir.github.io/ma-bibliotheque/`

---

## PARTIE A — Une seule fois, par la personne qui gère l'application

### A1. Fabriquer l'application
1. Ouvrir un terminal dans le dossier `ceintures-app`.
2. Taper `npm install` (première fois seulement), puis `npm run build`.
3. Le dossier `dist/` est créé : c'est l'application complète.

### A2. La publier sur GitHub Pages
1. Aller sur le dépôt GitHub qui sert de site (`ma-bibliotheque`).
2. Y déposer **tout le contenu** de `dist/` (pas le dossier lui-même).
3. Dans GitHub : *Settings → Pages* → vérifier que la source est la bonne branche.
4. Attendre 1 à 2 minutes, puis ouvrir l'adresse dans un navigateur. Le tableau de bord doit s'afficher.
5. Ouvrir aussi `…/eleve.html` : la page « Qui es-tu ? » doit s'afficher.

> Si l'adresse est différente, il faudra la remplacer dans les 4 fichiers de `raccourcis-nuage/`.

### A3. Mettre les raccourcis dans le nuage
1. Ouvrir Nextcloud (Nuage Apps Éducation) dans le navigateur.
2. Créer un dossier `CEINTURES`.
3. Y glisser le contenu de `raccourcis-nuage/`.
4. Clic droit sur le dossier → **Partager** → ajouter les enseignants et la direction.

### A4. Créer le dossier de données (si vous voulez sauvegarder dans le nuage)
1. Dans Nextcloud, créer un dossier `CEINTURES-DATA`.
2. Créer un **mot de passe d'application** : *Paramètres (avatar en haut à droite) → Sécurité → « Créer un nouveau mot de passe d'application »*. Le copier, il ne s'affiche qu'une fois.

---

## PARTIE B — Chaque enseignant (à faire une fois sur son poste)

1. Ouvrir Nextcloud → dossier `CEINTURES`.
2. Cliquer sur `Ouvrir-Ceintures-Enseignant.html`. L'application s'ouvre.
3. **Ajouter aux favoris** du navigateur (Ctrl+D).
4. Aller dans **Réglages → Élèves & Groupes** : importer la liste CSV des élèves, créer les groupes.
5. Aller dans **Réglages → Nuage & Sauvegarde** et choisir **un seul** mode :

| Mode | À choisir si… | À remplir |
|---|---|---|
| Local uniquement | vous débutez ou testez | rien |
| Nextcloud WebDAV | vous voulez sauvegarder dans le nuage | URL du dossier `…/remote.php/dav/files/VOTRE-IDENTIFIANT/CEINTURES-DATA`, identifiant, mot de passe d'application |
| Dossier local synchronisé | le client Nextcloud est installé sur le PC | choisir le dossier synchronisé (évite les blocages CORS) |

6. Cliquer sur **Tester la connexion Nuage**. Message vert = OK. Message d'erreur = rester en « Local uniquement » et me le signaler.

---

## PARTIE C — Préparer les 5 Chromebooks d'une classe (une fois)

À répéter sur chaque Chromebook :
1. Ouvrir Chrome, avec réseau.
2. Aller à `https://idgir.github.io/ma-bibliotheque/eleve.html`.
3. Attendre que la page s'affiche entièrement (le chargement hors ligne se fait à ce moment).
4. Menu ⋮ → **Enregistrer et partager → Créer un raccourci** (ou **Installer**). Cocher « Ouvrir dans une fenêtre » si proposé.
5. Test : couper le wifi, rouvrir le raccourci. La page « Qui es-tu ? » doit s'afficher.

> Point à vérifier : en session **invité**, les données locales sont effacées à la fermeture. Préférer un compte partagé, ou s'assurer que les résultats sont envoyés avant de fermer.

---

## PARTIE D — Le jour du test

### Version papier (canal principal)
1. Tableau de bord → **Imprimer les feuilles**.
2. Imprimer, distribuer, chronométrer 3 minutes, ramasser.
3. Passer la pile au photocopieur (un seul PDF).
4. Menu **Scan** → glisser le PDF → vérifier les cases jaunes → valider.

### Version Chromebook
1. Tableau de bord → **Lancer sur Chromebooks**. Un lien et un QR code s'affichent.
2. Sur chaque Chromebook, scanner le QR code ou ouvrir le raccourci installé en C.
3. L'élève touche son prénom, puis passe ses 15 calculs.
4. Le résultat est envoyé plus tard, automatiquement, de façon étalée pour ménager le wifi.

---

## Si ça ne marche pas
- **Page blanche** : vider le cache (Ctrl+Maj+R) ou vérifier l'étape A2.
- **« Tester la connexion » en erreur** : passer au mode « Dossier local synchronisé » ou « Local uniquement ».
- **Pas de réseau en classe** : normal, l'élève travaille hors ligne et l'envoi se fait au retour du réseau.
