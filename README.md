# Driving Test

Simulateur de conduite dans le navigateur (Three.js) pour comprendre le lien entre les tours de volant, l'angle des roues et la trajectoire de la voiture. Pensé pour préparer le permis de conduire.

Spécifications : [SPECIFICATIONS.md](./SPECIFICATIONS.md).

Site : https://angelokora.github.io/driving-test/

Chaque push sur `main` déploie cette adresse automatiquement via GitHub Actions.

## Démarrer

```bash
npm install
npm run dev
```

## Scripts

| Script | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Vérification des types + build de production |
| `npm run test` | Tests unitaires (Vitest) |
| `npm run typecheck` | Vérification des types seule |

## Structure

```
src/
  main.ts            point d'entrée, boucle de rendu
  config/            valeurs par défaut des réglages
  sim/               logique pure (volant, véhicule, circuit), sans Three.js, testée
  input/             clavier, souris, tactile
  scene/             rendu Three.js (monde, voiture, circuit, traces)
  cameras/           vues dessus, habitacle, arrière
  ui/                HUD volant, panneau de réglages, menus
  exercises/         exercices guidés
  styles/tokens.css  design tokens
tests/               tests Vitest
```
