# Confused Brain

Confused Brain is a production-ready personal knowledge management web app for saving the key concepts you learn in coding lessons, Excel, and BI. It uses a serverless Firebase architecture so notes saved on your phone are available immediately on your PC and other devices.

## Features

- Secure Google sign-in with Firebase Authentication.
- Real-time Firestore note sync across devices.
- Create, edit, delete, favorite, categorize, tag, and search notes.
- Markdown writing with sanitized preview and syntax-highlighted code snippets.
- Firebase Storage attachments for lesson files, screenshots, and references.
- Clean responsive UI with a light yellow aesthetic optimized for desktop and mobile.
- Static hosting deployment with Firebase Hosting; no custom backend or server management.

## Quick start

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a Firebase project and enable:
   - Authentication → Google provider
   - Firestore Database
   - Storage
   - Hosting

3. Add your Firebase web app config to `src/firebase-config.js`:

   ```bash
   $EDITOR src/firebase-config.js
   ```

4. Start locally:

   ```bash
   npm run dev
   ```

5. Build for production:

   ```bash
   npm run build
   ```

6. Deploy after installing and logging into the Firebase CLI:

   ```bash
   firebase deploy
   ```

## Firebase rules

The included `firestore.rules` and `storage.rules` restrict each signed-in user to their own notes and attachments. Publish them with `firebase deploy` before sharing the app.

## Beginner maintenance notes

- Main app code lives in `src/app.js`.
- Styling lives in `src/styles.css`.
- Firebase browser configuration is read from `src/firebase-config.js`; keep real production keys restricted to your Firebase project domains.
- The app is fully client-side and serverless: Firebase Auth, Firestore, Storage, and Hosting provide the production infrastructure.
