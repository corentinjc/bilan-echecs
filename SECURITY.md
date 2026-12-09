# Sécurité

## Signaler une vulnérabilité

N'ouvrez pas d'issue publique. Utilisez le signalement privé de GitHub : onglet **Security** du dépôt, puis
**Report a vulnerability**. Le rapport n'est visible que des mainteneurs.

Indiquez si possible :
- le commit ou l'URL de déploiement concernés ;
- les étapes pour reproduire ;
- l'impact (ce qu'un attaquant obtient).

C'est un projet personnel maintenu sur du temps libre : aucun délai de réponse n'est garanti, mais chaque rapport
est lu. Le correctif est publié avant toute divulgation.

## Périmètre

Le site est statique : pas de serveur, pas de compte, pas de base de données distante. Les données restent dans le
navigateur (IndexedDB) et la clé d'IA éventuelle dans `sessionStorage` ou `localStorage`.

Sont concernés le code de ce dépôt et le site déployé à partir de lui. Ne le sont pas :
- l'API publique de Chess.com ;
- les fournisseurs d'IA appelés avec la clé de l'utilisateur ;
- Stockfish et les autres dépendances : signalez-les à leurs projets.
