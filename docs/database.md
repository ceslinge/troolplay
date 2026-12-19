# Base de données

Schéma de conception, pas encore exécuté. Alembic fera foi une fois le backend créé.

```mermaid
erDiagram
    users |o--o{ characters : possede
    game_servers |o--o{ characters : accueille
    characters ||--o{ character_hangouts : frequente
    users ||--o{ stories : possede
    characters |o--o{ stories : signe
    stories ||--o{ story_mentions : cite
    characters ||--o{ story_mentions : est_cite
    users ||--o{ favorite_characters : garde
    characters ||--o{ favorite_characters : cible
    users ||--o{ favorite_stories : garde
    stories ||--o{ favorite_stories : cible
    characters ||--o{ character_links : source_ou_cible
    users |o--o{ reports : signale_ou_traite
    characters |o--o{ reports : vise
    stories |o--o{ reports : vise
```

| Table | Rôle | Clés et contraintes | À la suppression |
|---|---|---|---|
| users | compte privé | email unique sans casse | |
| game_servers | serveur de jeu | (game, name) unique | refusée s'il reste des personnages |
| characters | fiche publique | user_id et server_id, NULL pour un PNJ seulement | suit le compte |
| character_hangouts | lieu de prédilection | (character_id, area, x, y) unique, 3 par personnage | suit le personnage |
| stories | histoire | user_id possède, character_id signe | suit le compte, survit au personnage |
| story_mentions | personnage cité dans le texte (#130) | PK (story_id, character_id), index sur character_id | suit les deux |
| mention_blocks | liens retirés d'office : character_id ne veut plus de lien depuis ce que signe author_id | PK (character_id, author_id) | suit les deux |
| followed_characters | personnage qu'un membre suit (#136), privé | PK (user_id, character_id) | suit les deux |
| followed_players | joueur qu'un membre suit par sa page (#136), privé | PK (user_id, player_id), pas soi-même | suit les deux comptes |
| kept_stories | histoire gardée, un marque-page privé (#136) | PK (user_id, story_id) | suit les deux |
| detached_replies | réponse que l'auteur de l'histoire d'origine a détachée (#107) | PK (origin_id, reply_id) | suit les deux |
| character_links (après V1) | source considère cible comme… | PK (source_id, target_id), source différente de cible | suit les deux |
| ignored_characters | personnage qu'un membre ignore | PK (user_id, character_id) | suit les deux |
| ignored_players | joueur qu'un membre ignore par sa page (#241), privé | PK (user_id, player_id), pas soi-même | suit les deux comptes |
| reports | signalement | une cible au plus (personnage, histoire, ou joueur pour son pseudo), copie du contenu | survit à tout |
| moderation_actions | journal de modération | jamais modifié ni effacé par le site | survit à tout |
| sessions | connexion ouverte | token_hash unique | suit le compte |
| email_tokens | lien envoyé par email | token_hash unique, purpose verify ou reset | suit le compte |
| login_failures | connexion ratée, pour limiter les essais | index sur email, ip et date | effacée à la connexion réussie |
| throttle_events | action limitée (inscription, renvoi d'email) | index sur la date | |

## Colonnes
- **users** : id, email, password_hash, role, email_verified_at, verify_reminded_at (le rappel avant effacement d'un compte jamais confirmé, #200), pseudo, pseudo_key (le pseudo sans majuscules ni accents, unique) et show_together (montrer ses personnages ensemble, #201), banned_at, banned_until, report_banned_at, created_at
- **game_servers** : id, game, name, is_active, catalog_name (son nom dans le catalogue, s'il en vient : renommé sur le site, il n'y revient pas en double)
- **characters** : id, user_id, server_id, is_npc, name, title (#216), apart (gardé à part de ses autres personnages, #201), gender, ingame_name, class, level, avatar, seal_wax, seal_form, seal_emblem, hook, appearance, personality, backstory, goals, flaws, rumors, ooc_note, play_days, play_periods, inactive_at, inactive_note, hidden_at, position, created_at, updated_at
- **character_hangouts** : id, character_id, area, x, y, label, habits
- **stories** : id, user_id, character_id, kind (story, ou trace pour une trace, #198), title (NULL pour une trace), body, content_warnings, content_note, author_note, published_at, hidden_at, reply_to_id, open_to_replies, created_at, updated_at
- **mention_blocks** : character_id, author_id, created_at
- **story_mentions** : story_id, character_id, refused_at (le propriétaire du personnage a retiré le lien). Relevées à chaque enregistrement du texte ; un lien retiré reste retenu, même si la mention quitte le texte puis revient
- **favorite_characters** : user_id, character_id, created_at
- **favorite_stories** : user_id, story_id, created_at
- **character_links** : source_id, target_id, label
- **sessions** : id, user_id, token_hash, created_at, last_seen_at, expires_at
- **login_failures** : id, email, ip, created_at
- **throttle_events** : id, action, key, created_at
- **email_tokens** : id, user_id, purpose, token_hash, expires_at, used_at, created_at
- **moderation_actions** : id, actor_id, action, target_user_id, target_character_id, target_story_id, target_server_id, detail, reason, created_at
- **ignored_characters** : user_id, character_id, created_at
- **ignored_players** : user_id, player_id, created_at
- **followed_characters** : user_id, character_id, created_at
- **followed_players** : user_id, player_id, created_at
- **kept_stories** : user_id, story_id, created_at
- **conversations** : id, user_id (suit le compte), topic (question, problem, bug), created_at, updated_at, waiting_for_team, closed_at. Effacée un an après sa clôture
- **support_messages** : id, conversation_id, author_id, from_team, body, created_at
- **contests** : id, action_id (unique : une contestation par décision), user_id, body, created_at, answer, outcome (upheld, lifted), answered_by, answered_at
- **reports** : id, reporter_id, reported_user_id, target_character_id, target_story_id, target_user_id (un joueur signalé pour son pseudo, #201), reason, details, automatic (ouvert par le site, #122), snapshot, decision, handled_by, handled_at, created_at

## Retrouver un personnage en jeu
Tous ces champs sont facultatifs.
- `play_days` : `smallint[]`, de 1 (lundi) à 7.
- `play_periods` : `text[]` parmi morning (6-12h), afternoon (12-18h), evening (18-00h), night (00-6h), heure de Paris.
- `inactive_at` : NULL si le personnage est actif. `inactive_note` peut donner une raison RP.
- `area` distingue des coordonnées identiques dans deux mondes.
- La limite de trois lieux est vérifiée par le back.
- La recherche par nom passe par l'extension `unaccent` de Postgres (« maelis » trouve « Maëlis »). Pas d'index pour l'instant : l'annuaire est filtré par serveur, la table reste petite.

## Présentation d'un personnage
- `gender` : genre grammatical, `feminine`, `masculine` ou `neutral` par défaut. Il ne sert qu'à accorder les textes du site, les pronoms se précisent dans la fiche.
- `hook` : la réplique d'accroche, ce que le personnage répond quand on l'aborde.
- `class` : une classe du jeu, en identifiant (`cra`, `xelor`…), ou NULL. Le nom affiché vit dans le frontend.
- `seal_wax`, `seal_form` : la cire et la forme du sceau (#93), dans les listes de `characters/seals.py`. NULL, elles sont tirées du nom par le site ; le bord de la cire, lui, vient toujours du nom.
- `seal_emblem` : l'emblème gravé dans le sceau (#169) : une valeur de `class`, ou un des autres emblèmes de `characters/seals.py` (nations et symboles, éléments, créatures). NULL : l'initiale. Les images sont dans `frontend/public/emblemes/`.
- `avatar` : réservé aux futurs portraits (#177), NULL pour l'instant.

## Les histoires
- `published_at` : NULL pour un brouillon. Dépublier la remet à NULL.
- `kind` : `story`, ou `trace` (#198) : une trace n'a pas de titre et tient en 500 caractères (contraintes `title_length` et `trace_length`). Elle naît publiée et n'a pas de brouillon.
- `character_id` : passe à NULL si le personnage est supprimé. L'histoire reste, sans signature, hors des listes, jusqu'à ce que son auteur la signe d'un autre personnage.
- `content_warnings` : `varchar[]` parmi violence, death, torture, sexual_themes, abuse, self_harm, addiction, phobia. `content_note` précise librement.
- Le serveur d'une histoire est celui de son personnage : elle le suit s'il déménage (décision 29).
- `story_mentions` : les fiches citées par `@[Nom](numéro)` dans `body` (#130), relevées à chaque enregistrement. Le texte garde le nom écrit ; une fiche supprimée emporte le lien, la mention retombe en texte simple. Pas d'acceptation : les liens sont unilatéraux (décision 4), une mention malveillante se signale.
- `reply_to_id` (#107) : l'histoire à laquelle elle répond, sur un seul niveau ; passe à NULL si celle-ci est supprimée, la réponse reste. Contrainte `not_own_reply`. `open_to_replies` : vrai par défaut, fermer n'arrête que les nouvelles réponses.
- `detached_replies` : une ligne à part plutôt qu'une colonne, pour que le détachement tienne si l'auteur de la réponse retire son lien puis le remet. Supprimer la ligne rattache la réponse.

## Les signalements
- `reason` : un motif de la charte de modération (off_topic, disrespect, hate, explicit, personal_info, impersonation, spam, illegal, other). `details` précise, obligatoire avec other.
- `snapshot` : `jsonb`, la fiche ou l'histoire telle qu'on la lisait au moment du signalement. Effacée une fois le signalement traité.
- `reported_user_id` : le propriétaire du contenu à ce moment-là, pour voir ce qui se répète.
- Toutes les références passent à NULL quand ce qu'elles visent disparaît : le signalement reste.

## La modération
- `banned_at`, `banned_until` : suspendu depuis, jusqu'à. Sans `banned_until`, c'est sans fin. Une suspension passée ne compte plus, sans qu'il faille l'effacer.
- `report_banned_at` : le droit de signaler, retiré par la modération.
- `moderation_actions.action` : decide, hide, unhide, suspend, reinstate, revoke_reporting, restore_reporting, set_role, auto_hide (sans auteur : `actor_id` vide), add_server, rename_server, close_server, reopen_server, answer_contest. `detail` garde la décision, la durée, le nouveau rôle ou l'ancien nom d'un serveur. Les références passent à NULL quand ce qu'elles visent disparaît.

## Avant les histoires à plusieurs mains
Séparer stories de story_parts, pour que supprimer un compte n'efface pas les suites des autres.
