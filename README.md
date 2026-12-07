# Lora Movies

Application mobile Ionic Angular avec TypeScript, SCSS et Capacitor.

## Configuration Firebase et TMDB

Copiez `.env.example` vers `.env`, puis remplacez la valeur du jeton par votre
configuration Firebase Web et votre TMDB API Read Access Token. Les scripts
`npm start` et `npm run build` chargent ces valeurs avant de démarrer Angular.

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

Le code applicatif se trouve dans `src/app`. La route d’accueil est dans
`src/app/pages/home`. Le service TMDB et les modèles sont regroupés dans
`src/app/services` et `src/app/models`, et `src/app/shared` contient la carte
de film réutilisable.
