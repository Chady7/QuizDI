# Quiz Immunologie & Infection

Site statique compatible GitHub Pages.

## Mise à jour incluse

- Le corrigé ne s'affiche plus automatiquement au clic sur `Vrai` ou `Faux`.
- Le corrigé s'affiche uniquement quand l'utilisateur clique sur `Corriger`.
- Pour les questions Vrai/Faux, la question est comptée comme répondue uniquement quand toutes les propositions ont une réponse.
- Chaque proposition possède un bouton `Plus de détails` après affichage du corrigé.
- Les explications sont stockées dans `data.js`, champ `details`.

## Déploiement GitHub Pages

Place les fichiers à la racine du dépôt GitHub, puis va dans :

`Settings > Pages > Build and deployment > Deploy from a branch`

Choisis :

- Branch : `main`
- Folder : `/ (root)`

## Modifier une explication

Dans `data.js`, chaque question contient :

```js
details: [
  "Explication de la proposition 1",
  "Explication de la proposition 2",
  "Explication de la proposition 3",
  "Explication de la proposition 4"
]
```

Chaque texte correspond à la proposition au même index dans `options`.
