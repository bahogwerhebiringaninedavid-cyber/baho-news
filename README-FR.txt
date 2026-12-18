BAHO NEWS IN WORLD — VERSION 1.0 (première base fonctionnelle)
============================================================

CONTENU
- Site public responsive, français/anglais pour les libellés de l'interface.
- 7 rubriques convenues, dont Sports.
- Page DIRECT alimentée par l'administrateur.
- Espace administrateur protégé par identifiant et mot de passe.
- Création et suppression d'articles, brouillons, mise à la une.
- Import RSS d'actualités et de sports dans une file d'attente : rien n'est publié automatiquement sans validation.
- Liens vers les sources des articles importés.
- Emplacements de base pour politique de confidentialité et mentions légales.

PRÉREQUIS
Installer Node.js version 20 ou supérieure sur le PC. Internet est nécessaire pour installer les dépendances et importer les flux RSS. Le site peut ensuite être testé localement.

INSTALLATION SUR WINDOWS (VS CODE)
1. Décompresser le dossier BAHO-NEWS-IN-WORLD.
2. Ouvrir VS Code, puis Fichier > Ouvrir un dossier et choisir le dossier décompressé.
3. Ouvrir Terminal > Nouveau terminal.
4. Taper : npm install
5. Copier .env.example et nommer la copie .env.
6. Ouvrir .env et changer ADMIN_PASSWORD ainsi que SESSION_SECRET. Ne partagez jamais ce fichier.
7. Taper : npm start
8. Ouvrir Chrome et visiter : http://localhost:3000

CONNEXION ADMINISTRATEUR INITIALE
Nom d'utilisateur : admin
Mot de passe initial si vous n'avez pas modifié .env : ChangezMoi123!
IMPORTANT : remplacez-le dans .env avant toute mise en ligne publique.

IMPORT RSS
Dans Administration, connectez-vous, puis utilisez « Importer actualités » ou « Importer sports ». Les éléments apparaissent dans « Articles importés — à valider ». Consultez la source et validez ou refusez chaque élément. Les flux peuvent être temporairement indisponibles et leur contenu peut changer.

LIMITES IMPORTANTES DE CETTE VERSION
- La rubrique Sports comporte une structure et un import RSS, mais pas encore de scores en direct, de calendriers ou de classements alimentés automatiquement. Il faudra connecter une API sportive fiable; certaines sont payantes ou limitées.
- L'import RSS récupère titres, extraits et liens de sources. Vérifiez les droits et conditions de chaque flux; ne copiez pas l'article complet d'un autre média sans autorisation.
- Les traductions des libellés du site sont prévues. Les articles ne sont pas traduits automatiquement.
- Les images doivent être ajoutées via une URL dans cette version; l'envoi de fichiers vidéo/image depuis le tableau de bord n'est pas encore activé.
- La base de données de cette version est constituée de fichiers JSON locaux. Ce n'est pas un stockage adapté à un grand site en production ni à plusieurs administrateurs simultanés.
- La session utilise le stockage mémoire par défaut. Pour une mise en ligne réelle, il faut une base de données persistante, un stockage de sessions adapté, HTTPS, sauvegardes, limitation des tentatives de connexion et configuration de sécurité.
- Les emplacements publicitaires Google AdSense ne sont pas encore activés. Il faut d'abord créer un compte éditeur, obtenir l'approbation et intégrer le code officiel.
- Les pages légales sont des modèles à compléter selon le pays d'exploitation et les services réellement utilisés.

MISE EN LIGNE
Ne publiez pas cette version directement sur Internet avec le mot de passe par défaut. La mise en ligne nécessite un hébergement compatible Node.js, HTTPS, stockage persistant, sauvegardes et configuration de production. L'approbation AdSense et les revenus ne sont jamais garantis.
