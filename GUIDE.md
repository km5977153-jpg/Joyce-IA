# Mettre Joyce IA en ligne

## 1. Préparer les clés
- Clé Gemini : https://aistudio.google.com (« Get API key »). Notez aussi le nom exact du modèle texte et du modèle image.
- Connexion Gmail (facultatif au début) : https://console.cloud.google.com, créer un identifiant OAuth « Application Web ».

## 2. Essayer sur un ordinateur
1. Installer Node.js 20.12 ou plus (https://nodejs.org).
2. Extraire joyce-ia.zip.
3. Ouvrir le fichier caché `.env` et remplir GEMINI_API_KEY, GEMINI_MODEL, GEMINI_IMAGE_MODEL.
4. Dans le dossier joyce-ia, lancer : `node server.js`
5. Ouvrir http://localhost:3000

## 3. Obtenir une adresse HTTPS
1. Choisir un hébergeur Node.js avec HTTPS et disque permanent.
2. Envoyer le dossier (sans `.env`, `data.json` ni NOTE_CONFIDENTIELLE.md).
3. Saisir les valeurs du `.env` dans les « variables d’environnement » de l’hébergeur, avec un ADMIN_SECRET long.
4. Commande de démarrage : `node server.js`
5. Dans Google Cloud, ajouter l’adresse https dans « Origines JavaScript autorisées », puis remplir GOOGLE_CLIENT_ID.

Le dossier `public` doit rester à côté de `server.js`. `data.json` contient les comptes et les réglages : il doit être sur le disque permanent et sauvegardé.
