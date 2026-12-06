# Consignes pour les agents (Cursor, Claude)

1. Lire `SPECIFICATIONS.md` avant toute modification. C'est la référence fonctionnelle.
2. Suivre les règles de `tickets/README.md` (dossier local, non versionné) : aucun changement de code sans ticket, nommage des fichiers, statuts, branches `feature/{id}-...`, commits Conventional Commits avec `(#id)`.
3. `src/sim/` ne doit jamais importer Three.js ni le DOM. Toute règle de conduite y vit et y est testée.
4. Convention de signe pour la direction : positif = droite, partout.
5. Interface : utiliser les tokens de `src/styles/tokens.css` et les composants de `src/ui/`. Pas de style isolé dans le code des fonctionnalités.
6. Avant de passer un ticket à `done` : `npm run typecheck` et `npm run test` passent.
