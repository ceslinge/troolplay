# Décisions

| # | Décision | Raison | État |
|---|---|---|---|
| 1 | React et FastAPI | apprentissage, stack répandue | acceptée |
| 2 | Pas de chat en V1 | coûteux à faire et à modérer, Discord existe | acceptée |
| 3 | Un compte, plusieurs personnages | usage courant en RP | acceptée |
| 4 | Liens unilatéraux | plus simples, une relation peut ne pas être réciproque | acceptée |
| 5 | PNJ gérés par les admins, sans propriétaire | survivent aux comptes admin | acceptée |
| 6 | Séparation légère entre personnages et compte | le lien n'est pas affiché, mais sa déduction n'est pas combattue et ne doit bloquer aucune feature | acceptée, complétée par 33 |
| 7 | Implication avec consentement | on ne décide pas du sort du personnage d'autrui | proposée |
| 8 | Session en cookie HttpOnly | jeton illisible en JavaScript | proposée |
| 9 | V1 légère et soignée, puis joueurs, puis features | un site utile avant d'être complet | acceptée |
| 10 | Lieux de prédilection, pas de « Cherche RP » | la rencontre se gère en jeu | acceptée |
| 11 | Jours et créneaux de jeu approximatifs | savoir quand passer, sans agenda | acceptée |
| 12 | Retrait manuel par personnage | pause du joueur ou du personnage, on peut jouer sans visiter le site | acceptée |
| 13 | Favoris et implication après la V1 | utiles surtout quand il y a du monde | proposée |
| 14 | Monolithe découpé par domaine, pas de microservices | données très liées, une seule personne au développement, déploiement plus simple | acceptée |
| 15 | Une page Communauté par serveur, à onglets | « Qui traîne ici ? » seul prenait trop de place, les histoires doivent rester à un clic | acceptée |
| 16 | Un genre grammatical pour accorder les textes, pas des pronoms | féminin, masculin ou neutre suffit à l'affichage, chacun précise ses pronoms dans sa fiche s'il le souhaite | acceptée |
| 17 | Coups de cœur choisis par l'équipe en V1 | pas de favoris avant la V1, impossible à truquer, suffisant pour une centaine de joueurs | proposée |
| 18 | Pages légales avant l'alpha | il en faut dès les premiers vrais comptes | proposée |
| 19 | Frontend en composants réutilisables, avec des variantes | le style panneau revient partout (feuille, médaillon, sceau, onglet) : on l'écrit une fois | acceptée |
| 20 | Caddy en production | un seul site : HTTPS automatique, sert le frontend et transmet /api au backend, config de quelques lignes | acceptée |
| 21 | Adresse vérifiée avant la première connexion | limite les faux comptes, et le mot de passe oublié a besoin d'une adresse qui marche | remplacée par 32 |
| 22 | Sessions stockées en base, en empreinte | on peut les fermer à distance (déconnexion, mot de passe changé, bannissement), et une fuite de la base n'en ouvre aucune | proposée |
| 23 | Aucune route ne révèle si une adresse est inscrite | une commu RP est petite, savoir qui joue peut suffire à harceler | assouplie par 32 : l'inscription le dit, le reste non |
| 24 | 18 ans minimum pour s'inscrire | le RP mène vite à des relations entre personnages, et bientôt à des lettres privées : on évite de mêler adultes et mineurs | acceptée |
| 25 | Fiches publiques, histoires réservées aux membres | les fiches attirent et s'affichent dans Discord, les histoires portent les thèmes les plus durs | acceptée |
| 26 | Pas de contenu sexuel explicite | il imposerait une vraie vérification d'âge, hors de portée d'un projet de fan, et ce n'est pas le propos du site | acceptée |
| 27 | On récompense la présence dans le monde, jamais la performance | pas de points, classements, séries ni compteurs publics : ils poussent à écrire pour grimper, punissent les pauses et créent une hiérarchie entre rôlistes | acceptée |
| 28 | Personne n'occupe tout le panneau | dans les sélections, un passage par joueur à la fois ; dans les listes, on regroupe par personnage. La limite par joueur reste invisible, pour ne jamais révéler qui joue quels personnages (décision 6) | acceptée |
| 29 | Un personnage peut changer de serveur, dans le même jeu | en jeu, on déménage (transfert payant, fusion, serveur temporaire qui ferme). La fiche suit avec son histoire : c'est le même personnage | acceptée |
| 30 | Pas de guilde ni d'alliance sur la fiche | peu de guildes sont RP et beaucoup de rôlistes n'en ont pas ; le site ne peut pas vérifier une appartenance, et chercher par guilde se fait déjà en jeu. Un joueur pour qui sa guilde compte en parle dans l'histoire de son personnage. Les groupes de RP, de guilde ou non, viendront avec les événements | acceptée |
| 31 | 10 personnages au plus par compte, rangés par leur joueur | assez pour plusieurs vies, pas au point d'encombrer la barre ni l'annuaire. L'ordre de la barre est celui que le joueur choisit dans son compte | acceptée |
| 32 | Connecté dès l'inscription, adresse confirmée ensuite | le mail de vérification était la plus grosse friction (souvent en indésirables). Avant confirmation, on ne fait que ses fiches, que personne ne voit ; rappel à 5 jours, effacement à 7. L'inscription dit si une adresse est prise : risque accepté, consigné dans `docs/security.md` | acceptée |
| 33 | Montrer ses personnages ensemble, au choix du joueur (#201) | décoché par défaut : la décision 6 reste la règle. Qui coche choisit un pseudo unique (sans majuscules ni accents) ; sa page joueur montre ses personnages, sauf ceux qu'il garde à part, et chaque fiche dit « Du même joueur ». Ni adresse ni numéro interne n'y apparaît. Un pseudo déplacé se signale, et l'équipe peut le retirer | acceptée |
| 34 | Suivre en privé et à sens unique, pas d'amis pour l'instant (#136) | on suit un personnage, ou un joueur qui se montre (décision 33) ; on garde une histoire comme un marque-page. Personne ne sait qui suit qui, et rien ne se compte (décision 27). Des « amis » demanderaient un lien connu des deux, des demandes à modérer et des contenus réservés : un ticket à part, le jour où un vrai besoin apparaît | acceptée |
| 35 | Répondre par une histoire, sur un seul niveau (#107) | une réponse est une histoire de son propre personnage, pas un commentaire (décision 2). Ouverte d'office ; l'auteur ferme les nouvelles réponses ou en détache une, sans jamais effacer le texte d'un autre : elle reste sur la fiche de qui l'a écrite, et se rattache. Le nombre de réponses s'affiche s'il y en a : il dit qu'il y a de quoi lire, sans classer personne (décision 27), et rien ne s'y trie | acceptée |
