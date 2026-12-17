# Déployer

La production tient dans `compose.prod.yaml` : Postgres, l'API et Caddy, qui sert le site en HTTPS et transmet `/api` à l'API (décision 20). Seuls les ports 80 et 443 sont ouverts au monde ; la base n'a aucun port publié.

Au démarrage, l'API met la base à jour (`alembic upgrade head`) et ajoute les serveurs officiels qui manquent. Il n'y a rien d'autre à lancer à la main.

## Préparer le serveur, une fois

Un VPS sous Debian, avec une adresse IP publique. Les commandes sont à lancer sur le serveur, sauf mention contraire.

1. **Le nom de domaine** : chez le registraire, un enregistrement `A` (et `AAAA` si le serveur a une IPv6) qui pointe le domaine vers l'IP du serveur, pour le domaine (`@` chez OVH) **et pour `www`** : Caddy renvoie `www.` vers le domaine nu. Ne pas toucher aux enregistrements `MX` et `TXT`, ceux de la boîte mail.

2. **Se connecter par clé.** Depuis ton ordinateur, si tu n'as pas encore de clé : `ssh-keygen -t ed25519`. Ajoute la clé publique (`~/.ssh/id_ed25519.pub`) à la création du VPS, ou ensuite avec `ssh-copy-id root@<ip>`.

3. **Un compte à toi, puis plus de root ni de mot de passe :**
   ```
   adduser <toi>
   usermod -aG sudo <toi>
   mkdir -p /home/<toi>/.ssh && cp /root/.ssh/authorized_keys /home/<toi>/.ssh/
   chown -R <toi>:<toi> /home/<toi>/.ssh
   ```
   Vérifie dans un **autre terminal** que `ssh <toi>@<ip>` fonctionne, puis dans `/etc/ssh/sshd_config.d/durcir.conf` :
   ```
   PermitRootLogin no
   PasswordAuthentication no
   KbdInteractiveAuthentication no
   ```
   et `sudo systemctl reload ssh`. Garde la première session ouverte tant que la nouvelle n'a pas marché.

4. **Le pare-feu :**
   ```
   sudo apt install ufw
   sudo ufw allow OpenSSH
   sudo ufw allow 80,443/tcp
   sudo ufw allow 443/udp
   sudo ufw enable
   ```
   Docker contourne ufw pour les ports qu'il publie : c'est pourquoi `compose.prod.yaml` ne publie que 80 et 443, et jamais la base.

5. **Les mises à jour de sécurité automatiques :** `sudo apt install unattended-upgrades`.

6. **Docker**, depuis son dépôt officiel (docs.docker.com/engine/install/debian), puis `sudo usermod -aG docker <toi>` et une reconnexion.

## Mettre le site en ligne

```
git clone https://github.com/ceslinge/troolplay.git
cd troolplay
cp .env.example .env
```

Dans `.env` : un mot de passe de base long et aléatoire (`openssl rand -base64 32`), et `SITE_DOMAIN` avec le domaine, sans `https://`. Puis :

```
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml logs -f
```

Caddy obtient le certificat HTTPS tout seul, dès que le domaine pointe vers le serveur. Le site doit répondre sur `https://<domaine>`, et `https://<domaine>/api/health` donner `{"status":"ok"}`.

Le premier admin, une fois ton compte créé sur le site :

```
docker compose -f compose.prod.yaml exec backend python -m backend.admin promote <ton-adresse> --role admin
```

## Les emails

Sans `SMTP_HOST`, rien ne part : les emails s'affichent dans `docker compose -f compose.prod.yaml logs backend`. Pratique pour un tout premier essai, pas pour de vrais joueurs.

Avec la boîte email fournie avec le domaine chez OVH (MX Plan), dans `.env` :

```
SMTP_HOST=ssl0.ovh.net
SMTP_PORT=465
SMTP_USER=contact@<domaine>
SMTP_PASSWORD=<le mot de passe de la boîte>
```

Puis `docker compose -f compose.prod.yaml up -d` pour en tenir compte. Le mot de passe ne vit que dans `.env`, sur le serveur, jamais dans le dépôt.

Pour que les emails n'arrivent pas dans les indésirables, le domaine doit dire qui a le droit d'envoyer en son nom. Dans la zone DNS chez OVH :

- **SPF** : un enregistrement TXT `v=spf1 include:mx.ovh.com ~all` (OVH le propose tout fait).
- **DKIM** : à activer dans l'espace client OVH, rubrique de la boîte email ; OVH ajoute les enregistrements.
- **DMARC** : un enregistrement TXT sur `_dmarc.<domaine>` : `v=DMARC1; p=none; rua=mailto:contact@<domaine>`. On passera à `p=quarantine` une fois sûrs que tout passe (#59).

Pour vérifier : s'inscrire avec une vraie adresse (Gmail, Outlook…), et regarder que l'email arrive en boîte de réception. Dans Gmail, « Afficher l'original » indique si SPF, DKIM et DMARC sont passés.

## Les aperçus de liens (#53)

Discord, Slack, WhatsApp et les autres affichent un aperçu des liens : celui d'une fiche, d'une histoire, ou du site pour toute autre page (l'accueil, la communauté…). Pour vérifier une fois le site en ligne :

1. Coller le lien d'une fiche dans un salon Discord : son nom, sa réplique, le serveur, la classe et le niveau, l'image du site.
2. Coller le lien d'une histoire : « Une histoire de… », rien de son titre ni de son texte.
3. Coller le lien de l'accueil : « tRoolPlay », la phrase de l'accueil, l'image du site.
4. Sans Discord : `curl -A "Discordbot/2.0" https://<domaine>/personnages/<n°>` montre les balises `og:` reçues par le robot.

Discord garde un aperçu en mémoire un moment : après une correction, essayer avec une autre fiche, ou ajouter `?v=2` au lien.

L'image (`frontend/public/apercu.png`) se refait avec `npm run preview-image` (dans `frontend/`) après un changement de logo.

## Mettre à jour

Dans `~/troolplay`, sur le serveur :

```
./deploy/update.sh
```

Le script :
1. récupère main (`git pull --ff-only` : il s'arrête plutôt que de mélanger si le serveur a des changements à lui) ;
2. reconstruit et redémarre ce qui a changé (`docker compose … up -d --build --wait`) ;
3. attend que l'API réponde, une minute au plus. Elle met d'abord la base à jour (`alembic upgrade head`) ;
4. affiche les migrations passées, ou « Pas de migration » ;
5. supprime les images des versions précédentes, pour garder de la place sur le disque.

S'il s'arrête sur « L'API ne répond pas », ses journaux disent pourquoi : `docker compose -f compose.prod.yaml logs backend`.

## Les sauvegardes

Le service `backup` sauvegarde la base chaque nuit à 3 h 30 (UTC), dans `./backups` sur le serveur :

- `backups/jour/` : les 7 derniers jours ;
- `backups/semaine/` : la sauvegarde du dimanche, sur 4 semaines.

Chaque sauvegarde est relue avant d'être gardée : un fichier illisible n'en est pas une.

### La copie hors du serveur

Si le serveur ou son datacenter disparaît, les sauvegardes posées dessus disparaissent avec. Une copie part donc ailleurs, dans un stockage d'objets OVH (Object Storage), **dans une autre région que le serveur** : par exemple Strasbourg si le serveur est à Roubaix ou Gravelines. Ça reste en France, comme le dit la page de confidentialité.

1. Dans l'espace client OVH, Public Cloud (activé en mode complet, avec un moyen de paiement) : créer un conteneur Object Storage, « API compatible S3 », en 1-AZ, dans une autre région que le serveur, sans versioning ni Object Lock (le service efface lui-même les copies de plus de 35 jours).
2. Avec lui, créer un utilisateur réservé aux sauvegardes, au rôle « Opérateur Object Storage » (pas Administrateur), et ranger sa clé d'accès et sa clé secrète dans un gestionnaire de mots de passe : la clé secrète n'est montrée qu'une fois.

En place depuis le 2026-12-17 : le conteneur `troolplay-sauvegardes`, à Strasbourg (SBG), pour un serveur à Gravelines.
3. Dans `.env` : `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY` et `S3_SECRET_KEY` (voir `.env.example`), puis `docker compose -f compose.prod.yaml up -d`.

Chaque sauvegarde y est copiée, et y reste 35 jours. À notre taille, ça coûte quelques centimes par an.

### Vérifier

```
docker compose -f compose.prod.yaml exec backup backup.sh
```

lance une sauvegarde tout de suite et dit où elle est allée. Les sauvegardes de la nuit laissent leur trace dans `docker compose -f compose.prod.yaml logs backup`.

### Restaurer

Tout ce qui a été écrit depuis la sauvegarde est perdu : à faire seulement si la base est abîmée.

```
docker compose -f compose.prod.yaml stop backend
docker compose -f compose.prod.yaml exec backup restore.sh /backups/jour/troolplay-AAAA-MM-JJ.dump
docker compose -f compose.prod.yaml start backend
```

La restauration demande d'écrire « oui », et se fait en une transaction : si elle échoue, la base reste telle qu'elle était.

Si le serveur a tout perdu, la sauvegarde se rapatrie d'abord depuis la copie hors du serveur, sur un serveur réinstallé avec ce guide :

```
docker compose -f compose.prod.yaml exec backup rclone ls horsite:<bucket>
docker compose -f compose.prod.yaml exec backup rclone copy horsite:<bucket>/troolplay-AAAA-MM-JJ.dump /backups/
```

puis la restauration ci-dessus, avec `/backups/troolplay-AAAA-MM-JJ.dump`.

Ce chemin complet (sauvegarder, casser la base, restaurer depuis le serveur, puis depuis la copie hors du serveur) a été essayé en local le 2026-11-24, avec un faux stockage S3.

### Vérifier qu'une copie se restaure, sans toucher à la base

Une sauvegarde jamais restaurée n'est qu'un espoir. Ce test rapatrie une copie depuis le stockage hors du serveur, la restaure dans une base jetable à côté de la vraie, et compare les deux. La vraie base n'est jamais touchée. À refaire de temps en temps, par exemple tous les trois mois. Dans `~/troolplay`, avec la date de la copie voulue :

```
docker compose -f compose.prod.yaml exec backup sh -c 'mkdir -p /backups/essai && rclone copy horsite:<bucket>/troolplay-AAAA-MM-JJ.dump /backups/essai/ && ls -l /backups/essai'
docker run -d --name restauration-essai --network troolplay_default -e POSTGRES_USER=essai -e POSTGRES_PASSWORD=essai -e POSTGRES_DB=essai postgres:18-alpine
docker compose -f compose.prod.yaml exec -e PGPASSWORD=essai backup pg_restore --host=restauration-essai --username=essai --dbname=essai --no-owner /backups/essai/troolplay-AAAA-MM-JJ.dump
```

`pg_restore` n'affiche rien si tout va bien. Puis les mêmes comptes, dans la vraie base et dans la copie :

```
docker compose -f compose.prod.yaml exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select (select count(*) from users) comptes, (select count(*) from characters) fiches, (select count(*) from stories) histoires"'
docker exec restauration-essai psql -U essai -d essai -c "select (select count(*) from users) comptes, (select count(*) from characters) fiches, (select count(*) from stories) histoires"
```

Les nombres doivent être les mêmes, à ce qui a été écrit depuis la sauvegarde près. Enfin, le ménage :

```
docker rm -f restauration-essai
docker compose -f compose.prod.yaml exec backup rm -rf /backups/essai
```

| Date | Copie | Résultat |
|---|---|---|
| 2026-12-17 | `troolplay-2026-12-17.dump`, rapatriée de Strasbourg (OVH, `troolplay-sauvegardes`, SBG) | restaurée sans erreur ; 2 comptes, 2 fiches, 0 histoire, comme la base |

## Les journaux

- Caddy écrit les accès dans son volume (`/data/logs/access.log`) et les efface au bout de 30 jours, comme promis dans la page de confidentialité.
- L'API ne tient pas de journal d'accès. Les journaux des conteneurs tournent à 3 fichiers de 10 Mo.
- Une erreur imprévue de l'API (#61) laisse une ligne `Erreur serveur` : la méthode, le chemin de la route (`/characters/{character_id}`, jamais les valeurs), le type d'erreur, et les fichiers et lignes en cause. Jamais le message de l'erreur ni la requête : ils peuvent citer une adresse ou un texte de joueur. La base, elle aussi, tait les valeurs de ses requêtes dans ses erreurs (`hide_parameters`). Pour les lire :

```
docker compose -f compose.prod.yaml logs backend | grep "Erreur serveur"
```

## La surveillance (#61)

Un service extérieur, Better Stack (offre gratuite, entreprise européenne), surveille le site et la sauvegarde de la nuit, et prévient par mail. Il doit être extérieur : posé sur le serveur, il tomberait avec lui. Il ne reçoit que l'adresse du site et un signal de la sauvegarde, rien sur les joueurs.

1. **Le site.** Dans Better Stack, Uptime : une surveillance de `https://troolplay.fr/api/health`, toutes les 3 minutes, alerte par mail. `/health` répond 200 si l'API et sa base répondent, 503 si la base ne répond plus.
2. **La sauvegarde de la nuit.** Dans Better Stack, Heartbeats : un signal de vie attendu toutes les 24 heures, avec une marge (par exemple 1 heure). Better Stack donne son adresse : la mettre dans le `.env` du serveur, `BACKUP_PING_URL=…`, puis `docker compose -f compose.prod.yaml up -d backup`. Chaque nuit, une sauvegarde réussie appelle cette adresse ; un échec appelle la même suivie de `/fail`, et une nuit sans signal du tout (service arrêté, serveur tombé) déclenche l'alerte.

Pour vérifier le signal sans attendre la nuit :

```
docker compose -f compose.prod.yaml exec backup sh -c 'curl -fsS "$BACKUP_PING_URL" && echo signal envoyé'
```

Un autre service fait l'affaire de la même façon (Healthchecks.io, UptimeRobot) : le signal suit la même convention.

## Essayer la production sur son ordinateur

Avec un fichier d'environnement à part (par exemple `SITE_DOMAIN=localhost`, `HTTP_PORT=8080`, `HTTPS_PORT=8443`) et un nom de projet distinct, pour ne pas toucher à la base de développement :

```
docker compose -p troolplay-essai --env-file <fichier> -f compose.prod.yaml up -d --build
docker compose -p troolplay-essai --env-file <fichier> -f compose.prod.yaml down -v
```

Le site répond alors sur `https://localhost:8443`, avec un certificat local que le navigateur signale.
