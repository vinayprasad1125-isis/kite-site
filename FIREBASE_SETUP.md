# Firebase Firestore Setup Guide (KITE Synécheia XP)

The frontend is already wired to work in **Local Demo Mode** (`localStorage`) right away with zero errors. Follow these 4 steps to switch on **live multi-user sync** across:
- **`the kitebook`** shared Wall posts & likes
- **`Guest Brick`** spray-painted tags on the 3D alleyway wall
- **Campus Leaderboard** (`Secrets Found X / 23` & score)

## 1. Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (e.g., `kite-srmrmp-archive`).
2. Under **Build → Authentication → Sign-in method**, enable **Anonymous**.
3. Under **Build → Firestore Database**, create a database in **Production mode** (recommended region: `asia-south1` Mumbai for lowest latency from Chennai).
4. Under **Project Settings → General → Your apps**, add a **Web app** and copy the `firebaseConfig` object.

## 2. Paste Your Keys
Open [`firebase-bridge.js`](./firebase-bridge.js) and replace the placeholder values inside `FIREBASE_CONFIG`:

```js
export const FIREBASE_CONFIG = {
  apiKey: 'AIza...',
  authDomain: 'your-project.firebaseapp.com',
  projectId: 'your-project',
  storageBucket: 'your-project.firebasestorage.app',
  messagingSenderId: '1234567890',
  appId: '1:1234567890:web:abcdef'
};
```

As soon as valid keys are present, the app automatically switches every `LOCAL DEMO` badge to **`LIVE · FIREBASE`**.

## 3. Deploy Security Rules
The hardened rules file [`firestore.rules`](./firestore.rules) is already included. Deploy it with:

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest init firestore  # select your project, keep firestore.rules
npx -y firebase-tools@latest deploy --only firestore:rules
```

*(Recommended before broad launch: enable **Firebase App Check** with reCAPTCHA v3 in the console to protect against anonymous bot spam.)*

## 4. Create the Leaderboard Composite Index
On first visit to the Leaderboard, Firestore may log a one-click link in your browser console to create the composite index for:
- Collection: `leaderboard`
- Fields: `secretsCount` (Descending), `bestScore` (Descending)

Click that link once (or add it under **Firestore → Indexes**) and you're live!
