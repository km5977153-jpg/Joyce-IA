# Joyce IA

## Démarrage
1. Installer Node.js 20.12 ou plus.
2. Copier `.env.example` en `.env` et le remplir.
3. Lancer `node server.js`, puis ouvrir http://localhost:3000

## Mise en ligne
Hébergement Node avec HTTPS (obligatoire pour le micro) et disque persistant pour `data.json`. Une seule instance. Derrière un proxy, tous les visiteurs partagent la même adresse IP : les limites et le journal doivent alors être adaptés.

## Reste à faire
Drive, images, musique, Canvas, recherche approfondie, apprentissage guidé ; Gemini Live (la voix actuelle utilise le navigateur) ; historique sur le serveur et comptes (il est local à l’appareil) ; stockage de fichiers ; gestion de la clé API depuis la console ; PWA installable ; aperçu en direct et bouton Réinitialiser.
