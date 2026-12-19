# Contrat d'API

Ce que le frontend et le backend se promettent. On l'écrit avant de coder une route, et on le met à jour dans la même PR quand elle change.

Ce document couvre les personnages, les histoires et les comptes. La modération viendra ensuite.

## Conventions

- Les chemins sont ceux qu'appelle le frontend. Le préfixe `/api` est retiré avant d'arriver au backend : `/api/characters` y devient `/characters`.
- Tout est en JSON, avec des noms en `snake_case`. Les dates sont en ISO 8601, en UTC.
- Être connecté, c'est avoir un cookie de session valide (décision 8).
- Un champ texte qui exige un contenu (nom, titre, zone, raison) perd ses espaces autour avant d'être vérifié : des espaces seuls sont refusés (422). Les mots de passe sont pris tels quels.
- Une erreur renvoie `{"detail": "message lisible"}`. Une erreur de validation renvoie le format de FastAPI, avec la liste des champs fautifs.
- Un nombre que la base ne peut pas contenir (au-delà de 2 147 483 647) n'est jamais une panne : dans l'adresse, rien ne porte ce numéro (404) ; dans un filtre ou un corps, `422` avec « Ce nombre est trop grand. ».

| Code | Quand |
|---|---|
| 401 | il faut être connecté |
| 403 | connecté, mais pas le droit |
| 404 | n'existe pas, ou existe mais ne doit pas être visible |
| 409 | conflit avec l'état actuel, par exemple un quatrième lieu |
| 422 | données invalides |

Un contenu masqué par la modération répond 404 à ceux qui n'ont pas le droit de le voir, pas 403. Ça évite de confirmer qu'il existe.

## Ce qu'on ne renvoie jamais

Aucune réponse ne contient de `user_id`, ni rien qui permette de relier deux personnages au même compte, sauf pour leur propriétaire (décision 6 et invariants de `permissions.md`).

## Le personnage

### Fiche complète

```json
{
  "id": 42,
  "server": {"id": 3, "game": "dofus", "name": "Ombrelune"},
  "is_npc": false,
  "name": "Maëlis Sombrefeu",
  "gender": "feminine",
  "ingame_name": "Maelis-Sombrefeu",
  "class": "cra",
  "level": 142,
  "avatar": null,
  "seal_wax": "sang",
  "seal_form": "losange",
  "seal_emblem": "cra",
  "hook": "Si c'est pour l'arc, il n'est pas à vendre.",
  "appearance": "Grande, cape de voyage râpée…",
  "personality": "Polie avec tout le monde, confiante avec personne.",
  "backstory": "Fille d'un archer de la milice d'Astrub…",
  "goals": "Le nom de celui qui a signé l'ordre.",
  "flaws": "La rancune.",
  "rumors": "On dit qu'elle paie sa chambre avec des kamas qui ne sont pas à elle.",
  "ooc_note": "Partante pour de l'enquête.",
  "play_days": [1, 3, 5],
  "play_periods": ["evening"],
  "hangouts": [
    {"id": 7, "area": "Astrub", "x": 5, "y": -18, "label": "Taverne du Bouftou Ivre", "habits": "Accoudée au comptoir."}
  ],
  "inactive": false,
  "inactive_note": null,
  "created_at": "2026-11-23T10:00:00Z",
  "updated_at": "2026-11-23T10:00:00Z"
}
```

Le propriétaire, les modérateurs et les admins reçoivent en plus :

- `hidden` : `true` si la fiche est masquée par la modération ;
- `is_mine` : `true` pour le propriétaire, ce qui permet au frontend d'afficher les boutons de modification.

### Résumé, pour les listes

```json
{
  "id": 42,
  "server": {"id": 3, "game": "dofus", "name": "Ombrelune"},
  "name": "Maëlis Sombrefeu",
  "gender": "feminine",
  "class": "cra",
  "level": 142,
  "avatar": null,
  "seal_wax": "sang",
  "seal_form": "losange",
  "seal_emblem": "cra",
  "hook": "Si c'est pour l'arc, il n'est pas à vendre.",
  "play_days": [1, 3, 5],
  "play_periods": ["evening"],
  "inactive": false
}
```

### Champs et limites

Seuls `name` et `server_id` sont obligatoires à la création. Tout le reste peut être vide (`null`, ou une liste vide).

| Champ | Règle |
|---|---|
| `name` | 2 à 40 caractères, pas forcément unique |
| `server_id` | un serveur actif |
| `gender` | `feminine`, `masculine` ou `neutral` (par défaut). Sert seulement à accorder les textes du site |
| `ingame_name` | 40 caractères au plus |
| `class` | `null` ou une classe du jeu : `feca`, `osamodas`, `enutrof`, `sram`, `xelor`, `ecaflip`, `eniripsa`, `iop`, `cra`, `sadida`, `sacrieur`, `pandawa`, `roublard`, `zobal`, `steamer`, `eliotrope`, `huppermage`, `ouginak`, `forgelance`, `bellaphone`, si elle existe dans le jeu du serveur. Retro n'a que les douze premières, Touch n'a ni `eliotrope`, ni `huppermage`, ni `ouginak`, ni `forgelance`. Vide, elle reste un mystère |
| `level` | `null` ou un entier de 1 à 99 999 (au-delà de 200, les niveaux Oméga) |
| `seal_wax` | `null` ou une cire : `sang`, `mousse`, `nuit`, `prune`, `miel`, `ardoise`, `rouille`, `lagon`, `or`, `grenat`, `jade`, `ivoire`. Vide, elle est tirée du nom |
| `seal_form` | `null` ou une forme : `ronde`, `losange`, `ecu`. Vide, elle est tirée du nom |
| `seal_emblem` | `null` ou un emblème gravé dans le sceau : une classe (mêmes identifiants que `class`), `amakna`, `bonta`, `brakmar`, `sufokia`, `kama`, `dofus`, `eau`, `feu`, `air`, `terre`, `trool`, `tofu`, `arakne` ou `dragoeuf`. Vide, le sceau porte l'initiale du nom |
| `avatar` | réservé aux futurs portraits (#177) ; toujours `null` pour l'instant |
| `title` | 60 caractères au plus : son titre, « la Lame d'Astrub » (#216). Il s'affiche sous le nom, et dans l'aperçu d'un lien partagé |
| `hook` | 200 caractères au plus |
| `appearance`, `personality`, `goals`, `flaws`, `rumors` | 2 000 caractères au plus chacun |
| `backstory` | 10 000 caractères au plus |
| `ooc_note` | 500 caractères au plus |
| `play_days` | entiers de 1 (lundi) à 7, sans doublon |
| `play_periods` | parmi `morning`, `afternoon`, `evening`, `night`, sans doublon |
| `inactive_note` | 200 caractères au plus |
| `hangouts` | 3 au plus, voir plus bas |

Les longueurs des textes sont un premier jet, à ajuster après l'alpha.

## Routes

### Lister les personnages

`GET /api/characters`

Pour l'annuaire (story 4). Accessible sans compte.

| Paramètre | Rôle |
|---|---|
| `server_id` | facultatif, le serveur affiché. Sans lui, tous les serveurs |
| `day` | facultatif, de 1 à 7 : ceux qui jouent ce jour-là |
| `period` | facultatif : ceux qui jouent sur ce créneau |
| `q` | facultatif, 60 caractères au plus : ceux dont le nom, le titre ou le nom en jeu contient ce texte, sans tenir compte des accents ni des majuscules. Vide, il est ignoré |
| `include_inactive` | facultatif, `false` par défaut : inclure ceux en retrait (story 7) |
| `followed` | facultatif, `false` par défaut : seulement ceux que je suis (#136). Pour un visiteur, personne |
| `limit`, `offset` | pagination, `limit` vaut 50 par défaut et 100 au plus |

Réponse 200 :

```json
{"items": [{"id": 42, "name": "Maëlis Sombrefeu", "…": "…"}], "total": 14}
```

Les éléments sont des résumés, triés par nom. Les fiches masquées n'y sont jamais.

Erreurs : 404 si le serveur n'existe pas, 422 si un paramètre est invalide.

### Lire une fiche

`GET /api/characters/{id}`

Accessible sans compte (story 3). Une fiche en retrait reste lisible, avec `inactive: true`.

Réponse 200 : la fiche complète.

Erreurs : 404 si elle n'existe pas, ou si elle est masquée et qu'on n'est ni son propriétaire, ni modérateur, ni admin.

### Lister mes personnages

`GET /api/me/characters`

Pour la barre de mes personnages. Il faut être connecté.

Réponse 200 : `{"items": […]}`, les résumés de tous mes personnages, en retrait et masqués compris, avec `hidden` et `is_mine`. Ils sont dans l'ordre que j'ai choisi ; un nouveau personnage se range au bout. Ceux en retrait ou masqués passent après les autres, dans mon ordre eux aussi.

Erreurs : 401.

### Ranger mes personnages

`PUT /api/me/characters/order`

Corps : `{"ids": [12, 7, 31]}`, tous mes personnages, chacun une fois, dans l'ordre voulu.

Réponse 200 : la liste rangée, comme `GET /api/me/characters`.

Erreurs : 401, 422 si la liste en oublie un, en répète un ou contient celui d'un autre.

### Créer un personnage

`POST /api/characters`

Il faut être connecté (story 2).

Corps : `name` et `server_id`, plus n'importe quel champ facultatif. `hangouts` se gère à part, voir plus bas.

Réponse 201 : la fiche complète, avec l'en-tête `Location: /api/characters/{id}`.

Erreurs : 401, 409 au-delà de 10 personnages par compte (décision 31), 422 (champ invalide, serveur inexistant ou inactif, classe absente du jeu de ce serveur). Les erreurs portent sur le champ concerné, dans le format de FastAPI.

`is_npc` ne peut être mis à `true` que par un admin, un joueur qui l'envoie reçoit un 403. Un PNJ n'a ni propriétaire ni serveur (décision 5) : `server_id` est alors refusé.

Un champ inconnu, comme `user_id`, est refusé avec un 422 plutôt qu'ignoré.

### Modifier un personnage

`PATCH /api/characters/{id}`

Seul le propriétaire peut modifier sa fiche. Pour un PNJ, ce sont les admins.

Corps : uniquement les champs à changer. Envoyer `null` vide un champ facultatif : `gender` revient alors à `neutral`, `play_days` et `play_periods` à une liste vide. `name` ne peut pas être vidé.

La mise en retrait passe aussi par ici (story 7) :

```json
{"inactive": true, "inactive_note": "Parti en mer pour quelques semaines."}
```

et le retour :

```json
{"inactive": false}
```

Revenir efface `inactive_note`.

Réponse 200 : la fiche complète à jour.

Erreurs : 401, 403 si ce n'est pas mon personnage, 404, 422.

Un personnage peut changer de serveur, comme en jeu (transfert, fusion, serveur temporaire qui ferme) : `server_id` accepte un serveur ouvert du même jeu. La fiche garde tout. Un autre jeu, un serveur fermé ou `null` sont refusés avec un 422, comme un serveur pour un PNJ.

### Remplacer les lieux

`PUT /api/characters/{id}/hangouts`

On envoie la liste complète, qui remplace l'ancienne. C'est plus simple qu'une route par lieu pour trois éléments au plus.

Corps :

```json
[
  {"area": "Astrub", "x": 5, "y": -18, "label": "Taverne du Bouftou Ivre", "habits": "Accoudée au comptoir."}
]
```

| Champ | Règle |
|---|---|
| `area` | obligatoire, de 1 à 40 caractères |
| `x`, `y` | obligatoires, entiers entre -1000 et 1000 |
| `label` | 60 caractères au plus |
| `habits` | 200 caractères au plus |

Deux lieux d'un même personnage ne peuvent pas avoir les mêmes `area`, `x` et `y` : un doublon est refusé avec un 422, sans tenir compte des majuscules ni des espaces autour de `area`. Une liste vide efface tous les lieux.

Réponse 200 : la liste enregistrée, avec les `id`.

Erreurs : 401, 403, 404, 409 au-delà de trois lieux, 422.

### Supprimer un personnage

`DELETE /api/characters/{id}`

Le propriétaire, ou un admin.

Réponse 204, sans corps. Les lieux partent avec la fiche. Les histoires signées par ce personnage restent, sans signature (`character_id` passe à `NULL`).

Erreurs : 401, 403, 404.

### Deux fiches, un même nom (#122)

`GET /api/characters/namesakes?server_id=…&name=…&ingame_name=…&seal_wax=…&seal_form=…&seal_emblem=…&but=…`, ouvert aux visiteurs (ils remplissent une fiche avant de s'inscrire) : `{"name": bool, "ingame_name": bool, "seal": "Ombrine" | null}`. Les noms sont comparés sans majuscules ni accents, sur le serveur donné, PNJ et la fiche `but` exclus. Pour les noms, la réponse ne dit jamais quelle fiche, ni à qui elle est.

`seal` (#170) nomme une fiche visible du serveur qui porte déjà ce sceau : même cire, même forme, et même `seal_emblem`, ou, sans emblème, même initiale que `name`. Son nom et son sceau sont déjà publics, et une fiche masquée n'est jamais citée. C'est un avertissement, rien n'est bloqué.

Créer ou modifier une fiche dont le nom en jeu est déjà porté sur le serveur ne bloque rien, mais ouvre un dossier pour l'équipe : un signalement `impersonation` avec `automatic: true`, sans auteur, une seule fois par fiche tant qu'il est en attente.

### Les aperçus de liens (#53)

`GET /api/preview/personnages/{id}` et `GET /api/preview/histoires/{id}` répondent une petite page HTML faite des balises d'aperçu (Open Graph), pour les robots de Discord, Slack, WhatsApp… que Caddy y envoie (reconnus à leur `User-Agent`, seulement sur ces deux adresses). Les humains reçoivent le site, comme ailleurs.

- Une fiche : son nom ; sa réplique, puis le serveur, la classe et le niveau ; l'image du site.
- Une histoire : « Une histoire de » et le personnage qui la signe ; ni son titre ni son texte, réservés aux membres.
- Masquée, supprimée, brouillon ou inconnue : l'aperçu du site, sans plus. On n'y montre jamais rien qu'un visiteur ne voie pas déjà.

## Les serveurs

`GET /api/servers`

Pour les listes déroulantes. Accessible sans compte.

Réponse 200 :

```json
{"items": [{"id": 3, "game": "dofus", "name": "Ombrelune", "classes": ["feca", "osamodas", "…"], "closed": false}]}
```

Seuls les serveurs ouverts sont listés, triés par jeu puis par nom. `classes` donne les classes jouables dans le jeu du serveur, dans l'ordre du jeu. Le serveur d'une fiche porte le même format : `closed` à `true` dit qu'il a été fermé par l'équipe. La fiche reste lisible et modifiable ; on ne crée plus de personnage sur ce serveur, et on n'y déménage plus.

## Qui traîne ici ?

`GET /api/places`, accessible sans compte. Paramètres facultatifs : `server_id` (sans lui, tous les serveurs), `day` et `period`, comme pour l'annuaire.

Réponse 200 : les lieux où au moins un personnage a ses habitudes, les plus fréquentés d'abord, chacun avec son serveur.

```json
{"items": [{"server": {"id": 3, "name": "Ombrelune", "…": "…"}, "area": "Astrub", "x": 5, "y": -18, "label": "Taverne du Bouftou Ivre", "regulars": [{"character": {"id": 42, "name": "Maëlis", "…": "…"}, "habits": "Accoudée au comptoir."}]}]}
```

Un même lieu est reconnu à son serveur, sa zone et ses coordonnées : la même taverne sur deux serveurs fait deux lieux, puisqu'on n'y croise pas les mêmes gens. Il est reconnu même écrit différemment d'une fiche à l'autre. Son nom est celui que les fiches lui donnent le plus souvent. Les personnages masqués ou en retrait n'y figurent pas. Erreurs : 404 si le serveur n'existe pas, 422 si un filtre est invalide.

## L'accueil

`GET /api/home`, accessible sans compte. Paramètre facultatif : `server_id`, le serveur de « À cette heure-ci ». Sans lui, le premier serveur actif.

Réponse 200 :

```json
{
  "right_now": {"server": {"id": 3, "name": "Ombrelune", "…": "…"}, "day": 4, "period": "evening", "count": 9, "places": ["Taverne du Bouftou Ivre", "Quais du port"]},
  "overheard": {"character_id": 42, "name": "Maëlis", "server": "Ombrelune", "hook": "Si c'est pour l'arc, il n'est pas à vendre."},
  "recent": [{"id": 42, "name": "Maëlis", "…": "…"}]
}
```

- `right_now` compte les personnages du serveur qui ont l'habitude de jouer ce jour-là et à ce créneau, à l'heure de Paris. C'est déclaratif : ce n'est pas qui est connecté. `places` donne leurs deux lieux les plus fréquentés.
- `overheard` est une réplique d'accroche tirée au hasard : d'abord un joueur, puis une de ses répliques, pour que celui qui a dix personnages ne soit pas dix fois plus entendu. `GET /api/home/overheard` en tire une autre.
- `recent` liste les six dernières fiches, une seule par joueur : la plus récente.

Les fiches masquées, en retrait et les PNJ n'apparaissent dans aucune de ces trois parties, ni les répliques vides. Un `server_id` inconnu ou fermé ne fait pas d'erreur : on retombe sur le premier serveur actif.

## Les histoires

Une histoire appartient à un compte et est signée par un de ses personnages (story 8). Elles se lisent seulement connecté (décision 25) : sans session, toutes ces routes répondent 401.

### L'histoire complète

```json
{
  "id": 12,
  "title": "La nuit où Astrub a brûlé",
  "body": "Le vent tournait. *Encore une nuit sans sommeil*, pensa-t-elle…",
  "character": { "id": 42, "name": "Maëlis", "gender": "feminine", "class": "cra", "avatar": null, "seal_wax": "sang", "seal_form": "ronde", "seal_emblem": null, "server": { "id": 3, "game": "dofus", "name": "Ombre", "classes": ["…"], "closed": false } },
  "content_warnings": ["death", "violence"],
  "content_note": "Mort d'un personnage aimé",
  "author_note": "Suite de la soirée du 12 à la taverne. Merci à Tobias !",
  "published": true,
  "published_at": "2026-11-24T20:00:00Z",
  "updated_at": "2026-11-24T21:12:00Z",
  "is_mine": false,
  "hidden": false,
  "reply_to": null,
  "open_to_replies": true,
  "replies": [],
  "detached_replies": []
}
```

- `character` vaut `null` si le personnage qui la signait a été supprimé. Son auteur peut la signer d'un autre de ses personnages.
- `body` est du texte. Le site y met en forme `*italique*` et `**gras**`, rien d'autre : aucun HTML n'est interprété.
- `hidden` n'apparaît que pour l'auteur et la modération.
- `reply_to`, `open_to_replies`, `replies`, `detached_replies` : voir « Répondre par une histoire (#107) ».

### Résumé, pour les listes

Le titre, le personnage, les avertissements, `published_at`, `reading_minutes` (le temps de lecture, à 230 mots par minute, une minute au moins), et `excerpt` : les 200 premiers caractères du texte, sans les astérisques de mise en forme. `excerpt` vaut `null` quand l'histoire porte un avertissement : on choisit avant de lire. Aussi `reply_to` (`{id, title, character}` ou `null`) et `replies`, le nombre de réponses que tout le monde peut lire (#107).

### Champs et limites

| Champ | Règle |
|---|---|
| `title` | de 1 à 120 caractères |
| `body` | 50 000 caractères au plus. Peut être vide dans un brouillon, pas à la publication |
| `character_id` | un de mes personnages, en retrait ou non. Obligatoire |
| `content_warnings` | parmi `violence`, `death`, `torture`, `sexual_themes`, `abuse`, `self_harm`, `addiction`, `phobia`, chacun une fois |
| `content_note` | 200 caractères au plus : une précision libre sur ce qui attend le lecteur |
| `author_note` | 1 000 caractères au plus : le mot de l'auteur, hors RP, affiché à part du texte. Absent des résumés |
| `reply_to_id` | l'histoire à laquelle elle répond (#107), ou `null` pour retirer le lien. Voir plus bas |
| `open_to_replies` | `true` par défaut. Jamais `null` |

`sexual_themes` prévient d'un thème, jamais d'une scène explicite : celles-ci restent interdites (règles d'usage).

### Lister les histoires

`GET /api/stories`, `GET /api/stories?server_id=3`, `GET /api/stories?character_id=42` ou `GET /api/stories?mentioning=42` : tous les serveurs, un serveur, un personnage, ou celles qui citent un personnage. Un seul de ces filtres à la fois (422).

| Paramètre | |
|---|---|
| `server_id` | les histoires des personnages de ce serveur (l'onglet Histoires de la communauté) |
| `character_id` | celles d'un personnage (le bas de sa fiche) |
| `mentioning` | celles qui citent ce personnage (« Cité dans », sur sa fiche). Celles que signe un personnage ignoré n'y sont pas, ni celles dont son propriétaire a retiré le lien, sauf pour lui : il les voit avec `link_removed: true`, pour pouvoir le rétablir |
| `followed` | avec `server_id` ou sans filtre : seulement celles des personnages que je suis (#136) |
| `order` | `newest` (par défaut) ou `oldest` : les plus anciennes d'abord, pour lire un personnage depuis le début |
| `limit`, `offset` | 20 par défaut, 100 au plus |

Seulement les histoires publiées, ni masquées ni sans signature, de personnages non masqués. Les plus récentes d'abord. Réponse : `{"items": [...résumés], "total": 37}`.

### Lire une histoire

`GET /api/stories/{id}`. Un brouillon n'est lisible que par son auteur, une histoire masquée par son auteur et la modération : pour les autres, 404.

`mentions` liste les personnages cités que ce lecteur peut voir (#130), au format des résumés de fiche : ni masqués, ni ignorés par lui. Dans `body`, une mention s'écrit `@[Nérée](42)` ; une mention dont la fiche n'est pas dans `mentions` s'affiche en texte simple, avec le nom écrit. 50 fiches citées au plus, du même serveur que celui qui signe : une mention vers une fiche d'un autre serveur reste du texte. Les extraits des listes montrent les noms, sans le balisage.

### Retirer le lien vers son personnage

`DELETE /api/stories/{id}/mentions/{character_id}` : le propriétaire du personnage cité retire le lien. Le nom reste dans le texte, en texte simple pour tout le monde, et l'histoire quitte « Cité dans ». L'auteur n'est pas prévenu, et réécrire son texte ne rétablit pas le lien. `PUT` sur la même adresse le rétablit. Réponse 204 ; 404 si l'histoire n'est pas lisible, si elle ne cite pas ce personnage, ou s'il n'est pas à soi. Chaque personnage cité se gère à part. Une trace se gère de même (c'est une histoire courte).

### Retirer tous les liens d'un personnage vers le sien

`PUT /api/characters/{id}/mention-blocks/{author_id}` : le propriétaire du personnage `id` retire d'office tous les liens depuis ce que signe `author_id`, histoires et traces, présentes et à venir. L'auteur n'en est pas prévenu. `DELETE` sur la même adresse les rétablit tous. Réponse 204 ; 404 si `id` n'est pas à soi, si `author_id` n'existe pas, ou s'il s'agit du même personnage. Dans « Cité dans » et « Croisés en jeu », le propriétaire voit ces citations avec `author_blocked: true`.

### Mes histoires

`GET /api/me/stories` : toutes les miennes, brouillons compris, la dernière modifiée d'abord. Chaque résumé y porte aussi `published` et `hidden`.

### Écrire une histoire

`POST /api/stories` avec `character_id`, `title`, et au besoin `body`, `content_warnings`, `content_note`. Elle naît brouillon. Réponse 201 avec l'histoire complète.

Erreurs : 422 si le personnage n'est pas à moi. 409 au-delà de 30 brouillons : il faut en publier ou en supprimer un. 429 au-delà de 30 créations en une heure, contre les scripts.

### Modifier une histoire

`PATCH /api/stories/{id}` avec les champs à changer, son auteur seulement (403 sinon). Une histoire publiée reste publiée : on peut corriger une faute sans la retirer.

### Publier, retirer

- `POST /api/stories/{id}/publish` : la rend lisible par les membres. 422 si son texte est vide ou si elle n'a plus de signature. 10 publications par jour au plus (429 au-delà), contre le spam (décision 28). Republier une histoire déjà publiée ne change rien.
- `POST /api/stories/{id}/unpublish` : elle redevient brouillon. 409 si j'ai déjà 30 brouillons.

Réponse 200 avec l'histoire complète. Son auteur seulement.

### Répondre par une histoire (#107)

Une réponse est une histoire comme une autre, sur la fiche de qui la signe, qui porte `reply_to_id`.

- On répond à une histoire publiée qu'on peut lire, ouverte aux réponses (`open_to_replies`), et qui n'est pas elle-même une réponse : un seul niveau. Une histoire qui a des réponses ne répond pas à son tour, et elle ne se répond pas à elle-même. Sinon 422 sur `reply_to_id`.
- Fermer les réponses (`open_to_replies: false`) n'arrête que les nouvelles : celles déjà publiées restent, et renvoyer le même `reply_to_id` ne coince pas. Un brouillon déjà lié est une nouvelle réponse : le publier répond 422 tant que l'histoire est fermée.
- `replies` : les réponses publiées, dans l'ordre où elles sont parues, sans celles qui sont masquées, détachées, ou signées d'un personnage que j'ignore.
- `PUT /api/stories/{id}/replies/{reply_id}/detached` : l'auteur de l'histoire détache une réponse. Elle reste en ligne, sur la fiche de qui l'a écrite ; son `reply_to` vaut `null` pour tout le monde, et son auteur n'en est pas prévenu. Le détachement tient même s'il retire son lien puis le remet. `DELETE` : la rattacher, même réponses fermées. 204 ; 404 si ce n'est pas une réponse publiée à mon histoire, 403 si l'histoire n'est pas la mienne.
- `detached_replies` : pour l'auteur de l'histoire seul, les réponses qu'il a détachées, pour les rattacher.
- Supprimée, l'histoire d'origine laisse ses réponses en ligne, sans le lien.

### Supprimer une histoire

`DELETE /api/stories/{id}` : son auteur, ou un admin (capacité `delete_any`). Réponse 204.

## Les traces (#198)

Un mot rapide après une scène, signé d'un personnage : « Croisé @[Nérée](42) à la bibliothèque, elle m'a menti. » Une trace est une histoire courte (`kind: "trace"`) : sans titre, 500 caractères au plus, publiée tout de suite, sans brouillon. Elle partage le reste avec les histoires : la signature, les mentions et le retrait de lien, le signalement (`target: "story"`), la modération, l'export. Réservée aux membres, comme les histoires.

- `POST /api/traces` avec `character_id` (un de mes personnages) et `body` (1 à 500 caractères, espaces autour retirés). Réponse 201 avec la trace. 30 par jour au plus (429 au-delà).
- `PATCH /api/traces/{id}` avec `body` : la corriger. Seulement son auteur (403), seulement une trace (404 pour une histoire).
- `DELETE /api/stories/{id}` : la supprimer, comme une histoire.
- `GET /api/stories/{id}` la lit aussi : `kind` vaut `trace`, `title` est `null`. Les routes propres aux histoires (`PATCH`, publier, dépublier) répondent 404 pour une trace, et les listes d'histoires (`/stories`, `/me/stories`) n'en contiennent pas.
- `GET /api/traces`, les plus récentes d'abord : `{"items": [{"id", "body", "character", "published_at", "updated_at", "is_mine", "mentions"}], "total"}`.

| Paramètre | |
|---|---|
| `character_id` | sur une fiche, « Croisés en jeu » : celles que ce personnage signe, et celles qui le citent (sans lien retiré). Celles qui le citent depuis un personnage ignoré n'y sont pas. Son propriétaire voit aussi celles dont il a retiré le lien, avec `link_removed` et `author_blocked`, pour pouvoir le rétablir |
| `server_id` | celles d'un serveur ; sans paramètre, de tous les serveurs. Sans les personnages ignorés |
| `limit`, `offset` | 20 par défaut, 100 au plus |

Ni les traces masquées, ni celles d'un personnage masqué.


## Montrer ses personnages ensemble (#201)

Décoché par défaut : le lien entre un compte et ses personnages n'est pas affiché (décision 6). Qui le choisit publie une page de joueur (décision 33).

- `PATCH /api/me/player` avec `{"show_together": true, "pseudo": "Camesl"}`. Le pseudo : 2 à 30 caractères, des lettres, des chiffres, des espaces et `. ' - _`, unique sans tenir compte des majuscules ni des accents (422 sur `pseudo` s'il est pris). Cocher sans pseudo, ni en avoir déjà un : 422 sur `pseudo`. `{"show_together": false}` retire la page ; le pseudo est gardé pour la prochaine fois. Réponse : `{"show_together", "pseudo"}`. `GET /api/me` les porte aussi.
- `GET /api/players/{pseudo}`, accessible sans compte, retrouve le pseudo sans majuscules ni accents : `{"pseudo", "characters": [résumés de fiche]}`, ses personnages visibles dans son ordre, sauf ceux gardés à part et ceux que le lecteur ignore un par un (ignorer le joueur lui-même ne les retire pas de sa page : on y vient exprès). `followed` et `ignored` disent, au lecteur seul, s'il suit ou ignore ce joueur. 404 si personne ne montre ses personnages sous ce nom (sans dire s'il existe), ou si le compte est suspendu.
- Une fiche porte `player`, le pseudo, quand son joueur montre ses personnages ensemble et ne la garde pas à part ; sinon `null`.
- `apart` (`PATCH /api/characters/{id}`) garde une fiche à part : elle ne figure pas sur la page du joueur et ne porte pas de `player`. Seul son propriétaire voit ce champ.

## Ignorer un personnage ou un joueur

Pour ne plus croiser un personnage, ou tous ceux d'un joueur, sans que personne soit sanctionné (#112, #241). Connecté. C'est un filtre sur ce que je lis, pas un blocage : celui que j'ignore peut toujours me lire, me citer, me répondre.

- `PUT /api/me/ignored/characters/{id}` : ignorer un personnage. 204, et le refaire ne change rien. 404 si je ne peux pas le lire, 422 si c'est un des miens. On cesse alors de le suivre. `DELETE` : ne plus l'ignorer, 204.
- `PUT /api/me/ignored/players/{pseudo}` : ignorer un joueur qui montre ses personnages ensemble (#201) : tous ceux qu'il montre, et ceux à venir, jamais ceux qu'il garde à part. 404 comme sa page, 422 pour soi-même. On cesse alors de le suivre, lui et ceux de ses personnages qu'on suivait un par un ; le suivre de nouveau lève l'ignorance. S'il cesse de se montrer (ou s'il est suspendu), elle s'endort sans rien dire et revient avec lui. `DELETE` : ne plus l'ignorer, 204 qu'il existe ou non.
- `GET /api/me/ignored` : `{"characters": [résumés], "players": [{"pseudo"}]}`, le dernier ignoré d'abord, sans les joueurs qui ne se montrent plus.

Ils disparaissent alors de ce que je lis : l'annuaire, « Qui traîne ici ? », l'accueil, les histoires et les traces des listes, les réponses sous une histoire, « Cité dans » ; une mention vers eux s'affiche en texte simple. Leurs fiches et leurs histoires restent lisibles par un lien ; sur une fiche, `ignored` vaut `"character"` ou `"player"` pour me le rappeler, et sa liste d'histoires reste complète. Un joueur ne s'ignore en entier que s'il montre lui-même ses personnages ensemble : sinon, tous les personnages d'un compte disparaissant d'un coup diraient qu'ils ont le même joueur (décision 6). Suivre un personnage qu'on ignore par son joueur : 422. Personne d'autre ne sait qui ignore qui.

## Suivre, garder (#136)

Pour retrouver d'abord ceux qu'on aime lire. Connecté. Tout est privé : personne, pas même le joueur suivi ni l'équipe, ne sait qui suit qui ni combien le suivent ; aucune réponse ne le compte. Une histoire gardée est un marque-page, pas un « j'aime ».

- `PUT /api/me/followed/characters/{id}` : suivre un personnage. 204, et le refaire ne change rien. Il quitte mes ignorés ; l'ignorer, à l'inverse, cesse de le suivre. 404 si je ne peux pas le lire, 422 si c'est un des miens. `DELETE` : ne plus le suivre.
- `PUT /api/me/followed/players/{pseudo}` : suivre un joueur qui montre ses personnages ensemble (#201) : tous ceux qu'il montre, et ceux à venir, jamais ceux qu'il garde à part. 404 comme sa page, 422 pour soi-même. S'il cesse de se montrer (ou s'il est suspendu), le suivi s'endort sans rien dire et revient avec lui. `DELETE` : ne plus le suivre, 204 qu'il existe ou non.
- `PUT /api/me/kept/{id}` : garder une histoire publiée. 404 pour un brouillon, une trace, ou ce que je ne peux pas lire. `DELETE` : la retirer.
- 500 de chaque au plus : au-delà, 422 sur `id`.
- `GET /api/me/followed` : `{"characters": [résumés], "players": [{"pseudo", "characters": n}]}`, les derniers suivis d'abord, sans les fiches masquées ni les joueurs qui ne se montrent plus.
- `GET /api/me/kept` : `{"items": [résumés d'histoire]}`, la dernière gardée d'abord, sans celles retirées ou masquées depuis.
- `GET /api/me/marks` : `{"characters": [ids], "stories": [ids]}`, de quoi marquer les cartes : les personnages suivis, un par un ou par leur joueur, et les histoires gardées.
- `GET /api/me/feed` : le bloc de l'accueil, `{"characters": [12 résumés au plus], "stories": [3 résumés au plus]}` : ceux que je suis, du plus récemment actif au moins, et leurs dernières histoires.

Une fiche porte `followed` pour celui qui la suit, et lui seul : `"character"`, `"player"` (par son joueur) ou `null`. Une page joueur porte `followed: true|false`, une histoire `kept: true|false`.

## Signaler

`POST /api/reports`, connecté, avec :

```json
{"target": "story", "target_id": 12, "reason": "disrespect", "details": "Vise un joueur précis."}
```

| Champ | Règle |
|---|---|
| `target` | `character`, `story`, ou `player` pour un pseudo de joueur (#201) |
| `target_id` | pour une fiche ou une histoire : un contenu que je peux lire, 404 sinon, comme pour le lire |
| `target_pseudo` | pour un joueur : le pseudo d'une page de joueur, sans majuscules ni accents ; 404 si personne ne montre ses personnages sous ce nom. On ne désigne jamais un joueur par son numéro |
| `reason` | `off_topic`, `disrespect`, `hate`, `explicit`, `personal_info`, `impersonation`, `spam`, `illegal` ou `other`, d'après la charte de modération |
| `details` | 1 000 caractères au plus. Obligatoire avec `other` |

Réponse 202 : `{"detail": "Merci : c'est transmis à l'équipe, qui va regarder."}`. On ne dit rien de plus : ni à l'auteur du signalement ce qui sera décidé, ni à la personne signalée qui l'a signalée.

- Signaler son propre contenu : 422.
- Signaler encore le même contenu tant que le premier signalement attend : même réponse, rien de plus n'est enregistré.
- 10 signalements par heure au plus (429).
- Le signalement garde une copie du contenu tel qu'on le lit à ce moment-là. Elle sera effacée une fois le signalement traité (#51).
- **Masquage automatique** : quand des signalements en attente sur un même contenu viennent d'au moins 3 membres distincts et fiables (adresse vérifiée, compte de plus de 3 jours, droit de signaler intact, aucun signalement jamais jugé abusif), le contenu est caché en attendant un modérateur. Son auteur le voit toujours et est prévenu par email ; l'équipe est alertée. Les deux seuils se règlent par `AUTO_HIDE_REPORTERS` et `AUTO_HIDE_MIN_ACCOUNT_DAYS`, pour l'essayer en local.

Sans compte, on signale par l'adresse de contact des mentions légales. Un compte à qui la modération a retiré le droit de signaler reçoit 403, avec la même indication.

## La modération

Pour l'équipe seulement : capacité `moderate`, et `ban` pour suspendre (401 sans session, 403 sans la capacité). Un compte s'y désigne par son numéro, jamais par son adresse email. C'est le seul endroit où l'on voit à quel compte appartient un personnage.

Chaque action demande une raison écrite (`reason`, de 3 à 1 000 caractères), s'inscrit au journal, et la personne concernée la reçoit par email avec le lien vers la charte et le moyen de contester. On n'agit que sur un compte de rang inférieur au sien (403 sinon) ; un PNJ, qui n'a pas de joueur, est aux admins.

### Les dossiers

- `GET /api/moderation/cases?status=open` : un dossier par contenu signalé, avec `open_reports`, `total_reports`, les motifs en attente (`reasons`), `last_reported_at` et `auto_hidden`. Les dossiers masqués automatiquement d'abord, puis les plus signalés. `status=closed` : ceux qui n'ont plus rien en attente.
- `GET /api/moderation/cases/{character|story}/{id}` : le dossier, le compte propriétaire, et chaque signalement avec son motif, sa précision, la copie du contenu (tant qu'il n'est pas tranché) et son auteur : numéro de compte, signalements envoyés, jugés fondés, jugés abusifs.
- `POST /api/moderation/cases/{character|story}/{id}/decide` avec `{"decision": "founded" | "no_action" | "abusive", "reason": "…"}` : tranche tout ce qui attend. Les copies sont effacées. Un contenu masqué automatiquement est rétabli par « sans suite » ou « abusif », et son auteur prévenu ; « fondé » le laisse masqué. 409 si rien n'attend.

### Depuis la page d'un contenu

`GET /api/moderation/characters/{id}` et `GET /api/moderation/stories/{id}` : le compte propriétaire, si c'est masqué, et combien de signalements attendent. De quoi agir sans passer par un dossier.

### Masquer, rétablir

`POST /api/moderation/characters/{id}/hide`, `…/unhide`, et de même pour `stories`, avec `{"reason": "…"}`. Masqué, le contenu disparaît pour les autres ; son auteur le voit et le modifie toujours. 409 si c'est déjà le cas.

### Les comptes

- `GET /api/moderation/accounts/{id}` : rôle, création, adresse vérifiée ou non, suspension, droit de signaler, personnages, signalements reçus et envoyés.
- `POST /api/moderation/accounts/{id}/suspend` avec `{"duration": "day" | "week" | "month" | "forever", "reason": "…"}` (capacité `ban`) : les connexions en cours s'arrêtent, la connexion est refusée jusqu'au terme, puis la suspension se lève seule. Les personnages et les histoires restent en ligne.
- `POST /api/moderation/accounts/{id}/reinstate` avec `{"reason": "…"}` : lève la suspension.
- `POST /api/moderation/accounts/{id}/reporting` avec `{"allowed": false, "reason": "…"}` : retire le droit de signaler, ou le rend avec `true`. Le compte ne change pas autrement.
- `POST /api/moderation/accounts/{id}/pseudo/clear` avec `{"reason": "…"}` : retire un pseudo de joueur déplacé (#201). Sa page disparaît, ses fiches ne disent plus « Du même joueur », la case est décochée ; il en choisit un autre quand il veut. Au journal : `clear_pseudo`, avec l'ancien pseudo. Contestable ; levée, la décision rend l'ancien pseudo s'il est encore libre (`restore_pseudo`). 409 si le compte n'a pas de pseudo. Les signalements d'un joueur forment un dossier `player` (`/api/moderation/cases/player/{id}`), et la vue d'un compte par l'équipe porte son `pseudo`.

### Les rôles

Capacité `manage_roles`, donc les admins.

- `GET /api/moderation/team` (capacité `moderate`) : les modérateurs et les admins, avec leurs personnages, les admins d'abord.
- `POST /api/moderation/accounts/lookup` avec `{"email": "…"}` : le numéro du compte qui a cette adresse exacte, ou 404. En `POST`, pour qu'une adresse ne passe jamais dans une URL que les journaux du serveur gardent. Aucune route ne liste d'adresses.
- `POST /api/moderation/accounts/{id}/role` avec `{"role": "user" | "moderator" | "admin", "reason": "…"}` : 409 si c'est déjà son rôle, ou si c'est le dernier admin. La personne est prévenue par email. Entre admins, pas de règle de rang : nommer et retirer, c'est le rôle même des admins.

### Les serveurs

Capacité `manage_servers`, donc les admins. Chaque geste demande une raison et va au journal ; personne n'est prévenu par email.

- `GET /api/moderation/servers` : tous les serveurs, fermés compris, avec leur nombre de fiches (`characters`) et d'histoires publiées (`stories`).
- `POST /api/moderation/servers` avec `{"game": "dofus" | "retro" | "touch", "name": "…", "reason": "…"}` : 201, le serveur est ouvert. 422 si un serveur du même jeu porte déjà ce nom (à la casse près).
- `PATCH /api/moderation/servers/{id}` avec `{"name": "…", "reason": "…"}` : renommer. Le journal garde l'ancien nom dans `detail`. Un serveur du catalogue garde son nom d'origine en base (`catalog_name`) : le déploiement suivant ne le recrée pas.
- `POST /api/moderation/servers/{id}/close` et `/reopen` avec `{"reason": "…"}` : 409 s'il l'est déjà.

### Les contestations (#141)

Une personne visée par une décision (`hide`, `auto_hide`, `suspend`, `revoke_reporting`, `clear_pseudo`) peut la contester **une fois** : la base le garantit (une ligne de `contests` par décision).

Un compte suspendu se connecte, mais toutes les routes lui restent fermées (401) sauf celles-ci, qui acceptent `SessionUser` : `GET /api/me`, `GET /api/me/export`, `GET /api/me/decisions`, `POST /api/me/decisions/{id}/contest`, `DELETE /api/session`. `tests/test_suspended.py` vérifie chaque route de l'API : partout ailleurs, il reçoit la même réponse qu'un visiteur.

- `GET /api/me/decisions` : les décisions qui me visent, les plus récentes d'abord, sans le nom de qui les a prises, chacune avec sa contestation (`contest`, ou `null`).
- `POST /api/me/decisions/{id}/contest` avec `{"body": "…"}` (10 à 2 000 caractères, espaces autour retirés) : 201. 404 si la décision ne me vise pas ou ne se conteste pas ; 409 si elle est déjà contestée.
- `GET /api/moderation/contests?status=open|answered` (capacité `moderate`) : en attente (les plus anciennes d'abord) ou traitées. `decided_by_me` signale une décision prise par la personne qui lit, pour qu'une autre relise si possible.
- `POST /api/moderation/contests/{id}/answer` avec `{"outcome": "upheld" | "lifted", "answer": "…"}` : 409 si déjà répondu, 403 sur un compte de rang égal ou supérieur. `lifted` lève la mesure si elle tient encore (`unhide`, `reinstate` ou `restore_reporting` au journal), puis `answer_contest` va au journal. La personne reçoit la réponse par mail.

### Écrire à l'équipe (#142)

Une conversation entre un membre et l'équipe : question, problème ou bug. La contestation d'une décision passe par la sienne, ci-dessus. Un compte suspendu n'y a pas accès.

- `GET /api/me/conversations` : mes conversations, la plus récente d'abord, avec leurs messages. L'équipe y parle d'une seule voix (pas d'`author_id`).
- `POST /api/me/conversations` avec `{"topic": "question" | "problem" | "bug", "body": "…"}` (10 à 4 000 caractères) : 201. 409 au-delà de 3 conversations ouvertes.
- `POST /api/me/conversations/{id}/messages` avec `{"body": "…"}` : 201 ; 409 si elle est close, 404 si elle n'est pas à moi. 10 messages par jour au plus (429 au-delà).
- `GET /api/moderation/conversations?status=waiting|answered|closed` (capacité `moderate`) : à répondre (les plus anciennes d'abord), en attente du membre, closes. Les messages y portent leur `author_id`.
- `POST /api/moderation/conversations/{id}/messages` avec `{"body": "…"}` : la réponse ; le membre reçoit un mail sans le contenu, avec le lien vers `/compte#demandes`.
- `POST /api/moderation/conversations/{id}/close` : 409 si déjà close.

Une conversation close s'efface au bout d'un an, au moment où l'on liste les conversations (pas de tâche planifiée) ; toutes partent avec le compte.

### Exporter ses données (#55)

`GET /api/me/export` : un fichier JSON à télécharger (`Content-Disposition: attachment`), avec tout ce que le site garde de la personne : `account`, `characters` (et leurs `hangouts`), `stories` (brouillons compris), `ignored_characters`, `ignored_players` (le joueur par son pseudo), `reports_sent`, `decisions_about_me`, `contests`, `requests_to_the_team` (et leurs `messages`). Les colonnes viennent des modèles ; en sont retirés les secrets (`password_hash`) et tout ce qui désigne un autre compte (`actor_id`, `author_id`, `reported_user_id`, la copie du contenu signalé…). Ouvert aussi à un compte suspendu (`SessionUser`). 10 exports par jour au plus.

### Le journal

`GET /api/moderation/journal`, filtrable par `action`, `actor_id`, `target_user_id` : qui, quoi, sur quoi, quand, pourquoi, le plus récent d'abord. Une action sur un serveur donne `target_server_id` et son nom actuel, `target_server_name`. Aucune route ne le modifie ni ne l'efface.

## Les comptes

Un compte est privé : seul son propriétaire le voit. Il n'est jamais relié publiquement à ses personnages.

### La session

Se connecter, c'est recevoir un cookie `session` :

- `HttpOnly` : JavaScript ne peut pas le lire, un script injecté ne peut donc pas le voler ;
- `Secure` en production : il ne voyage qu'en HTTPS ;
- `SameSite=Lax` : il n'est pas envoyé quand un autre site déclenche une requête vers le nôtre ;
- `Path=/`, valable 30 jours, prolongé à chaque visite.

Il contient un jeton aléatoire de 32 octets. La base n'en garde que l'empreinte (SHA-256), dans la table `sessions` : une fuite de la base ne donne accès à aucune session. Chaque connexion crée un nouveau jeton. La déconnexion supprime la session côté serveur, pas seulement le cookie.

### Ce qui protège les requêtes

- Toute requête qui modifie quelque chose (`POST`, `PATCH`, `PUT`, `DELETE`) doit venir du site lui-même : le serveur vérifie l'en-tête `Origin` et répond 403 sinon. Avec `SameSite=Lax`, c'est la protection contre le CSRF.
- Les droits se vérifient toujours côté serveur, selon `permissions.md`. Le frontend ne fait qu'afficher ce qu'on a le droit de faire.
- Les fiches et les serveurs se lisent sans compte. Les histoires demandent une session : sans elle, leurs routes répondent 401.

### Mots de passe

- De 10 à 128 caractères, sans autre règle imposée : une phrase vaut mieux qu'un mot compliqué.
- Hachés en Argon2id. Jamais stockés, renvoyés ni écrits dans les journaux en clair.

### Liens envoyés par email

Vérification de l'adresse et mot de passe oublié passent par un lien contenant un jeton aléatoire :

- à usage unique ;
- valable 24 heures pour la vérification, 1 heure pour le mot de passe ;
- stocké en empreinte seulement, dans la table `email_tokens`.
- utiliser un lien rend caducs les autres liens du même genre encore en circulation.

En développement, les emails ne partent pas : ils s'affichent dans le terminal du backend.

### Limites contre les abus

| Action | Limite | Au-delà |
|---|---|---|
| Connexion | 5 essais ratés en 15 minutes pour une adresse, 20 pour une IP (une IP peut être partagée) | 429 |
| Inscription | 5 en 1 heure, par IP | 429 |
| Mot de passe oublié, renvoi de vérification | 3 en 1 heure, par adresse | 429, sans le dire à l'écran |
| Écrire une histoire | 30 créations en 1 heure, et 30 brouillons à la fois, par compte | 429, ou 409 pour les brouillons |
| Publier une histoire | 10 en 1 jour, par compte | 429 |
| Signaler | 10 en 1 heure, par compte | 429 |
| Taille d'une requête | 1 Mo, pour toute l'API (Caddy) | 413 |

Une réponse 429 porte l'en-tête `Retry-After`, en secondes.

### Ne pas révéler qui est inscrit

Le mot de passe oublié et le renvoi de vérification répondent la même chose, que l'adresse existe ou non.

L'inscription, elle, dit si l'adresse est déjà prise (#200) : c'est le prix d'un compte prêt sans attendre le mail. La limite de 5 inscriptions par heure et par IP freine qui voudrait tester des adresses en série. Ce compromis est consigné dans `docs/security.md`, « Risques acceptés ».

## Routes des comptes

### S'inscrire

`POST /api/accounts`

Corps :

```json
{"email": "toi@example.com", "password": "une phrase assez longue", "accept_rules": true, "age_confirmed": true}
```

`accept_rules` (les règles d'usage) et `age_confirmed` (« J'ai au moins 18 ans ») doivent valoir `true`.

Réponse 201, avec le cookie `session` : le compte est créé et **connecté tout de suite** (#200). Un lien de vérification part par mail.

Erreurs : 422 (adresse invalide ou déjà prise, mot de passe trop court ou trop long, case non cochée), 429.

### Avant de confirmer son adresse

Un compte qui n'a pas encore confirmé son adresse (`verified: false` dans `GET /api/me`) ne peut faire que ceci :
- ses fiches : créer, modifier, retirer, ranger, ses lieux. Personne d'autre ne les voit, ni dans les listes ni par leur lien (404) ;
- son compte : `GET /api/me`, l'export, changer son mot de passe, se déconnecter, supprimer son compte.

Toute autre route qui demande d'être connecté répond 403 « Confirme d'abord ton adresse ». `tests/test_unverified.py` vérifie chaque route. Il n'a aucune capacité.

Dès que l'adresse est confirmée, ses fiches apparaissent sur le panneau. Un compte jamais confirmé reçoit un rappel par mail au bout de 5 jours, puis il est effacé, avec ses fiches, au bout de 7.

### Vérifier son adresse

`POST /api/accounts/verify`

Corps : `{"token": "…"}`, le jeton du lien reçu.

Réponse 204. Erreurs : 400 si le jeton est inconnu, expiré ou déjà utilisé.

Quelqu'un a pu s'inscrire avec l'adresse d'un autre : la personne qui reçoit le mail doit pouvoir reconnaître le compte avant de le confirmer.

- `POST /api/accounts/verify/check` avec le même corps montre ce que le lien confirmerait, sans le consommer : `{"email", "created_at", "characters": ["Nom", …]}`, les fiches déjà épinglées. 400 si le lien ne vaut plus rien.
- `POST /api/accounts/verify/refuse` avec le même corps : « Ce n'est pas moi ». Le compte s'efface, ses fiches avec, et le lien est consommé. Réponse 204 ; 400 si le lien ne vaut plus rien ; 409 si le compte est déjà confirmé (un lien n'efface jamais un compte confirmé : le mot de passe oublié le rend).

`POST /api/accounts/verify/resend` avec `{"email": "…"}` renvoie un lien. Réponse 202, toujours. 3 par heure et 5 par jour au plus pour une même adresse.

### Se connecter

`POST /api/session`

Corps : `{"email": "…", "password": "…"}`

Réponse 204, avec le cookie `session`.

Erreurs :

- 401 « Email ou mot de passe incorrect », sans préciser lequel ;
- un compte dont l'adresse n'est pas encore confirmée se connecte : voir « Avant de confirmer son adresse ». Un compte suspendu aussi : voir « Contester une décision » ;
- 429.

### Se déconnecter

`DELETE /api/session`

Réponse 204, toujours, même sans session : le cookie est effacé et la session supprimée.

### Mon compte

`GET /api/me`

Réponse 200 :

```json
{"email": "toi@example.com", "role": "moderator", "created_at": "2026-11-23T10:00:00Z",
 "capabilities": ["ban", "moderate", "see_hidden", "see_owner"],
 "verified": true, "suspended": false, "suspended_until": null}
```

`verified` : l'adresse est confirmée. Sinon, le site invite à le faire, et sait ce qui reste fermé.

`suspended` : le compte est suspendu, jusqu'à `suspended_until` (vide : définitivement). Le site ne lui montre alors que sa suspension, de quoi la contester, et les pages légales.

`capabilities` : ce que la personne peut faire en plus d'un joueur, pour que le site montre les bons boutons (vide pour un joueur). Chaque route revérifie de son côté. La liste et ce que chaque rôle reçoit sont dans `accounts/roles.py` et `docs/permissions.md`.

Erreurs : 401.

### Mot de passe oublié

`POST /api/password/forgot` avec `{"email": "…"}`. Réponse 202, toujours.

`POST /api/password/reset` avec `{"token": "…", "password": "…"}`. Réponse 200 : `{"earlier_characters": ["Nom", …]}`. Toutes les sessions du compte sont fermées : si quelqu'un d'autre était connecté, il ne l'est plus. Le lien prouve aussi que l'adresse est la sienne : un compte pas encore vérifié le devient. Quelqu'un d'autre a pu le créer avec cette adresse : `earlier_characters` liste alors les fiches qui y étaient déjà, à vérifier ; vide pour un compte déjà vérifié.

Erreurs : 400 (jeton inconnu, expiré ou utilisé), 422.

### Changer de mot de passe

`PATCH /api/me/password` avec `{"current_password": "…", "new_password": "…"}`.

Réponse 204. Les autres sessions sont fermées, celle en cours est gardée.

Erreurs : 401, 403 si le mot de passe actuel est faux, 422.

### Supprimer son compte

`DELETE /api/me` avec `{"password": "…"}`, pour éviter une suppression par erreur ou depuis un ordinateur laissé ouvert.

Réponse 204. Le compte, ses personnages, leurs lieux, ses histoires, ses sessions et ses liens en cours sont supprimés, ainsi que les traces de son adresse dans les limites contre les abus. Les signalements restent, sans lien vers lui. Le cookie est effacé.

Erreurs : 401, 403 si le mot de passe est faux.

## Plus tard

Après ce contrat :

- l'export de ses données ;
- « Qui traîne ici ? » : les lieux d'un serveur et leurs habitués ;
- les histoires ;
