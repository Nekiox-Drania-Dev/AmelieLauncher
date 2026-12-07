# Launcher des events ZzzAmeliiie

Launcher des events Minecraft (Conquête Spatiale, TracteurRace…) : connexion Microsoft, choix de l'event,
installation et mise à jour automatiques du modpack, puis lancement du jeu directement sur le serveur de l'event.

> Basé sur **[Selvania Launcher](https://github.com/luuxis/Selvania-Launcher) par Luuxis**, distribué sous la
> licence Luuxis v1.0 (voir [`LICENSE.md`](LICENSE.md), incluse sans modification) : code source public,
> crédit de l'auteur original, aucun usage commercial.

## Modifications par rapport à Selvania

- Identité visuelle de l'event (couleurs, fonds d'écran, icône, textes d'accueil).
- Adresses du backend avec barre finale (`config/`, `articles/`, `instances/`) : fonctionne derrière nginx sans règle de réécriture.
- `LAUNCHER_URL` (variable d'environnement) pour pointer vers un backend de développement.
- Workflow de build déclenché manuellement (onglet Actions) au lieu de chaque push.

## Plusieurs events

Chaque **instance** servie par le backend (`instances/`) est un event. On peut en préparer plusieurs à l'avance
et choisir celui du moment côté serveur, sans republier le launcher.

**Choisir l'event du moment** : dans `config/`, ajouter

```json
"evenement_actuel": "tracteur-race"
```

(le `name` de l'instance). Au prochain démarrage, chaque launcher se place sur cet event, une seule fois :
les joueurs peuvent ensuite choisir un autre event dans la liste (flèche à droite de **Jouer**).
Sans `evenement_actuel`, le launcher garde le dernier event choisi par le joueur, ou prend le premier de la liste.

**Champs facultatifs d'une instance**, pour la carte de l'event et l'ambiance du launcher :

| Champ | Exemple | Rôle |
| --- | --- | --- |
| `titre` | `"TracteurRace"` | Nom affiché (sinon `status.nameServer`, sinon `name`) |
| `description` | `"Courses de tracteurs tondeuses, le chat Twitch s'en mêle."` | Texte de la carte (3 lignes max.) |
| `image` | `"https://…/banniere.png"` | Bannière de la carte (https), sinon un dégradé de la couleur |
| `couleur` | `"#F2C200"` | Couleur d'accent de l'event (carte, bouton Jouer) |
| `fond` | `"https://…/tracteur-fond.png"` | Fond d'écran du launcher quand l'event est choisi (https), sinon le fond intégré |
| `icone` | `"https://…/tracteur-icone.png"` | Icône du statut serveur et des actus (https, carrée), sinon celle du launcher |
| `date` | `"2026-12-20"` ou `"Samedi 21 h"` | Date affichée (une date ISO est écrite en toutes lettres) |
| `visible` | `false` | Event préparé mais caché dans le launcher |
| `ordre` | `1` | Ordre dans la liste (croissant) |

Une image introuvable est ignorée : le launcher garde alors son fond ou son icône intégrés.

**Actus par event** : dans `articles/`, une actu peut viser un event avec `"evenement": "tracteur-race"`,
ou plusieurs avec `"evenement": ["tracteur-race", "conquete-spatiale"]`. Elle ne s'affiche alors que
quand l'un de ces events est choisi. Une actu sans `evenement` s'affiche pour tous les events.

```json
{
    "title": "Bienvenue sur TracteurRace !",
    "content": "Tonds l'herbe pour remplir ton turbo.",
    "author": "L'équipe de l'event",
    "publish_date": "2026-12-06T12:00:00.000Z",
    "evenement": "tracteur-race"
}
```

La liste blanche (`whitelistActive`, `whitelist`) masque toujours un event aux joueurs qui n'y sont pas.

Exemple d'une deuxième instance à côté de `conquete-spatiale` :

```json
"tracteur-race": {
    "name": "tracteur-race",
    "titre": "TracteurRace",
    "description": "Courses de tracteurs tondeuses en direct : tonds l'herbe pour le turbo, le chat Twitch te piège.",
    "couleur": "#F2C200",
    "fond": "https://zzzameliiie.drania.fr/space/images/tracteur-fond.png",
    "icone": "https://zzzameliiie.drania.fr/space/images/tracteur-icone.png",
    "date": "2026-12-20",
    "ordre": 1,
    "url": "https://zzzameliiie.drania.fr/space/instances/?instance=tracteur-race",
    "loader": { "minecraft_version": "1.20.1", "loader_type": "fabric", "loader_version": "0.20.1" },
    "verify": true,
    "ignored": ["config", "logs", "crash-reports", "saves", "screenshots", "resourcepacks", "shaderpacks", "options.txt", "servers.dat"],
    "whitelist": [],
    "whitelistActive": false,
    "jvm_args": [],
    "game_args": ["--quickPlayMultiplayer", "adresse.du.serveur:25565"],
    "status": { "nameServer": "TracteurRace", "ip": "adresse.du.serveur", "port": 25565 }
}
```

Chaque event a ses propres fichiers sur le disque du joueur (un dossier par instance) : passer d'un event à
l'autre ne retélécharge pas tout.

## Développer

```bash
npm install
npm start                                      # backend de production (package.json "url")
LAUNCHER_URL=http://localhost:8767 npm start   # backend local de développement
npm run build                                  # installeurs dans dist/
```

## Publier une version

1. Augmenter `version` dans `package.json` et pousser.
2. Onglet **Actions** → **Launcher Build** → **Run workflow** : la release est créée avec les installeurs,
   et les launchers déjà installés se mettent à jour d'eux-mêmes au démarrage.
