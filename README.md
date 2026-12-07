# Lora Movies

Application mobile Ionic Angular avec TypeScript, SCSS et Capacitor.

## Configuration TMDB

Copiez `.env.example` vers `.env`, puis remplacez la valeur du jeton par votre
TMDB API Read Access Token. Les scripts `npm start` et `npm run build` chargent
ces valeurs avant de démarrer Angular.

Le jeton est intégré au bundle côté client et peut être vu par les utilisateurs.
N'y placez aucun secret privé ni identifiant Firebase Admin.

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

Le code applicatif se trouve dans `src/app`. La route d’accueil est dans
`src/app/pages/home`. Le service TMDB et les modèles sont regroupés dans
`src/app/services` et `src/app/models`, et `src/app/shared` contient la carte
de film réutilisable.
