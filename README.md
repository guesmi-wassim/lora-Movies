# Lora Movies

Application mobile Ionic Angular avec TypeScript, SCSS et Capacitor.

## Configuration Firebase et TMDB

Copiez `.env.example` vers `.env`, puis remplacez la valeur du jeton par votre
configuration Firebase Web et votre TMDB API Read Access Token. Les scripts
`npm start` et `npm run build` chargent ces valeurs avant  démarrer Angular.

Les configurations Firebase Web et le jeton TMDB sont intégrés au bundle côté
client et peuvent être vus par les utilisateurs. `.env` évite de versionner ces
valeurs, mais ne les rend pas secrètes dans l'application publiée. N'y placez
aucun secret privé ni identifiant Firebase Admin. Restreignez la clé Firebase
Web par domaines autorisés et APIs dans Google Cloud Console; gérez le jeton
TMDB comme une valeur exposée au public ou déplacez les appels derrière un
backend si une confidentialité est nécessaire.

Pour lancer directement Angular CLI, exécutez d'abord
`node scripts/sync-env.mjs`, puis `npx ng build`.

## Prérequis

- Node.js 22
- npm 10

## Démarrer

```bash
npm install
npm start
```

## Vérifier

```bash
npx ng build
npm run test:unit
```

## Administration Firebase (Spark)

Le tableau de bord vérifie le champ `role` du document Firestore
`users/{uid}`. Un administrateur doit aussi avoir `isActive: true`. L'application
ne propose aucune action pour attribuer ou modifier le rôle.

Pour créer le premier administrateur :

1. Créez son compte normalement depuis l'application.
2. Dans Firebase Console, ouvrez `users/{uid}` pour son compte et définissez
   `role` à `admin`. Cette opération doit être faite par un opérateur de confiance
   dans la console, jamais depuis l'application.
3. Publiez les règles Firestore et Storage avec
   `firebase deploy --only firestore:rules,storage`.
4. Reconnectez-vous avec ce compte puis ouvrez `/admin`.

L'activation et la désactivation des comptes modifient `isActive` dans Firestore.
Les règles refusent ces changements aux utilisateurs ordinaires, refusent la
modification du rôle depuis l'application et bloquent l'accès Firestore des
comptes inactifs. Sans Cloud Functions ou autre backend de confiance, ce
changement ne désactive pas le compte dans Firebase Authentication lui-même.

Le code applicatif se trouve dans `src/app`. La route d’accueil est dans
`src/app/pages/home`. Le service TMDB et les modèles sont regroupés dans
`src/app/services` et `src/app/models`, et `src/app/shared` contient la carte
de film réutilisable.

## Matching cinéma

L’option « Show me in movie matching » se trouve dans le profil et est
désactivée par défaut pour les nouveaux comptes. Les profils qui l’activent
sont représentés dans `matchingProfiles/{uid}` par leur UID, prénom, nom, URL
de photo, consentement et date de mise à jour uniquement. Les règles
n’autorisent pas la lecture des profils Firestore complets.

Pour calculer les scores sans Cloud Functions ni serveur, les utilisateurs
connectés et actifs peuvent lire les favoris des profils qui ont explicitement
activé cette option. Cette permission s’applique aux lectures Firestore du
client en général, pas seulement à la page Matching; les favoris ne sont donc
pas privés après consentement. Désactiver l’option empêche ces lectures et
supprime la projection publique.

La désactivation depuis le dashboard supprime la projection dans la même
opération Firestore. Si un opérateur désactive un compte directement depuis
Firebase Console, il doit aussi supprimer `matchingProfiles/{uid}`; la Console
est un accès privilégié qui ne passe pas par les règles.

Après modification de `firestore.rules` ou `storage.rules`, publiez les règles
avec `firebase deploy --only firestore:rules,storage` sur le projet Firebase
sélectionné. Ces deux fichiers sont déclarés dans `firebase.json`.
