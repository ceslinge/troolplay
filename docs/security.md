# Sécurité

La relecture du site suivant le [Top 10 de l'OWASP](https://owasp.org/Top10/) (#56, novembre 2026). Pour chaque risque : ce qui protège le site, et ce qui reste à faire.

## A01 · Contrôle d'accès

- Chaque route vérifie la capacité (`require(Capability.X)`) ou la propriété ; jamais un nom de rôle.
- **`docs/permissions.md` est la spécification** : `tests/test_permissions_doc.py` lit son tableau et, pour chaque action et chaque rôle, essaie vraiment contre l'API. Document et code ne peuvent pas diverger.
- On n'agit que sur un rang inférieur au sien (`outranks`) ; le dernier admin reste admin.
- Un compte suspendu n'atteint que quatre routes (`SessionUser`) ; `tests/test_suspended.py` vérifie toutes les autres.
- Un compte qui n'a pas confirmé son adresse n'atteint que ses fiches et son compte (`NewcomerUser`), et ses fiches ne sont visibles que de lui (`Character.public`) ; `tests/test_unverified.py` vérifie toutes les autres routes.
- Le contenu d'un autre (brouillon, contestation, demande à l'équipe) répond 404, pas 403 : on ne confirme pas qu'il existe.
- Aucune réponse publique ne contient de `user_id` (décision 6).

## A02 · Cryptographie

- Mots de passe : Argon2id (`pwdlib`). Jetons de session et de mail : 32 octets aléatoires, gardés en base sous forme d'empreinte SHA-256 seulement.
- HTTPS partout (Caddy, certificat automatique), HSTS d'un an, cookies `Secure` en production.

## A03 · Injection

- SQL : uniquement par SQLAlchemy, paramétré ; aucune requête écrite à la main avec une saisie.
- HTML : React échappe tout. Le seul HTML brut est celui des pages légales, tiré du dépôt au moment du build.
- Content-Security-Policy stricte : scripts, styles, polices et images du site seulement ; aucune balise `<style>` ou `<script>` en ligne (seuls les attributs `style="…"` des composants sont permis). Vérifié dans Chromium à travers le Caddy de production : aucune violation sur les pages du site, une balise `<style>` injectée est bloquée.

## A04 · Conception

- Limites de débit (`throttle`) : inscription, mails de vérification et de mot de passe, connexions ratées, histoires, publication, signalements, demandes à l'équipe, et depuis cette passe, **création de personnage** (10 par jour : supprimer et recréer en boucle inondait l'accueil).
- Plafonds : 10 personnages, 30 brouillons, 3 lieux, 3 demandes ouvertes, une contestation par décision (garantie en base).
- Corps de requête limité à 1 Mo par Caddy ; chaque champ texte a sa longueur maximale, et un champ obligatoire refuse des espaces seuls (`tests/test_text_fields.py`).

## A05 · Configuration

- En-têtes : HSTS, CSP, `X-Frame-Options: DENY` et `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, et depuis cette passe `Cross-Origin-Opener-Policy` et `Cross-Origin-Resource-Policy`. L'en-tête `Server` est retiré.
- **Corrigé :** la documentation interactive de l'API (`/api/docs`, `/api/openapi.json`) était publique en production. Elle est éteinte, sauf en local avec `API_DOCS=true` (`tests/test_api_docs.py`).
- Seul Caddy est exposé ; l'API et la base ne le sont pas. Les erreurs 500 ne montrent aucune trace.

## A06 · Composants vulnérables

- `npm audit` et `pip-audit` : aucune vulnérabilité connue (novembre 2026).
- **Ajouté :** Dependabot (`.github/dependabot.yml`) surveille npm, uv, les actions GitHub et les images Docker, chaque semaine.

## A07 · Authentification

- Connexion : même réponse et même durée pour une adresse inconnue ou un mauvais mot de passe ; limite par adresse et par IP.
- Nouvelle session à chaque connexion ; déconnexion effacée côté serveur ; changer ou réinitialiser son mot de passe ferme les autres sessions.
- Liens de vérification et de réinitialisation : expirent, ne servent qu'une fois.
- Connecté dès l'inscription, adresse confirmée ensuite (#200) : voir « Risques acceptés ». Un compte jamais confirmé est effacé à 7 jours.
- Quelqu'un peut s'inscrire avec l'adresse d'un autre. Le lien de confirmation montre d'abord ce qu'il confirme (l'adresse, la date, les fiches déjà épinglées), avec « Ce n'est pas moi », qui efface le compte. Reprendre l'adresse par le mot de passe oublié déconnecte l'intrus et liste les fiches déjà là, à vérifier. Un lien ne renvoie pas plus de 5 mails par jour à une même adresse.
- Être cité contre son gré : le propriétaire d'un personnage cité retire le lien d'une histoire ou d'une trace, ou d'office tous ceux d'un personnage, présents et à venir ; l'auteur n'en sait rien, et tout se rétablit. Une mention ne vise que le serveur de celui qui signe.
- CSRF : cookies `SameSite=Lax`, et toute requête qui modifie quelque chose doit venir du site (en-tête `Origin` vérifié).

## A08 · Intégrité

- Dépendances verrouillées (`uv.lock`, `package-lock.json`), installées telles quelles en CI (`uv sync --locked`, `npm ci`).
- Sauvegardes de la base chaque nuit, relues avant d'être gardées, sur le serveur (7 jours et 4 dimanches) et hors du serveur (OVH Object Storage à Strasbourg, 35 jours ; #54). Une restauration depuis la copie hors du serveur a été vérifiée le 2026-12-17 (`docs/deploy.md`).

## A09 · Journaux et alertes

- Le journal de modération garde chaque geste de l'équipe.
- Une erreur imprévue de l'API est journalisée sans aucune donnée personnelle (#61) : la méthode, le chemin de la route, le type d'erreur et ses lignes ; jamais son message ni la requête. La base tait les valeurs de ses requêtes dans ses erreurs (`hide_parameters`). La personne reçoit un message clair, sans détail technique.
- Un service extérieur (Better Stack) surveille `/health`, qui vérifie aussi la base, et attend chaque nuit le signal de la sauvegarde : un site tombé, une sauvegarde ratée ou absente envoient un mail (#61, `docs/deploy.md`).

## A10 · Requêtes côté serveur (SSRF)

- Le serveur n'appelle aucune adresse fournie par un membre. À revoir si les portraits passent un jour par un site extérieur.

## Risques acceptés

Les compromis faits en connaissance de cause : ce qu'on accepte, pourquoi, ce qui le limite, et quand le revoir.

| Depuis | Risque | Pourquoi on l'accepte | Ce qui le limite | À revoir |
|---|---|---|---|---|
| 2026-12-15, #200 | **L'inscription dit si une adresse a déjà un compte.** Quelqu'un peut savoir qu'une adresse joue ici. | Un compte prêt sans attendre le mail est le premier levier pour faire venir des joueurs ; le mail tombe encore souvent en indésirables (#45). | 5 inscriptions par heure et par IP. Le mot de passe oublié et le renvoi de lien, eux, ne disent rien. | Si un membre se plaint d'être pisté, ou si des inscriptions en série apparaissent. |
| 2026-12-15, #200 | **Des comptes connectés sans adresse confirmée** : des comptes jetables peuvent exister. | Même raison. | Ils ne font que leurs fiches, que personne ne voit ; aucune action envers les autres ; 10 créations de fiche par jour ; effacés à 7 jours. | Si des comptes jetables servent à autre chose. |
| 2026-12-16 | **Une adresse refusée peut être réutilisée.** Après « Ce n'est pas moi », l'intrus peut se réinscrire avec la même adresse : la victime reçoit un nouveau lien, qu'elle peut refuser encore. | Retenir les adresses refusées garderait une donnée sur quelqu'un qui n'a rien demandé. | 5 inscriptions par heure et par IP ; 5 liens par jour au plus vers une même adresse ; le compte ne fait rien envers les autres tant qu'il n'est pas confirmé. | Si une même adresse est visée plusieurs fois. |
| Décision 6 | **Le lien entre un compte et ses personnages se devine** (mêmes horaires, même style). | Le site ne l'affiche pas, mais le cacher vraiment bloquerait des fonctionnalités. Depuis #201, le joueur peut le montrer s'il le choisit (décision 33). | Rien ne l'affiche sans ce choix ; aucune réponse publique ne contient de `user_id`. Un personnage gardé à part ne le dit à personne. | Si des joueurs se plaignent d'être reconnus malgré eux. |
| 2026-11, #45 | **DMARC en `p=none`** : un mail qui se fait passer pour contact@troolplay.fr n'est pas rejeté. | Le domaine est neuf : on observe avant de durcir. | SPF et DKIM passent ; les rapports DMARC arrivent. | Passer en `p=quarantine` une fois les rapports propres. |

## Reste à faire, hors du code

- Dans les réglages GitHub : alertes Dependabot, analyse des secrets et protection à l'envoi, signalement privé des vulnérabilités.
- Une fois le domaine choisi : `includeSubDomains`, voire `preload`, sur HSTS.
- Décider d'un `SECURITY.md` (comment signaler une faille).
- Épingler les actions GitHub par empreinte plutôt que par version, si l'on veut aller plus loin (Dependabot les tiendra à jour).
