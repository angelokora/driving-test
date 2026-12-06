# Crédits des assets

Les licences sont indiquées par dossier. Les assets CC0 n'exigent pas d'attribution ; elle est donnée ici par courtoisie. Le modèle Kiri 86 est sous **CC BY 4.0** : l'attribution est obligatoire.

| Dossier | Source | Licence |
|---|---|---|
| `models/kiri86/` | Kiri 86 – Low poly model par Daniel Zhabotinsky (@DanielZhabotinsky), https://sketchfab.com/3d-models/kiri-86-low-poly-model-5c17c582ef9549798f694b660feea42a. Mis à l'échelle et animé pour driving-test. | CC BY 4.0 |
| `models/car-kit/` | Car Kit 3.1 par Kenney, https://kenney.nl/assets/car-kit (voir `License.txt`) | CC0 1.0 |
| `textures/asphalt/` | Asphalt 031 par ambientCG, https://ambientcg.com/view?id=Asphalt031 | CC0 1.0 |
| `textures/grass/` | Grass 004 par ambientCG, https://ambientcg.com/view?id=Grass004 | CC0 1.0 |

Fichiers retenus :

- `models/kiri86/` : voiture de l'élève (`kiri86.fbx` et les textures référencées par ses matériaux).
- Modèles glTF binaires (`.glb`) : `suv`, `hatchback-sports`, `van`, `taxi` (voitures garées) et `sedan` (repli si le FBX est absent). Ils partagent la texture `Textures/colormap.png`, référencée par un chemin relatif dans chaque `.glb`.
- Textures 1K : couleur, normale (convention OpenGL, `NormalGL`) et rugosité.
